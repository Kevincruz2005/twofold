import { describe, expect, it } from "vitest";
import { originKeyOf } from "../receipt";

describe("receipt", () => {
  it("computes the same origin key as the contracts (recorded v2 run)", () => {
    // deployments/testnet.json, run v2-two-sponsors-unichain
    expect(originKeyOf(1301, "0x6788fa5660e5d6fbcd73417b18b6385bf2ca29bfdbd58c8897f0042c72f5eb64", 0)).toBe(
      "0x4bdb2687a2d43d1f985b722de6ce5b25574c137f1ce493610a49095cce697bc9",
    );
  });
});
