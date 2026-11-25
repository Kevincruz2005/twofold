# Security model

Twofold moves real value on mainnet if it is ever deployed there, so the design starts from one rule: **a sponsor's money
only ever leaves their wallet as a capped payment to the cause they chose.** Everything below is how that rule is enforced,
what is trusted, what is not defended, and how it was checked. Testnets only today.

## What each contract can do with money

| Contract | Chain | Can move USDC | Can move ETH |
|---|---|---|---|
| `TwofoldPledge` | Base Sepolia | only `transferFrom(matcher → payoutCause, m)` inside `matchGift` | pays its own callback bill to the proxy; refunds the rest of its tank to the matcher on `close` |
| `TwofoldChallenge` | Base Sepolia | only `transferFrom(sponsor → payoutCause, grant)`, once, inside `unlock` | pays its callback bill; refunds the tank to the sponsor on `expire` / `close` |
| `TwofoldFactory`, `TwofoldChallengeFactory` | Base Sepolia | never | forwards the creator's `msg.value` into the new contract's gas tank only |
| `TwofoldReactive`, `TwofoldChallengeReactive` | Lasna | never (no USDC on Lasna) | pays its own REACT fees to the system contract |

The payout cause, the watch list and the grant are immutable. No contract has an owner who can redirect funds, upgrade code
or pause someone else's pledge. The only owner powers are one-time wiring (`setFactory`, `setChallengeFactory`,
`registerUsdc` once per chain) and tuning the callback gas limit (at least Reactive's 100k minimum).

## Trust boundaries

1. **Who may trigger a match.** `matchGift`, `unlock` and `expire` require both `onlyServiceProvider` (the call comes from
   Reactive's callback proxy on Base Sepolia) and `onlyCallbackSender` (Reactive injected the address of *our* reactive
   contract as the first argument). A direct call, or a callback requested by any other reactive contract, reverts.
   Checked live by `verify.ts` I-8 / I-13 / I-16 (every match and unlock arrived through the proxy).
2. **What counts as a gift.** The reactive contract only subscribes to `Transfer` events of the official USDC on each
   chain (a set-once registry), filtered to the cause's address, and re-checks chain ID, token, `opCode` and data length
   before decoding. The pledge re-checks that `(chainId, token) → cause` is in its own watch list (ADR-017).
3. **The destination is the authority.** The reactive contract keeps a mirror (caps, pauses, reservations, per-donor
   totals, owed queue) only to avoid wasted callbacks. The pledge re-evaluates every rule at payout time, so a wrong or
   stale mirror can cost a skipped callback but never an extra or larger payment (ADR-005).
4. **Reactive itself.** We trust Reactive Network to deliver the logs it observed and to inject the requester's address
   honestly. Reactive treats an observed origin log as final even if the origin chain later reorgs; a reorged-away gift
   can therefore still be matched. That match is capped and goes to the sponsor's own cause, so the worst case is a
   sponsor paying a capped match the donor didn't end up making.

## Invariants (tested, and re-checked on chain)

`contracts/test` has unit, fuzz, invariant (256 runs × depth 64), end-to-end and gas tests (339 in total, 99.5% of lines and 92.0% of branches in `src/`). The e2e
simulator delivers a log only if it matches a subscription that is still active and can deliver every callback twice.
`pnpm verify` rebuilds every pledge and challenge from events and checks, on chain:

| | Invariant |
|---|---|
| I-1, I-2, I-3 | lifetime, period and per-gift caps and the ratio are never exceeded |
| I-4, I-10 | every match pays the fixed payout cause, and the only USDC movement is `matcher → cause` of exactly the match |
| I-5 | each gift (chain, tx, log index) is matched at most once per pledge, and its origin log really is `Transfer(donor → cause)` of registered USDC |
| I-6 | no match for a matcher, a pledge, the cause, or a mint |
| I-7, I-8, I-9 | no match while paused or ended; every match came through the proxy; pledges never hold USDC |
| I-11 | a gift paid late after being owed is paid by its `owedUntil` |
| I-12 | a donor's matches in a period stay within the per-donor cap |
| I-13, I-14, I-15 | a challenge pays once, exactly `sponsor → cause` of the grant, and its goal is met by gifts **recounted from the origin chains** without trusting Lasna |
| I-16 | a challenge expires at most once, only after its deadline and grace, through the proxy, and moves no USDC |

## Abuse cases and what limits them

| Attacker | Attempt | Result |
|---|---|---|
| Anyone | Call `matchGift` / `unlock` directly, or from their own reactive contract | Reverts (two auth checks) |
| Anyone | Replay a delivered gift | `Duplicate` skip; key consumed after its final outcome |
| Donor | Split one large gift into many small ones to collect more match | Bounded by the period and lifetime caps; the optional per-donor cap counts every chain |
| Matcher | Give to their own cause to drain another sponsor | Matchers, pledges and sponsors are excluded on Lasna and again on Base (I-6) |
| Anyone | Spam dust transfers to a watched cause | Filtered on Lasna before any callback, so no USDC or pledge gas is spent; each transfer still costs the reactive contract one billed `react` (see below) |
| Sponsor | Revoke the allowance or empty the wallet after promising | The gift is owed for 14 days and paid automatically on a refill; afterwards it expires. Twofold never claims a revocable allowance is a guarantee |
| Sponsor | Let the gas tank run dry | `GasLow` at < 5 callbacks; Lasna holds new gifts until `TankToppedUp`, instead of sending callbacks into debt |

**Griefing cost.** Reactive bills `gas price × (gas used + 100k)` per reactive transaction, even when `react` does
nothing. A dust transfer on Base or Unichain costs the attacker a fraction of a cent of gas and costs the reactive
contract one `react`: about 0.02 lREACT on Lasna at 100 gwei (measured: a soak round of roughly eight reactive
transactions costs about 0.15 lREACT; the soak report records reserves over time). That is a
shared operating cost, not a risk to sponsors' funds. Mitigations in place: dust never reaches a callback, circle mode
limits who can trigger matches, and reserves are monitored by `status.ts` and every soak round. A production deployment
would add per-pledge fees or fund the reactive contract per cause.

**Fake raises on challenge grants (partly defended).** Lasna can only see that USDC arrived at the cause's address, not whether
the donors were real. A challenge therefore carries donor rules, counted by the challenge reactive contract and re-checked by
`unlock` on Base: each donor counts toward the goal only up to `maxPerDonor` (summed across chains), at least `minDonors`
distinct donors must have a counted gift, and a sponsor can instead list a **circle** of up to 20 addresses, the only donors who
count. So one wallet, or a cause recycling its own funds through one wallet, cannot unlock a grant alone, and a circle closes the
hole entirely for known donors. What remains: an open challenge can still be unlocked by as many free wallets as `minDonors` and
the per-donor ceiling require, so the rules are a deterrent, not proof of real donors. They are also visible: the app and
`verify.ts` (I-15) show the distinct donor count and the largest donor's share, and recount both from the origin chains. The grant
can still only go to the cause the sponsor chose; the risk is paying for a raise that did not fully happen. Possible further
mitigation, not built: a round-trip guard on the cause's outgoing transfers.

**Other known limits (not defended).** Round-trip giving through a third address cannot be told apart from real giving on
chain; for matching, caps bound the damage. Gifts made while a pledge is paused are
not matched later (by design). Lasna holds at most 16 gifts per promise while it waits for a refill; more are dropped (and logged). A gift sent in the same block as a pledge's creation may be missed if Lasna had not yet
subscribed. More than 5 pledges on one cause all low on gas in the same moment drop that gift for the extra ones
(`HeldGiftDropped`, ADR-022).

## Static analysis

Slither 0.11 over `src/` (dependencies, tests and scripts excluded): **0 High**, 18 Medium, 40 Low / informational, all
triaged:

| Finding | Where | Verdict |
|---|---|---|
| `divide-before-multiply` (2) | `_rolledPeriod`, `_rollMirrorPeriod` | Intentional: floors to whole periods so period boundaries never drift |
| `incorrect-equality` (10) | `_settle`, `_clip`, `_evaluate`, `_owe`, … | False positive: compares our own state and enums (`owed == 0`, `cap == 0`), not balances an attacker can move |
| `reentrancy-no-eth` (6), `reentrancy-benign` (1), `reentrancy-events` (5), `calls-loop` (7) | reactive contracts | False positive: the external call is Reactive's system contract, which only records subscriptions and callback requests and cannot call back; `react` is `onlySystem`. State is written before each request |
| `timestamp` (26) | caps, periods, windows | Accepted: periods and windows are days long; seconds of validator skew are irrelevant |
| `missing-zero-check` (1) | `spike/HelloCallback.sol` | T-01 spike only, not part of the deployed system |
| `redundant-statements` (1) | `TwofoldChallenge.expire` (`ok;`) | Cosmetic no-op that ignores a failed tank refund (the sponsor can still `close`). Left as deployed so the verified source matches the bytecode |
| `low-level-calls`, `naming-convention`, `cyclomatic-complexity` | various | Informational |

The repository also builds with zero `forge lint` warnings; every suppression has a comment explaining why.

## Verify it yourself

- Sources: all four contracts are verified on [Sourcify](https://sourcify.dev) (Lasna and Base Sepolia): three as an **exact match**, `TwofoldFactory` as a `match` (same bytecode, metadata hash differs).
- `pnpm verify` re-derives every invariant above from public RPCs and writes `deployments/verification-report.md`.
- `forge test` runs the whole suite in about two seconds.

Report a problem by opening an issue. This is testnet software and is not yet externally audited.
