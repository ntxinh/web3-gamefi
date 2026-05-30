// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract MerkleDistributor is Ownable {
    IERC20 public immutable token;
    mapping(bytes32 => bytes32) public roots;                       // epochKey => root
    mapping(bytes32 => mapping(uint256 => uint256)) private claimedBitMap;

    event RootSet(uint8 indexed gameType, uint64 indexed week, bytes32 root);
    event Claimed(uint8 indexed gameType, uint64 indexed week, uint256 index, address account, uint256 amount);

    error RootAlreadySet();
    error NoRoot();
    error AlreadyClaimed();
    error BadProof();
    error TransferFailed();

    constructor(IERC20 _token) Ownable(msg.sender) {
        token = _token;
    }

    function epochKey(uint8 gameType, uint64 week) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(gameType, week));
    }

    function setRoot(uint8 gameType, uint64 week, bytes32 root) external onlyOwner {
        bytes32 k = epochKey(gameType, week);
        if (roots[k] != bytes32(0)) revert RootAlreadySet();
        roots[k] = root;
        emit RootSet(gameType, week, root);
    }

    function isClaimed(uint8 gameType, uint64 week, uint256 index) public view returns (bool) {
        bytes32 k = epochKey(gameType, week);
        uint256 word = index / 256;
        uint256 bit = index % 256;
        return (claimedBitMap[k][word] >> bit) & 1 == 1;
    }

    function claim(
        uint8 gameType,
        uint64 week,
        uint256 index,
        address account,
        uint256 amount,
        bytes32[] calldata proof
    ) external {
        bytes32 k = epochKey(gameType, week);
        if (roots[k] == bytes32(0)) revert NoRoot();
        if (isClaimed(gameType, week, index)) revert AlreadyClaimed();
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(index, account, amount))));
        if (!MerkleProof.verify(proof, roots[k], leaf)) revert BadProof();
        uint256 word = index / 256;
        uint256 bit = index % 256;
        claimedBitMap[k][word] |= (1 << bit);
        emit Claimed(gameType, week, index, account, amount);
        if (!token.transfer(account, amount)) revert TransferFailed();
    }
}
