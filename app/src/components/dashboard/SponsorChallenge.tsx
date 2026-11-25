"use client";

import Link from "next/link";
import { writeContract } from "wagmi/actions";
import { twofoldChallengeAbi } from "@/generated";
import { useTx } from "@/hooks/useTx";
import { DEST_CHAIN } from "@/lib/chains";
import type { ChallengeState } from "@/lib/challenges";
import { wagmiConfig } from "@/lib/wagmi";
import { Progress } from "../card/Progress";
import { challengeChip, challengeSentence, circleChip, donorSummary } from "../challenge/challengeText";
import { Button } from "../wizard/fields";
import { TxLine } from "./TxLine";

/** A sponsor's challenge grant on the dashboard: progress and the only control it has, close (refunds the tank). */
export function SponsorChallenge({ c, now }: { c: ChallengeState; now: number }) {
  const { run, last, busy } = useTx();
  return (
    <article
      className="flex flex-col gap-3 rounded-[24px] border border-line bg-white p-5 md:p-6"
      aria-labelledby={`h-${c.address}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`h-${c.address}`} className="text-lg font-semibold">
          <Link href={`/challenge/${c.address}`} className="underline-offset-4 hover:underline">
            Challenge · {c.name}
          </Link>
        </h2>
        <span className="inline-flex h-7 items-center rounded-chip bg-stone px-2.5 text-xs font-medium text-ink">
          {challengeChip(c, now)}
        </span>
        {c.circleOnly && (
          <span className="inline-flex h-7 items-center rounded-chip border border-line px-2.5 text-xs">
            {circleChip(c)}
          </span>
        )}
      </header>
      <p className="text-sm text-body">{challengeSentence(c)}</p>
      <Progress label="Raised across chains" value={c.raised} max={c.goal} />
      <p className="text-xs text-muted">{donorSummary(c)}</p>
      {c.status !== "Closed" && (
        <div>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Close this challenge? The gas tank is refunded and it will never pay."))
                run("Close and refund gas", () =>
                  writeContract(wagmiConfig, {
                    chainId: DEST_CHAIN.id,
                    address: c.address,
                    abi: twofoldChallengeAbi,
                    functionName: "close",
                  }),
                );
            }}
          >
            {c.status === "Active" ? "Cancel and refund gas" : "Recover the rest of the gas tank"}
          </Button>
        </div>
      )}
      <TxLine tx={last} />
    </article>
  );
}
