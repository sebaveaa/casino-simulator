import { type CrashRound, hashServerSeed, type RaceRound } from "@casino/shared";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { type ApiClient, createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { seedSession } from "../../test/session";
import { rememberRevealedPair } from "../fairness/revealedPairs";
import { encodeActions, encodeCards, type VerifyFields, verifyHref } from "./params";

// The seeds the `shared/` tests pin: nonce 0 draws 8 on the wheel and a car on lane 3.
const SERVER_SEED = "server-seed";
const CLIENT_SEED = "client-seed";

beforeEach(() => {
  seedSession();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

/**
 * Wraps the client to record every method the screen calls, so a test can prove the verifier
 * recomputes in the browser instead of asking the API.
 */
function tracked(client: ApiClient) {
  const calls: string[] = [];
  const proxy = new Proxy(client, {
    get(target, name, receiver) {
      const value = Reflect.get(target, name, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        calls.push(String(name));
        return value.apply(target, args);
      };
    },
  });
  return { client: proxy, calls };
}

function renderVerify(client: ApiClient, href = "/verify") {
  const router = createMemoryRouter(routes, { initialEntries: [href] });
  render(<App client={client} router={router} />);
  return router;
}

const verdict = () => screen.findByTestId("verify-verdict");
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("VerifyPage", () => {
  it("verifies a roulette spin typed by hand, without asking the API to recompute", async () => {
    const { client, calls } = tracked(createMockApiClient());
    renderVerify(client);
    fill("Juego", "roulette");
    fill("Semilla del servidor (revelada)", SERVER_SEED);
    fill("Hash publicado", await hashServerSeed(SERVER_SEED));
    fill("Semilla del cliente", CLIENT_SEED);
    fill("Nonce", "0");
    fill("Número registrado (opcional)", "8");
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));

    expect((await verdict()).textContent).toContain("Coincide");
    const result = screen.getByRole("region", { name: "Resultado de la verificación" });
    expect(within(result).getAllByText("8 (negro)")).toHaveLength(2);
    expect(calls.every((name) => name === "getBalance" || name === "getSeedPair")).toBe(true);

    fill("Semilla del servidor (revelada)", "server-seeE");
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
    expect(await screen.findByText("No coincide.")).toBeTruthy();
    expect(screen.getByText("No coincide: esta semilla no es la que se publicó.")).toBeTruthy();
  });

  it("lists in Spanish what is missing before verifying", async () => {
    renderVerify(createMockApiClient());
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Pegue la semilla del servidor revelada.");
    expect(alert.textContent).toContain("Pegue la semilla del cliente.");
    expect(screen.queryByTestId("verify-verdict")).toBeNull();
  });

  it("opens from a link already filled in and verifies at once", async () => {
    const fields: Partial<VerifyFields> = {
      game: "chicken-road",
      serverSeed: SERVER_SEED,
      serverSeedHash: await hashServerSeed(SERVER_SEED),
      clientSeed: CLIENT_SEED,
      nonce: "0",
      status: "lost",
      lanes: "2",
    };
    renderVerify(createMockApiClient(), verifyHref(fields));
    expect((await verdict()).textContent).toContain("Coincide");
    expect(screen.getByText("El auto pasa por el carril 3")).toBeTruthy();
    expect((screen.getByLabelText("Carriles cruzados") as HTMLInputElement).value).toBe("2");
  });

  it("replays a Blackjack hand from its place in the shoe and compares every card", async () => {
    const href = verifyHref({
      game: "blackjack",
      serverSeed: SERVER_SEED,
      serverSeedHash: await hashServerSeed(SERVER_SEED),
      clientSeed: CLIENT_SEED,
      nonce: "2",
      cardOffset: "0",
      actions: encodeActions(["hit"]),
      player: encodeCards([[35, 14, 1]]),
      dealer: encodeCards([[15, 40, 25, 10]]),
    });
    renderVerify(createMockApiClient(), href);
    expect((await verdict()).textContent).toContain("Coincide");
    expect((screen.getByLabelText("Acciones") as HTMLInputElement).value).toBe("pedir");
  });

  it("fills the server seed in from a pair this browser saw revealed", async () => {
    const client = createMockApiClient();
    const spin = await client.placeRouletteBet(
      { bets: [{ stake: "100", selection: { type: "straight", number: 8 } }] },
      crypto.randomUUID(),
    );
    const { revealed } = await client.rotateSeedPair();
    rememberRevealedPair(revealed);
    const { fairness } = spin;
    renderVerify(
      client,
      verifyHref({
        game: "roulette",
        pair: fairness.seedPairId,
        serverSeedHash: fairness.serverSeedHash,
        clientSeed: fairness.clientSeed,
        nonce: String(fairness.nonce),
        number: String(spin.result.number),
      }),
    );
    expect((await verdict()).textContent).toContain("Coincide");
    expect(
      (screen.getByLabelText("Semilla del servidor (revelada)") as HTMLInputElement).value,
    ).toBe(revealed.serverSeed);
  });

  it("asks to rotate a pair still active, and verifies once the panel reveals it", async () => {
    const client = createMockApiClient();
    const spin = await client.placeRouletteBet(
      { bets: [{ stake: "100", selection: { type: "color", color: "red" } }] },
      crypto.randomUUID(),
    );
    const { fairness } = spin;
    renderVerify(
      client,
      verifyHref({
        game: "roulette",
        pair: fairness.seedPairId,
        serverSeedHash: fairness.serverSeedHash,
        clientSeed: fairness.clientSeed,
        nonce: String(fairness.nonce),
        number: String(spin.result.number),
      }),
    );
    expect(
      await screen.findByText(/Esta apuesta usa su par de semillas activo/, { exact: false }),
    ).toBeTruthy();
    const panel = screen.getByRole("region", { name: "Par de semillas" });
    await within(panel).findByText(fairness.serverSeedHash);
    fireEvent.click(within(panel).getByRole("button", { name: "Rotar semillas" }));
    expect((await verdict()).textContent).toContain("Coincide");
  });

  it("asks the API only for the resolved race round, then recomputes it locally", async () => {
    const roundId = "22222222-2222-4222-8222-222222222222";
    const serverSeed = "race-server-seed";
    const round: RaceRound = {
      id: roundId,
      status: "settled",
      opensAt: "2026-12-08T10:00:00.000Z",
      closesAt: "2026-12-08T10:00:30.000Z",
      serverSeedHash: await hashServerSeed(serverSeed),
      serverSeed,
      result: { winner: 3, order: [3, 0, 1, 2, 4] },
    };
    const client = createMockApiClient();
    const getRaceRound = vi.spyOn(client, "getRaceRound").mockResolvedValue(round);
    renderVerify(client);
    fill("Juego", "races");
    fill("Id de la ronda", roundId);
    fireEvent.click(screen.getByRole("button", { name: "Buscar ronda" }));

    expect((await verdict()).textContent).toContain("Coincide");
    expect(getRaceRound).toHaveBeenCalledWith(roundId);
    expect(screen.getAllByText(/1\.º Caballo/, { selector: "dd" })).toHaveLength(2);
  });

  it("explains a race round that has not run yet", async () => {
    const roundId = "22222222-2222-4222-8222-222222222222";
    const client = createMockApiClient();
    vi.spyOn(client, "getRaceRound").mockResolvedValue({
      id: roundId,
      status: "open",
      opensAt: "2026-12-08T10:00:00.000Z",
      closesAt: "2026-12-08T10:00:30.000Z",
      serverSeedHash: "a".repeat(64),
    });
    renderVerify(client, verifyHref({ game: "races", round: roundId }));
    expect(
      await screen.findByText(
        "La ronda todavía no termina: la semilla se revela cuando corre la carrera.",
      ),
    ).toBeTruthy();
  });

  it("finds a Crash round in the recent history, or says it is not there", async () => {
    const roundId = "11111111-1111-1111-1111-111111111111";
    const serverSeed = "a".repeat(64);
    const round: CrashRound = {
      id: roundId,
      status: "settled",
      opensAt: "2026-12-08T10:00:00.000Z",
      closesAt: "2026-12-08T10:00:08.000Z",
      serverSeedHash: await hashServerSeed(serverSeed),
      serverSeed,
      result: { crashHundredths: 258, outcome: "impact" },
    };
    const client = createMockApiClient();
    const history = vi
      .spyOn(client, "listCrashHistory")
      .mockResolvedValueOnce({ rounds: [round] })
      .mockResolvedValueOnce({ rounds: [] });
    renderVerify(client, verifyHref({ game: "dino-crash", round: roundId }));
    expect((await verdict()).textContent).toContain("Coincide");
    expect(history).toHaveBeenCalledWith("dino-crash", { limit: 50 });
    expect(screen.getAllByText("Impacto en 2,58x", { selector: "dd" })).toHaveLength(2);

    fill("Juego", "aviator");
    fill("Id de la ronda", roundId);
    fireEvent.click(screen.getByRole("button", { name: "Buscar ronda" }));
    expect(
      await screen.findByText(
        "No se encontró la ronda entre las últimas 50. Pegue la semilla revelada y el hash de la ronda.",
      ),
    ).toBeTruthy();
  });

  it("is linked from the navigation", async () => {
    const router = renderVerify(createMockApiClient(), "/");
    const nav = screen.getByRole("navigation", { name: "Principal" });
    fireEvent.click(within(nav).getByRole("link", { name: "Verificar" }));
    expect(router.state.location.pathname).toBe("/verify");
    expect(await screen.findByRole("heading", { name: "Verificador" })).toBeTruthy();
  });
});
