"use client";

import { useState } from "react";
import { short } from "@/lib/format";

/** A transaction hash: short, mono, a link to its explorer and a copy button. */
export function TxLink({ hash, href, label }: { hash: string; href: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard
      ?.writeText(hash)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => undefined);
  };
  return (
    <span className="inline-flex items-center gap-1.5">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="font-mono text-[13px] text-sky-text underline-offset-4 hover:underline"
        aria-label={`${label ?? "Transaction"} ${short(hash as `0x${string}`)}, opens the explorer`}
      >
        {short(hash as `0x${string}`)}
      </a>
      <button
        type="button"
        onClick={copy}
        className="min-h-6 rounded-chip px-1.5 text-xs text-muted hover:bg-stone"
        aria-label={`Copy ${label ?? "transaction"} hash`}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </span>
  );
}
