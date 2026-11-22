// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ISystemContract} from "@reactive/src/interfaces/ISystemContract.sol";

/// @notice Test double for the Reactive system contract. Etch its code at 0x8888…8888 with `vm.etch`.
///         Records every subscribe / unsubscribe / requestCallbackV_1_0 call for assertions.
contract MockSystem {
    struct Sub {
        address caller;
        uint256 chainId;
        address contractAddress;
        uint256 topic0;
        uint256 topic1;
        uint256 topic2;
        uint256 topic3;
    }

    struct Callback {
        address caller;
        ISystemContract.CallbackConfiguration_V_1_0 config;
    }

    Sub[] internal _subs;
    Sub[] internal _unsubs;
    Callback[] internal _callbacks;
    mapping(address => uint256) public debt;

    function subscribe(uint256 chainId, address c, uint256 t0, uint256 t1, uint256 t2, uint256 t3) external {
        _subs.push(Sub(msg.sender, chainId, c, t0, t1, t2, t3));
    }

    function unsubscribe(uint256 chainId, address c, uint256 t0, uint256 t1, uint256 t2, uint256 t3) external {
        _unsubs.push(Sub(msg.sender, chainId, c, t0, t1, t2, t3));
    }

    function requestCallbackV_1_0(ISystemContract.CallbackConfiguration_V_1_0 memory config) external {
        _callbacks.push(Callback(msg.sender, config));
    }

    function setDebt(address c, uint256 amount) external {
        debt[c] = amount;
    }

    receive() external payable {
        uint256 d = debt[msg.sender];
        debt[msg.sender] = msg.value >= d ? 0 : d - msg.value;
    }

    function subCount() external view returns (uint256) {
        return _subs.length;
    }

    function unsubCount() external view returns (uint256) {
        return _unsubs.length;
    }

    function callbackCount() external view returns (uint256) {
        return _callbacks.length;
    }

    function subAt(uint256 i) external view returns (Sub memory) {
        return _subs[i];
    }

    function unsubAt(uint256 i) external view returns (Sub memory) {
        return _unsubs[i];
    }

    function callbackAt(uint256 i) external view returns (Callback memory) {
        return _callbacks[i];
    }
}
