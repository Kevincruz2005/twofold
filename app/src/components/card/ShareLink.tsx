"use client";

import { useState } from "react";

export function ShareLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? path : `${window.location.origin}${path}`;
  return (
    <div className="flex items-center gap-2 text-sm">
      <input
        aria-label="Link to this promise"
        readOnly
        value={url}
        className="w-full rounded-btn border border-line bg-white px-3 py-1.5 font-mono text-xs"
      />
      <button
        type="button"
        className="rounded-btn border border-line bg-white px-3 py-1.5 hover:bg-stone focus:outline-none focus:ring-2 focus:ring-ink"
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
