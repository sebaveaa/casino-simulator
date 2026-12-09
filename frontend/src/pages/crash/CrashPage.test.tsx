import type {
  CrashBetRequest,
  CrashBetResponse,
  CrashCashoutResponse,
  CrashCurrentResponse,
  CrashEvent,
  CrashRound,
} from "@casino/shared";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { type ApiClient, ApiError, createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { seedSession } from "../../test/session";

// The live multiplier uses requestAnimationFrame; pin it so the tests are deterministic.
vi.mock("./useLiveMultiplier", () => ({ useLiveMultiplier: () => 150 }));

const ROUND = "11111111-1111-4111-8111-111111111111";
const BET = "33333333-3333-4333-8333-333333333333";
const HASH = "ab".repeat(32);
const SEED = "revealed-seed";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const iso = (ms: number) => new Date(ms).toISOString();

function openRound(): CrashRound {
  const now = Date.now();
  return {
    id: ROUND,
    status: "open",
    opensAt: iso(now - 1000),
    closesAt: iso(now + 20_000),
    serverSeedHash: HASH,
  };
}

function flyingRound(): CrashRound {
  const now = Date.now();
  return { ...openRound(), status: "closed", closesAt: iso(now - 1000) };
}

function resolvedRound(): CrashRound {
  return {
    ...flyingRound(),
    status: "resolved",
    result: { crashHundredths: 245, outcome: "impact" },
    serverSeed: SEED,
  };
}

function current(
  round: CrashRound | null,
  myBet: CrashCurrentResponse["myBet"] = null,
): CrashCurrentResponse {
  return {
    round,
    myBet,
    now: iso(Date.now()),
    limits: { minStake: "1000", maxStake: "50000" },
  };
}

function crashApi(initial: CrashCurrentResponse, history: CrashRound[] = []) {
  let response = initial;
  let onEvent: ((event: CrashEvent) => void) | null = null;
  const getCurrentCrash = vi.fn<ApiClient["getCurrentCrash"]>(async () => ({
    ...response,
    now: iso(Date.now()),
  }));
  const placeCrashBet = vi.fn<ApiClient["placeCrashBet"]>(
    async (_game, body: CrashBetRequest): Promise<CrashBetResponse> => ({
      betId: BET,
      roundId: body.roundId,
      stake: body.stake,
      balance: "99000",
    }),
  );
  const cashOutCrash = vi.fn<ApiClient["cashOutCrash"]>(
    async (): Promise<CrashCashoutResponse> => ({
      betId: BET,
      cashoutHundredths: 180,
      payout: "1800",
      balance: "101800",
    }),
  );
  const watchCrash = vi.fn<ApiClient["watchCrash"]>((_game, event, status) => {
    onEvent = event;
    status?.("connected");
    return vi.fn();
  });
  const listCrashHistory = vi.fn<ApiClient["listCrashHistory"]>(async () => ({ rounds: history }));
  const getBalance = vi.fn<ApiClient["getBalance"]>(async () => ({ balance: "100000" }));

  const client: ApiClient = {
    ...createMockApiClient(),
    getBalance,
    getCurrentCrash,
    placeCrashBet,
    cashOutCrash,
    watchCrash,
    listCrashHistory,
  };
  return {
    client,
    placeCrashBet,
    cashOutCrash,
    setResponse(next: CrashCurrentResponse) {
      response = next;
    },
    emit(event: CrashEvent) {
      act(() => onEvent?.(event));
    },
  };
}

const TITLES = { "dino-crash": "Guacharasaurio", aviator: "Despegue" } as const;

async function renderCrash(client: ApiClient, game: keyof typeof TITLES = "dino-crash") {
  seedSession();
  const router = createMemoryRouter(routes, { initialEntries: [`/games/mini/${game}`] });
  render(<App client={client} router={router} />);
  await screen.findByRole("heading", { level: 1, name: TITLES[game] });
}

// The Guacharasaurio starts running (arranca); only the plane takes off (despega).
describe.each([
  {
    game: "dino-crash" as const,
    startsIn: "arranca en",
    waiting: "Esperando el arranque",
    started: "Esta ronda ya arrancó. Espera la próxima para apostar.",
    closing: "Apuestas cerradas: arranca en un instante.",
    running: "¡En carrera!",
    firstStep: "Elige el monto y pulsa Apostar antes del arranque.",
    secondStep:
      "Cuando arranque, pulsa Retirar (o Enter / Espacio) para cobrar tu apuesta por el multiplicador.",
    fairness: /se publica antes del arranque\. .*puedes comprobar/,
    other: /despeg|vuel|volando|avi[oó]n|cielo/i,
  },
  {
    game: "aviator" as const,
    startsIn: "despega en",
    waiting: "Esperando el despegue",
    started: "Esta ronda ya despegó. Espera la próxima para apostar.",
    closing: "Apuestas cerradas: despega en un instante.",
    running: "¡En vuelo!",
    firstStep: "Elige el monto y pulsa Apostar antes del despegue.",
    secondStep:
      "Cuando despegue, pulsa Retirar (o Enter / Espacio) para cobrar tu apuesta por el multiplicador.",
    fairness: /se publica antes del despegue\./,
    other: /arranc|carrera/i,
  },
])("CrashPage wording ($game)", (copy) => {
  it("counts down to the start, folds its own steps and explains the hash", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client, copy.game);
    await waitFor(() => expect(screen.getByText(copy.startsIn, { exact: false })).toBeTruthy());
    const steps = Array.from(
      (
        screen.getByText("¿Cómo se juega?").closest("details") as HTMLDetailsElement
      ).querySelectorAll("ol > li"),
    ).map((li) => li.textContent);
    expect(steps.slice(0, 2)).toEqual([copy.firstStep, copy.secondStep]);
    expect(screen.getByText(copy.fairness)).toBeTruthy();
    expect(screen.getByRole("main").textContent).not.toMatch(copy.other);
  });

  it("waits for the start once the bet is placed", async () => {
    const api = crashApi(
      current(openRound(), {
        betId: BET,
        stake: "1000",
        status: "pending",
        cashoutHundredths: null,
        payout: null,
      }),
    );
    await renderCrash(api.client, copy.game);
    expect(await screen.findByRole("button", { name: copy.waiting })).toBeTruthy();
  });

  it("says the round already started, while it runs without a bet", async () => {
    const api = crashApi(current(flyingRound()));
    await renderCrash(api.client, copy.game);
    await waitFor(() => expect(screen.getByText(copy.started)).toBeTruthy());
    expect(screen.getByText(copy.running)).toBeTruthy();
    expect(screen.getByRole("main").textContent).not.toMatch(copy.other);
  });

  it("says it starts in a moment once the bets close", async () => {
    const api = crashApi(current({ ...openRound(), closesAt: iso(Date.now() - 1000) }));
    await renderCrash(api.client, copy.game);
    await waitFor(() => expect(screen.getByText(copy.closing)).toBeTruthy());
  });
});

