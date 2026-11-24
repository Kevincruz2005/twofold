/** One soak round as soak.ts writes it (deployments/soak.jsonl). */
export interface SoakRound {
  round: number;
  started: string;
  results: {
    chain: string;
    dust: boolean;
    gift?: string;
    callback?: string | null;
    event?: string | null;
    latencySeconds?: number | null;
    ok?: boolean;
    error?: string;
  }[];
  health: { rcReservesReact: string; pledgeTankEth: string; matchCount: number };
  failed: number;
}

export interface SoakSummary {
  rounds: number;
  first?: string;
  last?: string;
  gifts: number;
  matched: number;
  dust: number;
  dustIgnored: number;
  byChain: { chain: string; gifts: number; matched: number; p50?: number; p95?: number }[];
  failures: { round: number; started: string; chain: string; dust: boolean; detail: string; gift?: string }[];
}

export function parseSoak(jsonl: string): SoakRound[] {
  return jsonl
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as SoakRound);
}

function pct(xs: number[], p: number): number | undefined {
  if (xs.length === 0) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

/** Totals, per-chain p50/p95 latency and every gift that was not as expected. Pure. */
export function summarize(rounds: SoakRound[]): SoakSummary {
  const all = rounds.flatMap((r) => r.results.map((x) => ({ r, x })));
  const gifts = all.filter(({ x }) => !x.dust);
  const dust = all.filter(({ x }) => x.dust);
  const byChain = ["unichainSepolia", "sepolia", "baseSepolia"].map((chain) => {
    const g = gifts.filter(({ x }) => x.chain === chain);
    const lat = g.flatMap(({ x }) => (x.ok && typeof x.latencySeconds === "number" ? [x.latencySeconds] : []));
    return { chain, gifts: g.length, matched: g.filter(({ x }) => x.ok).length, p50: pct(lat, 50), p95: pct(lat, 95) };
  });
  return {
    rounds: rounds.length,
    first: rounds[0]?.started,
    last: rounds[rounds.length - 1]?.started,
    gifts: gifts.length,
    matched: gifts.filter(({ x }) => x.ok).length,
    dust: dust.length,
    dustIgnored: dust.filter(({ x }) => x.ok).length,
    byChain,
    failures: all
      .filter(({ x }) => !x.ok)
      .map(({ r, x }) => ({
        round: r.round,
        started: r.started,
        chain: x.chain,
        dust: x.dust,
        detail: x.error ?? x.event ?? "no callback",
        gift: x.gift,
      })),
  };
}
