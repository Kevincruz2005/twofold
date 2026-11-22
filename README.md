# Twofold

**Promise to match every gift, and it keeps itself.**

> Draft README. It is finalised in task T-24 with real addresses, tx hashes, latency and demand-validation results.
> Until then, placeholders are marked `TBD`.

Twofold turns "I'll match every donation to this cause" into a pledge that runs by itself. Set the ratio and caps once.
Whenever anyone sends USDC to the cause on **Ethereum Sepolia, Base Sepolia or Unichain Sepolia**, a Reactive contract on
**Lasna** sees the transfer and calls your pledge on **Base Sepolia**. The pledge re-checks every rule and pays the match straight
from your wallet to the cause. Every match links to the gift that triggered it.

Built for the **Reactive Omni Buildathon, track "Set It and Forget It"** (Nov 5 – Dec 5, 2026).

## The problem

People who promise to match donations settle by hand: donors send screenshots, matchers tally transfers across chains and pay
days later, and donors can't see whether their gift was doubled. Matching raises giving when it's credible and visible
(Karlan & List, 2007: about 19% more revenue per solicitation, with no extra gain from ratios above 1:1). Manual matching is neither.

*Demand evidence:* TBD.

## How it works

1. **Pledge once.** Choose a cause (its address on each chain plus a payout address on Base), a ratio, a per-gift cap, a monthly cap,
   an optional lifetime cap or end date, and optionally a circle of donors. Approve a USDC allowance and add a small gas tank.
2. **Anyone gives.** Donors just send USDC to the cause on any watched chain. The cause integrates nothing.
3. **Reactive matches.** `TwofoldReactive` (Lasna) filters the `Transfer` and requests a callback; `TwofoldPledge` (Base Sepolia) re-checks
   caps, duplicates and self-matching, then pays `transferFrom(you → cause)`.
4. **Everyone sees it.** The pledge card shows each gift next to its twin match, with explorer links.

```
Eth Sepolia / Base Sepolia / Unichain Sepolia          Lasna                      Base Sepolia
USDC.Transfer(donor → cause) ───────────────►  TwofoldReactive ──callback──►  TwofoldPledge ──► USDC to cause
                                                      ▲                           │
                                                      └──── Matched / Skipped ────┘
```

## Why Reactive

- Watches the cause's address on three chains with no keeper, bot or indexer in the loop.
- Subscribes and unsubscribes dynamically as pledges start, fill up and close.
- Keeps a mirror in sync from the pledge's own events and USDC approvals, so it doesn't send callbacks that would be skipped.
- Bills callbacks to each pledge separately, so one pledge can't drain another's gas.

## Deployments (testnet)

