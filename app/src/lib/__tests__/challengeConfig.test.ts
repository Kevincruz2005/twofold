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
    expect(Object.keys(bad).sort()).toEqual(["cause", "deadline", "goal", "grant", "minGift"]);
  });
});
