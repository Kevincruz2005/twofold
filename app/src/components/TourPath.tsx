"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { usePulse } from "./motion/usePulse";

gsap.registerPlugin(useGSAP, ScrollTrigger, DrawSVGPlugin);

/**
 * A chapter's route, gift → Lasna → match, drawn as you scroll past it (scrubbed), with the three nodes popping in as the
 * line reaches them. Under reduced motion it is simply drawn. Decorative: the steps below say the same in words.
 */
export function TourPath({ from, to = "Match on Base" }: { from: string; to?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: ref.current, start: "top 88%", end: "bottom 50%", scrub: 0.6 },
        });
        tl.fromTo("[data-line]", { drawSVG: "0%" }, { drawSVG: "100%", ease: "none", duration: 1 }, 0);
        tl.fromTo(
          "[data-node]",
          { scale: 0.5, opacity: 0.25, transformOrigin: "50% 50%" },
          { scale: 1, opacity: 1, stagger: 0.45, duration: 0.25, ease: "back.out(2)" },
          0,
        );
      });
    },
    { scope: ref },
  );
  usePulse(ref);
  const nodes = [
    { x: 70, fill: "var(--gold)", label: from },
    { x: 300, fill: "var(--violet)", label: "Reactive on Lasna" },
    { x: 530, fill: "var(--sky)", label: to },
  ];
  return (
    <svg
      ref={ref}
      viewBox="0 0 600 96"
      className="w-full max-w-[560px]"
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <path
        d="M70 40 C 150 14 220 14 300 40 S 450 66 530 40"
        stroke="var(--outline)"
        strokeWidth="2"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <path
        data-line
        d="M70 40 C 150 14 220 14 300 40 S 450 66 530 40"
        stroke="var(--ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {nodes.map((n) => (
        <g key={n.x} data-node>
          <circle cx={n.x} cy={40} r="16" fill={n.fill} stroke="var(--ink)" strokeWidth="2" />
          <text x={n.x} y={82} textAnchor="middle" fontSize="12" fill="var(--body)" fontFamily="var(--font-mono)">
            {n.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
