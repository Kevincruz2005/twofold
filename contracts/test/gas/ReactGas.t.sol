// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {ReactiveFixture} from "../utils/ReactiveFixture.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {console2} from "forge-std/console2.sol";
import {TwofoldFactory} from "src/TwofoldFactory.sol";
import {PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice ADR-015: gas of one `react` for a gift to a cause with N eligible pledges, with the system contract in
///         light mode (events, no storage), as on Lasna. Reactive caps a reactive tx at 900,000 gas.
contract ReactGasTest is ReactiveFixture {
    uint256 internal constant REACT_GAS_CAP = 900_000;
    uint256 internal constant BUDGET = 700_000; // 20% margin under the cap

    function _measure(uint256 n) internal returns (uint256 used) {
        for (uint256 i = 0; i < n; i++) {
            _createPledge(address(uint160(0x10000 + i)), address(uint160(0x20000 + i)), _config());
        }
        sys.setLight(true);
        IReactive.LogRecord memory l = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 3e6);
        vm.prank(SYSTEM);
        uint256 before = gasleft();
        rc.react(l);
        used = before - gasleft();
        console2.log("react gas, eligible pledges =", n, used);
    }

    function test_reactGas1() public {
        assertLt(_measure(1), BUDGET);
    }

    function test_reactGas4() public {
        assertLt(_measure(4), BUDGET);
    }

    function test_reactGas8() public {
        assertLt(_measure(8), BUDGET);
    }

    /// @dev The factory's limit is the largest measured count inside the budget.
    function test_factoryLimitFitsBudget() public {
        assertEq(uint256(8), _factoryLimit());
        assertLt(_measure(_factoryLimit()), BUDGET);
    }

    function _factoryLimit() internal pure returns (uint256) {
        return 8; // keep in sync with TwofoldFactory.MAX_PLEDGES_PER_CAUSE (asserted in test_factoryConstant)
    }

    /// @dev Why the per-cause limit is 8, not 16: 16 eligible pledges land near the 900k cap.
    function test_reactGas16ExceedsBudget() public {
        assertGt(_measure(16), BUDGET);
    }

    /// @dev PledgeCreated with 3 targets on 3 new causes and max metadata: the heaviest real creation path.
    function test_pledgeCreatedGasThreeNewCauses() public {
        sys.setLight(true);
        IReactive.LogRecord memory l = _created(address(0xBEEF), address(0xCAFE), _targets(3));
        vm.prank(SYSTEM);
        uint256 before = gasleft();
        rc.react(l);
        uint256 used = before - gasleft();
        console2.log("PledgeCreated gas, 3 new causes =", used);
        assertLt(used, BUDGET);
    }

    /// @dev The largest config (6 targets on 6 new causes) fits under the hard cap, though not inside the 20% budget.
    ///      With one cause per chain (ADR-017) and three registered chains, a real pledge has at most 3 targets.
    function test_pledgeCreatedGasSixNewCausesUnderCap() public {
        sys.setLight(true);
        IReactive.LogRecord memory l = _created(address(0xBEEF), address(0xCAFE), _targets(6));
        vm.prank(SYSTEM);
        uint256 before = gasleft();
        rc.react(l);
        uint256 used = before - gasleft();
        console2.log("PledgeCreated gas, 6 new causes =", used);
        assertLt(used, REACT_GAS_CAP);
    }

    function test_factoryConstant() public {
        TwofoldFactory f =
            new TwofoldFactory(IPayable(payable(address(0x1))), address(rc), IERC20(address(0x2)), address(this));
        assertEq(f.MAX_PLEDGES_PER_CAUSE(), _factoryLimit());
    }

    function test_reactGas12() public {
        _measure(12);
    }

    function _targets(uint256 n) internal view returns (PledgeConfig memory cfg) {
        cfg = _config();
        WatchTarget[] memory w = new WatchTarget[](n);
        for (uint256 i = 0; i < n; i++) {
            w[i] = WatchTarget(1000 + i, address(uint160(0x30000 + i)), address(uint160(0x40000 + i)));
        }
        cfg.watch = w;
        cfg.metadataURI = string(new bytes(512));
    }

    // ---- feedback paths (T-08) ------------------------------------------------------------------------------

    function _measureLog(IReactive.LogRecord memory l, string memory label) internal returns (uint256 used) {
        vm.prank(SYSTEM);
        uint256 before = gasleft();
        rc.react(l);
        used = before - gasleft();
        console2.log(label, used);
    }

    function test_circleUpdatedGasFullBatch() public {
        _createPledge(pledge, matcher, _config());
        sys.setLight(true);
        address[] memory add = new address[](20);
        for (uint256 i = 0; i < 20; i++) {
            add[i] = address(uint160(0x50000 + i));
        }
        IReactive.LogRecord memory l =
            _log(BASE_SEPOLIA, pledge, uint256(CircleUpdated.selector), 0, 0, 0, 1, abi.encode(add, new address[](0)));
        assertLt(_measureLog(l, "CircleUpdated gas, 20 adds ="), BUDGET);
    }

    function test_closedGasThreeFullCauses() public {
        for (uint256 i = 0; i < 8; i++) {
            _createPledge(address(uint160(0x10000 + i)), address(uint160(0x20000 + i)), _config());
        }
        sys.setLight(true);
        IReactive.LogRecord memory l =
            _log(BASE_SEPOLIA, address(uint160(0x10000)), uint256(Closed.selector), 0, 0, 0, 1, abi.encode(uint256(0)));
        assertLt(_measureLog(l, "Closed gas, 3 causes x 8 pledges ="), BUDGET);
    }

    function test_lastPledgeClosedGasUnsubscribesAll() public {
        _createPledge(pledge, matcher, _config());
        sys.setLight(true);
        IReactive.LogRecord memory l =
            _log(BASE_SEPOLIA, pledge, uint256(Closed.selector), 0, 0, 0, 1, abi.encode(uint256(0)));
        assertLt(_measureLog(l, "Closed gas, last pledge on 3 causes ="), BUDGET);
    }

    function test_configUpdatedGasMaxMetadata() public {
        _createPledge(pledge, matcher, _config());
        sys.setLight(true);
        PledgeConfig memory cfg = _config();
        cfg.metadataURI = string(new bytes(512));
        IReactive.LogRecord memory l =
            _log(BASE_SEPOLIA, pledge, uint256(ConfigUpdated.selector), 0, 0, 0, 1, abi.encode(cfg));
        assertLt(_measureLog(l, "ConfigUpdated gas, 512-byte metadata ="), BUDGET);
    }

    function test_matchedFeedbackGas() public {
        _createPledge(pledge, matcher, _config());
        IReactive.LogRecord memory gift = _transfer(UNI_SEPOLIA, USDC_UNI, donor, causeUni, 3e6);
        vm.prank(SYSTEM);
        rc.react(gift);
        sys.setLight(true);
        bytes32 key = keccak256(abi.encode(UNI_SEPOLIA, gift.txHash, gift.logIndex));
        bytes memory data = abi.encode(
            USDC_UNI, uint256(1), uint256(0), uint256(3e6), uint256(3e6), uint256(T0), uint256(3e6), uint256(3e6)
        );
        IReactive.LogRecord memory l =
            _log(BASE_SEPOLIA, pledge, uint256(Matched.selector), uint256(key), 0, 0, 4, data);
        assertLt(_measureLog(l, "Matched feedback gas ="), BUDGET);
    }
}
