// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockUSDC} from "./mocks/MockUSDC.sol";
import {PledgeFixture} from "./utils/PledgeFixture.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {PledgeConfig, SkipReason} from "src/lib/TwofoldTypes.sol";

/// @notice v2 (ADR-022): gifts skipped for short funds are owed and paid on a later delivery; the window, forgive,
///         pause and caps behave as specified.
contract TwofoldPledgeOwedTest is PledgeFixture {
    uint256 internal constant TX = 0xD0E0;

    /// @dev Delivers a Unichain gift with a fixed tx hash, so the same gift can be delivered again.
    function _deliver(uint256 txHash, uint256 amount) internal returns (bool ok) {
        (ok,) = proxy.deliver(address(pledge), rc, _payload(UNI_SEPOLIA, USDC_UNI, causeUni, donor, amount, txHash));
    }

    function _owedKey(uint256 txHash) internal pure returns (bytes32) {
        return _key(UNI_SEPOLIA, txHash, 0);
    }

    function test_fundsSkipEmitsMatchOwedWithTheFullGift() public {
        _fund(100e6, 0);
        bytes32 key = _owedKey(TX);
        uint64 until = uint64(block.timestamp + 14 days);
        vm.expectEmit(address(pledge));
        emit MatchOwed(key, UNI_SEPOLIA, donor, USDC_UNI, causeUni, TX, 0, 3e6, until);
        vm.expectEmit(address(pledge));
        emit MatchSkipped(key, UNI_SEPOLIA, donor, TX, 0, 3e6, SkipReason.InsufficientAllowance);
        assertTrue(_deliver(TX, 3e6));
        assertEq(pledge.owedUntil(key), until);
        assertEq(pledge.owedCount(), 1);
        assertFalse(pledge.consumed(key));
        assertTrue(pledge.needsFunds());
    }

    function test_owedGiftIsPaidOnRedeliveryAfterReapproval() public {
        _fund(100e6, 0);
        _deliver(TX, 3e6);
        vm.prank(matcher);
        usdc.approve(address(pledge), 50e6);

        vm.warp(block.timestamp + 3 days);
        assertTrue(_deliver(TX, 3e6));
        assertEq(usdc.balanceOf(causeBase), 3e6, "paid late, in full");
        assertTrue(pledge.consumed(_owedKey(TX)));
        assertEq(pledge.owedUntil(_owedKey(TX)), 0);
        assertEq(pledge.owedCount(), 0);
        assertFalse(pledge.needsFunds());

        _deliver(TX, 3e6);
        assertEq(usdc.balanceOf(causeBase), 3e6, "and never twice");
    }

    function test_balanceShortGiftIsOwedToo() public {
        _fund(1e6, 100e6);
        _deliver(TX, 3e6);
        assertEq(pledge.owedCount(), 1);
        usdc.mint(matcher, 10e6);
        _deliver(TX, 3e6);
        assertEq(usdc.balanceOf(causeBase), 3e6);
    }

    function test_stillShortStaysOwedWithTheSameDeadline() public {
        _fund(100e6, 0);
        _deliver(TX, 3e6);
        uint64 until = pledge.owedUntil(_owedKey(TX));
        vm.warp(block.timestamp + 5 days);
        _deliver(TX, 3e6);
        assertEq(pledge.owedUntil(_owedKey(TX)), until, "the window does not restart");
        assertEq(pledge.owedCount(), 1, "counted once");
    }

    function test_owedGiftExpiresAfterTheWindow() public {
        _fund(100e6, 0);
        _deliver(TX, 3e6);
        vm.prank(matcher);
        usdc.approve(address(pledge), 50e6);
        vm.warp(block.timestamp + 14 days + 1);

        vm.expectEmit(address(pledge));
        emit MatchSkipped(_owedKey(TX), UNI_SEPOLIA, donor, TX, 0, 3e6, SkipReason.OwedExpired);
        _deliver(TX, 3e6);
        assertEq(usdc.balanceOf(causeBase), 0);
        assertTrue(pledge.consumed(_owedKey(TX)));
        assertEq(pledge.owedCount(), 0);
    }

    function test_owedGiftOnTheLastSecondIsPaid() public {
        _fund(100e6, 0);
        _deliver(TX, 3e6);
        vm.prank(matcher);
        usdc.approve(address(pledge), 50e6);
        vm.warp(pledge.owedUntil(_owedKey(TX)));
        _deliver(TX, 3e6);
        assertEq(usdc.balanceOf(causeBase), 3e6);
    }

    function test_matcherCanForgiveAnOwedGift() public {
        _fund(100e6, 0);
        _deliver(TX, 3e6);
        bytes32 key = _owedKey(TX);
        vm.expectEmit(address(pledge));
        emit OwedForgiven(key);
        vm.prank(matcher);
        pledge.forgive(key);
        assertTrue(pledge.consumed(key));
        assertEq(pledge.owedCount(), 0);

        vm.prank(matcher);
        usdc.approve(address(pledge), 50e6);
        _deliver(TX, 3e6);
        assertEq(usdc.balanceOf(causeBase), 0, "forgiven means never matched");
    }

    function test_forgiveOnlyOwedAndOnlyByMatcher() public {
        bytes32 key = _owedKey(TX);
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldPledge.NotOwed.selector, key));
        pledge.forgive(key);

        _fund(100e6, 0);
        _deliver(TX, 3e6);
        vm.prank(donor);
        vm.expectRevert(TwofoldPledge.NotMatcher.selector);
        pledge.forgive(key);
    }

    function test_freshGiftDuringPauseIsFinal() public {
        _fund(100e6, 100e6);
        vm.prank(matcher);
        pledge.pause();
        _deliver(TX, 3e6);
        assertTrue(pledge.consumed(_owedKey(TX)), "US-04: gifts during a pause are not matched later");
        assertEq(pledge.owedCount(), 0);
    }

    function test_owedGiftSurvivesAPauseAndIsPaidAfterResume() public {
        _fund(100e6, 0);
        _deliver(TX, 3e6);
        vm.startPrank(matcher);
        usdc.approve(address(pledge), 50e6);
        pledge.pause();
        vm.stopPrank();

        _deliver(TX, 3e6); // delivered while paused: still owed
        assertFalse(pledge.consumed(_owedKey(TX)));
        assertEq(pledge.owedCount(), 1);

        vm.prank(matcher);
        pledge.resume();
        _deliver(TX, 3e6);
        assertEq(usdc.balanceOf(causeBase), 3e6);
    }

    function test_capsApplyAtPayoutTime() public {
        _fund(100e6, 0);
        _deliver(TX, 5e6); // owed
        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
        // newer gifts use 18 of the 20 monthly cap
        for (uint256 i = 0; i < 4; i++) {
            _deliver(TX + 1 + i, i < 3 ? 5e6 : 3e6);
        }
        _deliver(TX, 5e6);
        assertEq(usdc.balanceOf(causeBase), 20e6, "the owed gift gets only what is left of the cap");
        assertEq(pledge.periodSpent(), 20e6);
    }

    function test_capReachedAtPayoutIsFinal() public {
        _fund(100e6, 0);
        _deliver(TX, 5e6);
        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
        for (uint256 i = 0; i < 4; i++) {
            _deliver(TX + 1 + i, 5e6);
        }
        _deliver(TX, 5e6);
        assertTrue(pledge.consumed(_owedKey(TX)), "PeriodCapReached settles the debt");
        assertEq(pledge.owedCount(), 0);
    }

    function test_otherSkipsStayFinal() public {
        _fund(100e6, 100e6);
        _deliver(TX, 0.5e6); // BelowMinGift
        assertTrue(pledge.consumed(_owedKey(TX)));
        assertEq(pledge.owedUntil(_owedKey(TX)), 0);
    }
}

