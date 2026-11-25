import { BentoKeeps } from "@/components/landing/BentoKeeps";
import { BentoPromise } from "@/components/landing/BentoPromise";
import { ChainStrip } from "@/components/landing/ChainStrip";
import { FinalCta } from "@/components/landing/FinalCta";
import { ProofBand } from "@/components/landing/ProofBand";
import { SafetyLimits } from "@/components/landing/SafetyLimits";
import { Hero } from "@/components/hero/Hero";
import { LiveToast } from "@/components/LiveToast";

export default function Home() {
  return (
    <main>
      <Hero />
      <ChainStrip />
      <BentoPromise />
      <BentoKeeps />
      <ProofBand />
      <SafetyLimits />
      <FinalCta />
      <LiveToast />
    </main>
  );
}
