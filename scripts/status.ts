/**
 * Health of the live deployment: the reactive contract's REACT reserves and debt on Lasna, and per pledge its
 * status, gas tank, callback-proxy debt, allowance and the matcher's USDC.
 *
 *   pnpm tsx scripts/status.ts
 *
 * Exits 1 if anything would stop matching (RC debt, a pledge in debt, a live pledge that can't fund its next match).
 */
import {
  createPublicClient,
  decodeEventLog,
  formatEther,
  getAddress,
  http,
  parseAbi,
  type Address,
  type PublicClient,
} from "viem";
import { baseSepolia } from "viem/chains";
import { lasna, origins } from "./lib/chains.js";
import { loadTestnet } from "./lib/deployments.js";
import { loadEnv } from "./lib/env.js";
import { usdc } from "./lib/twofold.js";

const abi = parseAbi([
  "function reserves(address) view returns (uint256)",
  "function debt(address) view returns (uint256)",
  "function factory() view returns (address)",
  "function callbackGasLimit() view returns (uint64)",
  "function status() view returns (uint8)",
  "function needsFunds() view returns (bool)",
  "function matcher() view returns (address)",
  "function matchCount() view returns (uint256)",
  "function totalSpent() view returns (uint256)",
  "function config() view returns ((address payoutCause, uint16 ratioBps, uint256 perGiftCap, uint256 periodCap, uint32 periodLength, uint256 totalCap, uint64 endTime, uint256 minGift, bool circleOnly, uint256 perDonorCap, (uint256 chainId, address token, address cause)[] watch, string metadataURI))",
  "function allowance(address, address) view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "event PledgeCreated(address indexed pledge, address indexed matcher, (address payoutCause, uint16 ratioBps, uint256 perGiftCap, uint256 periodCap, uint32 periodLength, uint256 totalCap, uint64 endTime, uint256 minGift, bool circleOnly, uint256 perDonorCap, (uint256 chainId, address token, address cause)[] watch, string metadataURI) config)",
]);
const STATUS = ["Active", "Paused", "Exhausted", "Closed"] as const;
const SYSTEM: Address = "0x8888888888888888888888888888888888888888";
/** Measured matchGift callback gas plus the proxy's 80k overhead, × the proxy coefficient 1.1 (T-01, T-09). */
const CALLBACK_GAS = 320_000n;

loadEnv();
const d = loadTestnet();
const o = origins();
const base = createPublicClient({ chain: baseSepolia, transport: http(o.baseSepolia.logsRpc) }) as PublicClient;
const las = createPublicClient({ chain: lasna, transport: http() }) as PublicClient;
const rc = d.lasna.TwofoldReactive.address;
const factory = d.baseSepolia.TwofoldFactory.address;
const factoryBlock = d.baseSepolia.TwofoldFactory.block;
if (!rc || !factory || factoryBlock === null) throw new Error("deployments: reactive or factory missing");
const problems: string[] = [];

const [reserves, rcDebt, rcBalance, rcFactory, gasLimit] = await Promise.all([
  las.readContract({ address: SYSTEM, abi, functionName: "reserves", args: [rc] }),
  las.readContract({ address: SYSTEM, abi, functionName: "debt", args: [rc] }),
  las.getBalance({ address: rc }),
  las.readContract({ address: rc, abi, functionName: "factory" }),
  las.readContract({ address: rc, abi, functionName: "callbackGasLimit" }),
]);
console.log(`TwofoldReactive ${rc} (Lasna)`);
console.log(
  `  reserves ${formatEther(reserves)} lREACT · debt ${formatEther(rcDebt)} · balance ${formatEther(rcBalance)} · callbackGasLimit ${gasLimit}`,
);
console.log(
  `  factory ${rcFactory}${getAddress(rcFactory) === getAddress(factory) ? "" : "  ← does not match deployments!"}`,
);
if (rcDebt > 0n)
  problems.push(
    `reactive contract owes ${formatEther(rcDebt)} lREACT: react() is stopped (fund with SYSTEM.depositTo)`,
  );
