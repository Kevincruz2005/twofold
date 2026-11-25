import type { Metadata } from "next";
import Link from "next/link";
import { TourPath } from "@/components/TourPath";
import { chainName, explorerTx, tourChapters } from "@/lib/tour";
import raw from "../../../../deployments/testnet.json";

// the standing 1:1 promise is the one a visitor can give to and watch matched
const sponsorA = raw.pledges.find((p) => p.label === "sponsor-a-standing")?.address;

const FROM: Record<string, string> = {
  challenge: "Gifts on 3 chains",
  cron: "Cron tick",
  "two-sponsors": "Gift on any chain",
};

export const metadata: Metadata = {
  title: "The 60-second check · Twofold",
  description: "Every Twofold claim, the live testnet run that proves it, and each transaction in order.",
};

export default function TourPage() {
  const chapters = tourChapters();
  return (
    <main className="mx-auto flex w-full max-w-[920px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">The 60-second check</h1>
        <p className="text-body">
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
              className="rounded-full border border-line bg-white px-3.5 py-1.5 hover:bg-stone"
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
          className="flex flex-col gap-3 rounded-[24px] border border-line bg-white p-5 md:p-6"
        >
          <h2 id={`${c.id}-h`} className="text-2xl font-medium leading-[1.2]">
            {i + 1}. {c.title}
          </h2>
          <TourPath from={FROM[c.id] ?? "Gift on a chain"} to={c.id === "cron" ? "Expire on Base" : "Match on Base"} />
          <p className="font-medium">{c.claim}</p>
          <p className="text-sm text-body">
            <span className="font-medium">Why it needs Reactive: </span>
            {c.why}
          </p>
          <ol className="flex flex-col gap-1 text-sm">
            {c.steps.map((s, j) => (
              <li key={`${s.tx}-${j}`} className="grid grid-cols-[2rem_1fr] gap-2">
                <span className="text-muted">{j + 1}.</span>
                <span>
                  {s.what} ·{" "}
                  <a className="font-mono underline" href={explorerTx(s)} target="_blank" rel="noreferrer">
                    {chainName(s.chain)} {s.tx.slice(0, 10)}…
                  </a>
                </span>
              </li>
            ))}
          </ol>
          {c.result && <p className="text-sm text-ok">Result: {c.result}</p>}
        </section>
      ))}
      <p className="text-sm text-muted">
        Want to watch it happen? Open a{" "}
        <Link className="underline" href={sponsorA ? `/p/${sponsorA}` : "/explore"}>
          promise card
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
