// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ITwofoldRegistry} from "./interfaces/ITwofoldRegistry.sol";
import {ITwofoldEvents, PledgeConfig, SkipReason, Status, WatchTarget} from "./lib/TwofoldTypes.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

/// @title TwofoldPledge (Base Sepolia)
/// @notice One matcher's promise to match gifts to one cause. It is the callback recipient for `TwofoldReactive`,
///         holds the rules and counters, and pays matches straight from the matcher's wallet to the fixed payout cause.
/// @dev Each pledge is its own billed recipient: callbacks are paid from this contract's ETH balance (the gas tank).
///      Funds never rest here; the only USDC movement is `transferFrom(matcher, payoutCause, m)`.
contract TwofoldPledge is AbstractCallback, ITwofoldEvents {
    /// @notice A gift observed just before `endTime` may be delivered up to this long after it.
    uint256 public constant LATE_GRACE = 1 hours;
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
