// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockUSDC} from "./mocks/MockUSDC.sol";
import {PledgeHarness} from "./mocks/PledgeHarness.sol";
import {PledgeFixture} from "./utils/PledgeFixture.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {AbstractPayer} from "@reactive/src/base/AbstractPayer.sol";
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

/// @notice matchGift: payment, clipping, periods, exhaustion, funds and rollback.
contract TwofoldPledgeMatchTest is PledgeFixture {
    function test_matchPaysPayoutCauseFromMatcher() public {
        _fund(100e6, 100e6);
        uint256 txHash = nextTx;
        bytes32 key = _key(UNI_SEPOLIA, txHash, 0);

        vm.expectEmit(address(pledge));
        emit Matched(key, UNI_SEPOLIA, donor, USDC_UNI, txHash, 0, 2e6, 2e6, T0, 2e6, 2e6);
        assertTrue(_giftUni(2e6));

        assertEq(usdc.balanceOf(causeBase), 2e6);
        assertEq(usdc.balanceOf(matcher), 98e6);
        assertEq(usdc.balanceOf(address(pledge)), 0);
        assertEq(pledge.periodSpent(), 2e6);
        assertEq(pledge.totalSpent(), 2e6);
        assertEq(pledge.matchCount(), 1);
        assertTrue(pledge.consumed(key));
    }

    function test_giftsOnEveryWatchedChainPayTheSamePayoutCause() public {
        _fund(100e6, 100e6);
        assertTrue(_gift(ETH_SEPOLIA, USDC_ETH, causeEth, donor, 1e6));
        assertTrue(_gift(BASE_SEPOLIA, address(usdc), causeBase, donor, 2e6));
        assertTrue(_gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 3e6));
        assertEq(usdc.balanceOf(causeBase), 6e6);
        assertEq(pledge.matchCount(), 3);
    }

    function test_matchClipsToPerGiftCap() public {
        _fund(100e6, 100e6);
        _giftUni(10e6);
        assertEq(usdc.balanceOf(causeBase), 5e6);
    }

    function test_matchAppliesRatio() public {
        PledgeConfig memory cfg = _config();
        cfg.ratioBps = 5_000;
        pledge = _deploy(cfg);
        _fund(100e6, 100e6);
        _giftUni(3e6);
        assertEq(usdc.balanceOf(causeBase), 1.5e6);
    }

    function test_periodCapClipsThenSkips() public {
        _fund(100e6, 100e6);
        _giftUni(5e6);
        _giftUni(5e6);
        _giftUni(5e6);
        _giftUni(3e6); // 18 spent
        _giftUni(5e6); // clipped to 2
        assertEq(pledge.periodSpent(), 20e6);
        assertEq(usdc.balanceOf(causeBase), 20e6);

        uint256 txHash = nextTx;
        vm.expectEmit(address(pledge));
        emit MatchSkipped(_key(UNI_SEPOLIA, txHash, 0), UNI_SEPOLIA, donor, txHash, 0, 5e6, SkipReason.PeriodCapReached);
        _giftUni(5e6);
        assertEq(usdc.balanceOf(causeBase), 20e6);
    }

    function test_periodRollsAndMatchingResumes() public {
        _fund(100e6, 100e6);
        for (uint256 i = 0; i < 4; i++) {
            _giftUni(5e6);
        }
        assertEq(pledge.periodSpent(), 20e6);

        vm.warp(T0 + 30 days);
        _giftUni(4e6);
        assertEq(pledge.periodStart(), T0 + 30 days);
        assertEq(pledge.periodSpent(), 4e6);
        assertEq(pledge.totalSpent(), 24e6);

        vm.warp(T0 + 100 days); // skips two empty periods
        _giftUni(1e6);
        assertEq(pledge.periodStart(), T0 + 90 days);
        assertEq(pledge.periodSpent(), 1e6);
    }

    function test_totalCapClipsAndExhausts() public {
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 7e6;
        pledge = _deploy(cfg);
        _fund(100e6, 100e6);

        _giftUni(5e6);
        vm.expectEmit(address(pledge));
        emit Exhausted(7e6);
        _giftUni(5e6); // clipped to 2
        assertEq(pledge.totalSpent(), 7e6);
        assertEq(uint8(pledge.status()), uint8(Status.Exhausted));

        uint256 txHash = nextTx;
        vm.expectEmit(address(pledge));
        emit MatchSkipped(_key(UNI_SEPOLIA, txHash, 0), UNI_SEPOLIA, donor, txHash, 0, 5e6, SkipReason.NotActive);
        _giftUni(5e6);
        assertEq(usdc.balanceOf(causeBase), 7e6);
    }

    function test_needsFundsSetThenClearedByNextMatch() public {
        _fund(100e6, 1e6);
        _giftUni(2e6);
        assertTrue(pledge.needsFunds());
        assertEq(usdc.balanceOf(causeBase), 0);

        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
        _giftUni(2e6);
        assertFalse(pledge.needsFunds());
        assertEq(usdc.balanceOf(causeBase), 2e6);
    }

    function test_transferReturningFalseRollsBack() public {
        _fund(100e6, 100e6);
        usdc.setMode(MockUSDC.Mode.ReturnFalse);
        uint256 txHash = nextTx;
        vm.expectEmit(address(pledge));
        emit MatchSkipped(_key(UNI_SEPOLIA, txHash, 0), UNI_SEPOLIA, donor, txHash, 0, 2e6, SkipReason.TransferFailed);
        assertTrue(_giftUni(2e6));
        _assertNothingSpent();
        assertTrue(pledge.consumed(_key(UNI_SEPOLIA, txHash, 0)));
    }

    function test_transferRevertingRollsBack() public {
        _fund(100e6, 100e6);
        usdc.setMode(MockUSDC.Mode.Revert);
        assertTrue(_giftUni(2e6)); // the callback itself does not revert
        _assertNothingSpent();
    }

    function test_transferFailureKeepsNeedsFundsAsItWas() public {
        _fund(100e6, 1e6);
        _giftUni(2e6);
        assertTrue(pledge.needsFunds());
        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
        usdc.setMode(MockUSDC.Mode.ReturnFalse);
        _giftUni(2e6);
        assertTrue(pledge.needsFunds());
    }

    function test_pledgeNeverHoldsUsdc() public {
        _fund(100e6, 100e6);
        for (uint256 i = 0; i < 6; i++) {
            _giftUni(3e6);
        }
        assertEq(usdc.balanceOf(address(pledge)), 0);
        assertEq(usdc.balanceOf(causeBase), 18e6);
    }

    function _assertNothingSpent() internal view {
        assertEq(pledge.periodSpent(), 0);
        assertEq(pledge.totalSpent(), 0);
        assertEq(pledge.matchCount(), 0);
        assertEq(usdc.balanceOf(causeBase), 0);
        assertEq(usdc.balanceOf(matcher), 100e6);
    }
}

