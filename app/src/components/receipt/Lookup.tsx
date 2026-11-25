"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { isAddress, isHex, type Address } from "viem";
import { useTwofold } from "@/hooks/useTwofold";
import { ORIGINS } from "@/lib/chains";
import { baseTxUrl, short, usdc } from "@/lib/format";
import { twinsOfDonor } from "@/lib/receipt";
import { Button, TextField } from "../wizard/fields";
import { Outcome } from "./Outcome";

/** Find a gift by its transaction, or every gift of a donor address. */
export function Lookup() {
  const router = useRouter();
  const [chainId, setChainId] = useState<number>(ORIGINS[0]!.chain.id);
  const [q, setQ] = useState("");
  const [donor, setDonor] = useState<Address>();
  const { pledges } = useTwofold();
  const v = q.trim();
  const kind = isHex(v) && v.length === 66 ? "tx" : isAddress(v) ? "address" : undefined;

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="mb-1 text-sm font-medium">Chain of the gift</legend>
        {ORIGINS.map((o) => (
          <label key={o.chain.id} className="flex items-center gap-1">
            <input
              type="radio"
              name="lookup-chain"
              checked={chainId === o.chain.id}
              onChange={() => setChainId(o.chain.id)}
            />
            {o.label}
          </label>
        ))}
      </fieldset>
      <TextField
        id="lookup"
        label="Gift transaction hash, or your address"
        placeholder="0x…"
        value={q}
        onChange={(x) => {
          setQ(x);
          setDonor(undefined);
        }}
        error={v && !kind ? "Paste a transaction hash (0x + 64 hex) or an address." : undefined}
      />
      <div>
        <Button
          disabled={!kind}
          onClick={() => (kind === "tx" ? router.push(`/g/${chainId}/${v}`) : setDonor(v as Address))}
        >
          {kind === "address" ? "Show my gifts" : "Follow the gift"}
        </Button>
      </div>
      {donor && (
        <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-white text-sm">
          {twinsOfDonor(donor, pledges).length === 0 && <li className="p-3">No gifts from {short(donor)} yet.</li>}
          {twinsOfDonor(donor, pledges).map(({ pledge, twin }) => (
            <li key={`${pledge.address}-${twin.key}`} className="flex flex-col gap-1 p-3">
              <span>
                {usdc(twin.giftAmount)} to{" "}
                <Link className="underline" href={`/p/${pledge.address}`}>
                  {pledge.name}
                </Link>{" "}
                · <Outcome twin={twin} />
              </span>
              <span className="text-muted">
                <Link className="underline" href={`/g/${twin.originChainId}/${twin.giftTx}`}>
                  full receipt
                </Link>{" "}
                · match tx{" "}
                <a className="font-mono underline" href={baseTxUrl(twin.tx)} target="_blank" rel="noreferrer">
                  {short(twin.tx)}
                </a>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
