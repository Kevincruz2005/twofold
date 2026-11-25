import { Button } from "@/components/ui/Button";
import styles from "./hero.module.css";
import { HeroStage } from "./HeroStage";

/** Every gift, folded into two. The copy is server-rendered; the stage hydrates on top of it. */
export function Hero() {
  return (
    <section className={`${styles.hero} relative overflow-hidden`}>
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col items-start gap-4 px-[clamp(16px,4vw,64px)] pt-8">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-body">Automatic matching</p>
        <h1 className="text-[clamp(34px,4.1vw,60px)] font-medium leading-[1.05] tracking-[-0.02em]">
          Every gift,
          <br />
          <span className="font-normal">folded into two.</span>
        </h1>
        <p className="max-w-[34rem] text-pretty text-[clamp(15px,1.15vw,18px)] leading-[1.55] text-body">
          Promise once to match a cause. When a USDC gift arrives on Ethereum, Base or Unichain, Reactive asks your
          promise to match it, and it pays from your wallet. Live on testnets.
        </p>
        <div className="mt-1 flex flex-wrap gap-3">
          <Button href="/new" prefetch={false}>
            Make a promise
          </Button>
          <Button href="/tour" variant="secondary" prefetch={false}>
            See it run
          </Button>
        </div>
        <p className="font-mono text-xs text-muted">
          Source verified on Sourcify · every match re-checked on chain with <code>pnpm verify</code>
        </p>
      </div>
      <HeroStage />
    </section>
  );
}
