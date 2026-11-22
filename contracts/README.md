# Twofold contracts (Foundry)

```bash
forge build
forge test -vvv
forge fmt --check
```

Dependencies (git submodules, pinned in `foundry.lock`):

| Library | Version | Remapping |
|---|---|---|
| `Reactive-Network/reactive-lib-omni` | v0.1.0 (`3ade0dc`) | `@reactive/=lib/reactive-lib-omni/` |
| `OpenZeppelin/openzeppelin-contracts` | v5.7.0 | `@openzeppelin/contracts/=lib/openzeppelin-contracts/contracts/` |
| `foundry-rs/forge-std` | v1.17.0 | `forge-std/=lib/forge-std/src/` |

Compiler: solc 0.8.30, EVM `cancun` (the lib requires `^0.8.29`).
