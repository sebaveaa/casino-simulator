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

/**
 * What a manual settlement retry found: it settled a batch and bets are left, it settled the last
 * batch, the round was settled already, or another transaction (usually the worker) held the round.
 */
export const settlementOutcomes = [
  "batch_processed",
  "settled",
  "already_settled",
  "locked",
] as const;
export type SettlementOutcome = (typeof settlementOutcomes)[number];

/** Bounds of the mandatory reason a staff member gives for a manual retry. */
export const SETTLEMENT_REASON_MIN = 5;
export const SETTLEMENT_REASON_MAX = 500;

export const settlementRetryRequestSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(SETTLEMENT_REASON_MIN)
    .max(SETTLEMENT_REASON_MAX)
    // PostgreSQL text cannot hold NUL; refuse it here so it is a 400, never a failed insert.
    .refine((reason) => !reason.includes("\u0000"), "The reason cannot contain NUL characters"),
});
export type SettlementRetryRequest = z.infer<typeof settlementRetryRequestSchema>;

/** One recorded manual intervention on a shared round. Rows are never changed. */
export const settlementInterventionSchema = z.object({
  id: z.uuid(),
  roundId: z.uuid(),
  actorId: z.uuid(),
  actorEmail: z.string(),
  reason: z.string(),
  outcome: z.enum(settlementOutcomes),
  settledBets: z.number().int().nonnegative(),
  /** Bets of the round still `pending` right after the attempt. */
  pendingBets: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
});
export type SettlementIntervention = z.infer<typeof settlementInterventionSchema>;

export const settlementRetryResponseSchema = z.object({
  intervention: settlementInterventionSchema,
  round: operationalRoundSchema,
});
export type SettlementRetryResponse = z.infer<typeof settlementRetryResponseSchema>;

export const backofficeRoundDetailSchema = z.object({
  round: operationalRoundSchema,
  bets: z.array(operationalBetSchema),
  /** Newest first, up to `limit`. */
  interventions: z.array(settlementInterventionSchema),
  limit: z.number().int().positive(),
});
export type BackofficeRoundDetail = z.infer<typeof backofficeRoundDetailSchema>;
