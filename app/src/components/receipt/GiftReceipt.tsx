"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { isHex, type Hex } from "viem";
import { useChallenges } from "@/hooks/useChallenges";
import { useTwofold } from "@/hooks/useTwofold";
import { originById } from "@/lib/chains";
import { baseTxUrl, lasnaTxUrl, originTxUrl, short, usdc } from "@/lib/format";
import { fetchGiftLogs, outcomesFor } from "@/lib/receipt";
import { Outcome } from "./Outcome";

/** The full path of one gift: origin transfer → Lasna → every sponsor's outcome and every challenge that counted it. */
export function GiftReceipt({ chainId, tx }: { chainId: number; tx: string }) {
  const o = originById(chainId);
  const valid = !!o && isHex(tx) && tx.length === 66;
  const gift = useQuery({
    queryKey: ["gift", chainId, tx],
    queryFn: () => fetchGiftLogs(chainId, tx as Hex),
    enabled: valid,
  });
  const { pledges, isLoading } = useTwofold();
  const { challenges } = useChallenges();
  if (!valid) return <p role="alert">That isn&apos;t a gift on a watched chain.</p>;
  if (gift.error) return <p role="alert">Couldn&apos;t read that transaction: {String(gift.error)}</p>;
  if (gift.isLoading || isLoading) return <p aria-live="polite">Following the gift across chains…</p>;
  const logs = gift.data ?? [];
  if (logs.length === 0) return <p>No USDC transfer in that transaction.</p>;
  return (
    <div className="flex flex-col gap-6">
      {logs.map((l) => {
        const { twins, counted } = outcomesFor(l.key, pledges, challenges);
        const lasna = twins.find((t) => t.twin.forwardedTx)?.twin.forwardedTx;
        return (
          <article key={l.key} className="flex flex-col gap-3 rounded-[24px] border border-line bg-white p-5 md:p-6">
            <h2 className="text-2xl font-medium leading-[1.2]">
              {usdc(l.value)} to {short(l.to)} on {o!.label}
            </h2>
            <ol className="flex flex-col gap-2 text-sm">
              <li>
                <span className="font-medium">1. The gift</span> from {short(l.from)} ·{" "}
                <a
                  className="font-mono underline"
                  href={originTxUrl(chainId, tx as Hex)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {short(tx as Hex)}
                </a>
              </li>
              <li>
                <span className="font-medium">2. Reactive Lasna</span>{" "}
                {lasna ? (
                  <>
                    saw it and asked {twins.length === 1 ? "the sponsor" : `${twins.length} sponsors`} to match ·{" "}
                    <a className="font-mono underline" href={lasnaTxUrl(lasna)} target="_blank" rel="noreferrer">
                      {short(lasna)}
                    </a>
                  </>
                ) : twins.length > 0 ? (
                  "forwarded it"
                ) : (
                  "did not forward it: not a watched cause, below a minimum, from a sponsor, or caps already reached"
                )}
              </li>
              {twins.map(({ pledge, twin }, i) => (
                <li key={pledge.address}>
                  <span className="font-medium">
                    {3 + i}.{" "}
                    <Link className="underline" href={`/p/${pledge.address}`}>
                      {pledge.name}
                    </Link>
                  </span>{" "}
                  (sponsor {short(pledge.matcher)}): <Outcome twin={twin} /> ·{" "}
                  <a className="font-mono underline" href={baseTxUrl(twin.tx)} target="_blank" rel="noreferrer">
                    {short(twin.tx)}
                  </a>
                </li>
              ))}
              {counted.map(({ challenge, gift: g }) => (
                <li key={challenge.address}>
                  <span className="font-medium">
                    Challenge{" "}
                    <Link className="underline" href={`/challenge/${challenge.address}`}>
                      {challenge.name}
                    </Link>
                  </span>
                  : counted as gift #{g.count}, raised {usdc(g.raised)} of {usdc(challenge.goal)} ·{" "}
                  <a className="font-mono underline" href={lasnaTxUrl(g.tx)} target="_blank" rel="noreferrer">
                    {short(g.tx)}
                  </a>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </div>
  );
}
