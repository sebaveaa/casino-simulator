import { describe, expect, it } from "vitest";
import { CRASH_GAMES } from "./crash";
import { gameIdSchema, gameIds } from "./game";

describe("game catalog", () => {
  it("lists every active game including Crash variants and excludes legacy slots", () => {
    for (const crashGame of CRASH_GAMES) {
      expect(gameIds).toContain(crashGame);
    }
    expect(gameIds).not.toContain("slots");
    expect(gameIdSchema.safeParse("slots").success).toBe(false);
  });
});
