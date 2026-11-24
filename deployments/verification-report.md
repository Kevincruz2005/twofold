# Twofold verification report

Generated 2026-11-24T13:34:04.263Z by `pnpm verify` from on-chain data only: each factory's creation events, every
pledge's and challenge's events, the reactive contract's `GiftForwarded` on Lasna, each gift's origin receipt, each match's
Base Sepolia transaction, and, for challenge grants, an independent recount of the gifts on every watched chain.

**Result: all invariants hold.** v2 + v1: 11 pledges, 47 matches, 2 challenge grants.

## v2: factory `0x79cDba7b821Fcbdf35B7815E9bFe48507D757653` · reactive `0x155B215cB4d937757D136Eea25963F31702D5DDF`

4 pledges, 20 matches, 2 skips.

| Invariant | What is checked | Checked | Result |
|---|---|---|---|
| I-1 | totalSpent ≤ totalCap whenever totalCap > 0 | 0 | pass |
| I-2 | within each period, Σ matches ≤ periodCap whenever periodCap > 0 | 20 | pass |
| I-3 | every match ≤ perGiftCap and ≤ gift × ratio | 20 | pass |
| I-4 | every match pays payoutCause; payoutCause never changes | 20 | pass |
| I-5 | each origin key matched at most once per pledge, and its origin log is Transfer(donor → cause, gift) of registered USDC | 20 | pass |
| I-6 | no match for a donor that is zero, a matcher, a pledge, the payout cause or that chain's cause | 20 | pass |
| I-7 | no match while status ≠ Active | 20 | pass |
| I-8 | every match was delivered through the callback proxy | 20 | pass |
| I-9 | the pledge's USDC balance is 0 | 4 | pass |
| I-10 | the only USDC movement in a match tx is transferFrom(matcher → payoutCause, m) | 20 | pass |
| I-11 | a gift paid after being owed is paid by its owedUntil (v2) | 2 | pass |
| I-14 | within each period, a donor's matches ≤ perDonorCap whenever it is set (v2) | 4 | pass |

### Pledge `0xF9Fd14Ee8DBa7Ac7cDd9Df6815D2A29808eB7Ac9`

