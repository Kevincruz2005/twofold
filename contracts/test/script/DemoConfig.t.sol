// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {Test} from "forge-std/Test.sol";
import {Constants} from "script/Constants.sol";
import {CreateDemoChallenge} from "script/CreateDemoChallenge.s.sol";
import {CreateDemoPledge} from "script/CreateDemoPledge.s.sol";
import {TwofoldChallenge} from "src/TwofoldChallenge.sol";
import {TwofoldChallengeFactory} from "src/TwofoldChallengeFactory.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {ChallengeConfig, PledgeConfig} from "src/lib/TwofoldTypes.sol";

/// @notice The demo config passes the factory's validation with the real testnet USDC registry.
contract DemoConfigTest is Test {
    function test_demoConfigIsValid() public {
        vm.chainId(Constants.BASE_SEPOLIA);
        TwofoldFactory f = new TwofoldFactory(
            IPayable(payable(Constants.CALLBACK_PROXY_BASE_SEPOLIA)),
            makeAddr("rc"),
            IERC20(Constants.USDC_BASE_SEPOLIA),
            address(this)
        );
        f.registerUsdc(Constants.ETH_SEPOLIA, Constants.USDC_ETH_SEPOLIA);
        f.registerUsdc(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA);
        f.registerUsdc(Constants.UNI_SEPOLIA, Constants.USDC_UNI_SEPOLIA);

        address cause = makeAddr("Open Lantern Fund (testnet)");
        PledgeConfig memory cfg = new CreateDemoPledge().demoConfig(cause);
        vm.prank(makeAddr("matcher"));
        TwofoldPledge p = TwofoldPledge(payable(f.createPledge(cfg)));
        assertEq(p.payoutCause(), cause);
        assertEq(p.config().watch.length, 3);
        assertLe(bytes(cfg.metadataURI).length, 512);
    }

    function test_campaignVariantIsValid() public {
        vm.chainId(Constants.BASE_SEPOLIA);
        TwofoldFactory f = new TwofoldFactory(
            IPayable(payable(Constants.CALLBACK_PROXY_BASE_SEPOLIA)),
            makeAddr("rc"),
            IERC20(Constants.USDC_BASE_SEPOLIA),
            address(this)
        );
        f.registerUsdc(Constants.UNI_SEPOLIA, Constants.USDC_UNI_SEPOLIA);
        PledgeConfig memory cfg = new CreateDemoPledge()
            .configure(makeAddr("cause2"), 3e6, Constants.UNI_SEPOLIA, "Harbor Seed Collective (testnet)");
        vm.prank(makeAddr("matcher"));
        TwofoldPledge p = TwofoldPledge(payable(f.createPledge(cfg)));
        assertEq(p.config().watch.length, 1);
        assertEq(p.config().watch[0].chainId, Constants.UNI_SEPOLIA);
        assertEq(p.remainingTotal(), 3e6);
    }

    function _challengeFactory() internal returns (TwofoldChallengeFactory cf) {
        vm.chainId(Constants.BASE_SEPOLIA);
        TwofoldFactory f = new TwofoldFactory(
            IPayable(payable(Constants.CALLBACK_PROXY_BASE_SEPOLIA)),
            makeAddr("rc"),
            IERC20(Constants.USDC_BASE_SEPOLIA),
            address(this)
        );
        f.registerUsdc(Constants.ETH_SEPOLIA, Constants.USDC_ETH_SEPOLIA);
        f.registerUsdc(Constants.BASE_SEPOLIA, Constants.USDC_BASE_SEPOLIA);
        f.registerUsdc(Constants.UNI_SEPOLIA, Constants.USDC_UNI_SEPOLIA);
        cf = new TwofoldChallengeFactory(
            IPayable(payable(Constants.CALLBACK_PROXY_BASE_SEPOLIA)),
            makeAddr("crc"),
            IERC20(Constants.USDC_BASE_SEPOLIA),
            f
        );
        f.setChallengeFactory(address(cf));
    }

    function test_demoChallengeDefaultsAreValid() public {
        TwofoldChallengeFactory cf = _challengeFactory();
        address cause = makeAddr("Harbor Seed Collective (testnet)");
        ChallengeConfig memory cfg = new CreateDemoChallenge()
            .configure(
                cause,
                10e6,
                10e6,
                uint64(block.timestamp + 7 days),
                "Harbor Seed Collective (testnet)",
                0,
                1,
                new address[](0)
            );
        assertFalse(cfg.circleOnly);
        vm.deal(makeAddr("sponsor"), 1 ether);
        vm.prank(makeAddr("sponsor"));
        TwofoldChallenge c = TwofoldChallenge(payable(cf.createChallenge{value: 0.002 ether}(cfg)));
        assertEq(c.minDonors(), 1);
        assertEq(c.config().maxPerDonor, 0);
    }

    function test_demoChallengeWithDonorRulesAndCircleIsValid() public {
        TwofoldChallengeFactory cf = _challengeFactory();
        address[] memory circle = new address[](3);
        circle[0] = makeAddr("friend1");
        circle[1] = makeAddr("friend2");
        circle[2] = makeAddr("friend3");
        ChallengeConfig memory cfg = new CreateDemoChallenge()
            .configure(
                makeAddr("cause3"),
                10e6,
                10e6,
                uint64(block.timestamp + 7 days),
                "Harbor Seed Collective (testnet)",
                4e6,
                3,
                circle
            );
        assertTrue(cfg.circleOnly);
        vm.deal(makeAddr("sponsor"), 1 ether);
        vm.prank(makeAddr("sponsor"));
        TwofoldChallenge c = TwofoldChallenge(payable(cf.createChallenge{value: 0.002 ether}(cfg)));
        assertEq(c.config().circle.length, 3);
        assertEq(c.minDonors(), 3);
    }
}
