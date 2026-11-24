/** The twin mark: a gift and its match, two equal circles that overlap. Decorative; the wordmark carries the name. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="12" cy="16" r="9" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="20" cy="16" r="9" fill="none" stroke="#059669" strokeWidth="3" />
    </svg>
  );
}