Created in [`0xdd9d9381…cfd4`](https://sepolia.basescan.org/tx/0xdd9d9381b9f398c6106ad4737cc80627d5e5a96b53623bcd9934cefdf74ccfd4) · 5 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0x6788fa56…eb64`](https://unichain-sepolia.blockscout.com/tx/0x6788fa5660e5d6fbcd73417b18b6385bf2ca29bfdbd58c8897f0042c72f5eb64) · 2 USDC | [`0x46c6fda2…fadf`](https://lasna.reactscan.net/tx/0x46c6fda266e581741f64bb3f6084005548183754e59127a1c0b369ffa9ccfadf) | [`0x9756c06d…a9c6`](https://sepolia.basescan.org/tx/0x9756c06d30c6d2063eb4d39c45932b0830e22b0ec356ce093f75e7f57e29a9c6) · 2 USDC | 1 s |
| 2 | Ethereum Sepolia [`0xa1505bf8…60a7`](https://sepolia.etherscan.io/tx/0xa1505bf8d8706995c3c61860029b56ce0b384a4345a1e7601e42e9c5f48360a7) · 2 USDC | [`0x4cd09890…cae2`](https://lasna.reactscan.net/tx/0x4cd0989011b907fee36578b37b502e52861a8d188282e5c9159ddd300fd1cae2) | [`0x6fd5471b…2faa`](https://sepolia.basescan.org/tx/0x6fd5471b6b90aa334677060d7c30ae5c04e7eee36031928cbc7d2f93a9592faa) · 2 USDC | 3 s |
| 3 | Base Sepolia [`0x1f9c44b3…8f24`](https://sepolia.basescan.org/tx/0x1f9c44b3c06fc54525db4c3e03417c7971dc3dd5950945b211b1c0abbd568f24) · 2 USDC | [`0xe32a31de…9399`](https://lasna.reactscan.net/tx/0xe32a31dee2f4fc349addc8718054dd2c9467682b2a746ac47ca6b9e2d3869399) | [`0xd0973723…4472`](https://sepolia.basescan.org/tx/0xd0973723e877efce0779b89f74342d69ec48727f725ecbd5f3373a77b3054472) · 2 USDC | 1 s |
| 4 | Unichain Sepolia [`0x6b968146…8766`](https://unichain-sepolia.blockscout.com/tx/0x6b9681469573d63221c1ac880d9ffb327a97a02b88882ea209d0eeb2f2618766) · 4 USDC | [`0xb8dad194…c6da`](https://lasna.reactscan.net/tx/0xb8dad194a4922227a8920774121efe3f6e3e22e240b0e116e295a9070627c6da) | [`0x3dada4f5…5a59`](https://sepolia.basescan.org/tx/0x3dada4f58a943df3edbe784dde57fc8abf717161ab010941006401682f565a59) · 4 USDC (owed, paid late) | 53 s |
| 5 | Ethereum Sepolia [`0xdc26e6ef…1208`](https://sepolia.etherscan.io/tx/0xdc26e6ef4a69c807ef4496ba46c2fd391868dd1be35e38e7b1c2081768151208) · 2 USDC | [`0x1f7cfc6c…968e`](https://lasna.reactscan.net/tx/0x1f7cfc6ce7eeb2a53cb5f631647aae10c7414fe0f9070c7be78aa38a832b968e) | [`0xb2a902c1…1e14`](https://sepolia.basescan.org/tx/0xb2a902c1f120c8f4a1044a3c2dbe3ee9136277ba4f5de1dd3d54078c97ae1e14) · 2 USDC (owed, paid late) | 10 s |

### Pledge `0xF37D9F4EE0b6D50e6f3dE68F83cdA7e4056917e2`

Created in [`0x86eca7f1…0b8d`](https://sepolia.basescan.org/tx/0x86eca7f1db8d844ee7f287def60fdc4990e2296c1efa8ebf9b9cc801aa9e0b8d) · 4 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0x6788fa56…eb64`](https://unichain-sepolia.blockscout.com/tx/0x6788fa5660e5d6fbcd73417b18b6385bf2ca29bfdbd58c8897f0042c72f5eb64) · 2 USDC | [`0x46c6fda2…fadf`](https://lasna.reactscan.net/tx/0x46c6fda266e581741f64bb3f6084005548183754e59127a1c0b369ffa9ccfadf) | [`0x01d35e05…8304`](https://sepolia.basescan.org/tx/0x01d35e05710097c7f7b79da15bb422b3477583418ab1fd8dd1474de1dbe38304) · 1 USDC | 2 s |
| 2 | Ethereum Sepolia [`0xa1505bf8…60a7`](https://sepolia.etherscan.io/tx/0xa1505bf8d8706995c3c61860029b56ce0b384a4345a1e7601e42e9c5f48360a7) · 2 USDC | [`0x4cd09890…cae2`](https://lasna.reactscan.net/tx/0x4cd0989011b907fee36578b37b502e52861a8d188282e5c9159ddd300fd1cae2) | [`0x4663be84…fe21`](https://sepolia.basescan.org/tx/0x4663be84aedb6e4a3366dbe5612ca6555b3c22d72f31cf49db630f6eca23fe21) · 1 USDC | 3 s |
| 3 | Base Sepolia [`0x1f9c44b3…8f24`](https://sepolia.basescan.org/tx/0x1f9c44b3c06fc54525db4c3e03417c7971dc3dd5950945b211b1c0abbd568f24) · 2 USDC | [`0xe32a31de…9399`](https://lasna.reactscan.net/tx/0xe32a31dee2f4fc349addc8718054dd2c9467682b2a746ac47ca6b9e2d3869399) | [`0x2462f33b…e3ab`](https://sepolia.basescan.org/tx/0x2462f33b3ad271c0f56b10cef1db148355534071b429f14275f81f54a374e3ab) · 1 USDC | 1 s |
| 4 | Unichain Sepolia [`0x6b968146…8766`](https://unichain-sepolia.blockscout.com/tx/0x6b9681469573d63221c1ac880d9ffb327a97a02b88882ea209d0eeb2f2618766) · 4 USDC | [`0x85602247…5b97`](https://lasna.reactscan.net/tx/0x8560224728e373db51a547c68355bc980a8294c7674641547739c3af3cff5b97) | [`0xccf0a890…2de7`](https://sepolia.basescan.org/tx/0xccf0a89029247bbda867084733db2ed11c40a74a52c0fd26dd5a2296efa82de7) · 1 USDC | 2 s |

### Pledge `0xFfD1fBEbe500569f3623e0701B0240B251A86B08`

Created in [`0xb4fd7384…f19c`](https://sepolia.basescan.org/tx/0xb4fd7384ff1b49cd9d650645e78dc1e3028312b351ad3b75a5f52b084efcf19c) · 2 matches · pays `0xc41173c36258bF06aAD5CBbaB55fBc33da8c0481` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0x0b95284d…bd83`](https://unichain-sepolia.blockscout.com/tx/0x0b95284d2a828e64b8610165537c063b74dc62876885ec1a5733527ede33bd83) · 1 USDC | [`0xbc986c4c…44de`](https://lasna.reactscan.net/tx/0xbc986c4c9c70daa2e13e9bf02544874b19014099f1b1b00c4eedc6f49ac444de) | [`0x7880813a…9e65`](https://sepolia.basescan.org/tx/0x7880813af4c47d409320b06aeaeba6119ade58b88861aaadece5098a14c79e65) · 1 USDC | 1 s |
| 2 | Unichain Sepolia [`0xf152e4dd…26e7`](https://unichain-sepolia.blockscout.com/tx/0xf152e4dd6db2ba4554561559487d7346979b80676c5019e41261bf63c80b26e7) · 1 USDC | [`0x06b01813…d6d7`](https://lasna.reactscan.net/tx/0x06b01813a850d5de444271e298d18d8f42faa24b746f3a69a851b2f25d6ad6d7) | [`0x29a2ad95…d285`](https://sepolia.basescan.org/tx/0x29a2ad95ac5c672ab4ac9fbeeab61f79fa4d016456775ccb7555dbcaf6c9d285) · 1 USDC | 15 s |

### Pledge `0x00bcDFEfCe988E2562BbBC331A36153ecB0E4169`

Created in [`0xa59dd31a…bf89`](https://sepolia.basescan.org/tx/0xa59dd31a42245eb14467e38db2629145bc4f9929c21c6af0581003286317bf89) · 9 matches · pays `0x021537951BCcA194251F50aCCf832a55dFfec95E` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xd314b7b4…3155`](https://unichain-sepolia.blockscout.com/tx/0xd314b7b45a32dcd44fcff049695fffc41c2047a3ac928fde0fd6468c9cee3155) · 1 USDC | [`0x0d8298b1…d452`](https://lasna.reactscan.net/tx/0x0d8298b1bfa8507e2977176da4988d7aa6520212006a0917989d06eb0437d452) | [`0xf43601cf…72df`](https://sepolia.basescan.org/tx/0xf43601cf2ff0dfee7cfc994d2dc7a6f62f587577706ea4fda92484e6ccfb72df) · 1 USDC | 1 s |
| 2 | Ethereum Sepolia [`0x276d7a52…86b8`](https://sepolia.etherscan.io/tx/0x276d7a521221122be7776e1e18e6e0f04240bf8c555e6d7dda1fb5a7888486b8) · 1 USDC | [`0x0ba64ac8…7033`](https://lasna.reactscan.net/tx/0x0ba64ac80002230340e743045bce628edbb68f33d611319f4069ad4c64627033) | [`0xf3e65228…fea5`](https://sepolia.basescan.org/tx/0xf3e6522850fc869d0143c5c50582f71dbb279bb59991b98e17f2784784fcfea5) · 1 USDC | 2 s |
| 3 | Base Sepolia [`0x44eca2ed…b0d1`](https://sepolia.basescan.org/tx/0x44eca2edc9cacd68f3bf772915b25536a4c349a53458c336c244d57d2fc1b0d1) · 1 USDC | [`0xe3727d7b…8290`](https://lasna.reactscan.net/tx/0xe3727d7beae426c13a853fc7193171947359d3828cd42fbef9e7bac8cc4e8290) | [`0x6f0ff720…9115`](https://sepolia.basescan.org/tx/0x6f0ff720ead72fa95258189a4c7ad8f9d6f07c3ee6a5cc82b8a55b5dedd79115) · 1 USDC | 1 s |
| 4 | Unichain Sepolia [`0x58deb96a…60cd`](https://unichain-sepolia.blockscout.com/tx/0x58deb96aebbf1ed55d156d143ea6cadbd85e28f5a7f6ac4c275dda89d0d460cd) · 1 USDC | [`0x3f00cfcc…ed0d`](https://lasna.reactscan.net/tx/0x3f00cfcc6bd7ea2937abc5c4c7604b6c27dc56f5f747b3489b308f967535ed0d) | [`0xfbd30b3d…370a`](https://sepolia.basescan.org/tx/0xfbd30b3de46b8f8bc94c2d5b6a14b69b5628aa333b8e50c96cf60bda84f0370a) · 1 USDC | 7 s |
| 5 | Ethereum Sepolia [`0x23f921ea…90f2`](https://sepolia.etherscan.io/tx/0x23f921ea9a6a85ec532a0ec5da8a43236323fb83df132547e65180f229a090f2) · 1 USDC | [`0xab064d96…fb19`](https://lasna.reactscan.net/tx/0xab064d96340e6b908812d868a3b9f5205e4723f55e45c5d4fe4673a24554fb19) | [`0x2b01cc4e…1245`](https://sepolia.basescan.org/tx/0x2b01cc4e4940021604cb1e034e8bf2fae1d6ec4f3bef1e912cdb547ae9771245) · 1 USDC | 6 s |
| 6 | Base Sepolia [`0x463e3edc…ddb4`](https://sepolia.basescan.org/tx/0x463e3edc884dc75547fd36024842ef77e60c8692e2c280886bf850744249ddb4) · 1 USDC | [`0xc456e758…67df`](https://lasna.reactscan.net/tx/0xc456e758888cc833cb13f469263f1ccb58bf510a0525578018aa487b0df067df) | [`0x60e60501…6a9d`](https://sepolia.basescan.org/tx/0x60e60501a1ffee63d42bdb1790a99bc754116850d4c09b68592a705df7886a9d) · 1 USDC | 2 s |
| 7 | Unichain Sepolia [`0x9eb97d7f…c805`](https://unichain-sepolia.blockscout.com/tx/0x9eb97d7fb006aa14d9cd4714298b4f8c96883d4c68cecc0ee90205da53f4c805) · 1 USDC | [`0xb8931fb7…e595`](https://lasna.reactscan.net/tx/0xb8931fb7d870587e89ab268f5bb108707667b575ed76f53c5aa1f1dcf1afe595) | [`0x5dc5db7b…bf2f`](https://sepolia.basescan.org/tx/0x5dc5db7b612311e14ca9702d722412d6b28736230313e9dcbfe0a3b54900bf2f) · 1 USDC | 1 s |
| 8 | Ethereum Sepolia [`0x7855300b…a62e`](https://sepolia.etherscan.io/tx/0x7855300b1cffdeffd63bc857753792782555b90babd33f6668206e8b7523a62e) · 1 USDC | [`0x171faab6…e161`](https://lasna.reactscan.net/tx/0x171faab62e69c45e94ea50a64f02e1ced0883a25e752ae364d7be8d48c37e161) | [`0xa4b8453b…6525`](https://sepolia.basescan.org/tx/0xa4b8453bc892db6e66e93b21efc31486d41ec175cb0578a5b3158cecad026525) · 1 USDC | 2 s |
| 9 | Base Sepolia [`0x31817a32…e7ea`](https://sepolia.basescan.org/tx/0x31817a32121b088cd337fb4d2d74c8e56bb1b5f57044008ec42383a30850e7ea) · 1 USDC | [`0x826eb9b2…457f`](https://lasna.reactscan.net/tx/0x826eb9b2000c9e69d735c80d927bbd985fb4b383d26d999cf67ddaa56541457f) | [`0x9667771f…9bde`](https://sepolia.basescan.org/tx/0x9667771f12cff85bfffbeb547c6fb92bfb6bbca07df227d6afc4dad132749bde) · 1 USDC | 1 s |

## v1: factory `0xBEcF869e46B068F0c87BbA427E0f6094Bcf140a8` · reactive `0xDccB846029eA0f7550f899275550a7637067FBbb`

7 pledges, 27 matches, 2 skips.

| Invariant | What is checked | Checked | Result |
|---|---|---|---|
| I-1 | totalSpent ≤ totalCap whenever totalCap > 0 | 2 | pass |
| I-2 | within each period, Σ matches ≤ periodCap whenever periodCap > 0 | 27 | pass |
| I-3 | every match ≤ perGiftCap and ≤ gift × ratio | 27 | pass |
| I-4 | every match pays payoutCause; payoutCause never changes | 29 | pass |
| I-5 | each origin key matched at most once per pledge, and its origin log is Transfer(donor → cause, gift) of registered USDC | 27 | pass |
| I-6 | no match for a donor that is zero, a matcher, a pledge, the payout cause or that chain's cause | 27 | pass |
| I-7 | no match while status ≠ Active | 27 | pass |
| I-8 | every match was delivered through the callback proxy | 27 | pass |
| I-9 | the pledge's USDC balance is 0 | 7 | pass |
| I-10 | the only USDC movement in a match tx is transferFrom(matcher → payoutCause, m) | 27 | pass |
| I-11 | a gift paid after being owed is paid by its owedUntil (v2) | 0 | pass |
| I-14 | within each period, a donor's matches ≤ perDonorCap whenever it is set (v2) | 0 | pass |

### Pledge `0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F`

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

### Pledge `0x0d199F86a8dB61cEFfF5cFa245A1D0e8861ceC25`

Created in [`0xc8cca64a…ab1f`](https://sepolia.basescan.org/tx/0xc8cca64ac177052bd1aa03a6d9580578ba94c890bb0af289fe833444ee7fab1f) · 2 matches · pays `0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xe407d384…7cf4`](https://unichain-sepolia.blockscout.com/tx/0xe407d384291e8894af85f58a246c20c12bc59049fa30c737d73cf54fe3677cf4) · 2 USDC | [`0x1854c752…abb2`](https://lasna.reactscan.net/tx/0x1854c752ae3aa40fac5586f6a2458d07ee885abece58f035605b7e865fd5abb2) | [`0xb85aa47a…21cf`](https://sepolia.basescan.org/tx/0xb85aa47a7867f11f619e2a48a4c3c267caabb1edcf96784e1d25264fff5121cf) · 2 USDC | 1 s |
| 2 | Unichain Sepolia [`0x2689a362…5f80`](https://unichain-sepolia.blockscout.com/tx/0x2689a362014918759bc44a33c16542ea2e480076421f424ce68a2c35f3b05f80) · 2 USDC | [`0x0ea91230…4f6e`](https://lasna.reactscan.net/tx/0x0ea912300d234aafe334a4a7bef70910d3be8b4af94e0bb17c19edbaa6c04f6e) | [`0x3def954d…6d7a`](https://sepolia.basescan.org/tx/0x3def954d76429ae6256bc421882297e072a9b194ff9e943a3368db0da56d6d7a) · 1 USDC | 1 s |

### Pledge `0xd330f03bA95E178b5D0c1B7C3e85DF4926B0d9FF`

Created in [`0x3c045b60…2c61`](https://sepolia.basescan.org/tx/0x3c045b604abb780ee3f5f217194fd6811182492506a365fdb0acc18ef71c2c61) · 3 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Ethereum Sepolia [`0x488e633f…a28b`](https://sepolia.etherscan.io/tx/0x488e633fd118d9fe6c24f3214d08ca3a66594ee852094c83bdb8da16c721a28b) · 2 USDC | [`0x048dc518…276a`](https://lasna.reactscan.net/tx/0x048dc518e5ea6f3c162e643fb2d1dd5030c07144acfcb0c161ad661775e7276a) | [`0x0c941b17…c3b4`](https://sepolia.basescan.org/tx/0x0c941b17a9392a14c14de7f338ebb1876286bbc25bf98be80621cd4f8dc5c3b4) · 2 USDC | 3 s |
| 2 | Unichain Sepolia [`0xdf699aee…b671`](https://unichain-sepolia.blockscout.com/tx/0xdf699aee7ba9db2f02f9c49325eba455b7c95ddb33b6d804f7117fa87008b671) · 2 USDC | [`0x87fe90c1…6dc0`](https://lasna.reactscan.net/tx/0x87fe90c17e811bc0aa09141331c59ca37296b7c56fcbfb6d6415cc7a8aa26dc0) | [`0x16564d82…7529`](https://sepolia.basescan.org/tx/0x16564d828dfed6503ab36c054fac1823d40e026fa0aba8f3c8b4397f02417529) · 2 USDC | 2 s |
| 3 | Ethereum Sepolia [`0xb8de23f0…37f0`](https://sepolia.etherscan.io/tx/0xb8de23f04f71cd8ba32f17cde31b08db95be8044ba1b5e56fcb293a7c01b37f0) · 2 USDC | [`0x09f93afd…d692`](https://lasna.reactscan.net/tx/0x09f93afdfbd496ffad6f2f58b4efb75df04847d5b0812d3eadad613d90d4d692) | [`0x5262b9f7…df6a`](https://sepolia.basescan.org/tx/0x5262b9f7eaadc71ab72a07080a22600bb8f7515cffd30e16a8652abba68cdf6a) · 2 USDC | 2 s |

### Pledge `0x53aCe81C3AFaA4f0b5c78CABf8ED6dc900E4F39c`

Created in [`0xb9b6fc90…d5c3`](https://sepolia.basescan.org/tx/0xb9b6fc90392441ab4aebe1cbb57f8de21e3225fe32ab15c5670cad2eae48d5c3) · 2 matches · pays `0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Base Sepolia [`0x4fb4bed6…d440`](https://sepolia.basescan.org/tx/0x4fb4bed694d57f655052cb94f999fb1cae867a5f847925cf9371e9065ef1d440) · 1.5 USDC | [`0xb426fc34…e2e5`](https://lasna.reactscan.net/tx/0xb426fc346d04492196bbe46e8fe07d102f6c38e0ef6657886024d806d239e2e5) | [`0xfa23bdb9…cec6`](https://sepolia.basescan.org/tx/0xfa23bdb95593795531dff91f8ee558737523e09061fbc1549c7d5c3a5143cec6) · 1.5 USDC | 2 s |
| 2 | Base Sepolia [`0xb4ff5331…2d2e`](https://sepolia.basescan.org/tx/0xb4ff533172bdb1fc933e02321918d51c341a1e7395b796ee15bc50ad882b2d2e) · 1.5 USDC | [`0x312184ef…7b7e`](https://lasna.reactscan.net/tx/0x312184ef8816167b16d04b7c5d27d650629efae35e82a45f1f0bf02b4ae07b7e) | [`0xb14d4b1b…26b1`](https://sepolia.basescan.org/tx/0xb14d4b1bb789b0be1d82fb416e19ce80853f2f2ccb21926d1bfb3749128126b1) · 1.5 USDC | 2 s |

### Pledge `0xD215549E328c6584AF1Da4e83Cd2bE6Fd548f4eb`

Created in [`0xc99a02bd…095d`](https://sepolia.basescan.org/tx/0xc99a02bd9f0749af49ab80dc5ed14d3a598b8f67b77a347a0200a7189c76095d) · 1 matches · pays `0xc41173c36258bF06aAD5CBbaB55fBc33da8c0481` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xd05c9645…1d2c`](https://unichain-sepolia.blockscout.com/tx/0xd05c96454b5c8070021ae19e22f13071442257359405d3ac9880591a94c41d2c) · 2 USDC | [`0x25a44d07…877d`](https://lasna.reactscan.net/tx/0x25a44d070e978de51824b0b6f7da7eb6c9da06d87864d432b694cdc463b0877d) | [`0x53d4bf46…b39f`](https://sepolia.basescan.org/tx/0x53d4bf46abee1c7f8e89a6c953fc49a8f2f907ea9def82b60d8db7edfb31b39f) · 2 USDC | 1 s |

### Pledge `0x58768581d68879D3EeE1e8984c8386F9cCe4e64f`

Created in [`0x5a2a155c…7e32`](https://sepolia.basescan.org/tx/0x5a2a155cb4ee839d7087b4554935adaa87a024b8ec0528d358a5299b83397e32) · 0 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

### Pledge `0x454E392ba2e80b0911D6725277fcac392B6Ec57A`

Created in [`0x15f2717f…90e3`](https://sepolia.basescan.org/tx/0x15f2717f7df7d7a2a72ca2e9832f8d1eeb91edf1bb05c04ce76348f8eb4d90e3) · 10 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xab5f0c60…810f`](https://unichain-sepolia.blockscout.com/tx/0xab5f0c6099644c739541c51847dc4699b97e56fe89494c8a5cced650eb49810f) · 2 USDC | [`0x273f0750…e4f3`](https://lasna.reactscan.net/tx/0x273f0750f1a1f5ba7c19ca7a773f9a38fa1e67f670dc6bea670c528b6047e4f3) | [`0x90dbf390…e9dc`](https://sepolia.basescan.org/tx/0x90dbf390469d479944a9721c564f86469e1246b47038f13e177fdd8aa96ee9dc) · 2 USDC | 1 s |
| 2 | Ethereum Sepolia [`0xf5d6ee6d…3dfc`](https://sepolia.etherscan.io/tx/0xf5d6ee6df2fee0bc4db29c9b98b8a0111b25fcb0619718b6f893608f4b573dfc) · 8 USDC | [`0x1194d1c5…f089`](https://lasna.reactscan.net/tx/0x1194d1c5c26a469fc03485d0358212c16238a37807f16b72716eed6f8cc4f089) | [`0x5211f540…d4ae`](https://sepolia.basescan.org/tx/0x5211f540df827dcb65fb7fda4a9e0ce2d3d93ae570b44289052930689cf7d4ae) · 5 USDC | 4 s |
| 3 | Unichain Sepolia [`0xf382a9d2…5603`](https://unichain-sepolia.blockscout.com/tx/0xf382a9d26bfabf80e1f55d35ea9e5874eabfb8030e951316ff796bd488855603) · 2 USDC | [`0xe87e6705…63ef`](https://lasna.reactscan.net/tx/0xe87e67056c93890eac90cde9f9bb2c1f344e01612bfa9f605a4820b9598d63ef) | [`0xe479a255…5f10`](https://sepolia.basescan.org/tx/0xe479a2555fea3b1ff94de7f005c693d92a8f42f745347d03c081e7ab18f25f10) · 2 USDC | 1 s |
| 4 | Unichain Sepolia [`0xecebe13c…1c7a`](https://unichain-sepolia.blockscout.com/tx/0xecebe13c86a335e66914c711f9d502f13c9c8810c63a295070a14d908cd61c7a) · 2 USDC | [`0x45b2613a…f728`](https://lasna.reactscan.net/tx/0x45b2613a96eee1dbcaaf4a7adccc4aea83d2dd653e6fbeb7c3838000df7ef728) | [`0x8ff10eee…51dd`](https://sepolia.basescan.org/tx/0x8ff10eee4002a52459ec86d41c944128f8895f0b28439d8d79612da79c7a51dd) · 2 USDC | 1 s |
| 5 | Unichain Sepolia [`0x6788fa56…eb64`](https://unichain-sepolia.blockscout.com/tx/0x6788fa5660e5d6fbcd73417b18b6385bf2ca29bfdbd58c8897f0042c72f5eb64) · 2 USDC | [`0x83c08f27…1fa3`](https://lasna.reactscan.net/tx/0x83c08f2791d631d15ea71853e7986fc797c14e7fcd7ffa289d62e1e8ae411fa3) | [`0x11c55637…7bc8`](https://sepolia.basescan.org/tx/0x11c556376c3991f6810633def709a256ff4a3d6dd1e292d5624924eef9457bc8) · 2 USDC | 2 s |
| 6 | Base Sepolia [`0x01d35e05…8304`](https://sepolia.basescan.org/tx/0x01d35e05710097c7f7b79da15bb422b3477583418ab1fd8dd1474de1dbe38304) · 1 USDC | [`0x70d24139…4ca8`](https://lasna.reactscan.net/tx/0x70d24139312bb3a40af7816ed94b82e6453014f2dc97c49e70f9721b6e154ca8) | [`0x6f31be1e…e09c`](https://sepolia.basescan.org/tx/0x6f31be1eefc00a1c4378b417479db37e3ca01f755302f417142fcda6bf65e09c) · 1 USDC | 0 s |
| 7 | Ethereum Sepolia [`0xa1505bf8…60a7`](https://sepolia.etherscan.io/tx/0xa1505bf8d8706995c3c61860029b56ce0b384a4345a1e7601e42e9c5f48360a7) · 2 USDC | [`0x61eacd14…9061`](https://lasna.reactscan.net/tx/0x61eacd14c1df1276b0b88a8aca9969fccf1c2bb89bb2b83221ff2381705e9061) | [`0x74e9f0d4…97f3`](https://sepolia.basescan.org/tx/0x74e9f0d405d292e8b2f90fa2113df67b4bb061320f02a18269cf76723dc297f3) · 2 USDC | 3 s |
| 8 | Base Sepolia [`0x4663be84…fe21`](https://sepolia.basescan.org/tx/0x4663be84aedb6e4a3366dbe5612ca6555b3c22d72f31cf49db630f6eca23fe21) · 1 USDC | [`0x273ea4db…8d52`](https://lasna.reactscan.net/tx/0x273ea4db5bdb3a82bb0640c95693382c0d25f4398d07a311b9007d493d118d52) | [`0x1f12e5a1…1439`](https://sepolia.basescan.org/tx/0x1f12e5a1efa43902b4ab69ae5dd9479ff1fb3d78a8bb8c058d442b87b09a1439) · 1 USDC | 1 s |
| 9 | Base Sepolia [`0x1f9c44b3…8f24`](https://sepolia.basescan.org/tx/0x1f9c44b3c06fc54525db4c3e03417c7971dc3dd5950945b211b1c0abbd568f24) · 2 USDC | [`0xfc9ff148…534a`](https://lasna.reactscan.net/tx/0xfc9ff1486e206cb513564cd439780a597e7bf9a81d8f431be6eaa6e1efc4534a) | [`0xa2c81e36…c354`](https://sepolia.basescan.org/tx/0xa2c81e36559aa6b5de6bed9d992ce6bf7eb9976e2f464e837a60dfc45669c354) · 2 USDC | 1 s |
| 10 | Base Sepolia [`0x2462f33b…e3ab`](https://sepolia.basescan.org/tx/0x2462f33b3ad271c0f56b10cef1db148355534071b429f14275f81f54a374e3ab) · 1 USDC | [`0x4eeaef2a…65a3`](https://lasna.reactscan.net/tx/0x4eeaef2a4bc0e1fb582fd446ead7813e853915cfe92368dd8fa83e3846bf65a3) | [`0x20a58833…5c73`](https://sepolia.basescan.org/tx/0x20a58833f5d7f8a6815166d983a12609bc60742ffb05e9a5987356a4d4ba5c73) · 1 USDC | 1 s |

## Challenge grants

| Invariant | What is checked | Checked | Result |
|---|---|---|---|
| I-15 | a challenge grant is paid at most once, through the callback proxy | 2 | pass |
| I-16 | the only USDC movement in an unlock is transferFrom(sponsor → payoutCause, grant) | 1 | pass |
| I-17 | an unlocked challenge's goal is met by gifts recounted from origin chains, independently of Lasna | 1 | pass |
| I-18 | a challenge expires at most once, only after its deadline and grace, through the proxy, and moves no USDC | 1 | pass |

| Challenge | Goal / grant | Outcome (Base Sepolia) | Raised (Lasna) | Recounted from origin chains |
|---|---|---|---|---|
| `0x5bf0E89F1F555366B8cCCC90e79BFBe3Ec8E5C5B` | 3 / 3 USDC | unlocked [`0x831c33cb…6cdd`](https://sepolia.basescan.org/tx/0x831c33cb91a8a8ccb503188a973408497a79b9f5fe0d7df5576f6e2b34766cdd) | 3 USDC | 3 USDC |
| `0xe7560a7316e35fd8F2c6D58708a3f21C412432c9` | 100 / 1 USDC | expired by Cron [`0xf8f793e2…cf86`](https://sepolia.basescan.org/tx/0xf8f793e27c59cbd541d11d11eb477aa9936695739f4350bc6fd4a49e42bfcf86) | — | — |

Median gift → match latency over 45 on-time matches: **1 s** (min 0 s, max 15 s), from block timestamps.
