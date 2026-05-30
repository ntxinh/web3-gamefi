"use client";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { parseEther, formatEther } from "viem";
import { api } from "@/lib/api";
import { useEscrow } from "@/lib/useEscrow";
import { WalletButton } from "@/components/WalletButton";

export default function Lobby({ params }: { params: Promise<{ game: string }> }) {
  const { game } = use(params);
  const router = useRouter();
  const { address } = useAccount();
  const escrow = useEscrow();
  const [stake, setStake] = useState("0.01");

  const { data: open, refetch } = useQuery({
    queryKey: ["matches", game],
    queryFn: () => api.get(`matches?game=${game}`).json<any[]>(),
    refetchInterval: 3000,
  });

  async function create() {
    if (!address) return;
    const { id } = await api.post("matches", { json: {
      gameType: game, creator: address, stakeWei: parseEther(stake).toString(),
      txCreate: "0x" + "0".repeat(64),
    }}).json<{ id: string }>();
    await escrow.create(id as `0x${string}`, game as "ecard" | "rps", stake);
    router.push(`/match/${id}`);
  }

  async function join(m: any) {
    if (!address) return;
    await escrow.join(m.id, BigInt(m.stakeWei));
    await api.post(`matches/${m.id}/join`, { json: { opponent: address } });
    router.push(`/match/${m.id}`);
  }

  async function playBot() {
    if (!address) return;
    const { id } = await api.post("bot", { json: { gameType: game, player: address } }).json<{ id: string }>();
    router.push(`/match/${id}`);
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold capitalize">{game} lobby</h1>
        <WalletButton />
      </header>

      <div className="mt-6 flex items-end gap-3 rounded-xl border border-neutral-800 p-4">
        <label className="text-sm">Stake (ETH)
          <input value={stake} onChange={(e) => setStake(e.target.value)}
            className="mt-1 block w-32 rounded bg-neutral-800 px-2 py-1" />
        </label>
        <button onClick={create} disabled={!address}
          className="rounded-lg bg-emerald-600 px-4 py-2 disabled:opacity-40">Create match</button>
        <button onClick={playBot} disabled={!address}
          className="rounded-lg bg-neutral-700 px-4 py-2 disabled:opacity-40">Play vs Bot (free)</button>
      </div>

      <h2 className="mt-8 mb-2 text-sm uppercase text-neutral-400">Open matches</h2>
      <ul className="space-y-2">
        {(open ?? []).map((m) => (
          <li key={m.id} className="flex items-center justify-between rounded-lg border border-neutral-800 p-3">
            <span className="font-mono text-sm">{m.creator.slice(0, 8)}… · {formatEther(BigInt(m.stakeWei))} ETH</span>
            {m.creator === address?.toLowerCase()
              ? <button onClick={async () => { await escrow.cancel(m.id); refetch(); }}
                  className="rounded bg-red-700 px-3 py-1 text-sm">Cancel</button>
              : <button onClick={() => join(m)} className="rounded bg-emerald-600 px-3 py-1 text-sm">Join</button>}
          </li>
        ))}
      </ul>
    </main>
  );
}
