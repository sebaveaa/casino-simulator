import { z } from "zod";

export const BUSINESS_TIME_ZONE = "America/Caracas";
export const businessDateSchema = z.iso.date().refine((date) => !date.startsWith("0000-"));

const businessCalendar = new Intl.DateTimeFormat("en", {
  timeZone: BUSINESS_TIME_ZONE,
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function currentBusinessDate(now = new Date()): string {
  const parts = businessCalendar.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}
