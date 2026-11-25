// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ChallengeConfig, ChallengeStatus, ITwofoldEvents} from "./lib/TwofoldTypes.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

/// @title TwofoldChallenge (Base Sepolia)
/// @notice A challenge grant: the sponsor gives `grant` to the cause, once, when donors raise `goal` on any watched chain
///         by `deadline`. Only `TwofoldChallengeReactive` (Lasna) sees gifts on every chain, so it keeps the running total
///         and calls `unlock` when the goal is reached, and `expire` (from a Cron tick) when the deadline has passed.
/// @dev Same money rules as a pledge: the only USDC movement is `transferFrom(sponsor, payoutCause, grant)`, once; ETH
///      only pays callbacks or goes back to the sponsor. The grant amount, cause and deadline are immutable.
contract TwofoldChallenge is AbstractCallback, ReentrancyGuardTransient, ITwofoldEvents {
    using SafeERC20 for IERC20;

    /// @notice A goal reached just before the deadline may be delivered up to this long after it.
    uint256 public constant LATE_GRACE = 1 hours;
    /// @notice How long an unlocked-but-unfunded grant stays payable (same as a pledge's owed window).
    uint256 public constant OWE_WINDOW = 14 days;
    /// @dev Unlock-skip reasons (`UnlockSkipped`).
    uint8 internal constant NOT_ACTIVE = 1;
    uint8 internal constant TOO_LATE = 2;
    uint8 internal constant BELOW_GOAL = 3;
    uint8 internal constant TOO_FEW_DONORS = 4;

    /// @notice The account whose USDC allowance funds the grant.
    address public immutable sponsor;
    /// @notice Payout token (Base Sepolia USDC).
    IERC20 public immutable usdc;
    /// @notice The only recipient of the grant.
    address public immutable payoutCause;
    /// @notice What donors must raise across chains.
    uint256 public immutable goal;
    /// @notice Paid once when the goal is reached.
    uint256 public immutable grant;
    /// @notice Distinct donors with a counted gift required before the grant unlocks.
    uint32 public immutable minDonors;
    /// @notice Gifts after this don't count; the challenge expires after it (plus grace) without an unlock.
    uint64 public immutable deadline;

    ChallengeConfig internal _cfg;
    /// @notice Lifecycle status.
    ChallengeStatus public status;
    /// @notice Set when the goal was reached but the sponsor couldn't fund the grant; 0 otherwise.
    uint64 public owedUntil;
    /// @notice Total raised (as reported by the reactive contract) when the grant was paid.
    uint256 public raisedAtUnlock;

    /// @notice Caller is not the sponsor.
    error NotSponsor();
    /// @notice The action is not allowed in the current status.
    error BadStatus();
    /// @notice Sending the gas-tank refund to the sponsor failed.
    error RefundFailed();
    /// @notice A required address is zero.
    error ZeroAddress();

    /// @param proxy_ Callback proxy on this chain.
    /// @param reactive_ `TwofoldChallengeReactive` on Lasna (the only accepted injected callback sender).
    /// @param sponsor_ The sponsor.
    /// @param usdc_ Payout token.
    /// @param cfg_ Configuration, already validated by the challenge factory.
    constructor(IPayable proxy_, address reactive_, address sponsor_, IERC20 usdc_, ChallengeConfig memory cfg_)
        payable
        AbstractCallback(proxy_, reactive_)
    {
        if (
            address(proxy_) == address(0) || reactive_ == address(0) || sponsor_ == address(0)
                || address(usdc_) == address(0) || cfg_.payoutCause == address(0)
        ) revert ZeroAddress();
        sponsor = sponsor_;
        usdc = usdc_;
        payoutCause = cfg_.payoutCause;
        goal = cfg_.goal;
        grant = cfg_.grant;
        deadline = cfg_.deadline;
        minDonors = cfg_.minDonors;
        _cfg.payoutCause = cfg_.payoutCause;
        _cfg.goal = cfg_.goal;
        _cfg.grant = cfg_.grant;
        _cfg.deadline = cfg_.deadline;
        _cfg.minGift = cfg_.minGift;
        _cfg.maxPerDonor = cfg_.maxPerDonor;
        _cfg.minDonors = cfg_.minDonors;
        _cfg.circleOnly = cfg_.circleOnly;
        _cfg.circle = cfg_.circle;
        _cfg.metadataURI = cfg_.metadataURI;
        for (uint256 i = 0; i < cfg_.watch.length; i++) {
            _cfg.watch.push(cfg_.watch[i]);
        }
    }

    modifier onlySponsor() {
        if (msg.sender != sponsor) revert NotSponsor();
        _;
    }

    // ---- Reactive entry points ---------------------------------------------------------------------------------

    /// @notice Pays the grant once the goal is reached. Called only through the callback proxy for
    ///         `TwofoldChallengeReactive`. Never reverts for business reasons; every outcome emits an event.
    /// @param rvm_ Overwritten by Reactive with the requesting RC's address; must equal `_CALLBACK_SENDER`.
    /// @param raised Total raised across chains, as the reactive contract counted it.
    /// @param giftCount Gifts counted.
    /// @param donors Distinct donors counted; must be at least `minDonors`.
    /// @param lastGiftKey Origin key of the gift that reached the goal.
    function unlock(address rvm_, uint256 raised, uint256 giftCount, uint256 donors, bytes32 lastGiftKey)
        external
        nonReentrant
        onlyServiceProvider
        onlyCallbackSender(rvm_)
    {
        if (status != ChallengeStatus.Active) return _skipUnlock(NOT_ACTIVE);
        if (raised < goal) return _skipUnlock(BELOW_GOAL);
        if (donors < minDonors) return _skipUnlock(TOO_FEW_DONORS);
        uint64 owed = owedUntil;
        // Deadlines and windows are day-scale; validator skew is irrelevant.
        // forge-lint: disable-next-line(block-timestamp)
        if (owed == 0 ? block.timestamp > uint256(deadline) + LATE_GRACE : block.timestamp > owed) {
            return _skipUnlock(TOO_LATE);
        }
        if (usdc.allowance(sponsor, address(this)) < grant || usdc.balanceOf(sponsor) < grant) {
            return _owe(raised, owed);
        }
        status = ChallengeStatus.Unlocked;
        raisedAtUnlock = raised;
        // The only USDC movement this contract ever initiates. A failed transfer leaves the grant owed.
        if (!usdc.trySafeTransferFrom(sponsor, payoutCause, grant)) {
            status = ChallengeStatus.Active;
            raisedAtUnlock = 0;
            return _owe(raised, owed);
        }
        // usdc is the fixed payout token and unlock is nonReentrant.
        // forge-lint: disable-next-line(reentrancy-events)
        emit ChallengeUnlocked(raised, giftCount, grant, lastGiftKey);
    }

    /// @notice Ends a challenge whose deadline (or owed window) has passed without an unlock, and refunds the gas tank
    ///         minus what this callback will cost. Called by `TwofoldChallengeReactive` from a Cron tick.
    /// @param rvm_ Overwritten by Reactive with the requesting RC's address.
    function expire(address rvm_) external nonReentrant onlyServiceProvider onlyCallbackSender(rvm_) {
        uint256 gasStart = gasleft();
        if (status != ChallengeStatus.Active) return;
        uint256 end = owedUntil != 0 ? owedUntil : uint256(deadline) + LATE_GRACE;
        // forge-lint: disable-next-line(block-timestamp)
        if (block.timestamp <= end) return;
        status = ChallengeStatus.Expired;
        // Keep twice this callback's cost (plus any debt) so the proxy can still bill it.
        uint256 keep = (gasStart - gasleft() + 100_000) * tx.gasprice * 2 + _SERVICE_PROVIDER.debt(address(this));
        uint256 tank = address(this).balance;
        uint256 refund = tank > keep ? tank - keep : 0;
        // forge-lint: disable-next-line(reentrancy-events)
        emit ChallengeExpired(refund);
        if (refund != 0) {
            // A failed refund must not revert the (billed) callback; the sponsor can still `close` to recover it.
            // forge-lint: disable-next-line(unchecked-call)
            (bool ok,) = payable(sponsor).call{value: refund}("");
            ok;
        }
    }

    // ---- Sponsor controls ----------------------------------------------------------------------------------------

    /// @notice Ends the challenge (or, after an unlock or expiry, recovers the rest of the tank): pays any proxy debt the
    ///         tank can cover and refunds the rest to the sponsor.
    function close() external nonReentrant onlySponsor {
        if (status == ChallengeStatus.Closed) revert BadStatus();
        status = ChallengeStatus.Closed;
        uint256 tank = address(this).balance;
        uint256 owed = _SERVICE_PROVIDER.debt(address(this));
        uint256 payDebt = owed < tank ? owed : tank;
        uint256 refund = tank - payDebt;
        // forge-lint: disable-next-line(reentrancy-events)
        emit Closed(refund);
        if (payDebt != 0) _pay(payable(address(_SERVICE_PROVIDER)), payDebt);
        if (refund != 0) {
            (bool ok,) = payable(sponsor).call{value: refund}("");
            if (!ok) revert RefundFailed();
        }
    }

    /// @notice Pays any outstanding callback-proxy debt from the gas tank.
    function coverDebt() external {
        _coverDebt();
    }

    // ---- Views ---------------------------------------------------------------------------------------------------

    /// @notice The full configuration.
    /// @return The stored `ChallengeConfig`.
    function config() external view returns (ChallengeConfig memory) {
        return _cfg;
    }

    // ---- Internals -----------------------------------------------------------------------------------------------

    function _skipUnlock(uint8 reason) internal {
        emit UnlockSkipped(reason);
    }

    /// @dev Records the grant as owed (first time only) and reports it so the reactive contract retries.
    function _owe(uint256 raised, uint64 owed) internal {
        if (owed == 0) {
            // A timestamp 14 days ahead fits in uint64 for the next ~500 billion years.
            // forge-lint: disable-next-line(unsafe-typecast)
            owed = uint64(block.timestamp + OWE_WINDOW);
            owedUntil = owed;
        }
        emit ChallengeOwed(raised, owed);
    }
}
