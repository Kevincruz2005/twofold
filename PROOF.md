# Proof of work on testnets

Every contract address and transaction behind Twofold's live runs, in the order they happened.
The same data in machine-readable form is in [`deployments/testnet.json`](deployments/testnet.json).

Explorers: Base Sepolia `https://sepolia.basescan.org`, Lasna `https://lasna.reactscan.net`, Ethereum Sepolia `https://sepolia.etherscan.io`.

## Contracts

All four contracts are an exact match on Sourcify.

| Contract | Chain | Address | Deploy tx |
|---|---|---|---|
| `TwofoldReactive` | Lasna | [`0x155B215cB4d937757D136Eea25963F31702D5DDF`](https://lasna.reactscan.net/address/0x155B215cB4d937757D136Eea25963F31702D5DDF) | [`0x0f84a0fc…3236`](https://lasna.reactscan.net/tx/0x0f84a0fc9ffc3e5aad471d37d2704570c1f62cf4f574f4b1ebd330fb15613236) |
| `TwofoldChallengeReactive` | Lasna | [`0x79cDba7b821Fcbdf35B7815E9bFe48507D757653`](https://lasna.reactscan.net/address/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653) | [`0xef70cc1d…96e2`](https://lasna.reactscan.net/tx/0xef70cc1d2cb92878af0201cc86e98b8acf1b35789f69c1c6231cf8fbff8e96e2) |
| `TwofoldFactory` | Base Sepolia | [`0x79cDba7b821Fcbdf35B7815E9bFe48507D757653`](https://sepolia.basescan.org/address/0x79cDba7b821Fcbdf35B7815E9bFe48507D757653) | [`0xd97514d6…f9c5`](https://sepolia.basescan.org/tx/0xd97514d63c22b2ae19d33a52efcdb14c6c6b8027e4afabdee198e77df259f9c5) |
| `TwofoldChallengeFactory` | Base Sepolia | [`0x9DB5E92BAD762A5a4d33E10fAcdf0640c21AD51d`](https://sepolia.basescan.org/address/0x9DB5E92BAD762A5a4d33E10fAcdf0640c21AD51d) | [`0x6f49e2f0…406e`](https://sepolia.basescan.org/tx/0x6f49e2f01a20755b2fbe81b668cd6005f96f32941d1f26983d842899e7eb406e) |

Setup: `setFactory` [`0xf3ecd192…1ba3`](https://lasna.reactscan.net/tx/0xf3ecd192acc02b8674d23d99d87e00ee2b1973a7fb9c40654727fd63e1231ba3), `setFactories` [`0xd2ba69ec…423f`](https://lasna.reactscan.net/tx/0xd2ba69ec05e9f9a590768cfa84132f7160481fd966d160c7b6bf4d11b117423f), `setChallengeFactory` [`0x4c12d1e8…0ac9`](https://sepolia.basescan.org/tx/0x4c12d1e8d7c9eee3c5dbabb3e701eddc283f5018a4d39201b027122be8c30ac9). Reserves funded with `depositTo`: 10 lREACT [`0x39e47fc7…6ed1`](https://lasna.reactscan.net/tx/0x39e47fc7c200175bf3b3918f5668a002308fa72d1ed2c53acc44caceef846ed1); 8 lREACT [`0x08087628…832f`](https://lasna.reactscan.net/tx/0x08087628562e4d434a15a3fa4830ab325a5f63d405af2ed972e0c9b7c3e4832f) (matching) and 8 lREACT [`0xc3d23a8b…20dc`](https://lasna.reactscan.net/tx/0xc3d23a8bc31cc13fcad775e2d52ffe41baf18eafb93716126b1a24f40c5920dc) (challenges).

## Runs

Each run lists every transaction in causal order; the app's `/tour` shows the same.

### One gift, two sponsors (Unichain)

`two-sponsors-unichain`

1. gift 2 USDC on Unichain Sepolia · [`0x6788fa56…eb64`](https://unichain-sepolia.blockscout.com/tx/0x6788fa5660e5d6fbcd73417b18b6385bf2ca29bfdbd58c8897f0042c72f5eb64)
2. Lasna · [`0x46c6fda2…fadf`](https://lasna.reactscan.net/tx/0x46c6fda266e581741f64bb3f6084005548183754e59127a1c0b369ffa9ccfadf)
3. Matched 2 USDC · [`0x9756c06d…a9c6`](https://sepolia.basescan.org/tx/0x9756c06d30c6d2063eb4d39c45932b0830e22b0ec356ce093f75e7f57e29a9c6)
4. Matched 1 USDC · [`0x01d35e05…8304`](https://sepolia.basescan.org/tx/0x01d35e05710097c7f7b79da15bb422b3477583418ab1fd8dd1474de1dbe38304)

Gift → match: 2 s.

### One gift, two sponsors (Ethereum)

`two-sponsors-sepolia`

1. gift 2 USDC on Ethereum Sepolia · [`0xa1505bf8…60a7`](https://sepolia.etherscan.io/tx/0xa1505bf8d8706995c3c61860029b56ce0b384a4345a1e7601e42e9c5f48360a7)
2. Lasna · [`0x4cd09890…cae2`](https://lasna.reactscan.net/tx/0x4cd0989011b907fee36578b37b502e52861a8d188282e5c9159ddd300fd1cae2)
3. Matched 2 USDC · [`0x6fd5471b…2faa`](https://sepolia.basescan.org/tx/0x6fd5471b6b90aa334677060d7c30ae5c04e7eee36031928cbc7d2f93a9592faa)
4. Matched 1 USDC · [`0x4663be84…fe21`](https://sepolia.basescan.org/tx/0x4663be84aedb6e4a3366dbe5612ca6555b3c22d72f31cf49db630f6eca23fe21)

Gift → match: 3 s.

### One gift, two sponsors (Base)

`two-sponsors-base`

1. gift 2 USDC on Base Sepolia · [`0x1f9c44b3…8f24`](https://sepolia.basescan.org/tx/0x1f9c44b3c06fc54525db4c3e03417c7971dc3dd5950945b211b1c0abbd568f24)
2. Lasna · [`0xe32a31de…9399`](https://lasna.reactscan.net/tx/0xe32a31dee2f4fc349addc8718054dd2c9467682b2a746ac47ca6b9e2d3869399)
3. Matched 2 USDC · [`0xd0973723…4472`](https://sepolia.basescan.org/tx/0xd0973723e877efce0779b89f74342d69ec48727f725ecbd5f3373a77b3054472)
4. Matched 1 USDC · [`0x2462f33b…e3ab`](https://sepolia.basescan.org/tx/0x2462f33b3ad271c0f56b10cef1db148355534071b429f14275f81f54a374e3ab)

Gift → match: 1 s.

### Per-donor cap clips sponsor B

`per-donor-cap-clips`

1. gift 4 USDC on Unichain Sepolia · [`0x6b968146…8766`](https://unichain-sepolia.blockscout.com/tx/0x6b9681469573d63221c1ac880d9ffb327a97a02b88882ea209d0eeb2f2618766)
2. Lasna · [`0x85602247…5b97`](https://lasna.reactscan.net/tx/0x8560224728e373db51a547c68355bc980a8294c7674641547739c3af3cff5b97)
3. MatchSkipped  USDC · [`0x46bdde2b…1cfd`](https://sepolia.basescan.org/tx/0x46bdde2b1644da5837503e274e632818fb1b3baf28c9560a1c469dba7ed11cfd)
4. Matched 1 USDC · [`0xccf0a890…2de7`](https://sepolia.basescan.org/tx/0xccf0a89029247bbda867084733db2ed11c40a74a52c0fd26dd5a2296efa82de7)

Gift → match: 2 s.

### Wallet refill pays an owed gift

`wallet-refill-pays-owed-gift`

1. a donor gives 4 USDC on Unichain · [`0x6b968146…8766`](https://unichain-sepolia.blockscout.com/tx/0x6b9681469573d63221c1ac880d9ffb327a97a02b88882ea209d0eeb2f2618766)
2. Lasna forwards the gift to both sponsors · [`0x85602247…5b97`](https://lasna.reactscan.net/tx/0x8560224728e373db51a547c68355bc980a8294c7674641547739c3af3cff5b97)
3. sponsor A: MatchSkipped(InsufficientBalance) + MatchOwed (owed 14 days) · [`0x46bdde2b…1cfd`](https://sepolia.basescan.org/tx/0x46bdde2b1644da5837503e274e632818fb1b3baf28c9560a1c469dba7ed11cfd)
4. Lasna holds the owed gift (GiftHeld) · [`0x89bfc152…37ea`](https://lasna.reactscan.net/tx/0x89bfc1526c6e8e3398382be12e4f4ceedc22c36788937985b5842aba8ff637ea)
5. 10 USDC arrives in the matcher's wallet (a plain transfer) · [`0x9cfed55f…1a91`](https://sepolia.basescan.org/tx/0x9cfed55f7abe3bdabfccc6ecf0245a6027313dbc9bb48078f5a216d9a0031a91)
6. Lasna sees Transfer(-> matcher) and re-sends the held gift · [`0xb8dad194…c6da`](https://lasna.reactscan.net/tx/0xb8dad194a4922227a8920774121efe3f6e3e22e240b0e116e295a9070627c6da)
7. sponsor A: Matched 4 USDC, late, same origin key · [`0x3dada4f5…5a59`](https://sepolia.basescan.org/tx/0x3dada4f58a943df3edbe784dde57fc8abf717161ab010941006401682f565a59)

Result: owedCount 1 -> 0 and matchCount 3 -> 4 about 3 s after the refill; no click, no keeper.

### Re-approval pays an owed gift

`reapproval-pays-owed-gift`

1. the matcher revokes the pledge's allowance (approve 0) · [`0x71367793…a9dc`](https://sepolia.basescan.org/tx/0x71367793efdafce52d5b10cac5c5e9c89d0638fec3f698cfefdfdec9f14fa9dc)
2. a donor gives 2 USDC to the cause · [`0xdc26e6ef…1208`](https://sepolia.etherscan.io/tx/0xdc26e6ef4a69c807ef4496ba46c2fd391868dd1be35e38e7b1c2081768151208)
3. Lasna sees the gift and forwards it to the pledge · [`0xdfa33c66…e744`](https://lasna.reactscan.net/tx/0xdfa33c66060db3a77cf9649c0dcf57bc05058771c2ccb7fa6ecacb723445e744)
4. the pledge can't pull the match: MatchSkipped(InsufficientAllowance) + MatchOwed, owed for 14 days · [`0x9d3f1991…d9fe`](https://sepolia.basescan.org/tx/0x9d3f1991cc2498dd8d426cb58088d3c5457b230b91d0ae95996758ced58bd9fe)
5. Lasna holds the owed gift (GiftHeld) · [`0x19c47d8c…76a7`](https://lasna.reactscan.net/tx/0x19c47d8ccbeea4f9a0a3ecd9110d7578a5350bc1a15d5172bf65bbcc94ed76a7)
6. the matcher re-approves 50 USDC (nothing else) · [`0x5f89d295…6600`](https://sepolia.basescan.org/tx/0x5f89d295fe4c9f6733420ecc45ce531a6e49fd4e1ca6f6a0c7338172fb1f6600)
7. Lasna sees the Approval and re-sends the held gift · [`0x1f7cfc6c…968e`](https://lasna.reactscan.net/tx/0x1f7cfc6ce7eeb2a53cb5f631647aae10c7414fe0f9070c7be78aa38a832b968e)
8. the pledge pays the 2 USDC match, late, for the same gift · [`0xb2a902c1…1e14`](https://sepolia.basescan.org/tx/0xb2a902c1f120c8f4a1044a3c2dbe3ee9136277ba4f5de1dd3d54078c97ae1e14)

Result: owedCount 1 -> 0 about 3 s after the re-approval; sponsor B sent no callback (donor at its per-donor cap in the Lasna mirror).

### Challenge grant unlocked across three chains

`challenge-unlocked-across-three-chains`

1. donor gives 1 USDC on Unichain Sepolia · [`0xf80ff4b0…4f72`](https://unichain-sepolia.blockscout.com/tx/0xf80ff4b00a7a5b521ba052a2134ed87f111341bd38c961558775f04c04ee4f72)
2. donor gives 1 USDC on Ethereum Sepolia · [`0x267f881a…e599`](https://sepolia.etherscan.io/tx/0x267f881a15f9a242470194498b598c9aae7710d469311569b5f757d3eadfe599)
3. donor gives 1 USDC on Base Sepolia · [`0xe0e07ffa…4331`](https://sepolia.basescan.org/tx/0xe0e07ffaf84a6a03a35a029a52960f1ec6fec8c152941430044519a92cfc4331)
4. Lasna counts gift #1: raised 1 of 3 USDC · [`0x4df3ee33…efb1`](https://lasna.reactscan.net/tx/0x4df3ee339659716b4020b572ae56f7be1fa92fd70e26caf63507ce8f7501efb1)
5. Lasna counts gift #2: raised 2 of 3 USDC · [`0x03069e0c…0db6`](https://lasna.reactscan.net/tx/0x03069e0c80bb020e0f69328633555996fe567abf5d3710e66296d57ba8c20db6)
6. Lasna counts gift #3: raised 3 of 3 USDC · [`0xdd5a15c8…1677`](https://lasna.reactscan.net/tx/0xdd5a15c89284998e97958e220a4de2876066b565676df6b7f32206d01c8e1677)
7. challenge pays the 3 USDC grant (ChallengeUnlocked) · [`0x831c33cb…6cdd`](https://sepolia.basescan.org/tx/0x831c33cb91a8a8ccb503188a973408497a79b9f5fe0d7df5576f6e2b34766cdd)

Result: raised 1 -> 2 -> 3 USDC across Unichain, Ethereum and Base Sepolia; grant of 3 USDC paid once; the RC retired the challenge and dropped its subscriptions and cron feed.

### Low gas holds, top-up releases

`low-gas-holds-then-top-up-releases`

1. a donor gives 1 USDC on Unichain · [`0x0b95284d…bd83`](https://unichain-sepolia.blockscout.com/tx/0x0b95284d2a828e64b8610165537c063b74dc62876885ec1a5733527ede33bd83)
2. Lasna forwards it to the pledge · [`0xbc986c4c…44de`](https://lasna.reactscan.net/tx/0xbc986c4c9c70daa2e13e9bf02544874b19014099f1b1b00c4eedc6f49ac444de)
3. the pledge matches it, then sees its 0.000005 ETH tank covers < 5 callbacks: GasLow · [`0x7880813a…9e65`](https://sepolia.basescan.org/tx/0x7880813af4c47d409320b06aeaeba6119ade58b88861aaadece5098a14c79e65)
4. a second gift of 1 USDC on Unichain · [`0xf152e4dd…26e7`](https://unichain-sepolia.blockscout.com/tx/0xf152e4dd6db2ba4554561559487d7346979b80676c5019e41261bf63c80b26e7)
5. Lasna holds it instead of sending a callback that could put the pledge in debt (GiftHeld) · [`0x58c0c430…fb9e`](https://lasna.reactscan.net/tx/0x58c0c430a886c32b1a06572a0be7d61a83838090fc951856b2a580bb560efb9e)
6. the matcher sends 0.001 ETH to the pledge: TankToppedUp · [`0x0bf69bd2…07c6`](https://sepolia.basescan.org/tx/0x0bf69bd23a9d03e0453b0ae3f59a234f3c6815a916a590f9d4c9ce80da9b07c6)
7. Lasna releases the held gift · [`0x06b01813…d6d7`](https://lasna.reactscan.net/tx/0x06b01813a850d5de444271e298d18d8f42faa24b746f3a69a851b2f25d6ad6d7)
8. the pledge pays the match · [`0x29a2ad95…d285`](https://sepolia.basescan.org/tx/0x29a2ad95ac5c672ab4ac9fbeeab61f79fa4d016456775ccb7555dbcaf6c9d285)

Result: gift 2 held (no callback) while gasLow; 0.001 ETH top-up -> TankToppedUp -> released and matched ~3 s later; gasLow cleared.

### A missed deadline expires by itself (Cron)

`cron-expires-missed-challenge`

1. a sponsor offers 1 USDC if donors raise 100 USDC by 09:50 UTC (it won't be reached) · [`0x42b9a0bc…d0a6`](https://sepolia.basescan.org/tx/0x42b9a0bc1d95a4a0f51919a69dc20d96bc7b0b8bccc9905bec0efd5443d7d0a6)
2. Lasna's Cron emitter ticks (Cron10000, block 9,140,000, 13:23:26 UTC), past the deadline and its 1 h grace · [`0xf880a2c8…b599`](https://lasna.reactscan.net/tx/0xf880a2c88d52984fba31a84b7c60f2d50dadebd4a7234bb71cf4f3a18d4db599)
3. the challenge RC scans live challenges, finds this one overdue and requests expire(); activeCount 1 -> 0, so it unsubscribes from Cron · [`0x2d9766c9…b920`](https://lasna.reactscan.net/tx/0x2d9766c93a458c7884c38b462359e2bfdaca3529db3e8334cde3fce29192b920)
4. the challenge expires and refunds 0.000999 ETH of gas tank to the sponsor: ChallengeExpired · [`0xf8f793e2…cf86`](https://sepolia.basescan.org/tx/0xf8f793e27c59cbd541d11d11eb477aa9936695739f4350bc6fd4a49e42bfcf86)

Result: expired 4 s after the Cron tick with nobody calling anything; status Expired, 0.000999 ETH refunded; RC activeCount 1 -> 0 (Cron subscription dropped, so no idle ticks are billed).


### A gift announced while you watch

`live-gift-announced-while-watching`

1. gift 1 USDC on Base Sepolia · [`0xd16e5ba1…3abd`](https://sepolia.basescan.org/tx/0xd16e5ba1b42b2f8ee163fb78cec41ad7353f7c30b9717673d6f04a3d709b3abd)
2. Lasna · [`0xdbe123f8…f4a9`](https://lasna.reactscan.net/tx/0xdbe123f83db5606f8fa2435b5d22158b509ea6e7494740c624c2ff5b6731f4a9)
3. Matched 1 USDC · [`0x0fe429bf…4631`](https://sepolia.basescan.org/tx/0x0fe429bf23804ba6247dec934e563cf286bddd121733b8346790b9a9ffbe4631)

Result: the page that was open announced the gift with a toast and a pulse on the Lasna line, no reload.

## Soak and verification

A soak round runs every 6 hours (`.github/workflows/soak.yml`); rounds are on the `soak-log` branch and summarised daily in
[`deployments/soak-report.md`](deployments/soak-report.md). `pnpm verify` re-checks every invariant:
[`deployments/verification-report.md`](deployments/verification-report.md).