describe("CrashPage (Guacharasaurio)", () => {
  it("shows the betting phase and the stake form for an open round", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText("Apuestas abiertas.")).toBeTruthy());
    expect(screen.getByLabelText("Monto de tu apuesta")).toBeTruthy();
  });

  it("places a bet and shows the summary", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText("Apuestas abiertas.")).toBeTruthy());
    fireEvent.submit(
      screen.getByLabelText("Monto de tu apuesta").closest("form") as HTMLFormElement,
    );
    await waitFor(() => expect(api.placeCrashBet).toHaveBeenCalled());
    expect(api.placeCrashBet.mock.calls[0]?.[1]).toEqual({ roundId: ROUND, stake: "1000" });
    await waitFor(() => expect(screen.getByText(/Apuesta lista: 10\.00 créditos/)).toBeTruthy());
  });

  it("should_ask_to_wait_when_the_bet_is_refused_for_too_many_requests", async () => {
    const api = crashApi(current(openRound()));
    api.placeCrashBet.mockRejectedValueOnce(new ApiError("too_many_requests", "slow down", 429));
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText("Apuestas abiertas.")).toBeTruthy());
    fireEvent.submit(
      screen.getByLabelText("Monto de tu apuesta").closest("form") as HTMLFormElement,
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Demasiados intentos. Espera unos segundos.",
    );
  });

  it("renders as Guacharasaurio and never shows the word Dino", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText("Apuestas abiertas.")).toBeTruthy());
    expect(document.body.textContent).not.toMatch(/dino/i);
  });

  it("folds the how-to steps under ¿Cómo se juega?, closed by default", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client);
    const summary = screen.getByText("¿Cómo se juega?");
    const details = summary.closest("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    const steps = Array.from(details.querySelectorAll("ol > li")).map((li) => li.textContent);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toMatch(/Apostar antes del arranque/);
    expect(steps[1]).toMatch(/Retirar \(o Enter \/ Espacio\)/);
  });

  it("heads the page with the game's art badge and no second balance", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client);
    const heading = screen.getByRole("heading", { level: 1, name: "Guacharasaurio" });
    const badge = heading.previousElementSibling;
    expect(badge?.classList.contains("mini-head-badge")).toBe(true);
    expect(badge?.getAttribute("aria-hidden")).toBe("true");
    // The shell's header already shows the balance; the game does not repeat it.
    const page = heading.closest(".crash") as HTMLElement;
    expect(page.textContent).not.toMatch(/Saldo/);
  });

  it("shows the multiplier above the scene, not on top of it", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client);
    const stage = screen.getByRole("region", { name: "Pista" });
    const multiplier = stage.querySelector(".crash-multiplier") as HTMLElement;
    expect(multiplier.textContent).toBe("1,50x");
    expect(multiplier.closest(".crash-scene")).toBeNull();
  });

  // The side panel keeps the same parts in every phase (the main button, the round's state, the
  // stake form, the instructions), so it does not shrink at takeoff and grow back after.
  const panelParts = () => {
    const panel = screen.getByRole("complementary", { name: "Tu apuesta" });
    const field = screen.getByLabelText("Monto de tu apuesta") as HTMLInputElement;
    const form = field.closest("form") as HTMLFormElement;
    const classes = (parent: Element) =>
      Array.from(parent.children).map((child) => child.className.split(" ")[0]);
    return { parts: [...classes(panel), ...classes(form).slice(0, 2)], field };
  };
  const PARTS = ["crash-bet", "mini-howto", "crash-fairness", "crash-action", "crash-slot"];

  it("keeps the stake form, disabled, while a round flies without a bet", async () => {
    const api = crashApi(current(flyingRound()));
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText(/ya arrancó/)).toBeTruthy());
    const { parts, field } = panelParts();
    expect(parts).toEqual(PARTS);
    expect(field.disabled).toBe(true);
    const submit = screen.getByRole("button", { name: "Apuestas cerradas" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
  });

  it("puts Retirar where Apostar was while the round flies with a bet", async () => {
    const api = crashApi(
      current(flyingRound(), {
        betId: BET,
        stake: "1000",
        status: "pending",
        cashoutHundredths: null,
        payout: null,
      }),
    );
    await renderCrash(api.client);
    const cashout = await screen.findByRole("button", { name: /Retirar/ });
    const { parts, field } = panelParts();
    expect(parts).toEqual(PARTS);
    expect(field.disabled).toBe(true);
    // The main button comes first in the form, before the stake, so it is reachable on a phone.
    const form = field.closest("form") as HTMLFormElement;
    expect(form.firstElementChild?.contains(cashout)).toBe(true);
    expect(screen.queryByRole("button", { name: /Apostar/ })).toBeNull();
  });

  it("keeps the same panel parts once the round has crashed", async () => {
    const api = crashApi(current(resolvedRound()));
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText("¡Impacto! 2,45x")).toBeTruthy());
    expect(panelParts().parts).toEqual(PARTS);
  });

  it("keeps the main button disabled, waiting for takeoff, once the bet is placed", async () => {
    const api = crashApi(
      current(openRound(), {
        betId: BET,
        stake: "1000",
        status: "pending",
        cashoutHundredths: null,
        payout: null,
      }),
    );
    await renderCrash(api.client);
    const waiting = await screen.findByRole("button", { name: "Esperando el arranque" });
    expect((waiting as HTMLButtonElement).disabled).toBe(true);
    expect(panelParts().field.disabled).toBe(true);
  });

  it("makes Retirar a plain button, so it never submits the stake form", async () => {
    const api = crashApi(
      current(flyingRound(), {
        betId: BET,
        stake: "1000",
        status: "pending",
        cashoutHundredths: null,
        payout: null,
      }),
    );
    await renderCrash(api.client);
    const cashout = await screen.findByRole("button", { name: /Retirar/ });
    expect(cashout.getAttribute("type")).toBe("button");
  });

  it("says Cargando… on the main button until the round arrives", async () => {
    const api = crashApi(current(openRound()));
    api.client.getCurrentCrash = () => new Promise(() => {});
    await renderCrash(api.client);
    const loading = screen.getByRole("button", { name: "Cargando…" });
    expect((loading as HTMLButtonElement).disabled).toBe(true);
  });

  it("tells a player with no bet that the flying round already took off", async () => {
    const api = crashApi(current(flyingRound()));
    await renderCrash(api.client);
    await waitFor(() =>
      expect(screen.getByText(/Esta ronda ya arrancó\. Espera la próxima/)).toBeTruthy(),
    );
    expect(screen.queryByRole("button", { name: /Retirar/ })).toBeNull();
  });

  const pendingBet = {
    betId: BET,
    stake: "1000" as const,
    status: "pending" as const,
    cashoutHundredths: null,
    payout: null,
  };

  it("cashes out with Enter and shows the hint", async () => {
    const api = crashApi(current(flyingRound(), pendingBet));
    await renderCrash(api.client);
    await screen.findByRole("button", { name: /Retirar/ });
    expect(screen.getByText("o pulsa Enter / Espacio")).toBeTruthy();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    await waitFor(() => expect(api.cashOutCrash).toHaveBeenCalledWith("dino-crash", BET));
  });

  it("cashes out with Space", async () => {
    const api = crashApi(current(flyingRound(), pendingBet));
    await renderCrash(api.client);
    await screen.findByRole("button", { name: /Retirar/ });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space" }));
    });
    await waitFor(() => expect(api.cashOutCrash).toHaveBeenCalledWith("dino-crash", BET));
  });

  it("ignores a held key (repeat) and never cashes out twice", async () => {
    const api = crashApi(current(flyingRound(), pendingBet));
    await renderCrash(api.client);
    await screen.findByRole("button", { name: /Retirar/ });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    await waitFor(() => expect(api.cashOutCrash).toHaveBeenCalledTimes(1));
  });

  it("does not cash out from the keyboard without a bet, or before takeoff", async () => {
    const flyingNoBet = crashApi(current(flyingRound()));
    await renderCrash(flyingNoBet.client);
    await waitFor(() => expect(screen.getByText(/ya arrancó/)).toBeTruthy());
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    expect(flyingNoBet.cashOutCrash).not.toHaveBeenCalled();
    cleanup();

    const openWithBet = crashApi(current(openRound(), pendingBet));
    await renderCrash(openWithBet.client);
    await waitFor(() => expect(screen.getByText(/Apuesta lista/)).toBeTruthy());
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    expect(openWithBet.cashOutCrash).not.toHaveBeenCalled();
  });

  it("does not cash out from the keyboard while the stake field has focus", async () => {
    const api = crashApi(current(openRound()));
    await renderCrash(api.client);
    const field = (await screen.findByLabelText("Monto de tu apuesta")) as HTMLInputElement;
    field.focus();
    act(() => {
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(api.cashOutCrash).not.toHaveBeenCalled();
  });

  it("offers a cash-out when flying with a pending bet, and cashes out", async () => {
    const api = crashApi(
      current(flyingRound(), {
        betId: BET,
        stake: "1000",
        status: "pending",
        cashoutHundredths: null,
        payout: null,
      }),
    );
    await renderCrash(api.client);
    const button = await screen.findByRole("button", { name: /Retirar/ });
    expect(button.textContent).toContain("15.00");
    fireEvent.click(button);
    await waitFor(() => expect(api.cashOutCrash).toHaveBeenCalledWith("dino-crash", BET));
    await waitFor(() => expect(screen.getByText("¡Retiraste!")).toBeTruthy());
    expect(screen.getByText(/Ganaste 18\.00 créditos con 1,80x\./)).toBeTruthy();
  });

  it("announces the impact of a resolved round", async () => {
    const api = crashApi(current(resolvedRound()));
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText("¡Impacto! 2,45x")).toBeTruthy());
  });

  it("shows the loss when the settled bet was not cashed out", async () => {
    const settled: CrashRound = { ...resolvedRound(), status: "settled" };
    const api = crashApi(
      current(settled, {
        betId: BET,
        stake: "1000",
        status: "settled",
        cashoutHundredths: null,
        payout: "0",
      }),
    );
    await renderCrash(api.client);
    await waitFor(() => expect(screen.getByText("¡Te alcanzó!")).toBeTruthy());
    expect(screen.getByText(/Perdiste tu apuesta de 10\.00 créditos en 2,45x\./)).toBeTruthy();
  });

  it("lists the recent rounds as pills", async () => {
    const finished: CrashRound = { ...resolvedRound(), status: "settled" };
    const api = crashApi(current(openRound()), [finished]);
    await renderCrash(api.client);
    const history = await screen.findByRole("region", { name: "Últimas rondas" });
    expect(history.textContent).toContain("2,45x");
    // After the bet panel, so on a phone a long history never pushes the main button down.
    const panel = screen.getByRole("complementary", { name: "Tu apuesta" });
    expect(panel.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(history.closest(".crash-stage")).toBeNull();
  });
});
