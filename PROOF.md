# Proof of work on testnets

Every contract address and transaction behind Twofold's live runs, in the order they happened.
The same data in machine-readable form is in [`deployments/testnet.json`](deployments/testnet.json).

Explorers: Base Sepolia `https://sepolia.basescan.org`, Lasna `https://lasna.reactscan.net`, Ethereum Sepolia `https://sepolia.etherscan.io`.

## Contracts

`TwofoldReactive`, `TwofoldChallengeReactive` and `TwofoldChallengeFactory` are an exact match on Sourcify; `TwofoldFactory` verifies as a (non-exact) `match`.

| Contract | Chain | Address | Deploy tx |
|---|---|---|---|
| `TwofoldReactive` | Lasna | [`0x6b35aC22557276D46E952Ab932A01C74d57d15fd`](https://lasna.reactscan.net/address/0x6b35aC22557276D46E952Ab932A01C74d57d15fd) | [`0x14825cf0…1017`](https://lasna.reactscan.net/tx/0x14825cf00ed86d557f03bebd98ea39a90c65b4b08541b1bf3578515341581017) |
| `TwofoldChallengeReactive` | Lasna | [`0x8e1AA43C548B705844d3880DD70dB9DffF67D01E`](https://lasna.reactscan.net/address/0x8e1AA43C548B705844d3880DD70dB9DffF67D01E) | [`0x60c865b8…6d6b`](https://lasna.reactscan.net/tx/0x60c865b88bae1ff0780306ddbea1d133d0531ba72a0cfb14ad95f378d9cd6d6b) |
| `TwofoldFactory` | Base Sepolia | [`0x96b08e110A0811990050BF911323333735Ab0917`](https://sepolia.basescan.org/address/0x96b08e110A0811990050BF911323333735Ab0917) | [`0x25a08e7c…414f`](https://sepolia.basescan.org/tx/0x25a08e7c38a8d774f5f168552ca7673da680bafb0cd5dbb0de74942ce604414f) |
| `TwofoldChallengeFactory` | Base Sepolia | [`0x8d19E722e7030B8E325Ef5a895b0f4F1501cff45`](https://sepolia.basescan.org/address/0x8d19E722e7030B8E325Ef5a895b0f4F1501cff45) | [`0x9c8e68a4…d6f9`](https://sepolia.basescan.org/tx/0x9c8e68a476630820db49cee9b446f94cd1371c118ce2605e467653555231d6f9) |

Setup: `setFactory` [`0x745c4d91…f935`](https://lasna.reactscan.net/tx/0x745c4d91be6e39976606f7a97349ba7f719f36d849b37bd677deda5e93d5f935), `setFactories` [`0x33f83a37…ebe5`](https://lasna.reactscan.net/tx/0x33f83a37956585232df03f293d85594e96f7715d8daf4cabecb3a020ad87ebe5), `setChallengeFactory` [`0xdd02c771…2ce4`](https://sepolia.basescan.org/tx/0xdd02c7714d0d2a227842aba76aba0a2fd9c59faf54cd89e3408d4874088d2ce4), `registerUsdc` ×3 [`0xc6fc1587…dee7`](https://sepolia.basescan.org/tx/0xc6fc1587b99526588b1b169c867213a631d17ef25b9a4299ee8122638301dee7), [`0x190ec089…1fc6`](https://sepolia.basescan.org/tx/0x190ec08986388eff9c150cdd6499349bc3f465293229cd481ccdc1fcf5e51fc6), [`0x26ed862d…c5fe`](https://sepolia.basescan.org/tx/0x26ed862d01e43207e933b81b8d8af1cd6396f6066f2f531776df7b9cb2c6c5fe).

## Runs

Each run lists every transaction in causal order; the app's `/tour` shows the same.

### One gift, two sponsors (Unichain)

`two-sponsors-unichain`

1. gift 2 USDC on Unichain Sepolia · [`0x2163f358…64c8`](https://unichain-sepolia.blockscout.com/tx/0x2163f358f13f0570092bd8ab3687e3448e237d4aadf3387febfddf1f064e64c8)
2. Lasna · [`0x9df87ed8…43c2`](https://lasna.reactscan.net/tx/0x9df87ed8570085b5859d62dea523b02d01676bf5dd230d492c254c78ca4d43c2)
3. Matched 2 USDC · [`0xfb930bff…70eb`](https://sepolia.basescan.org/tx/0xfb930bffa9b49310aeb34f363c479c7505946b3ffa6e67c9cfdc04dd266f70eb)
4. Matched 1 USDC · [`0x441b33e5…b4a1`](https://sepolia.basescan.org/tx/0x441b33e52396ab8f93a11816dec5ba313e7c6359f9a7e5cbd1cd7e0d4c4ab4a1)

Gift → match: 1 s.

### One gift, two sponsors (Ethereum)

`two-sponsors-sepolia`

1. gift 2 USDC on Ethereum Sepolia · [`0xf929bb2d…4f33`](https://sepolia.etherscan.io/tx/0xf929bb2d4ee772761c7f462b6cdd5b6f66ddd1f530625da010784fbd42744f33)
2. Lasna · [`0xdb371f0f…95a6`](https://lasna.reactscan.net/tx/0xdb371f0f9512775f5759e41f60babec2f6ae46d6ec44210f1b6c86f5657895a6)
3. Matched 2 USDC · [`0x3dd90ad3…8882`](https://sepolia.basescan.org/tx/0x3dd90ad31499c70105ab645dec5481fb4820b46f39eeed30250e8e32e5818882)
4. Matched 1 USDC · [`0x22ae0675…083e`](https://sepolia.basescan.org/tx/0x22ae06758f70afb5ff830387239dd9227635c562981b980c1ad0551a89c4083e)

Gift → match: 2 s.

### One gift, two sponsors (Base)

`two-sponsors-base`

1. gift 2 USDC on Base Sepolia · [`0x9fa61f38…e686`](https://sepolia.basescan.org/tx/0x9fa61f38ee9807adf50b659221592759c2312b4fdec7d159adc62b9f5a35e686)
2. Lasna · [`0x3463ac46…e77c`](https://lasna.reactscan.net/tx/0x3463ac468716ff962cb70754f6a03ac72bf7a960f6549c0b0a501ed39854e77c)
3. Matched 2 USDC · [`0x8961ee20…4fe8`](https://sepolia.basescan.org/tx/0x8961ee203b0830347d8bf762a1d480e4b25bdfe06d4c6ec251e2c04955114fe8)
4. Matched 1 USDC · [`0x8e30ef90…270d`](https://sepolia.basescan.org/tx/0x8e30ef90d474c90f7dff0cd76e2cd15b6909686473f9d8edaaaaaf1474ea270d)

Gift → match: 1 s.

### Per-donor cap clips sponsor B

`per-donor-cap-clips`

1. gift 4 USDC on Unichain Sepolia · [`0x747d2bd1…422b`](https://unichain-sepolia.blockscout.com/tx/0x747d2bd14d93cee1c606d2c5badcaef5f7c736c02e259de15468ce21b136422b)
2. Lasna · [`0xbd18cff4…62e7`](https://lasna.reactscan.net/tx/0xbd18cff4a203185760130af22a7ec5d3e4bba51bb2e4ff570c72e634c12062e7)
3. Matched 4 USDC · [`0xf7285d1b…77ca`](https://sepolia.basescan.org/tx/0xf7285d1b1cd0a4188626516992b8748b5dfcc08cb0d22e9f738aadde30b977ca)
4. Matched 1 USDC · [`0x02188d8f…2d05`](https://sepolia.basescan.org/tx/0x02188d8f63e2ad4b2f7a69d3cecd397cf1a2158ff72447c7e6d28b7dc7892d05)

Gift → match: 1 s.

### Wallet refill pays an owed gift

`wallet-refill-pays-owed-gift`

1. sponsor A moves 13 USDC out of its wallet, leaving 1 (less than the 4 USDC match) · [`0x9456b225…e72f`](https://sepolia.basescan.org/tx/0x9456b225af5b7685dbe6c6388ce23e8ba3f37ad160bb1b3ad9a5c396178fe72f)
2. a donor gives 4 USDC on Ethereum Sepolia · [`0x6f49b292…6b0c`](https://sepolia.etherscan.io/tx/0x6f49b292f38e41d7402993c0f9ed60525906f2acae080c0a3b6ca167a0ac6b0c)
3. Lasna forwards the gift to sponsor A · [`0x26ba01a9…567d`](https://lasna.reactscan.net/tx/0x26ba01a93257592a3dc168546cf2329a2cfec4929f533d0573d224bf2d07567d)
4. sponsor A: MatchSkipped(InsufficientBalance) + MatchOwed (owed 14 days) · [`0x6e35011a…587b`](https://sepolia.basescan.org/tx/0x6e35011aecafa577ab2b8c77942cb15552c671092bdb1dc003d1ee5c355e587b)
5. Lasna holds the owed gift (GiftHeld) · [`0x53946a2d…77fc`](https://lasna.reactscan.net/tx/0x53946a2da928d019e613c728ff8d5a92bb0ac3774c31f1efed44f624d43e77fc)
6. 13 USDC arrives in the matcher's wallet (a plain transfer) · [`0x1cbdaec2…55cb`](https://sepolia.basescan.org/tx/0x1cbdaec2908f8ea181ce76848c047066b3e13bae294e917f7adb75b3858055cb)
7. Lasna sees Transfer(-> matcher) and re-sends the held gift · [`0xf058a969…08e7`](https://lasna.reactscan.net/tx/0xf058a969f9ccbeba3c948c184c0f7d8c2c42b4336df43b7a5b4a95f3321f08e7)
8. sponsor A: Matched 4 USDC, late, same origin key · [`0xb1e98eef…8672`](https://sepolia.basescan.org/tx/0xb1e98eef0027a35567f74f05ee4b04ac7f95182566511767d8ee80262cc88672)

Result: owedCount 1 -> 0 and matchCount +1 about 5 s after the refill; no click, no keeper.

### Re-approval pays an owed gift

`reapproval-pays-owed-gift`

1. the matcher revokes the pledge's allowance (approve 0) · [`0xafe3b739…42a7`](https://sepolia.basescan.org/tx/0xafe3b739cc228bdf165a6ae96c127e7f9b5280027f192bba2bf676ca091942a7)
2. a donor gives 2 USDC to the cause · [`0x5d42cad2…a20b`](https://sepolia.etherscan.io/tx/0x5d42cad2d7f61f5af0418e4978fc3e45588ed0901c67441549f4e518c968a20b)
3. Lasna sees the gift and forwards it to the pledge · [`0xa3ea123b…501a`](https://lasna.reactscan.net/tx/0xa3ea123b4ec40eb1a4d9c6ccaecae5f320e5ad4975bf8d15a098f59d4c6c501a)
4. the pledge can't pull the match: MatchSkipped(InsufficientAllowance) + MatchOwed, owed for 14 days · [`0x0ada0b10…d69f`](https://sepolia.basescan.org/tx/0x0ada0b100c7ca4a806aa1aa5235db525ac1e9726ddadba541ed88c93f6e5d69f)
5. Lasna holds the owed gift (GiftHeld) · [`0x09e4d56c…33f7`](https://lasna.reactscan.net/tx/0x09e4d56cf63d866d368a39b80bc56b1818153875112f0ad6d196efbf744533f7)
6. the matcher re-approves 50 USDC (nothing else) · [`0xec53eb0b…022f`](https://sepolia.basescan.org/tx/0xec53eb0b3bc2accdfe18f7f2ff9043bac7f258bee53218f8a1af1fa0152b022f)
7. Lasna sees the Approval and re-sends the held gift · [`0xf68f29a0…7629`](https://lasna.reactscan.net/tx/0xf68f29a0d2a9fc9848a7a860c10084ce344be54a8a9b2fe46e9668f322457629)
8. the pledge pays the 2 USDC match, late, for the same gift · [`0xca08a48e…c503`](https://sepolia.basescan.org/tx/0xca08a48e5038c47586375863d54934af3cfc8114d9721abf023d2227e9e6c503)

Result: owedCount 1 -> 0 about 6 s after the re-approval; sponsor B sent no callback (donor at its per-donor cap in the Lasna mirror).

### Challenge grant unlocked across three chains

`challenge-unlocked-across-three-chains`

1. a donor gives 1 USDC on Unichain Sepolia · [`0x4240a275…a4d6`](https://unichain-sepolia.blockscout.com/tx/0x4240a2758e59c51dc73050a259c71eda8b338ffecce068834532347af565a4d6)
2. a donor gives 1 USDC on Ethereum Sepolia · [`0x2bfae4fa…1c6b`](https://sepolia.etherscan.io/tx/0x2bfae4facfeda3b33dc96ff3f853baa9e212eb4644e0fe9a60188a9d9e531c6b)
3. a donor gives 1 USDC on Base Sepolia · [`0x7dd44413…6f62`](https://sepolia.basescan.org/tx/0x7dd4441397fbabf5bdd0f951cf2948c204a7bdc99a575c0c48666e1bf0976f62)
4. Lasna counts gift #1 from donor 1: raised 1 of 3 USDC, 1 of 3 donors · [`0x59f0c91c…7ebf`](https://lasna.reactscan.net/tx/0x59f0c91c76611e809f2f8cc602d2c4874acb398221c273f7fbcf905248877ebf)
5. Lasna counts gift #2 from donor 2: raised 2 of 3 USDC, 2 of 3 donors · [`0xc5d389dc…99a6`](https://lasna.reactscan.net/tx/0xc5d389dc0fee9cf57c372ae960380008f57347ef2358e65380231ee26f1a99a6)
6. Lasna counts gift #3 from donor 3: raised 3 of 3 USDC, 3 of 3 donors · [`0x068e80cd…f2da`](https://lasna.reactscan.net/tx/0x068e80cdce93f3322f21f0d6cd6dca0026115f1febb1791faab467570edbf2da)
7. challenge pays the 3 USDC grant (ChallengeUnlocked) · [`0xc55832bb…1ffc`](https://sepolia.basescan.org/tx/0xc55832bbb2c8e258dd19ffe26729f2aeeb7ce161d693cf2ef9119ffae8ca1ffc)

Result: raised 1 -> 2 -> 3 USDC from three different wallets across Unichain, Ethereum and Base Sepolia; grant of 3 USDC paid once; the RC retired the challenge and dropped its subscriptions and cron feed.

### Low gas holds, top-up releases

`low-gas-holds-then-top-up-releases`

1. a donor gives 1 USDC on Unichain · [`0xcb73e438…b274`](https://unichain-sepolia.blockscout.com/tx/0xcb73e4384993ea8c0b8de5448959516b66bbdb7a57313c75a5084cabfc72b274)
2. Lasna forwards it to the pledge · [`0xd50fa727…4100`](https://lasna.reactscan.net/tx/0xd50fa727bf7560d3d2b756f4b942610d501a0c1b19a49c72a38bf1daa4c34100)
3. the pledge matches it, then sees its 0.000005 ETH tank covers < 5 callbacks: GasLow · [`0x3da5ccd9…3f9b`](https://sepolia.basescan.org/tx/0x3da5ccd99fd64c7cb99a843320428020cd0682cc3269b0d3a91a16c34b7f3f9b)
4. a second gift of 1 USDC on Unichain · [`0x08537487…958f`](https://unichain-sepolia.blockscout.com/tx/0x085374877b67179601dfce8ba838b82ec08110c42437778978c60409e12c958f)
5. Lasna holds it instead of sending a callback that could put the pledge in debt (GiftHeld) · [`0x9c6dd967…626d`](https://lasna.reactscan.net/tx/0x9c6dd96737a1d9a857f73fda3fa8cf2543cd6281cdd26a74c6b49e76ebac626d)
6. the matcher sends 0.001 ETH to the pledge: TankToppedUp · [`0x6e6ab694…9a7b`](https://sepolia.basescan.org/tx/0x6e6ab6946dff782bd9da812ffb123f28f3a5072415c9761f473ea197dd9a9a7b)
7. Lasna releases the held gift · [`0xfc430a9b…e250`](https://lasna.reactscan.net/tx/0xfc430a9b81a33fc7aec8397f438d36085008e5f8be2075c02b3881f1652ce250)
8. the pledge pays the match · [`0x2da47b72…d412`](https://sepolia.basescan.org/tx/0x2da47b72640529e1064cd5b6cd5e8e0a2503b89d23fc29969afcb2c85de5d412)

Result: gift 2 held (no callback) while gasLow; 0.001 ETH top-up -> TankToppedUp -> released and matched ~9 s later; gasLow cleared.

### One wallet can't fake a raise

`single-wallet-raise-does-not-unlock`

1. one donor gives 3 USDC in a single gift on Unichain · [`0x5c5c2aba…b882`](https://unichain-sepolia.blockscout.com/tx/0x5c5c2aba6530631aebe85ca107e72cb5e2419a15af61f8f2c07a410563fdb882)
2. Lasna counts only 1 USDC of it: ChallengeProgress counted=1, raised=1, donors=1 · [`0x99bf4932…1db5`](https://lasna.reactscan.net/tx/0x99bf4932b470010c757c9ea4afd73c3fc5580ca75abef98b81f42dea87421db5)
3. the same donor gives 2 more USDC on Base: nothing more is counted, no ChallengeProgress · [`0x80b59dbe…411f`](https://sepolia.basescan.org/tx/0x80b59dbeae73b3d0bf2c0a79aae91a0b2e76d5dfd5c30a014e2a5476261c411f)

Result: raised stays at 1 of 3 USDC with 1 of 3 donors; no unlock callback was requested (challenge still Open after several minutes).

### Only the listed donors can unlock a circle challenge

`circle-challenge-ignores-outsiders`

1. an outsider (not in the circle) gives 1 USDC: Lasna emits no ChallengeProgress · [`0x6f1c6e2e…6b35`](https://sepolia.basescan.org/tx/0x6f1c6e2eb532ade18aedf9afc41fa0428396c906869c0ade4c996bfc83c56b35)
2. circle member 1 gives 1 USDC and Lasna counts it: raised 1 of 2 USDC, 1 of 2 donors · [`0x32bb66d3…d041`](https://sepolia.basescan.org/tx/0x32bb66d37d39114b906a1142e94a45482fe11c9cf15561860381b5574793d041)
3. Lasna counts it (ChallengeProgress) · [`0x658b9dd3…bc4c`](https://lasna.reactscan.net/tx/0x658b9dd3e77fe0f4f64259a1a63b06f6a91199ed542bbf2d04430c9525d4bc4c)
4. circle member 2 gives 1 USDC · [`0xce38a55d…052d`](https://sepolia.basescan.org/tx/0xce38a55d20c7a7907467b2b07ba9dad48cc42279bc6c53edf45c4ed5359a052d)
5. Lasna counts it: raised 2 of 2 USDC, 2 of 2 donors · [`0x85c66391…1eda`](https://lasna.reactscan.net/tx/0x85c66391aee1892dbf22d95a602ad7984d6e5e61236b354be9099f94896e1eda)
6. challenge pays the 1 USDC grant (ChallengeUnlocked) · [`0x50785456…1f1b`](https://sepolia.basescan.org/tx/0x50785456dcab02248f08d5519671f29e1ede49f203aaee3c7c3b1cbae32e1f1b)

Result: the outsider gift produced no ChallengeProgress at all; the two listed donors raised 1 -> 2 USDC and the 1 USDC grant was paid once.

### A missed deadline expires by itself (Cron)

`cron-expires-missed-challenge`

1. a sponsor offers 1 USDC if 3 donors raise 3 USDC by 06:59 UTC; a single wallet's 3 USDC counts only 1 (see the single-wallet run), so the goal is missed · [`0x80f645dc…58f2`](https://sepolia.basescan.org/tx/0x80f645dc6b5646f9e35647761b81f6bcc41004481447e72da8ab65619aec58f2)
2. Lasna's Cron emitter ticks (Cron10000, block 9,210,000, 10:20:16 UTC), past the deadline and its 1 h grace · [`0x9c923cc6…d883`](https://lasna.reactscan.net/tx/0x9c923cc6993bf8c853e896bddf1807645d049e1dc988439bdf6d2461450fd883)
3. the challenge RC scans live challenges, finds this one overdue and requests expire() · [`0x18cf4709…8eda`](https://lasna.reactscan.net/tx/0x18cf4709b6ea256dca732cc1ba5cba939f75282b5cfbfdab3a6b8cb7836e8eda)
4. the challenge expires and refunds 0.0019985 ETH of gas tank to the sponsor: ChallengeExpired · [`0x11c2f719…295a`](https://sepolia.basescan.org/tx/0x11c2f719de3c8cf3fe7c7513467883218242098e9932b7d780f6992be9a8295a)

Result: expired 4 s after the Cron tick with nobody calling anything; status Expired, 0.0019985 ETH refunded; RC activeCount 0 afterwards (Cron subscription dropped, so no idle ticks are billed).

### A gift announced while you watch

`live-gift-announced-while-watching`

1. gift 1 USDC on Base Sepolia · [`0xdddf9100…5a33`](https://sepolia.basescan.org/tx/0xdddf9100448df5af170655f33e3c3c85459910420ed658b88bee133588fb5a33)
2. Lasna · [`0xbbbb4253…124e`](https://lasna.reactscan.net/tx/0xbbbb42539e9663b48ed3caf21b195fd65d8d2335c03e417dad3e58ec9275124e)
3. Matched 1 USDC · [`0x552f9b29…c203`](https://sepolia.basescan.org/tx/0x552f9b2979421ecf74cbc31a653c27270424c96d8aad660517b42baa369dc203)

Result: the page that was open announced the gift with a toast and a pulse on the Lasna line, no reload.

## Soak and verification

A soak round runs every 6 hours (`.github/workflows/soak.yml`); rounds are on the `soak-log` branch and summarised daily in
[`deployments/soak-report.md`](deployments/soak-report.md). `pnpm verify` re-checks every invariant:
[`deployments/verification-report.md`](deployments/verification-report.md).
