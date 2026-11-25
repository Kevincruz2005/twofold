# Twofold

**Promise to match every gift, and it keeps itself.**

[![ci](https://github.com/Kevincruz2005/twofold/actions/workflows/ci.yml/badge.svg)](https://github.com/Kevincruz2005/twofold/actions/workflows/ci.yml)
[![soak](https://github.com/Kevincruz2005/twofold/actions/workflows/soak.yml/badge.svg)](https://github.com/Kevincruz2005/twofold/actions/workflows/soak.yml)

Reactive Omni Buildathon · track **Set It and Forget It** · Ethereum Sepolia + Base Sepolia + Unichain Sepolia + Reactive Lasna

A sponsor says once: _"I'll match every USDC gift to this cause, 1:1, up to $5 a gift and $20 a month."_ From then on, whenever
anyone gives to that cause on **any of three chains**, a Reactive contract on Lasna sees the transfer and the sponsor's pledge on
Base Sepolia pays the match, straight from the sponsor's wallet to the cause, within seconds. Each match points to the exact gift
that triggered it. The cause integrates nothing, donors install nothing, and nobody needs to keep a website or a bot running.

Twofold covers the three instruments real fundraisers use:

- **Matching gifts:** a ratio (0.5:1, 1:1, 2:1) with per-gift, monthly, lifetime and **per-donor** caps; several sponsors can each
  match the same cause independently.
- **Challenge grants:** _"I'll give $500 once donors raise $500, on any chain, by Dec 31."_ The running total lives on Lasna. Donor rules defend the goal:
  each donor counts up to a ceiling, a minimum number of distinct donors must give, or only a circle of listed addresses counts.
- **Team matching:** match only gifts from a circle of addresses (an employer matching its staff).

And it **never silently drops a promise**: if a sponsor's allowance, USDC balance or gas tank runs short, the gift is owed and
held, and it is paid by itself the moment the sponsor refills.

## For judges: the 60-second check

Every claim below is a real run on testnets, recorded in [`deployments/testnet.json`](deployments/testnet.json). The app's
**/tour** page shows the same runs step by step, and `pnpm verify` re-checks every match from public RPCs.

**One gift, two independent sponsors, on every chain.** Sponsor A matches 1:1, sponsor B 0.5:1. Each row is three hops: the
gift on its origin chain, the reactive transaction on Lasna, and one callback per sponsor on Base Sepolia.

| Origin chain | Gift | Lasna `react` | Sponsor A match | Sponsor B match | Gift → match |
| --- | --- | --- | --- | --- | --- |
| Unichain Sepolia | [`0x2163f358…64c8`](https://unichain-sepolia.blockscout.com/tx/0x2163f358f13f0570092bd8ab3687e3448e237d4aadf3387febfddf1f064e64c8) · 2 USDC | [`0x9df87ed8…43c2`](https://lasna.reactscan.net/tx/0x9df87ed8570085b5859d62dea523b02d01676bf5dd230d492c254c78ca4d43c2) | [`0xfb930bff…70eb`](https://sepolia.basescan.org/tx/0xfb930bffa9b49310aeb34f363c479c7505946b3ffa6e67c9cfdc04dd266f70eb) · 2 USDC | [`0x441b33e5…b4a1`](https://sepolia.basescan.org/tx/0x441b33e52396ab8f93a11816dec5ba313e7c6359f9a7e5cbd1cd7e0d4c4ab4a1) · 1 USDC | 1 s |
| Ethereum Sepolia | [`0xf929bb2d…4f33`](https://sepolia.etherscan.io/tx/0xf929bb2d4ee772761c7f462b6cdd5b6f66ddd1f530625da010784fbd42744f33) · 2 USDC | [`0xdb371f0f…95a6`](https://lasna.reactscan.net/tx/0xdb371f0f9512775f5759e41f60babec2f6ae46d6ec44210f1b6c86f5657895a6) | [`0x3dd90ad3…8882`](https://sepolia.basescan.org/tx/0x3dd90ad31499c70105ab645dec5481fb4820b46f39eeed30250e8e32e5818882) · 2 USDC | [`0x22ae0675…083e`](https://sepolia.basescan.org/tx/0x22ae06758f70afb5ff830387239dd9227635c562981b980c1ad0551a89c4083e) · 1 USDC | 2 s |
| Base Sepolia | [`0x9fa61f38…e686`](https://sepolia.basescan.org/tx/0x9fa61f38ee9807adf50b659221592759c2312b4fdec7d159adc62b9f5a35e686) · 2 USDC | [`0x3463ac46…e77c`](https://lasna.reactscan.net/tx/0x3463ac468716ff962cb70754f6a03ac72bf7a960f6549c0b0a501ed39854e77c) | [`0x8961ee20…4fe8`](https://sepolia.basescan.org/tx/0x8961ee203b0830347d8bf762a1d480e4b25bdfe06d4c6ec251e2c04955114fe8) · 2 USDC | [`0x8e30ef90…270d`](https://sepolia.basescan.org/tx/0x8e30ef90d474c90f7dff0cd76e2cd15b6909686473f9d8edaaaaaf1474ea270d) · 1 USDC | 1 s |

**The wallet runs dry, then a plain transfer pays what was promised** (no click, no keeper):

1. sponsor A moves 13 USDC out of its wallet, leaving 1 (less than the 4 USDC match) · [`0x9456b225…e72f`](https://sepolia.basescan.org/tx/0x9456b225af5b7685dbe6c6388ce23e8ba3f37ad160bb1b3ad9a5c396178fe72f)
2. a donor gives 4 USDC on Ethereum Sepolia · [`0x6f49b292…6b0c`](https://sepolia.etherscan.io/tx/0x6f49b292f38e41d7402993c0f9ed60525906f2acae080c0a3b6ca167a0ac6b0c)
3. Lasna forwards the gift to sponsor A · [`0x26ba01a9…567d`](https://lasna.reactscan.net/tx/0x26ba01a93257592a3dc168546cf2329a2cfec4929f533d0573d224bf2d07567d)
4. sponsor A: MatchSkipped(InsufficientBalance) + MatchOwed (owed 14 days) · [`0x6e35011a…587b`](https://sepolia.basescan.org/tx/0x6e35011aecafa577ab2b8c77942cb15552c671092bdb1dc003d1ee5c355e587b)
5. Lasna holds the owed gift (GiftHeld) · [`0x53946a2d…77fc`](https://lasna.reactscan.net/tx/0x53946a2da928d019e613c728ff8d5a92bb0ac3774c31f1efed44f624d43e77fc)
6. 13 USDC arrives in the matcher's wallet (a plain transfer) · [`0x1cbdaec2…55cb`](https://sepolia.basescan.org/tx/0x1cbdaec2908f8ea181ce76848c047066b3e13bae294e917f7adb75b3858055cb)
7. Lasna sees Transfer(-> matcher) and re-sends the held gift · [`0xf058a969…08e7`](https://lasna.reactscan.net/tx/0xf058a969f9ccbeba3c948c184c0f7d8c2c42b4336df43b7a5b4a95f3321f08e7)
8. sponsor A: Matched 4 USDC, late, same origin key · [`0xb1e98eef…8672`](https://sepolia.basescan.org/tx/0xb1e98eef0027a35567f74f05ee4b04ac7f95182566511767d8ee80262cc88672)

**The allowance runs out, then a re-approval pays it:**

1. the matcher revokes the pledge's allowance (approve 0) · [`0xafe3b739…42a7`](https://sepolia.basescan.org/tx/0xafe3b739cc228bdf165a6ae96c127e7f9b5280027f192bba2bf676ca091942a7)
2. a donor gives 2 USDC to the cause · [`0x5d42cad2…a20b`](https://sepolia.etherscan.io/tx/0x5d42cad2d7f61f5af0418e4978fc3e45588ed0901c67441549f4e518c968a20b)
3. Lasna sees the gift and forwards it to the pledge · [`0xa3ea123b…501a`](https://lasna.reactscan.net/tx/0xa3ea123b4ec40eb1a4d9c6ccaecae5f320e5ad4975bf8d15a098f59d4c6c501a)
4. the pledge can't pull the match: MatchSkipped(InsufficientAllowance) + MatchOwed, owed for 14 days · [`0x0ada0b10…d69f`](https://sepolia.basescan.org/tx/0x0ada0b100c7ca4a806aa1aa5235db525ac1e9726ddadba541ed88c93f6e5d69f)
5. Lasna holds the owed gift (GiftHeld) · [`0x09e4d56c…33f7`](https://lasna.reactscan.net/tx/0x09e4d56cf63d866d368a39b80bc56b1818153875112f0ad6d196efbf744533f7)
6. the matcher re-approves 50 USDC (nothing else) · [`0xec53eb0b…022f`](https://sepolia.basescan.org/tx/0xec53eb0b3bc2accdfe18f7f2ff9043bac7f258bee53218f8a1af1fa0152b022f)
7. Lasna sees the Approval and re-sends the held gift · [`0xf68f29a0…7629`](https://lasna.reactscan.net/tx/0xf68f29a0d2a9fc9848a7a860c10084ce344be54a8a9b2fe46e9668f322457629)
8. the pledge pays the 2 USDC match, late, for the same gift · [`0xca08a48e…c503`](https://sepolia.basescan.org/tx/0xca08a48e5038c47586375863d54934af3cfc8114d9721abf023d2227e9e6c503)

**The gas tank runs low: gifts wait on Lasna instead of being lost:**

1. a donor gives 1 USDC on Unichain · [`0xcb73e438…b274`](https://unichain-sepolia.blockscout.com/tx/0xcb73e4384993ea8c0b8de5448959516b66bbdb7a57313c75a5084cabfc72b274)
2. Lasna forwards it to the pledge · [`0xd50fa727…4100`](https://lasna.reactscan.net/tx/0xd50fa727bf7560d3d2b756f4b942610d501a0c1b19a49c72a38bf1daa4c34100)
3. the pledge matches it, then sees its 0.000005 ETH tank covers < 5 callbacks: GasLow · [`0x3da5ccd9…3f9b`](https://sepolia.basescan.org/tx/0x3da5ccd99fd64c7cb99a843320428020cd0682cc3269b0d3a91a16c34b7f3f9b)
4. a second gift of 1 USDC on Unichain · [`0x08537487…958f`](https://unichain-sepolia.blockscout.com/tx/0x085374877b67179601dfce8ba838b82ec08110c42437778978c60409e12c958f)
5. Lasna holds it instead of sending a callback that could put the pledge in debt (GiftHeld) · [`0x9c6dd967…626d`](https://lasna.reactscan.net/tx/0x9c6dd96737a1d9a857f73fda3fa8cf2543cd6281cdd26a74c6b49e76ebac626d)
6. the matcher sends 0.001 ETH to the pledge: TankToppedUp · [`0x6e6ab694…9a7b`](https://sepolia.basescan.org/tx/0x6e6ab6946dff782bd9da812ffb123f28f3a5072415c9761f473ea197dd9a9a7b)
7. Lasna releases the held gift · [`0xfc430a9b…e250`](https://lasna.reactscan.net/tx/0xfc430a9b81a33fc7aec8397f438d36085008e5f8be2075c02b3881f1652ce250)
8. the pledge pays the match · [`0x2da47b72…d412`](https://sepolia.basescan.org/tx/0x2da47b72640529e1064cd5b6cd5e8e0a2503b89d23fc29969afcb2c85de5d412)

**A challenge grant unlocked by three different donors on three chains:**

1. a donor gives 1 USDC on Unichain Sepolia · [`0x4240a275…a4d6`](https://unichain-sepolia.blockscout.com/tx/0x4240a2758e59c51dc73050a259c71eda8b338ffecce068834532347af565a4d6)
2. a donor gives 1 USDC on Ethereum Sepolia · [`0x2bfae4fa…1c6b`](https://sepolia.etherscan.io/tx/0x2bfae4facfeda3b33dc96ff3f853baa9e212eb4644e0fe9a60188a9d9e531c6b)
3. a donor gives 1 USDC on Base Sepolia · [`0x7dd44413…6f62`](https://sepolia.basescan.org/tx/0x7dd4441397fbabf5bdd0f951cf2948c204a7bdc99a575c0c48666e1bf0976f62)
4. Lasna counts gift #1 from donor 1: raised 1 of 3 USDC, 1 of 3 donors · [`0x59f0c91c…7ebf`](https://lasna.reactscan.net/tx/0x59f0c91c76611e809f2f8cc602d2c4874acb398221c273f7fbcf905248877ebf)
5. Lasna counts gift #2 from donor 2: raised 2 of 3 USDC, 2 of 3 donors · [`0xc5d389dc…99a6`](https://lasna.reactscan.net/tx/0xc5d389dc0fee9cf57c372ae960380008f57347ef2358e65380231ee26f1a99a6)
6. Lasna counts gift #3 from donor 3: raised 3 of 3 USDC, 3 of 3 donors · [`0x068e80cd…f2da`](https://lasna.reactscan.net/tx/0x068e80cdce93f3322f21f0d6cd6dca0026115f1febb1791faab467570edbf2da)
7. challenge pays the 3 USDC grant (ChallengeUnlocked) · [`0xc55832bb…1ffc`](https://sepolia.basescan.org/tx/0xc55832bbb2c8e258dd19ffe26729f2aeeb7ce161d693cf2ef9119ffae8ca1ffc)

**One wallet can't fake a raise** (a 3 USDC gift counts 1 USDC; the grant needs 3 donors):

1. one donor gives 3 USDC in a single gift on Unichain · [`0x5c5c2aba…b882`](https://unichain-sepolia.blockscout.com/tx/0x5c5c2aba6530631aebe85ca107e72cb5e2419a15af61f8f2c07a410563fdb882)
2. Lasna counts only 1 USDC of it: ChallengeProgress counted=1, raised=1, donors=1 · [`0x99bf4932…1db5`](https://lasna.reactscan.net/tx/0x99bf4932b470010c757c9ea4afd73c3fc5580ca75abef98b81f42dea87421db5)
3. the same donor gives 2 more USDC on Base: nothing more is counted, no ChallengeProgress · [`0x80b59dbe…411f`](https://sepolia.basescan.org/tx/0x80b59dbeae73b3d0bf2c0a79aae91a0b2e76d5dfd5c30a014e2a5476261c411f)

**Only the listed donors can unlock a circle challenge:**

1. an outsider (not in the circle) gives 1 USDC: Lasna emits no ChallengeProgress · [`0x6f1c6e2e…6b35`](https://sepolia.basescan.org/tx/0x6f1c6e2eb532ade18aedf9afc41fa0428396c906869c0ade4c996bfc83c56b35)
2. circle member 1 gives 1 USDC and Lasna counts it: raised 1 of 2 USDC, 1 of 2 donors · [`0x32bb66d3…d041`](https://sepolia.basescan.org/tx/0x32bb66d37d39114b906a1142e94a45482fe11c9cf15561860381b5574793d041)
3. Lasna counts it (ChallengeProgress) · [`0x658b9dd3…bc4c`](https://lasna.reactscan.net/tx/0x658b9dd3e77fe0f4f64259a1a63b06f6a91199ed542bbf2d04430c9525d4bc4c)
4. circle member 2 gives 1 USDC · [`0xce38a55d…052d`](https://sepolia.basescan.org/tx/0xce38a55d20c7a7907467b2b07ba9dad48cc42279bc6c53edf45c4ed5359a052d)
5. Lasna counts it: raised 2 of 2 USDC, 2 of 2 donors · [`0x85c66391…1eda`](https://lasna.reactscan.net/tx/0x85c66391aee1892dbf22d95a602ad7984d6e5e61236b354be9099f94896e1eda)
6. challenge pays the 1 USDC grant (ChallengeUnlocked) · [`0x50785456…1f1b`](https://sepolia.basescan.org/tx/0x50785456dcab02248f08d5519671f29e1ede49f203aaee3c7c3b1cbae32e1f1b)

**A missed deadline expires by itself** (the same single-wallet challenge, short of its 3 donors):

1. Lasna's Cron emitter ticks past the deadline and its 1 h grace (Cron10000, block 9,210,000) · [`0x9c923cc6…d883`](https://lasna.reactscan.net/tx/0x9c923cc6993bf8c853e896bddf1807645d049e1dc988439bdf6d2461450fd883)
2. the challenge RC finds it overdue and requests expire() · [`0x18cf4709…8eda`](https://lasna.reactscan.net/tx/0x18cf4709b6ea256dca732cc1ba5cba939f75282b5cfbfdab3a6b8cb7836e8eda)
3. the challenge expires 4 s after the tick and refunds its gas tank (ChallengeExpired) · [`0x11c2f719…295a`](https://sepolia.basescan.org/tx/0x11c2f719de3c8cf3fe7c7513467883218242098e9932b7d780f6992be9a8295a)

**Checked on chain:** [`deployments/verification-report.md`](deployments/verification-report.md) — all 16 invariants hold over
every pledge and challenge (caps, fixed payee, one match per gift, no self-matching, owed gifts paid inside their
window, per-donor caps, and challenge goals **recounted from the origin chains**, applying the donor rules, without trusting Lasna). Median gift → match
latency: **1 s** from block timestamps.

**Left running:** a GitHub Actions job gives to a soak cause on all three chains every 6 hours and records each round
([`deployments/soak-report.md`](deployments/soak-report.md), updated daily, and the `soak-log` branch).

## Why this needs Reactive

Each job below is something no single chain can do for itself; take Reactive away and you would need a trusted bot watching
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

## How it works

```mermaid
flowchart LR
  subgraph Origins["Ethereum · Base · Unichain Sepolia"]
    D[Donor] -- "USDC Transfer" --> C[Cause address]
  end
  subgraph Lasna["Reactive Lasna"]
    R["TwofoldReactive<br/>filter · mirror · held-gift queue"]
    CR["TwofoldChallengeReactive<br/>cross-chain totals · Cron"]
  end
  subgraph Base["Base Sepolia"]
    P["TwofoldPledge (one per sponsor)<br/>re-checks every rule"]
    CH["TwofoldChallenge<br/>pays once"]
    W[Sponsor wallet]
  end
  C -. Transfer .-> R
  C -. Transfer .-> CR
  R -- "matchGift callback" --> P
  CR -- "unlock / expire callback" --> CH
  W -- "transferFrom → cause" --> P
  P -- "Matched / MatchOwed / GasLow" --> R
  W -- "Approval, incoming USDC" --> R
```

1. **Pledge once** (`/new`, no code): cause and its address per chain, ratio, caps, an allowance and a small ETH gas tank.
   Or offer a challenge grant (`/new/challenge`).
2. **Anyone gives** plain USDC to the cause on any watched chain.
3. **Lasna filters** (official USDC, the cause, not a sponsor's own payout, above the minimum, within caps) and requests one
   callback per eligible sponsor.
4. **The pledge re-checks everything** and pays `transferFrom(sponsor → cause)`. If the sponsor is short, the gift is
   **owed for 14 days**; Lasna holds it and sends it again when funds return.
5. **Everyone can see it:** the pledge card shows each gift next to its twin match with all three transaction links.

## The app

No wallet is needed to look around; a wallet is needed only to pledge, give or manage.

| Page                       | What it is for                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`                        | the landing page: a hero where each gift is a folded sheet that swings open to its match, then the three promises, how a promise keeps itself, and the proof |
| `/explore`                 | the app's front door: lookup, the latest gifts with their twins, every promise and every challenge grant                                                     |
| `/docs` and 8 guides       | how it works (with a 3D scroll story), for sponsors, donors and causes, challenge grants, verify it yourself, contracts, safety and limits                   |
| `/tour`                    | the 60-second check: every claim with its live run, step by step                                                                                             |
| `/proof`                   | the soak (rounds every 6 hours, latency per chain) and the on-chain verification verdict                                                                     |
| `/c/<cause>`               | a cause's sponsors and challenge grants, and what a gift there unlocks right now                                                                             |
| `/p/<pledge>`              | a pledge card: the promise, monthly progress, each gift next to its twin match (or why not, or "owed")                                                       |
| `/challenge/<address>`     | a challenge grant: progress summed across chains, every gift counted on Lasna, the unlock                                                                    |
| `/g` and `/g/<chain>/<tx>` | "was my gift matched?" by transaction or by donor address                                                                                                    |
| `/new`, `/new/challenge`   | create a pledge (with presets) or a challenge grant, without writing a contract                                                                              |
| `/dashboard`               | a sponsor's dashboard: pause, resume, edit caps, circle, re-approve, top up, forgive, close                                                                  |

Lighthouse accessibility: **100** on every page checked (landing, explore, dashboard, tour, proof, both wizards, lookup,
receipt, cause, pledge, challenge and the docs), measured 2026-11-25 on the production build; CI re-checks twelve of them on
every push. Landing page performance: 95 (Lighthouse mobile, median of three runs). Every chip and outcome is written in words; colour only reinforces
it, and all motion stops under `prefers-reduced-motion`.

## Deployments (testnets)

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

Addresses, every transaction and every recorded run are in [`deployments/testnet.json`](deployments/testnet.json) and, in order,
in [`PROOF.md`](PROOF.md). Every filter also checks the chain ID.

## Who it's for, and the evidence

People already promise to match donations, and settle by hand: screenshots, spreadsheets, payments days later. In crypto the
volume is real: The Giving Block reports **over $100 million in crypto donations in 2025, $32 million of it in stablecoins**
([2026 annual report](https://thegivingblock.com/?p=171230)). Matching is mainstream there too, but slow: Gitcoin/Giveth's
GG24 round ran USDC matching pools (Protocol Guild reached its 10,000 USDC cap) that were distributed **after a review period
weeks later** ([Giveth forum](https://forum.giveth.io/t/gg24-qf-rounds-october-14-28-2025/2128)). Twofold makes a match land
in seconds, on chain, linked to the gift.

What the research says, honestly: matches raise the chance people give and the total raised, but **larger ratios don't add
more** ([Karlan & List, J-PAL summary](https://www.povertyactionlab.org/node/1448)); announced challenge gifts raised more
money than matching in a field experiment ([List & Rondeau, NBER w13728](https://nber.org/system/files/working_papers/w13728/w13728.pdf));
effects vary by donor group and timing ([VOLUNTAS 2022](https://dx.doi.org/10.1007/s11266-022-00551-x)). That is why Twofold
defaults to 1:1 and offers challenge grants. Survey figures such as "84% of donors are more likely to give with a match"
([Double the Donation](https://doublethedonation.com/matching-grant-resources/matching-gift-statistics/)) are self-reported.

## Costs (measured on testnets)

| Item                               | Who pays                      | Measured                                                            |
| ---------------------------------- | ----------------------------- | ------------------------------------------------------------------- |
| One match callback on Base Sepolia | the sponsor's gas tank (ETH)  | ~0.000002 ETH at 0.006 gwei; a 0.005 ETH tank covers ~2,300 matches |
| One `react` on Lasna               | the reactive contract (REACT) | ~0.02 lREACT; a soak round (3 gifts, feedback, recycling) ~0.15     |
| A dust gift                        | the reactive contract only    | one `react`; no callback, no USDC, no sponsor gas                   |

Worst-case gas, from `test/gas`: `matchGift` 275k (owed gift paid late, first per-donor match, period roll, exhaustion; the
callback limit is 480k); a gift held for 8 sponsors 663k and a refill across 8 pledges 559k, both under Reactive's 900k cap.

## Safety

The full model, abuse cases, griefing cost and the Slither triage (0 High) are in [`SECURITY.md`](SECURITY.md). In short:
funds leave a sponsor's wallet only as a capped payment to their own fixed cause; only Reactive's proxy carrying our reactive
contract can trigger a payment; the pledge re-checks every rule, so the Lasna mirror is an optimisation, not an authority.

**Limits:** USDC only; native ETH gifts emit no log and aren't seen; an owed gift expires after 14 days; gifts during a pause
are not matched later; a cause colluding with a donor, or recycling its own funds, can fake gifts: for matching the caps bound
the loss; a challenge grant is defended by per-donor ceilings, a minimum number of distinct donors and optional circles, but many
free wallets could still unlock an open one (use a circle, or offer challenges only to causes you trust); testnets
only, not yet externally audited.

## Run it

```bash
pnpm install
cd contracts && forge build && forge test          # 339 tests (99.5% line coverage): unit, fuzz, invariant, e2e simulator, gas
cd .. && pnpm --filter app dev                      # http://localhost:3000 — /tour, /proof, /new, /new/challenge, /dashboard
pnpm verify                                         # re-check every invariant on chain → deployments/verification-report.md

# with testnet keys in .env (never committed)
pnpm tsx scripts/donate.ts --chain unichainSepolia --amount 2 --wait    # give, then follow it to its match
pnpm tsx scripts/soak.ts --out soak.jsonl                              # one soak round
pnpm status                                                            # reserves, gas tanks, debts, allowances
```

Repository: `contracts/` (Foundry; `src/` six contracts, `test/`, `script/`), `app/` (Next.js 14, wagmi, viem),
`scripts/` (viem: donate, record-run, verify, soak, status), `deployments/` (addresses, runs, reports),
`.github/workflows/` (CI on every push; soak every 6 hours).

## Built during the event

Started on 2026-11-22; 106+ small commits, tests alongside the code, CI on every push. Milestone tags: `m1-loop`, `m2-multichain`, `m3-app`,
`m4-hardened`. Developed with AI assistance (Claude Code); commits
carry its co-author trailer. MIT licensed.
