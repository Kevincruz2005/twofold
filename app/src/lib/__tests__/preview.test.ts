import { describe, expect, it } from "vitest";
import { previewCause, previewOne } from "../preview";
import { reduce } from "../state";
import { CAUSE, created, KEY_A, matched, PLEDGE, simple } from "./fixtures";

const NOW = 1_800_000_000;
const pledge = (logs: Parameters<typeof reduce>[1] = []) => reduce([created()], logs).get(PLEDGE)!;

describe("cause preview", () => {
  it("applies the ratio, then the per-gift cap", () => {
    expect(previewOne(pledge(), 2_000_000n, NOW)).toBe(2_000_000n);
    expect(previewOne(pledge(), 50_000_000n, NOW)).toBe(5_000_000n);
  });

  it("respects what is left of the month and the minimum gift", () => {
    const nearlyFull = pledge([
      matched(KEY_A, 18_000_000n, 18_000_000n, [BigInt(NOW) - 10n, 18_000_000n, 18_000_000n], 110n),
    ]);
    expect(previewOne(nearlyFull, 5_000_000n, NOW)).toBe(2_000_000n);
    expect(previewOne(pledge(), 500_000n, NOW)).toBe(0n);
  });

  it("counts nothing from a paused pledge, and sums sponsors on a cause", () => {
    expect(previewOne(pledge([simple("Paused", {}, 110n)]), 2_000_000n, NOW)).toBe(0n);
    const r = previewCause([pledge()], CAUSE, 2_000_000n, NOW);
    expect([r.total, r.sponsors, r.pledges.length]).toEqual([2_000_000n, 1, 1]);
  });
});
