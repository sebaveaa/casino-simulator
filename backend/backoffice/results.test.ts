import { BACKOFFICE_PREFIX, backofficePaths } from "@casino/shared";
import Fastify from "fastify";
import { expect, it } from "vitest";
import type { Db } from "../db/database";
import { registerErrorHandlers } from "../platform/errors";
import { resultsRoutes } from "./results";

it.each(["2025-02-29", "0000-01-01", "9999-01-01"])("rejects report date %s", async (date) => {
  const app = Fastify();
  registerErrorHandlers(app);
  app.register(resultsRoutes, { db: {} as Db, prefix: BACKOFFICE_PREFIX });
  try {
    const res = await app.inject({
      url: `${BACKOFFICE_PREFIX}${backofficePaths.results}`,
      query: { date },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: "invalid_request" } });
  } finally {
    await app.close();
  }
});
