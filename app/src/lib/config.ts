import { getAddress, isAddress, parseUnits, type Address } from "viem";
import { ORIGINS } from "./chains";
import { deployments } from "./deployments";
import type { RulesView } from "./state";

export const PERIOD_30_DAYS = 30 * 86_400;
export const MAX_METADATA_BYTES = 512;
export const RATIO_OPTIONS = [
  { bps: 10_000, label: "1:1" },
  { bps: 5_000, label: "0.5:1" },
  { bps: 15_000, label: "1.5:1" },
  { bps: 20_000, label: "2:1" },
  { bps: 30_000, label: "3:1" },
] as const;

/** The wizard's form. Amounts are decimal USD strings as typed; addresses are raw input. */
export interface PledgeForm {
  name: string;
  mode: "standing" | "campaign";
  /** Cause address per origin chain id (only enabled chains are used). */
  causeByChain: Record<number, string>;
  chains: Record<number, boolean>;
  /** Optional source link per chain, shown on the card. */
  sourceByChain: Record<number, string>;
  payoutCause: string;
  ratioBps: number;
  perGift: string;
  monthly: string;
  total: string;
  endDate: string; // YYYY-MM-DD, campaign only
  minGift: string;
  /** Per-donor cap per 30 days, across chains ("" = none). */
  perDonor: string;
  circleOnly: boolean;
  circle: string;
  approve: string;
  gasTankEth: string;
}

export const DEMO_FORM: PledgeForm = {
  name: "Open Lantern Fund (testnet)",
  mode: "standing",
  causeByChain: Object.fromEntries(ORIGINS.map((o) => [o.chain.id, "0xF2F02b510cB20E0F8B75A055669499C8D7e68A91"])),
  chains: Object.fromEntries(ORIGINS.map((o) => [o.chain.id, true])),
  sourceByChain: {},
  payoutCause: "0xF2F02b510cB20E0F8B75A055669499C8D7e68A91",
  ratioBps: 10_000,
  perGift: "5",
  monthly: "20",
  total: "",
  endDate: "",
  minGift: "1",
  perDonor: "",
  circleOnly: false,
  circle: "",
  approve: "60",
  gasTankEth: "0.005",
};

/** One-click rule presets for the most common promises; the sponsor can still edit every field after. */
export const PRESETS: { id: string; label: string; hint: string; apply: (f: PledgeForm) => PledgeForm }[] = [
  {
    id: "monthly",
    label: "Match up to $100 a month",
    hint: "1:1, $25 per gift, $100 a month, no end date.",
    apply: (f) => ({
      ...f,
      mode: "standing",
      ratioBps: 10_000,
      perGift: "25",
      monthly: "100",
      total: "",
      endDate: "",
      perDonor: "",
      circleOnly: false,
    }),
  },
  {
    id: "campaign",
    label: "Campaign: $500 until a date",
    hint: "1:1, $50 per gift, $500 in total, ends in 30 days.",
    apply: (f) => ({
      ...f,
      mode: "campaign",
      ratioBps: 10_000,
      perGift: "50",
      monthly: "",
      total: "500",
      endDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
      perDonor: "",
      circleOnly: false,
    }),
  },
  {
    id: "fair",
    label: "Fair share: $10 per donor",
    hint: "1:1, $10 per gift and per donor a month, $200 a month, so many donors share the match.",
    apply: (f) => ({
      ...f,
      mode: "standing",
      ratioBps: 10_000,
      perGift: "10",
      monthly: "200",
      total: "",
      endDate: "",
      perDonor: "10",
      circleOnly: false,
    }),
  },
  {
    id: "team",
    label: "Match my team's gifts",
    hint: "Employer match: 1:1 for addresses in your circle only, $50 per gift, $500 a month.",
    apply: (f) => ({
      ...f,
      mode: "standing",
      ratioBps: 10_000,
      perGift: "50",
      monthly: "500",
      total: "",
      endDate: "",
      perDonor: "",
      circleOnly: true,
    }),
  },
];

export const EMPTY_FORM: PledgeForm = {
  ...DEMO_FORM,
  name: "",
  causeByChain: {},
  payoutCause: "",
  approve: "",
};

