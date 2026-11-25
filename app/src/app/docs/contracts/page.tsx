import type { Metadata } from "next";
import raw from "../../../../../deployments/testnet.json";
import { deployments } from "@/lib/deployments";

export const metadata: Metadata = { title: "Contracts" };

const BASE = "https://sepolia.basescan.org/address/";
const LASNA = "https://lasna.reactscan.net/address/";

const ROWS = [
  {
    name: "TwofoldFactory",
    chain: "Base Sepolia (84532)",
    c: raw.baseSepolia.TwofoldFactory,
    base: BASE,
    what: "Creates pledges; registry of matchers and pledges.",
  },
  {
    name: "TwofoldChallengeFactory",
    chain: "Base Sepolia (84532)",
    c: raw.baseSepolia.TwofoldChallengeFactory,
    base: BASE,
    what: "Creates challenge grants.",
  },
  {
    name: "TwofoldReactive",
    chain: "Reactive Lasna (5318007)",
    c: raw.lasna.TwofoldReactive,
    base: LASNA,
    what: "Watches causes on three chains; holds owed gifts; requests matches.",
  },
  {
    name: "TwofoldChallengeReactive",
    chain: "Reactive Lasna (5318007)",
    c: raw.lasna.TwofoldChallengeReactive,
    base: LASNA,
    what: "Counts challenge gifts across chains; Cron deadlines.",
  },
];

export default function Contracts() {
  return (
    <>
      <h1>Contracts</h1>
      <p>
        Everything runs on testnets. Pledges and challenges are created by the factories; each one is its own contract.
        All four below are exact matches on Sourcify, so the source you read is the source that runs.
      </p>
      <h2 id="deployed">Deployed</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Contract</th>
              <th>Chain</th>
              <th>Address</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.name}>
                <td>
                  <strong>{r.name}</strong>
                  <br />
                  <span className="text-muted">{r.what}</span>
                </td>
                <td>{r.chain}</td>
                <td>
                  <a href={`${r.base}${r.c.address}`} target="_blank" rel="noreferrer">
                    <code>
                      {r.c.address.slice(0, 10)}…{r.c.address.slice(-6)}
                    </code>
                  </a>
                </td>
                <td>
                  <a href={r.c.sourcify} target="_blank" rel="noreferrer">
                    Sourcify
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 id="wiring">Wiring</h2>
      <ul>
        <li>
          Callback proxy on Base Sepolia: <code>{deployments.callbackProxy}</code>. A match or unlock is accepted only
          from this proxy, carrying the reactive contract’s address.
        </li>
        <li>
          USDC: Ethereum Sepolia <code>{deployments.usdc[11155111]}</code>, Base Sepolia{" "}
          <code>{deployments.usdc[84532]}</code>, Unichain Sepolia <code>{deployments.usdc[1301]}</code>.
        </li>
        <li>
          Lasna’s system contract is <code>0x8888888888888888888888888888888888888888</code>; its Cron emitter is{" "}
          <code>0x0000000000000000000000000000000000fffFfF</code>.
        </li>
      </ul>
      <h2 id="history">Earlier versions</h2>
      <p>
        The first version (matching gifts only) is kept under <code>previous</code> in{" "}
        <code>deployments/testnet.json</code> and is still checked by <code>pnpm verify</code>. Every deployment and
        demo transaction is recorded there and in <code>PROOF.md</code>.
      </p>
    </>
  );
}
