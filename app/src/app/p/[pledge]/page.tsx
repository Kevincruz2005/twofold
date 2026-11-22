import type { Metadata } from "next";
import { PledgeCard } from "@/components/card/PledgeCard";

export const metadata: Metadata = { title: "Pledge · Twofold" };

export default function PledgePage({ params }: { params: { pledge: string } }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <PledgeCard address={params.pledge} />
    </main>
  );
}
