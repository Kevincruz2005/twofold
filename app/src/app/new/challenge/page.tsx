import type { Metadata } from "next";
import { ChallengeWizard } from "@/components/wizard/ChallengeWizard";

export const metadata: Metadata = { title: "New challenge grant · Twofold" };

export default function NewChallenge() {
  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">Offer a challenge grant</h1>
      <p className="text-body">
        &quot;I&apos;ll give $X once donors raise $Y.&quot; Gifts on Ethereum, Base and Unichain Sepolia all count; the
        Reactive contract on Lasna keeps the total and pays your grant the moment the goal is reached.
      </p>
      <ChallengeWizard />
    </main>
  );
}
