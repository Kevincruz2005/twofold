// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "../mocks/MockProxy.sol";
import {MockSystem} from "../mocks/MockSystem.sol";
import {MockUSDC} from "../mocks/MockUSDC.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {Test, Vm} from "forge-std/Test.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {TwofoldReactive} from "src/TwofoldReactive.sol";
import {ITwofoldEvents, PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Factory + pledge + RC in one EVM. Logs come from real calls and are turned into the LogRecords Reactive
///         would deliver; callbacks recorded by MockSystem are delivered by MockProxy with the RC address injected.
abstract contract LoopFixture is Test, ITwofoldEvents {
    address internal constant SYSTEM = 0x8888888888888888888888888888888888888888;
    uint256 internal constant ETH_SEPOLIA = 11155111;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;
    address internal constant USDC_ETH = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address internal constant USDC_UNI = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
    uint256 internal constant T0 = 1_800_000_000;

    MockSystem internal sys;
    MockProxy internal proxy;
    MockUSDC internal usdc;
    TwofoldReactive internal rc;
    TwofoldFactory internal factory;
    TwofoldPledge internal pledge;

    address internal owner = makeAddr("owner");
    address internal matcher = makeAddr("matcher");
    address internal donor = makeAddr("donor");
    address internal cause = makeAddr("Open Lantern Fund (testnet)");
    uint256 internal fakeTx = 0x51000;
    uint256 internal delivered; // callbacks already delivered

    function setUp() public virtual {
        vm.warp(T0);
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        proxy = new MockProxy();
        usdc = new MockUSDC();

        vm.startPrank(owner);
        rc = new TwofoldReactive(BASE_SEPOLIA, address(usdc));
        factory = new TwofoldFactory(IPayable(payable(address(proxy))), address(rc), IERC20(address(usdc)), owner);
        factory.registerUsdc(ETH_SEPOLIA, USDC_ETH);
        factory.registerUsdc(BASE_SEPOLIA, address(usdc));
        factory.registerUsdc(UNI_SEPOLIA, USDC_UNI);
        rc.setFactory(address(factory));
        vm.stopPrank();

        vm.deal(matcher, 1 ether);
        usdc.mint(matcher, 100e6);
        usdc.mint(donor, 100e6);
        pledge = _createPledge(_config());
        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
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
            watch: w,
            metadataURI: '{"name":"Open Lantern Fund (testnet)"}'
        });
    }

    /// @dev Creates a pledge through the factory and feeds its PledgeCreated log to the RC.
    function _createPledge(PledgeConfig memory cfg) internal returns (TwofoldPledge p) {
        vm.recordLogs();
        vm.prank(matcher);
        p = TwofoldPledge(payable(factory.createPledge{value: 0.01 ether}(cfg)));
        _feed(BASE_SEPOLIA, vm.getRecordedLogs());
    }

    /// @dev Converts recorded logs to LogRecords (opCode = topic count) and delivers each to the RC.
    function _feed(uint256 chainId, Vm.Log[] memory logs) internal {
        for (uint256 i = 0; i < logs.length; i++) {
            vm.prank(SYSTEM);
            rc.react(_record(chainId, logs[i], i));
        }
    }

    function _record(uint256 chainId, Vm.Log memory l, uint256 logIndex)
        internal
        returns (IReactive.LogRecord memory r)
    {
        uint256[4] memory t;
        for (uint256 j = 0; j < l.topics.length; j++) {
            t[j] = uint256(l.topics[j]);
        }
        r = IReactive.LogRecord({
            chainId: chainId,
            contractAddress: l.emitter,
            topic0: t[0],
            topic1: t[1],
            topic2: t[2],
            topic3: t[3],
            data: l.data,
            blockNumber: block.number,
            opCode: l.topics.length,
            blockHash: 0,
            txHash: fakeTx++,
            logIndex: logIndex
        });
    }

    /// @dev A gift on a chain other than Base Sepolia, as a hand-built Transfer record.
    function _remoteGift(uint256 chainId, address token, uint256 amount)
        internal
        returns (IReactive.LogRecord memory r)
    {
        r = IReactive.LogRecord({
            chainId: chainId,
            contractAddress: token,
            topic0: rc.TRANSFER_TOPIC(),
            topic1: uint256(uint160(donor)),
            topic2: uint256(uint160(cause)),
            topic3: 0,
            data: abi.encode(amount),
            blockNumber: 1,
            opCode: 3,
            blockHash: 0,
            txHash: fakeTx++,
            logIndex: 0
        });
        vm.prank(SYSTEM);
        rc.react(r);
    }

    /// @dev A real Base Sepolia gift: donor transfers mock USDC to the cause; its log goes to the RC.
    function _baseGift(uint256 amount) internal {
        vm.recordLogs();
        vm.prank(donor);
        usdc.transfer(cause, amount);
        _feed(BASE_SEPOLIA, vm.getRecordedLogs());
    }

    /// @dev Delivers every callback not yet delivered; returns the logs they emitted (payout Transfer, Matched, …).
    function _deliverAll() internal returns (Vm.Log[] memory logs) {
        vm.recordLogs();
        for (; delivered < sys.callbackCount(); delivered++) {
            MockSystem.Callback memory cb = sys.callbackAt(delivered);
            assertEq(cb.config.chainId, BASE_SEPOLIA);
            (bool ok,) = proxy.deliver(cb.config.recipient, address(rc), cb.config.payload);
            assertTrue(ok, "callback reverted");
        }
        logs = vm.getRecordedLogs();
    }
}

