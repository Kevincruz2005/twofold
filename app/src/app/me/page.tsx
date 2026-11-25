import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/Dashboard";

export const metadata: Metadata = { title: "My pledges · Twofold" };

export default function MyPledges() {
  return (
    <main className="mx-auto flex w-full max-w-[920px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">My pledges</h1>
      <Dashboard />
    </main>
  );
}
