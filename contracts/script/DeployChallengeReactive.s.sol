// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {Script, console2} from "forge-std/Script.sol";
import {TwofoldChallengeReactive} from "src/TwofoldChallengeReactive.sol";

/// @notice Deploys TwofoldChallengeReactive on Lasna (no subscriptions yet; fund it with SYSTEM.depositTo afterwards).
/// @dev forge script script/DeployChallengeReactive.s.sol --rpc-url lasna --private-key $DEPLOYER_PRIVATE_KEY --broadcast
contract DeployChallengeReactive is Script {
    function run() external returns (TwofoldChallengeReactive crc) {
        require(block.chainid == Constants.LASNA, "run on Lasna");
        vm.startBroadcast();
        crc = new TwofoldChallengeReactive(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA);
        vm.stopBroadcast();
        console2.log("TwofoldChallengeReactive", address(crc));
    }
}
