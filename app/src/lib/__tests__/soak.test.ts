import { describe, expect, it } from "vitest";
import { parseSoak, summarize } from "../soak";

const line = (round: number, results: object[]) =>
  JSON.stringify({
    round,
    started: `2026-11-24T0${round}:00:00Z`,
    results,
    health: { rcReservesReact: "8", pledgeTankEth: "0.01", matchCount: 1 },
    failed: 0,
  });

describe("soak summary", () => {
  it("counts gifts, dust and latency per chain, and lists what went wrong", () => {
    const s = summarize(
      parseSoak(
        [
          line(1, [
            { chain: "baseSepolia", dust: false, ok: true, latencySeconds: 1, gift: "0x1" },
            { chain: "baseSepolia", dust: true, ok: true, gift: "0x2" },
          ]),
          line(2, [
            { chain: "baseSepolia", dust: false, ok: true, latencySeconds: 3, gift: "0x3" },
            { chain: "sepolia", dust: false, error: "rpc", ok: false },
          ]),
        ].join("\n"),
      ),
    );
    expect(s.rounds).toBe(2);
    // the sepolia attempt errored before any gift tx: listed, not counted as a missed gift
    expect([s.matched, s.gifts]).toEqual([2, 2]);
    expect([s.dustIgnored, s.dust]).toEqual([1, 1]);
    expect(s.byChain.find((c) => c.chain === "baseSepolia")).toMatchObject({ gifts: 2, matched: 2, p50: 3 });
    expect(s.failures).toEqual([
      {
        round: 2,
        started: "2026-11-24T02:00:00Z",
        chain: "sepolia",
        dust: false,
        detail: "the soak runner's RPC failed before a gift was recorded, so it is not counted (rpc)",
        gift: undefined,
      },
    ]);
  });

  it("still counts a gift that was sent but errored afterwards as not matched", () => {
    const s = summarize(
      parseSoak(line(1, [{ chain: "sepolia", dust: false, gift: "0x9", error: "timeout", ok: false }])),
    );
    expect([s.matched, s.gifts]).toEqual([0, 1]);
    expect(s.failures[0]?.detail).toBe("timeout");
  });
});
