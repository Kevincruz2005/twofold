import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocsNav } from "@/components/docs/DocsNav";
import { Pager } from "@/components/docs/Pager";
import { Toc } from "@/components/docs/Toc";

export const metadata: Metadata = {
  title: { default: "Docs · Twofold", template: "%s · Twofold docs" },
  description: "How Twofold works, for sponsors, donors and causes, and how to verify it yourself.",
};

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-[clamp(16px,4vw,64px)] py-10 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_200px]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <DocsNav />
      </aside>
      <main className="min-w-0 max-w-[760px]">
        <article className="doc">{children}</article>
        <Pager />
      </main>
      <Toc />
    </div>
  );
}
