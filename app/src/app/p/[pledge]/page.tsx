import type { Metadata } from "next";
import { PledgeCard } from "@/components/card/PledgeCard";

export const metadata: Metadata = { title: "Promise · Twofold" };

export default function PledgePage({ params }: { params: { pledge: string } }) {
  return (
    <main className="mx-auto flex w-full max-w-[920px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <PledgeCard address={params.pledge} />
    </main>
  );
}
