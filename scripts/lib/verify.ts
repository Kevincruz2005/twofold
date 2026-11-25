import { getAddress, type Address, type Hex } from "viem";

/** The rule fields the invariants need, as they stood at some point in a pledge's life. */
export interface RulesRec {
  payoutCause: Address;
  ratioBps: number;
  perGiftCap: bigint;
  periodCap: bigint;
  totalCap: bigint;
  /** Max matched per donor per period, across chains (0 or absent = none). */
  perDonorCap?: bigint;
  watch: { chainId: number; token: Address; cause: Address }[];
}

/** One pledge event, in chain order. */
export type PledgeEvent =
  | {
      kind: "Matched";
      tx: Hex;
      block: bigint;
      logIndex: number;
      key: Hex;
      originChainId: number;
      donor: Address;
      token: Address;
      originTxHash: bigint;
      originLogIndex: number;
      giftAmount: bigint;
      matchAmount: bigint;
      periodStart: bigint;
      periodSpent: bigint;
      totalSpent: bigint;
      /** Block timestamp of the match (for I-11). */
      time?: number;
    }
  | { kind: "MatchOwed"; tx: Hex; block: bigint; logIndex: number; key: Hex; owedUntil: bigint }
  | { kind: "MatchSkipped"; tx: Hex; block: bigint; logIndex: number; key: Hex; reason: number }
  | { kind: "Paused" | "Resumed" | "Exhausted" | "Closed"; tx: Hex; block: bigint; logIndex: number }
  | { kind: "ConfigUpdated"; tx: Hex; block: bigint; logIndex: number; rules: RulesRec };

export interface PledgeRec {
  address: Address;
  matcher: Address;
  createdTx: Hex;
  rules: RulesRec;
  events: PledgeEvent[];
  /** Current USDC balance of the pledge contract (I-9). */
  usdcBalance: bigint;
}

/** The origin log a match cites, as found on its chain (or not). */
export interface OriginLog {
  found: boolean;
  /** The emitting contract. */
  address?: Address;
  isTransfer?: boolean;
  from?: Address;
  to?: Address;
  value?: bigint;
}

/** The Base Sepolia transaction that emitted a Matched. */
export interface MatchTx {
  /** Transaction recipient: must be the callback proxy (I-8). */
  to: Address | null;
  /** Every USDC Transfer in the transaction (I-10). */
  usdcTransfers: { from: Address; to: Address; value: bigint }[];
}

export interface VerifyInput {
  pledges: PledgeRec[];
  /** Official USDC per origin chain (the factory's registry). */
  usdc: Record<number, Address>;
  callbackProxy: Address;
  /** By origin key "chainId:txHash:logIndex". */
  origin: Map<string, OriginLog>;
  /** By Matched tx hash (lowercase). */
  matchTx: Map<string, MatchTx>;
}

export interface Check {
  id: string;
  title: string;
  checked: number;
  failures: string[];
}

export interface Report {
  checks: Check[];
  passed: boolean;
  matches: number;
  skips: number;
}

const BPS = 10_000n;

export function originId(chainId: number, txHash: bigint, logIndex: number): string {
  return `${chainId}:0x${txHash.toString(16).padStart(64, "0")}:${logIndex}`;
}

function same(a: Address | undefined | null, b: Address | undefined | null): boolean {
  return !!a && !!b && getAddress(a) === getAddress(b);
}

/**
 * Checks TECH_SPEC §6 I-1…I-10 over a pledge history rebuilt from events plus the origin and match transactions.
 * Pure: the CLI fetches the data; tests feed fixtures, including deliberately bad ones.
 */
