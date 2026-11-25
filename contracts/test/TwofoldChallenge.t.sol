// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "./mocks/MockProxy.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {Test} from "forge-std/Test.sol";
import {TwofoldChallenge} from "src/TwofoldChallenge.sol";
import {TwofoldChallengeFactory} from "src/TwofoldChallengeFactory.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";
import {ChallengeConfig, ChallengeStatus, ITwofoldEvents, WatchTarget} from "src/lib/TwofoldTypes.sol";

abstract contract ChallengeFixture is Test, ITwofoldEvents {
    uint256 internal constant ETH_SEPOLIA = 11155111;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;
    address internal constant USDC_ETH = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address internal constant USDC_UNI = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
    uint256 internal constant T0 = 1_800_000_000;

    MockProxy internal proxy;
    MockUSDC internal usdc;
    TwofoldFactory internal pledgeFactory;
    TwofoldChallengeFactory internal factory;
    TwofoldChallenge internal challenge;
    address internal owner = makeAddr("owner");
    address internal mainRc = makeAddr("mainReactive");
    address internal rc = makeAddr("challengeReactive");
    address internal sponsor = makeAddr("sponsor");
    address internal cause = makeAddr("Harbor Seed Collective (testnet)");

    function setUp() public virtual {
        vm.warp(T0);
        proxy = new MockProxy();
        usdc = new MockUSDC();
        vm.startPrank(owner);
        pledgeFactory = new TwofoldFactory(IPayable(payable(address(proxy))), mainRc, IERC20(address(usdc)), owner);
        pledgeFactory.registerUsdc(ETH_SEPOLIA, USDC_ETH);
        pledgeFactory.registerUsdc(BASE_SEPOLIA, address(usdc));
        pledgeFactory.registerUsdc(UNI_SEPOLIA, USDC_UNI);
        factory =
            new TwofoldChallengeFactory(IPayable(payable(address(proxy))), rc, IERC20(address(usdc)), pledgeFactory);
        pledgeFactory.setChallengeFactory(address(factory));
        vm.stopPrank();
        vm.deal(sponsor, 1 ether);
        usdc.mint(sponsor, 500e6);
        challenge = _create(_config());
        vm.prank(sponsor);
        usdc.approve(address(challenge), 200e6);
    }

    function _config() internal view returns (ChallengeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(ETH_SEPOLIA, USDC_ETH, cause);
        w[1] = WatchTarget(BASE_SEPOLIA, address(usdc), cause);
        w[2] = WatchTarget(UNI_SEPOLIA, USDC_UNI, cause);
        cfg = ChallengeConfig({
            payoutCause: cause,
            goal: 100e6,
            grant: 100e6,
            deadline: uint64(T0 + 7 days),
            minGift: 1e6,
            maxPerDonor: 0,
            minDonors: 1,
            circleOnly: false,
            circle: new address[](0),
            watch: w,
            metadataURI: '{"name":"Harbor Seed Collective (testnet)"}'
        });
    }

    function _create(ChallengeConfig memory cfg) internal returns (TwofoldChallenge c) {
        vm.prank(sponsor);
        c = TwofoldChallenge(payable(factory.createChallenge{value: 0.01 ether}(cfg)));
    }

    function _unlock(uint256 raised) internal returns (bool ok) {
        (ok,) = proxy.deliver(
            address(challenge),
            rc,
            abi.encodeCall(TwofoldChallenge.unlock, (address(0), raised, 7, 5, bytes32(uint256(9))))
        );
    }

    function _expire() internal returns (bool ok) {
        (ok,) = proxy.deliver(address(challenge), rc, abi.encodeCall(TwofoldChallenge.expire, (address(0))));
    }
}

