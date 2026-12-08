import {
  type BackofficeActivityDetail,
  type BackofficeActivityQueryInput,
  type BackofficeResults,
  type BackofficeRoundDetail,
  currentBusinessDate,
} from "@casino/shared";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../App";
import { createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { makeSession, seedSession } from "../../test/session";

const id = "7f1c2a3e-5b6d-4e8f-9a0b-1c2d3e4f5a6b";
const createdAt = "2025-03-01T15:00:00.000Z";
const deposit: BackofficeActivityDetail = {
  id: "44dc5915-506b-4710-80b1-c8495f098b57",
  type: "deposit",
  occurredAt: createdAt,
  amount: "500",
  betId: null,
  userId: id,
  roundId: null,
  game: null,
  bet: null,
};
const round: BackofficeRoundDetail["round"] = {
  id,
  game: "races",
  status: "resolved",
  opensAt: createdAt,
  closesAt: createdAt,
  resolvedAt: createdAt,
  expectedNextAt: createdAt,
  settledAt: null,
  overdue: true,
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function openDashboard(
  report: Omit<BackofficeResults, "date"> = {
    total: { stake: "0", payout: "0", net: "0", settledBets: 0 },
    byGame: [],
    byHour: [],
  },
) {
  const getBackofficeResults = vi.fn(async (date: string) => ({ date, ...report }));
  const client = {
    ...createMockApiClient(),
    getBackofficeResults,
    listBackofficeActivity: vi.fn(async ({ date, cursor }: BackofficeActivityQueryInput) => ({
      date: date ?? currentBusinessDate(),
      items: cursor ? [] : [deposit],
      nextCursor: cursor ? null : deposit.id,
    })),
    getBackofficeActivity: vi.fn(async () => deposit),
    getBackofficeOperations: async () => ({
      acceptedBetsLastFiveMinutes: 24,
      roundsAwaitingSettlement: 2,
      pendingBets: [],
      agingIndividualGames: [],
      overdueRounds: [round],
      limit: 50,
    }),
    getBackofficeRound: vi.fn(async () => ({ round, bets: [], interventions: [], limit: 50 })),
  };
  render(
    <App client={client} router={createMemoryRouter(routes, { initialEntries: ["/admin"] })} />,
  );
  return client;
}

it("shows the report, changes the business date and opens an overdue round", async () => {
  const session = makeSession();
  seedSession({ ...session, user: { ...session.user, role: "operator" } });
  const client = openDashboard();
  expect(await screen.findByText("No hubo apuestas liquidadas en esta fecha.")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Histórico del día" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Ganancias y pérdidas por juego" })).toBeNull();
  expect(
    (await screen.findByText("Apuestas aceptadas en los últimos 5 minutos")).nextSibling
      ?.textContent,
  ).toBe("24");
  expect(screen.getByText("Rondas por liquidar").nextSibling?.textContent).toBe("2");
  expect(client.getBackofficeResults).toHaveBeenCalledWith(currentBusinessDate());
  fireEvent.change(screen.getByLabelText("Fecha (Caracas)"), { target: { value: "2025-03-01" } });
  expect(client.getBackofficeResults).toHaveBeenLastCalledWith("2025-03-01");
  fireEvent.click(await screen.findByRole("link", { name: id.slice(0, 8) }));
  expect(await screen.findByRole("heading", { name: "Detalle de la ronda" })).toBeTruthy();
  expect(await screen.findByText("Resuelta · Atrasada")).toBeTruthy();
  expect(client.getBackofficeRound).toHaveBeenCalledWith(id);
  expect(screen.getByRole("link", { name: "Volver a operaciones" }).getAttribute("href")).toBe(
    "/admin?date=2025-03-01",
  );
});

