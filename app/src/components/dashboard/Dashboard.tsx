"use client";

import Link from "next/link";
import { useAccount } from "wagmi";
import { useChallenges } from "@/hooks/useChallenges";
import { usePledgeHealth } from "@/hooks/usePledgeHealth";
import { useTwofold } from "@/hooks/useTwofold";
import type { PledgeState } from "@/lib/state";
import { HealthPanel } from "./HealthPanel";
import { MatcherPledge } from "./MatcherPledge";
import { SponsorChallenge } from "./SponsorChallenge";

function WithHealth({ p, now }: { p: PledgeState; now: number }) {
  const { health } = usePledgeHealth(p.address, p.matcher);
  return (
    <MatcherPledge p={p} now={now} health={health} healthPanel={<HealthPanel p={p} now={now} health={health} />} />
  );
}

export function Dashboard() {
  const { address, isConnected } = useAccount();
  const { pledges, fetchedAt, isLoading, error } = useTwofold();
  const { challenges } = useChallenges();
  if (!isConnected || !address) return <p>Connect the wallet you pledged with to manage your pledges.</p>;
  if (error) return <p role="alert">Couldn&apos;t read pledges from the chain: {String(error)}</p>;
  if (isLoading) return <p aria-live="polite">Reading your pledges…</p>;
  const mine = pledges.filter((p) => p.matcher.toLowerCase() === address.toLowerCase());
  const myChallenges = challenges.filter((c) => c.sponsor.toLowerCase() === address.toLowerCase());
  if (mine.length === 0 && myChallenges.length === 0)
    return (
      <p>
        No pledges from this wallet yet.{" "}
        <Link href="/new" className="underline">
          Make one
        </Link>
        .
      </p>
    );
  const now = fetchedAt ?? Math.floor(Date.now() / 1000);
  return (
    <div className="flex flex-col gap-4">
      {mine.map((p) => (
        <WithHealth key={p.address} p={p} now={now} />
      ))}
      {myChallenges.map((c) => (
        <SponsorChallenge key={c.address} c={c} now={now} />
      ))}
    </div>
  );
}