contract TwofoldChallengeTest is ChallengeFixture {
    function test_unlockPaysTheGrantOnceToTheCause() public {
        vm.expectEmit(address(challenge));
        emit ChallengeUnlocked(104e6, 7, 100e6, bytes32(uint256(9)));
        assertTrue(_unlock(104e6));
        assertEq(usdc.balanceOf(cause), 100e6);
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Unlocked));
        assertEq(challenge.raisedAtUnlock(), 104e6);

        vm.expectEmit(address(challenge));
        emit UnlockSkipped(1);
        assertTrue(_unlock(200e6), "a second unlock never reverts");
        assertEq(usdc.balanceOf(cause), 100e6, "and never pays twice");
    }

    function test_belowGoalIsRefused() public {
        vm.expectEmit(address(challenge));
        emit UnlockSkipped(3);
        _unlock(99e6);
        assertEq(usdc.balanceOf(cause), 0);
    }

    function test_unlockAfterTheDeadlinePlusGraceIsRefused() public {
        vm.warp(T0 + 7 days + 1 hours + 1);
        vm.expectEmit(address(challenge));
        emit UnlockSkipped(2);
        _unlock(100e6);
        assertEq(usdc.balanceOf(cause), 0);
    }

    function test_shortFundsOweTheGrantThenARetryPays() public {
        vm.prank(sponsor);
        usdc.approve(address(challenge), 0);
        vm.expectEmit(address(challenge));
        emit ChallengeOwed(100e6, uint64(T0 + 14 days));
        _unlock(100e6);
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Active));

        vm.warp(T0 + 10 days); // after the deadline, but inside the owed window
        vm.prank(sponsor);
        usdc.approve(address(challenge), 100e6);
        _unlock(100e6);
        assertEq(usdc.balanceOf(cause), 100e6, "a reached goal is honoured once funds return");
    }

    function test_failedTransferLeavesTheGrantOwed() public {
        usdc.setMode(MockUSDC.Mode.Revert);
        _unlock(100e6);
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Active));
        assertGt(challenge.owedUntil(), 0);
        usdc.setMode(MockUSDC.Mode.Normal);
        _unlock(100e6);
        assertEq(usdc.balanceOf(cause), 100e6);
    }

    function test_expireOnlyAfterTheDeadlineAndRefundsTheTank() public {
        _expire();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Active), "too early: nothing happens");

        vm.warp(T0 + 7 days + 1 hours + 1);
        uint256 before = sponsor.balance;
        _expire();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Expired));
        assertEq(sponsor.balance - before, 0.01 ether, "gas price 0 in tests: the whole tank comes back");
        _unlock(100e6);
        assertEq(usdc.balanceOf(cause), 0, "an expired challenge never pays");
    }

    function test_owedGrantExpiresAfterItsWindow() public {
        vm.prank(sponsor);
        usdc.approve(address(challenge), 0);
        _unlock(100e6);
        vm.warp(T0 + 7 days + 2 hours);
        _expire();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Active), "owed window still open");
        vm.warp(T0 + 14 days + 1);
        _expire();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Expired));
    }

    function test_onlyTheReactiveContractThroughTheProxy() public {
        vm.expectRevert();
        challenge.unlock(rc, 100e6, 1, 1, 0);
        (bool ok,) = proxy.deliver(
            address(challenge),
            makeAddr("impostor"),
            abi.encodeCall(TwofoldChallenge.unlock, (address(0), 100e6, 1, 1, bytes32(0)))
        );
        assertFalse(ok);
    }

    function test_sponsorCanCloseAndRecoverTheTank() public {
        uint256 before = sponsor.balance;
        vm.prank(sponsor);
        challenge.close();
        assertEq(sponsor.balance - before, 0.01 ether);
        vm.prank(makeAddr("stranger"));
        vm.expectRevert(TwofoldChallenge.NotSponsor.selector);
        challenge.close();
    }
}

