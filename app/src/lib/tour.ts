import raw from "../../../deployments/testnet.json";

/** One on-chain step of a recorded run, with the chain it happened on. */
export interface TourStep {
  what: string;
  chain: "lasna" | "baseSepolia" | "sepolia" | "unichainSepolia";
  tx: string;
}

export interface TourChapter {
  id: string;
  title: string;
  claim: string;
  why: string;
  steps: TourStep[];
  result?: string;
}

const CHAIN_LABEL: Record<string, string> = {
  sepolia: "Ethereum Sepolia",
  baseSepolia: "Base Sepolia",
  unichainSepolia: "Unichain Sepolia",
};

const EXPLORER: Record<TourStep["chain"], string> = {
  lasna: "https://lasna.reactscan.net/tx/",
  baseSepolia: "https://sepolia.basescan.org/tx/",
  sepolia: "https://sepolia.etherscan.io/tx/",
  unichainSepolia: "https://unichain-sepolia.blockscout.com/tx/",
};

export const explorerTx = (s: TourStep) => `${EXPLORER[s.chain]}${s.tx}`;
export const chainName = (c: TourStep["chain"]) => (c === "lasna" ? "Reactive Lasna" : (CHAIN_LABEL[c] ?? c));

interface RecordedRun {
  label: string;
  gift?: { chain: string; tx: string; amountUsdc?: string };
  gifts?: { chain: string; tx: string; amountUsdc?: string }[];
  reactive?: { tx: string };
  callbacks?: { pledge: string; tx: string; event: string; matchUsdc?: string }[];
  steps?: { what: string; chain: string; tx: string }[];
  observed?: { result?: string };
  latencySeconds?: number;
}

const runs = (raw as { runs: RecordedRun[] }).runs;
const byLabel = (l: string) => runs.find((r) => r.label === l);
const SPONSOR_A = "0x409ba1fa9f1e082d43fa327367fec499f98ab64f";

/** Steps of a run recorded by record-run.ts: gift → Lasna → every callback. */
function twinSteps(r: RecordedRun): TourStep[] {
  const steps: TourStep[] = [];
  if (r.gift)
    steps.push({
      what: `a donor gives ${r.gift.amountUsdc ?? ""} USDC to the cause`,
      chain: r.gift.chain as TourStep["chain"],
      tx: r.gift.tx,
    });
  if (r.reactive)
    steps.push({
      what: "Lasna sees the Transfer and requests one callback per sponsor",
      chain: "lasna",
      tx: r.reactive.tx,
    });
  for (const c of r.callbacks ?? [])
    steps.push({
      what:
        c.event === "Matched"
          ? `sponsor ${c.pledge.toLowerCase() === SPONSOR_A ? "A (1:1)" : "B (0.5:1, $4 per donor)"} pays ${c.matchUsdc} USDC`
          : `sponsor ${c.pledge.toLowerCase() === SPONSOR_A ? "A" : "B"} skips it (${c.event})`,
      chain: "baseSepolia",
      tx: c.tx,
    });
  return steps;
}

const stored = (r: RecordedRun | undefined): TourStep[] =>
  (r?.steps ?? []).map((s) => ({ what: s.what, chain: s.chain as TourStep["chain"], tx: s.tx }));

