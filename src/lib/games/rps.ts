import { GameEngine, PlayerSlot, other } from "./engine";

export type Sign = "rock" | "paper" | "scissors";
const BEATS: Record<Sign, Sign> = { rock: "scissors", paper: "rock", scissors: "paper" };

export interface RpsState {
  scores: Record<PlayerSlot, number>;
  round: number;                                  // 1-based
  pending: Partial<Record<PlayerSlot, Sign>>;     // picks not yet revealed
  history: { round: number; creator: Sign; opponent: Sign; winner: PlayerSlot | "draw" }[];
  done: boolean;
  matchWinner: PlayerSlot | null;
}

function isSign(s: string): s is Sign {
  return s === "rock" || s === "paper" || s === "scissors";
}

function resolve(state: RpsState): RpsState {
  const c = state.pending.creator!;
  const o = state.pending.opponent!;
  let winner: PlayerSlot | "draw";
  if (c === o) winner = "draw";
  else if (BEATS[c] === o) winner = "creator";
  else winner = "opponent";
  const scores = { ...state.scores };
  if (winner !== "draw") scores[winner] += 1;
  const history = [...state.history, { round: state.round, creator: c, opponent: o, winner }];
  const done = scores.creator === 2 || scores.opponent === 2;
  return {
    scores,
    round: state.round + 1,
    pending: {},
    history,
    done,
    matchWinner: done ? (scores.creator === 2 ? "creator" : "opponent") : null,
  };
}

export const rpsEngine: GameEngine<RpsState> = {
  type: "rps",
  init() {
    return { scores: { creator: 0, opponent: 0 }, round: 1, pending: {}, history: [], done: false, matchWinner: null };
  },
  applyMove(state, player, pick) {
    if (state.done) throw new Error("match over");
    if (!isSign(pick)) throw new Error("invalid sign");
    if (state.pending[player]) throw new Error("already moved this round");
    const next: RpsState = { ...state, pending: { ...state.pending, [player]: pick } };
    if (next.pending.creator && next.pending.opponent) return resolve(next);
    return next;
  },
  awaitingMove(state) {
    if (state.done) return [];
    return (["creator", "opponent"] as PlayerSlot[]).filter((p) => !state.pending[p]);
  },
  isOver: (s) => s.done,
  winner: (s) => s.matchWinner,
  serializeStateFor(state, player) {
    const opp = other(player);
    return {
      scores: state.scores,
      round: state.round,
      youMoved: Boolean(state.pending[player]),
      oppMoved: Boolean(state.pending[opp]),     // boolean only — never the sign
      history: state.history,
      done: state.done,
      matchWinner: state.matchWinner,
    };
  },
};
