import { Clock, Coin, Lanes, Switches } from "@/components/illustrations";
import { Band, SectionHeading, Tile } from "@/components/ui/Tile";
import { TxLink } from "@/components/ui/TxLink";
import { explorerTx, tourChapters } from "@/lib/tour";
import { Unfold } from "@/components/motion/Unfold";

/** The recorded owed → refilled run from /tour: a dashed coin, then the same gift paid. Real transactions. */
function OwedLedger() {
  const run = tourChapters().find((c) => c.id === "refill");
  const owed = run?.steps.find((s) => /MatchOwed/.test(s.what));
  const paid = run?.steps.find((s) => /late/.test(s.what));
  if (!owed || !paid) return null;
  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <ol className="flex flex-col gap-3 text-sm">
        {[
          { s: owed, kind: "owed" as const, title: "Owed: the wallet was short" },
          { s: paid, kind: "match" as const, title: "Paid after the refill" },
        ].map(({ s, kind, title }) => (
          <li key={s.tx} className="flex items-center gap-4 rounded-btn bg-stone p-3">
            <svg viewBox="0 0 64 64" className="w-12 shrink-0" aria-hidden="true">
              <Coin x={32} y={30} r={22} kind={kind} />
            </svg>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium text-ink">{title}</span>
              <TxLink hash={s.tx} href={explorerTx(s)} label={title} />
            </div>
          </li>
        ))}
      </ol>
      {run?.result && <p className="text-sm text-muted">Measured on testnet: {run.result}</p>}
    </div>
  );
}

/** "It keeps itself": four jobs only a Reactive contract can do. On an ink band so the page changes pace. */
export function BentoKeeps() {
  return (
    <Band tone="ink" labelledBy="keeps-h">
      <Unfold className="flex flex-col gap-10">
        <div data-reveal>
          <SectionHeading kicker="It keeps itself" id="keeps-h">
            If you run short, the promise waits for you.
          </SectionHeading>
        </div>
        <div className="grid gap-4 md:grid-cols-12 md:auto-rows-[250px]">
          <div data-reveal className="group md:col-span-6 md:row-span-2">
            <Tile tone="white" className="flex h-full flex-col gap-5">
              <div>
                <h3 className="text-[26px] font-medium leading-[1.15]">Owed, not dropped</h3>
                <p className="mt-1.5 text-[15px]">
                  If your wallet runs short, the gift is owed for 14 days and paid when you refill. This ledger is a
                  real run, with its transactions.
                </p>
              </div>
              <OwedLedger />
            </Tile>
          </div>
          <div data-reveal className="group md:col-span-6">
            <Tile tone="white" className="flex h-full items-center gap-5">
              <div className="w-1/2 max-w-[240px] shrink-0">
                <Lanes />
              </div>
              <div>
                <h3 className="text-[26px] font-medium leading-[1.15]">Three chains, one promise</h3>
                <p className="mt-1.5 text-[15px]">Reactive watches the cause on all three chains.</p>
              </div>
            </Tile>
          </div>
          <div data-reveal className="group md:col-span-3">
            <Tile tone="white" className="flex h-full flex-col justify-between gap-3">
              <div className="w-20">
                <Clock />
              </div>
              <div>
                <h3 className="text-[22px] font-medium leading-[1.15]">Wakes itself up</h3>
                <p className="mt-1 text-[15px]">Cron expires missed challenges on time.</p>
              </div>
            </Tile>
          </div>
          <div data-reveal className="group md:col-span-3">
            <Tile tone="white" className="flex h-full flex-col justify-between gap-3">
              <div className="w-24">
                <Switches />
              </div>
              <div>
                <h3 className="text-[22px] font-medium leading-[1.15]">Listens only when needed</h3>
                <p className="mt-1 text-[15px]">Subscriptions start and stop with each promise.</p>
              </div>
            </Tile>
          </div>
        </div>
      </Unfold>
    </Band>
  );
}
