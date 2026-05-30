import Link from "next/link";

export function GameCard({ game, title, blurb, emoji }: { game: string; title: string; blurb: string; emoji: string }) {
  return (
    <Link href={`/play/${game}`}
      className="block rounded-2xl border border-neutral-800 bg-neutral-900 p-6 transition hover:border-emerald-600">
      <div className="text-4xl">{emoji}</div>
      <h2 className="mt-3 text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-neutral-400">{blurb}</p>
    </Link>
  );
}
