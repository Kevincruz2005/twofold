"use client";

import { Loader } from "@/components/ui/Loader";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { isHex, type Hex } from "viem";
import { TxLink } from "@/components/ui/TxLink";
import { useChallenges } from "@/hooks/useChallenges";
import { useTwofold } from "@/hooks/useTwofold";
import { useTxTime } from "@/hooks/useTxTime";
import type { ChallengeState } from "@/lib/challenges";
import { DEST_CHAIN, lasna, originById } from "@/lib/chains";
import { baseTxUrl, lasnaTxUrl, originTxUrl, short, usdc } from "@/lib/format";
import { fetchGiftLogs, outcomesFor, type GiftLog } from "@/lib/receipt";
import type { PledgeState, Twin } from "@/lib/state";
import { Hop, Journey } from "./Journey";
import { Outcome } from "./Outcome";

const Chip = ({ tone, children }: { tone: "violet" | "sky"; children: string }) => (
  <span
    className={`rounded-chip px-2 py-0.5 text-xs font-medium ${tone === "violet" ? "bg-violet-pale text-violet-text" : "bg-sky-light text-sky-text"}`}
  >
    {children}
  </span>
);

/** Block times have one-second resolution, so 0 means "within the same second". */
const seconds = (s: number) => (s < 1 ? "under 1 s" : `${Math.round(s)} s`);

/** One sponsor's outcome as a hop, with how long after Lasna's relay the match was paid. */
function MatchHop({ pledge, twin, since }: { pledge: PledgeState; twin: Twin; since?: number }) {
  const t = useTxTime(DEST_CHAIN.id, twin.tx);
  const tone = twin.outcome.kind === "matched" ? "match" : twin.outcome.kind === "owed" ? "owed" : "skipped";
  return (
    <Hop
      tone={tone}
      title={
        <Link className="underline-offset-4 hover:underline" href={`/p/${pledge.address}`}>
          {pledge.name}
        </Link>
      }
      chip={
        twin.outcome.kind === "matched" && t !== undefined && since !== undefined ? (
          <Chip tone="sky">{`paid ${seconds(t - since)} later`}</Chip>
        ) : undefined
      }
    >
      <p>
        Sponsor {short(pledge.matcher)}: <Outcome twin={twin} />
      </p>
      <p>
        <TxLink hash={twin.tx} href={baseTxUrl(twin.tx)} label="Match" />
      </p>
    </Hop>
  );
}

function ReceiptArticle({
  l,
  chainId,
  tx,
  pledges,
  challenges,
}: {
  l: GiftLog;
  chainId: number;
  tx: Hex;
  pledges: PledgeState[];
  challenges: ChallengeState[];
}) {
  const o = originById(chainId)!;
  const { twins, counted } = outcomesFor(l.key, pledges, challenges);
  const lasnaTx = twins.find((t) => t.twin.forwardedTx)?.twin.forwardedTx;
  const tGift = useTxTime(chainId, tx);
  const tLasna = useTxTime(lasnaTx ? lasna.id : undefined, lasnaTx);
  const since = tLasna ?? tGift;
  return (
    <article className="flex flex-col gap-5 rounded-[24px] border border-line bg-white/60 p-5 md:p-6">
      <h2 className="text-[clamp(24px,2.4vw,32px)] font-medium leading-[1.15]">
        {usdc(l.value)} to {short(l.to)} on {o.label}
      </h2>
      <Journey>
        <Hop tone="gift" title="The gift">
          <p>From {short(l.from)}</p>
          <p>
            <TxLink hash={tx} href={originTxUrl(chainId, tx)} label="Gift" />
          </p>
        </Hop>
        <Hop
          tone={lasnaTx || twins.length > 0 ? "reactive" : "skipped"}
          title="Reactive on Lasna"
          chip={
            tGift !== undefined && tLasna !== undefined ? (
              <Chip tone="violet">{`relayed in ${seconds(tLasna - tGift)}`}</Chip>
            ) : undefined
          }
        >
          {lasnaTx ? (
            <>
              <p>
                Saw the transfer and asked {twins.length === 1 ? "the sponsor" : `${twins.length} sponsors`} to match.
              </p>
              <p>
                <TxLink hash={lasnaTx} href={lasnaTxUrl(lasnaTx)} label="Lasna transaction" />
              </p>
            </>
          ) : twins.length > 0 ? (
            <p>Forwarded it.</p>
          ) : (
            <p>Did not forward it: not a watched cause, below a minimum, from a sponsor, or caps already reached.</p>
          )}
        </Hop>
        {twins.map(({ pledge, twin }) => (
          <MatchHop key={pledge.address} pledge={pledge} twin={twin} since={since} />
        ))}
        {counted.map(({ challenge, gift: g }) => (
          <Hop
            key={challenge.address}
            tone="challenge"
            title={
              <Link className="underline-offset-4 hover:underline" href={`/challenge/${challenge.address}`}>
                Challenge: {challenge.name}
              </Link>
            }
          >
            <p>
              Counted as gift #{g.count}: raised {usdc(g.raised)} of {usdc(challenge.goal)}.
            </p>
            <p>
              <TxLink hash={g.tx} href={lasnaTxUrl(g.tx)} label="Lasna count" />
            </p>
          </Hop>
        ))}
      </Journey>
    </article>
  );
}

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
  if (gift.isLoading || isLoading) return <Loader>Following the gift across chains…</Loader>;
  const logs = gift.data ?? [];
  if (logs.length === 0) return <p>No USDC transfer in that transaction.</p>;
  return (
    <div className="flex flex-col gap-6">
      {logs.map((l) => (
        <ReceiptArticle key={l.key} l={l} chainId={chainId} tx={tx as Hex} pledges={pledges} challenges={challenges} />
      ))}
    </div>
  );
}
