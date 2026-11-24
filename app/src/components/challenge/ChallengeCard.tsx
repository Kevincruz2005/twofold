"use client";

import { getAddress, isAddress } from "viem";
import { useChallenges } from "@/hooks/useChallenges";
import { baseAddressUrl, baseTxUrl, lasnaTxUrl, short, usd, usdc } from "@/lib/format";
import { Progress } from "../card/Progress";
import { challengeChip, challengeSentence } from "./challengeText";

/** A challenge grant: its promise, progress summed across chains on Lasna, every counted gift and the unlock. */
export function ChallengeCard({ address }: { address: string }) {
  const { challenges, isLoading, error } = useChallenges();
  if (!isAddress(address)) return <p role="alert">That isn&apos;t a challenge address.</p>;
  if (error) return <p role="alert">Couldn&apos;t read the challenge: {String(error)}</p>;
  if (isLoading) return <p aria-live="polite">Reading the challenge from Base Sepolia and Lasna…</p>;
  const c = challenges.find((x) => x.address === getAddress(address));
  if (!c) return <p role="alert">No Twofold challenge at {short(getAddress(address))}.</p>;
  const now = Math.floor(Date.now() / 1000);
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold">{c.name}</h1>
          <span className="rounded-full border border-neutral-300 px-2 py-0.5 text-xs font-medium">
            {challengeChip(c, now)}
          </span>
        </div>
        <p className="text-lg">{challengeSentence(c)}</p>
        <p className="text-sm text-neutral-600">
          Sponsor{" "}
          <a className="font-mono underline" href={baseAddressUrl(c.sponsor)} target="_blank" rel="noreferrer">
            {short(c.sponsor)}
          </a>{" "}
          · pays{" "}
          <a className="font-mono underline" href={baseAddressUrl(c.payoutCause)} target="_blank" rel="noreferrer">
            {short(c.payoutCause)}
          </a>{" "}
          on Base Sepolia · challenge{" "}
          <a className="font-mono underline" href={baseAddressUrl(c.address)} target="_blank" rel="noreferrer">
            {short(c.address)}
          </a>
        </p>
      </header>

      <section aria-label="Progress" className="flex flex-col gap-2">
        <Progress label="Raised across Ethereum, Base and Unichain" value={c.raised} max={c.goal} />
        <p className="text-sm text-neutral-700">
          Only the Reactive contract on Lasna sees gifts on every chain, so it keeps this total and asks the challenge
          to pay {usd(c.grant)} the moment the goal is reached. Gifts below {usd(c.minGift)} and gifts from matchers or
          sponsors don&apos;t count.
        </p>
        {c.unlockTx && (
          <p className="text-sm">
            Grant paid:{" "}
            <a className="font-mono underline" href={baseTxUrl(c.unlockTx)} target="_blank" rel="noreferrer">
              {short(c.unlockTx)}
            </a>
          </p>
        )}
        {c.owedUntil && c.status === "Active" && (
          <p className="text-sm text-amber-900">
            The goal was reached but the sponsor&apos;s USDC was short. The grant is paid automatically when funds
            return, until {new Date(c.owedUntil * 1000).toISOString().slice(0, 10)}.
          </p>
        )}
      </section>

      <section aria-labelledby="gifts-h" className="flex flex-col gap-2">
        <h2 id="gifts-h" className="text-xl font-semibold">
          Gifts counted
        </h2>
        {c.gifts.length === 0 ? (
          <p className="text-sm text-neutral-600">No gifts counted yet. The first one will appear here.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-neutral-200 rounded border border-neutral-200">
            {c.gifts.map((g) => (
              <li key={g.key} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span>
                  gift #{g.count} · <span className="font-medium">{usdc(g.amount)}</span> · raised {usdc(g.raised)}
                </span>
                <a
                  className="font-mono text-neutral-600 underline"
                  href={lasnaTxUrl(g.tx)}
                  target="_blank"
                  rel="noreferrer"
                >
                  counted on Lasna {short(g.tx)}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
