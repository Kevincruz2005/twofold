"use client";

import { useQueries } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { createPublicClient, http, type Hex } from "viem";
import { originById, DEST_CHAIN, RPC } from "@/lib/chains";
import { buildFeed, feedMode, pickHeroEvents, toGiftEvents, type FeedMode, type GiftEvent } from "@/lib/feed";
import { SAMPLE_FEED } from "@/lib/sample-feed";
import { useChallenges } from "./useChallenges";
import { useTwofold } from "./useTwofold";

/** The one place the data source is decided: `?sample=1` in the address bar, read on the client after hydration. */
export function useFeedMode(): FeedMode {
  const [mode, setMode] = useState<FeedMode>("live");
  useEffect(() => setMode(feedMode(window.location.search)), []);
  return mode;
}

/** Block time (seconds) of a transaction, or undefined when the RPC has pruned it. */
async function txTime(chainId: number, hash: Hex): Promise<number | undefined> {
  const chain = chainId === DEST_CHAIN.id ? DEST_CHAIN : originById(chainId)?.chain;
  if (!chain) return undefined;
  const client = createPublicClient({ chain, transport: http(RPC[chainId]) });
  const r = await client.getTransactionReceipt({ hash });
  return Number((await client.getBlock({ blockNumber: r.blockNumber })).timestamp);
}

/** Gift → first on-time match, in ms, from block timestamps of the two transactions. Unknown → left undefined. */
function useLatencies(events: GiftEvent[]) {
  const wanted = events.flatMap((e) => {
    const m = e.matches.find((x) => x.status === "matched" && !x.paidLaterTx);
    return !e.sample && e.giftTx && m ? [{ id: e.id, chainId: e.chainId, gift: e.giftTx, match: m.tx }] : [];
  });
  const results = useQueries({
    queries: wanted.map((w) => ({
      queryKey: ["latency", w.chainId, w.gift, w.match],
      queryFn: async () => {
        const [a, b] = await Promise.all([txTime(w.chainId, w.gift), txTime(DEST_CHAIN.id, w.match)]);
        return a !== undefined && b !== undefined ? Math.max(0, (b - a) * 1000) : null;
      },
      staleTime: Infinity,
      retry: false,
    })),
  });
  // stable identity: the hero's animation loop re-binds when this changes
  const sig = wanted.map((w, i) => `${w.id}:${results[i]?.data ?? ""}`).join("|");
  return useMemo(() => {
    const out = new Map<string, number>();
    wanted.forEach((w, i) => {
      const v = results[i]?.data;
      if (typeof v === "number") out.set(w.id, v);
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
}

/**
 * The events to show (live, filled with tagged samples if short), plus the badge that describes them. `curate` picks a
 * varied set for the hero instead of the newest.
 */
export function useFeed(n = 6, { curate = false }: { curate?: boolean } = {}) {
  const mode = useFeedMode();
  const { pledges, isLoading, error } = useTwofold();
  const { challenges } = useChallenges();
  const base = useMemo(() => {
    const live = toGiftEvents(pledges, challenges);
    return buildFeed(mode, curate ? pickHeroEvents(live, n) : live, SAMPLE_FEED, n);
  }, [mode, pledges, challenges, n, curate]);
  const latencies = useLatencies(base.events);
  const events = useMemo(
    () => base.events.map((e) => (latencies.has(e.id) ? { ...e, latencyMs: latencies.get(e.id) } : e)),
    [base.events, latencies],
  );
  return { events, badge: base.badge, liveCount: base.liveCount, mode, isLoading, error };
}
