"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import Link from "next/link";
import { Logo } from "./Logo";

export function Header() {
  return (
    <header className="border-b border-neutral-200">
      <nav
        className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
        aria-label="Main"
      >
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
          <Logo />
          Twofold
        </Link>
        {/* on phones the links take their own row under the logo and the wallet button */}
        <div className="order-3 flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:order-none sm:w-auto">
          <Link href="/tour" className="underline-offset-4 hover:underline">
            60-second check
          </Link>
          <Link href="/proof" className="underline-offset-4 hover:underline">
            Proof
          </Link>
          <Link href="/g" className="underline-offset-4 hover:underline">
            My gift
          </Link>
          <Link href="/new" className="underline-offset-4 hover:underline">
            New pledge
          </Link>
          <Link href="/me" className="underline-offset-4 hover:underline">
            My pledges
          </Link>
        </div>
        <div className="order-2 sm:order-none">
          <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
        </div>
      </nav>
    </header>
  );
}