export function verify(input: VerifyInput): Report {
  const c = (id: string, title: string): Check => ({ id, title, checked: 0, failures: [] });
  const I = {
    1: c("I-1", "totalSpent ≤ totalCap whenever totalCap > 0"),
    2: c("I-2", "within each period, Σ matches ≤ periodCap whenever periodCap > 0"),
    3: c("I-3", "every match ≤ perGiftCap and ≤ gift × ratio"),
    4: c("I-4", "every match pays payoutCause; payoutCause never changes"),
    5: c(
      "I-5",
      "each origin key matched at most once per pledge, and its origin log is Transfer(donor → cause, gift) of registered USDC",
    ),
    6: c("I-6", "no match for a donor that is zero, a matcher, a pledge, the payout cause or that chain's cause"),
    7: c("I-7", "no match while status ≠ Active"),
    8: c("I-8", "every match was delivered through the callback proxy"),
    9: c("I-9", "the pledge's USDC balance is 0"),
    10: c("I-10", "the only USDC movement in a match tx is transferFrom(matcher → payoutCause, m)"),
    11: c("I-11", "a gift paid after being owed is paid by its owedUntil"),
    12: c("I-12", "within each period, a donor's matches ≤ perDonorCap whenever it is set"),
  };
  const matchers = new Set(input.pledges.map((p) => getAddress(p.matcher)));
  const pledgeSet = new Set(input.pledges.map((p) => getAddress(p.address)));
  let matches = 0;
  let skips = 0;

  for (const p of input.pledges) {
    const tag = `pledge ${p.address}`;
    let rules = p.rules;
    let status: "Active" | "Paused" | "Exhausted" | "Closed" = "Active";
    const keys = new Set<string>();
    const periodSums = new Map<bigint, bigint>();
    const donorSums = new Map<string, bigint>();
    const owedUntil = new Map<string, bigint>();
    const originalPayout = getAddress(p.rules.payoutCause);

    I[9].checked++;
    if (p.usdcBalance !== 0n) I[9].failures.push(`${tag} holds ${p.usdcBalance} USDC units`);

    const ordered = [...p.events].sort((a, b) =>
      a.block === b.block ? a.logIndex - b.logIndex : a.block < b.block ? -1 : 1,
    );
    for (const e of ordered) {
      switch (e.kind) {
        case "Paused":
          status = "Paused";
          break;
        case "Resumed":
          if (status === "Paused") status = "Active";
          break;
        case "Exhausted":
          status = "Exhausted";
          break;
        case "Closed":
          status = "Closed";
          break;
        case "MatchSkipped":
          skips++;
          break;
        case "MatchOwed":
          if (!owedUntil.has(e.key)) owedUntil.set(e.key, e.owedUntil);
          break;
        case "ConfigUpdated":
          I[4].checked++;
          if (getAddress(e.rules.payoutCause) !== originalPayout)
            I[4].failures.push(`${tag}: ConfigUpdated changed the payout cause to ${e.rules.payoutCause} (${e.tx})`);
          rules = e.rules;
          break;
        case "Matched": {
          matches++;
          const where = `${tag} match ${e.tx}`;
          const target = rules.watch.find((w) => w.chainId === e.originChainId);

          // I-1
          if (rules.totalCap > 0n) {
            I[1].checked++;
            if (e.totalSpent > rules.totalCap)
              I[1].failures.push(`${where}: totalSpent ${e.totalSpent} > totalCap ${rules.totalCap}`);
          }
          // I-2
          if (rules.periodCap > 0n) {
            I[2].checked++;
            const sum = (periodSums.get(e.periodStart) ?? 0n) + e.matchAmount;
            periodSums.set(e.periodStart, sum);
            if (sum > rules.periodCap)
              I[2].failures.push(`${where}: period ${e.periodStart} total ${sum} > periodCap ${rules.periodCap}`);
            if (e.periodSpent < sum)
              I[2].failures.push(`${where}: reported periodSpent ${e.periodSpent} < matches seen ${sum}`);
          }
          // I-12
          if (rules.perDonorCap && rules.perDonorCap > 0n) {
            I[12].checked++;
            const k = `${e.periodStart}:${getAddress(e.donor)}`;
            const sum = (donorSums.get(k) ?? 0n) + e.matchAmount;
            donorSums.set(k, sum);
            if (sum > rules.perDonorCap)
              I[12].failures.push(`${where}: donor ${e.donor} matched ${sum} > perDonorCap ${rules.perDonorCap}`);
          }
          // I-11
          const until = owedUntil.get(e.key);
          if (until !== undefined) {
            I[11].checked++;
            if (e.time === undefined) I[11].failures.push(`${where}: no timestamp for a late match`);
            else if (BigInt(e.time) > until)
              I[11].failures.push(`${where}: owed gift paid at ${e.time}, after owedUntil ${until}`);
          }
          // I-3
          I[3].checked++;
          if (e.matchAmount > rules.perGiftCap)
            I[3].failures.push(`${where}: match ${e.matchAmount} > perGiftCap ${rules.perGiftCap}`);
          if (e.matchAmount > (e.giftAmount * BigInt(rules.ratioBps)) / BPS)
            I[3].failures.push(`${where}: match ${e.matchAmount} > gift ${e.giftAmount} × ${rules.ratioBps} bps`);
          // I-5 (uniqueness)
          I[5].checked++;
          if (keys.has(e.key)) I[5].failures.push(`${where}: key ${e.key} matched twice`);
          keys.add(e.key);
          // I-5 (origin log)
          const o = input.origin.get(originId(e.originChainId, e.originTxHash, e.originLogIndex));
          if (!o || !o.found)
            I[5].failures.push(
              `${where}: origin log ${originId(e.originChainId, e.originTxHash, e.originLogIndex)} not found`,
            );
          else {
            const usdc = input.usdc[e.originChainId];
            if (!o.isTransfer) I[5].failures.push(`${where}: origin log is not a Transfer`);
            if (!same(o.address, usdc))
              I[5].failures.push(`${where}: origin log emitted by ${o.address}, not registered USDC ${usdc}`);
            if (!same(o.from, e.donor)) I[5].failures.push(`${where}: origin sender ${o.from} ≠ donor ${e.donor}`);
            if (!target || !same(o.to, target.cause))
              I[5].failures.push(`${where}: origin recipient ${o.to} is not the cause on chain ${e.originChainId}`);
            if (o.value !== e.giftAmount)
              I[5].failures.push(`${where}: origin value ${o.value} ≠ gift ${e.giftAmount}`);
          }
          // I-6
          I[6].checked++;
          const d = getAddress(e.donor);
          if (
            d === "0x0000000000000000000000000000000000000000" ||
            matchers.has(d) ||
            pledgeSet.has(d) ||
            d === getAddress(rules.payoutCause) ||
            (target && d === getAddress(target.cause))
          )
            I[6].failures.push(`${where}: donor ${e.donor} is excluded`);
          // I-7
          I[7].checked++;
          if (status !== "Active") I[7].failures.push(`${where}: matched while ${status}`);
          // I-8, I-10, I-4 (payee)
          const t = input.matchTx.get(e.tx.toLowerCase());
          I[8].checked++;
          I[10].checked++;
          I[4].checked++;
          if (!t) {
            I[8].failures.push(`${where}: transaction not found`);
            break;
          }
          if (!same(t.to, input.callbackProxy)) I[8].failures.push(`${where}: sent to ${t.to}, not the callback proxy`);
          if (t.usdcTransfers.length !== 1)
            I[10].failures.push(`${where}: ${t.usdcTransfers.length} USDC transfers in the tx (expected exactly 1)`);
          for (const x of t.usdcTransfers) {
            if (!same(x.from, p.matcher)) I[10].failures.push(`${where}: USDC moved from ${x.from}, not the matcher`);
            if (!same(x.to, originalPayout)) I[4].failures.push(`${where}: USDC paid to ${x.to}, not the payout cause`);
            if (x.value !== e.matchAmount)
              I[10].failures.push(`${where}: moved ${x.value}, but Matched says ${e.matchAmount}`);
          }
          break;
        }
      }
    }
  }
  const checks = Object.values(I);
  return { checks, passed: checks.every((k) => k.failures.length === 0), matches, skips };
}

