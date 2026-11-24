import { SKIP_TEXT } from "@/components/card/TwinFeed";
import { usdc } from "@/lib/format";
import type { Twin } from "@/lib/state";

/** One pledge's outcome for a gift, in plain words. */
export function Outcome({ twin }: { twin: Twin }) {
  const o = twin.outcome;
  if (o.kind === "matched")
    return (
      <span className="font-medium text-emerald-900">
        matched {usdc(o.amount)}
        {o.late ? " (owed, then paid when funds returned)" : ""}
      </span>
    );
  if (o.kind === "owed")
    return (
      <span className="font-medium text-amber-900">
        owed: paid automatically when the sponsor refills, until{" "}
        {new Date(o.owedUntil * 1000).toISOString().slice(0, 10)}
      </span>
    );
  return <span className="font-medium text-amber-900">not matched: {SKIP_TEXT[o.reason]}</span>;
}
