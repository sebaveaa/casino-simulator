import { BUSINESS_TIME_ZONE } from "@casino/shared";
import { sql } from "kysely";

export function getBusinessDateBounds(date: string) {
  // Convert each local midnight independently so historical offset changes stay correct.
  return {
    startsAt: sql<Date>`${date}::date::timestamp at time zone ${BUSINESS_TIME_ZONE}`,
    endsAt: sql<Date>`(${date}::date + 1)::timestamp at time zone ${BUSINESS_TIME_ZONE}`,
  };
}
