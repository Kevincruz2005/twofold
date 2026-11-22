#!/usr/bin/env bash
# T-01 hello-loop spike: PingEmitter (Base Sepolia) -> HelloReactive (Lasna) -> HelloCallback (Base Sepolia).
# Run from the repo root with bash. Reads keys and RPCs from .env. Never prints private keys.
# Addresses and tx hashes are saved to deployments/spike.local.env (gitignored) for recording.
#
#   ./scripts/spike.sh seed-base <eth>          # donor -> deployer, Base Sepolia ETH (deployer pays Base gas)
#   ./scripts/spike.sh deploy-base              # deploy PingEmitter + HelloCallbackFactory on Base Sepolia
#   ./scripts/spike.sh deploy-rc                # deploy HelloReactive on Lasna (no value, no subscriptions)
#   ./scripts/spike.sh fund-rc <lreact>         # SYSTEM.depositTo(rc) on Lasna
#   ./scripts/spike.sh deploy-callback <eth>    # factory.deploy(proxy, rc) with <eth> as the gas tank; no proxy deposit
#   ./scripts/spike.sh set-target               # rc.setTarget(emitter, callback): owner tx that subscribes
#   ./scripts/spike.sh ping <n>                 # emitter.ping(n) on Base Sepolia
#   ./scripts/spike.sh status                   # read-only: counters, debts, reserves, balances, loop tx hashes
#
# Set LEGACY=1 to send legacy (type-0) transactions if a chain rejects EIP-1559.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env"
STATE="$ROOT/deployments/spike.local.env"
[[ -f "$ENV_FILE" ]] || { echo "No .env. Run: cp .env.example .env"; exit 1; }
set -a; source "$ENV_FILE"; [[ -f "$STATE" ]] && source "$STATE"; set +a
command -v jq >/dev/null || { echo "Install jq first"; exit 1; }

SYSTEM=0x8888888888888888888888888888888888888888
PROXY="${CALLBACK_PROXY_BASE_SEPOLIA:-0x476F44b11F5C942c58f4c8E3d0300E5710743585}"
BASE_CHAIN=84532

url_or() { [[ "${1:-}" == http* ]] && echo "$1" || { echo "warn: using public RPC $2" >&2; echo "$2"; }; }
BASE_RPC="$(url_or "${BASE_SEPOLIA_RPC_URL:-}" https://sepolia.base.org)"
LASNA_RPC="$(url_or "${LASNA_RPC_URL:-}" https://lasna-rpc.rnk.dev/)"
LEGACY_FLAG=(); [[ "${LEGACY:-0}" == 1 ]] && LEGACY_FLAG=(--legacy)

key() { local v="${1}_PRIVATE_KEY"; [[ -n "${!v:-}" ]] || { echo "$v is empty in .env" >&2; exit 1; }; echo "${!v}"; }
addr() { cast wallet address --private-key "$(key "$1")"; }
need() { [[ -n "${!1:-}" ]] || { echo "$1 not set; run the earlier step first" >&2; exit 1; }; }
save() { touch "$STATE"; sed -i "/^$1=/d" "$STATE"; echo "$1=$2" >> "$STATE"; printf -v "$1" '%s' "$2"; echo "  $1=$2"; }

