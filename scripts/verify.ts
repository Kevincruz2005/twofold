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
import { z } from "zod";
import { baseSepolia } from "viem/chains";
import { lasna, origins, type OriginChain } from "./lib/chains.js";
import { address, loadTestnet } from "./lib/deployments.js";
import { loadEnv } from "./lib/env.js";
import { usdc } from "./lib/twofold.js";
import {
  originId,
  verify,
  verifyChallenges,
  type ChallengeRec,
  type Check,
  type MatchTx,
  type OriginLog,
  type PledgeEvent,
  type PledgeRec,
  type RulesRec,
} from "./lib/verify.js";

const V1_CONFIG =
  "(address payoutCause, uint16 ratioBps, uint256 perGiftCap, uint256 periodCap, uint32 periodLength, uint256 totalCap, uint64 endTime, uint256 minGift, bool circleOnly, (uint256 chainId, address token, address cause)[] watch, string metadataURI)";
const abi = parseAbi([
  "struct WatchTarget { uint256 chainId; address token; address cause; }",
  "struct PledgeConfig { address payoutCause; uint16 ratioBps; uint256 perGiftCap; uint256 periodCap; uint32 periodLength; uint256 totalCap; uint64 endTime; uint256 minGift; bool circleOnly; uint256 perDonorCap; WatchTarget[] watch; string metadataURI; }",
  "struct ChallengeConfig { address payoutCause; uint256 goal; uint256 grant; uint64 deadline; uint256 minGift; WatchTarget[] watch; string metadataURI; }",
  "event PledgeCreated(address indexed pledge, address indexed matcher, PledgeConfig config)",
  "event Matched(bytes32 indexed key, uint256 indexed originChainId, address indexed donor, address token, uint256 originTxHash, uint256 originLogIndex, uint256 giftAmount, uint256 matchAmount, uint256 periodStart, uint256 periodSpent, uint256 totalSpent)",
  "event MatchSkipped(bytes32 indexed key, uint256 indexed originChainId, address indexed donor, uint256 originTxHash, uint256 originLogIndex, uint256 giftAmount, uint8 reason)",
  "event MatchOwed(bytes32 indexed key, uint256 indexed originChainId, address indexed donor, address token, address cause, uint256 originTxHash, uint256 originLogIndex, uint256 giftAmount, uint64 owedUntil)",
  "event Paused()",
  "event Resumed()",
  "event ConfigUpdated(PledgeConfig config)",
  "event Exhausted(uint256 totalSpent)",
  "event Closed(uint256 refundedWei)",
  "event GiftForwarded(address indexed pledge, bytes32 indexed originKey, uint256 originChainId, uint256 originTxHash, uint256 originLogIndex, uint256 reserved)",
  "event ChallengeCreated(address indexed challenge, address indexed sponsor, ChallengeConfig config)",
  "event ChallengeUnlocked(uint256 raised, uint256 giftCount, uint256 grant, bytes32 lastGiftKey)",
  "event ChallengeExpired(uint256 refundedWei)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "function balanceOf(address) view returns (uint256)",
]);
/** v1 events carry the old config layout (no perDonorCap), so they have their own signatures. */
const abiV1 = parseAbi([
  `event PledgeCreated(address indexed pledge, address indexed matcher, ${V1_CONFIG} config)`,
  `event ConfigUpdated(${V1_CONFIG} config)`,
]);

const outPath = (() => {
  const i = process.argv.indexOf("--out");
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1]! : "deployments/verification-report.md";
})();

loadEnv();
const d = loadTestnet();
const o = origins();
const baseUsdc = d.baseSepolia.usdc;
const base = createPublicClient({ chain: baseSepolia, transport: http(o.baseSepolia.logsRpc) }) as PublicClient;
const las = createPublicClient({ chain: lasna, transport: http() }) as PublicClient;

/** A deployment generation: v2 at the top of testnet.json, earlier ones under `previous`. */
interface Version {
  label: string;
  factory: Address;
  factoryBlock: number;
  reactive: Address;
  reactiveBlock: number;
  challengeFactory?: Address;
  challengeFactoryBlock?: number;
}
const deployedAt = z.object({ address, block: z.number().int() }).passthrough();
const versionSchema = z
  .object({
    version: z.string(),
    lasna: z.object({ TwofoldReactive: deployedAt }).passthrough(),
    baseSepolia: z.object({ TwofoldFactory: deployedAt, TwofoldChallengeFactory: deployedAt.optional() }).passthrough(),
  })
  .passthrough();
