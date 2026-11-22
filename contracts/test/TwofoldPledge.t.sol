// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PledgeFixture} from "./utils/PledgeFixture.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {ITwofoldRegistry} from "src/interfaces/ITwofoldRegistry.sol";
import {PledgeConfig, SkipReason, Status, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Constructor, storage and views.
contract TwofoldPledgeViewsTest is PledgeFixture {
    function test_constructorStoresImmutables() public view {
        assertEq(pledge.matcher(), matcher);
        assertEq(address(pledge.factory()), address(registry));
        assertEq(address(pledge.usdc()), address(usdc));
        assertEq(pledge.payoutCause(), causeBase);
        assertEq(pledge._CALLBACK_SENDER(), rc);
        assertEq(address(pledge._SERVICE_PROVIDER()), address(proxy));
        assertEq(uint8(pledge.status()), uint8(Status.Active));
        assertFalse(pledge.needsFunds());
        assertEq(pledge.periodStart(), block.timestamp);
        assertEq(address(pledge).balance, TANK);
    }

    function test_configRoundTrips() public view {
        assertEq(keccak256(abi.encode(pledge.config())), keccak256(abi.encode(_config())));
    }

    function test_causeOfLookup() public view {
        assertEq(pledge.causeOf(ETH_SEPOLIA, USDC_ETH), causeEth);
        assertEq(pledge.causeOf(BASE_SEPOLIA, address(usdc)), causeBase);
        assertEq(pledge.causeOf(UNI_SEPOLIA, USDC_UNI), causeUni);
        assertEq(pledge.causeOf(UNI_SEPOLIA, USDC_ETH), address(0));
    }

    function test_constructorRejectsRepeatedChainToken() public {
        PledgeConfig memory cfg = _config();
        cfg.watch[2] = WatchTarget(ETH_SEPOLIA, USDC_ETH, makeAddr("otherCause"));
        vm.expectRevert(abi.encodeWithSelector(TwofoldPledge.DuplicateTarget.selector, ETH_SEPOLIA, USDC_ETH));
        _deploy(cfg);
    }

    function test_constructorRejectsZeroAddresses() public {
        PledgeConfig memory cfg = _config();
        cfg.payoutCause = address(0);
        vm.expectRevert(TwofoldPledge.ZeroAddress.selector);
        _deploy(cfg);

        cfg = _config();
        cfg.watch[0].cause = address(0);
        vm.expectRevert(TwofoldPledge.ZeroAddress.selector);
        _deploy(cfg);

        vm.expectRevert(TwofoldPledge.ZeroAddress.selector);
        new TwofoldPledge(
            IPayable(payable(address(proxy))),
            rc,
            address(0),
            ITwofoldRegistry(address(registry)),
            IERC20(address(usdc)),
            _config()
        );

        vm.expectRevert(TwofoldPledge.ZeroAddress.selector);
        new TwofoldPledge(
            IPayable(payable(address(proxy))),
            address(0),
            matcher,
            ITwofoldRegistry(address(registry)),
            IERC20(address(usdc)),
            _config()
        );
    }

    function test_remainingTotal() public {
        assertEq(pledge.remainingTotal(), type(uint256).max);
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 50e6;
        assertEq(_deploy(cfg).remainingTotal(), 50e6);
    }

    function test_currentPeriodRollsForward() public {
        uint256 start = T0;
        (uint256 s, uint256 spent, uint256 left) = pledge.currentPeriod();
        assertEq(s, start);
        assertEq(spent, 0);
        assertEq(left, 20e6);

        vm.warp(start + 30 days - 1);
        (s,,) = pledge.currentPeriod();
        assertEq(s, start);

        vm.warp(start + 30 days);
        (s,,) = pledge.currentPeriod();
        assertEq(s, start + 30 days);

        vm.warp(start + 95 days);
        (s,,) = pledge.currentPeriod();
        assertEq(s, start + 90 days);
    }

    function test_currentPeriodWithoutCapIsUnbounded() public {
        PledgeConfig memory cfg = _config();
        cfg.periodCap = 0;
        (,, uint256 left) = _deploy(cfg).currentPeriod();
        assertEq(left, type(uint256).max);
    }

    // ---- previewMatch ----------------------------------------------------------------------------

    function test_previewClipsToPerGiftCap() public {
        _fund(100e6, 100e6);
        (uint256 m,) = pledge.previewMatch(10e6);
        assertEq(m, 5e6);
        (m,) = pledge.previewMatch(2e6);
        assertEq(m, 2e6);
    }

    function test_previewAppliesRatio() public {
        PledgeConfig memory cfg = _config();
        cfg.ratioBps = 15_000;
        pledge = _deploy(cfg);
        _fund(100e6, 100e6);
        (uint256 m,) = pledge.previewMatch(2e6);
        assertEq(m, 3e6);
        (m,) = pledge.previewMatch(4e6);
        assertEq(m, 5e6); // 6e6 clipped to the per-gift cap
    }

    function test_previewClipsToTotalCap() public {
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 3e6;
        pledge = _deploy(cfg);
        _fund(100e6, 100e6);
        (uint256 m,) = pledge.previewMatch(5e6);
        assertEq(m, 3e6);
    }

    function test_previewBelowMinGift() public {
        _fund(100e6, 100e6);
        (uint256 m, SkipReason r) = pledge.previewMatch(1e6 - 1);
        assertEq(m, 0);
        assertEq(uint8(r), uint8(SkipReason.BelowMinGift));
    }

    function test_previewExpiredOnlyAfterGrace() public {
        uint256 t0 = T0;
        PledgeConfig memory cfg = _config();
        cfg.endTime = uint64(t0 + 1 days);
        pledge = _deploy(cfg);
        _fund(100e6, 100e6);

        vm.warp(t0 + 1 days + 1 hours);
        (uint256 m,) = pledge.previewMatch(2e6);
        assertEq(m, 2e6);

        vm.warp(t0 + 1 days + 1 hours + 1);
        SkipReason r;
        (m, r) = pledge.previewMatch(2e6);
        assertEq(m, 0);
        assertEq(uint8(r), uint8(SkipReason.Expired));
    }

    function test_previewInsufficientAllowanceAndBalance() public {
        _fund(100e6, 1e6);
        (uint256 m, SkipReason r) = pledge.previewMatch(2e6);
        assertEq(m, 0);
        assertEq(uint8(r), uint8(SkipReason.InsufficientAllowance));

        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
        vm.prank(matcher);
        usdc.transfer(donor, 99e6);
        (m, r) = pledge.previewMatch(2e6);
        assertEq(m, 0);
        assertEq(uint8(r), uint8(SkipReason.InsufficientBalance));
    }

    function test_previewHugeGiftDoesNotRevert() public {
        _fund(100e6, 100e6);
        (uint256 m,) = pledge.previewMatch(type(uint256).max);
        assertEq(m, 5e6);
    }

    // ---- billing -----------------------------------------------------------------------------------

    function test_coverDebtPaysProxyFromTank() public {
        proxy.setDebt(address(pledge), 0.002 ether);
        pledge.coverDebt();
        assertEq(proxy.debt(address(pledge)), 0);
        assertEq(address(pledge).balance, TANK - 0.002 ether);
    }

    function test_tankAcceptsTopUps() public {
        (bool ok,) = address(pledge).call{value: 1 ether}("");
        assertTrue(ok);
        assertEq(address(pledge).balance, TANK + 1 ether);
    }
}
