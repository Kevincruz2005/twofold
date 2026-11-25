"use client";

import { Loader } from "@/components/ui/Loader";
import { getAddress, isAddress, type Address } from "viem";
import { usePledgeHealth } from "@/hooks/usePledgeHealth";
import { useTwofold } from "@/hooks/useTwofold";
import { baseAddressUrl, ruleSentence, short, usdc } from "@/lib/format";
import { spentThisPeriod, statusChip } from "@/lib/status";
import { StatusChip } from "../StatusChip";
import { GiveButton } from "./GiveButton";
import { Progress } from "./Progress";
import { ShareLink } from "./ShareLink";
import { TwinFeed } from "./TwinFeed";

export function PledgeCard({ address }: { address: string }) {
  const valid = isAddress(address);
  const target: Address | undefined = valid ? getAddress(address) : undefined;
  const { pledges, fetchedAt, isLoading, error } = useTwofold();
  const p = pledges.find((x) => x.address === target);
  const { health } = usePledgeHealth(p?.address, p?.matcher);

  if (!valid) return <p role="alert">That isn&apos;t a promise address.</p>;
  if (error) return <p role="alert">Couldn&apos;t read the promise from the chain: {String(error)}</p>;
  if (isLoading) return <Loader>Reading the promise from Base Sepolia…</Loader>;
  if (!p) return <p role="alert">No Twofold promise at {short(address as Address)}.</p>;

  const now = fetchedAt ?? Math.floor(Date.now() / 1000);
  const status = statusChip(p, now, health);
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">{p.name}</h1>
          <StatusChip status={status} />
        </div>
        <p className="text-lg">{ruleSentence(p.rules)}</p>
        <p className="text-sm text-muted">
          Sponsor{" "}
          <a className="font-mono underline" href={baseAddressUrl(p.matcher)} target="_blank" rel="noreferrer">
            {short(p.matcher)}
          </a>{" "}
          · pays{" "}
          <a className="font-mono underline" href={`/c/${p.payoutCause}`}>
            {short(p.payoutCause)}
          </a>{" "}
          on Base Sepolia · contract{" "}
          <a className="font-mono underline" href={baseAddressUrl(p.address)} target="_blank" rel="noreferrer">
            {short(p.address)}
          </a>
        </p>
      </header>

      {p.status !== "Closed" && <GiveButton watch={p.watch} minGift={p.rules.minGift} />}

      <section aria-label="Progress" className="flex flex-col gap-3">
        {p.rules.periodCap > 0n && (
          <Progress label="This month" value={spentThisPeriod(p, now)} max={p.rules.periodCap} />
        )}
        {p.rules.totalCap > 0n ? (
          <Progress label="Lifetime" value={p.totalSpent} max={p.rules.totalCap} />
        ) : (
          <p className="text-sm">
            {usdc(p.totalSpent)} matched so far, over {p.matchCount} {p.matchCount === 1 ? "gift" : "gifts"}.
          </p>
        )}
      </section>

      <section aria-labelledby="feed-h" className="flex flex-col gap-2">
        <h2 id="feed-h" className="text-2xl font-medium leading-[1.2]">
          Gifts and their twin matches
        </h2>
        <TwinFeed twins={p.twins} />
      </section>

      <section aria-label="Share" className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">Share this promise</h2>
        <ShareLink path={`/p/${p.address}`} />
      </section>
    </article>
  );
}
