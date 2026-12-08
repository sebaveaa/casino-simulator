import { BACKOFFICE_PREFIX, isStaff, staffRoles } from "@casino/shared";
import { getAuth } from "../auth/guard";
import { AppError } from "../platform/errors";
import type { ModuleRoutes } from "../platform/routes";
import { activityRoutes } from "./activity";
import { operationsRoutes } from "./operations";
import { resultsRoutes } from "./results";
import { settlementRetryRoutes } from "./settlement-retry";

export const backofficeRoutes: ModuleRoutes = async (
  app,
  { db, requireAuth, config, services },
) => {
  await app.register(
    async (staff) => {
      staff.addHook("onRequest", async (_request, reply) => {
        reply.header("Cache-Control", "no-store");
      });
      staff.addHook("onRequest", requireAuth(...staffRoles));
      staff.addHook("onRequest", async (request) => {
        const user = await db
          .selectFrom("users")
          .select("role")
          .where("id", "=", getAuth(request).id)
          .executeTakeFirst();
        // Revoking staff access in PostgreSQL takes effect even for an unexpired token.
        if (!user || !isStaff(user.role))
          throw new AppError("forbidden", "Insufficient permissions");
      });
      await staff.register(resultsRoutes, { db });
      await staff.register(activityRoutes, { db });
      await staff.register(operationsRoutes, { db, raceDurationMs: config.raceDurationMs });
      await staff.register(settlementRetryRoutes, {
        db,
        wallet: services.wallet,
        raceEvents: services.raceEvents,
        crashEvents: services.crashEvents,
        raceDurationMs: config.raceDurationMs,
      });
    },
    { prefix: BACKOFFICE_PREFIX },
  );
};
