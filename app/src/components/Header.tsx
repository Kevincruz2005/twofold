"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import Link from "next/link";

export function Header() {
  return (
    <header className="border-b border-neutral-200">
      <nav className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3" aria-label="Main">
        <Link href="/" className="text-lg font-semibold">
          Twofold
        </Link>
        <div className="flex flex-wrap items-center gap-4 text-sm">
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
          <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
        </div>
      </nav>
    </header>
  );
}
