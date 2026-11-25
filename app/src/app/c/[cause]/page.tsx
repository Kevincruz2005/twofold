import type { Metadata } from "next";
import { CausePage } from "@/components/cause/CausePage";

export const metadata: Metadata = { title: "Cause · Twofold" };

export default function Cause({ params }: { params: { cause: string } }) {
  return (
    <main className="mx-auto flex w-full max-w-[920px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <CausePage cause={params.cause} />
    </main>
  );
}
