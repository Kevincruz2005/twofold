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
