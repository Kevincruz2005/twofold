"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { lightTheme, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import type { ReactNode } from "react";
import { WagmiProvider } from "wagmi";
import { wagmiConfig } from "@/lib/wagmi";

/** Ink accent: RainbowKit's default blue fails WCAG AA contrast with white text (4.17:1); ink on white is 12.5:1. */
const theme = lightTheme({ accentColor: "#343433", accentColorForeground: "#ffffff", borderRadius: "large" });

/** The wallet stack (wagmi + RainbowKit + its stylesheet). Loaded as its own chunk; pages without wallet UI load it late. */
export default function WalletRoot({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <RainbowKitProvider theme={theme}>{children}</RainbowKitProvider>
    </WagmiProvider>
  );
}
