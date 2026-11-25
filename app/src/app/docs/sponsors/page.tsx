import type { Metadata } from "next";
import Link from "next/link";
import { Callout } from "@/components/docs/Callout";

export const metadata: Metadata = { title: "For sponsors" };

export default function Sponsors() {
  return (
    <>
      <h1>For sponsors</h1>
      <p>
        A promise is one pledge contract that matches gifts to one cause, from your wallet, under rules you choose. You
        sign a few transactions once; after that it runs without you.
      </p>
      <h2 id="make">Make a promise</h2>
      <ol>
        <li>
          Open <Link href="/new">Make a promise</Link> and connect your wallet (Base Sepolia).
        </li>
        <li>
          Name the cause and give its payout address on Base Sepolia, plus its address on each chain you want watched.
        </li>
        <li>Set the rules: the ratio and the caps below.</li>
        <li>Fund a small gas tank and approve a USDC allowance, then confirm.</li>
      </ol>
      <p>The wizard shows your promise as a sentence as you type, so you can read exactly what you are agreeing to.</p>
      <h2 id="rules">The rules</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Rule</th>
              <th>What it does</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Ratio</td>
              <td>0.5:1, 1:1, 2:1 and so on: how much you match per dollar given.</td>
            </tr>
            <tr>
              <td>Per-gift cap</td>
              <td>The most you will match for one gift.</td>
            </tr>
            <tr>
              <td>Monthly cap</td>
              <td>The most you will match in a period.</td>
            </tr>
            <tr>
              <td>Lifetime cap</td>
              <td>The most you will ever match with this promise.</td>
            </tr>
            <tr>
              <td>Per-donor cap</td>
              <td>The most you will match for one donor in a period, counted across all three chains.</td>
            </tr>
            <tr>
              <td>Smallest gift</td>
              <td>Gifts below this are ignored (a dust filter).</td>
            </tr>
            <tr>
              <td>Circle</td>
              <td>Optional: only gifts from a list of addresses count, like an employer matching its staff.</td>
            </tr>
            <tr>
              <td>End date</td>
              <td>Optional: the promise stops matching after it.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2 id="money">Where your money is</h2>
      <p>
        Your USDC stays in your wallet. The pledge can only move it by <code>transferFrom</code> to the cause you chose,
        up to the allowance you approved and the caps you set. The allowance is revocable at any time, so a promise is
        not an escrow: if you revoke it or empty your wallet, the gift is owed rather than lost.
      </p>
      <Callout title="Matching keeps working when this site is closed">
        This site is a window, not a dependency. Reactive and the pledge contract do the work.
      </Callout>
      <h2 id="gas">The gas tank</h2>
      <p>
        Each match callback is paid from the pledge’s own ETH balance. When the tank covers fewer than five callbacks
        the pledge raises <code>GasLow</code> and Lasna holds new gifts instead of sending callbacks into debt. Top the
        tank up and the held gifts are released. Closing the pledge refunds what is left.
      </p>
      <h2 id="owed">If you run short</h2>
      <p>
        A gift the pledge cannot fund is owed for 14 days and paid automatically when you re-approve, add USDC, or top
        up gas. You can release a gift you do not want to pay from <Link href="/dashboard">Dashboard</Link>; it will
        never be matched.
      </p>
      <h2 id="manage">Managing a promise</h2>
      <ul>
        <li>Pause and resume, or close it for good (the gas tank is refunded).</li>
        <li>Re-approve USDC, top up the gas tank, edit the caps going forward.</li>
        <li>See every gift with its match, the amount owed, and the health of the allowance, balance and tank.</li>
      </ul>
    </>
  );
}
