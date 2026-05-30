// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract ECardEscrow is ReentrancyGuard, Ownable {
    enum Status { NONE, OPEN, LOCKED, SETTLED, REFUNDED }

    struct Match {
        address creator;
        address opponent;
        uint256 stake;   // per-player stake (wei)
        Status status;
        uint8 gameType;  // 0=ecard, 1=rps (label only)
        uint64 lockedAt;
    }

    address public oracle;
    address public feeRecipient;
    uint16 public constant FEE_BPS = 1000; // 10%
    uint64 public refundTimeout = 6 hours;

    mapping(bytes32 => Match) public matches;

    event MatchCreated(bytes32 indexed id, address indexed creator, uint256 stake, uint8 gameType);
    event StakeAdjusted(bytes32 indexed id, uint256 newStake);
    event MatchJoined(bytes32 indexed id, address indexed opponent);
    event MatchSettled(bytes32 indexed id, address indexed winner, uint256 winnerAmount, uint256 fee);
    event MatchCancelled(bytes32 indexed id);
    event MatchRefunded(bytes32 indexed id);

    error NotOracle();
    error BadStatus();
    error NotCreator();
    error StakeMismatch();
    error AlreadyExists();
    error ZeroStake();
    error TimeoutNotReached();
    error BadWinner();
    error TransferFailed();

    modifier onlyOracle() {
        if (msg.sender != oracle) revert NotOracle();
        _;
    }

    constructor(address _oracle, address _feeRecipient) Ownable(msg.sender) {
        oracle = _oracle;
        feeRecipient = _feeRecipient;
    }

    function setOracle(address a) external onlyOwner { oracle = a; }
    function setFeeRecipient(address a) external onlyOwner { feeRecipient = a; }
    function setRefundTimeout(uint64 t) external onlyOwner { refundTimeout = t; }

    function createMatch(bytes32 id, uint8 gameType) external payable {
        if (msg.value == 0) revert ZeroStake();
        Match storage m = matches[id];
        if (m.status != Status.NONE) revert AlreadyExists();
        m.creator = msg.sender;
        m.stake = msg.value;
        m.status = Status.OPEN;
        m.gameType = gameType;
        emit MatchCreated(id, msg.sender, msg.value, gameType);
    }

    function adjustStake(bytes32 id) external payable nonReentrant {
        if (msg.value == 0) revert ZeroStake();
        Match storage m = matches[id];
        if (m.status != Status.OPEN) revert BadStatus();
        if (msg.sender != m.creator) revert NotCreator();
        uint256 old = m.stake;
        m.stake = msg.value;
        emit StakeAdjusted(id, msg.value);
        (bool ok, ) = msg.sender.call{value: old}("");
        if (!ok) revert TransferFailed();
    }

    function cancelMatch(bytes32 id) external nonReentrant {
        Match storage m = matches[id];
        if (m.status != Status.OPEN) revert BadStatus();
        if (msg.sender != m.creator) revert NotCreator();
        uint256 amt = m.stake;
        m.status = Status.REFUNDED;
        emit MatchCancelled(id);
        (bool ok, ) = msg.sender.call{value: amt}("");
        if (!ok) revert TransferFailed();
    }

    function joinMatch(bytes32 id) external payable {
        Match storage m = matches[id];
        if (m.status != Status.OPEN) revert BadStatus();
        if (msg.value != m.stake) revert StakeMismatch();
        m.opponent = msg.sender;
        m.status = Status.LOCKED;
        m.lockedAt = uint64(block.timestamp);
        emit MatchJoined(id, msg.sender);
    }

    function settleMatch(bytes32 id, address winner) external onlyOracle nonReentrant {
        Match storage m = matches[id];
        if (m.status != Status.LOCKED) revert BadStatus();
        if (winner != m.creator && winner != m.opponent) revert BadWinner();
        uint256 pot = m.stake * 2;
        uint256 fee = (pot * FEE_BPS) / 10000;
        uint256 win = pot - fee;
        m.status = Status.SETTLED;
        emit MatchSettled(id, winner, win, fee);
        (bool f1, ) = feeRecipient.call{value: fee}("");
        if (!f1) revert TransferFailed();
        (bool f2, ) = winner.call{value: win}("");
        if (!f2) revert TransferFailed();
    }

    function refundMatch(bytes32 id) external nonReentrant {
        Match storage m = matches[id];
        if (m.status != Status.LOCKED) revert BadStatus();
        if (block.timestamp < m.lockedAt + refundTimeout) revert TimeoutNotReached();
        uint256 amt = m.stake;
        m.status = Status.REFUNDED;
        emit MatchRefunded(id);
        (bool a, ) = m.creator.call{value: amt}("");
        if (!a) revert TransferFailed();
        (bool b, ) = m.opponent.call{value: amt}("");
        if (!b) revert TransferFailed();
    }
}
