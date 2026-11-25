import type { Config } from "tailwindcss";

/** A CSS-variable colour that still supports Tailwind's `/50` opacity modifiers (via color-mix). */
const c =
  (name: string) =>
  ({ opacityValue }: { opacityValue?: string }) =>
    opacityValue === undefined || opacityValue === "1"
      ? `var(--${name})`
      : `color-mix(in srgb, var(--${name}) calc(${opacityValue} * 100%), transparent)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        beige: c("beige"),
        stone: c("stone"),
        line: c("line"),
        outline: c("outline"),
        ink: c("ink"),
        body: c("body"),
        muted: c("muted"),
        gold: {
          DEFAULT: c("gold"),
          light: c("gold-light"),
          pale: c("gold-pale"),
          text: c("gold-text"),
        },
        sky: { DEFAULT: c("sky"), light: c("sky-light"), pale: c("sky-pale"), text: c("sky-text") },
        peach: c("peach"),
        mint: c("mint"),
        violet: { DEFAULT: c("violet"), pale: c("violet-pale"), text: c("violet-text"), light: c("violet-light") },
        ok: { DEFAULT: c("ok"), bg: c("ok-bg") },
        warn: { DEFAULT: c("warn"), bg: c("warn-bg") },
        err: { DEFAULT: c("err"), bg: c("err-bg") },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { chip: "8px", btn: "12px", tile: "32px" },
      boxShadow: {
        float: "0 1px 0 rgba(52,52,51,.04), 0 12px 32px rgba(52,52,51,.10)",
        offset: "0 6px 0 rgba(52,52,51,.08)",
        fun: "0 4px 0 #343433",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(.34,1.56,.64,1)",
        out: "cubic-bezier(.2,.8,.2,1)",
      },
    },
  },
  plugins: [],
};

export default config;
