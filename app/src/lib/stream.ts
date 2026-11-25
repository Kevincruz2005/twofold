import type { ChainLog } from "./state";

/** Max concurrent eth_getLogs calls per endpoint (publicnode serves Base, Lasna's node is smaller). */
export const CONCURRENCY = { base: 6, lasna: 4 } as const;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * eth_getLogs over [from, to] in chunks of `range` blocks, at most `concurrency` calls in flight.
 * Logs come back in chunk order (the reducers depend on it). A failed chunk is retried `retries` times with a
 * growing pause; if it still fails the whole call rejects and the caller decides what to keep.
 */
export async function fetchChunks<T>(
  from: bigint,
  to: bigint,
  range: bigint,
  concurrency: number,
  get: (fromBlock: bigint, toBlock: bigint) => Promise<T[]>,
  backoffMs = 400,
  retries = 2,
): Promise<T[]> {
  const spans: [bigint, bigint][] = [];
  for (let s = from; s <= to; s += range) spans.push([s, s + range - 1n > to ? to : s + range - 1n]);
  const out: T[][] = new Array(spans.length);
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < spans.length) {
      const i = next++;
      const [a, b] = spans[i]!;
      for (let attempt = 0; ; attempt++) {
        try {
          out[i] = await get(a, b);
          break;
        } catch (e) {
          if (attempt >= retries) {
            failed = true;
            throw e;
          }
          await sleep(backoffMs * 2 ** attempt);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, spans.length) }, worker));
  return out.flat();
}

/** A log stream fetched in parallel chunks from a start block, then incrementally on each poll. */
export class Stream {
  logs: ChainLog[];
  private next: bigint;

  constructor(
    private readonly head: () => Promise<bigint>,
    from: bigint,
    private readonly range: bigint,
    private readonly concurrency: number,
    private readonly fetch: (fromBlock: bigint, toBlock: bigint) => Promise<ChainLog[]>,
    /** Logs already known for blocks before `from` (a checkpoint). Copied, never mutated. */
    seed: readonly ChainLog[] = [],
  ) {
    this.next = from;
    this.logs = [...seed];
  }

  /** Fetches everything from the last fetched block to the head. A failed poll keeps what was fetched before it. */
  async poll(): Promise<ChainLog[]> {
    const head = await this.head();
    if (this.next > head) return this.logs;
    const got = await fetchChunks(this.next, head, this.range, this.concurrency, this.fetch);
    this.logs.push(...got);
    this.next = head + 1n;
    return this.logs;
  }
}
