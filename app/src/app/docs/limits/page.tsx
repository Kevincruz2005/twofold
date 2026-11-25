import type { Metadata } from "next";
import { Callout } from "@/components/docs/Callout";

export const metadata: Metadata = { title: "Safety and limits" };

export default function Limits() {
  return (
    <>
      <h1>Safety and limits</h1>
      <p>
        The design starts from one rule: a sponsor’s money only ever leaves their wallet as a capped payment to the
        cause they chose. This page is how that is enforced, what is trusted and what is not defended. Testnets only. It
        has not yet had an external audit.
      </p>
      <h2 id="money">What each contract can do with money</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Contract</th>
              <th>USDC</th>
              <th>ETH</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Pledge</td>
              <td>
                Only <code>transferFrom(matcher → payoutCause)</code> inside <code>matchGift</code>.
              </td>
              <td>Pays its own callback bill; refunds the rest of its tank on close.</td>
            </tr>
            <tr>
              <td>Challenge</td>
              <td>
                Only <code>transferFrom(sponsor → payoutCause, grant)</code>, once.
              </td>
              <td>Pays its callback bill; refunds the tank on expire or close.</td>
            </tr>
            <tr>
              <td>Factories</td>
              <td>Never.</td>
              <td>Forward the creator’s value into the new contract’s gas tank only.</td>
            </tr>
            <tr>
              <td>Reactive contracts</td>
              <td>Never (no USDC on Lasna).</td>
              <td>Pay their own REACT fees.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        The payout cause, the watch list and the grant are immutable. No owner can redirect funds, upgrade code or pause
        someone else’s promise.
      </p>
      <h2 id="trust">Trust boundaries</h2>
      <ol>
        <li>
          <strong>Who may trigger a match.</strong> Both the callback proxy and our reactive contract’s address must
          match, or the call reverts.
        </li>
        <li>
          <strong>What counts as a gift.</strong> Only <code>Transfer</code> events of the official USDC to the cause,
          re-checked for chain, token and length. The pledge re-checks the watch list itself.
        </li>
        <li>
          <strong>The destination is the authority.</strong> Lasna’s copy of the rules saves wasted callbacks; the
          pledge re-evaluates every rule at payout.
        </li>
        <li>
          <strong>Reactive itself.</strong> We trust Reactive to deliver the logs it saw. It treats an observed log as
          final even if the origin chain later reorgs, so a reorged-away gift can still be matched; that match is capped
          and goes to the sponsor’s own cause.
        </li>
      </ol>
      <h2 id="abuse">Abuse cases</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Attempt</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                Call <code>matchGift</code> or <code>unlock</code> directly, or from another reactive contract
              </td>
              <td>Reverts (two auth checks).</td>
            </tr>
            <tr>
              <td>Replay a delivered gift</td>
              <td>Skipped as a duplicate.</td>
            </tr>
            <tr>
              <td>Split one big gift into many small ones</td>
              <td>Bounded by the period, lifetime and per-donor caps.</td>
            </tr>
            <tr>
              <td>A sponsor gives to their own cause to drain another sponsor</td>
              <td>Sponsors and promise contracts are excluded on Lasna and again on Base.</td>
            </tr>
            <tr>
              <td>Spam dust transfers</td>
              <td>Filtered on Lasna before any callback; costs the reactive contract one transaction each.</td>
            </tr>
            <tr>
              <td>A sponsor revokes the allowance or empties the wallet</td>
              <td>The gift is owed for 14 days and paid on a refill; afterwards it expires.</td>
            </tr>
            <tr>
              <td>A sponsor lets the gas tank run dry</td>
              <td>
                <code>GasLow</code> at fewer than 5 callbacks; Lasna holds new gifts until a top-up.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2 id="limits">Limits</h2>
      <Callout tone="warn" title="A cause colluding with a donor can fake a raise">
        Lasna sees that USDC arrived at the cause, not whether the donors were real. For matching, the caps bound the
        loss. A challenge grant is defended by a per-donor limit, a minimum number of distinct donors and optional circles of
        listed addresses, so one wallet cannot unlock it alone. Many free wallets could still unlock an open one: use
        a circle, or offer challenges to causes you trust.
      </Callout>
      <ul>
        <li>Testnet only. Not yet externally audited. USDC only: native ETH gifts emit no log and are not seen.</li>
        <li>Lasna holds at most 16 gifts per promise while it waits for a refill; more are dropped (and logged).</li>
        <li>An owed gift expires after 14 days. The allowance is revocable: a promise, not an escrow.</li>
        <li>Gifts made while a promise is paused are not matched later, by design.</li>
        <li>A gift sent in the same block a pledge is created may be missed if Lasna had not subscribed yet.</li>
        <li>If more than five pledges on one cause are all low on gas at once, the extra ones may drop that gift.</li>
        <li>Round-trip giving through a third address cannot be told apart from real giving on chain.</li>
      </ul>
      <h2 id="faq">Questions</h2>
      <h3>Is my money held by Twofold?</h3>
      <p>No. It stays in your wallet until a match is paid straight to the cause.</p>
      <h3>What if this website disappears?</h3>
      <p>
        Matching keeps working: Reactive and the pledge contract do not depend on it. You can read everything from the
        chains.
      </p>
      <h3>Can I stop a promise?</h3>
      <p>Yes: pause, close, or revoke the allowance, at any time.</p>
      <h3>Report a problem</h3>
      <p>Open an issue on GitHub.</p>
    </>
  );
}
