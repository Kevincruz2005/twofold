// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {Script} from "forge-std/Script.sol";
import {TwofoldChallengeReactive} from "src/TwofoldChallengeReactive.sol";

/// @notice Points TwofoldChallengeReactive at both factories (owner tx that subscribes to their events). Run it before
///         any pledge or challenge exists, so every matcher is known as an excluded sender.
/// @dev TWOFOLD_CHALLENGE_REACTIVE=<crc> TWOFOLD_CHALLENGE_FACTORY=<cf> TWOFOLD_FACTORY=<factory> \
///      forge script script/ConfigureChallengeReactive.s.sol --rpc-url lasna --private-key $DEPLOYER_PRIVATE_KEY --broadcast
contract ConfigureChallengeReactive is Script {
    function run() external {
        require(block.chainid == Constants.LASNA, "run on Lasna");
        TwofoldChallengeReactive crc = TwofoldChallengeReactive(payable(vm.envAddress("TWOFOLD_CHALLENGE_REACTIVE")));
        vm.startBroadcast();
        crc.setFactories(vm.envAddress("TWOFOLD_CHALLENGE_FACTORY"), vm.envAddress("TWOFOLD_FACTORY"));
        vm.stopBroadcast();
    }
}
