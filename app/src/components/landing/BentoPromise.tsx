import type { ReactNode } from "react";
import { CoinPair, CoinRing, CoinStack, DotField, Sliders, WalletCoin } from "@/components/illustrations";
import { Band, SectionHeading, Tile } from "@/components/ui/Tile";
import { Unfold } from "@/components/motion/Unfold";

function Card({
  title,
  children,
  art,
  className = "",
  big,
}: {
  title: string;
  children: ReactNode;
  art: ReactNode;
  className?: string;
  big?: boolean;
}) {
  return (
    <div data-reveal className={`group ${className}`}>
      <Tile tone="stone" className="flex h-full flex-col gap-4 !bg-white">
        <div className="flex min-h-[140px] flex-1 items-center justify-center transition-transform duration-300 ease-spring group-hover:-translate-y-1 md:min-h-0">
          <div className={big ? "w-full max-w-[360px]" : "w-full max-w-[220px]"}>{art}</div>
        </div>
        <div>
          <h3 className="text-[26px] font-medium leading-[1.15] tracking-[-0.01em]">{title}</h3>
          <p className="mt-1.5 text-[15px] leading-[1.5]">{children}</p>
        </div>
      </Tile>
    </div>
  );
}

/** What a sponsor can promise: three instruments and the knobs on them. */
export function BentoPromise() {
  return (
    <Band tone="beige" labelledBy="promise-h">
      <Unfold className="flex flex-col gap-10">
        <div data-reveal>
          <SectionHeading kicker="What you can promise" id="promise-h">
            Three promises, one habit: say it once.
          </SectionHeading>
        </div>
        <div className="grid gap-4 md:auto-rows-[260px] md:grid-cols-12">
          <Card title="Match every gift" art={<CoinPair />} big className="md:col-span-7 md:row-span-2">
            <span className="text-[clamp(18px,1.6vw,24px)] leading-snug text-ink">
              &ldquo;I match every gift 1:1, up to $5 a gift and $20 a month.&rdquo;
            </span>
            <br />
            Ratios from 0.5:1 to 3:1, on any of three chains, paid straight from your wallet to the cause.
          </Card>
          <Card title="Challenge grant" art={<DotField filled={52} />} className="md:col-span-5">
            &ldquo;Give $500 once donors raise $500, on any chain.&rdquo;
          </Card>
          <Card title="Team match" art={<CoinRing />} className="md:col-span-5">
            Only gifts from your circle of addresses count, like an employer matching its staff.
          </Card>
          <Card title="Several sponsors" art={<CoinStack />} className="md:col-span-4 md:row-span-1">
            Anyone can match the same cause, independently.
          </Card>
          <Card title="Caps you choose" art={<Sliders />} className="md:col-span-4">
            Per gift, per month, per donor, lifetime.
          </Card>
          <Card title="Nothing to install" art={<WalletCoin />} className="md:col-span-4">
            Donors just send USDC. The cause changes nothing.
          </Card>
        </div>
      </Unfold>
    </Band>
  );
}
