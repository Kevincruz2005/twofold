"use client";

import { ConnectButton, useConnectModal } from "@rainbow-me/rainbowkit";
import { useEffect, useRef } from "react";
import { buttonClass } from "../ui/Button";

/** Opens the connect modal once, for the click that asked for the wallet stack. */
function OpenOnce() {
  const { openConnectModal } = useConnectModal();
  const done = useRef(false);
  useEffect(() => {
    if (openConnectModal && !done.current) {
      done.current = true;
      openConnectModal();
    }
  }, [openConnectModal]);
  return null;
}

/** Wallet pill, top-right. Connected: chain dot + address; it opens the wallet modal (account, network, disconnect). */
export default function WalletPillLive({ openOnMount = false }: { openOnMount?: boolean }) {
  return (
    <>
      {openOnMount && <OpenOnce />}
      <ConnectButton.Custom>
        {({ account, chain, mounted, openConnectModal, openChainModal, openAccountModal }) => {
          if (!mounted || !account || !chain)
            return (
              <button
                type="button"
                onClick={openConnectModal}
                disabled={!mounted}
                className={buttonClass("primary", "sm")}
                aria-label="Connect wallet"
              >
                <span className="hidden sm:inline">Connect wallet</span>
                <span className="sm:hidden">Connect</span>
              </button>
            );
          if (chain.unsupported)
            return (
              <button type="button" onClick={openChainModal} className={buttonClass("secondary", "sm")}>
                Wrong network
              </button>
            );
          return (
            <button
              type="button"
              onClick={openAccountModal}
              className={buttonClass("primary", "sm")}
              aria-label={`Wallet ${account.displayName}`}
            >
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-gold" />
              {account.displayName}
            </button>
          );
        }}
      </ConnectButton.Custom>
    </>
  );
}
