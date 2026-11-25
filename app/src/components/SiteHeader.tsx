"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext, useEffect, useState } from "react";
import { TwinMark } from "./motion/TwinMark";
import { WalletReadyContext } from "./wallet/ready";
import { buttonClass } from "./ui/Button";
import { TestnetChip } from "./ui/Chip";

const LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/new", label: "Make a promise" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/tour", label: "Tour" },
  { href: "/proof", label: "Proof" },
  { href: "/docs", label: "Docs" },
];

function ConnectStub({ onClick, onIntent }: { onClick?: () => void; onIntent?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      className={buttonClass("primary", "sm")}
      aria-label="Connect wallet"
    >
      <span className="hidden sm:inline">Connect wallet</span>
      <span className="sm:hidden">Connect</span>
    </button>
  );
}

const loading = () => <ConnectStub />;
const WalletRoot = dynamic(() => import("./wallet/WalletRoot"), { ssr: false, loading });
const LazyPill = dynamic(() => import("./wallet/WalletPillLive"), { ssr: false, loading });
const EagerPill = dynamic(() => import("./wallet/WalletPillLive"));

/** Same button as the live pill, with no wallet code behind it: the stack loads on first use (or at once for a returning wallet). */
function LeanPill() {
  const [want, setWant] = useState<"" | "idle" | "click">("");
  useEffect(() => {
    let returning = false;
    try {
      returning = !!localStorage.getItem("wagmi.recentConnectorId");
    } catch {
      /* storage blocked: wait for a click */
    }
    if (!returning) return;
    const id = window.setTimeout(() => setWant((w) => w || "idle"), 1500);
    return () => window.clearTimeout(id);
  }, []);
  if (want)
    return (
      <WalletRoot>
        <LazyPill openOnMount={want === "click"} />
      </WalletRoot>
    );
  return <ConnectStub onClick={() => setWant("click")} onIntent={() => void import("./wallet/WalletRoot")} />;
}

function WalletPill() {
  return useContext(WalletReadyContext) ? <EagerPill /> : <LeanPill />;
}

export function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setMenu(false), [path]);

  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  return (
    <header
      className={`sticky top-0 z-40 bg-beige/85 backdrop-blur-md transition-colors ${scrolled ? "border-b border-line" : "border-b border-transparent"}`}
    >
      <nav
        className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-[clamp(16px,4vw,64px)]"
        aria-label="Main"
      >
        <Link
          href="/"
          className="group flex items-center gap-2 font-display text-[22px] font-medium tracking-[-0.02em] text-ink"
        >
          <TwinMark />
          Twofold
        </Link>
        <ul className="hidden items-center gap-8 text-sm font-medium lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active(l.href) ? "page" : undefined}
                className={`underline-offset-[6px] hover:underline ${active(l.href) ? "text-ink underline" : "text-body"}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2 sm:gap-3">
          <TestnetChip />
          <WalletPill />
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white lg:hidden"
            aria-expanded={menu}
            aria-controls="mobile-menu"
            aria-label={menu ? "Close menu" : "Open menu"}
            onClick={() => setMenu((m) => !m)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            >
              {menu ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M3 5h12M3 9h12M3 13h12" />}
            </svg>
          </button>
        </div>
      </nav>
      {menu && (
        <ul
          id="mobile-menu"
          className="mx-[clamp(16px,4vw,64px)] mb-3 flex flex-col rounded-tile bg-white p-3 shadow-float lg:hidden"
        >
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active(l.href) ? "page" : undefined}
                className="flex min-h-11 items-center rounded-btn px-4 text-base font-medium text-ink hover:bg-stone"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
