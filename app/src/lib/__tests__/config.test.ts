import { describe, expect, it } from "vitest";
import { ruleSentence } from "../format";
import {
  defaultApproval,
  DEMO_FORM,
  EMPTY_FORM,
  metadataOf,
  rulesOfForm,
  toPledgeConfig,
  validate,
  type PledgeForm,
} from "../config";

const NOW = 1_800_000_000;
const ME = "0x00000000000000000000000000000000000000aa" as const;
const f = (patch: Partial<PledgeForm>): PledgeForm => ({ ...DEMO_FORM, ...patch });

describe("validate (mirrors the factory's codes)", () => {
  it("accepts the demo cause", () => {
    expect(validate(DEMO_FORM, NOW, ME)).toEqual({});
  });

  it("flags every required field on an empty form", () => {
    const e = validate(EMPTY_FORM, NOW, ME);
    expect(e.name).toBeDefined();
    expect(e.payoutCause).toContain("code 1");
    expect(e["cause.1301"]).toContain("code 6");
    expect(e.approve).toBeDefined();
  });

  it("code 1: payout cause can't be the matcher", () => {
    expect(validate(f({ payoutCause: ME }), NOW, ME).payoutCause).toContain("code 1");
  });

  it("code 3 / 5: per-gift cap and minimum gift", () => {
    expect(validate(f({ perGift: "0" }), NOW).perGift).toContain("code 3");
    expect(validate(f({ minGift: "0.009" }), NOW).minGift).toContain("code 5");
    expect(validate(f({ minGift: "0.01" }), NOW).minGift).toBeUndefined();
  });

  it("code 6: at least one chain, each with a cause that isn't the matcher", () => {
    expect(validate(f({ chains: {} }), NOW).chains).toContain("code 6");
    expect(validate(f({ causeByChain: { ...DEMO_FORM.causeByChain, 1301: ME } }), NOW, ME)["cause.1301"]).toContain(
      "code 6",
    );
  });

  it("code 7: campaigns need a future end date and a total cap", () => {
    const past = validate(f({ mode: "campaign", total: "100", endDate: "2020-01-01" }), NOW);
    expect(past.endDate).toContain("code 7");
    expect(validate(f({ mode: "campaign", endDate: "2030-01-01" }), NOW).total).toBeDefined();
    expect(validate(f({ mode: "campaign", total: "100", endDate: "2030-01-01" }), NOW)).toEqual({});
  });

  it("code 9: metadata stays within 512 bytes", () => {
    expect(validate(f({ name: "x".repeat(600) }), NOW).name).toContain("code 9");
  });

  it("circle mode needs members", () => {
    expect(validate(f({ circleOnly: true }), NOW).circle).toBeDefined();
    expect(validate(f({ circleOnly: true, circle: ME }), NOW).circle).toBeUndefined();
  });
});

describe("toPledgeConfig", () => {
  it("builds the demo struct the factory accepted live", () => {
    const c = toPledgeConfig(DEMO_FORM);
    expect(c.ratioBps).toBe(10_000);
    expect(c.perGiftCap).toBe(5_000_000n);
    expect(c.periodCap).toBe(20_000_000n);
    expect(c.periodLength).toBe(2_592_000);
    expect(c.totalCap).toBe(0n);
    expect(c.minGift).toBe(1_000_000n);
    expect(c.watch.map((w) => Number(w.chainId))).toEqual([11155111, 84532, 1301]);
    expect(c.watch[2]?.token).toBe("0x31d0220469e10c4E71834a79b1f276d740d3768F");
    expect(c.metadataURI).toBe('{"name":"Open Lantern Fund (testnet)"}');
  });

  it("drops the period length with no monthly cap, and stores the campaign end", () => {
    const c = toPledgeConfig(f({ monthly: "", mode: "campaign", total: "50", endDate: "2030-01-01" }));
    expect(c.periodCap).toBe(0n);
    expect(c.periodLength).toBe(0);
    expect(c.endTime).toBe(BigInt(Date.parse("2030-01-01T23:59:59Z") / 1000));
  });

  it("keeps source links in the metadata", () => {
    expect(metadataOf(f({ sourceByChain: { 1301: "https://example.org/addresses" } }))).toBe(
      '{"name":"Open Lantern Fund (testnet)","sources":{"1301":"https://example.org/addresses"}}',
    );
  });
});

describe("wizard helpers", () => {
  it("writes the live rule sentence from the form", () => {
    expect(ruleSentence(rulesOfForm(DEMO_FORM))).toBe(
      "Matches 1:1, up to $5 per gift and $20 a month, from anyone, on Ethereum, Base and Unichain (testnets).",
    );
  });

  it("suggests an allowance", () => {
    expect(defaultApproval(DEMO_FORM)).toBe("60");
    expect(defaultApproval(f({ mode: "campaign", total: "100" }))).toBe("100");
  });
});

describe("presets", () => {
  it("every preset yields a valid form with the demo cause", async () => {
    const { PRESETS, DEMO_FORM, validate } = await import("../config");
    for (const p of PRESETS) {
      const f = { ...p.apply(DEMO_FORM), circle: p.id === "team" ? "0x00000000000000000000000000000000000000d0" : "" };
      expect(validate(f, Math.floor(Date.now() / 1000)), p.id).toEqual({});
    }
  });
});
