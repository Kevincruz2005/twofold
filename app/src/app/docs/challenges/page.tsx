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
      <h2 id="rules">Who counts</h2>
      <p>
        Gifts are public, so anyone can send one. The sponsor chooses how the goal is protected, and the Reactive
        contract enforces it while counting:
      </p>
      <ul>
        <li>
          <strong>Per-donor limit.</strong> Each donor counts only up to a limit, summed across chains. A $10,000 gift
          to a $500 goal with a $100 limit counts $100.
        </li>
        <li>
          <strong>Minimum donors.</strong> The grant unlocks only once at least N different wallets have a counted
          gift. The challenge on Base checks this again before paying.
        </li>
        <li>
          <strong>Circle.</strong> Instead of anyone, the sponsor lists up to 20 addresses (a team, known donors). Only
          they count.
        </li>
      </ul>
      <h2 id="fake">What can be faked</h2>
      <Callout tone="warn" title="An open challenge is a deterrent, not proof">
        Lasna can only see that USDC arrived at the cause’s address. It cannot tell real donors from wallets the cause
        controls. The limit and the minimum donor count mean one wallet, or a cause recycling its own funds through one
        wallet, cannot unlock the grant alone. Many free wallets still could, so an open challenge is a deterrent. It is
        also visible: every challenge shows “n of m donors” and the largest donor’s share, and the verifier recounts
        both from the origin chains.
      </Callout>
      <p>
        A circle is the strong defence: only the listed addresses count, so a cause cannot add wallets of its own. The
        grant itself can only ever go to the cause the sponsor chose; the risk is paying for a raise that did not fully
        happen. Gifts from sponsors, promise contracts, the cause itself and the zero address never count. Matching
        gifts are different: each gift triggers only a capped match, so the loss is bounded.
      </p>
    </>
  );
}
