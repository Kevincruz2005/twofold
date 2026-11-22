// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title Twofold registry
/// @notice The part of `TwofoldFactory` that pledges read to exclude self-matching (ADR-006).
interface ITwofoldRegistry {
    /// @notice Whether `account` has created at least one pledge.
    /// @param account Address to check.
    /// @return True if `account` is a matcher.
    function isMatcher(address account) external view returns (bool);

    /// @notice Whether `account` is a pledge deployed by the factory.
    /// @param account Address to check.
    /// @return True if `account` is a pledge.
    function isPledge(address account) external view returns (bool);
}
