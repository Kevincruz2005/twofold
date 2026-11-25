"use client";

import { Unfold } from "@/components/motion/Unfold";
import type { Twin } from "@/lib/state";
import { TwinSheet } from "./TwinSheet";

/** Gifts and their matches, newest first, each as a small open sheet that unfolds in. */
export function TwinFeed({ twins, limit }: { twins: Twin[]; limit?: number }) {
  const shown = limit ? twins.slice(0, limit) : twins;
  if (shown.length === 0) return <p className="text-sm text-muted">No gifts yet. The first one will appear here.</p>;
  return (
    <Unfold>
      <ul className="flex flex-col gap-3" aria-label="Gifts and their matches">
        {shown.map((t) => (
          <TwinSheet key={`${t.key}-${t.tx}`} t={t} />
        ))}
      </ul>
    </Unfold>
  );
}
