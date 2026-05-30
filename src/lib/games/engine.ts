export type GameType = "ecard" | "rps";
export type PlayerSlot = "creator" | "opponent";

export function other(p: PlayerSlot): PlayerSlot {
  return p === "creator" ? "opponent" : "creator";
}

export interface GameEngine<State> {
  type: GameType;
  /** Fresh state. `seed` is a hex string used for any randomness (side assignment). */
  init(seed: string): State;
  /** Record a player's pick for the current turn. Throws on illegal move. */
  applyMove(state: State, player: PlayerSlot, pick: string): State;
  /** Players who still owe a pick this turn. */
  awaitingMove(state: State): PlayerSlot[];
  isOver(state: State): boolean;
  /** Match winner; null iff !isOver. */
  winner(state: State): PlayerSlot | null;
  /** Public view for one player: opponent's un-revealed picks stripped. */
  serializeStateFor(state: State, player: PlayerSlot): unknown;
}
