import type { Address, Hex } from "viem";
import type { ChallengeState } from "./challenges";
import { originById } from "./chains";
import { short } from "./format";
import type { PledgeState, Twin } from "./state";

/** Where every number on a feed-driven surface comes from. One value per page; the badge is rendered from it. */
export type FeedMode = "live" | "sample";
export type BadgeKind = "LIVE" | "MIXED" | "SAMPLE";
export type GiftKind = "gift" | "multi" | "owed" | "skipped" | "challenge";

export interface MatchView {
  sponsorLabel: string;
  pledge: Address;
  paidMicro: bigint;
  status: "matched" | "owed" | "skipped";
  /** SkipReason name (or "Forgiven") when skipped; `owedUntil` unix seconds when owed. */
  reason?: string;
  owedUntil?: number;
  tx: Hex;
  /** A match that was owed first and paid when the sponsor refilled. */
  paidLaterTx?: Hex;
}

/** One gift (or one challenge) as the hero, the feed and the receipts show it. USDC amounts have 6 decimals. */
export interface GiftEvent {
  id: string;
  originKey?: Hex;
  kind: GiftKind;
  chainId: number;
  chainName: string;
  causeName: string;
  donor?: Address;
  amountMicro: bigint;
  giftTx?: Hex;
  reactTx?: Hex;
  latencyMs?: number;
  /** Base Sepolia block of the newest outcome, for ordering live events. */
  block: bigint;
  matches: MatchView[];
  challenge?: {
    raisedMicro: bigint;
    goalMicro: bigint;
    /** Empty when unknown: Lasna's progress events don't say which chain a gift came from. */
    perChain: { chainName: string; raisedMicro: bigint }[];
    giftCount: number;
    unlocked: boolean;
    grantMicro: bigint;
    grantTx?: Hex;
  };
  sample: boolean;
}

/** `?sample=1` forces the sample feed (for design work); anything else is live. The only resolver in the app. */
export function feedMode(search: string | URLSearchParams | undefined): FeedMode {
  const p = typeof search === "string" ? new URLSearchParams(search) : search;
  return p?.get("sample") === "1" ? "sample" : "live";
}

function matchOf(p: PledgeState, t: Twin): MatchView {
  // two sponsors of one cause share its name, so a sponsor is told apart by their address
  const base = { sponsorLabel: `Sponsor ${short(p.matcher)}`, pledge: p.address, tx: t.tx };
  const o = t.outcome;
  if (o.kind === "matched")
    return { ...base, status: "matched", paidMicro: o.amount, ...(o.late ? { paidLaterTx: t.tx } : {}) };
  if (o.kind === "owed") return { ...base, status: "owed", paidMicro: 0n, owedUntil: o.owedUntil };
  return { ...base, status: "skipped", paidMicro: 0n, reason: o.reason };
}

/** Groups every pledge's twins by gift (one gift, several sponsors) and adds the challenges, newest first. Pure. */
export function toGiftEvents(pledges: readonly PledgeState[], challenges: readonly ChallengeState[]): GiftEvent[] {
  const byKey = new Map<Hex, { twin: Twin; pledge: PledgeState; matches: MatchView[]; block: bigint }>();
  for (const p of pledges)
    for (const t of p.twins) {
      const g = byKey.get(t.key);
      const m = matchOf(p, t);
      if (g) {
        g.matches.push(m);
        if (t.block > g.block) g.block = t.block;
      } else byKey.set(t.key, { twin: t, pledge: p, matches: [m], block: t.block });
    }

  const gifts: GiftEvent[] = [...byKey.entries()].map(([key, g]) => {
    const paid = g.matches.filter((m) => m.status === "matched");
    const owed = g.matches.some((m) => m.status === "owed" || m.paidLaterTx);
    const kind: GiftKind = owed ? "owed" : paid.length >= 2 ? "multi" : paid.length === 1 ? "gift" : "skipped";
    return {
      id: key,
      originKey: key,
      kind,
      chainId: g.twin.originChainId,
      chainName: originById(g.twin.originChainId)?.short ?? "Unknown chain",
      causeName: g.pledge.name,
      donor: g.twin.donor,
      amountMicro: g.twin.giftAmount,
      giftTx: g.twin.giftTx,
      reactTx: g.twin.forwardedTx,
      block: g.block,
      matches: g.matches,
      sample: false,
    };
  });

  const grants: GiftEvent[] = challenges.map((c) => ({
    id: c.address,
    kind: "challenge" as const,
    chainId: 0,
    chainName: `${c.watch.length} chains`,
    causeName: c.name,
    amountMicro: c.raised,
    block: c.createdBlock,
    matches: [],
    challenge: {
      raisedMicro: c.raised,
      goalMicro: c.goal,
      perChain: [],
      giftCount: c.giftCount,
      unlocked: c.status === "Unlocked",
      grantMicro: c.grant,
      grantTx: c.unlockTx,
    },
    sample: false,
  }));

  return [...gifts, ...grants].sort((a, b) => (a.block === b.block ? 0 : a.block < b.block ? 1 : -1));
}

