// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {TwofoldPledge} from "./TwofoldPledge.sol";
import {ITwofoldRegistry} from "./interfaces/ITwofoldRegistry.sol";
import {TwofoldConfig} from "./lib/TwofoldConfig.sol";
import {ITwofoldEvents, PledgeConfig, Status, WatchTarget} from "./lib/TwofoldTypes.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

/// @title TwofoldFactory (Base Sepolia)
/// @notice Creates pledges, keeps the official-USDC registry per chain, and records every matcher and pledge so that
///         pledges can refuse to match each other (ADR-006). `PledgeCreated` carries the full config for the RC.
contract TwofoldFactory is Ownable2Step, ITwofoldRegistry, ITwofoldEvents {
    /// @notice Max watch targets per pledge.
    uint256 public constant MAX_WATCH = 6;
    /// @notice Max live pledges per (chain, token, cause): 8 eligible pledges cost ~452k gas in one `react`, inside the
    ///         700k budget under the 900k cap; 16 cost ~866k (ADR-015, test/gas/ReactGas.t.sol).
    uint256 public constant MAX_PLEDGES_PER_CAUSE = 8;

    /// @notice Callback proxy on this chain, passed to every pledge.
    IPayable public immutable callbackProxy;
    /// @notice `TwofoldReactive` on Lasna; the only callback sender pledges accept.
    address public immutable reactive;
    /// @notice USDC on this chain; the token every match is paid in.
    IERC20 public immutable payoutToken;

    /// @notice Official USDC per chain (set once per chain).
    mapping(uint256 chainId => address) public usdcOf;
    /// @inheritdoc ITwofoldRegistry
    mapping(address => bool) public isMatcher;
    /// @inheritdoc ITwofoldRegistry
    mapping(address => bool) public isPledge;
    /// @notice Live pledges per causeKey = keccak256(abi.encode(chainId, token, cause)).
    mapping(bytes32 causeKey => uint256) public pledgesPerCause;
    /// @notice Whether an ended pledge has already released its cause slots.
    mapping(address pledge => bool) public released;
    /// @notice Every pledge, in creation order.
    address[] public allPledges;
    /// @notice TwofoldChallengeFactory, the only caller of `registerSponsor` (set once).
    address public challengeFactory;

    /// @notice `token` is not the registered USDC for `chainId`.
    error UnknownToken(uint256 chainId, address token);
    /// @notice A config field is invalid; codes as in `TwofoldConfig`.
    error InvalidConfig(uint8 code);
    /// @notice A watched cause already has `MAX_PLEDGES_PER_CAUSE` live pledges.
    error TooManyPledgesForCause(bytes32 causeKey);
    /// @notice USDC for this chain is already registered.
    error AlreadyRegistered(uint256 chainId);
    /// @notice A required address is zero.
    error ZeroAddress();
    /// @notice `release` was called for an address that is not an ended, unreleased pledge.
    error NotReleasable(address pledge);
    /// @notice The challenge factory is already set.
    error ChallengeFactoryAlreadySet();
    /// @notice Caller is not the challenge factory.
    error NotChallengeFactory();

    /// @notice The challenge factory was set.
    /// @param challengeFactory TwofoldChallengeFactory on this chain.
    event ChallengeFactorySet(address indexed challengeFactory);

    /// @param proxy_ Callback proxy on this chain.
    /// @param reactive_ `TwofoldReactive` address on Lasna.
    /// @param payoutToken_ USDC on this chain.
    /// @param owner_ Registry owner.
    constructor(IPayable proxy_, address reactive_, IERC20 payoutToken_, address owner_) Ownable(owner_) {
        if (address(proxy_) == address(0) || reactive_ == address(0) || address(payoutToken_) == address(0)) {
            revert ZeroAddress();
        }
        callbackProxy = proxy_;
        reactive = reactive_;
        payoutToken = payoutToken_;
    }

    /// @notice Registers the official USDC for a chain. Once per chain, so no later swap to a fake token.
    /// @param chainId Chain ID.
    /// @param usdc Token address on that chain.
    function registerUsdc(uint256 chainId, address usdc) external onlyOwner {
        if (usdc == address(0)) revert ZeroAddress();
        if (usdcOf[chainId] != address(0)) revert AlreadyRegistered(chainId);
        usdcOf[chainId] = usdc;
        emit UsdcRegistered(chainId, usdc);
    }

    /// @notice Sets the challenge factory once.
    /// @param challengeFactory_ TwofoldChallengeFactory on this chain.
    function setChallengeFactory(address challengeFactory_) external onlyOwner {
        if (challengeFactory != address(0)) revert ChallengeFactoryAlreadySet();
        if (challengeFactory_ == address(0)) revert ZeroAddress();
        challengeFactory = challengeFactory_;
        emit ChallengeFactorySet(challengeFactory_);
    }

    /// @notice Records a challenge sponsor as a matcher, so pledges never match their grant payout (ADR-006).
    /// @param sponsor The sponsor.
    /// @param challenge Their challenge.
    function registerSponsor(address sponsor, address challenge) external {
        if (msg.sender != challengeFactory) revert NotChallengeFactory();
        isMatcher[sponsor] = true;
        emit SponsorRegistered(sponsor, challenge);
    }

    /// @notice Creates a pledge for `msg.sender`. `msg.value` becomes the pledge's gas tank (it pays its callbacks).
    /// @param cfg Configuration (TECH_SPEC §4.1).
    /// @return pledge The new pledge.
    function createPledge(PledgeConfig calldata cfg) external payable returns (address pledge) {
        _validate(cfg);
        // The gas tank goes only to the pledge being created here.
        // forge-lint: disable-start(arbitrary-send-eth)
        TwofoldPledge p = new TwofoldPledge{value: msg.value}(
            callbackProxy, reactive, msg.sender, ITwofoldRegistry(address(this)), payoutToken, cfg
        );
        // forge-lint: disable-end(arbitrary-send-eth)
        pledge = address(p);
        isMatcher[msg.sender] = true;
        isPledge[pledge] = true;
        allPledges.push(pledge);
        for (uint256 i = 0; i < cfg.watch.length; i++) {
            pledgesPerCause[_causeKey(cfg.watch[i])] += 1;
        }
        // The only external call is the creation of `p` itself.
        // forge-lint: disable-next-line(reentrancy-events)
        emit PledgeCreated(pledge, msg.sender, cfg);
    }

    /// @notice Frees an ended (Exhausted or Closed) pledge's per-cause slots. Anyone may call it, once per pledge (ADR-019).
    /// @param pledge The ended pledge.
    function release(address pledge) external {
        if (!isPledge[pledge] || released[pledge]) revert NotReleasable(pledge);
        Status s = TwofoldPledge(payable(pledge)).status();
        if (s != Status.Exhausted && s != Status.Closed) revert NotReleasable(pledge);
        released[pledge] = true;
        WatchTarget[] memory watch = TwofoldPledge(payable(pledge)).config().watch;
        for (uint256 i = 0; i < watch.length; i++) {
            pledgesPerCause[_causeKey(watch[i])] -= 1;
        }
    }

    /// @notice Number of pledges ever created.
    /// @return Count.
    function pledgeCount() external view returns (uint256) {
        return allPledges.length;
    }

    /// @notice The causeKey used by the factory and the RC for a watch target.
    /// @param t Watch target.
    /// @return keccak256(abi.encode(chainId, token, cause)).
    function causeKey(WatchTarget calldata t) external pure returns (bytes32) {
        return _causeKey(t);
    }

    function _causeKey(WatchTarget memory t) internal pure returns (bytes32) {
        return keccak256(abi.encode(t.chainId, t.token, t.cause));
    }

    /// @dev TECH_SPEC §4.1 codes 1-9 (6 extended by ADR-017: one cause per chain, since each chain has one USDC).
    function _validate(PledgeConfig calldata cfg) internal view {
        if (cfg.payoutCause == address(0) || cfg.payoutCause == msg.sender) {
            revert InvalidConfig(TwofoldConfig.BAD_PAYOUT);
        }
        uint8 code = TwofoldConfig.ruleError(cfg, block.timestamp);
        if (code != 0) revert InvalidConfig(code);

        uint256 n = cfg.watch.length;
        if (n == 0 || n > MAX_WATCH) revert InvalidConfig(TwofoldConfig.BAD_WATCH);
        for (uint256 i = 0; i < n; i++) {
            WatchTarget calldata t = cfg.watch[i];
            // A bad target rejects the whole config; n <= 6.
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (t.cause == address(0) || t.cause == msg.sender) revert InvalidConfig(TwofoldConfig.BAD_WATCH);
            address registered = usdcOf[t.chainId];
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (registered == address(0) || t.token != registered) revert UnknownToken(t.chainId, t.token);
            for (uint256 j = 0; j < i; j++) {
                // forge-lint: disable-next-line(require-revert-in-loop)
                if (cfg.watch[j].chainId == t.chainId) revert InvalidConfig(TwofoldConfig.BAD_WATCH);
            }
            bytes32 key = _causeKey(t);
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (pledgesPerCause[key] >= MAX_PLEDGES_PER_CAUSE) revert TooManyPledgesForCause(key);
        }
    }
}
