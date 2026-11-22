// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "../mocks/MockProxy.sol";
import {MockSystem} from "../mocks/MockSystem.sol";
import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {AbstractPayer} from "@reactive/src/base/AbstractPayer.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {Test} from "forge-std/Test.sol";
import {HelloCallback, HelloCallbackFactory} from "src/spike/HelloCallback.sol";
import {HelloReactive} from "src/spike/HelloReactive.sol";
import {PingEmitter} from "src/spike/PingEmitter.sol";

contract HelloLoopTest is Test {
    address constant SYSTEM = 0x8888888888888888888888888888888888888888;
    uint256 constant IGNORE = 0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;
    uint256 constant BASE_SEPOLIA = 84532;

    MockSystem sys;
    MockProxy proxy;
    PingEmitter emitter;
    HelloReactive rc;
    HelloCallbackFactory factory;
    HelloCallback cb;
    address owner = makeAddr("owner");

    event Pong(address indexed rvm, uint256 value, uint256 opCode, uint256 originTxHash, uint256 originLogIndex);

    function setUp() public {
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        proxy = new MockProxy();
        emitter = new PingEmitter();
        vm.prank(owner);
        rc = new HelloReactive(BASE_SEPOLIA, BASE_SEPOLIA);
        factory = new HelloCallbackFactory();
        cb = factory.deploy{value: 1 ether}(IPayable(payable(address(proxy))), address(rc));
    }

    function _pingLog(uint256 value) internal view returns (IReactive.LogRecord memory log_) {
        log_ = IReactive.LogRecord({
            chainId: BASE_SEPOLIA,
            contractAddress: address(emitter),
            topic0: uint256(PingEmitter.Ping.selector),
            topic1: 0,
            topic2: 0,
            topic3: 0,
            data: abi.encode(value),
            blockNumber: 123,
            opCode: 1,
            blockHash: 0xb10c,
            txHash: 0x7a5,
            logIndex: 4
        });
    }

    function _target() internal {
        vm.prank(owner);
        rc.setTarget(address(emitter), address(cb));
    }

    // ---- factory-deployed callback (ADR-003) -------------------------------------------------

    function test_factoryDeployedCallbackIsConfigured() public view {
        assertEq(cb._CALLBACK_SENDER(), address(rc));
        assertEq(address(cb._SERVICE_PROVIDER()), address(proxy));
        assertEq(address(cb).balance, 1 ether);
    }

    // ---- subscriptions ------------------------------------------------------------------------

    function test_setTargetSubscribesExactTuple() public {
        _target();
        assertEq(sys.subCount(), 1);
        MockSystem.Sub memory s = sys.subAt(0);
        assertEq(s.caller, address(rc));
        assertEq(s.chainId, BASE_SEPOLIA);
        assertEq(s.contractAddress, address(emitter));
        assertEq(s.topic0, uint256(keccak256("Ping(uint256)")));
        assertEq(s.topic1, IGNORE);
        assertEq(s.topic2, IGNORE);
        assertEq(s.topic3, IGNORE);
    }

    function test_setTargetOnlyOwner() public {
        vm.expectRevert(HelloReactive.NotOwner.selector);
        rc.setTarget(address(emitter), address(cb));
    }

    function test_setTargetRejectsZero() public {
        vm.prank(owner);
        vm.expectRevert(HelloReactive.ZeroAddress.selector);
        rc.setTarget(address(0), address(cb));
    }

    function test_clearTargetRepeatsTuple() public {
        _target();
        vm.prank(owner);
        rc.clearTarget();
        assertEq(sys.unsubCount(), 1);
        assertEq(abi.encode(sys.unsubAt(0)), abi.encode(sys.subAt(0)));
        assertEq(rc.emitter(), address(0));
    }

    function test_retargetUnsubscribesOldTuple() public {
        _target();
        PingEmitter other = new PingEmitter();
        vm.prank(owner);
        rc.setTarget(address(other), address(cb));
        assertEq(sys.unsubCount(), 1);
        assertEq(abi.encode(sys.unsubAt(0)), abi.encode(sys.subAt(0)));
        assertEq(sys.subAt(1).contractAddress, address(other));
    }

    // ---- react ----------------------------------------------------------------------------------

    function test_reactOnlySystem() public {
        _target();
        vm.expectRevert(abi.encodeWithSelector(AbstractPayer.NotAuthorized.selector, address(this), SYSTEM));
        rc.react(_pingLog(1));
    }

    function test_reactIgnoresUnrelatedLogs() public {
        _target();
        IReactive.LogRecord memory l = _pingLog(1);
        l.contractAddress = address(0xdead);
        vm.prank(SYSTEM);
        rc.react(l);

        l = _pingLog(1);
        l.topic0 = 1;
        vm.prank(SYSTEM);
        rc.react(l);

        l = _pingLog(1);
        l.chainId = 1;
        vm.prank(SYSTEM);
        rc.react(l);

        l = _pingLog(1);
        l.data = "";
        vm.prank(SYSTEM);
        rc.react(l);

        assertEq(sys.callbackCount(), 0);
        assertEq(rc.pings(), 0);
    }

    function test_fullLoopThroughMockProxy() public {
        _target();
        vm.prank(SYSTEM);
        rc.react(_pingLog(42));
        assertEq(rc.pings(), 1);
        assertEq(sys.callbackCount(), 2);

        MockSystem.Callback memory probeCb = sys.callbackAt(0);
        MockSystem.Callback memory pongCb = sys.callbackAt(1);
        assertEq(pongCb.caller, address(rc));
        assertEq(pongCb.config.chainId, BASE_SEPOLIA);
        assertEq(pongCb.config.recipient, address(cb));
        assertEq(pongCb.config.gasLimit, rc.CALLBACK_GAS_LIMIT());
        assertGe(pongCb.config.gasLimit, 100_000);

        // first argument is address(0) before injection
        bytes memory p = pongCb.config.payload;
        assertEq(bytes4(p), HelloCallback.pong.selector);
        (address placeholder,,,,) = abi.decode(_args(p), (address, uint256, uint256, uint256, uint256));
        assertEq(placeholder, address(0));

        (bool ok,) = proxy.deliver(address(cb), address(rc), probeCb.config.payload);
        assertTrue(ok);
        assertEq(cb.lastInjected(), address(rc));

        vm.expectEmit(address(cb));
        emit Pong(address(rc), 42, 1, 0x7a5, 4);
        (ok,) = proxy.deliver(address(cb), address(rc), p);
        assertTrue(ok);
        assertEq(cb.pongs(), 1);
        assertEq(cb.lastValue(), 42);
    }

    // ---- callback auth ------------------------------------------------------------------------

    function test_pongRejectsWrongInjectedAddress() public {
        bytes memory p = abi.encodeCall(HelloCallback.pong, (address(0), 1, 1, 1, 1));
        (bool ok, bytes memory ret) = proxy.deliver(address(cb), address(0xbeef), p);
        assertFalse(ok);
        assertEq(
            ret, abi.encodeWithSelector(AbstractCallback.CallbackNotAuthorized.selector, address(0xbeef), address(rc))
        );
        assertEq(cb.pongs(), 0);
    }

    function test_pongRejectsDirectCall() public {
        vm.expectRevert(abi.encodeWithSelector(AbstractPayer.NotAuthorized.selector, address(this), address(proxy)));
        cb.pong(address(rc), 1, 1, 1, 1);
    }

    function test_probeRecordsForeignInjection() public {
        (bool ok,) = proxy.deliver(address(cb), address(0xbeef), abi.encodeCall(HelloCallback.probe, (address(0))));
        assertTrue(ok);
        assertEq(cb.lastInjected(), address(0xbeef));
    }

    // ---- billing (ADR-012) ----------------------------------------------------------------------

    function test_payDrawsFromEthBalance() public {
        proxy.charge(address(cb), 0.1 ether);
        assertEq(address(cb).balance, 0.9 ether);
        assertEq(address(proxy).balance, 0.1 ether);
    }

    function test_payRevertsWhenTankTooLow() public {
        vm.expectRevert(abi.encodeWithSelector(AbstractPayer.InsufficientFunds.selector, 2 ether, 1 ether));
        proxy.charge(address(cb), 2 ether);
    }

    function test_payOnlyProxy() public {
        vm.expectRevert(abi.encodeWithSelector(AbstractPayer.NotAuthorized.selector, address(this), address(proxy)));
        cb.pay(1);
    }

    function test_coverDebtPaysProxy() public {
        proxy.setDebt(address(cb), 0.25 ether);
        cb.coverDebt();
        assertEq(proxy.debt(address(cb)), 0);
        assertEq(address(proxy).balance, 0.25 ether);
    }

    function test_reactiveCoverDebtPaysSystem() public {
        vm.deal(address(rc), 1 ether);
        sys.setDebt(address(rc), 0.5 ether);
        rc.coverDebt();
        assertEq(sys.debt(address(rc)), 0);
        assertEq(address(rc).balance, 0.5 ether);
    }

    function _args(bytes memory payload) internal pure returns (bytes memory out) {
        out = new bytes(payload.length - 4);
        for (uint256 i = 0; i < out.length; i++) {
            out[i] = payload[i + 4];
        }
    }
}
