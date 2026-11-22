#!/usr/bin/env bash
# Testnet wallet helper for Twofold. Uses Foundry's `cast` (and `jq` for `new`).
# Run from the repo root. Reads keys and RPCs from .env. Never prints private keys.
#
#   ./scripts/wallets.sh new                       # create 4 fresh wallets, write keys into empty .env slots
#   ./scripts/wallets.sh addresses                 # print the 4 addresses (paste these into faucets)
#   ./scripts/wallets.sh balances                  # ETH + USDC on 3 testnets, lREACT on Lasna
#   ./scripts/wallets.sh split <chain> <eth>       # deployer sends <eth> ETH to matcher, donor, donor2 on <chain>
#   ./scripts/wallets.sh react <eth>               # deployer sends <eth> Sepolia ETH to the Lasna faucet (1 ETH -> 100 lREACT, max 5)
#   ./scripts/wallets.sh usdc <chain> <from> <to> <amount>   # move USDC between roles (deployer|matcher|donor|donor2)
#
# chains: sepolia | base | uni
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env"
[[ -f "$ENV_FILE" ]] || { echo "No .env. Run: cp .env.example .env"; exit 1; }
set -a; source "$ENV_FILE"; set +a

ROLES=(deployer matcher donor donor2)

key_var() { case "$1" in
  deployer) echo DEPLOYER_PRIVATE_KEY ;; matcher) echo MATCHER_PRIVATE_KEY ;;
  donor) echo DONOR_PRIVATE_KEY ;; donor2) echo DONOR2_PRIVATE_KEY ;;
  *) echo "unknown role: $1" >&2; exit 1 ;; esac; }

key_of() { local v; v="$(key_var "$1")"; local k="${!v:-}"; [[ -n "$k" ]] || { echo "$v is empty in .env" >&2; exit 1; }; echo "$k"; }
addr_of() { cast wallet address --private-key "$(key_of "$1")"; }

rpc_of() { case "$1" in
  sepolia) echo "${SEPOLIA_RPC_URL:?set SEPOLIA_RPC_URL}" ;;
  base)    echo "${BASE_SEPOLIA_RPC_URL:?set BASE_SEPOLIA_RPC_URL}" ;;
  uni)     echo "${UNICHAIN_SEPOLIA_RPC_URL:?set UNICHAIN_SEPOLIA_RPC_URL}" ;;
  lasna)   echo "${LASNA_RPC_URL:?set LASNA_RPC_URL}" ;;
  *) echo "unknown chain: $1 (sepolia|base|uni)" >&2; exit 1 ;; esac; }

usdc_of() { case "$1" in
  sepolia) echo "$USDC_SEPOLIA" ;; base) echo "$USDC_BASE_SEPOLIA" ;; uni) echo "$USDC_UNICHAIN_SEPOLIA" ;;
  *) echo "no USDC on $1" >&2; exit 1 ;; esac; }

usdc_balance() { # chain addr -> human amount
  local raw; raw="$(cast call --rpc-url "$(rpc_of "$1")" "$(usdc_of "$1")" "balanceOf(address)(uint256)" "$2" | awk '{print $1}')"
  awk -v r="$raw" 'BEGIN{printf "%.2f", r/1e6}'; }

eth_balance() { cast balance --rpc-url "$(rpc_of "$1")" "$2" --ether | awk '{printf "%.4f", $1}'; }

cmd_new() {
  command -v jq >/dev/null || { echo "Install jq first: sudo pacman -S jq"; exit 1; }
  for r in "${ROLES[@]}"; do
    local v; v="$(key_var "$r")"
    if [[ -n "${!v:-}" ]]; then echo "$r: already set, skipping"; continue; fi
    local json addr pk
    json="$(cast wallet new --json)"
    # cast >= 1.x wraps JSON output as {"data": …}; older versions print a bare array.
    addr="$(echo "$json" | jq -r '(.data // .) | if type=="array" then .[0] else . end | .address')"
    pk="$(echo "$json" | jq -r '(.data // .) | if type=="array" then .[0] else . end | .private_key')"
    sed -i "s|^${v}=.*|${v}=${pk}|" "$ENV_FILE"
    echo "$r: $addr"
  done
  chmod 600 "$ENV_FILE"
  echo "Keys written to .env (chmod 600). Back them up somewhere private. Never commit .env."
}

cmd_addresses() { for r in "${ROLES[@]}"; do printf "%-9s %s\n" "$r" "$(addr_of "$r")"; done; }

cmd_balances() {
  printf "%-9s %-12s %-12s %-12s %-10s | %-9s %-9s %-9s\n" role "sepETH" "baseETH" "uniETH" "lREACT" "sepUSDC" "baseUSDC" "uniUSDC"
  for r in "${ROLES[@]}"; do
    local a; a="$(addr_of "$r")"
    printf "%-9s %-12s %-12s %-12s %-10s | %-9s %-9s %-9s\n" "$r" \
      "$(eth_balance sepolia "$a")" "$(eth_balance base "$a")" "$(eth_balance uni "$a")" "$(eth_balance lasna "$a")" \
      "$(usdc_balance sepolia "$a")" "$(usdc_balance base "$a")" "$(usdc_balance uni "$a")"
  done
}

cmd_split() {
  local chain="${1:?chain}" amt="${2:?eth amount}" rpc; rpc="$(rpc_of "$chain")"
  for r in matcher donor donor2; do
    echo "deployer -> $r: $amt ETH on $chain"
    cast send --rpc-url "$rpc" --private-key "$(key_of deployer)" "$(addr_of "$r")" --value "${amt}ether" | grep -E "transactionHash|status"
  done
}

cmd_react() {
  local amt="${1:-0.1}"
  awk -v a="$amt" 'BEGIN{exit !(a>0 && a<=5)}' || { echo "Amount must be >0 and <=5 ETH (excess above 5 is lost)"; exit 1; }
  echo "deployer -> Lasna faucet: $amt Sepolia ETH (expect ~$(awk -v a="$amt" 'BEGIN{print a*100}') lREACT on Lasna)"
  cast send --rpc-url "$(rpc_of sepolia)" --private-key "$(key_of deployer)" "$LASNA_FAUCET_SEPOLIA" --value "${amt}ether" | grep -E "transactionHash|status"
  echo "Check in a minute: ./scripts/wallets.sh balances (lREACT column)"
}

cmd_usdc() {
  local chain="${1:?chain}" from="${2:?from role}" to="${3:?to role}" amt="${4:?amount}" units
  units="$(cast parse-units "$amt" 6)"
  echo "$from -> $to: $amt USDC on $chain"
  cast send --rpc-url "$(rpc_of "$chain")" --private-key "$(key_of "$from")" "$(usdc_of "$chain")" \
    "transfer(address,uint256)" "$(addr_of "$to")" "$units" | grep -E "transactionHash|status"
}

case "${1:-}" in
  new) cmd_new ;; addresses) cmd_addresses ;; balances) cmd_balances ;;
  split) shift; cmd_split "$@" ;; react) shift; cmd_react "$@" ;; usdc) shift; cmd_usdc "$@" ;;
  *) sed -n '2,13p' "$0"; exit 1 ;;
esac