/// @notice Every SkipReason and both auth failures.
contract TwofoldPledgeSkipTest is PledgeFixture {
    PledgeHarness internal h;

    function setUp() public override {
        super.setUp();
        _useHarness(_config());
        _fund(100e6, 100e6);
    }

    function _useHarness(PledgeConfig memory cfg) internal {
        h = new PledgeHarness(
            IPayable(payable(address(proxy))),
            rc,
            matcher,
            ITwofoldRegistry(address(registry)),
            IERC20(address(usdc)),
            cfg
        );
        pledge = TwofoldPledge(payable(address(h)));
        registry.setPledge(address(h), true);
    }

    /// @dev Delivers one gift and asserts it was skipped with `reason` and nothing was paid.
    function _expectSkip(uint256 chainId, address token, address cause, address from, uint256 amount, SkipReason reason)
        internal
    {
        uint256 txHash = nextTx;
        uint256 paidBefore = usdc.balanceOf(causeBase);
        vm.expectEmit(address(pledge));
        emit MatchSkipped(_key(chainId, txHash, 0), chainId, from, txHash, 0, amount, reason);
        assertTrue(_gift(chainId, token, cause, from, amount), "callback must not revert");
        assertEq(usdc.balanceOf(causeBase), paidBefore, "nothing paid");
        bytes32 key = _key(chainId, txHash, 0);
        if (reason == SkipReason.InsufficientAllowance || reason == SkipReason.InsufficientBalance) {
            assertFalse(pledge.consumed(key), "a funds skip is owed, not consumed (ADR-022)");
            assertEq(pledge.owedUntil(key), block.timestamp + pledge.OWE_WINDOW(), "owed for 14 days");
        } else {
            assertTrue(pledge.consumed(key), "key consumed on a final skip");
            assertEq(pledge.owedUntil(key), 0);
        }
    }

    function _expectSkipUni(address from, uint256 amount, SkipReason reason) internal {
        _expectSkip(UNI_SEPOLIA, USDC_UNI, causeUni, from, amount, reason);
    }

    // ---- auth (I-8) ------------------------------------------------------------------------------

    function test_authDirectCallReverts() public {
        vm.expectRevert(abi.encodeWithSelector(AbstractPayer.NotAuthorized.selector, address(this), address(proxy)));
        pledge.matchGift(rc, UNI_SEPOLIA, USDC_UNI, causeUni, donor, 2e6, 1, 0);
    }

    function test_authWrongInjectedSenderReverts() public {
        address attacker = makeAddr("attacker");
        (bool ok, bytes memory ret) =
            proxy.deliver(address(pledge), attacker, _payload(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 2e6, 1));
        assertFalse(ok);
        assertEq(ret, abi.encodeWithSelector(AbstractCallback.CallbackNotAuthorized.selector, attacker, rc));
        assertFalse(pledge.consumed(_key(UNI_SEPOLIA, 1, 0)));
    }

    function test_authProxyWithoutInjectionReverts() public {
        vm.prank(address(proxy));
        vm.expectRevert(abi.encodeWithSelector(AbstractCallback.CallbackNotAuthorized.selector, address(0), rc));
        pledge.matchGift(address(0), UNI_SEPOLIA, USDC_UNI, causeUni, donor, 2e6, 1, 0);
    }

    // ---- Duplicate ---------------------------------------------------------------------------------

    function test_skipDuplicateAfterMatch() public {
        bytes memory p = _payload(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 2e6, 0x77);
        (bool ok,) = proxy.deliver(address(pledge), rc, p);
        assertTrue(ok);
        vm.expectEmit(address(pledge));
        emit MatchSkipped(_key(UNI_SEPOLIA, 0x77, 0), UNI_SEPOLIA, donor, 0x77, 0, 2e6, SkipReason.Duplicate);
        (ok,) = proxy.deliver(address(pledge), rc, p);
        assertTrue(ok);
        assertEq(usdc.balanceOf(causeBase), 2e6);
        assertEq(pledge.matchCount(), 1);
    }

    function test_skipDuplicateAfterSkip() public {
        bytes memory p = _payload(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 1, 0x78); // below min gift
        proxy.deliver(address(pledge), rc, p);
        vm.expectEmit(address(pledge));
        emit MatchSkipped(_key(UNI_SEPOLIA, 0x78, 0), UNI_SEPOLIA, donor, 0x78, 0, 1, SkipReason.Duplicate);
        proxy.deliver(address(pledge), rc, p);
    }

    function test_sameTxDifferentLogIndexIsNotDuplicate() public {
        proxy.deliver(
            address(pledge),
            rc,
            abi.encodeCall(pledge.matchGift, (address(0), UNI_SEPOLIA, USDC_UNI, causeUni, donor, 2e6, 9, 0))
        );
        proxy.deliver(
            address(pledge),
            rc,
            abi.encodeCall(pledge.matchGift, (address(0), UNI_SEPOLIA, USDC_UNI, causeUni, donor, 2e6, 9, 1))
        );
        assertEq(pledge.matchCount(), 2);
    }

    // ---- NotActive / Expired ---------------------------------------------------------------------------

    function test_skipNotActiveWhenPausedExhaustedOrClosed() public {
        h.forceStatus(Status.Paused);
        _expectSkipUni(donor, 2e6, SkipReason.NotActive);
        h.forceStatus(Status.Exhausted);
        _expectSkipUni(donor, 2e6, SkipReason.NotActive);
        h.forceStatus(Status.Closed);
        _expectSkipUni(donor, 2e6, SkipReason.NotActive);
    }

    function test_skipExpiredAfterGrace() public {
        PledgeConfig memory cfg = _config();
        cfg.endTime = uint64(T0 + 7 days);
        _useHarness(cfg);
        _fund(100e6, 100e6);

        vm.warp(T0 + 7 days + 1 hours); // inside grace: still matched
        assertTrue(_giftUni(2e6));
        assertEq(pledge.matchCount(), 1);

        vm.warp(T0 + 7 days + 1 hours + 1);
        _expectSkipUni(donor, 2e6, SkipReason.Expired);
    }

    // ---- TargetNotWatched (incl. ADR-017 recipient check) -----------------------------------------------

    function test_skipTargetNotWatchedUnknownChain() public {
        _expectSkip(1, USDC_UNI, causeUni, donor, 2e6, SkipReason.TargetNotWatched);
    }

    function test_skipTargetNotWatchedWrongToken() public {
        _expectSkip(UNI_SEPOLIA, makeAddr("fakeUSDC"), causeUni, donor, 2e6, SkipReason.TargetNotWatched);
    }

    function test_skipTargetNotWatchedWrongRecipient() public {
        _expectSkip(UNI_SEPOLIA, USDC_UNI, makeAddr("someoneElse"), donor, 2e6, SkipReason.TargetNotWatched);
        // the cause of another chain is not this chain's cause either
        _expectSkip(UNI_SEPOLIA, USDC_UNI, causeEth, donor, 2e6, SkipReason.TargetNotWatched);
    }

    // ---- BelowMinGift ------------------------------------------------------------------------------------

    function test_skipBelowMinGift() public {
        _expectSkipUni(donor, 1e6 - 1, SkipReason.BelowMinGift);
        assertTrue(_giftUni(1e6));
        assertEq(pledge.matchCount(), 1);
    }

    // ---- DonorExcluded (ADR-006, I-6) ---------------------------------------------------------------------

    function test_skipDonorExcludedMintAndMatcher() public {
        _expectSkipUni(address(0), 2e6, SkipReason.DonorExcluded);
        _expectSkipUni(matcher, 2e6, SkipReason.DonorExcluded);
    }

    function test_skipDonorExcludedAnyMatcherOrPledge() public {
        address otherMatcher = makeAddr("otherMatcher");
        address otherPledge = makeAddr("otherPledge");
        registry.setMatcher(otherMatcher, true);
        registry.setPledge(otherPledge, true);
        _expectSkipUni(otherMatcher, 2e6, SkipReason.DonorExcluded);
        _expectSkipUni(otherPledge, 2e6, SkipReason.DonorExcluded);
    }

    function test_skipDonorExcludedSelfEvenIfUnregistered() public {
        registry.setPledge(address(pledge), false);
        _expectSkipUni(address(pledge), 2e6, SkipReason.DonorExcluded);
    }

    function test_skipDonorExcludedCauses() public {
        _expectSkipUni(causeUni, 2e6, SkipReason.DonorExcluded); // this chain's cause
        _expectSkipUni(causeBase, 2e6, SkipReason.DonorExcluded); // the payout cause
        _expectSkip(ETH_SEPOLIA, USDC_ETH, causeEth, causeEth, 2e6, SkipReason.DonorExcluded);
    }

    // ---- NotInCircle ---------------------------------------------------------------------------------------

    function test_skipNotInCircleThenMatchMember() public {
        PledgeConfig memory cfg = _config();
        cfg.circleOnly = true;
        _useHarness(cfg);
        _fund(100e6, 100e6);
        _expectSkipUni(donor, 2e6, SkipReason.NotInCircle);
        h.forceCircle(donor, true);
        assertTrue(_giftUni(2e6));
        assertEq(usdc.balanceOf(causeBase), 2e6);
    }

    // ---- caps ----------------------------------------------------------------------------------------------

    function test_skipPeriodCapReached() public {
        for (uint256 i = 0; i < 4; i++) {
            _giftUni(5e6);
        }
        _expectSkipUni(donor, 2e6, SkipReason.PeriodCapReached);
    }

    function test_skipTotalCapReachedWhileActive() public {
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 10e6;
        _useHarness(cfg);
        _fund(100e6, 100e6);
        h.forceTotalSpent(10e6);
        _expectSkipUni(donor, 2e6, SkipReason.TotalCapReached);
    }

    // ---- funds ---------------------------------------------------------------------------------------------

    function test_skipInsufficientAllowanceSetsNeedsFunds() public {
        vm.prank(matcher);
        usdc.approve(address(pledge), 1e6);
        _expectSkipUni(donor, 2e6, SkipReason.InsufficientAllowance);
        assertTrue(pledge.needsFunds());
    }

    function test_skipInsufficientBalanceSetsNeedsFunds() public {
        vm.prank(matcher);
        usdc.transfer(donor, 99e6);
        _expectSkipUni(donor, 2e6, SkipReason.InsufficientBalance);
        assertTrue(pledge.needsFunds());
    }

    function test_noPartialMatchWhenFundsShort() public {
        vm.prank(matcher);
        usdc.approve(address(pledge), 3e6); // ADR-010: a 5e6 match is skipped, not paid as 3e6
        _expectSkipUni(donor, 5e6, SkipReason.InsufficientAllowance);
    }

    function test_previewReportsNotActiveAndCapReached() public {
        for (uint256 i = 0; i < 4; i++) {
            _giftUni(5e6);
        }
        (uint256 m, SkipReason r) = pledge.previewMatch(2e6);
        assertEq(m, 0);
        assertEq(uint8(r), uint8(SkipReason.PeriodCapReached));

        h.forceStatus(Status.Paused);
        (m, r) = pledge.previewMatch(2e6);
        assertEq(m, 0);
        assertEq(uint8(r), uint8(SkipReason.NotActive));
    }

    function test_skipTransferFailed() public {
        usdc.setMode(MockUSDC.Mode.ReturnFalse);
        _expectSkipUni(donor, 2e6, SkipReason.TransferFailed);
    }
}

