"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { erc20Abi, parseEther, parseEventLogs, type Address, type Hex } from "viem";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { twofoldChallengeFactoryAbi } from "@/generated";
import { DEST_CHAIN } from "@/lib/chains";
import {
  DEMO_CHALLENGE,
  defaultCap,
  parseCircle,
  toChallengeConfig,
  validateChallenge,
  type ChallengeForm,
} from "@/lib/challengeConfig";
import { toUsdc } from "@/lib/config";
import { deployments } from "@/lib/deployments";
import { baseTxUrl, short, usd } from "@/lib/format";
import { wagmiConfig } from "@/lib/wagmi";
import { Button, TextField } from "./fields";
import { CoinBurst, PromiseLine } from "./motion";

const EMPTY: ChallengeForm = { ...DEMO_CHALLENGE, name: "", cause: "", deadline: "" };
type TxState = { label: string; hash?: Hex; status: "pending" | "done" | "failed"; error?: string };

/** Create a challenge grant without writing a contract: one form, two wallet confirmations (create, approve). */
export function ChallengeWizard() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const [form, setForm] = useState<ChallengeForm>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [txs, setTxs] = useState<TxState[]>([]);
  const [created, setCreated] = useState<Address>();
  const [busy, setBusy] = useState(false);
  // set after mount: a date in the prerendered HTML is the build day's, which breaks hydration on any later day
  useEffect(() => setForm((f) => ({ ...f, deadline: f.deadline || DEMO_CHALLENGE.deadline })), []);
  const now = Math.floor(Date.now() / 1000);
  const errors = useMemo(() => validateChallenge(form, now, address), [form, now, address]);
  const set = <K extends keyof ChallengeForm>(k: K, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const err = (k: keyof ChallengeForm) => (submitted ? errors[k] : undefined);
  const goal = toUsdc(form.goal);
  const grant = toUsdc(form.grant);
  const cap = form.maxPerDonor.trim() ? toUsdc(form.maxPerDonor) : undefined;
  const members = parseCircle(form.circle).length;
  const setGoal = (v: string) =>
    setForm((f) => ({
      ...f,
      goal: v,
      maxPerDonor: f.maxPerDonor === defaultCap(f.goal) ? defaultCap(v) : f.maxPerDonor,
    }));
  const rule =
    form.donorRule === "circle"
      ? `once donors from your list of ${members} address${members === 1 ? "" : "es"} raise ${goal ? usd(goal) : "the goal"}${cap ? `, each counting up to ${usd(cap)}` : ""}`
      : `once at least ${form.minDonors || "N"} different donors raise ${goal ? usd(goal) : "the goal"}${cap ? `, each counting up to ${usd(cap)}` : ""}`;

  async function run(label: string, send: () => Promise<Hex>) {
    setTxs((t) => [...t, { label, status: "pending" }]);
    const update = (patch: Partial<TxState>) =>
      setTxs((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, ...patch } : x)));
    try {
      const hash = await send();
      update({ hash });
      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: DEST_CHAIN.id });
      if (receipt.status !== "success") throw new Error("transaction reverted");
      update({ status: "done" });
      return receipt;
    } catch (e) {
      update({ status: "failed", error: e instanceof Error ? e.message.split("\n")[0] : String(e) });
      throw e;
    }
  }

  async function submit() {
    setSubmitted(true);
    if (Object.keys(errors).length > 0 || !address) return;
    setBusy(true);
    setTxs([]);
    try {
      if (chainId !== DEST_CHAIN.id) await switchChainAsync({ chainId: DEST_CHAIN.id });
      const cfg = toChallengeConfig(form);
      const r = await run("Create the challenge (with gas tank)", () =>
        writeContract(wagmiConfig, {
          address: deployments.challengeFactory,
          abi: twofoldChallengeFactoryAbi,
          functionName: "createChallenge",
          args: [cfg],
          value: parseEther(form.gasTankEth.trim()),
          chainId: DEST_CHAIN.id,
        }),
      );
      const ev = parseEventLogs({ abi: twofoldChallengeFactoryAbi, logs: r.logs, eventName: "ChallengeCreated" })[0];
      if (!ev) throw new Error("ChallengeCreated not found in the receipt");
      setCreated(ev.args.challenge);
      await run(`Approve the ${usd(cfg.grant)} grant`, () =>
        writeContract(wagmiConfig, {
          address: deployments.usdc[DEST_CHAIN.id] as Address,
          abi: erc20Abi,
          functionName: "approve",
          args: [ev.args.challenge, cfg.grant],
          chainId: DEST_CHAIN.id,
        }),
      );
    } catch {
      // shown in the transaction list
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-body">
        Use a real cause only with its published addresses. For a demo, use a clearly fictional cause.{" "}
        <button type="button" className="underline" onClick={() => setForm(DEMO_CHALLENGE)}>
          Fill in the demo cause
        </button>
      </p>
      <PromiseLine>
        {goal && grant
          ? `I give ${usd(grant)} to ${form.name.trim() || "the cause"} ${rule} on Ethereum, Base or Unichain by ${form.deadline || "the deadline"} (UTC).`
          : "fill in a goal and a grant."}
      </PromiseLine>
      <TextField
        id="c-name"
        label="Cause name"
        value={form.name}
        onChange={(v) => set("name", v)}
        error={err("name")}
      />
      <TextField
        id="c-cause"
        label="Cause address (the same on Ethereum, Base and Unichain Sepolia; the grant is paid on Base)"
        placeholder="0x…"
        value={form.cause}
        onChange={(v) => set("cause", v)}
        error={err("cause")}
        hint="This can never change after creation."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          id="c-goal"
          label="Goal: donors raise"
          prefix="$"
          inputMode="decimal"
          value={form.goal}
          onChange={setGoal}
          error={err("goal")}
          hint="Summed across all three chains on Lasna."
        />
        <TextField
          id="c-grant"
          label="Grant: you give"
          prefix="$"
          inputMode="decimal"
          value={form.grant}
          onChange={(v) => set("grant", v)}
          error={err("grant")}
          hint="Paid once, from your wallet, straight to the cause."
        />
        <TextField
          id="c-deadline"
          label="Deadline (UTC)"
          type="date"
          value={form.deadline}
          onChange={(v) => set("deadline", v)}
          error={err("deadline")}
        />
        <TextField
          id="c-min"
          label="Smallest gift that counts"
          prefix="$"
          inputMode="decimal"
          value={form.minGift}
          onChange={(v) => set("minGift", v)}
          error={err("minGift")}
        />
        <TextField
          id="c-tank"
          label="Gas tank (ETH)"
          inputMode="decimal"
          value={form.gasTankEth}
          onChange={(v) => set("gasTankEth", v)}
          error={err("gasTankEth")}
          hint="Pays the unlock or expiry callback; the rest is refunded."
        />
      </div>
      <fieldset className="flex flex-col gap-3 rounded-btn border border-line p-4">
        <legend className="px-1 text-sm font-medium">Who can unlock it</legend>
        <p className="text-sm text-muted">
          A challenge only needs gifts, and anyone can send gifts, so say whose gifts count. The rules are enforced by
          Reactive, and a cause can&apos;t unlock its own grant by sending its own money back.
        </p>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="donorRule"
            checked={form.donorRule === "open"}
            onChange={() => setForm((f) => ({ ...f, donorRule: "open" }))}
          />
          <span>Anyone (with a per-donor cap and a minimum number of donors)</span>
        </label>
        {form.donorRule === "open" && (
          <div className="grid grid-cols-1 gap-4 pl-6 sm:grid-cols-2">
            <TextField
              id="c-cap"
              label="Each donor counts up to $"
              prefix="$"
              inputMode="decimal"
              value={form.maxPerDonor}
              onChange={(v) => set("maxPerDonor", v)}
              error={err("maxPerDonor")}
              hint="Across all chains. Leave empty for no limit."
            />
            <TextField
              id="c-donors"
              label="At least N different donors"
              inputMode="text"
              value={form.minDonors}
              onChange={(v) => set("minDonors", v)}
              error={err("minDonors")}
              hint="Distinct wallets with a counted gift."
            />
          </div>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="donorRule"
            checked={form.donorRule === "circle"}
            onChange={() => setForm((f) => ({ ...f, donorRule: "circle" }))}
          />
          <span>Only these addresses (team or known donors). The strongest protection.</span>
        </label>
        {form.donorRule === "circle" && (
          <div className="flex flex-col gap-4 pl-6">
            <label className="flex flex-col gap-1 text-sm" htmlFor="c-circle">
              Addresses, one per line (up to 20)
              <textarea
                id="c-circle"
                rows={5}
                className="rounded-btn border border-line bg-transparent p-2 font-mono text-xs"
                placeholder="0x…"
                value={form.circle}
                onChange={(e) => set("circle", e.target.value)}
              />
              {err("circle") && <span className="text-err">{err("circle")}</span>}
            </label>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="c-cap2"
                label="Each address counts up to $"
                prefix="$"
                inputMode="decimal"
                value={form.maxPerDonor}
                onChange={(v) => set("maxPerDonor", v)}
                error={err("maxPerDonor")}
                hint="Empty for no limit."
              />
              <TextField
                id="c-donors2"
                label="At least N of them must give"
                inputMode="text"
                value={form.minDonors}
                onChange={(v) => set("minDonors", v)}
                error={err("minDonors")}
              />
            </div>
          </div>
        )}
      </fieldset>
      {!isConnected ? (
        <p className="text-sm">Connect a wallet to create the challenge.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">Two wallet confirmations: create the challenge, then approve the grant.</p>
          <div>
            <Button onClick={submit} disabled={busy}>
              {busy ? "Working…" : "Create challenge"}
            </Button>
          </div>
        </div>
      )}
      {txs.length > 0 && (
        <ol className="flex flex-col gap-1 text-sm" aria-label="Transactions">
          {txs.map((t, i) => (
            <li key={i}>
              {t.status === "done" ? "✓" : t.status === "failed" ? "✗" : "…"} {t.label}
              {t.hash && (
                <>
                  {" "}
                  ·{" "}
                  <a className="font-mono underline" href={baseTxUrl(t.hash)} target="_blank" rel="noreferrer">
                    {short(t.hash)}
                  </a>
                </>
              )}
              {t.error && <span className="text-err"> {t.error}</span>}
            </li>
          ))}
        </ol>
      )}
      {created && txs.every((t) => t.status === "done") && (
        <div className="relative">
          <CoinBurst />
          <p className="relative rounded-btn bg-ok-bg p-4 text-sm text-ok">
            Your challenge is live.{" "}
            <Link className="font-medium underline" href={`/challenge/${created}`}>
              Open your challenge
            </Link>{" "}
            and give from any chain to watch it count.
          </p>
        </div>
      )}
    </div>
  );
}
