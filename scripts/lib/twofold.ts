import { encodeAbiParameters, keccak256, parseAbi, type Hex } from "viem";

/** Events and functions the scripts read or call (from contracts/src; pinned by contracts/test/TwofoldTypes.t.sol). */
export const twofoldAbi = parseAbi([
  "event Matched(bytes32 indexed key, uint256 indexed originChainId, address indexed donor, address token, uint256 originTxHash, uint256 originLogIndex, uint256 giftAmount, uint256 matchAmount, uint256 periodStart, uint256 periodSpent, uint256 totalSpent)",
  "event MatchSkipped(bytes32 indexed key, uint256 indexed originChainId, address indexed donor, uint256 originTxHash, uint256 originLogIndex, uint256 giftAmount, uint8 reason)",
  "event GiftForwarded(address indexed pledge, bytes32 indexed originKey, uint256 originChainId, uint256 originTxHash, uint256 originLogIndex, uint256 reserved)",
]);

export const erc20Abi = parseAbi([
  "function transfer(address to, uint256 value) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);

/** SkipReason names, in enum order (contracts/src/lib/TwofoldTypes.sol). */
export const SKIP_REASONS = [
  "Duplicate",
  "NotActive",
  "Expired",
  "TargetNotWatched",
  "BelowMinGift",
  "DonorExcluded",
  "NotInCircle",
  "PeriodCapReached",
  "TotalCapReached",
  "InsufficientAllowance",
  "InsufficientBalance",
  "TransferFailed",
] as const;

/** keccak256(abi.encode(originChainId, originTxHash, originLogIndex)): the key of Matched / MatchSkipped / GiftForwarded. */
export function originKey(chainId: number | bigint, txHash: Hex, logIndex: number | bigint): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }],
      [BigInt(chainId), BigInt(txHash), BigInt(logIndex)],
    ),
  );
}

/** Formats 6-decimal USDC. */
export function usdc(amount: bigint): string {
  const whole = amount / 1_000_000n;
  const frac = (amount % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}
