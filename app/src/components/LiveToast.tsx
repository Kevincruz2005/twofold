"use client";

import dynamic from "next/dynamic";
import { useNewGifts } from "@/hooks/useNewGifts";

// the toast (and GSAP with it) loads when the first gift arrives, not with the page
const Toast = dynamic(() => import("./LiveToastItem"), { ssr: false });

/** Announces gifts that arrive while you watch. Mount it on pages where the chain is already being read. */
export function LiveToast() {
  const { arrived, dismiss } = useNewGifts();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {arrived.slice(-2).map((e) => (
        <Toast key={e.id} e={e} onClose={() => dismiss(e.id)} />
      ))}
    </div>
  );
}
