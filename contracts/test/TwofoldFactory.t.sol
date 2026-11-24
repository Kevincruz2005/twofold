// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "./mocks/MockProxy.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {Test, Vm} from "forge-std/Test.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {ITwofoldEvents, PledgeConfig, SkipReason, Status, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Shared factory setup: USDC registered on the three testnets, one demo config.
abstract contract FactoryFixture is Test, ITwofoldEvents {
    uint256 internal constant ETH_SEPOLIA = 11155111;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;
    address internal constant USDC_ETH = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address internal constant USDC_UNI = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
    uint256 internal constant T0 = 1_800_000_000;

    MockProxy internal proxy;
    MockUSDC internal usdc;
    TwofoldFactory internal factory;
    address internal owner = makeAddr("owner");
    address internal rc = makeAddr("reactive");
    address internal matcher = makeAddr("matcher");
    address internal cause = makeAddr("cause");

    function setUp() public virtual {
        vm.warp(T0);
        proxy = new MockProxy();
        usdc = new MockUSDC();
        factory = new TwofoldFactory(IPayable(payable(address(proxy))), rc, IERC20(address(usdc)), owner);
        vm.startPrank(owner);
        factory.registerUsdc(ETH_SEPOLIA, USDC_ETH);
        factory.registerUsdc(BASE_SEPOLIA, address(usdc));
        factory.registerUsdc(UNI_SEPOLIA, USDC_UNI);
        vm.stopPrank();
        vm.deal(matcher, 10 ether);
    }

    function _config() internal view returns (PledgeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(ETH_SEPOLIA, USDC_ETH, cause);
        w[1] = WatchTarget(BASE_SEPOLIA, address(usdc), cause);
        w[2] = WatchTarget(UNI_SEPOLIA, USDC_UNI, cause);
        cfg = PledgeConfig({
            payoutCause: cause,
            ratioBps: 10_000,
            perGiftCap: 5e6,
            periodCap: 20e6,
            periodLength: 30 days,
            totalCap: 0,
            endTime: 0,
            minGift: 1e6,
            circleOnly: false,
            perDonorCap: 0,
            watch: w,
            metadataURI: '{"name":"Open Lantern Fund (testnet)"}'
        });
    }

    function _create(address who, PledgeConfig memory cfg, uint256 tank) internal returns (TwofoldPledge) {
        vm.prank(who);
        return TwofoldPledge(payable(factory.createPledge{value: tank}(cfg)));
    }
}

