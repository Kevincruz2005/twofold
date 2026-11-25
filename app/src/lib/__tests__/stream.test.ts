import { describe, expect, it } from "vitest";
import type { ChainLog } from "../state";
import { fetchChunks, Stream } from "../stream";

const tick = () => new Promise((r) => setTimeout(r, 1));
const log = (n: bigint): ChainLog => ({
  address: "0x00000000000000000000000000000000000000aa",
  data: "0x",
  topics: [],
  blockNumber: n,
  logIndex: 0,
  transactionHash: "0x01",
});

describe("fetchChunks", () => {
  it("covers [from, to] exactly once, in chunk order", async () => {
    const seen: [bigint, bigint][] = [];
    const out = await fetchChunks(5n, 27n, 10n, 3, async (a, b) => {
      await new Promise((r) => setTimeout(r, Number(30n - a)));
      seen.push([a, b]);
      return [`${a}-${b}`];
    });
    expect(out).toEqual(["5-14", "15-24", "25-27"]);
    expect(seen.sort((x, y) => Number(x[0] - y[0]))).toEqual([
      [5n, 14n],
      [15n, 24n],
      [25n, 27n],
    ]);
  });

  it("returns nothing when from is past to", async () => {
    expect(await fetchChunks(10n, 9n, 5n, 4, async () => ["x"])).toEqual([]);
  });

  it("never has more than `concurrency` calls in flight", async () => {
    let live = 0;
    let peak = 0;
    const out = await fetchChunks(0n, 99n, 5n, 4, async (a) => {
      peak = Math.max(peak, ++live);
      await tick();
      live--;
      return [a];
    });
    expect(peak).toBe(4);
    expect(out).toEqual(Array.from({ length: 20 }, (_, i) => BigInt(i * 5)));
  });

  it("retries a failed chunk twice, then succeeds", async () => {
    const calls = new Map<bigint, number>();
    const out = await fetchChunks(
      0n,
      19n,
      10n,
      2,
      async (a) => {
        const n = (calls.get(a) ?? 0) + 1;
        calls.set(a, n);
        if (a === 10n && n < 3) throw new Error("rate limited");
        return [a];
      },
      0,
    );
    expect(out).toEqual([0n, 10n]);
    expect(calls.get(10n)).toBe(3);
  });

  it("rejects after the retries run out and stops starting new chunks", async () => {
    let calls = 0;
    await expect(
      fetchChunks(
        0n,
        9_999n,
        10n,
        1,
        async () => {
          calls++;
          throw new Error("down");
        },
        0,
      ),
    ).rejects.toThrow("down");
    expect(calls).toBe(3);
  });
});

describe("Stream", () => {
  it("starts from the seed and only fetches blocks after `from`", async () => {
    const asked: [bigint, bigint][] = [];
    let head = 120n;
    const s = new Stream(
      async () => head,
      101n,
      50n,
      2,
      async (a, b) => {
        asked.push([a, b]);
        return [log(a)];
      },
      [log(7n)],
    );
    expect((await s.poll()).map((l) => l.blockNumber)).toEqual([7n, 101n]);
    head = 130n;
    expect((await s.poll()).map((l) => l.blockNumber)).toEqual([7n, 101n, 121n]);
    expect(await s.poll()).toHaveLength(3);
    expect(asked).toEqual([
      [101n, 120n],
      [121n, 130n],
    ]);
  });

  it("keeps what it has when a poll fails and retries the same blocks", async () => {
    let fail = true;
    const s = new Stream(
      async () => 10n,
      0n,
      5n,
      1,
      async (a) => {
        if (fail) throw new Error("x");
        return [log(a)];
      },
    );
    s.logs.push(log(99n));
    await expect(s.poll()).rejects.toThrow();
    fail = false;
    expect((await s.poll()).map((l) => l.blockNumber)).toEqual([99n, 0n, 5n, 10n]);
  });
});
