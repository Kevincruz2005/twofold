// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ITwofoldRegistry} from "src/interfaces/ITwofoldRegistry.sol";

/// @notice Stand-in for the factory's matcher/pledge registry.
contract MockRegistry is ITwofoldRegistry {
    mapping(address => bool) public isMatcher;
    mapping(address => bool) public isPledge;

    function setMatcher(address a, bool v) external {
        isMatcher[a] = v;
    }

    function setPledge(address a, bool v) external {
        isPledge[a] = v;
    }
}
