import type { Metadata } from "next";
import { CreateWizard } from "@/components/wizard/CreateWizard";

export const metadata: Metadata = { title: "New pledge · Twofold" };

export default function NewPledge() {
  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">Promise to match a cause</h1>
      <p className="text-sm text-body">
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
