/**
 * Rebuilds every pledge from on-chain events, fetches each match's origin log and Base Sepolia transaction, checks
 * TECH_SPEC §6 I-1…I-10 and writes a Markdown report with explorer links.
 *
 *   pnpm tsx scripts/verify.ts [--out deployments/verification-report.md]
 *
 * Exits 1 if any invariant fails.
 */
import { writeFileSync } from "node:fs";
import {
  createPublicClient,
  decodeEventLog,
  getAddress,
  http,
  parseAbi,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import { baseSepolia } from "viem/chains";
import { lasna, origins, type OriginChain } from "./lib/chains.js";
import { loadTestnet } from "./lib/deployments.js";
import { loadEnv } from "./lib/env.js";
import { usdc } from "./lib/twofold.js";
import {
  originId,
  verify,
  type MatchTx,
  type OriginLog,
  type PledgeEvent,
  type PledgeRec,
  type RulesRec,
} from "./lib/verify.js";

const abi = parseAbi([
  "struct WatchTarget { uint256 chainId; address token; address cause; }",
  "struct PledgeConfig { address payoutCause; uint16 ratioBps; uint256 perGiftCap; uint256 periodCap; uint32 periodLength; uint256 totalCap; uint64 endTime; uint256 minGift; bool circleOnly; uint256 perDonorCap; WatchTarget[] watch; string metadataURI; }",
  "event PledgeCreated(address indexed pledge, address indexed matcher, PledgeConfig config)",
  "event Matched(bytes32 indexed key, uint256 indexed originChainId, address indexed donor, address token, uint256 originTxHash, uint256 originLogIndex, uint256 giftAmount, uint256 matchAmount, uint256 periodStart, uint256 periodSpent, uint256 totalSpent)",
  "event MatchSkipped(bytes32 indexed key, uint256 indexed originChainId, address indexed donor, uint256 originTxHash, uint256 originLogIndex, uint256 giftAmount, uint8 reason)",
  "event Paused()",
  "event Resumed()",
  "event ConfigUpdated(PledgeConfig config)",
  "event Exhausted(uint256 totalSpent)",
  "event Closed(uint256 refundedWei)",
  "event GiftForwarded(address indexed pledge, bytes32 indexed originKey, uint256 originChainId, uint256 originTxHash, uint256 originLogIndex, uint256 reserved)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "function balanceOf(address) view returns (uint256)",
]);

const outPath = (() => {
  const i = process.argv.indexOf("--out");
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1]! : "deployments/verification-report.md";
})();

loadEnv();
const d = loadTestnet();
const o = origins();
const factory = d.baseSepolia.TwofoldFactory.address;
const factoryBlock = d.baseSepolia.TwofoldFactory.block;
const reactive = d.lasna.TwofoldReactive.address;
const reactiveBlock = d.lasna.TwofoldReactive.block;
if (!factory || factoryBlock === null || !reactive || reactiveBlock === null)
  throw new Error("deployments: factory or reactive missing");
const baseUsdc = d.baseSepolia.usdc;

const base = createPublicClient({ chain: baseSepolia, transport: http(o.baseSepolia.logsRpc) }) as PublicClient;
const las = createPublicClient({ chain: lasna, transport: http() }) as PublicClient;

async function logs(client: PublicClient, address: Address | Address[], from: bigint, range: bigint) {
  const head = await client.getBlockNumber();
  const out: Awaited<ReturnType<PublicClient["getLogs"]>> = [];
  for (let s = from; s <= head; s += range) {
    const e = s + range - 1n > head ? head : s + range - 1n;
    out.push(...(await client.getLogs({ address, fromBlock: s, toBlock: e })));
  }
  return out;
}

function rulesOf(cfg: {
  payoutCause: Address;
  ratioBps: number;
  perGiftCap: bigint;
  periodCap: bigint;
  totalCap: bigint;
  watch: readonly { chainId: bigint; token: Address; cause: Address }[];
}): RulesRec {
  return {
    payoutCause: cfg.payoutCause,
    ratioBps: cfg.ratioBps,
    perGiftCap: cfg.perGiftCap,
    periodCap: cfg.periodCap,
    totalCap: cfg.totalCap,
    watch: cfg.watch.map((w) => ({ chainId: Number(w.chainId), token: w.token, cause: w.cause })),
  };
}

console.error("reading PledgeCreated…");
const createdLogs = await logs(base, factory, BigInt(factoryBlock), o.baseSepolia.logsRange);
const pledges: PledgeRec[] = [];
for (const l of createdLogs) {
  let ev;
  try {
    ev = decodeEventLog({ abi, data: l.data, topics: l.topics });
  } catch {
    continue; // OwnershipTransferred, UsdcRegistered, …
  }
  if (ev.eventName !== "PledgeCreated" || !l.transactionHash) continue;
  pledges.push({
    address: ev.args.pledge,
    matcher: ev.args.matcher,
    createdTx: l.transactionHash,
    rules: rulesOf(ev.args.config),
    events: [],
    usdcBalance: 0n,
  });
}

