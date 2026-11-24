import type { Metadata } from "next";
import { ChallengeWizard } from "@/components/wizard/ChallengeWizard";

export const metadata: Metadata = { title: "New challenge grant · Twofold" };

export default function NewChallenge() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold">Offer a challenge grant</h1>
      <p className="text-neutral-700">
        &quot;I&apos;ll give $X once donors raise $Y.&quot; Gifts on Ethereum, Base and Unichain Sepolia all count; the
        Reactive contract on Lasna keeps the total and pays your grant the moment the goal is reached.
      </p>
      <ChallengeWizard />
    </main>
  );
}
