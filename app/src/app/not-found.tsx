import { Button } from "@/components/ui/Button";

/** The 404: the page folded away. A sheet that stays folded, and the ways back. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col items-center gap-6 px-[clamp(16px,4vw,64px)] py-24 text-center">
      <svg
        viewBox="0 0 220 150"
        className="w-56"
        aria-hidden="true"
        focusable="false"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <rect x="30" y="22" width="160" height="82" rx="20" fill="rgb(52 52 51 / .08)" transform="translate(0 6)" />
        <rect x="30" y="22" width="160" height="82" rx="20" fill="var(--gold)" stroke="var(--ink)" strokeWidth="2" />
        <text
          x="110"
          y="74"
          textAnchor="middle"
          fontSize="34"
          fontWeight="300"
          fill="var(--ink)"
          fontFamily="var(--font-display)"
        >
          404
        </text>
        <path d="M42 104 H178" stroke="var(--violet)" strokeWidth="3" />
        <rect x="42" y="106" width="136" height="6" rx="3" fill="var(--sky)" stroke="var(--ink)" strokeWidth="1.5" />
      </svg>
      <div className="flex flex-col gap-2">
        <h1 className="text-[clamp(32px,3.6vw,48px)] font-medium leading-[1.08]">This page folded away.</h1>
        <p className="text-body">We couldn’t find what you were looking for. Here’s the way back.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button href="/">Home</Button>
        <Button href="/explore" variant="secondary">
          Explore
        </Button>
        <Button href="/docs" variant="secondary">
          Docs
        </Button>
      </div>
    </main>
  );
}
