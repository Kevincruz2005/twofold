// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockSystem} from "../mocks/MockSystem.sol";
import {LoopFixture} from "./LocalLoop.t.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {Vm, VmSafe} from "forge-std/Vm.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {SkipReason} from "src/lib/TwofoldTypes.sol";

/// @notice A small Reactive Network simulator on top of LoopFixture. A log reaches `react` only if it matches a
///         subscription that is still active (subscribes minus exact unsubscribes, as the system contract keeps them),
///         so a wrong or missing (un)subscribe fails these tests. Callbacks can be delivered twice, as a redelivery
///         would, to prove nothing is ever paid twice.
abstract contract SimulatorFixture is LoopFixture {
    uint256 internal constant IGNORE = 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;
    bool internal deliverTwice;

    /// @dev Delivers only logs that match an active subscription.
    function _feed(uint256 chainId, Vm.Log[] memory logs) internal override {
        for (uint256 i = 0; i < logs.length; i++) {
            IReactive.LogRecord memory r = _record(chainId, logs[i], i);
            if (!_routed(r)) continue;
            vm.prank(SYSTEM);
            rc.react(r);
        }
    }

    /// @dev Whether some active subscription matches the log (0 / address(0) / IGNORE are wildcards).
    function _routed(IReactive.LogRecord memory r) internal view returns (bool) {
        uint256 n = sys.subCount();
        for (uint256 i = 0; i < n; i++) {
            MockSystem.Sub memory s = sys.subAt(i);
            if (_matches(s, r) && _activeCopies(s) > 0) return true;
        }
        return false;
    }

    function _matches(MockSystem.Sub memory s, IReactive.LogRecord memory r) internal pure returns (bool) {
        return (s.chainId == 0 || s.chainId == r.chainId)
            && (s.contractAddress == address(0) || s.contractAddress == r.contractAddress) && _topic(s.topic0, r.topic0)
            && _topic(s.topic1, r.topic1) && _topic(s.topic2, r.topic2) && _topic(s.topic3, r.topic3);
    }

    function _topic(uint256 want, uint256 got) internal pure returns (bool) {
        return want == IGNORE || want == got;
    }

    /// @dev Subscriptions with exactly this tuple minus unsubscriptions with exactly this tuple.
    function _activeCopies(MockSystem.Sub memory s) internal view returns (int256 c) {
        bytes32 h = keccak256(abi.encode(s));
        for (uint256 i = 0; i < sys.subCount(); i++) {
            if (keccak256(abi.encode(sys.subAt(i))) == h) c++;
        }
        for (uint256 i = 0; i < sys.unsubCount(); i++) {
            if (keccak256(abi.encode(sys.unsubAt(i))) == h) c--;
        }
    }

    /// @dev Delivers pending callbacks (twice if `deliverTwice`) and feeds everything they emitted back, repeating
    ///      until no new callbacks appear (held gifts sent by feedback are delivered too).
    function _run() internal {
        for (uint256 round = 0; round < 10 && delivered < sys.callbackCount(); round++) {
            vm.recordLogs();
            uint256 end = sys.callbackCount();
            for (; delivered < end; delivered++) {
                MockSystem.Callback memory cb = sys.callbackAt(delivered);
                (bool ok,) = proxy.deliver(cb.config.recipient, address(rc), cb.config.payload);
                assertTrue(ok, "callback reverted");
                if (deliverTwice) {
                    (ok,) = proxy.deliver(cb.config.recipient, address(rc), cb.config.payload);
                    assertTrue(ok, "redelivery reverted");
                }
            }
            _feed(BASE_SEPOLIA, vm.getRecordedLogs());
        }
    }

    /// @dev Runs any Base Sepolia action as `who` and feeds its logs through the subscriptions.
    function _as(address who, address target, bytes memory call, uint256 value) internal {
        vm.recordLogs();
        vm.prank(who);
        (bool ok,) = target.call{value: value}(call);
        assertTrue(ok, "action failed");
        _feed(BASE_SEPOLIA, vm.getRecordedLogs());
    }

    /// @dev A gift on Unichain Sepolia, routed through the subscriptions.
    function _uniGift(uint256 amount) internal {
        Vm.Log[] memory one = new Vm.Log[](1);
        bytes32[] memory topics = new bytes32[](3);
        topics[0] = bytes32(rc.TRANSFER_TOPIC());
        topics[1] = bytes32(uint256(uint160(donor)));
        topics[2] = bytes32(uint256(uint160(cause)));
        one[0] = VmSafe.Log({topics: topics, data: abi.encode(amount), emitter: USDC_UNI});
        _feed(UNI_SEPOLIA, one);
    }
}

