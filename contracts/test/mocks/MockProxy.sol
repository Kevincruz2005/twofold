// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {IPayer} from "@reactive/src/interfaces/IPayer.sol";

/// @notice Test double for a Reactive callback proxy on a destination chain.
///         `deliver` overwrites the payload's first argument with the RC address, as Reactive does,
///         then calls the recipient. `charge` bills a recipient through `pay()`.
contract MockProxy {
    error ShortPayload();

    mapping(address => uint256) public debt;

    /// @notice Delivers `payload` to `recipient` after injecting `rc` into its first argument.
    function deliver(address recipient, address rc, bytes memory payload) external returns (bool ok, bytes memory ret) {
        if (payload.length < 36) revert ShortPayload();
        assembly {
            // payload data starts at payload+32; skip the 4-byte selector; first argument word follows.
            mstore(add(payload, 36), rc)
        }
        (ok, ret) = recipient.call(payload);
    }

    /// @notice Asks `payer` to pay `amount` via `pay()`, the way the proxy settles a callback charge.
    function charge(address payer, uint256 amount) external {
        IPayer(payable(payer)).pay(amount);
    }

    function setDebt(address c, uint256 amount) external {
        debt[c] = amount;
    }

    receive() external payable {
        uint256 d = debt[msg.sender];
        debt[msg.sender] = msg.value >= d ? 0 : d - msg.value;
    }
}
