// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockSystem} from "./mocks/MockSystem.sol";
import {ReactiveFixture} from "./utils/ReactiveFixture.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AbstractPayer} from "@reactive/src/base/AbstractPayer.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {TwofoldReactive} from "src/TwofoldReactive.sol";
import {PledgeConfig, SkipReason, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Owner functions and dispatch A (PledgeCreated → mirror + subscriptions).
contract TwofoldReactiveCreationTest is ReactiveFixture {
    function test_constructorAndFactorySubscription() public view {
        assertEq(rc.destChainId(), BASE_SEPOLIA);
        assertEq(rc.destUsdc(), USDC_BASE);
        assertEq(rc.owner(), owner);
        assertEq(rc.factory(), factory);
        assertEq(rc.callbackGasLimit(), 480_000);
        assertEq(sys.subCount(), 1);
        _assertSub(sys.subAt(0), BASE_SEPOLIA, factory, uint256(PledgeCreated.selector), IGNORE, IGNORE, IGNORE);
    }

    function test_topicConstantsMatchErc20() public view {
        assertEq(rc.TRANSFER_TOPIC(), uint256(IERC20.Transfer.selector));
        assertEq(rc.APPROVAL_TOPIC(), uint256(IERC20.Approval.selector));
        assertEq(rc.TRANSFER_TOPIC(), TRANSFER);
        assertEq(rc.APPROVAL_TOPIC(), APPROVAL);
    }

    function test_setFactoryOnceOnlyOwnerNonZero() public {
        vm.prank(owner);
        vm.expectRevert(TwofoldReactive.FactoryAlreadySet.selector);
        rc.setFactory(address(1));

        vm.prank(owner);
        TwofoldReactive fresh = new TwofoldReactive(BASE_SEPOLIA, USDC_BASE);
        vm.expectRevert(TwofoldReactive.NotOwner.selector);
        fresh.setFactory(factory);
        vm.prank(owner);
        vm.expectRevert(TwofoldReactive.ZeroAddress.selector);
        fresh.setFactory(address(0));
    }

    function test_constructorRejectsZeroUsdc() public {
        vm.expectRevert(TwofoldReactive.ZeroAddress.selector);
        new TwofoldReactive(BASE_SEPOLIA, address(0));
    }

    function test_setCallbackGasLimit() public {
        vm.expectRevert(TwofoldReactive.NotOwner.selector);
        rc.setCallbackGasLimit(300_000);
        vm.startPrank(owner);
        vm.expectRevert(abi.encodeWithSelector(TwofoldReactive.GasLimitTooLow.selector, 99_999));
        rc.setCallbackGasLimit(99_999);
        rc.setCallbackGasLimit(300_000);
        vm.stopPrank();
        assertEq(rc.callbackGasLimit(), 300_000);
    }

    function test_reactOnlySystem() public {
        IReactive.LogRecord memory l = _created(pledge, matcher, _config());
        vm.expectRevert(abi.encodeWithSelector(AbstractPayer.NotAuthorized.selector, address(this), SYSTEM));
        rc.react(l);
    }

    function test_coverDebtPaysSystem() public {
        vm.deal(address(rc), 1 ether);
        sys.setDebt(address(rc), 0.3 ether);
        rc.coverDebt();
        assertEq(sys.debt(address(rc)), 0);
        assertEq(address(rc).balance, 0.7 ether);
    }

    function test_pledgeCreatedMirrorsRules() public {
        PledgeConfig memory cfg = _config();
        cfg.circleOnly = true;
        cfg.totalCap = 100e6;
        cfg.endTime = uint64(T0 + 60 days);
        _createPledge(pledge, matcher, cfg);

        TwofoldReactive.Mirror memory m = rc.getMirror(pledge);
        assertEq(m.matcher, matcher);
        assertFalse(m.paused);
        assertFalse(m.ended);
        assertFalse(m.needsFunds);
        assertTrue(m.circleOnly);
        assertEq(m.ratioBps, 10_000);
        assertEq(m.periodLength, 30 days);
        assertEq(m.perGiftCap, 5e6);
        assertEq(m.periodCap, 20e6);
        assertEq(m.totalCap, 100e6);
        assertEq(m.minGift, 1e6);
        assertEq(m.endTime, T0 + 60 days);
        assertEq(m.periodStart, T0);
        assertEq(m.outstanding, 0);
        assertTrue(rc.isPledge(pledge));
        assertTrue(rc.isMatcher(matcher));
    }

    function test_pledgeCreatedSubscribesExactTuples() public {
        _createPledge(pledge, matcher, _config());
        // 1 factory + 3 gift + feedback + approval + the matcher's refill feed (v2)
        assertEq(sys.subCount(), 7);
        _assertSub(sys.subAt(1), ETH_SEPOLIA, USDC_ETH, TRANSFER, IGNORE, uint256(uint160(causeEth)), IGNORE);
        _assertSub(sys.subAt(2), BASE_SEPOLIA, USDC_BASE, TRANSFER, IGNORE, uint256(uint160(causeBase)), IGNORE);
        _assertSub(sys.subAt(3), UNI_SEPOLIA, USDC_UNI, TRANSFER, IGNORE, uint256(uint160(causeUni)), IGNORE);
        _assertSub(sys.subAt(4), BASE_SEPOLIA, pledge, IGNORE, IGNORE, IGNORE, IGNORE);
        _assertSub(
            sys.subAt(5), BASE_SEPOLIA, USDC_BASE, APPROVAL, uint256(uint160(matcher)), uint256(uint160(pledge)), IGNORE
        );
        _assertSub(sys.subAt(6), BASE_SEPOLIA, USDC_BASE, TRANSFER, IGNORE, uint256(uint160(matcher)), IGNORE);
    }

    function test_pledgeCreatedRecordsCauseIndex() public {
        PledgeConfig memory cfg = _config();
        _createPledge(pledge, matcher, cfg);
        bytes32 key = _causeKey(UNI_SEPOLIA, USDC_UNI, causeUni);
        assertEq(rc.subRefs(key), 1);
        address[] memory ps = rc.pledgesByCause(key);
        assertEq(ps.length, 1);
        assertEq(ps[0], pledge);
        bytes32[] memory keys = rc.keysOf(pledge);
        assertEq(keys.length, 3);
        assertEq(keys[2], key);
        (uint256 chainId, address token, address cause) = rc.targetOf(key);
        assertEq(chainId, UNI_SEPOLIA);
        assertEq(token, USDC_UNI);
        assertEq(cause, causeUni);
    }

    function test_secondPledgeOnSameCauseSharesGiftSubscription() public {
        _createPledge(pledge, matcher, _config());
        address pledge2 = makeAddr("pledge2");
        address matcher2 = makeAddr("matcher2");
        _createPledge(pledge2, matcher2, _config());
        // only feedback + approval (+ matcher2's refill feed) for the second pledge
        assertEq(sys.subCount(), 10);
        _assertSub(sys.subAt(7), BASE_SEPOLIA, pledge2, IGNORE, IGNORE, IGNORE, IGNORE);
        bytes32 key = _causeKey(ETH_SEPOLIA, USDC_ETH, causeEth);
        assertEq(rc.subRefs(key), 2);
        assertEq(rc.pledgesByCause(key).length, 2);
    }

    function test_pledgeCreatedIgnoresDuplicatesAndForeignLogs() public {
        IReactive.LogRecord memory l = _created(pledge, matcher, _config());
        _react(l);
        _react(l); // same log again
        assertEq(sys.subCount(), 7);

        // wrong emitter, wrong chain, wrong topic, wrong opCode: nothing happens
        address other = makeAddr("other");
        l = _created(other, matcher, _config());
        l.contractAddress = makeAddr("notFactory");
        _react(l);
        l = _created(other, matcher, _config());
        l.chainId = ETH_SEPOLIA;
        _react(l);
        l = _created(other, matcher, _config());
        l.topic0 = 1;
        _react(l);
        l = _created(other, matcher, _config());
        l.opCode = 2;
        _react(l);
        assertFalse(rc.isPledge(other));
        assertEq(sys.subCount(), 7);
    }

    function test_hugeCapsSaturateInMirror() public {
        PledgeConfig memory cfg = _config();
        cfg.perGiftCap = type(uint256).max;
        _createPledge(pledge, matcher, cfg);
        assertEq(rc.getMirror(pledge).perGiftCap, type(uint128).max);
    }
}

/// @notice Dispatch B: Transfer filters, headroom, reservations and the callback request.
contract TwofoldReactiveGiftTest is ReactiveFixture {
    function setUp() public override {
        super.setUp();
        _createPledge(pledge, matcher, _config());
    }

    function _giftUni(address from, uint256 amount) internal returns (IReactive.LogRecord memory l) {
        l = _transfer(UNI_SEPOLIA, USDC_UNI, from, causeUni, amount);
        _react(l);
    }

    function test_giftRequestsCallbackWithExactPayload() public {
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 3e6);
        bytes32 originKey = keccak256(abi.encode(UNI_SEPOLIA, l.txHash, l.logIndex));
        vm.expectEmit(address(rc));
        emit GiftForwarded(pledge, originKey, UNI_SEPOLIA, l.txHash, l.logIndex, 3e6);
        _react(l);

        assertEq(sys.callbackCount(), 1);
        MockSystem.Callback memory cb = sys.callbackAt(0);
        assertEq(cb.caller, address(rc));
        assertEq(cb.config.chainId, BASE_SEPOLIA);
        assertEq(cb.config.recipient, pledge);
        assertEq(cb.config.gasLimit, 480_000);
        assertEq(
            cb.config.payload,
            abi.encodeCall(
                TwofoldPledge.matchGift, (address(0), UNI_SEPOLIA, USDC_UNI, causeUni, donor, 3e6, l.txHash, l.logIndex)
            )
        );
        assertEq(rc.reserved(pledge, originKey), 3e6);
        assertEq(rc.getMirror(pledge).outstanding, 3e6);
    }

    function test_giftsOnEveryWatchedChainAreForwarded() public {
        _react(_transfer(ETH_SEPOLIA, USDC_ETH, donor, causeEth, 2e6));
        _react(_transfer(BASE_SEPOLIA, USDC_BASE, donor, causeBase, 2e6));
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 2e6));
        assertEq(sys.callbackCount(), 3);
        assertEq(sys.callbackAt(1).config.recipient, pledge);
    }

    function test_callbackUsesCurrentGasLimit() public {
        vm.prank(owner);
        rc.setCallbackGasLimit(250_000);
        _giftUni(donor, 2e6);
        assertEq(sys.callbackAt(0).config.gasLimit, 250_000);
    }

    function test_ignoresErc721AndMalformedTransfers() public {
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 2e6);
        l.opCode = 4; // ERC-721 Transfer(from, to, tokenId)
        l.topic3 = 7;
        l.data = "";
        _react(l);
        l = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 2e6);
        l.data = abi.encode(uint256(2e6), uint256(1));
        _react(l);
        assertEq(sys.callbackCount(), 0);
    }

    function test_ignoresUnwatchedRecipientTokenOrChain() public {
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, makeAddr("elsewhere"), 2e6));
        _react(_transfer(UNI_SEPOLIA, makeAddr("fakeUSDC"), donor, causeUni, 2e6));
        _react(_transfer(ETH_SEPOLIA, USDC_UNI, donor, causeUni, 2e6));
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, causeEth, 2e6)); // another chain's cause
        assertEq(sys.callbackCount(), 0);
    }

    function test_dropsMintsMatchersPledgesAndTheCauseItself() public {
        address otherPledge = makeAddr("pledge2");
        address otherMatcher = makeAddr("matcher2");
        _createPledge(otherPledge, otherMatcher, _config());
        _giftUni(address(0), 2e6);
        _giftUni(matcher, 2e6);
        _giftUni(otherMatcher, 2e6);
        _giftUni(pledge, 2e6);
        _giftUni(otherPledge, 2e6);
        _giftUni(causeUni, 2e6);
        assertEq(sys.callbackCount(), 0);
    }

    function test_matchPayoutIsNotRematched() public {
        // A match payout on Base Sepolia is Transfer(matcher -> payout cause): the loop-prevention case (US-12).
        _react(_transfer(BASE_SEPOLIA, USDC_BASE, matcher, causeBase, 5e6));
        assertEq(sys.callbackCount(), 0);
    }

    function test_dropsBelowMinGift() public {
        _giftUni(donor, 1e6 - 1);
        assertEq(sys.callbackCount(), 0);
        _giftUni(donor, 1e6);
        assertEq(sys.callbackCount(), 1);
    }

    function test_circleOnlyDropsNonMembers() public {
        address p2 = makeAddr("circlePledge");
        PledgeConfig memory cfg = _config();
        cfg.circleOnly = true;
        WatchTarget[] memory one = new WatchTarget[](1);
        one[0] = WatchTarget(UNI_SEPOLIA, USDC_UNI, makeAddr("circleCause"));
        cfg.watch = one;
        _createPledge(p2, makeAddr("m2"), cfg);
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, one[0].cause, 2e6));
        assertEq(sys.callbackCount(), 0);
    }

    function test_reservationIsClippedToPerGiftCap() public {
        IReactive.LogRecord memory l = _giftUni(donor, 9e6);
        bytes32 originKey = keccak256(abi.encode(UNI_SEPOLIA, l.txHash, l.logIndex));
        assertEq(rc.reserved(pledge, originKey), 5e6);
    }

    function test_outstandingReservationsStopWastedCallbacks() public {
        for (uint256 i = 0; i < 4; i++) {
            _giftUni(donor, 5e6);
        }
        assertEq(rc.getMirror(pledge).outstanding, 20e6);
        _giftUni(donor, 5e6); // the period cap is fully reserved: no callback
        assertEq(sys.callbackCount(), 4);
    }

    function test_partialHeadroomReservesTheRemainder() public {
        for (uint256 i = 0; i < 3; i++) {
            _giftUni(donor, 5e6);
        }
        _giftUni(donor, 4e6);
        IReactive.LogRecord memory l = _giftUni(donor, 5e6);
        bytes32 originKey = keccak256(abi.encode(UNI_SEPOLIA, l.txHash, l.logIndex));
        assertEq(rc.reserved(pledge, originKey), 1e6);
    }

    function test_totalCapHeadroom() public {
        address p2 = makeAddr("cappedPledge");
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 6e6;
        cfg.periodCap = 0;
        WatchTarget[] memory one = new WatchTarget[](1);
        one[0] = WatchTarget(UNI_SEPOLIA, USDC_UNI, makeAddr("cappedCause"));
        cfg.watch = one;
        _createPledge(p2, makeAddr("m2"), cfg);
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, one[0].cause, 5e6));
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, one[0].cause, 5e6));
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, one[0].cause, 5e6));
        assertEq(sys.callbackCount(), 2);
        assertEq(rc.getMirror(p2).outstanding, 6e6);
    }

    function test_expiryHonoursGrace() public {
        address p2 = makeAddr("campaign");
        PledgeConfig memory cfg = _config();
        cfg.endTime = uint64(T0 + 1 days);
        WatchTarget[] memory one = new WatchTarget[](1);
        one[0] = WatchTarget(UNI_SEPOLIA, USDC_UNI, makeAddr("campaignCause"));
        cfg.watch = one;
        _createPledge(p2, makeAddr("m2"), cfg);
        vm.warp(T0 + 1 days + 1 hours);
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, one[0].cause, 2e6));
        assertEq(sys.callbackCount(), 1);
        vm.warp(T0 + 1 days + 1 hours + 1);
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, one[0].cause, 2e6));
        assertEq(sys.callbackCount(), 1);
    }

    function test_sameLogTwiceIsForwardedOnce() public {
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 2e6);
        _react(l);
        _react(l);
        assertEq(sys.callbackCount(), 1);
    }

    function test_twoPledgesOnOneCauseEachGetACallback() public {
        address p2 = makeAddr("pledge2");
        _createPledge(p2, makeAddr("matcher2"), _config());
        _giftUni(donor, 2e6);
        assertEq(sys.callbackCount(), 2);
        assertEq(sys.callbackAt(0).config.recipient, pledge);
        assertEq(sys.callbackAt(1).config.recipient, p2);
    }

    function test_hugeGiftDoesNotRevert() public {
        _giftUni(donor, type(uint256).max);
        assertEq(sys.callbackCount(), 1);
        _giftUni(donor, type(uint256).max);
        _giftUni(donor, type(uint256).max);
        _giftUni(donor, type(uint256).max);
        assertEq(rc.getMirror(pledge).outstanding, 20e6);
    }
}

