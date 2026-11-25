import { createPublicClient, http, type Address } from "viem";
import { baseSepolia } from "viem/chains";
import { twofoldPledgeAbi, twofoldReactiveAbi } from "@/generated";
import { lasna, LOGS } from "./chains";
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

const created = new Stream(
  () => base.getBlockNumber(),
  deployments.factoryBlock,
  LOGS.base.range,
  CONCURRENCY.base,
  (fromBlock, toBlock) => base.getLogs({ address: deployments.factory, events: CREATED, fromBlock, toBlock }),
);

const forwarded = new Stream(
  () => las.getBlockNumber(),
  deployments.reactiveBlock,
  LOGS.lasna.range,
  CONCURRENCY.lasna,
  (fromBlock, toBlock) => las.getLogs({ address: deployments.reactive, events: FORWARDED, fromBlock, toBlock }),
);

/** Pledge events need the pledge list; the stream is rebuilt from the factory block when a new pledge appears. */
let pledgeStream: { addresses: string; stream: Stream } | undefined;

export interface Snapshot {
  created: ChainLog[];
  pledgeLogs: ChainLog[];
  forwarded: ChainLog[];
  fetchedAt: number;
}

/** Loads (and on later calls, tops up) every log the app needs. */
export async function loadSnapshot(): Promise<Snapshot> {
  const c = await created.poll();
  const addresses = pledgeAddresses(c);
  const key = addresses.join(",");
  if (!pledgeStream || pledgeStream.addresses !== key) {
    pledgeStream = {
      addresses: key,
      stream: new Stream(
        () => base.getBlockNumber(),
        deployments.factoryBlock,
        LOGS.base.range,
        CONCURRENCY.base,
        (fromBlock, toBlock) =>
          addresses.length === 0
            ? Promise.resolve([])
            : base.getLogs({ address: addresses, events: PLEDGE_EVENTS, fromBlock, toBlock }),
      ),
    };
  }
  const [pledgeLogs, fwd] = await Promise.all([
    pledgeStream.stream.poll(),
    forwarded.poll().catch(() => forwarded.logs),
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