/// @notice v2: an optional per-donor cap per period, counted across every chain (every match settles here).
contract TwofoldPledgeDonorCapTest is PledgeFixture {
    function setUp() public override {
        super.setUp();
        PledgeConfig memory cfg = _config();
        cfg.perDonorCap = 6e6;
        pledge = _deploy(cfg);
        _fund(100e6, 100e6);
    }

    function test_donorCapCountsGiftsOnEveryChain() public {
        _gift(ETH_SEPOLIA, USDC_ETH, causeEth, donor, 4e6);
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 4e6); // clipped to the 2 left
        assertEq(usdc.balanceOf(causeBase), 6e6);
        assertEq(pledge.donorSpent(donor), 6e6);

        uint256 txHash = nextTx;
        vm.expectEmit(address(pledge));
        emit MatchSkipped(
            _key(BASE_SEPOLIA, txHash, 0), BASE_SEPOLIA, donor, txHash, 0, 2e6, SkipReason.DonorCapReached
        );
        _gift(BASE_SEPOLIA, address(usdc), causeBase, donor, 2e6);
        assertEq(usdc.balanceOf(causeBase), 6e6, "a third chain does not get around it");
    }

    function test_otherDonorsHaveTheirOwnCap() public {
        address other = makeAddr("other");
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 5e6);
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 5e6);
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, other, 5e6);
        assertEq(pledge.donorSpent(donor), 6e6);
        assertEq(pledge.donorSpent(other), 5e6);
    }

    function test_donorCapResetsWithThePeriod() public {
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 5e6);
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 5e6);
        vm.warp(block.timestamp + 30 days);
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 5e6);
        assertEq(usdc.balanceOf(causeBase), 11e6);
        assertEq(pledge.donorSpent(donor), 5e6);
    }

    function test_failedTransferRestoresTheDonorCounter() public {
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 3e6);
        usdc.setMode(MockUSDC.Mode.ReturnFalse);
        _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 3e6);
        assertEq(pledge.donorSpent(donor), 3e6);
    }

    function test_donorCapNeedsAPeriod() public {
        PledgeConfig memory cfg = pledge.config();
        cfg.periodCap = 0;
        cfg.periodLength = 0;
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldPledge.InvalidConfig.selector, uint8(11)));
        pledge.updateConfig(cfg);
    }
}

