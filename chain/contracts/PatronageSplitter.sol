// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title PatronageSplitter — support an artwork, split the payment instantly
/// @notice The manor sets, per artwork, who gets paid and in what share (basis points, sum = 10000),
///         e.g. artist 8000 / manor 1500 / curator 500. A visitor calls `support` with native MEC;
///         the contract pays every payee in the same transaction.
///         If a payee cannot receive (e.g. a contract that rejects MEC), its share is kept
///         for it and can be pulled later with `withdraw` — one bad payee never blocks a payment.
/// @dev On ME Network the EVM denom is umec: msg.value is counted in umec (1 MEC = 1e8 umec).
contract PatronageSplitter {
    uint256 public constant MAX_PAYEES = 5;
    uint16 public constant TOTAL_BPS = 10000;

    struct Split {
        address[] payees;
        uint16[] bps;
        bool active;
        uint256 totalReceived;
        uint256 supportCount;
    }

    address public owner;
    mapping(bytes32 => Split) private _splits; // keccak256(artworkKey) => split
    mapping(address => uint256) public owed;   // shares that could not be pushed
    uint256 private _lock = 1;

    event SplitSet(bytes32 indexed keyHash, string artworkKey, address[] payees, uint16[] bps);
    event SplitActive(bytes32 indexed keyHash, bool active);
    event Supported(bytes32 indexed keyHash, string artworkKey, address indexed supporter, uint256 amount, string message);
    event Paid(bytes32 indexed keyHash, address indexed payee, uint256 amount);
    event Owed(bytes32 indexed keyHash, address indexed payee, uint256 amount);
    event Withdrawn(address indexed payee, uint256 amount);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error BadSplit();
    error UnknownArtwork();
    error ZeroValue();
    error Reentrancy();
    error NothingOwed();
    error WithdrawFailed();
    error ZeroAddress();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    function keyHash(string memory artworkKey) public pure returns (bytes32) {
        return keccak256(bytes(artworkKey));
    }

    // ── admin ──────────────────────────────────────────────────

    function setSplit(string calldata artworkKey, address[] calldata payees, uint16[] calldata bps) external onlyOwner {
        uint256 n = payees.length;
        if (n == 0 || n > MAX_PAYEES || n != bps.length) revert BadSplit();
        uint256 sum;
        for (uint256 i; i < n; i++) {
            if (payees[i] == address(0) || bps[i] == 0) revert BadSplit();
            sum += bps[i];
        }
        if (sum != TOTAL_BPS) revert BadSplit();
        bytes32 h = keyHash(artworkKey);
        Split storage s = _splits[h];
        s.payees = payees;
        s.bps = bps;
        s.active = true;
        emit SplitSet(h, artworkKey, payees, bps);
        emit SplitActive(h, true);
    }

    function setActive(string calldata artworkKey, bool active) external onlyOwner {
        bytes32 h = keyHash(artworkKey);
        if (_splits[h].payees.length == 0) revert UnknownArtwork();
        _splits[h].active = active;
        emit SplitActive(h, active);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    // ── visitors ───────────────────────────────────────────────

    /// @param message optional short public message to the artist (keep it short: it is stored in the event log)
    function support(string calldata artworkKey, string calldata message) external payable nonReentrant {
        if (msg.value == 0) revert ZeroValue();
        bytes32 h = keyHash(artworkKey);
        Split storage s = _splits[h];
        if (!s.active) revert UnknownArtwork();

        s.totalReceived += msg.value;
        s.supportCount += 1;
        emit Supported(h, artworkKey, msg.sender, msg.value, message);

        uint256 n = s.payees.length;
        uint256 left = msg.value;
        for (uint256 i; i < n; i++) {
            // the last payee takes the rounding remainder, so nothing is ever stuck
            uint256 amount = i == n - 1 ? left : (msg.value * s.bps[i]) / TOTAL_BPS;
            left -= amount;
            address payee = s.payees[i];
            (bool ok, ) = payee.call{value: amount, gas: 30000}("");
            if (ok) {
                emit Paid(h, payee, amount);
            } else {
                owed[payee] += amount;
                emit Owed(h, payee, amount);
            }
        }
    }

    function withdraw() external nonReentrant {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert WithdrawFailed();
        emit Withdrawn(msg.sender, amount);
    }

    // ── reads ──────────────────────────────────────────────────

    function splitOf(string calldata artworkKey)
        external
        view
        returns (address[] memory payees, uint16[] memory bps, bool active, uint256 totalReceived, uint256 supportCount)
    {
        Split storage s = _splits[keyHash(artworkKey)];
        return (s.payees, s.bps, s.active, s.totalReceived, s.supportCount);
    }
}
