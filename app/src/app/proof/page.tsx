import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { CodeBox } from "@/components/landing/CodeBox";
import { PageHeader, Tile } from "@/components/ui/Tile";
import { reportStats } from "@/lib/reportStats";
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

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <Tile tone="white" className="flex flex-col gap-1 !p-5 md:!p-6">
      <p className="text-[clamp(32px,3.4vw,48px)] font-light leading-none tracking-[-0.04em] text-ink tabular-nums">
        {value}
      </p>
      <p className="text-sm text-body">{label}</p>
    </Tile>
  );
}

export default function ProofPage() {
  const s = summarize(parseSoak(read("soak.jsonl")));
  const report = read("verification-report.md");
  const r = reportStats(report);
  const verdict = report
    .split("\n")
    .find((l) => l.startsWith("**Result:"))
    ?.replace(/\*\*/g, "");
  const fmt = (t?: string) => (t ? t.slice(0, 16).replace("T", " ") + " UTC" : "—");
  return (
    <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-12 px-[clamp(16px,4vw,64px)] py-12">
      <PageHeader kicker="Proof" title="Proof it keeps running">
        Every 6 hours a GitHub Actions job gives 1 USDC to a fictional soak cause on each origin chain (and 0.10 USDC of
        dust every other round, which must be ignored), then follows each gift through Lasna to its match on Base
        Sepolia. No one clicks anything in between. Once a day the job re-runs the full on-chain verification.
      </PageHeader>

      <section aria-labelledby="soak-h" className="flex flex-col gap-5">
        <h2 id="soak-h" className="text-2xl font-medium leading-[1.2]">
          Soak
        </h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Stat value={`${s.matched}/${s.gifts}`} label="gifts matched" />
          <Stat value={String(s.rounds)} label="rounds run unattended" />
          <Stat value={`${s.dustIgnored}/${s.dust}`} label="dust gifts correctly ignored" />
          <Stat value={r.medianSeconds === undefined ? "—" : `${r.medianSeconds} s`} label="median gift to match" />
        </div>
        <p className="text-sm text-muted">
          From {fmt(s.first)} to {fmt(s.last)}.
        </p>
        <div className="overflow-x-auto rounded-[20px] border border-line bg-white">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="px-5 py-3 font-medium">Origin chain</th>
                <th className="px-5 py-3 font-medium">Matched</th>
                <th className="px-5 py-3 font-medium">p50 gift → match</th>
                <th className="px-5 py-3 font-medium">p95</th>
              </tr>
            </thead>
            <tbody>
              {s.byChain.map((c) => (
                <tr key={c.chain} className="border-b border-line last:border-0">
                  <td className="px-5 py-3 text-ink">{LABEL[c.chain]}</td>
                  <td className="px-5 py-3 tabular-nums">
                    {c.matched}/{c.gifts}
                  </td>
                  <td className="px-5 py-3 tabular-nums">{c.p50 === undefined ? "—" : `${c.p50} s`}</td>
                  <td className="px-5 py-3 tabular-nums">{c.p95 === undefined ? "—" : `${c.p95} s`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {s.failures.length > 0 && (
          <div className="flex flex-col gap-2 rounded-[20px] bg-warn-bg p-5 text-sm text-warn">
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

      <section
        aria-labelledby="verify-h"
        className="on-ink flex flex-col gap-5 rounded-[24px] bg-ink p-6 text-stone md:rounded-tile md:p-10"
      >
        <h2 id="verify-h" className="text-2xl font-medium leading-[1.2]">
          On-chain verification
        </h2>
        <p className="text-[clamp(18px,1.8vw,24px)] text-white">{verdict ?? "Not generated yet."}</p>
        <p className="max-w-3xl text-sm leading-relaxed text-stone/85">
          <code className="font-mono text-gold">pnpm verify</code> rebuilds every promise and challenge from events
          only, fetches each gift&apos;s origin log and each match&apos;s transaction, and checks {r.total || 16}{" "}
          invariants ({r.total ? `${r.passing} passing` : "—"}): caps, the fixed payee, one match per gift, no
          self-matching, owed gifts paid inside their window, per-donor caps, challenges expired only after their
          deadline, and challenge goals recounted from the origin chains without trusting Lasna.
        </p>
        <div className="max-w-md">
          <CodeBox command="pnpm verify" />
        </div>
        <p className="text-sm">
          See also the{" "}
          <Link className="text-white underline underline-offset-4" href="/tour">
            60-second check
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
