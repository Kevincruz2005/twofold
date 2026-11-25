import { Button } from "@/components/ui/Button";

/** The page's one gold "fun" button. */
export function FinalCta() {
  return (
    <section aria-labelledby="cta-h" className="mx-auto max-w-[1440px] px-[clamp(16px,4vw,64px)] pb-8 pt-4 md:pt-12">
      <div className="flex flex-col items-center gap-6 rounded-[24px] bg-gold-pale px-6 py-16 text-center md:rounded-tile md:py-24">
        <h2 id="cta-h" className="max-w-2xl text-[clamp(30px,3.6vw,52px)] font-medium leading-[1.1]">
          Make your first promise
        </h2>
        <p className="max-w-lg text-body">Two minutes, a USDC allowance and a small gas tank. Testnet only.</p>
        <Button href="/new" variant="fun">
          Make a promise
        </Button>
      </div>
    </section>
  );
}