export type Field = keyof PledgeForm | `cause.${number}`;
export type Errors = Partial<Record<Field, string>>;

/** A decimal USD string as 6-decimal USDC, or undefined if not a valid non-negative amount. */
export function toUsdc(v: string): bigint | undefined {
  const t = v.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(t)) return undefined;
  return parseUnits(t, 6);
}

/** End of the chosen day (UTC) as unix seconds, or 0 if empty / invalid. */
export function endTimeOf(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 0;
  const t = Date.parse(`${date}T23:59:59Z`);
  return Number.isFinite(t) ? Math.floor(t / 1000) : 0;
}

export function enabledChains(f: PledgeForm): number[] {
  return ORIGINS.map((o) => o.chain.id).filter((id) => f.chains[id]);
}

/** The metadata JSON stored on chain (display only, ≤ 512 bytes: factory code 9). */
export function metadataOf(f: PledgeForm): string {
  const sources = Object.fromEntries(
    enabledChains(f)
      .map((id) => [String(id), (f.sourceByChain[id] ?? "").trim()] as const)
      .filter(([, v]) => v),
  );
  return JSON.stringify(Object.keys(sources).length ? { name: f.name.trim(), sources } : { name: f.name.trim() });
}

export function circleOf(f: PledgeForm): Address[] {
  return f.circle
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => isAddress(s))
    .map((s) => getAddress(s));
}

/**
 * Validates the form with the factory's rules (TECH_SPEC §4.1). Errors carry the factory code so a failure here
 * matches what `createPledge` would revert with. `now` is unix seconds; `account` is the connected matcher.
 */
export function validate(f: PledgeForm, now: number, account?: Address): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = "Give the cause a name.";

  const payout = f.payoutCause.trim();
  if (!isAddress(payout)) e.payoutCause = "Enter the cause's address on Base Sepolia. (code 1)";
  else if (account && getAddress(payout) === getAddress(account))
    e.payoutCause = "The payout cause can't be your own address. (code 1)";

  if (!RATIO_OPTIONS.some((r) => r.bps === f.ratioBps) && (f.ratioBps < 1 || f.ratioBps > 30_000))
    e.ratioBps = "Ratio must be between 0.0001:1 and 3:1. (code 2)";

  const perGift = toUsdc(f.perGift);
  if (perGift === undefined || perGift === 0n) e.perGift = "Set a per-gift cap above $0. (code 3)";

  const monthly = f.monthly.trim() === "" ? 0n : toUsdc(f.monthly);
  if (monthly === undefined) e.monthly = "Enter an amount, or leave empty for no monthly cap.";

  if (f.perDonor.trim() !== "" && !toUsdc(f.perDonor))
    e.perDonor = "Enter an amount above $0, or leave empty for no per-donor cap.";
  const minGift = toUsdc(f.minGift);
  if (minGift === undefined || minGift < 10_000n)
    e.minGift = "The smallest gift to match must be at least $0.01. (code 5)";

  const total = f.total.trim() === "" ? 0n : toUsdc(f.total);
  if (total === undefined) e.total = "Enter an amount, or leave empty for no lifetime cap.";

  if (f.mode === "campaign") {
    if (!total) e.total = "A campaign needs a total cap.";
    const end = endTimeOf(f.endDate);
    if (!end) e.endDate = "A campaign needs an end date.";
    else if (end <= now) e.endDate = "The end date must be in the future. (code 7)";
  }

  const chains = enabledChains(f);
  if (chains.length === 0) e.chains = "Watch at least one chain. (code 6)";
  for (const id of chains) {
    const c = (f.causeByChain[id] ?? "").trim();
    if (!isAddress(c)) e[`cause.${id}`] = "Enter the cause's address on this chain. (code 6)";
    else if (account && getAddress(c) === getAddress(account)) e[`cause.${id}`] = "That's your own address. (code 6)";
    if (!deployments.usdc[id]) e[`cause.${id}`] = "No official USDC is registered for this chain.";
  }

  if (new TextEncoder().encode(metadataOf(f)).length > MAX_METADATA_BYTES)
    e.name = "Name and source links are too long (512 bytes max). (code 9)";

  if (f.circleOnly && circleOf(f).length === 0) e.circle = "Add at least one donor address to the circle.";
  if (f.circleOnly && circleOf(f).length > 20)
    e.circle = "Add at most 20 donors now; add more later from your dashboard.";

  const approve = toUsdc(f.approve);
  if (approve === undefined || approve === 0n) e.approve = "Choose how much USDC the pledge may spend.";
  if (!/^\d+(\.\d{1,18})?$/.test(f.gasTankEth.trim())) e.gasTankEth = "Enter the gas tank in ETH, e.g. 0.002.";
  return e;
}

