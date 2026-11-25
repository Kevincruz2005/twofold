import { getAddress, isAddress, type Address } from "viem";
import { ORIGINS } from "./chains";
import { endTimeOf, toUsdc } from "./config";
import { deployments } from "./deployments";

/** The challenge form, as strings the inputs edit. */
export interface ChallengeForm {
  name: string;
  /** The cause's address; used on every watched chain and as the Base Sepolia payout. */
  cause: string;
  goal: string;
  grant: string;
  deadline: string; // YYYY-MM-DD (UTC end of day)
  minGift: string;
  gasTankEth: string;
  /** Each donor counts toward the goal up to this many USD ('' = no ceiling). */
  maxPerDonor: string;
  /** Distinct donors needed before the grant unlocks (a whole number >= 1). */
  minDonors: string;
  /** 'open': anyone counts (up to the ceiling). 'circle': only the listed addresses count. */
  donorRule: "open" | "circle";
  /** Circle members, one per line or comma-separated. */
  circle: string;
}

/** The most circle members the factory accepts (TwofoldConfig.MAX_CIRCLE). */
export const MAX_CIRCLE = 20;
/** Creation gas budget on Lasna: 96 per watch target + 23 per member must stay within 620 (TwofoldConfig). */
const COST_TARGET = 96;
const COST_MEMBER = 23;
const COST_LIMIT = 620;

/** A starting ceiling per donor: a third of the goal, rounded up to whole dollars, so three donors can finish it. */
export function defaultCap(goal: string): string {
  const g = Number(goal);
  return Number.isFinite(g) && g > 0 ? String(Math.ceil(g / 3)) : "";
}

/** Parses the circle textarea into trimmed non-empty entries (not yet validated as addresses). */
export function parseCircle(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const DEMO_CHALLENGE: ChallengeForm = {
  name: "Harbor Seed Collective (testnet)",
  cause: "0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985",
  goal: "10",
  grant: "10",
  deadline: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
  minGift: "1",
  gasTankEth: "0.002",
  maxPerDonor: "4",
  minDonors: "3",
  donorRule: "open",
  circle: "",
};

export type ChallengeErrors = Partial<Record<keyof ChallengeForm, string>>;

/** Mirrors TwofoldChallengeFactory._validate (codes 1, 2, 5, 7, 9) so the wallet never sees a revert. */
export function validateChallenge(f: ChallengeForm, now: number, account?: Address): ChallengeErrors {
  const e: ChallengeErrors = {};
  if (!f.name.trim()) e.name = "Name the cause.";
  if (!isAddress(f.cause.trim())) e.cause = "Enter the cause's address (0x…).";
  else if (account && getAddress(f.cause.trim()) === getAddress(account))
    e.cause = "The cause can't be your own address. (code 1)";
  if (!toUsdc(f.goal)) e.goal = "Set a goal above $0. (code 2)";
  if (!toUsdc(f.grant)) e.grant = "Set a grant above $0. (code 2)";
  const m = toUsdc(f.minGift);
  if (m === undefined || m < 10_000n) e.minGift = "At least $0.01. (code 5)";
  if (!f.deadline || endTimeOf(f.deadline) <= now) e.deadline = "Pick a date in the future. (code 7)";
  const t = Number(f.gasTankEth);
  if (!Number.isFinite(t) || t <= 0) e.gasTankEth = "Add a small gas tank, e.g. 0.002 ETH.";
  donorErrors(f, e, account);
  return e;
}

/** Mirrors codes 12-17: the per-donor ceiling, the distinct-donor floor and the circle. */
function donorErrors(f: ChallengeForm, e: ChallengeErrors, account?: Address) {
  const goal = toUsdc(f.goal);
  const minGift = toUsdc(f.minGift);
  const cap = f.maxPerDonor.trim() === "" ? 0n : toUsdc(f.maxPerDonor);
  if (cap === undefined) e.maxPerDonor = "Enter a dollar amount, or leave it empty for no limit. (code 12)";
  else if (cap !== 0n && minGift !== undefined && cap < minGift)
    e.maxPerDonor = "A donor's limit can't be below the smallest gift that counts. (code 12)";
  else if (cap !== 0n && goal !== undefined && cap > goal)
    e.maxPerDonor = "A donor's limit can't be above the goal. (code 12)";
  const minDonors = Number(f.minDonors);
  if (!Number.isInteger(minDonors) || minDonors < 1) e.minDonors = "At least 1 donor is needed. (code 13)";
  if (f.donorRule === "open") return;
  const list = parseCircle(f.circle);
  const bad = list.find((a) => !isAddress(a));
  if (list.length === 0) {
    e.circle = "Add the addresses that may unlock the grant, one per line. (code 14)";
    return;
  }
  if (bad) {
    e.circle = `"${bad}" is not an address (0x…). (code 15)`;
    return;
  }
  const members = list.map((a) => getAddress(a));
  const causes = isAddress(f.cause.trim()) ? [getAddress(f.cause.trim())] : [];
  if (members.length > MAX_CIRCLE) e.circle = `At most ${MAX_CIRCLE} addresses. (code 14)`;
  else if (members.length < minDonors || !Number.isInteger(minDonors))
    e.circle = "The list needs at least as many addresses as the donors you require. (code 14)";
  else if (COST_TARGET * ORIGINS.length + COST_MEMBER * members.length > COST_LIMIT)
    e.circle = `With ${ORIGINS.length} chains watched, a list can hold at most ${Math.floor((COST_LIMIT - COST_TARGET * ORIGINS.length) / COST_MEMBER)} addresses. (code 14)`;
  else if (new Set(members).size !== members.length) e.circle = "Each address can appear only once. (code 15)";
  else if (members.some((m) => causes.includes(m)))
    e.circle = "The cause can't be on the list; it could give its own money back. (code 15)";
  else if (account && members.includes(getAddress(account))) e.circle = "You can't be on the list. (code 15)";
  else if (cap !== undefined && cap !== 0n && goal !== undefined && BigInt(members.length) * cap < goal)
    e.circle = "These addresses can never add up to the goal with that limit per donor. (code 17)";
}

/** The on-chain struct for `TwofoldChallengeFactory.createChallenge`. Call only after validation passes. */
export function toChallengeConfig(f: ChallengeForm) {
  const cause = getAddress(f.cause.trim());
  return {
    payoutCause: cause,
    goal: toUsdc(f.goal) ?? 0n,
    grant: toUsdc(f.grant) ?? 0n,
    deadline: BigInt(endTimeOf(f.deadline)),
    minGift: toUsdc(f.minGift) ?? 0n,
    maxPerDonor: f.maxPerDonor.trim() === "" ? 0n : (toUsdc(f.maxPerDonor) ?? 0n),
    minDonors: Number(f.minDonors),
    circleOnly: f.donorRule === "circle",
    circle: f.donorRule === "circle" ? parseCircle(f.circle).map((a) => getAddress(a)) : [],
    watch: ORIGINS.map((o) => ({ chainId: BigInt(o.chain.id), token: deployments.usdc[o.chain.id] as Address, cause })),
    metadataURI: JSON.stringify({ name: f.name.trim(), fictional: true }),
  };
}
