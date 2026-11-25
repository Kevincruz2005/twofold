"use client";

import { useState } from "react";

/** A command on an ink box with a copy button. */
export function CodeBox({ command, note }: { command: string; note?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="on-ink flex flex-col gap-2 rounded-[24px] bg-ink p-5">
      <div className="flex items-center justify-between gap-3">
        <code className="font-mono text-sm text-stone">$ {command}</code>
        <button
          type="button"
          className="min-h-9 rounded-chip border border-stone/40 px-3 text-xs text-stone hover:bg-white/10"
          onClick={() => {
            navigator.clipboard
              ?.writeText(command)
              .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              })
              .catch(() => undefined);
          }}
          aria-label={`Copy the command ${command}`}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {note && <p className="text-xs text-stone/80">{note}</p>}
    </div>
  );
}
