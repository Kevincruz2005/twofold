import { describe, expect, it } from "vitest";
import { reportStats } from "../reportStats";

const REPORT = `**Result: all invariants hold.** v2 + v1: 11 pledges, 47 matches, 2 challenge grants.
| I-1 | totalSpent ≤ totalCap | 0 | pass |
| I-2 | cap | 4 | pass |
| I-1 | totalSpent ≤ totalCap | 9 | pass |
| I-3 | ratio | 4 | **2 failed** |
Median gift → match latency over 45 on-time matches: **1 s** (min 0 s, max 15 s), from block timestamps.`;

describe("reportStats", () => {
  it("reads matches, the median latency and the invariants", () => {
    expect(reportStats(REPORT)).toEqual({ matches: 47, medianSeconds: 1, total: 3, passing: 2 });
  });
  it("returns empty values for a missing report", () => {
    expect(reportStats("")).toEqual({ matches: undefined, medianSeconds: undefined, total: 0, passing: 0 });
  });
});