// ---- challenge grants ------------------------------------------------------------------------------

/** One challenge, as rebuilt from its factory and its own events, with an independent recount of its goal. */
export interface ChallengeRec {
  address: Address;
  sponsor: Address;
  payoutCause: Address;
  goal: bigint;
  grant: bigint;
  /** ChallengeUnlocked events, in order (I-13: at most one). */
  unlocks: { tx: Hex; raised: bigint }[];
  /** The Base Sepolia transaction of the unlock, if any. */
  unlockTx?: MatchTx;
  /**
   * USDC sent to the challenge's cause on its watched chains between creation and unlock, by senders that are not
   * matchers, pledges, sponsors, the cause or the zero address, counting only gifts >= minGift: recomputed from origin
   * logs, independently of the reactive contract (I-15).
   */
  recount?: bigint;
  /** Distinct donors with a counted gift in the recount (I-15 needs at least `minDonors`). */
  recountDonors?: number;
  /** Donor rules from ChallengeCreated: ceiling per donor (0 = none) and distinct donors needed (default 1). */
  maxPerDonor?: bigint;
  minDonors?: number;
  /** The challenge's deadline (unix seconds) and the reactive contract's grace after it (I-16). */
  deadline?: number;
  /** ChallengeExpired events with their Base Sepolia transaction and block time (I-16: at most one, never early). */
  expiries?: { tx: Hex; time: number; matchTx?: MatchTx }[];
}

