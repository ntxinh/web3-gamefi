import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

export type RewardLeaf = { index: number; account: `0x${string}`; amount: string };

export function buildTree(leaves: RewardLeaf[]) {
  const tree = StandardMerkleTree.of(
    leaves.map((l) => [BigInt(l.index), l.account, BigInt(l.amount)]),
    ["uint256", "address", "uint256"],
  );
  return tree;
}

export function proofFor(tree: ReturnType<typeof buildTree>, account: `0x${string}`) {
  for (const [i, v] of tree.entries()) {
    if ((v[1] as string).toLowerCase() === account.toLowerCase()) {
      return { index: Number(v[0]), amount: (v[2] as bigint).toString(), proof: tree.getProof(i) };
    }
  }
  return null;
}
