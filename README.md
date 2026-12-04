<div align="center">

# Twofold

**Promise to match every gift, and it keeps itself.**

Cross-chain donation matching and challenge grants, run by [Reactive Network](https://reactive.network).
Set it once; every gift is matched, owed or explained, with nobody watching.

[![ci](https://github.com/Kevincruz2005/twofold/actions/workflows/ci.yml/badge.svg)](https://github.com/Kevincruz2005/twofold/actions/workflows/ci.yml)
[![soak](https://github.com/Kevincruz2005/twofold/actions/workflows/soak.yml/badge.svg)](https://github.com/Kevincruz2005/twofold/actions/workflows/soak.yml)
[![Sourcify: 4/4 exact match](https://img.shields.io/badge/Sourcify-4%2F4%20exact%20match-2ea44f)](#deployments)
[![on-chain invariants: 16/16](https://img.shields.io/badge/on--chain%20invariants-16%2F16-2ea44f)](deployments/verification-report.md)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**[Live app](https://twofold-blue.vercel.app)** ·
**[60-second tour](https://twofold-blue.vercel.app/tour)** ·
**[Proof & soak](https://twofold-blue.vercel.app/proof)** ·
[Verification report](deployments/verification-report.md) ·
[Every transaction](PROOF.md) ·
[Security model](SECURITY.md) ·
[llms.txt](llms.txt)

Reactive Omni Buildathon · track **Set It and Forget It**

</div>

---

## At a glance

|                     |                                                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What**            | A sponsor promises once (_"I match every USDC gift to this cause, 1:1, up to $5 a gift and $100 a month"_). Every gift to that cause on any of three chains is matched automatically. |
| **Chains**          | Gifts on **Ethereum Sepolia, Base Sepolia, Unichain Sepolia** · logic on **Reactive Lasna** · payouts on **Base Sepolia**                                                           |
| **Reactive's role** | Watches three chains, filters gifts, holds what a sponsor can't fund yet, sums challenge goals across chains, and wakes up on a **Cron** heartbeat to expire missed deadlines       |
| **Speed**           | Median gift → match: **1 s**, measured from block timestamps over 62 on-time matches                                                                                                 |
| **Proof**           | **12 recorded live runs**, all four contracts **exact matches on Sourcify**, `pnpm verify` re-derives **16 invariants** from public RPCs: PASS                                   |
| **Quality**         | **339** contract tests (99.5% lines, 92.0% branches) · **155** app + **27** script tests · Slither **0 High** · Lighthouse accessibility **100** on 12 pages                         |
| **Trust model**     | Money moves only `sponsor → their own fixed cause`, only through Reactive's callback proxy, and every rule is re-checked on Base before paying                                     |

## The problem

People already promise to match donations, and then settle by hand: screenshots, spreadsheets, payments days or weeks
later. A match that arrives late, or never, is a broken promise. On chain it is worse: a gift on Unichain is invisible to a
contract on Base, so "match every gift, wherever it lands" has always needed a trusted bot watching every chain, and that
bot can also fake gifts.

## What Twofold does

- **Matching gifts.** A ratio (0.5:1, 1:1, 2:1) with per-gift, monthly, lifetime and **per-donor** caps. Several sponsors
  can each match the same cause independently, and one gift fans out to all of them.
- **Challenge grants.** _"I'll give $500 once donors raise $500, on any chain, by Dec 31."_ The running total lives on
  Lasna, the only place that sees every chain. **Donor rules** defend the goal: each donor counts up to a ceiling, a
  minimum number of distinct donors must give, or only a circle of listed addresses counts.
- **Team matching.** Match only gifts from a circle of addresses, such as an employer matching its staff.
- **No promise silently dropped.** If a sponsor's allowance, balance or gas tank runs short, the gift is **owed** for 14
  days and held on Lasna. It pays itself the moment the sponsor re-approves, receives USDC or tops up, with no click and
  no keeper.

The cause integrates nothing, donors install nothing, and nobody keeps a server or bot running.

## Architecture

```mermaid
flowchart LR
  subgraph Origins["Origin chains · Ethereum, Base, Unichain Sepolia"]
    D[Donor] -- "USDC Transfer" --> C[Cause address]
  end
  subgraph Lasna["Reactive Lasna"]
    R["TwofoldReactive<br/>filter · mirror · held-gift queue"]
    CR["TwofoldChallengeReactive<br/>cross-chain totals · donor rules · Cron"]
  end
  subgraph Base["Base Sepolia · destination"]
    F["TwofoldFactory /<br/>TwofoldChallengeFactory"]
    P["TwofoldPledge (one per promise)<br/>re-checks every rule, pays"]
    CH["TwofoldChallenge<br/>pays the grant once"]
    W[Sponsor wallet]
  end
  F -- "PledgeCreated / ChallengeCreated" --> R
  F -- "ChallengeCreated" --> CR
  C -. "Transfer log" .-> R
  C -. "Transfer log" .-> CR
  R -- "matchGift callback (via proxy)" --> P
  CR -- "unlock / expire callback (via proxy)" --> CH
  W -- "transferFrom → cause" --> P
  W -- "transferFrom → cause" --> CH
  P -- "Matched · MatchOwed · GasLow" --> R
  W -- "Approval · incoming USDC" --> R
```

One gift, end to end (the two-sponsor run below, measured):

```mermaid
sequenceDiagram
  autonumber
  participant Donor
  participant USDC as USDC (Unichain Sepolia)
  participant RC as TwofoldReactive (Lasna)
  participant Proxy as Callback proxy (Base Sepolia)
  participant A as Sponsor A pledge
  participant B as Sponsor B pledge
  participant Cause as Cause wallet
  Donor->>USDC: transfer(cause, 2 USDC)
  USDC-->>RC: Transfer log (chainId, token, from, to, amount)
  RC->>RC: official USDC? watched cause? not a sponsor? above minimum? within mirrored caps?
  RC->>Proxy: requestCallback(matchGift) for each eligible sponsor
  Proxy->>A: matchGift(rvm, gift key, donor, 2 USDC)
  A->>A: re-check auth, payee, caps, period, per-donor, pause, idempotency
  A->>Cause: transferFrom(sponsor A → cause, 2 USDC) · Matched
  Proxy->>B: matchGift(rvm, gift key, donor, 2 USDC)
  B->>Cause: transferFrom(sponsor B → cause, 1 USDC) · Matched
  Note over Donor,Cause: gift → both matches in 1 s (block timestamps)
```

**Design rules that make it safe:**

1. **The destination is the authority.** Lasna keeps a mirror (caps, pauses, per-donor totals, owed queue) only to avoid
   wasted callbacks. The pledge re-evaluates every rule at payout time, so a stale mirror can cost a skipped callback but
   never an extra or larger payment.
2. **Two-factor callbacks.** `matchGift`, `unlock` and `expire` require both `onlyServiceProvider` (Reactive's proxy) and
   `onlyCallbackSender` (our reactive contract's address, injected by Reactive). A direct call or another reactive
   contract's callback reverts.
3. **One recipient path.** Funds leave a sponsor's wallet only as `transferFrom(sponsor → payoutCause)`, and the payout
   cause is immutable. There is no owner who can redirect funds, upgrade code or pause someone else's promise.
4. **Timers use timestamps.** Periods, the 14-day owed window, deadlines and the 1-hour grace use `block.timestamp`, never
   block counts, so Base Sepolia's 200 ms blocks change nothing.

## Why this needs Reactive

Each job below is something no single chain can do for itself. Take Reactive away and you would need a trusted bot watching
three chains, which could also fake gifts.

| What the Reactive contract does                                                                                                                           | Why no single chain can                                                            | Test                                                         | Live proof                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Watches the cause's USDC on Ethereum, Base and Unichain Sepolia and asks each sponsor's pledge to match                                                   | A pledge on Base can't see a transfer on Unichain                                  | `test/e2e/LocalLoop.t.sol`                                   | two-sponsor table above                                                   |
| Proves where a gift came from: the pledge only accepts callbacks from the proxy carrying this RC's address                                                | Without it, anyone could call `matchGift` with a made-up gift                      | `test/TwofoldPledge.t.sol` (auth), `verify.ts` I-8           | every match tx above was sent by the proxy                                |
| Holds gifts a sponsor can't fund, and re-sends them on a re-approval, on **USDC arriving in the sponsor's wallet**, on a tank top-up, or after each match | Nothing on Base knows a promise is pending _and_ that the wallet was just refilled | `test/e2e/Simulator.t.sol`, `test/TwofoldReactiveHold.t.sol` | refill / re-approval / gas runs above                                     |
| Sums a challenge's gifts across chains and asks for the grant the moment the goal is reached                                                              | No chain sees the other chains' gifts                                              | `test/e2e/ChallengeLoop.t.sol`                               | challenge run above                                                       |
| Keeps a **Cron** heartbeat only while a challenge is live: expires missed deadlines, retries owed grants                                                  | Contracts can't wake themselves up                                                 | `test/TwofoldChallengeReactive.t.sol`                        | missed-deadline run below: expired 4 s after a Cron tick, RC unsubscribed |
| Subscribes and unsubscribes per cause and per sponsor as pledges start and end (exact tuples)                                                             | —                                                                                  | the simulator only delivers logs to active subscriptions     |                                                                           |
| Mirrors caps, pauses and per-donor totals so it never pays for a callback that would be skipped                                                           | —                                                                                  | `test/gas/ReactGas.t.sol` (every path < 900k gas)            | dust and capped gifts never reach Base                                    |

## Proof: the 60-second check

Every claim below is a real run on testnets, recorded in [`deployments/testnet.json`](deployments/testnet.json). The
**[/tour](https://twofold-blue.vercel.app/tour)** page shows the same runs step by step, and `pnpm verify` re-checks every
match from public RPCs without trusting Lasna.

**One gift, two independent sponsors, on every chain.** Sponsor A matches 1:1, sponsor B 0.5:1. Each row is the full loop:
the gift on its origin chain, the reactive transaction on Lasna, and one callback per sponsor on Base Sepolia.

| Origin chain | Gift | Lasna `react` | Sponsor A match | Sponsor B match | Gift → match |
| --- | --- | --- | --- | --- | --- |
| Unichain Sepolia | [`0x2163f358…64c8`](https://unichain-sepolia.blockscout.com/tx/0x2163f358f13f0570092bd8ab3687e3448e237d4aadf3387febfddf1f064e64c8) · 2 USDC | [`0x9df87ed8…43c2`](https://lasna.reactscan.net/tx/0x9df87ed8570085b5859d62dea523b02d01676bf5dd230d492c254c78ca4d43c2) | [`0xfb930bff…70eb`](https://sepolia.basescan.org/tx/0xfb930bffa9b49310aeb34f363c479c7505946b3ffa6e67c9cfdc04dd266f70eb) · 2 USDC | [`0x441b33e5…b4a1`](https://sepolia.basescan.org/tx/0x441b33e52396ab8f93a11816dec5ba313e7c6359f9a7e5cbd1cd7e0d4c4ab4a1) · 1 USDC | 1 s |
| Ethereum Sepolia | [`0xf929bb2d…4f33`](https://sepolia.etherscan.io/tx/0xf929bb2d4ee772761c7f462b6cdd5b6f66ddd1f530625da010784fbd42744f33) · 2 USDC | [`0xdb371f0f…95a6`](https://lasna.reactscan.net/tx/0xdb371f0f9512775f5759e41f60babec2f6ae46d6ec44210f1b6c86f5657895a6) | [`0x3dd90ad3…8882`](https://sepolia.basescan.org/tx/0x3dd90ad31499c70105ab645dec5481fb4820b46f39eeed30250e8e32e5818882) · 2 USDC | [`0x22ae0675…083e`](https://sepolia.basescan.org/tx/0x22ae06758f70afb5ff830387239dd9227635c562981b980c1ad0551a89c4083e) · 1 USDC | 2 s |
| Base Sepolia | [`0x9fa61f38…e686`](https://sepolia.basescan.org/tx/0x9fa61f38ee9807adf50b659221592759c2312b4fdec7d159adc62b9f5a35e686) · 2 USDC | [`0x3463ac46…e77c`](https://lasna.reactscan.net/tx/0x3463ac468716ff962cb70754f6a03ac72bf7a960f6549c0b0a501ed39854e77c) | [`0x8961ee20…4fe8`](https://sepolia.basescan.org/tx/0x8961ee203b0830347d8bf762a1d480e4b25bdfe06d4c6ec251e2c04955114fe8) · 2 USDC | [`0x8e30ef90…270d`](https://sepolia.basescan.org/tx/0x8e30ef90d474c90f7dff0cd76e2cd15b6909686473f9d8edaaaaaf1474ea270d) · 1 USDC | 1 s |

**More full loops, each a recorded live run** (click to expand):

<details><summary><b>The wallet runs dry, then a plain transfer pays what was promised (no click, no keeper)</b></summary>

1. sponsor A moves 13 USDC out of its wallet, leaving 1 (less than the 4 USDC match) · [`0x9456b225…e72f`](https://sepolia.basescan.org/tx/0x9456b225af5b7685dbe6c6388ce23e8ba3f37ad160bb1b3ad9a5c396178fe72f)
2. a donor gives 4 USDC on Ethereum Sepolia · [`0x6f49b292…6b0c`](https://sepolia.etherscan.io/tx/0x6f49b292f38e41d7402993c0f9ed60525906f2acae080c0a3b6ca167a0ac6b0c)
3. Lasna forwards the gift to sponsor A · [`0x26ba01a9…567d`](https://lasna.reactscan.net/tx/0x26ba01a93257592a3dc168546cf2329a2cfec4929f533d0573d224bf2d07567d)
4. sponsor A: MatchSkipped(InsufficientBalance) + MatchOwed (owed 14 days) · [`0x6e35011a…587b`](https://sepolia.basescan.org/tx/0x6e35011aecafa577ab2b8c77942cb15552c671092bdb1dc003d1ee5c355e587b)
5. Lasna holds the owed gift (GiftHeld) · [`0x53946a2d…77fc`](https://lasna.reactscan.net/tx/0x53946a2da928d019e613c728ff8d5a92bb0ac3774c31f1efed44f624d43e77fc)
6. 13 USDC arrives in the matcher's wallet (a plain transfer) · [`0x1cbdaec2…55cb`](https://sepolia.basescan.org/tx/0x1cbdaec2908f8ea181ce76848c047066b3e13bae294e917f7adb75b3858055cb)
7. Lasna sees Transfer(-> matcher) and re-sends the held gift · [`0xf058a969…08e7`](https://lasna.reactscan.net/tx/0xf058a969f9ccbeba3c948c184c0f7d8c2c42b4336df43b7a5b4a95f3321f08e7)
8. sponsor A: Matched 4 USDC, late, same origin key · [`0xb1e98eef…8672`](https://sepolia.basescan.org/tx/0xb1e98eef0027a35567f74f05ee4b04ac7f95182566511767d8ee80262cc88672)

</details>

<details><summary><b>The allowance runs out, then a re-approval pays it</b></summary>

1. the matcher revokes the pledge's allowance (approve 0) · [`0xafe3b739…42a7`](https://sepolia.basescan.org/tx/0xafe3b739cc228bdf165a6ae96c127e7f9b5280027f192bba2bf676ca091942a7)
2. a donor gives 2 USDC to the cause · [`0x5d42cad2…a20b`](https://sepolia.etherscan.io/tx/0x5d42cad2d7f61f5af0418e4978fc3e45588ed0901c67441549f4e518c968a20b)
3. Lasna sees the gift and forwards it to the pledge · [`0xa3ea123b…501a`](https://lasna.reactscan.net/tx/0xa3ea123b4ec40eb1a4d9c6ccaecae5f320e5ad4975bf8d15a098f59d4c6c501a)
4. the pledge can't pull the match: MatchSkipped(InsufficientAllowance) + MatchOwed, owed for 14 days · [`0x0ada0b10…d69f`](https://sepolia.basescan.org/tx/0x0ada0b100c7ca4a806aa1aa5235db525ac1e9726ddadba541ed88c93f6e5d69f)
5. Lasna holds the owed gift (GiftHeld) · [`0x09e4d56c…33f7`](https://lasna.reactscan.net/tx/0x09e4d56cf63d866d368a39b80bc56b1818153875112f0ad6d196efbf744533f7)
6. the matcher re-approves 50 USDC (nothing else) · [`0xec53eb0b…022f`](https://sepolia.basescan.org/tx/0xec53eb0b3bc2accdfe18f7f2ff9043bac7f258bee53218f8a1af1fa0152b022f)
7. Lasna sees the Approval and re-sends the held gift · [`0xf68f29a0…7629`](https://lasna.reactscan.net/tx/0xf68f29a0d2a9fc9848a7a860c10084ce344be54a8a9b2fe46e9668f322457629)
8. the pledge pays the 2 USDC match, late, for the same gift · [`0xca08a48e…c503`](https://sepolia.basescan.org/tx/0xca08a48e5038c47586375863d54934af3cfc8114d9721abf023d2227e9e6c503)

</details>

<details><summary><b>The gas tank runs low: gifts wait on Lasna instead of being lost</b></summary>

1. a donor gives 1 USDC on Unichain · [`0xcb73e438…b274`](https://unichain-sepolia.blockscout.com/tx/0xcb73e4384993ea8c0b8de5448959516b66bbdb7a57313c75a5084cabfc72b274)
2. Lasna forwards it to the pledge · [`0xd50fa727…4100`](https://lasna.reactscan.net/tx/0xd50fa727bf7560d3d2b756f4b942610d501a0c1b19a49c72a38bf1daa4c34100)
3. the pledge matches it, then sees its 0.000005 ETH tank covers < 5 callbacks: GasLow · [`0x3da5ccd9…3f9b`](https://sepolia.basescan.org/tx/0x3da5ccd99fd64c7cb99a843320428020cd0682cc3269b0d3a91a16c34b7f3f9b)
4. a second gift of 1 USDC on Unichain · [`0x08537487…958f`](https://unichain-sepolia.blockscout.com/tx/0x085374877b67179601dfce8ba838b82ec08110c42437778978c60409e12c958f)
5. Lasna holds it instead of sending a callback that could put the pledge in debt (GiftHeld) · [`0x9c6dd967…626d`](https://lasna.reactscan.net/tx/0x9c6dd96737a1d9a857f73fda3fa8cf2543cd6281cdd26a74c6b49e76ebac626d)
6. the matcher sends 0.001 ETH to the pledge: TankToppedUp · [`0x6e6ab694…9a7b`](https://sepolia.basescan.org/tx/0x6e6ab6946dff782bd9da812ffb123f28f3a5072415c9761f473ea197dd9a9a7b)
7. Lasna releases the held gift · [`0xfc430a9b…e250`](https://lasna.reactscan.net/tx/0xfc430a9b81a33fc7aec8397f438d36085008e5f8be2075c02b3881f1652ce250)
8. the pledge pays the match · [`0x2da47b72…d412`](https://sepolia.basescan.org/tx/0x2da47b72640529e1064cd5b6cd5e8e0a2503b89d23fc29969afcb2c85de5d412)

</details>

<details><summary><b>A challenge grant unlocked by three different donors on three chains</b></summary>

1. a donor gives 1 USDC on Unichain Sepolia · [`0x4240a275…a4d6`](https://unichain-sepolia.blockscout.com/tx/0x4240a2758e59c51dc73050a259c71eda8b338ffecce068834532347af565a4d6)
2. a donor gives 1 USDC on Ethereum Sepolia · [`0x2bfae4fa…1c6b`](https://sepolia.etherscan.io/tx/0x2bfae4facfeda3b33dc96ff3f853baa9e212eb4644e0fe9a60188a9d9e531c6b)
3. a donor gives 1 USDC on Base Sepolia · [`0x7dd44413…6f62`](https://sepolia.basescan.org/tx/0x7dd4441397fbabf5bdd0f951cf2948c204a7bdc99a575c0c48666e1bf0976f62)
4. Lasna counts gift #1 from donor 1: raised 1 of 3 USDC, 1 of 3 donors · [`0x59f0c91c…7ebf`](https://lasna.reactscan.net/tx/0x59f0c91c76611e809f2f8cc602d2c4874acb398221c273f7fbcf905248877ebf)
5. Lasna counts gift #2 from donor 2: raised 2 of 3 USDC, 2 of 3 donors · [`0xc5d389dc…99a6`](https://lasna.reactscan.net/tx/0xc5d389dc0fee9cf57c372ae960380008f57347ef2358e65380231ee26f1a99a6)
6. Lasna counts gift #3 from donor 3: raised 3 of 3 USDC, 3 of 3 donors · [`0x068e80cd…f2da`](https://lasna.reactscan.net/tx/0x068e80cdce93f3322f21f0d6cd6dca0026115f1febb1791faab467570edbf2da)
7. challenge pays the 3 USDC grant (ChallengeUnlocked) · [`0xc55832bb…1ffc`](https://sepolia.basescan.org/tx/0xc55832bbb2c8e258dd19ffe26729f2aeeb7ce161d693cf2ef9119ffae8ca1ffc)

</details>

<details><summary><b>One wallet can't fake a raise (a 3 USDC gift counts 1 USDC; the grant needs 3 donors)</b></summary>

1. one donor gives 3 USDC in a single gift on Unichain · [`0x5c5c2aba…b882`](https://unichain-sepolia.blockscout.com/tx/0x5c5c2aba6530631aebe85ca107e72cb5e2419a15af61f8f2c07a410563fdb882)
2. Lasna counts only 1 USDC of it: ChallengeProgress counted=1, raised=1, donors=1 · [`0x99bf4932…1db5`](https://lasna.reactscan.net/tx/0x99bf4932b470010c757c9ea4afd73c3fc5580ca75abef98b81f42dea87421db5)
3. the same donor gives 2 more USDC on Base: nothing more is counted, no ChallengeProgress · [`0x80b59dbe…411f`](https://sepolia.basescan.org/tx/0x80b59dbeae73b3d0bf2c0a79aae91a0b2e76d5dfd5c30a014e2a5476261c411f)

</details>

<details><summary><b>Only the listed donors can unlock a circle challenge</b></summary>

1. an outsider (not in the circle) gives 1 USDC: Lasna emits no ChallengeProgress · [`0x6f1c6e2e…6b35`](https://sepolia.basescan.org/tx/0x6f1c6e2eb532ade18aedf9afc41fa0428396c906869c0ade4c996bfc83c56b35)
2. circle member 1 gives 1 USDC and Lasna counts it: raised 1 of 2 USDC, 1 of 2 donors · [`0x32bb66d3…d041`](https://sepolia.basescan.org/tx/0x32bb66d37d39114b906a1142e94a45482fe11c9cf15561860381b5574793d041)
3. Lasna counts it (ChallengeProgress) · [`0x658b9dd3…bc4c`](https://lasna.reactscan.net/tx/0x658b9dd3e77fe0f4f64259a1a63b06f6a91199ed542bbf2d04430c9525d4bc4c)
4. circle member 2 gives 1 USDC · [`0xce38a55d…052d`](https://sepolia.basescan.org/tx/0xce38a55d20c7a7907467b2b07ba9dad48cc42279bc6c53edf45c4ed5359a052d)
5. Lasna counts it: raised 2 of 2 USDC, 2 of 2 donors · [`0x85c66391…1eda`](https://lasna.reactscan.net/tx/0x85c66391aee1892dbf22d95a602ad7984d6e5e61236b354be9099f94896e1eda)
6. challenge pays the 1 USDC grant (ChallengeUnlocked) · [`0x50785456…1f1b`](https://sepolia.basescan.org/tx/0x50785456dcab02248f08d5519671f29e1ede49f203aaee3c7c3b1cbae32e1f1b)

</details>

<details><summary><b>A missed deadline expires by itself (the same single-wallet challenge, short of its 3 donors)</b></summary>

1. Lasna's Cron emitter ticks past the deadline and its 1 h grace (Cron10000, block 9,210,000) · [`0x9c923cc6…d883`](https://lasna.reactscan.net/tx/0x9c923cc6993bf8c853e896bddf1807645d049e1dc988439bdf6d2461450fd883)
2. the challenge RC finds it overdue and requests expire() · [`0x18cf4709…8eda`](https://lasna.reactscan.net/tx/0x18cf4709b6ea256dca732cc1ba5cba939f75282b5cfbfdab3a6b8cb7836e8eda)
3. the challenge expires 4 s after the tick and refunds its gas tank (ChallengeExpired) · [`0x11c2f719…295a`](https://sepolia.basescan.org/tx/0x11c2f719de3c8cf3fe7c7513467883218242098e9932b7d780f6992be9a8295a)

</details>

**Checked on chain.** [`deployments/verification-report.md`](deployments/verification-report.md): all 16 invariants hold
over 5 promises, 67 matches and 4 challenge grants (caps, fixed payee, one match per gift, no self-matching, owed gifts
paid inside their window, per-donor caps, and challenge goals **recounted from the origin chains** with the donor rules
applied). Median gift → match latency: **1 s**.

**Left running.** A GitHub Actions job gives to a soak cause on all three chains every 6 hours and follows each gift to
its match: **56/56 matched** so far ([soak report](deployments/soak-report.md), [/proof](https://twofold-blue.vercel.app/proof)).

## Deployments

| Contract | Chain | Address | Source |
| --- | --- | --- | --- |
| `TwofoldReactive` (matching) | Lasna 5318007 | [`0x6b35…15fd`](https://lasna.reactscan.net/address/0x6b35aC22557276D46E952Ab932A01C74d57d15fd) | [Sourcify exact match](https://sourcify.dev/server/repo-ui/5318007/0x6b35aC22557276D46E952Ab932A01C74d57d15fd) |
| `TwofoldChallengeReactive` | Lasna 5318007 | [`0x8e1A…D01E`](https://lasna.reactscan.net/address/0x8e1AA43C548B705844d3880DD70dB9DffF67D01E) | [Sourcify exact match](https://sourcify.dev/server/repo-ui/5318007/0x8e1AA43C548B705844d3880DD70dB9DffF67D01E) |
| `TwofoldFactory` | Base Sepolia 84532 | [`0x96b0…0917`](https://sepolia.basescan.org/address/0x96b08e110A0811990050BF911323333735Ab0917) | [Sourcify exact match](https://sourcify.dev/server/repo-ui/84532/0x96b08e110A0811990050BF911323333735Ab0917) |
| `TwofoldChallengeFactory` | Base Sepolia 84532 | [`0x8d19…ff45`](https://sepolia.basescan.org/address/0x8d19E722e7030B8E325Ef5a895b0f4F1501cff45) | [Sourcify exact match](https://sourcify.dev/server/repo-ui/84532/0x8d19E722e7030B8E325Ef5a895b0f4F1501cff45) |
| Sponsor A pledge (1:1, $5/gift, $100/month, [raised from $20 by `updateConfig`](https://sepolia.basescan.org/tx/0xb3433b52ebae5bdeec021d976a90c01c22e7e77356728e6a9e57fd7d862d2b57)) | Base Sepolia | [`0x409b…b64f`](https://sepolia.basescan.org/address/0x409bA1Fa9F1E082D43Fa327367feC499f98ab64f) | created by the factory |
| Sponsor B pledge (0.5:1, $3/gift, $4/donor/month) | Base Sepolia | [`0x4Ec0…77bc`](https://sepolia.basescan.org/address/0x4Ec0EADC99fE3360C87d997c8df434b9DbFe77bc) | created by the factory |
| Challenge grant ($3 from three different donors) | Base Sepolia | [`0x0d24…dF2B`](https://sepolia.basescan.org/address/0x0d24ba3b2B0bc97a9ccf47416143Dc7fBEd0dF2B) | created by the challenge factory |
| Circle challenge (only two listed donors count) | Base Sepolia | [`0x1699…5F44`](https://sepolia.basescan.org/address/0x16992376b8ba4fA2A2451a0e9A192Ac35BBc5F44) | created by the challenge factory |
| Single-wallet challenge (3 donors needed; expires by Cron) | Base Sepolia | [`0xA146…799A`](https://sepolia.basescan.org/address/0xA146AfB3e83C535fE7C1eFcaFe99C4f1bCA7799A) | created by the challenge factory |

Addresses, every transaction and every recorded run are in [`deployments/testnet.json`](deployments/testnet.json) and, in
order, in [`PROOF.md`](PROOF.md). Every filter also checks the chain ID.

## Testing and verification

Every layer is tested, then the live system is checked against its own rules.

| Layer                 | What runs                                                                                                                                       | Result                                     | Reproduce                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------ |
| Contract unit         | pledge (match, skip, owed, caps, tank, edits, views), reactive (gifts, holds, feedback, lifecycle), challenge, factories, types                 | **256** pass                               | `cd contracts && forge test`               |
| End-to-end simulator  | a local Reactive simulator that delivers logs **only to active subscriptions** and can deliver every callback **twice**                         | **24** pass                                | `forge test --match-path 'test/e2e/*'`     |
| Fuzz and invariants   | randomized sequences of 12 actions (gifts, re-deliveries, pauses, edits, drains, refills, time warps), 256 runs × depth 64                       | **5** pass                                 | `forge test --match-contract 'Fuzz\|Invariant'` |
| Gas budgets           | every `react` and callback path under Reactive's 900k cap and the 480k callback limit                                                           | **31** pass                                | `forge test --match-path 'test/gas/*'`     |
| Coverage              | `src/`, excluding tests and scripts                                                                                                             | **99.5%** lines · **92.0%** branches       | `forge coverage --report summary`          |
| Static analysis       | Slither 0.11 over `src/`, every finding triaged in [SECURITY.md](SECURITY.md); `forge lint` with zero warnings                                  | **0 High**                                 | triage in [SECURITY.md](SECURITY.md)       |
| App and scripts       | state reducers, feed, wizards' validation, challenge maths, log checkpoint, parallel log scans, verifier logic                                  | **155** + **27** pass                      | `pnpm --filter app test` · `pnpm --filter @twofold/scripts test` |
| Live invariants       | 16 invariants re-derived from public RPCs, challenge goals recounted from origin chains                                                         | **16/16 PASS**                             | `pnpm verify`                              |
| Live runs             | 12 recorded scenarios, plus a wallet-driven run of the real UI (create, pause, resume, top up, re-approve, owed → paid, release, close, circle challenge) | all as expected, every tx recorded | `deployments/testnet.json` (`runs`, `e2e`) |
| Soak                  | unattended gifts on three chains every 6 hours                                                                                                  | **56/56** matched                          | [`soak.yml`](.github/workflows/soak.yml)   |
| Accessibility         | Lighthouse on 12 pages, a gate in CI                                                                                                            | **100** on every page                      | `node .github/scripts/a11y.mjs`            |
| Performance           | Lighthouse mobile on the landing page; app pages start from a build-time log checkpoint                                                         | **94–95**                                  | `npx lighthouse@12.6.1 <url>`              |

CI runs on every push: `forge fmt --check`, `forge build`, `forge test`, Prettier, ESLint, strict TypeScript, both test
suites, the production build and the accessibility gate.

## Tech stack and SDKs

| Layer             | Used                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reactive          | **[reactive-lib-omni](https://github.com/Reactive-Network/reactive-lib-omni)**: `AbstractReactive`, `AbstractCallback`, `requestCallbackV_1_0`, system-contract subscriptions, **Cron** topics |
| Contracts         | Solidity **0.8.30** (EVM cancun, optimizer 200) · **OpenZeppelin 5.7** (`SafeERC20`, `ReentrancyGuard`) · **Foundry** with forge-std 1.17                           |
| Front end         | **Next.js 14.2** (App Router) · **React 18.3** · **wagmi 2.19** · **viem 2.58** · **RainbowKit 2.2** with **WalletConnect (Reown)** · TanStack Query 5 · Tailwind CSS 3.4 |
| Motion and 3D     | GSAP 3.15 (`@gsap/react`, ScrollTrigger) · three.js 0.187, all of it off under `prefers-reduced-motion`                                                             |
| Typed contracts   | `@wagmi/cli` generates typed ABIs from the Forge artifacts (`app/src/generated.ts`)                                                                                 |
| Scripts           | TypeScript + viem + zod, run with tsx: `donate`, `record-run`, `verify`, `soak`, `status`, `seed-demo`                                                              |
| Tooling           | pnpm 9 workspaces · Vitest 3 · ESLint · Prettier · GitHub Actions (CI + soak) · Vercel · Sourcify · Slither · Lighthouse                                            |

## The app

No wallet is needed to look around; a wallet is needed only to promise, give or manage.

| Page                       | What it is for                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/`                        | landing: a hero where each gift is a folded sheet that opens to its match, then the promises and the proof |
| `/explore`                 | lookup, the latest gifts next to their matches, every promise and every challenge grant                    |
| `/tour`                    | the 60-second check: every claim with its live run, step by step                                          |
| `/proof`                   | the soak (latency per chain) and the on-chain verification verdict                                        |
| `/new`, `/new/challenge`   | create a promise (with presets) or a challenge grant with donor rules, without writing a contract         |
| `/dashboard`               | a sponsor's controls: pause, resume, edit caps, circle, re-approve, top up, release, close                |
| `/c/<cause>`               | a cause's sponsors and challenges, and what a gift there unlocks right now                                |
| `/p/<pledge>`              | a promise card: rules, monthly progress, each gift next to its match (or why not, or "owed")              |
| `/challenge/<address>`     | progress summed across chains, donors and largest share, every gift counted on Lasna                      |
| `/g`, `/g/<chain>/<tx>`    | "was my gift matched?" by transaction or by donor address                                                 |
| `/docs` and 8 guides       | how it works (3D scroll story), sponsors, donors, causes, challenges, verify it yourself, contracts, limits |

Every status is written in words (colour only reinforces it), all motion stops under `prefers-reduced-motion`, and the
whole state is rebuilt from contract events, with no backend and no database.

## Costs (measured on testnets)

| Item                               | Who pays                      | Measured                                                            |
| ---------------------------------- | ----------------------------- | ------------------------------------------------------------------- |
| One match callback on Base Sepolia | the sponsor's gas tank (ETH)  | ~0.000002 ETH at 0.006 gwei; a 0.005 ETH tank covers ~2,300 matches |
| One `react` on Lasna               | the reactive contract (REACT) | ~0.02 lREACT; a soak round (3 gifts, feedback, recycling) ~0.15     |
| A dust gift                        | the reactive contract only    | one `react`; no callback, no USDC, no sponsor gas                   |

Worst-case gas from `test/gas`: `matchGift` 275k (owed gift paid late, first per-donor match, period roll, exhaustion;
callback limit 480k); a gift held for 8 sponsors 663k and a refill across 8 promises 559k, both under Reactive's 900k cap.

## Security and limits

The full model, abuse cases, griefing cost and the Slither triage are in [`SECURITY.md`](SECURITY.md).

**Known limits, stated plainly.** USDC only (native ETH transfers emit no log). An owed gift expires after 14 days. Gifts
made during a pause are not matched later. A cause colluding with a donor can fake gifts: for matching, the caps bound the
loss; for an open challenge, donor rules make a one-wallet raise impossible but many free wallets could still unlock it,
which is why circles exist. Reactive treats an observed origin log as final, so a reorged-away gift can still be matched,
capped and paid only to the sponsor's own cause. Testnets only; not yet externally audited.

## Run it

```bash
pnpm install
cd contracts && forge build && forge test          # 339 tests: unit, e2e simulator, fuzz, invariants, gas
cd .. && pnpm --filter app dev                      # http://localhost:3000
pnpm verify                                         # re-check every invariant on chain → deployments/verification-report.md

# with testnet keys in .env (never committed)
pnpm tsx scripts/donate.ts --chain unichainSepolia --amount 2 --wait    # give, then follow it to its match
pnpm status                                                            # reserves, gas tanks, debts, allowances
```

```
contracts/    Foundry: src/ (6 contracts + shared types and config), test/, script/
app/          Next.js 14 app (wagmi, viem, RainbowKit)
scripts/      TypeScript + viem: donate, record-run, verify, soak, status, seed-demo
deployments/  addresses, every recorded run, verification and soak reports
.github/      CI on every push; soak every 6 hours
```

## Project facts (machine-readable)

```yaml
name: Twofold
tagline: Promise to match every gift, and it keeps itself.
hackathon: Reactive Omni Buildathon
track: Set It and Forget It
category: cross-chain donation matching and challenge grants
live_app: https://twofold-blue.vercel.app
reactive_network: Lasna testnet (5318007)
origin_chains: [Ethereum Sepolia (11155111), Base Sepolia (84532), Unichain Sepolia (1301)]
destination_chain: Base Sepolia (84532)
token: USDC (official Circle testnet deployments)
contracts:
  TwofoldReactive: { chain: 5318007, address: "0x6b35aC22557276D46E952Ab932A01C74d57d15fd" }
  TwofoldChallengeReactive: { chain: 5318007, address: "0x8e1AA43C548B705844d3880DD70dB9DffF67D01E" }
  TwofoldFactory: { chain: 84532, address: "0x96b08e110A0811990050BF911323333735Ab0917" }
  TwofoldChallengeFactory: { chain: 84532, address: "0x8d19E722e7030B8E325Ef5a895b0f4F1501cff45" }
source_verification: Sourcify exact match (4/4)
reactive_features_used: [cross-chain log subscriptions, callbacks via proxy, dynamic subscribe/unsubscribe, Cron heartbeat]
live_runs_recorded: 12
on_chain_invariants: 16 (pnpm verify, PASS)
median_gift_to_match_seconds: 1
tests: { contracts: 339, app: 155, scripts: 27, line_coverage: 99.5%, branch_coverage: 92.0% }
static_analysis: Slither 0 High
accessibility: Lighthouse 100 on 12 pages
license: MIT
started: 2026-11-22
```

## Built during the event

Started on 2026-11-22 with an empty repository; 204 small commits since, tests alongside the code, CI on every push.
Milestone tags: `m1-loop`, `m2-multichain`, `m3-app`, `m4-hardened`. Prior work enters only as dependencies (Reactive's
library, OpenZeppelin, forge-std, the npm packages above). Developed with AI assistance (Claude Code); commits carry its
co-author trailer. MIT licensed.
