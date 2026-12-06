import { currentBusinessDate } from "@casino/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../App";
import { createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { makeSession, seedSession } from "../../test/session";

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
  };
  render(
    <App client={client} router={createMemoryRouter(routes, { initialEntries: ["/admin"] })} />,
  );
  return client;
}

it("shows the report, changes the business date", async () => {
  const session = makeSession();
  seedSession({ ...session, user: { ...session.user, role: "operator" } });
  const client = openDashboard();
  expect(await screen.findByText("-0.80")).toBeTruthy();
  expect(client.getBackofficeResults).toHaveBeenCalledWith(currentBusinessDate());
  fireEvent.change(screen.getByLabelText("Fecha (Caracas)"), { target: { value: "2025-03-01" } });
  expect(client.getBackofficeResults).toHaveBeenLastCalledWith("2025-03-01");
});

it("keeps players out of the panel and never requests staff data", () => {
  seedSession();
  const client = openDashboard();
  expect(screen.getByRole("heading", { name: "Acceso restringido" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Operaciones" })).toBeNull();
  expect(client.getBackofficeResults).not.toHaveBeenCalled();
});
