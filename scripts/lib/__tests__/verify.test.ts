import type { Address, Hex } from "viem";
import { describe, expect, it } from "vitest";
import {
  originId,
  verify,
  verifyChallenges,
  recountGifts,
  type Gift,
  LATE_GRACE,
  type ChallengeRec,
  type MatchTx,
  type OriginLog,
  type PledgeEvent,
  type PledgeRec,
  type VerifyInput,
} from "../verify.js";

const USDC_UNI: Address = "0x31d0220469e10c4E71834a79b1f276d740d3768F";
const USDC_BASE: Address = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
const PROXY: Address = "0x476F44b11F5C942c58f4c8E3d0300E5710743585";
const PLEDGE: Address = "0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F";
const MATCHER: Address = "0x00000000000000000000000000000000000000aa";
const CAUSE: Address = "0xF2F02b510cB20E0F8B75A055669499C8D7e68A91";
const DONOR: Address = "0x00000000000000000000000000000000000000d0";
const TX: Hex = `0x${"1".repeat(64)}`;
const ORIGIN_TX = 0xabcn;

function matched(patch: Partial<Extract<PledgeEvent, { kind: "Matched" }>> = {}): PledgeEvent {
  return {
    kind: "Matched",
    tx: TX,
    block: 10n,
    logIndex: 1,
    key: `0x${"a".repeat(64)}`,
    originChainId: 1301,
    donor: DONOR,
    token: USDC_UNI,
    originTxHash: ORIGIN_TX,
    originLogIndex: 0,
    giftAmount: 2_000_000n,
    matchAmount: 2_000_000n,
    periodStart: 1n,
    periodSpent: 2_000_000n,
    totalSpent: 2_000_000n,
    ...patch,
  };
}

function input(
  events: PledgeEvent[],
  over: Partial<{ origin: OriginLog; tx: MatchTx; balance: bigint }> = {},
): VerifyInput {
  const p: PledgeRec = {
    address: PLEDGE,
    matcher: MATCHER,
    createdTx: TX,
    rules: {
      payoutCause: CAUSE,
      ratioBps: 10_000,
      perGiftCap: 5_000_000n,
      periodCap: 20_000_000n,
      totalCap: 0n,
      watch: [{ chainId: 1301, token: USDC_UNI, cause: CAUSE }],
    },
    events,
    usdcBalance: over.balance ?? 0n,
  };
  const origin = new Map<string, OriginLog>([
    [
      originId(1301, ORIGIN_TX, 0),
      over.origin ?? { found: true, address: USDC_UNI, isTransfer: true, from: DONOR, to: CAUSE, value: 2_000_000n },
    ],
  ]);
  const matchTx = new Map<string, MatchTx>([
    [TX.toLowerCase(), over.tx ?? { to: PROXY, usdcTransfers: [{ from: MATCHER, to: CAUSE, value: 2_000_000n }] }],
  ]);
  return { pledges: [p], usdc: { 1301: USDC_UNI, 84532: USDC_BASE }, callbackProxy: PROXY, origin, matchTx };
}

const failed = (r: ReturnType<typeof verify>) => r.checks.filter((c) => c.failures.length > 0).map((c) => c.id);

