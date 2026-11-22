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
