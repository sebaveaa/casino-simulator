import {
  CLIENT_SEED_MAX_LENGTH,
  computeOutcome,
  createRng,
  hashServerSeed,
  rotateSeedPairResponseSchema,
  roulette,
  seedPairResponseSchema,
} from "@casino/shared";
import { describe, expect, it } from "vitest";
import { createMockApiClient } from "./mock";

const selection = { type: "color", color: "red" } as const;
const spin = { bets: [{ stake: "100", selection }] };

describe("mock API client: seed pair", () => {
  it("rotates: reveals the old server seed and starts a new pair at nonce 0", async () => {
    const api = createMockApiClient();
    const before = await api.getSeedPair();
    await api.placeRouletteBet(spin, crypto.randomUUID());

    const { revealed, active } = rotateSeedPairResponseSchema.parse(await api.rotateSeedPair());
    expect(revealed).toMatchObject({
      id: before.id,
      serverSeedHash: before.serverSeedHash,
      clientSeed: before.clientSeed,
    });
    expect(await hashServerSeed(revealed.serverSeed)).toBe(before.serverSeedHash);
    expect(active).toMatchObject({ clientSeed: before.clientSeed, nextNonce: 0 });
    expect(active.id).not.toBe(before.id);
    expect(active.serverSeedHash).not.toBe(before.serverSeedHash);
    expect(await api.getSeedPair()).toEqual(active);
  });

  it("changing the client seed rotates the pair with the chosen seed", async () => {
    const api = createMockApiClient();
    const before = await api.getSeedPair();
    const { revealed, active } = await api.setClientSeed({ clientSeed: "mi-semilla" });
    expect(revealed.id).toBe(before.id);
    expect(revealed.clientSeed).toBe(before.clientSeed);
    expect(seedPairResponseSchema.parse(active)).toMatchObject({
      clientSeed: "mi-semilla",
      nextNonce: 0,
    });
  });

  it("refuses an empty or too long client seed", async () => {
    const api = createMockApiClient();
    const before = await api.getSeedPair();
    for (const clientSeed of ["", "x".repeat(CLIENT_SEED_MAX_LENGTH + 1)]) {
      await expect(api.setClientSeed({ clientSeed })).rejects.toMatchObject({
        code: "invalid_request",
        status: 400,
      });
    }
    expect(await api.getSeedPair()).toEqual(before);
  });

  it("draws roulette spins from the pair, so the revealed seed recomputes them", async () => {
    const api = createMockApiClient();
    const pair = await api.getSeedPair();
    const first = await api.placeRouletteBet(spin, crypto.randomUUID());
    const second = await api.placeRouletteBet(spin, crypto.randomUUID());
    expect(first.fairness).toMatchObject({ seedPairId: pair.id, nonce: 0 });
    expect(second.fairness).toMatchObject({ seedPairId: pair.id, nonce: 1 });
    expect((await api.getSeedPair()).nextNonce).toBe(2);

    const { revealed } = await api.rotateSeedPair();
    for (const bet of [first, second]) {
      const outcome = await computeOutcome({
        serverSeed: revealed.serverSeed,
        clientSeed: bet.fairness.clientSeed,
        nonce: bet.fairness.nonce,
      });
      expect(roulette.resolve({ stake: 100n, selection }, createRng(outcome))).toEqual(bet.result);
    }
  });

  it("refuses to rotate while a Cruza la Calle game is in progress", async () => {
    const api = createMockApiClient({ chickenRoads: [null] });
    const before = await api.getSeedPair();
    const { game } = await api.startChickenRoadGame({ stake: "1000" }, crypto.randomUUID());
    await expect(api.rotateSeedPair()).rejects.toMatchObject({ code: "conflict", status: 409 });
    await expect(api.setClientSeed({ clientSeed: "otra" })).rejects.toMatchObject({
      code: "conflict",
    });
    expect((await api.getSeedPair()).id).toBe(before.id);

    await api.stepChickenRoadGame({ gameId: game.gameId, lane: 1 });
    await api.cashOutChickenRoadGame({ gameId: game.gameId });
    await expect(api.rotateSeedPair()).resolves.toMatchObject({ revealed: { id: before.id } });
  });

  it("refuses to rotate during a Blackjack hand, and a rotation ends the shoe", async () => {
    // Player 10-7 against the dealer's 9-8: no natural, so the hand waits for the player.
    const api = createMockApiClient({ blackjackShoes: [[9, 8, 6, 7, 2]] });
    const first = await api.startBlackjackHand({ stake: "1000" }, crypto.randomUUID());
    expect(first.hand.status).toBe("player_turn");
    await expect(api.rotateSeedPair()).rejects.toMatchObject({ code: "conflict", status: 409 });

    await api.playBlackjackAction({ handId: first.hand.handId, action: "stand", index: 0 });
    const { active } = await api.rotateSeedPair();
    expect((await api.getCurrentBlackjackHand()).shoe).toBeNull();

    const next = await api.startBlackjackHand({ stake: "1000" }, crypto.randomUUID());
    expect(next.hand.fairness).toMatchObject({ seedPairId: active.id, nonce: 0, cardOffset: 0 });
    expect(next.hand.fairness.shoeId).not.toBe(first.hand.fairness.shoeId);
  });
});
