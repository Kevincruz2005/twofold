import { isWarning, type StatusLabel } from "@/lib/status";

/** The status chip: the label itself carries the meaning; icon and colour only reinforce it. */
export function StatusChip({ status }: { status: StatusLabel }) {
  const warn = isWarning(status);
  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-chip px-2.5 text-xs font-medium ${
        warn ? "bg-warn-bg text-warn" : "bg-ok-bg text-ok"
      }`}
    >
      <span aria-hidden="true">{warn ? "◼" : "●"}</span>
      {status}
    </span>
  );
}
