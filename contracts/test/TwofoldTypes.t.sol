// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {Test, Vm} from "forge-std/Test.sol";
import {ITwofoldEvents, PledgeConfig, SkipReason, Status, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @dev Emits events so their encoding can be checked.
contract EventEmitter is ITwofoldEvents {
    function created(address pledge, address matcher, PledgeConfig calldata cfg) external {
        emit PledgeCreated(pledge, matcher, cfg);
    }

    function skipped(bytes32 key, SkipReason reason) external {
        emit MatchSkipped(key, 84532, address(0xd0), 1, 2, 3, reason);
    }
}

/// @notice Snapshot of the event ABI. If one of these fails, a deployed ABI changed: that's a BREAKING CHANGE
///         (redeploy, update the app/scripts, and note it in the commit footer).
contract TwofoldTypesTest is Test {
    string constant WATCH = "(uint256,address,address)";
    string constant CFG =
        "(address,uint16,uint256,uint256,uint32,uint256,uint64,uint256,bool,uint256,(uint256,address,address)[],string)";

    function test_eventSelectorsAreStable() public pure {
        assertEq(
            ITwofoldEvents.PledgeCreated.selector,
            keccak256(bytes(string.concat("PledgeCreated(address,address,", CFG, ")")))
        );
        assertEq(ITwofoldEvents.UsdcRegistered.selector, keccak256("UsdcRegistered(uint256,address)"));
        assertEq(
            ITwofoldEvents.Matched.selector,
            keccak256(
                "Matched(bytes32,uint256,address,address,uint256,uint256,uint256,uint256,uint256,uint256,uint256)"
            )
        );
        assertEq(
            ITwofoldEvents.MatchSkipped.selector,
            keccak256("MatchSkipped(bytes32,uint256,address,uint256,uint256,uint256,uint8)")
        );
        assertEq(ITwofoldEvents.Paused.selector, keccak256("Paused()"));
        assertEq(ITwofoldEvents.Resumed.selector, keccak256("Resumed()"));
        assertEq(ITwofoldEvents.ConfigUpdated.selector, keccak256(bytes(string.concat("ConfigUpdated(", CFG, ")"))));
        assertEq(ITwofoldEvents.CircleUpdated.selector, keccak256("CircleUpdated(address[],address[])"));
        assertEq(ITwofoldEvents.Exhausted.selector, keccak256("Exhausted(uint256)"));
        assertEq(ITwofoldEvents.Closed.selector, keccak256("Closed(uint256)"));
        assertEq(
            ITwofoldEvents.GiftForwarded.selector,
            keccak256("GiftForwarded(address,bytes32,uint256,uint256,uint256,uint256)")
        );
        // owed gifts and per-donor caps
        assertEq(
            ITwofoldEvents.MatchOwed.selector,
            keccak256("MatchOwed(bytes32,uint256,address,address,address,uint256,uint256,uint256,uint64)")
        );
        assertEq(ITwofoldEvents.OwedForgiven.selector, keccak256("OwedForgiven(bytes32)"));
        assertEq(ITwofoldEvents.GasLow.selector, keccak256("GasLow(uint256,uint256)"));
        assertEq(ITwofoldEvents.TankToppedUp.selector, keccak256("TankToppedUp(uint256)"));
        assertEq(ITwofoldEvents.GiftHeld.selector, keccak256("GiftHeld(address,bytes32,uint64)"));
        assertEq(ITwofoldEvents.HeldGiftDropped.selector, keccak256("HeldGiftDropped(address,bytes32,uint8)"));
    }

    /// @dev Literal topic0 values, so a change in the signature strings above is also caught.
    function test_eventSelectorLiterals() public pure {
        assertEq(ITwofoldEvents.Matched.selector, 0x04a9c7f457778b3302226917d4c7dae4705fd6dbe2140a7d3f39636793f304f8);
        assertEq(
            ITwofoldEvents.MatchSkipped.selector, 0x7c82462bbff61be8c7cad400965e3df13a12d1a5e3a629cc58aea80ba56ff433
        );
    }

    function test_enumOrderIsStable() public pure {
        assertEq(uint8(Status.Active), 0);
        assertEq(uint8(Status.Paused), 1);
        assertEq(uint8(Status.Exhausted), 2);
        assertEq(uint8(Status.Closed), 3);
        assertEq(uint8(type(Status).max), 3);

        assertEq(uint8(SkipReason.Duplicate), 0);
        assertEq(uint8(SkipReason.NotActive), 1);
        assertEq(uint8(SkipReason.Expired), 2);
        assertEq(uint8(SkipReason.TargetNotWatched), 3);
        assertEq(uint8(SkipReason.BelowMinGift), 4);
        assertEq(uint8(SkipReason.DonorExcluded), 5);
        assertEq(uint8(SkipReason.NotInCircle), 6);
        assertEq(uint8(SkipReason.PeriodCapReached), 7);
        assertEq(uint8(SkipReason.TotalCapReached), 8);
        assertEq(uint8(SkipReason.InsufficientAllowance), 9);
        assertEq(uint8(SkipReason.InsufficientBalance), 10);
        assertEq(uint8(SkipReason.TransferFailed), 11);
        assertEq(uint8(SkipReason.DonorCapReached), 12);
        assertEq(uint8(SkipReason.OwedExpired), 13);
        assertEq(uint8(type(SkipReason).max), 13);
    }

    function _config() internal pure returns (PledgeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(11155111, 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238, address(0xC1));
        w[1] = WatchTarget(84532, 0x036CbD53842c5426634e7929541eC2318f3dCF7e, address(0xC2));
        w[2] = WatchTarget(1301, 0x31d0220469e10c4E71834a79b1f276d740d3768F, address(0xC3));
        cfg = PledgeConfig({
            payoutCause: address(0xC2),
            ratioBps: 10_000,
            perGiftCap: 5e6,
            periodCap: 20e6,
            periodLength: 30 days,
            totalCap: 0,
            endTime: 0,
            minGift: 1e6,
            circleOnly: true,
            perDonorCap: 0,
            watch: w,
            metadataURI: '{"name":"Open Lantern Fund (testnet)"}'
        });
    }

    /// @dev The RC reads PledgeCreated exactly like this: topics for pledge/matcher, `abi.decode(data, (PledgeConfig))`.
    function test_pledgeCreatedLogDecodesIntoConfig() public {
        EventEmitter e = new EventEmitter();
        PledgeConfig memory cfg = _config();
        vm.recordLogs();
        e.created(address(0xBEEF), address(0xCAFE), cfg);
        Vm.Log[] memory logs = vm.getRecordedLogs();

        assertEq(logs.length, 1);
        assertEq(logs[0].topics.length, 3); // opCode 3 on Reactive
        assertEq(logs[0].topics[0], ITwofoldEvents.PledgeCreated.selector);
        assertEq(address(uint160(uint256(logs[0].topics[1]))), address(0xBEEF));
        assertEq(address(uint160(uint256(logs[0].topics[2]))), address(0xCAFE));

        PledgeConfig memory got = abi.decode(logs[0].data, (PledgeConfig));
        assertEq(keccak256(abi.encode(got)), keccak256(abi.encode(cfg)));
        assertEq(got.watch.length, 3);
        assertEq(got.watch[2].chainId, 1301);
        assertEq(got.metadataURI, cfg.metadataURI);
    }

    function test_matchSkippedReasonIsLastDataWord() public {
        EventEmitter e = new EventEmitter();
        vm.recordLogs();
        e.skipped(bytes32(uint256(7)), SkipReason.InsufficientAllowance);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        assertEq(logs[0].topics.length, 4);
        (,,, SkipReason reason) = abi.decode(logs[0].data, (uint256, uint256, uint256, SkipReason));
        assertEq(uint8(reason), uint8(SkipReason.InsufficientAllowance));
    }
}