/// @notice Construction, registry and pledge creation.
contract TwofoldFactoryTest is FactoryFixture {
    function test_constructorStoresImmutables() public view {
        assertEq(address(factory.callbackProxy()), address(proxy));
        assertEq(factory.reactive(), rc);
        assertEq(address(factory.payoutToken()), address(usdc));
        assertEq(factory.owner(), owner);
        assertEq(factory.usdcOf(UNI_SEPOLIA), USDC_UNI);
    }

    function test_constructorRejectsZeroAddresses() public {
        vm.expectRevert(TwofoldFactory.ZeroAddress.selector);
        new TwofoldFactory(IPayable(payable(address(0))), rc, IERC20(address(usdc)), owner);
        vm.expectRevert(TwofoldFactory.ZeroAddress.selector);
        new TwofoldFactory(IPayable(payable(address(proxy))), address(0), IERC20(address(usdc)), owner);
        vm.expectRevert(TwofoldFactory.ZeroAddress.selector);
        new TwofoldFactory(IPayable(payable(address(proxy))), rc, IERC20(address(0)), owner);
    }

    function test_registerUsdcEmitsAndIsSetOnce() public {
        vm.expectEmit(address(factory));
        emit UsdcRegistered(1, address(0x1234));
        vm.prank(owner);
        factory.registerUsdc(1, address(0x1234));

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.AlreadyRegistered.selector, 1));
        factory.registerUsdc(1, address(0x5678));

        vm.prank(owner);
        vm.expectRevert(TwofoldFactory.ZeroAddress.selector);
        factory.registerUsdc(2, address(0));
    }

    function test_registerUsdcOnlyOwner() public {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, address(this)));
        factory.registerUsdc(1, address(0x1234));
    }

    function test_createPledgeDeploysConfiguredPledge() public {
        PledgeConfig memory cfg = _config();
        vm.recordLogs();
        TwofoldPledge p = _create(matcher, cfg, 0.01 ether);

        // pledge wiring
        assertEq(p.matcher(), matcher);
        assertEq(address(p.factory()), address(factory));
        assertEq(address(p.usdc()), address(usdc));
        assertEq(p.payoutCause(), cause);
        assertEq(p._CALLBACK_SENDER(), rc);
        assertEq(address(p._SERVICE_PROVIDER()), address(proxy));
        assertEq(keccak256(abi.encode(p.config())), keccak256(abi.encode(cfg)));
        assertEq(uint8(p.status()), uint8(Status.Active));

        // gas tank forwarded
        assertEq(address(p).balance, 0.01 ether);
        assertEq(address(factory).balance, 0);

        // registry
        assertTrue(factory.isMatcher(matcher));
        assertTrue(factory.isPledge(address(p)));
        assertEq(factory.pledgeCount(), 1);
        assertEq(factory.allPledges(0), address(p));
        for (uint256 i = 0; i < 3; i++) {
            assertEq(factory.pledgesPerCause(factory.causeKey(cfg.watch[i])), 1);
        }

        // PledgeCreated: indexed pledge + matcher, full config in data (what the RC decodes)
        Vm.Log[] memory logs = vm.getRecordedLogs();
        Vm.Log memory created = logs[logs.length - 1];
        assertEq(created.emitter, address(factory));
        assertEq(created.topics[0], PledgeCreated.selector);
        assertEq(address(uint160(uint256(created.topics[1]))), address(p));
        assertEq(address(uint160(uint256(created.topics[2]))), matcher);
        assertEq(keccak256(created.data), keccak256(abi.encode(cfg)));
    }

    function test_createPledgeWithoutTank() public {
        TwofoldPledge p = _create(matcher, _config(), 0);
        assertEq(address(p).balance, 0);
    }

    function test_causeKeyMatchesSpec() public view {
        WatchTarget memory t = WatchTarget(UNI_SEPOLIA, USDC_UNI, cause);
        assertEq(factory.causeKey(t), keccak256(abi.encode(UNI_SEPOLIA, USDC_UNI, cause)));
    }

    /// @dev End to end through the real registry: one pledge's payout is never matched by another (US-12).
    function test_pledgesOnTheSameCauseNeverMatchEachOther() public {
        address matcherB = makeAddr("matcherB");
        TwofoldPledge a = _create(matcher, _config(), 0);
        TwofoldPledge b = _create(matcherB, _config(), 0);
        usdc.mint(matcher, 100e6);
        vm.prank(matcher);
        usdc.approve(address(a), 100e6);
        usdc.mint(matcherB, 100e6);
        vm.prank(matcherB);
        usdc.approve(address(b), 100e6);

        // A's payout on Base Sepolia is a Transfer(matcher -> cause); delivered to B it must be skipped.
        bytes memory p = abi.encodeCall(
            TwofoldPledge.matchGift, (address(0), BASE_SEPOLIA, address(usdc), cause, matcher, 5e6, 0x99, 0)
        );
        vm.expectEmit(address(b));
        emit MatchSkipped(
            keccak256(abi.encode(BASE_SEPOLIA, uint256(0x99), uint256(0))),
            BASE_SEPOLIA,
            matcher,
            0x99,
            0,
            5e6,
            SkipReason.DonorExcluded
        );
        (bool ok,) = proxy.deliver(address(b), rc, p);
        assertTrue(ok);
        assertEq(usdc.balanceOf(cause), 0);

        // and a pledge contract as sender is excluded too
        p = abi.encodeCall(
            TwofoldPledge.matchGift, (address(0), BASE_SEPOLIA, address(usdc), cause, address(a), 5e6, 0x9a, 0)
        );
        proxy.deliver(address(b), rc, p);
        assertEq(usdc.balanceOf(cause), 0);
    }
}

