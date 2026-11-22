// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title PingEmitter (T-01 spike, Base Sepolia)
/// @notice Emits `Ping(uint256)` so HelloReactive on Lasna has an origin log to react to.
contract PingEmitter {
    /// @notice Emitted on every ping. `value` is not indexed, so the log has one topic and 32 bytes of data.
    /// @param value Arbitrary number echoed back by the callback.
    event Ping(uint256 value);

    /// @notice Emits `Ping(value)`.
    /// @param value Number to echo.
    function ping(uint256 value) external {
        emit Ping(value);
    }
}
