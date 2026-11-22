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

export interface Twin {
  reactive?: { chain: "lasna"; tx: Hex; block: number; timestamp: number };
  callback?: {
    chain: "baseSepolia";
    tx: Hex;
    block: number;
    event: "Matched" | "MatchSkipped";
    matchUsdc?: string;
    reason?: string;
    timestamp: number;
  };
  latencySeconds?: number;
}

/** Polls Lasna (GiftForwarded) and Base Sepolia (Matched / MatchSkipped) for the twin of `key`. */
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

  while (Date.now() < deadline && !twin.callback) {
    if (!twin.reactive && rc) {
      const logs = await scan(las, lasnaFrom, LASNA_RANGE, (fromBlock, toBlock) =>
        las.getLogs({ address: rc, event: twofoldAbi[2], args: { originKey: key }, fromBlock, toBlock }),
      );
      const l = logs[0];
      if (l?.transactionHash && l.blockNumber !== null) {
        const b = await las.getBlock({ blockNumber: l.blockNumber });
        twin.reactive = {
          chain: "lasna",
          tx: l.transactionHash,
          block: Number(l.blockNumber),
          timestamp: Number(b.timestamp),
        };
      }
    }
    const logs = await scan(base, baseFrom, BASE_RANGE, (fromBlock, toBlock) =>
      base.request({
        method: "eth_getLogs",
        params: [{ fromBlock: numberToHex(fromBlock), toBlock: numberToHex(toBlock), topics: [TWIN_TOPICS, key] }],
      }),
    );
    const l = logs[0];
    if (l?.transactionHash && l.blockNumber !== null) {
      const ev = decodeEventLog({ abi: twofoldAbi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
      const blockNumber = BigInt(l.blockNumber);
      const b = await base.getBlock({ blockNumber });
      const ts = Number(b.timestamp);
      twin.callback = {
        chain: "baseSepolia",
        tx: l.transactionHash,
        block: Number(blockNumber),
        event: ev.eventName === "Matched" ? "Matched" : "MatchSkipped",
        timestamp: ts,
        ...(ev.eventName === "Matched" ? { matchUsdc: usdc(ev.args.matchAmount) } : {}),
        ...(ev.eventName === "MatchSkipped"
          ? { reason: SKIP_REASONS[ev.args.reason] ?? `unknown(${ev.args.reason})` }
          : {}),
      };
      twin.latencySeconds = ts - giftTimestamp;
      break;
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
