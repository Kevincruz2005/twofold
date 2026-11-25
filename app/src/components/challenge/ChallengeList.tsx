"use client";

import { Loader } from "@/components/ui/Loader";
import Link from "next/link";
import { useChallenges } from "@/hooks/useChallenges";
import { short, usd } from "@/lib/format";
import { Progress } from "../card/Progress";
import { challengeChip, challengeSentence, circleChip, donorSummary } from "./challengeText";

/** Every challenge grant with its cross-chain progress. */
export function ChallengeList() {
  const { challenges, isLoading, error } = useChallenges();
  if (error) return <p role="alert">Couldn&apos;t read challenges: {String(error)}</p>;
  if (isLoading) return <p aria-live="polite">Reading challenges from Base Sepolia and Lasna…</p>;
  if (challenges.length === 0) return <p>No challenge grants yet.</p>;
  const now = Math.floor(Date.now() / 1000);
  return (
    <ul className="flex flex-col gap-3">
      {challenges.map((c) => (
        <li key={c.address} className="flex flex-col gap-2 rounded-[24px] border border-line bg-white p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link href={`/challenge/${c.address}`} className="font-medium underline-offset-4 hover:underline">
              {c.name}
            </Link>
            <span className="inline-flex h-7 items-center rounded-chip bg-stone px-2.5 text-xs font-medium text-ink">
              {challengeChip(c, now)}
            </span>
            {c.circleOnly && (
              <span className="inline-flex h-7 items-center rounded-chip border border-line px-2.5 text-xs">
                {circleChip(c)}
              </span>
            )}
          </div>
          <p className="text-sm text-body">{challengeSentence(c)}</p>
          <Progress label="Raised across chains" value={c.raised} max={c.goal} />
          <p className="text-xs text-muted">{donorSummary(c)}</p>
          <p className="text-xs text-muted">
            {c.giftCount} {c.giftCount === 1 ? "gift" : "gifts"} counted on Lasna · grant {usd(c.grant)} · challenge{" "}
            {short(c.address)}
          </p>
        </li>
      ))}
    </ul>
  );
}
