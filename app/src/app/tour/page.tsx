import type { Metadata } from "next";
import Link from "next/link";
import { chainName, explorerTx, tourChapters } from "@/lib/tour";

export const metadata: Metadata = {
  title: "The 60-second check · Twofold",
  description: "Every Twofold claim, the live testnet run that proves it, and each transaction in order.",
};

export default function TourPage() {
  const chapters = tourChapters();
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">The 60-second check</h1>
        <p className="text-neutral-700">
          Each chapter is a real run on testnets, recorded in <code className="text-sm">deployments/testnet.json</code>.
          Every step links to its transaction: the gift on its origin chain, the reactive transaction on Lasna, the
          callback on Base Sepolia. Nothing here needs a wallet. To recheck every match yourself, run{" "}
          <code className="text-sm">pnpm verify</code>.
        </p>
        <nav aria-label="Chapters" className="flex flex-wrap gap-2 text-sm">
          {chapters.map((c, i) => (
            <a
              key={c.id}
              href={`#${c.id}`}
              className="rounded-full border border-neutral-300 px-3 py-1 hover:bg-neutral-50"
            >
              {i + 1}. {c.title.split(",")[0]}
            </a>
          ))}
        </nav>
      </header>
      {chapters.map((c, i) => (
        <section
          key={c.id}
          id={c.id}
          aria-labelledby={`${c.id}-h`}
          className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4"
        >
          <h2 id={`${c.id}-h`} className="text-xl font-semibold">
            {i + 1}. {c.title}
          </h2>
          <p className="font-medium">{c.claim}</p>
          <p className="text-sm text-neutral-700">
            <span className="font-medium">Why it needs Reactive: </span>
            {c.why}
          </p>
          <ol className="flex flex-col gap-1 text-sm">
            {c.steps.map((s, j) => (
              <li key={`${s.tx}-${j}`} className="grid grid-cols-[2rem_1fr] gap-2">
                <span className="text-neutral-500">{j + 1}.</span>
                <span>
                  {s.what} ·{" "}
                  <a className="font-mono underline" href={explorerTx(s)} target="_blank" rel="noreferrer">
                    {chainName(s.chain)} {s.tx.slice(0, 10)}…
                  </a>
                </span>
              </li>
            ))}
          </ol>
          {c.result && <p className="text-sm text-emerald-900">Result: {c.result}</p>}
        </section>
      ))}
      <p className="text-sm text-neutral-600">
        Want to watch it happen? Open a{" "}
        <Link className="underline" href="/">
          pledge card
        </Link>{" "}
        and give from any chain, or read the{" "}
        <Link className="underline" href="/proof">
          soak report
        </Link>{" "}
        of rounds run every 6 hours with nobody watching.
      </p>
    </main>
  );
}