/// @notice pause / resume / refresh / close.
contract TwofoldPledgeControlsTest is PledgeFixture {
    function setUp() public override {
        super.setUp();
        _fund(100e6, 100e6);
    }

    function test_onlyMatcherCanControl() public {
        vm.startPrank(donor);
        vm.expectRevert(TwofoldPledge.NotMatcher.selector);
        pledge.pause();
        vm.expectRevert(TwofoldPledge.NotMatcher.selector);
        pledge.resume();
        vm.expectRevert(TwofoldPledge.NotMatcher.selector);
        pledge.refresh();
        vm.expectRevert(TwofoldPledge.NotMatcher.selector);
        pledge.close();
        vm.stopPrank();
    }

    function test_pauseSkipsGiftsAndResumeRestartsWithoutRetry() public {
        vm.expectEmit(address(pledge));
        emit Paused();
        vm.prank(matcher);
        pledge.pause();
        assertEq(uint8(pledge.status()), uint8(Status.Paused));

        _giftUni(2e6); // skipped NotActive
        assertEq(usdc.balanceOf(causeBase), 0);

        vm.expectEmit(address(pledge));
        emit Resumed();
        vm.prank(matcher);
        pledge.resume();
        assertEq(uint8(pledge.status()), uint8(Status.Active));
        assertEq(usdc.balanceOf(causeBase), 0); // the paused gift is not matched later (ADR-009)

        _giftUni(2e6);
        assertEq(usdc.balanceOf(causeBase), 2e6);
    }

    function test_pauseAndResumeRequireTheRightStatus() public {
        vm.startPrank(matcher);
        vm.expectRevert(TwofoldPledge.BadStatus.selector);
        pledge.resume();
        pledge.pause();
        vm.expectRevert(TwofoldPledge.BadStatus.selector);
        pledge.pause();
        vm.expectRevert(TwofoldPledge.BadStatus.selector);
        pledge.refresh();
        vm.stopPrank();
    }

    function test_resumeClearsNeedsFunds() public {
        vm.prank(matcher);
        usdc.approve(address(pledge), 0);
        _giftUni(2e6);
        assertTrue(pledge.needsFunds());
        vm.startPrank(matcher);
        pledge.pause();
        pledge.resume();
        vm.stopPrank();
        assertFalse(pledge.needsFunds());
    }

    function test_refreshClearsNeedsFundsAndEmitsResumed() public {
        vm.prank(matcher);
        usdc.approve(address(pledge), 0);
        _giftUni(2e6);
        assertTrue(pledge.needsFunds());

        vm.startPrank(matcher);
        usdc.approve(address(pledge), 100e6);
        vm.expectEmit(address(pledge));
        emit Resumed();
        pledge.refresh();
        vm.stopPrank();
        assertFalse(pledge.needsFunds());
    }

    function test_closeRefundsTankAndStopsMatching() public {
        uint256 before = matcher.balance;
        vm.expectEmit(address(pledge));
        emit Closed(TANK);
        vm.prank(matcher);
        pledge.close();
        assertEq(uint8(pledge.status()), uint8(Status.Closed));
        assertEq(address(pledge).balance, 0);
        assertEq(matcher.balance, before + TANK);

        _giftUni(2e6);
        assertEq(usdc.balanceOf(causeBase), 0);

        vm.prank(matcher);
        vm.expectRevert(TwofoldPledge.BadStatus.selector);
        pledge.close();
    }

    function test_closePaysProxyDebtFirst() public {
        proxy.setDebt(address(pledge), 0.004 ether);
        vm.expectEmit(address(pledge));
        emit Closed(TANK - 0.004 ether);
        vm.prank(matcher);
        pledge.close();
        assertEq(proxy.debt(address(pledge)), 0);
        assertEq(address(proxy).balance, 0.004 ether);
    }

    function test_closeWithDebtAboveTankPaysWhatItCan() public {
        proxy.setDebt(address(pledge), 1 ether);
        vm.prank(matcher);
        pledge.close();
        assertEq(address(proxy).balance, TANK);
        assertEq(proxy.debt(address(pledge)), 1 ether - TANK);
        assertEq(address(pledge).balance, 0);
    }

    function test_closeWorksWhenPausedOrExhausted() public {
        vm.startPrank(matcher);
        pledge.pause();
        pledge.close();
        vm.stopPrank();
        assertEq(uint8(pledge.status()), uint8(Status.Closed));

        PledgeConfig memory cfg = _config();
        cfg.totalCap = 2e6;
        pledge = _deploy(cfg);
        _fund(10e6, 10e6);
        _giftUni(2e6);
        assertEq(uint8(pledge.status()), uint8(Status.Exhausted));
        vm.prank(matcher);
        pledge.close();
        assertEq(uint8(pledge.status()), uint8(Status.Closed));
    }

    function test_closeRevertsIfMatcherRejectsEth() public {
        RejectingMatcher m = new RejectingMatcher();
        TwofoldPledge p = new TwofoldPledge{value: TANK}(
            IPayable(payable(address(proxy))),
            rc,
            address(m),
            ITwofoldRegistry(address(registry)),
            IERC20(address(usdc)),
            _config()
        );
        vm.expectRevert(TwofoldPledge.RefundFailed.selector);
        m.closePledge(p);
    }
}

