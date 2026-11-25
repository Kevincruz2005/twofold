"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** "On this page": the h2 headings of the current doc, with the one being read highlighted. */
export function Toc() {
  const path = usePathname();
  const [items, setItems] = useState<{ id: string; text: string }[]>([]);
  const [active, setActive] = useState("");
  useEffect(() => {
    const hs = Array.from(document.querySelectorAll<HTMLHeadingElement>(".doc h2[id]"));
    setItems(hs.map((h) => ({ id: h.id, text: h.textContent ?? "" })));
    const io = new IntersectionObserver(
      (es) => {
        const vis = es
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    hs.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [path]);
  if (items.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-24 hidden text-sm xl:block">
      <p className="mb-3 font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted">On this page</p>
      <ul className="flex flex-col gap-1.5 border-l border-line">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              aria-current={active === i.id ? "location" : undefined}
              className={`-ml-px block border-l-2 py-0.5 pl-3 ${active === i.id ? "border-ink font-medium text-ink" : "border-transparent text-body hover:text-ink"}`}
            >
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
