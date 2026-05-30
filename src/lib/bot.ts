import { GameType, PlayerSlot } from "./games/engine";

// Bot is "opponent" slot. Deterministic-ish but varied via state hash + round.
export function botMove(gameType: GameType, view: any): string {
  if (gameType === "rps") {
    const signs = ["rock", "paper", "scissors"];
    return signs[(view.round ?? 1) % 3];
  }
  // ecard: bot holds whatever side; prefer citizens early, special last
  const hand: string[] = view.yourHand ?? [];
  if (hand.includes("citizen")) return "citizen";
  return hand[0];
}
