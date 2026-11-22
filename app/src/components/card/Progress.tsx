import { usd } from "@/lib/format";

/** A labelled progress bar; the numbers are always shown as text too. */
export function Progress({ label, value, max }: { label: string; value: bigint; max: bigint }) {
  const pct = max > 0n ? Number((value * 1000n) / max) / 10 : 0;
  const clamped = Math.min(100, Math.max(0, pct));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span>
          {usd(value)} of {usd(max)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        className="h-2 w-full overflow-hidden rounded bg-neutral-200"
      >
        <div className="h-full bg-neutral-900" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
