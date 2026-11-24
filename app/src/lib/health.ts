import { formatEther } from "viem";
import { usd } from "./format";
import type { PledgeState } from "./state";
import { fundsSkipCleared, needsManualResume, nextFullMatch, type Health } from "./status";

export interface Warning {
  level: "stop" | "warn";
  text: string;
}

/** Matches the gas tank still covers at the current cost per callback, if known. */
export function callbacksLeft(h: Health): bigint | undefined {
  if (h.tankWei === undefined || !h.lastCallbackCostWei) return undefined;
  return h.tankWei / h.lastCallbackCostWei;
}

/**
 * Warnings for the matcher dashboard, most urgent first. Gas and funds warnings start early (under 10 matches of gas,
 * under three full matches of allowance) so the matcher can act before callbacks stop.
 */
export function healthWarnings(p: PledgeState, now: number, h: Health): Warning[] {
  const out: Warning[] = [];
  if (p.status === "Closed" || p.status === "Exhausted") return out;

  if (h.debtWei !== undefined && h.debtWei > 0n) {
    out.push({
      level: "stop",
      text: `Matching is stopped: the pledge owes ${formatEther(h.debtWei)} ETH for gas. Top up the tank, then pay the gas debt.`,
    });
  } else {
    const left = callbacksLeft(h);
    if (left !== undefined && left < 3n)
      out.push({ level: "stop", text: `Gas tank almost empty: about ${left} matches left. Top up now.` });
    else if (left !== undefined && left < 10n)
      out.push({ level: "warn", text: `Gas tank running low: about ${left} matches left. Top up soon.` });
  }

  const next = nextFullMatch(p, now);
  if (needsManualResume(p, now, h))
    out.push({
      level: "stop",
      text: "A gift was skipped because your USDC balance was short. It's covered now: press Resume to restart matching.",
    });
  else if (p.needsFunds && !fundsSkipCleared(p, now, h))
    out.push({
      level: "stop",
      text:
        p.fundsShortfall === "balance"
          ? "A gift was skipped because your USDC balance was short. Add USDC, then press Resume."
          : "A gift was skipped because the allowance was short. Re-approve; matching resumes by itself.",
    });
  if (next > 0n && h.allowance !== undefined) {
    if (h.allowance < next)
      out.push({
        level: "stop",
        text: `Allowance ${usd(h.allowance)} is below the next full match (${usd(next)}). Re-approve.`,
      });
    else if (h.allowance < 3n * p.rules.perGiftCap)
      out.push({
        level: "warn",
        text: `Allowance ${usd(h.allowance)} covers fewer than three full matches. Re-approve soon.`,
      });
  }
  if (next > 0n && h.balance !== undefined && h.balance < next)
    out.push({
      level: "stop",
      text: `Your USDC balance ${usd(h.balance)} is below the next full match (${usd(next)}).`,
    });
  return out;
}
