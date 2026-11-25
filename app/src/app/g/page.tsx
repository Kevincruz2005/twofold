import type { Metadata } from "next";
import { Lookup } from "@/components/receipt/Lookup";

export const metadata: Metadata = { title: "Was my gift matched? · Twofold" };

export default function LookupPage() {
  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">Was my gift matched?</h1>
      <p className="text-body">
        Paste the transaction of a USDC gift on any watched chain to follow it to every match, or paste your address to
        see all your gifts and their matches.
      </p>
      <Lookup />
    </main>
  );
}