contract TwofoldChallengeFactoryTest is ChallengeFixture {
    function test_createRegistersTheSponsorWithThePledgeFactory() public view {
        assertTrue(factory.isChallenge(address(challenge)));
        assertTrue(pledgeFactory.isMatcher(sponsor), "pledges never match the grant payout");
        assertEq(challenge.sponsor(), sponsor);
        assertEq(challenge.goal(), 100e6);
        assertEq(factory.challengeCount(), 1);
    }

    function test_createEmitsTheFullConfig() public {
        ChallengeConfig memory cfg = _config();
        vm.recordLogs();
        _create(cfg);
        assertEq(vm.getRecordedLogs().length, 2, "SponsorRegistered + ChallengeCreated");
    }

    function test_validation() public {
        ChallengeConfig memory cfg = _config();
        cfg.goal = 0;
        vm.prank(sponsor);
        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeFactory.InvalidConfig.selector, uint8(2)));
        factory.createChallenge(cfg);

        cfg = _config();
        cfg.deadline = uint64(T0);
        vm.prank(sponsor);
        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeFactory.InvalidConfig.selector, uint8(7)));
        factory.createChallenge(cfg);

        cfg = _config();
        cfg.payoutCause = sponsor;
        vm.prank(sponsor);
        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeFactory.InvalidConfig.selector, uint8(1)));
        factory.createChallenge(cfg);

        cfg = _config();
        cfg.watch[0].token = makeAddr("fakeUsdc");
        vm.prank(sponsor);
        vm.expectRevert(
            abi.encodeWithSelector(TwofoldChallengeFactory.UnknownToken.selector, ETH_SEPOLIA, cfg.watch[0].token)
        );
        factory.createChallenge(cfg);
    }

    function test_perCauseLimitAndRelease() public {
        for (uint256 i = 0; i < 3; i++) {
            _create(_config());
        }
        vm.prank(sponsor);
        vm.expectRevert();
        factory.createChallenge(_config());

        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeFactory.NotReleasable.selector, address(challenge)));
        factory.release(address(challenge));
        vm.prank(sponsor);
        challenge.close();
        factory.release(address(challenge));
        _create(_config()); // a slot is free again
    }

    function test_onlyTheChallengeFactoryRegistersSponsors() public {
        vm.expectRevert(TwofoldFactory.NotChallengeFactory.selector);
        pledgeFactory.registerSponsor(makeAddr("x"), makeAddr("y"));
        vm.prank(owner);
        vm.expectRevert(TwofoldFactory.ChallengeFactoryAlreadySet.selector);
        pledgeFactory.setChallengeFactory(makeAddr("other"));
    }

    function test_everyValidationCode() public {
        ChallengeConfig memory cfg = _config();
        cfg.payoutCause = address(0);
        _expectCode(cfg, 1);
        cfg = _config();
        cfg.grant = 0;
        _expectCode(cfg, 2);
        cfg = _config();
        cfg.minGift = 1;
        _expectCode(cfg, 5);
        cfg = _config();
        cfg.metadataURI = string(new bytes(513));
        _expectCode(cfg, 9);
        cfg = _config();
        cfg.watch = new WatchTarget[](0);
        _expectCode(cfg, 6);
        cfg = _config();
        cfg.watch = new WatchTarget[](7);
        _expectCode(cfg, 6);
        cfg = _config();
        cfg.watch[1] = WatchTarget(ETH_SEPOLIA, USDC_ETH, cause); // the same chain twice
        _expectCode(cfg, 6);
        cfg = _config();
        cfg.watch[0].cause = address(0);
        _expectCode(cfg, 6);
        cfg = _config();
        cfg.watch[0].cause = sponsor;
        _expectCode(cfg, 6);
    }

    function test_constructorRejectsZeroAddresses() public {
        vm.expectRevert(TwofoldChallengeFactory.ZeroAddress.selector);
        new TwofoldChallengeFactory(IPayable(payable(address(0))), rc, IERC20(address(usdc)), pledgeFactory);
        vm.expectRevert(TwofoldChallengeFactory.ZeroAddress.selector);
        new TwofoldChallengeFactory(
            IPayable(payable(address(proxy))), rc, IERC20(address(usdc)), TwofoldFactory(address(0))
        );
    }

    function test_releaseOnlyOnce() public {
        vm.prank(sponsor);
        challenge.close();
        factory.release(address(challenge));
        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeFactory.NotReleasable.selector, address(challenge)));
        factory.release(address(challenge));
        vm.expectRevert(
            abi.encodeWithSelector(TwofoldChallengeFactory.NotReleasable.selector, makeAddr("notAChallenge"))
        );
        factory.release(makeAddr("notAChallenge"));
    }

    function _expectCode(ChallengeConfig memory cfg, uint8 code) internal {
        vm.prank(sponsor);
        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeFactory.InvalidConfig.selector, code));
        factory.createChallenge(cfg);
    }
}

