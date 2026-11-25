"use client";

import { useQuery } from "@tanstack/react-query";
import type { PledgeState } from "@/lib/state";

/** viem and the ABIs load here, not with the page: the landing's first paint doesn't wait for them. */
async function loadPledges() {
  const [{ loadSnapshot }, { reduce }] = await Promise.all([import("@/lib/events"), import("@/lib/state")]);
  const snap = await loadSnapshot();
  const pledges: PledgeState[] = [...reduce(snap.created, snap.pledgeLogs, snap.forwarded).values()].sort((a, b) =>
    a.createdBlock < b.createdBlock ? 1 : -1,
  );
  return { pledges, fetchedAt: snap.fetchedAt };
}

const NONE: PledgeState[] = [];

/** Every pledge, rebuilt from on-chain events, refreshed every 5 s (TECH_SPEC §10). */
export function useTwofold() {
  const q = useQuery({ queryKey: ["twofold-snapshot"], queryFn: loadPledges, refetchInterval: 5_000 });
  return { pledges: q.data?.pledges ?? NONE, fetchedAt: q.data?.fetchedAt, isLoading: q.isLoading, error: q.error };
}
