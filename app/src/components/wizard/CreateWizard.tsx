"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { encodeAbiParameters, keccak256, parseEther, parseEventLogs, type Address, type Hex } from "viem";
import { useAccount, useChainId, useReadContracts, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { erc20Abi } from "viem";
import { twofoldFactoryAbi, twofoldPledgeAbi } from "@/generated";
import { DEST_CHAIN, ORIGINS } from "@/lib/chains";
import {
  circleOf,
  defaultApproval,
  DEMO_FORM,
  PRESETS,
  EMPTY_FORM,
  RATIO_OPTIONS,
  rulesOfForm,
  STEP_FIELDS,
  toPledgeConfig,
  toUsdc,
  validate,
  type Errors,
  type PledgeForm,
} from "@/lib/config";
import { deployments } from "@/lib/deployments";
import { baseTxUrl, ruleSentence, short, usdc } from "@/lib/format";
import { wagmiConfig } from "@/lib/wagmi";
import { Button, Checkbox, TextField } from "./fields";
import { CoinBurst, PromiseLine, StepPanel, Stepper } from "./motion";

const STEPS = ["Cause", "Rules", "Chains", "Confirm"] as const;
type Step = (typeof STEPS)[number];
const STEP_KEY: Record<Step, keyof typeof STEP_FIELDS> = {
  Cause: "cause",
  Rules: "rules",
  Chains: "chains",
  Confirm: "confirm",
};
const MAX_PLEDGES_PER_CAUSE = 8n;

type TxState = { label: string; hash?: Hex; status: "pending" | "done" | "failed"; error?: string };

export function CreateWizard() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const [form, setForm] = useState<PledgeForm>(EMPTY_FORM);
  const [step, setStep] = useState<Step>("Cause");
  const [touched, setTouched] = useState<Set<Step>>(new Set());
  const [txs, setTxs] = useState<TxState[]>([]);
  const [pledge, setPledge] = useState<Address>();
  const [busy, setBusy] = useState(false);

  const now = Math.floor(Date.now() / 1000);
  const errors: Errors = useMemo(() => validate(form, now, address), [form, now, address]);
  const stepErrors = (s: Step) =>
    Object.entries(errors).filter(([k]) => STEP_FIELDS[STEP_KEY[s]](k)) as [string, string][];
  const shown = (field: string) => {
    const s = STEPS.find((x) => STEP_FIELDS[STEP_KEY[x]](field));
    return s && touched.has(s) ? errors[field as keyof Errors] : undefined;
  };
  const set = <K extends keyof PledgeForm>(k: K, v: PledgeForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  // factory code 8: each watched cause must have room for another pledge
  const keys = useMemo(() => {
    if (Object.keys(errors).some((k) => k.startsWith("cause.") || k === "chains")) return [];
    return toPledgeConfig(form).watch.map((w) =>
      keccak256(
        encodeAbiParameters(
          [{ type: "uint256" }, { type: "address" }, { type: "address" }],
          [w.chainId, w.token, w.cause],
        ),
      ),
    );
  }, [form, errors]);
  const counts = useReadContracts({
    contracts: keys.map((k) => ({
      address: deployments.factory,
      abi: twofoldFactoryAbi,
      functionName: "pledgesPerCause" as const,
      args: [k] as const,
      chainId: DEST_CHAIN.id,
    })),
    query: { enabled: step === "Confirm" && keys.length > 0 },
  });
  const causeFull = (counts.data ?? []).some((c) => typeof c.result === "bigint" && c.result >= MAX_PLEDGES_PER_CAUSE);

  function next() {
    setTouched((t) => new Set(t).add(step));
    if (stepErrors(step).length > 0) return;
    const i = STEPS.indexOf(step);
    const n = STEPS[i + 1];
    if (n === "Confirm" && !form.approve) set("approve", defaultApproval(form));
    if (n) setStep(n);
  }

  function back() {
    const p = STEPS[STEPS.indexOf(step) - 1];
    if (p) setStep(p);
  }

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
    setTouched(new Set(STEPS));
    if (Object.keys(errors).length > 0 || causeFull || !address) return;
    setBusy(true);
    setTxs([]);
    try {
      if (chainId !== DEST_CHAIN.id) await switchChainAsync({ chainId: DEST_CHAIN.id });
      const cfg = toPledgeConfig(form);
      const created = await run("Create promise (with gas tank)", () =>
        writeContract(wagmiConfig, {
          address: deployments.factory,
          abi: twofoldFactoryAbi,
          functionName: "createPledge",
          args: [cfg],
          value: parseEther(form.gasTankEth.trim()),
          chainId: DEST_CHAIN.id,
        }),
      );
      const ev = parseEventLogs({ abi: twofoldFactoryAbi, logs: created.logs, eventName: "PledgeCreated" })[0];
      if (!ev) throw new Error("PledgeCreated not found in the receipt");
      const p = ev.args.pledge;
      setPledge(p);
      await run(`Approve ${usdc(toUsdc(form.approve) ?? 0n)}`, () =>
        writeContract(wagmiConfig, {
          address: deployments.usdc[DEST_CHAIN.id] as Address,
          abi: erc20Abi,
          functionName: "approve",
          args: [p, toUsdc(form.approve) ?? 0n],
          chainId: DEST_CHAIN.id,
        }),
      );
      if (form.circleOnly) {
        await run("Set the circle", () =>
          writeContract(wagmiConfig, {
            address: p,
            abi: twofoldPledgeAbi,
            functionName: "setCircle",
            args: [circleOf(form), []],
            chainId: DEST_CHAIN.id,
          }),
        );
      }
    } catch {
      // shown in the transaction list
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Stepper steps={STEPS} current={step} />

      <PromiseLine>{ruleSentence(rulesOfForm(form))}</PromiseLine>

      <StepPanel stepKey={step}>
        {step === "Cause" && (
          <section aria-labelledby="cause-h" className="flex flex-col gap-4">
            <h2 id="cause-h" className="text-2xl font-medium leading-[1.2]">
              Cause
            </h2>
            <p className="text-sm text-body">
              Use a real cause only with its published addresses. For a demo, use a clearly fictional cause.{" "}
              <button type="button" className="underline" onClick={() => setForm(DEMO_FORM)}>
                Fill in the demo cause
              </button>
            </p>
            <TextField
              id="name"
              label="Cause name"
              value={form.name}
              onChange={(v) => set("name", v)}
              error={shown("name")}
            />
            <TextField
              id="payoutCause"
              label="Payout address on Base Sepolia (every match goes here)"
              value={form.payoutCause}
              placeholder="0x…"
              onChange={(v) => set("payoutCause", v)}
              error={shown("payoutCause")}
              hint="This can never change after creation."
            />
          </section>
        )}

        {step === "Rules" && (
          <section aria-labelledby="rules-h" className="flex flex-col gap-4">
            <h2 id="rules-h" className="text-2xl font-medium leading-[1.2]">
              Rules
            </h2>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">Start from a preset (you can change everything)</legend>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    title={p.hint}
                    onClick={() => setForm(p.apply)}
                    className="rounded-full border border-line bg-white px-3.5 py-1.5 text-sm hover:bg-stone focus:outline-none focus:ring-2 focus:ring-ink"
                  >
                    {p.label}
                  </button>
                ))}
                <a
                  href="/new/challenge"
                  className="rounded-full border border-dashed border-outline px-3.5 py-1.5 text-sm hover:bg-stone"
                >
                  A lump sum when a goal is met →
                </a>
              </div>
            </fieldset>
            <fieldset className="flex gap-4 text-sm">
              <legend className="mb-1 text-sm font-medium">Kind of promise</legend>
              {(["standing", "campaign"] as const).map((m) => (
                <label key={m} className="flex items-center gap-1">
                  <input type="radio" name="mode" checked={form.mode === m} onChange={() => set("mode", m)} />
                  {m === "standing" ? "Standing (no end date)" : "Campaign (total cap and end date)"}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-1">
              <label htmlFor="ratio" className="text-sm font-medium">
                Ratio
              </label>
              <select
                id="ratio"
                value={form.ratioBps}
                onChange={(e) => set("ratioBps", Number(e.target.value))}
                className="w-40 rounded-btn border border-line bg-white px-3 py-2 text-sm"
                aria-describedby="ratio-hint"
              >
                {RATIO_OPTIONS.map((r) => (
                  <option key={r.bps} value={r.bps}>
                    {r.label}
                  </option>
                ))}
              </select>
              <p id="ratio-hint" className="text-xs text-muted">
                1:1 is the default: bigger ratios don&apos;t raise more.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="perGift"
                label="Per-gift cap"
                prefix="$"
                inputMode="decimal"
                value={form.perGift}
                onChange={(v) => set("perGift", v)}
                error={shown("perGift")}
              />
              <TextField
                id="monthly"
                label="Monthly cap (empty = none)"
                prefix="$"
                inputMode="decimal"
                value={form.monthly}
                onChange={(v) => set("monthly", v)}
                error={shown("monthly")}
              />
              <TextField
                id="total"
                label={form.mode === "campaign" ? "Total cap" : "Lifetime cap (empty = none)"}
                prefix="$"
                inputMode="decimal"
                value={form.total}
                onChange={(v) => set("total", v)}
                error={shown("total")}
              />
              {form.mode === "campaign" && (
                <TextField
                  id="endDate"
                  label="End date (UTC)"
                  type="date"
                  value={form.endDate}
                  onChange={(v) => set("endDate", v)}
                  error={shown("endDate")}
                />
              )}
              <TextField
                id="minGift"
                label="Smallest gift to match"
                prefix="$"
                inputMode="decimal"
                value={form.minGift}
                onChange={(v) => set("minGift", v)}
                error={shown("minGift")}
                hint="Smaller gifts are ignored, so dust can't drain the gas tank."
              />
              <TextField
                id="perDonor"
                label="Per-donor cap per month (empty = none)"
                prefix="$"
                inputMode="decimal"
                value={form.perDonor}
                onChange={(v) => set("perDonor", v)}
                error={shown("perDonor")}
                hint="Counted across every chain, so one donor can't take the whole budget by splitting a gift."
              />
            </div>
            <Checkbox
              id="circleOnly"
              label="Only match gifts from my circle"
              checked={form.circleOnly}
              onChange={(v) => set("circleOnly", v)}
            />
            {form.circleOnly && (
              <TextField
                id="circle"
                label="Circle: donor addresses, separated by spaces or commas"
                value={form.circle}
                onChange={(v) => set("circle", v)}
                error={shown("circle")}
              />
            )}
          </section>
        )}

        {step === "Chains" && (
          <section aria-labelledby="chains-h" className="flex flex-col gap-4">
            <h2 id="chains-h" className="text-2xl font-medium leading-[1.2]">
              Chains
            </h2>
            <p className="text-sm text-body">
              Gifts to the cause on each chain you turn on are matched on Base Sepolia.
            </p>
            {shown("chains") && <p className="text-sm text-err">{shown("chains")}</p>}
            {ORIGINS.map((o) => {
              const id = o.chain.id;
              return (
                <div key={id} className="flex flex-col gap-2 rounded-btn border border-line bg-white p-3">
                  <Checkbox
                    id={`chain-${id}`}
                    label={o.label}
                    checked={!!form.chains[id]}
                    onChange={(v) => set("chains", { ...form.chains, [id]: v })}
                  />
                  {form.chains[id] && (
                    <>
                      <TextField
                        id={`cause-${id}`}
                        label={`Cause address on ${o.label}`}
                        placeholder="0x…"
                        value={form.causeByChain[id] ?? ""}
                        onChange={(v) => set("causeByChain", { ...form.causeByChain, [id]: v })}
                        error={shown(`cause.${id}`)}
                      />
                      <TextField
                        id={`source-${id}`}
                        label="Where this address is published (link, optional)"
                        value={form.sourceByChain[id] ?? ""}
                        onChange={(v) => set("sourceByChain", { ...form.sourceByChain, [id]: v })}
                      />
                    </>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {step === "Confirm" && (
          <section aria-labelledby="confirm-h" className="flex flex-col gap-4">
            <h2 id="confirm-h" className="text-2xl font-medium leading-[1.2]">
              Confirm
            </h2>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted">Cause</dt>
              <dd>{form.name}</dd>
              <dt className="text-muted">Payout (Base Sepolia)</dt>
              <dd className="font-mono">{form.payoutCause}</dd>
              {ORIGINS.filter((o) => form.chains[o.chain.id]).map((o) => (
                <div key={o.chain.id} className="contents">
                  <dt className="text-muted">{o.label}</dt>
                  <dd className="font-mono">{form.causeByChain[o.chain.id]}</dd>
                </div>
              ))}
            </dl>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="approve"
                label="USDC your promise may spend (allowance)"
                prefix="$"
                inputMode="decimal"
                value={form.approve}
                onChange={(v) => set("approve", v)}
                error={shown("approve")}
                hint={
                  form.mode === "campaign"
                    ? "Defaults to the total cap."
                    : "Defaults to three months of the monthly cap. You can re-approve any time."
                }
              />
              <TextField
                id="gasTankEth"
                label="Gas tank (ETH, pays for matches)"
                inputMode="decimal"
                value={form.gasTankEth}
                onChange={(v) => set("gasTankEth", v)}
                error={shown("gasTankEth")}
                hint="Each match costs a tiny amount of Base Sepolia ETH. Unused gas is refunded when you close."
              />
            </div>
            {causeFull && (
              <p className="text-sm text-err">One of these causes already has the maximum of 8 promises. (code 8)</p>
            )}
            <p className="text-sm text-body">
              {form.circleOnly ? "Three" : "Two"} wallet confirmations: create the pledge, approve USDC
              {form.circleOnly ? ", set the circle" : ""}.
            </p>
            {!isConnected ? (
              <p className="text-sm">Connect a wallet to create the promise.</p>
            ) : (
              <Button
                onClick={submit}
                disabled={busy || causeFull || txs.some((t) => t.status === "done" && t.label.startsWith("Approve"))}
              >
                {busy
                  ? "Waiting for your wallet…"
                  : chainId !== DEST_CHAIN.id
                    ? "Switch to Base Sepolia and create"
                    : "Create promise"}
              </Button>
            )}
            {txs.length > 0 && (
              <ol className="flex flex-col gap-1 text-sm" aria-live="polite">
                {txs.map((t, i) => (
                  <li key={i}>
                    {t.status === "done" ? "✓" : t.status === "failed" ? "✗" : "…"} {t.label}
                    {t.hash && (
                      <>
                        {" "}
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
            {pledge && txs.every((t) => t.status === "done") && (
              <div className="relative">
                <CoinBurst />
                <p className="relative rounded-btn bg-ok-bg p-4 text-sm text-ok">
                  Your promise is live. Matching keeps working when this site is closed.{" "}
                  <Link href={`/p/${pledge}`} className="font-medium underline">
                    Open its card
                  </Link>{" "}
                  to share it.
                </p>
              </div>
            )}
          </section>
        )}
      </StepPanel>

      <div className="flex gap-2">
        {step !== "Cause" && (
          <Button variant="secondary" onClick={back} disabled={busy}>
            Back
          </Button>
        )}
        {step !== "Confirm" && <Button onClick={next}>Next</Button>}
      </div>
    </div>
  );
}
