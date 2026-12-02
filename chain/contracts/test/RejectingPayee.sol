// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Test helper only (not deployed): a payee that refuses MEC until told otherwise.
interface IWithdraw { function withdraw() external; }

contract RejectingPayee {
    bool public accept;
    function setAccept(bool a) external { accept = a; }
    function pull(address splitter) external { IWithdraw(splitter).withdraw(); }
    receive() external payable { require(accept, "no thanks"); }
}