create() { # rpc contract [constructor args...] -> json
  local rpc="$1" c="$2"; shift 2
  local args=(); [[ $# -gt 0 ]] && args=(--constructor-args "$@")
  (cd "$ROOT/contracts" && forge create "$c" --rpc-url "$rpc" --private-key "$(key DEPLOYER)" --broadcast --json "${LEGACY_FLAG[@]}" "${args[@]}")
}
send() { # rpc to sig [args...] [--value x] -> receipt json
  local rpc="$1"; shift
  cast send --rpc-url "$rpc" --private-key "$(key DEPLOYER)" --json "${LEGACY_FLAG[@]}" "$@"
}
check() { [[ "$(jq -r .status <<<"$1")" == 0x1 ]] || { echo "tx failed: $(jq -r .transactionHash <<<"$1")"; exit 1; }; }
blk() { cast to-dec "$(jq -r .blockNumber <<<"$1")"; }

cmd_seed_base() {
  local amt="${1:?eth}"
  local r; r="$(cast send --rpc-url "$BASE_RPC" --private-key "$(key DONOR)" --json "${LEGACY_FLAG[@]}" "$(addr DEPLOYER)" --value "${amt}ether")"
  check "$r"; echo "donor -> deployer $amt ETH on Base Sepolia: $(jq -r .transactionHash <<<"$r")"
}

cmd_deploy_base() {
  local j
  j="$(create "$BASE_RPC" src/spike/PingEmitter.sol:PingEmitter)"
  save SPIKE_EMITTER "$(jq -r .deployedTo <<<"$j")"; save SPIKE_EMITTER_TX "$(jq -r .transactionHash <<<"$j")"
  j="$(create "$BASE_RPC" src/spike/HelloCallback.sol:HelloCallbackFactory)"
  save SPIKE_FACTORY "$(jq -r .deployedTo <<<"$j")"; save SPIKE_FACTORY_TX "$(jq -r .transactionHash <<<"$j")"
}

cmd_deploy_rc() {
  local j r
  j="$(create "$LASNA_RPC" src/spike/HelloReactive.sol:HelloReactive "$BASE_CHAIN" "$BASE_CHAIN")"
  save SPIKE_RC "$(jq -r .deployedTo <<<"$j")"; save SPIKE_RC_TX "$(jq -r .transactionHash <<<"$j")"
  r="$(cast receipt --rpc-url "$LASNA_RPC" --json "$SPIKE_RC_TX")"; save SPIKE_RC_BLOCK "$(blk "$r")"
}

cmd_fund_rc() {
  local amt="${1:?lreact}" r; need SPIKE_RC
  r="$(send "$LASNA_RPC" "$SYSTEM" "depositTo(address)" "$SPIKE_RC" --value "${amt}ether")"; check "$r"
  save SPIKE_RC_DEPOSIT_TX "$(jq -r .transactionHash <<<"$r")"
}

cmd_deploy_callback() {
  local amt="${1:?eth}" r topic; need SPIKE_FACTORY; need SPIKE_RC
  r="$(send "$BASE_RPC" "$SPIKE_FACTORY" "deploy(address,address)" "$PROXY" "$SPIKE_RC" --value "${amt}ether")"; check "$r"
  topic="$(cast keccak 'CallbackDeployed(address,address,uint256)')"
  save SPIKE_CALLBACK "$(cast parse-bytes32-address "$(jq -r --arg t "$topic" '.logs[] | select(.topics[0]==$t) | .topics[1]' <<<"$r")")"
  save SPIKE_CALLBACK_TX "$(jq -r .transactionHash <<<"$r")"; save SPIKE_CALLBACK_BLOCK "$(blk "$r")"
}

cmd_set_target() {
  local r; need SPIKE_RC; need SPIKE_EMITTER; need SPIKE_CALLBACK
  r="$(send "$LASNA_RPC" "$SPIKE_RC" "setTarget(address,address)" "$SPIKE_EMITTER" "$SPIKE_CALLBACK")"; check "$r"
  save SPIKE_SET_TARGET_TX "$(jq -r .transactionHash <<<"$r")"
}

cmd_ping() {
  local n="${1:?n}" r; need SPIKE_EMITTER
  r="$(send "$BASE_RPC" "$SPIKE_EMITTER" "ping(uint256)" "$n")"; check "$r"
  save "SPIKE_PING_${n}_TX" "$(jq -r .transactionHash <<<"$r")"
  echo "  ping $n at $(date -u +%FT%TZ); wait ~30-60 s, then: ./scripts/spike.sh status"
}

q() { cast call --rpc-url "$1" "$2" "$3" "${@:4}" 2>/dev/null | awk '{print $1}' || echo "n/a"; }

cmd_status() {
  need SPIKE_RC
  echo "== Lasna RC $SPIKE_RC"
  echo "  pings=$(q "$LASNA_RPC" "$SPIKE_RC" 'pings()(uint256)') emitter=$(q "$LASNA_RPC" "$SPIKE_RC" 'emitter()(address)')"
  echo "  system debt=$(q "$LASNA_RPC" $SYSTEM 'debt(address)(uint256)' "$SPIKE_RC") reserves=$(q "$LASNA_RPC" $SYSTEM 'reserves(address)(uint256)' "$SPIKE_RC") balance=$(cast balance --rpc-url "$LASNA_RPC" "$SPIKE_RC")"
  echo "  PingSeen txs on Lasna:"
  cast logs --rpc-url "$LASNA_RPC" --from-block "${SPIKE_RC_BLOCK:-0}" --address "$SPIKE_RC" --json \
    "PingSeen(uint256,uint256,uint256,uint256,uint256)" | jq -r '.[] | "    \(.transactionHash) block \(.blockNumber)"'
  [[ -n "${SPIKE_CALLBACK:-}" ]] || return 0
  echo "== Base Sepolia callback $SPIKE_CALLBACK"
  echo "  pongs=$(q "$BASE_RPC" "$SPIKE_CALLBACK" 'pongs()(uint256)') lastValue=$(q "$BASE_RPC" "$SPIKE_CALLBACK" 'lastValue()(uint256)') lastInjected=$(q "$BASE_RPC" "$SPIKE_CALLBACK" 'lastInjected()(address)')"
  echo "  proxy debt=$(q "$BASE_RPC" "$PROXY" 'debt(address)(uint256)' "$SPIKE_CALLBACK") reserves=$(q "$BASE_RPC" "$PROXY" 'reserves(address)(uint256)' "$SPIKE_CALLBACK") balance=$(cast balance --rpc-url "$BASE_RPC" "$SPIKE_CALLBACK")"
  echo "  callback txs on Base Sepolia (Probe / Pong):"
  cast logs --rpc-url "$BASE_RPC" --from-block "${SPIKE_CALLBACK_BLOCK:-0}" --address "$SPIKE_CALLBACK" --json \
    | jq -r '.[] | "    \(.transactionHash) block \(.blockNumber) topic0 \(.topics[0][0:10])"'
}

case "${1:-}" in
  seed-base) shift; cmd_seed_base "$@" ;; deploy-base) cmd_deploy_base ;; deploy-rc) cmd_deploy_rc ;;
  fund-rc) shift; cmd_fund_rc "$@" ;; deploy-callback) shift; cmd_deploy_callback "$@" ;;
  set-target) cmd_set_target ;; ping) shift; cmd_ping "$@" ;; status) cmd_status ;;
  *) sed -n '2,15p' "$0"; exit 1 ;;
esac
