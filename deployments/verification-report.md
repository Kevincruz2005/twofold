# Twofold verification report

Generated 2026-11-28T08:28:54.121Z by `pnpm verify` from on-chain data only: each factory's creation events, every
pledge's and challenge's events, the reactive contract's `GiftForwarded` on Lasna, each gift's origin receipt, each match's
Base Sepolia transaction, and, for challenge grants, an independent recount of the gifts on every watched chain.

**Result: all invariants hold.** 5 pledges, 42 matches, 4 challenge grants.

## Contracts: factory `0x96b08e110A0811990050BF911323333735Ab0917` · reactive `0x6b35aC22557276D46E952Ab932A01C74d57d15fd`

5 pledges, 42 matches, 5 skips.

| Invariant | What is checked | Checked | Result |
|---|---|---|---|
| I-1 | totalSpent ≤ totalCap whenever totalCap > 0 | 0 | pass |
| I-2 | within each period, Σ matches ≤ periodCap whenever periodCap > 0 | 42 | pass |
| I-3 | every match ≤ perGiftCap and ≤ gift × ratio | 42 | pass |
| I-4 | every match pays payoutCause; payoutCause never changes | 43 | pass |
| I-5 | each origin key matched at most once per pledge, and its origin log is Transfer(donor → cause, gift) of registered USDC | 42 | pass |
| I-6 | no match for a donor that is zero, a matcher, a pledge, the payout cause or that chain's cause | 42 | pass |
| I-7 | no match while status ≠ Active | 42 | pass |
| I-8 | every match was delivered through the callback proxy | 42 | pass |
| I-9 | the pledge's USDC balance is 0 | 5 | pass |
| I-10 | the only USDC movement in a match tx is transferFrom(matcher → payoutCause, m) | 42 | pass |
| I-11 | a gift paid after being owed is paid by its owedUntil | 4 | pass |
| I-12 | within each period, a donor's matches ≤ perDonorCap whenever it is set | 6 | pass |

### Pledge `0x409bA1Fa9F1E082D43Fa327367feC499f98ab64f`

