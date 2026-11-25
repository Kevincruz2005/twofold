"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RefObject } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** The motion half of `Unfold`, loaded after first paint so GSAP stays out of the landing's first load. */
export default function UnfoldFx({ scope }: { scope: RefObject<HTMLElement> }) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-reveal]", {
          opacity: 0,
          rotateX: -70,
          y: 10,
          transformOrigin: "50% 0%",
          transformPerspective: 900,
          duration: 0.6,
          ease: "power3.out",
          stagger: 0.08,
          scrollTrigger: { trigger: scope.current, start: "top 85%", once: true },
        });
      });
    },
    { scope },
  );
  return null;
}
