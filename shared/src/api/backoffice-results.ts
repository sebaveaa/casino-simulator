import { z } from "zod";
import { gameIds } from "../games/game";

// A daily sum can exceed the maximum representable in a single wallet or bet.
const unsignedTotalSchema = z.string().regex(/^(0|[1-9]\d*)$/);
const signedTotalSchema = z.string().regex(/^(0|-?[1-9]\d*)$/);

const backofficeResultTotalsSchema = z.object({
  settledBets: z.number().int().nonnegative(),
  stake: unsignedTotalSchema,
  payout: unsignedTotalSchema,
  net: signedTotalSchema,
});
export type BackofficeResultTotals = z.infer<typeof backofficeResultTotalsSchema>;

// Historical records can still use the retired game identifier.
const backofficeResultGameSchema = z.enum([...gameIds, "slots"]);
export type BackofficeResultGame = z.infer<typeof backofficeResultGameSchema>;

export const backofficeResultsSchema = z.object({
  date: z.iso.date(),
  total: backofficeResultTotalsSchema,
  byGame: z.array(backofficeResultTotalsSchema.extend({ game: backofficeResultGameSchema })),
  byHour: z.array(z.object({ hour: z.number().int().min(0).max(23), net: signedTotalSchema })),
});
export type BackofficeResults = z.infer<typeof backofficeResultsSchema>;
