import type { Address, Hex } from "viem";
import { deployments, type Deployments } from "./deployments";
import type { ChainLog } from "./state";

/** Bump when the file's shape changes: older files are then ignored and the app scans from the deployment blocks. */
export const CHECKPOINT_VERSION = 1;
export const CHECKPOINT_PATH = "/log-checkpoint.json";

/** Block numbers a checkpoint (or a fixed-head load) covers, per chain. */
export interface Heads {
  base: bigint;
  lasna: bigint;
}

/** Where a load starts and stops. Defaults: the build-time checkpoint (when valid), then the live head. */
export interface LoadOpts {
  /** Read up to these blocks instead of the live head, and fail instead of tolerating a missing Lasna stream. */
  heads?: Heads;
  /** `null` scans from the deployment blocks; undefined fetches the build-time checkpoint. */
  checkpoint?: Checkpoint | null;
}

/** Every log stream the app reads, up to `heads` (inclusive). */
export interface Checkpoint {
  heads: Heads;
  created: ChainLog[];
  pledges: ChainLog[];
  forwarded: ChainLog[];
  challengeCreated: ChainLog[];
  challengeEvents: ChainLog[];
  challengeProgress: ChainLog[];
}

const STREAMS = [
  "created",
  "pledges",
  "forwarded",
  "challengeCreated",
  "challengeEvents",
  "challengeProgress",
] as const;

/** The log fields the reducers read; bigints are decimal strings. */
interface SerializedLog {
  address: Address;
  topics: Hex[];
  data: Hex;
  blockNumber: string;
  logIndex: number;
  transactionHash: Hex;
}

export interface CheckpointFile {
  version: number;
  createdAt: string;
  /** Which deployment the logs belong to (see `deploymentKey`). */
  key: string;
  heads: { base: string; lasna: string };
  streams: Record<(typeof STREAMS)[number], SerializedLog[]>;
}

/** Identifies the contracts and start blocks the logs were read from, so a file from an older deployment is ignored. */
export function deploymentKey(d: Deployments = deployments): string {
  return [
    d.factory,
    d.factoryBlock,
    d.reactive,
    d.reactiveBlock,
    d.challengeFactory,
    d.challengeFactoryBlock,
    d.challengeReactive,
    d.challengeReactiveBlock,
  ]
    .join(":")
    .toLowerCase();
}

function dump(l: ChainLog): SerializedLog {
  if (l.blockNumber === null || l.logIndex === null || l.transactionHash === null)
    throw new Error("cannot checkpoint a pending log");
  return {
    address: l.address,
    topics: [...l.topics] as Hex[],
    data: l.data,
    blockNumber: l.blockNumber.toString(),
    logIndex: l.logIndex,
    transactionHash: l.transactionHash,
  };
}

function isHex(v: unknown): v is Hex {
  return typeof v === "string" && /^0x[0-9a-fA-F]*$/.test(v);
}

function revive(v: unknown): ChainLog {
  const l = v as Partial<SerializedLog> | null;
  if (
    !l ||
    !isHex(l.address) ||
    !isHex(l.data) ||
    !isHex(l.transactionHash) ||
    !Array.isArray(l.topics) ||
    !l.topics.every(isHex) ||
    typeof l.blockNumber !== "string" ||
    !/^\d+$/.test(l.blockNumber) ||
    !Number.isInteger(l.logIndex)
  )
    throw new Error("malformed log");
  return {
    address: l.address,
    topics: l.topics as ChainLog["topics"],
    data: l.data,
    blockNumber: BigInt(l.blockNumber),
    logIndex: l.logIndex as number,
    transactionHash: l.transactionHash,
  };
}

export function serializeCheckpoint(c: Checkpoint, key = deploymentKey(), now = new Date()): CheckpointFile {
  return {
    version: CHECKPOINT_VERSION,
    createdAt: now.toISOString(),
    key,
    heads: { base: c.heads.base.toString(), lasna: c.heads.lasna.toString() },
    streams: Object.fromEntries(STREAMS.map((s) => [s, c[s].map(dump)])) as CheckpointFile["streams"],
  };
}

/** The checkpoint in `json`, or undefined when it is malformed, from another version, or from another deployment. */
export function parseCheckpoint(json: unknown, key = deploymentKey()): Checkpoint | undefined {
  try {
    const f = json as Partial<CheckpointFile> | null;
    if (!f || f.version !== CHECKPOINT_VERSION || f.key !== key || !f.heads || !f.streams) return undefined;
    const part = (s: (typeof STREAMS)[number]): ChainLog[] => {
      const arr = f.streams?.[s];
      if (!Array.isArray(arr)) throw new Error(`missing stream ${s}`);
      return arr.map(revive);
    };
    return {
      heads: { base: BigInt(f.heads.base), lasna: BigInt(f.heads.lasna) },
      created: part("created"),
      pledges: part("pledges"),
      forwarded: part("forwarded"),
      challengeCreated: part("challengeCreated"),
      challengeEvents: part("challengeEvents"),
      challengeProgress: part("challengeProgress"),
    };
  } catch {
    return undefined;
  }
}

let cached: Promise<Checkpoint | undefined> | undefined;

/** Fetches the build-time checkpoint once; undefined (so callers scan from the deployment blocks) on any problem. */
export function loadCheckpoint(): Promise<Checkpoint | undefined> {
  cached ??= (async () => {
    try {
      const res = await fetch(CHECKPOINT_PATH, { cache: "force-cache" });
      return res.ok ? parseCheckpoint(await res.json()) : undefined;
    } catch {
      return undefined;
    }
  })();
  return cached;
}
