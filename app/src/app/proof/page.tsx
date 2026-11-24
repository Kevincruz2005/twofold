import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { parseSoak, summarize } from "@/lib/soak";

export const metadata: Metadata = {
  title: "Proof it keeps running · Twofold",
  description:
    "Soak rounds every 6 hours on three testnets with nobody watching, and the on-chain verification result.",
};
export const dynamic = "force-static";

const LABEL: Record<string, string> = {
  sepolia: "Ethereum Sepolia",
  baseSepolia: "Base Sepolia",
  unichainSepolia: "Unichain Sepolia",
};
const EXPLORER: Record<string, string> = {
  sepolia: "https://sepolia.etherscan.io/tx/",
  baseSepolia: "https://sepolia.basescan.org/tx/",
  unichainSepolia: "https://unichain-sepolia.blockscout.com/tx/",
};

/** Committed files, read when the page is built (the daily CI report refreshes them). */
function read(name: string): string {
  const p = join(process.cwd(), "..", "deployments", name);
  return existsSync(p) ? readFileSync(p, "utf8") : "";
}

export default function ProofPage() {
  const s = summarize(parseSoak(read("soak.jsonl")));
  const verdict = read("verification-report.md")
    .split("\n")
    .find((l) => l.startsWith("**Result:"))
    ?.replace(/\*\*/g, "");
  const fmt = (t?: string) => (t ? t.slice(0, 16).replace("T", " ") + " UTC" : "—");
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Proof it keeps running</h1>
        <p className="text-neutral-700">
          Every 6 hours a GitHub Actions job gives 1 USDC to a fictional soak cause on each origin chain (and 0.10 USDC
          of dust every other round, which must be ignored), then follows each gift through Lasna to its match on Base
          Sepolia. No one clicks anything in between. Once a day the job re-runs the full on-chain verification.
        </p>
      </header>

      <section aria-labelledby="soak-h" className="flex flex-col gap-3">
        <h2 id="soak-h" className="text-xl font-semibold">
          Soak
        </h2>
        <p className="text-lg">
          <span className="font-semibold">
            {s.matched}/{s.gifts} gifts matched
          </span>{" "}
          over {s.rounds} rounds · {s.dustIgnored}/{s.dust} dust gifts correctly ignored
        </p>
        <p className="text-sm text-neutral-600">
          From {fmt(s.first)} to {fmt(s.last)}.
        </p>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200">
              <th className="py-1 font-medium">Origin chain</th>
              <th className="py-1 font-medium">Matched</th>
              <th className="py-1 font-medium">p50 gift → match</th>
              <th className="py-1 font-medium">p95</th>
            </tr>
          </thead>
          <tbody>
            {s.byChain.map((c) => (
              <tr key={c.chain} className="border-b border-neutral-100">
                <td className="py-1">{LABEL[c.chain]}</td>
                <td className="py-1">
                  {c.matched}/{c.gifts}
                </td>
                <td className="py-1">{c.p50 === undefined ? "—" : `${c.p50} s`}</td>
                <td className="py-1">{c.p95 === undefined ? "—" : `${c.p95} s`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {s.failures.length > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-medium">Not as expected (shown, not hidden):</p>
            <ul className="list-disc pl-5">
              {s.failures.map((f, i) => (
                <li key={i}>
                  round {f.round}, {fmt(f.started)}, {LABEL[f.chain] ?? f.chain} {f.dust ? "dust" : "gift"}: {f.detail}
                  {f.gift && (
                    <>
                      {" "}
                      ·{" "}
                      <a
                        className="font-mono underline"
                        href={`${EXPLORER[f.chain]}${f.gift}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        gift
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="verify-h" className="flex flex-col gap-2">
        <h2 id="verify-h" className="text-xl font-semibold">
          On-chain verification
        </h2>
        <p>{verdict ?? "Not generated yet."}</p>
        <p className="text-sm text-neutral-700">
          <code>pnpm verify</code> rebuilds every pledge and challenge from events only, fetches each gift&apos;s origin
          log and each match&apos;s transaction, and checks 16 invariants: caps, the fixed payee, one match per gift, no
          self-matching, owed gifts paid inside their window, per-donor caps, challenges expired only after their
          deadline, and challenge goals recounted from the origin chains without trusting Lasna.
        </p>
        <p className="text-sm">
          See also the{" "}
          <Link className="underline" href="/tour">
            60-second check
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
