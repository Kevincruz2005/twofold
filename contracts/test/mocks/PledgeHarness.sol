// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {ITwofoldRegistry} from "src/interfaces/ITwofoldRegistry.sol";
import {PledgeConfig, Status} from "src/lib/TwofoldTypes.sol";

/// @notice Test-only pledge with setters for states that public functions can't reach yet
///         (Paused/Closed before T-05, a circle member, totalSpent == totalCap while Active).
contract PledgeHarness is TwofoldPledge {
    constructor(
        IPayable proxy_,
        address reactive_,
        address matcher_,
        ITwofoldRegistry factory_,
        IERC20 usdc_,
        PledgeConfig memory cfg_
    ) TwofoldPledge(proxy_, reactive_, matcher_, factory_, usdc_, cfg_) {}

    function forceStatus(Status s) external {
        status = s;
    }

    function forceTotalSpent(uint256 v) external {
        totalSpent = v;
    }

    function forceCircle(address donor, bool v) external {
        inCircle[donor] = v;
    }
}
