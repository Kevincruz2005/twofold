"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RefObject } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** The motion half of `CountUp`, loaded after first paint so GSAP stays out of the landing's first load. */
export default function CountUpFx({
  box,
  target,
  value,
}: {
  box: RefObject<HTMLElement>;
  target: RefObject<HTMLElement>;
  value: number;
}) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const n = { v: 0 };
        gsap.to(n, {
          v: value,
          duration: 1.2,
          ease: "power2.out",
          scrollTrigger: { trigger: target.current, start: "top 90%", once: true },
          onUpdate: () => {
            if (target.current) target.current.textContent = String(Math.round(n.v));
          },
          onComplete: () => {
            gsap.fromTo("[data-twin]", { scale: 0 }, { scale: 1, duration: 0.5, ease: "back.out(3)" });
          },
        });
      });
    },
    { scope: box, dependencies: [value] },
  );
  return null;
}
