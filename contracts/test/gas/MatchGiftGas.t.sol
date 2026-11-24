// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PledgeFixture} from "../utils/PledgeFixture.sol";
import {console2} from "forge-std/console2.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {PledgeConfig} from "src/lib/TwofoldTypes.sol";

/// @notice Gas of one matchGift callback (as the proxy calls it) for the cheapest and most expensive paths (T-20).
contract MatchGiftGasTest is PledgeFixture {
    function _measure(uint256 amount, string memory label) internal returns (uint256 used) {
        bytes memory p = _payload(UNI_SEPOLIA, USDC_UNI, causeUni, donor, amount, nextTx++);
        // every real callback is a fresh transaction: start with cold accounts and storage, like on chain
        vm.cool(address(pledge));
        vm.cool(address(usdc));
        vm.cool(address(registry));
        uint256 before = gasleft();
        (bool ok,) = proxy.deliver(address(pledge), rc, p);
        used = before - gasleft();
        assertTrue(ok);
        console2.log(label, used);
    }

    function test_gasFirstMatch() public {
        _fund(100e6, 100e6);
        _measure(2e6, "matchGift, first match (cold counters)");
    }

    function test_gasWarmMatch() public {
        _fund(100e6, 100e6);
        _measure(2e6, "warm-up");
        _measure(2e6, "matchGift, later match (warm counters)");
    }

    function test_gasSkipCheap() public {
        _fund(100e6, 100e6);
        _measure(1, "matchGift, skip BelowMinGift");
    }

    /// Worst case: the pledge's FIRST match (counters 0 -> non-zero) after a funds skip (needsFunds set), in a new
    /// period (periodStart rewritten), exhausting the total cap (status + Exhausted). Skips leave the counters at 0.
    function test_gasWorstCase() public {
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 5e6;
        pledge = _deploy(cfg);
        _fund(100e6, 1e6);
        _measure(5e6, "setup: skip InsufficientAllowance (sets needsFunds, counters stay 0)");
        vm.warp(T0 + 31 days);
        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
        uint256 worst = _measure(5e6, "matchGift, WORST: first match + needsFunds cleared + period roll + exhaust");
        assertEq(uint8(pledge.status()), 2);
        assertEq(pledge.matchCount(), 1);
        assertLt(worst, 250_000);
        // with ~30k of transaction + proxy overhead (live first match: 239k tx vs 209k here), 1.5x the worst
        // transaction still fits the 480k callback gas limit set in TwofoldReactive
        assertLe(((worst + 30_000) * 3) / 2, 480_000);
    }

    /// v2 worst case (ADR-022/023): the same as above, but the gift is an OWED gift being paid late (owedUntil and
    /// owedCount cleared) under a per-donor cap (the donor's first match writes two new slots), plus the tank check.
    function test_gasWorstCaseV2() public {
        PledgeConfig memory cfg = _config();
        cfg.totalCap = 5e6;
        cfg.perDonorCap = 10e6;
        pledge = _deploy(cfg);
        _fund(100e6, 1e6);
        vm.txGasPrice(1 gwei);
        uint256 txHash = nextTx;
        bytes memory p = _payload(UNI_SEPOLIA, USDC_UNI, causeUni, donor, 5e6, txHash);
        (bool ok,) = proxy.deliver(address(pledge), rc, p); // owed: InsufficientAllowance
        assertTrue(ok);
        assertEq(pledge.owedCount(), 1);
        vm.warp(T0 + 13 days);
        vm.prank(matcher);
        usdc.approve(address(pledge), 100e6);
        vm.cool(address(pledge));
        vm.cool(address(usdc));
        vm.cool(address(registry));
        uint256 before = gasleft();
        (ok,) = proxy.deliver(address(pledge), rc, p);
        uint256 worst = before - gasleft();
        assertTrue(ok);
        console2.log("matchGift, v2 WORST: owed paid late + per-donor first + needsFunds cleared + exhaust", worst);
        assertEq(pledge.owedCount(), 0);
        assertEq(uint8(pledge.status()), 2);
        assertLe(((worst + 30_000) * 3) / 2, 480_000, "1.5x the worst still fits the 480k callback gas limit");
    }
}
