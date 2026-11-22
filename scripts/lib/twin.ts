import { createPublicClient, decodeEventLog, http, numberToHex, toEventSelector, type Hex, type Log } from "viem";
import { baseSepolia } from "viem/chains";
import { lasna } from "./chains.js";
import type { TestnetDeployments } from "./deployments.js";
import { SKIP_REASONS, twofoldAbi, usdc } from "./twofold.js";

const BASE_LOGS_RPC = "https://base-sepolia-rpc.publicnode.com";
const BASE_RANGE = 50_000n;
const LASNA_RANGE = 1000n;
/** topic0 of Matched or MatchSkipped. */
const TWIN_TOPICS: Hex[] = [toEventSelector(twofoldAbi[0]), toEventSelector(twofoldAbi[1])];

/** One pledge's answer to a gift on Base Sepolia. */
export interface TwinCallback {
  chain: "baseSepolia";
  pledge: Hex;
  tx: Hex;
  block: number;
  event: "Matched" | "MatchSkipped";
  matchUsdc?: string;
  reason?: string;
  timestamp: number;
}

export interface Twin {
  reactive?: { chain: "lasna"; tx: Hex; block: number; timestamp: number; pledges: Hex[] };
  /** The first pledge's twin (most gifts have one pledge). */
  callback?: TwinCallback;
  /** Every forwarded pledge's twin, when a cause has several pledges. */
  callbacks?: TwinCallback[];
  latencySeconds?: number;
}

/**
 * Polls Lasna for the GiftForwarded events of `key` (one per pledge the reactive contract forwarded the gift to;
 * ADR-016), then Base Sepolia for those pledges' Matched / MatchSkipped. Public log endpoints need an address filter,
 * which the forwarded pledges provide.
 */
export async function findTwin(
  d: TestnetDeployments,
  key: Hex,
  giftTimestamp: number,
  timeoutSeconds: number,
): Promise<Twin> {
  const base = createPublicClient({ chain: baseSepolia, transport: http(BASE_LOGS_RPC) });
  const las = createPublicClient({ chain: lasna, transport: http() });
  const rc = d.lasna.TwofoldReactive.address;
  const twin: Twin = {};
  const baseFrom = await blockBefore(base, giftTimestamp - 60);
  const lasnaFrom = await blockBefore(las, giftTimestamp - 60);
  const deadline = Date.now() + timeoutSeconds * 1000;

  while (Date.now() < deadline) {
    if (!twin.reactive && rc) {
      const logs = await scan(las, lasnaFrom, LASNA_RANGE, (fromBlock, toBlock) =>
        las.getLogs({ address: rc, event: twofoldAbi[2], args: { originKey: key }, fromBlock, toBlock }),
      );
      const first = logs[0];
      if (first?.transactionHash && first.blockNumber !== null) {
        const b = await las.getBlock({ blockNumber: first.blockNumber });
        twin.reactive = {
          chain: "lasna",
          tx: first.transactionHash,
          block: Number(first.blockNumber),
          timestamp: Number(b.timestamp),
          pledges: logs.flatMap((l) => (l.args.pledge ? [l.args.pledge] : [])),
        };
      }
    }
    const pledges = twin.reactive?.pledges ?? [];
    if (pledges.length > 0) {
      const logs = await scan(base, baseFrom, BASE_RANGE, (fromBlock, toBlock) =>
        base.request({
          method: "eth_getLogs",
          params: [
            {
              address: pledges,
              fromBlock: numberToHex(fromBlock),
              toBlock: numberToHex(toBlock),
              topics: [TWIN_TOPICS, key],
            },
          ],
        }),
      );
      const found: TwinCallback[] = [];
      for (const l of logs) {
        if (!l.transactionHash || l.blockNumber === null) continue;
        const ev = decodeEventLog({ abi: twofoldAbi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
        const blockNumber = BigInt(l.blockNumber);
        const b = await base.getBlock({ blockNumber });
        found.push({
          chain: "baseSepolia",
          pledge: l.address,
          tx: l.transactionHash,
          block: Number(blockNumber),
          event: ev.eventName === "Matched" ? "Matched" : "MatchSkipped",
          timestamp: Number(b.timestamp),
          ...(ev.eventName === "Matched" ? { matchUsdc: usdc(ev.args.matchAmount) } : {}),
          ...(ev.eventName === "MatchSkipped"
            ? { reason: SKIP_REASONS[ev.args.reason] ?? `unknown(${ev.args.reason})` }
            : {}),
        });
      }
      if (found.length >= pledges.length) {
        twin.callbacks = found;
        twin.callback = found[0];
        twin.latencySeconds = Math.max(...found.map((f) => f.timestamp)) - giftTimestamp;
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  return twin;
}

/** A block number at or a little before `timestamp`, estimated from the chain's recent average block time. */
async function blockBefore(
  client: {
    getBlockNumber: () => Promise<bigint>;
    getBlock: (a: { blockNumber: bigint }) => Promise<{ timestamp: bigint }>;
  },
  timestamp: number,
): Promise<bigint> {
  const head = await client.getBlockNumber();
  const sample = head > 1000n ? 1000n : head;
  const [h, p] = await Promise.all([
    client.getBlock({ blockNumber: head }),
    client.getBlock({ blockNumber: head - sample }),
  ]);
  const perBlock = Math.max(Number(h.timestamp - p.timestamp) / Number(sample), 0.1);
  const back = BigInt(Math.ceil(Math.max(Number(h.timestamp) - timestamp, 0) / perBlock));
  return back >= head ? 0n : head - back;
}

/** eth_getLogs from `from` to the head in chunks of `range` blocks. */
async function scan<T extends Pick<Log, "transactionHash">>(
  client: { getBlockNumber: () => Promise<bigint> },
  from: bigint,
  range: bigint,
  get: (fromBlock: bigint, toBlock: bigint) => Promise<T[]>,
): Promise<T[]> {
  const head = await client.getBlockNumber();
  const out: T[] = [];
  for (let start = from; start <= head; start += range) {
    const end = start + range - 1n > head ? head : start + range - 1n;
    out.push(...(await get(start, end)));
  }
  return out;
}
