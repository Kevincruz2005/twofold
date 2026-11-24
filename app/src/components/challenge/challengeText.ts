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

/** The chip label for a challenge, in the same plain style as pledge chips. */
export function challengeChip(c: ChallengeState, now: number): string {
  if (c.status === "Unlocked") return "Unlocked";
  if (c.status === "Expired") return "Ended";
  if (c.status === "Closed") return "Closed";
  if (c.owedUntil) return "Paused: needs funds";
  if (now > c.deadline) return "Ended";
  return "Raising";
}
