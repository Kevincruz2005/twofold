"use client";

import { useQuery } from "@tanstack/react-query";
import type { Hex } from "viem";
import { txTime } from "@/lib/txTime";

/** Block time of one transaction; undefined while loading or when the RPC can't tell. Cached forever (it never changes). */
export function useTxTime(chainId: number | undefined, hash: Hex | undefined): number | undefined {
  return useQuery({
    queryKey: ["txtime", chainId, hash],
    queryFn: () => txTime(chainId!, hash!),
    enabled: chainId !== undefined && !!hash,
    staleTime: Infinity,
    retry: false,
  }).data;
}
