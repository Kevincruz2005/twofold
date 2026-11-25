import Link from "next/link";
import { Hero } from "@/components/hero/Hero";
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
    <>
      <Hero />
      <main className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-10">
        <section className="flex flex-col gap-4">
          <h1 className="text-4xl font-semibold">Promise to match every gift, and it keeps itself.</h1>
          <p className="text-lg text-neutral-700">
            Say once how you&apos;ll match a cause. Whenever anyone gives to it on Ethereum, Base or Unichain, a
            Reactive contract sees the gift and your promise pays itself, from your wallet to the cause, within seconds,
            with proof.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/new"
              className="rounded bg-neutral-900 px-4 py-2 font-medium text-white hover:bg-neutral-700 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
            >
              Make a pledge
            </Link>
            <Link
              href="/tour"
              className="rounded border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
            >
              See the 60-second proof
            </Link>
            <Link
              href="/g"
              className="rounded border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
            >
              Was my gift matched?
            </Link>
          </div>
        </section>

        <section aria-labelledby="kinds-heading">
          <h2 id="kinds-heading" className="mb-3 text-xl font-semibold">
            Three ways to promise
          </h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <li className="rounded-lg border border-neutral-200 p-4">
              <p className="text-sm font-semibold">Matching gift</p>
              <p className="mt-1 text-sm text-neutral-700">
                &quot;I match every gift 1:1, up to $25 a gift and $100 a month.&quot; Optional per-donor cap. Several
                sponsors can match the same cause.
              </p>
            </li>
            <li className="rounded-lg border border-neutral-200 p-4">
              <p className="text-sm font-semibold">Challenge grant</p>
              <p className="mt-1 text-sm text-neutral-700">
                &quot;I give $500 once donors raise $500 by Dec 31.&quot; Gifts on every chain count toward one total.
              </p>
              <Link className="mt-2 inline-block text-sm underline" href="/new/challenge">
                Offer one
              </Link>
            </li>
            <li className="rounded-lg border border-neutral-200 p-4">
              <p className="text-sm font-semibold">Team match</p>
              <p className="mt-1 text-sm text-neutral-700">
                Match only gifts from a circle of addresses, like an employer matching its staff.
              </p>
            </li>
          </ul>
          <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
            <span className="font-semibold">Nothing is silently dropped.</span> If your allowance, balance or gas tank
            runs short, the gift is owed for 14 days and paid by itself the moment you refill. No button, no keeper.
          </p>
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
    </>
  );
}
