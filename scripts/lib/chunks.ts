/** Concurrent eth_getLogs calls per endpoint; public endpoints rate-limit above this. */
export const SCAN_CONCURRENCY = 4;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * eth_getLogs over [from, to] in chunks of `range` blocks, at most `concurrency` calls in flight.
 * Results come back in chunk order. A failed chunk is retried `retries` times with a growing pause, then the call rejects.
 * (Same logic as app/src/lib/stream.ts; the packages share no code.)
 */
export async function scanRange<T>(
  from: bigint,
  to: bigint,
  range: bigint,
  get: (fromBlock: bigint, toBlock: bigint) => Promise<T[]>,
  concurrency = SCAN_CONCURRENCY,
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
