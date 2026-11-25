// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {TwofoldChallenge} from "./TwofoldChallenge.sol";
import {TwofoldFactory} from "./TwofoldFactory.sol";
import {TwofoldConfig} from "./lib/TwofoldConfig.sol";
import {ChallengeConfig, ChallengeStatus, ITwofoldEvents, WatchTarget} from "./lib/TwofoldTypes.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

/// @title TwofoldChallengeFactory (Base Sepolia)
/// @notice Creates challenge grants (v2). Uses the pledge factory's official-USDC registry and registers each sponsor
///         there, so no pledge ever matches a grant payout. `ChallengeCreated` carries the full config for the RC.
contract TwofoldChallengeFactory is ITwofoldEvents {
    /// @notice Max watch targets per challenge.
    uint256 public constant MAX_WATCH = 6;
    /// @notice Max live challenges per (chain, token, cause); bounds the challenge RC's work per gift.
    uint256 public constant MAX_CHALLENGES_PER_CAUSE = 4;

    /// @notice Callback proxy on this chain, passed to every challenge.
    IPayable public immutable callbackProxy;
    /// @notice `TwofoldChallengeReactive` on Lasna; the only callback sender challenges accept.
    address public immutable reactive;
    /// @notice USDC on this chain; the grant token.
    IERC20 public immutable payoutToken;
    /// @notice The pledge factory: USDC registry and matcher registry.
    TwofoldFactory public immutable pledgeFactory;

    /// @notice Every challenge deployed here.
    mapping(address => bool) public isChallenge;
    /// @notice Live challenges per causeKey.
    mapping(bytes32 causeKey => uint256) public challengesPerCause;
    /// @notice Whether an ended challenge already released its cause slots.
    mapping(address challenge => bool) public released;
    /// @notice Every challenge, in creation order.
    address[] public allChallenges;

    /// @notice A config field is invalid. 1 payout, 2 goal or grant zero, 5 min gift, 6 watch list, 7 deadline, 9 metadata,
    ///         12..17 donor rules (see `TwofoldConfig`).
    error InvalidConfig(uint8 code);
    /// @notice `token` is not the registered USDC for `chainId`.
    error UnknownToken(uint256 chainId, address token);
    /// @notice A watched cause already has `MAX_CHALLENGES_PER_CAUSE` live challenges.
    error TooManyChallengesForCause(bytes32 causeKey);
    /// @notice A required address is zero.
    error ZeroAddress();
    /// @notice Not an ended, unreleased challenge.
    error NotReleasable(address challenge);

    /// @param proxy_ Callback proxy on this chain.
    /// @param reactive_ `TwofoldChallengeReactive` on Lasna.
    /// @param payoutToken_ USDC on this chain.
    /// @param pledgeFactory_ The pledge factory.
    constructor(IPayable proxy_, address reactive_, IERC20 payoutToken_, TwofoldFactory pledgeFactory_) {
        if (
            address(proxy_) == address(0) || reactive_ == address(0) || address(payoutToken_) == address(0)
                || address(pledgeFactory_) == address(0)
        ) revert ZeroAddress();
        callbackProxy = proxy_;
        reactive = reactive_;
        payoutToken = payoutToken_;
        pledgeFactory = pledgeFactory_;
    }

    /// @notice Creates a challenge for `msg.sender`. `msg.value` becomes its gas tank.
    /// @param cfg Configuration.
    /// @return challenge The new challenge.
    function createChallenge(ChallengeConfig calldata cfg) external payable returns (address challenge) {
        _validate(cfg);
        // The gas tank goes only to the challenge created here.
        // forge-lint: disable-start(arbitrary-send-eth)
        TwofoldChallenge c =
            new TwofoldChallenge{value: msg.value}(callbackProxy, reactive, msg.sender, payoutToken, cfg);
        // forge-lint: disable-end(arbitrary-send-eth)
        challenge = address(c);
        isChallenge[challenge] = true;
        allChallenges.push(challenge);
        for (uint256 i = 0; i < cfg.watch.length; i++) {
            challengesPerCause[_causeKey(cfg.watch[i])] += 1;
        }
        // The pledge factory is fixed and trusted; it only records the sponsor and emits SponsorRegistered.
        // forge-lint: disable-next-line(reentrancy-events)
        pledgeFactory.registerSponsor(msg.sender, challenge);
        // forge-lint: disable-next-line(reentrancy-events)
        emit ChallengeCreated(challenge, msg.sender, cfg);
    }

    /// @notice Frees an ended (Unlocked, Expired or Closed) challenge's per-cause slots. Anyone may call it, once.
    /// @param challenge The ended challenge.
    function release(address challenge) external {
        if (!isChallenge[challenge] || released[challenge]) revert NotReleasable(challenge);
        if (TwofoldChallenge(payable(challenge)).status() == ChallengeStatus.Active) revert NotReleasable(challenge);
        released[challenge] = true;
        WatchTarget[] memory watch = TwofoldChallenge(payable(challenge)).config().watch;
        for (uint256 i = 0; i < watch.length; i++) {
            challengesPerCause[_causeKey(watch[i])] -= 1;
        }
    }

    /// @notice Number of challenges ever created.
    /// @return Count.
    function challengeCount() external view returns (uint256) {
        return allChallenges.length;
    }

    function _causeKey(WatchTarget memory t) internal pure returns (bytes32) {
        return keccak256(abi.encode(t.chainId, t.token, t.cause));
    }

    function _validate(ChallengeConfig calldata cfg) internal view {
        if (cfg.payoutCause == address(0) || cfg.payoutCause == msg.sender) {
            revert InvalidConfig(TwofoldConfig.BAD_PAYOUT);
        }
        if (cfg.goal == 0 || cfg.grant == 0) revert InvalidConfig(TwofoldConfig.BAD_RATIO);
        if (cfg.minGift < TwofoldConfig.MIN_GIFT_FLOOR) revert InvalidConfig(TwofoldConfig.MIN_GIFT_TOO_LOW);
        // Deadlines are day-scale.
        // forge-lint: disable-next-line(block-timestamp)
        if (cfg.deadline <= block.timestamp) revert InvalidConfig(TwofoldConfig.END_NOT_FUTURE);
        if (bytes(cfg.metadataURI).length > TwofoldConfig.MAX_METADATA_BYTES) {
            revert InvalidConfig(TwofoldConfig.METADATA_TOO_LONG);
        }
        _validateDonorRules(cfg);
        uint256 n = cfg.watch.length;
        if (n == 0 || n > MAX_WATCH) revert InvalidConfig(TwofoldConfig.BAD_WATCH);
        for (uint256 i = 0; i < n; i++) {
            WatchTarget calldata t = cfg.watch[i];
            // A bad target rejects the whole config; n <= 6.
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (t.cause == address(0) || t.cause == msg.sender) revert InvalidConfig(TwofoldConfig.BAD_WATCH);
            // A view on the fixed pledge factory, at most 6 times.
            // forge-lint: disable-next-line(calls-loop)
            address registered = pledgeFactory.usdcOf(t.chainId);
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (registered == address(0) || t.token != registered) revert UnknownToken(t.chainId, t.token);
            for (uint256 j = 0; j < i; j++) {
                // forge-lint: disable-next-line(require-revert-in-loop)
                if (cfg.watch[j].chainId == t.chainId) revert InvalidConfig(TwofoldConfig.BAD_WATCH);
            }
            bytes32 key = _causeKey(t);
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (challengesPerCause[key] >= MAX_CHALLENGES_PER_CAUSE) revert TooManyChallengesForCause(key);
        }
        // A circle member may not be a watched cause (it could "donate" its own funds back).
        for (uint256 i = 0; i < cfg.circle.length; i++) {
            for (uint256 j = 0; j < n; j++) {
                // forge-lint: disable-next-line(require-revert-in-loop)
                if (cfg.circle[i] == cfg.watch[j].cause) revert InvalidConfig(TwofoldConfig.BAD_CIRCLE_MEMBER);
            }
        }
    }

    /// @dev Donor ceiling, distinct-donor floor and circle rules (codes 12..17).
    function _validateDonorRules(ChallengeConfig calldata cfg) internal view {
        uint256 cap = cfg.maxPerDonor;
        if (cap != 0 && (cap < cfg.minGift || cap > cfg.goal)) revert InvalidConfig(TwofoldConfig.BAD_MAX_PER_DONOR);
        if (cfg.minDonors == 0) revert InvalidConfig(TwofoldConfig.ZERO_MIN_DONORS);
        uint256 len = cfg.circle.length;
        if (!cfg.circleOnly) {
            if (len != 0) revert InvalidConfig(TwofoldConfig.CIRCLE_NOT_ENABLED);
            return;
        }
        uint256 cost = TwofoldConfig.CREATE_COST_TARGET * cfg.watch.length + TwofoldConfig.CREATE_COST_MEMBER * len;
        if (len == 0 || len > TwofoldConfig.MAX_CIRCLE || len < cfg.minDonors || cost > TwofoldConfig.CREATE_COST_LIMIT)
        {
            revert InvalidConfig(TwofoldConfig.BAD_CIRCLE_SIZE);
        }
        if (cap != 0 && len * cap < cfg.goal) revert InvalidConfig(TwofoldConfig.GOAL_UNREACHABLE);
        // A bad member rejects the whole config; at most 20 members.
        // forge-lint: disable-start(require-revert-in-loop)
        for (uint256 i = 0; i < len; i++) {
            address m = cfg.circle[i];
            if (m == address(0) || m == msg.sender || m == cfg.payoutCause) {
                revert InvalidConfig(TwofoldConfig.BAD_CIRCLE_MEMBER);
            }
            for (uint256 j = 0; j < i; j++) {
                if (cfg.circle[j] == m) revert InvalidConfig(TwofoldConfig.BAD_CIRCLE_MEMBER);
            }
        }
        // forge-lint: disable-end(require-revert-in-loop)
    }
}
