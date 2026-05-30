"use client";
import { useWriteContract } from "wagmi";
import { DISTRIBUTOR_ABI, DISTRIBUTOR_ADDRESS, GAME_TYPE_ID } from "@/lib/contracts";

export function useClaim() {
  const { writeContractAsync } = useWriteContract();
  return (game: "ecard" | "rps", week: number, index: number, account: `0x${string}`, amount: string, proof: `0x${string}`[]) =>
    writeContractAsync({
      address: DISTRIBUTOR_ADDRESS, abi: DISTRIBUTOR_ABI, functionName: "claim",
      args: [GAME_TYPE_ID[game], week, BigInt(index), account, BigInt(amount), proof],
    });
}