console.error(`reading events of ${pledges.length} pledges…`);
const pledgeLogs = pledges.length
  ? await logs(
      base,
      pledges.map((p) => p.address),
      BigInt(factoryBlock),
      o.baseSepolia.logsRange,
    )
  : [];
for (const l of pledgeLogs) {
  const p = pledges.find((x) => getAddress(x.address) === getAddress(l.address));
  if (!p || !l.transactionHash || l.blockNumber === null || l.logIndex === null) continue;
  let ev;
  try {
    ev = decodeEventLog({ abi, data: l.data, topics: l.topics });
  } catch {
    continue;
  }
  const at = { tx: l.transactionHash, block: l.blockNumber, logIndex: l.logIndex };
  let rec: PledgeEvent | undefined;
  switch (ev.eventName) {
    case "Matched":
      rec = {
        kind: "Matched",
        ...at,
        key: ev.args.key,
        originChainId: Number(ev.args.originChainId),
        donor: ev.args.donor,
        token: ev.args.token,
        originTxHash: ev.args.originTxHash,
        originLogIndex: Number(ev.args.originLogIndex),
        giftAmount: ev.args.giftAmount,
        matchAmount: ev.args.matchAmount,
        periodStart: ev.args.periodStart,
        periodSpent: ev.args.periodSpent,
        totalSpent: ev.args.totalSpent,
      };
      break;
    case "MatchSkipped":
      rec = { kind: "MatchSkipped", ...at, key: ev.args.key, reason: ev.args.reason };
      break;
    case "ConfigUpdated":
      rec = { kind: "ConfigUpdated", ...at, rules: rulesOf(ev.args.config) };
      break;
    case "Paused":
    case "Resumed":
    case "Exhausted":
    case "Closed":
      rec = { kind: ev.eventName, ...at };
      break;
    default:
      break;
  }
  if (rec) p.events.push(rec);
}

console.error("reading GiftForwarded on Lasna…");
const forwarded = new Map<string, Hex>();
for (const l of await logs(las, reactive, BigInt(reactiveBlock), 5_000n)) {
  try {
    const ev = decodeEventLog({ abi, data: l.data, topics: l.topics });
    if (ev.eventName === "GiftForwarded" && l.transactionHash)
      forwarded.set(`${getAddress(ev.args.pledge)}:${ev.args.originKey}`, l.transactionHash);
  } catch {
    // other RC events
  }
}

const chainById = new Map<number, OriginChain>(Object.values(o).map((c) => [c.chain.id, c]));
const origin = new Map<string, OriginLog>();
const matchTx = new Map<string, MatchTx>();
const giftTime = new Map<string, number>();
const matchTime = new Map<string, number>();

console.error("checking origin logs and match transactions…");
for (const p of pledges) {
  p.usdcBalance = await base.readContract({ address: baseUsdc, abi, functionName: "balanceOf", args: [p.address] });
  for (const e of p.events) {
    if (e.kind !== "Matched") continue;
    const id = originId(e.originChainId, e.originTxHash, e.originLogIndex);
    const oc = chainById.get(e.originChainId);
    if (oc && !origin.has(id)) {
      // Point lookups go to the send RPC first: public endpoints may prune old receipts (Sepolia publicnode, 2026-11-24).
      const clients = [...new Set([oc.rpc, oc.logsRpc])].map(
        (url) => createPublicClient({ chain: oc.chain, transport: http(url) }) as PublicClient,
      );
      const hash = `0x${e.originTxHash.toString(16).padStart(64, "0")}` as Hex;
      try {
        const { client, r } = await receiptFrom(clients, hash);
        const l = r.logs.find((x) => x.logIndex === e.originLogIndex);
        const b = await client.getBlock({ blockNumber: r.blockNumber });
        giftTime.set(id, Number(b.timestamp));
        if (!l) origin.set(id, { found: false });
        else {
          let t: OriginLog = { found: true, address: l.address, isTransfer: false };
          try {
            const ev = decodeEventLog({ abi, data: l.data, topics: l.topics });
            if (ev.eventName === "Transfer")
              t = { ...t, isTransfer: true, from: ev.args.from, to: ev.args.to, value: ev.args.value };
          } catch {
            // not a Transfer
          }
          origin.set(id, t);
        }
      } catch {
        origin.set(id, { found: false });
      }
    }
    const tx = await base.getTransaction({ hash: e.tx });
    const r = await base.getTransactionReceipt({ hash: e.tx });
    const b = await base.getBlock({ blockNumber: r.blockNumber });
    matchTime.set(e.tx.toLowerCase(), Number(b.timestamp));
    const transfers = r.logs
      .filter((l) => getAddress(l.address) === getAddress(baseUsdc))
      .flatMap((l) => {
        try {
          const ev = decodeEventLog({ abi, data: l.data, topics: l.topics });
          return ev.eventName === "Transfer" ? [{ from: ev.args.from, to: ev.args.to, value: ev.args.value }] : [];
        } catch {
          return [];
        }
      });
    matchTx.set(e.tx.toLowerCase(), { to: tx.to, usdcTransfers: transfers });
  }
}

