import { hashServerSeed } from "@casino/shared";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { type ApiClient, ApiError, createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { seedSession } from "../../test/session";
import { findRevealedPair } from "./revealedPairs";

beforeEach(() => {
  seedSession();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function renderPanel(client: ApiClient) {
  const router = createMemoryRouter(routes, { initialEntries: ["/wallet"] });
  render(<App client={client} router={router} />);
  const panel = screen.getByRole("region", { name: "Par de semillas" });
  const active = within(panel).getByRole("region", { name: "Par activo" });
  const pair = await client.getSeedPair();
  await within(active).findByText(pair.serverSeedHash);
  return { panel, active, pair };
}

describe("SeedPairPanel", () => {
  it("shows the active pair: server seed hash, client seed and next nonce", async () => {
    const client = createMockApiClient();
    await client.placeRouletteBet(
      { bets: [{ stake: "100", selection: { type: "color", color: "red" } }] },
      crypto.randomUUID(),
    );
    const { active, pair } = await renderPanel(client);
    expect(within(active).getByText(pair.clientSeed)).toBeTruthy();
    expect(within(active).getByTestId("seed-next-nonce").textContent).toBe("1");
  });

  it("rotates: shows the revealed server seed and the new active pair", async () => {
    const client = createMockApiClient();
    const { panel, active, pair } = await renderPanel(client);
    fireEvent.click(within(panel).getByRole("button", { name: "Rotar semillas" }));

    const revealed = await within(panel).findByRole("region", { name: "Semilla revelada" });
    const serverSeed = within(revealed).getByTestId("revealed-server-seed").textContent ?? "";
    expect(await hashServerSeed(serverSeed)).toBe(pair.serverSeedHash);
    expect(within(revealed).getByText(pair.serverSeedHash)).toBeTruthy();

    const next = await client.getSeedPair();
    expect(await within(active).findByText(next.serverSeedHash)).toBeTruthy();
    expect(within(active).getByTestId("seed-next-nonce").textContent).toBe("0");
    expect(findRevealedPair(pair.id)?.serverSeed).toBe(serverSeed);
  });

  it("changes the client seed, which rotates the pair", async () => {
    const client = createMockApiClient();
    const { panel, active, pair } = await renderPanel(client);
    fireEvent.change(within(panel).getByLabelText("Nueva semilla del cliente"), {
      target: { value: "mi-semilla-777" },
    });
    fireEvent.click(within(panel).getByRole("button", { name: "Cambiar semilla" }));

    expect(await within(active).findByText("mi-semilla-777")).toBeTruthy();
    const revealed = await within(panel).findByRole("region", { name: "Semilla revelada" });
    expect(within(revealed).getByText(pair.clientSeed)).toBeTruthy();
    expect(
      (within(panel).getByLabelText("Nueva semilla del cliente") as HTMLInputElement).value,
    ).toBe("");
  });

  it("refuses an empty or too long client seed without calling the API", async () => {
    const client = createMockApiClient();
    const setClientSeed = vi.spyOn(client, "setClientSeed");
    const { panel } = await renderPanel(client);
    const input = within(panel).getByLabelText("Nueva semilla del cliente");
    for (const value of ["   ", "x".repeat(65)]) {
      fireEvent.change(input, { target: { value } });
      fireEvent.click(within(panel).getByRole("button", { name: "Cambiar semilla" }));
      expect(
        await within(panel).findByText(
          "La semilla del cliente debe tener entre 1 y 64 caracteres.",
        ),
      ).toBeTruthy();
    }
    expect(setClientSeed).not.toHaveBeenCalled();
  });

  it("explains in Spanish that a game in progress blocks the rotation", async () => {
    const client = createMockApiClient();
    await client.startChickenRoadGame({ stake: "1000" }, crypto.randomUUID());
    const { panel, pair } = await renderPanel(client);
    fireEvent.click(within(panel).getByRole("button", { name: "Rotar semillas" }));
    expect(
      await within(panel).findByText(
        "Termine la partida en curso (Cruza la Calle o Blackjack) antes de cambiar las semillas.",
      ),
    ).toBeTruthy();
    expect((await client.getSeedPair()).id).toBe(pair.id);
    expect(within(panel).queryByRole("region", { name: "Semilla revelada" })).toBeNull();
  });

  it("says when the pair cannot be loaded", async () => {
    const client = createMockApiClient();
    vi.spyOn(client, "getSeedPair").mockRejectedValue(new ApiError("network", "down", 0));
    const router = createMemoryRouter(routes, { initialEntries: ["/wallet"] });
    render(<App client={client} router={router} />);
    const panel = screen.getByRole("region", { name: "Par de semillas" });
    await waitFor(() =>
      expect(within(panel).getByText("No se pudo cargar el par de semillas.")).toBeTruthy(),
    );
  });
});
