import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Tokens are read from globals.css itself, so the test can't drift from what ships. */
const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --${name} not found`);
  return m[1]!;
};

const channel = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const ratio = (fg: string, bg: string) => {
  const [a, b] = [luminance(token(fg)), luminance(token(bg))].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
};
const WHITE = "white";

// [foreground, background, minimum ratio]: every text pair the design uses, with the floor the brief promises.
const PAIRS: [string, string, number][] = [
  ["ink", "beige", 12],
  ["ink", "stone", 10.5],
  ["ink", WHITE, 12.5],
  ["body", "beige", 9.2],
  ["body", "stone", 8.1],
  ["body", WHITE, 9.6],
  ["muted", "beige", 5.3],
  ["muted", "stone", 4.7],
  ["muted", WHITE, 5.5],
  ["gold-text", "beige", 5.7],
  ["gold-text", "stone", 5],
  ["gold-text", WHITE, 5.9],
  ["sky-text", "beige", 7.6],
  ["sky-text", "stone", 6.7],
  ["sky-text", WHITE, 7.9],
  ["ok", "beige", 6.3],
  ["ok", "stone", 5.6],
  ["ok", WHITE, 6.6],
  ["err", "beige", 6.3],
  ["err", "stone", 5.6],
  ["err", WHITE, 6.6],
  ["ink", "gold", 7.5],
  ["ink", "gold-light", 8.6],
  ["ink", "sky", 6.7],
  ["ink", "sky-light", 7.3],
  ["sky-text", "sky-light", 6.2],
  ["sky-text", "sky-pale", 7.5],
  ["gold-text", "gold-pale", 5.4],
  ["ink", "peach", 9.3],
  ["ink", "mint", 10.1],
  ["white", "ink", 12.5],
  ["white", "sky-text", 7.9],
  ["white", "gold-text", 5.9],
  ["white", "violet", 5],
  ["violet-text", "beige", 7],
  ["violet-text", "stone", 6.2],
  ["violet-text", "white", 7.3],
  ["violet-text", "violet-pale", 6.3],
  ["ink", "violet-pale", 10.5],
  ["body", "violet-pale", 8.2],
  ["violet-light", "ink", 5.6],
  ["ok", "ok-bg", 4.5],
  ["warn", "warn-bg", 4.5],
  ["err", "err-bg", 4.5],
];

describe("design tokens", () => {
  it.each(PAIRS)("%s on %s is at least %s:1", (fg, bg, min) => {
    const fgKey = fg === WHITE ? "white" : fg;
    // measured ratios are rounded to one decimal in the brief; allow that rounding only
    expect(ratio(fgKey, bg === WHITE ? "white" : bg)).toBeGreaterThanOrEqual(min - 0.06);
    expect(ratio(fgKey, bg === WHITE ? "white" : bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("white text is never used on the bright fills", () => {
    for (const bright of ["gold", "sky", "peach", "mint"]) expect(ratio("white", bright)).toBeLessThan(4.5);
  });
});

describe("pairs on ink bands", () => {
  it.each([["white"], ["gold"], ["sky"], ["stone"]])("%s on ink reads at least 6:1", (fg) => {
    expect(ratio(fg, "ink")).toBeGreaterThanOrEqual(6);
  });
});