/// @notice Dispatch C (pledge feedback, except Exhausted/Closed) and D (re-approval).
contract TwofoldReactiveFeedbackTest is ReactiveFixture {
    function setUp() public override {
        super.setUp();
        _createPledge(pledge, matcher, _config());
    }

    function _gift(uint256 amount) internal returns (bytes32 originKey) {
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, amount);
        _react(l);
        originKey = keccak256(abi.encode(UNI_SEPOLIA, l.txHash, l.logIndex));
    }

    function _matched(bytes32 key, uint256 periodStart, uint256 periodSpent, uint256 totalSpent) internal {
        bytes memory data = abi.encode(
            USDC_UNI, uint256(1), uint256(0), uint256(5e6), uint256(5e6), periodStart, periodSpent, totalSpent
        );
        _react(_feedback(Matched.selector, key, data));
    }

    function _feedback(bytes32 selector, bytes32 key, bytes memory data) internal returns (IReactive.LogRecord memory) {
        return
            _log(BASE_SEPOLIA, pledge, uint256(selector), uint256(key), UNI_SEPOLIA, uint256(uint160(donor)), 4, data);
    }

    function _skipped(bytes32 key, SkipReason reason) internal {
        _react(_feedback(MatchSkipped.selector, key, abi.encode(uint256(1), uint256(0), uint256(5e6), reason)));
    }

    function _simple(bytes32 selector, bytes memory data) internal {
        _react(_log(BASE_SEPOLIA, pledge, uint256(selector), 0, 0, 0, 1, data));
    }

    function _approval(address owner_, address spender, uint256 value) internal {
        _react(
            _log(
                BASE_SEPOLIA,
                USDC_BASE,
                APPROVAL,
                uint256(uint160(owner_)),
                uint256(uint160(spender)),
                0,
                3,
                abi.encode(value)
            )
        );
    }

    // ---- Matched / MatchSkipped --------------------------------------------------------------------------------

    function test_matchedReleasesReservationAndSyncsTotals() public {
        bytes32 key = _gift(5e6);
        assertEq(rc.getMirror(pledge).outstanding, 5e6);
        _matched(key, T0, 5e6, 5e6);
        TwofoldReactive.Mirror memory m = rc.getMirror(pledge);
        assertEq(m.outstanding, 0);
        assertEq(rc.reserved(pledge, key), 0);
        assertEq(m.periodSpent, 5e6);
        assertEq(m.totalSpent, 5e6);
        assertEq(m.periodStart, T0);
    }

    function test_matchedSyncFeedsHeadroomAndPeriodRolls() public {
        _matched(bytes32(uint256(1)), T0, 20e6, 20e6); // period cap used up on the destination
        _gift(2e6);
        assertEq(sys.callbackCount(), 0, "no headroom: no wasted callback");
        vm.warp(T0 + 30 days);
        _gift(2e6);
        assertEq(sys.callbackCount(), 1);
        assertEq(rc.getMirror(pledge).periodStart, T0 + 30 days);
        assertEq(rc.getMirror(pledge).periodSpent, 0);
    }

    function test_skipReleasesExceptDuplicate() public {
        bytes32 key = _gift(3e6);
        _skipped(key, SkipReason.Duplicate);
        assertEq(rc.getMirror(pledge).outstanding, 3e6, "Duplicate keeps the reservation");
        _skipped(key, SkipReason.BelowMinGift);
        assertEq(rc.getMirror(pledge).outstanding, 0);
        assertEq(rc.reserved(pledge, key), 0);
    }

    function test_releaseIsIdempotent() public {
        bytes32 a = _gift(3e6);
        _gift(2e6);
        _matched(a, T0, 3e6, 3e6);
        _matched(a, T0, 3e6, 3e6); // delivered twice
        assertEq(rc.getMirror(pledge).outstanding, 2e6);
    }

    function test_wrongOpCodeFeedbackIgnored() public {
        bytes32 key = _gift(3e6);
        IReactive.LogRecord memory l =
            _log(BASE_SEPOLIA, pledge, uint256(Matched.selector), uint256(key), 0, 0, 2, abi.encode(uint256(0)));
        _react(l);
        l = _log(BASE_SEPOLIA, pledge, uint256(MatchSkipped.selector), uint256(key), 0, 0, 2, abi.encode(uint256(0)));
        _react(l);
        assertEq(rc.getMirror(pledge).outstanding, 3e6);
    }

    // ---- needsFunds and re-approval (FR-09) ------------------------------------------------------------------------

    function test_insufficientFundsFlagFollowsSkipsAndApprovals() public {
        bytes32 key = _gift(3e6);
        _skipped(key, SkipReason.InsufficientAllowance);
        assertTrue(rc.getMirror(pledge).needsFunds);
        _gift(3e6);
        assertEq(sys.callbackCount(), 2, "v2: still sent, so the pledge records it as owed on-chain (ADR-022)");

        _approval(matcher, pledge, 0);
        assertTrue(rc.getMirror(pledge).needsFunds, "zero approval is not a re-approval");
        _approval(makeAddr("stranger"), pledge, 1e6);
        assertTrue(rc.getMirror(pledge).needsFunds, "only the matcher's approval counts");
        _approval(matcher, makeAddr("notAPledge"), 1e6);
        assertTrue(rc.getMirror(pledge).needsFunds);

        _approval(matcher, pledge, 50e6);
        assertFalse(rc.getMirror(pledge).needsFunds);
        _gift(3e6);
        assertEq(sys.callbackCount(), 3);
    }

    function test_insufficientBalanceSetsNeedsFunds() public {
        _skipped(_gift(3e6), SkipReason.InsufficientBalance);
        assertTrue(rc.getMirror(pledge).needsFunds);
    }

    function test_matchedClearsNeedsFunds() public {
        bytes32 key = _gift(3e6);
        _skipped(_gift(2e6), SkipReason.InsufficientAllowance);
        _matched(key, T0, 3e6, 3e6); // an in-flight match still landed
        assertFalse(rc.getMirror(pledge).needsFunds);
    }

    function test_malformedApprovalIgnored() public {
        _skipped(_gift(3e6), SkipReason.InsufficientAllowance);
        IReactive.LogRecord memory l = _log(
            BASE_SEPOLIA, USDC_BASE, APPROVAL, uint256(uint160(matcher)), uint256(uint160(pledge)), 0, 2, abi.encode(1)
        );
        _react(l);
        assertTrue(rc.getMirror(pledge).needsFunds);
    }

    // ---- pause / resume / config / circle ------------------------------------------------------------------------

    function test_pausedStopsForwardingResumedRestarts() public {
        _simple(Paused.selector, "");
        assertTrue(rc.getMirror(pledge).paused);
        _gift(2e6);
        assertEq(sys.callbackCount(), 0);
        _simple(Resumed.selector, "");
        _gift(2e6);
        assertEq(sys.callbackCount(), 1);
    }

    function test_notActiveSkipMarksPaused() public {
        _skipped(_gift(2e6), SkipReason.NotActive);
        assertTrue(rc.getMirror(pledge).paused);
    }

    function test_resumedResetsStuckReservations() public {
        for (uint256 i = 0; i < 4; i++) {
            _gift(5e6); // callbacks never arrive (e.g. the pledge was InDebt)
        }
        _gift(5e6);
        assertEq(sys.callbackCount(), 4, "headroom exhausted by stuck reservations");
        _skipped(_gift(1e6), SkipReason.InsufficientAllowance); // (no reservation for this one)
        _simple(Resumed.selector, ""); // matcher tops up and calls refresh()
        TwofoldReactive.Mirror memory m = rc.getMirror(pledge);
        assertEq(m.outstanding, 0);
        assertFalse(m.needsFunds);
        _gift(5e6);
        assertEq(sys.callbackCount(), 5);
    }

    function test_configUpdatedRefreshesRules() public {
        PledgeConfig memory cfg = _config();
        cfg.perGiftCap = 1e6;
        cfg.minGift = 5e5;
        _simple(ConfigUpdated.selector, abi.encode(cfg));
        TwofoldReactive.Mirror memory m = rc.getMirror(pledge);
        assertEq(m.perGiftCap, 1e6);
        assertEq(m.minGift, 5e5);
        bytes32 key = _gift(4e6);
        assertEq(rc.reserved(pledge, key), 1e6);
    }

    function test_configUpdatedCanReviveAnExpiredMirror() public {
        PledgeConfig memory cfg = _config();
        cfg.endTime = uint64(T0 + 1 days);
        _simple(ConfigUpdated.selector, abi.encode(cfg));
        vm.warp(T0 + 2 days);
        _gift(2e6);
        assertEq(sys.callbackCount(), 0);
        cfg.endTime = uint64(T0 + 10 days);
        _simple(ConfigUpdated.selector, abi.encode(cfg));
        _gift(2e6);
        assertEq(sys.callbackCount(), 1);
    }

    function test_circleUpdatedFeedsCircleFilter() public {
        PledgeConfig memory cfg = _config();
        cfg.circleOnly = true;
        _simple(ConfigUpdated.selector, abi.encode(cfg));
        _gift(2e6);
        assertEq(sys.callbackCount(), 0);

        address[] memory one = new address[](1);
        one[0] = donor;
        _simple(CircleUpdated.selector, abi.encode(one, new address[](0)));
        assertTrue(rc.circle(pledge, donor));
        _gift(2e6);
        assertEq(sys.callbackCount(), 1);

        _simple(CircleUpdated.selector, abi.encode(new address[](0), one));
        assertFalse(rc.circle(pledge, donor));
        _gift(2e6);
        assertEq(sys.callbackCount(), 1);
    }

    function test_unknownPledgeEventIgnored() public {
        _simple(bytes32(uint256(0x1234)), "");
        assertFalse(rc.getMirror(pledge).paused);
    }

    function test_eventsFromNonPledgesAreNotFeedback() public {
        IReactive.LogRecord memory l =
            _log(BASE_SEPOLIA, makeAddr("impostor"), uint256(Paused.selector), 0, 0, 0, 1, "");
        _react(l);
        _gift(2e6);
        assertEq(sys.callbackCount(), 1);
    }
}

