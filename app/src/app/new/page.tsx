import type { Metadata } from "next";
import { CreateWizard } from "@/components/wizard/CreateWizard";

export const metadata: Metadata = { title: "New pledge · Twofold" };

export default function NewPledge() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold">Promise to match a cause</h1>
      <p className="text-sm text-neutral-700">
        Prefer a lump sum when a goal is met?{" "}
        <a className="underline" href="/new/challenge">
          Offer a challenge grant instead
        </a>
        .
      </p>
      <CreateWizard />
    </main>
  );
}
