// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockSystem} from "../mocks/MockSystem.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {Test} from "forge-std/Test.sol";
import {TwofoldReactive} from "src/TwofoldReactive.sol";
import {ITwofoldEvents, PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Shared setup for reactive-contract tests: MockSystem etched at 0x8888…8888, an RC with its factory set,
///         and helpers that build the exact LogRecords Reactive would deliver.
abstract contract ReactiveFixture is Test, ITwofoldEvents {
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
    uint256 internal constant T0 = 1_800_000_000;

    MockSystem internal sys;
    TwofoldReactive internal rc;
    address internal owner = makeAddr("rcOwner");
    address internal factory = makeAddr("factory");
    address internal matcher = makeAddr("matcher");
    address internal pledge = makeAddr("pledge");
    address internal donor = makeAddr("donor");
    address internal causeEth = makeAddr("causeEth");
    address internal causeBase = makeAddr("causeBase");
    address internal causeUni = makeAddr("causeUni");
    uint256 internal nextTx = 0x7000;

    function setUp() public virtual {
        vm.warp(T0);
        vm.etch(SYSTEM, address(new MockSystem()).code);
        sys = MockSystem(payable(SYSTEM));
        vm.prank(owner);
        rc = new TwofoldReactive(BASE_SEPOLIA, USDC_BASE);
        vm.prank(owner);
        rc.setFactory(factory);
    }

    function _config() internal view returns (PledgeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(ETH_SEPOLIA, USDC_ETH, causeEth);
        w[1] = WatchTarget(BASE_SEPOLIA, USDC_BASE, causeBase);
        w[2] = WatchTarget(UNI_SEPOLIA, USDC_UNI, causeUni);
        cfg = PledgeConfig({
            payoutCause: causeBase,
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
            metadataURI: "{}"
        });
    }

    function _log(
        uint256 chainId,
        address emitter,
        uint256 t0,
        uint256 t1,
        uint256 t2,
        uint256 t3,
        uint256 opCode,
        bytes memory data
    ) internal returns (IReactive.LogRecord memory l) {
        l = IReactive.LogRecord({
            chainId: chainId,
            contractAddress: emitter,
            topic0: t0,
            topic1: t1,
            topic2: t2,
            topic3: t3,
            data: data,
            blockNumber: 100,
            opCode: opCode,
            blockHash: 0xb10c,
            txHash: nextTx++,
            logIndex: 3
        });
    }

    function _react(IReactive.LogRecord memory l) internal {
        vm.prank(SYSTEM);
        rc.react(l);
    }

    function _created(address p, address m, PledgeConfig memory cfg) internal returns (IReactive.LogRecord memory) {
        return _log(
            BASE_SEPOLIA,
            factory,
            uint256(PledgeCreated.selector),
            uint256(uint160(p)),
            uint256(uint160(m)),
            0,
            3,
            abi.encode(cfg)
        );
    }

    function _createPledge(address p, address m, PledgeConfig memory cfg) internal {
        _react(_created(p, m, cfg));
    }

    function _transfer(uint256 chainId, address token, address from, address to, uint256 amount)
        internal
        returns (IReactive.LogRecord memory)
    {
        return _log(chainId, token, TRANSFER, uint256(uint160(from)), uint256(uint160(to)), 0, 3, abi.encode(amount));
    }

    function _assertSub(
        MockSystem.Sub memory s,
        uint256 chainId,
        address c,
        uint256 t0,
        uint256 t1,
        uint256 t2,
        uint256 t3
    ) internal view {
        assertEq(s.caller, address(rc), "caller");
        assertEq(s.chainId, chainId, "chainId");
        assertEq(s.contractAddress, c, "contract");
        assertEq(s.topic0, t0, "topic0");
        assertEq(s.topic1, t1, "topic1");
        assertEq(s.topic2, t2, "topic2");
        assertEq(s.topic3, t3, "topic3");
    }

    function _causeKey(uint256 chainId, address token, address cause) internal pure returns (bytes32) {
        return keccak256(abi.encode(chainId, token, cause));
    }
}
