"use client";

import Link from "next/link";
import { useState } from "react";
import { erc20Abi, parseEther, type Address } from "viem";
import { sendTransaction, writeContract } from "wagmi/actions";
import { twofoldFactoryAbi, twofoldPledgeAbi } from "@/generated";
import { useTx } from "@/hooks/useTx";
import { DEST_CHAIN } from "@/lib/chains";
import {
  circleDiff,
  editFormOf,
  RATIO_OPTIONS,
  toUpdatedConfig,
  toUsdc,
  validateEdit,
  type EditForm,
} from "@/lib/config";
import { deployments } from "@/lib/deployments";
import { ruleSentence, usdc } from "@/lib/format";
import type { PledgeState } from "@/lib/state";
import { needsManualResume, statusChip, type Health } from "@/lib/status";
import { wagmiConfig } from "@/lib/wagmi";
import { StatusChip } from "../StatusChip";
import { Button, Checkbox, TextField } from "../wizard/fields";
import { TxLine } from "./TxLine";

const chain = { chainId: DEST_CHAIN.id } as const;

export function MatcherPledge({
  p,
  now,
  health,
  healthPanel,
}: {
  p: PledgeState;
  now: number;
  health: Health;
  healthPanel?: React.ReactNode;
}) {
  const { run, last, busy } = useTx();
  const [approve, setApprove] = useState("");
  const [topUp, setTopUp] = useState("0.002");
  const [edit, setEdit] = useState<EditForm>(() => editFormOf(p.rules));
  const [editing, setEditing] = useState(false);
  const [circleText, setCircleText] = useState(p.circle.join("\n"));
  const ended = p.status === "Closed" || p.status === "Exhausted";
  const owedNow = p.twins.filter((t) => t.outcome.kind === "owed" && t.outcome.owedUntil >= now);
  const status = statusChip(p, now, health);
  const editErrors = validateEdit(edit, now, p.totalSpent);
  const diff = circleDiff(p.circle, circleText);

  const pledgeCall = (label: string, functionName: "pause" | "resume" | "refresh" | "close" | "coverDebt") =>
    run(label, () => writeContract(wagmiConfig, { ...chain, address: p.address, abi: twofoldPledgeAbi, functionName }));

  return (
    <article
      className="flex flex-col gap-4 rounded-lg border border-neutral-200 p-4"
      aria-labelledby={`h-${p.address}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`h-${p.address}`} className="text-lg font-semibold">
          <Link href={`/p/${p.address}`} className="underline-offset-4 hover:underline">
            {p.name}
          </Link>
        </h2>
        <StatusChip status={status} />
      </header>
      <p className="text-sm text-neutral-700">{ruleSentence(p.rules)}</p>
      {healthPanel}

      {owedNow.length > 0 && (
        <section
          aria-label="Owed gifts"
          className="flex flex-col gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-sm"
        >
          <p className="font-medium text-amber-950">
            You owe {owedNow.length} {owedNow.length === 1 ? "gift" : "gifts"}. They are paid automatically as soon as
            you re-approve or add USDC; or release one so it is never matched.
          </p>
          <ul className="flex flex-col gap-1">
            {owedNow.map((t) => (
              <li key={t.key} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {usdc(t.giftAmount)} gift · owed until{" "}
                  {t.outcome.kind === "owed" ? new Date(t.outcome.owedUntil * 1000).toISOString().slice(0, 10) : ""}
                </span>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Release this gift? It will never be matched."))
                      run("Forgive owed gift", () =>
                        writeContract(wagmiConfig, {
                          ...chain,
                          address: p.address,
                          abi: twofoldPledgeAbi,
                          functionName: "forgive",
                          args: [t.key],
                        }),
                      );
                  }}
                >
                  Release
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!ended && (
        <div className="flex flex-wrap gap-2">
          {p.status === "Active" ? (
            <Button variant="secondary" disabled={busy} onClick={() => pledgeCall("Pause", "pause")}>
              Pause
            </Button>
          ) : (
            <Button variant="secondary" disabled={busy} onClick={() => pledgeCall("Resume", "resume")}>
              Resume
            </Button>
          )}
          {needsManualResume(p, now, health) && (
            <Button variant="secondary" disabled={busy} onClick={() => pledgeCall("Resume matching", "refresh")}>
              Resume matching
            </Button>
          )}
          {health.debtWei !== undefined && health.debtWei > 0n && (
            <Button variant="secondary" disabled={busy} onClick={() => pledgeCall("Pay gas debt", "coverDebt")}>
              Pay gas debt
            </Button>
          )}
          <Button variant="secondary" disabled={busy} onClick={() => setEditing((v) => !v)}>
            {editing ? "Cancel edit" : "Edit rules"}
          </Button>
        </div>
      )}

      {!ended && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <TextField
              id={`approve-${p.address}`}
              label="Re-approve USDC"
              prefix="$"
              inputMode="decimal"
              value={approve}
              onChange={setApprove}
              hint="Sets the allowance the pledge may spend from your wallet."
            />
            <Button
              // 0 is a valid allowance (it revokes), so only an unparseable amount disables the button
              disabled={busy || toUsdc(approve) === undefined}
              onClick={() =>
                run(`Approve $${approve}`, () =>
                  writeContract(wagmiConfig, {
                    ...chain,
                    address: deployments.usdc[DEST_CHAIN.id] as Address,
                    abi: erc20Abi,
                    functionName: "approve",
                    args: [p.address, toUsdc(approve) ?? 0n],
                  }),
                )
              }
            >
              Approve
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <TextField
              id={`topup-${p.address}`}
              label="Top up gas tank (ETH)"
              inputMode="decimal"
              value={topUp}
              onChange={setTopUp}
              hint="Pays for matches. Refunded when you close."
            />
            <Button
              disabled={busy || !/^\d+(\.\d{1,18})?$/.test(topUp) || Number(topUp) <= 0}
              onClick={() =>
                run(`Top up ${topUp} ETH`, () =>
                  sendTransaction(wagmiConfig, { ...chain, to: p.address, value: parseEther(topUp) }),
                )
              }
            >
              Top up
            </Button>
          </div>
        </div>
      )}

      {editing && !ended && (
        <section aria-label="Edit rules" className="flex flex-col gap-3 rounded border border-neutral-200 p-3">
          <div className="flex flex-col gap-1">
            <label htmlFor={`ratio-${p.address}`} className="text-sm font-medium">
              Ratio
            </label>
            <select
              id={`ratio-${p.address}`}
              value={edit.ratioBps}
              onChange={(e) => setEdit({ ...edit, ratioBps: Number(e.target.value) })}
              className="w-40 rounded border border-neutral-300 px-2 py-1.5 text-sm"
            >
              {RATIO_OPTIONS.map((r) => (
                <option key={r.bps} value={r.bps}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              id={`pg-${p.address}`}
              label="Per-gift cap"
              prefix="$"
              value={edit.perGift}
              onChange={(v) => setEdit({ ...edit, perGift: v })}
              error={editErrors.perGift}
            />
            <TextField
              id={`mo-${p.address}`}
              label="Monthly cap (empty = none)"
              prefix="$"
              value={edit.monthly}
              onChange={(v) => setEdit({ ...edit, monthly: v })}
              error={editErrors.monthly}
            />
            <TextField
              id={`to-${p.address}`}
              label="Lifetime cap (empty = none)"
              prefix="$"
              value={edit.total}
              onChange={(v) => setEdit({ ...edit, total: v })}
              error={editErrors.total}
            />
            <TextField
              id={`end-${p.address}`}
              label="End date (UTC, empty = none)"
              type="date"
              value={edit.endDate}
              onChange={(v) => setEdit({ ...edit, endDate: v })}
              error={editErrors.endDate}
            />
            <TextField
              id={`min-${p.address}`}
              label="Smallest gift to match"
              prefix="$"
              value={edit.minGift}
              onChange={(v) => setEdit({ ...edit, minGift: v })}
              error={editErrors.minGift}
            />
            <TextField
              id={`donor-${p.address}`}
              label="Per-donor cap per month (empty = none)"
              prefix="$"
              value={edit.perDonor}
              onChange={(v) => setEdit({ ...edit, perDonor: v })}
              error={editErrors.perDonor}
            />
          </div>
          <Checkbox
            id={`co-${p.address}`}
            label="Only match gifts from my circle"
            checked={edit.circleOnly}
            onChange={(v) => setEdit({ ...edit, circleOnly: v })}
          />
          <p className="text-xs text-neutral-600">
            The cause, its addresses and the payout address can&apos;t change. To change them, close this pledge and
            create a new one.
          </p>
          <Button
            disabled={busy || Object.keys(editErrors).length > 0}
            onClick={async () => {
              const ok = await run("Save rules", () =>
                writeContract(wagmiConfig, {
                  ...chain,
                  address: p.address,
                  abi: twofoldPledgeAbi,
                  functionName: "updateConfig",
                  args: [toUpdatedConfig(p, edit)],
                }),
              );
              if (ok) setEditing(false);
            }}
          >
            Save rules
          </Button>
        </section>
      )}

      {!ended && (p.rules.circleOnly || p.circle.length > 0) && (
        <section aria-label="Circle" className="flex flex-col gap-2">
          <label htmlFor={`circle-${p.address}`} className="text-sm font-medium">
            Circle (one donor address per line)
          </label>
          <textarea
            id={`circle-${p.address}`}
            value={circleText}
            onChange={(e) => setCircleText(e.target.value)}
            rows={4}
            className="rounded border border-neutral-300 px-2 py-1 font-mono text-xs"
          />
          <p className="text-xs text-neutral-600">
            {diff.add.length} to add, {diff.remove.length} to remove
            {diff.add.length + diff.remove.length > 20 ? " (at most 20 per save)" : ""}.
          </p>
          <Button
            disabled={busy || diff.add.length + diff.remove.length === 0 || diff.add.length + diff.remove.length > 20}
            onClick={() =>
              run("Save circle", () =>
                writeContract(wagmiConfig, {
                  ...chain,
                  address: p.address,
                  abi: twofoldPledgeAbi,
                  functionName: "setCircle",
                  args: [diff.add, diff.remove],
                }),
              )
            }
          >
            Save circle
          </Button>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-3">
        {p.status !== "Closed" ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Close this pledge for good? The gas tank is refunded to you and matching stops."))
                pledgeCall("Close and refund", "close");
            }}
          >
            Close and refund gas
          </Button>
        ) : null}
        {ended && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              run("Free cause slots", () =>
                writeContract(wagmiConfig, {
                  ...chain,
                  address: deployments.factory,
                  abi: twofoldFactoryAbi,
                  functionName: "release",
                  args: [p.address],
                }),
              )
            }
          >
            Free this cause&apos;s pledge slot
          </Button>
        )}
      </div>
      <TxLine tx={last} />
    </article>
  );
}
