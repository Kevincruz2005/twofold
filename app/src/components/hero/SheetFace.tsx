import type { CSSProperties, ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { amountText, short } from "@/lib/format";
import type { GiftEvent, MatchView } from "@/lib/feed";
import { sheetStateOf } from "@/lib/fold";
import { reasonText, seconds } from "./describe";
import styles from "./hero.module.css";

/** 1u = 1% of a sheet's width (what cqw would be); every size on a face is in u so faces scale with the sheet. */
const u = (n: number) => (n < 4 ? `max(9px, calc(var(--u) * ${n}))` : `calc(var(--u) * ${n})`);
/** A size that follows the sheet's width but never exceeds a share of its height, so big numbers can't outgrow a short sheet. */
const fit = (nWidth: number, kHeight: number) => `min(calc(var(--u) * ${nWidth}), calc(var(--hh) * ${kHeight}))`;
const mono = "font-mono uppercase tracking-[0.06em]";

const Usdc = ({ children, size, k }: { children: ReactNode; size: number; k: number }) => (
  <span className="tabular-nums" style={{ fontSize: fit(size, k) }}>
    {children}{" "}
    <span className="font-mono tracking-normal" style={{ fontSize: fit(size * 0.3, k * 0.3) }}>
      USDC
    </span>
  </span>
);

function GiftFace({ e }: { e: GiftEvent }) {
  const ink = e.kind === "challenge";
  const c = e.challenge;
  const dots = 144;
  const filled = c && c.goalMicro > 0n ? Number((BigInt(dots) * c.raisedMicro) / c.goalMicro) : 0;
  return (
    // header, body and footer stack in a column, so the amount can never run into the footer line
    <div
      className={`${styles.gift} ${ink ? styles.giftInk : ""} flex flex-col`}
      style={{ padding: `${u(4.5)} ${u(5)}` }}
    >
      <div className="flex shrink-0 items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 truncate font-medium" style={{ fontSize: u(4.4) }}>
          <Logo size={18} /> <span className="truncate">{e.causeName}</span>
        </span>
        <span className={`flex shrink-0 items-center gap-1.5 ${mono}`} style={{ fontSize: u(1.8) }}>
          {e.sample && <span className="rounded-full border border-current px-1.5 py-0.5 font-medium">Sample</span>}
          <span className="rounded-full border border-current/40 px-2 py-0.5">{e.chainName}</span>
        </span>
      </div>
      {c ? (
        <>
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5 py-1">
            <p className="shrink-0 font-display" style={{ fontSize: fit(5, 0.115), lineHeight: 1.15 }}>
              Challenge: {amountText(c.raisedMicro)} of {amountText(c.goalMicro)} USDC
            </p>
            <svg
              viewBox="0 0 240 60"
              preserveAspectRatio="xMinYMid meet"
              className="min-h-0 w-full flex-1"
              aria-hidden="true"
            >
              {Array.from({ length: dots }, (_, i) => (
                <circle
                  key={i}
                  cx={5 + (i % 24) * 10}
                  cy={5 + Math.floor(i / 24) * 10}
                  r="3.4"
                  fill={i < filled ? "var(--gold)" : "rgb(255 255 255 / .14)"}
                />
              ))}
            </svg>
          </div>
          <p className={`shrink-0 truncate ${mono}`} style={{ fontSize: u(1.9) }}>
            {c.perChain.length
              ? c.perChain.map((p) => `${p.chainName} ${amountText(p.raisedMicro)}`).join(" · ")
              : `${c.giftCount} gifts counted on Lasna`}
          </p>
        </>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 items-center font-light tracking-[-0.05em]">
            <Usdc size={15} k={0.3}>
              {amountText(e.amountMicro)}
            </Usdc>
          </div>
          <p
            className={`flex shrink-0 justify-between gap-2 normal-case tracking-normal ${mono}`}
            style={{ fontSize: u(2.4) }}
          >
            <span className="truncate">from {e.donor ? short(e.donor) : "—"}</span>
            <span className="shrink-0">{e.sample ? "illustration" : `tx ${short(e.giftTx!)}`}</span>
          </p>
        </>
      )}
    </div>
  );
}

function MatchFace({ e, m, compact, stamp }: { e: GiftEvent; m: MatchView; compact?: boolean; stamp?: string }) {
  return (
    <div className="flex h-full flex-col justify-between" style={{ padding: `${u(compact ? 3 : 4.5)} ${u(5)}` }}>
      <p className={`text-sky-text ${mono}`} style={{ fontSize: u(1.8) }}>
        Matched by {m.sponsorLabel}
      </p>
      <p className="font-light tracking-[-0.04em]">
        <Usdc size={compact ? 8 : 12} k={compact ? 0.2 : 0.26}>
          +{amountText(m.paidMicro)}
        </Usdc>
      </p>
      {!compact && (
        <p className="text-body" style={{ fontSize: u(2.6) }}>
          by Reactive{e.latencyMs !== undefined ? ` in ${seconds(e.latencyMs)}` : ""} · paid on Base Sepolia
        </p>
      )}
      <p className={`flex justify-between normal-case tracking-normal text-muted ${mono}`} style={{ fontSize: u(2.2) }}>
        <span>tx {short(m.paidLaterTx ?? m.tx)}</span>
        <span>{stamp ?? (e.sample ? "sample" : "receipt →")}</span>
      </p>
    </div>
  );
}

function OwedFace({ e, m }: { e: GiftEvent; m: MatchView }) {
  const until = m.owedUntil ? new Date(m.owedUntil * 1000).toISOString().slice(0, 10) : "—";
  return (
    <div
      className={`${styles.owed} flex h-full flex-col justify-between bg-gold-pale`}
      style={{ padding: `${u(4.5)} ${u(5)}` }}
    >
      <p className={`text-gold-text ${mono}`} style={{ fontSize: u(1.8) }}>
        Owed by {m.sponsorLabel}
      </p>
      <p className="font-light tracking-[-0.04em] text-gold-text">
        <Usdc size={12} k={0.26}>
          {amountText(e.amountMicro)}
        </Usdc>
      </p>
      <p className="text-gold-text" style={{ fontSize: u(2.6) }}>
        Paid automatically when the sponsor refills. Expires {until}.
      </p>
      <p className={`normal-case tracking-normal text-gold-text ${mono}`} style={{ fontSize: u(2.2) }}>
        {reasonText(m.reason)}
      </p>
    </div>
  );
}

function GrantFace({ e }: { e: GiftEvent }) {
  const c = e.challenge!;
  return (
    <div className="flex h-full flex-col justify-between" style={{ padding: `${u(4.5)} ${u(5)}` }}>
      <p className={`text-sky-text ${mono}`} style={{ fontSize: u(1.8) }}>
        Grant unlocked
      </p>
      <p className="font-light tracking-[-0.04em]">
        <Usdc size={12} k={0.26}>
          +{amountText(c.grantMicro)}
        </Usdc>
      </p>
      <p className="text-body" style={{ fontSize: u(2.6) }}>
        goal reached across {e.chainName}
      </p>
      <p className={`normal-case tracking-normal text-muted ${mono}`} style={{ fontSize: u(2.2) }}>
        {c.grantTx ? `tx ${short(c.grantTx)}` : "sample"}
      </p>
    </div>
  );
}

/** One sheet: a gift face on top, and below it the panel(s) that swing open to show the match. Decorative (aria-hidden). */
export function Sheet({ e, index }: { e: GiftEvent; index: number }) {
  const state = sheetStateOf(e);
  const opens =
    e.kind === "gift" || e.kind === "multi" || e.kind === "owed" || (e.kind === "challenge" && !!e.challenge?.unlocked);
  const matched = e.matches.filter((m) => m.status === "matched");
  const tri = e.kind === "multi" && matched.length >= 2;
  const half = { "--ph": "calc(var(--hh) / 2)" } as CSSProperties;
  const label =
    e.kind === "skipped"
      ? `No match: ${reasonText(e.matches[0]?.reason)}`
      : e.kind === "challenge" && !opens
        ? "Goal not reached yet"
        : "";

  const front = (
    <>
      {e.kind === "owed" && !state.paidLater ? (
        <OwedFace e={e} m={e.matches[0]!} />
      ) : e.kind === "challenge" ? (
        <GrantFace e={e} />
      ) : (
        <MatchFace
          e={e}
          m={matched[0] ?? e.matches[0]!}
          compact={tri}
          stamp={state.paidLater ? "paid later" : undefined}
        />
      )}
      <div className={styles.shadeFront} />
      <div className={styles.streak} />
    </>
  );
  const back = (
    <div className={styles.back}>
      <div className={styles.shadeBack} />
    </div>
  );

  return (
    <div data-sheet data-i={index} className={styles.sheet} aria-hidden="true">
      <div className={styles.cast} />
      {label ? <div className={styles.label}>{label}</div> : opens ? <div className={styles.strip} /> : null}
      {opens && (
        <div data-panel="1" className={`${styles.panel} ${tri ? "" : styles.panelLast}`} style={tri ? half : undefined}>
          <div className={styles.front}>
            {front}
            <div className={styles.crease} />
          </div>
          {back}
          {tri && (
            <div data-panel="2" className={`${styles.panel2} ${styles.panelLast}`}>
              <div className={styles.front}>
                <MatchFace e={e} m={matched[1]!} compact />
                <div className={styles.shadeFront} />
              </div>
              {back}
            </div>
          )}
        </div>
      )}
      <GiftFace e={e} />
    </div>
  );
}