/** One origin-chain Transfer to a watched cause, already stripped of senders that never count. */
export interface Gift {
  from: Address;
  value: bigint;
  /** Block timestamp (unix seconds), chain id and log index: the order the ceiling is applied in. */
  time: number;
  chainId: number;
  logIndex: number;
}

/**
 * Recounts what a challenge should have counted, from origin logs alone: gifts below `minGift` are dust, `circleOnly`
 * drops senders outside `circle`, and each sender counts only up to `maxPerDonor` in total across chains.
 * Gifts are ordered by (time, chainId, logIndex), which is only approximate across chains (Lasna orders by when it saw
 * each log), so the sender who crosses the ceiling can differ by up to one `maxPerDonor` in the total: callers compare
 * the reactive contract's number with that tolerance.
 */
export function recountGifts(
  gifts: Gift[],
  rules: { minGift: bigint; maxPerDonor: bigint; circleOnly: boolean; circle: Address[] },
): { raised: bigint; donors: number } {
  const circle = new Set(rules.circle.map((a) => getAddress(a)));
  const per = new Map<string, bigint>();
  let raised = 0n;
  const ordered = [...gifts].sort((a, b) => a.time - b.time || a.chainId - b.chainId || a.logIndex - b.logIndex);
  for (const g of ordered) {
    const from = getAddress(g.from);
    if (g.value < rules.minGift) continue;
    if (rules.circleOnly && !circle.has(from)) continue;
    const prior = per.get(from) ?? 0n;
    let part = g.value;
    if (rules.maxPerDonor > 0n) {
      const room = rules.maxPerDonor > prior ? rules.maxPerDonor - prior : 0n;
      if (part > room) part = room;
    }
    if (part === 0n) continue;
    per.set(from, prior + part);
    raised += part;
  }
  return { raised, donors: per.size };
}

/** Seconds after the deadline before a challenge may expire (TwofoldChallenge.LATE_GRACE). */
export const LATE_GRACE = 3600;

