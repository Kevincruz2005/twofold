"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";

const TwinMarkFx = dynamic(() => import("./TwinMarkFx"), { ssr: false });

/**
 * The logo, alive: a gold circle (the gift) and a sky one (its match). On first load the sky circle slides out from behind
 * the gold one and settles; hovering the link it sits in parts the two slightly. `animate={false}` is the still version.
 */
export function TwinMark({ size = 22, animate = true }: { size?: number; animate?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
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
      {animate && <TwinMarkFx scope={ref} />}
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
