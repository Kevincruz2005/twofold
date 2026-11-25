"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, type ReactNode } from "react";

gsap.registerPlugin(useGSAP);

/** Numbered steps joined by a line that fills as you progress. The current step is marked for screen readers. */
export function Stepper({ steps, current }: { steps: readonly string[]; current: string }) {
  const at = steps.indexOf(current);
  return (
    <ol className="flex items-start" aria-label="Steps">
      {steps.map((s, i) => (
        <li
          key={s}
          aria-current={i === at ? "step" : undefined}
          className="relative flex flex-1 flex-col items-center gap-2 text-center text-xs sm:text-sm"
        >
          {i > 0 && (
            <span aria-hidden="true" className="absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 bg-line">
              <span
                className="block h-full bg-ink transition-[width] duration-500 ease-out"
                style={{ width: i <= at ? "100%" : "0%" }}
              />
            </span>
          )}
          <span
            aria-hidden="true"
            className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-medium transition-colors duration-300 ${
              i < at
                ? "border-ink bg-ink text-white"
                : i === at
                  ? "border-ink bg-gold text-ink"
                  : "border-line bg-white text-muted"
            }`}
          >
            {i < at ? "✓" : i + 1}
          </span>
          <span className={i === at ? "font-medium text-ink" : "text-muted"}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

/** The current step slides and fades in when the step changes (not under reduced motion). */
export function StepPanel({ stepKey, children }: { stepKey: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(ref.current, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" });
      });
    },
    { scope: ref, dependencies: [stepKey] },
  );
  return <div ref={ref}>{children}</div>;
}

/** The live sentence of what you are promising; the changed text flashes gold so you see what each field did. */
export function PromiseLine({ children }: { children: string }) {
  return (
    <p className="rounded-btn bg-stone p-4 text-[15px] leading-relaxed" aria-live="polite">
      <span className="font-medium text-ink">Your promise: </span>
      <span key={children} className="promise-flash rounded-chip">
        {children}
      </span>
    </p>
  );
}

/** Gold and sky coins burst outwards once, on success. Decorative; mount it when the promise is live. */
export function CoinBurst() {
  const ref = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-coin]",
          { x: 0, y: 0, scale: 0, opacity: 1 },
          {
            x: (i: number) => Math.cos((i / 14) * Math.PI * 2) * (70 + (i % 3) * 28),
            y: (i: number) => Math.sin((i / 14) * Math.PI * 2) * (46 + (i % 3) * 20),
            scale: 1,
            opacity: 0,
            rotation: (i: number) => (i % 2 ? 160 : -160),
            duration: 1.3,
            ease: "power3.out",
            stagger: 0.02,
          },
        );
      });
    },
    { scope: ref },
  );
  return (
    <svg
      ref={ref}
      viewBox="-150 -80 300 160"
      className="pointer-events-none absolute inset-x-0 -top-10 mx-auto h-40 w-full max-w-[300px] overflow-visible"
      aria-hidden="true"
      focusable="false"
    >
      {Array.from({ length: 14 }, (_, i) => (
        <circle
          key={i}
          data-coin
          r={i % 3 === 0 ? 9 : 6.5}
          fill={i % 2 ? "var(--sky)" : "var(--gold)"}
          stroke="var(--ink)"
          strokeWidth="1.5"
          opacity="0"
        />
      ))}
    </svg>
  );
}
