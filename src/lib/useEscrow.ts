"use client";
import { useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { ESCROW_ABI, ESCROW_ADDRESS, GAME_TYPE_ID } from "@/lib/contracts";

export function useEscrow() {
  const { writeContractAsync } = useWriteContract();
  return {
    create: (id: `0x${string}`, game: "ecard" | "rps", stakeEth: string) =>
      writeContractAsync({ address: ESCROW_ADDRESS, abi: ESCROW_ABI, functionName: "createMatch",
        args: [id, GAME_TYPE_ID[game]], value: parseEther(stakeEth) }),
    adjust: (id: `0x${string}`, stakeEth: string) =>
      writeContractAsync({ address: ESCROW_ADDRESS, abi: ESCROW_ABI, functionName: "adjustStake",
        args: [id], value: parseEther(stakeEth) }),
    cancel: (id: `0x${string}`) =>
      writeContractAsync({ address: ESCROW_ADDRESS, abi: ESCROW_ABI, functionName: "cancelMatch", args: [id] }),
    join: (id: `0x${string}`, stakeWei: bigint) =>
      writeContractAsync({ address: ESCROW_ADDRESS, abi: ESCROW_ABI, functionName: "joinMatch",
        args: [id], value: stakeWei }),
  };
}