/** Checks I-13…I-16 over challenge grants. Pure, like `verify`. */
export function verifyChallenges(challenges: ChallengeRec[], callbackProxy: Address): Check[] {
  const c = (id: string, title: string): Check => ({ id, title, checked: 0, failures: [] });
  const I13 = c("I-13", "a challenge grant is paid at most once, through the callback proxy");
  const I14 = c("I-14", "the only USDC movement in an unlock is transferFrom(sponsor → payoutCause, grant)");
  const I15 = c(
    "I-15",
    "an unlocked challenge's goal and donor count are met by gifts recounted from origin chains, applying the donor rules, independently of Lasna",
  );
  const I16 = c(
    "I-16",
    "a challenge expires at most once, only after its deadline and grace, through the proxy, and moves no USDC",
  );
  for (const ch of challenges) {
    const tag = `challenge ${ch.address}`;
    const ex = ch.expiries ?? [];
    if (ex.length > 0) {
      I16.checked++;
      if (ex.length > 1) I16.failures.push(`${tag}: expired ${ex.length} times`);
      if (ch.unlocks.length > 0) I16.failures.push(`${tag}: both unlocked and expired`);
      for (const e of ex) {
        if (ch.deadline === undefined) I16.failures.push(`${tag}: deadline unknown`);
        else if (e.time <= ch.deadline + LATE_GRACE)
          I16.failures.push(`${tag}: expired at ${e.time}, before deadline ${ch.deadline} + grace`);
        if (!e.matchTx) I16.failures.push(`${tag}: expiry transaction ${e.tx} not found`);
        else {
          if (!same(e.matchTx.to, callbackProxy))
            I16.failures.push(`${tag}: expiry sent to ${e.matchTx.to}, not the proxy`);
          if (e.matchTx.usdcTransfers.length > 0)
            I16.failures.push(`${tag}: ${e.matchTx.usdcTransfers.length} USDC transfers in the expiry`);
        }
      }
    }
    I13.checked++;
    if (ch.unlocks.length > 1) I13.failures.push(`${tag}: unlocked ${ch.unlocks.length} times`);
    const u = ch.unlocks[0];
    if (!u) continue;
    if (!ch.unlockTx) {
      I13.failures.push(`${tag}: unlock transaction ${u.tx} not found`);
      continue;
    }
    if (!same(ch.unlockTx.to, callbackProxy))
      I13.failures.push(`${tag}: unlock sent to ${ch.unlockTx.to}, not the proxy`);
    I14.checked++;
    const t = ch.unlockTx.usdcTransfers;
    if (t.length !== 1) I14.failures.push(`${tag}: ${t.length} USDC transfers in the unlock (expected exactly 1)`);
    for (const x of t) {
      if (!same(x.from, ch.sponsor)) I14.failures.push(`${tag}: grant moved from ${x.from}, not the sponsor`);
      if (!same(x.to, ch.payoutCause)) I14.failures.push(`${tag}: grant paid to ${x.to}, not the payout cause`);
      if (x.value !== ch.grant) I14.failures.push(`${tag}: moved ${x.value}, grant is ${ch.grant}`);
    }
    I15.checked++;
    if (u.raised < ch.goal) I15.failures.push(`${tag}: reported raised ${u.raised} < goal ${ch.goal}`);
    if (ch.recount === undefined) I15.failures.push(`${tag}: origin recount unavailable`);
    else {
      if (ch.recount < ch.goal) I15.failures.push(`${tag}: origin recount ${ch.recount} < goal ${ch.goal}`);
      const need = ch.minDonors ?? 1;
      if (ch.recountDonors !== undefined && ch.recountDonors < need)
        I15.failures.push(`${tag}: origin recount found ${ch.recountDonors} donors, the challenge needs ${need}`);
      // Cross-chain order is approximate, so the ceiling can fall on a different gift: allow one maxPerDonor of drift.
      const slack = ch.maxPerDonor ?? 0n;
      const gap = u.raised > ch.recount ? u.raised - ch.recount : ch.recount - u.raised;
      if (slack > 0n && gap > slack)
        I15.failures.push(
          `${tag}: reported raised ${u.raised} differs from the origin recount ${ch.recount} by ${gap}`,
        );
    }
  }
  return [I13, I14, I15, I16];
}
