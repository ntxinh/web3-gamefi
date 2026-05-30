"use client";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { api } from "@/lib/api";
import { RpsBoard } from "@/components/RpsBoard";
import { EcardBoard } from "@/components/EcardBoard";

export default function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { address } = useAccount();

  const { data, refetch } = useQuery({
    queryKey: ["match", id, address],
    queryFn: () => api.get(`matches/${id}?viewer=${address}`).json<any>(),
    refetchInterval: 1500,
    enabled: Boolean(address),
  });

  async function pick(p: string) {
    await api.post(`matches/${id}/move`, { json: { player: address, pick: p } });
    if (data?.isBot) await api.patch("bot", { json: { id } });   // let bot answer
    refetch();
  }

  if (!data) return <main className="p-6">Loading…</main>;
  const view = data.view;

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-lg font-bold capitalize">{data.gameType} · {data.status}</h1>
      {data.status === "settled" && (
        <p className="mt-2 rounded bg-emerald-900/40 p-3">
          Winner: <b className="font-mono">{data.winner?.slice(0, 10)}…</b>
          {data.txSettle && <> · payout tx {data.txSettle.slice(0, 10)}…</>}
        </p>
      )}
      {view && data.gameType === "rps" && <RpsBoard view={view} onPick={pick} disabled={data.status !== "in_progress"} />}
      {view && data.gameType === "ecard" && <EcardBoard view={view} onPick={pick} disabled={data.status !== "in_progress"} />}
      {!view && <p className="mt-4 text-neutral-400">Waiting for an opponent to join…</p>}
    </main>
  );
}
