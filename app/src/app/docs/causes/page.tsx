import type { Metadata } from "next";
import Link from "next/link";
import { Callout } from "@/components/docs/Callout";

export const metadata: Metadata = { title: "For causes" };

export default function Causes() {
  return (
    <>
      <h1>For causes</h1>
      <p>
        If you accept USDC on Ethereum, Base or Unichain, you can be matched without changing anything. Sponsors choose
        your address and make their promise; your donors keep giving the way they always have.
      </p>
      <h2 id="nothing">Nothing to integrate</h2>
      <ul>
        <li>No contract to deploy, no API to call, no wallet to connect, no donor to onboard.</li>
        <li>Matches arrive as ordinary USDC transfers from the sponsor’s wallet to the address you already publish.</li>
        <li>Sponsors can match you on one chain or all three, each with their own rules.</li>
      </ul>
      <h2 id="page">Your cause page</h2>
      <p>
        Every cause with a promise gets a page at <code>/c/&lt;address&gt;</code> showing the sponsors, what a gift
        there unlocks right now and how much has been matched. Share its link from <Link href="/explore">Explore</Link>{" "}
        on your own site or social accounts.
      </p>
      <Callout tone="warn" title="Use published addresses only">
        A sponsor’s payout address can never change after the promise is made. Make sure the address sponsors use is the
        one you publish, on each chain.
      </Callout>
      <h2 id="challenges">Challenge grants</h2>
      <p>
        A sponsor can also offer a grant that unlocks once donors raise a goal across chains. See{" "}
        <Link href="/docs/challenges">Challenge grants</Link>, including what such a grant cannot protect against.
      </p>
    </>
  );
}
