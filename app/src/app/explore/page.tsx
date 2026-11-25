import type { Metadata } from "next";
import Link from "next/link";
import { LiveFeed } from "@/components/LiveFeed";
import { LiveToast } from "@/components/LiveToast";
import { PledgeList } from "@/components/PledgeList";
import { ChallengeList } from "@/components/challenge/ChallengeList";
import { Lookup } from "@/components/receipt/Lookup";
import { Button } from "@/components/ui/Button";
import { PageHeader, SectionHeading, Tile } from "@/components/ui/Tile";

export const metadata: Metadata = {
  title: "Explore · Twofold",
  description: "Every gift on the watched chains and the promises that matched it, read from the chain.",
};

export default function Explore() {
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-16 px-[clamp(16px,4vw,64px)] py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <PageHeader kicker="Explore" title="Gifts, promises and their twins">
          Everything here is read from the chain: each gift on Ethereum Sepolia, Base Sepolia or Unichain Sepolia next
          to the match it triggered on Base Sepolia.
        </PageHeader>
        <div className="flex flex-wrap gap-3">
          <Button href="/new">Make a promise</Button>
          <Button href="/new/challenge" variant="secondary">
            Offer a challenge
          </Button>
        </div>
      </div>

      <section aria-labelledby="lookup-heading" className="flex flex-col gap-5">
        <SectionHeading kicker="Check a gift" id="lookup-heading">
          Was my gift matched?
        </SectionHeading>
        <Tile tone="white">
          <Lookup />
        </Tile>
      </section>

      <section aria-labelledby="feed-heading" className="flex flex-col gap-5">
        <SectionHeading kicker="Live" id="feed-heading">
          Latest gifts and their twins
        </SectionHeading>
        <LiveFeed />
      </section>

      <section aria-labelledby="pledges-heading" className="flex flex-col gap-5">
        <SectionHeading kicker="Matching gifts" id="pledges-heading">
          Promises
        </SectionHeading>
        <PledgeList />
      </section>

      <section aria-labelledby="challenges-heading" className="flex flex-col gap-5">
        <SectionHeading kicker="Challenge grants" id="challenges-heading">
          Goals counted across chains
        </SectionHeading>
        <p className="max-w-2xl text-body">
          &quot;I&apos;ll give $X once donors raise $Y on any chain.&quot; The running total lives on Lasna, the only
          place that sees every chain.{" "}
          <Link href="/docs/challenges" className="underline underline-offset-4">
            How challenges work
          </Link>
        </p>
        <ChallengeList />
      </section>
      <LiveToast />
    </main>
  );
}
