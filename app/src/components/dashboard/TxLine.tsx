import type { TxStatus } from "@/hooks/useTx";
import { baseTxUrl, short } from "@/lib/format";

export function TxLine({ tx }: { tx?: TxStatus }) {
  if (!tx) return null;
  return (
    <p className="text-sm" aria-live="polite">
      {tx.status === "done" ? "✓" : tx.status === "failed" ? "✗" : "…"} {tx.label}
      {tx.hash && (
        <>
          {" "}
          <a className="font-mono underline" href={baseTxUrl(tx.hash)} target="_blank" rel="noreferrer">
            {short(tx.hash)}
          </a>
        </>
      )}
      {tx.error && <span className="text-red-700"> {tx.error}</span>}
    </p>
  );
}
