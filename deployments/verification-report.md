# Twofold verification report

Generated 2026-11-24T06:31:06.684Z by `pnpm tsx scripts/verify.ts` from on-chain data only: the factory's `PledgeCreated`, every pledge's events,
the reactive contract's `GiftForwarded` on Lasna, each gift's origin receipt and each match's Base Sepolia transaction.

**Result: all invariants hold.** 7 pledges, 21 matches, 2 skips.

| Invariant | What is checked | Checked | Result |
|---|---|---|---|
| I-1 | totalSpent ≤ totalCap whenever totalCap > 0 | 2 | pass |
| I-2 | within each period, Σ matches ≤ periodCap whenever periodCap > 0 | 21 | pass |
| I-3 | every match ≤ perGiftCap and ≤ gift × ratio | 21 | pass |
| I-4 | every match pays payoutCause; payoutCause never changes | 23 | pass |
| I-5 | each origin key matched at most once per pledge, and its origin log is Transfer(donor → cause, gift) of registered USDC | 21 | pass |
| I-6 | no match for a donor that is zero, a matcher, a pledge, the payout cause or that chain's cause | 21 | pass |
| I-7 | no match while status ≠ Active | 21 | pass |
| I-8 | every match was delivered through the callback proxy | 21 | pass |
| I-9 | the pledge's USDC balance is 0 | 7 | pass |
| I-10 | the only USDC movement in a match tx is transferFrom(matcher → payoutCause, m) | 21 | pass |

## Pledge `0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F`

