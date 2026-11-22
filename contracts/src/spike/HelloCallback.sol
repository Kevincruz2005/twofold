// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

/// @title HelloCallback (T-01 spike, Base Sepolia)
/// @notice Callback recipient for HelloReactive. Deployed by HelloCallbackFactory to prove that
///         `AbstractCallback`'s constructor works when another contract deploys it (ADR-003).
/// @dev `pong` uses the production guard pattern; `probe` only checks the proxy, so it records whatever
///      address Reactive injects even if that address would fail `onlyCallbackSender`.
contract HelloCallback is AbstractCallback {
    /// @notice Number of authenticated pongs received.
    uint256 public pongs;
    /// @notice Value of the last authenticated pong.
    uint256 public lastValue;
    /// @notice Address injected into the first argument of the last probe.
    address public lastInjected;

    /// @notice An authenticated callback arrived.
    /// @param rvm Address Reactive injected into the first argument (must be the RC).
    /// @param value Value from the origin `Ping`.
    /// @param opCode `LogRecord.opCode` as seen by the RC.
    /// @param originTxHash `LogRecord.txHash` as seen by the RC.
    /// @param originLogIndex `LogRecord.logIndex` as seen by the RC.
    event Pong(address indexed rvm, uint256 value, uint256 opCode, uint256 originTxHash, uint256 originLogIndex);

    /// @notice A proxy-authenticated probe arrived.
    /// @param injected Address Reactive injected into the first argument.
    /// @param matchesCallbackSender Whether `injected` equals `_CALLBACK_SENDER`.
    event Probe(address indexed injected, bool matchesCallbackSender);

    /// @param proxy_ Callback proxy on this chain.
    /// @param callbackSender_ The only reactive contract allowed to call `pong`.
    constructor(IPayable proxy_, address callbackSender_) payable AbstractCallback(proxy_, callbackSender_) {}

    /// @notice Production-pattern callback: proxy only, and the injected address must be the RC.
    /// @param rvm_ Overwritten by Reactive with the requesting RC's address.
    /// @param value Value from the origin `Ping`.
    /// @param opCode `LogRecord.opCode` forwarded by the RC.
    /// @param originTxHash `LogRecord.txHash` forwarded by the RC.
    /// @param originLogIndex `LogRecord.logIndex` forwarded by the RC.
    function pong(address rvm_, uint256 value, uint256 opCode, uint256 originTxHash, uint256 originLogIndex)
        external
        onlyServiceProvider
        onlyCallbackSender(rvm_)
    {
        pongs += 1;
        lastValue = value;
        emit Pong(rvm_, value, opCode, originTxHash, originLogIndex);
    }

    /// @notice Diagnostic callback: proxy only. Records the injected address.
    /// @param injected_ Overwritten by Reactive with the requesting RC's address.
    // forge-lint: disable-next-line(missing-zero-check)
    function probe(address injected_) external onlyServiceProvider {
        lastInjected = injected_;
        emit Probe(injected_, injected_ == _CALLBACK_SENDER);
    }

    /// @notice Pays any outstanding proxy debt from this contract's ETH balance.
    function coverDebt() external {
        _coverDebt();
    }
}

/// @title HelloCallbackFactory (T-01 spike, Base Sepolia)
/// @notice Deploys HelloCallback with `new`, forwarding `msg.value` as its gas tank.
contract HelloCallbackFactory {
    /// @notice A callback contract was deployed.
    /// @param callback The new HelloCallback.
    /// @param callbackSender RC allowed to call it.
    /// @param tank Wei forwarded to it.
    event CallbackDeployed(address indexed callback, address indexed callbackSender, uint256 tank);

    /// @notice Deploys a HelloCallback funded with `msg.value`.
    /// @param proxy_ Callback proxy on this chain.
    /// @param callbackSender_ RC allowed to call it.
    /// @return cb The new callback contract.
    function deploy(IPayable proxy_, address callbackSender_) external payable returns (HelloCallback cb) {
        // A freshly created contract is the only recipient, so these are false positives.
        // forge-lint: disable-next-line(arbitrary-send-eth)
        cb = new HelloCallback{value: msg.value}(proxy_, callbackSender_);
        // forge-lint: disable-next-line(reentrancy-events)
        emit CallbackDeployed(address(cb), callbackSender_, msg.value);
    }
}
