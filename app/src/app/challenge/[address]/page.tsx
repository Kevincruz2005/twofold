import type { Metadata } from "next";
import { ChallengeCard } from "@/components/challenge/ChallengeCard";

export const metadata: Metadata = { title: "Challenge grant · Twofold" };

export default function ChallengePage({ params }: { params: { address: string } }) {
  return (
    <main className="mx-auto flex w-full max-w-[920px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <ChallengeCard address={params.address} />
    </main>
  );
}
