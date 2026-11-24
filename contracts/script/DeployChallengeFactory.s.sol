// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {Script, console2} from "forge-std/Script.sol";
import {TwofoldChallengeFactory} from "src/TwofoldChallengeFactory.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";

/// @notice Deploys TwofoldChallengeFactory on Base Sepolia and lets it register sponsors on the pledge factory.
/// @dev TWOFOLD_CHALLENGE_REACTIVE=<crc> TWOFOLD_FACTORY=<factory> forge script script/DeployChallengeFactory.s.sol \
///      --rpc-url base_sepolia --private-key $DEPLOYER_PRIVATE_KEY --broadcast   (the pledge factory's owner)
contract DeployChallengeFactory is Script {
    function run() external returns (TwofoldChallengeFactory cf) {
        require(block.chainid == Constants.BASE_SEPOLIA, "run on Base Sepolia");
        address crc = vm.envAddress("TWOFOLD_CHALLENGE_REACTIVE");
        TwofoldFactory pledgeFactory = TwofoldFactory(vm.envAddress("TWOFOLD_FACTORY"));
        vm.startBroadcast();
        cf = new TwofoldChallengeFactory(
            IPayable(payable(Constants.CALLBACK_PROXY_BASE_SEPOLIA)),
            crc,
            IERC20(Constants.USDC_BASE_SEPOLIA),
            pledgeFactory
        );
        pledgeFactory.setChallengeFactory(address(cf));
        vm.stopBroadcast();
        console2.log("TwofoldChallengeFactory", address(cf));
    }
}
