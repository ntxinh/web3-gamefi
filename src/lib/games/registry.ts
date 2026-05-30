import { GameEngine, GameType } from "./engine";
import { rpsEngine } from "./rps";
import { ecardEngine } from "./ecard";

const ENGINES: Record<GameType, GameEngine<any>> = {
  rps: rpsEngine,
  ecard: ecardEngine,
};

export function engineFor(type: GameType): GameEngine<any> {
  const e = ENGINES[type];
  if (!e) throw new Error(`unknown game ${type}`);
  return e;
}
