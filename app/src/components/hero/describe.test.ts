import { describe, expect, it } from "vitest";
import { SAMPLE_FEED } from "@/lib/sample-feed";
import { counterOf, describeEvent } from "./describe";

describe("hero text", () => {
  it("every kind of event has a counter and a sentence for screen readers", () => {
    for (const e of SAMPLE_FEED) {
      const c = counterOf(e);
      expect(c.right.length + c.left.length).toBeGreaterThan(0);
      const text = describeEvent(e);
      expect(text.startsWith("Sample illustration: ")).toBe(true);
      expect(text.endsWith(".")).toBe(true);
    }
  });

  it("counts up to the matched total, shows owed and skipped in words", () => {
    const by = (id: string) => SAMPLE_FEED.find((e) => e.id === id)!;
    expect(counterOf(by("s2")).target).toBe(3_000_000n); // two sponsors: 2 + 1
    expect(counterOf(by("s3")).tone).toBe("owed");
    expect(counterOf(by("s4")).tone).toBe("matched"); // owed, then paid later
    expect(counterOf(by("s5")).left).toBe("no match");
    expect(counterOf(by("s6")).target).toBe(3_000_000n);
  });
});
