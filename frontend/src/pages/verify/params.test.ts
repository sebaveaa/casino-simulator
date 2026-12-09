import { describe, expect, it } from "vitest";
import {
  emptyFields,
  encodeActions,
  encodeCards,
  encodeRouletteBets,
  fieldsFromParams,
  parseFields,
  verifyHref,
} from "./params";

const HASH = "a".repeat(64);
const pairFields = { serverSeed: "s", serverSeedHash: HASH, clientSeed: "c", nonce: "4" };

describe("verify URL fields", () => {
  it("round-trips the fields through the URL, leaving out the empty ones", () => {
    const href = verifyHref({ game: "roulette", ...pairFields, number: "17", pair: "" });
    expect(href.startsWith("/verify?")).toBe(true);
    expect(href).not.toContain("pair=");
    const fields = fieldsFromParams(new URL(href, "http://x").searchParams);
    expect(fields).toEqual({ ...emptyFields, game: "roulette", ...pairFields, number: "17" });
  });

  it("falls back to roulette for an unknown game and ignores unknown params", () => {
    const fields = fieldsFromParams(new URLSearchParams("game=slots&foo=bar&nonce=2"));
    expect(fields).toEqual({ ...emptyFields, game: "roulette", nonce: "2" });
  });
});

describe("parseFields", () => {
  it("parses a roulette spin with its recorded number and selections", () => {
    const bets = encodeRouletteBets([
      { selection: { type: "straight", number: 8 }, stake: 100n, payout: 3600n },
      { selection: { type: "dozen", dozen: 2 }, stake: 50n, payout: 0n },
    ]);
    const parsed = parseFields({
      ...emptyFields,
      game: "roulette",
      ...pairFields,
      serverSeedHash: HASH.toUpperCase(),
      number: " 8 ",
      bets,
    });
    expect(parsed).toEqual({
      ok: true,
      value: {
        game: "roulette",
        input: {
          serverSeed: "s",
          serverSeedHash: HASH,
          clientSeed: "c",
          nonce: 4,
          recorded: { number: 8 },
          bets: [
            { selection: { type: "straight", number: 8 }, stake: 100n, payout: 3600n },
            { selection: { type: "dozen", dozen: 2 }, stake: 50n, payout: 0n },
          ],
        },
      },
    });
  });

  it("lists every problem of a pair game in Spanish", () => {
    const parsed = parseFields({
      ...emptyFields,
      game: "roulette",
      serverSeedHash: "xyz",
      nonce: "-1",
      number: "37",
    });
    expect(parsed).toEqual({
      ok: false,
      errors: [
        "Pegue la semilla del servidor revelada.",
        "El hash publicado debe tener 64 caracteres hexadecimales.",
        "Pegue la semilla del cliente.",
        "El nonce debe ser un número entero mayor o igual a 0.",
        "El número registrado debe estar entre 0 y 36.",
      ],
    });
  });

  it("parses a Cruza la Calle game and checks its lanes against its status", () => {
    const base = { ...emptyFields, game: "chicken-road", ...pairFields } as const;
    expect(
      parseFields({ ...base, status: "cashed_out", lanes: "2", stake: "1000", payout: "1500" }),
    ).toMatchObject({
      ok: true,
      value: {
        game: "chicken-road",
        input: { recorded: { status: "cashed_out", lanesCrossed: 2, payout: 1500n }, stake: 1000n },
      },
    });
    for (const [status, lanes] of [
      ["lost", "6"],
      ["cashed_out", "0"],
      ["completed", "5"],
    ]) {
      expect(parseFields({ ...base, status: status as string, lanes: lanes as string })).toEqual({
        ok: false,
        errors: ["Los carriles cruzados no corresponden con el estado de la partida."],
      });
    }
  });

  it("parses Blackjack actions in Spanish or English and the recorded cards", () => {
    const parsed = parseFields({
      ...emptyFields,
      game: "blackjack",
      ...pairFields,
      cardOffset: "12",
      actions: "separar, Pedir,plantarse , double",
      player: encodeCards([
        [7, 20, 3],
        [33, 9],
      ]),
      dealer: encodeCards([[0, 12]]),
    });
    expect(parsed).toMatchObject({
      ok: true,
      value: {
        game: "blackjack",
        input: {
          cardOffset: 12,
          actions: ["split", "hit", "stand", "double"],
          recorded: {
            playerHands: [
              [7, 20, 3],
              [33, 9],
            ],
            dealerCards: [0, 12],
          },
        },
      },
    });
    expect(encodeActions(["split", "hit", "stand", "double"])).toBe(
      "separar, pedir, plantarse, doblar",
    );
    expect(
      parseFields({ ...emptyFields, game: "blackjack", ...pairFields, actions: "rendirse" }),
    ).toEqual({
      ok: false,
      errors: [
        "La posición en el zapato debe ser un número entero entre 0 y 233.",
        "Las acciones deben ser pedir, plantarse, doblar o separar, separadas por comas.",
      ],
    });
  });

  it("parses races and Crash rounds with their recorded results", () => {
    const round = "22222222-2222-4222-8222-222222222222";
    expect(
      parseFields({
        ...emptyFields,
        game: "races",
        round,
        serverSeed: "s",
        serverSeedHash: HASH,
        order: "3,0,1,2,4",
      }),
    ).toEqual({
      ok: true,
      value: {
        game: "races",
        input: {
          roundId: round,
          serverSeed: "s",
          serverSeedHash: HASH,
          recorded: { winner: 3, order: [3, 0, 1, 2, 4] },
        },
      },
    });
    expect(
      parseFields({
        ...emptyFields,
        game: "aviator",
        round,
        serverSeed: "s",
        serverSeedHash: HASH,
        crash: "2000",
      }),
    ).toMatchObject({
      ok: true,
      value: { game: "aviator", input: { recorded: { crashHundredths: 2000, outcome: "cap" } } },
    });
    expect(
      parseFields({
        ...emptyFields,
        game: "dino-crash",
        round: "nope",
        serverSeed: "s",
        serverSeedHash: HASH,
      }),
    ).toEqual({ ok: false, errors: ["El id de la ronda no es válido."] });
  });

  it("refuses recorded data from a link that is not well formed", () => {
    for (const fields of [
      { game: "races", order: "0,0,1,2,3" },
      { game: "dino-crash", crash: "99" },
      { game: "roulette", bets: "straight:40@100=0" },
      { game: "blackjack", cardOffset: "0", player: "52" },
    ]) {
      const parsed = parseFields({
        ...emptyFields,
        ...pairFields,
        round: "22222222-2222-4222-8222-222222222222",
        ...fields,
      });
      expect(parsed).toEqual({
        ok: false,
        errors: ["Los datos registrados del enlace no son válidos."],
      });
    }
  });
});
