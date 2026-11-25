import type { ReactNode } from "react";

const TONE = { info: "bg-sky-pale text-sky-text", warn: "bg-warn-bg text-warn", ok: "bg-ok-bg text-ok" } as const;

/** A short note set apart from the text. Tones are for emphasis only; the words carry the meaning. */
export function Callout({
  tone = "info",
  title,
  children,
}: {
  tone?: keyof typeof TONE;
  title?: string;
  children: ReactNode;
}) {
  return (
    <aside className={`not-doc my-6 rounded-btn p-4 text-[15px] leading-relaxed ${TONE[tone]}`}>
      {title && <p className="font-medium">{title}</p>}
      <div className="[&_a]:underline [&_code]:bg-white/60">{children}</div>
    </aside>
  );
}
