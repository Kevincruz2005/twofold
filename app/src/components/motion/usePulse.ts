"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RefObject } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger, MotionPathPlugin);

/**
 * Reactive's signature: a violet light runs along a route once, the first time it scrolls into view. The svg must contain a
 * `path` (the route) and a `circle` (the light), found by the given selectors. Nothing moves under reduced motion.
 */
export function usePulse(
  root: RefObject<SVGSVGElement | HTMLElement>,
  route = "[data-route]",
  light = "[data-light]",
  delay = 0.6,
) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(light, { opacity: 0 });
        ScrollTrigger.create({
          trigger: root.current,
          start: "top 75%",
          once: true,
          onEnter: () => {
            gsap
              .timeline({ delay })
              .set(light, { opacity: 1 })
              .to(light, {
                motionPath: { path: route, align: route, alignOrigin: [0.5, 0.5] },
                duration: 1.6,
                ease: "power1.inOut",
              })
              .to(light, { opacity: 0, duration: 0.3 });
          },
        });
      });
    },
    { scope: root },
  );
}
