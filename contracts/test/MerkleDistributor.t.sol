// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {RewardToken} from "../src/RewardToken.sol";
import {MerkleDistributor} from "../src/MerkleDistributor.sol";

contract MerkleDistributorTest is Test {
    RewardToken token;
    MerkleDistributor dist;
    address alice = address(0xA11CE);

    // single-leaf tree: root == leaf, empty proof
    function _leaf(uint256 index, address acct, uint256 amt) internal pure returns (bytes32) {
        return keccak256(bytes.concat(keccak256(abi.encode(index, acct, amt))));
    }

    function setUp() public {
        token = new RewardToken();
        dist = new MerkleDistributor(token);
        token.mint(address(dist), 1000 ether);
    }

    function test_claimSingleLeaf() public {
        bytes32 root = _leaf(0, alice, 5 ether);
        dist.setRoot(0, 1, root);
        bytes32[] memory proof = new bytes32[](0);
        dist.claim(0, 1, 0, alice, 5 ether, proof);
        assertEq(token.balanceOf(alice), 5 ether);
        assertTrue(dist.isClaimed(0, 1, 0));
    }

    function test_doubleClaimReverts() public {
        bytes32 root = _leaf(0, alice, 5 ether);
        dist.setRoot(0, 1, root);
        bytes32[] memory proof = new bytes32[](0);
        dist.claim(0, 1, 0, alice, 5 ether, proof);
        vm.expectRevert(MerkleDistributor.AlreadyClaimed.selector);
        dist.claim(0, 1, 0, alice, 5 ether, proof);
    }

    function test_setRootTwiceReverts() public {
        dist.setRoot(0, 1, bytes32(uint256(1)));
        vm.expectRevert(MerkleDistributor.RootAlreadySet.selector);
        dist.setRoot(0, 1, bytes32(uint256(2)));
    }
}
