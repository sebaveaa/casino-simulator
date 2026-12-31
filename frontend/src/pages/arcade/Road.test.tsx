import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../App";
import { createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { seedSession } from "../../test/session";
import { animate } from "./panorama";
import { street } from "./street";

vi.mock("./panorama", () => ({
  panorama: () => ({ paint: (fn: (mobile: boolean) => void) => fn(true), destroy: vi.fn() }),
  animate: vi.fn(),
}));
vi.mock("./street", () => ({ street: vi.fn(() => 0), laneX: (n: number) => 86 + 147 * n }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});
it("keeps the same game across scenes and shows the server hit without motion", async () => {
  seedSession();
  vi.stubGlobal("Path2D", class {});
  vi.stubGlobal("ResizeObserver", class {});
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const api = createMockApiClient({ chickenRoads: [2] });
  const router = createMemoryRouter(routes, { initialEntries: ["/games/mini/chicken-road"] });
  render(<App client={api} router={router} />);
  const start = await screen.findByRole("button", { name: /^Empezar/ });
  await vi.waitFor(() => expect(start.hasAttribute("disabled")).toBe(false));
  fireEvent.click(start);
  fireEvent.click(await screen.findByRole("button", { name: "Cruzar al carril 1" }));
  const lane = await screen.findByRole("button", { name: "Cruzar al carril 2" });
  const take = vi.mocked(street).mock.calls.at(-1)?.[2].take;
  fireEvent.click(screen.getByRole("button", { name: "Sushi de medianoche" }));
  expect(street).toHaveBeenLastCalledWith(
    2,
    true,
    expect.objectContaining({ take, step: 1, hit: 0 }),
  );
  fireEvent.click(lane);
  await screen.findByText("¡Te atropellaron!");
  expect(street).toHaveBeenLastCalledWith(
    2,
    true,
    expect.objectContaining({ take, step: 2, hit: 2 }),
  );
  expect(animate).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: /Cruzar al carril/ })).toBeNull();
}, 15000);
