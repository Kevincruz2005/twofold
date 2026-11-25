import { amountText } from "@/lib/format";

/** A USDC amount: tabular digits, with the unit in small mono beside it. */
export function Amount({ value, className = "" }: { value: bigint; className?: string }) {
  return (
    <span className={`tabular-nums ${className}`}>
      {amountText(value)} <span className="font-mono text-[0.4em] tracking-normal">USDC</span>
    </span>
  );
}
