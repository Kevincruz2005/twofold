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

| Origin chain     | Gift                                                                                                                                        | Lasna `react`                                                                                                          | Sponsor A match                                                                                                                  | Sponsor B match                                                                                                                  | Gift → match |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Unichain Sepolia | [`0x6788fa56…eb64`](https://unichain-sepolia.blockscout.com/tx/0x6788fa5660e5d6fbcd73417b18b6385bf2ca29bfdbd58c8897f0042c72f5eb64) · 2 USDC | [`0x46c6fda2…fadf`](https://lasna.reactscan.net/tx/0x46c6fda266e581741f64bb3f6084005548183754e59127a1c0b369ffa9ccfadf) | [`0x9756c06d…a9c6`](https://sepolia.basescan.org/tx/0x9756c06d30c6d2063eb4d39c45932b0830e22b0ec356ce093f75e7f57e29a9c6) · 2 USDC | [`0x01d35e05…8304`](https://sepolia.basescan.org/tx/0x01d35e05710097c7f7b79da15bb422b3477583418ab1fd8dd1474de1dbe38304) · 1 USDC | 2 s          |
| Ethereum Sepolia | [`0xa1505bf8…60a7`](https://sepolia.etherscan.io/tx/0xa1505bf8d8706995c3c61860029b56ce0b384a4345a1e7601e42e9c5f48360a7) · 2 USDC            | [`0x4cd09890…cae2`](https://lasna.reactscan.net/tx/0x4cd0989011b907fee36578b37b502e52861a8d188282e5c9159ddd300fd1cae2) | [`0x6fd5471b…2faa`](https://sepolia.basescan.org/tx/0x6fd5471b6b90aa334677060d7c30ae5c04e7eee36031928cbc7d2f93a9592faa) · 2 USDC | [`0x4663be84…fe21`](https://sepolia.basescan.org/tx/0x4663be84aedb6e4a3366dbe5612ca6555b3c22d72f31cf49db630f6eca23fe21) · 1 USDC | 3 s          |
| Base Sepolia     | [`0x1f9c44b3…8f24`](https://sepolia.basescan.org/tx/0x1f9c44b3c06fc54525db4c3e03417c7971dc3dd5950945b211b1c0abbd568f24) · 2 USDC            | [`0xe32a31de…9399`](https://lasna.reactscan.net/tx/0xe32a31dee2f4fc349addc8718054dd2c9467682b2a746ac47ca6b9e2d3869399) | [`0xd0973723…4472`](https://sepolia.basescan.org/tx/0xd0973723e877efce0779b89f74342d69ec48727f725ecbd5f3373a77b3054472) · 2 USDC | [`0x2462f33b…e3ab`](https://sepolia.basescan.org/tx/0x2462f33b3ad271c0f56b10cef1db148355534071b429f14275f81f54a374e3ab) · 1 USDC | 1 s          |

**The wallet runs dry, then a plain transfer pays what was promised** (no click, no keeper):

1. a donor gives 4 USDC on Unichain · [`0x6b968146…8766`](https://unichain-sepolia.blockscout.com/tx/0x6b9681469573d63221c1ac880d9ffb327a97a02b88882ea209d0eeb2f2618766)
2. Lasna forwards the gift to both sponsors · [`0x85602247…5b97`](https://lasna.reactscan.net/tx/0x8560224728e373db51a547c68355bc980a8294c7674641547739c3af3cff5b97)
3. sponsor A: MatchSkipped(InsufficientBalance) + MatchOwed (owed 14 days) · [`0x46bdde2b…1cfd`](https://sepolia.basescan.org/tx/0x46bdde2b1644da5837503e274e632818fb1b3baf28c9560a1c469dba7ed11cfd)
4. Lasna holds the owed gift (GiftHeld) · [`0x89bfc152…37ea`](https://lasna.reactscan.net/tx/0x89bfc1526c6e8e3398382be12e4f4ceedc22c36788937985b5842aba8ff637ea)
5. 10 USDC arrives in the matcher's wallet (a plain transfer) · [`0x9cfed55f…1a91`](https://sepolia.basescan.org/tx/0x9cfed55f7abe3bdabfccc6ecf0245a6027313dbc9bb48078f5a216d9a0031a91)
6. Lasna sees Transfer(-> matcher) and re-sends the held gift · [`0xb8dad194…c6da`](https://lasna.reactscan.net/tx/0xb8dad194a4922227a8920774121efe3f6e3e22e240b0e116e295a9070627c6da)
7. sponsor A: Matched 4 USDC, late, same origin key · [`0x3dada4f5…5a59`](https://sepolia.basescan.org/tx/0x3dada4f58a943df3edbe784dde57fc8abf717161ab010941006401682f565a59)

**The allowance runs out, then a re-approval pays it:**

1. the matcher revokes the pledge's allowance (approve 0) · [`0x71367793…a9dc`](https://sepolia.basescan.org/tx/0x71367793efdafce52d5b10cac5c5e9c89d0638fec3f698cfefdfdec9f14fa9dc)
2. a donor gives 2 USDC to the cause · [`0xdc26e6ef…1208`](https://sepolia.etherscan.io/tx/0xdc26e6ef4a69c807ef4496ba46c2fd391868dd1be35e38e7b1c2081768151208)
3. Lasna sees the gift and forwards it to the pledge · [`0xdfa33c66…e744`](https://lasna.reactscan.net/tx/0xdfa33c66060db3a77cf9649c0dcf57bc05058771c2ccb7fa6ecacb723445e744)
4. the pledge can't pull the match: MatchSkipped(InsufficientAllowance) + MatchOwed, owed for 14 days · [`0x9d3f1991…d9fe`](https://sepolia.basescan.org/tx/0x9d3f1991cc2498dd8d426cb58088d3c5457b230b91d0ae95996758ced58bd9fe)
5. Lasna holds the owed gift (GiftHeld) · [`0x19c47d8c…76a7`](https://lasna.reactscan.net/tx/0x19c47d8ccbeea4f9a0a3ecd9110d7578a5350bc1a15d5172bf65bbcc94ed76a7)
6. the matcher re-approves 50 USDC (nothing else) · [`0x5f89d295…6600`](https://sepolia.basescan.org/tx/0x5f89d295fe4c9f6733420ecc45ce531a6e49fd4e1ca6f6a0c7338172fb1f6600)
7. Lasna sees the Approval and re-sends the held gift · [`0x1f7cfc6c…968e`](https://lasna.reactscan.net/tx/0x1f7cfc6ce7eeb2a53cb5f631647aae10c7414fe0f9070c7be78aa38a832b968e)
8. the pledge pays the 2 USDC match, late, for the same gift · [`0xb2a902c1…1e14`](https://sepolia.basescan.org/tx/0xb2a902c1f120c8f4a1044a3c2dbe3ee9136277ba4f5de1dd3d54078c97ae1e14)

**The gas tank runs low: gifts wait on Lasna instead of being lost:**

1. a donor gives 1 USDC on Unichain · [`0x0b95284d…bd83`](https://unichain-sepolia.blockscout.com/tx/0x0b95284d2a828e64b8610165537c063b74dc62876885ec1a5733527ede33bd83)
2. Lasna forwards it to the pledge · [`0xbc986c4c…44de`](https://lasna.reactscan.net/tx/0xbc986c4c9c70daa2e13e9bf02544874b19014099f1b1b00c4eedc6f49ac444de)
3. the pledge matches it, then sees its 0.000005 ETH tank covers < 5 callbacks: GasLow · [`0x7880813a…9e65`](https://sepolia.basescan.org/tx/0x7880813af4c47d409320b06aeaeba6119ade58b88861aaadece5098a14c79e65)
4. a second gift of 1 USDC on Unichain · [`0xf152e4dd…26e7`](https://unichain-sepolia.blockscout.com/tx/0xf152e4dd6db2ba4554561559487d7346979b80676c5019e41261bf63c80b26e7)
5. Lasna holds it instead of sending a callback that could put the pledge in debt (GiftHeld) · [`0x58c0c430…fb9e`](https://lasna.reactscan.net/tx/0x58c0c430a886c32b1a06572a0be7d61a83838090fc951856b2a580bb560efb9e)
6. the matcher sends 0.001 ETH to the pledge: TankToppedUp · [`0x0bf69bd2…07c6`](https://sepolia.basescan.org/tx/0x0bf69bd23a9d03e0453b0ae3f59a234f3c6815a916a590f9d4c9ce80da9b07c6)
7. Lasna releases the held gift · [`0x06b01813…d6d7`](https://lasna.reactscan.net/tx/0x06b01813a850d5de444271e298d18d8f42faa24b746f3a69a851b2f25d6ad6d7)
8. the pledge pays the match · [`0x29a2ad95…d285`](https://sepolia.basescan.org/tx/0x29a2ad95ac5c672ab4ac9fbeeab61f79fa4d016456775ccb7555dbcaf6c9d285)

**A challenge grant unlocked by gifts on three chains:**

1. a donor gives 1 USDC on Unichain Sepolia · [`0xf80ff4b0…4f72`](https://unichain-sepolia.blockscout.com/tx/0xf80ff4b00a7a5b521ba052a2134ed87f111341bd38c961558775f04c04ee4f72)
2. a donor gives 1 USDC on Ethereum Sepolia · [`0x267f881a…e599`](https://sepolia.etherscan.io/tx/0x267f881a15f9a242470194498b598c9aae7710d469311569b5f757d3eadfe599)
3. a donor gives 1 USDC on Base Sepolia · [`0xe0e07ffa…4331`](https://sepolia.basescan.org/tx/0xe0e07ffaf84a6a03a35a029a52960f1ec6fec8c152941430044519a92cfc4331)
4. Lasna counts gift #1: raised 1 of 3 USDC · [`0x4df3ee33…efb1`](https://lasna.reactscan.net/tx/0x4df3ee339659716b4020b572ae56f7be1fa92fd70e26caf63507ce8f7501efb1)
5. Lasna counts gift #2: raised 2 of 3 USDC · [`0x03069e0c…0db6`](https://lasna.reactscan.net/tx/0x03069e0c80bb020e0f69328633555996fe567abf5d3710e66296d57ba8c20db6)
6. Lasna counts gift #3: raised 3 of 3 USDC · [`0xdd5a15c8…1677`](https://lasna.reactscan.net/tx/0xdd5a15c89284998e97958e220a4de2876066b565676df6b7f32206d01c8e1677)
7. challenge pays the 3 USDC grant (ChallengeUnlocked) · [`0x831c33cb…6cdd`](https://sepolia.basescan.org/tx/0x831c33cb91a8a8ccb503188a973408497a79b9f5fe0d7df5576f6e2b34766cdd)

**A missed deadline expires by itself** (Lasna Cron, nobody calls anything):

1. a sponsor offers 1 USDC if donors raise 100 USDC by 09:50 UTC (it won't be reached) · [`0x42b9a0bc…d0a6`](https://sepolia.basescan.org/tx/0x42b9a0bc1d95a4a0f51919a69dc20d96bc7b0b8bccc9905bec0efd5443d7d0a6)
2. Lasna's Cron emitter ticks (Cron10000, block 9,140,000, 13:23:26 UTC), past the deadline and its 1 h grace · [`0xf880a2c8…b599`](https://lasna.reactscan.net/tx/0xf880a2c88d52984fba31a84b7c60f2d50dadebd4a7234bb71cf4f3a18d4db599)
3. the challenge RC scans live challenges, finds this one overdue and requests expire(); activeCount 1 -> 0, so it unsubscribes from Cron · [`0x2d9766c9…b920`](https://lasna.reactscan.net/tx/0x2d9766c93a458c7884c38b462359e2bfdaca3529db3e8334cde3fce29192b920)
4. the challenge expires and refunds 0.000999 ETH of gas tank to the sponsor: ChallengeExpired · [`0xf8f793e2…cf86`](https://sepolia.basescan.org/tx/0xf8f793e27c59cbd541d11d11eb477aa9936695739f4350bc6fd4a49e42bfcf86)

**Checked on chain:** [`deployments/verification-report.md`](deployments/verification-report.md) — all 16 invariants hold over
every pledge and challenge (caps, fixed payee, one match per gift, no self-matching, owed gifts paid inside their
window, per-donor caps, and challenge goals **recounted from the origin chains** without trusting Lasna). Median gift → match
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
every push. Landing page performance: 97 (LCP 1.2 s). Every chip and outcome is written in words; colour only reinforces
it, and all motion stops under `prefers-reduced-motion`.

## Deployments (testnets)

| Contract                                          | Chain              | Address                                                                                          | Source                                                                                                         |
| ------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `TwofoldReactive` (matching)                      | Lasna 5318007      | [`0x155B…5DDF`](https://lasna.reactscan.net/address/0x155B215cB4d937757D136Eea25963F31702D5DDF)  | [Sourcify exact match](https://sourcify.dev/server/repo-ui/5318007/0x155B215cB4d937757D136Eea25963F31702D5DDF) |
| `TwofoldChallengeReactive`                        | Lasna 5318007      | [`0x79cD…7653`](https://lasna.reactscan.net/address/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653)  | [Sourcify exact match](https://sourcify.dev/server/repo-ui/5318007/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653) |
| `TwofoldFactory`                                  | Base Sepolia 84532 | [`0x79cD…7653`](https://sepolia.basescan.org/address/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653) | [Sourcify exact match](https://sourcify.dev/server/repo-ui/84532/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653)   |
| `TwofoldChallengeFactory`                         | Base Sepolia 84532 | [`0x9DB5…D51d`](https://sepolia.basescan.org/address/0x9DB5E92BAD762A5a4d33E10fAcdf0640c21AD51d) | [Sourcify exact match](https://sourcify.dev/server/repo-ui/84532/0x9DB5E92BAD762A5a4d33E10fAcdf0640c21AD51d)   |
| Sponsor A pledge (1:1, $5/gift, $20/month)        | Base Sepolia       | [`0xF9Fd…7Ac9`](https://sepolia.basescan.org/address/0xF9Fd14Ee8DBa7Ac7cDd9Df6815D2A29808eB7Ac9) | created by the factory                                                                                         |
| Sponsor B pledge (0.5:1, $3/gift, $4/donor/month) | Base Sepolia       | [`0xF37D…17e2`](https://sepolia.basescan.org/address/0xF37D9F4EE0b6D50e6f3dE68F83cdA7e4056917e2) | created by the factory                                                                                         |
| Challenge grant ($3 when donors raise $3)         | Base Sepolia       | [`0x5bf0…5C5B`](https://sepolia.basescan.org/address/0x5bf0E89F1F555366B8cCCC90e79BFBe3Ec8E5C5B) | created by the challenge factory                                                                               |

Addresses, every transaction and every recorded run are in [`deployments/testnet.json`](deployments/testnet.json) and, in order,
in [`PROOF.md`](PROOF.md). The pledge factory and the challenge reactive contract share an address
because the deployer's nonce happened to match on both chains; every filter also checks the chain ID.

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
cd contracts && forge build && forge test          # 320 tests (99.7% line coverage): unit, fuzz, invariant, e2e simulator, gas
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
