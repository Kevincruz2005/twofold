import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { injectedWallet, metaMaskWallet, rainbowWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { baseSepolia, sepolia, unichainSepolia } from "wagmi/chains";
import { RPC } from "./chains";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "";

/** WalletConnect-based wallets need a project ID; without one the app still works with injected wallets. */
const connectors = connectorsForWallets(
  [
    {
      groupName: "Wallets",
      wallets: projectId ? [metaMaskWallet, rainbowWallet, walletConnectWallet, injectedWallet] : [injectedWallet],
    },
  ],
  { appName: "Twofold", projectId: projectId || "unset" },
);

export const wagmiConfig = createConfig({
  chains: [baseSepolia, sepolia, unichainSepolia],
  connectors,
  transports: {
    [baseSepolia.id]: http(RPC[baseSepolia.id]),
    [sepolia.id]: http(RPC[sepolia.id]),
    [unichainSepolia.id]: http(RPC[unichainSepolia.id]),
  },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
