import type { Address, Hex } from "viem";
import type { GiftEvent, MatchView } from "./feed";

/** Obviously fake, valid-looking hex: counters of zeros, so nothing here can ever be mistaken for a real transaction. */
const h = (n: number): Hex => `0x${n.toString(16).padStart(64, "0")}`;
const a = (n: number): Address => `0x${n.toString(16).padStart(40, "0")}`;
const M = 1_000_000n;

const match = (label: string, n: number, paid: bigint, extra: Partial<MatchView> = {}): MatchView => ({
  sponsorLabel: label,
  pledge: a(n),
  paidMicro: paid,
  status: "matched",
  tx: h(n),
  ...extra,
});

/** Illustrations for design work and for filling the hero before six real gifts exist. Every item is shown with its SAMPLE tag. */
export const SAMPLE_FEED: GiftEvent[] = [
  {
    id: "s1",
    kind: "gift",
    chainId: 1301,
    chainName: "Unichain",
    causeName: "Harbor Seed Collective",
    donor: a(0x91),
    amountMicro: 2n * M,
    giftTx: h(1),
    reactTx: h(2),
    latencyMs: 1800,
    block: 0n,
    matches: [match("Sponsor A", 3, 2n * M)],
    sample: true,
  },
  {
    id: "s2",
    kind: "multi",
    chainId: 11155111,
    chainName: "Ethereum",
    causeName: "Harbor Seed Collective",
    donor: a(0x92),
    amountMicro: 2n * M,
    giftTx: h(4),
    reactTx: h(5),
    latencyMs: 2400,
    block: 0n,
    matches: [match("Sponsor A", 6, 2n * M), match("Sponsor B", 7, 1n * M)],
    sample: true,
  },
  {
    id: "s3",
    kind: "owed",
    chainId: 84532,
    chainName: "Base",
    causeName: "Open Lantern Fund",
    donor: a(0x93),
    amountMicro: 4n * M,
    giftTx: h(8),
    reactTx: h(9),
    block: 0n,
    matches: [
      {
        sponsorLabel: "Sponsor A",
        pledge: a(10),
        paidMicro: 0n,
        status: "owed",
        reason: "InsufficientBalance",
        owedUntil: 4_102_444_800,
        tx: h(10),
      },
    ],
    sample: true,
  },
  {
    id: "s4",
    kind: "owed",
    chainId: 1301,
    chainName: "Unichain",
    causeName: "Open Lantern Fund",
    donor: a(0x94),
    amountMicro: 4n * M,
    giftTx: h(11),
    reactTx: h(12),
    latencyMs: 2100,
    block: 0n,
    matches: [match("Sponsor A", 13, 4n * M, { paidLaterTx: h(14) })],
    sample: true,
  },
  {
    id: "s5",
    kind: "skipped",
    chainId: 84532,
    chainName: "Base",
    causeName: "Harbor Seed Collective",
    donor: a(0x95),
    amountMicro: M / 10n,
    giftTx: h(15),
    reactTx: h(16),
    block: 0n,
    matches: [
      { sponsorLabel: "Sponsor A", pledge: a(17), paidMicro: 0n, status: "skipped", reason: "BelowMinGift", tx: h(17) },
    ],
    sample: true,
  },
  {
    id: "s6",
    kind: "challenge",
    chainId: 0,
    chainName: "3 chains",
    causeName: "Harbor Seed Collective",
    amountMicro: 3n * M,
    block: 0n,
    matches: [],
    challenge: {
      raisedMicro: 3n * M,
      goalMicro: 3n * M,
      perChain: [
        { chainName: "Ethereum", raisedMicro: 1n * M },
        { chainName: "Base", raisedMicro: 1n * M },
        { chainName: "Unichain", raisedMicro: 1n * M },
      ],
      giftCount: 3,
      unlocked: true,
      grantMicro: 3n * M,
      grantTx: h(18),
    },
    sample: true,
  },
];
