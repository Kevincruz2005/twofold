import type { SkipReasonName } from "./state";

/** Every reason a gift was not matched, in plain words. Used by receipts, the feed, the hero and the docs. */
export const SKIP_TEXT: Record<SkipReasonName | "Forgiven", string> = {
  Duplicate: "already handled",
  NotActive: "pledge was paused or ended",
  Expired: "after the end date",
  TargetNotWatched: "not a watched cause",
  BelowMinGift: "below the smallest gift matched",
  DonorExcluded: "from a sponsor, a promise contract or the cause itself",
  NotInCircle: "donor not in the circle",
  PeriodCapReached: "monthly cap reached",
  TotalCapReached: "total cap reached",
  InsufficientAllowance: "sponsor's allowance too low",
  InsufficientBalance: "sponsor's balance too low",
  TransferFailed: "the USDC transfer failed",
  DonorCapReached: "this donor reached the per-donor cap",
  OwedExpired: "owed, but not refilled within 14 days",
  Forgiven: "owed, then released by the sponsor",
};