const report = verify({
  pledges,
  usdc: { 11155111: o.sepolia.usdc, 84532: o.baseSepolia.usdc, 1301: o.unichainSepolia.usdc },
  callbackProxy: d.baseSepolia.callbackProxy,
  origin,
  matchTx,
});

// ---- Markdown ------------------------------------------------------------------------------------------------
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-4)}`;
const link = (url: string, h: string) => `[\`${short(h)}\`](${url}/tx/${h})`;
const lines: string[] = [];
const now = new Date().toISOString();
lines.push("# Twofold verification report", "");
lines.push(
  `Generated ${now} by \`pnpm tsx scripts/verify.ts\` from on-chain data only: the factory's \`PledgeCreated\`, every pledge's events,`,
);
lines.push(
  "the reactive contract's `GiftForwarded` on Lasna, each gift's origin receipt and each match's Base Sepolia transaction.",
  "",
);
lines.push(
  `**Result: ${report.passed ? "all invariants hold" : "FAILURES FOUND"}.** ${pledges.length} pledges, ${report.matches} matches, ${report.skips} ${report.skips === 1 ? "skip" : "skips"}.`,
  "",
);
lines.push("| Invariant | What is checked | Checked | Result |", "|---|---|---|---|");
for (const k of report.checks)
  lines.push(
    `| ${k.id} | ${k.title} | ${k.checked} | ${k.failures.length === 0 ? "pass" : `**${k.failures.length} failed**`} |`,
  );
lines.push("");
const failures = report.checks.flatMap((k) => k.failures.map((f) => `- ${k.id}: ${f}`));
if (failures.length) lines.push("## Failures", "", ...failures, "");
const latencies: number[] = [];
for (const p of pledges) {
  const ms = p.events.filter((e): e is Extract<PledgeEvent, { kind: "Matched" }> => e.kind === "Matched");
  lines.push(`## Pledge \`${p.address}\``, "");
  lines.push(
    `Created in ${link(o.baseSepolia.explorer, p.createdTx)} · ${ms.length} matches · pays \`${p.rules.payoutCause}\` · USDC held by the pledge: ${usdc(p.usdcBalance)}`,
    "",
  );
  if (ms.length === 0) continue;
  lines.push(
    "| # | Gift (origin) | Lasna `GiftForwarded` | `Matched` (Base Sepolia) | Gift → match |",
    "|---|---|---|---|---|",
  );
  ms.forEach((e, i) => {
    const oc = chainById.get(e.originChainId);
    const hash = `0x${e.originTxHash.toString(16).padStart(64, "0")}`;
    const fwd = forwarded.get(`${getAddress(p.address)}:${e.key}`);
    const gt = giftTime.get(originId(e.originChainId, e.originTxHash, e.originLogIndex));
    const mt = matchTime.get(e.tx.toLowerCase());
    const lat = gt !== undefined && mt !== undefined ? mt - gt : undefined;
    if (lat !== undefined) latencies.push(lat);
    lines.push(
      `| ${i + 1} | ${oc?.label ?? e.originChainId} ${oc ? link(oc.explorer, hash) : hash} · ${usdc(e.giftAmount)} USDC | ${fwd ? link("https://lasna.reactscan.net", fwd) : "—"} | ${link(o.baseSepolia.explorer, e.tx)} · ${usdc(e.matchAmount)} USDC | ${lat === undefined ? "—" : `${lat} s`} |`,
    );
  });
  lines.push("");
}
if (latencies.length) {
  const sorted = [...latencies].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  lines.push(
    `Median gift → match latency over ${sorted.length} matches: **${median} s** (min ${sorted[0]} s, max ${sorted[sorted.length - 1]} s), from block timestamps.`,
    "",
  );
}
writeFileSync(outPath, lines.join("\n"));
console.error(`wrote ${outPath}: ${report.passed ? "PASS" : "FAIL"}`);
process.exit(report.passed ? 0 : 1);

/** The receipt from the first client that has it, with that client (for the matching block lookup). */
async function receiptFrom(clients: PublicClient[], hash: Hex) {
  let last: unknown;
  for (const client of clients) {
    try {
      return { client, r: await client.getTransactionReceipt({ hash }) };
    } catch (err) {
      last = err;
    }
  }
  throw last;
}
