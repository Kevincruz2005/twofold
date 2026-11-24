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
///      [DEMO_TOTAL_CAP=0] [DEMO_CHAIN=0 (all three) | 11155111 | 84532 | 1301] [DEMO_NAME="Open Lantern Fund (testnet)"]
///      [DEMO_RATIO_BPS=10000] [DEMO_PER_GIFT=5000000] [DEMO_MONTHLY=20000000] [DEMO_PER_DONOR=0] (v2 options)
///      forge script script/CreateDemoPledge.s.sol --rpc-url base_sepolia --private-key $MATCHER_PRIVATE_KEY --broadcast
///      A total cap turns the standing pledge into a campaign; names must stay fictional (PRD §8).
contract CreateDemoPledge is Script {
    function run() external returns (address pledge) {
        require(block.chainid == Constants.BASE_SEPOLIA, "run on Base Sepolia");
        TwofoldFactory factory = TwofoldFactory(vm.envAddress("TWOFOLD_FACTORY"));
        address cause = vm.envAddress("DEMO_CAUSE");
        uint256 tank = vm.envOr("DEMO_TANK_WEI", uint256(0.002 ether));
        uint256 allowance = vm.envOr("DEMO_APPROVE", uint256(20e6));

        PledgeConfig memory cfg = configure(
            cause,
            vm.envOr("DEMO_TOTAL_CAP", uint256(0)),
            vm.envOr("DEMO_CHAIN", uint256(0)),
            vm.envOr("DEMO_NAME", string("Open Lantern Fund (testnet)"))
        );

        cfg.ratioBps = uint16(vm.envOr("DEMO_RATIO_BPS", uint256(10_000)));
        cfg.perGiftCap = vm.envOr("DEMO_PER_GIFT", uint256(5e6));
        cfg.periodCap = vm.envOr("DEMO_MONTHLY", uint256(20e6));
        cfg.perDonorCap = vm.envOr("DEMO_PER_DONOR", uint256(0));
        vm.startBroadcast();
        pledge = factory.createPledge{value: tank}(cfg);
        IERC20(Constants.USDC_BASE_SEPOLIA).approve(pledge, allowance);
        vm.stopBroadcast();
        console2.log("TwofoldPledge", pledge);
    }

    /// @notice The demo standing pledge: all three chains, no total cap.
    function demoConfig(address cause) public pure returns (PledgeConfig memory) {
        return configure(cause, 0, 0, "Open Lantern Fund (testnet)");
    }

    /// @notice Demo rules with an optional total cap and an optional single watched chain (0 = all three).
    ///         The cause uses the same address on every watched chain.
    function configure(address cause, uint256 totalCap, uint256 onlyChain, string memory name)
        public
        pure
        returns (PledgeConfig memory cfg)
    {
        WatchTarget[] memory all = new WatchTarget[](3);
        all[0] = WatchTarget(Constants.ETH_SEPOLIA, Constants.USDC_ETH_SEPOLIA, cause);
        all[1] = WatchTarget(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA, cause);
        all[2] = WatchTarget(Constants.UNI_SEPOLIA, Constants.USDC_UNI_SEPOLIA, cause);
        WatchTarget[] memory w = all;
        if (onlyChain != 0) {
            w = new WatchTarget[](1);
            for (uint256 i = 0; i < 3; i++) {
                if (all[i].chainId == onlyChain) w[0] = all[i];
            }
            require(w[0].chainId == onlyChain, "DEMO_CHAIN must be 11155111, 84532 or 1301");
        }
        cfg = PledgeConfig({
            payoutCause: cause,
            ratioBps: 10_000,
            perGiftCap: 5e6,
            periodCap: 20e6,
            periodLength: 30 days,
            totalCap: totalCap,
            endTime: 0,
            minGift: 1e6,
            circleOnly: false,
            perDonorCap: 0,
            watch: w,
            metadataURI: string.concat('{"name":"', name, '","fictional":true}')
        });
    }
}
