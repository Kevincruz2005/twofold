"use client";

import { erc20Abi, parseAbi, type Address } from "viem";
import { useBalance, useGasPrice, useReadContracts } from "wagmi";
import { DEST_CHAIN } from "@/lib/chains";
import { deployments } from "@/lib/deployments";
import type { Health } from "@/lib/status";

const proxyAbi = parseAbi(["function debt(address) view returns (uint256)"]);

/** Measured on Base Sepolia (T-09/T-11): a matchGift callback tx used ~239k gas; the proxy adds K = 80k. */
const CALLBACK_GAS = 240_000n + 80_000n;
/** The proxy's price coefficient on Base Sepolia, read on chain in T-01 (1100 / 1000). */
const PROXY_COEFF_PER_1000 = 1_100n;

/** Live readings for the status chip and the matcher dashboard, refreshed every 10 s. */
export function usePledgeHealth(pledge: Address | undefined, matcher: Address | undefined) {
  const usdc = deployments.usdc[DEST_CHAIN.id] as Address;
  const enabled = !!pledge && !!matcher;
  const reads = useReadContracts({
    contracts: [
      { address: usdc, abi: erc20Abi, functionName: "allowance", args: [matcher!, pledge!], chainId: DEST_CHAIN.id },
      { address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [matcher!], chainId: DEST_CHAIN.id },
      {
        address: deployments.callbackProxy,
        abi: proxyAbi,
        functionName: "debt",
        args: [pledge!],
        chainId: DEST_CHAIN.id,
      },
    ],
    query: { enabled, refetchInterval: 10_000 },
  });
  const tank = useBalance({ address: pledge, chainId: DEST_CHAIN.id, query: { enabled, refetchInterval: 10_000 } });
  const gasPrice = useGasPrice({ chainId: DEST_CHAIN.id, query: { refetchInterval: 30_000 } });

  const [allowance, balance, debt] = reads.data ?? [];
  const health: Health = {
    allowance: allowance?.status === "success" ? allowance.result : undefined,
    balance: balance?.status === "success" ? balance.result : undefined,
    debtWei: debt?.status === "success" ? debt.result : undefined,
    tankWei: tank.data?.value,
    lastCallbackCostWei: gasPrice.data ? (gasPrice.data * PROXY_COEFF_PER_1000 * CALLBACK_GAS) / 1_000n : undefined,
  };
  return { health, isLoading: reads.isLoading || tank.isLoading };
}
