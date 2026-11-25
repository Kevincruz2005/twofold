import { DEST_CHAIN, originById } from "@/lib/chains";
import { amountText, baseTxUrl, lasnaTxUrl, originTxUrl, short } from "@/lib/format";
import { SKIP_TEXT } from "@/lib/skipText";
import type { Twin } from "@/lib/state";

const link = "font-mono underline underline-offset-2";
const kicker = "font-mono text-[11px] font-medium uppercase tracking-[0.06em]";

/**
 * One gift and its match as a small open sheet: a gold half (the gift) and a half for the outcome (sky = matched, dashed
 * gold = owed, grey = not matched), hinged by a violet seam, the colour of Reactive. Every number is also in words.
 */
export function TwinSheet({ t }: { t: Twin }) {
  const origin = originById(t.originChainId);
  const o = t.outcome;
  const half =
    o.kind === "matched"
      ? "bg-gradient-to-b from-sky-pale to-sky-light text-ink"
      : o.kind === "owed"
        ? "border-dashed bg-gold-pale text-gold-text"
        : "bg-stone text-ink";
  return (
    <li data-reveal className="relative grid overflow-hidden rounded-[20px] border border-line bg-white sm:grid-cols-2">
      <div className="flex flex-col gap-1.5 bg-gradient-to-br from-gold-light to-gold p-4 text-ink">
        <p className={kicker}>Gift · {origin?.short ?? `chain ${t.originChainId}`}</p>
        <p className="font-light leading-none tracking-[-0.04em] tabular-nums">
          <span className="text-4xl">{amountText(t.giftAmount)}</span>{" "}
          <span className="font-mono text-xs tracking-normal">USDC</span>
        </p>
        <p className="text-sm">
          from <span className="font-mono">{short(t.donor)}</span> ·{" "}
          <a className={link} href={originTxUrl(t.originChainId, t.giftTx)} target="_blank" rel="noreferrer">
            {short(t.giftTx)}
          </a>
        </p>
      </div>
      <div className={`flex flex-col gap-1.5 border-t-2 border-violet p-4 sm:border-l-2 sm:border-t-0 ${half}`}>
        <p className={kicker}>
          {o.kind === "matched"
            ? o.late
              ? "Match · paid later"
              : "Match"
            : o.kind === "owed"
              ? "Owed"
              : "Not matched"}
        </p>
        {o.kind === "matched" ? (
          <p className="font-light leading-none tracking-[-0.04em] tabular-nums">
            <span className="text-4xl">+{amountText(o.amount)}</span>{" "}
            <span className="font-mono text-xs tracking-normal">USDC</span>
          </p>
        ) : o.kind === "owed" ? (
          <p className="text-base font-medium">
            The {o.short === "balance" ? "sponsor’s USDC balance" : "allowance"} ran short. Paid automatically on a
            refill, until {new Date(o.owedUntil * 1000).toISOString().slice(0, 10)}.
          </p>
        ) : (
          <p className="text-base font-medium">{SKIP_TEXT[o.reason]}</p>
        )}
        <p className="text-sm">
          {DEST_CHAIN.name} ·{" "}
          <a className={link} href={baseTxUrl(t.tx)} target="_blank" rel="noreferrer">
            {short(t.tx)}
          </a>
          {t.forwardedTx && (
            <>
              {" "}
              via Lasna{" "}
              <a className={link} href={lasnaTxUrl(t.forwardedTx)} target="_blank" rel="noreferrer">
                {short(t.forwardedTx)}
              </a>
            </>
          )}{" "}
          ·{" "}
          <a className="font-medium underline underline-offset-2" href={`/g/${t.originChainId}/${t.giftTx}`}>
            receipt →
          </a>
        </p>
      </div>
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 hidden h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-violet sm:block"
      />
    </li>
  );
}
