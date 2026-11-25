"use client";

import { createContext } from "react";

/** True where the wallet providers wrap the page from the start; false on lean pages, which load them on demand. */
export const WalletReadyContext = createContext(true);

/** Pages with no wallet hooks: they skip the wallet stack until someone reaches for it. */
export const isLeanPath = (path: string) =>
  path === "/" || path === "/proof" || path === "/tour" || path === "/docs" || path.startsWith("/docs/");
