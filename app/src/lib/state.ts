import { decodeEventLog, type Address, type Hex, type Log } from "viem";
import { twofoldPledgeAbi, twofoldReactiveAbi } from "@/generated";

/** SkipReason names in enum order (contracts/src/lib/TwofoldTypes.sol). */
export const SKIP_REASONS = [
  "Duplicate",
  "NotActive",
  "Expired",
  "TargetNotWatched",
  "BelowMinGift",
  "DonorExcluded",
  "NotInCircle",
  "PeriodCapReached",
  "TotalCapReached",
  "InsufficientAllowance",
  "InsufficientBalance",
  "TransferFailed",
  "DonorCapReached",
  "OwedExpired",
] as const;
export type SkipReasonName = (typeof SKIP_REASONS)[number];

export type PledgeStatus = "Active" | "Paused" | "Exhausted" | "Closed";
const STATUSES: readonly PledgeStatus[] = ["Active", "Paused", "Exhausted", "Closed"];

export interface WatchView {
  chainId: number;
  token: Address;
  cause: Address;
}

/** Editable rules, as numbers the UI can format. */
export interface RulesView {
  ratioBps: number;
  perGiftCap: bigint;
  periodCap: bigint;
  periodLength: number;
  totalCap: bigint;
  endTime: number;
  minGift: bigint;
  circleOnly: boolean;
  /** Max matched per donor per period, across chains (v2). 0 = none. */
  perDonorCap: bigint;
  chainIds: number[];
}

export interface Twin {
  key: Hex;
  originChainId: number;
  donor: Address;
  giftAmount: bigint;
  giftTx: Hex;
  originLogIndex: number;
  /** Lasna tx that forwarded the gift (GiftForwarded), when known. */
  forwardedTx?: Hex;
  outcome:
    | { kind: "matched"; amount: bigint; late?: boolean }
    | { kind: "skipped"; reason: SkipReasonName | "Forgiven" }
    | { kind: "owed"; owedUntil: number; short: "allowance" | "balance" };
  /** Base Sepolia tx of Matched / MatchSkipped. */
  tx: Hex;
  block: bigint;
}

export interface PledgeState {
  address: Address;
  matcher: Address;
  createdTx: Hex;
  createdBlock: bigint;
  payoutCause: Address;
  name: string;
  metadataURI: string;
  watch: WatchView[];
  rules: RulesView;
  status: PledgeStatus;
  needsFunds: boolean;
  /** What the last funds skip was short of, while `needsFunds` is set. */
  fundsShortfall: "allowance" | "balance" | null;
  /** v2: the gas tank covers fewer than 5 callbacks; new gifts are held on Lasna until a top-up. */
  gasLow: boolean;
  periodStart: bigint;
  periodSpent: bigint;
  totalSpent: bigint;
  matchCount: number;
  circle: Address[];
  /** Newest first. */
  twins: Twin[];
}

/** A log with the fields the reducer needs (viem's `Log` after a getLogs call). */
export type ChainLog = Pick<Log, "address" | "data" | "topics" | "blockNumber" | "logIndex" | "transactionHash">;

function order(a: ChainLog, b: ChainLog): number {
  const ab = a.blockNumber ?? 0n;
  const bb = b.blockNumber ?? 0n;
  if (ab !== bb) return ab < bb ? -1 : 1;
  return (a.logIndex ?? 0) - (b.logIndex ?? 0);
}

function rulesOf(cfg: {
  ratioBps: number;
  perGiftCap: bigint;
  periodCap: bigint;
  periodLength: number;
  totalCap: bigint;
  endTime: bigint;
  minGift: bigint;
  circleOnly: boolean;
  perDonorCap: bigint;
  watch: readonly { chainId: bigint }[];
}): RulesView {
  return {
    ratioBps: cfg.ratioBps,
    perGiftCap: cfg.perGiftCap,
    periodCap: cfg.periodCap,
    periodLength: cfg.periodLength,
    totalCap: cfg.totalCap,
    endTime: Number(cfg.endTime),
    minGift: cfg.minGift,
    circleOnly: cfg.circleOnly,
    perDonorCap: cfg.perDonorCap,
    chainIds: cfg.watch.map((w) => Number(w.chainId)),
  };
}

