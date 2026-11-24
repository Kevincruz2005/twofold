// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PledgeSetup} from "./PledgeInvariants.t.sol";
import {Status} from "src/lib/TwofoldTypes.sol";

/// @notice Stateless companion to PledgeInvariants: each fuzz run drives 200 seeded handler actions, then checks every
///         invariant counter AND that the run actually matched gifts (>= 5) and skipped some (>= 20), so the invariants
///         can't pass vacuously (unless the run exhausted its total cap). Every 25 steps the matcher "maintains" the pledge
///         (resume, re-approve, top up, USDC restored); hostile actions run in between. Seed 0, for example: 14 matches and 94 skips across 8 different skip reasons.
contract PledgeSequenceFuzz is PledgeSetup {
    uint256 internal constant STEPS = 200;

    /// @dev What a matcher does when things stall: resume, re-approve, top up, and USDC works again.
    function _maintain() internal {
        h.resume();
        h.setAllowance(299_000_001); // odd, so the handler never treats it as a revoke (amount % 4 == 0)
        h.topUpBalance(50e6);
        h.breakUsdc(0);
    }

    function testFuzz_randomSequenceKeepsInvariants(uint256 seed) public {
        for (uint256 i = 0; i < STEPS; i++) {
            if (i % 25 == 24) _maintain();
            uint256 r = uint256(keccak256(abi.encode(seed, i)));
            uint256 a = uint256(keccak256(abi.encode(r, 1)));
            uint256 b = uint256(keccak256(abi.encode(r, 2)));
            uint256 action = r % 20;
            if (action < 8) h.giftValid(a, b, r >> 8);
            else if (action < 10) h.gift(a, b, r >> 8, (r >> 3) % 2 == 0);
            else if (action < 12) h.redeliver(a);
            else if (action == 12) h.pause(a);
            else if (action == 13) h.resume();
            else if (action == 14) h.warp(a);
            else if (action == 15) h.setAllowance(a);
            else if (action == 16) h.topUpBalance(a);
            else if (action == 17) h.breakUsdc(a);
            else if (action == 18) h.editRules(a, b, r >> 16, r >> 24, r >> 32, uint8(r >> 40));
            else h.setCircle(a, uint8(b));
        }
        assertEq(h.violationPerGift(), 0, "I-3");
        assertEq(h.violationPeriod(), 0, "I-2");
        assertEq(h.violationPayee(), 0, "I-4/I-10");
        assertEq(h.violationDuplicate(), 0, "I-5");
        assertEq(h.violationExcluded(), 0, "I-6");
        assertEq(h.violationNotActive(), 0, "I-7");
        assertEq(h.violationRevert(), 0, "no business reverts");
        assertEq(h.violationDonorCap(), 0, "I-14");
        assertEq(h.violationOwedLate(), 0, "I-11");
        assertEq(usdc.balanceOf(address(pledge)), 0, "I-9");
        uint256 cap = pledge.config().totalCap;
        if (cap > 0) assertLe(pledge.totalSpent(), cap, "I-1");
        if (pledge.status() != Status.Exhausted) assertGe(h.matches(), 5, "the sequence must actually match gifts");
        assertGe(h.skips(), 20, "and exercise skips");
    }
}
