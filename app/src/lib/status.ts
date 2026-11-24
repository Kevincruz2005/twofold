import type { PledgeState } from "./state";

/** The status vocabulary of PRD §8, verbatim. */
export const STATUS_LABELS = [
  "Matching",
  "Paused by you",
  "Paused: needs funds",
  "Paused: needs gas",
  "Monthly cap reached",
  "Exhausted",
  "Ended",
  "Closed",
] as const;
export type StatusLabel = (typeof STATUS_LABELS)[number];

/** Live readings that events alone can't give. All optional: without them the chip uses events only. */
export interface Health {
  /** USDC allowance matcher → pledge. */
  allowance?: bigint;
  /** Matcher's USDC balance. */
  balance?: bigint;
  /** Pledge ETH balance (gas tank). */
  tankWei?: bigint;
  /** Callback proxy debt of the pledge. */
  debtWei?: bigint;
  /** Cost of the last callback, for the "tank below 3 callbacks" warning. */
  lastCallbackCostWei?: bigint;
}

const LATE_GRACE = 3600;

/** Spend in the current period, rolled forward to `now` like the contract does. */
export function spentThisPeriod(p: PledgeState, now: number): bigint {
  const len = BigInt(p.rules.periodLength);
  if (len === 0n || p.periodStart === 0n) return p.periodSpent;
  return BigInt(now) >= p.periodStart + len ? 0n : p.periodSpent;
}

/**
 * Status chip, in TECH_SPEC §10 priority: Closed > Exhausted > Ended > Paused by you > Paused: needs gas >
 * Paused: needs funds > Monthly cap reached > Matching.
 */
export function statusChip(p: PledgeState, now: number, h: Health = {}): StatusLabel {
  if (p.status === "Closed") return "Closed";
  if (p.status === "Exhausted") return "Exhausted";
  if (p.rules.endTime > 0 && now > p.rules.endTime + LATE_GRACE) return "Ended";
  if (p.status === "Paused") return "Paused by you";
  if (p.gasLow || needsGas(h)) return "Paused: needs gas";
  if (needsFunds(p, now, h)) return "Paused: needs funds";
  if (p.rules.periodCap > 0n && spentThisPeriod(p, now) >= p.rules.periodCap) return "Monthly cap reached";
  return "Matching";
}

export function needsGas(h: Health): boolean {
  if (h.debtWei !== undefined && h.debtWei > 0n) return true;
  if (h.tankWei !== undefined && h.lastCallbackCostWei !== undefined) return h.tankWei < 3n * h.lastCallbackCostWei;
  return false;
}

/** The pledge reported a funds skip that isn't cleared yet, or the matcher can't cover the next full match right now. */
export function needsFunds(p: PledgeState, now: number, h: Health): boolean {
  if (p.needsFunds && !fundsSkipCleared(p, now, h)) return true;
  const next = nextFullMatch(p, now);
  if (next === 0n) return false;
  if (h.allowance !== undefined && h.allowance < next) return true;
  if (h.balance !== undefined && h.balance < next) return true;
  return false;
}

/** Whether the live readings cover the next full match. Unknown readings count as not covered. */
function covers(h: Health, next: bigint): boolean {
  return h.allowance !== undefined && h.balance !== undefined && h.allowance >= next && h.balance >= next;
}

/**
 * An allowance skip the matcher has since fixed by re-approving. Raising an allowance always emits `Approval`, and the
 * reactive mirror resumes sending gifts on a non-zero `Approval` from the matcher, so no manual step is needed.
 */
export function fundsSkipCleared(p: PledgeState, now: number, h: Health): boolean {
  return p.needsFunds && p.fundsShortfall === "allowance" && covers(h, nextFullMatch(p, now));
}

/**
 * A balance skip the matcher has since covered. Receiving USDC emits no `Approval`, so the mirror keeps holding gifts
 * until the matcher calls `refresh()`: the dashboard offers a Resume button for exactly this case.
 */
export function needsManualResume(p: PledgeState, now: number, h: Health): boolean {
  return p.status === "Active" && p.needsFunds && p.fundsShortfall === "balance" && covers(h, nextFullMatch(p, now));
}

/** The largest single match the rules still allow (per-gift cap, period and total headroom). */
export function nextFullMatch(p: PledgeState, now: number): bigint {
  let m = p.rules.perGiftCap;
  if (p.rules.periodCap > 0n) {
    const left = p.rules.periodCap - spentThisPeriod(p, now);
    m = left < m ? left : m;
  }
  if (p.rules.totalCap > 0n) {
    const left = p.rules.totalCap - p.totalSpent;
    m = left < m ? left : m;
  }
  return m > 0n ? m : 0n;
}

/** Whether the chip means "not matching right now", for styling (colour is never the only signal). */
export function isWarning(s: StatusLabel): boolean {
  return s !== "Matching";
}
