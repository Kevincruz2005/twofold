// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ITwofoldRegistry} from "./interfaces/ITwofoldRegistry.sol";
import {TwofoldConfig} from "./lib/TwofoldConfig.sol";
import {ITwofoldEvents, PledgeConfig, SkipReason, Status, WatchTarget} from "./lib/TwofoldTypes.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

/// @title TwofoldPledge (Base Sepolia)
/// @notice One matcher's promise to match gifts to one cause. It is the callback recipient for `TwofoldReactive`,
///         holds the rules and counters, and pays matches straight from the matcher's wallet to the fixed payout cause.
/// @dev Each pledge is its own billed recipient: callbacks are paid from this contract's ETH balance (the gas tank).
///      Funds never rest here; the only USDC movement is `transferFrom(matcher, payoutCause, m)`.
contract TwofoldPledge is AbstractCallback, ReentrancyGuardTransient, ITwofoldEvents {
    using SafeERC20 for IERC20;

    /// @dev A delivered gift, kept in memory so `matchGift` stays within the stack limit.
    struct Gift {
        bytes32 key;
        uint256 originChainId;
        address token;
        address cause;
        address donor;
        uint256 amount;
        uint256 originTxHash;
        uint256 originLogIndex;
    }

    /// @notice A gift observed just before `endTime` may be delivered up to this long after it.
    uint256 public constant LATE_GRACE = 1 hours;
    /// @notice Max circle entries added plus removed per `setCircle` call; bounds the mirror update in `react` (ADR-018).
    uint256 public constant MAX_CIRCLE_BATCH = 20;
    /// @dev Basis points denominator for `ratioBps`.
    uint256 internal constant BPS = 10_000;

    /// @notice The account whose USDC allowance funds the matches.
    address public immutable matcher;
    /// @notice Factory registry used for self-match exclusion.
    ITwofoldRegistry public immutable factory;
    /// @notice Payout token (Base Sepolia USDC).
    IERC20 public immutable usdc;
    /// @notice The only recipient of matches. Fixed at construction (I-4).
    address public immutable payoutCause;

    PledgeConfig internal _cfg;
    /// @notice Lifecycle status.
    Status public status;
    /// @notice Set after an `Insufficient*` skip; cleared by the next match, `resume` or `refresh`.
    bool public needsFunds;
    /// @notice Start of the current period (unix seconds), as of the last state change.
    uint256 public periodStart;
    /// @notice Matched in the period starting at `periodStart`.
    uint256 public periodSpent;
    /// @notice Matched over the pledge's life.
    uint256 public totalSpent;
    /// @notice Number of matches paid.
    uint256 public matchCount;
    /// @notice Origin keys already processed (matched or skipped).
    mapping(bytes32 key => bool) public consumed;
    /// @notice The watched cause for an origin (chain, token); zero if not watched.
    mapping(uint256 chainId => mapping(address token => address cause)) public causeOf;
    /// @notice Circle allowlist (used when `circleOnly`).
    mapping(address donor => bool) public inCircle;

    /// @notice Caller is not the matcher.
    error NotMatcher();
    /// @notice The action is not allowed in the current status.
    error BadStatus();
    /// @notice Sending the gas-tank refund to the matcher failed.
    error RefundFailed();
    /// @notice `updateConfig` tried to change the watch list or payout cause (ADR-011).
    error ImmutableField();
    /// @notice A rule field is invalid; codes as in `TwofoldConfig`.
    /// @param code Failing validation code.
    error InvalidConfig(uint8 code);
    /// @notice `setCircle` changes more than `MAX_CIRCLE_BATCH` entries.
    /// @param size Entries in the call.
    error CircleBatchTooLarge(uint256 size);
    /// @notice A required address is zero.
    error ZeroAddress();
    /// @notice The watch list repeats a (chainId, token) pair (ADR-017).
    /// @param chainId Repeated chain.
    /// @param token Repeated token.
    error DuplicateTarget(uint256 chainId, address token);

    /// @param proxy_ Callback proxy on this chain (the only caller of `matchGift` and `pay`).
    /// @param reactive_ `TwofoldReactive` on Lasna (the only accepted injected callback sender).
    /// @param matcher_ The pledge's matcher.
    /// @param factory_ Registry for self-match exclusion.
    /// @param usdc_ Payout token.
    /// @param cfg_ Configuration, already validated by the factory.
    constructor(
        IPayable proxy_,
        address reactive_,
        address matcher_,
        ITwofoldRegistry factory_,
        IERC20 usdc_,
        PledgeConfig memory cfg_
    ) payable AbstractCallback(proxy_, reactive_) {
        if (
            address(proxy_) == address(0) || reactive_ == address(0) || matcher_ == address(0)
                || address(factory_) == address(0) || address(usdc_) == address(0) || cfg_.payoutCause == address(0)
        ) revert ZeroAddress();
        matcher = matcher_;
        factory = factory_;
        usdc = usdc_;
        payoutCause = cfg_.payoutCause;
        _cfg.payoutCause = cfg_.payoutCause;
        _storeRules(cfg_);
        _storeWatch(cfg_.watch);
        periodStart = block.timestamp;
    }

    /// @dev Restricts matcher controls.
    modifier onlyMatcher() {
        if (msg.sender != matcher) revert NotMatcher();
        _;
    }

    // ---- Reactive entry point --------------------------------------------------------------------------

    /// @notice Matches one gift. Called only through the callback proxy, on behalf of `TwofoldReactive`.
    /// @dev Implements TECH_SPEC §5.1 in order. Never reverts for business reasons: every outcome emits `Matched` or
    ///      `MatchSkipped`, because reverts are still billed and would give the reactive mirror no feedback.
    ///      Only the two auth checks revert.
    /// @param rvm_ Overwritten by Reactive with the requesting RC's address; must equal `_CALLBACK_SENDER`.
    /// @param originChainId Chain of the gift.
    /// @param token Token that emitted the gift's `Transfer`.
    /// @param cause The `Transfer` recipient; must be this pledge's cause on that chain (ADR-017).
    /// @param donor The `Transfer` sender.
    /// @param amount The `Transfer` amount.
    /// @param originTxHash Origin transaction hash, as Reactive reports it.
    /// @param originLogIndex Log index of the `Transfer`.
    function matchGift(
        address rvm_,
        uint256 originChainId,
        address token,
        address cause,
        address donor,
        uint256 amount,
        uint256 originTxHash,
        uint256 originLogIndex
    ) external nonReentrant onlyServiceProvider onlyCallbackSender(rvm_) {
        Gift memory g = Gift({
            key: keccak256(abi.encode(originChainId, originTxHash, originLogIndex)),
            originChainId: originChainId,
            token: token,
            cause: cause,
            donor: donor,
            amount: amount,
            originTxHash: originTxHash,
            originLogIndex: originLogIndex
        });
        // 1. idempotency: consumed on first delivery, whether it matches or skips (ADR-007)
        if (consumed[g.key]) {
            _skip(g, SkipReason.Duplicate);
            return;
        }
        consumed[g.key] = true;
        // 2-10. rules
        (uint256 m, SkipReason reason) = _evaluate(g);
        if (m == 0) {
            _skip(g, reason);
            return;
        }
        // 11-14. pay
        _payMatch(g, m);
    }

    // ---- Matcher controls ------------------------------------------------------------------------------

    /// @notice Stops matching until `resume`. Gifts during a pause are skipped, not matched later (US-04).
    function pause() external onlyMatcher {
        if (status != Status.Active) revert BadStatus();
        status = Status.Paused;
        emit Paused();
    }

    /// @notice Restarts matching after `pause` and clears `needsFunds`.
    function resume() external onlyMatcher {
        if (status != Status.Paused) revert BadStatus();
        status = Status.Active;
        needsFunds = false;
        emit Resumed();
    }

    /// @notice Clears `needsFunds` after the matcher re-approved or topped up, so the reactive mirror resumes sending
    ///         gifts. Emits `Resumed`. (An `Approval` from the matcher also clears the mirror's flag on its own.)
    function refresh() external onlyMatcher {
        if (status != Status.Active) revert BadStatus();
        needsFunds = false;
        emit Resumed();
    }

    /// @notice Edits caps, ratio, period, end time, min gift, circle flag and metadata (US-05). The watch list and
    ///         payout cause must equal the stored values (ADR-011). Allowed while Active or Paused.
    /// @param cfg The full new configuration.
    function updateConfig(PledgeConfig calldata cfg) external onlyMatcher {
        if (status != Status.Active && status != Status.Paused) revert BadStatus();
        if (cfg.payoutCause != payoutCause || keccak256(abi.encode(cfg.watch)) != keccak256(abi.encode(_cfg.watch))) {
            revert ImmutableField();
        }
        uint8 code = TwofoldConfig.ruleError(cfg, block.timestamp);
        if (code != 0) revert InvalidConfig(code);
        if (cfg.totalCap != 0 && cfg.totalCap <= totalSpent) revert InvalidConfig(TwofoldConfig.TOTAL_CAP_SPENT);
        _storeRules(cfg);
        emit ConfigUpdated(cfg);
    }

    /// @notice Adds and removes circle members (used when `circleOnly`). A donor in both lists ends up removed.
    /// @param add Donors to add.
    /// @param remove Donors to remove.
    function setCircle(address[] calldata add, address[] calldata remove) external onlyMatcher {
        if (status != Status.Active && status != Status.Paused) revert BadStatus();
        uint256 size = add.length + remove.length;
        if (size > MAX_CIRCLE_BATCH) revert CircleBatchTooLarge(size);
        for (uint256 i = 0; i < add.length; i++) {
            inCircle[add[i]] = true;
        }
        for (uint256 i = 0; i < remove.length; i++) {
            inCircle[remove[i]] = false;
        }
        emit CircleUpdated(add, remove);
    }

    /// @notice Ends the pledge for good: pays any proxy debt the tank can cover, refunds the rest of the tank to the
    ///         matcher, and emits `Closed` so the reactive contract drops its subscriptions (US-07).
    function close() external nonReentrant onlyMatcher {
        if (status == Status.Closed) revert BadStatus();
        status = Status.Closed;

        uint256 tank = address(this).balance;
        uint256 owed = _SERVICE_PROVIDER.debt(address(this));
        uint256 payDebt = owed < tank ? owed : tank;
        uint256 refund = tank - payDebt;
        // The proxy is the fixed, trusted service provider (a view call above); close is nonReentrant.
        // forge-lint: disable-next-line(reentrancy-events)
        emit Closed(refund);

        if (payDebt != 0) _pay(payable(address(_SERVICE_PROVIDER)), payDebt);
        if (refund != 0) {
            (bool ok,) = payable(matcher).call{value: refund}("");
            if (!ok) revert RefundFailed();
        }
    }

    // ---- Billing -----------------------------------------------------------------------------------

    /// @notice Pays any outstanding callback-proxy debt from the gas tank, so callbacks resume.
    function coverDebt() external {
        _coverDebt();
    }

    // ---- Views ---------------------------------------------------------------------------------------

    /// @notice The full configuration.
    /// @return The stored `PledgeConfig`.
    function config() external view returns (PledgeConfig memory) {
        return _cfg;
    }

    /// @notice The period as it stands at `block.timestamp` (rolled forward if the stored one has ended).
    /// @return start Period start.
    /// @return spent Matched in this period.
    /// @return remaining Left in this period; `type(uint256).max` when there is no period cap.
    function currentPeriod() external view returns (uint256 start, uint256 spent, uint256 remaining) {
        (start, spent) = _rolledPeriod();
        remaining = _remaining(_cfg.periodCap, spent);
    }

    /// @notice Lifetime amount left; `type(uint256).max` when there is no total cap.
    /// @return Remaining total.
    function remainingTotal() external view returns (uint256) {
        return _remaining(_cfg.totalCap, totalSpent);
    }

    /// @notice What a gift of `amount` would be matched with right now, ignoring donor and target checks.
    /// @param amount Gift amount (6 decimals).
    /// @return matchAmount Match that would be paid (0 if none).
    /// @return reasonIfZero Why nothing would be paid; meaningful only when `matchAmount == 0`.
    function previewMatch(uint256 amount) external view returns (uint256 matchAmount, SkipReason reasonIfZero) {
        if (status != Status.Active) return (0, SkipReason.NotActive);
        if (_expired()) return (0, SkipReason.Expired);
        if (amount < _cfg.minGift) return (0, SkipReason.BelowMinGift);
        (, uint256 spent) = _rolledPeriod();
        (matchAmount, reasonIfZero) = _clip(amount, spent);
        if (matchAmount == 0) return (0, reasonIfZero);
        if (usdc.allowance(matcher, address(this)) < matchAmount) return (0, SkipReason.InsufficientAllowance);
        if (usdc.balanceOf(matcher) < matchAmount) return (0, SkipReason.InsufficientBalance);
    }

    // ---- Internals -------------------------------------------------------------------------------------

    /// @dev Steps 2-10 of §5.1. Returns the match, or 0 and the skip reason. Rolls the period; sets `needsFunds`
    ///      on an allowance or balance shortfall.
    function _evaluate(Gift memory g) internal returns (uint256 m, SkipReason reason) {
        if (status != Status.Active) return (0, SkipReason.NotActive);
        if (_expired()) return (0, SkipReason.Expired);
        address c = causeOf[g.originChainId][g.token];
        if (c == address(0) || c != g.cause) return (0, SkipReason.TargetNotWatched);
        if (g.amount < _cfg.minGift) return (0, SkipReason.BelowMinGift);
        if (_isExcluded(g.donor, c)) return (0, SkipReason.DonorExcluded);
        if (_cfg.circleOnly && !inCircle[g.donor]) return (0, SkipReason.NotInCircle);
        _rollPeriod();
        (m, reason) = _clip(g.amount, periodSpent);
        if (m == 0) return (0, reason);
        if (usdc.allowance(matcher, address(this)) < m) {
            needsFunds = true;
            return (0, SkipReason.InsufficientAllowance);
        }
        if (usdc.balanceOf(matcher) < m) {
            needsFunds = true;
            return (0, SkipReason.InsufficientBalance);
        }
    }

    /// @dev Steps 11-14 of §5.1: effects, the single USDC movement, then events. Rolls back on a failed transfer.
    function _payMatch(Gift memory g, uint256 m) internal {
        bool neededFunds = needsFunds;
        periodSpent += m;
        totalSpent += m;
        matchCount += 1;
        needsFunds = false;

        // The only USDC movement this contract ever initiates (I-10). trySafe: a false return or revert is a skip.
        if (!usdc.trySafeTransferFrom(matcher, payoutCause, m)) {
            periodSpent -= m;
            totalSpent -= m;
            matchCount -= 1;
            needsFunds = neededFunds;
            _skip(g, SkipReason.TransferFailed);
            return;
        }

        // Events follow the transfer so Matched is only ever emitted for a payment that happened.
        // usdc is the fixed, trusted payout token and matchGift is nonReentrant.
        // forge-lint: disable-next-line(reentrancy-events)
        emit Matched(
            g.key,
            g.originChainId,
            g.donor,
            g.token,
            g.originTxHash,
            g.originLogIndex,
            g.amount,
            m,
            periodStart,
            periodSpent,
            totalSpent
        );
        uint256 cap = _cfg.totalCap;
        if (cap != 0 && totalSpent >= cap) {
            status = Status.Exhausted;
            // forge-lint: disable-next-line(reentrancy-events)
            emit Exhausted(totalSpent);
        }
    }

    /// @dev Emits `MatchSkipped` for `g`.
    function _skip(Gift memory g, SkipReason reason) internal {
        emit MatchSkipped(g.key, g.originChainId, g.donor, g.originTxHash, g.originLogIndex, g.amount, reason);
    }

    /// @dev Self-match exclusion (ADR-006, US-12): mints, this matcher, any matcher, any pledge (including this one),
    ///      the payout cause and the cause on the gift's chain are never matched.
    function _isExcluded(address donor, address chainCause) internal view returns (bool) {
        return donor == address(0) || donor == matcher || donor == chainCause || donor == payoutCause
            || donor == address(this) || factory.isMatcher(donor) || factory.isPledge(donor);
    }

    /// @dev Moves `periodStart` forward to the period containing now and resets `periodSpent` if it rolled.
    function _rollPeriod() internal {
        (uint256 start, uint256 spent) = _rolledPeriod();
        if (start != periodStart) {
            periodStart = start;
            periodSpent = spent;
        }
    }

    /// @dev Stores the editable rule fields (shared with `updateConfig`).
    function _storeRules(PledgeConfig memory cfg_) internal {
        _cfg.ratioBps = cfg_.ratioBps;
        _cfg.perGiftCap = cfg_.perGiftCap;
        _cfg.periodCap = cfg_.periodCap;
        _cfg.periodLength = cfg_.periodLength;
        _cfg.totalCap = cfg_.totalCap;
        _cfg.endTime = cfg_.endTime;
        _cfg.minGift = cfg_.minGift;
        _cfg.circleOnly = cfg_.circleOnly;
        _cfg.metadataURI = cfg_.metadataURI;
    }

    /// @dev Stores the watch list and the (chain, token) → cause lookup. One cause per (chain, token) (ADR-017).
    function _storeWatch(WatchTarget[] memory watch_) internal {
        for (uint256 i = 0; i < watch_.length; i++) {
            WatchTarget memory t = watch_[i];
            // Rejecting the whole config on a bad target is the point of this loop (constructor only, <= 6 targets).
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (t.cause == address(0) || t.token == address(0)) revert ZeroAddress();
            // forge-lint: disable-next-line(require-revert-in-loop)
            if (causeOf[t.chainId][t.token] != address(0)) revert DuplicateTarget(t.chainId, t.token);
            causeOf[t.chainId][t.token] = t.cause;
            _cfg.watch.push(t);
        }
    }

    /// @dev Whether the end time plus grace has passed.
    function _expired() internal view returns (bool) {
        uint64 end = _cfg.endTime;
        // End dates are day-scale; a few seconds of validator skew is irrelevant (LATE_GRACE is 1 hour).
        // forge-lint: disable-next-line(block-timestamp)
        return end != 0 && block.timestamp > uint256(end) + LATE_GRACE;
    }

    /// @dev The period start and spend as of now, without writing state.
    function _rolledPeriod() internal view returns (uint256 start, uint256 spent) {
        start = periodStart;
        spent = periodSpent;
        uint256 len = _cfg.periodLength;
        // Periods are days long; validator skew of seconds is irrelevant.
        // forge-lint: disable-next-line(block-timestamp)
        if (len != 0 && block.timestamp >= start + len) {
            // Floors to a whole number of periods on purpose, so period boundaries never drift.
            // forge-lint: disable-next-line(divide-before-multiply)
            start += ((block.timestamp - start) / len) * len;
            spent = 0;
        }
    }

    /// @dev `cap - spent`, saturating at 0; `type(uint256).max` when `cap == 0` (no cap).
    function _remaining(uint256 cap, uint256 spent) internal pure returns (uint256) {
        if (cap == 0) return type(uint256).max;
        return cap > spent ? cap - spent : 0;
    }

    /// @dev Match for `amount` after ratio, per-gift, period and total caps. Never reverts on overflow:
    ///      an overflowing `amount * ratioBps` is treated as unbounded and clipped by `perGiftCap` (I-3 still holds).
    function _clip(uint256 amount, uint256 spentInPeriod) internal view returns (uint256 m, SkipReason reason) {
        (bool ok, uint256 product) = Math.tryMul(amount, _cfg.ratioBps);
        m = ok ? product / BPS : type(uint256).max;
        m = Math.min(m, _cfg.perGiftCap);
        if (_cfg.periodCap != 0) {
            uint256 left = _remaining(_cfg.periodCap, spentInPeriod);
            if (left == 0) return (0, SkipReason.PeriodCapReached);
            m = Math.min(m, left);
        }
        if (_cfg.totalCap != 0) {
            uint256 left = _remaining(_cfg.totalCap, totalSpent);
            if (left == 0) return (0, SkipReason.TotalCapReached);
            m = Math.min(m, left);
        }
    }
}