/** The judge tour: each claim, the run that proves it, every transaction in order. Static, from testnet.json. */
export function tourChapters(): TourChapter[] {
  const out: TourChapter[] = [];
  const two = ["two-sponsors-unichain", "two-sponsors-sepolia", "two-sponsors-base"].map(byLabel);
  if (two.every(Boolean))
    out.push({
      id: "two-sponsors",
      title: "One gift, two independent sponsors, on every chain",
      claim: "A gift on any watched chain is matched by every sponsor of that cause, each by their own rules.",
      why: "Lasna watches the cause on Ethereum, Base and Unichain Sepolia with no bot or indexer; each sponsor's pledge on Base re-checks its rules and pays from the sponsor's own wallet.",
      steps: two.flatMap((r) => twinSteps(r!)),
      result: `Latency gift → match: ${two.map((r) => `${r!.latencySeconds} s`).join(", ")}.`,
    });
  const cap = byLabel("per-donor-cap-clips");
  const refill = byLabel("wallet-refill-pays-owed-gift");
  if (refill)
    out.push({
      id: "refill",
      title: "The wallet runs dry, then a plain transfer pays what was promised",
      claim:
        "A gift the sponsor couldn't fund is owed, not lost, and is paid by itself when USDC arrives in the wallet.",
      why: "No single chain knows a promise is pending and a wallet was refilled at the same time. Lasna holds the gift and watches the sponsor's wallet, so the payment needs no button and no keeper.",
      steps: stored(refill),
      result: refill.observed?.result,
    });
  const reapprove = byLabel("reapproval-pays-owed-gift");
  if (reapprove)
    out.push({
      id: "reapprove",
      title: "The allowance runs out, then a re-approval pays it",
      claim: "Re-approving is the only thing the sponsor does; the owed gift goes out by itself.",
      why: "Lasna follows the sponsor's USDC Approval to the pledge and re-sends every gift it held.",
      steps: stored(reapprove),
      result: reapprove.observed?.result,
    });
  const gas = byLabel("low-gas-holds-then-top-up-releases");
  if (gas)
    out.push({
      id: "gas",
      title: "The gas tank runs low: gifts wait on Lasna instead of being lost",
      claim: "A pledge warns before its gas runs out; new gifts are held and released after a top-up.",
      why: "A callback into an empty tank leaves the pledge in debt and the gift is dropped. Holding it on Lasna until TankToppedUp closes that gap.",
      steps: stored(gas),
      result: gas.observed?.result,
    });
  const ch = byLabel("challenge-unlocked-across-three-chains");
  if (ch)
    out.push({
      id: "challenge",
      title: "A challenge grant unlocked by gifts on three chains",
      claim: "“I give $3 once donors raise $3 on any chain”, paid once, the moment the goal is reached.",
      why: "Only Lasna sees gifts on every chain, so the running total lives there; the challenge on Base re-checks the goal and pays once. pnpm verify recounts the gifts from the origin chains independently.",
      steps: [
        ...(ch.gifts ?? []).map((g) => ({
          what: `a donor gives ${g.amountUsdc} USDC on ${CHAIN_LABEL[g.chain]}`,
          chain: g.chain as TourStep["chain"],
          tx: g.tx,
        })),
        ...stored(ch),
      ],
      result: ch.observed?.result,
    });
  const single = byLabel("single-wallet-raise-does-not-unlock");
  if (single)
    out.push({
      id: "single-wallet",
      title: "One wallet can't fake a raise",
      claim:
        "A challenge can ask for several donors and cap what one wallet counts, so one rich wallet can't unlock it alone.",
      why: "Lasna keeps the running total and the donor list: it counts at most the per-donor ceiling from each wallet and the grant needs the minimum number of distinct donors, so a single 3 USDC gift counted only 1 USDC and nothing was requested. The challenge on Base re-checks the same rules before paying.",
      steps: [...stored(single)],
      result: single.observed?.result,
    });
  const circle = byLabel("circle-challenge-ignores-outsiders");
  if (circle)
    out.push({
      id: "circle",
      title: "Only the listed donors can unlock a circle challenge",
      claim:
        "A circle challenge counts only gifts from the donors its sponsor listed; anyone else can give, but it counts for nothing.",
      why: "Lasna checks the donor against the circle before it counts a gift, so an outsider's gift leaves no ChallengeProgress at all; the challenge on Base re-checks the circle before it pays.",
      steps: stored(circle),
      result: circle.observed?.result,
    });
  const cron = byLabel("cron-expires-missed-challenge");
  if (cron)
    out.push({
      id: "cron",
      title: "A missed deadline expires by itself",
      claim: "A challenge that misses its goal closes on time and refunds its gas tank, with nobody calling anything.",
      why: "Contracts can't wake themselves up. While a challenge is live, the challenge RC subscribes to Lasna's Cron stream; a tick past the deadline requests expire(), and with no challenge left live it unsubscribes, so idle ticks cost nothing.",
      steps: stored(cron),
      result: cron.observed?.result,
    });
  if (cap)
    out.push({
      id: "donor-cap",
      title: "A per-donor cap, counted across chains",
      claim: "Sponsor B matches at most $4 per donor a month, wherever the donor gives.",
      why: "Every match settles on Base, so the pledge counts each donor's matches; Lasna mirrors it so no callback is wasted once a donor is at the cap.",
      steps: twinSteps(cap),
    });
  return out;
}
