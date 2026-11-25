import type { Metadata } from "next";
import Link from "next/link";
import { DOC_PAGES } from "@/components/docs/pages";

export const metadata: Metadata = { title: "Overview" };

export default function DocsHome() {
  return (
    <>
      <p className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted">Docs</p>
      <h1 className="mt-3">Promise to match every gift, and it keeps itself.</h1>
      <p>
        Twofold lets a sponsor say once how they will match a cause. Whenever anyone gives USDC to that cause on
        Ethereum Sepolia, Base Sepolia or Unichain Sepolia, a Reactive contract on Lasna sees the gift and the sponsor’s promise pays
        the match, straight from the sponsor’s wallet to the cause, usually within seconds. (Each promise is its own small
        contract on Base Sepolia, called a <em>pledge</em>.) Each match points at the exact gift that triggered it.
      </p>
      <h2 id="three-promises">Three kinds of promise</h2>
      <ul>
        <li>
          <strong>Matching gift:</strong> a ratio with per-gift, monthly, lifetime and per-donor caps. Several sponsors
          can match the same cause.
        </li>
        <li>
          <strong>Challenge grant:</strong> “I give $500 once donors raise $500, on any chain, by Dec 31.”
        </li>
        <li>
          <strong>Team match:</strong> only gifts from a circle of addresses count.
        </li>
      </ul>
      <p>
        If a sponsor’s allowance, balance or gas tank runs short, the gift is <em>owed</em> for 14 days and paid when
        they refill. It is not dropped.
      </p>
      <h2 id="guides">Guides</h2>
      <div className="not-doc mt-4 grid gap-3 sm:grid-cols-2">
        {DOC_PAGES.slice(1).map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className="plain flex flex-col gap-1 rounded-btn border border-line bg-white p-4 transition duration-300 ease-spring hover:-translate-y-0.5"
          >
            <span className="font-medium text-ink">{p.title}</span>
            <span className="text-sm text-body">{p.blurb}</span>
          </Link>
        ))}
      </div>
      <h2 id="try-it">Try it</h2>
      <p>
        You do not need a wallet to look around: the <Link href="/tour">60-second check</Link> replays real runs with
        every transaction linked, <Link href="/explore">Explore</Link> shows live gifts and their matches, and{" "}
        <Link href="/proof">Proof</Link> shows the unattended soak.
      </p>
    </>
  );
}
