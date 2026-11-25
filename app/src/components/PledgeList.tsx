"use client";

import { Loader } from "@/components/ui/Loader";
import Link from "next/link";
import { useTwofold } from "@/hooks/useTwofold";
import { ruleSentence, short, usdc } from "@/lib/format";
import { statusChip } from "@/lib/status";
import { StatusChip } from "./StatusChip";

export function PledgeList() {
  const { pledges, fetchedAt, isLoading, error } = useTwofold();
  if (error) return <p role="alert">Couldn&apos;t read promises from the chain: {String(error)}</p>;
  if (isLoading) return <Loader>Reading promises from Base Sepolia…</Loader>;
  if (pledges.length === 0) return <p>No promises yet.</p>;
  const now = fetchedAt ?? Math.floor(Date.now() / 1000);
  return (
    <ul className="flex flex-col gap-3">
      {pledges.map((p) => (
        <li key={p.address} className="rounded-[24px] border border-line bg-white p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link href={`/p/${p.address}`} className="font-medium underline-offset-4 hover:underline">
              {p.name}
            </Link>
            <StatusChip status={statusChip(p, now)} />
          </div>
          <p className="mt-1 text-sm text-body">{ruleSentence(p.rules)}</p>
          <p className="mt-1 text-xs text-muted">
            {p.matchCount} {p.matchCount === 1 ? "match" : "matches"} · {usdc(p.totalSpent)} matched · contract{" "}
            {short(p.address)}
          </p>
        </li>
      ))}
    </ul>
  );
}