const current = versionSchema.parse({ version: (d as { version?: string }).version ?? "current", ...d });
const versions: Version[] = [
  current,
  ...z.array(versionSchema).parse((d as { previous?: unknown }).previous ?? []),
].map((v) => ({
  label: v.version,
  factory: v.baseSepolia.TwofoldFactory.address,
  factoryBlock: v.baseSepolia.TwofoldFactory.block,
  reactive: v.lasna.TwofoldReactive.address,
  reactiveBlock: v.lasna.TwofoldReactive.block,
  challengeFactory: v.baseSepolia.TwofoldChallengeFactory?.address,
  challengeFactoryBlock: v.baseSepolia.TwofoldChallengeFactory?.block,
}));

async function logs(client: PublicClient, addr: Address | Address[], from: bigint, range: bigint) {
  const head = await client.getBlockNumber();
  const out: Awaited<ReturnType<PublicClient["getLogs"]>> = [];
  for (let s = from; s <= head; s += range) {
    const e = s + range - 1n > head ? head : s + range - 1n;
    out.push(...(await client.getLogs({ address: addr, fromBlock: s, toBlock: e })));
  }
  return out;
}

/** Decodes with the v2 ABI, then the v1 one (old config layout). */
function decode(l: { data: Hex; topics: [Hex, ...Hex[]] | [] }) {
  for (const a of [abi, abiV1] as const) {
    try {
      return decodeEventLog({ abi: a, data: l.data, topics: l.topics });
    } catch {
      // try the next layout
    }
  }
  return undefined;
}

function rulesOf(cfg: {
  payoutCause: Address;
  ratioBps: number;
  perGiftCap: bigint;
  periodCap: bigint;
  totalCap: bigint;
  perDonorCap?: bigint;
  watch: readonly { chainId: bigint; token: Address; cause: Address }[];
}): RulesRec {
  return {
    payoutCause: cfg.payoutCause,
    ratioBps: cfg.ratioBps,
    perGiftCap: cfg.perGiftCap,
    periodCap: cfg.periodCap,
    totalCap: cfg.totalCap,
    perDonorCap: cfg.perDonorCap ?? 0n,
    watch: cfg.watch.map((w) => ({ chainId: Number(w.chainId), token: w.token, cause: w.cause })),
  };
}

const chainById = new Map<number, OriginChain>(Object.values(o).map((c) => [c.chain.id, c]));
const usdcByChain: Record<number, Address> = {
  11155111: o.sepolia.usdc,
  84532: o.baseSepolia.usdc,
  1301: o.unichainSepolia.usdc,
};
type MatchedEv = Extract<PledgeEvent, { kind: "Matched" }>;

/** Everything one version's report needs. */
interface Collected {
  version: Version;
  pledges: PledgeRec[];
  forwarded: Map<string, Hex>;
  giftTime: Map<string, number>;
  matchTime: Map<string, number>;
  checks: Check[];
  matches: number;
  skips: number;
  challenges: (ChallengeRec & { createdTx: Hex })[];
}

/** Every matcher and pledge across versions: their transfers never count toward a challenge goal. */
const allMatchersAndPledges = new Set<string>();

