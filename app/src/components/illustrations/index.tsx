import type { ReactNode } from "react";

/**
 * Flat illustrations: palette fills, a 2px ink outline, rounded joins and a solid offset shadow. Always decorative.
 * Each is an inline SVG so there are no image files; `bob` classes in globals.css give them a small hover motion.
 */
const INK = "var(--ink)";
const SHADOW = "rgb(52 52 51 / .08)";

function Svg({ w, h, children, className = "" }: { w: number; h: number; children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`w-full ${className}`}
      aria-hidden="true"
      focusable="false"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {children}
    </svg>
  );
}

/** A coin: gold = the gift, sky = the match, dashed = owed. */
export function Coin({
  x,
  y,
  r = 28,
  kind = "gift",
  label,
}: {
  x: number;
  y: number;
  r?: number;
  kind?: "gift" | "match" | "owed";
  label?: string;
}) {
  const fill = kind === "gift" ? "var(--gold)" : kind === "match" ? "var(--sky)" : "var(--gold-pale)";
  return (
    <g>
      <circle cx={x} cy={y + 5} r={r} fill={SHADOW} />
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={fill}
        stroke={INK}
        strokeWidth="2"
        strokeDasharray={kind === "owed" ? "5 5" : undefined}
      />
      <circle cx={x} cy={y} r={r * 0.68} stroke={INK} strokeWidth="1.5" opacity=".35" />
      <path
        d={`M ${x - r * 0.45} ${y - r * 0.5} A ${r * 0.7} ${r * 0.7} 0 0 1 ${x + r * 0.1} ${y - r * 0.7}`}
        stroke="#fff"
        strokeWidth="2.5"
        opacity=".7"
      />
      {label && (
        <text
          x={x}
          y={y + 5}
          textAnchor="middle"
          fontSize={r * 0.5}
          fontWeight="600"
          fill={INK}
          stroke="none"
          fontFamily="var(--font-mono)"
        >
          {label}
        </text>
      )}
    </g>
  );
}

const Chip = ({ x, y, text }: { x: number; y: number; text: string }) => (
  <g>
    <rect x={x} y={y} width="46" height="24" rx="12" fill="var(--white)" stroke={INK} strokeWidth="2" />
    <text
      x={x + 23}
      y={y + 16.5}
      textAnchor="middle"
      fontSize="12"
      fontWeight="600"
      fill={INK}
      stroke="none"
      fontFamily="var(--font-mono)"
    >
      {text}
    </text>
  </g>
);

/** Gold coin and sky coin with a 1:1 chip. */
export function CoinPair() {
  return (
    <Svg w={320} h={150} className="bob-group">
      <g className="bob">
        <Coin x={110} y={80} r={44} kind="gift" />
      </g>
      <g className="bob bob-late">
        <Coin x={190} y={70} r={44} kind="match" />
      </g>
      <Chip x={135} y={4} text="1:1" />
    </Svg>
  );
}

/** A grid of dots, `filled` of them in gold (the challenge goal filling up). */
export function DotField({ cols = 20, rows = 5, filled }: { cols?: number; rows?: number; filled: number }) {
  return (
    <Svg w={cols * 14} h={rows * 14}>
      {Array.from({ length: cols * rows }, (_, i) => (
        <circle
          key={i}
          cx={7 + (i % cols) * 14}
          cy={7 + Math.floor(i / cols) * 14}
          r="4.6"
          fill={i < filled ? "var(--gold)" : "var(--line)"}
          stroke={i < filled ? INK : "none"}
          strokeWidth="1.2"
        />
      ))}
    </Svg>
  );
}

/** A ring of small coins: the circle of addresses a team match listens to. */
export function CoinRing() {
  const n = 10;
  return (
    <Svg w={200} h={150}>
      <circle cx="100" cy="75" r="52" stroke={INK} strokeWidth="1.5" strokeDasharray="3 6" opacity=".4" />
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return (
          <Coin
            key={i}
            x={100 + Math.cos(a) * 52}
            y={75 + Math.sin(a) * 52}
            r={11}
            kind={i % 3 === 0 ? "match" : "gift"}
          />
        );
      })}
      <Coin x={100} y={75} r={16} kind="match" />
    </Svg>
  );
}

