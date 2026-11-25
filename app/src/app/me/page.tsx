import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { PageHeader } from "@/components/ui/Tile";

export const metadata: Metadata = { title: "My promises · Twofold" };

export default function MyPledges() {
  return (
    <main className="mx-auto flex w-full max-w-[920px] flex-col gap-8 px-[clamp(16px,4vw,64px)] py-12">
      <PageHeader kicker="Sponsor" title="My promises">
        Pause, resume, top up, re-approve or close. Owed gifts and challenge grants you offered show up here too.
      </PageHeader>
      <p className="rounded-btn bg-sky-pale p-3 text-sm text-sky-text">
        Matching keeps working when this site is closed; this page is a window, not a dependency.
      </p>
      <Dashboard />
    </main>
  );
}