contract TwofoldChallengeDonorRulesTest is ChallengeFixture {
    function _rules(uint256 maxPerDonor, uint32 minDonors, address[] memory circle)
        internal
        view
        returns (ChallengeConfig memory cfg)
    {
        cfg = _config();
        cfg.maxPerDonor = maxPerDonor;
        cfg.minDonors = minDonors;
        cfg.circleOnly = circle.length != 0;
        cfg.circle = circle;
    }

    function _expectCode(ChallengeConfig memory cfg, uint8 code) internal {
        vm.prank(sponsor);
        vm.expectRevert(abi.encodeWithSelector(TwofoldChallengeFactory.InvalidConfig.selector, code));
        factory.createChallenge(cfg);
    }

    function _circle(uint256 n) internal returns (address[] memory c) {
        c = new address[](n);
        for (uint256 i = 0; i < n; i++) {
            c[i] = makeAddr(string.concat("member", vm.toString(i)));
        }
    }

    function test_unlockSkipsWhenTooFewDonors() public {
        TwofoldChallenge c = _create(_rules(0, 2, new address[](0)));
        vm.prank(sponsor);
        usdc.approve(address(c), 100e6);
        assertEq(c.minDonors(), 2);
        vm.expectEmit(address(c));
        emit UnlockSkipped(4);
        proxy.deliver(address(c), rc, abi.encodeCall(TwofoldChallenge.unlock, (address(0), 100e6, 1, 1, bytes32(0))));
        assertEq(uint8(c.status()), uint8(ChallengeStatus.Active));
        proxy.deliver(address(c), rc, abi.encodeCall(TwofoldChallenge.unlock, (address(0), 100e6, 2, 2, bytes32(0))));
        assertEq(uint8(c.status()), uint8(ChallengeStatus.Unlocked));
    }

    function test_configStoresDonorRules() public {
        address[] memory circle = _circle(3);
        TwofoldChallenge c = _create(_rules(40e6, 3, circle));
        ChallengeConfig memory cfg = c.config();
        assertEq(cfg.maxPerDonor, 40e6);
        assertEq(cfg.minDonors, 3);
        assertTrue(cfg.circleOnly);
        assertEq(cfg.circle.length, 3);
        assertEq(cfg.circle[2], circle[2]);
    }

    function test_validMaximalCircleIsAccepted() public {
        ChallengeConfig memory cfg = _rules(5e6, 20, _circle(20));
        WatchTarget[] memory w = new WatchTarget[](1);
        w[0] = cfg.watch[0];
        cfg.watch = w; // 96 * 1 + 23 * 20 <= 620
        _create(cfg);
        cfg.watch = _config().watch; // three targets leave room for only 14 members
        _expectCode(cfg, 14);
    }

    function test_badMaxPerDonor() public {
        _expectCode(_rules(0.5e6, 1, new address[](0)), 12); // below minGift
        _expectCode(_rules(101e6, 1, new address[](0)), 12); // above goal
    }

    function test_zeroMinDonors() public {
        _expectCode(_rules(0, 0, new address[](0)), 13);
    }

    function test_badCircleSize() public {
        ChallengeConfig memory cfg = _rules(0, 1, _circle(1));
        cfg.circle = new address[](0); // circleOnly with nobody
        _expectCode(cfg, 14);
        _expectCode(_rules(0, 1, _circle(21)), 14);
        _expectCode(_rules(0, 3, _circle(2)), 14); // fewer members than minDonors
    }

    function test_badCircleMember() public {
        address[] memory c = _circle(2);
        c[1] = address(0);
        _expectCode(_rules(0, 1, c), 15);
        c[1] = sponsor;
        _expectCode(_rules(0, 1, c), 15);
        c[1] = cause; // a watched (and payout) cause
        _expectCode(_rules(0, 1, c), 15);
        c[1] = c[0];
        _expectCode(_rules(0, 1, c), 15);
        // a watched cause that is not the payout cause
        ChallengeConfig memory cfg = _rules(0, 1, _circle(2));
        address other = makeAddr("otherCause");
        cfg.watch[1].cause = other;
        cfg.circle[1] = other;
        _expectCode(cfg, 15);
    }

    function test_circleWithoutCircleOnly() public {
        ChallengeConfig memory cfg = _rules(0, 1, _circle(2));
        cfg.circleOnly = false;
        _expectCode(cfg, 16);
    }

    function test_goalUnreachableByCircle() public {
        _expectCode(_rules(10e6, 1, _circle(5)), 17); // 5 x 10 < 100
        _create(_rules(20e6, 1, _circle(5))); // exactly reachable
    }
}

contract TwofoldChallengeEdgeTest is ChallengeFixture {
    function test_closedChallengeRefusesUnlockAndASecondClose() public {
        vm.prank(sponsor);
        challenge.close();
        vm.expectEmit(address(challenge));
        emit UnlockSkipped(1);
        _unlock(100e6);
        vm.prank(sponsor);
        vm.expectRevert(TwofoldChallenge.BadStatus.selector);
        challenge.close();
    }

    function test_expireDoesNothingOnceUnlocked() public {
        _unlock(100e6);
        vm.warp(T0 + 30 days);
        _expire();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Unlocked));
    }

    function test_coverDebtPaysTheProxyFromTheTank() public {
        proxy.setDebt(address(challenge), 0.001 ether);
        challenge.coverDebt();
        assertEq(address(challenge).balance, 0.009 ether);
        assertEq(proxy.debt(address(challenge)), 0);
    }

    function test_closePaysDebtBeforeRefunding() public {
        proxy.setDebt(address(challenge), 0.002 ether);
        uint256 before = sponsor.balance;
        vm.prank(sponsor);
        challenge.close();
        assertEq(sponsor.balance - before, 0.008 ether);
    }

    function test_constructorRejectsZeroAddresses() public {
        ChallengeConfig memory cfg = _config();
        vm.expectRevert(TwofoldChallenge.ZeroAddress.selector);
        new TwofoldChallenge(IPayable(payable(address(proxy))), address(0), sponsor, IERC20(address(usdc)), cfg);
    }

    function test_configRoundTrips() public view {
        ChallengeConfig memory cfg = challenge.config();
        assertEq(cfg.goal, 100e6);
        assertEq(cfg.watch.length, 3);
        assertEq(cfg.payoutCause, cause);
    }
}
