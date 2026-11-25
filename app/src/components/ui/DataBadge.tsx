import { Chip } from "./Chip";

export type BadgeKind = "LIVE" | "MIXED" | "SAMPLE";

/** Says where the numbers on screen come from. It is rendered from the same value the feed was built with. */
export function DataBadge({ kind, liveCount, total = 6 }: { kind: BadgeKind; liveCount?: number; total?: number }) {
  const text =
    kind === "LIVE"
      ? "LIVE · read from chain"
      : kind === "MIXED"
        ? `MIXED · ${liveCount ?? 0} of ${total} from chain`
        : "SAMPLE · illustration";
  return (
    <span data-badge={kind}>
      <Chip tone={kind === "SAMPLE" ? "outline" : "sky"}>{text}</Chip>
    </span>
  );
}
