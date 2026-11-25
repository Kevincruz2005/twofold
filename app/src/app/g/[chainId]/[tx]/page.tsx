import type { Metadata } from "next";
import { GiftReceipt } from "@/components/receipt/GiftReceipt";

export const metadata: Metadata = { title: "Gift receipt · Twofold" };

export default function ReceiptPage({ params }: { params: { chainId: string; tx: string } }) {
  return (
    <main className="mx-auto flex w-full max-w-[920px] flex-col gap-10 px-[clamp(16px,4vw,64px)] py-12">
      <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">Was this gift matched?</h1>
      <GiftReceipt chainId={Number(params.chainId)} tx={params.tx} />
    </main>
  );
}