/**
 * The n events a surface shows. `sample` mode shows only sample events; live mode shows real events and, if fewer than n
 * exist, fills with tagged sample events. The badge reports exactly what was built.
 */
export function buildFeed(mode: FeedMode, live: readonly GiftEvent[], sample: readonly GiftEvent[], n = 6) {
  const tag = (e: GiftEvent): GiftEvent => ({ ...e, sample: true });
  if (mode === "sample") return { events: sample.slice(0, n).map(tag), badge: "SAMPLE" as BadgeKind, liveCount: 0 };
  const real = live.slice(0, n);
  const filler = sample.slice(0, n - real.length).map(tag);
  const badge: BadgeKind = real.length === 0 ? "SAMPLE" : filler.length === 0 ? "LIVE" : "MIXED";
  return { events: [...real, ...filler], badge, liveCount: real.length };
}

const isSoak = (e: GiftEvent) => /soak/i.test(e.causeName);
const paidLater = (e: GiftEvent) => e.matches.some((m) => m.paidLaterTx);
/** What the hero wants to show first: the stories, in this order, before plain gifts. */
const HERO_ORDER: ((e: GiftEvent) => boolean)[] = [
  (e) => e.kind === "multi",
  (e) => e.kind === "owed" && paidLater(e),
  (e) => e.kind === "challenge" && !!e.challenge?.unlocked,
  (e) => e.kind === "owed" && !paidLater(e),
  (e) => e.kind === "gift",
  (e) => e.kind === "skipped",
];

/**
 * The events for the hero: one of each kind first (two sponsors, owed then paid, a challenge grant, owed, a plain gift, a
 * skipped one), then the rest by recency; soak-test gifts go last and at most one is used. Challenges that raised nothing are
 * left out. Pure; input order is newest first.
 */
export function pickHeroEvents(events: readonly GiftEvent[], n = 6): GiftEvent[] {
  const regular = events.filter(
    (e) => !isSoak(e) && !(e.kind === "challenge" && !e.challenge?.unlocked && e.challenge?.raisedMicro === 0n),
  );
  const chosen: GiftEvent[] = [];
  const add = (e: GiftEvent | undefined) => {
    if (e && chosen.length < n && !chosen.includes(e)) chosen.push(e);
  };
  for (const want of HERO_ORDER) add(regular.find((e) => !chosen.includes(e) && want(e)));
  regular.forEach(add);
  add(events.find(isSoak));
  return chosen;
}

/** Receipt page for a real gift; samples have none. */
export const receiptHref = (e: GiftEvent): string | undefined =>
  !e.sample && e.giftTx ? `/g/${e.chainId}/${e.giftTx}` : undefined;

/**
 * The events that appeared since `seen` (the ids of the previous look). `null` means this is the first look, so nothing is
 * new: a page that just loaded must not announce every old gift. Challenges are not gifts and are never announced.
 */
export function newGiftEvents(seen: ReadonlySet<string> | null, events: readonly GiftEvent[]): GiftEvent[] {
  if (seen === null) return [];
  return events.filter((e) => e.kind !== "challenge" && !seen.has(e.id));
}
