"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DataBadge } from "@/components/ui/DataBadge";
import { useFeed } from "@/hooks/useFeed";
import { useNewGifts } from "@/hooks/useNewGifts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { receiptHref } from "@/lib/feed";
import { describeEvent } from "./describe";
import styles from "./hero.module.css";
import { Sheet } from "./SheetFace";
import { useBelt } from "./useBelt";

/** The belt, the Lasna line, the counter, the captions, the pause button and a words-only copy of what is on screen. */
export function HeroStage() {
  const feed = useFeed(6, { curate: true });
  const reduced = useReducedMotion();
  const router = useRouter();
  const [paused, setPaused] = useState(false);
  const b = useBelt({
    events: feed.events,
    paused,
    reduced,
    onOpen: (href) => router.push(href),
    onTogglePause: () => setPaused((p) => !p),
  });
  // a gift that lands while you watch sends a violet light down the Lasna line
  const { arrived } = useNewGifts();
  const arrivals = arrived.length;
  const firePulse = b.firePulse;
  useEffect(() => {
    if (arrivals) firePulse();
  }, [arrivals, firePulse]);
  const cap = "absolute font-mono text-[11px] uppercase tracking-[0.06em] text-muted";

  return (
    <div className="pointer-events-none relative mt-2" style={{ height: "calc(var(--top) + 2 * var(--hh) + 104px)" }}>
      <div className={styles.line} aria-hidden="true">
        <span ref={b.pulse} className={styles.pulse} />
        <span className={`${cap} left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap normal-case`}>
          Reactive · Lasna
        </span>
      </div>

      <div
        ref={b.pill}
        data-tone="matched"
        aria-hidden="true"
        className="group absolute left-1/2 flex -translate-x-1/2 flex-col items-center gap-1"
        style={{ top: "calc(var(--top) - 64px)" }}
      >
        <span className="text-xs text-muted">Matched</span>
        <div className="flex h-7 overflow-hidden rounded-full font-mono text-[13px] font-medium shadow-float">
          <span
            ref={b.left}
            className="flex items-center bg-sky-text px-3 tabular-nums text-white group-data-[tone=owed]:bg-gold-text group-data-[tone=skipped]:bg-ink"
          />
          <span
            ref={b.right}
            className="flex max-w-[44vw] items-center truncate bg-sky-light px-3 text-sky-text group-data-[tone=owed]:bg-gold-pale group-data-[tone=owed]:text-gold-text group-data-[tone=skipped]:bg-stone group-data-[tone=skipped]:text-ink"
          />
        </div>
      </div>

      <div
        ref={b.belt}
        className={styles.belt}
        role="group"
        aria-label="Latest gifts and their matches. Drag, or use the arrow keys; space pauses."
        tabIndex={0}
        {...b.handlers}
      >
        {feed.events.map((e, i) => (
          <Sheet key={i} e={e} index={i} />
        ))}
        <span ref={b.probe} className={styles.probe} />
      </div>

      <span
        className={`${cap} left-[calc(50%-72px)] -translate-x-full`}
        style={{ top: "calc(var(--top) + 2 * var(--hh) + 30px)" }}
        aria-hidden="true"
      >
        <span className="hidden md:inline">Match unfolds</span>
        <span className="md:hidden">Match</span>
      </span>
      <span
        className={`${cap} left-[calc(50%+72px)]`}
        style={{ top: "calc(var(--top) + 2 * var(--hh) + 30px)" }}
        aria-hidden="true"
      >
        <span className="hidden md:inline">Gift arrives</span>
        <span className="md:hidden">Gift</span>
      </span>
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: "calc(var(--top) + 2 * var(--hh) + 58px)" }}>
        <DataBadge kind={feed.badge} liveCount={feed.liveCount} total={feed.events.length} />
      </div>

      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? "Play animation" : "Pause animation"}
        className="pointer-events-auto absolute bottom-4 left-[clamp(16px,4vw,64px)] flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-ink transition duration-300 ease-spring hover:-translate-y-0.5 active:scale-[.97]"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />}
        </svg>
      </button>

      <ol className="sr-only">
        {feed.events.map((e) => {
          const href = receiptHref(e);
          return (
            <li key={e.id}>
              {describeEvent(e)} {href && <a href={href}>Receipt</a>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
