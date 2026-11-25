import type { ReactNode } from "react";

const TONE = {
  neutral: "bg-stone text-ink",
  gold: "bg-gold-pale text-gold-text",
  sky: "bg-sky-light text-sky-text",
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  err: "bg-err-bg text-err",
  outline: "border border-line bg-white text-body",
} as const;

/** A 28px chip. Meaning always lives in the words; the tone only reinforces it. */
export function Chip({
  tone = "neutral",
  children,
  dot,
}: {
  tone?: keyof typeof TONE;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span className={`inline-flex h-7 items-center gap-1.5 rounded-chip px-2.5 text-xs font-medium ${TONE[tone]}`}>
      {dot && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-gold" />}
      {children}
    </span>
  );
}

/** Always visible in the nav: Twofold only runs on testnets. */
export const TestnetChip = () => (
  <Chip tone="gold" dot>
    Testnet
  </Chip>
);
