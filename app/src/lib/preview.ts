import type { Address } from "viem";
import type { PledgeState } from "./state";
import { nextFullMatch, statusChip } from "./status";

const BPS = 10_000n;

/** What one pledge would match for a gift of `amount` right now, ignoring the sponsor's funds (revocable). Pure. */
export function previewOne(p: PledgeState, amount: bigint, now: number, donor?: Address): bigint {
  if (statusChip(p, now) !== "Matching" && statusChip(p, now) !== "Paused: needs funds") return 0n;
  if (p.status !== "Active" || amount < p.rules.minGift) return 0n;
  if (p.rules.endTime > 0 && now > p.rules.endTime) return 0n;
  const byRatio = (amount * BigInt(p.rules.ratioBps)) / BPS;
  const room = nextFullMatch(p, now); // per-gift, period and lifetime headroom
  const m = byRatio < room ? byRatio : room;
  if (p.rules.circleOnly && (!donor || !p.circle.some((a) => a.toLowerCase() === donor.toLowerCase()))) return 0n;
  return m > 0n ? m : 0n;
}

/** Every active pledge on a cause and what a gift of `amount` would unlock from each. Pure. */
export function previewCause(pledges: readonly PledgeState[], cause: Address, amount: bigint, now: number) {
  const onCause = pledges.filter(
    (p) =>
      p.payoutCause.toLowerCase() === cause.toLowerCase() ||
      p.watch.some((w) => w.cause.toLowerCase() === cause.toLowerCase()),
  );
  const each = onCause.map((p) => ({ pledge: p, match: previewOne(p, amount, now) }));
  return {
    pledges: onCause,
    each,
    total: each.reduce((s, x) => s + x.match, 0n),
    sponsors: each.filter((x) => x.match > 0n).length,
  };
}
