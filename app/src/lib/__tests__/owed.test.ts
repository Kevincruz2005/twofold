import { describe, expect, it } from "vitest";
import { reduce } from "../state";
import { statusChip } from "../status";
import { created, KEY_A, matched, owed, PLEDGE, simple, skipped } from "./fixtures";

const run = (logs: Parameters<typeof reduce>[1]) => reduce([created()], logs).get(PLEDGE)!;

describe("v2 owed gifts and gas (ADR-022)", () => {
  it("shows one owed twin for MatchOwed + MatchSkipped, labelled with the shortfall", () => {
    const p = run([owed(KEY_A, 2_000_000_000n, 110n), skipped(KEY_A, 10, 110n)]);
    expect(p.twins).toHaveLength(1);
    expect(p.twins[0]?.outcome).toEqual({ kind: "owed", owedUntil: 2_000_000_000, short: "balance" });
  });

  it("turns the owed twin into a late match in place", () => {
    const p = run([
      owed(KEY_A, 2_000_000_000n, 110n),
      skipped(KEY_A, 9, 110n),
      matched(KEY_A, 2_000_000n, 2_000_000n, [100n, 2_000_000n, 2_000_000n], 120n),
    ]);
    expect(p.twins).toHaveLength(1);
    expect(p.twins[0]?.outcome).toEqual({ kind: "matched", amount: 2_000_000n, late: true });
    expect(p.matchCount).toBe(1);
  });

  it("a retry that is still short keeps it owed; a final skip ends it", () => {
    const still = run([owed(KEY_A, 9n, 110n), skipped(KEY_A, 9, 110n), skipped(KEY_A, 9, 130n)]);
    expect(still.twins[0]?.outcome.kind).toBe("owed");
    const expired = run([owed(KEY_A, 9n, 110n), skipped(KEY_A, 9, 110n), skipped(KEY_A, 13, 130n)]);
    expect(expired.twins[0]?.outcome).toEqual({ kind: "skipped", reason: "OwedExpired" });
  });

  it("forgiving releases the gift", () => {
    const p = run([owed(KEY_A, 9n, 110n), simple("OwedForgiven", { key: KEY_A }, 120n)]);
    expect(p.twins[0]?.outcome).toEqual({ kind: "skipped", reason: "Forgiven" });
  });

  it("GasLow shows 'needs gas' until a top-up", () => {
    const low = run([simple("GasLow", { tankWei: 1n, callbackCostWei: 1n }, 110n)]);
    expect(low.gasLow).toBe(true);
    expect(statusChip(low, 1_800_000_000)).toBe("Paused: needs gas");
    const topped = run([
      simple("GasLow", { tankWei: 1n, callbackCostWei: 1n }, 110n),
      simple("TankToppedUp", { tankWei: 10n ** 18n }, 120n),
    ]);
    expect(topped.gasLow).toBe(false);
    expect(statusChip(topped, 1_800_000_000)).toBe("Matching");
  });
});
