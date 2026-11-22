// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ITwofoldEvents, PledgeConfig, WatchTarget} from "./lib/TwofoldTypes.sol";
import {AbstractReactive} from "@reactive/src/base/AbstractReactive.sol";

/// @title TwofoldReactive (Lasna)
/// @notice Watches each pledge's cause on every origin chain, filters gifts against an advisory mirror of each pledge,
///         and requests `matchGift` callbacks on Base Sepolia. Reacts to pledge events to keep the mirror in sync.
/// @dev The mirror only avoids wasted callbacks; `TwofoldPledge.matchGift` re-checks every rule (ADR-005).
contract TwofoldReactive is AbstractReactive, ITwofoldEvents {
    /// @notice ERC-20 `Transfer` topic0 (TECH_SPEC §2; pinned against IERC20.Transfer.selector in tests).
    uint256 public constant TRANSFER_TOPIC = uint256(keccak256("Transfer(address,address,uint256)"));
    /// @notice ERC-20 `Approval` topic0 (TECH_SPEC §2; pinned against IERC20.Approval.selector in tests).
    uint256 public constant APPROVAL_TOPIC = uint256(keccak256("Approval(address,address,uint256)"));
    /// @notice Reactive ignores callback requests below this gas limit.
    uint64 public constant MIN_CALLBACK_GAS = 100_000;

    /// @notice Destination chain (Base Sepolia) where the factory and pledges live.
    uint256 public immutable destChainId;
    /// @notice USDC on the destination chain (watched for re-approvals).
    address public immutable destUsdc;
    /// @notice Deployer; may set the factory once and tune the callback gas limit.
    address public immutable owner;

    /// @notice TwofoldFactory on the destination chain (set once).
    address public factory;
    /// @notice Gas limit for each `matchGift` callback.
    uint64 public callbackGasLimit = 500_000;

    /// @notice Advisory copy of a pledge's rules and counters, packed into five slots.
    struct Mirror {
        address matcher;
        bool paused;
        bool ended; // Exhausted or Closed
        bool needsFunds;
        bool circleOnly;
        uint16 ratioBps;
        uint32 periodLength;
        uint128 perGiftCap;
        uint128 periodCap;
        uint128 totalCap;
        uint128 minGift;
        uint128 periodSpent;
        uint128 totalSpent;
        uint128 outstanding; // sum of reservations awaiting Matched / MatchSkipped
        uint64 endTime;
        uint64 periodStart;
    }

    /// @dev One subscription's arguments, built only by the helpers below so unsubscribe repeats them exactly.
    struct Sub {
        uint256 chainId;
        address contractAddress;
        uint256 topic0;
        uint256 topic1;
        uint256 topic2;
        uint256 topic3;
    }

    /// @dev Mirror per pledge (read with `getMirror`; a public getter would return 16 values).
    mapping(address pledge => Mirror) internal _mirror;
    /// @notice Live pledges per causeKey = keccak256(abi.encode(chainId, token, cause)).
    mapping(bytes32 causeKey => address[]) internal _pledgesByCause;
    /// @notice The watch target behind a causeKey (stored on first use; source of the gift subscription tuple).
    mapping(bytes32 causeKey => WatchTarget) public targetOf;
    /// @notice Live pledges using a cause's Transfer subscription.
    mapping(bytes32 causeKey => uint256) public subRefs;
    /// @notice A pledge's causeKeys, in watch-list order.
    mapping(address pledge => bytes32[]) internal _keysOf;
    /// @notice Match reserved per pledge and origin key, until the pledge reports back.
    mapping(address pledge => mapping(bytes32 originKey => uint256)) public reserved;
    /// @notice Circle allowlist mirror.
    mapping(address pledge => mapping(address donor => bool)) public circle;
    /// @notice Every matcher seen in PledgeCreated (self-match exclusion).
    mapping(address => bool) public isMatcher;
    /// @notice Every pledge seen in PledgeCreated (self-match exclusion and feedback dispatch).
    mapping(address => bool) public isPledge;

    /// @notice Caller is not the owner.
    error NotOwner();
    /// @notice The factory is already set.
    error FactoryAlreadySet();
    /// @notice A required address is zero.
    error ZeroAddress();
    /// @notice Callback gas limit below Reactive's minimum.
    error GasLimitTooLow(uint64 gasLimit);

    /// @notice The factory was set and its PledgeCreated subscription made.
    /// @param factory TwofoldFactory on the destination chain.
    event FactorySet(address indexed factory);
    /// @notice The callback gas limit changed.
    /// @param gasLimit New limit.
    event CallbackGasLimitSet(uint64 gasLimit);
    /// @notice A pledge was added to the mirror and its subscriptions made.
    /// @param pledge The pledge.
    /// @param matcher Its matcher.
    event PledgeMirrored(address indexed pledge, address indexed matcher);

    /// @param destChainId_ Destination chain ID (84532).
    /// @param destUsdc_ USDC on the destination chain.
    constructor(uint256 destChainId_, address destUsdc_) payable {
        if (destUsdc_ == address(0)) revert ZeroAddress();
        destChainId = destChainId_;
        destUsdc = destUsdc_;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    // ---- Owner -------------------------------------------------------------------------------------------

    /// @notice Sets the factory once and subscribes to its `PledgeCreated` events.
    /// @param factory_ TwofoldFactory on the destination chain.
    function setFactory(address factory_) external onlyOwner {
        if (factory != address(0)) revert FactoryAlreadySet();
        if (factory_ == address(0)) revert ZeroAddress();
        factory = factory_;
        emit FactorySet(factory_);
        _subscribe(_factorySub(factory_));
    }

    /// @notice Sets the gas limit for `matchGift` callbacks (T-20 tunes it from measurements).
    /// @param gasLimit_ New limit, at least `MIN_CALLBACK_GAS`.
    function setCallbackGasLimit(uint64 gasLimit_) external onlyOwner {
        if (gasLimit_ < MIN_CALLBACK_GAS) revert GasLimitTooLow(gasLimit_);
        callbackGasLimit = gasLimit_;
        emit CallbackGasLimitSet(gasLimit_);
    }

    /// @notice Pays any outstanding system-contract debt from this contract's balance.
    function coverDebt() external {
        _coverDebt();
    }

    // ---- Reactive entry point ------------------------------------------------------------------------------

    /// @notice Dispatches one log from a subscription.
    /// @param log_ The log, delivered by the system contract.
    function react(LogRecord calldata log_) external onlySystem {
        if (log_.chainId == destChainId && log_.contractAddress == factory && factory != address(0)) {
            if (log_.topic0 == uint256(PledgeCreated.selector)) _onPledgeCreated(log_);
            return;
        }
    }

    // ---- Views -----------------------------------------------------------------------------------------------

    /// @notice The mirror of a pledge.
    /// @param pledge The pledge.
    /// @return The mirror (zero values if unknown).
    function getMirror(address pledge) external view returns (Mirror memory) {
        return _mirror[pledge];
    }

    /// @notice Live pledges watching a cause.
    /// @param causeKey keccak256(abi.encode(chainId, token, cause)).
    /// @return The pledges.
    function pledgesByCause(bytes32 causeKey) external view returns (address[] memory) {
        return _pledgesByCause[causeKey];
    }

    /// @notice A pledge's causeKeys.
    /// @param pledge The pledge.
    /// @return The keys, in watch-list order.
    function keysOf(address pledge) external view returns (bytes32[] memory) {
        return _keysOf[pledge];
    }

    // ---- A. PledgeCreated ------------------------------------------------------------------------------------

    /// @dev Mirrors a new pledge and subscribes to its causes, its own events and its matcher's re-approvals.
    function _onPledgeCreated(LogRecord calldata log_) internal {
        if (log_.opCode != 3) return;
        address pledge = _addr(log_.topic1);
        address matcher = _addr(log_.topic2);
        if (isPledge[pledge]) return; // duplicate delivery
        PledgeConfig memory cfg = abi.decode(log_.data, (PledgeConfig));

        isPledge[pledge] = true;
        isMatcher[matcher] = true;
        Mirror storage m = _mirror[pledge];
        m.matcher = matcher;
        _setRules(m, cfg);
        m.periodStart = _now64();
        emit PledgeMirrored(pledge, matcher);

        for (uint256 i = 0; i < cfg.watch.length; i++) {
            WatchTarget memory t = cfg.watch[i];
            bytes32 key = keccak256(abi.encode(t.chainId, t.token, t.cause));
            _keysOf[pledge].push(key);
            _pledgesByCause[key].push(pledge);
            if (subRefs[key]++ == 0) {
                targetOf[key] = t;
                _subscribe(_giftSub(t));
            }
        }
        _subscribe(_feedbackSub(pledge));
        _subscribe(_approvalSub(pledge, matcher));
    }

    /// @dev Copies the editable rule fields into the mirror (amounts saturate at uint128).
    function _setRules(Mirror storage m, PledgeConfig memory cfg) internal {
        m.circleOnly = cfg.circleOnly;
        m.ratioBps = cfg.ratioBps;
        m.periodLength = cfg.periodLength;
        m.perGiftCap = _u128(cfg.perGiftCap);
        m.periodCap = _u128(cfg.periodCap);
        m.totalCap = _u128(cfg.totalCap);
        m.minGift = _u128(cfg.minGift);
        m.endTime = cfg.endTime;
    }

    // ---- Subscription tuples (the only places they are built) ---------------------------------------------------

    function _factorySub(address factory_) internal view returns (Sub memory) {
        return
            Sub(
                destChainId,
                factory_,
                uint256(PledgeCreated.selector),
                REACTIVE_IGNORE,
                REACTIVE_IGNORE,
                REACTIVE_IGNORE
            );
    }

    function _giftSub(WatchTarget memory t) internal pure returns (Sub memory) {
        return Sub(t.chainId, t.token, TRANSFER_TOPIC, REACTIVE_IGNORE, uint256(uint160(t.cause)), REACTIVE_IGNORE);
    }

    function _feedbackSub(address pledge) internal view returns (Sub memory) {
        return Sub(destChainId, pledge, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    function _approvalSub(address pledge, address matcher) internal view returns (Sub memory) {
        return Sub(
            destChainId, destUsdc, APPROVAL_TOPIC, uint256(uint160(matcher)), uint256(uint160(pledge)), REACTIVE_IGNORE
        );
    }

    // SYSTEM is the fixed Reactive system contract; calling it per watch target is the design (<= 6 targets).
    function _subscribe(Sub memory s) internal {
        // forge-lint: disable-next-line(calls-loop)
        SYSTEM.subscribe(s.chainId, s.contractAddress, s.topic0, s.topic1, s.topic2, s.topic3);
    }

    function _unsubscribe(Sub memory s) internal {
        // forge-lint: disable-next-line(calls-loop)
        SYSTEM.unsubscribe(s.chainId, s.contractAddress, s.topic0, s.topic1, s.topic2, s.topic3);
    }

    /// @dev Saturating cast for mirror amounts.
    function _u128(uint256 x) internal pure returns (uint128) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return x > type(uint128).max ? type(uint128).max : uint128(x);
    }

    /// @dev An indexed `address` topic is the address left-padded to 32 bytes; taking the low 160 bits is exact.
    function _addr(uint256 topic) internal pure returns (address) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return address(uint160(topic));
    }

    /// @dev block.timestamp fits in uint64 for the next ~500 billion years.
    function _now64() internal view returns (uint64) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return uint64(block.timestamp);
    }
}
