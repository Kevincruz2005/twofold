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
///      [DEMO_MAX_PER_DONOR=0] [DEMO_MIN_DONORS=1] [DEMO_CIRCLE=0xA,0xB,...]
///      (DEMO_MAX_PER_DONOR caps what each wallet counts toward the goal, 0 = no ceiling; DEMO_MIN_DONORS is how many
///      distinct donors must give; DEMO_CIRCLE, when set, makes the challenge circle-only: only those donors count)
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
            vm.envOr("DEMO_NAME", string("Harbor Seed Collective (testnet)")),
            vm.envOr("DEMO_MAX_PER_DONOR", uint256(0)),
            // forge-lint: disable-next-line(unsafe-typecast)
            uint32(vm.envOr("DEMO_MIN_DONORS", uint256(1))),
            vm.envOr("DEMO_CIRCLE", ",", new address[](0))
        );
        vm.startBroadcast();
        challenge = factory.createChallenge{value: vm.envOr("DEMO_TANK_WEI", uint256(0.002 ether))}(cfg);
        IERC20(Constants.USDC_BASE_SEPOLIA).approve(challenge, cfg.grant);
        vm.stopBroadcast();
        console2.log("TwofoldChallenge", challenge);
    }

    /// @notice Demo challenge rules: the same cause address on every chain, $1 minimum gift. A non-empty `circle`
    ///         makes it circle-only.
    function configure(
        address cause,
        uint256 goal,
        uint256 grant,
        uint64 deadline,
        string memory name,
        uint256 maxPerDonor,
        uint32 minDonors,
        address[] memory circle
    ) public pure returns (ChallengeConfig memory cfg) {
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
            maxPerDonor: maxPerDonor,
            minDonors: minDonors,
            circleOnly: circle.length != 0,
            circle: circle,
            watch: w,
            metadataURI: string.concat('{"name":"', name, '","fictional":true}')
        });
    }
}
