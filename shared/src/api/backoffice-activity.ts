import { z } from "zod";
import { gameIds } from "../games/game";
import { amountSchema, positiveAmountSchema } from "../money";
import { businessDateSchema } from "./business-date";
import { transactionSchema } from "./wallet";

export const backofficeActivityItemSchema = transactionSchema.omit({ createdAt: true }).extend({
  type: z.enum(["bet", "payout", "deposit"]),
  occurredAt: z.iso.datetime(),
  userId: z.uuid(),
  game: z.enum([...gameIds, "slots"]).nullable(),
  roundId: z.uuid().nullable(),
});
export type BackofficeActivityItem = z.infer<typeof backofficeActivityItemSchema>;

export const backofficeActivityQuerySchema = z.object({
  date: businessDateSchema.optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number<string | number>().int().min(1).max(100).default(25),
});
export type BackofficeActivityQueryInput = z.input<typeof backofficeActivityQuerySchema>;

export const backofficeActivityResponseSchema = z.object({
  date: businessDateSchema,
  items: z.array(backofficeActivityItemSchema),
  nextCursor: z.uuid().nullable(),
});
export type BackofficeActivityResponse = z.infer<typeof backofficeActivityResponseSchema>;

export const backofficeActivityDetailSchema = backofficeActivityItemSchema.extend({
  bet: z
    .object({
      status: z.enum(["pending", "in_progress", "settled"]),
      stake: positiveAmountSchema,
      payout: amountSchema.nullable(),
      createdAt: z.iso.datetime(),
      settledAt: z.iso.datetime().nullable(),
    })
    .nullable(),
});
export type BackofficeActivityDetail = z.infer<typeof backofficeActivityDetailSchema>;