describe("verify", () => {
  it("passes a correct history", () => {
    const r = verify(input([matched()]));
    expect(r.passed).toBe(true);
    expect(r.matches).toBe(1);
    // I-1, I-11 and I-12 only apply to capped pledges, owed gifts and per-donor caps
    expect(r.checks.every((c) => ["I-1", "I-11", "I-12"].includes(c.id) || c.checked > 0)).toBe(true);
  });

  it("I-1: total over the cap", () => {
    const i = input([matched({ totalSpent: 9_000_000n })]);
    i.pledges[0]!.rules.totalCap = 5_000_000n;
    expect(failed(verify(i))).toContain("I-1");
  });

  it("I-2: a period over its cap", () => {
    const ms = [1, 2, 3, 4, 5].map((n) =>
      matched({
        key: `0x${n.toString().repeat(64)}` as Hex,
        logIndex: n,
        matchAmount: 5_000_000n,
        giftAmount: 5_000_000n,
        periodSpent: BigInt(n) * 5_000_000n,
      }),
    );
    expect(failed(verify(input(ms)))).toContain("I-2");
  });

  it("I-3: a match above the per-gift cap or the ratio", () => {
    expect(failed(verify(input([matched({ matchAmount: 6_000_000n, giftAmount: 6_000_000n })])))).toContain("I-3");
    expect(failed(verify(input([matched({ matchAmount: 3_000_000n })])))).toContain("I-3");
  });

  it("I-4: paying anyone but the payout cause, or changing it", () => {
    const wrongPayee = verify(
      input([matched()], { tx: { to: PROXY, usdcTransfers: [{ from: MATCHER, to: DONOR, value: 2_000_000n }] } }),
    );
    expect(failed(wrongPayee)).toContain("I-4");
    const cfg: PledgeEvent = {
      kind: "ConfigUpdated",
      tx: TX,
      block: 9n,
      logIndex: 0,
      rules: { payoutCause: DONOR, ratioBps: 10_000, perGiftCap: 5_000_000n, periodCap: 0n, totalCap: 0n, watch: [] },
    };
    expect(failed(verify(input([cfg])))).toContain("I-4");
  });

  it("I-5: duplicates and bad origin logs", () => {
    expect(failed(verify(input([matched(), matched({ logIndex: 2 })])))).toContain("I-5");
    expect(failed(verify(input([matched()], { origin: { found: false } })))).toContain("I-5");
    const fakeToken = { found: true, address: DONOR, isTransfer: true, from: DONOR, to: CAUSE, value: 2_000_000n };
    expect(failed(verify(input([matched()], { origin: fakeToken })))).toContain("I-5");
    const wrongRecipient = {
      found: true,
      address: USDC_UNI,
      isTransfer: true,
      from: DONOR,
      to: DONOR,
      value: 2_000_000n,
    };
    expect(failed(verify(input([matched()], { origin: wrongRecipient })))).toContain("I-5");
    const wrongValue = { found: true, address: USDC_UNI, isTransfer: true, from: DONOR, to: CAUSE, value: 1n };
    expect(failed(verify(input([matched()], { origin: wrongValue })))).toContain("I-5");
  });

  it("I-6: excluded donors", () => {
    for (const donor of [MATCHER, PLEDGE, CAUSE, "0x0000000000000000000000000000000000000000" as Address]) {
      const origin = { found: true, address: USDC_UNI, isTransfer: true, from: donor, to: CAUSE, value: 2_000_000n };
      expect(failed(verify(input([matched({ donor })], { origin })))).toContain("I-6");
    }
  });

  it("I-7: a match while paused", () => {
    const paused: PledgeEvent = { kind: "Paused", tx: TX, block: 9n, logIndex: 0 };
    expect(failed(verify(input([paused, matched()])))).toContain("I-7");
    const resumed: PledgeEvent = { kind: "Resumed", tx: TX, block: 9n, logIndex: 5 };
    expect(verify(input([paused, resumed, matched()])).passed).toBe(true);
  });

  it("I-8: a match not delivered by the proxy", () => {
    expect(
      failed(
        verify(
          input([matched()], { tx: { to: DONOR, usdcTransfers: [{ from: MATCHER, to: CAUSE, value: 2_000_000n }] } }),
        ),
      ),
    ).toContain("I-8");
  });

  it("I-9: USDC left in the pledge", () => {
    expect(failed(verify(input([matched()], { balance: 1n })))).toContain("I-9");
  });

  it("I-10: extra or wrong USDC movements", () => {
    const two = {
      to: PROXY,
      usdcTransfers: [
        { from: MATCHER, to: CAUSE, value: 2_000_000n },
        { from: MATCHER, to: CAUSE, value: 1n },
      ],
    };
    expect(failed(verify(input([matched()], { tx: two })))).toContain("I-10");
    const fromOther = { to: PROXY, usdcTransfers: [{ from: DONOR, to: CAUSE, value: 2_000_000n }] };
    expect(failed(verify(input([matched()], { tx: fromOther })))).toContain("I-10");
  });

  it("I-11: an owed gift paid inside its window passes, after it fails", () => {
    const key: Hex = `0x${"a".repeat(64)}`;
    const owed: PledgeEvent = { kind: "MatchOwed", tx: TX, block: 9n, logIndex: 0, key, owedUntil: 1_000n };
    const check = (time: number) => verify(input([owed, matched({ time })])).checks.find((k) => k.id === "I-11")!;
    expect(check(999).failures).toEqual([]);
    expect(check(999).checked).toBe(1);
    expect(check(1_001).failures.length).toBe(1);
  });

  it("I-12: a donor over the per-donor cap in one period fails, across periods passes", () => {
    const withCap = (events: PledgeEvent[]) => {
      const i = input(events);
      i.pledges[0]!.rules.perDonorCap = 3_000_000n;
      return verify(i).checks.find((k) => k.id === "I-12")!;
    };
    const a = matched({ key: `0x${"1".repeat(64)}`, matchAmount: 2_000_000n, giftAmount: 2_000_000n });
    const b = matched({
      key: `0x${"2".repeat(64)}`,
      originTxHash: 0xabdn,
      matchAmount: 2_000_000n,
      giftAmount: 2_000_000n,
    });
    expect(withCap([a, b]).failures.length).toBe(1);
    expect(withCap([a, { ...b, periodStart: 2n } as PledgeEvent]).failures).toEqual([]);
  });
});

