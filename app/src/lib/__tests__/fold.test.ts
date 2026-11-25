import { describe, expect, it } from "vitest";
import { beltX, clamp, counterIndex, easeOutBack, easeToward, foldProgress, panelAngles, shading } from "../fold";

describe("belt", () => {
  const span = 100;
  const period = span * 6;
  it("wraps sheets around the belt with one span of margin on the left", () => {
    for (let i = 0; i < 6; i++) {
      const x = beltX(i, 0, span, period);
      expect(x).toBeGreaterThanOrEqual(-span);
      expect(x).toBeLessThan(period - span);
    }
    expect(beltX(0, -150, span, period)).toBe(beltX(0, -150 + period, span, period));
  });
});

describe("foldProgress", () => {
  const cw = 400;
  it("is 0 right of the line, 1 once passed, and moves linearly between", () => {
    expect(foldProgress(700, 700, cw)).toBe(0);
    expect(foldProgress(700, 100, cw)).toBe(1);
    const mid = foldProgress(700, 700 - 0.15 * cw - 0.275 * cw, cw);
    expect(mid).toBeCloseTo(0.5, 5);
  });
});

describe("easing", () => {
  it("starts at 0, ends at 1 and overshoots slightly on the way", () => {
    expect(easeOutBack(0)).toBeCloseTo(0, 5);
    expect(easeOutBack(1)).toBeCloseTo(1, 5);
    expect(Math.max(...Array.from({ length: 101 }, (_, i) => easeOutBack(i / 100)))).toBeGreaterThan(1);
  });
  it("easeToward is frame-rate independent", () => {
    const once = easeToward(0, 1, 2.2, 0.1);
    const twice = easeToward(easeToward(0, 1, 2.2, 0.05), 1, 2.2, 0.05);
    expect(twice).toBeCloseTo(once, 10);
  });
});

describe("panelAngles", () => {
  it("a matched sheet folds at -180 and opens to 0", () => {
    expect(panelAngles({ kind: "gift" }, 0)).toEqual([-180]);
    expect(panelAngles({ kind: "gift" }, 1)[0]).toBeCloseTo(0, 5);
  });
  it("reduced motion has no overshoot", () => {
    for (let i = 0; i <= 20; i++) expect(panelAngles({ kind: "gift" }, i / 20, true)[0]).toBeLessThanOrEqual(0);
  });
  it("a tri-fold opens in two beats", () => {
    const [a0, b0] = panelAngles({ kind: "multi" }, 0);
    expect(a0).toBe(-180);
    expect(b0).toBe(180);
    const [a, b] = panelAngles({ kind: "multi" }, 0.3, true);
    expect(a).toBeCloseTo(-90, 5); // first panel half open at p = 0.3
    expect(b).toBe(180); // second hasn't started
    const [a1, b1] = panelAngles({ kind: "multi" }, 1);
    expect(a1).toBeCloseTo(0, 5);
    expect(b1).toBeCloseTo(0, 5);
  });
  it("an owed sheet hangs part open unless it was paid later", () => {
    expect(panelAngles({ kind: "owed" }, 1)[0]).toBe(-62);
    expect(panelAngles({ kind: "owed" }, 0)[0]).toBe(-180);
    expect(panelAngles({ kind: "owed", paidLater: true }, 1)[0]).toBeCloseTo(0, 5);
  });
  it("skipped sheets and unmet challenges never open; an unlocked challenge does", () => {
    expect(panelAngles({ kind: "skipped" }, 1)).toEqual([-180]);
    expect(panelAngles({ kind: "challenge" }, 1)).toEqual([-180]);
    expect(panelAngles({ kind: "challenge", unlocked: true }, 1)[0]).toBeCloseTo(0, 5);
  });
});

describe("shading", () => {
  it("is darkest mid-swing, and the cast shadow grows with progress", () => {
    expect(shading(-90, 0.5).front).toBeCloseTo(0.32, 5);
    expect(shading(-180, 0).front).toBeCloseTo(0, 5);
    expect(shading(0, 1).front).toBeCloseTo(0, 5);
    expect(shading(-180, 0).cast).toBeCloseTo(0.15, 5);
    expect(shading(0, 1).cast).toBeCloseTo(1.6, 5);
    expect(shading(-90, 0.05).crease).toBe(true);
    expect(shading(-180, 0).crease).toBe(false);
  });
  it("the streak crosses once between p = 0.3 and 0.8", () => {
    expect(shading(-90, 0.3).streak).toBe(0);
    expect(shading(-90, 0.55).streak).toBeCloseTo(0.5, 5);
    expect(shading(-90, 0.8).streak).toBe(1);
    expect(clamp(5)).toBe(1);
  });
});

describe("counterIndex", () => {
  it("follows the sheet with the highest progress still below 1", () => {
    expect(counterIndex([1, 0.7, 0.2, 0, 0, 1])).toBe(1);
    expect(counterIndex([1, 1, 1])).toBe(0);
    expect(counterIndex([0, 0, 0])).toBe(0);
  });
});