/// @notice Exhausted / Closed: leaving causes and unsubscribing with identical tuples (FR-10).
contract TwofoldReactiveEndTest is ReactiveFixture {
    function _end(address p, bytes32 selector, bytes memory data) internal {
        _react(_log(BASE_SEPOLIA, p, uint256(selector), 0, 0, 0, 1, data));
    }

    function _exhaust(address p) internal {
        _end(p, Exhausted.selector, abi.encode(uint256(1)));
    }

    function _close(address p) internal {
        _end(p, Closed.selector, abi.encode(uint256(0)));
    }

    /// @dev Asserts unsubscribe #u repeats subscribe #s exactly.
    function _assertSameTuple(uint256 u, uint256 s) internal view {
        assertEq(abi.encode(sys.unsubAt(u)), abi.encode(sys.subAt(s)), "unsubscribe tuple must equal subscribe tuple");
    }

    function test_exhaustedLeavesCausesAndUnsubscribesGifts() public {
        _createPledge(pledge, matcher, _config()); // subs 1..3 gifts, 4 feedback, 5 approval, 6 refill
        _exhaust(pledge);
        TwofoldReactive.Mirror memory m = rc.getMirror(pledge);
        assertTrue(m.ended);
        assertFalse(m.closed);
        assertEq(sys.unsubCount(), 4);
        _assertSameTuple(0, 6); // the matcher's last live pledge: refill feed dropped
        _assertSameTuple(1, 1);
        _assertSameTuple(2, 2);
        _assertSameTuple(3, 3);
        assertEq(rc.subRefs(_causeKey(UNI_SEPOLIA, USDC_UNI, causeUni)), 0);
        assertEq(rc.pledgesByCause(_causeKey(UNI_SEPOLIA, USDC_UNI, causeUni)).length, 0);

        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 2e6));
        assertEq(sys.callbackCount(), 0);
    }

    function test_closedAlsoDropsFeedbackAndApproval() public {
        _createPledge(pledge, matcher, _config());
        _close(pledge);
        assertTrue(rc.getMirror(pledge).closed);
        assertEq(sys.unsubCount(), 6);
        _assertSameTuple(4, 4); // feedback
        _assertSameTuple(5, 5); // approval
    }

    function test_exhaustedThenClosedUnsubscribesEachTupleOnce() public {
        _createPledge(pledge, matcher, _config());
        _exhaust(pledge);
        _close(pledge);
        _close(pledge); // delivered twice
        assertEq(sys.unsubCount(), 6);
    }

    function test_sharedCauseKeepsSubscriptionUntilLastPledgeEnds() public {
        address p2 = makeAddr("pledge2");
        _createPledge(pledge, matcher, _config());
        _createPledge(p2, makeAddr("matcher2"), _config());
        bytes32 key = _causeKey(UNI_SEPOLIA, USDC_UNI, causeUni);
        assertEq(rc.subRefs(key), 2);

        _close(pledge);
        assertEq(rc.subRefs(key), 1);
        assertEq(sys.unsubCount(), 3, "only pledge 1's refill + feedback + approval");
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 2e6));
        assertEq(sys.callbackCount(), 1);
        assertEq(sys.callbackAt(0).config.recipient, p2);

        _close(p2);
        assertEq(rc.subRefs(key), 0);
        assertEq(sys.unsubCount(), 9, "now matcher2's refill, the 3 gift tuples and pledge 2's two");
        _assertSameTuple(4, 1);
        _assertSameTuple(5, 2);
        _assertSameTuple(6, 3);
    }

    function test_removingAMiddlePledgeKeepsTheOthers() public {
        address p1 = makeAddr("p1");
        address p2 = makeAddr("p2");
        address p3 = makeAddr("p3");
        _createPledge(p1, makeAddr("m1"), _config());
        _createPledge(p2, makeAddr("m2"), _config());
        _createPledge(p3, makeAddr("m3"), _config());
        _exhaust(p2);
        address[] memory ps = rc.pledgesByCause(_causeKey(ETH_SEPOLIA, USDC_ETH, causeEth));
        assertEq(ps.length, 2);
        assertEq(ps[0], p1);
        assertEq(ps[1], p3);
    }

    function test_newPledgeAfterUnsubscribeResubscribesSameTuple() public {
        _createPledge(pledge, matcher, _config());
        _close(pledge);
        address p2 = makeAddr("pledge2");
        _createPledge(p2, makeAddr("matcher2"), _config());
        // subs: 0 factory, 1-6 first pledge, 7-9 gifts again, 10-12 feedback/approval/refill of p2
        assertEq(abi.encode(sys.subAt(7)), abi.encode(sys.subAt(1)));
        assertEq(rc.subRefs(_causeKey(ETH_SEPOLIA, USDC_ETH, causeEth)), 1);
    }

    function test_endedPledgeIgnoresLaterGiftsAndReservationsReset() public {
        _createPledge(pledge, matcher, _config());
        _react(_transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 3e6));
        assertEq(rc.getMirror(pledge).outstanding, 3e6);
        _exhaust(pledge);
        assertEq(rc.getMirror(pledge).outstanding, 0);
    }
}