describe("verifyChallenges", () => {
  const SPONSOR: Address = "0x00000000000000000000000000000000000000bb";
  const good: ChallengeRec = {
    address: "0x00000000000000000000000000000000000000cc",
    sponsor: SPONSOR,
    payoutCause: CAUSE,
    goal: 3_000_000n,
    grant: 3_000_000n,
    unlocks: [{ tx: TX, raised: 3_000_000n }],
    unlockTx: { to: PROXY, usdcTransfers: [{ from: SPONSOR, to: CAUSE, value: 3_000_000n }] },
    recount: 3_000_000n,
  };
  const fails = (ch: ChallengeRec) => verifyChallenges([ch], PROXY).flatMap((k) => k.failures);

  it("passes a correct unlock and an unlocked-free challenge", () => {
    expect(fails(good)).toEqual([]);
    expect(fails({ ...good, unlocks: [], unlockTx: undefined, recount: undefined })).toEqual([]);
  });

  it("I-13/14: a second unlock, a wrong payee, a wrong amount or a direct call fail", () => {
    expect(fails({ ...good, unlocks: [...good.unlocks, ...good.unlocks] }).length).toBe(1);
    expect(fails({ ...good, unlockTx: { ...good.unlockTx!, to: SPONSOR } }).length).toBe(1);
    expect(
      fails({ ...good, unlockTx: { to: PROXY, usdcTransfers: [{ from: SPONSOR, to: DONOR, value: 3_000_000n }] } }),
    ).toHaveLength(1);
    expect(
      fails({ ...good, unlockTx: { to: PROXY, usdcTransfers: [{ from: SPONSOR, to: CAUSE, value: 4_000_000n }] } }),
    ).toHaveLength(1);
  });

  it("I-15: the goal must be met by the independent origin recount", () => {
    expect(fails({ ...good, recount: 2_000_000n })).toHaveLength(1);
    expect(fails({ ...good, recount: undefined })).toHaveLength(1);
  });

  it("I-16: an expiry must be late, single, through the proxy, with no USDC and no unlock", () => {
    const deadline = 1_000_000;
    const expired: ChallengeRec = {
      ...good,
      unlocks: [],
      unlockTx: undefined,
      recount: undefined,
      deadline,
      expiries: [{ tx: TX, time: deadline + LATE_GRACE + 1, matchTx: { to: PROXY, usdcTransfers: [] } }],
    };
    expect(fails(expired)).toEqual([]);
    const e = expired.expiries![0]!;
    expect(fails({ ...expired, expiries: [{ ...e, time: deadline + LATE_GRACE }] })).toHaveLength(1);
    expect(fails({ ...expired, expiries: [e, e] })).toHaveLength(1);
    expect(fails({ ...expired, expiries: [{ ...e, matchTx: { to: SPONSOR, usdcTransfers: [] } }] })).toHaveLength(1);
    expect(
      fails({
        ...expired,
        expiries: [{ ...e, matchTx: { to: PROXY, usdcTransfers: [{ from: SPONSOR, to: CAUSE, value: 1n }] } }],
      }),
    ).toHaveLength(1);
    expect(fails({ ...expired, deadline: undefined })).toHaveLength(1);
    expect(fails({ ...good, deadline, expiries: expired.expiries })).toHaveLength(1);
  });
});