async function collect(v: Version): Promise<Collected> {
  console.error(`[${v.label}] reading PledgeCreated…`);
  const pledges: PledgeRec[] = [];
  for (const l of await logs(base, v.factory, BigInt(v.factoryBlock), o.baseSepolia.logsRange)) {
    const ev = decode(l);
    if (!ev || ev.eventName !== "PledgeCreated" || !l.transactionHash) continue;
    allMatchersAndPledges.add(getAddress(ev.args.matcher));
    allMatchersAndPledges.add(getAddress(ev.args.pledge));
    pledges.push({
      address: ev.args.pledge,
      matcher: ev.args.matcher,
      createdTx: l.transactionHash,
      rules: rulesOf(ev.args.config),
      events: [],
      usdcBalance: 0n,
    });
  }

  console.error(`[${v.label}] reading events of ${pledges.length} pledges…`);
  const pledgeLogs = pledges.length
    ? await logs(
        base,
        pledges.map((p) => p.address),
        BigInt(v.factoryBlock),
        o.baseSepolia.logsRange,
      )
    : [];
  for (const l of pledgeLogs) {
    const p = pledges.find((x) => getAddress(x.address) === getAddress(l.address));
    if (!p || !l.transactionHash || l.blockNumber === null || l.logIndex === null) continue;
    const ev = decode(l);
    if (!ev) continue;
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
      case "MatchOwed":
        rec = { kind: "MatchOwed", ...at, key: ev.args.key, owedUntil: ev.args.owedUntil };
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

  console.error(`[${v.label}] reading GiftForwarded on Lasna…`);
  const forwarded = new Map<string, Hex>();
  for (const l of await logs(las, v.reactive, BigInt(v.reactiveBlock), 5_000n)) {
    const ev = decode(l);
    if (ev?.eventName === "GiftForwarded" && l.transactionHash)
      forwarded.set(`${getAddress(ev.args.pledge)}:${ev.args.originKey}`, l.transactionHash);
  }

  const origin = new Map<string, OriginLog>();
  const matchTx = new Map<string, MatchTx>();
  const giftTime = new Map<string, number>();
  const matchTime = new Map<string, number>();
  console.error(`[${v.label}] checking origin logs and match transactions…`);
  for (const p of pledges) {
    p.usdcBalance = await base.readContract({ address: baseUsdc, abi, functionName: "balanceOf", args: [p.address] });
    for (const e of p.events) {
      if (e.kind !== "Matched") continue;
      await fetchOrigin(e, origin, giftTime);
      const t = await baseTx(e.tx);
      e.time = t.time;
      matchTime.set(e.tx.toLowerCase(), t.time);
      matchTx.set(e.tx.toLowerCase(), t.matchTx);
    }
  }
  const report = verify({ pledges, usdc: usdcByChain, callbackProxy: d.baseSepolia.callbackProxy, origin, matchTx });
  return {
    version: v,
    pledges,
    forwarded,
    giftTime,
    matchTime,
    checks: report.checks,
    matches: report.matches,
    skips: report.skips,
    challenges: v.challengeFactory ? await collectChallenges(v) : [],
  };
}

/** Fetches a match's origin log (and the gift's block time), trying the send RPC before the logs RPC. */
async function fetchOrigin(e: MatchedEv, origin: Map<string, OriginLog>, giftTime: Map<string, number>) {
  const id = originId(e.originChainId, e.originTxHash, e.originLogIndex);
  const oc = chainById.get(e.originChainId);
  if (!oc || origin.has(id)) return;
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
    if (!l) {
      origin.set(id, { found: false });
      return;
    }
    let t: OriginLog = { found: true, address: l.address, isTransfer: false };
    const ev = decode(l);
    if (ev?.eventName === "Transfer")
      t = { ...t, isTransfer: true, from: ev.args.from, to: ev.args.to, value: ev.args.value };
    origin.set(id, t);
  } catch {
    origin.set(id, { found: false });
  }
}

/** A Base Sepolia transaction's recipient, USDC transfers and block time. */
async function baseTx(hash: Hex): Promise<{ matchTx: MatchTx; time: number; block: bigint }> {
  const tx = await base.getTransaction({ hash });
  const r = await base.getTransactionReceipt({ hash });
  const b = await base.getBlock({ blockNumber: r.blockNumber });
  const usdcTransfers = r.logs
    .filter((l) => getAddress(l.address) === getAddress(baseUsdc))
    .flatMap((l) => {
      const ev = decode(l);
      return ev?.eventName === "Transfer" ? [{ from: ev.args.from, to: ev.args.to, value: ev.args.value }] : [];
    });
  return { matchTx: { to: tx.to, usdcTransfers }, time: Number(b.timestamp), block: r.blockNumber };
}

/** The first block at or after `time` on a chain (binary search on block timestamps). */
async function blockAt(client: PublicClient, time: number): Promise<bigint> {
  let hi = await client.getBlockNumber();
  let lo = hi > 2_000_000n ? hi - 2_000_000n : 0n;
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    const b = await client.getBlock({ blockNumber: mid });
    if (Number(b.timestamp) < time) lo = mid + 1n;
    else hi = mid;
  }
  return lo;
}