Created in [`0xd17713bb…cd27`](https://sepolia.basescan.org/tx/0xd17713bb998d3a32c6041e8d2676b3fbe6a913b6f57965dc30727566ec97cd27) · 9 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Base Sepolia [`0xdc253997…e66b`](https://sepolia.basescan.org/tx/0xdc253997462e1b73f167c87c97045cb2aa8aab263adb2af21a6570f1a340e66b) · 2 USDC | [`0x2054b71e…5a3d`](https://lasna.reactscan.net/tx/0x2054b71ed19ceaa1f5daa6c6f40572287afd425b263aaca0c32ec3bbc8105a3d) | [`0x6261dd27…b105`](https://sepolia.basescan.org/tx/0x6261dd274115ca5bbed422958a42bbace71f4449ba6312e75b90ba362348b105) · 2 USDC | 1 s |
| 2 | Ethereum Sepolia [`0x0568a08e…4f23`](https://sepolia.etherscan.io/tx/0x0568a08efb5231dd96ee954bc7e73018e0490c82ae54b5aa5fef0515dd654f23) · 2 USDC | [`0x943afa40…1588`](https://lasna.reactscan.net/tx/0x943afa40cc515503bb397be2774ceb6a62f3f9b3d4612c445712f6a116c11588) | [`0x24a9a785…2de2`](https://sepolia.basescan.org/tx/0x24a9a78556bbd9d94b4013957c7a6e4a0b749fd58476ad6ed9c0f49ec78f2de2) · 2 USDC | 2 s |
| 3 | Unichain Sepolia [`0x081b2216…d44e`](https://unichain-sepolia.blockscout.com/tx/0x081b22169734a988dfc834d5d50755d6c35452d4c867fb685f8490cc2659d44e) · 2 USDC | [`0xcd09699f…3bea`](https://lasna.reactscan.net/tx/0xcd09699f26e3195d797bd202b219f56c084d79e8db4eb10c9692f382a5d93bea) | [`0x87a1d96c…f6ee`](https://sepolia.basescan.org/tx/0x87a1d96cef7711c6804942ba46571d5e794afd7ab08a97f41a7d05b69a12f6ee) · 2 USDC | 1 s |
| 4 | Unichain Sepolia [`0xedfe0ffb…0f91`](https://unichain-sepolia.blockscout.com/tx/0xedfe0ffbbb0a0a3e8f0c9efe4008fbded4f5756fbe8618ae223500a4a43b0f91) · 8 USDC | [`0x5da83131…77be`](https://lasna.reactscan.net/tx/0x5da8313128c89cda237c8ff5dcf2d1261de99f11a7708119bf788eef252277be) | [`0x8c1d715a…aff4`](https://sepolia.basescan.org/tx/0x8c1d715aa456e376a6df26e5fb14455dadb44772a9f3202316ba42966548aff4) · 5 USDC | 1 s |
| 5 | Base Sepolia [`0xc4826bf4…6d2e`](https://sepolia.basescan.org/tx/0xc4826bf4a1f541f3ac7c05bd65a4c9e087a8234a01cfc82a6e57743ab7ac6d2e) · 2 USDC | [`0xf394dfaa…ed22`](https://lasna.reactscan.net/tx/0xf394dfaa6358e4a33731da36714b8ad8e01f2e04e389e64a53af1b145a84ed22) | [`0x6710676a…829f`](https://sepolia.basescan.org/tx/0x6710676a7039924a36d236d71036725f690de884423b54694aafd6fdf539829f) · 2 USDC | 1 s |
| 6 | Ethereum Sepolia [`0x3a9ec333…6902`](https://sepolia.etherscan.io/tx/0x3a9ec333898ddbd1187dddc57a4b34a2aa42eed5416abcdd1c219a8f89d06902) · 2 USDC | [`0x7a46436b…be08`](https://lasna.reactscan.net/tx/0x7a46436b16612579b6c609396057c6f3b3de3a18d3272bddd52831d79a40be08) | [`0xe61b051a…ce8a`](https://sepolia.basescan.org/tx/0xe61b051a043e700d522cace66b06927827a2ab7507e585b210d3dfb13746ce8a) · 2 USDC | 2 s |
| 7 | Ethereum Sepolia [`0x488e633f…a28b`](https://sepolia.etherscan.io/tx/0x488e633fd118d9fe6c24f3214d08ca3a66594ee852094c83bdb8da16c721a28b) · 2 USDC | [`0x048dc518…276a`](https://lasna.reactscan.net/tx/0x048dc518e5ea6f3c162e643fb2d1dd5030c07144acfcb0c161ad661775e7276a) | [`0xbf6394e1…fb65`](https://sepolia.basescan.org/tx/0xbf6394e1628c3b312bec3bea2d261bd1bf156f8d7191f916fcfa3d042a2cfb65) · 2 USDC | 2 s |
| 8 | Unichain Sepolia [`0xdf699aee…b671`](https://unichain-sepolia.blockscout.com/tx/0xdf699aee7ba9db2f02f9c49325eba455b7c95ddb33b6d804f7117fa87008b671) · 2 USDC | [`0x87fe90c1…6dc0`](https://lasna.reactscan.net/tx/0x87fe90c17e811bc0aa09141331c59ca37296b7c56fcbfb6d6415cc7a8aa26dc0) | [`0x5a4f99b0…d8b8`](https://sepolia.basescan.org/tx/0x5a4f99b002a2c12fea60d72968b5281ed8210093f29efad164e4475887b8d8b8) · 2 USDC | 1 s |
| 9 | Ethereum Sepolia [`0xb8de23f0…37f0`](https://sepolia.etherscan.io/tx/0xb8de23f04f71cd8ba32f17cde31b08db95be8044ba1b5e56fcb293a7c01b37f0) · 2 USDC | [`0x09f93afd…d692`](https://lasna.reactscan.net/tx/0x09f93afdfbd496ffad6f2f58b4efb75df04847d5b0812d3eadad613d90d4d692) | [`0x28ff87e0…ed72`](https://sepolia.basescan.org/tx/0x28ff87e04906c6a8f8c1fe8720e10ac728fba5f7e50706c78eecefef83c5ed72) · 1 USDC | 2 s |

## Pledge `0x0d199F86a8dB61cEFfF5cFa245A1D0e8861ceC25`

Created in [`0xc8cca64a…ab1f`](https://sepolia.basescan.org/tx/0xc8cca64ac177052bd1aa03a6d9580578ba94c890bb0af289fe833444ee7fab1f) · 2 matches · pays `0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xe407d384…7cf4`](https://unichain-sepolia.blockscout.com/tx/0xe407d384291e8894af85f58a246c20c12bc59049fa30c737d73cf54fe3677cf4) · 2 USDC | [`0x1854c752…abb2`](https://lasna.reactscan.net/tx/0x1854c752ae3aa40fac5586f6a2458d07ee885abece58f035605b7e865fd5abb2) | [`0xb85aa47a…21cf`](https://sepolia.basescan.org/tx/0xb85aa47a7867f11f619e2a48a4c3c267caabb1edcf96784e1d25264fff5121cf) · 2 USDC | 1 s |
| 2 | Unichain Sepolia [`0x2689a362…5f80`](https://unichain-sepolia.blockscout.com/tx/0x2689a362014918759bc44a33c16542ea2e480076421f424ce68a2c35f3b05f80) · 2 USDC | [`0x0ea91230…4f6e`](https://lasna.reactscan.net/tx/0x0ea912300d234aafe334a4a7bef70910d3be8b4af94e0bb17c19edbaa6c04f6e) | [`0x3def954d…6d7a`](https://sepolia.basescan.org/tx/0x3def954d76429ae6256bc421882297e072a9b194ff9e943a3368db0da56d6d7a) · 1 USDC | 1 s |

## Pledge `0xd330f03bA95E178b5D0c1B7C3e85DF4926B0d9FF`

Created in [`0x3c045b60…2c61`](https://sepolia.basescan.org/tx/0x3c045b604abb780ee3f5f217194fd6811182492506a365fdb0acc18ef71c2c61) · 3 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Ethereum Sepolia [`0x488e633f…a28b`](https://sepolia.etherscan.io/tx/0x488e633fd118d9fe6c24f3214d08ca3a66594ee852094c83bdb8da16c721a28b) · 2 USDC | [`0x048dc518…276a`](https://lasna.reactscan.net/tx/0x048dc518e5ea6f3c162e643fb2d1dd5030c07144acfcb0c161ad661775e7276a) | [`0x0c941b17…c3b4`](https://sepolia.basescan.org/tx/0x0c941b17a9392a14c14de7f338ebb1876286bbc25bf98be80621cd4f8dc5c3b4) · 2 USDC | 3 s |
| 2 | Unichain Sepolia [`0xdf699aee…b671`](https://unichain-sepolia.blockscout.com/tx/0xdf699aee7ba9db2f02f9c49325eba455b7c95ddb33b6d804f7117fa87008b671) · 2 USDC | [`0x87fe90c1…6dc0`](https://lasna.reactscan.net/tx/0x87fe90c17e811bc0aa09141331c59ca37296b7c56fcbfb6d6415cc7a8aa26dc0) | [`0x16564d82…7529`](https://sepolia.basescan.org/tx/0x16564d828dfed6503ab36c054fac1823d40e026fa0aba8f3c8b4397f02417529) · 2 USDC | 2 s |
| 3 | Ethereum Sepolia [`0xb8de23f0…37f0`](https://sepolia.etherscan.io/tx/0xb8de23f04f71cd8ba32f17cde31b08db95be8044ba1b5e56fcb293a7c01b37f0) · 2 USDC | [`0x09f93afd…d692`](https://lasna.reactscan.net/tx/0x09f93afdfbd496ffad6f2f58b4efb75df04847d5b0812d3eadad613d90d4d692) | [`0x5262b9f7…df6a`](https://sepolia.basescan.org/tx/0x5262b9f7eaadc71ab72a07080a22600bb8f7515cffd30e16a8652abba68cdf6a) · 2 USDC | 2 s |

## Pledge `0x53aCe81C3AFaA4f0b5c78CABf8ED6dc900E4F39c`

Created in [`0xb9b6fc90…d5c3`](https://sepolia.basescan.org/tx/0xb9b6fc90392441ab4aebe1cbb57f8de21e3225fe32ab15c5670cad2eae48d5c3) · 2 matches · pays `0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Base Sepolia [`0x4fb4bed6…d440`](https://sepolia.basescan.org/tx/0x4fb4bed694d57f655052cb94f999fb1cae867a5f847925cf9371e9065ef1d440) · 1.5 USDC | [`0xb426fc34…e2e5`](https://lasna.reactscan.net/tx/0xb426fc346d04492196bbe46e8fe07d102f6c38e0ef6657886024d806d239e2e5) | [`0xfa23bdb9…cec6`](https://sepolia.basescan.org/tx/0xfa23bdb95593795531dff91f8ee558737523e09061fbc1549c7d5c3a5143cec6) · 1.5 USDC | 2 s |
| 2 | Base Sepolia [`0xb4ff5331…2d2e`](https://sepolia.basescan.org/tx/0xb4ff533172bdb1fc933e02321918d51c341a1e7395b796ee15bc50ad882b2d2e) · 1.5 USDC | [`0x312184ef…7b7e`](https://lasna.reactscan.net/tx/0x312184ef8816167b16d04b7c5d27d650629efae35e82a45f1f0bf02b4ae07b7e) | [`0xb14d4b1b…26b1`](https://sepolia.basescan.org/tx/0xb14d4b1bb789b0be1d82fb416e19ce80853f2f2ccb21926d1bfb3749128126b1) · 1.5 USDC | 2 s |

## Pledge `0xD215549E328c6584AF1Da4e83Cd2bE6Fd548f4eb`

Created in [`0xc99a02bd…095d`](https://sepolia.basescan.org/tx/0xc99a02bd9f0749af49ab80dc5ed14d3a598b8f67b77a347a0200a7189c76095d) · 1 matches · pays `0xc41173c36258bF06aAD5CBbaB55fBc33da8c0481` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xd05c9645…1d2c`](https://unichain-sepolia.blockscout.com/tx/0xd05c96454b5c8070021ae19e22f13071442257359405d3ac9880591a94c41d2c) · 2 USDC | [`0x25a44d07…877d`](https://lasna.reactscan.net/tx/0x25a44d070e978de51824b0b6f7da7eb6c9da06d87864d432b694cdc463b0877d) | [`0x53d4bf46…b39f`](https://sepolia.basescan.org/tx/0x53d4bf46abee1c7f8e89a6c953fc49a8f2f907ea9def82b60d8db7edfb31b39f) · 2 USDC | 1 s |

## Pledge `0x58768581d68879D3EeE1e8984c8386F9cCe4e64f`

Created in [`0x5a2a155c…7e32`](https://sepolia.basescan.org/tx/0x5a2a155cb4ee839d7087b4554935adaa87a024b8ec0528d358a5299b83397e32) · 0 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

## Pledge `0x454E392ba2e80b0911D6725277fcac392B6Ec57A`

Created in [`0x15f2717f…90e3`](https://sepolia.basescan.org/tx/0x15f2717f7df7d7a2a72ca2e9832f8d1eeb91edf1bb05c04ce76348f8eb4d90e3) · 4 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xab5f0c60…810f`](https://unichain-sepolia.blockscout.com/tx/0xab5f0c6099644c739541c51847dc4699b97e56fe89494c8a5cced650eb49810f) · 2 USDC | [`0x273f0750…e4f3`](https://lasna.reactscan.net/tx/0x273f0750f1a1f5ba7c19ca7a773f9a38fa1e67f670dc6bea670c528b6047e4f3) | [`0x90dbf390…e9dc`](https://sepolia.basescan.org/tx/0x90dbf390469d479944a9721c564f86469e1246b47038f13e177fdd8aa96ee9dc) · 2 USDC | 1 s |
| 2 | Ethereum Sepolia [`0xf5d6ee6d…3dfc`](https://sepolia.etherscan.io/tx/0xf5d6ee6df2fee0bc4db29c9b98b8a0111b25fcb0619718b6f893608f4b573dfc) · 8 USDC | [`0x1194d1c5…f089`](https://lasna.reactscan.net/tx/0x1194d1c5c26a469fc03485d0358212c16238a37807f16b72716eed6f8cc4f089) | [`0x5211f540…d4ae`](https://sepolia.basescan.org/tx/0x5211f540df827dcb65fb7fda4a9e0ce2d3d93ae570b44289052930689cf7d4ae) · 5 USDC | 4 s |
| 3 | Unichain Sepolia [`0xf382a9d2…5603`](https://unichain-sepolia.blockscout.com/tx/0xf382a9d26bfabf80e1f55d35ea9e5874eabfb8030e951316ff796bd488855603) · 2 USDC | [`0xe87e6705…63ef`](https://lasna.reactscan.net/tx/0xe87e67056c93890eac90cde9f9bb2c1f344e01612bfa9f605a4820b9598d63ef) | [`0xe479a255…5f10`](https://sepolia.basescan.org/tx/0xe479a2555fea3b1ff94de7f005c693d92a8f42f745347d03c081e7ab18f25f10) · 2 USDC | 1 s |
| 4 | Unichain Sepolia [`0xecebe13c…1c7a`](https://unichain-sepolia.blockscout.com/tx/0xecebe13c86a335e66914c711f9d502f13c9c8810c63a295070a14d908cd61c7a) · 2 USDC | [`0x45b2613a…f728`](https://lasna.reactscan.net/tx/0x45b2613a96eee1dbcaaf4a7adccc4aea83d2dd653e6fbeb7c3838000df7ef728) | [`0x8ff10eee…51dd`](https://sepolia.basescan.org/tx/0x8ff10eee4002a52459ec86d41c944128f8895f0b28439d8d79612da79c7a51dd) · 2 USDC | 1 s |

Median gift → match latency over 21 matches: **1 s** (min 1 s, max 4 s), from block timestamps.