| Contract | Chain | Address |
|---|---|---|
| TwofoldReactive | Lasna (5318007) | [`0xDccB846029eA0f7550f899275550a7637067FBbb`](https://lasna.reactscan.net/address/0xDccB846029eA0f7550f899275550a7637067FBbb) |
| TwofoldFactory | Base Sepolia (84532) | [`0xBEcF869e46B068F0c87BbA427E0f6094Bcf140a8`](https://sepolia.basescan.org/address/0xBEcF869e46B068F0c87BbA427E0f6094Bcf140a8) |
| Demo pledge (standing), Open Lantern Fund (testnet) | Base Sepolia | [`0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F`](https://sepolia.basescan.org/address/0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F) |

Every address and transaction is in [`deployments/testnet.json`](deployments/testnet.json) and [`PROOF.md`](PROOF.md).

## Proof: recorded runs

| Label | Origin chain | Gift tx | Lasna tx | Match tx | Latency |
|---|---|---|---|---|---|
| match-base | Base Sepolia | [`0xdc253997…e66b`](https://sepolia.basescan.org/tx/0xdc253997462e1b73f167c87c97045cb2aa8aab263adb2af21a6570f1a340e66b) | [`0x2054b71e…5a3d`](https://lasna.reactscan.net/tx/0x2054b71ed19ceaa1f5daa6c6f40572287afd425b263aaca0c32ec3bbc8105a3d) | [`0x6261dd27…b105`](https://sepolia.basescan.org/tx/0x6261dd274115ca5bbed422958a42bbace71f4449ba6312e75b90ba362348b105) | ~1 s |
| match-eth | Ethereum Sepolia | [`0x0568a08e…4f23`](https://sepolia.etherscan.io/tx/0x0568a08efb5231dd96ee954bc7e73018e0490c82ae54b5aa5fef0515dd654f23) | [`0x943afa40…1588`](https://lasna.reactscan.net/tx/0x943afa40cc515503bb397be2774ceb6a62f3f9b3d4612c445712f6a116c11588) | [`0x24a9a785…2de2`](https://sepolia.basescan.org/tx/0x24a9a78556bbd9d94b4013957c7a6e4a0b749fd58476ad6ed9c0f49ec78f2de2) | ~2 s |
| match-uni | Unichain Sepolia | [`0x081b2216…d44e`](https://unichain-sepolia.blockscout.com/tx/0x081b22169734a988dfc834d5d50755d6c35452d4c867fb685f8490cc2659d44e) | [`0xcd09699f…3bea`](https://lasna.reactscan.net/tx/0xcd09699f26e3195d797bd202b219f56c084d79e8db4eb10c9692f382a5d93bea) | [`0x87a1d96c…f6ee`](https://sepolia.basescan.org/tx/0x87a1d96cef7711c6804942ba46571d5e794afd7ab08a97f41a7d05b69a12f6ee) | ~1 s |

**Median gift → match latency: 1 s** (min 1 s, max 3 s) over every recorded match, measured from block timestamps by `scripts/verify.ts`.
Failure paths (dust, clipping, revoked allowance and auto-resume, pause, exhaustion and unsubscribe, two pledges on one cause) are in [`PROOF.md`](PROOF.md).

Full report: [`deployments/verification-report.md`](deployments/verification-report.md), generated by `scripts/verify.ts`: all ten invariants hold
over every live match, with each origin log proven on its chain.

## Safety and threat model

What the contracts guarantee (enforced in `TwofoldPledge.matchGift`, checked by fuzz/invariant tests and on chain by `scripts/verify.ts`):

- Funds stay in the matcher's wallet until a match, and a match can only go to the pledge's payout cause, which is fixed at creation.
- Every match is within the per-gift cap, the ratio, the monthly cap and the lifetime cap.
- Each gift (chain, tx, log index) is matched at most once, and the gift must have gone to the pledge's cause on that chain.
- Gifts from any matcher, any pledge, mints and the cause itself are never matched, so pledges can't loop on each other's payouts.
- Only the Reactive callback proxy, carrying this project's reactive contract as the sender, can trigger a match.
- A failed USDC transfer or a short allowance is a recorded skip, never a revert; the pledge never holds USDC.

What you have to trust, and how far the damage could go:

| Party | Can | Bound |
|---|---|---|
| Reactive Network | Report origin logs and deliver callbacks; bill the pledge's gas tank through `pay()` | A false or reorged gift (Reactive treats observed logs as final) can cause at most one capped match, to the cause the matcher chose. Billing is limited to the tank, which the matcher funds and gets back on `close()` |
| Factory owner | Register official USDC for a chain, once per chain | Can't change an existing registration or any pledge. A token registered for a new chain only matters to pledges that choose to watch it; the app offers the three testnets only |
| Reactive contract owner | Set the factory once; tune the callback gas limit (≥ 100k) | No path to any funds |
| Anyone | Send dust to a watched cause | Costs the reactive contract ~0.02 REACT per gift (no callback below the minimum gift, so no ETH from the pledge). `scripts/status.ts` watches the reserves |
| Matcher | Pause, edit caps, revoke the allowance, close | Their own promise; donors see every change on the card |

Known limits: a gift that arrives while a pledge owes gas (empty tank) is not delivered and not retried, so the dashboard and `status.ts`
warn from 10 callbacks of gas left. Skipped gifts are never matched later.

Review (T-21): Slither on the production contracts reports no high-impact issues; the remaining notes are by design (time-based periods,
bounded loops calling the fixed system contract, rounding to whole periods). The live reactive contract predates a later ordering-only refactor
that makes its subscription calls follow every state write; nothing else differs.

## Limitations

USDC only · native ETH gifts aren't seen (they emit no log) · skipped gifts aren't retried · testnet only.

## Run locally

```bash
pnpm install
cd contracts && forge build && forge test
pnpm --filter app dev

# operate and check the live deployment (keys in .env, never committed)
pnpm tsx scripts/donate.ts --chain unichainSepolia --amount 2 --wait   # give, then wait for the twin
pnpm tsx scripts/record-run.ts --gift unichainSepolia:0x…              # record any gift's twin and latency
pnpm tsx scripts/status.ts                                             # reserves, gas tanks, debts, allowances
pnpm tsx scripts/verify.ts --out deployments/verification-report.md    # check I-1…I-10 on chain
```

## Built during the event

Milestone tags: `m1-loop`, `m2-multichain`, `m3-app`, `m4-hardened`, `v1.0.0`. Developed with AI assistance (Claude Code); commits carry its co-author trailer.
