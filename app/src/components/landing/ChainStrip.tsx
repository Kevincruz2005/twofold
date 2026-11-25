/** One line under the hero: where gifts come from and who matches them. */
export function ChainStrip() {
  return (
    <div className="bg-stone">
      <p className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-[clamp(16px,4vw,64px)] py-4 text-center text-sm text-ink">
        <span>Gifts on Ethereum Sepolia</span>·<span>Base Sepolia</span>·<span>Unichain Sepolia</span>
        <span className="text-muted">matched by Reactive on Lasna</span>
      </p>
    </div>
  );
}
