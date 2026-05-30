"use client";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { api } from "@/lib/api";
import { useClaim } from "@/lib/useClaim";

export default function Leaderboard({ params }: { params: Promise<{ game: string }> }) {
  const { game } = use(params);
  const { address } = useAccount();
  const claim = useClaim();
  const week = Number(new URLSearchParams(typeof window !== "undefined" ? window.location.search : "").get("week") ?? "0");

  const { data: board } = useQuery({
    queryKey: ["lb", game],
    queryFn: () => api.get(`leaderboard/${game}`).json<any[]>(),
    refetchInterval: 10000,
  });
  const { data: reward } = useQuery({
    queryKey: ["reward", game, week, address],
    queryFn: () => api.get(`rewards/${game}/${week}?viewer=${address}`).json<any>(),
    enabled: Boolean(address && week > 0),
  });

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-xl font-bold capitalize">{game} leaderboard</h1>
      {reward?.eligible && (
        <button onClick={() => claim(game as "ecard" | "rps", week, reward.index, address!, reward.amount, reward.proof)}
          className="mt-3 rounded-lg bg-emerald-600 px-4 py-2">Claim weekly reward</button>
      )}
      <table className="mt-4 w-full text-left text-sm">
        <thead><tr className="text-neutral-400"><th>#</th><th>Player</th><th>ELO</th></tr></thead>
        <tbody>
          {(board ?? []).map((r, i) => (
            <tr key={r.wallet} className="border-t border-neutral-800">
              <td className="py-1">{i + 1}</td>
              <td className="font-mono">{r.wallet.slice(0, 10)}…</td>
              <td>{r.rating}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
