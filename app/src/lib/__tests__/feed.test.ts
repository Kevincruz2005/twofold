import { describe, expect, it } from "vitest";
import { buildFeed, feedMode, newGiftEvents, pickHeroEvents, receiptHref, toGiftEvents, type GiftEvent } from "../feed";
import { SAMPLE_FEED } from "../sample-feed";
import type { PledgeState, Twin } from "../state";

const KEY = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as const;
const ADDR = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as const;

const twin = (key: number, outcome: Twin["outcome"], block = 10n): Twin => ({
  key: KEY(key),
  originChainId: 1301,
  donor: ADDR(9),
  giftAmount: 2_000_000n,
  giftTx: KEY(key + 100),
  originLogIndex: 0,
  outcome,
  tx: KEY(key + 200),
  block,
});
const pledge = (n: number, twins: Twin[]): PledgeState =>
  ({ address: ADDR(n), matcher: ADDR(n + 50), name: `Sponsor ${n}`, twins }) as unknown as PledgeState;

describe("toGiftEvents", () => {
  it("groups one gift across sponsors and picks the kind", () => {
    const ev = toGiftEvents(
      [
        pledge(1, [
          twin(1, { kind: "matched", amount: 2_000_000n }),
          twin(2, { kind: "matched", amount: 2_000_000n }, 11n),
        ]),
        pledge(2, [twin(1, { kind: "matched", amount: 1_000_000n })]),
      ],
      [],
    );
    const one = ev.find((e) => e.originKey === KEY(1))!;
    const two = ev.find((e) => e.originKey === KEY(2))!;
    expect(one.kind).toBe("multi");
    expect(one.matches).toHaveLength(2);
    expect(two.kind).toBe("gift");
    expect(ev[0]!.originKey).toBe(KEY(2)); // newest block first
  });

  it("owed, paid late and skipped gifts get their own kinds", () => {
    const ev = toGiftEvents(
      [
        pledge(1, [
          twin(1, { kind: "owed", owedUntil: 99, short: "balance" }),
          twin(2, { kind: "matched", amount: 2_000_000n, late: true }),
          twin(3, { kind: "skipped", reason: "BelowMinGift" }),
        ]),
      ],
      [],
    );
    const kind = (n: number) => ev.find((e) => e.originKey === KEY(n))!.kind;
    expect(kind(1)).toBe("owed");
    expect(kind(2)).toBe("owed");
    expect(ev.find((e) => e.originKey === KEY(2))!.matches[0]!.paidLaterTx).toBeDefined();
    expect(kind(3)).toBe("skipped");
  });

  it("links real gifts to their receipt and samples to nothing", () => {
    const [e] = toGiftEvents([pledge(1, [twin(1, { kind: "matched", amount: 1n })])], []);
    expect(receiptHref(e!)).toBe(`/g/1301/${KEY(101)}`);
    expect(receiptHref({ ...e!, sample: true })).toBeUndefined();
  });
});

describe("feed mode and badge", () => {
  const live = (n: number): GiftEvent[] =>
    toGiftEvents(
      [
        pledge(
          1,
          Array.from({ length: n }, (_, i) => twin(i + 1, { kind: "matched", amount: 1n }, BigInt(i))),
        ),
      ],
      [],
    );

  it("?sample=1 forces the sample feed; anything else is live", () => {
    expect(feedMode("?sample=1")).toBe("sample");
    expect(feedMode("?sample=0")).toBe("live");
    expect(feedMode(undefined)).toBe("live");
  });

  it("badge says what was built", () => {
    expect(buildFeed("live", live(6), SAMPLE_FEED).badge).toBe("LIVE");
    const mixed = buildFeed("live", live(2), SAMPLE_FEED);
    expect(mixed.badge).toBe("MIXED");
    expect(mixed.liveCount).toBe(2);
    expect(buildFeed("live", [], SAMPLE_FEED).badge).toBe("SAMPLE");
    expect(buildFeed("sample", live(6), SAMPLE_FEED).badge).toBe("SAMPLE");
  });

  it("every sample item carries the sample flag, whichever path put it on screen", () => {
    for (const f of [
      buildFeed("sample", live(6), SAMPLE_FEED),
      buildFeed("live", live(2), SAMPLE_FEED),
      buildFeed("live", [], SAMPLE_FEED),
    ])
      for (const e of f.events) expect(e.sample).toBe(SAMPLE_FEED.some((s) => s.id === e.id));
    expect(SAMPLE_FEED.every((e) => e.sample)).toBe(true);
    expect(new Set(SAMPLE_FEED.map((e) => e.kind))).toEqual(new Set(["gift", "multi", "owed", "skipped", "challenge"]));
  });
});

describe("pickHeroEvents", () => {
  const ev = (id: string, kind: GiftEvent["kind"], extra: Partial<GiftEvent> = {}): GiftEvent => ({
    id,
    kind,
    chainId: 1301,
    chainName: "Unichain",
    causeName: "Open Lantern Fund",
    amountMicro: 1_000_000n,
    block: 0n,
    matches: [],
    sample: false,
    ...extra,
  });
  const later = [
    { sponsorLabel: "A", pledge: ADDR(1), paidMicro: 1n, status: "matched" as const, tx: KEY(1), paidLaterTx: KEY(2) },
  ];

  it("takes one of each kind first, then recency, and soak-test gifts last (at most one)", () => {
    const events = [
      ev("soak1", "gift", { causeName: "Soak Test Fund (testnet)" }),
      ev("soak2", "gift", { causeName: "Soak Test Fund (testnet)" }),
      ev("g1", "gift"),
      ev("g2", "gift"),
      ev("m1", "multi"),
      ev("o1", "owed", { matches: later }),
      ev("s1", "skipped"),
    ];
    const ids = pickHeroEvents(events, 6).map((e) => e.id);
    expect(ids).toEqual(["m1", "o1", "g1", "s1", "g2", "soak1"]);
  });

  it("leaves out challenges that raised nothing and never exceeds n", () => {
    const empty = ev("c0", "challenge", {
      challenge: { raisedMicro: 0n, goalMicro: 9n, perChain: [], giftCount: 0, unlocked: false, grantMicro: 1n },
    });
    expect(pickHeroEvents([empty, ev("g1", "gift")], 6).map((e) => e.id)).toEqual(["g1"]);
    expect(
      pickHeroEvents(
        Array.from({ length: 20 }, (_, i) => ev(`g${i}`, "gift")),
        6,
      ),
    ).toHaveLength(6);
  });
});

describe("newGiftEvents", () => {
  const g = (id: string, kind: GiftEvent["kind"] = "gift"): GiftEvent => ({
    id,
    kind,
    chainId: 1301,
    chainName: "Unichain",
    causeName: "Open Lantern Fund",
    amountMicro: 1n,
    block: 0n,
    matches: [],
    sample: false,
  });
  it("announces nothing on the first look, then only what appeared since", () => {
    const first = [g("a"), g("b")];
    expect(newGiftEvents(null, first)).toEqual([]);
    expect(newGiftEvents(new Set(["a", "b"]), first)).toEqual([]);
    expect(newGiftEvents(new Set(["a", "b"]), [g("c"), ...first]).map((e) => e.id)).toEqual(["c"]);
  });
  it("never announces a challenge", () => {
    expect(newGiftEvents(new Set(), [g("c1", "challenge"), g("x")]).map((e) => e.id)).toEqual(["x"]);
  });
});
