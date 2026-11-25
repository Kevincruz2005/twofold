import type { Metadata } from "next";
import { CreateWizard } from "@/components/wizard/CreateWizard";
import { PageHeader } from "@/components/ui/Tile";

export const metadata: Metadata = { title: "Make a promise · Twofold" };

export default function NewPledge() {
  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-8 px-[clamp(16px,4vw,64px)] py-12">
      <PageHeader kicker="Make a promise" title="Promise to match a cause">
        Pick a cause, set your rules and fund a small gas tank. Prefer a lump sum when a goal is met?{" "}
        <a className="underline underline-offset-4" href="/new/challenge">
          Offer a challenge grant instead
        </a>
        .
      </PageHeader>
      <p className="rounded-btn bg-sky-pale p-3 text-sm text-sky-text">
        Matching keeps working when this site is closed. Testnet only, unaudited; the allowance you approve is
        revocable, not an escrow.
      </p>
      <CreateWizard />
    </main>
  );
}