/// @dev A matcher contract that refuses ETH, to exercise the refund failure path.
contract RejectingMatcher {
    function closePledge(TwofoldPledge p) external {
        p.close();
    }
}

/// @notice updateConfig and setCircle.
contract TwofoldPledgeEditTest is PledgeFixture {
    function setUp() public override {
        super.setUp();
        _fund(100e6, 100e6);
    }

    function _update(PledgeConfig memory cfg) internal {
        vm.prank(matcher);
        pledge.updateConfig(cfg);
    }

    function _expectInvalid(PledgeConfig memory cfg, uint8 code) internal {
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldPledge.InvalidConfig.selector, code));
        pledge.updateConfig(cfg);
    }

    function test_updateConfigAppliesNewRules() public {
        PledgeConfig memory cfg = _config();
        cfg.perGiftCap = 2e6;
        cfg.ratioBps = 20_000;
        cfg.minGift = 5e5;
        cfg.metadataURI = "updated";
        vm.expectEmit(address(pledge));
        emit ConfigUpdated(cfg);
        _update(cfg);
        assertEq(keccak256(abi.encode(pledge.config())), keccak256(abi.encode(cfg)));

        _giftUni(5e5); // now above min gift; 2x = 1e6
        assertEq(usdc.balanceOf(causeBase), 1e6);
        _giftUni(4e6); // 8e6 clipped to the new per-gift cap
        assertEq(usdc.balanceOf(causeBase), 3e6);
    }

    function test_updateConfigOnlyMatcher() public {
        vm.prank(donor);
        vm.expectRevert(TwofoldPledge.NotMatcher.selector);
        pledge.updateConfig(_config());
    }

    function test_updateConfigCannotChangePayoutCause() public {
        PledgeConfig memory cfg = _config();
        cfg.payoutCause = donor;
        vm.prank(matcher);
        vm.expectRevert(TwofoldPledge.ImmutableField.selector);
        pledge.updateConfig(cfg);
    }

    function test_updateConfigCannotChangeWatchList() public {
        PledgeConfig memory cfg = _config();
        cfg.watch[1].cause = donor;
        vm.prank(matcher);
        vm.expectRevert(TwofoldPledge.ImmutableField.selector);
        pledge.updateConfig(cfg);

        cfg = _config();
        WatchTarget[] memory shorter = new WatchTarget[](2);
        shorter[0] = cfg.watch[0];
        shorter[1] = cfg.watch[1];
        cfg.watch = shorter;
        vm.prank(matcher);
        vm.expectRevert(TwofoldPledge.ImmutableField.selector);
        pledge.updateConfig(cfg);

        cfg = _config();
        (cfg.watch[0], cfg.watch[2]) = (cfg.watch[2], cfg.watch[0]);
        vm.prank(matcher);
        vm.expectRevert(TwofoldPledge.ImmutableField.selector);
        pledge.updateConfig(cfg);
    }

    function test_updateConfigRejectsEachInvalidRule() public {
        PledgeConfig memory cfg = _config();
        cfg.ratioBps = 0;
        _expectInvalid(cfg, 2);
        cfg = _config();
        cfg.ratioBps = 30_001;
        _expectInvalid(cfg, 2);
        cfg = _config();
        cfg.perGiftCap = 0;
        _expectInvalid(cfg, 3);
        cfg = _config();
        cfg.periodLength = 0;
        _expectInvalid(cfg, 4);
        cfg = _config();
        cfg.minGift = 1e4 - 1;
        _expectInvalid(cfg, 5);
        cfg = _config();
        cfg.endTime = uint64(T0);
        _expectInvalid(cfg, 7);
        cfg = _config();
        cfg.metadataURI = string(new bytes(513));
        _expectInvalid(cfg, 9);
    }

    function test_updateConfigAcceptsBoundaryValues() public {
        PledgeConfig memory cfg = _config();
        cfg.ratioBps = 30_000;
        cfg.minGift = 1e4;
        cfg.endTime = uint64(T0 + 1);
        cfg.metadataURI = string(new bytes(512));
        cfg.periodCap = 0;
        cfg.periodLength = 0;
        _update(cfg);
        assertEq(pledge.config().ratioBps, 30_000);
    }

    function test_updateConfigTotalCapMustExceedSpent() public {
        _giftUni(5e6);
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 5e6;
        _expectInvalid(cfg, 10);
        cfg.totalCap = 5e6 + 1;
        _update(cfg);
        _giftUni(5e6); // clipped to 1 unit, then exhausted
        assertEq(uint8(pledge.status()), uint8(Status.Exhausted));
    }

    function test_loweringPeriodCapBelowSpentSkips() public {
        _giftUni(5e6);
        PledgeConfig memory cfg = _config();
        cfg.periodCap = 4e6;
        _update(cfg);
        (,, uint256 left) = pledge.currentPeriod();
        assertEq(left, 0);
        _giftUni(2e6);
        assertEq(usdc.balanceOf(causeBase), 5e6);
    }

    function test_updateConfigWhilePausedButNotAfterEnd() public {
        vm.prank(matcher);
        pledge.pause();
        _update(_config());

        vm.prank(matcher);
        pledge.close();
        vm.prank(matcher);
        vm.expectRevert(TwofoldPledge.BadStatus.selector);
        pledge.updateConfig(_config());
    }

    function test_cannotEditExhaustedPledge() public {
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 2e6;
        pledge = _deploy(cfg);
        _fund(10e6, 10e6);
        _giftUni(2e6);
        cfg.totalCap = 50e6;
        vm.prank(matcher);
        vm.expectRevert(TwofoldPledge.BadStatus.selector);
        pledge.updateConfig(cfg);
    }

    // ---- circle ----------------------------------------------------------------------------------------

    function test_circleOnlyMatchesMembers() public {
        PledgeConfig memory cfg = _config();
        cfg.circleOnly = true;
        _update(cfg);
        _giftUni(2e6);
        assertEq(usdc.balanceOf(causeBase), 0);

        address[] memory add = new address[](1);
        add[0] = donor;
        vm.expectEmit(address(pledge));
        emit CircleUpdated(add, new address[](0));
        vm.prank(matcher);
        pledge.setCircle(add, new address[](0));
        assertTrue(pledge.inCircle(donor));
        _giftUni(2e6);
        assertEq(usdc.balanceOf(causeBase), 2e6);

        vm.prank(matcher);
        pledge.setCircle(new address[](0), add);
        assertFalse(pledge.inCircle(donor));
        _giftUni(2e6);
        assertEq(usdc.balanceOf(causeBase), 2e6);
    }

    function test_setCircleRemoveWinsOverAdd() public {
        address[] memory both = new address[](1);
        both[0] = donor;
        vm.prank(matcher);
        pledge.setCircle(both, both);
        assertFalse(pledge.inCircle(donor));
    }

    function test_setCircleBatchLimit() public {
        address[] memory add = new address[](15);
        address[] memory remove = new address[](6);
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldPledge.CircleBatchTooLarge.selector, 21));
        pledge.setCircle(add, remove);

        address[] memory five = new address[](5);
        vm.prank(matcher);
        pledge.setCircle(add, five); // exactly 20 is fine
    }

    function test_setCircleOnlyMatcherAndNotWhenClosed() public {
        vm.prank(donor);
        vm.expectRevert(TwofoldPledge.NotMatcher.selector);
        pledge.setCircle(new address[](0), new address[](0));

        vm.startPrank(matcher);
        pledge.close();
        vm.expectRevert(TwofoldPledge.BadStatus.selector);
        pledge.setCircle(new address[](0), new address[](0));
        vm.stopPrank();
    }
}
