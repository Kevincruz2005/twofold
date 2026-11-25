import { Button } from "@/components/ui/Button";
import styles from "./hero.module.css";
import { HeroStage } from "./HeroStage";

/** Every gift, folded into two. The copy is server-rendered; the stage hydrates on top of it. */
export function Hero() {
  return (
    <section className={`${styles.hero} relative overflow-hidden`}>
      <div className="relative z-10 grid items-start gap-6 px-[clamp(16px,6vw,128px)] pt-8 md:grid-cols-[1fr_34vw] md:gap-[4vw]">
        <div className="flex flex-col gap-3.5">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-body">Automatic matching</p>
          <h1 className="text-[clamp(36px,4.7vw,68px)] font-medium leading-[1.05] tracking-[-0.02em]">
            Every gift,
            <br />
            <span className="font-normal">folded into two.</span>
          </h1>
        </div>
        <div className="flex flex-col gap-6">
          <p className="max-w-[34vw] text-[clamp(15px,1.1vw,18px)] leading-[1.55] text-body max-md:max-w-none">
            Promise once to match a cause. When a USDC gift arrives on Ethereum, Base or Unichain Sepolia, Reactive asks
            your promise to match it, and it pays from your wallet. Testnet, unaudited.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button href="/new">Make a promise</Button>
            <Button href="/tour" variant="secondary">
              See it run
            </Button>
          </div>
        </div>
      </div>
      <HeroStage />
    </section>
  );
}
