// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ECardEscrow} from "../src/ECardEscrow.sol";

contract ECardEscrowTest is Test {
    ECardEscrow escrow;
    address oracle = address(0xACE);
    address fee = address(0xFEE);
    address alice = address(0xA11CE);
    address bob = address(0xB0B);
    bytes32 constant ID = keccak256("m1");

    function setUp() public {
        escrow = new ECardEscrow(oracle, fee);
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    function test_createAndJoinLocksFunds() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        vm.prank(bob);
        escrow.joinMatch{value: 0.01 ether}(ID);
        assertEq(address(escrow).balance, 0.02 ether);
    }

    function test_joinWrongStakeReverts() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        vm.prank(bob);
        vm.expectRevert(ECardEscrow.StakeMismatch.selector);
        escrow.joinMatch{value: 0.02 ether}(ID);
    }

    function test_adjustStakeRefundsOld() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        uint256 before = alice.balance;
        vm.prank(alice);
        escrow.adjustStake{value: 0.05 ether}(ID);
        // paid 0.05, got 0.01 back => net -0.04
        assertEq(alice.balance, before - 0.04 ether);
        (, , uint256 stake, , , ) = escrow.matches(ID);
        assertEq(stake, 0.05 ether);
    }

    function test_cancelRefundsCreator() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        uint256 before = alice.balance;
        vm.prank(alice);
        escrow.cancelMatch(ID);
        assertEq(alice.balance, before + 0.01 ether);
    }

    function test_settlePaysWinnerAndFee() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        vm.prank(bob);
        escrow.joinMatch{value: 0.01 ether}(ID);
        uint256 bobBefore = bob.balance;
        vm.prank(oracle);
        escrow.settleMatch(ID, bob);
        // pot 0.02, fee 10% = 0.002, winner 0.018
        assertEq(fee.balance, 0.002 ether);
        assertEq(bob.balance, bobBefore + 0.018 ether);
    }

    function test_settleOnlyOracle() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        vm.prank(bob);
        escrow.joinMatch{value: 0.01 ether}(ID);
        vm.prank(alice);
        vm.expectRevert(ECardEscrow.NotOracle.selector);
        escrow.settleMatch(ID, alice);
    }

    function test_refundAfterTimeout() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        vm.prank(bob);
        escrow.joinMatch{value: 0.01 ether}(ID);
        vm.warp(block.timestamp + 7 hours);
        uint256 aB = alice.balance;
        uint256 bB = bob.balance;
        escrow.refundMatch(ID);
        assertEq(alice.balance, aB + 0.01 ether);
        assertEq(bob.balance, bB + 0.01 ether);
    }

    function test_refundBeforeTimeoutReverts() public {
        vm.prank(alice);
        escrow.createMatch{value: 0.01 ether}(ID, 0);
        vm.prank(bob);
        escrow.joinMatch{value: 0.01 ether}(ID);
        vm.expectRevert(ECardEscrow.TimeoutNotReached.selector);
        escrow.refundMatch(ID);
    }
}