/** Challenges of a version, with their unlock transaction and an independent recount of the goal (I-15…I-18). */
async function collectChallenges(v: Version): Promise<(ChallengeRec & { createdTx: Hex })[]> {
  if (!v.challengeFactory || v.challengeFactoryBlock === undefined) return [];
  console.error(`[${v.label}] reading challenges…`);
  const out: (ChallengeRec & { createdTx: Hex })[] = [];
  const created = await logs(base, v.challengeFactory, BigInt(v.challengeFactoryBlock), o.baseSepolia.logsRange);
  const sponsors = new Set<string>();
  const cfgs: { ch: ChallengeRec & { createdTx: Hex }; block: bigint; minGift: bigint; watch: RulesRec["watch"] }[] =
    [];
  for (const l of created) {
    const ev = decode(l);
    if (ev?.eventName !== "ChallengeCreated" || !l.transactionHash || l.blockNumber === null) continue;
    sponsors.add(getAddress(ev.args.sponsor));
    const cfg = ev.args.config;
    cfgs.push({
      ch: {
        address: ev.args.challenge,
        sponsor: ev.args.sponsor,
        payoutCause: cfg.payoutCause,
        goal: cfg.goal,
        grant: cfg.grant,
        unlocks: [],
        deadline: Number(cfg.deadline),
        expiries: [],
        createdTx: l.transactionHash,
      },
      block: l.blockNumber,
      minGift: cfg.minGift,
      watch: cfg.watch.map((w) => ({ chainId: Number(w.chainId), token: w.token, cause: w.cause })),
    });
  }
  if (cfgs.length === 0) return out;
  const evs = await logs(
    base,
    cfgs.map((c) => c.ch.address),
    BigInt(v.challengeFactoryBlock),
    o.baseSepolia.logsRange,
  );
  for (const { ch, block, minGift, watch } of cfgs) {
    for (const l of evs) {
      if (getAddress(l.address) !== getAddress(ch.address)) continue;
      const ev = decode(l);
      if (ev?.eventName === "ChallengeUnlocked" && l.transactionHash)
        ch.unlocks.push({ tx: l.transactionHash, raised: ev.args.raised });
      if (ev?.eventName === "ChallengeExpired" && l.transactionHash) {
        const t = await baseTx(l.transactionHash);
        ch.expiries?.push({ tx: l.transactionHash, time: t.time, matchTx: t.matchTx });
      }
    }
    const u = ch.unlocks[0];
    if (u) {
      const t = await baseTx(u.tx);
      ch.unlockTx = t.matchTx;
      const from = Number((await base.getBlock({ blockNumber: block })).timestamp);
      ch.recount = await recount(watch, minGift, from, t.time, sponsors);
    }
    out.push(ch);
  }
  return out;
}

/** USDC sent to the watched causes between two times, by senders that never count, gifts >= minGift only. */
async function recount(
  watch: RulesRec["watch"],
  minGift: bigint,
  from: number,
  to: number,
  sponsors: Set<string>,
): Promise<bigint> {
  let sum = 0n;
  for (const w of watch) {
    const oc = chainById.get(w.chainId);
    if (!oc) continue;
    const client = createPublicClient({ chain: oc.chain, transport: http(oc.logsRpc) }) as PublicClient;
    const a = await blockAt(client, from);
    const b = await blockAt(client, to + 1);
    for (let s = a; s <= b; s += oc.logsRange) {
      const e = s + oc.logsRange - 1n > b ? b : s + oc.logsRange - 1n;
      const ls = await client.getLogs({
        address: w.token,
        event: parseAbi(["event Transfer(address indexed from, address indexed to, uint256 value)"])[0],
        args: { to: w.cause },
        fromBlock: s,
        toBlock: e,
      });
      for (const l of ls) {
        const sender = getAddress(l.args.from ?? "0x0000000000000000000000000000000000000000");
        const value = l.args.value ?? 0n;
        if (
          sender === "0x0000000000000000000000000000000000000000" ||
          sender === getAddress(w.cause) ||
          allMatchersAndPledges.has(sender) ||
          sponsors.has(sender) ||
          value < minGift
        )
          continue;
        sum += value;
      }
    }
  }
  return sum;
}

const results: Collected[] = [];
for (const v of versions) results.push(await collect(v));
const challengeChecks = verifyChallenges(
  results.flatMap((r) => r.challenges),
  d.baseSepolia.callbackProxy,
);
const passed =
  results.every((r) => r.checks.every((k) => k.failures.length === 0)) &&
  challengeChecks.every((k) => k.failures.length === 0);

