const K = 32;

/** Returns [newWinnerRating, newLoserRating]. */
export function updateElo(winner: number, loser: number): [number, number] {
  const ew = 1 / (1 + 10 ** ((loser - winner) / 400));
  const el = 1 - ew;
  return [Math.round(winner + K * (1 - ew)), Math.round(loser + K * (0 - el))];
}
