"use client";

import dynamic from "next/dynamic";
import { useRef, type ReactNode } from "react";

const UnfoldFx = dynamic(() => import("./UnfoldFx"), { ssr: false });

/**
 * Twofold's entrance: children marked `data-reveal` swing down from a top hinge, like a folded sheet opening, staggered,
 * when the block scrolls into view. Content is visible without JavaScript and under reduced motion.
 */
export function Unfold({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className={className}>
      {children}
      <UnfoldFx scope={ref} />
    </div>
  );
}
