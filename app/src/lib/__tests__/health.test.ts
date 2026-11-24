import { describe, expect, it } from "vitest";
import { callbacksLeft, healthWarnings } from "../health";
import { reduce } from "../state";
import { created, KEY_A, PLEDGE, simple, skipped } from "./fixtures";

const NOW = 1_800_000_000;
const p = () => reduce([created()], []).get(PLEDGE)!;
const healthy = { allowance: 60_000_000n, balance: 60_000_000n, debtWei: 0n, tankWei: 100n, lastCallbackCostWei: 1n };

describe("healthWarnings", () => {
  it("is quiet for a healthy pledge", () => {
    expect(healthWarnings(p(), NOW, healthy)).toEqual([]);
  });

  it("warns about gas well before debt, then stops at three callbacks and on debt", () => {
    expect(healthWarnings(p(), NOW, { ...healthy, tankWei: 9n })[0]).toMatchObject({ level: "warn" });
    expect(healthWarnings(p(), NOW, { ...healthy, tankWei: 2n })[0]).toMatchObject({ level: "stop" });
    expect(healthWarnings(p(), NOW, { ...healthy, debtWei: 5n })[0]?.text).toContain("owes");
  });

  it("warns about allowance early and stops below the next full match", () => {
    expect(healthWarnings(p(), NOW, { ...healthy, allowance: 12_000_000n })[0]).toMatchObject({ level: "warn" });
    expect(healthWarnings(p(), NOW, { ...healthy, allowance: 4_000_000n })[0]?.text).toContain(
      "below the next full match ($5)",
    );
    expect(healthWarnings(p(), NOW, { ...healthy, balance: 1_000_000n })[0]?.text).toContain("USDC balance $1");
  });

  it("says nothing for ended pledges", () => {
    const closed = reduce([created()], [simple("Closed", { refundedWei: 0n }, 110n)]).get(PLEDGE)!;
    expect(healthWarnings(closed, NOW, { ...healthy, tankWei: 0n })).toEqual([]);
  });

  it("estimates callbacks left", () => {
    expect(callbacksLeft({ tankWei: 1_000n, lastCallbackCostWei: 300n })).toBe(3n);
    expect(callbacksLeft({ tankWei: 1_000n })).toBeUndefined();
  });
});

describe("funds skip warnings", () => {
  const after = (reason: number) => reduce([created()], [skipped(KEY_A, reason, 110n)]).get(PLEDGE)!;

  it("tells the matcher to re-approve, and goes quiet once they have", () => {
    expect(healthWarnings(after(9), NOW, { ...healthy, allowance: 0n })[0]?.text).toContain("resumes by itself");
    expect(healthWarnings(after(9), NOW, healthy)).toEqual([]);
  });

  it("asks for Resume after a balance skip", () => {
    expect(healthWarnings(after(10), NOW, { ...healthy, balance: 1_000_000n })[0]?.text).toContain("Add USDC");
    expect(healthWarnings(after(10), NOW, healthy)[0]?.text).toContain("press Resume");
  });
});
