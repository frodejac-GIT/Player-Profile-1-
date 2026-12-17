/** Points for one game – used for loyalty and the venue leaderboards. Tune with the loyalty programme. */
export const POINTS = { perGame: 50, win: 50, per180: 20 } as const;
export const pointsFor = (rank: number, count180: number) => POINTS.perGame + (rank === 1 ? POINTS.win : 0) + count180 * POINTS.per180;
