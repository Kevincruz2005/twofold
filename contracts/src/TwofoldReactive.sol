// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {TwofoldPledge} from "./TwofoldPledge.sol";
import {ITwofoldEvents, PledgeConfig, SkipReason, WatchTarget} from "./lib/TwofoldTypes.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {AbstractReactive} from "@reactive/src/base/AbstractReactive.sol";
import {ISystemContract} from "@reactive/src/interfaces/ISystemContract.sol";

/// @title TwofoldReactive (Lasna)
/// @notice Watches each pledge's cause on every origin chain, filters gifts against an advisory mirror of each pledge,
///         and requests `matchGift` callbacks on Base Sepolia. Reacts to pledge events to keep the mirror in sync.
/// @dev The mirror only avoids wasted callbacks; `TwofoldPledge.matchGift` re-checks every rule (ADR-005).
contract TwofoldReactive is AbstractReactive, ITwofoldEvents {
    /// @notice ERC-20 `Transfer` topic0 (TECH_SPEC §2; pinned against IERC20.Transfer.selector in tests).
    uint256 public constant TRANSFER_TOPIC = uint256(keccak256("Transfer(address,address,uint256)"));
    /// @notice ERC-20 `Approval` topic0 (TECH_SPEC §2; pinned against IERC20.Approval.selector in tests).
    uint256 public constant APPROVAL_TOPIC = uint256(keccak256("Approval(address,address,uint256)"));
    /// @notice Same grace as `TwofoldPledge.LATE_GRACE`.
    uint256 public constant LATE_GRACE = 1 hours;
    /// @dev Basis points denominator.
    uint256 internal constant BPS = 10_000;
    /// @notice Reactive ignores callback requests below this gas limit.
    uint64 public constant MIN_CALLBACK_GAS = 100_000;
    /// @notice How long a held gift is kept (same window as `TwofoldPledge.OWE_WINDOW`, ADR-022).
    uint256 public constant OWE_WINDOW = 14 days;
    /// @notice Max gifts held per pledge; more are dropped with an event (bounds every flush loop).
    uint64 public constant MAX_HELD = 16;
    /// @notice Held gifts sent per trigger (re-approval, refill, top-up, resume); bounds `react` gas (ADR-015).
    uint256 public constant MAX_FLUSH = 4;
    /// @notice Held gifts sent after each `Matched`, so a backlog drains itself one match at a time.
    uint256 public constant MAX_FLUSH_ON_MATCH = 2;
    /// @notice Callback requests per `react` (8 measured at ~490k gas, ADR-015). Work beyond it continues later.
    uint256 public constant MAX_SENDS_PER_REACT = 8;
    /// @notice Gifts held per `react`: 5 keeps a gift to a cause whose 8 pledges are all low on gas inside the 700k
    ///         budget (measured in test/gas/ReactGas.t.sol). A 6th pledge low on gas at that moment drops it with an event.
    uint256 public constant MAX_HOLDS_PER_REACT = 5;
    /// @notice `HeldGiftDropped` reasons.
    uint8 public constant DROP_EXPIRED = 0;
    uint8 public constant DROP_FULL = 1;
    uint8 public constant DROP_FORGIVEN = 2;
    uint8 public constant DROP_ENDED = 3;

    /// @notice Destination chain (Base Sepolia) where the factory and pledges live.
    uint256 public immutable destChainId;
    /// @notice USDC on the destination chain (watched for re-approvals).
    address public immutable destUsdc;
    /// @notice Deployer; may set the factory once and tune the callback gas limit.
    address public immutable owner;

    /// @notice TwofoldFactory on the destination chain (set once).
    address public factory;
    /// @notice Gas limit for each `matchGift` callback: 1.5 x the measured worst case. The v2 worst callback (an owed
    ///         gift paid late + a donor's first match under a per-donor cap + needsFunds cleared + exhaustion) uses 275k
    ///         gas inside the pledge, ~305k as a Base Sepolia transaction (+30k measured live in T-20); see
    ///         test/gas/MatchGiftGas.t.sol. Billing follows gas used, so the margin costs nothing on normal callbacks.
    uint64 public callbackGasLimit = 480_000;

    /// @notice Advisory copy of a pledge's rules and counters, packed into six slots.
    struct Mirror {
        address matcher;
        bool paused;
        bool ended; // Exhausted or Closed
        bool closed; // Closed: feedback and approval subscriptions dropped
        bool needsFunds;
        bool circleOnly;
        uint16 ratioBps;
        uint32 periodLength;
        uint128 perGiftCap;
        uint128 periodCap;
        uint128 totalCap;
        uint128 minGift;
        uint128 periodSpent;
        uint128 totalSpent;
        uint128 outstanding; // sum of reservations awaiting Matched / MatchSkipped
        uint64 endTime;
        uint64 periodStart;
        uint128 perDonorCap;
        bool lowGas; // GasLow seen; cleared by TankToppedUp or Resumed
        bool shortBalance; // the last funds skip was the balance, not the allowance
    }

    /// @dev A gift held for later, stored once per origin key and shared by every pledge holding it (4 slots).
    struct HeldGift {
        uint256 txHash;
        address token;
        uint64 expiresAt;
        uint32 chainId;
        address cause;
        uint32 logIndex;
        address donor;
        uint96 amount;
    }

    /// @dev Ring buffer bounds for a pledge's held queue: live entries are [head, tail), at most MAX_HELD.
    struct Queue {
        uint64 head;
        uint64 tail;
    }

    /// @dev Per-donor spend in the mirror's period (for `perDonorCap`).
    struct DonorUse {
        uint64 periodStart;
        uint128 spent;
    }

    /// @dev A gift log, unpacked once per `react` so the per-pledge loop stays within the stack limit.
    struct GiftLog {
        uint256 chainId;
        address token;
        address from;
        address to;
        uint256 amount;
        uint256 txHash;
        uint256 logIndex;
        bytes32 originKey;
    }

    /// @dev A watched cause, packed into two slots: its gift-subscription target and how many live pledges use it.
    struct CauseInfo {
        uint64 chainId;
        address token;
        address cause;
        uint32 count;
    }

    /// @dev One subscription's arguments, built only by the helpers below so unsubscribe repeats them exactly.
    struct Sub {
        uint256 chainId;
        address contractAddress;
        uint256 topic0;
        uint256 topic1;
        uint256 topic2;
        uint256 topic3;
    }

    /// @dev Mirror per pledge (read with `getMirror`; a public getter would return 16 values).
    mapping(address pledge => Mirror) internal _mirror;
    /// @notice Live pledges per causeKey = keccak256(abi.encode(chainId, token, cause)).
    mapping(bytes32 causeKey => mapping(uint256 index => address)) internal _causePledges;
    /// @dev Target and live-pledge count per causeKey (source of the gift subscription tuple).
    mapping(bytes32 causeKey => CauseInfo) internal _causes;
    /// @notice A pledge's causeKeys, in watch-list order.
    mapping(address pledge => bytes32[]) internal _keysOf;
    /// @notice Match reserved per pledge and origin key, until the pledge reports back.
    mapping(address pledge => mapping(bytes32 originKey => uint256)) public reserved;
    /// @notice Circle allowlist mirror.
    mapping(address pledge => mapping(address donor => bool)) public circle;
    /// @notice Every matcher seen in PledgeCreated (self-match exclusion).
    mapping(address => bool) public isMatcher;
    /// @notice Every pledge seen in PledgeCreated (self-match exclusion and feedback dispatch).
    mapping(address => bool) public isPledge;
    /// @notice Whether a pledge is holding a gift (by origin key).
    mapping(address pledge => mapping(bytes32 originKey => bool)) public isHeld;
    /// @dev Held gift payloads by origin key.
    mapping(bytes32 originKey => HeldGift) internal _heldGift;
    /// @dev Held queue bounds per pledge.
    mapping(address pledge => Queue) internal _queue;
    /// @dev Held queue slots per pledge (index = position % MAX_HELD).
    mapping(address pledge => mapping(uint256 slot => bytes32)) internal _queueKeys;
    /// @dev Per-donor spend mirror.
    mapping(address pledge => mapping(address donor => DonorUse)) internal _donorUse;
    /// @dev A matcher's live pledges (for refills) and their count; the refill subscription exists while count > 0.
    mapping(address matcher => mapping(uint256 index => address)) internal _matcherPledges;
    mapping(address matcher => uint32) public livePledgesOf;
    /// @notice A refill ran out of per-react budget; the next `Matched` of this matcher's pledges continues it.
    mapping(address matcher => bool) public refillPending;
    /// @dev Per-react work budgets (transient: reset by every reactive transaction).
    uint256 internal transient _sendsLeft;
    uint256 internal transient _holdsLeft;

    /// @notice Caller is not the owner.
    error NotOwner();
    /// @notice The factory is already set.
    error FactoryAlreadySet();
    /// @notice A required address is zero.
    error ZeroAddress();
    /// @notice Callback gas limit below Reactive's minimum.
    error GasLimitTooLow(uint64 gasLimit);

    /// @notice The factory was set and its PledgeCreated subscription made.
    /// @param factory TwofoldFactory on the destination chain.
    event FactorySet(address indexed factory);
    /// @notice The callback gas limit changed.
    /// @param gasLimit New limit.
    event CallbackGasLimitSet(uint64 gasLimit);
    /// @notice A pledge was added to the mirror and its subscriptions made.
    /// @param pledge The pledge.
    /// @param matcher Its matcher.
    event PledgeMirrored(address indexed pledge, address indexed matcher);

    /// @param destChainId_ Destination chain ID (84532).
    /// @param destUsdc_ USDC on the destination chain.
    constructor(uint256 destChainId_, address destUsdc_) payable {
        if (destUsdc_ == address(0)) revert ZeroAddress();
        destChainId = destChainId_;
        destUsdc = destUsdc_;
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    // ---- Owner -------------------------------------------------------------------------------------------

    /// @notice Sets the factory once and subscribes to its `PledgeCreated` events.
    /// @param factory_ TwofoldFactory on the destination chain.
    function setFactory(address factory_) external onlyOwner {
        if (factory != address(0)) revert FactoryAlreadySet();
        if (factory_ == address(0)) revert ZeroAddress();
        factory = factory_;
        emit FactorySet(factory_);
        _subscribe(_factorySub(factory_));
    }

    /// @notice Sets the gas limit for `matchGift` callbacks (T-20 tunes it from measurements).
    /// @param gasLimit_ New limit, at least `MIN_CALLBACK_GAS`.
    function setCallbackGasLimit(uint64 gasLimit_) external onlyOwner {
        if (gasLimit_ < MIN_CALLBACK_GAS) revert GasLimitTooLow(gasLimit_);
        callbackGasLimit = gasLimit_;
        emit CallbackGasLimitSet(gasLimit_);
    }

    /// @notice Pays any outstanding system-contract debt from this contract's balance.
    function coverDebt() external {
        _coverDebt();
    }

    // ---- Reactive entry point ------------------------------------------------------------------------------

    /// @notice Dispatches one log from a subscription.
    /// @param log_ The log, delivered by the system contract.
    function react(LogRecord calldata log_) external onlySystem {
        _sendsLeft = MAX_SENDS_PER_REACT;
        _holdsLeft = MAX_HOLDS_PER_REACT;
        if (log_.chainId == destChainId && log_.contractAddress == factory && factory != address(0)) {
            if (log_.topic0 == uint256(PledgeCreated.selector)) {
                _onPledgeCreated(log_);
            }
            // A challenge sponsor's grant payout is never a gift (ADR-006).
            else if (log_.topic0 == uint256(SponsorRegistered.selector) && log_.opCode == 3) {
                isMatcher[_addr(log_.topic1)] = true;
            }
            return;
        }
        if (log_.chainId == destChainId && isPledge[log_.contractAddress]) {
            _onPledgeEvent(log_);
            return;
        }
        if (log_.chainId == destChainId && log_.contractAddress == destUsdc && log_.topic0 == APPROVAL_TOPIC) {
            _onApproval(log_);
            return;
        }
        if (log_.topic0 == TRANSFER_TOPIC) {
            if (log_.chainId == destChainId && log_.contractAddress == destUsdc) _onMatcherRefill(log_);
            _onTransfer(log_);
        }
    }

    // ---- Views -----------------------------------------------------------------------------------------------

    /// @notice The mirror of a pledge.
    /// @param pledge The pledge.
    /// @return The mirror (zero values if unknown).
    function getMirror(address pledge) external view returns (Mirror memory) {
        return _mirror[pledge];
    }

    /// @notice Live pledges watching a cause.
    /// @param causeKey keccak256(abi.encode(chainId, token, cause)).
    /// @return ps The pledges.
    function pledgesByCause(bytes32 causeKey) external view returns (address[] memory ps) {
        uint256 n = _causes[causeKey].count;
        ps = new address[](n);
        for (uint256 i = 0; i < n; i++) {
            ps[i] = _causePledges[causeKey][i];
        }
    }

    /// @notice Number of live pledges using a cause's Transfer subscription (0 = unsubscribed).
    /// @param causeKey The cause.
    /// @return Count.
    function subRefs(bytes32 causeKey) external view returns (uint256) {
        return _causes[causeKey].count;
    }

    /// @notice The watch target behind a causeKey (kept after the last pledge ends).
    /// @param causeKey The cause.
    /// @return chainId Origin chain.
    /// @return token Watched token.
    /// @return cause Cause address.
    function targetOf(bytes32 causeKey) external view returns (uint256 chainId, address token, address cause) {
        CauseInfo storage c = _causes[causeKey];
        return (c.chainId, c.token, c.cause);
    }

    /// @notice A pledge's causeKeys.
    /// @param pledge The pledge.
    /// @return The keys, in watch-list order.
    function keysOf(address pledge) external view returns (bytes32[] memory) {
        return _keysOf[pledge];
    }

    /// @notice Gifts a pledge is holding, oldest first (forgiven or sent entries are left out).
    /// @param pledge The pledge.
    /// @return keys Origin keys of the held gifts.
    function heldOf(address pledge) external view returns (bytes32[] memory keys) {
        Queue memory q = _queue[pledge];
        bytes32[] memory all = new bytes32[](q.tail - q.head);
        uint256 n = 0;
        for (uint64 i = q.head; i < q.tail; i++) {
            bytes32 k = _queueKeys[pledge][i % MAX_HELD];
            if (isHeld[pledge][k]) all[n++] = k;
        }
        keys = new bytes32[](n);
        for (uint256 i = 0; i < n; i++) {
            keys[i] = all[i];
        }
    }

    /// @notice A held gift's payload.
    /// @param originKey The gift's origin key.
    /// @return The stored gift (zero values if never held).
    function heldGift(bytes32 originKey) external view returns (HeldGift memory) {
        return _heldGift[originKey];
    }

    // ---- A. PledgeCreated ------------------------------------------------------------------------------------

    /// @dev Mirrors a new pledge and subscribes to its causes, its own events and its matcher's re-approvals.
    function _onPledgeCreated(LogRecord calldata log_) internal {
        if (log_.opCode != 3) return;
        address pledge = _addr(log_.topic1);
        address matcher = _addr(log_.topic2);
        if (isPledge[pledge]) return; // duplicate delivery
        PledgeConfig memory cfg = abi.decode(log_.data, (PledgeConfig));

        isPledge[pledge] = true;
        isMatcher[matcher] = true;
        Mirror storage m = _mirror[pledge];
        m.matcher = matcher;
        _setRules(m, cfg);
        m.periodStart = _now64();
        emit PledgeMirrored(pledge, matcher);

        // Effects first; the subscriptions (external calls to SYSTEM) go out after every state write.
        uint32 live = livePledgesOf[matcher];
        _matcherPledges[matcher][live] = pledge;
        livePledgesOf[matcher] = live + 1;
        Sub[] memory subs = new Sub[](cfg.watch.length + 3);
        uint256 k = 0;
        for (uint256 i = 0; i < cfg.watch.length; i++) {
            WatchTarget memory t = cfg.watch[i];
            bytes32 key = keccak256(abi.encode(t.chainId, t.token, t.cause));
            _keysOf[pledge].push(key);
            CauseInfo storage c = _causes[key];
            uint32 n = c.count;
            _causePledges[key][n] = pledge;
            if (n == 0) {
                (c.chainId, c.token, c.cause, c.count) = (_u64(t.chainId), t.token, t.cause, 1);
                subs[k++] = _giftSub(c);
            } else {
                c.count = n + 1;
            }
        }
        subs[k++] = _feedbackSub(pledge);
        subs[k++] = _approvalSub(pledge, matcher);
        if (live == 0) subs[k++] = _refillSub(matcher);
        for (uint256 i = 0; i < k; i++) {
            _subscribe(subs[i]);
        }
    }

    // ---- B. Gift (Transfer to a watched cause) ------------------------------------------------------------------

    /// @dev Filters a Transfer and requests a `matchGift` callback for every pledge on the cause with headroom.
    function _onTransfer(LogRecord calldata log_) internal {
        // ERC-721 Transfer shares topic0 but has 4 topics and no data.
        if (log_.opCode != 3 || log_.data.length != 32) return;
        address to = _addr(log_.topic2);
        bytes32 key = keccak256(abi.encode(log_.chainId, log_.contractAddress, to));
        uint256 n = _causes[key].count;
        if (n == 0) return;
        address from = _addr(log_.topic1);
        // Self-match and mint exclusion (ADR-006): match payouts come from matchers, so they never loop.
        if (from == address(0) || from == to || isMatcher[from] || isPledge[from]) return;

        GiftLog memory g = GiftLog({
            chainId: log_.chainId,
            token: log_.contractAddress,
            from: from,
            to: to,
            amount: abi.decode(log_.data, (uint256)),
            txHash: log_.txHash,
            logIndex: log_.logIndex,
            originKey: keccak256(abi.encode(log_.chainId, log_.txHash, log_.logIndex))
        });
        for (uint256 i = 0; i < n; i++) {
            _forward(_causePledges[key][i], g);
        }
    }

    /// @dev Mirror checks for one pledge. An eligible gift is sent now, even while the pledge is short on funds: the
    ///      pledge then records it as owed on-chain and reports `MatchOwed`, which this contract holds (ADR-022). Only a
    ///      pledge low on gas has its gift held here, because a callback could push it into proxy debt.
    function _forward(address p, GiftLog memory g) internal {
        Mirror storage m = _mirror[p];
        if (m.paused || m.ended) return;
        if (_expired(m.endTime)) return;
        if (g.amount < m.minGift) return;
        if (m.circleOnly && !circle[p][g.from]) return;
        if (reserved[p][g.originKey] != 0 || isHeld[p][g.originKey]) return; // same log delivered twice
        uint256 r = _headroom(m, p, g.from, g.amount);
        if (r == 0) return; // saves a wasted, billed callback
        if (m.lowGas || _sendsLeft == 0) {
            _hold(p, g, _u64(block.timestamp + OWE_WINDOW));
            return;
        }
        _send(p, g, r);
    }

    /// @dev Reserves `r` for the gift and requests its `matchGift` callback.
    function _send(address p, GiftLog memory g, uint256 r) internal {
        Mirror storage m = _mirror[p];
        _sendsLeft -= 1;
        reserved[p][g.originKey] = r;
        m.outstanding = _u128(uint256(m.outstanding) + r);
        // Across loop iterations this follows the previous pledge's SYSTEM call; SYSTEM is the trusted system contract.
        // forge-lint: disable-next-line(reentrancy-events)
        emit GiftForwarded(p, g.originKey, g.chainId, g.txHash, g.logIndex, r);
        // One callback per eligible pledge is the design (<= MAX_PLEDGES_PER_CAUSE).
        // A flush loop updates the next held gift after this call; SYSTEM cannot re-enter (it only records requests).
        // forge-lint: disable-start(calls-loop, reentrancy-no-eth)
        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: destChainId,
                recipient: p,
                gasLimit: callbackGasLimit,
                payload: abi.encodeCall(
                    TwofoldPledge.matchGift,
                    (address(0), g.chainId, g.token, g.to, g.from, g.amount, g.txHash, g.logIndex)
                )
            })
        );
        // forge-lint: disable-end(calls-loop, reentrancy-no-eth)
    }

    /// @dev Expected match after ratio and caps, counting reservations still awaiting feedback. Rolls the period.
    function _headroom(Mirror storage m, address p, address donor, uint256 amount) internal returns (uint256 x) {
        _rollMirrorPeriod(m);
        (bool ok, uint256 product) = Math.tryMul(amount, m.ratioBps);
        x = Math.min(ok ? product / BPS : type(uint256).max, m.perGiftCap);
        uint256 out = m.outstanding;
        if (m.periodCap != 0) x = Math.min(x, _left(m.periodCap, uint256(m.periodSpent) + out));
        if (m.totalCap != 0) x = Math.min(x, _left(m.totalCap, uint256(m.totalSpent) + out));
        if (m.perDonorCap != 0) {
            DonorUse memory d = _donorUse[p][donor];
            x = Math.min(x, _left(m.perDonorCap, d.periodStart == m.periodStart ? d.spent : 0));
        }
    }

    // ---- B2. Held gifts (ADR-022) --------------------------------------------------------------------------------

    /// @dev Adds a gift to a pledge's held queue (once), keeping the latest expiry.
    function _hold(address p, GiftLog memory g, uint64 expiresAt) internal {
        if (isHeld[p][g.originKey]) return;
        Queue storage q = _queue[p];
        if (
            q.tail - q.head >= MAX_HELD || _holdsLeft == 0 || g.amount > type(uint96).max
                || g.chainId > type(uint32).max
        ) {
            // Holds run in the per-pledge gift loop after earlier SYSTEM requests; SYSTEM is trusted.
            // forge-lint: disable-next-line(reentrancy-events)
            emit HeldGiftDropped(p, g.originKey, DROP_FULL);
            return;
        }
        _holdsLeft -= 1;
        HeldGift storage h = _heldGift[g.originKey];
        if (h.expiresAt == 0) {
            // Bounds checked above; logIndex of a real log is far below 2^32.
            // forge-lint: disable-start(unsafe-typecast)
            (h.txHash, h.token, h.chainId) = (g.txHash, g.token, uint32(g.chainId));
            (h.cause, h.logIndex) = (g.to, uint32(Math.min(g.logIndex, type(uint32).max)));
            (h.donor, h.amount) = (g.from, uint96(g.amount));
            // forge-lint: disable-end(unsafe-typecast)
        }
        if (expiresAt > h.expiresAt) h.expiresAt = expiresAt;
        _queueKeys[p][q.tail % MAX_HELD] = g.originKey;
        q.tail += 1;
        isHeld[p][g.originKey] = true;
        // forge-lint: disable-next-line(reentrancy-events)
        emit GiftHeld(p, g.originKey, h.expiresAt);
    }

    /// @dev Sends up to `max` held gifts, oldest first, while the pledge can pay. Drops expired ones; stops at the first
    ///      gift the caps can't cover (later triggers retry). Loops at most MAX_HELD times.
    function _flush(address p, uint256 max) internal {
        Mirror storage m = _mirror[p];
        if (m.paused || m.ended || m.needsFunds || m.lowGas) return;
        Queue storage q = _queue[p];
        uint64 head = q.head;
        uint64 tail = q.tail;
        uint256 sent = 0;
        while (head < tail && sent < max && _sendsLeft > 0) {
            bytes32 key = _queueKeys[p][head % MAX_HELD];
            if (!isHeld[p][key]) {
                head++; // forgiven: a tombstone
                continue;
            }
            HeldGift storage h = _heldGift[key];
            // Day-scale window; validator skew is irrelevant.
            // forge-lint: disable-next-line(block-timestamp)
            if (block.timestamp > h.expiresAt) {
                isHeld[p][key] = false;
                head++;
                emit HeldGiftDropped(p, key, DROP_EXPIRED);
                continue;
            }
            GiftLog memory g = GiftLog({
                chainId: h.chainId,
                token: h.token,
                from: h.donor,
                to: h.cause,
                amount: h.amount,
                txHash: h.txHash,
                logIndex: h.logIndex,
                originKey: key
            });
            uint256 r = _headroom(m, p, g.from, g.amount);
            if (r == 0) break;
            isHeld[p][key] = false;
            head++;
            q.head = head;
            // SYSTEM is the trusted system contract; each iteration's state is written before its request.
            // forge-lint: disable-next-line(reentrancy-events)
            _send(p, g, r);
            sent++;
        }
        q.head = head;
    }

    /// @dev Drops every held gift of an ended pledge.
    function _dropHeld(address p) internal {
        Queue storage q = _queue[p];
        for (uint64 i = q.head; i < q.tail; i++) {
            bytes32 key = _queueKeys[p][i % MAX_HELD];
            if (isHeld[p][key]) {
                isHeld[p][key] = false;
                emit HeldGiftDropped(p, key, DROP_ENDED);
            }
        }
        q.head = q.tail;
    }

    /// @dev Same period arithmetic as `TwofoldPledge._rolledPeriod`.
    function _rollMirrorPeriod(Mirror storage m) internal {
        uint256 len = m.periodLength;
        uint256 start = m.periodStart;
        // Day-scale periods; validator skew is irrelevant.
        // forge-lint: disable-next-line(block-timestamp)
        if (len != 0 && block.timestamp >= start + len) {
            // Floors to whole periods on purpose, like the pledge.
            // forge-lint: disable-next-line(divide-before-multiply)
            m.periodStart = _u64(start + ((block.timestamp - start) / len) * len);
            m.periodSpent = 0;
        }
    }

    function _expired(uint64 endTime) internal view returns (bool) {
        // forge-lint: disable-next-line(block-timestamp)
        return endTime != 0 && block.timestamp > uint256(endTime) + LATE_GRACE;
    }

    function _left(uint256 cap, uint256 used) internal pure returns (uint256) {
        return cap > used ? cap - used : 0;
    }

    // ---- C. Pledge feedback ---------------------------------------------------------------------------------------

    /// @dev Reconciles the mirror from one of the pledge's own events.
    function _onPledgeEvent(LogRecord calldata log_) internal {
        address p = log_.contractAddress;
        Mirror storage m = _mirror[p];
        uint256 t = log_.topic0;
        if (t == uint256(Matched.selector)) {
            if (log_.opCode != 4) return;
            (,,,,, uint256 periodStart, uint256 periodSpent, uint256 totalSpent) =
                abi.decode(log_.data, (address, uint256, uint256, uint256, uint256, uint256, uint256, uint256));
            _release(p, m, bytes32(log_.topic1));
            m.periodStart = _u64(periodStart);
            m.periodSpent = _u128(periodSpent);
            m.totalSpent = _u128(totalSpent);
            m.needsFunds = false;
            m.shortBalance = false;
            if (m.perDonorCap != 0) _noteDonor(p, m, _addr(log_.topic3), log_.data);
            _flush(p, MAX_FLUSH_ON_MATCH);
            if (refillPending[m.matcher]) _refill(m.matcher);
        } else if (t == uint256(MatchSkipped.selector)) {
            if (log_.opCode != 4) return;
            // Decoded as uint256 so an unexpected value can never make react revert.
            (,,, uint256 reason) = abi.decode(log_.data, (uint256, uint256, uint256, uint256));
            if (reason != uint256(SkipReason.Duplicate)) _release(p, m, bytes32(log_.topic1));
            if (
                reason == uint256(SkipReason.InsufficientAllowance) || reason == uint256(SkipReason.InsufficientBalance)
            ) {
                m.needsFunds = true;
                m.shortBalance = reason == uint256(SkipReason.InsufficientBalance);
            } else if (reason == uint256(SkipReason.NotActive)) {
                m.paused = true; // the mirror missed a pause; Resumed clears it
            }
        } else if (t == uint256(MatchOwed.selector)) {
            _onOwed(p, m, log_);
        } else if (t == uint256(OwedForgiven.selector)) {
            bytes32 key = bytes32(log_.topic1);
            if (isHeld[p][key]) {
                isHeld[p][key] = false;
                emit HeldGiftDropped(p, key, DROP_FORGIVEN);
            }
        } else if (t == uint256(GasLow.selector)) {
            m.lowGas = true;
        } else if (t == uint256(TankToppedUp.selector)) {
            m.lowGas = false;
            _flush(p, MAX_FLUSH);
        } else if (t == uint256(Paused.selector)) {
            m.paused = true;
        } else if (t == uint256(Resumed.selector)) {
            // resume / refresh: also the recovery path for reservations whose callbacks never arrived (ADR-020).
            m.paused = false;
            m.needsFunds = false;
            m.shortBalance = false;
            m.lowGas = false;
            m.outstanding = 0;
            _flush(p, MAX_FLUSH);
        } else if (t == uint256(ConfigUpdated.selector)) {
            _setRules(m, abi.decode(log_.data, (PledgeConfig)));
        } else if (t == uint256(Exhausted.selector)) {
            _end(p, m);
        } else if (t == uint256(Closed.selector)) {
            bool firstClose = !m.closed;
            m.closed = true;
            _end(p, m);
            if (firstClose) {
                _unsubscribe(_feedbackSub(p));
                _unsubscribe(_approvalSub(p, m.matcher));
            }
        } else if (t == uint256(CircleUpdated.selector)) {
            (address[] memory add, address[] memory remove) = abi.decode(log_.data, (address[], address[]));
            for (uint256 i = 0; i < add.length; i++) {
                circle[p][add[i]] = true;
            }
            for (uint256 i = 0; i < remove.length; i++) {
                circle[p][remove[i]] = false;
            }
        }
    }

    /// @dev Removes an ended pledge from each of its causes and from its matcher's live list; unsubscribes a cause's
    ///      Transfer feed (or the matcher's refill feed) when its last pledge leaves, with the stored tuple so the
    ///      arguments match the subscription exactly (FR-10). Held gifts are dropped.
    function _end(address p, Mirror storage m) internal {
        if (m.ended) return;
        m.ended = true;
        m.outstanding = 0;
        _dropHeld(p);
        bytes32[] storage keys = _keysOf[p];
        // Effects first; unsubscribes (external calls to SYSTEM) go out after every state write.
        Sub[] memory unsubs = new Sub[](keys.length + 1);
        uint256 k = 0;
        if (_removeFromMatcher(m.matcher, p)) unsubs[k++] = _refillSub(m.matcher);
        for (uint256 i = 0; i < keys.length; i++) {
            bytes32 key = keys[i];
            CauseInfo storage c = _causes[key];
            uint32 n = c.count;
            for (uint32 j = 0; j < n; j++) {
                if (_causePledges[key][j] == p) {
                    _causePledges[key][j] = _causePledges[key][n - 1];
                    delete _causePledges[key][n - 1];
                    c.count = n - 1;
                    if (n == 1) unsubs[k++] = _giftSub(c);
                    break;
                }
            }
        }
        for (uint256 i = 0; i < k; i++) {
            _unsubscribe(unsubs[i]);
        }
    }

    /// @dev Frees the reservation made for `originKey`, if any.
    function _release(address p, Mirror storage m, bytes32 originKey) internal {
        uint256 r = reserved[p][originKey];
        if (r == 0) return;
        reserved[p][originKey] = 0;
        uint256 out = m.outstanding;
        m.outstanding = _u128(out > r ? out - r : 0);
    }

    /// @dev Holds a gift the pledge reported as owed (short funds), until `owedUntil`.
    function _onOwed(address p, Mirror storage m, LogRecord calldata log_) internal {
        if (log_.opCode != 4) return;
        (address token, address cause, uint256 txHash, uint256 logIndex, uint256 amount, uint64 owedUntil) =
            abi.decode(log_.data, (address, address, uint256, uint256, uint256, uint64));
        bytes32 key = bytes32(log_.topic1);
        _release(p, m, key);
        GiftLog memory g = GiftLog({
            chainId: log_.topic2,
            token: token,
            from: _addr(log_.topic3),
            to: cause,
            amount: amount,
            txHash: txHash,
            logIndex: logIndex,
            originKey: key
        });
        _hold(p, g, owedUntil);
    }

    /// @dev Adds a match to the donor's spend in the mirror's period.
    function _noteDonor(address p, Mirror storage m, address donor, bytes calldata data) internal {
        (,,,, uint256 matchAmount,,,) =
            abi.decode(data, (address, uint256, uint256, uint256, uint256, uint256, uint256, uint256));
        DonorUse storage d = _donorUse[p][donor];
        uint256 prev = d.periodStart == m.periodStart ? d.spent : 0;
        d.periodStart = m.periodStart;
        d.spent = _u128(prev + matchAmount);
    }

    /// @dev Removes `p` from its matcher's live list; true if it was the last one (drop the refill subscription).
    function _removeFromMatcher(address matcher, address p) internal returns (bool last) {
        uint32 n = livePledgesOf[matcher];
        for (uint32 i = 0; i < n; i++) {
            if (_matcherPledges[matcher][i] == p) {
                _matcherPledges[matcher][i] = _matcherPledges[matcher][n - 1];
                delete _matcherPledges[matcher][n - 1];
                livePledgesOf[matcher] = n - 1;
                return n == 1;
            }
        }
    }

    // ---- D. Re-approval and refills -------------------------------------------------------------------------------

    /// @dev A matcher's non-zero USDC approval to its pledge clears an allowance shortfall and sends held gifts (FR-09).
    function _onApproval(LogRecord calldata log_) internal {
        if (log_.opCode != 3 || log_.data.length != 32) return;
        address spender = _addr(log_.topic2);
        if (!isPledge[spender]) return;
        Mirror storage m = _mirror[spender];
        if (m.matcher != _addr(log_.topic1) || abi.decode(log_.data, (uint256)) == 0) return;
        if (m.shortBalance) return; // an approval does not fix a balance shortfall
        m.needsFunds = false;
        _flush(spender, MAX_FLUSH);
    }

    /// @dev USDC arriving in a matcher's wallet on the destination chain clears a balance shortfall on each of its live
    ///      pledges and sends their held gifts. No button, no keeper (ADR-022).
    function _onMatcherRefill(LogRecord calldata log_) internal {
        if (log_.opCode != 3 || log_.data.length != 32) return;
        address matcher = _addr(log_.topic2);
        if (livePledgesOf[matcher] == 0 || abi.decode(log_.data, (uint256)) == 0) return;
        _refill(matcher);
    }

    /// @dev Clears the balance shortfall of each of the matcher's live pledges and sends their held gifts, within the
    ///      per-react budget. If the budget runs out, the rest continues on the next `Matched` (`refillPending`).
    function _refill(address matcher) internal {
        uint32 n = livePledgesOf[matcher];
        for (uint32 i = 0; i < n; i++) {
            address p = _matcherPledges[matcher][i];
            Mirror storage m = _mirror[p];
            if (!m.needsFunds || !m.shortBalance) continue;
            if (_sendsLeft == 0) {
                refillPending[matcher] = true;
                return;
            }
            m.needsFunds = false;
            m.shortBalance = false;
            _flush(p, MAX_FLUSH);
        }
        refillPending[matcher] = false;
    }

    /// @dev Copies the editable rule fields into the mirror (amounts saturate at uint128).
    function _setRules(Mirror storage m, PledgeConfig memory cfg) internal {
        m.circleOnly = cfg.circleOnly;
        m.ratioBps = cfg.ratioBps;
        m.periodLength = cfg.periodLength;
        m.perGiftCap = _u128(cfg.perGiftCap);
        m.periodCap = _u128(cfg.periodCap);
        m.totalCap = _u128(cfg.totalCap);
        m.minGift = _u128(cfg.minGift);
        m.endTime = cfg.endTime;
        m.perDonorCap = _u128(cfg.perDonorCap);
    }

    // ---- Subscription tuples (the only places they are built) ---------------------------------------------------

    /// @dev Every factory event (PledgeCreated, SponsorRegistered; the rest are ignored) in one subscription.
    function _factorySub(address factory_) internal view returns (Sub memory) {
        return Sub(destChainId, factory_, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    function _giftSub(CauseInfo storage c) internal view returns (Sub memory) {
        return Sub(c.chainId, c.token, TRANSFER_TOPIC, REACTIVE_IGNORE, uint256(uint160(c.cause)), REACTIVE_IGNORE);
    }

    function _feedbackSub(address pledge) internal view returns (Sub memory) {
        return Sub(destChainId, pledge, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
    }

    function _refillSub(address matcher) internal view returns (Sub memory) {
        return Sub(destChainId, destUsdc, TRANSFER_TOPIC, REACTIVE_IGNORE, uint256(uint160(matcher)), REACTIVE_IGNORE);
    }

    function _approvalSub(address pledge, address matcher) internal view returns (Sub memory) {
        return Sub(
            destChainId, destUsdc, APPROVAL_TOPIC, uint256(uint160(matcher)), uint256(uint160(pledge)), REACTIVE_IGNORE
        );
    }

    // SYSTEM is the fixed Reactive system contract; calling it per watch target is the design (<= 6 targets).
    function _subscribe(Sub memory s) internal {
        // forge-lint: disable-next-line(calls-loop)
        SYSTEM.subscribe(s.chainId, s.contractAddress, s.topic0, s.topic1, s.topic2, s.topic3);
    }

    function _unsubscribe(Sub memory s) internal {
        // forge-lint: disable-next-line(calls-loop)
        SYSTEM.unsubscribe(s.chainId, s.contractAddress, s.topic0, s.topic1, s.topic2, s.topic3);
    }

    /// @dev Saturating cast for mirror amounts.
    function _u128(uint256 x) internal pure returns (uint128) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return x > type(uint128).max ? type(uint128).max : uint128(x);
    }

    /// @dev An indexed `address` topic is the address left-padded to 32 bytes; taking the low 160 bits is exact.
    function _addr(uint256 topic) internal pure returns (address) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return address(uint160(topic));
    }

    /// @dev block.timestamp fits in uint64 for the next ~500 billion years.
    function _now64() internal view returns (uint64) {
        return _u64(block.timestamp);
    }

    /// @dev Saturating cast for timestamps.
    function _u64(uint256 x) internal pure returns (uint64) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return x > type(uint64).max ? type(uint64).max : uint64(x);
    }
}
