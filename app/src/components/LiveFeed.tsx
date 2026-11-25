"use client";

import { Loader } from "@/components/ui/Loader";
import Link from "next/link";
import { useTwofold } from "@/hooks/useTwofold";
import { TwinFeed } from "./card/TwinFeed";

/** The newest gifts and their twins across every pledge. */
export function LiveFeed({ limit = 8 }: { limit?: number }) {
  const { pledges, isLoading, error } = useTwofold();
  if (error) return <p role="alert">Couldn&apos;t read the feed from the chain.</p>;
  if (isLoading) return <Loader>Reading the latest gifts…</Loader>;
  const all = pledges
    .flatMap((p) => p.twins.map((t) => ({ t, p })))
    .sort((a, b) => (a.t.block === b.t.block ? 0 : a.t.block < b.t.block ? 1 : -1))
    .slice(0, limit);
  return (
    <div className="flex flex-col gap-2">
      <TwinFeed twins={all.map((x) => x.t)} />
      <p className="text-xs text-muted">
        Matched for:{" "}
        {[...new Map(all.map((x) => [x.p.address, x.p])).values()].map((p, i) => (
          <span key={p.address}>
            {i > 0 && ", "}
            <Link href={`/p/${p.address}`} className="underline">
              {p.name}
            </Link>
          </span>
        ))}
      </p>
    </div>
  );
}
