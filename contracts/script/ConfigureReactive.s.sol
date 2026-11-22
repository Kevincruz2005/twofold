// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {Script} from "forge-std/Script.sol";
import {TwofoldReactive} from "src/TwofoldReactive.sol";

/// @notice Points TwofoldReactive at the factory (owner tx that subscribes to PledgeCreated).
/// @dev TWOFOLD_REACTIVE=<rc> TWOFOLD_FACTORY=<factory> forge script script/ConfigureReactive.s.sol --rpc-url lasna \
///      --private-key $DEPLOYER_PRIVATE_KEY --broadcast
contract ConfigureReactive is Script {
    function run() external {
        require(block.chainid == Constants.LASNA, "run on Lasna");
        TwofoldReactive rc = TwofoldReactive(payable(vm.envAddress("TWOFOLD_REACTIVE")));
        address factory = vm.envAddress("TWOFOLD_FACTORY");
        vm.startBroadcast();
        rc.setFactory(factory);
        vm.stopBroadcast();
    }
}
