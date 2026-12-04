import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { BackLink, PageHead } from "./PageHead";

afterEach(cleanup);

describe("BackLink", () => {
  it("links back with its label, the chevron hidden from assistive tech", () => {
    render(
      <MemoryRouter>
        <BackLink to="/">Volver al inicio</BackLink>
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Volver al inicio" });
    expect(link.getAttribute("href")).toBe("/");
    expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("PageHead", () => {
  it("names the page with the whole title, underline included", () => {
    render(
      <PageHead
        title={
          <>
            Carreras de <span className="underline">animales</span>
          </>
        }
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Carreras de animales" })).toBeTruthy();
  });

  it("shows the kind, the sticker and the extras when given", () => {
    const { container } = render(
      <PageHead title="Blackjack" kind="Contra la banca" sticker="Blackjack paga 3:2">
        <button type="button">Sonido</button>
      </PageHead>,
    );
    expect(container.querySelector(".page-head-kind")?.textContent).toBe("Contra la banca");
    expect(container.querySelector(".page-head-sticker")?.textContent).toBe("Blackjack paga 3:2");
    expect(container.querySelector(".page-head-end")?.textContent).toBe("Sonido");
  });

  it("leaves out what it was not given", () => {
    const { container } = render(<PageHead title="Billetera" />);
    expect(container.querySelector(".page-head-kind")).toBeNull();
    expect(container.querySelector(".page-head-sticker")).toBeNull();
    expect(container.querySelector(".page-head-end")).toBeNull();
  });
});