else if (reserves < 10n ** 17n) problems.push(`reactive contract reserves are low (${formatEther(reserves)} lREACT)`);
if (getAddress(rcFactory) !== getAddress(factory)) problems.push("reactive contract points at a different factory");

const head = await base.getBlockNumber();
const created: { pledge: Address; matcher: Address }[] = [];
for (let s = BigInt(factoryBlock); s <= head; s += o.baseSepolia.logsRange) {
  const e = s + o.baseSepolia.logsRange - 1n > head ? head : s + o.baseSepolia.logsRange - 1n;
  for (const l of await base.getLogs({ address: factory, fromBlock: s, toBlock: e })) {
    try {
      const ev = decodeEventLog({ abi, data: l.data, topics: l.topics });
      if (ev.eventName === "PledgeCreated") created.push({ pledge: ev.args.pledge, matcher: ev.args.matcher });
    } catch {
      // other factory events
    }
  }
}

const gasPrice = await base.getGasPrice();
const perCallback = (gasPrice * 11n * CALLBACK_GAS) / 10n;
const usdcBase = d.baseSepolia.usdc;
console.log(
  `\n${created.length} pledges (Base Sepolia, gas price ${formatEther(gasPrice * 10n ** 9n)} gwei, ~${formatEther(perCallback)} ETH per callback)`,
);
for (const { pledge, matcher } of created) {
  const [st, nf, mc, spent, cfg, tank, debt, allowance, bal] = await Promise.all([
    base.readContract({ address: pledge, abi, functionName: "status" }),
    base.readContract({ address: pledge, abi, functionName: "needsFunds" }),
    base.readContract({ address: pledge, abi, functionName: "matchCount" }),
    base.readContract({ address: pledge, abi, functionName: "totalSpent" }),
    base.readContract({ address: pledge, abi, functionName: "config" }),
    base.getBalance({ address: pledge }),
    base.readContract({ address: d.baseSepolia.callbackProxy, abi, functionName: "debt", args: [pledge] }),
    base.readContract({ address: usdcBase, abi, functionName: "allowance", args: [matcher, pledge] }),
    base.readContract({ address: usdcBase, abi, functionName: "balanceOf", args: [matcher] }),
  ]);
  const status = STATUS[st] ?? `unknown(${st})`;
  let name = "";
  try {
    name = (JSON.parse(cfg.metadataURI) as { name?: string }).name ?? "";
  } catch {
    // not JSON
  }
  const live = status === "Active" || status === "Paused";
  console.log(`\n  ${pledge} ${name ? `"${name}" ` : ""}· ${status}${nf ? " · needsFunds" : ""}`);
  console.log(
    `    ${mc} matches, ${usdc(spent)} USDC matched · per gift ${usdc(cfg.perGiftCap)} · allowance ${usdc(allowance)} · matcher holds ${usdc(bal)}`,
  );
  console.log(
    `    gas tank ${formatEther(tank)} ETH (~${perCallback > 0n ? tank / perCallback : 0n} callbacks) · proxy debt ${formatEther(debt)} ETH`,
  );
  if (!live) continue;
  if (debt > 0n)
    problems.push(
      `${pledge}: owes ${formatEther(debt)} ETH to the callback proxy; callbacks stop (top up, then coverDebt)`,
    );
  if (tank < 3n * perCallback) problems.push(`${pledge}: gas tank covers fewer than 3 callbacks`);
  if (allowance < cfg.perGiftCap || bal < cfg.perGiftCap)
    problems.push(`${pledge}: can't fund a full match (allowance ${usdc(allowance)}, balance ${usdc(bal)})`);
}

console.log(
  problems.length ? `\n${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join("\n")}` : "\nAll clear.",
);
process.exit(problems.length ? 1 : 0);
