"use client";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { formatEther } from "viem";
import { api } from "@/lib/api";

export default function Profile() {
  const { address } = useAccount();
  const { data } = useQuery({
    queryKey: ["profile", address],
    queryFn: () => api.get(`profile?viewer=${address}`).json<any>(),
    enabled: Boolean(address),
  });
  if (!address) return <main className="p-6">Connect wallet.</main>;
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-xl font-bold">Profile</h1>
      <h2 className="mt-4 text-sm uppercase text-neutral-400">ELO</h2>
      <ul>{(data?.elo ?? []).map((e: any) => <li key={e.gameType}>{e.gameType}: {e.rating}</li>)}</ul>
      <h2 className="mt-4 text-sm uppercase text-neutral-400">Matches</h2>
      <ul className="space-y-1 text-sm">
        {(data?.matches ?? []).map((m: any) => (
          <li key={m.id} className="font-mono">
            {m.gameType} · {m.status} · {formatEther(BigInt(m.stakeWei))} ETH
            {m.winner && ` · winner ${m.winner.slice(0, 8)}…`}
          </li>
        ))}
      </ul>
    </main>
  );
}
