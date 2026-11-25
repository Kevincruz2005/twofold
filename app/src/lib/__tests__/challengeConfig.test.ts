import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import { DEMO_CHALLENGE, toChallengeConfig, validateChallenge } from "../challengeConfig";

const NOW = Math.floor(Date.now() / 1000);

describe("challenge form", () => {
  it("accepts the demo and builds a config for all three chains", () => {
    expect(validateChallenge(DEMO_CHALLENGE, NOW)).toEqual({});
    const cfg = toChallengeConfig(DEMO_CHALLENGE);
    expect(cfg.goal).toBe(10_000_000n);
    expect(cfg.watch).toHaveLength(3);
    expect(cfg.watch.every((w) => w.cause === cfg.payoutCause)).toBe(true);
    expect(JSON.parse(cfg.metadataURI).name).toBe("Harbor Seed Collective (testnet)");
  });

  it("mirrors the factory's codes", () => {
    const bad = validateChallenge(
      { ...DEMO_CHALLENGE, goal: "0", grant: "", minGift: "0.001", deadline: "2020-01-01" },
      NOW,
      DEMO_CHALLENGE.cause as `0x${string}`,
    );
    expect(Object.keys(bad).sort()).toEqual(["cause", "deadline", "goal", "grant", "maxPerDonor", "minGift"]);
  });

  it("maps the donor rules into the struct", () => {
    const open = toChallengeConfig(DEMO_CHALLENGE);
    expect(open).toMatchObject({ maxPerDonor: 4_000_000n, minDonors: 3, circleOnly: false, circle: [] });
    expect(toChallengeConfig({ ...DEMO_CHALLENGE, maxPerDonor: "" }).maxPerDonor).toBe(0n);
  });

  const A = "0x00000000000000000000000000000000000000a1";
  const B = "0x00000000000000000000000000000000000000b2";
  const errs = (patch: Partial<typeof DEMO_CHALLENGE>) => validateChallenge({ ...DEMO_CHALLENGE, ...patch }, NOW);

  it("checks the per-donor limit and the donor count (codes 12, 13)", () => {
    expect(errs({ maxPerDonor: "0.5" }).maxPerDonor).toMatch(/code 12/);
    expect(errs({ maxPerDonor: "11" }).maxPerDonor).toMatch(/code 12/);
    expect(errs({ maxPerDonor: "abc" }).maxPerDonor).toMatch(/code 12/);
    expect(errs({ maxPerDonor: "" })).toEqual({});
    expect(errs({ minDonors: "0" }).minDonors).toMatch(/code 13/);
    expect(errs({ minDonors: "1.5" }).minDonors).toMatch(/code 13/);
  });

  it("checks the circle (codes 14-17)", () => {
    const c = { donorRule: "circle" as const, minDonors: "2", maxPerDonor: "" };
    expect(errs({ ...c, circle: `${A}\n${B}` })).toEqual({});
    expect(toChallengeConfig({ ...DEMO_CHALLENGE, ...c, circle: `${A}, ${B}` })).toMatchObject({
      circleOnly: true,
      circle: [getAddress(A), getAddress(B)],
    });
    expect(errs({ ...c, circle: "" }).circle).toMatch(/code 14/);
    expect(errs({ ...c, circle: A }).circle).toMatch(/code 14/); // fewer than minDonors
    expect(errs({ ...c, circle: `${A}\nnope` }).circle).toMatch(/code 15/);
    expect(errs({ ...c, circle: `${A}\n${A}` }).circle).toMatch(/code 15/);
    expect(errs({ ...c, circle: `${A}\n${DEMO_CHALLENGE.cause}` }).circle).toMatch(/code 15/);
    const many = Array.from({ length: 21 }, (_, i) => `0x${(i + 1).toString(16).padStart(40, "0")}`).join("\n");
    expect(errs({ ...c, circle: many }).circle).toMatch(/code 14/);
    expect(errs({ ...c, circle: `${A}\n${B}`, maxPerDonor: "4" }).circle).toMatch(/code 17/); // 2 x 4 < 10
  });
});
