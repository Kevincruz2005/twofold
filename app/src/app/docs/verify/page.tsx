import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Verify it yourself" };

const ROWS: [string, string][] = [
  ["I-1, I-2, I-3", "Lifetime, period and per-gift caps and the ratio are never exceeded."],
  [
    "I-4, I-10",
    "Every match pays the fixed payout cause, and the only USDC movement is matcher → cause of exactly the match.",
  ],
  [
    "I-5",
    "Each gift (chain, tx, log index) is matched at most once per pledge, and its origin log really is Transfer(donor → cause) of the registered USDC.",
  ],
  ["I-6", "No match for a matcher, a pledge, the cause, or a mint."],
  [
    "I-7, I-8, I-9",
    "No match while paused or ended; every match came through the callback proxy; pledges never hold USDC.",
  ],
  ["I-11", "A gift paid late after being owed is paid by its deadline."],
  ["I-14", "A donor’s matches in a period stay within the per-donor cap."],
  [
    "I-15, I-16, I-17",
    "A challenge pays once, exactly sponsor → cause of the grant, and its goal is met by gifts recounted from the origin chains without trusting Lasna.",
  ],
  [
    "I-18",
    "A challenge expires at most once, only after its deadline and grace, through the proxy, and moves no USDC.",
  ],
];

export default function Verify() {
  return (
    <>
      <h1>Verify it yourself</h1>
      <p>You should not have to trust this site. One command rebuilds everything from public data and checks it.</p>
      <h2 id="command">The command</h2>
      <pre>
        <code>{`git clone https://github.com/Kevincruz2005/twofold && cd twofold
pnpm install
pnpm verify`}</code>
      </pre>
      <p>
        <code>pnpm verify</code> reads each factory’s creation events, every pledge’s and challenge’s events, the
        reactive contract’s <code>GiftForwarded</code> on Lasna, each gift’s origin receipt and each match’s
        transaction, then checks the invariants below. It writes <code>deployments/verification-report.md</code>; a
        daily CI job commits a fresh one.
      </p>
      <h2 id="invariants">What it checks</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Invariant</th>
              <th>Statement</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([a, b]) => (
              <tr key={a}>
                <td className="whitespace-nowrap">
                  <code>{a}</code>
                </td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 id="soak">The soak</h2>
      <p>
        A GitHub Actions job gives 1 USDC to a fictional cause on all three chains every six hours (and a 0.10 USDC dust
        gift every other round that must be ignored), then follows each gift to its match. The results, with every
        transaction, are on <Link href="/proof">Proof</Link>.
      </p>
      <h2 id="sources">Sources and tests</h2>
      <ul>
        <li>
          All four contracts are exact matches on Sourcify; see <Link href="/docs/contracts">Contracts</Link>.
        </li>
        <li>
          <code>forge test</code> runs the Foundry suite (unit, fuzz, invariant, an end-to-end simulator that delivers
          every callback twice, and gas checks) in about two seconds.
        </li>
        <li>
          The <Link href="/tour">60-second check</Link> replays each claim with its live transactions.
        </li>
      </ul>
    </>
  );
}