/** Errors that belong to one wizard step. */
export const STEP_FIELDS: Record<"cause" | "rules" | "chains" | "confirm", (field: string) => boolean> = {
  cause: (k) => k === "name" || k === "payoutCause",
  rules: (k) => ["ratioBps", "perGift", "monthly", "total", "endDate", "minGift", "perDonor", "circle"].includes(k),
  chains: (k) => k === "chains" || k.startsWith("cause."),
  confirm: (k) => k === "approve" || k === "gasTankEth",
};

/** The on-chain struct for `TwofoldFactory.createPledge`. Call only after `validate` returns no errors. */
export function toPledgeConfig(f: PledgeForm) {
  const monthly = f.monthly.trim() === "" ? 0n : (toUsdc(f.monthly) ?? 0n);
  const perDonor = capOf(f.perDonor);
  return {
    payoutCause: getAddress(f.payoutCause.trim()),
    ratioBps: f.ratioBps,
    perGiftCap: toUsdc(f.perGift) ?? 0n,
    periodCap: monthly,
    // a per-donor cap is per period too, so it also needs the 30-day period (contract code 11)
    periodLength: monthly > 0n || perDonor > 0n ? PERIOD_30_DAYS : 0,
    totalCap: f.total.trim() === "" ? 0n : (toUsdc(f.total) ?? 0n),
    endTime: BigInt(f.mode === "campaign" ? endTimeOf(f.endDate) : 0),
    minGift: toUsdc(f.minGift) ?? 0n,
    circleOnly: f.circleOnly,
    perDonorCap: perDonor,
    watch: enabledChains(f).map((id) => ({
      chainId: BigInt(id),
      token: deployments.usdc[id] as Address,
      cause: getAddress((f.causeByChain[id] ?? "").trim()),
    })),
    metadataURI: metadataOf(f),
  };
}

/** The rules view of a form, for the live rule sentence. */
export function rulesOfForm(f: PledgeForm): RulesView {
  const monthly = f.monthly.trim() === "" ? 0n : (toUsdc(f.monthly) ?? 0n);
  return {
    ratioBps: f.ratioBps,
    perGiftCap: toUsdc(f.perGift) ?? 0n,
    periodCap: monthly,
    periodLength: PERIOD_30_DAYS,
    totalCap: f.total.trim() === "" ? 0n : (toUsdc(f.total) ?? 0n),
    endTime: f.mode === "campaign" ? endTimeOf(f.endDate) : 0,
    minGift: toUsdc(f.minGift) ?? 0n,
    circleOnly: f.circleOnly,
    perDonorCap: capOf(f.perDonor),
    chainIds: enabledChains(f),
  };
}

/** Default allowance: the lifetime cap for campaigns, three months of the monthly cap for standing pledges. */
export function defaultApproval(f: PledgeForm): string {
  if (f.mode === "campaign" && f.total.trim()) return f.total.trim();
  const m = toUsdc(f.monthly);
  if (m && m > 0n) return (Number(m * 3n) / 1e6).toString();
  const g = toUsdc(f.perGift);
  return g ? (Number(g * 10n) / 1e6).toString() : "";
}

/** Editable rules of an existing pledge, as form strings. */
export interface EditForm {
  ratioBps: number;
  perGift: string;
  monthly: string;
  total: string;
  endDate: string;
  minGift: string;
  perDonor: string;
  circleOnly: boolean;
}

