import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/Tile";
import { ChallengeWizard } from "@/components/wizard/ChallengeWizard";

export const metadata: Metadata = { title: "Offer a challenge grant · Twofold" };

export default function NewChallenge() {
  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-8 px-[clamp(16px,4vw,64px)] py-12">
      <PageHeader kicker="Challenge grant" title="Offer a challenge grant">
        &quot;I&apos;ll give $X once donors raise $Y.&quot; Gifts on Ethereum, Base and Unichain Sepolia all count; the
        Reactive contract on Lasna keeps the total and pays your grant the moment the goal is reached.
      </PageHeader>
      <p className="rounded-btn bg-warn-bg p-3 text-sm text-warn">
        A challenge grant has no cap: one donor, or a cause recycling its own funds, can reach the goal and unlock the
        whole grant. Offer challenges to causes you trust. Matching keeps working when this site is closed. Testnet
        only, unaudited.
      </p>
      <ChallengeWizard />
    </main>
  );
}