/** Two sky coins over one gold coin: several sponsors matching one gift. */
export function CoinStack() {
  return (
    <Svg w={220} h={130}>
      <Coin x={110} y={86} r={32} kind="gift" />
      <g className="bob">
        <Coin x={72} y={42} r={26} kind="match" />
      </g>
      <g className="bob bob-late">
        <Coin x={148} y={42} r={26} kind="match" />
      </g>
    </Svg>
  );
}

/** Three short sliders: caps per gift, per month and per donor. */
export function Sliders() {
  const rows = [
    { y: 28, v: 0.7 },
    { y: 64, v: 0.4 },
    { y: 100, v: 0.85 },
  ];
  return (
    <Svg w={220} h={130}>
      {rows.map((r) => (
        <g key={r.y}>
          <rect x="16" y={r.y - 4} width="188" height="8" rx="4" fill="var(--line)" />
          <rect x="16" y={r.y - 4} width={188 * r.v} height="8" rx="4" fill="var(--sky)" />
          <circle cx={16 + 188 * r.v} cy={r.y} r="11" fill="var(--white)" stroke={INK} strokeWidth="2" />
        </g>
      ))}
    </Svg>
  );
}

/** A wallet card sending one coin to a cause: donors install nothing. */
export function WalletCoin() {
  return (
    <Svg w={240} h={130}>
      <rect x="14" y="40" width="112" height="72" rx="14" fill={SHADOW} transform="translate(0 5)" />
      <rect x="14" y="40" width="112" height="72" rx="14" fill="var(--peach)" stroke={INK} strokeWidth="2" />
      <rect x="86" y="68" width="40" height="22" rx="8" fill="var(--white)" stroke={INK} strokeWidth="2" />
      <circle cx="104" cy="79" r="3.5" fill={INK} />
      <path d="M134 76 C 160 76 168 62 192 62" stroke={INK} strokeWidth="2" strokeDasharray="2 7" />
      <g className="bob">
        <Coin x={176} y={44} r={20} kind="gift" />
      </g>
      <rect x="198" y="58" width="30" height="40" rx="8" fill="var(--mint)" stroke={INK} strokeWidth="2" />
    </Svg>
  );
}

/** Three chain lanes merging into one: Reactive watches all three. */
export function Lanes() {
  return (
    <Svg w={260} h={130}>
      {[26, 65, 104].map((y, i) => (
        <g key={y}>
          <path d={`M10 ${y} H110 C 150 ${y} 150 65 190 65 H250`} stroke={INK} strokeWidth="2" fill="none" />
          <path
            d={`M10 ${y} H110 C 150 ${y} 150 65 190 65 H250`}
            stroke={i === 1 ? "var(--sky)" : "var(--gold)"}
            strokeWidth="6"
            opacity=".55"
            fill="none"
          />
          <circle cx={30 + i * 14} cy={y} r="7" fill="var(--gold)" stroke={INK} strokeWidth="1.8" className="flow" />
        </g>
      ))}
      <circle cx="250" cy="65" r="9" fill="var(--sky)" stroke={INK} strokeWidth="2" />
    </Svg>
  );
}

/** A clock: Cron wakes the contract up. */
export function Clock() {
  return (
    <Svg w={120} h={120}>
      <circle cx="60" cy="66" r="44" fill={SHADOW} />
      <circle cx="60" cy="60" r="44" fill="var(--white)" stroke={INK} strokeWidth="2" />
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d="M60 22 V30" stroke={INK} strokeWidth="2" transform={`rotate(${a} 60 60)`} />
      ))}
      <path d="M60 60 V36" stroke={INK} strokeWidth="3" className="hand" />
      <path d="M60 60 L78 70" stroke={INK} strokeWidth="3" />
      <circle cx="60" cy="60" r="4" fill="var(--gold)" stroke={INK} strokeWidth="2" />
    </Svg>
  );
}

/** Two switches: subscriptions start and stop with each promise. */
export function Switches() {
  return (
    <Svg w={160} h={110}>
      <rect x="20" y="16" width="100" height="36" rx="18" fill="var(--sky)" stroke={INK} strokeWidth="2" />
      <circle cx="102" cy="34" r="13" fill="var(--white)" stroke={INK} strokeWidth="2" />
      <rect x="40" y="62" width="100" height="36" rx="18" fill="var(--line)" stroke={INK} strokeWidth="2" />
      <circle cx="58" cy="80" r="13" fill="var(--white)" stroke={INK} strokeWidth="2" />
    </Svg>
  );
}