it("leads with hourly net and daily totals before the game comparison", async () => {
  const session = makeSession();
  seedSession({ ...session, user: { ...session.user, role: "operator" } });
  openDashboard({
    total: { stake: "400", payout: "500", net: "-100", settledBets: 3 },
    byGame: [
      { game: "races", stake: "150", payout: "50", net: "100", settledBets: 1 },
      { game: "roulette", stake: "150", payout: "350", net: "-200", settledBets: 1 },
      { game: "blackjack", stake: "100", payout: "100", net: "0", settledBets: 1 },
    ],
    byHour: [
      { hour: 2, net: "100" },
      { hour: 4, net: "-200" },
    ],
  });

  const trend = await screen.findByRole("region", { name: "Histórico del día" });
  const balance = within(screen.getByRole("region", { name: "Balance del día" }));
  expect(balance.getByText("Resultado neto").nextElementSibling?.textContent).toBe("-1.00");
  expect(balance.getByText("Apostado").nextElementSibling?.textContent).toBe("4.00");
  expect(balance.getByText("Premios").nextElementSibling?.textContent).toBe("5.00");
  expect(balance.getByText("Apuestas liquidadas").nextElementSibling?.textContent).toBe("3");

  const net = screen.getByRole("region", { name: "Ganancias y pérdidas por juego" });
  expect(trend.compareDocumentPosition(net)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  const [gain, loss, even] = within(net).getAllByRole("listitem");
  expect(gain?.textContent).toContain("+1.00");
  expect(loss?.textContent).toContain("-2.00");
  expect(gain?.querySelector<HTMLElement>(".backoffice-chart-bar--gain")?.style.blockSize).toBe(
    "25%",
  );
  expect(loss?.querySelector<HTMLElement>(".backoffice-chart-bar--loss")?.style.blockSize).toBe(
    "50%",
  );
  expect(even?.querySelector<HTMLElement>(".backoffice-chart-bar--even")?.style.blockSize).toBe(
    "0%",
  );
  expect(screen.getByRole("table", { name: "Resultado por juego" })).toBeTruthy();
  const chart = within(trend).getByRole("img", { name: "Resultado neto por hora" });
  const pointAt = (title: string) =>
    within(chart).getByText(title, { selector: "circle > title" }).parentElement;
  const zero = pointAt("01:00 · 0.00 créditos");
  const gainPoint = pointAt("02:00 · +1.00 créditos");
  const carryPoint = pointAt("03:00 · +1.00 créditos");
  const lossPoint = pointAt("04:00 · -1.00 créditos");
  expect(gainPoint?.getAttribute("cy")).toBe(carryPoint?.getAttribute("cy"));
  expect(Number(gainPoint?.getAttribute("cy"))).toBeLessThan(Number(zero?.getAttribute("cy")));
  expect(Number(lossPoint?.getAttribute("cy"))).toBeGreaterThan(Number(zero?.getAttribute("cy")));
  const lossCoordinates = `${lossPoint?.getAttribute("cx")},${lossPoint?.getAttribute("cy")}`;
  expect(chart.querySelector("polyline")?.getAttribute("points")?.split(" ")).toContain(
    lossCoordinates,
  );
});

it("keeps players out of the panel and never requests staff data", () => {
  seedSession();
  const client = openDashboard();
  expect(screen.getByRole("heading", { name: "Acceso restringido" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Operaciones" })).toBeNull();
  expect(client.getBackofficeResults).not.toHaveBeenCalled();
});

it("pages through daily movements and opens a transaction detail", async () => {
  const session = makeSession();
  seedSession({ ...session, user: { ...session.user, role: "admin" } });
  const client = openDashboard();
  fireEvent.click(await screen.findByRole("button", { name: "Siguiente página" }));
  expect(client.listBackofficeActivity).toHaveBeenLastCalledWith({
    date: currentBusinessDate(),
    cursor: deposit.id,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Primera página" }));
  fireEvent.click(await screen.findByRole("link", { name: deposit.id.slice(0, 8) }));
  expect(await screen.findByRole("heading", { name: "Depósito simulado" })).toBeTruthy();
  expect(client.getBackofficeActivity).toHaveBeenCalledWith(deposit.id);
});