describe("recountGifts and the donor rules (I-15)", () => {
  const SPONSOR: Address = "0x00000000000000000000000000000000000000e5";
  const A = "0x00000000000000000000000000000000000000a1" as const;
  const B = "0x00000000000000000000000000000000000000b2" as const;
  const C = "0x00000000000000000000000000000000000000c3" as const;
  const open = { minGift: 1_000_000n, maxPerDonor: 0n, circleOnly: false, circle: [] as `0x${string}`[] };
  const gift = (from: `0x${string}`, value: bigint, time: number, chainId = 1, logIndex = 0): Gift => ({
    from,
    value,
    time,
    chainId,
    logIndex,
  });

  it("drops dust and counts distinct donors", () => {
    const r = recountGifts([gift(A, 5_000_000n, 1), gift(A, 500_000n, 2), gift(B, 2_000_000n, 3)], open);
    expect(r).toEqual({ raised: 7_000_000n, donors: 2 });
  });

  it("clips each donor at the ceiling across chains, in time order", () => {
    const rules = { ...open, maxPerDonor: 4_000_000n };
    const r = recountGifts(
      [
        gift(A, 3_000_000n, 1, 11155111),
        gift(A, 3_000_000n, 2, 84532),
        gift(A, 9_000_000n, 3, 1301),
        gift(B, 1_000_000n, 4),
      ],
      rules,
    );
    expect(r).toEqual({ raised: 5_000_000n, donors: 2 });
  });

  it("orders ties by chain id then log index", () => {
    const rules = { ...open, maxPerDonor: 4_000_000n };
    const early = recountGifts(
      [gift(A, 3_000_000n, 5, 2), gift(B, 3_000_000n, 5, 1), gift(A, 3_000_000n, 5, 1, 7)],
      rules,
    );
    expect(early).toEqual({ raised: 7_000_000n, donors: 2 });
  });

  it("circle-only ignores everyone outside the circle", () => {
    const rules = { ...open, circleOnly: true, circle: [A, B] };
    const r = recountGifts([gift(A, 2_000_000n, 1), gift(C, 50_000_000n, 2), gift(B, 1_000_000n, 3)], rules);
    expect(r).toEqual({ raised: 3_000_000n, donors: 2 });
  });

  const rec: ChallengeRec = {
    address: "0x00000000000000000000000000000000000000d4",
    sponsor: SPONSOR,
    payoutCause: CAUSE,
    goal: 3_000_000n,
    grant: 3_000_000n,
    unlocks: [{ tx: "0xaa", raised: 3_000_000n }],
    unlockTx: { to: PROXY, usdcTransfers: [{ from: SPONSOR, to: CAUSE, value: 3_000_000n }] },
    recount: 3_000_000n,
  };
  const fails = (ch: ChallengeRec) => verifyChallenges([ch], PROXY).flatMap((k) => k.failures);

  it("fails when the recount found fewer distinct donors than required", () => {
    expect(fails({ ...rec, minDonors: 3, recountDonors: 3 })).toEqual([]);
    expect(fails({ ...rec, minDonors: 3, recountDonors: 1 })).toHaveLength(1);
  });

  it("allows one maxPerDonor of drift between the reported raised and the recount, no more", () => {
    const withCap = { ...rec, maxPerDonor: 1_000_000n, minDonors: 1, recountDonors: 2 };
    expect(fails({ ...withCap, unlocks: [{ tx: "0xaa", raised: 4_000_000n }] })).toEqual([]);
    expect(fails({ ...withCap, unlocks: [{ tx: "0xaa", raised: 4_500_000n }] })).toHaveLength(1);
  });
});
