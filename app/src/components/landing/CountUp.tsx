"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** A whole number that counts up when it scrolls into view. The final value is the server-rendered text. */
export function CountUp({ value }: { value: number }) {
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
        });
      });
    },
    { scope: ref, dependencies: [value] },
  );
  return (
    <span ref={ref} className="tabular-nums">
      {value}
    </span>
  );
}
