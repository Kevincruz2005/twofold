import type { Metadata } from "next";
import Link from "next/link";
import { Callout } from "@/components/docs/Callout";
import { HowScene } from "@/components/docs/HowScene";

export const metadata: Metadata = { title: "How it works" };

export default function HowItWorks() {
  return (
    <>
      <h1>How it works</h1>
      <p>
        A gift is matched in three hops, on three different chains. Nothing in between is run by Twofold: there is no
        bot, no indexer and no server that has to stay up.
      </p>
      <h2 id="see-it">See it move</h2>
      <p>Scroll the steps below: the picture follows.</p>
      <HowScene />
      <h2 id="three-hops">The three hops</h2>
      <ol>
        <li>
          <strong>A donor gives.</strong> They send USDC to the cause’s address on Ethereum, Base or Unichain Sepolia.
          The cause installs and changes nothing.
        </li>
        <li>
          <strong>Lasna sees it.</strong> The Reactive contract on Lasna has subscribed to USDC <code>Transfer</code>{" "}
          events to the cause on all three chains. It filters out anything that should not count (dust, the sponsor’s
          own money) and asks each sponsor’s pledge to match.
        </li>
        <li>
          <strong>The pledge pays.</strong> The pledge contract on Base Sepolia accepts the call only from Reactive’s
          callback proxy carrying our contract’s address. It re-checks every rule (caps, ratio, status, allowance) and
          pays from the sponsor’s wallet straight to the cause.
        </li>
      </ol>
      <Callout title="The pledge is the authority">
        Lasna keeps a copy of the rules only to avoid wasting callbacks. A stale or wrong copy can cost a skipped
        callback, never an extra or larger payment.
      </Callout>
      <h2 id="why-reactive">Why this needs Reactive</h2>
      <p>
        Each job below is something no single chain can do for itself. Without Reactive you would need a trusted bot
        watching three chains, which could also fake gifts.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>What the Reactive contract does</th>
              <th>Why no single chain can</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Watches the cause on Ethereum, Base and Unichain and asks each sponsor’s pledge to match</td>
              <td>A pledge on Base cannot see a transfer on Unichain.</td>
            </tr>
            <tr>
              <td>
                Proves where a gift came from: only the callback proxy carrying this contract’s address can trigger a
                match
              </td>
              <td>
                Without it, anyone could call <code>matchGift</code> with a made-up gift.
              </td>
            </tr>
            <tr>
              <td>
                Holds gifts a sponsor could not fund and re-sends them on a re-approval, on USDC arriving in the
                sponsor’s wallet, on a gas top-up or after each match
              </td>
              <td>Nothing on Base knows a promise is pending and that the wallet was just refilled.</td>
            </tr>
            <tr>
              <td>Sums a challenge’s gifts across chains and asks for the grant the moment the goal is reached</td>
              <td>No chain sees the other chains’ gifts.</td>
            </tr>
            <tr>
              <td>
                Keeps a Cron heartbeat only while a challenge is live, to expire missed deadlines and retry owed grants
              </td>
              <td>Contracts cannot wake themselves up.</td>
            </tr>
            <tr>
              <td>Subscribes and unsubscribes per cause and per sponsor as promises start and end</td>
              <td>Subscriptions live on Lasna, not on the chains being watched.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2 id="owed">When a sponsor runs short</h2>
      <p>
        If the sponsor’s allowance or USDC balance is too low, the pledge records the gift as <em>owed</em> for 14 days.
        Lasna holds it and sends it again the moment the sponsor re-approves, USDC arrives in their wallet, or the gas
        tank is topped up. A run of each is on the <Link href="/tour">tour</Link>, with its transactions.
      </p>
      <h2 id="costs">What it costs</h2>
      <ul>
        <li>
          A match callback on Base Sepolia is paid from the pledge’s gas tank (ETH): about 0.000002 ETH, so a 0.005 ETH
          tank covers around 2,300 matches.
        </li>
        <li>A reactive transaction on Lasna is paid by the reactive contract in REACT: about 0.02 lREACT.</li>
        <li>
          A dust gift costs the reactive contract one transaction and nothing else: no callback, no USDC, no sponsor
          gas.
        </li>
      </ul>
    </>
  );
}
