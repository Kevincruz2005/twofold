// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockSystem} from "./mocks/MockSystem.sol";
import {ReactiveFixture} from "./utils/ReactiveFixture.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AbstractPayer} from "@reactive/src/base/AbstractPayer.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {TwofoldReactive} from "src/TwofoldReactive.sol";
import {PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Owner functions and dispatch A (PledgeCreated → mirror + subscriptions).
contract TwofoldReactiveCreationTest is ReactiveFixture {
    function test_constructorAndFactorySubscription() public view {
        assertEq(rc.destChainId(), BASE_SEPOLIA);
        assertEq(rc.destUsdc(), USDC_BASE);
        assertEq(rc.owner(), owner);
        assertEq(rc.factory(), factory);
        assertEq(rc.callbackGasLimit(), 500_000);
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
        // 1 factory + 3 gift + feedback + approval
        assertEq(sys.subCount(), 6);
        _assertSub(sys.subAt(1), ETH_SEPOLIA, USDC_ETH, TRANSFER, IGNORE, uint256(uint160(causeEth)), IGNORE);
        _assertSub(sys.subAt(2), BASE_SEPOLIA, USDC_BASE, TRANSFER, IGNORE, uint256(uint160(causeBase)), IGNORE);
        _assertSub(sys.subAt(3), UNI_SEPOLIA, USDC_UNI, TRANSFER, IGNORE, uint256(uint160(causeUni)), IGNORE);
        _assertSub(sys.subAt(4), BASE_SEPOLIA, pledge, IGNORE, IGNORE, IGNORE, IGNORE);
        _assertSub(
            sys.subAt(5), BASE_SEPOLIA, USDC_BASE, APPROVAL, uint256(uint160(matcher)), uint256(uint160(pledge)), IGNORE
        );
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
        // only feedback + approval for the second pledge
        assertEq(sys.subCount(), 8);
        _assertSub(sys.subAt(6), BASE_SEPOLIA, pledge2, IGNORE, IGNORE, IGNORE, IGNORE);
        bytes32 key = _causeKey(ETH_SEPOLIA, USDC_ETH, causeEth);
        assertEq(rc.subRefs(key), 2);
        assertEq(rc.pledgesByCause(key).length, 2);
    }

    function test_pledgeCreatedIgnoresDuplicatesAndForeignLogs() public {
        IReactive.LogRecord memory l = _created(pledge, matcher, _config());
        _react(l);
        _react(l); // same log again
        assertEq(sys.subCount(), 6);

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
        assertEq(sys.subCount(), 6);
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
        assertEq(cb.config.gasLimit, 500_000);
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
