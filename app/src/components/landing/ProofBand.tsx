import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { reportStats } from "@/lib/reportStats";
import { Band, SectionHeading } from "@/components/ui/Tile";
import { CodeBox } from "./CodeBox";
import { CountUp } from "./CountUp";
import { ProofReceipts } from "./ProofReceipts";
import { Unfold } from "@/components/motion/Unfold";

/** The committed report, read when the page is built (the daily CI report refreshes it). */
function report(): string {
  const p = join(process.cwd(), "..", "deployments", "verification-report.md");
  return existsSync(p) ? readFileSync(p, "utf8") : "";
}

function Stat({ value, label, suffix, twin }: { value?: number; label: string; suffix?: string; twin?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-sans text-[clamp(44px,5vw,72px)] font-light leading-none tracking-[-0.05em] text-ink">
        {value === undefined ? "—" : <CountUp value={value} twin={twin} />}
        {value !== undefined && suffix && (
          <span className="ml-1 text-[0.4em] tracking-normal text-muted">{suffix}</span>
        )}
      </p>
      <p className="text-sm text-body">{label}</p>
    </div>
  );
}

/** "Don't trust it. Check it.": numbers from the verification report, the latest receipts and the one command. */
export function ProofBand() {
  const s = reportStats(report());
  return (
    <Band tone="stone" labelledBy="proof-h">
      <Unfold className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div data-reveal className="flex flex-col gap-8">
          <SectionHeading kicker="Proof" id="proof-h">
            Don&apos;t trust it. Check it.
          </SectionHeading>
          <div className="grid grid-cols-3 gap-4">
            <Stat value={s.matches} twin label="matches re-checked on chain" />
            <Stat value={s.medianSeconds} suffix="s" label="median gift to match" />
            <Stat
              value={s.total ? s.passing : undefined}
              suffix={s.total ? `/ ${s.total}` : undefined}
              label="invariants passing"
            />
          </div>
          <CodeBox
            command="pnpm verify"
            note="Rebuilds every promise and challenge from public RPCs and checks each invariant."
          />
        </div>
        <div data-reveal>
          <ProofReceipts />
        </div>
      </Unfold>
    </Band>
  );
}
