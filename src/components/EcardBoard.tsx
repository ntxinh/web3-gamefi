"use client";
const EMOJI: Record<string, string> = { emperor: "👑", slave: "⛓️", citizen: "👨" };

export function EcardBoard({ view, onPick, disabled }: { view: any; onPick: (c: string) => void; disabled: boolean }) {
  const hand: string[] = view.yourHand ?? [];
  return (
    <div>
      <p className="text-sm text-neutral-400">Your side: <b>{view.yourSide}</b> · opp cards left: {view.oppHandCount}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {hand.map((c, i) => (
          <button key={i} disabled={disabled || view.youMoved} onClick={() => onPick(c)}
            className="rounded-xl border border-neutral-700 px-4 py-3 text-2xl disabled:opacity-30">
            {EMOJI[c]} <span className="text-xs">{c}</span>
          </button>
        ))}
      </div>
      {view.youMoved && !view.oppMoved && <p className="mt-3 text-sm text-amber-400">Waiting for opponent…</p>}
      <div className="mt-4 text-xs text-neutral-500">
        {view.pastSubs?.map((s: any, i: number) => (
          <div key={i}>Game {i + 1}: emperor = {s.emperorSlot}; winner = {s.winner ?? "…"}</div>
        ))}
      </div>
    </div>
  );
}
