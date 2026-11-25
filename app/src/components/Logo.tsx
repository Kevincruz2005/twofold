/** The twin mark: a gold gift and its sky match, two equal circles that overlap. Decorative; the wordmark carries the name. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="12" cy="16" r="9" fill="var(--gold)" stroke="var(--ink)" strokeWidth="1.7" />
      <circle cx="20" cy="16" r="9" fill="var(--sky)" fillOpacity=".85" stroke="var(--ink)" strokeWidth="1.7" />
    </svg>
  );
}
