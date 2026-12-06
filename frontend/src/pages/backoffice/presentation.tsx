import { BUSINESS_TIME_ZONE, formatCredits } from "@casino/shared";
import type { ReactNode } from "react";

const gameNames: Record<string, string> = {
  roulette: "Ruleta",
  races: "Carreras de animalitos",
  blackjack: "Blackjack",
  "chicken-road": "Cruza la Calle",
  "dino-crash": "Guacharasaurio",
  aviator: "Despegue",
  slots: "Tragamonedas",
};

const statusNames: Record<string, string> = {
  open: "Abierta",
  closed: "Cerrada",
  resolved: "Resuelta",
  settled: "Liquidada",
  pending: "Pendiente",
  in_progress: "En curso",
};

const timestamp = new Intl.DateTimeFormat("es-VE", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: BUSINESS_TIME_ZONE,
});

export const gameName = (game: string) => gameNames[game] ?? game;
export const statusName = (status: string) => statusNames[status] ?? status;
export const credits = (amount: string) => formatCredits(BigInt(amount));

export function Time({ value }: { value: string | null }) {
  return value ? <time dateTime={value}>{timestamp.format(new Date(value))}</time> : <>—</>;
}

export function DataTable({
  label,
  columns,
  children,
}: {
  label: string;
  columns: string[];
  children: ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll wide tables
    <section className="backoffice-table-scroll" aria-label={label} tabIndex={0}>
      <table className="backoffice-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </section>
  );
}
