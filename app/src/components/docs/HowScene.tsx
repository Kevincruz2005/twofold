"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { SceneFallback } from "./SceneFallback";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// three.js is only fetched on this page, and only when 3D will be shown
const ReactiveScene = dynamic(() => import("./ReactiveScene"), { ssr: false, loading: () => <SceneFallback /> });

const STEPS = [
  {
    title: "A donor gives",
    text: "USDC lands at the cause’s address on Ethereum, Base or Unichain. The cause changes nothing.",
  },
  {
    title: "Lasna sees it",
    text: "The Reactive contract has subscribed to those transfers. It filters out dust and the sponsor’s own money.",
  },
  {
    title: "A callback is requested",
    text: "Reactive calls the sponsor’s pledge contract on Base. Only its callback proxy, carrying our contract’s address, is accepted.",
  },
  {
    title: "The match is paid",
    text: "The pledge contract re-checks every rule and pays from the sponsor’s wallet straight to the cause.",
  },
];

/**
 * The three hops as a scroll story: a sticky 3D scene on top, four steps scrolling beneath it that drive it. With reduced
 * motion, no WebGL, or while loading, the same story is a still picture and the steps are a plain list.
 */
export function HowScene() {
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState(0);
  const progress = useRef({ current: 0 });
  const root = useRef<HTMLDivElement>(null);
  const steps = useRef<HTMLOListElement>(null);
  const onFail = useCallback(() => setFailed(true), []);
  const animated = !reduced && !failed;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: steps.current,
          start: "top 60%",
          end: "bottom 60%",
          onUpdate: (self) => {
            progress.current.current = self.progress;
            setStep(Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length)));
          },
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="not-doc my-8">
      <div className="sticky top-20 z-10 rounded-[28px] bg-beige/90 pb-3 pt-1 backdrop-blur">
        {animated ? <ReactiveScene progress={progress.current} onFail={onFail} /> : <SceneFallback />}
      </div>
      <ol ref={steps} className="!mt-4 flex !list-none flex-col gap-4 !pl-0">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            aria-current={animated && i === step ? "step" : undefined}
            className={`!mt-0 flex min-h-[30vh] flex-col justify-center gap-1 rounded-btn border p-5 transition-colors duration-300 ${
              animated && i === step ? "border-ink bg-white shadow-float" : "border-line bg-transparent"
            }`}
          >
            <span className="font-mono text-xs text-muted">Step {i + 1}</span>
            <span className="font-display text-2xl font-medium text-ink">{s.title}</span>
            <span className="text-body">{s.text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
