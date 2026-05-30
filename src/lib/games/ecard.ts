import { GameEngine, PlayerSlot, other } from "./engine";

export type Card = "emperor" | "slave" | "citizen";
function emperorHand(): Card[] { return ["emperor", "citizen", "citizen", "citizen", "citizen"]; }
function slaveHand(): Card[] { return ["slave", "citizen", "citizen", "citizen", "citizen"]; }

type Side = "emperor" | "slave"; // which deck a slot holds this sub-game

export interface SubGame {
  emperorSlot: PlayerSlot;                       // who holds the emperor deck
  hands: Record<PlayerSlot, Card[]>;
  pending: Partial<Record<PlayerSlot, Card>>;
  turns: { creator: Card; opponent: Card; result: PlayerSlot | "draw" }[];
  winner: PlayerSlot | null;
}

export interface EcardState {
  subs: SubGame[];
  current: number;
  seed: string;
  done: boolean;
  matchWinner: PlayerSlot | null;
}

function newSub(emperorSlot: PlayerSlot): SubGame {
  const slaveSlot = other(emperorSlot);
  return {
    emperorSlot,
    hands: {
      [emperorSlot]: emperorHand(),
      [slaveSlot]: slaveHand(),
    } as Record<PlayerSlot, Card[]>,
    pending: {},
    turns: [],
    winner: null,
  };
}

// resolve a reveal -> which SIDE wins, or draw
function resolveSide(empCard: Card, slvCard: Card): Side | "draw" {
  if (empCard === "citizen" && slvCard === "citizen") return "draw";
  if (empCard === "emperor" && slvCard === "citizen") return "emperor";
  if (empCard === "emperor" && slvCard === "slave") return "slave";
  // citizen (emperor side) vs slave -> emperor side captures slave
  return "emperor";
}

function discard(hand: Card[], card: Card): Card[] {
  const i = hand.indexOf(card);
  if (i < 0) throw new Error("card not in hand");
  return [...hand.slice(0, i), ...hand.slice(i + 1)];
}

function resolveSub(sub: SubGame): SubGame {
  const emp = sub.emperorSlot;
  const slv = other(emp);
  const empCard = sub.pending[emp]!;
  const slvCard = sub.pending[slv]!;
  const sideResult = resolveSide(empCard, slvCard);
  const winner: PlayerSlot | "draw" =
    sideResult === "draw" ? "draw" : sideResult === "emperor" ? emp : slv;
  const turns = [
    ...sub.turns,
    {
      creator: emp === "creator" ? empCard : slvCard,
      opponent: emp === "creator" ? slvCard : empCard,
      result: winner,
    },
  ];
  const hands = {
    [emp]: discard(sub.hands[emp], empCard),
    [slv]: discard(sub.hands[slv], slvCard),
  } as Record<PlayerSlot, Card[]>;
  return { ...sub, hands, pending: {}, turns, winner: winner === "draw" ? null : winner };
}

function advance(state: EcardState): EcardState {
  const subs = state.subs;
  const lastDone = subs[subs.length - 1].winner !== null;
  if (!lastDone) return state;
  const wins: Record<PlayerSlot, number> = { creator: 0, opponent: 0 };
  for (const s of subs) if (s.winner) wins[s.winner] += 1;

  if (subs.length === 1) {
    // start sub-game 2 with opponent as emperor side
    return { ...state, subs: [...subs, newSub("opponent")], current: 1 };
  }
  if (subs.length === 2) {
    if (wins.creator !== wins.opponent) {
      const w = wins.creator > wins.opponent ? "creator" : "opponent";
      return { ...state, done: true, matchWinner: w };
    }
    // 1-1 -> sudden death; side from seed parity
    const empSlot: PlayerSlot = parseInt(state.seed.slice(-1) || "0", 16) % 2 === 0 ? "creator" : "opponent";
    return { ...state, subs: [...subs, newSub(empSlot)], current: 2 };
  }
  // sudden-death sub decides
  const w = wins.creator > wins.opponent ? "creator" : "opponent";
  return { ...state, done: true, matchWinner: w };
}

export const ecardEngine: GameEngine<EcardState> = {
  type: "ecard",
  init(seed) {
    return { subs: [newSub("creator")], current: 0, seed, done: false, matchWinner: null };
  },
  applyMove(state, player, pick) {
    if (state.done) throw new Error("match over");
    const card = pick as Card;
    if (card !== "emperor" && card !== "slave" && card !== "citizen") throw new Error("invalid card");
    const sub = state.subs[state.current];
    if (sub.winner) throw new Error("sub-game over");
    if (sub.pending[player]) throw new Error("already moved");
    if (!sub.hands[player].includes(card)) throw new Error("card not in hand");
    let nextSub: SubGame = { ...sub, pending: { ...sub.pending, [player]: card } };
    if (nextSub.pending.creator && nextSub.pending.opponent) nextSub = resolveSub(nextSub);
    const subs = [...state.subs];
    subs[state.current] = nextSub;
    return advance({ ...state, subs });
  },
  awaitingMove(state) {
    if (state.done) return [];
    const sub = state.subs[state.current];
    if (sub.winner) return [];
    return (["creator", "opponent"] as PlayerSlot[]).filter((p) => !sub.pending[p]);
  },
  isOver: (s) => s.done,
  winner: (s) => s.matchWinner,
  serializeStateFor(state, player) {
    const sub = state.subs[state.current];
    const opp = other(player);
    return {
      current: state.current,
      yourSide: sub.emperorSlot === player ? "emperor" : "slave",
      yourHand: sub.hands[player],
      oppHandCount: sub.hands[opp].length,        // count only — never the cards
      youMoved: Boolean(sub.pending[player]),
      oppMoved: Boolean(sub.pending[opp]),
      pastSubs: state.subs.map((s) => ({ emperorSlot: s.emperorSlot, turns: s.turns, winner: s.winner })),
      done: state.done,
      matchWinner: state.matchWinner,
    };
  },
};
