import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import { circleDiff, editFormOf, toUpdatedConfig, validateEdit } from "../config";
import { reduce } from "../state";
import { CONFIG, created, PLEDGE } from "./fixtures";

const p = reduce([created()], []).get(PLEDGE)!;
const NOW = 1_800_000_000;

describe("dashboard edits", () => {
  it("round-trips the on-chain config exactly when nothing is edited", () => {
    const back = toUpdatedConfig(p, editFormOf(p.rules));
    expect(back).toEqual({ ...CONFIG, watch: CONFIG.watch.map((w) => ({ ...w })) });
  });

  it("keeps the watch list, payout cause and metadata whatever is edited (ADR-011)", () => {
    const e = { ...editFormOf(p.rules), perGift: "2", monthly: "", circleOnly: true };
    const c = toUpdatedConfig(p, e);
    expect(c.perGiftCap).toBe(2_000_000n);
    expect(c.periodCap).toBe(0n);
    expect(c.periodLength).toBe(0);
    expect(c.payoutCause).toBe(CONFIG.payoutCause);
    expect(c.metadataURI).toBe(CONFIG.metadataURI);
    expect(c.watch.map((w) => w.chainId)).toEqual(CONFIG.watch.map((w) => w.chainId));
  });

  it("rejects a total cap at or below what is already matched (code 10)", () => {
    const e = { ...editFormOf(p.rules), total: "5" };
    expect(validateEdit(e, NOW, 5_000_000n).total).toContain("code 10");
    expect(validateEdit({ ...e, total: "5.01" }, NOW, 5_000_000n).total).toBeUndefined();
  });

  it("rejects past end dates and tiny minimum gifts", () => {
    const e = editFormOf(p.rules);
    expect(validateEdit({ ...e, endDate: "2020-01-01" }, NOW, 0n).endDate).toContain("code 7");
    expect(validateEdit({ ...e, minGift: "0.001" }, NOW, 0n).minGift).toContain("code 5");
  });

  it("diffs the circle editor against current members", () => {
    const a = getAddress("0x00000000000000000000000000000000000000a1");
    const b = getAddress("0x00000000000000000000000000000000000000b2");
    const c = getAddress("0x00000000000000000000000000000000000000c3");
    expect(circleDiff([a, b], `${b}\n${c}`)).toEqual({ add: [c], remove: [a] });
    expect(circleDiff([a], `${a.toLowerCase()}, not-an-address`)).toEqual({ add: [], remove: [] });
  });
});
