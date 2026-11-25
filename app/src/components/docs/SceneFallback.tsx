/** The same story as one still picture: three lanes into Lasna, then a callback to the pledge and a match to the cause. */
export function SceneFallback() {
  return (
    <div
      className="relative aspect-[4/3] w-full overflow-hidden grain rounded-[24px] bg-stone sm:aspect-[16/9]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 600 300" className="h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {[70, 150, 230].map((y, i) => (
          <g key={y}>
            <path d={`M30 ${y} H220`} stroke="var(--line)" strokeWidth="6" />
            <circle cx={90 + i * 30} cy={y} r="14" fill="var(--gold)" stroke="var(--ink)" strokeWidth="2" />
            <text x="30" y={y - 16} fontSize="12" fill="var(--body)" fontFamily="var(--font-mono)">
              {["Ethereum", "Base", "Unichain"][i]}
            </text>
          </g>
        ))}
        <circle cx="300" cy="150" r="52" stroke="var(--ink)" strokeWidth="14" />
        <circle cx="300" cy="150" r="52" stroke="var(--violet)" strokeWidth="9" />
        <circle cx="300" cy="150" r="20" fill="var(--sky)" stroke="var(--ink)" strokeWidth="2" />
        <text x="300" y="232" textAnchor="middle" fontSize="12" fill="var(--violet-text)" fontFamily="var(--font-mono)">
          Reactive · Lasna
        </text>
        <path d="M352 140 C 400 90 430 80 470 80" stroke="var(--violet)" strokeWidth="3" strokeDasharray="2 8" />
        <rect x="470" y="50" width="110" height="60" rx="12" fill="var(--white)" stroke="var(--ink)" strokeWidth="2" />
        <text x="525" y="86" textAnchor="middle" fontSize="12" fill="var(--ink)" fontFamily="var(--font-mono)">
          Pledge on Base
        </text>
        <path d="M525 112 V 190" stroke="var(--ink)" strokeWidth="2" strokeDasharray="2 6" />
        <circle cx="525" cy="150" r="14" fill="var(--sky)" stroke="var(--ink)" strokeWidth="2" />
        <rect
          x="470"
          y="190"
          width="110"
          height="60"
          rx="12"
          fill="var(--gold-pale)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <text x="525" y="226" textAnchor="middle" fontSize="12" fill="var(--ink)" fontFamily="var(--font-mono)">
          The cause
        </text>
      </svg>
    </div>
  );
}