Created in [`0xe75726c6…aaa2`](https://sepolia.basescan.org/tx/0xe75726c62be094f57b835e22df7273cf19a01fc53af7ba806b47acfac9fdaaa2) · 9 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0x2163f358…64c8`](https://unichain-sepolia.blockscout.com/tx/0x2163f358f13f0570092bd8ab3687e3448e237d4aadf3387febfddf1f064e64c8) · 2 USDC | [`0x9df87ed8…43c2`](https://lasna.reactscan.net/tx/0x9df87ed8570085b5859d62dea523b02d01676bf5dd230d492c254c78ca4d43c2) | [`0xfb930bff…70eb`](https://sepolia.basescan.org/tx/0xfb930bffa9b49310aeb34f363c479c7505946b3ffa6e67c9cfdc04dd266f70eb) · 2 USDC | 1 s |
| 2 | Ethereum Sepolia [`0xf929bb2d…4f33`](https://sepolia.etherscan.io/tx/0xf929bb2d4ee772761c7f462b6cdd5b6f66ddd1f530625da010784fbd42744f33) · 2 USDC | [`0xdb371f0f…95a6`](https://lasna.reactscan.net/tx/0xdb371f0f9512775f5759e41f60babec2f6ae46d6ec44210f1b6c86f5657895a6) | [`0x3dd90ad3…8882`](https://sepolia.basescan.org/tx/0x3dd90ad31499c70105ab645dec5481fb4820b46f39eeed30250e8e32e5818882) · 2 USDC | 2 s |
| 3 | Base Sepolia [`0x9fa61f38…e686`](https://sepolia.basescan.org/tx/0x9fa61f38ee9807adf50b659221592759c2312b4fdec7d159adc62b9f5a35e686) · 2 USDC | [`0x3463ac46…e77c`](https://lasna.reactscan.net/tx/0x3463ac468716ff962cb70754f6a03ac72bf7a960f6549c0b0a501ed39854e77c) | [`0x8961ee20…4fe8`](https://sepolia.basescan.org/tx/0x8961ee203b0830347d8bf762a1d480e4b25bdfe06d4c6ec251e2c04955114fe8) · 2 USDC | 0 s |
| 4 | Unichain Sepolia [`0x747d2bd1…422b`](https://unichain-sepolia.blockscout.com/tx/0x747d2bd14d93cee1c606d2c5badcaef5f7c736c02e259de15468ce21b136422b) · 4 USDC | [`0xbd18cff4…62e7`](https://lasna.reactscan.net/tx/0xbd18cff4a203185760130af22a7ec5d3e4bba51bb2e4ff570c72e634c12062e7) | [`0xf7285d1b…77ca`](https://sepolia.basescan.org/tx/0xf7285d1b1cd0a4188626516992b8748b5dfcc08cb0d22e9f738aadde30b977ca) · 4 USDC | 1 s |
| 5 | Ethereum Sepolia [`0x6f49b292…6b0c`](https://sepolia.etherscan.io/tx/0x6f49b292f38e41d7402993c0f9ed60525906f2acae080c0a3b6ca167a0ac6b0c) · 4 USDC | [`0xf058a969…08e7`](https://lasna.reactscan.net/tx/0xf058a969f9ccbeba3c948c184c0f7d8c2c42b4336df43b7a5b4a95f3321f08e7) | [`0xb1e98eef…8672`](https://sepolia.basescan.org/tx/0xb1e98eef0027a35567f74f05ee4b04ac7f95182566511767d8ee80262cc88672) · 4 USDC (owed, paid late) | 62 s |
| 6 | Ethereum Sepolia [`0x5d42cad2…a20b`](https://sepolia.etherscan.io/tx/0x5d42cad2d7f61f5af0418e4978fc3e45588ed0901c67441549f4e518c968a20b) · 2 USDC | [`0xf68f29a0…7629`](https://lasna.reactscan.net/tx/0xf68f29a0d2a9fc9848a7a860c10084ce344be54a8a9b2fe46e9668f322457629) | [`0xca08a48e…c503`](https://sepolia.basescan.org/tx/0xca08a48e5038c47586375863d54934af3cfc8114d9721abf023d2227e9e6c503) · 2 USDC (owed, paid late) | 56 s |
| 7 | Base Sepolia [`0xdddf9100…5a33`](https://sepolia.basescan.org/tx/0xdddf9100448df5af170655f33e3c3c85459910420ed658b88bee133588fb5a33) · 1 USDC | [`0xbbbb4253…124e`](https://lasna.reactscan.net/tx/0xbbbb42539e9663b48ed3caf21b195fd65d8d2335c03e417dad3e58ec9275124e) | [`0x552f9b29…c203`](https://sepolia.basescan.org/tx/0x552f9b2979421ecf74cbc31a653c27270424c96d8aad660517b42baa369dc203) · 1 USDC | 1 s |
| 8 | Unichain Sepolia [`0x31ba2d24…1fb5`](https://unichain-sepolia.blockscout.com/tx/0x31ba2d24da01955b18588e0d2b27ffc5d1393f28ecb214e61d6f2b9f782a1fb5) · 2 USDC | [`0xf7a5d963…66fa`](https://lasna.reactscan.net/tx/0xf7a5d963626df70f1e6ac13d4508b85e91705f32fd7e07f5bbd11c235c1466fa) | [`0x503c5eaa…5e45`](https://sepolia.basescan.org/tx/0x503c5eaa8cab62d9344454759addcd2bfa61aa8ab129069101aecc8fcad05e45) · 2 USDC | 1 s |
| 9 | Ethereum Sepolia [`0x8e76b931…952a`](https://sepolia.etherscan.io/tx/0x8e76b931ddd8eec65901170a624ea1650355ddd625e23580ec491da3f14a952a) · 2 USDC | [`0x7d2490ee…2124`](https://lasna.reactscan.net/tx/0x7d2490eed16f5b304a69bb0bc51b597c60644f552174c00ce276fe75bd782124) | [`0x24c6082a…2445`](https://sepolia.basescan.org/tx/0x24c6082a09502dd6735d1ed6956684f1242d168bb1de2f581973b4f44ae32445) · 2 USDC (owed, paid late) | 35 s |

### Pledge `0x4Ec0EADC99fE3360C87d997c8df434b9DbFe77bc`

Created in [`0xd59d65f0…0327`](https://sepolia.basescan.org/tx/0xd59d65f0b8807bfede29eb8d95ba718c5dd3f98cc09a06f0de1bb42aa1b60327) · 6 matches · pays `0xF2F02b510cB20E0F8B75A055669499C8D7e68A91` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0x2163f358…64c8`](https://unichain-sepolia.blockscout.com/tx/0x2163f358f13f0570092bd8ab3687e3448e237d4aadf3387febfddf1f064e64c8) · 2 USDC | [`0x9df87ed8…43c2`](https://lasna.reactscan.net/tx/0x9df87ed8570085b5859d62dea523b02d01676bf5dd230d492c254c78ca4d43c2) | [`0x441b33e5…b4a1`](https://sepolia.basescan.org/tx/0x441b33e52396ab8f93a11816dec5ba313e7c6359f9a7e5cbd1cd7e0d4c4ab4a1) · 1 USDC | 1 s |
| 2 | Ethereum Sepolia [`0xf929bb2d…4f33`](https://sepolia.etherscan.io/tx/0xf929bb2d4ee772761c7f462b6cdd5b6f66ddd1f530625da010784fbd42744f33) · 2 USDC | [`0xdb371f0f…95a6`](https://lasna.reactscan.net/tx/0xdb371f0f9512775f5759e41f60babec2f6ae46d6ec44210f1b6c86f5657895a6) | [`0x22ae0675…083e`](https://sepolia.basescan.org/tx/0x22ae06758f70afb5ff830387239dd9227635c562981b980c1ad0551a89c4083e) · 1 USDC | 2 s |
| 3 | Base Sepolia [`0x9fa61f38…e686`](https://sepolia.basescan.org/tx/0x9fa61f38ee9807adf50b659221592759c2312b4fdec7d159adc62b9f5a35e686) · 2 USDC | [`0x3463ac46…e77c`](https://lasna.reactscan.net/tx/0x3463ac468716ff962cb70754f6a03ac72bf7a960f6549c0b0a501ed39854e77c) | [`0x8e30ef90…270d`](https://sepolia.basescan.org/tx/0x8e30ef90d474c90f7dff0cd76e2cd15b6909686473f9d8edaaaaaf1474ea270d) · 1 USDC | 1 s |
| 4 | Unichain Sepolia [`0x747d2bd1…422b`](https://unichain-sepolia.blockscout.com/tx/0x747d2bd14d93cee1c606d2c5badcaef5f7c736c02e259de15468ce21b136422b) · 4 USDC | [`0xbd18cff4…62e7`](https://lasna.reactscan.net/tx/0xbd18cff4a203185760130af22a7ec5d3e4bba51bb2e4ff570c72e634c12062e7) | [`0x02188d8f…2d05`](https://sepolia.basescan.org/tx/0x02188d8f63e2ad4b2f7a69d3cecd397cf1a2158ff72447c7e6d28b7dc7892d05) · 1 USDC | 1 s |
| 5 | Unichain Sepolia [`0x31ba2d24…1fb5`](https://unichain-sepolia.blockscout.com/tx/0x31ba2d24da01955b18588e0d2b27ffc5d1393f28ecb214e61d6f2b9f782a1fb5) · 2 USDC | [`0xf7a5d963…66fa`](https://lasna.reactscan.net/tx/0xf7a5d963626df70f1e6ac13d4508b85e91705f32fd7e07f5bbd11c235c1466fa) | [`0xc5d2c9ac…7a80`](https://sepolia.basescan.org/tx/0xc5d2c9ac56b5819d61165b8a713534ad7fb32930e7b58c749a0f67e820b37a80) · 1 USDC | 1 s |
| 6 | Ethereum Sepolia [`0x8e76b931…952a`](https://sepolia.etherscan.io/tx/0x8e76b931ddd8eec65901170a624ea1650355ddd625e23580ec491da3f14a952a) · 2 USDC | [`0xabaa372d…f1ff`](https://lasna.reactscan.net/tx/0xabaa372d7747d25d44af4c8dd1ee94ad3b1aeefdb7d01a54723a9ef2cc6df1ff) | [`0xe3d900f1…88ea`](https://sepolia.basescan.org/tx/0xe3d900f19abcc30c700c321a55010205aac5949c700da90e3d68a847728a88ea) · 1 USDC | 2 s |

### Pledge `0x1c001746071d38De7132D68438e1bDF91e657EB4`

Created in [`0x7002147c…2cd7`](https://sepolia.basescan.org/tx/0x7002147c04fc8eb94e81a7b3716e52429985d3769724c747f8bfccccceb12cd7) · 2 matches · pays `0xc41173c36258bF06aAD5CBbaB55fBc33da8c0481` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xcb73e438…b274`](https://unichain-sepolia.blockscout.com/tx/0xcb73e4384993ea8c0b8de5448959516b66bbdb7a57313c75a5084cabfc72b274) · 1 USDC | [`0xd50fa727…4100`](https://lasna.reactscan.net/tx/0xd50fa727bf7560d3d2b756f4b942610d501a0c1b19a49c72a38bf1daa4c34100) | [`0x3da5ccd9…3f9b`](https://sepolia.basescan.org/tx/0x3da5ccd99fd64c7cb99a843320428020cd0682cc3269b0d3a91a16c34b7f3f9b) · 1 USDC | 1 s |
| 2 | Unichain Sepolia [`0x08537487…958f`](https://unichain-sepolia.blockscout.com/tx/0x085374877b67179601dfce8ba838b82ec08110c42437778978c60409e12c958f) · 1 USDC | [`0xfc430a9b…e250`](https://lasna.reactscan.net/tx/0xfc430a9b81a33fc7aec8397f438d36085008e5f8be2075c02b3881f1652ce250) | [`0x2da47b72…d412`](https://sepolia.basescan.org/tx/0x2da47b72640529e1064cd5b6cd5e8e0a2503b89d23fc29969afcb2c85de5d412) · 1 USDC | 52 s |

### Pledge `0xc4fCFB1AF12c0f382656A67a7cbdC4DA0d740AA0`

Created in [`0xbe70560b…1ed1`](https://sepolia.basescan.org/tx/0xbe70560b86e78a6b89b7871670566c444e7cbd7a22bf3c3957344a157f631ed1) · 24 matches · pays `0x021537951BCcA194251F50aCCf832a55dFfec95E` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Unichain Sepolia [`0xc6263fe6…0e85`](https://unichain-sepolia.blockscout.com/tx/0xc6263fe60e676fc5a1fe510e5bf1984290389c528acee7af6448d7d2dd9b0e85) · 1 USDC | [`0x9232ade6…2b8f`](https://lasna.reactscan.net/tx/0x9232ade6dcf0e7259f60f498ca135949819a97f36b4ef1d74657e07d86c02b8f) | [`0xb48c110b…c183`](https://sepolia.basescan.org/tx/0xb48c110bdb74a591087463893dbc7eeab5cd7af217b9c89dba3bc324eb3bc183) · 1 USDC | 1 s |
| 2 | Ethereum Sepolia [`0x6cf99655…4689`](https://sepolia.etherscan.io/tx/0x6cf99655d216f25f1b4ccfd41652620efbb393fd16753873aafb007f85f64689) · 1 USDC | [`0x0515ed24…428b`](https://lasna.reactscan.net/tx/0x0515ed24512b538bb693ef8d237138e0777b3c39edd71d9691b7c9d7e612428b) | [`0x09974acd…ebf4`](https://sepolia.basescan.org/tx/0x09974acd5b15c70b350d1394429d6643850633424436925d01301c23b6c5ebf4) · 1 USDC | 3 s |
| 3 | Base Sepolia [`0x39bd6d05…52e7`](https://sepolia.basescan.org/tx/0x39bd6d0515aede8125ce8fedbaee9a59892504d64a520505e0649467e8dd52e7) · 1 USDC | [`0x57626c6b…81c5`](https://lasna.reactscan.net/tx/0x57626c6beca0176f44beec7464aa8ac7caff0cdd984bbabde6262940962781c5) | [`0x12a2cfd3…e81c`](https://sepolia.basescan.org/tx/0x12a2cfd3a287f3aaf5dbe321e9328003a073fa7056c00a784b2e9a79e032e81c) · 1 USDC | 1 s |
| 4 | Unichain Sepolia [`0xf621ab38…2ab1`](https://unichain-sepolia.blockscout.com/tx/0xf621ab389380ca5e59960d42c64fe278000ad728d37eb6a4978c1f2c3ca42ab1) · 1 USDC | [`0x33d77bf2…93e9`](https://lasna.reactscan.net/tx/0x33d77bf2ba222838f3829a6142a5850aecc9965b791e437123482464864f93e9) | [`0x34181eb8…79d3`](https://sepolia.basescan.org/tx/0x34181eb8c6d9c140b861258b189851c91430f079a61103f0fe78e999da4879d3) · 1 USDC | 1 s |
| 5 | Ethereum Sepolia [`0x076984d1…918a`](https://sepolia.etherscan.io/tx/0x076984d164c138de36790816883182228bd90601d3251a9d08daefbee34e918a) · 1 USDC | [`0x34a6fb09…6eeb`](https://lasna.reactscan.net/tx/0x34a6fb098d6c279cd1a543026c9aecabbc5494abcd22d1c29a6bb8b06a396eeb) | [`0x927bf27d…0dd4`](https://sepolia.basescan.org/tx/0x927bf27d58cc3487e6e6028de1f3acb451217630b81af815f23015abbfce0dd4) · 1 USDC | 1 s |
| 6 | Base Sepolia [`0x0753f066…10d2`](https://sepolia.basescan.org/tx/0x0753f0667b1aa5884f1cd434fe1c7aedc32cd65492a9497e868b938eb6b710d2) · 1 USDC | [`0xa16cf698…5600`](https://lasna.reactscan.net/tx/0xa16cf69846ba5afd054536c47c09105608a3727ff8c8abc7c50b38d283bd5600) | [`0x494c3907…979a`](https://sepolia.basescan.org/tx/0x494c39077ee49e5ef2a15353363d55de14b56675e96e944af2b83de92d31979a) · 1 USDC | 2 s |
| 7 | Unichain Sepolia [`0x00ecbbb9…6ac4`](https://unichain-sepolia.blockscout.com/tx/0x00ecbbb978bab769cc4484d0864c0bc415b8dbaf56fda61006543c335d946ac4) · 1 USDC | [`0xd80d9168…fc61`](https://lasna.reactscan.net/tx/0xd80d9168040325793c6aa3d2a2a3c971836b6580dd14362a2c40d8a53a03fc61) | [`0x687bb7dd…d387`](https://sepolia.basescan.org/tx/0x687bb7dd5a6d0bb5416ad5a74e7a57e67cceb688bc116e3c55cb3189c9c9d387) · 1 USDC | 2 s |
| 8 | Ethereum Sepolia [`0xa3657671…b522`](https://sepolia.etherscan.io/tx/0xa365767118fe4a30fd606daff255eb90f1adebdc40f49af025caa4c0c802b522) · 1 USDC | [`0x7af98f0b…eb56`](https://lasna.reactscan.net/tx/0x7af98f0b534ec2e9b829ddde8f002abb718f179e2dc4f573c1edd5c6ec80eb56) | [`0xd071f400…d896`](https://sepolia.basescan.org/tx/0xd071f400e2e04753984d37ba830d68fd274e3d3fea73ab9eb3d6342d4095d896) · 1 USDC | 1 s |
| 9 | Base Sepolia [`0xc86c7d1a…3e03`](https://sepolia.basescan.org/tx/0xc86c7d1add857653a8a5d3d4cade621b605246dc775b653b81a7f005931b3e03) · 1 USDC | [`0x5d17f915…1555`](https://lasna.reactscan.net/tx/0x5d17f915107b8bc074bad2022a6cf1612301213e4b50fe7b73de6aa2e0df1555) | [`0x873fc088…ad1b`](https://sepolia.basescan.org/tx/0x873fc088daf89fcdd1239475d69b81ab9b6290d16a85088c5c063e594697ad1b) · 1 USDC | 1 s |
| 10 | Unichain Sepolia [`0xf8bf8c5d…32cd`](https://unichain-sepolia.blockscout.com/tx/0xf8bf8c5dae857367fedad5819e3e5ce26c5a64e1575a736ee112916f7ccd32cd) · 1 USDC | [`0xcee0b4af…6d59`](https://lasna.reactscan.net/tx/0xcee0b4afd1316ac24faff592afedd106ae3abb832244684df6e9751d607b6d59) | [`0xa0d3aad1…8541`](https://sepolia.basescan.org/tx/0xa0d3aad1f75c850cdd1b8546667b81df101d3dced2db0ad2a8aa7cd3f22b8541) · 1 USDC | 1 s |
| 11 | Ethereum Sepolia [`0xf29124f3…11e0`](https://sepolia.etherscan.io/tx/0xf29124f3764f5f93515c1be16ea8be38823b73c6036fc6d5122794cb4e8711e0) · 1 USDC | [`0x97342041…82b1`](https://lasna.reactscan.net/tx/0x9734204181c075830ab11ece68ab7aac1a1f8a74ab06a4a318f2a64139d882b1) | [`0x8814cf69…3d03`](https://sepolia.basescan.org/tx/0x8814cf693c123102ee094e96c0f4b0ec327e3124bc59d0ec6e03453b19f33d03) · 1 USDC | 3 s |
| 12 | Base Sepolia [`0xa488b137…d5d8`](https://sepolia.basescan.org/tx/0xa488b13761ed8291c9fc25998aa186b9146116821180cae76e4fc2f8159ed5d8) · 1 USDC | [`0x10aa2f22…f3a1`](https://lasna.reactscan.net/tx/0x10aa2f220b34b3eb4a81ba79ab3e8550f4bf2deab5df1e6f6e466fcadde5f3a1) | [`0x5c7f23f5…999f`](https://sepolia.basescan.org/tx/0x5c7f23f5442507cedd93171298486be2819b351f245636f6caca8c2330e1999f) · 1 USDC | 1 s |
| 13 | Unichain Sepolia [`0x83872ee5…4c11`](https://unichain-sepolia.blockscout.com/tx/0x83872ee5bb880b1911c91b2f88978c2478f02de9a7749a6eaf0bf867beda4c11) · 1 USDC | [`0x3feab8fe…8762`](https://lasna.reactscan.net/tx/0x3feab8fea40c5723b03e234317ff264ed69ff5026e3d0c93b9de4b741a028762) | [`0xe6ec4993…2acb`](https://sepolia.basescan.org/tx/0xe6ec4993a7fddd7247507263065ed7599ae6c57815b0817b758c76b0a5df2acb) · 1 USDC | 1 s |
| 14 | Ethereum Sepolia [`0x069e8a45…2df9`](https://sepolia.etherscan.io/tx/0x069e8a454e42ef9cac5ab6ec187fd7a9f7eb8ec6432043e70084297b5af22df9) · 1 USDC | [`0x6e453728…d96c`](https://lasna.reactscan.net/tx/0x6e453728762d2ec4522d7bcaed856b196a65718fa5c0775d24ddcc3ec2c7d96c) | [`0x11b5f383…4b95`](https://sepolia.basescan.org/tx/0x11b5f383777453516484595df9ad975e44883c4a7d39475e21b3151fda414b95) · 1 USDC | 1 s |
| 15 | Base Sepolia [`0x824757ce…9329`](https://sepolia.basescan.org/tx/0x824757ce374ef69c7290f8854e30ed1297b7a14a826a6539fec1c88e5fbc9329) · 1 USDC | [`0x4f95ad46…4652`](https://lasna.reactscan.net/tx/0x4f95ad46e0828af7079bf0f3ff7f8f5ccc4bfef1100990a69c726356bbdf4652) | [`0xbd2601be…dd71`](https://sepolia.basescan.org/tx/0xbd2601be426e1ca1b2ced7cfc1bcd8abb0adb1690f0521baa59132d2a9f2dd71) · 1 USDC | 1 s |
| 16 | Unichain Sepolia [`0xe77a80ad…d867`](https://unichain-sepolia.blockscout.com/tx/0xe77a80adc34252b40b9925b2a5343eb34e0fc519520b5ec11adc963725b1d867) · 1 USDC | [`0x20adf491…c389`](https://lasna.reactscan.net/tx/0x20adf4913179566540189d2edbdcd85701e30d538b5a0d570db701530134c389) | [`0xce2ad535…91c3`](https://sepolia.basescan.org/tx/0xce2ad535f275153404f7b24b9a0d68c79df64c3cf0fcb01b1f6b54ba757e91c3) · 1 USDC | 1 s |
| 17 | Ethereum Sepolia [`0x04ef4309…3df2`](https://sepolia.etherscan.io/tx/0x04ef43098ad0dc5cc9004d959e525f32b65bf7a3a2cdecd5236111896c3e3df2) · 1 USDC | [`0x890770db…839b`](https://lasna.reactscan.net/tx/0x890770db2afd77d6141863962cc32a4c689a2983b9a37ae543b0c88a751b839b) | [`0xbada311a…000c`](https://sepolia.basescan.org/tx/0xbada311adb3a4e5ce1554e0d83bd47b128910050f27afe82c71e9c1b0b26000c) · 1 USDC | 2 s |
| 18 | Base Sepolia [`0x91aba2bb…8418`](https://sepolia.basescan.org/tx/0x91aba2bb80c67ba68928f7bf4427b5556a25ee94206be58d5cdbe82316f78418) · 1 USDC | [`0x1cc4229e…9b65`](https://lasna.reactscan.net/tx/0x1cc4229e037fa4838780977cfc46157e213ba2d1fe77470fe9ba73629a529b65) | [`0x34872266…9f0b`](https://sepolia.basescan.org/tx/0x34872266c000d4404093971376b1e96aa8aeb63d5760fb29060050f278a89f0b) · 1 USDC | 2 s |
| 19 | Unichain Sepolia [`0xd668bdb8…f2c6`](https://unichain-sepolia.blockscout.com/tx/0xd668bdb81a4b7050722a61b470703055cb686d596286ac5c448f776ba145f2c6) · 1 USDC | [`0x6a8a635d…3ec4`](https://lasna.reactscan.net/tx/0x6a8a635de6015f12b73ae25532dc8fab8390c77718eb59e1941f337862ac3ec4) | [`0x81b642e4…ef44`](https://sepolia.basescan.org/tx/0x81b642e4d4fe96bd0bc67799bc0d2932e48aa3e3213b86167980ad9b8ca5ef44) · 1 USDC | 1 s |
| 20 | Ethereum Sepolia [`0xfea55c37…1b71`](https://sepolia.etherscan.io/tx/0xfea55c373af0c6fdee7c3420446869eb1dae0281f0b4fe934c917fdf021d1b71) · 1 USDC | [`0x22ba0142…e518`](https://lasna.reactscan.net/tx/0x22ba014290b6c6b6a036f37e6449ae9274844ad54e44e949b32d4e840b2ee518) | [`0x36a2405b…232a`](https://sepolia.basescan.org/tx/0x36a2405bd49f0c4bb97f4dee05f09deb370991a5ce1a89fe8e4b851ce3f2232a) · 1 USDC | 2 s |
| 21 | Base Sepolia [`0x62efc9d1…6723`](https://sepolia.basescan.org/tx/0x62efc9d1e42511c0bbe2730dfe4c7cfb338115d0c541443232057a7245816723) · 1 USDC | [`0x0eec6174…8de0`](https://lasna.reactscan.net/tx/0x0eec617424037fbd04e1cc3ffe1b988de79369bf98553446e2a2c59f15b38de0) | [`0x01592054…c639`](https://sepolia.basescan.org/tx/0x015920547360285d68bdbbd95422aecc670fb1a75cf06ea645028ffeb5f3c639) · 1 USDC | 1 s |
| 22 | Unichain Sepolia [`0x914f208d…0b86`](https://unichain-sepolia.blockscout.com/tx/0x914f208d072ffc92bb455df0ad637c80c947b905d3d7c820188c2d17940e0b86) · 1 USDC | [`0x6287a04e…e9f3`](https://lasna.reactscan.net/tx/0x6287a04e2899ddd4fa0f193c10d58f74092da818d4bc8ea3e8e2088791a3e9f3) | [`0x838b919d…8326`](https://sepolia.basescan.org/tx/0x838b919d038eb0354a0f3979115de811900a9dd6ac784f56b6a7b1ba9b628326) · 1 USDC | 1 s |
| 23 | Ethereum Sepolia [`0x338016ed…4fa1`](https://sepolia.etherscan.io/tx/0x338016eda61df56ae33843e87d5d1c817e19ace7319290c84bf0176ddbdc4fa1) · 1 USDC | [`0x939a903d…6464`](https://lasna.reactscan.net/tx/0x939a903de82c9e5d267011c3687af6d197ef55020eaf0de45a1ef40e7ddb6464) | [`0x9ce57d22…f989`](https://sepolia.basescan.org/tx/0x9ce57d22c98e2278e4d5b1a64474d22992b05bab33aabc736ea467449b9bf989) · 1 USDC | 2 s |
| 24 | Base Sepolia [`0xe3104b73…ece5`](https://sepolia.basescan.org/tx/0xe3104b7385dba3577b185726495ce707ecb801001a8a44d089aea1b8579bece5) · 1 USDC | [`0x46d071ee…b012`](https://lasna.reactscan.net/tx/0x46d071ee6ddffbc66ac867308084dee8711e8c49d8b112632948fa10f983b012) | [`0x36e1d1fc…e826`](https://sepolia.basescan.org/tx/0x36e1d1fc1ea530b766a916f4eef574b81a38af67d43772c5c7a091a7d4dbe826) · 1 USDC | 2 s |

### Pledge `0xa92f953A1E1aEb1421b9d5c850d51C6d969f3ab2`

Created in [`0x6f5b6898…cb5d`](https://sepolia.basescan.org/tx/0x6f5b6898cb86e45ff92bfee300a2d41e1c743c55ac7f6cef8dacd3c70773cb5d) · 1 matches · pays `0x651ad322C5e7941e6fd935ad79fcA8DafE0E3121` · USDC held by the pledge: 0

| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |
|---|---|---|---|---|
| 1 | Base Sepolia [`0x6172b457…187a`](https://sepolia.basescan.org/tx/0x6172b45740bb2d0728b315830bc70888a9d70459a63bcbc0f5784add35dd187a) · 1 USDC | [`0xfe2d4c56…f875`](https://lasna.reactscan.net/tx/0xfe2d4c568623e6ff979e37eeb46a917486e5c3e7588ac6014275e4b857c9f875) | [`0x18c622c2…96fb`](https://sepolia.basescan.org/tx/0x18c622c2c736c6e58d9d02f20354c358d0ea3a5ebff9ce32d0f305c8e86596fb) · 1 USDC (owed, paid late) | 29 s |

## Challenge grants

| Invariant | What is checked | Checked | Result |
|---|---|---|---|
| I-13 | a challenge grant is paid at most once, through the callback proxy | 4 | pass |
| I-14 | the only USDC movement in an unlock is transferFrom(sponsor → payoutCause, grant) | 2 | pass |
| I-15 | an unlocked challenge's goal and donor count are met by gifts recounted from origin chains, applying the donor rules, independently of Lasna | 2 | pass |
| I-16 | a challenge expires at most once, only after its deadline and grace, through the proxy, and moves no USDC | 1 | pass |

| Challenge | Goal / grant | Outcome (Base Sepolia) | Raised (Lasna) | Recounted from origin chains |
|---|---|---|---|---|
| `0xA146AfB3e83C535fE7C1eFcaFe99C4f1bCA7799A` | 3 / 1 USDC | expired by Cron [`0x11c2f719…295a`](https://sepolia.basescan.org/tx/0x11c2f719de3c8cf3fe7c7513467883218242098e9932b7d780f6992be9a8295a) | — | — |
| `0x0d24ba3b2B0bc97a9ccf47416143Dc7fBEd0dF2B` | 3 / 3 USDC | unlocked [`0xc55832bb…1ffc`](https://sepolia.basescan.org/tx/0xc55832bbb2c8e258dd19ffe26729f2aeeb7ce161d693cf2ef9119ffae8ca1ffc) | 3 USDC | 3 USDC |
| `0x16992376b8ba4fA2A2451a0e9A192Ac35BBc5F44` | 2 / 1 USDC | unlocked [`0x50785456…1f1b`](https://sepolia.basescan.org/tx/0x50785456dcab02248f08d5519671f29e1ede49f203aaee3c7c3b1cbae32e1f1b) | 2 USDC | 2 USDC |
| `0x67D5A5ECC32cCF7b64EF841e5D55687CF997a000` | 1 / 1 USDC | open | — | — |

Median gift → match latency over 38 on-time matches: **1 s** (min 0 s, max 52 s), from block timestamps.
