import { createPublicClient, decodeEventLog, http, type Address, type Hex } from "viem";
import { baseSepolia } from "viem/chains";
import { twofoldChallengeAbi, twofoldChallengeFactoryAbi, twofoldChallengeReactiveAbi } from "@/generated";
import { lasna, LOGS } from "./chains";
import { deployments } from "./deployments";
import { nameOf, type ChainLog, type WatchView } from "./state";
import { CONCURRENCY, fetchChunks } from "./stream";

export type ChallengeStatus = "Active" | "Unlocked" | "Expired" | "Closed";

/** One gift counted toward a challenge on Lasna (ChallengeProgress). */
export interface ChallengeGift {
  key: Hex;
  /** The sender of the gift. */
  donor: Address;
  /** What the donor sent. */
  amount: bigint;
  /** The part that counted (less than `amount` once the donor hit the per-donor limit). */
  counted: bigint;
  raised: bigint;
  count: number;
  /** Distinct donors counted after this gift. */
  donors: number;
  /** Lasna tx that counted it. */
  tx: Hex;
}

/** A challenge grant rebuilt from events alone (factory, challenge, challenge RC). */
export interface ChallengeState {
  address: Address;
  sponsor: Address;
  createdTx: Hex;
  createdBlock: bigint;
  payoutCause: Address;
  name: string;
  goal: bigint;
  grant: bigint;
  deadline: number;
  minGift: bigint;
  watch: WatchView[];
  status: ChallengeStatus;
  raised: bigint;
  giftCount: number;
  /** Distinct donors with a counted gift. */
  donors: number;
  /** Distinct donors needed before the grant unlocks. */
  minDonors: number;
  /** Most one donor counts (0 = no limit). */
  maxPerDonor: bigint;
  /** Only listed addresses count. */
  circleOnly: boolean;
  circleSize: number;
  /** The largest donor's counted total as basis points of `raised` (0 until a gift counts). */
  largestShareBps: number;
  /** Newest first. */
  gifts: ChallengeGift[];
  unlockTx?: Hex;
  /** Set when the goal was reached but the sponsor was short; paid automatically until then. */
  owedUntil?: number;
}

function order(a: ChainLog, b: ChainLog): number {
  const ab = a.blockNumber ?? 0n;
  const bb = b.blockNumber ?? 0n;
  if (ab !== bb) return ab < bb ? -1 : 1;
  return (a.logIndex ?? 0) - (b.logIndex ?? 0);
}

