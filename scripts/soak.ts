/**
 * One soak round: proves Twofold keeps running with nobody watching. Sends a 1 USDC gift to the soak cause on each
 * origin chain (and, every other round, a 0.10 USDC dust gift that must NOT be matched), follows each gift through
 * Lasna to its match on Base Sepolia, records RC reserves and the pledge's gas tank, then returns the cause's USDC to
 * the soak donor and sponsor so the loop can run for weeks on a few testnet dollars. Appends one JSON line per round.
 *
 *   pnpm tsx scripts/soak.ts [--out soak.jsonl] [--no-recycle]
 *
 * Uses only testnet wallets SOAK_DONOR_PRIVATE_KEY and SOAK_CAUSE_PRIVATE_KEY (GitHub Actions secrets in CI).
 * Never prints keys. Exit code 1 if any normal gift is not matched (the round is still recorded).
 */
import { appendFileSync } from "node:fs";
import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  formatEther,
  http,
  parseAbi,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { lasna, origins, type OriginChain } from "./lib/chains.js";
import { loadTestnet } from "./lib/deployments.js";
import { loadEnv, privateKey } from "./lib/env.js";
import { findTwin } from "./lib/twin.js";
import { erc20Abi, originKey, usdc } from "./lib/twofold.js";

/** The soak pledge and its fictional cause (deployments/testnet.json, label "soak"). */
const SOAK_PLEDGE: Address = "0x00bcDFEfCe988E2562BbBC331A36153ecB0E4169";
const SYSTEM: Address = "0x8888888888888888888888888888888888888888";
const ONE = parseUnits("1", 6);
const DUST = parseUnits("0.1", 6);

const argv = process.argv.slice(2);
const outPath = argv.includes("--out") ? argv[argv.indexOf("--out") + 1]! : "soak.jsonl";
const recycle = !argv.includes("--no-recycle");

loadEnv();
const d = loadTestnet();
const o = origins();
const donor = privateKeyToAccount(privateKey("SOAK_DONOR_PRIVATE_KEY"));
const cause = privateKeyToAccount(privateKey("SOAK_CAUSE_PRIVATE_KEY"));
const sponsor: Address = "0x0e8d763492072d7E12Cb8B02A297D94AD3A599Cb";
const chains: OriginChain[] = [o.unichainSepolia, o.sepolia, o.baseSepolia];
const extraAbi = parseAbi([
  "function reserves(address) view returns (uint256)",
  "function matchCount() view returns (uint256)",
  "function gasLow() view returns (bool)",
]);

const pub = (c: OriginChain) => createPublicClient({ chain: c.chain, transport: http(c.rpc) });

async function transfer(
  c: OriginChain,
  from: typeof donor,
  to: Address,
  amount: bigint,
): Promise<{ hash: Hex; logIndex: number; time: number }> {
  const w = createWalletClient({ account: from, chain: c.chain, transport: http(c.rpc) });
  const hash = await w.sendTransaction({
    to: c.usdc,
    data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, amount] }),
    chain: c.chain,
  });
  const r = await pub(c).waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error(`transfer reverted on ${c.label}: ${hash}`);
  const log = r.logs.find((l) => l.address.toLowerCase() === c.usdc.toLowerCase());
  const b = await blockWithRetry(c, r.blockNumber);
  return { hash, logIndex: log?.logIndex ?? 0, time: Number(b.timestamp) };
}

