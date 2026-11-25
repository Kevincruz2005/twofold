import type { ReactNode } from "react";

/**
 * Loading, the Twofold way: a gold and a sky circle orbiting each other, with the message in words (announced to screen
 * readers). The orbit stops under reduced motion.
 */
export function Loader({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-3 text-sm text-body">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="shrink-0">
        <g className="twin-orbit">
          <circle cx="10" cy="16" r="6.5" fill="var(--gold)" stroke="var(--ink)" strokeWidth="1.5" />
          <circle cx="22" cy="16" r="6.5" fill="var(--sky)" fillOpacity=".85" stroke="var(--ink)" strokeWidth="1.5" />
        </g>
      </svg>
      <span>{children}</span>
    </p>
  );
}
