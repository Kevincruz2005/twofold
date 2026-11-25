import Link from "next/link";
import { Band, SectionHeading } from "@/components/ui/Tile";

const PROTECTS = [
  "A fixed payee: your money only ever goes to the cause you chose.",
  "Caps you set: per gift, per month, per donor, in total.",
  "Only Reactive can trigger a payment, and the contract behind your promise re-checks every rule on Base.",
  "You can pause, close or revoke the allowance whenever you like.",
];
const LIMITS = [
  "Testnet only, USDC only. Not yet externally audited.",
  "An owed gift expires after 14 days.",
  "The allowance is revocable: a promise, not an escrow.",
  "A cause colluding with a donor, or recycling its own funds, can fake gifts. For matching, the caps bound the loss. A challenge grant counts each donor only up to a limit and needs several different donors, or only a circle you list. Many free wallets could still unlock an open one, so use a circle or offer challenges to causes you trust.",
];

/** What protects a sponsor, and the honest limits. Plain text on purpose. */
export function SafetyLimits() {
  return (
    <Band tone="beige" labelledBy="safety-h">
      <div className="grid gap-12 md:grid-cols-2">
        <div className="flex flex-col gap-5">
          <SectionHeading kicker="Safety" id="safety-h">
            What protects a sponsor
          </SectionHeading>
          <ul className="flex flex-col gap-3 text-[15px] leading-[1.55]">
            {PROTECTS.map((t) => (
              <li key={t} className="flex gap-3">
                <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sky" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-5">
          <SectionHeading kicker="Limits">What it does not do</SectionHeading>
          <ul className="flex flex-col gap-3 text-[15px] leading-[1.55]">
            {LIMITS.map((t) => (
              <li key={t} className="flex gap-3">
                <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" />
                {t}
              </li>
            ))}
          </ul>
          <Link href="/docs/limits" className="text-sm text-ink underline underline-offset-4">
            The full security model
          </Link>
        </div>
      </div>
    </Band>
  );
}