function decode(abi: typeof twofoldChallengeAbi | typeof twofoldChallengeReactiveAbi, l: ChainLog) {
  try {
    return decodeEventLog({ abi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
  } catch {
    return undefined;
  }
}

/** Rebuilds every challenge from its creation, its own events and the Lasna progress events. Pure. */
export function reduceChallenges(
  created: readonly ChainLog[],
  challengeLogs: readonly ChainLog[],
  progress: readonly ChainLog[],
): Map<Address, ChallengeState> {
  const out = new Map<Address, ChallengeState>();
  for (const l of [...created].sort(order)) {
    const ev = decode(twofoldChallengeAbi, l);
    if (ev?.eventName !== "ChallengeCreated" || !l.transactionHash || l.blockNumber === null) continue;
    const cfg = ev.args.config;
    out.set(ev.args.challenge, {
      address: ev.args.challenge,
      sponsor: ev.args.sponsor,
      createdTx: l.transactionHash,
      createdBlock: l.blockNumber,
      payoutCause: cfg.payoutCause,
      name: nameOf(cfg.metadataURI, cfg.payoutCause),
      goal: cfg.goal,
      grant: cfg.grant,
      deadline: Number(cfg.deadline),
      minGift: cfg.minGift,
      maxPerDonor: cfg.maxPerDonor,
      minDonors: cfg.minDonors,
      circleOnly: cfg.circleOnly,
      circleSize: cfg.circle.length,
      donors: 0,
      largestShareBps: 0,
      watch: cfg.watch.map((w) => ({ chainId: Number(w.chainId), token: w.token, cause: w.cause })),
      status: "Active",
      raised: 0n,
      giftCount: 0,
      gifts: [],
    });
  }
  const perDonor = new Map<Address, Map<string, bigint>>();
  const find = (a: string) => [...out.values()].find((c) => c.address.toLowerCase() === a.toLowerCase());
  for (const l of [...progress].sort(order)) {
    const ev = decode(twofoldChallengeReactiveAbi, l);
    if (ev?.eventName !== "ChallengeProgress" || !l.transactionHash) continue;
    const c = find(ev.args.challenge);
    if (!c) continue;
    c.raised = ev.args.raised;
    c.giftCount = Number(ev.args.giftCount);
    c.donors = Number(ev.args.donors);
    const shares = perDonor.get(c.address) ?? new Map<string, bigint>();
    perDonor.set(c.address, shares);
    const d = ev.args.donor.toLowerCase();
    const total = (shares.get(d) ?? 0n) + ev.args.counted;
    shares.set(d, total);
    const largest = [...shares.values()].reduce((m, v) => (v > m ? v : m), 0n);
    c.largestShareBps = c.raised > 0n ? Number((largest * 10_000n) / c.raised) : 0;
    c.gifts.unshift({
      key: ev.args.originKey,
      donor: ev.args.donor,
      amount: ev.args.amount,
      counted: ev.args.counted,
      donors: Number(ev.args.donors),
      raised: ev.args.raised,
      count: Number(ev.args.giftCount),
      tx: l.transactionHash,
    });
  }
  for (const l of [...challengeLogs].sort(order)) {
    const c = find(l.address);
    const ev = decode(twofoldChallengeAbi, l);
    if (!c || !ev || !l.transactionHash) continue;
    if (ev.eventName === "ChallengeUnlocked") {
      c.status = "Unlocked";
      c.unlockTx = l.transactionHash;
    } else if (ev.eventName === "ChallengeOwed") c.owedUntil = Number(ev.args.owedUntil);
    else if (ev.eventName === "ChallengeExpired") c.status = "Expired";
    else if (ev.eventName === "Closed") c.status = "Closed";
  }
  return out;
}

const base = createPublicClient({ chain: baseSepolia, transport: http(LOGS.base.url) });
const las = createPublicClient({ chain: lasna, transport: http(LOGS.lasna.url) });
const CREATED = twofoldChallengeFactoryAbi.filter((x) => x.type === "event" && x.name === "ChallengeCreated");
const EVENTS = twofoldChallengeAbi.filter(
  (x) => x.type === "event" && ["ChallengeUnlocked", "ChallengeOwed", "ChallengeExpired", "Closed"].includes(x.name),
);
const PROGRESS = twofoldChallengeReactiveAbi.filter((x) => x.type === "event" && x.name === "ChallengeProgress");

async function chunked(
  client: { getBlockNumber: () => Promise<bigint> },
  from: bigint,
  range: bigint,
  concurrency: number,
  fetch: (a: bigint, b: bigint) => Promise<ChainLog[]>,
): Promise<ChainLog[]> {
  return fetchChunks(from, await client.getBlockNumber(), range, concurrency, fetch);
}

/** Fetches every log the challenge views need. */
export async function loadChallenges(): Promise<ChallengeState[]> {
  const created = await chunked(
    base,
    deployments.challengeFactoryBlock,
    LOGS.base.range,
    CONCURRENCY.base,
    (fromBlock, toBlock) =>
      base.getLogs({ address: deployments.challengeFactory, events: CREATED, fromBlock, toBlock }),
  );
  const addresses = created.flatMap((l) => (l.topics[1] ? [`0x${l.topics[1].slice(26)}` as Address] : []));
  const [own, progress] = await Promise.all([
    addresses.length
      ? chunked(base, deployments.challengeFactoryBlock, LOGS.base.range, CONCURRENCY.base, (fromBlock, toBlock) =>
          base.getLogs({ address: addresses, events: EVENTS, fromBlock, toBlock }),
        )
      : Promise.resolve([]),
    chunked(las, deployments.challengeReactiveBlock, LOGS.lasna.range, CONCURRENCY.lasna, (fromBlock, toBlock) =>
      las.getLogs({ address: deployments.challengeReactive, events: PROGRESS, fromBlock, toBlock }),
    ).catch(() => [] as ChainLog[]),
  ]);
  return [...reduceChallenges(created, own, progress).values()].sort((a, b) =>
    a.createdBlock < b.createdBlock ? 1 : -1,
  );
}
