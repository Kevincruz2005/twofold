import { getAddress, isAddress, type Address } from "viem";
import raw from "../../../deployments/testnet.json";

/** Addresses and start blocks the app reads events from (deployments/testnet.json, committed). */
export interface Deployments {
  factory: Address;
  factoryBlock: bigint;
  reactive: Address;
  reactiveBlock: bigint;
  callbackProxy: Address;
  usdc: { [chainId: number]: Address };
  /** v2 challenge grants (ADR-024). */
  challengeFactory: Address;
  challengeFactoryBlock: bigint;
  challengeReactive: Address;
  challengeReactiveBlock: bigint;
}

function addr(v: unknown, what: string): Address {
  if (typeof v !== "string" || !isAddress(v)) throw new Error(`deployments/testnet.json: ${what} is not an address`);
  return getAddress(v);
}

function block(v: unknown, what: string): bigint {
  if (typeof v !== "number") throw new Error(`deployments/testnet.json: ${what} is not a block number`);
  return BigInt(v);
}

export const deployments: Deployments = {
  factory: addr(raw.baseSepolia.TwofoldFactory.address, "factory"),
  factoryBlock: block(raw.baseSepolia.TwofoldFactory.block, "factory block"),
  reactive: addr(raw.lasna.TwofoldReactive.address, "reactive"),
  reactiveBlock: block(raw.lasna.TwofoldReactive.block, "reactive block"),
  callbackProxy: addr(raw.baseSepolia.callbackProxy, "callback proxy"),
  challengeFactory: addr(raw.baseSepolia.TwofoldChallengeFactory.address, "challenge factory"),
  challengeFactoryBlock: block(raw.baseSepolia.TwofoldChallengeFactory.block, "challenge factory block"),
  challengeReactive: addr(raw.lasna.TwofoldChallengeReactive.address, "challenge reactive"),
  challengeReactiveBlock: block(raw.lasna.TwofoldChallengeReactive.block, "challenge reactive block"),
  usdc: {
    [raw.sepolia.chainId]: addr(raw.sepolia.usdc, "sepolia usdc"),
    [raw.baseSepolia.chainId]: addr(raw.baseSepolia.usdc, "base usdc"),
    [raw.unichainSepolia.chainId]: addr(raw.unichainSepolia.usdc, "unichain usdc"),
  },
};
