import { describe, expect, it } from "vitest";
import { reduce, type PledgeState } from "../state";
import { fundsSkipCleared, needsManualResume, nextFullMatch, statusChip, STATUS_LABELS } from "../status";
import { created, KEY_A, matched, PLEDGE, simple, skipped } from "./fixtures";

function pledge(extra: Parameters<typeof reduce>[1] = []): PledgeState {
  const p = reduce([created()], extra).get(PLEDGE);
  if (!p) throw new Error("no pledge");
  return p;
}

const NOW = 1_800_000_000;

describe("statusChip", () => {
  it("uses only the PRD vocabulary", () => {
    expect(STATUS_LABELS).toEqual([
      "Matching",
      "Paused by you",
      "Paused: needs funds",
      "Paused: needs gas",
      "Monthly cap reached",
      "Exhausted",
      "Ended",
      "Closed",
    ]);
  });

  it("is Matching by default and with healthy readings", () => {
    expect(statusChip(pledge(), NOW)).toBe("Matching");
    expect(statusChip(pledge(), NOW, { allowance: 20_000_000n, balance: 20_000_000n, debtWei: 0n })).toBe("Matching");
  });

  it("follows the spec's priority order", () => {
    const p = pledge([simple("Paused", {}, 110n)]);
    expect(statusChip(p, NOW, { debtWei: 1n, allowance: 0n })).toBe("Paused by you");
    expect(statusChip(pledge(), NOW, { debtWei: 1n, allowance: 0n })).toBe("Paused: needs gas");
    expect(statusChip(pledge(), NOW, { allowance: 1_000_000n })).toBe("Paused: needs funds");
    expect(statusChip(pledge([simple("Closed", { refundedWei: 0n }, 110n)]), NOW)).toBe("Closed");
    expect(statusChip(pledge([simple("Exhausted", { totalSpent: 1n }, 110n)]), NOW)).toBe("Exhausted");
  });

  it("warns when the tank covers fewer than three callbacks", () => {
    expect(statusChip(pledge(), NOW, { tankWei: 2n, lastCallbackCostWei: 1n })).toBe("Paused: needs gas");
    expect(statusChip(pledge(), NOW, { tankWei: 3n, lastCallbackCostWei: 1n })).toBe("Matching");
  });

  it("reports the monthly cap until the period rolls", () => {
    const start = BigInt(NOW - 100);
    const p = pledge([matched(KEY_A, 5_000_000n, 5_000_000n, [start, 20_000_000n, 20_000_000n], 110n)]);
    expect(statusChip(p, NOW)).toBe("Monthly cap reached");
    expect(statusChip(p, NOW + 30 * 86_400)).toBe("Matching");
    expect(nextFullMatch(p, NOW)).toBe(0n);
  });

  it("shows Ended after the end time plus grace", () => {
    const p = pledge();
    p.rules.endTime = NOW - 3_601;
    expect(statusChip(p, NOW)).toBe("Ended");
    p.rules.endTime = NOW - 3_599;
    expect(statusChip(p, NOW)).toBe("Matching");
  });
});

describe("funds skips", () => {
  const enough = { allowance: 40_000_000n, balance: 40_000_000n };

  it("clears an allowance skip by itself once the re-approval covers the next match", () => {
    const p = pledge([skipped(KEY_A, 9, 110n)]); // InsufficientAllowance
    expect(p.fundsShortfall).toBe("allowance");
    expect(statusChip(p, NOW, { allowance: 0n, balance: 40_000_000n })).toBe("Paused: needs funds");
    expect(statusChip(p, NOW, { allowance: 4_000_000n, balance: 40_000_000n })).toBe("Paused: needs funds");
    expect(statusChip(p, NOW)).toBe("Paused: needs funds"); // readings not loaded yet
    expect(fundsSkipCleared(p, NOW, enough)).toBe(true);
    expect(statusChip(p, NOW, enough)).toBe("Matching");
    expect(needsManualResume(p, NOW, enough)).toBe(false);
  });

  it("asks for a manual resume after a balance skip, but only once the balance covers the next match", () => {
    const p = pledge([skipped(KEY_A, 10, 110n)]); // InsufficientBalance
    expect(p.fundsShortfall).toBe("balance");
    expect(needsManualResume(p, NOW, { allowance: 40_000_000n, balance: 1_000_000n })).toBe(false);
    expect(needsManualResume(p, NOW, enough)).toBe(true);
    expect(statusChip(p, NOW, enough)).toBe("Paused: needs funds");
  });

  it("forgets the shortfall after a resume or a match", () => {
    const resumed = pledge([skipped(KEY_A, 10, 110n), simple("Resumed", {}, 111n)]);
    expect(resumed.fundsShortfall).toBeNull();
    expect(needsManualResume(resumed, NOW, enough)).toBe(false);
    expect(statusChip(resumed, NOW, enough)).toBe("Matching");
  });
});