/** The display name from a pledge's metadata JSON, or a short fallback. */
export function nameOf(metadataURI: string, payoutCause: Address): string {
  try {
    const parsed: unknown = JSON.parse(metadataURI);
    if (parsed && typeof parsed === "object" && "name" in parsed && typeof parsed.name === "string" && parsed.name) {
      return parsed.name;
    }
  } catch {
    // not JSON: fall through
  }
  return `Cause ${payoutCause.slice(0, 6)}…${payoutCause.slice(-4)}`;
}

/**
 * Rebuilds every pledge from events alone: the factory's PledgeCreated, each pledge's own events, and the reactive
 * contract's GiftForwarded (for the Lasna hop of each twin). Logs may arrive in any order.
 */
export function reduce(
  created: readonly ChainLog[],
  pledgeLogs: readonly ChainLog[],
  forwarded: readonly ChainLog[] = [],
): Map<Address, PledgeState> {
  const pledges = new Map<Address, PledgeState>();
  for (const l of [...created].sort(order)) {
    const ev = decodeEventLog({ abi: twofoldPledgeAbi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
    if (ev.eventName !== "PledgeCreated" || !l.transactionHash || l.blockNumber === null) continue;
    const cfg = ev.args.config;
    pledges.set(ev.args.pledge, {
      address: ev.args.pledge,
      matcher: ev.args.matcher,
      createdTx: l.transactionHash,
      createdBlock: l.blockNumber,
      payoutCause: cfg.payoutCause,
      name: nameOf(cfg.metadataURI, cfg.payoutCause),
      metadataURI: cfg.metadataURI,
      watch: cfg.watch.map((w) => ({ chainId: Number(w.chainId), token: w.token, cause: w.cause })),
      rules: rulesOf(cfg),
      status: "Active",
      needsFunds: false,
      fundsShortfall: null,
      gasLow: false,
      periodStart: 0n,
      periodSpent: 0n,
      totalSpent: 0n,
      matchCount: 0,
      circle: [],
      twins: [],
    });
  }

  const forwardedTx = new Map<string, Hex>();
  for (const l of forwarded) {
    const ev = decodeEventLog({ abi: twofoldReactiveAbi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
    if (ev.eventName === "GiftForwarded" && l.transactionHash) {
      forwardedTx.set(`${ev.args.pledge.toLowerCase()}:${ev.args.originKey}`, l.transactionHash);
    }
  }

  for (const l of [...pledgeLogs].sort(order)) {
    const p = [...pledges.values()].find((x) => x.address.toLowerCase() === l.address.toLowerCase());
    if (!p || !l.transactionHash || l.blockNumber === null) continue;
    let ev;
    try {
      ev = decodeEventLog({ abi: twofoldPledgeAbi, data: l.data, topics: l.topics as [Hex, ...Hex[]] });
    } catch {
      continue; // not a Twofold event
    }
    const tx = l.transactionHash;
    const block = l.blockNumber;
    switch (ev.eventName) {
      case "Matched": {
        const a = ev.args;
        p.periodStart = a.periodStart;
        p.periodSpent = a.periodSpent;
        p.totalSpent = a.totalSpent;
        p.matchCount += 1;
        p.needsFunds = false;
        p.fundsShortfall = null;
        // an owed gift paid late keeps its place in the feed (ADR-022)
        const owed = p.twins.find((t) => t.key === a.key && t.outcome.kind === "owed");
        if (owed) {
          owed.outcome = { kind: "matched", amount: a.matchAmount, late: true };
          owed.tx = tx;
          owed.block = block;
          break;
        }
        p.twins.unshift({
          key: a.key,
          originChainId: Number(a.originChainId),
          donor: a.donor,
          giftAmount: a.giftAmount,
          giftTx: hex32(a.originTxHash),
          originLogIndex: Number(a.originLogIndex),
          forwardedTx: forwardedTx.get(`${p.address.toLowerCase()}:${a.key}`),
          outcome: { kind: "matched", amount: a.matchAmount },
          tx,
          block,
        });
        break;
      }
      case "MatchSkipped": {
        const a = ev.args;
        const reason = SKIP_REASONS[a.reason] ?? "Duplicate";
        if (reason === "InsufficientAllowance" || reason === "InsufficientBalance") {
          p.needsFunds = true;
          p.fundsShortfall = reason === "InsufficientAllowance" ? "allowance" : "balance";
          // MatchOwed comes first in the same delivery: label it with this shortfall
          const owedNow = p.twins.find((t) => t.key === a.key && t.outcome.kind === "owed");
          if (owedNow && owedNow.outcome.kind === "owed") owedNow.outcome.short = p.fundsShortfall;
        }
        if (reason === "Duplicate") break; // a repeat delivery: not a new twin
        const earlier = p.twins.find((t) => t.key === a.key && t.outcome.kind === "owed");
        if (earlier) {
          // a retry of an owed gift: still short (stays owed) or now final (expired, capped, ...)
          if (reason !== "InsufficientAllowance" && reason !== "InsufficientBalance") {
            earlier.outcome = { kind: "skipped", reason };
            earlier.tx = tx;
            earlier.block = block;
          }
          break;
        }
        if (
          (reason === "InsufficientAllowance" || reason === "InsufficientBalance") &&
          p.twins.some((t) => t.key === a.key)
        )
          break; // the MatchOwed of the same delivery already added it
        p.twins.unshift({
          key: a.key,
          originChainId: Number(a.originChainId),
          donor: a.donor,
          giftAmount: a.giftAmount,
          giftTx: hex32(a.originTxHash),
          originLogIndex: Number(a.originLogIndex),
          forwardedTx: forwardedTx.get(`${p.address.toLowerCase()}:${a.key}`),
          outcome: { kind: "skipped", reason },
          tx,
          block,
        });
        break;
      }
      case "MatchOwed": {
        const a = ev.args;
        const outcome = {
          kind: "owed" as const,
          owedUntil: Number(a.owedUntil),
          short: p.fundsShortfall ?? ("allowance" as const),
        };
        const existing = p.twins.find((t) => t.key === a.key);
        if (existing) {
          existing.outcome = outcome;
          break;
        }
        p.twins.unshift({
          key: a.key,
          originChainId: Number(a.originChainId),
          donor: a.donor,
          giftAmount: a.giftAmount,
          giftTx: hex32(a.originTxHash),
          originLogIndex: Number(a.originLogIndex),
          forwardedTx: forwardedTx.get(`${p.address.toLowerCase()}:${a.key}`),
          outcome,
          tx,
          block,
        });
        break;
      }
      case "OwedForgiven": {
        const t = p.twins.find((x) => x.key === ev.args.key);
        if (t) t.outcome = { kind: "skipped", reason: "Forgiven" };
        break;
      }
      case "GasLow":
        p.gasLow = true;
        break;
      case "TankToppedUp":
        p.gasLow = false;
        break;
      case "Paused":
        p.status = "Paused";
        break;
      case "Resumed":
        if (p.status === "Paused") p.status = "Active";
        p.needsFunds = false;
        p.fundsShortfall = null;
        p.gasLow = false;
        break;
      case "ConfigUpdated":
        p.rules = rulesOf(ev.args.config);
        p.metadataURI = ev.args.config.metadataURI;
        p.name = nameOf(ev.args.config.metadataURI, p.payoutCause);
        break;
      case "CircleUpdated": {
        const set = new Set(p.circle.map((a) => a.toLowerCase()));
        for (const a of ev.args.added) set.add(a.toLowerCase());
        for (const a of ev.args.removed) set.delete(a.toLowerCase());
        p.circle = [...set] as Address[];
        break;
      }
      case "Exhausted":
        p.status = "Exhausted";
        break;
      case "Closed":
        p.status = "Closed";
        break;
      default:
        break;
    }
  }
  return pledges;
}

function hex32(v: bigint): Hex {
  return `0x${v.toString(16).padStart(64, "0")}`;
}

export function isStatus(v: number): PledgeStatus {
  return STATUSES[v] ?? "Active";
}
