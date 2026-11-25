import type { GiftEvent, GiftKind } from "./feed";

/** Pure maths for the hero belt: where each sheet is, how far it has unfolded and how it is lit. No DOM, no time. */

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** x of sheet i: sheets are `span` apart and wrap around a belt of `period` (six sheets), one span of margin on the left. */
export const beltX = (i: number, off: number, span: number, period: number) =>
  mod(off + i * span + span, period) - span;

/** 0 while a sheet is wholly right of the line (folded), 1 once its left part has passed it (open). Lx = line x, cw = sheet width. */
export const foldProgress = (Lx: number, x: number, cw: number) => clamp((Lx - (x + 0.15 * cw)) / (0.55 * cw));

/** Ease with a small paper-like overshoot at the end (s = overshoot strength, 1.15 in the design). */
export function easeOutBack(p: number, s = 1.15) {
  const t = p - 1;
  return 1 + (s + 1) * t * t * t + s * t * t;
}

/** Move `current` towards `target`; `rate` per second. Frame-rate independent. */
export const easeToward = (current: number, target: number, rate: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

/** Angle of a bottom panel hinged on its top edge: -180° folded behind the gift face, 0° open (may overshoot slightly). */
const hinge = (p: number, reduced: boolean) => -180 * (1 - (reduced ? p : easeOutBack(p)));

export interface SheetState {
  kind: GiftKind;
  /** Owed gift that was paid later: opens fully like a normal match. */
  paidLater?: boolean;
  /** Challenge whose goal was reached: shows the grant face. */
  unlocked?: boolean;
}

/**
 * Hinge angles, in degrees, of a sheet's panels at progress p (1 for a bi-fold, 2 for a tri-fold accordion).
 * A fully matched sheet opens; a multi-sponsor sheet opens in two beats; an owed sheet hangs part-open; a skipped sheet
 * and an unmet challenge stay folded. `reduced` removes the overshoot (and with p snapped to 0/1 it becomes a still state).
 */
export function panelAngles(s: SheetState, p: number, reduced = false): number[] {
  const open = s.kind === "gift" || (s.kind === "challenge" && s.unlocked) || (s.kind === "owed" && s.paidLater);
  if (open) return [hinge(p, reduced)];
  if (s.kind === "multi") {
    // second panel folds the other way (zig-zag), starting once the first is 40% open
    const second = 180 * (1 - (reduced ? clamp((p - 0.4) / 0.6) : easeOutBack(clamp((p - 0.4) / 0.6))));
    return [hinge(clamp(p / 0.6), reduced), second];
  }
  if (s.kind === "owed") return [Math.min(hinge(p, reduced), -62)];
  return [-180];
}

/** Light and shadow for a panel at angle θ (degrees) and sheet progress p. Alphas are of rgb(52,52,51). */
export function shading(theta: number, p: number) {
  const a = (Math.abs(theta) * Math.PI) / 180;
  return {
    front: 0.32 * Math.sin(a) ** 1.4,
    back: 0.04 + 0.16 * (1 - Math.abs(theta) / 180),
    /** 0..1 position of the white streak across the front; it crosses once between p = 0.3 and 0.8. */
    streak: clamp((p - 0.3) / 0.5),
    crease: p > 0,
    /** Cast shadow height as a multiple of one face's height: 0.15 folded to 1.6 open. */
    cast: 0.15 + 1.45 * p,
  };
}

/** The sheet the counter follows: highest progress still below 1; if all are open, the most open. */
export function counterIndex(ps: readonly number[]): number {
  let best = -1;
  let bestP = -1;
  ps.forEach((p, i) => {
    if (p < 1 && p > bestP) {
      best = i;
      bestP = p;
    }
  });
  return best >= 0 ? best : ps.indexOf(Math.max(...ps));
}

/** What the fold maths needs to know about an event. */
export const sheetStateOf = (e: GiftEvent): SheetState => ({
  kind: e.kind,
  paidLater: e.matches.some((m) => m.paidLaterTx),
  unlocked: e.challenge?.unlocked,
});