/// @notice T-07: subscriptions from a real PledgeCreated, gift → callback → Matched, payload round trip.
contract LocalLoopTest is LoopFixture {
    function test_realPledgeCreatedIsMirrored() public view {
        assertTrue(rc.isPledge(address(pledge)));
        assertTrue(rc.isMatcher(matcher));
        assertEq(rc.getMirror(address(pledge)).perGiftCap, 5e6);
        assertEq(rc.pledgesByCause(factory.causeKey(_config().watch[2]))[0], address(pledge));
        assertEq(sys.subCount(), 6); // factory + 3 causes + feedback + approval
    }

    function test_unichainGiftIsMatchedOnBase() public {
        _remoteGift(UNI_SEPOLIA, USDC_UNI, 3e6);
        assertEq(sys.callbackCount(), 1);
        _deliverAll();
        assertEq(usdc.balanceOf(cause), 3e6);
        assertEq(pledge.totalSpent(), 3e6);
    }

    function test_baseGiftIsMatchedAndItsPayoutIsNotRematched() public {
        _baseGift(4e6);
        assertEq(sys.callbackCount(), 1);
        Vm.Log[] memory logs = _deliverAll();
        assertEq(usdc.balanceOf(cause), 8e6); // gift + match

        // The match payout is Transfer(matcher -> cause) on Base Sepolia, a watched cause: feed it back.
        _feed(BASE_SEPOLIA, logs);
        assertEq(sys.callbackCount(), 1, "payout must not trigger another match");
    }

    function test_payloadDecodesIntoMatchGiftArguments() public {
        IReactive.LogRecord memory r = _remoteGift(ETH_SEPOLIA, USDC_ETH, 2e6);
        bytes memory p = sys.callbackAt(0).config.payload;
        assertEq(bytes4(p), TwofoldPledge.matchGift.selector);
        bytes memory args = new bytes(p.length - 4);
        for (uint256 i = 0; i < args.length; i++) {
            args[i] = p[i + 4];
        }
        (
            address rvm,
            uint256 chainId,
            address token,
            address to,
            address from,
            uint256 amount,
            uint256 txHash,
            uint256 logIndex
        ) = abi.decode(args, (address, uint256, address, address, address, uint256, uint256, uint256));
        assertEq(rvm, address(0));
        assertEq(chainId, ETH_SEPOLIA);
        assertEq(token, USDC_ETH);
        assertEq(to, cause);
        assertEq(from, donor);
        assertEq(amount, 2e6);
        assertEq(txHash, r.txHash);
        assertEq(logIndex, r.logIndex);
    }

    function test_matchedKeyEqualsForwardedKey() public {
        vm.recordLogs();
        _remoteGift(UNI_SEPOLIA, USDC_UNI, 2e6);
        Vm.Log[] memory rcLogs = vm.getRecordedLogs();
        bytes32 forwardedKey;
        for (uint256 i = 0; i < rcLogs.length; i++) {
            if (rcLogs[i].topics[0] == GiftForwarded.selector) forwardedKey = rcLogs[i].topics[2];
        }
        Vm.Log[] memory logs = _deliverAll();
        bytes32 matchedKey;
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics[0] == Matched.selector) matchedKey = logs[i].topics[1];
        }
        assertTrue(forwardedKey != bytes32(0));
        assertEq(matchedKey, forwardedKey);
    }
}
