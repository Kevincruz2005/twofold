// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockSystem} from "./mocks/MockSystem.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {Test, Vm} from "forge-std/Test.sol";
import {TwofoldChallenge} from "src/TwofoldChallenge.sol";
import {TwofoldChallengeReactive} from "src/TwofoldChallengeReactive.sol";
import {ChallengeConfig, ITwofoldEvents, PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice The challenge RC: a goal summed across chains, the Cron heartbeat and exact (un)subscriptions (ADR-024).
contract TwofoldChallengeReactiveTest is Test, ITwofoldEvents {
    address internal constant SYSTEM = 0x8888888888888888888888888888888888888888;
    uint256 internal constant IGNORE = 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;
    uint256 internal constant TRANSFER = 0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef;
    uint256 internal constant APPROVAL = 0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925;
    uint256 internal constant ETH_SEPOLIA = 11155111;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;
    address internal constant USDC_ETH = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address internal constant USDC_BASE = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    address internal constant USDC_UNI = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
    address internal constant CRON = 0x0000000000000000000000000000000000fffFfF;
    uint256 internal constant CRON10000 = 0xd214e1d84db704ed42d37f538ea9bf71e44ba28bc1cc088b2f5deca654677a56;
    uint256 internal constant T0 = 1_800_000_000;

    MockSystem internal sys;
    TwofoldChallengeReactive internal crc;
    address internal owner = makeAddr("owner");
    address internal cf = makeAddr("challengeFactory");
    address internal pf = makeAddr("pledgeFactory");
    address internal challenge = makeAddr("challenge");
    address internal sponsor = makeAddr("sponsor");
    address internal cause = makeAddr("cause");
    address internal donor = makeAddr("donor");
    uint256 internal nextTx = 0x9000;

    function setUp() public {
        vm.warp(T0);
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        vm.startPrank(owner);
        crc = new TwofoldChallengeReactive(BASE_SEPOLIA, USDC_BASE);
        crc.setFactories(cf, pf);
        vm.stopPrank();
    }

    // ---- helpers ------------------------------------------------------------------------------------------------

    function _cfg() internal view returns (ChallengeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(ETH_SEPOLIA, USDC_ETH, cause);
        w[1] = WatchTarget(BASE_SEPOLIA, USDC_BASE, cause);
        w[2] = WatchTarget(UNI_SEPOLIA, USDC_UNI, cause);
        cfg = ChallengeConfig({
            payoutCause: cause,
            goal: 10e6,
            grant: 10e6,
            deadline: uint64(T0 + 7 days),
            minGift: 1e6,
            maxPerDonor: 0,
            minDonors: 1,
            circleOnly: false,
            circle: new address[](0),
            watch: w,
            metadataURI: "{}"
        });
    }

    function _react(
        uint256 chainId,
        address emitter,
        uint256 t0,
        uint256 t1,
        uint256 t2,
        uint256 opCode,
        bytes memory data
    ) internal {
        IReactive.LogRecord memory l = IReactive.LogRecord({
            chainId: chainId,
            contractAddress: emitter,
            topic0: t0,
            topic1: t1,
            topic2: t2,
            topic3: 0,
            data: data,
            blockNumber: 1,
            opCode: opCode,
            blockHash: 0,
            txHash: nextTx++,
            logIndex: 0
        });
        vm.prank(SYSTEM);
        crc.react(l);
    }

    function _create(address c, address s, ChallengeConfig memory cfg) internal {
        _react(
            BASE_SEPOLIA,
            cf,
            uint256(ChallengeCreated.selector),
            uint256(uint160(c)),
            uint256(uint160(s)),
            3,
            abi.encode(cfg)
        );
    }

    function _gift(uint256 chainId, address token, address from, uint256 amount) internal {
        _react(chainId, token, TRANSFER, uint256(uint160(from)), uint256(uint160(cause)), 3, abi.encode(amount));
    }

    function _event(bytes32 selector, uint256 opCode, bytes memory data) internal {
        _react(BASE_SEPOLIA, challenge, uint256(selector), 0, 0, opCode, data);
    }

    function _tick() internal {
        _react(5318007, CRON, CRON10000, block.number, 0, 2, "");
    }

    function _unlockPayload(uint256 raised, uint256 count) internal view returns (bytes memory) {
        return abi.encodeCall(
            TwofoldChallenge.unlock,
            (address(0), raised, count, crc.getMirror(challenge).donors, crc.getMirror(challenge).lastKey)
        );
    }

    // ---- creation ------------------------------------------------------------------------------------------------

    function test_setFactoriesSubscribesToBoth() public view {
        assertEq(sys.subCount(), 2);
        MockSystem.Sub memory s = sys.subAt(0);
        assertEq(s.contractAddress, cf);
        assertEq(s.topic0, uint256(ChallengeCreated.selector));
        assertEq(sys.subAt(1).contractAddress, pf);
        assertEq(sys.subAt(1).topic0, IGNORE);
    }

    function test_createdSubscribesCausesFeedbackApprovalAndCron() public {
        _create(challenge, sponsor, _cfg());
        // 2 factories + 3 causes + feedback + approval + cron
        assertEq(sys.subCount(), 8);
        MockSystem.Sub memory cron = sys.subAt(7);
        assertEq(cron.chainId, block.chainid);
        assertEq(cron.contractAddress, CRON);
        assertEq(cron.topic0, CRON10000);
        assertTrue(crc.isChallenge(challenge));
        assertTrue(crc.excluded(sponsor));
        assertEq(crc.activeCount(), 1);
    }

    function test_secondChallengeSharesCausesAndCron() public {
        _create(challenge, sponsor, _cfg());
        _create(makeAddr("c2"), makeAddr("s2"), _cfg());
        assertEq(sys.subCount(), 10, "only feedback + approval for the second");
        assertEq(crc.activeCount(), 2);
    }

    // ---- counting ------------------------------------------------------------------------------------------------

    function test_giftsOnThreeChainsReachTheGoalAndRequestOneUnlock() public {
        _create(challenge, sponsor, _cfg());
        _gift(ETH_SEPOLIA, USDC_ETH, donor, 3e6);
        _gift(UNI_SEPOLIA, USDC_UNI, makeAddr("d2"), 4e6);
        assertEq(sys.callbackCount(), 0);
        _gift(BASE_SEPOLIA, USDC_BASE, makeAddr("d3"), 3e6);
        assertEq(sys.callbackCount(), 1, "goal reached across three chains");
        MockSystem.Callback memory cb = sys.callbackAt(0);
        assertEq(cb.config.recipient, challenge);
        assertEq(cb.config.chainId, BASE_SEPOLIA);
        assertEq(keccak256(cb.config.payload), keccak256(_unlockPayload(10e6, 3)));

        _gift(UNI_SEPOLIA, USDC_UNI, donor, 5e6);
        assertEq(sys.callbackCount(), 1, "requested once");
        assertEq(crc.getMirror(challenge).raised, 15e6, "progress keeps counting");
    }

    function test_excludedSendersNeverCount() public {
        _create(challenge, sponsor, _cfg());
        address matcher = makeAddr("matcher");
        address pledge = makeAddr("pledge");
        _react(
            BASE_SEPOLIA,
            pf,
            uint256(PledgeCreated.selector),
            uint256(uint160(pledge)),
            uint256(uint160(matcher)),
            3,
            abi.encode(_pledgeCfg())
        );
        _gift(BASE_SEPOLIA, USDC_BASE, matcher, 5e6); // a match payout
        _gift(BASE_SEPOLIA, USDC_BASE, sponsor, 5e6); // the sponsor giving to their own challenge
        _gift(BASE_SEPOLIA, USDC_BASE, address(0), 5e6); // a mint
        _gift(BASE_SEPOLIA, USDC_BASE, donor, 0.5e6); // below the minimum
        assertEq(crc.getMirror(challenge).raised, 0);
    }

    function test_aLogDeliveredTwiceCountsOnce() public {
        _create(challenge, sponsor, _cfg());
        IReactive.LogRecord memory l = IReactive.LogRecord({
            chainId: UNI_SEPOLIA,
            contractAddress: USDC_UNI,
            topic0: TRANSFER,
            topic1: uint256(uint160(donor)),
            topic2: uint256(uint160(cause)),
            topic3: 0,
            data: abi.encode(uint256(4e6)),
            blockNumber: 1,
            opCode: 3,
            blockHash: 0,
            txHash: 0xAA,
            logIndex: 2
        });
        vm.startPrank(SYSTEM);
        crc.react(l);
        crc.react(l);
        vm.stopPrank();
        assertEq(crc.getMirror(challenge).raised, 4e6);
    }

    function test_giftsAfterTheDeadlineDoNotCount() public {
        _create(challenge, sponsor, _cfg());
        vm.warp(T0 + 7 days + 1);
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 20e6);
        assertEq(crc.getMirror(challenge).raised, 0);
        assertEq(sys.callbackCount(), 0);
    }

    // ---- owed retries and the Cron heartbeat --------------------------------------------------------------------

    function test_owedGrantIsRetriedOnApprovalAndOnEveryTick() public {
        _create(challenge, sponsor, _cfg());
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 10e6);
        _event(ChallengeOwed.selector, 1, abi.encode(uint256(10e6), uint64(T0 + 14 days)));
        assertTrue(crc.getMirror(challenge).owed);

        _tick();
        assertEq(sys.callbackCount(), 2, "a tick retries (the sponsor may have received USDC)");
        _react(
            BASE_SEPOLIA,
            USDC_BASE,
            APPROVAL,
            uint256(uint160(sponsor)),
            uint256(uint160(challenge)),
            3,
            abi.encode(1e6)
        );
        assertEq(sys.callbackCount(), 3, "a re-approval retries at once");
    }

    function test_tickExpiresAPassedDeadlineOnce() public {
        _create(challenge, sponsor, _cfg());
        _tick();
        assertEq(sys.callbackCount(), 0, "nothing to do before the deadline");
        vm.warp(T0 + 7 days + 1 hours + 1);
        _tick();
        _tick();
        assertEq(sys.callbackCount(), 1, "expire requested once");
        assertEq(
            keccak256(sys.callbackAt(0).config.payload),
            keccak256(abi.encodeCall(TwofoldChallenge.expire, (address(0))))
        );
    }

    function test_finishedChallengeUnsubscribesEverythingIncludingCron() public {
        _create(challenge, sponsor, _cfg());
        _event(ChallengeUnlocked.selector, 1, abi.encode(uint256(10e6), uint256(1), uint256(10e6), bytes32(0)));
        assertEq(crc.activeCount(), 0);
        // 3 gift feeds + feedback + approval + cron, each repeating its subscribe tuple exactly
        assertEq(sys.unsubCount(), 6);
        for (uint256 i = 0; i < 6; i++) {
            assertEq(abi.encode(sys.unsubAt(i)), abi.encode(sys.subAt(i + 2)));
        }
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 10e6);
        assertEq(crc.getMirror(challenge).raised, 0);
    }

    function test_cronStaysWhileAnotherChallengeIsLive() public {
        _create(challenge, sponsor, _cfg());
        _create(makeAddr("c2"), makeAddr("s2"), _cfg());
        _event(ChallengeExpired.selector, 1, abi.encode(uint256(0)));
        assertEq(crc.activeCount(), 1);
        for (uint256 i = 0; i < sys.unsubCount(); i++) {
            assertTrue(sys.unsubAt(i).contractAddress != CRON, "cron kept");
        }
    }

    function test_ownerControls() public {
        vm.expectRevert(TwofoldChallengeReactive.NotOwner.selector);
        crc.setCallbackGasLimit(200_000);
        vm.startPrank(owner);
        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeReactive.GasLimitTooLow.selector, uint64(99_999)));
        crc.setCallbackGasLimit(99_999);
        crc.setCallbackGasLimit(350_000);
        assertEq(crc.callbackGasLimit(), 350_000);
        vm.expectRevert(TwofoldChallengeReactive.AlreadySet.selector);
        crc.setFactories(cf, pf);
        vm.stopPrank();
    }

    function test_setFactoriesRejectsZero() public {
        vm.prank(owner);
        TwofoldChallengeReactive fresh = new TwofoldChallengeReactive(BASE_SEPOLIA, USDC_BASE);
        vm.prank(owner);
        vm.expectRevert(TwofoldChallengeReactive.ZeroAddress.selector);
        fresh.setFactories(address(0), pf);
        vm.expectRevert(TwofoldChallengeReactive.ZeroAddress.selector);
        new TwofoldChallengeReactive(BASE_SEPOLIA, address(0));
    }

    function test_duplicateCreationAndCauseIndex() public {
        _create(challenge, sponsor, _cfg());
        uint256 subs = sys.subCount();
        _create(challenge, sponsor, _cfg()); // delivered twice
        assertEq(sys.subCount(), subs);
        address[] memory cs = crc.challengesByCause(keccak256(abi.encode(UNI_SEPOLIA, USDC_UNI, cause)));
        assertEq(cs.length, 1);
        assertEq(cs[0], challenge);
    }

    function test_ignoredApprovalsAndMalformedLogs() public {
        _create(challenge, sponsor, _cfg());
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 10e6);
        _event(ChallengeOwed.selector, 1, abi.encode(uint256(10e6), uint64(T0 + 14 days)));
        uint256 calls = sys.callbackCount();
        // a stranger's approval, a zero approval, and a malformed one change nothing
        _react(
            BASE_SEPOLIA, USDC_BASE, APPROVAL, uint256(uint160(donor)), uint256(uint160(challenge)), 3, abi.encode(1e6)
        );
        _react(
            BASE_SEPOLIA, USDC_BASE, APPROVAL, uint256(uint160(sponsor)), uint256(uint160(challenge)), 3, abi.encode(0)
        );
        _react(BASE_SEPOLIA, USDC_BASE, APPROVAL, uint256(uint160(sponsor)), uint256(uint160(challenge)), 2, "");
        // a gift with the wrong opCode, and a ChallengeOwed with the wrong opCode
        _react(UNI_SEPOLIA, USDC_UNI, TRANSFER, uint256(uint160(donor)), uint256(uint160(cause)), 2, abi.encode(1e6));
        _event(ChallengeOwed.selector, 2, abi.encode(uint256(10e6), uint64(T0 + 1)));
        assertEq(sys.callbackCount(), calls);
        assertEq(crc.getMirror(challenge).owedUntil, T0 + 14 days);
    }

    function test_pledgeFactoryEventsMarkSendersExcluded() public {
        _react(BASE_SEPOLIA, pf, uint256(SponsorRegistered.selector), uint256(uint160(sponsor)), 0, 3, "");
        assertTrue(crc.excluded(sponsor));
        _react(BASE_SEPOLIA, pf, uint256(PledgeCreated.selector), 1, 2, 2, ""); // wrong opCode: ignored
        assertFalse(crc.excluded(address(1)));
    }

    // ---- donor rules ---------------------------------------------------------------------------------------------

    function _rules(uint256 maxPerDonor, uint32 minDonors, address[] memory circle)
        internal
        view
        returns (ChallengeConfig memory cfg)
    {
        cfg = _cfg();
        cfg.maxPerDonor = maxPerDonor;
        cfg.minDonors = minDonors;
        cfg.circleOnly = circle.length != 0;
        cfg.circle = circle;
    }

    function test_donorCeilingClipsGiftsAndFurtherGiftsCountZero() public {
        _create(challenge, sponsor, _rules(4e6, 1, new address[](0)));
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 3e6);
        vm.recordLogs();
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 3e6);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(logs.length, 1, "ChallengeProgress");
        assertEq(logs[0].topics[0], ChallengeProgress.selector);
        assertEq(logs[0].topics[3], bytes32(uint256(uint160(donor))), "donor is indexed");
        assertEq(logs[0].data, abi.encode(uint256(3e6), uint256(1e6), uint256(4e6), uint256(2), uint256(1)));
        assertEq(crc.getMirror(challenge).raised, 4e6, "second gift counted only up to the ceiling");
        assertEq(crc.donorRaised(challenge, donor), 4e6);
        _gift(ETH_SEPOLIA, USDC_ETH, donor, 5e6);
        assertEq(crc.getMirror(challenge).raised, 4e6, "ceiling holds across chains");
        assertEq(crc.getMirror(challenge).giftCount, 2, "a zero-counted gift is not a gift");
        assertEq(crc.getMirror(challenge).donors, 1);
    }

    function test_sameDonorOnTwoChainsIsOneDonor() public {
        _create(challenge, sponsor, _cfg());
        _gift(ETH_SEPOLIA, USDC_ETH, donor, 2e6);
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 2e6);
        assertEq(crc.getMirror(challenge).donors, 1);
        _gift(UNI_SEPOLIA, USDC_UNI, makeAddr("d2"), 2e6);
        assertEq(crc.getMirror(challenge).donors, 2);
    }

    function test_singleWalletCannotUnlockWhenMoreDonorsAreRequired() public {
        _create(challenge, sponsor, _rules(4e6, 3, new address[](0)));
        for (uint256 i = 0; i < 4; i++) {
            _gift(UNI_SEPOLIA, USDC_UNI, donor, 10e6);
        }
        assertEq(crc.getMirror(challenge).raised, 4e6, "one wallet stops at the ceiling");
        assertEq(sys.callbackCount(), 0);
        _gift(UNI_SEPOLIA, USDC_UNI, makeAddr("d2"), 4e6);
        assertEq(sys.callbackCount(), 0, "8 of 10 raised, 2 donors");
        _gift(UNI_SEPOLIA, USDC_UNI, makeAddr("d3"), 4e6);
        assertEq(sys.callbackCount(), 1, "goal and 3 donors");
        assertEq(keccak256(sys.callbackAt(0).config.payload), keccak256(_unlockPayload(12e6, 3)));
        assertEq(crc.getMirror(challenge).donors, 3);
    }

    function test_goalReachedBeforeEnoughDonorsUnlocksWithTheLastNeededDonor() public {
        _create(challenge, sponsor, _rules(0, 2, new address[](0)));
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 10e6);
        assertEq(sys.callbackCount(), 0, "goal met by one wallet only");
        _gift(UNI_SEPOLIA, USDC_UNI, makeAddr("d2"), 1e6);
        assertEq(sys.callbackCount(), 1);
        assertEq(keccak256(sys.callbackAt(0).config.payload), keccak256(_unlockPayload(11e6, 2)));
    }

    function test_circleIgnoresOutsidersAndMembersUnlock() public {
        address m1 = makeAddr("m1");
        address m2 = makeAddr("m2");
        address[] memory circle = new address[](2);
        circle[0] = m1;
        circle[1] = m2;
        _create(challenge, sponsor, _rules(0, 2, circle));
        assertTrue(crc.inCircle(challenge, m1));
        assertFalse(crc.inCircle(challenge, donor));
        _gift(UNI_SEPOLIA, USDC_UNI, donor, 20e6);
        assertEq(crc.getMirror(challenge).raised, 0, "outsider ignored");
        assertEq(crc.getMirror(challenge).donors, 0);
        _gift(UNI_SEPOLIA, USDC_UNI, m1, 10e6);
        assertEq(sys.callbackCount(), 0);
        _gift(ETH_SEPOLIA, USDC_ETH, m2, 1e6);
        assertEq(sys.callbackCount(), 1);
    }

    function _pledgeCfg() internal pure returns (PledgeConfig memory cfg) {
        cfg.watch = new WatchTarget[](0);
    }
}
