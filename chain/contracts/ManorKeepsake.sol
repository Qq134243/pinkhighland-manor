// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ManorKeepsake — soulbound "proof of visit" cards for PinkHighland Manor
/// @notice One token = one keepsake card a visitor made in front of an artwork.
///         Tokens cannot be transferred (ERC-5192 "locked").
///         Two ways to mint:
///         - `mint`: the visitor signs with their own wallet (meId left empty).
///         - `mintFor`: the manor server (a minter) mints for the visitor after it has
///           looked up the visitor's ME ID on the ME Hub (kyc module). The ME ID is stored on the card.
///         Only hashes of the card image and the visitor's note go on chain, never the note text.
contract ManorKeepsake {
    struct Card {
        string artworkKey;   // collection key in the manor, e.g. "works/necklace-01"
        bytes32 imageHash;   // keccak256 of the rendered card PNG
        bytes32 noteHash;    // keccak256 of the visitor's note (text stays off chain)
        string meId;         // ME ID (DID number) of the visitor; empty when self-minted
        uint64 mintedAt;
    }

    string public constant name = "PinkHighland Manor Keepsake";
    string public constant symbol = "PHMK";

    address public owner;
    string public baseURI;
    uint256 public totalSupply;

    mapping(address => bool) public isMinter;
    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => Card) private _cards;

    // ERC-721
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    // ERC-5192
    event Locked(uint256 tokenId);
    event KeepsakeMinted(uint256 indexed tokenId, address indexed visitor, string artworkKey, string meId);
    event MinterSet(address indexed minter, bool allowed);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error NotMinter();
    error Soulbound();
    error NoSuchToken();
    error ZeroAddress();
    error EmptyArtwork();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(string memory baseURI_) {
        owner = msg.sender;
        baseURI = baseURI_;
        isMinter[msg.sender] = true;
        emit OwnershipTransferred(address(0), msg.sender);
        emit MinterSet(msg.sender, true);
    }

    // ── minting ────────────────────────────────────────────────

    function mint(string calldata artworkKey, bytes32 imageHash, bytes32 noteHash) external returns (uint256) {
        return _mint(msg.sender, artworkKey, imageHash, noteHash, "");
    }

    function mintFor(address to, string calldata artworkKey, bytes32 imageHash, bytes32 noteHash, string calldata meId)
        external
        returns (uint256)
    {
        if (!isMinter[msg.sender]) revert NotMinter();
        return _mint(to, artworkKey, imageHash, noteHash, meId);
    }

    function _mint(address to, string memory artworkKey, bytes32 imageHash, bytes32 noteHash, string memory meId)
        private
        returns (uint256 tokenId)
    {
        if (to == address(0)) revert ZeroAddress();
        if (bytes(artworkKey).length == 0) revert EmptyArtwork();
        tokenId = ++totalSupply;
        _owners[tokenId] = to;
        unchecked { _balances[to] += 1; }
        _cards[tokenId] = Card(artworkKey, imageHash, noteHash, meId, uint64(block.timestamp));
        emit Transfer(address(0), to, tokenId);
        emit Locked(tokenId);
        emit KeepsakeMinted(tokenId, to, artworkKey, meId);
    }

    // ── reads ──────────────────────────────────────────────────

    function card(uint256 tokenId) external view returns (Card memory) {
        if (_owners[tokenId] == address(0)) revert NoSuchToken();
        return _cards[tokenId];
    }

    function balanceOf(address who) external view returns (uint256) {
        if (who == address(0)) revert ZeroAddress();
        return _balances[who];
    }

    function ownerOf(uint256 tokenId) public view returns (address o) {
        o = _owners[tokenId];
        if (o == address(0)) revert NoSuchToken();
    }

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        ownerOf(tokenId);
        return string.concat(baseURI, _toString(tokenId));
    }

    /// ERC-5192: every keepsake is locked forever.
    function locked(uint256 tokenId) external view returns (bool) {
        ownerOf(tokenId);
        return true;
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 // ERC-165
            || id == 0x80ac58cd // ERC-721
            || id == 0x5b5e139f // ERC-721 Metadata
            || id == 0xb45a3c0e; // ERC-5192
    }

    // ── soulbound: every transfer / approval path reverts ─────

    function transferFrom(address, address, uint256) external pure { revert Soulbound(); }
    function safeTransferFrom(address, address, uint256) external pure { revert Soulbound(); }
    function safeTransferFrom(address, address, uint256, bytes calldata) external pure { revert Soulbound(); }
    function approve(address, uint256) external pure { revert Soulbound(); }
    function setApprovalForAll(address, bool) external pure { revert Soulbound(); }
    function getApproved(uint256) external pure returns (address) { return address(0); }
    function isApprovedForAll(address, address) external pure returns (bool) { return false; }

    // ── admin ──────────────────────────────────────────────────

    function setMinter(address minter, bool allowed) external onlyOwner {
        isMinter[minter] = allowed;
        emit MinterSet(minter, allowed);
    }

    function setBaseURI(string calldata baseURI_) external onlyOwner {
        baseURI = baseURI_;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function _toString(uint256 v) private pure returns (string memory) {
        if (v == 0) return "0";
        uint256 len;
        for (uint256 t = v; t != 0; t /= 10) len++;
        bytes memory b = new bytes(len);
        while (v != 0) {
            b[--len] = bytes1(uint8(48 + (v % 10)));
            v /= 10;
        }
        return string(b);
    }
}
