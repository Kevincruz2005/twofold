import type { Address, Hex } from "viem";
import { lasna, originById, ORIGINS } from "./chains";
import type { RulesView } from "./state";

const USDC = 1_000_000n;
const SECONDS_PER_DAY = 86_400;

/** "$25", "$2.5", "$0.01" from a 6-decimal amount. */
export function usd(amount: bigint): string {
  return `$${decimal(amount)}`;
}

/** "20 USDC" from a 6-decimal amount. */
export function usdc(amount: bigint): string {
  return `${decimal(amount)} USDC`;
}

function decimal(amount: bigint): string {
  const whole = amount / USDC;
  const frac = (amount % USDC).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

/** "2.00", "0.50", "12.345": a 6-decimal amount with at least two decimals, no unit. */
export function amountText(amount: bigint): string {
  const d = decimal(amount);
  const [w, f = ""] = d.split(".");
  return `${w}.${f.padEnd(2, "0")}`;
}

/** "1:1", "1.5:1", "3:1". */
export function ratio(bps: number): string {
  return `${(bps / 10_000).toString()}:1`;
}

/** "0xab12…cd34". */
export function short(h: Hex | Address): string {
  return `${h.slice(0, 6)}…${h.slice(-4)}`;
}

/** A uint256 origin tx hash (as reported by Reactive) as a 0x-prefixed 32-byte hex string. */
export function txHex(originTxHash: bigint): Hex {
  return `0x${originTxHash.toString(16).padStart(64, "0")}`;
}

export function originTxUrl(chainId: number, tx: Hex): string {
  const o = originById(chainId);
  return o ? `${o.explorer}/tx/${tx}` : "#";
}

export function baseTxUrl(tx: Hex): string {
  return `https://sepolia.basescan.org/tx/${tx}`;
}

export function baseAddressUrl(a: Address): string {
  return `https://sepolia.basescan.org/address/${a}`;
}

export function lasnaTxUrl(tx: Hex): string {
  return `${lasna.blockExplorers.default.url}/tx/${tx}`;
}

function period(seconds: number): string {
  if (seconds === 30 * SECONDS_PER_DAY) return "a month";
  if (seconds === 7 * SECONDS_PER_DAY) return "a week";
  if (seconds === SECONDS_PER_DAY) return "a day";
  if (seconds % SECONDS_PER_DAY === 0) return `every ${seconds / SECONDS_PER_DAY} days`;
  return `every ${seconds} seconds`;
}

function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function date(unix: number): string {
  return new Date(unix * 1000).toISOString().slice(0, 10);
}

/**
 * The pledge's rules in one sentence (TECH_SPEC §10), e.g.
 * "Matches 1:1, up to $25 per gift and $100 a month, from anyone, on Ethereum, Base and Unichain (testnets)."
 */
export function ruleSentence(r: RulesView): string {
  const limits = [`up to ${usd(r.perGiftCap)} per gift`];
  if (r.periodCap > 0n) limits.push(`${usd(r.periodCap)} ${period(r.periodLength)}`);
  if (r.totalCap > 0n) limits.push(`${usd(r.totalCap)} in total`);
  if (r.perDonorCap > 0n) limits.push(`${usd(r.perDonorCap)} per donor ${period(r.periodLength)}`);
  const chains = ORIGINS.filter((o) => r.chainIds.includes(o.chain.id)).map((o) => o.short);
  const until = r.endTime > 0 ? `, until ${date(r.endTime)}` : "";
  const who = r.circleOnly ? "from your circle" : "from anyone";
  return `Matches ${ratio(r.ratioBps)}, ${list(limits)}${until}, ${who}, on ${list(chains)} (testnets).`;
}
