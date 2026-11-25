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
        Gifts are public, so anyone can send them. Donor rules defend against a single wallet: each donor counts only up
        to a limit and several different donors must give. Many wallets could still unlock an open challenge, so for the
        strongest protection list the addresses that may unlock it. Offer challenges to causes you trust. Testnet only.
      </p>
      <ChallengeWizard />
    </main>
  );
}
