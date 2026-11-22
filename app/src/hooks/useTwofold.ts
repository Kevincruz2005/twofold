"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { loadSnapshot } from "@/lib/events";
import { reduce, type PledgeState } from "@/lib/state";

/** Every pledge, rebuilt from on-chain events, refreshed every 5 s (TECH_SPEC §10). */
export function useTwofold() {
  const q = useQuery({ queryKey: ["twofold-snapshot"], queryFn: loadSnapshot, refetchInterval: 5_000 });
  const pledges = useMemo<PledgeState[]>(() => {
    if (!q.data) return [];
    return [...reduce(q.data.created, q.data.pledgeLogs, q.data.forwarded).values()].sort((a, b) =>
      a.createdBlock < b.createdBlock ? 1 : -1,
    );
  }, [q.data]);
  return { pledges, fetchedAt: q.data?.fetchedAt, isLoading: q.isLoading, error: q.error };
}
