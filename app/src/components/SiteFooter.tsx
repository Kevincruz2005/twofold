import Link from "next/link";
import { Logo } from "./Logo";

const COLUMNS = [
  {
    title: "App",
    links: [
      ["/explore", "Explore"],
      ["/new", "Make a promise"],
      ["/new/challenge", "Offer a challenge"],
      ["/g", "Was my gift matched?"],
    ],
  },
  {
    title: "Proof",
    links: [
      ["/tour", "The 60-second check"],
      ["/proof", "Soak and verification"],
      ["/docs/verify", "Verify it yourself"],
      ["/docs/contracts", "Contracts"],
    ],
  },
  {
    title: "Learn",
    links: [
      ["/docs", "Docs"],
      ["/docs/how-it-works", "How it works"],
      ["/docs/sponsors", "For sponsors"],
      ["/docs/limits", "Limits and safety"],
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-stone">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-[clamp(16px,4vw,64px)] py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 font-display text-xl font-medium text-ink">
            <Logo /> Twofold
          </p>
          <p className="max-w-xs text-sm text-body">
            Promise to match every gift, and it keeps itself. Testnet only, unaudited, USDC only.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title} className="flex flex-col gap-2 text-sm">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted">{c.title}</p>
            {c.links.map(([href, label]) => (
              <Link key={href} href={href} className="text-body underline-offset-4 hover:underline">
                {label}
              </Link>
            ))}
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-[clamp(16px,4vw,64px)] py-5 text-xs text-muted">
          <span>Built for the Reactive Omni Buildathon. Testnet only.</span>
          <a href="https://github.com/Kevincruz2005/twofold" className="underline-offset-4 hover:underline">
            Source on GitHub
          </a>
        </p>
      </div>
    </footer>
  );
}
