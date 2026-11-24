import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import "./globals.css";
import { Providers } from "./providers";

const description =
  "Promise to match every gift, and it keeps itself: matching gifts, challenge grants and team matches across Ethereum, Base and Unichain, run by Reactive Network.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Twofold",
  description,
  openGraph: { title: "Twofold", description, type: "website" },
  twitter: { card: "summary_large_image", title: "Twofold", description },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-neutral-900 antialiased">
        <Providers>
          <Header />
          {children}
        </Providers>
      </body>
    </html>
  );
}
