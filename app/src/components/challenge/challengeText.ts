import { ORIGINS } from "@/lib/chains";
import type { ChallengeState } from "@/lib/challenges";
import { usd } from "@/lib/format";

/** "Gives $3 to the cause once donors raise $3 on Ethereum, Base and Unichain by 2026-12-01 (testnets)." */
export function challengeSentence(c: ChallengeState): string {
  const chains = ORIGINS.filter((o) => c.watch.some((w) => w.chainId === o.chain.id)).map((o) => o.short);
  const list =
    chains.length <= 1 ? chains.join("") : `${chains.slice(0, -1).join(", ")} and ${chains[chains.length - 1]}`;
  const by = new Date(c.deadline * 1000).toISOString().slice(0, 16).replace("T", " ");
  return `Gives ${usd(c.grant)} to the cause once donors raise ${usd(c.goal)} on ${list} by ${by} UTC (testnets).`;
}

/** "2 of 3 donors · largest share 67%", with the donor count the challenge needs; empty before any gift counts. */
export function donorSummary(c: ChallengeState): string {
  const parts = [`${c.donors} of ${c.minDonors} donors`];
  if (c.largestShareBps > 0) parts.push(`largest share ${Math.round(c.largestShareBps / 100)}%`);
  return parts.join(" · ");
}

/** The plain-language rule for who counts. */
export function donorRuleText(c: ChallengeState): string {
  if (c.circleOnly) return `Only ${c.circleSize} listed address${c.circleSize === 1 ? "" : "es"} count.`;
  return c.maxPerDonor > 0n
    ? `Anyone counts, each up to ${usd(c.maxPerDonor)}; at least ${c.minDonors} different donors.`
    : `Anyone counts; at least ${c.minDonors} different donors.`;
}

/** A small "Circle" tag text for circle-only challenges, '' otherwise. */
export function circleChip(c: ChallengeState): string {
  return c.circleOnly ? "Circle" : "";
}

/** The chip label for a challenge, in the same plain style as pledge chips. */
export function challengeChip(c: ChallengeState, now: number): string {
  if (c.status === "Unlocked") return "Unlocked";
  if (c.status === "Expired") return "Ended";
  if (c.status === "Closed") return "Closed";
  if (c.owedUntil) return "Paused: needs funds";
  if (now > c.deadline) return "Ended";
  return "Raising";
}
