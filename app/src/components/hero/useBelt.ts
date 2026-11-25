"use client";

import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent, type WheelEvent } from "react";
import { amountText } from "@/lib/format";
import { receiptHref, type GiftEvent } from "@/lib/feed";
import {
  beltX,
  clamp,
  counterIndex,
  easeOutBack,
  easeToward,
  foldProgress,
  panelAngles,
  shading,
  sheetStateOf,
} from "@/lib/fold";
import { counterOf } from "./describe";

interface Opts {
  events: GiftEvent[];
  paused: boolean;
  reduced: boolean;
  onOpen: (href: string) => void;
  onTogglePause: () => void;
}

/**
 * The belt engine: one requestAnimationFrame loop that moves six sheets, folds them against the Lasna line and drives the
 * counter. It only writes transforms and CSS variables (no layout reads in the loop) and only for sheets on screen.
 */
export function useBelt(o: Opts) {
  const belt = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const pulse = useRef<HTMLSpanElement>(null);
  const left = useRef<HTMLSpanElement>(null);
  const right = useRef<HTMLSpanElement>(null);
  const latest = useRef(o);
  latest.current = o;
  const s = useRef({
    off: 0,
    vel: 0,
    hover: 0,
    hoverTarget: 0,
    goal: null as number | null,
    drag: null as null | { x: number; t: number; moved: number },
    shown: 0,
    idx: -1,
    init: false,
    visible: true,
    span: 0,
    raf: 0,
    last: 0,
    restart: () => {},
  });

  /** Run a violet light down the Lasna line (a gift was just relayed). Skipped under reduced motion. */
  const firePulse = useRef(() => {});
  firePulse.current = () => {
    const el = pulse.current;
    const h = el?.parentElement?.clientHeight;
    if (!el || !h || latest.current.reduced) return;
    el.animate(
      [
        { transform: "translateY(-10px)", opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.85 },
        { transform: `translateY(${h - 54}px)`, opacity: 0 },
      ],
      { duration: 900, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  };

  useEffect(() => {
    const el = belt.current;
    if (!el) return;
    const st = s.current;
    const sheets = Array.from(el.querySelectorAll<HTMLElement>("[data-sheet]"));
    let cw = 0,
      W = 0,
      period = 0;

    const measure = () => {
      W = el.clientWidth;
      cw = sheets[0]?.offsetWidth ?? 0;
      st.span = cw + (probe.current?.offsetWidth ?? 0);
      period = st.span * sheets.length;
      if (!st.init && cw > 0) {
        // first sheet mid-unfold; with reduced motion a still frame: one open sheet left of the line, folded ones right
        st.off = latest.current.reduced ? W / 2 - 0.9 * cw : W / 2 - 0.35 * cw;
        st.init = true;
      }
    };

    let lastLeft = "",
      lastRight = "",
      lastTone = "";
    const render = (dt: number) => {
      const { events, reduced } = latest.current;
      const Lx = W / 2;
      const ps: number[] = [];
      sheets.forEach((sh, i) => {
        const x = beltX(i, st.off, st.span, period);
        let p = foldProgress(Lx, x, cw);
        if (reduced) p = p >= 0.5 ? 1 : 0;
        ps[i] = p;
        // every sheet is positioned (an unplaced one would sit at x = 0); only on-screen ones get the heavier writes
        sh.style.transform = `translate3d(${x}px,0,0)`;
        if (x < -cw - 40 || x > W + 40) return;
        const e = events[i];
        if (!e) return;
        const angles = panelAngles(sheetStateOf(e), p, reduced);
        const light = shading(angles[0] ?? -180, p);
        sh.style.setProperty("--p", String(p));
        sh.style.setProperty("--fa", light.front.toFixed(3));
        sh.style.setProperty("--ba", light.back.toFixed(3));
        sh.style.setProperty("--st", light.streak.toFixed(3));
        sh.style.setProperty("--cr", light.crease ? "1" : "0");
        sh.style.setProperty("--cs", (light.cast / 1.6).toFixed(3));
        sh.querySelectorAll<HTMLElement>("[data-panel]").forEach((pe, k) => {
          // a sheet folded behind its gift face can only open by swinging away from the viewer: CSS rotateX(-180° → 0°)
          pe.style.transform = `rotateX(${angles[k] ?? -180}deg)`;
        });
      });

      // counter: follows the sheet that is mid-unfold
      const ci = counterIndex(ps);
      const e = events[ci];
      if (!e || !pill.current || !left.current || !right.current) return;
      const view = counterOf(e);
      let leftText = view.left;
      if (view.target !== null) {
        const target = Number(view.target) * clamp(easeOutBack(ps[ci] ?? 0));
        st.shown = ci !== st.idx ? target : st.shown + (target - st.shown) * Math.min(1, dt * 14);
        // two decimals while counting; the exact amount once it lands
        const settled = Math.abs(st.shown - Number(view.target)) < 1;
        leftText = `+${settled ? amountText(view.target) : (st.shown / 1e6).toFixed(2)} USDC`;
      }
      if (ci !== st.idx && st.idx !== -1) firePulse.current();
      st.idx = ci;
      if (leftText !== lastLeft) left.current.textContent = lastLeft = leftText;
      if (view.right !== lastRight) right.current.textContent = lastRight = view.right;
      if (view.tone !== lastTone) pill.current.dataset.tone = lastTone = view.tone;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - st.last) / 1000);
      st.last = now;
      const { paused, reduced } = latest.current;
      const auto = paused || reduced ? 0 : -0.05 * W;
      st.hover = easeToward(st.hover, st.hoverTarget, 4, dt);
      if (!st.drag) {
        if (st.goal !== null) {
          st.off = easeToward(st.off, st.goal, 8, dt);
          st.vel = 0;
          if (Math.abs(st.off - st.goal) < 0.5) {
            st.off = st.goal;
            st.goal = null;
          }
        } else {
          st.vel = easeToward(st.vel, auto * (1 - 0.65 * st.hover), 2.2, dt);
          st.off += st.vel * dt;
        }
      }
      render(dt);
      st.raf = st.visible && !document.hidden ? requestAnimationFrame(frame) : 0;
    };
    st.restart = () => {
      if (st.raf === 0 && st.visible && !document.hidden) {
        st.last = performance.now();
        st.raf = requestAnimationFrame(frame);
      }
    };

    measure();
    render(0);
    st.restart();
    const ro = new ResizeObserver(() => {
      measure();
      render(0);
    });
    ro.observe(el);
    const io = new IntersectionObserver(([en]) => {
      st.visible = !!en?.isIntersecting;
      st.restart();
    });
    io.observe(el);
    const vis = () => st.restart();
    document.addEventListener("visibilitychange", vis);
    return () => {
      cancelAnimationFrame(st.raf);
      st.raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  // a changed motion preference or pause state needs one frame even if the loop is idle
  useEffect(() => s.current.restart(), [o.paused, o.reduced]);

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      Object.assign(s.current, { drag: { x: e.clientX, t: performance.now(), moved: 0 }, vel: 0, goal: null });
      e.currentTarget.dataset.drag = "1";
      s.current.restart();
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const st = s.current;
      if (!st.drag) return;
      const now = performance.now();
      const dx = e.clientX - st.drag.x;
      st.off += dx;
      st.drag.moved += Math.abs(dx);
      st.vel = (dx / Math.max(8, now - st.drag.t)) * 1000 * 0.8 + st.vel * 0.2;
      st.drag.x = e.clientX;
      st.drag.t = now;
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const st = s.current;
      const moved = st.drag?.moved ?? 0;
      st.drag = null;
      delete e.currentTarget.dataset.drag;
      if (moved < 6) {
        const i = Number((e.target as HTMLElement).closest<HTMLElement>("[data-sheet]")?.dataset.i);
        const ev = Number.isInteger(i) ? latest.current.events[i] : undefined;
        const href = ev && receiptHref(ev);
        if (href) latest.current.onOpen(href);
      }
    },
    onPointerEnter: (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse") s.current.hoverTarget = 1;
    },
    onPointerLeave: () => {
      s.current.hoverTarget = 0;
    },
    onWheel: (e: WheelEvent<HTMLDivElement>) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) s.current.vel += -e.deltaX * 6;
    },
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
      const st = s.current;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        st.goal = (st.goal ?? st.off) + (e.key === "ArrowRight" ? -st.span : st.span);
        st.restart();
      } else if (e.key === " ") {
        e.preventDefault();
        latest.current.onTogglePause();
      }
    },
  };

  const fire = useCallback(() => firePulse.current(), []);
  return { belt, probe, pill, pulse, left, right, handlers, firePulse: fire };
}
