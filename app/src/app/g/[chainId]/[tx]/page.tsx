import type { Metadata } from "next";
import { GiftReceipt } from "@/components/receipt/GiftReceipt";

export const metadata: Metadata = { title: "Gift receipt · Twofold" };

export default function ReceiptPage({ params }: { params: { chainId: string; tx: string } }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold">Was this gift matched?</h1>
      <GiftReceipt chainId={Number(params.chainId)} tx={params.tx} />
    </main>
  );
}
