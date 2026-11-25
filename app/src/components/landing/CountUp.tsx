"use client";

import dynamic from "next/dynamic";
import { useRef } from "react";

const CountUpFx = dynamic(() => import("./CountUpFx"), { ssr: false });

/**
 * A whole number that counts up when it scrolls into view; the final value is the server-rendered text. With `twin`, a small
 * sky circle pops in beside it once it lands: the match next to the gift.
 */
export function CountUp({ value, twin = false }: { value: number; twin?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span ref={box} className="inline-flex items-center gap-2">
      <span ref={ref} className="tabular-nums">
        {value}
      </span>
      <CountUpFx box={box} target={ref} value={value} />
      {twin && (
        <span
          data-twin
          aria-hidden="true"
          className="inline-block h-[0.22em] w-[0.22em] rounded-full border-2 border-ink bg-sky"
        />
      )}
    </span>
  );
}
