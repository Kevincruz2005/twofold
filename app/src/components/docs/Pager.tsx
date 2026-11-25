"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOC_PAGES } from "./pages";

/** Previous and next page, in the order of the sidebar. */
export function Pager() {
  const path = usePathname();
  const i = DOC_PAGES.findIndex((p) => p.href === path);
  const prev = i > 0 ? DOC_PAGES[i - 1] : undefined;
  const next = i >= 0 && i < DOC_PAGES.length - 1 ? DOC_PAGES[i + 1] : undefined;
  const card =
    "flex flex-1 flex-col gap-1 rounded-btn border border-line bg-white p-4 hover:-translate-y-0.5 transition duration-300 ease-spring";
  return (
    <nav aria-label="Previous and next" className="mt-16 flex flex-wrap gap-4">
      {prev ? (
        <Link href={prev.href} className={card}>
          <span className="text-xs text-muted">← Previous</span>
          <span className="font-medium text-ink">{prev.title}</span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
      {next && (
        <Link href={next.href} className={`${card} text-right`}>
          <span className="text-xs text-muted">Next →</span>
          <span className="font-medium text-ink">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}
