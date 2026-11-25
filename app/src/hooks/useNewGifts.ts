"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { newGiftEvents, toGiftEvents, type GiftEvent } from "@/lib/feed";
import { useChallenges } from "./useChallenges";
import { useFeedMode } from "./useFeed";
import { useTwofold } from "./useTwofold";

/**
 * Gifts that arrived while this page was open, oldest first, until dismissed. The first look at the chain is the baseline:
 * what was already there is never announced. Not used in sample mode.
 */
export function useNewGifts() {
  const mode = useFeedMode();
  const { pledges, isLoading } = useTwofold();
  const { challenges } = useChallenges();
  const events = useMemo(() => toGiftEvents(pledges, challenges), [pledges, challenges]);
  const seen = useRef<Set<string> | null>(null);
  const [arrived, setArrived] = useState<GiftEvent[]>([]);

  useEffect(() => {
    if (mode === "sample" || isLoading) return;
    const fresh = newGiftEvents(seen.current, events);
    seen.current = new Set(events.map((e) => e.id));
    if (fresh.length) setArrived((a) => [...a, ...fresh]);
  }, [events, isLoading, mode]);

  return { arrived, dismiss: (id: string) => setArrived((a) => a.filter((e) => e.id !== id)) };
}