/// @notice End-to-end "never drop a promise" scenarios (ADR-022), through the simulator.
contract SimulatorTest is SimulatorFixture {
    function test_allowanceRunsOutThenReapprovalPaysEveryGift() public {
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 0)), 0);
        _uniGift(2e6);
        _uniGift(3e6);
        _run();
        assertEq(pledge.owedCount(), 2);
        assertEq(usdc.balanceOf(cause), 0);

        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 50e6)), 0);
        _run();
        assertEq(usdc.balanceOf(cause), 5e6, "both gifts matched after the re-approval, nothing else done");
        assertEq(pledge.owedCount(), 0);
    }

    function test_walletRunsDryThenUsdcArrivingPaysWithZeroClicks() public {
        address savings = makeAddr("savings");
        _as(matcher, address(usdc), abi.encodeCall(usdc.transfer, (savings, 100e6)), 0); // matcher empties the wallet
        _uniGift(4e6);
        _run();
        assertEq(pledge.owedCount(), 1);
        assertTrue(rc.getMirror(address(pledge)).shortBalance);

        // salary arrives: a plain USDC transfer into the matcher's wallet, nothing else
        _as(savings, address(usdc), abi.encodeCall(usdc.transfer, (matcher, 10e6)), 0);
        _run();
        assertEq(usdc.balanceOf(cause), 4e6, "matched with no click and no keeper");
        assertEq(pledge.owedCount(), 0);
    }

    function test_lowGasHoldsGiftsUntilTheTankIsToppedUp() public {
        vm.txGasPrice(200_000 gwei); // makes the 0.01 ETH tank look nearly empty after one callback
        _uniGift(2e6);
        _run();
        assertTrue(pledge.gasLow());
        assertTrue(rc.getMirror(address(pledge)).lowGas);

        uint256 sent = sys.callbackCount();
        _uniGift(3e6);
        assertEq(sys.callbackCount(), sent, "held on Lasna: no callback that could push the pledge into debt");
        assertEq(rc.heldOf(address(pledge)).length, 1);

        vm.txGasPrice(1 gwei);
        _as(matcher, address(pledge), "", 0.05 ether); // top-up: TankToppedUp
        _run();
        assertEq(usdc.balanceOf(cause), 5e6);
        assertEq(rc.heldOf(address(pledge)).length, 0);
    }

    function test_everyCallbackDeliveredTwicePaysOnce() public {
        deliverTwice = true;
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 0)), 0);
        _uniGift(2e6);
        _run();
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 50e6)), 0);
        _run();
        _uniGift(1e6);
        _run();
        assertEq(usdc.balanceOf(cause), 3e6, "each gift paid exactly once");
        assertEq(pledge.matchCount(), 2);
    }

    function test_forgivenGiftIsNeverPaid() public {
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 0)), 0);
        vm.recordLogs();
        _uniGift(2e6);
        _run();
        bytes32 key = rc.heldOf(address(pledge))[0];
        _as(matcher, address(pledge), abi.encodeCall(TwofoldPledge.forgive, (key)), 0);
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 50e6)), 0);
        _run();
        assertEq(usdc.balanceOf(cause), 0);
        assertEq(rc.heldOf(address(pledge)).length, 0);
    }

    function test_closedPledgeHearsNothingMore() public {
        _as(matcher, address(pledge), abi.encodeCall(TwofoldPledge.close, ()), 0);
        uint256 calls = sys.callbackCount();
        _uniGift(2e6);
        assertEq(sys.callbackCount(), calls, "the cause's feed was unsubscribed exactly");
        assertEq(rc.livePledgesOf(matcher), 0);
    }

    function test_paidOwedGiftCountsAgainstTheMonthWhenPaid() public {
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 0)), 0);
        vm.warp(T0 + 25 days); // late in the first month
        _uniGift(5e6);
        _run();
        vm.warp(T0 + 31 days); // a new month starts before the refill, inside the 14-day window
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 50e6)), 0);
        _run();
        assertEq(usdc.balanceOf(cause), 5e6);
        assertEq(pledge.periodStart(), T0 + 30 days);
        assertEq(pledge.periodSpent(), 5e6, "caps apply at payout: it counts in the month it is paid");
    }

    function test_owedGiftPastTheWindowIsDroppedNotPaid() public {
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 0)), 0);
        _uniGift(5e6);
        _run();
        vm.warp(block.timestamp + 15 days);
        _as(matcher, address(usdc), abi.encodeCall(usdc.approve, (address(pledge), 50e6)), 0);
        _run();
        assertEq(usdc.balanceOf(cause), 0, "a promise has a deadline");
        assertEq(rc.heldOf(address(pledge)).length, 0);
        assertEq(uint8(SkipReason.OwedExpired), 13);
    }
}
