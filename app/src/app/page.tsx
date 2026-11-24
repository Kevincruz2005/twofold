import Link from "next/link";
import { LiveFeed } from "@/components/LiveFeed";
import { PledgeList } from "@/components/PledgeList";
import { ChallengeList } from "@/components/challenge/ChallengeList";

const STEPS = [
  {
    title: "Pledge once",
    text: "Pick a cause and its address on each chain, a ratio and your caps. Approve a USDC allowance and add a small gas tank.",
  },
  {
    title: "Anyone gives",
    text: "Donors send USDC to the cause on Ethereum, Base or Unichain (testnets). The cause doesn't integrate anything.",
  },
  {
    title: "It matches itself",
    text: "A Reactive contract sees each gift and your pledge pays the match from your wallet to the cause, within seconds, with proof.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-10">
      <section className="flex flex-col gap-3">
        <h1 className="text-4xl font-semibold">Promise to match every gift, and it keeps itself.</h1>
        <p className="text-lg text-neutral-700">
          Twofold turns &quot;I&apos;ll match every donation to this cause&quot; into a pledge that runs by itself, and
          shows every gift next to its twin match.
        </p>
        <div className="flex gap-3">
          <Link
            href="/new"
            className="rounded bg-neutral-900 px-4 py-2 font-medium text-white hover:bg-neutral-700 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
          >
            Make a pledge
          </Link>
          <a
            href="#feed-heading"
            className="rounded border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
          >
            See it working
          </a>
        </div>
      </section>

      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="mb-3 text-xl font-semibold">
          How it works
        </h2>
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-lg border border-neutral-200 p-4">
              <p className="text-sm font-semibold">
                {i + 1}. {s.title}
              </p>
              <p className="mt-1 text-sm text-neutral-700">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="feed-heading">
        <h2 id="feed-heading" className="mb-3 text-xl font-semibold">
          Latest gifts and their twins
        </h2>
        <LiveFeed />
      </section>

      <section aria-labelledby="pledges-heading">
        <h2 id="pledges-heading" className="mb-3 text-xl font-semibold">
          Pledges
        </h2>
        <PledgeList />
      </section>

      <section aria-labelledby="challenges-heading">
        <h2 id="challenges-heading" className="mb-1 text-xl font-semibold">
          Challenge grants
        </h2>
        <p className="mb-3 text-sm text-neutral-700">
          &quot;I&apos;ll give $X once donors raise $Y on any chain.&quot; The running total lives on Lasna, the only
          place that sees every chain.
        </p>
        <ChallengeList />
      </section>

      <footer className="border-t border-neutral-200 pt-4 text-xs text-neutral-600">
        Testnets only (Ethereum Sepolia, Base Sepolia, Unichain Sepolia, Reactive Lasna). Demo causes are fictional.
      </footer>
    </main>
  );
}
