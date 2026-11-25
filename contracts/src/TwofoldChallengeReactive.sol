// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {TwofoldChallenge} from "./TwofoldChallenge.sol";
import {ChallengeConfig, ITwofoldEvents, WatchTarget} from "./lib/TwofoldTypes.sol";
import {AbstractReactive} from "@reactive/src/base/AbstractReactive.sol";
import {ISystemContract} from "@reactive/src/interfaces/ISystemContract.sol";

/// @title TwofoldChallengeReactive (Lasna)
/// @notice Keeps each challenge grant's running total across every watched chain, which no single chain can see, and
///         asks the challenge on Base Sepolia to pay the grant the moment the goal is reached. A Cron heartbeat, subscribed
///         only while a challenge is live, expires missed deadlines and retries grants the sponsor couldn't fund yet.
/// @dev The challenge contract re-checks the goal, the deadline and the sponsor's funds before paying (ADR-005, ADR-024).
contract TwofoldChallengeReactive is AbstractReactive, ITwofoldEvents {
    /// @notice ERC-20 `Transfer` topic0.
    uint256 public constant TRANSFER_TOPIC = uint256(keccak256("Transfer(address,address,uint256)"));
    /// @notice ERC-20 `Approval` topic0.
    uint256 public constant APPROVAL_TOPIC = uint256(keccak256("Approval(address,address,uint256)"));
    /// @notice Emitter of Reactive's Cron events on Lasna (verified live 2026-11-24, ADR-024).
    address public constant CRON_EMITTER = 0x0000000000000000000000000000000000fffFfF;
    /// @notice `Cron10000` topic0: every 10,000 Lasna blocks (~3 h). Verified live at blocks 9,100,000 and 9,110,000;
    ///         the block number is topic1 and the data is empty (opCode 2).
    uint256 public constant CRON_TOPIC = 0xd214e1d84db704ed42d37f538ea9bf71e44ba28bc1cc088b2f5deca654677a56;
    /// @notice Same grace as `TwofoldChallenge.LATE_GRACE`.
    uint256 public constant LATE_GRACE = 1 hours;
    /// @notice Live challenges examined per Cron tick (bounds the tick's gas; a cursor rotates through the rest).
    uint256 public constant MAX_SCAN_PER_TICK = 8;
    /// @notice Reactive ignores callback requests below this gas limit.
    uint64 public constant MIN_CALLBACK_GAS = 100_000;

    /// @notice Destination chain (Base Sepolia).
    uint256 public immutable destChainId;
    /// @notice USDC on the destination chain (watched for sponsors' re-approvals).
    address public immutable destUsdc;
    /// @notice Deployer; sets the factories once and tunes the callback gas limit.
    address public immutable owner;

    /// @notice TwofoldChallengeFactory on the destination chain.
    address public challengeFactory;
    /// @notice TwofoldFactory on the destination chain (matchers and sponsors never count as donors).
    address public pledgeFactory;
    /// @notice Gas limit for `unlock` / `expire` callbacks (1.5x the measured worst case, test/gas/ChallengeGas.t.sol).
    uint64 public callbackGasLimit = 300_000;

    /// @notice Running state of one challenge.
    struct Mirror {
        address sponsor;
        uint64 deadline;
        uint32 giftCount;
        uint32 donors; // distinct donors with a counted gift
        uint32 minDonors;
        bool circleOnly;
        bool done; // unlocked, expired or closed
        bool unlockRequested;
        bool expireRequested;
        bool owed; // goal reached, sponsor short of funds
        uint64 owedUntil;
        uint128 goal;
        uint128 raised;
        uint128 minGift;
        uint128 maxPerDonor; // 0 = no ceiling
        bytes32 lastKey; // the gift that reached the goal
    }

    /// @dev A watched cause: its gift-subscription target and how many live challenges use it.
    struct CauseInfo {
        uint64 chainId;
        address token;
        address cause;
        uint32 count;
    }

    struct Sub {
        uint256 chainId;
        address contractAddress;
        uint256 topic0;
        uint256 topic1;
        uint256 topic2;
        uint256 topic3;
    }

    mapping(address challenge => Mirror) internal _mirror;
    /// @notice USDC counted so far per (challenge, donor), across chains; capped by `maxPerDonor`.
    mapping(address challenge => mapping(address donor => uint128)) public donorRaised;
    /// @notice Circle membership per challenge (only read when the challenge is `circleOnly`).
    mapping(address challenge => mapping(address donor => bool)) public inCircle;
    /// @notice Every challenge seen in ChallengeCreated.
    mapping(address => bool) public isChallenge;
    /// @notice Senders whose transfers never count: matchers, pledges and sponsors.
    mapping(address => bool) public excluded;
    /// @notice Gifts already counted (a log delivered twice is counted once).
    mapping(bytes32 originKey => bool) public counted;
    mapping(bytes32 causeKey => CauseInfo) internal _causes;
    mapping(bytes32 causeKey => mapping(uint256 index => address)) internal _causeChallenges;
    mapping(address challenge => bytes32[]) internal _keysOf;
    /// @dev Live challenges, for the Cron scan.
    mapping(uint256 index => address) internal _active;
    mapping(address challenge => uint256) internal _activeIndexPlusOne;
    /// @notice Number of live challenges (the Cron subscription exists while this is > 0).
    uint256 public activeCount;
    uint256 internal _cursor;

    error NotOwner();
    error AlreadySet();
    error ZeroAddress();
    error GasLimitTooLow(uint64 gasLimit);

    /// @notice The factories were set and their subscriptions made.
    event FactoriesSet(address indexed challengeFactory, address indexed pledgeFactory);
    /// @notice The callback gas limit changed.
    event CallbackGasLimitSet(uint64 gasLimit);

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

    // ---- Owner -----------------------------------------------------------------------------------------------------

    /// @notice Sets both factories once and subscribes to their events.
    /// @param challengeFactory_ TwofoldChallengeFactory on the destination chain.
    /// @param pledgeFactory_ TwofoldFactory on the destination chain.
    function setFactories(address challengeFactory_, address pledgeFactory_) external onlyOwner {
        if (challengeFactory != address(0)) revert AlreadySet();
        if (challengeFactory_ == address(0) || pledgeFactory_ == address(0)) revert ZeroAddress();
        challengeFactory = challengeFactory_;
        pledgeFactory = pledgeFactory_;
        emit FactoriesSet(challengeFactory_, pledgeFactory_);
        _subscribe(_createdSub(challengeFactory_));
        _subscribe(_pledgeFactorySub(pledgeFactory_));
    }

    /// @notice Sets the callback gas limit.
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

    // ---- Reactive entry point ----------------------------------------------------------------------------------------

    /// @notice Dispatches one log from a subscription.
    /// @param log_ The log, delivered by the system contract.
    function react(LogRecord calldata log_) external onlySystem {
        bool dest = log_.chainId == destChainId;
        address emitter = log_.contractAddress;
        if (dest && emitter == challengeFactory && emitter != address(0)) {
            if (log_.topic0 == uint256(ChallengeCreated.selector) && log_.opCode == 3) _onCreated(log_);
        } else if (dest && emitter == pledgeFactory && emitter != address(0)) {
            if (log_.opCode != 3) return;
            if (log_.topic0 == uint256(PledgeCreated.selector)) {
                excluded[_addr(log_.topic1)] = true; // the pledge
                excluded[_addr(log_.topic2)] = true; // its matcher
            } else if (log_.topic0 == uint256(SponsorRegistered.selector)) {
                excluded[_addr(log_.topic1)] = true;
            }
        } else if (dest && isChallenge[emitter]) {
            _onFeedback(log_);
        } else if (emitter == CRON_EMITTER && log_.topic0 == CRON_TOPIC) {
            _onTick();
        } else if (dest && emitter == destUsdc && log_.topic0 == APPROVAL_TOPIC) {
            _onApproval(log_);
        } else if (log_.topic0 == TRANSFER_TOPIC) {
            _onGift(log_);
        }
    }

    // ---- Views -------------------------------------------------------------------------------------------------------

    /// @notice A challenge's running state.
    /// @param challenge The challenge.
    /// @return The mirror (zero values if unknown).
    function getMirror(address challenge) external view returns (Mirror memory) {
        return _mirror[challenge];
    }

    /// @notice Live challenges watching a cause.
    /// @param causeKey keccak256(abi.encode(chainId, token, cause)).
    /// @return cs The challenges.
    function challengesByCause(bytes32 causeKey) external view returns (address[] memory cs) {
        uint256 n = _causes[causeKey].count;
        cs = new address[](n);
        for (uint256 i = 0; i < n; i++) {
            cs[i] = _causeChallenges[causeKey][i];
        }
    }

    // ---- Handlers ----------------------------------------------------------------------------------------------------

    /// @dev Mirrors a new challenge, subscribes to its causes (shared), its own events and its sponsor's re-approvals,
    ///      and starts the Cron heartbeat with the first live challenge.
    function _onCreated(LogRecord calldata log_) internal {
        address c = _addr(log_.topic1);
        address sponsor = _addr(log_.topic2);
        if (isChallenge[c]) return;
        ChallengeConfig memory cfg = abi.decode(log_.data, (ChallengeConfig));
        isChallenge[c] = true;
        excluded[sponsor] = true;
        Mirror storage m = _mirror[c];
        m.sponsor = sponsor;
        m.deadline = cfg.deadline;
        m.goal = _u128(cfg.goal);
        m.minGift = _u128(cfg.minGift);
        m.maxPerDonor = _u128(cfg.maxPerDonor);
        m.minDonors = cfg.minDonors;
        m.circleOnly = cfg.circleOnly;
        for (uint256 i = 0; i < cfg.circle.length; i++) {
            inCircle[c][cfg.circle[i]] = true;
        }
        activeCount += 1;
        _active[activeCount - 1] = c;
        _activeIndexPlusOne[c] = activeCount;

        Sub[] memory subs = new Sub[](cfg.watch.length + 3);
        uint256 k = 0;
        for (uint256 i = 0; i < cfg.watch.length; i++) {
            WatchTarget memory t = cfg.watch[i];
            bytes32 key = keccak256(abi.encode(t.chainId, t.token, t.cause));
            _keysOf[c].push(key);
            CauseInfo storage ci = _causes[key];
            uint32 n = ci.count;
            _causeChallenges[key][n] = c;
            if (n == 0) {
                (ci.chainId, ci.token, ci.cause, ci.count) = (_u64(t.chainId), t.token, t.cause, 1);
                subs[k++] = _giftSub(ci);
            } else {
                ci.count = n + 1;
            }
        }
        subs[k++] = _feedbackSub(c);
        subs[k++] = _approvalSub(c, sponsor);
        if (activeCount == 1) subs[k++] = _cronSub();
        for (uint256 i = 0; i < k; i++) {
            _subscribe(subs[i]);
        }
    }

    /// @dev Counts a gift toward every live challenge on its cause; requests the unlock when a goal is reached.
    function _onGift(LogRecord calldata log_) internal {
        if (log_.opCode != 3 || log_.data.length != 32) return;
        address to = _addr(log_.topic2);
        bytes32 key = keccak256(abi.encode(log_.chainId, log_.contractAddress, to));
        uint256 n = _causes[key].count;
        if (n == 0) return;
        address from = _addr(log_.topic1);
        // Matchers' payouts, sponsors' grants and mints never count toward a goal.
        if (from == address(0) || from == to || excluded[from] || isChallenge[from]) return;
        bytes32 originKey = keccak256(abi.encode(log_.chainId, log_.txHash, log_.logIndex));
        if (counted[originKey]) return;
        counted[originKey] = true;
        uint256 amount = abi.decode(log_.data, (uint256));
        for (uint256 i = 0; i < n; i++) {
            address c = _causeChallenges[key][i];
            Mirror storage m = _mirror[c];
            // Day-scale deadlines; validator skew is irrelevant.
            // forge-lint: disable-next-line(block-timestamp)
            if (m.done || block.timestamp > m.deadline || amount < m.minGift) continue;
            if (m.circleOnly && !inCircle[c][from]) continue;
            uint256 part = amount;
            uint256 prior = donorRaised[c][from];
            if (m.maxPerDonor != 0) {
                uint256 room = prior >= m.maxPerDonor ? 0 : m.maxPerDonor - prior;
                if (part > room) part = room;
            }
            if (part == 0) continue;
            if (prior == 0) m.donors += 1;
            donorRaised[c][from] = _u128(prior + part);
            m.raised = _u128(uint256(m.raised) + part);
            m.giftCount += 1;
            // Across loop iterations this may follow an earlier SYSTEM request; SYSTEM is trusted.
            // forge-lint: disable-next-line(reentrancy-events)
            emit ChallengeProgress(c, originKey, from, amount, part, m.raised, m.giftCount, m.donors);
            if (!m.unlockRequested && m.raised >= m.goal && m.donors >= m.minDonors) {
                m.unlockRequested = true;
                m.lastKey = originKey;
                _requestUnlock(c, m);
            }
        }
    }

    /// @dev Follows the challenge's own events.
    function _onFeedback(LogRecord calldata log_) internal {
        address c = log_.contractAddress;
        Mirror storage m = _mirror[c];
        uint256 t = log_.topic0;
        if (
            t == uint256(ChallengeUnlocked.selector) || t == uint256(ChallengeExpired.selector)
                || t == uint256(Closed.selector)
        ) {
            _retire(c, m);
        } else if (t == uint256(ChallengeOwed.selector)) {
            if (log_.opCode != 1) return;
            (, uint64 owedUntil) = abi.decode(log_.data, (uint256, uint64));
            m.owed = true;
            m.owedUntil = owedUntil;
        }
    }

    /// @dev A sponsor's non-zero approval to an owed challenge retries the unlock at once.
    function _onApproval(LogRecord calldata log_) internal {
        if (log_.opCode != 3 || log_.data.length != 32) return;
        address c = _addr(log_.topic2);
        if (!isChallenge[c]) return;
        Mirror storage m = _mirror[c];
        if (m.done || !m.owed || m.sponsor != _addr(log_.topic1) || abi.decode(log_.data, (uint256)) == 0) return;
        _requestUnlock(c, m);
    }

    /// @dev Cron heartbeat: expires challenges past their deadline (or owed window) and retries owed grants (a sponsor
    ///      may have received USDC, which emits nothing this contract watches). Scans at most MAX_SCAN_PER_TICK.
    function _onTick() internal {
        uint256 n = activeCount;
        if (n == 0) return;
        uint256 scan = n < MAX_SCAN_PER_TICK ? n : MAX_SCAN_PER_TICK;
        uint256 cursor = _cursor % n;
        _cursor = cursor + scan;
        for (uint256 i = 0; i < scan; i++) {
            address c = _active[(cursor + i) % n];
            Mirror storage m = _mirror[c];
            if (m.done) continue;
            uint256 end = m.owed ? m.owedUntil : uint256(m.deadline) + LATE_GRACE;
            // forge-lint: disable-next-line(block-timestamp)
            if (block.timestamp > end) {
                if (!m.expireRequested) {
                    m.expireRequested = true;
                    _requestExpire(c);
                }
            } else if (m.owed) {
                _requestUnlock(c, m);
            }
        }
    }

    /// @dev Removes a finished challenge from the scan and its causes, and drops its subscriptions (and the Cron feed
    ///      with the last live challenge), repeating each tuple exactly.
    function _retire(address c, Mirror storage m) internal {
        if (m.done) return;
        m.done = true;
        uint256 idx = _activeIndexPlusOne[c];
        if (idx != 0) {
            uint256 last = activeCount - 1;
            address moved = _active[last];
            _active[idx - 1] = moved;
            _activeIndexPlusOne[moved] = idx;
            delete _active[last];
            delete _activeIndexPlusOne[c];
            activeCount = last;
        }
        bytes32[] storage keys = _keysOf[c];
        Sub[] memory unsubs = new Sub[](keys.length + 3);
        uint256 k = 0;
        for (uint256 i = 0; i < keys.length; i++) {
            CauseInfo storage ci = _causes[keys[i]];
            uint32 n = ci.count;
            for (uint32 j = 0; j < n; j++) {
                if (_causeChallenges[keys[i]][j] == c) {
                    _causeChallenges[keys[i]][j] = _causeChallenges[keys[i]][n - 1];
                    delete _causeChallenges[keys[i]][n - 1];
                    ci.count = n - 1;
                    if (n == 1) unsubs[k++] = _giftSub(ci);
                    break;
                }
            }
        }
        unsubs[k++] = _feedbackSub(c);
        unsubs[k++] = _approvalSub(c, m.sponsor);
        if (activeCount == 0) unsubs[k++] = _cronSub();
        for (uint256 i = 0; i < k; i++) {
            _unsubscribe(unsubs[i]);
        }
    }

    // ---- Callbacks -----------------------------------------------------------------------------------------------------

    function _requestUnlock(address c, Mirror storage m) internal {
        _request(c, abi.encodeCall(TwofoldChallenge.unlock, (address(0), m.raised, m.giftCount, m.donors, m.lastKey)));
    }

    function _requestExpire(address c) internal {
        _request(c, abi.encodeCall(TwofoldChallenge.expire, (address(0))));
    }

    function _request(address recipient, bytes memory payload) internal {
        // SYSTEM is the fixed Reactive system contract; scans call it at most MAX_SCAN_PER_TICK times.
        // forge-lint: disable-start(calls-loop)
        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: destChainId, recipient: recipient, gasLimit: callbackGasLimit, payload: payload
            })
        );
        // forge-lint: disable-end(calls-loop)
    }

    // ---- Subscription tuples (the only places they are built) ------------------------------------------------------------

    function _createdSub(address f) internal view returns (Sub memory) {
        return
            Sub(destChainId, f, uint256(ChallengeCreated.selector), REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    function _pledgeFactorySub(address f) internal view returns (Sub memory) {
        return Sub(destChainId, f, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    function _giftSub(CauseInfo storage ci) internal view returns (Sub memory) {
        return Sub(ci.chainId, ci.token, TRANSFER_TOPIC, REACTIVE_IGNORE, uint256(uint160(ci.cause)), REACTIVE_IGNORE);
    }

    function _feedbackSub(address c) internal view returns (Sub memory) {
        return Sub(destChainId, c, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    function _approvalSub(address c, address sponsor) internal view returns (Sub memory) {
        return
            Sub(destChainId, destUsdc, APPROVAL_TOPIC, uint256(uint160(sponsor)), uint256(uint160(c)), REACTIVE_IGNORE);
    }

    function _cronSub() internal view returns (Sub memory) {
        return Sub(block.chainid, CRON_EMITTER, CRON_TOPIC, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    function _subscribe(Sub memory s) internal {
        // forge-lint: disable-next-line(calls-loop)
        SYSTEM.subscribe(s.chainId, s.contractAddress, s.topic0, s.topic1, s.topic2, s.topic3);
    }

    function _unsubscribe(Sub memory s) internal {
        // forge-lint: disable-next-line(calls-loop)
        SYSTEM.unsubscribe(s.chainId, s.contractAddress, s.topic0, s.topic1, s.topic2, s.topic3);
    }

    // ---- Casts -------------------------------------------------------------------------------------------------------------

    function _u128(uint256 x) internal pure returns (uint128) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return x > type(uint128).max ? type(uint128).max : uint128(x);
    }

    function _u64(uint256 x) internal pure returns (uint64) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return x > type(uint64).max ? type(uint64).max : uint64(x);
    }

    function _addr(uint256 topic) internal pure returns (address) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return address(uint160(topic));
    }
}