/** Load-balanced RPCs can return a receipt before every node has the block: retry, then try the logs RPC. */
async function blockWithRetry(c: OriginChain, blockNumber: bigint): Promise<{ timestamp: bigint }> {
  for (let i = 0; i < 6; i++) {
    try {
      return await pub(c).getBlock({ blockNumber });
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  return createPublicClient({ chain: c.chain, transport: http(c.logsRpc) }).getBlock({ blockNumber });
}

const round = Math.floor(Date.now() / (6 * 3600 * 1000)); // one per 6-hour slot
const withDust = round % 2 === 0;
const started = new Date().toISOString();
const results: Record<string, unknown>[] = [];
let failed = 0;

const sends: { c: OriginChain; amount: bigint; dust: boolean }[] = chains.map((c) => ({ c, amount: ONE, dust: false }));
if (withDust) sends.push({ c: o.baseSepolia, amount: DUST, dust: true });

for (const s of sends) {
  try {
    const g = await transfer(s.c, donor, cause.address, s.amount);
    const key = originKey(s.c.chain.id, g.hash, g.logIndex);
    console.error(`${s.dust ? "dust" : "gift"} ${usdc(s.amount)} USDC on ${s.c.label}: ${g.hash}`);
    // Dust is filtered on Lasna (below the minimum gift): nothing should come back. Wait less for it.
    const twin = await findTwin(d, key, g.time, s.dust ? 45 : 180);
    const cb = twin.callbacks?.find((x) => x.pledge.toLowerCase() === SOAK_PLEDGE.toLowerCase());
    const ok = s.dust ? !cb : cb?.event === "Matched";
    if (!ok) failed++;
    results.push({
      chain: s.c.name,
      dust: s.dust,
      amountUsdc: usdc(s.amount),
      gift: g.hash,
      lasna: twin.reactive?.tx ?? null,
      callback: cb?.tx ?? null,
      event: cb?.event ?? null,
      matchUsdc: cb?.matchUsdc ?? null,
      latencySeconds: cb ? cb.timestamp - g.time : null,
      ok,
    });
  } catch (err) {
    failed++;
    results.push({ chain: s.c.name, dust: s.dust, error: (err as Error).message.split("\n")[0] });
  }
}

// health after the round
const lasnaClient = createPublicClient({ chain: lasna, transport: http() });
const baseClient = pub(o.baseSepolia);
const rcAddress = d.lasna.TwofoldReactive.address as Address;
const health = {
  rcReservesReact: formatEther(
    await lasnaClient.readContract({ address: SYSTEM, abi: extraAbi, functionName: "reserves", args: [rcAddress] }),
  ),
  pledgeTankEth: formatEther(await baseClient.getBalance({ address: SOAK_PLEDGE })),
  pledgeGasLow: await baseClient.readContract({ address: SOAK_PLEDGE, abi: extraAbi, functionName: "gasLow" }),
  matchCount: Number(
    await baseClient.readContract({ address: SOAK_PLEDGE, abi: extraAbi, functionName: "matchCount" }),
  ),
};

// recycle: the cause hands its USDC back (on Base, the sponsor's matches go back to the sponsor)
const recycled: Record<string, string> = {};
if (recycle) {
  for (const c of chains) {
    try {
      const bal = await pub(c).readContract({
        address: c.usdc,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [cause.address],
      });
      if (bal === 0n) continue;
      if (c.name === "baseSepolia") {
        // per round: 1 gift lands here from the donor, 3 matches from the sponsor
        const toDonor = bal / 4n;
        if (toDonor > 0n) recycled[`${c.name}:donor`] = (await transfer(c, cause, donor.address, toDonor)).hash;
        recycled[`${c.name}:sponsor`] = (await transfer(c, cause, sponsor, bal - toDonor)).hash;
      } else {
        recycled[`${c.name}:donor`] = (await transfer(c, cause, donor.address, bal)).hash;
      }
    } catch (err) {
      recycled[`${c.name}:error`] = (err as Error).message.split("\n")[0] ?? "error";
    }
  }
}

const line = { round, started, finished: new Date().toISOString(), results, health, recycled, failed };
appendFileSync(outPath, `${JSON.stringify(line)}\n`);
console.error(
  `round ${round}: ${results.length - failed}/${results.length} as expected · RC ${health.rcReservesReact} REACT · tank ${health.pledgeTankEth} ETH`,
);
process.exit(failed === 0 ? 0 : 1);
