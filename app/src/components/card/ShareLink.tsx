"use client";

import { useState } from "react";

export function ShareLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? path : `${window.location.origin}${path}`;
  return (
    <div className="flex items-center gap-2 text-sm">
      <input
        aria-label="Link to this pledge"
        readOnly
        value={url}
        className="w-full rounded border border-neutral-300 px-2 py-1 font-mono text-xs"
      />
      <button
        type="button"
        className="rounded border border-neutral-300 px-2 py-1 hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-900"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
