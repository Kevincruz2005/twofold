import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        beige: "var(--beige)",
        stone: "var(--stone)",
        line: "var(--line)",
        outline: "var(--outline)",
        ink: "var(--ink)",
        body: "var(--body)",
        muted: "var(--muted)",
        gold: {
          DEFAULT: "var(--gold)",
          light: "var(--gold-light)",
          pale: "var(--gold-pale)",
          text: "var(--gold-text)",
        },
        sky: { DEFAULT: "var(--sky)", light: "var(--sky-light)", pale: "var(--sky-pale)", text: "var(--sky-text)" },
        peach: "var(--peach)",
        mint: "var(--mint)",
        violet: "var(--violet)",
        ok: { DEFAULT: "var(--ok)", bg: "var(--ok-bg)" },
        warn: { DEFAULT: "var(--warn)", bg: "var(--warn-bg)" },
        err: { DEFAULT: "var(--err)", bg: "var(--err-bg)" },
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
