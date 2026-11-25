"use client";

import Link from "next/link";
import { DataBadge } from "@/components/ui/DataBadge";
import { useFeed } from "@/hooks/useFeed";
import { amountText } from "@/lib/format";
import { receiptHref } from "@/lib/feed";

/** The latest five gifts with the match each triggered, each linking to its receipt (samples are tagged and inert). */
export function ProofReceipts() {
  const feed = useFeed(6);
  const rows = feed.events.filter((e) => e.kind !== "challenge").slice(0, 5);
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-line rounded-[24px] bg-white px-5 py-1 text-sm">
        {rows.map((e) => {
          const paid = e.matches.filter((m) => m.status === "matched").reduce((n, m) => n + m.paidMicro, 0n);
          const href = receiptHref(e);
          return (
            <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <span className="w-20 font-mono text-xs uppercase text-muted">{e.chainName}</span>
              <span className="tabular-nums text-ink">{amountText(e.amountMicro)} USDC</span>
              <span className="flex-1 tabular-nums text-sky-text">
                {paid > 0n ? `matched +${amountText(paid)}` : e.kind === "owed" ? "owed" : "not matched"}
                {e.latencyMs !== undefined && ` · ${(e.latencyMs / 1000).toFixed(1)} s`}
              </span>
              {href ? (
                <Link href={href} className="text-ink underline underline-offset-4">
                  receipt →
                </Link>
              ) : (
                <span className="rounded-chip border border-line px-2 py-0.5 text-xs text-muted">SAMPLE</span>
              )}
            </li>
          );
        })}
      </ul>
      <DataBadge kind={feed.badge} liveCount={feed.liveCount} total={feed.events.length} />
    </div>
  );
}
