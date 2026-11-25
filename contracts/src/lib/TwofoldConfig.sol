// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PledgeConfig} from "./TwofoldTypes.sol";

/// @title Twofold config rules
/// @notice Validation shared by `TwofoldFactory.createPledge` and `TwofoldPledge.updateConfig`, so both report the
///         same `InvalidConfig(code)` values (TECH_SPEC §4.1). Codes 1, 6 and 8 need factory context and are checked there.
library TwofoldConfig {
    /// @notice payoutCause is zero or the matcher.
    uint8 internal constant BAD_PAYOUT = 1;
    /// @notice ratioBps outside 1..30_000.
    uint8 internal constant BAD_RATIO = 2;
    /// @notice perGiftCap is zero.
    uint8 internal constant ZERO_PER_GIFT_CAP = 3;
    /// @notice periodCap set without a periodLength.
    uint8 internal constant NO_PERIOD_LENGTH = 4;
    /// @notice minGift below 0.01 USDC.
    uint8 internal constant MIN_GIFT_TOO_LOW = 5;
    /// @notice Watch list empty, too long, repeated (chainId, token), unknown token, or a bad cause.
    uint8 internal constant BAD_WATCH = 6;
    /// @notice endTime is set but not in the future.
    uint8 internal constant END_NOT_FUTURE = 7;
    /// @notice A watched cause already has MAX_PLEDGES_PER_CAUSE pledges.
    uint8 internal constant CAUSE_FULL = 8;
    /// @notice metadataURI longer than 512 bytes.
    uint8 internal constant METADATA_TOO_LONG = 9;
    /// @notice updateConfig: a total cap at or below what is already matched.
    uint8 internal constant TOTAL_CAP_SPENT = 10;
    /// @notice perDonorCap set without a periodLength (v2).
    uint8 internal constant DONOR_CAP_NO_PERIOD = 11;

    /// @notice Challenge: maxPerDonor set but below minGift or above goal.
    uint8 internal constant BAD_MAX_PER_DONOR = 12;
    /// @notice Challenge: minDonors is zero.
    uint8 internal constant ZERO_MIN_DONORS = 13;
    /// @notice Challenge: circleOnly with an empty circle, more than MAX_CIRCLE members, fewer members than minDonors,
    ///         or a circle too big for the creation gas budget alongside the watch list.
    uint8 internal constant BAD_CIRCLE_SIZE = 14;
    /// @notice Challenge: a circle member is zero, the sponsor, a watched cause, the payout cause or a repeat.
    uint8 internal constant BAD_CIRCLE_MEMBER = 15;
    /// @notice Challenge: a circle was given but circleOnly is false.
    uint8 internal constant CIRCLE_NOT_ENABLED = 16;
    /// @notice Challenge: the circle and maxPerDonor can never add up to the goal.
    uint8 internal constant GOAL_UNREACHABLE = 17;

    /// @notice Max members of a challenge circle.
    uint256 internal constant MAX_CIRCLE = 20;
    /// @notice ChallengeCreated must fit the reactive contract's 900k-gas react(). Measured (test/gas/ChallengeGas.t.sol):
    ///         about 96k gas per watch target and 23k per circle member (plus ~275k fixed), so a circle is only accepted
    ///         while `CREATE_COST_TARGET * watch + CREATE_COST_MEMBER * circle <= CREATE_COST_LIMIT`.
    uint256 internal constant CREATE_COST_TARGET = 96;
    uint256 internal constant CREATE_COST_MEMBER = 23;
    uint256 internal constant CREATE_COST_LIMIT = 620;
    uint16 internal constant MAX_RATIO_BPS = 30_000;
    uint256 internal constant MIN_GIFT_FLOOR = 1e4;
    uint256 internal constant MAX_METADATA_BYTES = 512;

    /// @notice Checks the editable rule fields.
    /// @param cfg Configuration to check.
    /// @param nowTs Current timestamp.
    /// @return code 0 if valid, otherwise the first failing code.
    function ruleError(PledgeConfig memory cfg, uint256 nowTs) internal pure returns (uint8 code) {
        if (cfg.ratioBps == 0 || cfg.ratioBps > MAX_RATIO_BPS) return BAD_RATIO;
        if (cfg.perGiftCap == 0) return ZERO_PER_GIFT_CAP;
        if (cfg.periodCap != 0 && cfg.periodLength == 0) return NO_PERIOD_LENGTH;
        if (cfg.perDonorCap != 0 && cfg.periodLength == 0) return DONOR_CAP_NO_PERIOD;
        if (cfg.minGift < MIN_GIFT_FLOOR) return MIN_GIFT_TOO_LOW;
        if (cfg.endTime != 0 && cfg.endTime <= nowTs) return END_NOT_FUTURE;
        if (bytes(cfg.metadataURI).length > MAX_METADATA_BYTES) return METADATA_TOO_LONG;
        return 0;
    }
}
