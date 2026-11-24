"use client";

import { useQuery } from "@tanstack/react-query";
import { loadChallenges } from "@/lib/challenges";

/** Every challenge grant, rebuilt from on-chain events, refreshed every 10 s. */
export function useChallenges() {
  const q = useQuery({ queryKey: ["twofold-challenges"], queryFn: loadChallenges, refetchInterval: 10_000 });
  return { challenges: q.data ?? [], isLoading: q.isLoading, error: q.error };
}
