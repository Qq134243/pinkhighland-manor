// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ProvenanceRegistry — timestamped fingerprints for wishes and AI-written text
/// @notice Anyone can anchor the keccak256 hash of a piece of content once. The content itself stays off chain
///         (a wish can stay private), but later anyone holding the text can prove it existed at that time,
///         unchanged, and who anchored it.
///         Kinds: 1 = wish letter, 2 = AI butler answer, 3 = keepsake card image, 4 = other.
///         For AI answers the manor server anchors them, and `ref` names the model, e.g. "Qwen/Qwen3-32B".
contract ProvenanceRegistry {
    uint8 public constant KIND_WISH = 1;
    uint8 public constant KIND_AI_ANSWER = 2;
    uint8 public constant KIND_KEEPSAKE = 3;
    uint8 public constant KIND_OTHER = 4;

    struct Record {
        address author;
        uint64 anchoredAt;
        uint8 kind;
        string ref;
    }

    mapping(bytes32 => Record) private _records;
    uint256 public totalAnchored;

    event Anchored(bytes32 indexed contentHash, uint8 indexed kind, address indexed author, string ref);

    error AlreadyAnchored();
    error BadKind();
    error ZeroHash();
    error RefTooLong();

    function anchor(bytes32 contentHash, uint8 kind, string calldata ref) external {
        if (contentHash == bytes32(0)) revert ZeroHash();
        if (kind < KIND_WISH || kind > KIND_OTHER) revert BadKind();
        if (bytes(ref).length > 96) revert RefTooLong();
        if (_records[contentHash].anchoredAt != 0) revert AlreadyAnchored();
        _records[contentHash] = Record(msg.sender, uint64(block.timestamp), kind, ref);
        unchecked { totalAnchored += 1; }
        emit Anchored(contentHash, kind, msg.sender, ref);
    }

    /// @return found false when the hash was never anchored
    function verify(bytes32 contentHash) external view returns (bool found, Record memory record) {
        record = _records[contentHash];
        found = record.anchoredAt != 0;
    }
}
