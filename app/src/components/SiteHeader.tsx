"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { buttonClass } from "./ui/Button";
import { TestnetChip } from "./ui/Chip";

const LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/new", label: "Make a promise" },
  { href: "/tour", label: "Tour" },
  { href: "/proof", label: "Proof" },
  { href: "/docs", label: "Docs" },
];

/** Wallet pill, top-right. Connected: chain dot + address, with a small menu to My promises and the wallet modal. */
function WalletPill() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <ConnectButton.Custom>
      {({ account, chain, mounted, openConnectModal, openChainModal, openAccountModal }) => {
        const ready = mounted;
        if (!ready || !account || !chain)
          return (
            <button
              type="button"
              onClick={openConnectModal}
              disabled={!ready}
              className={buttonClass("primary", "sm")}
              aria-label="Connect wallet"
            >
              <span className="hidden sm:inline">Connect wallet</span>
              <span className="sm:hidden">Connect</span>
            </button>
          );
        if (chain.unsupported)
          return (
            <button type="button" onClick={openChainModal} className={buttonClass("secondary", "sm")}>
              Wrong network
            </button>
          );
        return (
          <div ref={box} className="relative">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-haspopup="true"
              className={buttonClass("primary", "sm")}
            >
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-gold" />
              {account.displayName}
            </button>
            {open && (
              <div className="absolute right-0 top-12 z-50 flex w-52 flex-col gap-1 rounded-btn bg-white p-2 text-sm shadow-float">
                <Link
                  href="/me"
                  onClick={() => setOpen(false)}
                  className="rounded-chip px-3 py-2.5 text-ink hover:bg-stone"
                >
                  My promises
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openAccountModal();
                  }}
                  className="rounded-chip px-3 py-2.5 text-left text-ink hover:bg-stone"
                >
                  Wallet and disconnect
                </button>
              </div>
            )}
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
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
          className="flex items-center gap-2 font-display text-[22px] font-medium tracking-[-0.02em] text-ink"
        >
          <Logo />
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
          {[...LINKS, { href: "/me", label: "My promises" }].map((l) => (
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
