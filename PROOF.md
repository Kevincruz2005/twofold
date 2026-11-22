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
