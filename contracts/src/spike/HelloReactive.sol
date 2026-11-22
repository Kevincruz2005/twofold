// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {HelloCallback} from "./HelloCallback.sol";
import {PingEmitter} from "./PingEmitter.sol";
import {AbstractReactive} from "@reactive/src/base/AbstractReactive.sol";
import {ISystemContract} from "@reactive/src/interfaces/ISystemContract.sol";

/// @title HelloReactive (T-01 spike, Lasna)
/// @notice Subscribes to `PingEmitter.Ping` on the origin chain and, for each ping, requests two
///         callbacks on the destination: `probe` (records the injected address) and `pong` (production auth).
/// @dev Subscriptions are made from an owner transaction (`setTarget`), not from `react()` or the constructor,
///      to prove that path works. The subscription tuple is stored so `clearTarget` repeats it exactly.
contract HelloReactive is AbstractReactive {
    /// @notice Gas limit for each callback. Reactive ignores requests below 100,000.
    uint64 public constant CALLBACK_GAS_LIMIT = 300_000;
    /// @notice topic0 of `PingEmitter.Ping` (immutable: event selectors are not compile-time constants).
    uint256 public immutable PING_TOPIC = uint256(PingEmitter.Ping.selector);

    /// @notice Chain the emitter lives on.
    uint256 public immutable originChainId;
    /// @notice Chain the callback lives on.
    uint256 public immutable destChainId;
    /// @notice Deployer; the only account allowed to change the target.
    address public immutable owner;

    /// @notice Watched emitter (zero when no subscription is active).
    address public emitter;
    /// @notice Callback recipient.
    address public callback;
    /// @notice Number of pings handled.
    uint256 public pings;

    /// @notice The RC subscribed to `emitter` and will call back `callback`.
    /// @param emitter Watched PingEmitter.
    /// @param callback HelloCallback recipient.
    event TargetSet(address indexed emitter, address indexed callback);
    /// @notice The RC unsubscribed from `emitter`.
    /// @param emitter Previously watched PingEmitter.
    event TargetCleared(address indexed emitter);
    /// @notice A ping was handled and two callbacks were requested.
    /// @param value Ping value.
    /// @param opCode `LogRecord.opCode`.
    /// @param originTxHash `LogRecord.txHash`.
    /// @param originLogIndex `LogRecord.logIndex`.
    /// @param originBlock `LogRecord.blockNumber`.
    event PingSeen(uint256 value, uint256 opCode, uint256 originTxHash, uint256 originLogIndex, uint256 originBlock);

    /// @notice Caller is not the owner.
    error NotOwner();
    /// @notice Emitter or callback is the zero address.
    error ZeroAddress();

    /// @param originChainId_ Chain of the PingEmitter.
    /// @param destChainId_ Chain of the HelloCallback.
    constructor(uint256 originChainId_, uint256 destChainId_) payable {
        originChainId = originChainId_;
        destChainId = destChainId_;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    /// @notice Subscribes to `Ping` from `emitter_` and sets the callback recipient. Replaces any previous target.
    /// @param emitter_ PingEmitter on the origin chain.
    /// @param callback_ HelloCallback on the destination chain.
    function setTarget(address emitter_, address callback_) external onlyOwner {
        if (emitter_ == address(0) || callback_ == address(0)) revert ZeroAddress();
        address old = emitter;
        emitter = emitter_;
        callback = callback_;
        if (old != address(0)) emit TargetCleared(old);
        emit TargetSet(emitter_, callback_);
        if (old != address(0)) _unsubscribe(old);
        SYSTEM.subscribe(originChainId, emitter_, PING_TOPIC, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    /// @notice Unsubscribes with the exact tuple used by `setTarget`.
    function clearTarget() external onlyOwner {
        address old = emitter;
        emitter = address(0);
        emit TargetCleared(old);
        _unsubscribe(old);
    }

    /// @notice Handles a `Ping` log: emits `PingSeen` and requests `probe` and `pong` callbacks.
    /// @dev Does not filter on `opCode`; it forwards it so the live run shows its real value.
    /// @param log_ Origin log delivered by the system contract.
    function react(LogRecord calldata log_) external onlySystem {
        if (log_.chainId != originChainId || log_.contractAddress != emitter || log_.topic0 != PING_TOPIC) return;
        if (log_.data.length != 32) return;
        uint256 value = abi.decode(log_.data, (uint256));
        pings += 1;
        emit PingSeen(value, log_.opCode, log_.txHash, log_.logIndex, log_.blockNumber);

        _callback(abi.encodeCall(HelloCallback.probe, (address(0))));
        _callback(abi.encodeCall(HelloCallback.pong, (address(0), value, log_.opCode, log_.txHash, log_.logIndex)));
    }

    /// @notice Pays any outstanding system-contract debt from this contract's balance.
    function coverDebt() external {
        _coverDebt();
    }

    function _callback(bytes memory payload) internal {
        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: destChainId, recipient: callback, gasLimit: CALLBACK_GAS_LIMIT, payload: payload
            })
        );
    }

    /// @dev The only unsubscribe path; repeats `setTarget`'s tuple exactly.
    function _unsubscribe(address emitter_) internal {
        SYSTEM.unsubscribe(originChainId, emitter_, PING_TOPIC, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }
}
