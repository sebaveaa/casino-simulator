import { z } from "zod";
import { CRASH_GAMES } from "../games/crash";
import { gameIds } from "../games/game";
import { amountSchema } from "../money";

const operationalBetSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  game: z.enum([...gameIds, "slots"]),
  roundId: z.uuid().nullable(),
  status: z.enum(["pending", "in_progress", "settled"]),
  stake: amountSchema,
  payout: amountSchema.nullable(),
  createdAt: z.iso.datetime(),
});
export type OperationalBet = z.infer<typeof operationalBetSchema>;

const operationalRoundSchema = z.object({
  id: z.uuid(),
  game: z.enum(["races", ...CRASH_GAMES]),
  status: z.enum(["open", "closed", "resolved", "settled"]),
  opensAt: z.iso.datetime(),
  closesAt: z.iso.datetime(),
  resolvedAt: z.iso.datetime().nullable(),
  settledAt: z.iso.datetime().nullable(),
  expectedNextAt: z.iso.datetime().nullable(),
  overdue: z.boolean(),
});
export type OperationalRound = z.infer<typeof operationalRoundSchema>;

const agingIndividualGameSchema = operationalBetSchema.extend({
  lastActivityAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export type AgingIndividualGame = z.infer<typeof agingIndividualGameSchema>;

export const backofficeOperationsResponseSchema = z.object({
  acceptedBetsLastFiveMinutes: z.number().int().nonnegative(),
  roundsAwaitingSettlement: z.number().int().nonnegative(),
  pendingBets: z.array(operationalBetSchema),
  overdueRounds: z.array(operationalRoundSchema),
  agingIndividualGames: z.array(agingIndividualGameSchema),
  limit: z.number().int().positive(),
});
export type BackofficeOperationsResponse = z.infer<typeof backofficeOperationsResponseSchema>;

export const backofficeRoundDetailSchema = z.object({
  round: operationalRoundSchema,
  bets: z.array(operationalBetSchema),
  limit: z.number().int().positive(),
});
export type BackofficeRoundDetail = z.infer<typeof backofficeRoundDetailSchema>;
