import {
  type BackofficeActivityDetail,
  type BackofficeActivityQueryInput,
  type BackofficeRoundDetail,
  currentBusinessDate,
} from "@casino/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

function openDashboard() {
  const getBackofficeResults = vi.fn(async (date: string) => ({
    date,
    total: { stake: "100", payout: "180", net: "-80", settledBets: 1 },
    byGame: [],
  }));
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
    getBackofficeRound: vi.fn(async () => ({ round, bets: [], limit: 50 })),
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
  expect(await screen.findByText("-0.80")).toBeTruthy();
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
