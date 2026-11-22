// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {Script, console2} from "forge-std/Script.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";

/// @notice Deploys TwofoldFactory on Base Sepolia and registers official USDC for the three origin chains.
/// @dev TWOFOLD_REACTIVE=<rc> forge script script/DeployFactory.s.sol --rpc-url base_sepolia \
///      --private-key $DEPLOYER_PRIVATE_KEY --broadcast
contract DeployFactory is Script {
    function run() external returns (TwofoldFactory factory) {
        require(block.chainid == Constants.BASE_SEPOLIA, "run on Base Sepolia");
        address rc = vm.envAddress("TWOFOLD_REACTIVE");
        vm.startBroadcast();
        (, address deployer,) = vm.readCallers();
        factory = new TwofoldFactory(
            IPayable(payable(Constants.CALLBACK_PROXY_BASE_SEPOLIA)), rc, IERC20(Constants.USDC_BASE_SEPOLIA), deployer
        );
        factory.registerUsdc(Constants.ETH_SEPOLIA, Constants.USDC_ETH_SEPOLIA);
        factory.registerUsdc(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA);
        factory.registerUsdc(Constants.UNI_SEPOLIA, Constants.USDC_UNI_SEPOLIA);
        vm.stopBroadcast();
        console2.log("TwofoldFactory", address(factory));
    }
}
