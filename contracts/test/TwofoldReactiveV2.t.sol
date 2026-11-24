// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ReactiveFixture} from "./utils/ReactiveFixture.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {TwofoldReactive} from "src/TwofoldReactive.sol";
import {PledgeConfig, SkipReason} from "src/lib/TwofoldTypes.sol";

/// @notice v2 (ADR-022): the reactive contract holds gifts a pledge can't pay yet and sends them by itself when the
///         matcher re-approves, receives USDC, tops up the tank or resumes. Nothing is lost silently.
contract TwofoldReactiveHeldTest is ReactiveFixture {
    function setUp() public override {
        super.setUp();
        _createPledge(pledge, matcher, _config());
    }

    // ---- helpers ------------------------------------------------------------------------------------------------

    function _gift(address from, uint256 amount) internal returns (bytes32 originKey) {
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, from, causeUni, amount);
        _react(l);
        originKey = keccak256(abi.encode(UNI_SEPOLIA, l.txHash, l.logIndex));
    }

    function _gift(uint256 amount) internal returns (bytes32) {
        return _gift(donor, amount);
    }

    function _pledgeEvent(bytes32 selector, uint256 t1, uint256 t2, uint256 t3, uint256 opCode, bytes memory data)
        internal
    {
        _react(_log(BASE_SEPOLIA, pledge, uint256(selector), t1, t2, t3, opCode, data));
    }

    function _skipped(bytes32 key, SkipReason reason) internal {
        _pledgeEvent(
            MatchSkipped.selector,
            uint256(key),
            UNI_SEPOLIA,
            uint256(uint160(donor)),
            4,
            abi.encode(uint256(1), uint256(0), uint256(3e6), reason)
        );
    }

    /// @dev The pledge's MatchOwed for a gift (as `TwofoldPledge._owe` emits it).
    function _owed(bytes32 key, uint256 txHash, uint256 amount, uint64 until) internal {
        _pledgeEvent(
            MatchOwed.selector,
            uint256(key),
            UNI_SEPOLIA,
            uint256(uint160(donor)),
            4,
            abi.encode(USDC_UNI, causeUni, txHash, uint256(3), amount, until)
        );
    }

    function _matched(bytes32 key, address from, uint256 matchAmount, uint256 periodSpent) internal {
        _pledgeEvent(
            Matched.selector,
            uint256(key),
            UNI_SEPOLIA,
            uint256(uint160(from)),
            4,
            abi.encode(USDC_UNI, uint256(1), uint256(3), matchAmount, matchAmount, T0, periodSpent, periodSpent)
        );
    }

    function _approval(uint256 value) internal {
        _react(
            _log(
                BASE_SEPOLIA,
                USDC_BASE,
                APPROVAL,
                uint256(uint160(matcher)),
                uint256(uint160(pledge)),
                0,
                3,
                abi.encode(value)
            )
        );
    }

    /// @dev USDC arriving in the matcher's wallet on Base Sepolia.
    function _refill(address to, uint256 value) internal {
        _react(_transfer(BASE_SEPOLIA, USDC_BASE, makeAddr("exchange"), to, value));
    }

    /// @dev Forwards a gift, then reports it owed (allowance short), as the real loop would.
    function _owedGift(uint256 amount, SkipReason reason) internal returns (bytes32 key) {
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, amount);
        _react(l);
        key = keccak256(abi.encode(UNI_SEPOLIA, l.txHash, l.logIndex));
        _owed(key, l.txHash, amount, uint64(block.timestamp + 14 days));
        _skipped(key, reason);
    }

    // ---- holding ------------------------------------------------------------------------------------------------

    function test_matchOwedHoldsTheGiftAndReleasesItsReservation() public {
        bytes32 key = _owedGift(3e6, SkipReason.InsufficientAllowance);
        assertTrue(rc.isHeld(pledge, key));
        assertEq(rc.getMirror(pledge).outstanding, 0);
        TwofoldReactive.HeldGift memory h = rc.heldGift(key);
        assertEq(h.donor, donor);
        assertEq(h.cause, causeUni);
        assertEq(h.token, USDC_UNI);
        assertEq(h.amount, 3e6);
        assertEq(h.chainId, UNI_SEPOLIA);
        assertEq(h.expiresAt, block.timestamp + 14 days);
    }

    function test_giftsArrivingWhileShortAreStillSentSoThePledgeRecordsThem() public {
        _owedGift(3e6, SkipReason.InsufficientAllowance);
        uint256 before = sys.callbackCount();
        bytes32 k2 = _gift(2e6);
        assertEq(sys.callbackCount(), before + 1, "the pledge is the authority on what is owed");
        assertFalse(rc.isHeld(pledge, k2), "held only once the pledge reports MatchOwed");
    }

    function test_reapprovalSendsHeldGiftsOldestFirst() public {
        bytes32 k1 = _owedGift(3e6, SkipReason.InsufficientAllowance);
        bytes32 k2 = _owedGift(2e6, SkipReason.InsufficientAllowance);
        uint256 before = sys.callbackCount();
        _approval(50e6);
        assertEq(sys.callbackCount(), before + 2);
        assertFalse(rc.isHeld(pledge, k1));
        assertFalse(rc.isHeld(pledge, k2));
        assertEq(rc.reserved(pledge, k1), 3e6);
        // the re-sent callback is byte-for-byte the original delivery, so the pledge sees the same origin key
        assertEq(keccak256(sys.callbackAt(before).config.payload), keccak256(sys.callbackAt(0).config.payload));
    }

    function test_approvalDoesNotClearABalanceShortfall() public {
        _owedGift(3e6, SkipReason.InsufficientBalance);
        uint256 before = sys.callbackCount();
        _approval(50e6);
        assertTrue(rc.getMirror(pledge).needsFunds);
        assertEq(sys.callbackCount(), before);
    }

    function test_usdcArrivingInTheMatchersWalletSendsHeldGifts() public {
        bytes32 k = _owedGift(3e6, SkipReason.InsufficientBalance);
        uint256 before = sys.callbackCount();
        _refill(matcher, 10e6);
        assertFalse(rc.getMirror(pledge).needsFunds);
        assertEq(sys.callbackCount(), before + 1, "no button, no keeper");
        assertFalse(rc.isHeld(pledge, k));
    }

    function test_usdcToSomeoneElseChangesNothing() public {
        _owedGift(3e6, SkipReason.InsufficientBalance);
        uint256 before = sys.callbackCount();
        _refill(makeAddr("stranger"), 10e6);
        _refill(matcher, 0);
        assertTrue(rc.getMirror(pledge).needsFunds);
        assertEq(sys.callbackCount(), before);
    }

    function test_resumeSendsHeldGifts() public {
        _owedGift(3e6, SkipReason.InsufficientBalance);
        uint256 before = sys.callbackCount();
        _pledgeEvent(Resumed.selector, 0, 0, 0, 1, "");
        assertEq(sys.callbackCount(), before + 1);
    }

    function test_gasLowHoldsGiftsUntilTheTankIsToppedUp() public {
        _pledgeEvent(GasLow.selector, 0, 0, 0, 1, abi.encode(uint256(1), uint256(1)));
        assertTrue(rc.getMirror(pledge).lowGas);
        bytes32 k = _gift(2e6);
        assertEq(sys.callbackCount(), 0, "a callback now could leave the pledge in debt");
        assertTrue(rc.isHeld(pledge, k));

        _pledgeEvent(TankToppedUp.selector, 0, 0, 0, 1, abi.encode(uint256(1 ether)));
        assertFalse(rc.getMirror(pledge).lowGas);
        assertEq(sys.callbackCount(), 1);
    }

    function test_flushIsBoundedPerTriggerAndEachMatchSendsMore() public {
        for (uint256 i = 0; i < 8; i++) {
            _owedGift(1e6, SkipReason.InsufficientAllowance);
        }
        assertEq(rc.heldOf(pledge).length, 8);
        uint256 before = sys.callbackCount();
        _approval(50e6);
        assertEq(sys.callbackCount(), before + 4, "MAX_FLUSH per trigger");
        _matched(bytes32(uint256(1)), donor, 1e6, 1e6);
        assertEq(sys.callbackCount(), before + 6, "each Matched sends two more");
        assertEq(rc.heldOf(pledge).length, 2);
    }

    function test_flushStopsWhenTheCapIsFull() public {
        // 20 USDC monthly cap: hold six 5-USDC gifts, then re-approve
        for (uint256 i = 0; i < 6; i++) {
            _owedGift(5e6, SkipReason.InsufficientAllowance);
        }
        uint256 before = sys.callbackCount();
        _approval(50e6);
        assertEq(sys.callbackCount(), before + 4, "4 x 5 = the whole monthly cap");
        assertEq(rc.getMirror(pledge).outstanding, 20e6);
        assertEq(rc.heldOf(pledge).length, 2, "the rest waits");
    }

    function test_expiredHeldGiftsAreDropped() public {
        bytes32 k = _owedGift(3e6, SkipReason.InsufficientAllowance);
        vm.warp(block.timestamp + 14 days + 1);
        vm.expectEmit(address(rc));
        emit HeldGiftDropped(pledge, k, 0);
        _approval(50e6);
        assertFalse(rc.isHeld(pledge, k));
        assertEq(sys.callbackCount(), 1, "only the original delivery");
    }

    function test_queueIsBounded() public {
        for (uint256 i = 0; i < 16; i++) {
            _owedGift(1e6, SkipReason.InsufficientAllowance);
        }
        assertEq(rc.heldOf(pledge).length, 16);
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, makeAddr("late"), causeUni, 1e6);
        _react(l);
        bytes32 k = keccak256(abi.encode(UNI_SEPOLIA, l.txHash, l.logIndex));
        vm.expectEmit(address(rc));
        emit HeldGiftDropped(pledge, k, 1);
        _owed(k, l.txHash, 1e6, uint64(block.timestamp + 14 days));
        assertEq(rc.heldOf(pledge).length, 16);
    }

    function test_forgivenGiftIsNotSent() public {
        bytes32 k = _owedGift(3e6, SkipReason.InsufficientAllowance);
        _pledgeEvent(OwedForgiven.selector, uint256(k), 0, 0, 2, "");
        assertFalse(rc.isHeld(pledge, k));
        uint256 before = sys.callbackCount();
        _approval(50e6);
        assertEq(sys.callbackCount(), before);
    }

    function test_closingDropsHeldGifts() public {
        bytes32 k = _owedGift(3e6, SkipReason.InsufficientAllowance);
        vm.expectEmit(address(rc));
        emit HeldGiftDropped(pledge, k, 3);
        _pledgeEvent(Closed.selector, 0, 0, 0, 1, abi.encode(uint256(0)));
        assertEq(rc.heldOf(pledge).length, 0);
    }

    function test_pausedPledgeHoldsNothingAndSendsNothing() public {
        _owedGift(3e6, SkipReason.InsufficientAllowance);
        _pledgeEvent(Paused.selector, 0, 0, 0, 1, "");
        uint256 sent = sys.callbackCount();
        bytes32 k = _gift(2e6);
        assertFalse(rc.isHeld(pledge, k), "US-04: gifts during a pause are not held");
        assertEq(sys.callbackCount(), sent, "or sent");
        uint256 before = sys.callbackCount();
        _approval(50e6);
        assertEq(sys.callbackCount(), before, "and held gifts wait for the resume");
    }

    function test_heldGiftIsHeldOnce() public {
        bytes32 k = _owedGift(3e6, SkipReason.InsufficientAllowance);
        _owed(k, 1, 3e6, uint64(block.timestamp + 14 days)); // the same feedback delivered twice
        assertEq(rc.heldOf(pledge).length, 1);
    }

    // ---- per-donor cap mirror ---------------------------------------------------------------------------------

    function test_donorCapMirrorSavesWastedCallbacks() public {
        PledgeConfig memory cfg = _config();
        cfg.perDonorCap = 5e6;
        _pledgeEvent(ConfigUpdated.selector, 0, 0, 0, 1, abi.encode(cfg));
        bytes32 k = _gift(5e6);
        _matched(k, donor, 5e6, 5e6);
        _gift(5e6);
        assertEq(sys.callbackCount(), 1, "this donor is at the cap");
        _gift(makeAddr("another"), 5e6);
        assertEq(sys.callbackCount(), 2, "another donor is not");
        vm.warp(block.timestamp + 30 days);
        _gift(5e6);
        assertEq(sys.callbackCount(), 3, "the cap resets with the period");
    }

    // ---- refill subscription lifecycle -----------------------------------------------------------------------

    function test_refillFeedIsSharedByAMatchersPledgesAndDroppedWithTheLast() public {
        address pledge2 = makeAddr("pledge2");
        uint256 subsBefore = sys.subCount();
        _createPledge(pledge2, matcher, _config());
        assertEq(sys.subCount(), subsBefore + 2, "feedback + approval only: the refill feed already exists");
        assertEq(rc.livePledgesOf(matcher), 2);

        _react(_log(BASE_SEPOLIA, pledge, uint256(Closed.selector), 0, 0, 0, 1, abi.encode(uint256(0))));
        assertEq(rc.livePledgesOf(matcher), 1);
        uint256 unsubs = sys.unsubCount();
        _react(_log(BASE_SEPOLIA, pledge2, uint256(Closed.selector), 0, 0, 0, 1, abi.encode(uint256(0))));
        assertEq(rc.livePledgesOf(matcher), 0);
        // the refill tuple is unsubscribed exactly as subscribed (sub #6)
        assertEq(abi.encode(sys.unsubAt(unsubs)), abi.encode(sys.subAt(6)));
    }
}
