"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import type { RefObject } from "react";

gsap.registerPlugin(useGSAP);

/** The motion half of `TwinMark`, loaded after first paint so GSAP stays out of the first load. */
export default function TwinMarkFx({ scope }: { scope: RefObject<SVGSVGElement> }) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-sky]",
          { x: -8, opacity: 0.4 },
          { x: 0, opacity: 1, duration: 1, ease: "elastic.out(1, 0.55)", delay: 0.15 },
        );
      });
    },
    { scope },
  );
  return null;
}
