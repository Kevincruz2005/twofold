"use client";

import { useState } from "react";
import type { Hex } from "viem";
import { useChainId, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { DEST_CHAIN } from "@/lib/chains";
import { wagmiConfig } from "@/lib/wagmi";

export type TxStatus = { label: string; status: "pending" | "done" | "failed"; hash?: Hex; error?: string };

/** Runs one wallet transaction on Base Sepolia (switching chain first) and tracks it for display. */
export function useTx() {
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const [last, setLast] = useState<TxStatus>();

  async function run(label: string, send: () => Promise<Hex>): Promise<boolean> {
    setLast({ label, status: "pending" });
    try {
      if (chainId !== DEST_CHAIN.id) await switchChainAsync({ chainId: DEST_CHAIN.id });
      const hash = await send();
      setLast({ label, status: "pending", hash });
      const r = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: DEST_CHAIN.id });
      if (r.status !== "success") throw new Error("transaction reverted");
      setLast({ label, status: "done", hash });
      return true;
    } catch (e) {
      setLast((s) => ({
        label,
        status: "failed",
        hash: s?.hash,
        error: e instanceof Error ? e.message.split("\n")[0] : String(e),
      }));
      return false;
    }
  }

  return { run, last, busy: last?.status === "pending" };
}
