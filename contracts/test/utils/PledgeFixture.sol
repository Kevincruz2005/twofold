// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "../mocks/MockProxy.sol";
import {MockRegistry} from "../mocks/MockRegistry.sol";
import {MockUSDC} from "../mocks/MockUSDC.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";
import {Test} from "forge-std/Test.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {ITwofoldRegistry} from "src/interfaces/ITwofoldRegistry.sol";
import {ITwofoldEvents, PledgeConfig, WatchTarget} from "src/lib/TwofoldTypes.sol";

/// @notice Shared setup for pledge tests: a pledge on "Base Sepolia" watching one cause on three chains,
///         rules 1:1, $5 per gift, $20 per 30 days, min gift $1.
abstract contract PledgeFixture is Test, ITwofoldEvents {
    uint256 internal constant ETH_SEPOLIA = 11155111;
    uint256 internal constant BASE_SEPOLIA = 84532;
    uint256 internal constant UNI_SEPOLIA = 1301;
    address internal constant USDC_ETH = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    address internal constant USDC_UNI = 0x31d0220469e10c4E71834a79b1f276d740d3768F;
    uint256 internal constant TANK = 0.01 ether;
    /// @dev Start time of every test (setUp warps here); use it instead of reading block.timestamp after a warp.
    uint256 internal constant T0 = 1_800_000_000;

    MockProxy internal proxy;
    MockRegistry internal registry;
    MockUSDC internal usdc;
    TwofoldPledge internal pledge;

    address internal rc = makeAddr("reactive");
    address internal matcher = makeAddr("matcher");
    address internal donor = makeAddr("donor");
    address internal causeEth = makeAddr("causeEth");
    address internal causeBase = makeAddr("causeBase");
    address internal causeUni = makeAddr("causeUni");

    uint256 internal nextTx = 0xabc000;

    function setUp() public virtual {
        vm.warp(T0);
        proxy = new MockProxy();
        registry = new MockRegistry();
        usdc = new MockUSDC();
        pledge = _deploy(_config());
    }

    function _config() internal view returns (PledgeConfig memory cfg) {
        WatchTarget[] memory w = new WatchTarget[](3);
        w[0] = WatchTarget(ETH_SEPOLIA, USDC_ETH, causeEth);
        w[1] = WatchTarget(BASE_SEPOLIA, address(usdc), causeBase);
        w[2] = WatchTarget(UNI_SEPOLIA, USDC_UNI, causeUni);
        cfg = PledgeConfig({
            payoutCause: causeBase,
            ratioBps: 10_000,
            perGiftCap: 5e6,
            periodCap: 20e6,
            periodLength: 30 days,
            totalCap: 0,
            endTime: 0,
            minGift: 1e6,
            circleOnly: false,
            perDonorCap: 0,
            watch: w,
            metadataURI: '{"name":"Open Lantern Fund (testnet)"}'
        });
    }

    function _deploy(PledgeConfig memory cfg) internal returns (TwofoldPledge p) {
        p = new TwofoldPledge{value: TANK}(
            IPayable(payable(address(proxy))),
            rc,
            matcher,
            ITwofoldRegistry(address(registry)),
            IERC20(address(usdc)),
            cfg
        );
        registry.setMatcher(matcher, true);
        registry.setPledge(address(p), true);
    }

    /// @dev Gives the matcher `balance` USDC and approves `allowance` to the pledge.
    function _fund(uint256 balance, uint256 allowance) internal {
        usdc.mint(matcher, balance);
        vm.prank(matcher);
        usdc.approve(address(pledge), allowance);
    }

    function _key(uint256 chainId, uint256 txHash, uint256 logIndex) internal pure returns (bytes32) {
        return keccak256(abi.encode(chainId, txHash, logIndex));
    }

    /// @dev Payload exactly as TwofoldReactive builds it (first argument is the placeholder Reactive overwrites).
    function _payload(uint256 chainId, address token, address cause, address from, uint256 amount, uint256 txHash)
        internal
        pure
        returns (bytes memory)
    {
        return abi.encodeCall(TwofoldPledge.matchGift, (address(0), chainId, token, cause, from, amount, txHash, 0));
    }

    /// @dev Delivers a gift through the mock proxy with the real RC injected. Returns whether the call succeeded.
    function _gift(uint256 chainId, address token, address cause, address from, uint256 amount)
        internal
        returns (bool ok)
    {
        (ok,) = proxy.deliver(address(pledge), rc, _payload(chainId, token, cause, from, amount, nextTx++));
    }

    /// @dev A valid gift from `donor` to the cause on Unichain Sepolia.
    function _giftUni(uint256 amount) internal returns (bool ok) {
        return _gift(UNI_SEPOLIA, USDC_UNI, causeUni, donor, amount);
    }
}
