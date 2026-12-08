import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HowToPlay } from "./HowToPlay";
import { MiniGameHeading } from "./MiniGameHeading";

afterEach(cleanup);

describe("MiniGameHeading", () => {
  it("names the game in the h1 and keeps the art badge out of the accessible name", () => {
    render(
      <MiniGameHeading title="Despegue" art={<svg data-testid="art" />}>
        <span>Crash · en vivo</span>
      </MiniGameHeading>,
    );
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("Despegue");
    const badge = screen.getByTestId("art").parentElement;
    expect(badge?.getAttribute("aria-hidden")).toBe("true");
    expect(badge?.nextElementSibling).toBe(heading);
    expect(screen.getByText("Crash · en vivo")).toBeTruthy();
  });
});

describe("HowToPlay", () => {
  it("lists the steps in order inside a disclosure that starts closed", () => {
    const { container } = render(
      <HowToPlay steps={["Apuesta.", "Retira."]}>
        <p>Nota.</p>
      </HowToPlay>,
    );
    const details = container.querySelector("details");
    expect(details?.open).toBe(false);
    expect(details?.querySelector("summary")?.textContent).toBe("¿Cómo se juega?");
    const items = Array.from(details?.querySelectorAll("ol > li") ?? []).map(
      (li) => li.textContent,
    );
    expect(items).toEqual(["Apuesta.", "Retira."]);
    expect(screen.getByText("Nota.")).toBeTruthy();
  });
});
