import { describe, expect, it } from "vitest";
import { scanRange } from "../chunks.js";

describe("scanRange", () => {
  it("covers [from, to] exactly once and keeps chunk order", async () => {
    const out = await scanRange(5n, 27n, 10n, async (a, b) => {
      await new Promise((r) => setTimeout(r, Number(30n - a)));
      return [`${a}-${b}`];
    });
    expect(out).toEqual(["5-14", "15-24", "25-27"]);
  });

  it("returns nothing when from is past to", async () => {
    expect(await scanRange(10n, 9n, 5n, async () => ["x"])).toEqual([]);
  });

  it("bounds the calls in flight", async () => {
    let live = 0;
    let peak = 0;
    const out = await scanRange(0n, 99n, 5n, async (a) => {
      peak = Math.max(peak, ++live);
      await new Promise((r) => setTimeout(r, 1));
      live--;
      return [a];
    });
    expect(peak).toBe(4);
    expect(out).toEqual(Array.from({ length: 20 }, (_, i) => BigInt(i * 5)));
  });

  it("retries a failed chunk twice, then gives up and stops", async () => {
    const calls = new Map<bigint, number>();
    const flaky = await scanRange(
      0n,
      19n,
      10n,
      async (a) => {
        const n = (calls.get(a) ?? 0) + 1;
        calls.set(a, n);
        if (a === 10n && n < 3) throw new Error("rate limited");
        return [a];
      },
      2,
      0,
    );
    expect(flaky).toEqual([0n, 10n]);
    let n = 0;
    await expect(
      scanRange(
        0n,
        9_999n,
        10n,
        async () => {
          n++;
          throw new Error("down");
        },
        1,
        0,
      ),
    ).rejects.toThrow("down");
    expect(n).toBe(3);
  });
});
