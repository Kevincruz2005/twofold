import type { Metadata } from "next";
import { ChallengeCard } from "@/components/challenge/ChallengeCard";

export const metadata: Metadata = { title: "Challenge grant · Twofold" };

export default function ChallengePage({ params }: { params: { address: string } }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <ChallengeCard address={params.address} />
    </main>
  );
}
