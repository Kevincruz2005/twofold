// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @notice A (chain, token, cause) that a pledge watches for gifts.
struct WatchTarget {
    /// @dev 11155111 (Ethereum Sepolia), 84532 (Base Sepolia) or 1301 (Unichain Sepolia).
    uint256 chainId;
    /// @dev Official USDC on that chain (validated by the factory's registry).
    address token;
    /// @dev The cause's address on that chain.
    address cause;
}

/// @notice Everything that defines a pledge. Emitted in full in `PledgeCreated` and `ConfigUpdated`.
struct PledgeConfig {
    /// @dev Cause's address on Base Sepolia. All matches go here. Immutable after creation.
    address payoutCause;
    /// @dev 10_000 = 1:1. 1 <= ratioBps <= 30_000.
    uint16 ratioBps;
    /// @dev Max match per gift (USDC, 6 decimals). > 0.
    uint256 perGiftCap;
    /// @dev Max matched per period. 0 = no period cap.
    uint256 periodCap;
    /// @dev Period length in seconds (default 30 days). Must be > 0 when periodCap > 0.
    uint32 periodLength;
    /// @dev Lifetime cap. 0 = none (standing pledge).
    uint256 totalCap;
    /// @dev Unix seconds. 0 = no end.
    uint64 endTime;
    /// @dev Gifts below this are ignored (dust filter). >= 1e4 (0.01 USDC).
    uint256 minGift;
    /// @dev Match only gifts from the circle allowlist.
    bool circleOnly;
    /// @dev Max matched per donor per period, counted across every chain. 0 = none. Needs a periodLength.
    uint256 perDonorCap;
    /// @dev 1..6 targets. Immutable after creation (ADR-011).
    WatchTarget[] watch;
    /// @dev Cause name and per-chain address sources (JSON). Display only. <= 512 bytes.
    string metadataURI;
}

/// @notice Lifecycle of a pledge. `needsFunds` and expiry are tracked separately.
enum Status {
    Active,
    Paused,
    Exhausted,
    Closed
}

/// @notice Why `matchGift` did not pay. Order is part of the event ABI: append only.
enum SkipReason {
    /// @dev Origin log already processed (ignored for reservation accounting).
    Duplicate,
    /// @dev Paused, exhausted or closed.
    NotActive,
    /// @dev block.timestamp > endTime + LATE_GRACE.
    Expired,
    /// @dev (originChainId, token) not in the watch list.
    TargetNotWatched,
    BelowMinGift,
    /// @dev Zero address, this matcher, any matcher, any pledge, the payout cause, or this chain's cause.
    DonorExcluded,
    NotInCircle,
    PeriodCapReached,
    TotalCapReached,
    /// @dev Sets needsFunds.
    InsufficientAllowance,
    /// @dev Sets needsFunds.
    InsufficientBalance,
    /// @dev transferFrom returned false or reverted; counters rolled back.
    TransferFailed,
    /// @dev This donor already reached `perDonorCap` in the current period (v2).
    DonorCapReached,
    /// @dev An owed gift was delivered after its `owedUntil` (v2, ADR-022).
    OwedExpired
}

/// @title Twofold events
/// @notice Every event the factory, pledges and reactive contract emit. The UI and `verify.ts` rebuild all state from these,
///         and `TwofoldReactive` uses their selectors as subscription topics.
interface ITwofoldEvents {
    // ---- factory ---------------------------------------------------------------------------------

    /// @notice A pledge was created.
    /// @param pledge The new TwofoldPledge.
    /// @param matcher Its matcher (the creator).
    /// @param config Its full configuration. The only non-indexed field, so `abi.decode(data, (PledgeConfig))` reads it.
    event PledgeCreated(address indexed pledge, address indexed matcher, PledgeConfig config);

    /// @notice The factory owner registered the official USDC for a chain.
    /// @param chainId Chain the token lives on.
    /// @param usdc Token address.
    event UsdcRegistered(uint256 indexed chainId, address indexed usdc);

    // ---- pledge ----------------------------------------------------------------------------------

    /// @notice A gift was matched and the match was paid to the payout cause.
    /// @param key keccak256(abi.encode(originChainId, originTxHash, originLogIndex)).
    /// @param originChainId Chain of the gift.
    /// @param donor Sender of the gift.
    /// @param token Token of the gift (USDC on the origin chain).
    /// @param originTxHash Origin transaction hash, as Reactive reports it (uint256).
    /// @param originLogIndex Log index of the gift's Transfer in its block.
    /// @param giftAmount Gift amount (6 decimals).
    /// @param matchAmount Amount paid (6 decimals), after ratio and caps.
    /// @param periodStart Start of the current period (unix seconds).
    /// @param periodSpent Matched in the current period, including this match.
    /// @param totalSpent Matched over the pledge's life, including this match.
    event Matched(
        bytes32 indexed key,
        uint256 indexed originChainId,
        address indexed donor,
        address token,
        uint256 originTxHash,
        uint256 originLogIndex,
        uint256 giftAmount,
        uint256 matchAmount,
        uint256 periodStart,
        uint256 periodSpent,
        uint256 totalSpent
    );