/// @notice Every InvalidConfig code, UnknownToken, the per-cause limit and release.
contract TwofoldFactoryValidationTest is FactoryFixture {
    function _expectInvalid(PledgeConfig memory cfg, uint8 code) internal {
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.InvalidConfig.selector, code));
        factory.createPledge(cfg);
    }

    function test_code1PayoutCause() public {
        PledgeConfig memory cfg = _config();
        cfg.payoutCause = address(0);
        _expectInvalid(cfg, 1);
        cfg.payoutCause = matcher;
        _expectInvalid(cfg, 1);
    }

    function test_code2Ratio() public {
        PledgeConfig memory cfg = _config();
        cfg.ratioBps = 0;
        _expectInvalid(cfg, 2);
        cfg.ratioBps = 30_001;
        _expectInvalid(cfg, 2);
    }

    function test_code3PerGiftCap() public {
        PledgeConfig memory cfg = _config();
        cfg.perGiftCap = 0;
        _expectInvalid(cfg, 3);
    }

    function test_code4PeriodLength() public {
        PledgeConfig memory cfg = _config();
        cfg.periodLength = 0;
        _expectInvalid(cfg, 4);
    }

    function test_code5MinGift() public {
        PledgeConfig memory cfg = _config();
        cfg.minGift = 9_999;
        _expectInvalid(cfg, 5);
    }

    function test_code6WatchLength() public {
        PledgeConfig memory cfg = _config();
        cfg.watch = new WatchTarget[](0);
        _expectInvalid(cfg, 6);

        WatchTarget[] memory seven = new WatchTarget[](7);
        for (uint256 i = 0; i < 7; i++) {
            seven[i] = WatchTarget(ETH_SEPOLIA, USDC_ETH, cause);
        }
        cfg.watch = seven;
        _expectInvalid(cfg, 6);
    }

    function test_code6OneCausePerChain() public {
        PledgeConfig memory cfg = _config();
        cfg.watch[2] = WatchTarget(ETH_SEPOLIA, USDC_ETH, makeAddr("secondCause"));
        _expectInvalid(cfg, 6);
    }

    function test_code6BadCause() public {
        PledgeConfig memory cfg = _config();
        cfg.watch[0].cause = address(0);
        _expectInvalid(cfg, 6);
        cfg = _config();
        cfg.watch[1].cause = matcher;
        _expectInvalid(cfg, 6);
    }

    function test_code7EndTime() public {
        PledgeConfig memory cfg = _config();
        cfg.endTime = uint64(T0);
        _expectInvalid(cfg, 7);
        cfg.endTime = uint64(T0 + 1);
        _create(matcher, cfg, 0);
    }

    function test_code9Metadata() public {
        PledgeConfig memory cfg = _config();
        cfg.metadataURI = string(new bytes(513));
        _expectInvalid(cfg, 9);
    }

    function test_unknownTokenUnregisteredChain() public {
        PledgeConfig memory cfg = _config();
        cfg.watch[0] = WatchTarget(1, USDC_ETH, cause);
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.UnknownToken.selector, 1, USDC_ETH));
        factory.createPledge(cfg);
    }

    function test_unknownTokenFakeUsdc() public {
        address fake = makeAddr("fakeUSDC");
        PledgeConfig memory cfg = _config();
        cfg.watch[2] = WatchTarget(UNI_SEPOLIA, fake, cause);
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.UnknownToken.selector, UNI_SEPOLIA, fake));
        factory.createPledge(cfg);
    }

    function test_singleTargetPledgeIsValid() public {
        PledgeConfig memory cfg = _config();
        WatchTarget[] memory one = new WatchTarget[](1);
        one[0] = cfg.watch[2];
        cfg.watch = one;
        TwofoldPledge p = _create(matcher, cfg, 0);
        assertEq(p.config().watch.length, 1);
    }

    // ---- per-cause limit and release (ADR-015, ADR-019) ----------------------------------------------------

    function _fillCause() internal returns (TwofoldPledge first) {
        for (uint256 i = 0; i < factory.MAX_PLEDGES_PER_CAUSE(); i++) {
            TwofoldPledge p = _create(makeAddr(string(abi.encodePacked("m", i))), _config(), 0);
            if (i == 0) first = p;
        }
    }

    function test_tooManyPledgesForCause() public {
        _fillCause();
        bytes32 key = factory.causeKey(_config().watch[0]);
        assertEq(factory.pledgesPerCause(key), 8);
        vm.prank(matcher);
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.TooManyPledgesForCause.selector, key));
        factory.createPledge(_config());
    }

    function test_releaseFreesSlotsOfClosedPledge() public {
        TwofoldPledge first = _fillCause();
        vm.prank(first.matcher());
        first.close();
        factory.release(address(first));
        assertTrue(factory.released(address(first)));
        assertEq(factory.pledgesPerCause(factory.causeKey(_config().watch[1])), 7);
        _create(matcher, _config(), 0); // fits again
    }

    function test_releaseFreesSlotsOfExhaustedPledge() public {
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 1e6;
        TwofoldPledge p = _create(matcher, cfg, 0);
        usdc.mint(matcher, 1e6);
        vm.prank(matcher);
        usdc.approve(address(p), 1e6);
        proxy.deliver(
            address(p),
            rc,
            abi.encodeCall(
                TwofoldPledge.matchGift, (address(0), UNI_SEPOLIA, USDC_UNI, cause, makeAddr("d"), 1e6, 1, 0)
            )
        );
        assertEq(uint8(p.status()), uint8(Status.Exhausted));
        factory.release(address(p));
        assertEq(factory.pledgesPerCause(factory.causeKey(cfg.watch[0])), 0);
    }

    function test_releaseRejectsLiveUnknownOrRepeated() public {
        TwofoldPledge p = _create(matcher, _config(), 0);
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.NotReleasable.selector, address(p)));
        factory.release(address(p));

        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.NotReleasable.selector, address(0xdead)));
        factory.release(address(0xdead));

        vm.prank(matcher);
        p.pause();
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.NotReleasable.selector, address(p)));
        factory.release(address(p));

        vm.prank(matcher);
        p.close();
        factory.release(address(p));
        vm.expectRevert(abi.encodeWithSelector(TwofoldFactory.NotReleasable.selector, address(p)));
        factory.release(address(p));
    }

    function test_ownershipTransferIsTwoStep() public {
        address next = makeAddr("next");
        vm.prank(owner);
        factory.transferOwnership(next);
        assertEq(factory.owner(), owner);
        vm.prank(next);
        factory.acceptOwnership();
        assertEq(factory.owner(), next);
    }
}
