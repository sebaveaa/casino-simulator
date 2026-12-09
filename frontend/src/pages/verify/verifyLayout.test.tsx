import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it } from "vitest";
import { App } from "../../App";
import { createMockApiClient } from "../../api";
import { routes } from "../../app/routes";
import { seedSession } from "../../test/session";

// Vitest does not load CSS into jsdom, but jsdom does cascade a stylesheet it is given. The page
// gets the real global and verifier rules, so the test reads the `flex` values the browser uses.
// Layout itself (pixel heights) is measured in a real browser; see the task's state notes.
const stylesheet = ["src/styles.css", "src/pages/verify/verify.css"]
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");

beforeEach(() => {
  seedSession();
  const style = document.createElement("style");
  style.dataset.test = "verify-layout";
  style.textContent = stylesheet;
  document.head.append(style);
});

afterEach(() => {
  cleanup();
  document.head.querySelector('style[data-test="verify-layout"]')?.remove();
  localStorage.clear();
});

function renderVerify() {
  const router = createMemoryRouter(routes, { initialEntries: ["/verify"] });
  render(<App client={createMockApiClient()} router={router} />);
}

it("should_keep_each_field_at_its_natural_height_when_it_sits_in_the_column_of_a_verify_field", async () => {
  renderVerify();
  const select = (await screen.findByLabelText("Juego")) as HTMLSelectElement;
  const games = [...select.options].map((option) => option.value).filter(Boolean);
  expect(games.length).toBeGreaterThan(1);
  for (const game of games) {
    fireEvent.change(screen.getByLabelText("Juego"), { target: { value: game } });

    const columnFields = [...document.querySelectorAll(".verify-field > .wallet-input")];
    expect(columnFields.length).toBeGreaterThan(0);
    for (const field of columnFields) {
      const style = getComputedStyle(field);
      // A flex basis in a column is a height: `.wallet-input`'s 160 px made these fields 160 px tall.
      expect({ id: field.id, grow: style.flexGrow, basis: style.flexBasis }).toEqual({
        id: field.id,
        grow: "0",
        basis: "auto",
      });
    }
  }
});

it("should_let_the_round_id_grow_in_width_when_it_shares_a_row_with_its_button", async () => {
  renderVerify();
  fireEvent.change(await screen.findByLabelText("Juego"), { target: { value: "races" } });

  const round = screen.getByLabelText("Id de la ronda");

  expect(round.parentElement?.classList.contains("wallet-row")).toBe(true);
  expect(getComputedStyle(round).flexGrow).toBe("1");
});
