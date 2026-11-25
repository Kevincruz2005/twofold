"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";

gsap.registerPlugin(useGSAP);

/**
 * The logo, alive: a gold circle (the gift) and a sky one (its match). On first load the sky circle slides out from behind
 * the gold one and settles; hovering the link it sits in parts the two slightly. `animate={false}` is the still version.
 */
export function TwinMark({ size = 22, animate = true }: { size?: number; animate?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      if (!animate) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-sky]",
          { x: -8, opacity: 0.4 },
          { x: 0, opacity: 1, duration: 1, ease: "elastic.out(1, 0.55)", delay: 0.15 },
        );
      });
    },
    { scope: ref },
  );
  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className="overflow-visible"
    >
      <circle
        cx="12"
        cy="16"
        r="9"
        fill="var(--gold)"
        stroke="var(--ink)"
        strokeWidth="1.7"
        className="transition-transform duration-300 ease-spring group-hover:-translate-x-1"
      />
      <g data-sky>
        <circle
          cx="20"
          cy="16"
          r="9"
          fill="var(--sky)"
          fillOpacity=".85"
          stroke="var(--ink)"
          strokeWidth="1.7"
          className="transition-transform duration-300 ease-spring group-hover:translate-x-1"
        />
      </g>
    </svg>
  );
}
