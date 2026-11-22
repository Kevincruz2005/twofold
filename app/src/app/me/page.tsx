import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/Dashboard";

export const metadata: Metadata = { title: "My pledges · Twofold" };

export default function MyPledges() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold">My pledges</h1>
      <Dashboard />
    </main>
  );
}
