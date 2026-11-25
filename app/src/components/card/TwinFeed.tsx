import { DEST_CHAIN, originById } from "@/lib/chains";
import { baseTxUrl, lasnaTxUrl, originTxUrl, short, usdc } from "@/lib/format";
import type { SkipReasonName, Twin } from "@/lib/state";

/** Plain-language skip reasons for the feed. */
export const SKIP_TEXT: Record<SkipReasonName | "Forgiven", string> = {
  Duplicate: "already handled",
  NotActive: "pledge was paused or ended",
  Expired: "after the end date",
  TargetNotWatched: "not a watched cause",
  BelowMinGift: "below the smallest gift matched",
  DonorExcluded: "from a matcher, a pledge or the cause itself",
  NotInCircle: "donor not in the circle",
  PeriodCapReached: "monthly cap reached",
  TotalCapReached: "total cap reached",
  InsufficientAllowance: "matcher's allowance too low",
  InsufficientBalance: "matcher's balance too low",
  TransferFailed: "the USDC transfer failed",
  DonorCapReached: "this donor reached the per-donor cap",
  OwedExpired: "owed, but not refilled within 14 days",
  Forgiven: "owed, then released by the matcher",
};

/** A tiny coin: gold = the gift, sky = a match, dashed = owed, grey = skipped. Meaning is always also in the words. */
const Dot = ({ tone }: { tone: "gift" | "match" | "owed" | "skipped" }) => (
  <span
    aria-hidden="true"
    className={`mr-2 inline-block h-2.5 w-2.5 rounded-full border border-ink/60 align-middle ${
      { gift: "bg-gold", match: "bg-sky", owed: "border-dashed bg-gold-pale", skipped: "bg-line" }[tone]
    }`}
  />
);

export function TwinFeed({ twins, limit }: { twins: Twin[]; limit?: number }) {
  const shown = limit ? twins.slice(0, limit) : twins;
  if (shown.length === 0) return <p className="text-sm text-muted">No gifts yet. The first one will appear here.</p>;
  return (
    <ul
      className="flex flex-col divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-white"
      aria-label="Gifts and their matches"
    >
      {shown.map((t) => {
        const origin = originById(t.originChainId);
        return (
          <li
            key={`${t.key}-${t.tx}`}
            className="grid grid-cols-1 gap-1 p-3 text-sm sm:grid-cols-[1fr_auto_1fr] sm:items-center"
          >
            <span>
              <Dot tone="gift" />
              <a className="font-medium underline-offset-4 hover:underline" href={`/g/${t.originChainId}/${t.giftTx}`}>
                gift {usdc(t.giftAmount)}
              </a>{" "}
              · {origin?.label ?? `chain ${t.originChainId}`} ·{" "}
              <a
                className="font-mono underline"
                href={originTxUrl(t.originChainId, t.giftTx)}
                target="_blank"
                rel="noreferrer"
              >
                {short(t.giftTx)}
              </a>
            </span>
            <span aria-hidden="true" className="hidden text-center text-muted sm:block">
              ⇄
            </span>
            <span>
              <Dot tone={t.outcome.kind === "matched" ? "match" : t.outcome.kind === "owed" ? "owed" : "skipped"} />
              {t.outcome.kind === "matched" ? (
                <span className="font-medium">
                  match {usdc(t.outcome.amount)}
                  {t.outcome.late && <span className="font-normal text-muted"> · paid when funds returned</span>}
                </span>
              ) : t.outcome.kind === "owed" ? (
                <span className="font-medium text-warn">
                  owed: the {t.outcome.short === "balance" ? "matcher's USDC balance" : "allowance"} ran short. Paid
                  automatically on a refill, until {new Date(t.outcome.owedUntil * 1000).toISOString().slice(0, 10)}
                </span>
              ) : (
                <span className="font-medium text-warn">skipped: {SKIP_TEXT[t.outcome.reason]}</span>
              )}{" "}
              · {DEST_CHAIN.name} ·{" "}
              <a className="font-mono underline" href={baseTxUrl(t.tx)} target="_blank" rel="noreferrer">
                {short(t.tx)}
              </a>
              {t.forwardedTx && (
                <>
                  {" "}
                  <span className="text-muted">via Lasna</span>{" "}
                  <a
                    className="font-mono text-muted underline"
                    href={lasnaTxUrl(t.forwardedTx)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {short(t.forwardedTx)}
                  </a>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