    /// @notice A delivered gift was not matched.
    /// @param key keccak256(abi.encode(originChainId, originTxHash, originLogIndex)).
    /// @param originChainId Chain of the gift.
    /// @param donor Sender of the gift.
    /// @param originTxHash Origin transaction hash (uint256).
    /// @param originLogIndex Log index of the gift's Transfer.
    /// @param giftAmount Gift amount (6 decimals).
    /// @param reason Why it was skipped.
    event MatchSkipped(
        bytes32 indexed key,
        uint256 indexed originChainId,
        address indexed donor,
        uint256 originTxHash,
        uint256 originLogIndex,
        uint256 giftAmount,
        SkipReason reason
    );

    /// @notice A gift was skipped only because the matcher's allowance or balance was short. The pledge keeps it
    ///         retryable until `owedUntil`; the reactive contract holds it and re-sends it when funds return (ADR-022).
    ///         Carries the full gift so the reactive contract can rebuild the callback.
    /// @param key keccak256(abi.encode(originChainId, originTxHash, originLogIndex)).
    /// @param originChainId Chain of the gift.
    /// @param donor Sender of the gift.
    /// @param token Token of the gift.
    /// @param cause Recipient of the gift on its chain.
    /// @param originTxHash Origin transaction hash (uint256).
    /// @param originLogIndex Log index of the gift's Transfer.
    /// @param giftAmount Gift amount (6 decimals).
    /// @param owedUntil Last moment (unix seconds) the gift can still be matched.
    event MatchOwed(
        bytes32 indexed key,
        uint256 indexed originChainId,
        address indexed donor,
        address token,
        address cause,
        uint256 originTxHash,
        uint256 originLogIndex,
        uint256 giftAmount,
        uint64 owedUntil
    );

    /// @notice The matcher released an owed gift; it will not be matched.
    /// @param key The owed gift's origin key.
    event OwedForgiven(bytes32 indexed key);

    /// @notice The gas tank covers only a few more callbacks; the reactive contract holds new gifts until a top-up.
    /// @param tankWei Tank balance after the callback that noticed it.
    /// @param callbackCostWei Estimated cost of one callback at the current gas price.
    event GasLow(uint256 tankWei, uint256 callbackCostWei);

    /// @notice ETH was added to the gas tank after `GasLow`; held gifts can be sent again.
    /// @param tankWei Tank balance after the top-up.
    event TankToppedUp(uint256 tankWei);

    /// @notice The matcher paused the pledge.
    event Paused();

    /// @notice The matcher resumed the pledge, or cleared `needsFunds` with `refresh`.
    event Resumed();

    /// @notice The matcher edited the editable fields. Watch list and payout cause are unchanged (ADR-011).
    /// @param config The full configuration after the edit.
    event ConfigUpdated(PledgeConfig config);

    /// @notice The matcher changed the circle allowlist.
    /// @param added Donors added.
    /// @param removed Donors removed.
    event CircleUpdated(address[] added, address[] removed);

    /// @notice The total cap was reached; the pledge stops matching.
    /// @param totalSpent Final lifetime total (equals totalCap).
    event Exhausted(uint256 totalSpent);

    /// @notice The matcher closed the pledge and the gas tank was refunded.
    /// @param refundedWei ETH returned to the matcher.
    event Closed(uint256 refundedWei);

    // ---- reactive (ADR-016) ----------------------------------------------------------------------

    /// @notice The reactive contract is holding a gift for a pledge that can't pay right now (funds or gas) and will
    ///         send it again when the pledge recovers (ADR-022).
    /// @param pledge The pledge.
    /// @param originKey The gift's origin key.
    /// @param expiresAt When the reactive contract drops it if still unsent.
    event GiftHeld(address indexed pledge, bytes32 indexed originKey, uint64 expiresAt);

    /// @notice A held gift left the queue without being sent.
    /// @param pledge The pledge.
    /// @param originKey The gift's origin key.
    /// @param reason 0 = expired, 1 = queue full, 2 = forgiven, 3 = pledge ended.
    event HeldGiftDropped(address indexed pledge, bytes32 indexed originKey, uint8 reason);

    /// @notice The reactive contract requested a `matchGift` callback for a gift (one event per pledge).
    ///         Lets scripts find the Lasna transaction for an origin log with `eth_getLogs`.
    /// @param pledge Callback recipient.
    /// @param originKey keccak256(abi.encode(originChainId, originTxHash, originLogIndex)), equal to `Matched.key`.
    /// @param originChainId Chain of the gift.
    /// @param originTxHash Origin transaction hash (uint256).
    /// @param originLogIndex Log index of the gift's Transfer.
    /// @param reserved Match amount reserved in the mirror for this request.
    event GiftForwarded(
        address indexed pledge,
        bytes32 indexed originKey,
        uint256 originChainId,
        uint256 originTxHash,
        uint256 originLogIndex,
        uint256 reserved
    );
}