/// @notice v2: the pledge warns before its gas tank runs out, and a top-up clears the warning.
contract TwofoldPledgeTankTest is PledgeFixture {
    function test_gasLowWhenTheTankCoversFewerThanFiveCallbacks() public {
        _fund(100e6, 100e6);
        // 0.01 ETH tank; at 10,000 gwei a callback (~150k gas) costs ~0.0015 ETH, so 5 of them exceed the tank.
        vm.txGasPrice(10_000 gwei);
        vm.recordLogs();
        _giftUni(2e6);
        assertTrue(pledge.gasLow());
    }

    function test_noGasLowWithAHealthyTank() public {
        _fund(100e6, 100e6);
        vm.txGasPrice(1 gwei);
        _giftUni(2e6);
        assertFalse(pledge.gasLow());
    }

    function test_topUpClearsGasLowAndEmitsTankToppedUp() public {
        _fund(100e6, 100e6);
        vm.txGasPrice(10_000 gwei);
        _giftUni(2e6);
        assertTrue(pledge.gasLow());

        vm.deal(matcher, 1 ether);
        vm.expectEmit(address(pledge));
        emit TankToppedUp(TANK + 0.05 ether);
        vm.prank(matcher);
        (bool ok,) = address(pledge).call{value: 0.05 ether}("");
        assertTrue(ok);
        assertFalse(pledge.gasLow());
    }

    function test_refreshClearsGasLow() public {
        _fund(100e6, 100e6);
        vm.txGasPrice(10_000 gwei);
        _giftUni(2e6);
        vm.prank(matcher);
        pledge.refresh();
        assertFalse(pledge.gasLow());
    }

    function test_topUpWithoutGasLowEmitsNothing() public {
        vm.deal(matcher, 1 ether);
        vm.recordLogs();
        vm.prank(matcher);
        (bool ok,) = address(pledge).call{value: 0.01 ether}("");
        assertTrue(ok);
        assertEq(vm.getRecordedLogs().length, 0);
    }
}
