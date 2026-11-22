// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {AbstractReactive} from "@reactive/src/base/AbstractReactive.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {ISystemContract} from "@reactive/src/interfaces/ISystemContract.sol";
import {Test} from "forge-std/Test.sol";

/// @dev Exposes the library's internal constants so the toolchain test can check them.
contract ReactiveConstants is AbstractReactive {
    function system() external pure returns (address) {
        return address(SYSTEM);
    }

    function ignore() external pure returns (uint256) {
        return REACTIVE_IGNORE;
    }

    function react(LogRecord calldata) external view onlySystem {}
}

/// @notice Proves the remappings resolve and pins the library constants the design relies on.
contract ToolchainTest is Test {
    function test_reactiveLibConstants() public {
        ReactiveConstants c = new ReactiveConstants();
        assertEq(c.system(), 0x8888888888888888888888888888888888888888);
        assertEq(c.ignore(), 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad);
        assertEq(address(c._SERVICE_PROVIDER()), 0x8888888888888888888888888888888888888888);
    }

    function test_callbackV1Selector() public pure {
        assertEq(
            ISystemContract.requestCallbackV_1_0.selector,
            bytes4(keccak256("requestCallbackV_1_0((uint256,address,uint64,bytes))"))
        );
    }
}
