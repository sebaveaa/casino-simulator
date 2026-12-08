import type {
  BackofficeRoundDetail,
  SettlementIntervention,
  SettlementRetryResponse,
} from "@casino/shared";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../App";
import { type ApiClient, ApiError, createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { makeSession, seedSession } from "../../test/session";

const id = "7f1c2a3e-5b6d-4e8f-9a0b-1c2d3e4f5a6b";
const at = "2025-03-01T15:00:00.000Z";
const round: BackofficeRoundDetail["round"] = {
  id,
  game: "races",
  status: "resolved",
  opensAt: at,
  closesAt: at,
  resolvedAt: at,
  expectedNextAt: at,
  settledAt: null,
  overdue: true,
};
const intervention: SettlementIntervention = {
  id: "0b6f6c1e-2a3b-4c5d-8e9f-0a1b2c3d4e5f",
  roundId: id,
  actorId: "5d7f9a1b-3c4e-4f6a-8b9c-0d1e2f3a4b5c",
  actorEmail: "operadora@casino.test",
  reason: "El worker se detuvo",
  outcome: "batch_processed",
  settledBets: 100,
  pendingBets: 20,
  createdAt: at,
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function openRound(
  detail: Partial<BackofficeRoundDetail>,
  retrySettlement: ApiClient["retrySettlement"] = vi.fn(),
) {
  const session = makeSession();
  seedSession({ ...session, user: { ...session.user, role: "operator" } });
  const getBackofficeRound = vi.fn(async () => ({
    round,
    bets: [],
    interventions: [],
    limit: 50,
    ...detail,
  }));
  const client: ApiClient = { ...createMockApiClient(), getBackofficeRound, retrySettlement };
  render(
    <App
      client={client}
      router={createMemoryRouter(routes, { initialEntries: [`/admin/rounds/${id}`] })}
    />,
  );
  return { getBackofficeRound, retrySettlement };
}

const reasonField = () => screen.getByLabelText("Motivo del reintento");
const retryButton = () => screen.getByRole("button", { name: "Reintentar liquidación" });
const resultText = () =>
  screen.getByRole("status", { name: "Resultado del reintento" }).textContent;

it("should_retry_with_the_reason_and_report_the_pending_bets_when_a_batch_is_left", async () => {
  const response: SettlementRetryResponse = { intervention, round };
  const { retrySettlement, getBackofficeRound } = openRound(
    {},
    vi.fn(async () => response),
  );
  await screen.findByRole("heading", { name: "Reintento de liquidación" });

  fireEvent.change(reasonField(), { target: { value: "  El worker se detuvo  " } });
  fireEvent.click(retryButton());

  await waitFor(() =>
    expect(resultText()).toBe(
      "Se liquidaron 100 apuestas. Quedan 20 pendientes: reintenta para continuar.",
    ),
  );
  expect(retrySettlement).toHaveBeenCalledWith(id, { reason: "El worker se detuvo" });
  await waitFor(() => expect(getBackofficeRound).toHaveBeenCalledTimes(2));
});

it.each([
  ["settled", "La ronda quedó liquidada. Se liquidaron 3 apuestas en este intento."],
  ["already_settled", "La ronda ya estaba liquidada. No se hizo ningún pago."],
  ["locked", "Otra ejecución está liquidando la ronda. No se liquidó nada en este intento."],
] as const)("should_describe_the_%s_outcome_when_the_retry_finishes", async (outcome, text) => {
  const response: SettlementRetryResponse = {
    intervention: { ...intervention, outcome, settledBets: outcome === "settled" ? 3 : 0 },
    round,
  };
  openRound(
    {},
    vi.fn(async () => response),
  );
  await screen.findByRole("heading", { name: "Reintento de liquidación" });

  fireEvent.change(reasonField(), { target: { value: "Ronda atrasada" } });
  fireEvent.click(retryButton());

  await waitFor(() => expect(resultText()).toBe(text));
});

it("should_explain_the_refusal_when_the_api_answers_409", async () => {
  openRound(
    {},
    vi.fn(async () => {
      throw new ApiError("conflict", "still within", 409);
    }),
  );
  await screen.findByRole("heading", { name: "Reintento de liquidación" });

  fireEvent.change(reasonField(), { target: { value: "Ronda atrasada" } });
  fireEvent.click(retryButton());

  expect((await screen.findByRole("alert")).textContent).toBe(
    "La ronda no admite el reintento: aún no tiene resultado o sigue dentro de su plazo normal.",
  );
});

it("should_require_a_reason_when_it_is_too_short", async () => {
  const { retrySettlement } = openRound({});
  await screen.findByRole("heading", { name: "Reintento de liquidación" });

  fireEvent.change(reasonField(), { target: { value: " abc " } });
  fireEvent.click(retryButton());

  expect(screen.getByText("Escribe un motivo de 5 a 500 caracteres.")).toBeTruthy();
  expect(retrySettlement).not.toHaveBeenCalled();
});

it.each([
  ["settled", { ...round, status: "settled" as const, overdue: false }],
  ["within_its_deadline", { ...round, overdue: false }],
  ["still_flying", { ...round, game: "aviator" as const, status: "closed" as const }],
])("should_hide_the_retry_when_the_round_is_%s", async (_, notEligible) => {
  openRound({ round: notEligible });
  await screen.findByRole("heading", { name: "Detalle de la ronda" });
  await screen.findByRole("heading", { name: "Intervenciones manuales" });

  expect(screen.queryByRole("button", { name: "Reintentar liquidación" })).toBeNull();
});

it("should_list_the_interventions_when_the_round_has_them", async () => {
  openRound({ interventions: [intervention] });

  const table = await screen.findByRole("table", { name: "Intervenciones manuales" });

  const cells = within(table)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
  expect(cells).toEqual([
    "operadora@casino.test",
    "El worker se detuvo",
    "Lote liquidado",
    "100",
    "20",
  ]);
});

it("should_say_there_are_no_interventions_when_the_list_is_empty", async () => {
  openRound({});

  expect(await screen.findByText("Sin intervenciones manuales en esta ronda.")).toBeTruthy();
});

it("should_clear_the_previous_result_when_a_new_attempt_fails", async () => {
  const response: SettlementRetryResponse = { intervention, round };
  const retrySettlement = vi
    .fn<ApiClient["retrySettlement"]>()
    .mockResolvedValueOnce(response)
    .mockRejectedValueOnce(new ApiError("network", "offline", 0));
  openRound({}, retrySettlement);
  await screen.findByRole("heading", { name: "Reintento de liquidación" });
  fireEvent.change(reasonField(), { target: { value: "Ronda atrasada" } });
  fireEvent.click(retryButton());
  await waitFor(() => expect(resultText()).not.toBe(""));
  await screen.findByRole("heading", { name: "Reintento de liquidación" });

  fireEvent.change(reasonField(), { target: { value: "Segundo intento" } });
  fireEvent.click(retryButton());

  expect((await screen.findByRole("alert")).textContent).toBe(
    "No se pudo completar el reintento. Vuelve a intentarlo.",
  );
  expect(resultText()).toBe("");
});

it("should_say_only_the_latest_are_shown_when_the_list_reaches_the_limit", async () => {
  const older = { ...intervention, id: "1c7a7d2f-3b4c-4d5e-9f0a-1b2c3d4e5f6a" };
  openRound({ interventions: [intervention, older], limit: 2 });

  expect(await screen.findByText("Se muestran las 2 intervenciones más recientes.")).toBeTruthy();
});
