"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, type ReactNode } from "react";
import { Coin } from "@/components/illustrations";

gsap.registerPlugin(useGSAP);

export type HopTone = "gift" | "reactive" | "match" | "owed" | "skipped" | "challenge";

/** The coin at the start of a hop: gold = the gift, violet = Reactive, sky = the match, dashed = owed, grey = skipped. */
function HopMark({ tone }: { tone: HopTone }) {
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true" focusable="false" fill="none">
      {tone === "reactive" ? (
        <g>
          <circle cx="20" cy="22" r="15" fill="rgb(52 52 51 / .08)" />
          <circle cx="20" cy="20" r="15" fill="var(--violet)" stroke="var(--ink)" strokeWidth="2" />
          <circle cx="20" cy="20" r="8" fill="var(--violet-pale)" stroke="var(--ink)" strokeWidth="1.5" />
        </g>
      ) : tone === "skipped" ? (
        <circle cx="20" cy="20" r="15" fill="var(--line)" stroke="var(--ink)" strokeWidth="2" opacity=".7" />
      ) : (
        <Coin
          x={20}
          y={19}
          r={15}
          kind={tone === "match" || tone === "challenge" ? "match" : tone === "owed" ? "owed" : "gift"}
        />
      )}
    </svg>
  );
}

/** One step of a gift's journey: its coin, a title, what happened, and (optionally) a timing chip. */
export function Hop({
  tone,
  title,
  chip,
  children,
}: {
  tone: HopTone;
  title: ReactNode;
  chip?: ReactNode;
  children: ReactNode;
}) {
  const accent = {
    gift: "border-gold",
    reactive: "border-violet",
    match: "border-sky",
    owed: "border-dashed border-gold-text",
    skipped: "border-line",
    challenge: "border-sky",
  }[tone];
  return (
    <li data-hop className="relative pl-14">
      <span className="absolute left-0 top-0 z-10">
        <HopMark tone={tone} />
      </span>
      <div className={`rounded-btn border-2 bg-white p-4 ${accent}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-lg font-medium leading-tight text-ink">{title}</p>
          {chip}
        </div>
        <div className="mt-1.5 flex flex-col gap-1.5 text-sm text-body">{children}</div>
      </div>
    </li>
  );
}

/**
 * The route of one gift, top to bottom: a line from gold through violet to sky is drawn on load, then a violet light runs
 * down it (Reactive relaying the gift). The hops are an ordered list; the line and light are decoration.
 */
export function Journey({ children }: { children: ReactNode }) {
  const root = useRef<HTMLOListElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const h = root.current?.clientHeight ?? 0;
        gsap
          .timeline()
          .fromTo(
            "[data-line]",
            { scaleY: 0 },
            { scaleY: 1, transformOrigin: "50% 0%", duration: 0.9, ease: "power2.out" },
          )
          .fromTo(
            "[data-hop]",
            { opacity: 0, rotateX: -50, transformOrigin: "50% 0%", transformPerspective: 900 },
            { opacity: 1, rotateX: 0, duration: 0.5, stagger: 0.18, ease: "power3.out" },
            0.1,
          )
          .fromTo(
            "[data-light]",
            { y: 0, opacity: 1 },
            { y: Math.max(0, h - 24), duration: 1.3, ease: "power1.inOut" },
            0.9,
          )
          .to("[data-light]", { opacity: 0, duration: 0.25 });
      });
    },
    { scope: root },
  );
  return (
    <ol ref={root} className="relative !mt-0 flex !list-none flex-col gap-5 !pl-0">
      <span
        aria-hidden="true"
        data-line
        className="absolute bottom-5 left-5 top-5 w-0.5 -translate-x-1/2 rounded-full bg-gradient-to-b from-gold via-violet to-sky"
      />
      <span
        aria-hidden="true"
        data-light
        className="absolute left-5 top-3 z-20 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-violet bg-violet-light opacity-0 shadow-[0_0_12px_2px_rgb(95_93_231/.55)]"
      />
      {children}
    </ol>
  );
}
