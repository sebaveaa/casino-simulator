import {
  backofficeActivityDetailSchema,
  backofficeActivityResponseSchema,
  backofficeOperationsResponseSchema,
  backofficeResultsSchema,
  backofficeRoundDetailSchema,
  currentBusinessDate,
  rotateSeedPairResponseSchema,
} from "@casino/shared";
import { afterEach, describe, expect, it } from "vitest";
import { clearMockStorage, createMockApiClient, DEMO_USER_EMAIL, DEMO_USER_PASSWORD } from "./mock";

afterEach(() => {
  clearMockStorage();
  localStorage.clear();
});

describe("mock API demo & portfolio features", () => {
  it("logs in the pre-seeded demo operator account and exposes valid backoffice schemas", async () => {
    const api = createMockApiClient();
    expect(api.isDemo).toBe(true);

    const auth = await api.login({ email: DEMO_USER_EMAIL, password: DEMO_USER_PASSWORD });
    expect(auth.user.role).toBe("operator");

    const results = await api.getBackofficeResults(currentBusinessDate());
    expect(backofficeResultsSchema.safeParse(results).success).toBe(true);

    const activity = await api.listBackofficeActivity({ limit: 10 });
    expect(backofficeActivityResponseSchema.safeParse(activity).success).toBe(true);
    expect(activity.items.length).toBeGreaterThan(0);

    const firstId = activity.items[0]?.id as string;
    const detail = await api.getBackofficeActivity(firstId);
    expect(backofficeActivityDetailSchema.safeParse(detail).success).toBe(true);

    const ops = await api.getBackofficeOperations();
    expect(backofficeOperationsResponseSchema.safeParse(ops).success).toBe(true);
    const roundId = ops.overdueRounds[0]?.id as string;
    const roundDetail = await api.getBackofficeRound(roundId);
    expect(backofficeRoundDetailSchema.safeParse(roundDetail).success).toBe(true);
  });

  it("persists balance, users, and transactions when persist is true", async () => {
    const first = createMockApiClient({ persist: true });
    await first.register({ email: "player@demo.test", password: "password123" });
    await first.deposit({ amount: "5000" }, "persist-key-1");

    const reloaded = createMockApiClient({ persist: true });
    const login = await reloaded.login({ email: "player@demo.test", password: "password123" });
    expect(login.user.email).toBe("player@demo.test");
    expect((await reloaded.getBalance()).balance).toBe("105000");
    expect((await reloaded.listTransactions()).items).toHaveLength(1);
  });

  it("rotates the active seed pair and rejects rotation while a game is in progress", async () => {
    const api = createMockApiClient();
    const before = await api.getSeedPair();
    const rotated = await api.rotateSeedPair();
    expect(rotateSeedPairResponseSchema.safeParse(rotated).success).toBe(true);
    expect(rotated.revealed.id).toBe(before.id);
    expect(rotated.revealed.serverSeedHash).toBe(before.serverSeedHash);
    expect(rotated.active.id).not.toBe(before.id);
    expect(rotated.active.nextNonce).toBe(0);

    await api.startChickenRoadGame({ stake: "1000" }, "cr-rotate-guard-1");
    await expect(api.rotateSeedPair()).rejects.toMatchObject({ code: "conflict", status: 409 });
  });
});
