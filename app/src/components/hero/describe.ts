import { SKIP_TEXT } from "@/components/card/TwinFeed";
import { amountText } from "@/lib/format";
import type { GiftEvent } from "@/lib/feed";
import type { SkipReasonName } from "@/lib/state";

export const seconds = (ms?: number) => (ms === undefined ? "—" : `${(ms / 1000).toFixed(1)} s`);
export const reasonText = (r?: string) =>
  SKIP_TEXT[(r ?? "Duplicate") as SkipReasonName | "Forgiven"] ?? "see the receipt";

/** What the counter pill says for an event: two halves, a tone, and the number it counts up to (micro-USDC). */
export function counterOf(e: GiftEvent): {
  tone: "matched" | "owed" | "skipped";
  target: bigint | null;
  left: string;
  right: string;
} {
  if (e.kind === "challenge" && e.challenge) {
    const c = e.challenge;
    return c.unlocked
      ? { tone: "matched", target: c.grantMicro, left: "", right: "goal reached" }
      : {
          tone: "skipped",
          target: null,
          left: "goal not reached",
          right: `${amountText(c.raisedMicro)} of ${amountText(c.goalMicro)}`,
        };
  }
  const paid = e.matches.filter((m) => m.status === "matched").reduce((n, m) => n + m.paidMicro, 0n);
  if (e.kind === "owed" && !e.matches.some((m) => m.paidLaterTx)) {
    const owedMicro = e.matches.reduce((n, m) => n + (m.status === "owed" ? e.amountMicro : 0n), 0n);
    return { tone: "owed", target: null, left: `owed ${amountText(owedMicro)} USDC`, right: "until refill" };
  }
  if (e.kind === "skipped")
    return { tone: "skipped", target: null, left: "no match", right: reasonText(e.matches[0]?.reason) };
  return { tone: "matched", target: paid, left: "", right: seconds(e.latencyMs) };
}

/** The same event in words, for the visually hidden list beside the animation. */
export function describeEvent(e: GiftEvent): string {
  const cause = e.causeName;
  const lead = e.sample ? "Sample illustration: " : "";
  if (e.kind === "challenge" && e.challenge) {
    const c = e.challenge;
    return `${lead}Challenge for ${cause}: raised ${amountText(c.raisedMicro)} of ${amountText(c.goalMicro)} USDC across ${e.chainName}${c.unlocked ? `, goal reached, grant of ${amountText(c.grantMicro)} USDC paid` : ", goal not reached yet"}.`;
  }
  const gift = `${lead}A gift of ${amountText(e.amountMicro)} USDC on ${e.chainName} to ${cause}`;
  if (e.kind === "skipped") return `${gift} was not matched: ${reasonText(e.matches[0]?.reason)}.`;
  const later = e.matches.find((m) => m.paidLaterTx);
  if (e.kind === "owed" && !later)
    return `${gift} is owed by ${e.matches[0]?.sponsorLabel}; it is paid automatically when the sponsor refills.`;
  const paid = e.matches.filter((m) => m.status === "matched");
  const total = paid.reduce((n, m) => n + m.paidMicro, 0n);
  return `${gift} was matched with ${amountText(total)} USDC by ${paid.map((m) => m.sponsorLabel).join(" and ")}${later ? " after a refill" : ""}${e.latencyMs !== undefined ? `, ${seconds(e.latencyMs)} after the gift` : ""}.`;
}
