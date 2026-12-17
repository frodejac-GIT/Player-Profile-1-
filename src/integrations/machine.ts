import { z } from "zod";

// Contract for events the FlyBY machine sends to the platform. See docs/machine-api.md.
const result = z.object({
  seat: z.number().int().min(1).max(8),
  rank: z.number().int().min(1),
  average: z.number().min(0).max(180),
  darts: z.number().int().min(0),
  count180: z.number().int().min(0).default(0),
  highestCheckout: z.number().int().min(0).max(170).default(0),
  stats: z.record(z.string(), z.number()).default({}),
});

export const machineEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("game.started"), sessionId: z.string().uuid(), game: z.string(), at: z.string().datetime() }),
  z.object({ type: z.literal("game.finished"), sessionId: z.string().uuid(), at: z.string().datetime(), results: z.array(result).min(1) }),
  z.object({
    type: z.literal("replay.ready"), sessionId: z.string().uuid(), seat: z.number().int().min(1).max(8),
    storageKey: z.string().min(1), durationSeconds: z.number().int().positive(), highlight: z.string().optional(),
  }),
]);
export type MachineEvent = z.infer<typeof machineEvent>;

export const openSessionRequest = z.object({ machineId: z.string().uuid(), game: z.string().default("501"), maxPlayers: z.number().int().min(1).max(8).default(8) });
