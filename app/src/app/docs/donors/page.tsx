import type { Metadata } from "next";
import Link from "next/link";
import { SKIP_TEXT } from "@/lib/skipText";
import { deployments } from "@/lib/deployments";

export const metadata: Metadata = { title: "For donors" };

const CHAINS = [
  { name: "Ethereum Sepolia", id: 11155111 },
  { name: "Base Sepolia", id: 84532 },
  { name: "Unichain Sepolia", id: 1301 },
];

export default function Donors() {
  return (
    <>
      <h1>For donors</h1>
      <p>
        You do not need Twofold to give. Send USDC to the cause’s address on any of the three watched chains, as you
        normally would. If sponsors have promised to match that cause, their matches follow usually within seconds.
      </p>
      <h2 id="give">Give</h2>
      <p>Use the official testnet USDC on any of these chains:</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Chain</th>
              <th>Chain ID</th>
              <th>USDC</th>
            </tr>
          </thead>
          <tbody>
            {CHAINS.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.id}</td>
                <td>
                  <code>{deployments.usdc[c.id]}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        A cause page such as <Link href="/explore">the ones on Explore</Link> shows what your gift unlocks right now: “a
        $10 gift here unlocks up to $8 from 2 sponsors”.
      </p>
      <h2 id="check">Check that it was matched</h2>
      <p>
        Open <Link href="/g">Was my gift matched?</Link> and paste the transaction of your gift, or your address. You
        see each sponsor’s outcome, the transaction that paid it and how long it took. Every match points back at your
        gift.
      </p>
      <h2 id="not-matched">When a gift is not matched</h2>
      <p>Not every gift is matched, and the receipt says why in words:</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Reason</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(SKIP_TEXT).map(([k, v]) => (
              <tr key={k}>
                <td>
                  <code>{k}</code>
                </td>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        An “owed” gift is not lost: the sponsor has 14 days to refill, and the match is paid by itself when they do.
      </p>
    </>
  );
}
