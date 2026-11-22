// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PledgeHarness} from "../mocks/PledgeHarness.sol";
import {PledgeFixture} from "../utils/PledgeFixture.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {ITwofoldRegistry} from "src/interfaces/ITwofoldRegistry.sol";
import {PledgeConfig, SkipReason} from "src/lib/TwofoldTypes.sol";

/// @notice Fuzzes the clip math against a reference model, through both previewMatch and a real matchGift.
contract ClipFuzz is PledgeFixture {
    function _reference(
        uint256 amount,
        uint256 ratio,
        uint256 perGift,
        uint256 periodCap,
        uint256 spent,
        uint256 totalCap,
        uint256 total
    ) internal pure returns (uint256 m) {
        m = amount * ratio / 10_000;
        if (m > perGift) m = perGift;
        if (periodCap > 0) m = min(m, periodCap > spent ? periodCap - spent : 0);
        if (totalCap > 0) m = min(m, totalCap > total ? totalCap - total : 0);
    }

    function min(uint256 a, uint256 b) internal pure returns (uint256) {
        return a < b ? a : b;
    }

    struct Case {
        uint256 amount;
        uint256 ratio;
        uint256 perGift;
        uint256 periodCap;
        uint256 totalCap;
        uint256 spent;
    }

    function testFuzz_clipMatchesReference(
        uint96 amount,
        uint16 ratio,
        uint64 perGift,
        uint64 periodCap,
        uint64 totalCap,
        uint64 alreadySpent
    ) public {
        Case memory k = Case({
            amount: amount,
            ratio: bound(ratio, 1, 30_000),
            perGift: bound(perGift, 1, 1e12),
            periodCap: periodCap,
            totalCap: totalCap,
            spent: totalCap > 0 ? bound(alreadySpent, 0, totalCap) : 0
        });
        _deployCase(k);
        uint256 want = _reference(k.amount, k.ratio, k.perGift, k.periodCap, 0, k.totalCap, k.spent);
        (uint256 preview, SkipReason why) = pledge.previewMatch(k.amount);
        if (k.amount < 1e4) {
            assertEq(preview, 0);
            assertEq(uint8(why), uint8(SkipReason.BelowMinGift));
            return;
        }
        assertEq(preview, want, "preview == reference");
        if (want == 0) return;

        uint256 before = usdc.balanceOf(causeBase);
        _giftUni(k.amount);
        uint256 paid = usdc.balanceOf(causeBase) - before;
        assertEq(paid, want, "matchGift pays the reference amount");
        assertLe(paid, k.perGift);
        assertLe(paid, (k.amount * k.ratio) / 10_000);
    }

    function _deployCase(Case memory k) internal {
        PledgeConfig memory cfg = _config();
        cfg.ratioBps = uint16(k.ratio);
        cfg.perGiftCap = k.perGift;
        cfg.periodCap = k.periodCap;
        cfg.periodLength = k.periodCap == 0 ? 0 : 30 days;
        cfg.totalCap = k.totalCap;
        cfg.minGift = 1e4;
        PledgeHarness hp = new PledgeHarness(
            IPayable(payable(address(proxy))),
            rc,
            matcher,
            ITwofoldRegistry(address(registry)),
            IERC20(address(usdc)),
            cfg
        );
        pledge = TwofoldPledge(payable(address(hp)));
        registry.setPledge(address(hp), true);
        hp.forceTotalSpent(k.spent);
        _fund(type(uint128).max, type(uint256).max);
    }

    /// Any amount, however large, clips to the per-gift cap without reverting.
    function testFuzz_hugeAmountsNeverRevert(uint256 amount) public {
        amount = bound(amount, 1e6, type(uint256).max);
        _fund(100e6, 100e6);
        assertTrue(_giftUni(amount));
        assertLe(usdc.balanceOf(causeBase), 5e6);
    }

    /// Period rolls land on whole periods from the start, however far apart the gifts are.
    function testFuzz_periodRollIsAligned(uint32 gap) public {
        _fund(100e6, 100e6);
        _giftUni(2e6);
        vm.warp(T0 + bound(gap, 0, 3650 days));
        _giftUni(2e6);
        assertEq((pledge.periodStart() - T0) % 30 days, 0);
        assertLe(pledge.periodStart(), block.timestamp);
        assertGt(pledge.periodStart() + 30 days, block.timestamp);
    }
}
