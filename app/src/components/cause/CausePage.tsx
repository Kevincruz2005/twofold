"use client";

import { Loader } from "@/components/ui/Loader";
import { LiveToast } from "@/components/LiveToast";
import Link from "next/link";
import { useState } from "react";
import { getAddress, isAddress } from "viem";
import { useChallenges } from "@/hooks/useChallenges";
import { useTwofold } from "@/hooks/useTwofold";
import { toUsdc } from "@/lib/config";
import { baseAddressUrl, ruleSentence, short, usd, usdc } from "@/lib/format";
import { previewCause } from "@/lib/preview";
import { statusChip } from "@/lib/status";
import { Progress } from "../card/Progress";
import { ShareLink } from "../card/ShareLink";
import { StatusChip } from "../StatusChip";
import { challengeChip, challengeSentence, circleChip, donorSummary } from "../challenge/challengeText";
import { TextField } from "../wizard/fields";

/** One cause: every sponsor and challenge on it, what a gift unlocks right now, and what it has received. */
export function CausePage({ cause }: { cause: string }) {
  const { pledges, fetchedAt, isLoading } = useTwofold();
  const { challenges } = useChallenges();
  const [amount, setAmount] = useState("10");
  if (!isAddress(cause)) return <p role="alert">That isn&apos;t a cause address.</p>;
  if (isLoading) return <Loader>Reading sponsors from Base Sepolia…</Loader>;
  const c = getAddress(cause);
  const now = fetchedAt ?? Math.floor(Date.now() / 1000);
  const value = toUsdc(amount) ?? 0n;
  const pv = previewCause(pledges, c, value, now);
  const onCause = challenges.filter((x) => x.payoutCause === c);
  const name = pv.pledges[0]?.name ?? onCause[0]?.name ?? `Cause ${short(c)}`;
  const giftsMatched = pv.pledges.reduce((n, p) => n + p.twins.filter((t) => t.outcome.kind === "matched").length, 0);
  const matchedTotal = pv.pledges.reduce((s, p) => s + p.totalSpent, 0n);
  const grants = onCause.filter((x) => x.status === "Unlocked").reduce((s, x) => s + x.grant, 0n);

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">{name}</h1>
        <p className="text-sm text-muted">
          Cause{" "}
          <a className="font-mono underline" href={baseAddressUrl(c)} target="_blank" rel="noreferrer">
            {short(c)}
          </a>{" "}
          · {pv.pledges.length} {pv.pledges.length === 1 ? "sponsor" : "sponsors"} · {onCause.length}{" "}
          {onCause.length === 1 ? "challenge grant" : "challenge grants"}
        </p>
      </header>

      <section
        aria-labelledby="unlock-h"
        className="flex flex-col gap-3 rounded-[24px] border border-line bg-white p-5 md:p-6"
      >
        <h2 id="unlock-h" className="text-2xl font-medium leading-[1.2]">
          What your gift unlocks right now
        </h2>
        <div className="max-w-xs">
          <TextField
            id="amount"
            label="If you give"
            prefix="$"
            inputMode="decimal"
            value={amount}
            onChange={setAmount}
          />
        </div>
        <p className="text-lg" aria-live="polite">
          {value > 0n ? (
            <>
              A {usd(value)} gift here unlocks up to <span className="font-semibold">{usd(pv.total)}</span> from{" "}
              {pv.sponsors} {pv.sponsors === 1 ? "sponsor" : "sponsors"}: {usd(value + pv.total)} for the cause.
            </>
          ) : (
            "Enter an amount."
          )}
        </p>
        <p className="text-xs text-muted">
          From each sponsor&apos;s ratio and remaining caps. Sponsors fund matches from their own wallets, so a match
          can be owed for up to 14 days if a wallet runs short. Give on Ethereum, Base or Unichain Sepolia: all count.
        </p>
      </section>

      <section aria-label="Totals" className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <p className="rounded-btn border border-line bg-white p-3">
          <span className="block text-[clamp(26px,2.6vw,34px)] font-medium leading-[1.15]">{usdc(matchedTotal)}</span>
          matched over {giftsMatched} gifts
        </p>
        <p className="rounded-btn border border-line bg-white p-3">
          <span className="block text-[clamp(26px,2.6vw,34px)] font-medium leading-[1.15]">{usdc(grants)}</span>from
          challenge grants
        </p>
        <p className="rounded-btn border border-line bg-white p-3">
          <span className="block text-[clamp(26px,2.6vw,34px)] font-medium leading-[1.15]">{pv.sponsors}</span>sponsors
          matching now
        </p>
      </section>

      <section aria-labelledby="sponsors-h" className="flex flex-col gap-2">
        <h2 id="sponsors-h" className="text-2xl font-medium leading-[1.2]">
          Sponsors
        </h2>
        {pv.each.length === 0 && <p className="text-sm">No matching sponsors yet.</p>}
        <ul className="flex flex-col gap-2">
          {pv.each.map(({ pledge: p, match }) => (
            <li key={p.address} className="flex flex-col gap-1 rounded-btn border border-line bg-white p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link className="font-medium underline" href={`/p/${p.address}`}>
                  Sponsor {short(p.matcher)}
                </Link>
                <StatusChip status={statusChip(p, now)} />
              </div>
              <span>{ruleSentence(p.rules)}</span>
              <span className="text-muted">
                Would add {usd(match)} to a {usd(value)} gift · {usdc(p.totalSpent)} matched so far
              </span>
            </li>
          ))}
        </ul>
      </section>

      {onCause.length > 0 && (
        <section aria-labelledby="ch-h" className="flex flex-col gap-2">
          <h2 id="ch-h" className="text-2xl font-medium leading-[1.2]">
            Challenge grants
          </h2>
          {onCause.map((x) => (
            <div key={x.address} className="flex flex-col gap-2 rounded-btn border border-line bg-white p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link className="font-medium underline" href={`/challenge/${x.address}`}>
                  Sponsor {short(x.sponsor)}
                </Link>
                <span className="inline-flex h-7 items-center rounded-chip bg-stone px-2.5 text-xs text-ink">
                  {challengeChip(x, now)}
                </span>
                {x.circleOnly && (
                  <span className="inline-flex h-7 items-center rounded-chip border border-line px-2.5 text-xs">
                    {circleChip(x)}
                  </span>
                )}
              </div>
              <span>{challengeSentence(x)}</span>
              <Progress label="Raised across chains" value={x.raised} max={x.goal} />
              <span className="text-xs text-muted">{donorSummary(x)}</span>
            </div>
          ))}
        </section>
      )}

      <section aria-label="Share" className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">Share this cause</h2>
        <ShareLink path={`/c/${c}`} />
      </section>
      <LiveToast />
    </article>
  );
}
