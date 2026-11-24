// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "../mocks/MockProxy.sol";
import {MockRegistry} from "../mocks/MockRegistry.sol";
import {MockUSDC} from "../mocks/MockUSDC.sol";
import {PledgeHandler} from "./PledgeHandler.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {Test, console2} from "forge-std/Test.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {ITwofoldRegistry} from "src/interfaces/ITwofoldRegistry.sol";
import {PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice A pledge with demo-like rules and a handler that drives it.
abstract contract PledgeSetup is StdInvariant, Test {
    PledgeHandler internal h;
    TwofoldPledge internal pledge;
    MockUSDC internal usdc;
    address internal payoutCause = address(0xC0FFEE);
    address internal immutablePayout;

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        MockProxy proxy = new MockProxy();
        MockRegistry registry = new MockRegistry();
        usdc = new MockUSDC();
        address matcher = address(0xA11CE);
        address rc = address(0x7C);

        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(11155111, address(0x1111), address(0xC1));
        w[1] = WatchTarget(84532, address(usdc), payoutCause);
        w[2] = WatchTarget(1301, address(0x3333), address(0xC3));
        PledgeConfig memory cfg = PledgeConfig({
            payoutCause: payoutCause,
            ratioBps: 10_000,
            perGiftCap: 5e6,
            periodCap: 100e6,
            periodLength: 30 days,
            totalCap: 400e6,
            endTime: 0,
            minGift: 1e6,
            circleOnly: false,
            perDonorCap: 0,
            watch: w,
            metadataURI: "{}"
        });
        pledge = new TwofoldPledge{value: 1 ether}(
            IPayable(payable(address(proxy))),
            rc,
            matcher,
            ITwofoldRegistry(address(registry)),
            IERC20(address(usdc)),
            cfg
        );
        registry.setMatcher(matcher, true);
        registry.setPledge(address(pledge), true);
        usdc.mint(matcher, 200e6);
        vm.prank(matcher);
        usdc.approve(address(pledge), 200e6);
        immutablePayout = pledge.payoutCause();

        h = new PledgeHandler(pledge, usdc, proxy, registry, rc, matcher);
        targetContract(address(h));
        bytes4[] memory actions = new bytes4[](15);
        actions[0] = PledgeHandler.gift.selector;
        actions[1] = PledgeHandler.giftValid.selector;
        actions[2] = PledgeHandler.giftValid.selector;
        actions[3] = PledgeHandler.giftValid.selector;
        actions[4] = PledgeHandler.redeliver.selector;
        actions[5] = PledgeHandler.pause.selector;
        actions[6] = PledgeHandler.resume.selector;
        actions[7] = PledgeHandler.warp.selector;
        actions[8] = PledgeHandler.setAllowance.selector;
        actions[9] = PledgeHandler.topUpBalance.selector;
        actions[10] = PledgeHandler.breakUsdc.selector;
        actions[11] = PledgeHandler.editRules.selector;
        actions[12] = PledgeHandler.setCircle.selector;
        actions[13] = PledgeHandler.drainBalance.selector;
        actions[14] = PledgeHandler.resume.selector;
        targetSelector(FuzzSelector({addr: address(h), selectors: actions}));
    }
}

/// @notice TECH_SPEC §6 invariants I-1…I-4, I-5 (per pledge), I-6, I-7, I-9, I-10 under random operation.
contract PledgeInvariants is PledgeSetup {
    /// I-1
    function invariant_totalNeverExceedsTotalCap() public view {
        uint256 cap = pledge.config().totalCap;
        if (cap > 0) assertLe(pledge.totalSpent(), cap);
    }

    /// I-2
    function invariant_periodCapHolds() public view {
        assertEq(h.violationPeriod(), 0);
    }

    /// I-3
    function invariant_matchWithinPerGiftCapAndRatio() public view {
        assertEq(h.violationPerGift(), 0);
    }

    /// I-4 and I-10: the only USDC movement is transferFrom(matcher, payoutCause, m), and the payee never changes.
    function invariant_onlyMatcherToPayoutCause() public view {
        assertEq(h.violationPayee(), 0);
        assertEq(pledge.payoutCause(), immutablePayout);
        assertEq(pledge.config().payoutCause, immutablePayout);
    }

    /// I-5 (destination side): each origin key is matched at most once.
    function invariant_eachKeyMatchedOnce() public view {
        assertEq(h.violationDuplicate(), 0);
    }

    /// I-6
    function invariant_noExcludedDonorMatched() public view {
        assertEq(h.violationExcluded(), 0);
    }

    /// I-7
    function invariant_noMatchUnlessActive() public view {
        assertEq(h.violationNotActive(), 0);
    }

    /// I-9
    function invariant_pledgeHoldsNoUsdc() public view {
        assertEq(usdc.balanceOf(address(pledge)), 0);
    }

    /// matchGift never reverts for business reasons (only auth reverts), so the mirror always gets feedback.
    function invariant_perDonorCapHolds() public view {
        assertEq(h.violationDonorCap(), 0);
    }

    function invariant_owedGiftsOnlyPaidInWindow() public view {
        assertEq(h.violationOwedLate(), 0);
    }

    function invariant_callbackNeverReverts() public view {
        assertEq(h.violationRevert(), 0);
    }

    function afterInvariant() external view {
        console2.log("calls / matches / skips", h.calls(), h.matches(), h.skips());
        for (uint256 i = 0; i < 12; i++) {
            if (h.skipReasons(i) > 0) console2.log("  skip reason / count", i, h.skipReasons(i));
        }
    }
}
