import { hashServerSeed } from "@casino/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { type ApiClient, createMockApiClient } from "../api";
import { routes } from "../app/routes";
import { seedSession } from "../test/session";

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

function renderVerify(path = "/verify", client: ApiClient = createMockApiClient()) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<App client={client} router={router} />);
  return router;
}

describe("VerifyPage", () => {
  it("loads publicly without requiring a session and verifies a sample roulette spin", async () => {
    renderVerify();
    expect(screen.getByRole("heading", { level: 1, name: /Verificador/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cargar ejemplo" }));

    expect(await screen.findByText("Hash verificado: coincide")).toBeTruthy();
    expect(await screen.findByText(/Número ganador: \d+/)).toBeTruthy();
  });

  it("switches to Crash and verifies a sample round", async () => {
    renderVerify();
    fireEvent.click(screen.getByRole("button", { name: /Crash/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cargar ejemplo" }));

    expect(await screen.findByText("Hash verificado: coincide")).toBeTruthy();
    expect(await screen.findByText(/Punto de impacto:|Tope alcanzado:/)).toBeTruthy();
  });

  it("detects a mismatched server seed hash when pre-filled via URL params", async () => {
    const seed = "abc123";
    renderVerify(
      `/verify?game=roulette&serverSeed=${seed}&serverSeedHash=0000&clientSeed=demo&nonce=0`,
    );

    expect(await screen.findByText("El hash no coincide")).toBeTruthy();
    expect(await screen.findByText(await hashServerSeed(seed))).toBeTruthy();
  });

  it("switches to Blackjack and displays shoe cards from @casino/shared", async () => {
    renderVerify();
    fireEvent.click(screen.getByRole("button", { name: "Blackjack" }));
    fireEvent.click(screen.getByRole("button", { name: "Cargar ejemplo" }));

    expect(await screen.findByText("Hash verificado: coincide")).toBeTruthy();
    expect(await screen.findByRole("list", { name: "Cartas del zapato" })).toBeTruthy();
  });

  it("rotates the active seed pair in 1 click to verify a roulette spin and caches it for later visits", async () => {
    seedSession();
    const api = createMockApiClient();
    const spin = await api.placeRouletteBet(
      { bets: [{ stake: "100", selection: { type: "color", color: "red" } }] },
      "verify-roulette-key-1",
    );
    const url = `/verify?game=roulette&serverSeedHash=${spin.fairness.serverSeedHash}&clientSeed=${spin.fairness.clientSeed}&nonce=${spin.fairness.nonce}`;

    renderVerify(url, api);
    const rotateBtn = await screen.findByRole("button", {
      name: "Rotar semilla y verificar automáticamente",
    });
    fireEvent.click(rotateBtn);

    expect(await screen.findByText("Hash verificado: coincide")).toBeTruthy();
    expect(
      await screen.findByText(new RegExp(`Número ganador: ${spin.result.number}\\b`)),
    ).toBeTruthy();

    // A second visit with the same serverSeedHash auto-fills and auto-verifies from sessionStorage.
    cleanup();
    renderVerify(url, api);
    expect(await screen.findByText("Hash verificado: coincide")).toBeTruthy();
    expect(
      await screen.findByText(new RegExp(`Número ganador: ${spin.result.number}\\b`)),
    ).toBeTruthy();
  });
});
