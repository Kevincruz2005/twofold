// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Script, console2} from "forge-std/Script.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";
import {PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Creates the demo standing pledge for "Open Lantern Fund (testnet)" (a fictional cause) and approves its
///         lifetime budget. Run with the matcher's key. Sized for faucet USDC: 1:1, $5 per gift, $20 per 30 days.
/// @dev TWOFOLD_FACTORY=<f> DEMO_CAUSE=<cause> [DEMO_TANK_WEI=2000000000000000] [DEMO_APPROVE=20000000]
///      forge script script/CreateDemoPledge.s.sol --rpc-url base_sepolia --private-key $MATCHER_PRIVATE_KEY --broadcast
contract CreateDemoPledge is Script {
    function run() external returns (address pledge) {
        require(block.chainid == Constants.BASE_SEPOLIA, "run on Base Sepolia");
        TwofoldFactory factory = TwofoldFactory(vm.envAddress("TWOFOLD_FACTORY"));
        address cause = vm.envAddress("DEMO_CAUSE");
        uint256 tank = vm.envOr("DEMO_TANK_WEI", uint256(0.002 ether));
        uint256 allowance = vm.envOr("DEMO_APPROVE", uint256(20e6));

        vm.startBroadcast();
        pledge = factory.createPledge{value: tank}(demoConfig(cause));
        IERC20(Constants.USDC_BASE_SEPOLIA).approve(pledge, allowance);
        vm.stopBroadcast();
        console2.log("TwofoldPledge", pledge);
    }

    /// @notice The demo rules; the cause uses the same address on all three chains.
    function demoConfig(address cause) public pure returns (PledgeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(Constants.ETH_SEPOLIA, Constants.USDC_ETH_SEPOLIA, cause);
        w[1] = WatchTarget(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA, cause);
        w[2] = WatchTarget(Constants.UNI_SEPOLIA, Constants.USDC_UNI_SEPOLIA, cause);
        cfg = PledgeConfig({
            payoutCause: cause,
            ratioBps: 10_000,
            perGiftCap: 5e6,
            periodCap: 20e6,
            periodLength: 30 days,
            totalCap: 0,
            endTime: 0,
            minGift: 1e6,
            circleOnly: false,
            watch: w,
            metadataURI: '{"name":"Open Lantern Fund (testnet)","fictional":true,"sources":{"11155111":"demo","84532":"demo","1301":"demo"}}'
        });
    }
}
