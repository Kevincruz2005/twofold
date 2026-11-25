// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Constants} from "./Constants.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Script, console2} from "forge-std/Script.sol";
import {TwofoldChallengeFactory} from "src/TwofoldChallengeFactory.sol";
import {ChallengeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Creates a demo challenge grant for a fictional cause on all three chains and approves the grant. Run with the
///         sponsor's key. Sized for faucet USDC: "I give 10 USDC when donors raise 10 USDC within DEMO_DAYS days".
/// @dev TWOFOLD_CHALLENGE_FACTORY=<cf> DEMO_CAUSE=<cause> [DEMO_GOAL=10000000] [DEMO_GRANT=10000000] [DEMO_DAYS=7]
///      [DEMO_TANK_WEI=2000000000000000] [DEMO_NAME="Harbor Seed Collective (testnet)"] [DEMO_EXTRA_MINUTES=0]
///      (DEMO_DAYS=0 DEMO_EXTRA_MINUTES=30 makes a short challenge to watch the Cron heartbeat expire it)
///      forge script script/CreateDemoChallenge.s.sol --rpc-url base_sepolia --private-key $SPONSOR_KEY --broadcast
contract CreateDemoChallenge is Script {
    function run() external returns (address challenge) {
        require(block.chainid == Constants.BASE_SEPOLIA, "run on Base Sepolia");
        TwofoldChallengeFactory factory = TwofoldChallengeFactory(vm.envAddress("TWOFOLD_CHALLENGE_FACTORY"));
        ChallengeConfig memory cfg = configure(
            vm.envAddress("DEMO_CAUSE"),
            vm.envOr("DEMO_GOAL", uint256(10e6)),
            vm.envOr("DEMO_GRANT", uint256(10e6)),
            uint64(
                block.timestamp + vm.envOr("DEMO_DAYS", uint256(7)) * 1 days
                    + vm.envOr("DEMO_EXTRA_MINUTES", uint256(0)) * 1 minutes
            ),
            vm.envOr("DEMO_NAME", string("Harbor Seed Collective (testnet)"))
        );
        vm.startBroadcast();
        challenge = factory.createChallenge{value: vm.envOr("DEMO_TANK_WEI", uint256(0.002 ether))}(cfg);
        IERC20(Constants.USDC_BASE_SEPOLIA).approve(challenge, cfg.grant);
        vm.stopBroadcast();
        console2.log("TwofoldChallenge", challenge);
    }

    /// @notice Demo challenge rules: the same cause address on every chain, $1 minimum gift.
    function configure(address cause, uint256 goal, uint256 grant, uint64 deadline, string memory name)
        public
        pure
        returns (ChallengeConfig memory cfg)
    {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(Constants.ETH_SEPOLIA, Constants.USDC_ETH_SEPOLIA, cause);
        w[1] = WatchTarget(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA, cause);
        w[2] = WatchTarget(Constants.UNI_SEPOLIA, Constants.USDC_UNI_SEPOLIA, cause);
        cfg = ChallengeConfig({
            payoutCause: cause,
            goal: goal,
            grant: grant,
            deadline: deadline,
            minGift: 1e6,
            maxPerDonor: 0,
            minDonors: 1,
            circleOnly: false,
            circle: new address[](0),
            watch: w,
            metadataURI: string.concat('{"name":"', name, '","fictional":true}')
        });
    }
}
