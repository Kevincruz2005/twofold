import type { Metadata } from "next";
import { CausePage } from "@/components/cause/CausePage";

export const metadata: Metadata = { title: "Cause · Twofold" };

export default function Cause({ params }: { params: { cause: string } }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <CausePage cause={params.cause} />
    </main>
  );
}
