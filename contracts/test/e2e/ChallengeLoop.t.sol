// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "../mocks/MockProxy.sol";
import {MockSystem} from "../mocks/MockSystem.sol";
import {MockUSDC} from "../mocks/MockUSDC.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {Test, Vm} from "forge-std/Test.sol";
import {console2} from "forge-std/console2.sol";
import {TwofoldChallenge} from "src/TwofoldChallenge.sol";
import {TwofoldChallengeFactory} from "src/TwofoldChallengeFactory.sol";
import {TwofoldChallengeReactive} from "src/TwofoldChallengeReactive.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";
import {ChallengeConfig, ChallengeStatus, ITwofoldEvents, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Challenge grant end to end: real factories, challenge and challenge RC in one EVM; logs are routed only to
///         the RC's active subscriptions; callbacks are delivered through the proxy with the RC injected (ADR-024).
contract ChallengeLoopTest is Test, ITwofoldEvents {
    address internal constant SYSTEM = 0x8888888888888888888888888888888888888888;
    uint256 internal constant IGNORE = 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;
    uint256 internal constant ETH_SEPOLIA = 11155111;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;
    address internal constant USDC_ETH = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address internal constant USDC_UNI = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
    uint256 internal constant T0 = 1_800_000_000;

    MockSystem internal sys;
    MockProxy internal proxy;
    MockUSDC internal usdc;
    TwofoldFactory internal pledgeFactory;
    TwofoldChallengeFactory internal factory;
    TwofoldChallengeReactive internal crc;
    TwofoldChallenge internal challenge;
    address internal owner = makeAddr("owner");
    address internal sponsor = makeAddr("sponsor");
    address internal donor = makeAddr("donor");
    address internal cause = makeAddr("Harbor Seed Collective (testnet)");
    uint256 internal fakeTx = 0xC0000;
    uint256 internal delivered;

    function setUp() public {
        vm.warp(T0);
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        proxy = new MockProxy();
        usdc = new MockUSDC();
        vm.startPrank(owner);
        crc = new TwofoldChallengeReactive(BASE_SEPOLIA, address(usdc));
        pledgeFactory =
            new TwofoldFactory(IPayable(payable(address(proxy))), makeAddr("mainRc"), IERC20(address(usdc)), owner);
        pledgeFactory.registerUsdc(ETH_SEPOLIA, USDC_ETH);
        pledgeFactory.registerUsdc(BASE_SEPOLIA, address(usdc));
        pledgeFactory.registerUsdc(UNI_SEPOLIA, USDC_UNI);
        factory = new TwofoldChallengeFactory(
            IPayable(payable(address(proxy))), address(crc), IERC20(address(usdc)), pledgeFactory
        );
        pledgeFactory.setChallengeFactory(address(factory));
        crc.setFactories(address(factory), address(pledgeFactory));
        vm.stopPrank();

        vm.deal(sponsor, 1 ether);
        usdc.mint(sponsor, 500e6);
        usdc.mint(donor, 500e6);
        ChallengeConfig memory cfg = _config();
        vm.recordLogs();
        vm.prank(sponsor);
        challenge = TwofoldChallenge(payable(factory.createChallenge{value: 0.01 ether}(cfg)));
        _feed(BASE_SEPOLIA, vm.getRecordedLogs());
        _sponsorDoes(address(usdc), abi.encodeCall(usdc.approve, (address(challenge), 100e6)));
    }

    function _config() internal view returns (ChallengeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(ETH_SEPOLIA, USDC_ETH, cause);
        w[1] = WatchTarget(BASE_SEPOLIA, address(usdc), cause);
        w[2] = WatchTarget(UNI_SEPOLIA, USDC_UNI, cause);
        cfg = ChallengeConfig({
            payoutCause: cause,
            goal: 50e6,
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

    // ---- simulator -------------------------------------------------------------------------------------------------

    function _feed(uint256 chainId, Vm.Log[] memory logs) internal {
        for (uint256 i = 0; i < logs.length; i++) {
            IReactive.LogRecord memory r = _record(chainId, logs[i].emitter, logs[i].topics, logs[i].data, i);
            if (!_routed(r)) continue;
            vm.prank(SYSTEM);
            crc.react(r);
        }
    }

    function _record(uint256 chainId, address emitter, bytes32[] memory topics, bytes memory data, uint256 logIndex)
        internal
        returns (IReactive.LogRecord memory r)
    {
        uint256[4] memory t;
        for (uint256 j = 0; j < topics.length; j++) {
            t[j] = uint256(topics[j]);
        }
        r = IReactive.LogRecord({
            chainId: chainId,
            contractAddress: emitter,
            topic0: t[0],
            topic1: t[1],
            topic2: t[2],
            topic3: t[3],
            data: data,
            blockNumber: block.number,
            opCode: topics.length,
            blockHash: 0,
            txHash: fakeTx++,
            logIndex: logIndex
        });
    }

    function _routed(IReactive.LogRecord memory r) internal view returns (bool) {
        for (uint256 i = 0; i < sys.subCount(); i++) {
            MockSystem.Sub memory s = sys.subAt(i);
            if (s.caller != address(crc)) continue;
            bool hit = (s.chainId == 0 || s.chainId == r.chainId) && s.contractAddress == r.contractAddress
                && (s.topic0 == IGNORE || s.topic0 == r.topic0) && (s.topic1 == IGNORE || s.topic1 == r.topic1)
                && (s.topic2 == IGNORE || s.topic2 == r.topic2) && (s.topic3 == IGNORE || s.topic3 == r.topic3);
            if (hit && _active(s)) return true;
        }
        return false;
    }

    function _active(MockSystem.Sub memory s) internal view returns (bool) {
        bytes32 h = keccak256(abi.encode(s));
        int256 c;
        for (uint256 i = 0; i < sys.subCount(); i++) {
            if (keccak256(abi.encode(sys.subAt(i))) == h) c++;
        }
        for (uint256 i = 0; i < sys.unsubCount(); i++) {
            if (keccak256(abi.encode(sys.unsubAt(i))) == h) c--;
        }
        return c > 0;
    }

    function _run() internal {
        vm.recordLogs();
        for (; delivered < sys.callbackCount(); delivered++) {
            MockSystem.Callback memory cb = sys.callbackAt(delivered);
            (bool ok,) = proxy.deliver(cb.config.recipient, address(crc), cb.config.payload);
            assertTrue(ok, "callback reverted");
        }
        _feed(BASE_SEPOLIA, vm.getRecordedLogs());
    }

    function _sponsorDoes(address target, bytes memory call) internal {
        vm.recordLogs();
        vm.prank(sponsor);
        (bool ok,) = target.call(call);
        assertTrue(ok);
        _feed(BASE_SEPOLIA, vm.getRecordedLogs());
    }

    function _remoteGift(uint256 chainId, address token, address from, uint256 amount) internal {
        bytes32[] memory topics = new bytes32[](3);
        topics[0] = bytes32(crc.TRANSFER_TOPIC());
        topics[1] = bytes32(uint256(uint160(from)));
        topics[2] = bytes32(uint256(uint160(cause)));
        IReactive.LogRecord memory r = _record(chainId, token, topics, abi.encode(amount), 0);
        if (!_routed(r)) return;
        vm.prank(SYSTEM);
        crc.react(r);
    }

    function _baseGift(address from, uint256 amount) internal {
        vm.recordLogs();
        vm.prank(from);
        usdc.transfer(cause, amount);
        _feed(BASE_SEPOLIA, vm.getRecordedLogs());
    }

    function _tick() internal {
        bytes32[] memory topics = new bytes32[](2);
        topics[0] = bytes32(crc.CRON_TOPIC());
        topics[1] = bytes32(block.number);
        IReactive.LogRecord memory r = _record(block.chainid, crc.CRON_EMITTER(), topics, "", 0);
        if (!_routed(r)) return;
        vm.prank(SYSTEM);
        crc.react(r);
    }

    // ---- scenarios -------------------------------------------------------------------------------------------------

    function test_donorsOnThreeChainsUnlockTheGrant() public {
        _remoteGift(ETH_SEPOLIA, USDC_ETH, donor, 20e6);
        _remoteGift(UNI_SEPOLIA, USDC_UNI, makeAddr("d2"), 15e6);
        _baseGift(donor, 15e6);
        _run();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Unlocked));
        assertEq(usdc.balanceOf(cause), 15e6 + 100e6, "the Base gift plus the grant");
        assertEq(crc.activeCount(), 0, "retired: subscriptions and the cron heartbeat dropped");
        console2.log("raised across 3 chains", challenge.raisedAtUnlock());
    }

    function test_theGrantPayoutIsNotCountedAsAGift() public {
        _remoteGift(UNI_SEPOLIA, USDC_UNI, donor, 49e6);
        _baseGift(donor, 1e6);
        _run(); // the grant (sponsor -> cause on Base) is fed back too
        assertEq(usdc.balanceOf(cause), 101e6);
        assertEq(crc.getMirror(address(challenge)).raised, 50e6);
    }

    function test_shortSponsorIsRetriedByTheCronHeartbeat() public {
        _sponsorDoes(address(usdc), abi.encodeCall(usdc.transfer, (makeAddr("savings"), 500e6)));
        _remoteGift(UNI_SEPOLIA, USDC_UNI, donor, 60e6);
        _run();
        assertTrue(crc.getMirror(address(challenge)).owed);
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Active));

        vm.prank(makeAddr("savings"));
        usdc.transfer(sponsor, 100e6); // no event the RC watches: the heartbeat finds it
        vm.warp(block.timestamp + 3 hours);
        _tick();
        _run();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Unlocked));
        assertEq(usdc.balanceOf(cause), 100e6);
    }

    function test_missedDeadlineExpiresOnATickAndRefundsTheTank() public {
        _remoteGift(UNI_SEPOLIA, USDC_UNI, donor, 10e6);
        vm.warp(T0 + 7 days + 2 hours);
        uint256 before = sponsor.balance;
        _tick();
        _run();
        assertEq(uint8(challenge.status()), uint8(ChallengeStatus.Expired));
        assertEq(sponsor.balance - before, 0.01 ether);
        assertEq(usdc.balanceOf(cause), 0);
        assertEq(crc.activeCount(), 0);
    }
}
