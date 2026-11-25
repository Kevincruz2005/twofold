// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "../mocks/MockProxy.sol";
import {MockSystem} from "../mocks/MockSystem.sol";
import {MockUSDC} from "../mocks/MockUSDC.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {Test} from "forge-std/Test.sol";
import {console2} from "forge-std/console2.sol";
import {TwofoldChallenge} from "src/TwofoldChallenge.sol";
import {TwofoldChallengeReactive} from "src/TwofoldChallengeReactive.sol";
import {ChallengeConfig, ITwofoldEvents, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Gas of the challenge paths: the RC's react (gift to a cause with 4 challenges, a Cron tick scanning 8, a
///         retirement) against the 700k budget, and the unlock / expire callbacks against the 300k callback gas limit.
contract ChallengeGasTest is Test, ITwofoldEvents {
    address internal constant SYSTEM = 0x8888888888888888888888888888888888888888;
    uint256 internal constant BUDGET = 700_000;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;
    address internal constant USDC_BASE = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    address internal constant USDC_UNI = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
    uint256 internal constant T0 = 1_800_000_000;

    MockSystem internal sys;
    TwofoldChallengeReactive internal crc;
    address internal cf = makeAddr("challengeFactory");
    address internal cause = makeAddr("cause");
    uint256 internal nextTx = 1;

    function setUp() public {
        vm.warp(T0);
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        crc = new TwofoldChallengeReactive(BASE_SEPOLIA, USDC_BASE);
        crc.setFactories(cf, makeAddr("pledgeFactory"));
    }

    function _cfg(uint256 targets) internal view returns (ChallengeConfig memory cfg) {
        return _cfg(targets, 0);
    }

    function _cfg(uint256 targets, uint256 circleSize) internal view returns (ChallengeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](targets);
        w[0] = WatchTarget(UNI_SEPOLIA, USDC_UNI, cause);
        for (uint256 i = 1; i < targets; i++) {
            w[i] = WatchTarget(1000 + i, address(uint160(0x3000 + i)), address(uint160(0x4000 + i)));
        }
        address[] memory circle = new address[](circleSize);
        for (uint256 i = 0; i < circleSize; i++) {
            circle[i] = address(uint160(0x5000 + i));
        }
        bool ringed = circleSize != 0;
        cfg = ChallengeConfig(
            cause,
            10e6,
            10e6,
            uint64(T0 + 7 days),
            1e6,
            ringed ? 5e6 : 0,
            ringed ? 2 : 1,
            ringed,
            circle,
            w,
            string(new bytes(512))
        );
    }

    function _react(address emitter, uint256 chainId, uint256 t0, uint256 t1, uint256 t2, uint256 op, bytes memory d)
        internal
        returns (uint256 used)
    {
        IReactive.LogRecord memory l = IReactive.LogRecord(chainId, emitter, t0, t1, t2, 0, d, 1, op, 0, nextTx++, 0);
        vm.prank(SYSTEM);
        uint256 before = gasleft();
        crc.react(l);
        used = before - gasleft();
    }

    function _create(uint256 i, uint256 targets) internal returns (uint256) {
        return _react(
            cf, BASE_SEPOLIA, uint256(ChallengeCreated.selector), 0x9000 + i, 0x8000 + i, 3, abi.encode(_cfg(targets))
        );
    }

    function test_createdGasSixTargets() public {
        sys.setLight(true);
        uint256 used = _create(0, 6);
        console2.log("ChallengeCreated, 6 targets + cron =", used);
        assertLt(used, 900_000);
    }

    function _createdWithCircle(uint256 targets, uint256 members) internal returns (uint256 used) {
        sys.setLight(true);
        used = _react(
            cf, BASE_SEPOLIA, uint256(ChallengeCreated.selector), 0x9000, 0x8000, 3, abi.encode(_cfg(targets, members))
        );
        console2.log("ChallengeCreated, targets/members =", targets, members);
        console2.log("  gas =", used);
        assertLt(used, 900_000);
    }

    /// The factory admits a circle only while 96 * targets + 23 * members <= 620 (TwofoldConfig); these are the edges.
    function test_createdGasSixTargetsOneMember() public {
        _createdWithCircle(6, 1);
    }

    function test_createdGasThreeTargetsFourteenMembers() public {
        _createdWithCircle(3, 14);
    }

    function test_createdGasOneTargetTwentyMembers() public {
        _createdWithCircle(1, 20);
    }

    function test_giftToFourChallengesReachingEveryGoal() public {
        for (uint256 i = 0; i < 4; i++) {
            _create(i, 1);
        }
        sys.setLight(true);
        uint256 used =
            _react(USDC_UNI, UNI_SEPOLIA, crc.TRANSFER_TOPIC(), 0xD0, uint256(uint160(cause)), 3, abi.encode(10e6));
        console2.log("gift counted by 4 challenges, 4 unlocks requested =", used);
        assertLt(used, BUDGET);
    }

    function test_tickScanningEightExpiries() public {
        for (uint256 i = 0; i < 12; i++) {
            _create(i, 1);
        }
        vm.warp(T0 + 8 days);
        sys.setLight(true);
        uint256 used = _react(crc.CRON_EMITTER(), block.chainid, crc.CRON_TOPIC(), 1, 0, 2, "");
        console2.log("cron tick, 8 of 12 scanned, 8 expiries requested =", used);
        assertLt(used, BUDGET);
    }

    function test_retireLastChallengeSixTargets() public {
        _create(0, 6);
        sys.setLight(true);
        uint256 used = _react(address(0x9000), BASE_SEPOLIA, uint256(ChallengeExpired.selector), 0, 0, 1, abi.encode(0));
        console2.log("retire (6 gift feeds + feedback + approval + cron unsubscribed) =", used);
        assertLt(used, BUDGET);
    }

    /// @dev The callbacks the challenge RC requests, as the proxy delivers them, cold.
    function test_unlockAndExpireFitTheCallbackGasLimit() public {
        MockProxy proxy = new MockProxy();
        MockUSDC usdc = new MockUSDC();
        address sponsor = makeAddr("sponsor");
        WatchTarget[] memory w = new WatchTarget[](1);
        w[0] = WatchTarget(UNI_SEPOLIA, USDC_UNI, cause);
        ChallengeConfig memory cfg =
            ChallengeConfig(cause, 10e6, 10e6, uint64(T0 + 7 days), 1e6, 0, 1, false, new address[](0), w, "{}");
        TwofoldChallenge c = new TwofoldChallenge{value: 0.01 ether}(
            IPayable(payable(address(proxy))), address(crc), sponsor, IERC20(address(usdc)), cfg
        );
        usdc.mint(sponsor, 100e6);
        vm.prank(sponsor);
        usdc.approve(address(c), 100e6);

        vm.cool(address(c));
        vm.cool(address(usdc));
        uint256 before = gasleft();
        proxy.deliver(address(c), address(crc), abi.encodeCall(TwofoldChallenge.unlock, (address(0), 10e6, 3, 3, 0)));
        uint256 unlockGas = before - gasleft();
        console2.log("unlock callback =", unlockGas);

        TwofoldChallenge c2 = new TwofoldChallenge{value: 0.01 ether}(
            IPayable(payable(address(proxy))), address(crc), sponsor, IERC20(address(usdc)), cfg
        );
        vm.warp(T0 + 8 days);
        vm.txGasPrice(1 gwei);
        vm.cool(address(c2));
        before = gasleft();
        proxy.deliver(address(c2), address(crc), abi.encodeCall(TwofoldChallenge.expire, (address(0))));
        uint256 expireGas = before - gasleft();
        console2.log("expire callback (with refund) =", expireGas);

        uint256 worst = unlockGas > expireGas ? unlockGas : expireGas;
        assertLe(((worst + 30_000) * 3) / 2, crc.callbackGasLimit(), "1.5x the worst + 30k fits the limit");
    }
}
