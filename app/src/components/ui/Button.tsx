import Link from "next/link";
import type { ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "fun";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.005em] transition duration-300 ease-spring disabled:pointer-events-none disabled:opacity-50";
const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-ink text-white hover:-translate-y-0.5 active:scale-[.97]",
  secondary: "border border-line bg-white text-ink hover:-translate-y-0.5 active:scale-[.97]",
  // the one gold button per page: presses down into its own shadow
  fun: "bg-gold text-ink shadow-fun hover:-translate-y-0.5 active:translate-y-1 active:shadow-none",
};
const SIZE = { md: "h-12 px-[22px] text-[15px]", sm: "h-10 px-4 text-sm" };

/** Class string for anything that should look like a button (links, RainbowKit's custom button). */
export const buttonClass = (variant: ButtonVariant = "primary", size: keyof typeof SIZE = "md") =>
  `${BASE} ${VARIANT[variant]} ${SIZE[size]}`;

type Common = {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: keyof typeof SIZE;
  className?: string;
  /** `false` skips Next's viewport prefetch (the hero's links would pull the wallet routes' JS on first paint). */
  prefetch?: boolean;
};

/** A pill button; pass `href` for a link, `onClick` / `type` for a button. */
export function Button(
  props: Common & { href?: string; onClick?: () => void; disabled?: boolean; type?: "button" | "submit" },
) {
  const cls = `${buttonClass(props.variant, props.size)} ${props.className ?? ""}`;
  if (props.href)
    return (
      <Link href={props.href} prefetch={props.prefetch} className={cls}>
        {props.children}
      </Link>
    );
  return (
    <button type={props.type ?? "button"} onClick={props.onClick} disabled={props.disabled} className={cls}>
      {props.children}
    </button>
  );
}
