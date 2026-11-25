"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * A whole number that counts up when it scrolls into view; the final value is the server-rendered text. With `twin`, a small
 * sky circle pops in beside it once it lands: the match next to the gift.
 */
export function CountUp({ value, twin = false }: { value: number; twin?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const n = { v: 0 };
        gsap.to(n, {
          v: value,
          duration: 1.2,
          ease: "power2.out",
          scrollTrigger: { trigger: ref.current, start: "top 90%", once: true },
          onUpdate: () => {
            if (ref.current) ref.current.textContent = String(Math.round(n.v));
          },
          onComplete: () => {
            gsap.fromTo("[data-twin]", { scale: 0 }, { scale: 1, duration: 0.5, ease: "back.out(3)" });
          },
        });
      });
    },
    { scope: box, dependencies: [value] },
  );
  return (
    <span ref={box} className="inline-flex items-center gap-2">
      <span ref={ref} className="tabular-nums">
        {value}
      </span>
      {twin && (
        <span
          data-twin
          aria-hidden="true"
          className="inline-block h-[0.22em] w-[0.22em] rounded-full border-2 border-ink bg-sky"
        />
      )}
    </span>
  );
}
