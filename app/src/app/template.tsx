import type { ReactNode } from "react";

/** A template re-mounts on every navigation, so each page unfolds in. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-unfold">{children}</div>;
}
