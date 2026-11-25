/** Numbers read out of deployments/verification-report.md (written by `pnpm verify`). Pure; undefined when not found. */
export interface ReportStats {
  matches?: number;
  medianSeconds?: number;
  /** Distinct invariants listed, and how many of them have no failing row. */
  total: number;
  passing: number;
}

export function reportStats(report: string): ReportStats {
  const num = (m: RegExpMatchArray | null) => (m ? Number(m[1]) : undefined);
  const ids = new Map<string, boolean>();
  for (const line of report.split("\n")) {
    const m = line.match(/^\| (I-\d+) \|.*\| (pass|\*\*\d+ failed\*\*) \|$/);
    if (m) ids.set(m[1]!, (ids.get(m[1]!) ?? true) && m[2] === "pass");
  }
  return {
    matches: num(report.match(/(\d+) matches/)),
    medianSeconds: num(report.match(/Median gift → match latency[^*]*\*\*(\d+(?:\.\d+)?) s\*\*/)),
    total: ids.size,
    passing: [...ids.values()].filter(Boolean).length,
  };
}
