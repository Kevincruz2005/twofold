# Twofold verification report

Generated 2026-11-25T03:28:59.001Z by `pnpm verify` from on-chain data only: each factory's creation events, every
pledge's and challenge's events, the reactive contract's `GiftForwarded` on Lasna, each gift's origin receipt, each match's
Base Sepolia transaction, and, for challenge grants, an independent recount of the gifts on every watched chain.

**Result: all invariants hold.** 4 pledges, 23 matches, 2 challenge grants.

## Contracts: factory `0x79cDba7b821Fcbdf35B7815E9bFe48507D757653` · reactive `0x155B215cB4d937757D136Eea25963F31702D5DDF`

4 pledges, 23 matches, 2 skips.

| Invariant | What is checked | Checked | Result |
|---|---|---|---|
| I-1 | totalSpent ≤ totalCap whenever totalCap > 0 | 0 | pass |
| I-2 | within each period, Σ matches ≤ periodCap whenever periodCap > 0 | 23 | pass |
| I-3 | every match ≤ perGiftCap and ≤ gift × ratio | 23 | pass |
| I-4 | every match pays payoutCause; payoutCause never changes | 23 | pass |
| I-5 | each origin key matched at most once per pledge, and its origin log is Transfer(donor → cause, gift) of registered USDC | 23 | pass |
| I-6 | no match for a donor that is zero, a matcher, a pledge, the payout cause or that chain's cause | 23 | pass |
| I-7 | no match while status ≠ Active | 23 | pass |
| I-8 | every match was delivered through the callback proxy | 23 | pass |
| I-9 | the pledge's USDC balance is 0 | 4 | pass |
| I-10 | the only USDC movement in a match tx is transferFrom(matcher → payoutCause, m) | 23 | pass |
| I-11 | a gift paid after being owed is paid by its owedUntil | 2 | pass |
| I-14 | within each period, a donor's matches ≤ perDonorCap whenever it is set | 4 | pass |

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

Created in [`0xa59dd31a…bf89`](https://sepolia.basescan.org/tx/0xa59dd31a42245eb14467e38db2629145bc4f9929c21c6af0581003286317bf89) · 12 matches · pays `0x021537951BCcA194251F50aCCf832a55dFfec95E` · USDC held by the pledge: 0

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
| 10 | Unichain Sepolia [`0xce47baee…abe1`](https://unichain-sepolia.blockscout.com/tx/0xce47baee6da0d10a91d9ec9b8adbbcc421633c37fa428bbb7e4e36eddaeaabe1) · 1 USDC | [`0xf0603ed2…035b`](https://lasna.reactscan.net/tx/0xf0603ed2e2babc273a493d657dcb6b56b475612de3ec1bc3a0cb155f27b4035b) | [`0xac48c68f…07a2`](https://sepolia.basescan.org/tx/0xac48c68f6ffbc5782e141eeae498cba3d09eeb3d23d0e9b2c52f08d0281a07a2) · 1 USDC | 1 s |
| 11 | Ethereum Sepolia [`0xc02cfeca…dc1a`](https://sepolia.etherscan.io/tx/0xc02cfeca9d6e52d57b1a8ea76658d2eada02fa25df8d75ae2d25c7eb4a87dc1a) · 1 USDC | [`0x97e080cb…9efa`](https://lasna.reactscan.net/tx/0x97e080cb10b944b4f1e730d591826ebc1d5080fec782a5757b0db5eb70ec9efa) | [`0xbf7357f2…d5ad`](https://sepolia.basescan.org/tx/0xbf7357f228a78f7b0dc49c0791d693b1b62189e99bdcecee2235329b8270d5ad) · 1 USDC | 1 s |
| 12 | Base Sepolia [`0x01821d4d…ea6b`](https://sepolia.basescan.org/tx/0x01821d4db1ebd8c1329d5def0c1c2f215d03eef1d8dc1c58320e4d985bf1ea6b) · 1 USDC | [`0xb6f153cc…4d4f`](https://lasna.reactscan.net/tx/0xb6f153cc60a181b6f034e831f66ab9ee2b08543cfb0ac5e1028d763aac724d4f) | [`0xcf369f49…7c93`](https://sepolia.basescan.org/tx/0xcf369f491e7c7b4d35f758ef785f8a86d292b9d4f80873fbf962ad03cfdd7c93) · 1 USDC | 0 s |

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

Median gift → match latency over 21 on-time matches: **1 s** (min 0 s, max 15 s), from block timestamps.
