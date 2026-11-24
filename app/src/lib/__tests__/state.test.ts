import { describe, expect, it } from "vitest";
import { nameOf, reduce } from "../state";
import { CAUSE, created, forwardedLog, KEY_A, KEY_B, KEY_C, matched, PLEDGE, simple, skipped } from "./fixtures";

describe("reduce", () => {
  it("builds a pledge from PledgeCreated", () => {
    const p = reduce([created()], []).get(PLEDGE);
    expect(p?.name).toBe("Open Lantern Fund (testnet)");
    expect(p?.payoutCause).toBe(CAUSE);
    expect(p?.rules.chainIds).toEqual([11155111, 84532, 1301]);
    expect(p?.status).toBe("Active");
  });

  it("turns Matched and MatchSkipped into twins, newest first, joined with the Lasna hop", () => {
    const logs = [
      matched(KEY_A, 2_000_000n, 2_000_000n, [100n, 2_000_000n, 2_000_000n], 110n),
      skipped(KEY_B, 9, 120n),
    ];
    const p = reduce([created()], logs, [forwardedLog(KEY_A, 5n)]).get(PLEDGE);
    expect(p?.twins).toHaveLength(2);
    expect(p?.twins[0]?.outcome).toEqual({ kind: "skipped", reason: "InsufficientAllowance" });
    expect(p?.twins[1]?.outcome).toEqual({ kind: "matched", amount: 2_000_000n });
    expect(p?.twins[1]?.forwardedTx).toMatch(/^0x/);
    expect(p?.twins[0]?.forwardedTx).toBeUndefined();
    expect(p?.totalSpent).toBe(2_000_000n);
    expect(p?.matchCount).toBe(1);
    expect(p?.needsFunds).toBe(true);
  });

  it("clears needsFunds on the next match and ignores Duplicate deliveries", () => {
    const logs = [
      skipped(KEY_A, 9, 110n),
      skipped(KEY_A, 0, 111n), // Duplicate
      matched(KEY_B, 3_000_000n, 3_000_000n, [100n, 3_000_000n, 3_000_000n], 112n),
    ];
    const p = reduce([created()], logs).get(PLEDGE);
    expect(p?.twins).toHaveLength(2);
    expect(p?.needsFunds).toBe(false);
  });

  it("follows pause, resume, exhaustion and close", () => {
    const paused = reduce([created()], [simple("Paused", {}, 110n)]).get(PLEDGE);
    expect(paused?.status).toBe("Paused");
    const resumed = reduce([created()], [simple("Paused", {}, 110n), simple("Resumed", {}, 111n)]).get(PLEDGE);
    expect(resumed?.status).toBe("Active");
    const closed = reduce(
      [created()],
      [simple("Exhausted", { totalSpent: 1n }, 110n), simple("Closed", { refundedWei: 5n }, 111n)],
    ).get(PLEDGE);
    expect(closed?.status).toBe("Closed");
  });

  it("applies config edits and circle changes", () => {
    const cfg = {
      payoutCause: CAUSE,
      ratioBps: 20_000,
      perGiftCap: 1_000_000n,
      periodCap: 0n,
      periodLength: 0,
      totalCap: 0n,
      endTime: 0n,
      minGift: 10_000n,
      circleOnly: true,
      perDonorCap: 0n,
      watch: [],
      metadataURI: '{"name":"Renamed (testnet)"}',
    };
    const a = "0x00000000000000000000000000000000000000c1";
    const p = reduce(
      [created()],
      [simple("ConfigUpdated", { config: cfg }, 110n), simple("CircleUpdated", { added: [a], removed: [] }, 111n)],
    ).get(PLEDGE);
    expect(p?.rules.ratioBps).toBe(20_000);
    expect(p?.rules.circleOnly).toBe(true);
    expect(p?.name).toBe("Renamed (testnet)");
    expect(p?.circle).toEqual([a]);
  });

  it("sorts logs that arrive out of order", () => {
    const logs = [
      matched(KEY_C, 1_000_000n, 1_000_000n, [100n, 3_000_000n, 3_000_000n], 130n),
      matched(KEY_A, 2_000_000n, 2_000_000n, [100n, 2_000_000n, 2_000_000n], 110n),
    ];
    const p = reduce([created()], logs).get(PLEDGE);
    expect(p?.totalSpent).toBe(3_000_000n);
    expect(p?.twins[0]?.key).toBe(KEY_C);
  });

  it("falls back to a short cause name when metadata isn't JSON", () => {
    expect(nameOf("not json", CAUSE)).toBe("Cause 0xF2F0…8A91");
  });
});
