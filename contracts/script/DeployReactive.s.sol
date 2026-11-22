// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {Script, console2} from "forge-std/Script.sol";
import {TwofoldReactive} from "src/TwofoldReactive.sol";

/// @notice Deploys TwofoldReactive on Lasna (no value, no subscriptions; fund it with SYSTEM.depositTo afterwards).
/// @dev forge script script/DeployReactive.s.sol --rpc-url lasna --private-key $DEPLOYER_PRIVATE_KEY --broadcast
contract DeployReactive is Script {
    function run() external returns (TwofoldReactive rc) {
        require(block.chainid == Constants.LASNA, "run on Lasna");
        vm.startBroadcast();
        rc = new TwofoldReactive(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA);
        vm.stopBroadcast();
        console2.log("TwofoldReactive", address(rc));
    }
}
