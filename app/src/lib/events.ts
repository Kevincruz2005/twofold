import { createPublicClient, http, type Address } from "viem";
import { baseSepolia } from "viem/chains";
import { twofoldPledgeAbi, twofoldReactiveAbi } from "@/generated";
import { lasna, LOGS } from "./chains";
import { loadCheckpoint, type Checkpoint, type LoadOpts } from "./checkpoint";
import { deployments } from "./deployments";
import type { ChainLog } from "./state";
import { CONCURRENCY, Stream } from "./stream";

const base = createPublicClient({ chain: baseSepolia, transport: http(LOGS.base.url) });
const las = createPublicClient({ chain: lasna, transport: http(LOGS.lasna.url) });

const PLEDGE_EVENTS = twofoldPledgeAbi.filter(
  (x) =>
    x.type === "event" &&
    [
      "Matched",
      "MatchSkipped",
      "MatchOwed",
      "OwedForgiven",
      "GasLow",
      "TankToppedUp",
      "Paused",
      "Resumed",
      "ConfigUpdated",
      "CircleUpdated",
      "Exhausted",
      "Closed",
    ].includes(x.name),
);
const CREATED = twofoldPledgeAbi.filter((x) => x.type === "event" && x.name === "PledgeCreated");
const FORWARDED = twofoldReactiveAbi.filter((x) => x.type === "event" && x.name === "GiftForwarded");

const headOf = (client: { getBlockNumber: () => Promise<bigint> }, fixed?: bigint) => async () =>
  fixed ?? (await client.getBlockNumber());

interface Streams {
  strict: boolean;
  checkpoint?: Checkpoint;
  head: () => Promise<bigint>;
  created: Stream;
  forwarded: Stream;
}

let streams: Promise<Streams> | undefined;

/** Streams start after the checkpoint when there is one; the options of the first call stick. */
function openStreams(opts: LoadOpts): Promise<Streams> {
  streams ??= (async () => {
    const checkpoint = opts.checkpoint === undefined ? await loadCheckpoint() : (opts.checkpoint ?? undefined);
    const head = headOf(base, opts.heads?.base);
    const start = checkpoint ? checkpoint.heads.base + 1n : deployments.factoryBlock;
    return {
      strict: !!opts.heads,
      checkpoint,
      head,
      created: new Stream(
        head,
        start,
        LOGS.base.range,
        CONCURRENCY.base,
        (fromBlock, toBlock) => base.getLogs({ address: deployments.factory, events: CREATED, fromBlock, toBlock }),
        checkpoint?.created,
      ),
      forwarded: new Stream(
        headOf(las, opts.heads?.lasna),
        checkpoint ? checkpoint.heads.lasna + 1n : deployments.reactiveBlock,
        LOGS.lasna.range,
        CONCURRENCY.lasna,
        (fromBlock, toBlock) => las.getLogs({ address: deployments.reactive, events: FORWARDED, fromBlock, toBlock }),
        checkpoint?.forwarded,
      ),
    };
  })();
  return streams;
}

/**
 * Pledge events need the pledge list; the stream is rebuilt when a new pledge appears (it may have events in blocks
 * already scanned), from the checkpoint's logs (which cover every earlier pledge) or from the factory block.
 */
let pledgeStream: { addresses: string; stream: Stream } | undefined;

export interface Snapshot {
  created: ChainLog[];
  pledgeLogs: ChainLog[];
  forwarded: ChainLog[];
  fetchedAt: number;
}

/** Loads (and on later calls, tops up) every log the app needs. */
export async function loadSnapshot(opts: LoadOpts = {}): Promise<Snapshot> {
  const { strict, checkpoint, head, created, forwarded } = await openStreams(opts);
  const c = await created.poll();
  const addresses = pledgeAddresses(c);
  const key = addresses.join(",");
  if (!pledgeStream || pledgeStream.addresses !== key) {
    pledgeStream = {
      addresses: key,
      stream: new Stream(
        head,
        checkpoint ? checkpoint.heads.base + 1n : deployments.factoryBlock,
        LOGS.base.range,
        CONCURRENCY.base,
        (fromBlock, toBlock) =>
          addresses.length === 0
            ? Promise.resolve([])
            : base.getLogs({ address: addresses, events: PLEDGE_EVENTS, fromBlock, toBlock }),
        checkpoint?.pledges,
      ),
    };
  }
  const [pledgeLogs, fwd] = await Promise.all([
    pledgeStream.stream.poll(),
    forwarded.poll().catch((e) => {
      if (strict) throw e;
      return forwarded.logs;
    }),
  ]);
  return { created: c, pledgeLogs, forwarded: fwd, fetchedAt: Math.floor(Date.now() / 1000) };
}

function pledgeAddresses(logs: readonly ChainLog[]): Address[] {
  const out: Address[] = [];
  for (const l of logs) {
    const t = l.topics[1];
    if (t) out.push(`0x${t.slice(26)}` as Address);
  }
  return out;
}
