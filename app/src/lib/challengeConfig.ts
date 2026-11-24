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
}

export const DEMO_CHALLENGE: ChallengeForm = {
  name: "Harbor Seed Collective (testnet)",
  cause: "0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985",
  goal: "10",
  grant: "10",
  deadline: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
  minGift: "1",
  gasTankEth: "0.002",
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
  return e;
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
    watch: ORIGINS.map((o) => ({ chainId: BigInt(o.chain.id), token: deployments.usdc[o.chain.id] as Address, cause })),
    metadataURI: JSON.stringify({ name: f.name.trim(), fictional: true }),
  };
}
