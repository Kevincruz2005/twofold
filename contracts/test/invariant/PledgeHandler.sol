// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {MockProxy} from "../mocks/MockProxy.sol";
import {MockRegistry} from "../mocks/MockRegistry.sol";
import {MockUSDC} from "../mocks/MockUSDC.sol";
import {Test, Vm} from "forge-std/Test.sol";
import {TwofoldPledge} from "src/TwofoldPledge.sol";
import {PledgeConfig, Status} from "src/lib/TwofoldTypes.sol";

/// @notice Drives a real TwofoldPledge with random gifts, re-deliveries, pauses, edits, warps and fund changes, and
///         records any breach of the TECH_SPEC §6 invariants it observes around each call in ghost counters.
contract PledgeHandler is Test {
    uint256 internal constant BPS = 10_000;

    TwofoldPledge public pledge;
    MockUSDC public usdc;
    MockProxy public proxy;
    MockRegistry public registry;
    address public rc;
    address public matcher;
    address public payoutCause;
    address[3] public causes;
    uint256[3] public chains;
    address[3] public tokens;
    address[] public donors; // includes excluded senders on purpose

    // ghost state
    uint256 public calls;
    uint256 public matches;
    uint256 public skips;
    uint256 public violationPerGift; // I-3
    uint256 public violationPeriod; // I-2
    uint256 public violationPayee; // I-4 / I-10
    uint256 public violationDuplicate; // I-5
    uint256 public violationExcluded; // I-6
    uint256 public violationNotActive; // I-7
    uint256 public violationRevert; // matchGift must never revert for business reasons
    uint256 public violationDonorCap; // I-14: a donor's matches in a period never pass perDonorCap
    uint256 public violationOwedLate; // I-11: an owed gift is never paid after its owedUntil
    uint256 public owedMatches; // owed gifts that were later paid (so I-11 is not vacuous)
    uint256[16] public skipReasons;
    mapping(bytes32 => bool) public matchedKey;
    mapping(bytes32 => uint64) public owedSeen;

    /// @dev One delivered gift, kept so it can be re-delivered as is.
    struct Sent {
        bytes payload;
        bytes32 key;
        address donor;
        address cause;
        uint256 amount;
        uint256 chainIndex;
    }

    Sent[] internal delivered;
    uint256 internal nextTx = 1;

    constructor(
        TwofoldPledge pledge_,
        MockUSDC usdc_,
        MockProxy proxy_,
        MockRegistry registry_,
        address rc_,
        address matcher_
    ) {
        pledge = pledge_;
        usdc = usdc_;
        proxy = proxy_;
        registry = registry_;
        rc = rc_;
        matcher = matcher_;
        PledgeConfig memory cfg = pledge_.config();
        payoutCause = cfg.payoutCause;
        for (uint256 i = 0; i < 3; i++) {
            chains[i] = cfg.watch[i].chainId;
            tokens[i] = cfg.watch[i].token;
            causes[i] = cfg.watch[i].cause;
        }
        for (uint256 i = 0; i < 6; i++) {
            donors.push(address(uint160(0xD000 + i)));
        }
        // excluded senders, mixed in with real donors
        donors.push(address(0));
        donors.push(matcher_);
        donors.push(payoutCause);
        donors.push(cfg.watch[2].cause);
        donors.push(address(pledge_));
        registry_.setMatcher(address(0xBAD1), true);
        registry_.setPledge(address(0xBAD2), true);
        donors.push(address(0xBAD1));
        donors.push(address(0xBAD2));
    }

    function _excluded(address donor, address chainCause) internal view returns (bool) {
        return donor == address(0) || donor == matcher || donor == chainCause || donor == payoutCause
            || donor == address(pledge) || registry.isMatcher(donor) || registry.isPledge(donor);
    }

    // ---- actions -----------------------------------------------------------------------------------------------

    /// @notice A gift to a watched (or, sometimes, unwatched) cause.
    function gift(uint256 donorSeed, uint256 chainSeed, uint256 amount, bool wrongCause) external {
        calls++;
        uint256 c = chainSeed % 3;
        Sent memory g;
        g.donor = donors[donorSeed % donors.length];
        g.cause = wrongCause ? address(0xCAFE) : causes[c];
        g.amount = bound(amount, 0, 200e6);
        g.chainIndex = c;
        uint256 txHash = nextTx++;
        g.key = keccak256(abi.encode(chains[c], txHash, c));
        g.payload = abi.encodeCall(
            TwofoldPledge.matchGift, (address(0), chains[c], tokens[c], g.cause, g.donor, g.amount, txHash, c)
        );
        delivered.push(g);
        _deliver(g);
    }

    /// @notice A plausible gift: a real donor, the right cause, $1-$20.
    function giftValid(uint256 donorSeed, uint256 chainSeed, uint256 amount) external {
        calls++;
        uint256 c = chainSeed % 3;
        Sent memory g;
        g.donor = donors[donorSeed % 6]; // the first six donors are never excluded
        g.cause = causes[c];
        g.amount = bound(amount, 1e6, 20e6);
        g.chainIndex = c;
        uint256 txHash = nextTx++;
        g.key = keccak256(abi.encode(chains[c], txHash, c));
        g.payload = abi.encodeCall(
            TwofoldPledge.matchGift, (address(0), chains[c], tokens[c], g.cause, g.donor, g.amount, txHash, c)
        );
        delivered.push(g);
        _deliver(g);
    }

    /// @notice Re-delivers an earlier gift (Reactive delivering a log twice).
    function redeliver(uint256 seed) external {
        if (delivered.length == 0) return;
        calls++;
        _deliver(delivered[seed % delivered.length]);
    }

    /// @notice Pauses one time in three, so runs spend most of their calls on an active pledge.
    function pause(uint256 seed) external {
        calls++;
        if (seed % 3 != 0 || pledge.status() != Status.Active) return;
        vm.prank(matcher);
        pledge.pause();
    }

    function resume() external {
        calls++;
        if (pledge.status() != Status.Paused) return;
        vm.prank(matcher);
        pledge.resume();
    }

    function warp(uint256 dt) external {
        calls++;
        vm.warp(block.timestamp + bound(dt, 0, 40 days));
    }

    function setAllowance(uint256 amount) external {
        calls++;
        vm.prank(matcher);
        usdc.approve(address(pledge), amount % 4 == 0 ? 0 : bound(amount, 1, 300e6));
    }

    function topUpBalance(uint256 amount) external {
        calls++;
        usdc.mint(matcher, bound(amount, 0, 100e6));
    }

    function drainBalance(uint256 amount) external {
        calls++;
        uint256 bal = usdc.balanceOf(matcher);
        amount = bound(amount, 0, bal);
        vm.prank(matcher);
        usdc.transfer(address(0xD5), amount);
    }

    /// @notice Breaks USDC transfers (return false / revert) one time in three; otherwise restores it.
    function breakUsdc(uint256 mode) external {
        calls++;
        uint256 m = mode % 6;
        usdc.setMode(m == 4 ? MockUSDC.Mode.ReturnFalse : m == 5 ? MockUSDC.Mode.Revert : MockUSDC.Mode.Normal);
    }

    /// @notice A valid rules edit (watch list and payout cause unchanged).
    function editRules(
        uint256 ratio,
        uint256 perGift,
        uint256 periodCap,
        uint256 totalCap,
        uint256 minGift,
        uint8 circleSeed
    ) external {
        calls++;
        Status s = pledge.status();
        if (s != Status.Active && s != Status.Paused) return;
        PledgeConfig memory cfg = pledge.config();
        cfg.ratioBps = uint16(bound(ratio, 1, 30_000));
        cfg.perGiftCap = bound(perGift, 1e5, 50e6);
        cfg.periodCap = bound(periodCap, 0, 100e6);
        cfg.periodLength = cfg.periodCap == 0 ? 0 : 30 days;
        uint256 spent = pledge.totalSpent();
        // usually no lifetime cap; sometimes a tight one (which can exhaust the pledge for the rest of the run)
        cfg.totalCap = totalCap % 8 == 0 ? spent + bound(totalCap, 1, 200e6) : 0;
        cfg.minGift = bound(minGift, 1e4, 2e6);
        cfg.circleOnly = circleSeed % 4 == 0;
        // sometimes a per-donor cap (it needs a period)
        cfg.perDonorCap = cfg.periodLength != 0 && ratio % 3 == 0 ? bound(perGift >> 8, 1e6, 30e6) : 0;
        cfg.endTime = 0;
        vm.prank(matcher);
        pledge.updateConfig(cfg);
    }

    /// @notice Mostly adds real donors to the circle; sometimes removes one or adds an excluded sender.
    function setCircle(uint256 donorSeed, uint8 op) external {
        calls++;
        Status s = pledge.status();
        if (s != Status.Active && s != Status.Paused) return;
        address[] memory one = new address[](1);
        one[0] = op % 4 == 3 ? donors[donorSeed % donors.length] : donors[donorSeed % 6];
        vm.prank(matcher);
        if (op % 4 == 2) pledge.setCircle(new address[](0), one);
        else pledge.setCircle(one, new address[](0));
    }

    // ---- observation ---------------------------------------------------------------------------------------------

    function _deliver(Sent memory g) internal {
        address chainCause = causes[g.chainIndex];
        PledgeConfig memory cfg = pledge.config();
        Status before = pledge.status();
        uint256 payoutBefore = usdc.balanceOf(payoutCause);
        uint256 matcherBefore = usdc.balanceOf(matcher);
        uint256 matchesBefore = pledge.matchCount();

        vm.recordLogs();
        (bool ok,) = proxy.deliver(address(pledge), rc, g.payload);
        if (!ok) violationRevert++;
        Vm.Log[] memory logs = vm.getRecordedLogs();
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics[0] == keccak256("MatchSkipped(bytes32,uint256,address,uint256,uint256,uint256,uint8)")) {
                (,,, uint8 reason) = abi.decode(logs[i].data, (uint256, uint256, uint256, uint8));
                skipReasons[reason]++;
            }
        }

        uint256 paid = usdc.balanceOf(payoutCause) - payoutBefore;
        uint256 debited = matcherBefore - usdc.balanceOf(matcher);
        uint64 owed = pledge.owedUntil(g.key);
        if (owed != 0) owedSeen[g.key] = owed;
        if (pledge.matchCount() == matchesBefore) {
            skips++;
            if (paid != 0 || debited != 0) violationPayee++;
            return;
        }
        matches++;
        // I-4 / I-10: exactly matcher -> payoutCause, nothing else
        if (paid != debited || paid == 0) violationPayee++;
        if (usdc.balanceOf(address(pledge)) != 0) violationPayee++;
        // I-3
        if (paid > cfg.perGiftCap || paid > (g.amount * cfg.ratioBps) / BPS) violationPerGift++;
        // I-2: the period's spend never passes its cap
        if (cfg.periodCap > 0 && pledge.periodSpent() > cfg.periodCap) violationPeriod++;
        // I-5
        if (matchedKey[g.key]) violationDuplicate++;
        matchedKey[g.key] = true;
        // I-6
        if (_excluded(g.donor, chainCause) || g.cause != chainCause) violationExcluded++;
        // I-7
        if (before != Status.Active) violationNotActive++;
        // I-14
        if (cfg.perDonorCap > 0 && pledge.donorSpent(g.donor) > cfg.perDonorCap) violationDonorCap++;
        // I-11
        if (owedSeen[g.key] != 0) {
            owedMatches++;
            if (block.timestamp > owedSeen[g.key]) violationOwedLate++;
        }
    }
}