/** An optional cap field: empty or invalid means none (0). */
function capOf(v: string): bigint {
  return v.trim() === "" ? 0n : (toUsdc(v) ?? 0n);
}

function usdString(v: bigint): string {
  return (Number(v) / 1e6).toString();
}

/** The edit form for a pledge's current rules. */
export function editFormOf(r: RulesView): EditForm {
  return {
    ratioBps: r.ratioBps,
    perGift: usdString(r.perGiftCap),
    monthly: r.periodCap > 0n ? usdString(r.periodCap) : "",
    total: r.totalCap > 0n ? usdString(r.totalCap) : "",
    endDate: r.endTime > 0 ? new Date(r.endTime * 1000).toISOString().slice(0, 10) : "",
    minGift: usdString(r.minGift),
    perDonor: r.perDonorCap > 0n ? usdString(r.perDonorCap) : "",
    circleOnly: r.circleOnly,
  };
}

/** Validates an edit like `TwofoldPledge.updateConfig` (codes 2-5, 7, 9, 10). */
export function validateEdit(e: EditForm, now: number, totalSpent: bigint): Partial<Record<keyof EditForm, string>> {
  const out: Partial<Record<keyof EditForm, string>> = {};
  if (e.ratioBps < 1 || e.ratioBps > 30_000) out.ratioBps = "Ratio must be at most 3:1. (code 2)";
  const g = toUsdc(e.perGift);
  if (!g) out.perGift = "Set a per-gift cap above $0. (code 3)";
  if (e.monthly.trim() !== "" && toUsdc(e.monthly) === undefined) out.monthly = "Enter an amount or leave empty.";
  const m = toUsdc(e.minGift);
  if (m === undefined || m < 10_000n) out.minGift = "At least $0.01. (code 5)";
  if (e.total.trim() !== "") {
    const t = toUsdc(e.total);
    if (t === undefined) out.total = "Enter an amount or leave empty.";
    else if (t <= totalSpent) out.total = "The total cap must be above what is already matched. (code 10)";
  }
  if (e.endDate && endTimeOf(e.endDate) <= now) out.endDate = "The end date must be in the future. (code 7)";
  if (e.perDonor.trim() !== "" && !toUsdc(e.perDonor)) out.perDonor = "Enter an amount above $0 or leave empty.";
  return out;
}

/** The full struct for `updateConfig`: watch list, payout cause and metadata unchanged (ADR-011). */
export function toUpdatedConfig(
  p: { payoutCause: Address; metadataURI: string; watch: { chainId: number; token: Address; cause: Address }[] },
  e: EditForm,
) {
  const monthly = e.monthly.trim() === "" ? 0n : (toUsdc(e.monthly) ?? 0n);
  const perDonor = capOf(e.perDonor);
  return {
    payoutCause: p.payoutCause,
    ratioBps: e.ratioBps,
    perGiftCap: toUsdc(e.perGift) ?? 0n,
    periodCap: monthly,
    periodLength: monthly > 0n || perDonor > 0n ? PERIOD_30_DAYS : 0,
    totalCap: e.total.trim() === "" ? 0n : (toUsdc(e.total) ?? 0n),
    endTime: BigInt(endTimeOf(e.endDate)),
    minGift: toUsdc(e.minGift) ?? 0n,
    circleOnly: e.circleOnly,
    perDonorCap: perDonor,
    watch: p.watch.map((w) => ({ chainId: BigInt(w.chainId), token: w.token, cause: w.cause })),
    metadataURI: p.metadataURI,
  };
}

/** Splits a circle editor's text into additions and removals against the current members (≤ 20 per call). */
export function circleDiff(current: Address[], text: string): { add: Address[]; remove: Address[] } {
  const want = new Set(circleOf({ circle: text } as PledgeForm).map((a) => a.toLowerCase()));
  const have = new Set(current.map((a) => a.toLowerCase()));
  return {
    add: [...want].filter((a) => !have.has(a)).map((a) => getAddress(a)),
    remove: [...have].filter((a) => !want.has(a)).map((a) => getAddress(a)),
  };
}
