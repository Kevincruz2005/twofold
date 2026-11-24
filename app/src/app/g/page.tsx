import type { Metadata } from "next";
import { Lookup } from "@/components/receipt/Lookup";

export const metadata: Metadata = { title: "Was my gift matched? · Twofold" };

export default function LookupPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold">Was my gift matched?</h1>
      <p className="text-neutral-700">
        Paste the transaction of a USDC gift on any watched chain to follow it to every match, or paste your address to
        see all your gifts and their matches.
      </p>
      <Lookup />
    </main>
  );
}
