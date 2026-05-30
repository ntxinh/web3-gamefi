"use client";
const SIGNS = [["rock", "✊"], ["paper", "✋"], ["scissors", "✌️"]] as const;

export function RpsBoard({ view, onPick, disabled }: { view: any; onPick: (s: string) => void; disabled: boolean }) {
  return (
    <div>
      <p className="text-sm text-neutral-400">Score — you {view.scores.creator} : {view.scores.opponent} opp · round {view.round}</p>
      <div className="mt-4 flex gap-3">
        {SIGNS.map(([s, e]) => (
          <button key={s} disabled={disabled || view.youMoved} onClick={() => onPick(s)}
            className="rounded-xl border border-neutral-700 p-4 text-3xl disabled:opacity-30">{e}</button>
        ))}
      </div>
      {view.youMoved && !view.oppMoved && <p className="mt-3 text-sm text-amber-400">Waiting for opponent…</p>}
    </div>
  );
}
