"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOC_PAGES } from "./pages";

/** The docs sidebar. On phones it is a collapsible list above the page. */
export function DocsNav() {
  const path = usePathname();
  const list = (
    <ul className="flex flex-col gap-0.5 text-sm">
      {DOC_PAGES.map((p) => {
        const on = p.href === path;
        return (
          <li key={p.href}>
            <Link
              href={p.href}
              aria-current={on ? "page" : undefined}
              className={`block rounded-btn px-3 py-2 ${on ? "bg-white font-medium text-ink shadow-float" : "text-body hover:bg-stone"}`}
            >
              {p.title}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <nav aria-label="Docs">
      <details className="rounded-btn border border-line bg-white p-2 lg:hidden">
        <summary className="cursor-pointer px-2 py-2 text-sm font-medium text-ink">Docs menu</summary>
        <div className="pt-2">{list}</div>
      </details>
      <div className="hidden lg:block">
        <p className="mb-3 px-3 font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted">Docs</p>
        {list}
      </div>
    </nav>
  );
}