// ---- Markdown ------------------------------------------------------------------------------------------------
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-4)}`;
const link = (url: string, h: string) => `[\`${short(h)}\`](${url}/tx/${h})`;
const lines: string[] = [];
lines.push("# Twofold verification report", "");
lines.push(
  `Generated ${new Date().toISOString()} by \`pnpm verify\` from on-chain data only: each factory's creation events, every`,
  "pledge's and challenge's events, the reactive contract's `GiftForwarded` on Lasna, each gift's origin receipt, each match's",
  "Base Sepolia transaction, and, for challenge grants, an independent recount of the gifts on every watched chain.",
  "",
);
const totalMatches = results.reduce((n, r) => n + r.matches, 0);
const totalPledges = results.reduce((n, r) => n + r.pledges.length, 0);
lines.push(
  `**Result: ${passed ? "all invariants hold" : "FAILURES FOUND"}.** ${results.map((r) => r.version.label).join(" + ")}: ${totalPledges} pledges, ${totalMatches} matches, ${results.flatMap((r) => r.challenges).length} challenge grants.`,
  "",
);
const latencies: number[] = [];
for (const r of results) {
  lines.push(
    `## ${r.version.label}: factory \`${r.version.factory}\` · reactive \`${r.version.reactive}\``,
    "",
    `${r.pledges.length} pledges, ${r.matches} matches, ${r.skips} ${r.skips === 1 ? "skip" : "skips"}.`,
    "",
  );
  lines.push("| Invariant | What is checked | Checked | Result |", "|---|---|---|---|");
  for (const k of r.checks)
    lines.push(
      `| ${k.id} | ${k.title} | ${k.checked} | ${k.failures.length === 0 ? "pass" : `**${k.failures.length} failed**`} |`,
    );
  lines.push("");
  const failures = r.checks.flatMap((k) => k.failures.map((f) => `- ${k.id}: ${f}`));
  if (failures.length) lines.push("### Failures", "", ...failures, "");
  for (const p of r.pledges) {
    const ms = p.events.filter((e): e is MatchedEv => e.kind === "Matched");
    lines.push(`### Pledge \`${p.address}\``, "");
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
      const fwd = r.forwarded.get(`${getAddress(p.address)}:${e.key}`);
      const gt = r.giftTime.get(originId(e.originChainId, e.originTxHash, e.originLogIndex));
      const mt = r.matchTime.get(e.tx.toLowerCase());
      const lat = gt !== undefined && mt !== undefined ? mt - gt : undefined;
      const late = p.events.some((x) => x.kind === "MatchOwed" && x.key === e.key);
      if (lat !== undefined && !late) latencies.push(lat);
      lines.push(
        `| ${i + 1} | ${oc?.label ?? e.originChainId} ${oc ? link(oc.explorer, hash) : hash} · ${usdc(e.giftAmount)} USDC | ${fwd ? link("https://lasna.reactscan.net", fwd) : "—"} | ${link(o.baseSepolia.explorer, e.tx)} · ${usdc(e.matchAmount)} USDC${late ? " (owed, paid late)" : ""} | ${lat === undefined ? "—" : `${lat} s`} |`,
      );
    });
    lines.push("");
  }
}
const allChallenges = results.flatMap((r) => r.challenges);
if (allChallenges.length) {
  lines.push("## Challenge grants", "");
  lines.push("| Invariant | What is checked | Checked | Result |", "|---|---|---|---|");
  for (const k of challengeChecks)
    lines.push(
      `| ${k.id} | ${k.title} | ${k.checked} | ${k.failures.length === 0 ? "pass" : `**${k.failures.length} failed**`} |`,
    );
  lines.push("");
  const failures = challengeChecks.flatMap((k) => k.failures.map((f) => `- ${k.id}: ${f}`));
  if (failures.length) lines.push("### Failures", "", ...failures, "");
  lines.push(
    "| Challenge | Goal / grant | Outcome (Base Sepolia) | Raised (Lasna) | Recounted from origin chains |",
    "|---|---|---|---|---|",
  );
  for (const ch of allChallenges) {
    const u = ch.unlocks[0];
    const ex = ch.expiries?.[0];
    const outcome = u
      ? `unlocked ${link(o.baseSepolia.explorer, u.tx)}`
      : ex
        ? `expired by Cron ${link(o.baseSepolia.explorer, ex.tx)}`
        : "open";
    lines.push(
      `| \`${ch.address}\` | ${usdc(ch.goal)} / ${usdc(ch.grant)} USDC | ${outcome} | ${u ? `${usdc(u.raised)} USDC` : "—"} | ${ch.recount === undefined ? "—" : `${usdc(ch.recount)} USDC`} |`,
    );
  }
  lines.push("");
}
if (latencies.length) {
  const sorted = [...latencies].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  lines.push(
    `Median gift → match latency over ${sorted.length} on-time matches: **${median} s** (min ${sorted[0]} s, max ${sorted[sorted.length - 1]} s), from block timestamps.`,
    "",
  );
}
writeFileSync(outPath, lines.join("\n"));
console.error(`wrote ${outPath}: ${passed ? "PASS" : "FAIL"}`);
process.exit(passed ? 0 : 1);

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
