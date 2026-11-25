"use client";

import { useState } from "react";
import { erc20Abi, type Address } from "viem";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { originById } from "@/lib/chains";
import { toUsdc } from "@/lib/config";
import { deployments } from "@/lib/deployments";
import { originTxUrl, short } from "@/lib/format";
import type { WatchView } from "@/lib/state";
import { wagmiConfig } from "@/lib/wagmi";
import { Button, TextField } from "../wizard/fields";

/** Sends USDC straight to the cause on a chain the pledge watches (US-10). Giving directly works just as well. */
export function GiveButton({ watch, minGift }: { watch: WatchView[]; minGift: bigint }) {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<number>(watch[0]?.chainId ?? 0);
  const [amount, setAmount] = useState("2");
  const [state, setState] = useState<{
    status: "idle" | "pending" | "done" | "failed";
    hash?: `0x${string}`;
    error?: string;
  }>({
    status: "idle",
  });
  const w = watch.find((x) => x.chainId === target);
  const value = toUsdc(amount);
  const tooSmall = value !== undefined && value < minGift;

  async function give() {
    if (!w || !value) return;
    setState({ status: "pending" });
    try {
      if (chainId !== w.chainId) await switchChainAsync({ chainId: w.chainId as 84532 | 11155111 | 1301 });
      const hash = await writeContract(wagmiConfig, {
        address: deployments.usdc[w.chainId] as Address,
        abi: erc20Abi,
        functionName: "transfer",
        args: [w.cause, value],
        chainId: w.chainId as 84532 | 11155111 | 1301,
      });
      setState({ status: "pending", hash });
      await waitForTransactionReceipt(wagmiConfig, { hash, chainId: w.chainId as 84532 | 11155111 | 1301 });
      setState({ status: "done", hash });
    } catch (e) {
      setState((s) => ({
        status: "failed",
        hash: s.hash,
        error: e instanceof Error ? e.message.split("\n")[0] : String(e),
      }));
    }
  }

  if (!open)
    return (
      <Button onClick={() => setOpen(true)} disabled={watch.length === 0}>
        Give
      </Button>
    );
  return (
    <section aria-label="Give" className="flex flex-col gap-3 rounded-btn border border-line bg-white p-3">
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="mb-1 text-sm font-medium">Give on</legend>
        {watch.map((x) => (
          <label key={x.chainId} className="flex items-center gap-1">
            <input
              type="radio"
              name="give-chain"
              checked={target === x.chainId}
              onChange={() => setTarget(x.chainId)}
            />
            {originById(x.chainId)?.label ?? x.chainId}
          </label>
        ))}
      </fieldset>
      <TextField
        id="give-amount"
        label="Amount (USDC)"
        prefix="$"
        inputMode="decimal"
        value={amount}
        onChange={setAmount}
        error={
          value === undefined
            ? "Enter an amount."
            : tooSmall
              ? "This is below the smallest gift the promise matches."
              : undefined
        }
        hint={w ? `Goes straight to the cause at ${short(w.cause)}.` : undefined}
      />
      {!isConnected ? (
        <p className="text-sm">Connect a wallet to give from here, or send USDC to the cause from any wallet.</p>
      ) : (
        <div className="flex gap-2">
          <Button onClick={give} disabled={!value || state.status === "pending"}>
            {state.status === "pending" ? "Sending…" : `Send ${amount} USDC`}
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      )}
      <p className="text-sm" aria-live="polite">
        {state.status === "done" && "Sent. Its twin match appears in the feed usually within seconds."}
        {state.hash && w && (
          <a className="font-mono underline" href={originTxUrl(w.chainId, state.hash)} target="_blank" rel="noreferrer">
            {short(state.hash)}
          </a>
        )}
        {state.error && <span className="text-err"> {state.error}</span>}
      </p>
    </section>
  );
}
