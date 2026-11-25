import type { ReactNode } from "react";

/** A 32px-radius bento tile. `tone` picks the fill; use white tiles on stone/ink bands and stone tiles on beige. */
export function Tile({
  children,
  tone = "stone",
  className = "",
}: {
  children: ReactNode;
  tone?: "stone" | "white" | "gold" | "sky";
  className?: string;
}) {
  const fill = { stone: "bg-stone", white: "bg-white", gold: "bg-gold-pale", sky: "bg-sky-pale" }[tone];
  return <div className={`rounded-[24px] p-6 md:rounded-tile md:p-8 ${fill} ${className}`}>{children}</div>;
}

/** A kicker (mono, uppercase) above a section heading. */
export function SectionHeading({ kicker, children, id }: { kicker?: string; children: ReactNode; id?: string }) {
  return (
    <div className="flex flex-col gap-3">
      {kicker && <p className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted">{kicker}</p>}
      <h2 id={id} className="text-[clamp(30px,3vw,44px)] font-medium leading-[1.1]">
        {children}
      </h2>
    </div>
  );
}
