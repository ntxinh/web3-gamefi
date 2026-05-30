import { WalletButton } from "@/components/WalletButton";
import { GameCard } from "@/components/GameCard";

export default function Home() {
  return (
    <main className="mx-auto max-w-4xl p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Card GameFi</h1>
        <WalletButton />
      </header>
      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GameCard game="ecard" title="E-Card" emoji="👑" blurb="Emperor vs Slave. Psychology + bluffing. Best-of-2, sides swap." />
        <GameCard game="rps" title="Rock-Paper-Scissors" emoji="✊" blurb="Classic standoff. Best-of-3." />
      </section>
    </main>
  );
}
