"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useNewGifts } from "@/hooks/useNewGifts";
import { amountText } from "@/lib/format";
import { receiptHref, type GiftEvent } from "@/lib/feed";

gsap.registerPlugin(useGSAP);

/** One toast: a small sheet that unfolds, says what just happened and goes away after a few seconds (paused on hover). */
function Toast({ e, onClose }: { e: GiftEvent; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(ref.current, {
          rotateX: -80,
          opacity: 0,
          transformOrigin: "50% 0%",
          transformPerspective: 700,
          duration: 0.55,
          ease: "back.out(1.4)",
        });
      });
    },
    { scope: ref },
  );
  useEffect(() => {
    if (hover) return;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [hover, onClose]);
  const paid = e.matches.filter((m) => m.status === "matched").reduce((n, m) => n + m.paidMicro, 0n);
  const outcome =
    paid > 0n
      ? `matched +${amountText(paid)} USDC`
      : e.kind === "owed"
        ? "owed, paid when the sponsor refills"
        : "not matched";
  const href = receiptHref(e);
  return (
    <div
      ref={ref}
      role="status"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="pointer-events-auto w-[min(92vw,340px)] overflow-hidden rounded-[20px] border border-line bg-white shadow-float"
    >
      <div className="bg-gradient-to-br from-gold-light to-gold px-4 py-3 text-ink">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]">New gift · {e.chainName}</p>
        <p className="text-2xl font-light tracking-[-0.03em] tabular-nums">{amountText(e.amountMicro)} USDC</p>
      </div>
      <div className="flex items-center justify-between gap-3 border-t-2 border-violet bg-sky-light px-4 py-3 text-sm text-ink">
        <span>{outcome}</span>
        <span className="flex items-center gap-3">
          {href && (
            <Link href={href} className="font-medium underline underline-offset-2">
              receipt →
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss"
            className="-mr-1 flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/60"
          >
            ×
          </button>
        </span>
      </div>
    </div>
  );
}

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
