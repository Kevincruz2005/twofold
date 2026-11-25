import { formatEther } from "viem";
import { callbacksLeft, healthWarnings } from "@/lib/health";
import { usd } from "@/lib/format";
import type { PledgeState } from "@/lib/state";
import type { Health } from "@/lib/status";

function eth(v?: bigint) {
  return v === undefined ? "…" : `${Number(formatEther(v)).toPrecision(3)} ETH`;
}

/** Allowance, balance, gas tank and proxy debt, with warnings that come before callbacks stop. */
export function HealthPanel({ p, now, health }: { p: PledgeState; now: number; health: Health }) {
  const warnings = healthWarnings(p, now, health);
  const left = callbacksLeft(health);
  return (
    <section aria-label="Health" className="flex flex-col gap-2">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted">Allowance left</dt>
          <dd>{health.allowance === undefined ? "…" : usd(health.allowance)}</dd>
        </div>
        <div>
          <dt className="text-muted">Your USDC</dt>
          <dd>{health.balance === undefined ? "…" : usd(health.balance)}</dd>
        </div>
        <div>
          <dt className="text-muted">Gas tank</dt>
          <dd>
            {eth(health.tankWei)}
            {left !== undefined && <span className="text-muted"> (~{left.toString()} matches)</span>}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Gas debt</dt>
          <dd>{eth(health.debtWei)}</dd>
        </div>
      </dl>
      {warnings.length > 0 && (
        <ul className="flex flex-col gap-1" aria-label="Warnings">
          {warnings.map((w) => (
            <li
              key={w.text}
              role={w.level === "stop" ? "alert" : undefined}
              className={`rounded-btn border px-3 py-1.5 text-sm ${w.level === "stop" ? "border-err/30 bg-err-bg text-err" : "border-warn/30 bg-warn-bg text-warn"}`}
            >
              <span className="font-medium">{w.level === "stop" ? "Action needed: " : "Heads up: "}</span>
              {w.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
