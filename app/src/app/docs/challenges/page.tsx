import type { Metadata } from "next";
import Link from "next/link";
import { Callout } from "@/components/docs/Callout";

export const metadata: Metadata = { title: "Challenge grants" };

export default function Challenges() {
  return (
    <>
      <h1>Challenge grants</h1>
      <p>
        “I’ll give $500 once donors raise $500, on any chain, by Dec 31.” The goal is counted across Ethereum, Base and
        Unichain, and the grant is paid once, the moment the goal is reached.
      </p>
      <h2 id="how">How it works</h2>
      <ol>
        <li>
          The sponsor offers a challenge from <Link href="/new/challenge">Offer a challenge</Link>: a cause, a goal, a
          grant, a deadline and a small gas tank, plus an allowance for the grant.
        </li>
        <li>
          The challenge Reactive contract on Lasna counts each eligible gift to the cause on every watched chain. Only
          Lasna sees all three, so the running total lives there.
        </li>
        <li>
          When the total reaches the goal it asks the challenge contract on Base to unlock. The challenge re-checks the
          goal and the allowance and pays the grant straight from the sponsor’s wallet to the cause, once.
        </li>
      </ol>
      <h2 id="deadline">Deadlines</h2>
      <p>
        Gifts after the deadline do not count. While a challenge is live, the Reactive contract subscribes to Lasna’s
        Cron stream; a tick more than an hour after the deadline asks the challenge to expire, which refunds its gas
        tank to the sponsor. Once no challenge is live it unsubscribes, so idle ticks cost nothing. A recorded run of
        exactly this is on the <Link href="/tour#cron">tour</Link>.
      </p>
      <h2 id="owed">If the sponsor is short</h2>
      <p>
        If the goal is reached but the sponsor’s wallet or allowance cannot cover the grant, it is owed and paid
        automatically when they refill, like a matching gift.
      </p>
      <h2 id="fake">What can be faked</h2>
      <Callout tone="warn" title="A challenge grant has no cap">
        Lasna can only see that USDC arrived at the cause’s address. It cannot tell real donors from the cause’s own
        money going in a circle. A cause colluding with a donor, or recycling its own funds, can reach the goal and
        unlock the whole grant. Offer challenges to causes you trust.
      </Callout>
      <p>
        Matching gifts are different: each gift triggers only a capped match, so the loss is bounded. The grant itself
        can only ever go to the cause the sponsor chose; the risk is paying for a raise that did not really happen.
        Gifts from sponsors, promise contracts, the cause itself and the zero address never count.
      </p>
    </>
  );
}
