"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { isLeanPath, WalletReadyContext } from "@/components/wallet/ready";

const WalletRoot = dynamic(() => import("@/components/wallet/WalletRoot"));

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 4_000 } } }));
  const lean = isLeanPath(usePathname());
  return (
    <QueryClientProvider client={queryClient}>
      <WalletReadyContext.Provider value={!lean}>
        {lean ? children : <WalletRoot>{children}</WalletRoot>}
      </WalletReadyContext.Provider>
    </QueryClientProvider>
  );
}
