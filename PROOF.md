# Proof of work on testnets

Every contract address and transaction behind Twofold's live runs, newest section last.
The same data in machine-readable form is in [`deployments/testnet.json`](deployments/testnet.json).

Explorers: Base Sepolia `https://sepolia.basescan.org`, Lasna `https://lasna.reactscan.net`, Ethereum Sepolia `https://sepolia.etherscan.io`.

---

## T-01 · Hello loop (Base Sepolia → Lasna → Base Sepolia), 2026-11-22

A `Ping(42)` on Base Sepolia was seen by a reactive contract on Lasna, which requested two callbacks back to Base Sepolia.
The callback contract was deployed **by a factory** and funded **only with ETH** (no proxy deposit).

### Contracts

| Contract | Chain | Address | Deploy tx |
|---|---|---|---|
| `PingEmitter` | Base Sepolia | [`0xCba462b56766d10D481A952c339694cbCfd8B974`](https://sepolia.basescan.org/address/0xCba462b56766d10D481A952c339694cbCfd8B974) | [`0x46d18a1d…61c7`](https://sepolia.basescan.org/tx/0x46d18a1d32285dc166b2e36e4d5ec15440556bb0b95b11f137c4bbe3fe6f61c7) |
| `HelloCallbackFactory` | Base Sepolia | [`0x2039611341578453485b90f5A838d904e9b9fddf`](https://sepolia.basescan.org/address/0x2039611341578453485b90f5A838d904e9b9fddf) | [`0x8ec15403…5d9d`](https://sepolia.basescan.org/tx/0x8ec1540328d37c448622655039f0302f8028c49a02f9ac2ffdac2bbf81b75d9d) |
| `HelloReactive` | Lasna | [`0xCba462b56766d10D481A952c339694cbCfd8B974`](https://lasna.reactscan.net/address/0xCba462b56766d10D481A952c339694cbCfd8B974) | [`0xb078d0d0…e912`](https://lasna.reactscan.net/tx/0xb078d0d0527cb8564daa876827929ab3d1e83799d3da0ea40abd8cdd1573e912) |
| `HelloCallback` (via factory, 0.001 ETH tank) | Base Sepolia | [`0x8001a21b1e637874711014326B8936Dbc2D75Cb6`](https://sepolia.basescan.org/address/0x8001a21b1e637874711014326B8936Dbc2D75Cb6) | [`0x0bae8472…b985`](https://sepolia.basescan.org/tx/0x0bae84721b1e3922e314c3d526f5209973f9f82141bd2a2ada959b0b84eeb985) |

`PingEmitter` and `HelloReactive` share an address because each was the deployer's first transaction on its chain.
Every filter also checks the chain ID.

### Setup transactions

| Step | Chain | Tx |
|---|---|---|
| Sepolia ETH → Lasna faucet (0.03 ETH → lREACT) | Ethereum Sepolia | [`0x233e71a3…ed5e`](https://sepolia.etherscan.io/tx/0x233e71a39d4aae7f123631bb1c3b58af01c8aeca56f5214eedca8724adc5ed5e) |
| `SYSTEM.depositTo(rc)`, 1 lREACT | Lasna | [`0xb08e0e42…c0f1`](https://lasna.reactscan.net/tx/0xb08e0e429dc15bebf9dbcd7ce04ceb9994a7230c0ca6a01d8a92bbf2c994c0f1) |
| `rc.setTarget(emitter, callback)`: owner tx that subscribes | Lasna | [`0xbab77aa4…69f3`](https://lasna.reactscan.net/tx/0xbab77aa41de2bd17d93a83e64011e64d155dd4ded621c2da267e86d4744a69f3) |

### The loop

| # | What | Chain | Tx | Block time (unix) |
|---|---|---|---|---|
| 1 | `PingEmitter.ping(42)` | Base Sepolia | [`0x3c24f06e…2dcc`](https://sepolia.basescan.org/tx/0x3c24f06edc69cd242a58daf2b817a2cffcadcc23e8de8e09c6c69a68e24e2dcc) | 1795312163 |
| 2 | `HelloReactive.react` → `PingSeen` + 2 × `requestCallbackV_1_0` | Lasna | [`0x1c60d1be…d23c`](https://lasna.reactscan.net/tx/0x1c60d1bed4ce944734b9e18f2374b5fda88d427a9af85caf7558cca414e3d23c) | 1795312162 |
| 3 | `HelloCallback.probe` (via proxy) → `Probe(rc, true)` | Base Sepolia | [`0x7254e237…7ae6`](https://sepolia.basescan.org/tx/0x7254e23760033c127fb0027c6b8ebabba2bc4465e05ac74d95ed7ad2e7087ae6) | 1795312164 |
| 4 | `HelloCallback.pong` (via proxy, `onlyCallbackSender`) → `Pong(rc, 42, …)` | Base Sepolia | [`0x0fe11f54…b526`](https://sepolia.basescan.org/tx/0x0fe11f54a0613ebf6efe1c67fb963f1732fe4a77d1333c927a43a7d36644b526) | 1795312165 |

### What it proved

- **Injected callback address = the reactive contract's address** (`0xCba4…B974`), so `onlyCallbackSender(rvm_)` with `callbackSender = rc` works.
- **Factory-deployed callbacks work:** the `AbstractCallback` constructor ran under `new` from another contract.
- **An ETH balance alone pays for callbacks:** with zero proxy reserves, the two callbacks were billed 0.000001569513 ETH from the contract's own balance via `pay()`. Proxy debt stayed 0.
- **Subscribing from an owner transaction works** (`setTarget`), not only from the constructor or `react()`.
- **`LogRecord` fields:** `opCode = 1` for a one-topic log (opCode is the topic count). `txHash` equals the origin tx hash as `uint256`, and `logIndex` (1) and `blockNumber` match the origin receipt.
- **Lasna txs can be found over plain RPC:** `eth_getLogs` on the RC address returns the `react` transaction.
- **Latency:** about 2 s from the origin block to the second callback. Lasna's block timestamp was 1 s *before* the origin block's, so don't measure latency from Lasna timestamps.
- **Costs:** `react` used 113,746 gas at 100 gwei, and RC reserves fell by 0.0164184 lREACT. The callbacks used 92,872 and 117,126 gas.

---

## T-09 · First live match (Base Sepolia → Lasna → Base Sepolia), 2026-11-22 · tag `m1-loop`

### Contracts

| Contract | Chain | Address | Deploy tx |
|---|---|---|---|
| `TwofoldReactive` | Lasna | [`0xDccB846029eA0f7550f899275550a7637067FBbb`](https://lasna.reactscan.net/address/0xDccB846029eA0f7550f899275550a7637067FBbb) | [`0x65b564f5…a058`](https://lasna.reactscan.net/tx/0x65b564f5698243784dea6e94a4599dcc88d2e8da7521305064388937bdd6a058) |
| `TwofoldFactory` | Base Sepolia | [`0xBEcF869e46B068F0c87BbA427E0f6094Bcf140a8`](https://sepolia.basescan.org/address/0xBEcF869e46B068F0c87BbA427E0f6094Bcf140a8) | [`0xe3eb0b92…c3bf`](https://sepolia.basescan.org/tx/0xe3eb0b926e7591177b968f8b9fa567ef63e8a403a70096a89693106c5a8dc3bf) |
| `TwofoldPledge` (demo standing pledge) | Base Sepolia | [`0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F`](https://sepolia.basescan.org/address/0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F) | [`0xd17713bb…cd27`](https://sepolia.basescan.org/tx/0xd17713bb998d3a32c6041e8d2676b3fbe6a913b6f57965dc30727566ec97cd27) |

Demo cause: **Open Lantern Fund (testnet)**, a fictional cause at `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` on all three chains.
Rules: matches 1:1, up to $5 per gift and $20 a month, gifts of at least $1, on Ethereum, Base and Unichain (testnets).

### Setup

| Step | Chain | Tx |
|---|---|---|
| `SYSTEM.depositTo(rc)`, 1 lREACT | Lasna | [`0x12f78853…b81f`](https://lasna.reactscan.net/tx/0x12f788536ddeff087d9a95041012386673d8eb3dae7aad0c5a9d12d87c32b81f) |
| `registerUsdc` Ethereum Sepolia / Base Sepolia / Unichain Sepolia | Base Sepolia | [`0xa978d9da…d140`](https://sepolia.basescan.org/tx/0xa978d9dada2ac86780754c26d36d15169e732690828ebd78daf0da2a776cd140) · [`0xabe8ef76…6d78`](https://sepolia.basescan.org/tx/0xabe8ef76687d3eca336771d74264751be3076623aafec581b0093f1d88516d78) · [`0x291776c8…1ab2`](https://sepolia.basescan.org/tx/0x291776c87a401e8b726cf22d4dfe58a08e4a4812af0b28a63089e32e8a7b1ab2) |
| `rc.setFactory(factory)`: subscribes to `PledgeCreated` | Lasna | [`0x58f3321d…d3ec`](https://lasna.reactscan.net/tx/0x58f3321d6722aecbd90c5e95e8576e48e60ec2f0e4dbd4d8ed94c11c7083d3ec) |
| Matcher creates the pledge (0.002 ETH gas tank) | Base Sepolia | [`0xd17713bb…cd27`](https://sepolia.basescan.org/tx/0xd17713bb998d3a32c6041e8d2676b3fbe6a913b6f57965dc30727566ec97cd27) |
| Matcher approves 20 USDC to the pledge | Base Sepolia | [`0x3a53f09e…971c`](https://sepolia.basescan.org/tx/0x3a53f09ef4e765cca9a2f4f01d6bb4b344c41ab1d0f6ea8c9ac2e24937c6971c) |
| RC mirrors the pledge and subscribes to its 3 causes, its events and the matcher's approvals (`PledgeMirrored`, 534,115 gas) | Lasna | [`0x65a8b325…5463`](https://lasna.reactscan.net/tx/0x65a8b32597a3b192373ae40552f8ebdf2b137b82a52371d9f35ad08b07945463) |

### The loop (`runs[]` label `match-base`)

| # | What | Chain | Tx | Block time |
|---|---|---|---|---|
| 1 | Donor sends 2 USDC to the cause | Base Sepolia | [`0xdc253997…e66b`](https://sepolia.basescan.org/tx/0xdc253997462e1b73f167c87c97045cb2aa8aab263adb2af21a6570f1a340e66b) | 1795316249 |
| 2 | `react` → `GiftForwarded` + `requestCallbackV_1_0` (131,748 gas) | Lasna | [`0x2054b71e…5a3d`](https://lasna.reactscan.net/tx/0x2054b71ed19ceaa1f5daa6c6f40572287afd425b263aaca0c32ec3bbc8105a3d) | 1795316248 |
| 3 | `matchGift` → `transferFrom(matcher → cause)` 2 USDC + `Matched` (238,892 gas) | Base Sepolia | [`0x6261dd27…b105`](https://sepolia.basescan.org/tx/0x6261dd274115ca5bbed422958a42bbace71f4449ba6312e75b90ba362348b105) | 1795316250 |

**Gift → match latency: about 1 second.**
**The match payout was not re-matched.** The payout is itself `Transfer(matcher → cause)` on a watched cause, yet there is exactly one `GiftForwarded` and `matchCount` stayed at 1.
The mirror reconciled from `Matched` (outstanding 0, total 2 USDC). The callback was paid from the pledge's ETH tank, and proxy debt stayed 0.

---

## T-10 · Gifts on Ethereum Sepolia and Unichain Sepolia, 2026-11-22

Same demo pledge and cause as T-09. Each gift was sent with `pnpm tsx scripts/donate.ts --chain <chain> --amount 2 --wait`.

| Label | Gift (origin) | `react` → `GiftForwarded` (Lasna) | `Matched` (Base Sepolia) | Latency |
|---|---|---|---|---|
| `match-eth` | Ethereum Sepolia [`0x0568a08e…4f23`](https://sepolia.etherscan.io/tx/0x0568a08efb5231dd96ee954bc7e73018e0490c82ae54b5aa5fef0515dd654f23) · 2 USDC | [`0x943afa40…1588`](https://lasna.reactscan.net/tx/0x943afa40cc515503bb397be2774ceb6a62f3f9b3d4612c445712f6a116c11588) | [`0x24a9a785…2de2`](https://sepolia.basescan.org/tx/0x24a9a78556bbd9d94b4013957c7a6e4a0b749fd58476ad6ed9c0f49ec78f2de2) · 2 USDC | ~2 s |
| `match-uni` | Unichain Sepolia [`0x081b2216…d44e`](https://unichain-sepolia.blockscout.com/tx/0x081b22169734a988dfc834d5d50755d6c35452d4c867fb685f8490cc2659d44e) · 2 USDC | [`0xcd09699f…3bea`](https://lasna.reactscan.net/tx/0xcd09699f26e3195d797bd202b219f56c084d79e8db4eb10c9692f382a5d93bea) | [`0x87a1d96c…f6ee`](https://sepolia.basescan.org/tx/0x87a1d96cef7711c6804942ba46571d5e794afd7ab08a97f41a7d05b69a12f6ee) · 2 USDC | ~1 s |

With T-09's `match-base`, **gifts on all three origin chains have been matched on Base Sepolia**.
Latency is measured from the gift's block to the `Matched` block. Lasna's block timestamps can be a second behind the origin's.


---

## T-11 · Live failure paths, 2026-11-22 · tag `m2-multichain`

Demo pledge `0xC838…d23F` unless noted. Campaign pledge [`0x0d199F86…cC25`](https://sepolia.basescan.org/address/0x0d199F86a8dB61cEFfF5cFa245A1D0e8861ceC25):
3 USDC total cap, Unichain only, fictional cause **Harbor Seed Collective (testnet)** `0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985`.
Second pledge on the demo cause, from another matcher: [`0xd330f03b…d9FF`](https://sepolia.basescan.org/address/0xd330f03bA95E178b5D0c1B7C3e85DF4926B0d9FF).

| Label | Gift | Lasna `GiftForwarded` | Base Sepolia result |
|---|---|---|---|
| `dust-ignored` | Base Sepolia [`0xec5ee6ae…e484`](https://sepolia.basescan.org/tx/0xec5ee6aea4110079dccdcba0dc7367d620af1de9aaa3aff676b36c2330fbe484) · 0.5 USDC | none | no callback |
| `clip-per-gift` | Unichain Sepolia [`0xedfe0ffb…0f91`](https://unichain-sepolia.blockscout.com/tx/0xedfe0ffbbb0a0a3e8f0c9efe4008fbded4f5756fbe8618ae223500a4a43b0f91) · 8 USDC | [`0x5da83131…77be`](https://lasna.reactscan.net/tx/0x5da8313128c89cda237c8ff5dcf2d1261de99f11a7708119bf788eef252277be) | Matched 5 [`0x8c1d715a…aff4`](https://sepolia.basescan.org/tx/0x8c1d715aa456e376a6df26e5fb14455dadb44772a9f3202316ba42966548aff4) |
| `allowance-revoked` | Ethereum Sepolia [`0x85c0c348…b385`](https://sepolia.etherscan.io/tx/0x85c0c348c948b6e8a4a0d70c485b88124308b12e099c8035dced1daece18b385) · 2 USDC | [`0x3b5c3d32…9756`](https://lasna.reactscan.net/tx/0x3b5c3d323021c0cff74676516b5a12362f85bce7c3fbeb2fe036c5ddccfa9756) | MatchSkipped InsufficientAllowance [`0xef8789c4…8825`](https://sepolia.basescan.org/tx/0xef8789c4cb34014d1b6a84b79cdfe0cc58ed4cab45173ebc04ef33730c5e8825) (setup [`0x482326ba…0342`](https://sepolia.basescan.org/tx/0x482326ba06f447f48d398d82b479cf3df8621c989ad856b0d44f73388b5b0342)) |
| `needs-funds-no-callback` | Unichain Sepolia [`0x70092df7…d2cd`](https://unichain-sepolia.blockscout.com/tx/0x70092df79841b9e0c5ce851648b62211119877036da4c8bb4af804318017d2cd) · 2 USDC | none | no callback |
| `reapproved-auto-resume` | Base Sepolia [`0xc4826bf4…6d2e`](https://sepolia.basescan.org/tx/0xc4826bf4a1f541f3ac7c05bd65a4c9e087a8234a01cfc82a6e57743ab7ac6d2e) · 2 USDC | [`0xf394dfaa…ed22`](https://lasna.reactscan.net/tx/0xf394dfaa6358e4a33731da36714b8ad8e01f2e04e389e64a53af1b145a84ed22) | Matched 2 [`0x6710676a…829f`](https://sepolia.basescan.org/tx/0x6710676a7039924a36d236d71036725f690de884423b54694aafd6fdf539829f) (setup [`0x7dd9c3db…3db0`](https://sepolia.basescan.org/tx/0x7dd9c3db5e0c40317daff51f586665d994001318b2cd726875f2e5bddeae3db0)) |
| `paused-no-callback` | Ethereum Sepolia [`0x61086ad3…8bc5`](https://sepolia.etherscan.io/tx/0x61086ad318beb7cc65d5db2b7e44fa815f60c23853ff497e099318720fb28bc5) · 2 USDC | none | no callback (setup [`0xe4e0be63…b021`](https://sepolia.basescan.org/tx/0xe4e0be6364ea09c3f78f3ee0e06b342f3aa5c423cdd7d6c4279cce9e180bb021)) |
| `resumed-matched` | Ethereum Sepolia [`0x3a9ec333…6902`](https://sepolia.etherscan.io/tx/0x3a9ec333898ddbd1187dddc57a4b34a2aa42eed5416abcdd1c219a8f89d06902) · 2 USDC | [`0x7a46436b…be08`](https://lasna.reactscan.net/tx/0x7a46436b16612579b6c609396057c6f3b3de3a18d3272bddd52831d79a40be08) | Matched 2 [`0xe61b051a…ce8a`](https://sepolia.basescan.org/tx/0xe61b051a043e700d522cace66b06927827a2ab7507e585b210d3dfb13746ce8a) (setup [`0x52cf66cb…a8fd`](https://sepolia.basescan.org/tx/0x52cf66cb64881693844f0b431660078d890b0bc899fa818ce20bfc176bb6a8fd)) |
| `campaign-match` | Unichain Sepolia [`0xe407d384…7cf4`](https://unichain-sepolia.blockscout.com/tx/0xe407d384291e8894af85f58a246c20c12bc59049fa30c737d73cf54fe3677cf4) · 2 USDC | [`0x1854c752…abb2`](https://lasna.reactscan.net/tx/0x1854c752ae3aa40fac5586f6a2458d07ee885abece58f035605b7e865fd5abb2) | Matched 2 [`0xb85aa47a…21cf`](https://sepolia.basescan.org/tx/0xb85aa47a7867f11f619e2a48a4c3c267caabb1edcf96784e1d25264fff5121cf) |
| `campaign-clip-and-exhaust` | Unichain Sepolia [`0x2689a362…5f80`](https://unichain-sepolia.blockscout.com/tx/0x2689a362014918759bc44a33c16542ea2e480076421f424ce68a2c35f3b05f80) · 2 USDC | [`0x0ea91230…4f6e`](https://lasna.reactscan.net/tx/0x0ea912300d234aafe334a4a7bef70910d3be8b4af94e0bb17c19edbaa6c04f6e) | Matched 1 [`0x3def954d…6d7a`](https://sepolia.basescan.org/tx/0x3def954d76429ae6256bc421882297e072a9b194ff9e943a3368db0da56d6d7a) · `Exhausted` → unsubscribe on Lasna [`0xcd06c2d7…f8e6`](https://lasna.reactscan.net/tx/0xcd06c2d7eb089c84dc5238b800c714c6043487426b52c75611ce52691484f8e6) |
| `after-exhaustion-ignored` | Unichain Sepolia [`0x08870753…406f`](https://unichain-sepolia.blockscout.com/tx/0x08870753fba4523d996130d3bbfcd4d87bc307c37c39bfdbf6a5dc268c8c406f) · 1 USDC | none | no callback |
| `two-pledges-one-cause` | Ethereum Sepolia [`0x488e633f…a28b`](https://sepolia.etherscan.io/tx/0x488e633fd118d9fe6c24f3214d08ca3a66594ee852094c83bdb8da16c721a28b) · 2 USDC | [`0x048dc518…276a`](https://lasna.reactscan.net/tx/0x048dc518e5ea6f3c162e643fb2d1dd5030c07144acfcb0c161ad661775e7276a) | Matched 2 [`0xbf6394e1…fb65`](https://sepolia.basescan.org/tx/0xbf6394e1628c3b312bec3bea2d261bd1bf156f8d7191f916fcfa3d042a2cfb65) + Matched 2 [`0x0c941b17…c3b4`](https://sepolia.basescan.org/tx/0x0c941b17a9392a14c14de7f338ebb1876286bbc25bf98be80621cd4f8dc5c3b4) |

What each shows:
- **Dust** (`dust-ignored`): a 0.5 USDC gift, below the $1 minimum, produced no callback, so no gas was spent on the pledge.
- **Clipping** (`clip-per-gift`): an 8 USDC gift was matched with exactly the $5 per-gift cap.
- **Funds** (`allowance-revoked` → `needs-funds-no-callback` → `reapproved-auto-resume`): with the allowance at 0 the gift was skipped as
  `InsufficientAllowance`. The next gift produced no callback at all. A plain USDC `approve` resumed matching with no transaction to the pledge (FR-09).
- **Pause** (`paused-no-callback` → `resumed-matched`): no callback while paused; the next gift after `resume` was matched.
- **Exhaustion** (`campaign-*`): 2 then 1 (clipped to the remaining total), then `Exhausted`. The `react` that handled it removed the cause's Transfer
  subscription (system unsubscribe event `0x15fca4b8`, `subRefs = 0`), and a later gift produced nothing.
- **Two pledges, one cause** (`two-pledges-one-cause`): one `react` forwarded the gift to both pledges, both matched 2 USDC under the same origin key,
  and neither payout was re-matched by the other pledge.

---

## T-20 · Callback gas limit, and gas-tank exhaustion and recovery, 2026-11-22

**Gas limit.** `matchGift` measured cold, as the proxy calls it (`contracts/test/gas/MatchGiftGas.t.sol`): skip 72k, later match 141k,
first match 209k, worst case 217k (the pledge's first match, after a funds skip, in a new period, exhausting the total cap). The live first match
was a 239k-gas callback tx, so the worst callback is ~247k as a transaction. `callbackGasLimit` is now **400k** (~1.5×), set on the live
reactive contract in [`0xbcf13c7b…7c3b`](https://lasna.reactscan.net/tx/0xbcf13c7b36d895a9095dafb59f48cade3f5f401f33dca037e14b32c150fd7c3b).

**Exhaustion and recovery.** Pledge [`0x53aCe81C…F39c`](https://sepolia.basescan.org/address/0x53aCe81C3AFaA4f0b5c78CABf8ED6dc900E4F39c)
was created with an **empty gas tank** (Base Sepolia only, fictional Harbor Seed Collective).

| Step | Tx | What happened |
|---|---|---|
| Gift 1, 1.5 USDC (Base Sepolia) | [`0x4fb4bed6…d440`](https://sepolia.basescan.org/tx/0x4fb4bed694d57f655052cb94f999fb1cae867a5f847925cf9371e9065ef1d440) → Lasna [`0xb426fc34…e2e5`](https://lasna.reactscan.net/tx/0xb426fc346d04492196bbe46e8fe07d102f6c38e0ef6657886024d806d239e2e5) → [`0xfa23bdb9…cec6`](https://sepolia.basescan.org/tx/0xfa23bdb95593795531dff91f8ee558737523e09061fbc1549c7d5c3a5143cec6) | Matched 1.5. The tank couldn't pay, so the proxy recorded **debt of 1.657e12 wei** |
| Gift 2, 1.5 USDC | [`0xc235287c…aafa`](https://sepolia.basescan.org/tx/0xc235287ca118191b03d7f984b13dda44d6e04e9f00d878fd8d4dab1d02aaaafa) → Lasna [`0x6adfccfb…71a2`](https://lasna.reactscan.net/tx/0x6adfccfbde74dbf38954ad300d9c1a64ce1fa609096d9c8b791d4ee6aeb471a2) | Forwarded, but **not delivered** while the pledge was in debt. `status.ts` flagged the debt and the empty tank |
| Top up 0.0005 ETH | [`0x01dcb80d…2b47`](https://sepolia.basescan.org/tx/0x01dcb80db2102b1e64401c2677629fe156996391ab69113f1b7ff2797ed12b47) | Plain transfer to the pledge |
| `coverDebt()` | [`0x570ac14a…87f5`](https://sepolia.basescan.org/tx/0x570ac14a2d83862c36def4880aafcd0d6feddd5306c8d9151d477870282487f5) | Debt back to 0 |
| `refresh()` | [`0xccbeb00b…6cc5`](https://sepolia.basescan.org/tx/0xccbeb00bb4461e6251d185816fb2f4f97b6f317465f187d569d483216bbd6cc5) | Resets the mirror's reservations (ADR-020) |
| Gift 3, 1.5 USDC | [`0xb4ff5331…2d2e`](https://sepolia.basescan.org/tx/0xb4ff533172bdb1fc933e02321918d51c341a1e7395b796ee15bc50ad882b2d2e) → Lasna [`0x312184ef…7b7e`](https://lasna.reactscan.net/tx/0x312184ef8816167b16d04b7c5d27d650629efae35e82a45f1f0bf02b4ae07b7e) → [`0xb14d4b1b…26b1`](https://sepolia.basescan.org/tx/0xb14d4b1bb789b0be1d82fb416e19ce80853f2f2ccb21926d1bfb3749128126b1) | **Matched 1.5** about 2 s after the gift: matching resumed |

---

## T-22 · Demo seeding and circle mode, 2026-11-22

`pnpm tsx scripts/seed-demo.ts --run --fund --circle` refuelled the reactive contract (deposit
[`0xc5ddf972…4b91`](https://lasna.reactscan.net/tx/0xc5ddf9725b28a45043e904b3df69b05bd5860626fd30d4f70c6d520730504b91), reserves 4 lREACT),
returned the USDC that the fictional cause wallets had collected to the donor and matcher, and created the circle pledge
[`0xD215549E…f4eb`](https://sepolia.basescan.org/address/0xD215549E328c6584AF1Da4e83Cd2bE6Fd548f4eb) for the fictional
**Lighthouse Reading Club (testnet)** (`0xc41173c36258bF06aAD5CBbaB55fBc33da8c0481`) with one donor in its circle.

| Label | Gift (Unichain Sepolia) | Lasna | Base Sepolia |
|---|---|---|---|
| `circle-member-matched` | [`0xd05c9645…1d2c`](https://unichain-sepolia.blockscout.com/tx/0xd05c96454b5c8070021ae19e22f13071442257359405d3ac9880591a94c41d2c) · 2 USDC from the circle member | [`0x25a44d07…877d`](https://lasna.reactscan.net/tx/0x25a44d070e978de51824b0b6f7da7eb6c9da06d87864d432b694cdc463b0877d) | Matched 2 [`0x53d4bf46…b39f`](https://sepolia.basescan.org/tx/0x53d4bf46abee1c7f8e89a6c953fc49a8f2f907ea9def82b60d8db7edfb31b39f), ~1 s |
| `circle-non-member-ignored` | [`0x6b2963f0…3997`](https://unichain-sepolia.blockscout.com/tx/0x6b2963f094a9dd68809306988faddc5ca4ff90d32329cdd32bb41907ce503997) · 2 USDC from someone outside the circle | none | no callback |

A direct call to `matchGift` from an ordinary wallet reverts with `NotAuthorized(caller, 0x476F…3585)` (the callback proxy).

---

## v2 · Owed gifts, held gifts, per-donor caps and challenge grants, 2026-11-24

Redeployed after the v2 upgrade (ADR-022…024). v1 stays verifiable under `previous` in `deployments/testnet.json` and in the
sections above. All four contracts are an exact match on Sourcify.

### Contracts

| Contract | Chain | Address | Deploy tx |
|---|---|---|---|
| `TwofoldReactive` | Lasna | [`0x155B215cB4d937757D136Eea25963F31702D5DDF`](https://lasna.reactscan.net/address/0x155B215cB4d937757D136Eea25963F31702D5DDF) | [`0x0f84a0fc…3236`](https://lasna.reactscan.net/tx/0x0f84a0fc9ffc3e5aad471d37d2704570c1f62cf4f574f4b1ebd330fb15613236) |
| `TwofoldChallengeReactive` | Lasna | [`0x79cDba7b821Fcbdf35B7815E9bFe48507D757653`](https://lasna.reactscan.net/address/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653) | [`0xef70cc1d…96e2`](https://lasna.reactscan.net/tx/0xef70cc1d2cb92878af0201cc86e98b8acf1b35789f69c1c6231cf8fbff8e96e2) |
| `TwofoldFactory` | Base Sepolia | [`0x79cDba7b821Fcbdf35B7815E9bFe48507D757653`](https://sepolia.basescan.org/address/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653) | [`0xd97514d6…f9c5`](https://sepolia.basescan.org/tx/0xd97514d63c22b2ae19d33a52efcdb14c6c6b8027e4afabdee198e77df259f9c5) |
| `TwofoldChallengeFactory` | Base Sepolia | [`0x9DB5E92BAD762A5a4d33E10fAcdf0640c21AD51d`](https://sepolia.basescan.org/address/0x9DB5E92BAD762A5a4d33E10fAcdf0640c21AD51d) | [`0x6f49e2f0…406e`](https://sepolia.basescan.org/tx/0x6f49e2f01a20755b2fbe81b668cd6005f96f32941d1f26983d842899e7eb406e) |

Setup: `setFactory` [`0xf3ecd192…1ba3`](https://lasna.reactscan.net/tx/0xf3ecd192acc02b8674d23d99d87e00ee2b1973a7fb9c40654727fd63e1231ba3), `setFactories` [`0xd2ba69ec…423f`](https://lasna.reactscan.net/tx/0xd2ba69ec05e9f9a590768cfa84132f7160481fd966d160c7b6bf4d11b117423f), `setChallengeFactory` [`0x4c12d1e8…0ac9`](https://sepolia.basescan.org/tx/0x4c12d1e8d7c9eee3c5dbabb3e701eddc283f5018a4d39201b027122be8c30ac9), reserves `depositTo` [`0x39e47fc7…6ed1`](https://lasna.reactscan.net/tx/0x39e47fc7c200175bf3b3918f5668a002308fa72d1ed2c53acc44caceef846ed1) (10 lREACT) and [`0xc3d23a8b…20dc`](https://lasna.reactscan.net/tx/0xc3d23a8bc31cc13fcad775e2d52ffe41baf18eafb93716126b1a24f40c5920dc) (8 lREACT).

### Runs

Each run lists every transaction in causal order; the app's `/tour` shows the same.

**One gift, two sponsors (Unichain)** (`v2-two-sponsors-unichain`)

1. gift 2 USDC on Unichain Sepolia · [`0x6788fa56…eb64`](https://unichain-sepolia.blockscout.com/tx/0x6788fa5660e5d6fbcd73417b18b6385bf2ca29bfdbd58c8897f0042c72f5eb64)
2. Lasna · [`0x46c6fda2…fadf`](https://lasna.reactscan.net/tx/0x46c6fda266e581741f64bb3f6084005548183754e59127a1c0b369ffa9ccfadf)
3. Matched 2 USDC · [`0x9756c06d…a9c6`](https://sepolia.basescan.org/tx/0x9756c06d30c6d2063eb4d39c45932b0830e22b0ec356ce093f75e7f57e29a9c6)
4. Matched 1 USDC · [`0x01d35e05…8304`](https://sepolia.basescan.org/tx/0x01d35e05710097c7f7b79da15bb422b3477583418ab1fd8dd1474de1dbe38304)

Gift → match: 2 s.

**One gift, two sponsors (Ethereum)** (`v2-two-sponsors-sepolia`)

1. gift 2 USDC on Ethereum Sepolia · [`0xa1505bf8…60a7`](https://sepolia.etherscan.io/tx/0xa1505bf8d8706995c3c61860029b56ce0b384a4345a1e7601e42e9c5f48360a7)
2. Lasna · [`0x4cd09890…cae2`](https://lasna.reactscan.net/tx/0x4cd0989011b907fee36578b37b502e52861a8d188282e5c9159ddd300fd1cae2)
3. Matched 2 USDC · [`0x6fd5471b…2faa`](https://sepolia.basescan.org/tx/0x6fd5471b6b90aa334677060d7c30ae5c04e7eee36031928cbc7d2f93a9592faa)
4. Matched 1 USDC · [`0x4663be84…fe21`](https://sepolia.basescan.org/tx/0x4663be84aedb6e4a3366dbe5612ca6555b3c22d72f31cf49db630f6eca23fe21)

Gift → match: 3 s.

**One gift, two sponsors (Base)** (`v2-two-sponsors-base`)

1. gift 2 USDC on Base Sepolia · [`0x1f9c44b3…8f24`](https://sepolia.basescan.org/tx/0x1f9c44b3c06fc54525db4c3e03417c7971dc3dd5950945b211b1c0abbd568f24)
2. Lasna · [`0xe32a31de…9399`](https://lasna.reactscan.net/tx/0xe32a31dee2f4fc349addc8718054dd2c9467682b2a746ac47ca6b9e2d3869399)
3. Matched 2 USDC · [`0xd0973723…4472`](https://sepolia.basescan.org/tx/0xd0973723e877efce0779b89f74342d69ec48727f725ecbd5f3373a77b3054472)
4. Matched 1 USDC · [`0x2462f33b…e3ab`](https://sepolia.basescan.org/tx/0x2462f33b3ad271c0f56b10cef1db148355534071b429f14275f81f54a374e3ab)

Gift → match: 1 s.

**Per-donor cap clips sponsor B** (`v2-per-donor-cap-clips`)

1. gift 4 USDC on Unichain Sepolia · [`0x6b968146…8766`](https://unichain-sepolia.blockscout.com/tx/0x6b9681469573d63221c1ac880d9ffb327a97a02b88882ea209d0eeb2f2618766)
2. Lasna · [`0x85602247…5b97`](https://lasna.reactscan.net/tx/0x8560224728e373db51a547c68355bc980a8294c7674641547739c3af3cff5b97)
3. MatchSkipped  USDC · [`0x46bdde2b…1cfd`](https://sepolia.basescan.org/tx/0x46bdde2b1644da5837503e274e632818fb1b3baf28c9560a1c469dba7ed11cfd)
4. Matched 1 USDC · [`0xccf0a890…2de7`](https://sepolia.basescan.org/tx/0xccf0a89029247bbda867084733db2ed11c40a74a52c0fd26dd5a2296efa82de7)

Gift → match: 2 s.

**Wallet refill pays an owed gift** (`v2-wallet-refill-pays-owed-gift`)

1. a donor gives 4 USDC on Unichain · [`0x6b968146…8766`](https://unichain-sepolia.blockscout.com/tx/0x6b9681469573d63221c1ac880d9ffb327a97a02b88882ea209d0eeb2f2618766)
2. Lasna forwards the gift to both sponsors · [`0x85602247…5b97`](https://lasna.reactscan.net/tx/0x8560224728e373db51a547c68355bc980a8294c7674641547739c3af3cff5b97)
3. sponsor A: MatchSkipped(InsufficientBalance) + MatchOwed (owed 14 days) · [`0x46bdde2b…1cfd`](https://sepolia.basescan.org/tx/0x46bdde2b1644da5837503e274e632818fb1b3baf28c9560a1c469dba7ed11cfd)
4. Lasna holds the owed gift (GiftHeld) · [`0x89bfc152…37ea`](https://lasna.reactscan.net/tx/0x89bfc1526c6e8e3398382be12e4f4ceedc22c36788937985b5842aba8ff637ea)
5. 10 USDC arrives in the matcher's wallet (a plain transfer) · [`0x9cfed55f…1a91`](https://sepolia.basescan.org/tx/0x9cfed55f7abe3bdabfccc6ecf0245a6027313dbc9bb48078f5a216d9a0031a91)
6. Lasna sees Transfer(-> matcher) and re-sends the held gift · [`0xb8dad194…c6da`](https://lasna.reactscan.net/tx/0xb8dad194a4922227a8920774121efe3f6e3e22e240b0e116e295a9070627c6da)
7. sponsor A: Matched 4 USDC, late, same origin key · [`0x3dada4f5…5a59`](https://sepolia.basescan.org/tx/0x3dada4f58a943df3edbe784dde57fc8abf717161ab010941006401682f565a59)

Result: owedCount 1 -> 0 and matchCount 3 -> 4 about 3 s after the refill; no click, no keeper.

**Re-approval pays an owed gift** (`v2-reapproval-pays-owed-gift`)

1. the matcher revokes the pledge's allowance (approve 0) · [`0x71367793…a9dc`](https://sepolia.basescan.org/tx/0x71367793efdafce52d5b10cac5c5e9c89d0638fec3f698cfefdfdec9f14fa9dc)
2. a donor gives 2 USDC to the cause · [`0xdc26e6ef…1208`](https://sepolia.etherscan.io/tx/0xdc26e6ef4a69c807ef4496ba46c2fd391868dd1be35e38e7b1c2081768151208)
3. Lasna sees the gift and forwards it to the pledge · [`0xdfa33c66…e744`](https://lasna.reactscan.net/tx/0xdfa33c66060db3a77cf9649c0dcf57bc05058771c2ccb7fa6ecacb723445e744)
4. the pledge can't pull the match: MatchSkipped(InsufficientAllowance) + MatchOwed, owed for 14 days · [`0x9d3f1991…d9fe`](https://sepolia.basescan.org/tx/0x9d3f1991cc2498dd8d426cb58088d3c5457b230b91d0ae95996758ced58bd9fe)
5. Lasna holds the owed gift (GiftHeld) · [`0x19c47d8c…76a7`](https://lasna.reactscan.net/tx/0x19c47d8ccbeea4f9a0a3ecd9110d7578a5350bc1a15d5172bf65bbcc94ed76a7)
6. the matcher re-approves 50 USDC (nothing else) · [`0x5f89d295…6600`](https://sepolia.basescan.org/tx/0x5f89d295fe4c9f6733420ecc45ce531a6e49fd4e1ca6f6a0c7338172fb1f6600)
7. Lasna sees the Approval and re-sends the held gift · [`0x1f7cfc6c…968e`](https://lasna.reactscan.net/tx/0x1f7cfc6ce7eeb2a53cb5f631647aae10c7414fe0f9070c7be78aa38a832b968e)
8. the pledge pays the 2 USDC match, late, for the same gift · [`0xb2a902c1…1e14`](https://sepolia.basescan.org/tx/0xb2a902c1f120c8f4a1044a3c2dbe3ee9136277ba4f5de1dd3d54078c97ae1e14)

Result: owedCount 1 -> 0 about 3 s after the re-approval; sponsor B sent no callback (donor at its per-donor cap in the Lasna mirror).

**Challenge grant unlocked across three chains** (`v2-challenge-unlocked-across-three-chains`)

1. donor gives 1 USDC on Unichain Sepolia · [`0xf80ff4b0…4f72`](https://unichain-sepolia.blockscout.com/tx/0xf80ff4b00a7a5b521ba052a2134ed87f111341bd38c961558775f04c04ee4f72)
2. donor gives 1 USDC on Ethereum Sepolia · [`0x267f881a…e599`](https://sepolia.etherscan.io/tx/0x267f881a15f9a242470194498b598c9aae7710d469311569b5f757d3eadfe599)
3. donor gives 1 USDC on Base Sepolia · [`0xe0e07ffa…4331`](https://sepolia.basescan.org/tx/0xe0e07ffaf84a6a03a35a029a52960f1ec6fec8c152941430044519a92cfc4331)
4. Lasna counts gift #1: raised 1 of 3 USDC · [`0x4df3ee33…efb1`](https://lasna.reactscan.net/tx/0x4df3ee339659716b4020b572ae56f7be1fa92fd70e26caf63507ce8f7501efb1)
5. Lasna counts gift #2: raised 2 of 3 USDC · [`0x03069e0c…0db6`](https://lasna.reactscan.net/tx/0x03069e0c80bb020e0f69328633555996fe567abf5d3710e66296d57ba8c20db6)
6. Lasna counts gift #3: raised 3 of 3 USDC · [`0xdd5a15c8…1677`](https://lasna.reactscan.net/tx/0xdd5a15c89284998e97958e220a4de2876066b565676df6b7f32206d01c8e1677)
7. challenge pays the 3 USDC grant (ChallengeUnlocked) · [`0x831c33cb…6cdd`](https://sepolia.basescan.org/tx/0x831c33cb91a8a8ccb503188a973408497a79b9f5fe0d7df5576f6e2b34766cdd)

Result: raised 1 -> 2 -> 3 USDC across Unichain, Ethereum and Base Sepolia; grant of 3 USDC paid once; the RC retired the challenge and dropped its subscriptions and cron feed.

**Low gas holds, top-up releases** (`v2-low-gas-holds-then-top-up-releases`)

1. a donor gives 1 USDC on Unichain · [`0x0b95284d…bd83`](https://unichain-sepolia.blockscout.com/tx/0x0b95284d2a828e64b8610165537c063b74dc62876885ec1a5733527ede33bd83)
2. Lasna forwards it to the pledge · [`0xbc986c4c…44de`](https://lasna.reactscan.net/tx/0xbc986c4c9c70daa2e13e9bf02544874b19014099f1b1b00c4eedc6f49ac444de)
3. the pledge matches it, then sees its 0.000005 ETH tank covers < 5 callbacks: GasLow · [`0x7880813a…9e65`](https://sepolia.basescan.org/tx/0x7880813af4c47d409320b06aeaeba6119ade58b88861aaadece5098a14c79e65)
4. a second gift of 1 USDC on Unichain · [`0xf152e4dd…26e7`](https://unichain-sepolia.blockscout.com/tx/0xf152e4dd6db2ba4554561559487d7346979b80676c5019e41261bf63c80b26e7)
5. Lasna holds it instead of sending a callback that could put the pledge in debt (GiftHeld) · [`0x58c0c430…fb9e`](https://lasna.reactscan.net/tx/0x58c0c430a886c32b1a06572a0be7d61a83838090fc951856b2a580bb560efb9e)
6. the matcher sends 0.001 ETH to the pledge: TankToppedUp · [`0x0bf69bd2…07c6`](https://sepolia.basescan.org/tx/0x0bf69bd23a9d03e0453b0ae3f59a234f3c6815a916a590f9d4c9ce80da9b07c6)
7. Lasna releases the held gift · [`0x06b01813…d6d7`](https://lasna.reactscan.net/tx/0x06b01813a850d5de444271e298d18d8f42faa24b746f3a69a851b2f25d6ad6d7)
8. the pledge pays the match · [`0x29a2ad95…d285`](https://sepolia.basescan.org/tx/0x29a2ad95ac5c672ab4ac9fbeeab61f79fa4d016456775ccb7555dbcaf6c9d285)

Result: gift 2 held (no callback) while gasLow; 0.001 ETH top-up -> TankToppedUp -> released and matched ~3 s later; gasLow cleared.

**A missed deadline expires by itself** (Lasna Cron, nobody calls anything):

1. a sponsor offers 1 USDC if donors raise 100 USDC by 09:50 UTC (it won't be reached) · [`0x42b9a0bc…d0a6`](https://sepolia.basescan.org/tx/0x42b9a0bc1d95a4a0f51919a69dc20d96bc7b0b8bccc9905bec0efd5443d7d0a6)
2. Lasna's Cron emitter ticks (Cron10000, block 9,140,000, 13:23:26 UTC), past the deadline and its 1 h grace · [`0xf880a2c8…b599`](https://lasna.reactscan.net/tx/0xf880a2c88d52984fba31a84b7c60f2d50dadebd4a7234bb71cf4f3a18d4db599)
3. the challenge RC scans live challenges, finds this one overdue and requests expire(); activeCount 1 -> 0, so it unsubscribes from Cron · [`0x2d9766c9…b920`](https://lasna.reactscan.net/tx/0x2d9766c93a458c7884c38b462359e2bfdaca3529db3e8334cde3fce29192b920)
4. the challenge expires and refunds 0.000999 ETH of gas tank to the sponsor: ChallengeExpired · [`0xf8f793e2…cf86`](https://sepolia.basescan.org/tx/0xf8f793e27c59cbd541d11d11eb477aa9936695739f4350bc6fd4a49e42bfcf86)

### Soak and verification

A soak round runs every 6 hours (`.github/workflows/soak.yml`); rounds are on the `soak-log` branch and summarised daily in
[`deployments/soak-report.md`](deployments/soak-report.md). `pnpm verify` re-checks every invariant over v1 and v2:
[`deployments/verification-report.md`](deployments/verification-report.md).
