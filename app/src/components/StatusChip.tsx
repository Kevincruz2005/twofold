import { isWarning, type StatusLabel } from "@/lib/status";

/** The status chip: the label itself carries the meaning; colour only reinforces it. */
export function StatusChip({ status }: { status: StatusLabel }) {
  const warn = isWarning(status);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
        warn ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-300 bg-emerald-50 text-emerald-900"
      }`}
    >
      <span aria-hidden="true">{warn ? "◼" : "●"}</span>
      {status}
    </span>
  );
}
