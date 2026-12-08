import { describe, expect, it, vi } from "vitest";
import { type CacheLogger, type CacheStore, createRedisCache, noCache } from "./cache";

/** An in-memory store that records what the cache asks of Redis. */
function fakeStore() {
  const values = new Map<string, string>();
  const store = {
    values,
    get: vi.fn(async (key: string) => values.get(key) ?? null),
    set: vi.fn(async (key: string, value: string, _mode: "EX", _seconds: number) => {
      values.set(key, value);
      return "OK";
    }),
    del: vi.fn(async (key: string) => (values.delete(key) ? 1 : 0)),
  } satisfies CacheStore & { values: Map<string, string> };
  return store;
}

function fakeLogger() {
  return { debug: vi.fn(), warn: vi.fn() } satisfies CacheLogger;
}

const broken = () => Promise.reject(new Error("connect ECONNREFUSED"));

describe("createRedisCache", () => {
  it("should_load_and_store_with_the_ttl_when_the_key_is_missing", async () => {
    const store = fakeStore();
    const logger = fakeLogger();
    const cache = createRedisCache(store, { logger, prefix: "t:" });
    const loader = vi.fn(async () => ({ rounds: ["a"] }));

    const value = await cache.getOrLoad("k", 30, loader);

    expect(value).toEqual({ rounds: ["a"] });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(store.set).toHaveBeenCalledWith("t:k", JSON.stringify({ rounds: ["a"] }), "EX", 30);
    expect(logger.debug).toHaveBeenCalledWith({ key: "t:k" }, "cache miss");
  });

  it("should_return_the_stored_value_without_loading_when_the_key_is_present", async () => {
    const store = fakeStore();
    const logger = fakeLogger();
    const cache = createRedisCache(store, { logger, prefix: "t:" });
    await cache.getOrLoad("k", 30, async () => ["first"]);
    const loader = vi.fn(async () => ["second"]);

    const value = await cache.getOrLoad("k", 30, loader);

    expect(value).toEqual(["first"]);
    expect(loader).not.toHaveBeenCalled();
    expect(logger.debug).toHaveBeenCalledWith({ key: "t:k" }, "cache hit");
  });

  it("should_not_store_the_value_when_cacheIf_rejects_it", async () => {
    const store = fakeStore();
    const cache = createRedisCache(store, { logger: fakeLogger() });

    const value = await cache.getOrLoad("k", 30, async () => ({ status: "open" }), {
      cacheIf: (loaded) => loaded.status === "settled",
    });

    expect(value).toEqual({ status: "open" });
    expect(store.set).not.toHaveBeenCalled();
  });

  it("should_reload_when_the_stored_value_no_longer_parses", async () => {
    const store = fakeStore();
    const logger = fakeLogger();
    const cache = createRedisCache(store, { logger, prefix: "" });
    store.values.set("k", JSON.stringify({ old: true }));
    const parse = (value: unknown) => {
      if (typeof value !== "object" || value === null || !("fresh" in value)) {
        throw new Error("old shape");
      }
      return value as { fresh: boolean };
    };

    const value = await cache.getOrLoad("k", 30, async () => ({ fresh: true }), { parse });

    expect(value).toEqual({ fresh: true });
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ key: "k" }),
      "cache read failed, loading from the source",
    );
  });

  it("should_load_from_the_source_and_warn_when_redis_throws", async () => {
    const store = { ...fakeStore(), get: vi.fn(broken), set: vi.fn(broken) };
    const logger = fakeLogger();
    const cache = createRedisCache(store, { logger, prefix: "t:" });

    const value = await cache.getOrLoad("k", 30, async () => 42);

    expect(value).toBe(42);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ key: "t:k" }),
      "cache read failed, loading from the source",
    );
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ key: "t:k" }),
      "cache write failed",
    );
  });

  it("should_load_from_the_source_when_redis_does_not_answer_in_time", async () => {
    const store = { ...fakeStore(), get: vi.fn(() => new Promise<string | null>(() => {})) };
    const set = store.set;
    const cache = createRedisCache(store, { logger: fakeLogger(), timeoutMs: 5 });

    await expect(cache.getOrLoad("k", 30, async () => "loaded")).resolves.toBe("loaded");
    expect(set).toHaveBeenCalled();
  });

  it("should_not_hide_an_error_from_the_loader", async () => {
    const cache = createRedisCache(fakeStore(), { logger: fakeLogger() });

    await expect(
      cache.getOrLoad("k", 30, () => Promise.reject(new Error("db down"))),
    ).rejects.toThrow("db down");
  });

  it("should_delete_the_key_when_invalidated", async () => {
    const store = fakeStore();
    const cache = createRedisCache(store, { logger: fakeLogger(), prefix: "t:" });
    await cache.getOrLoad("k", 30, async () => 1);

    await cache.invalidate("k");

    expect(store.del).toHaveBeenCalledWith("t:k");
    expect(store.values.has("t:k")).toBe(false);
  });

  it("should_warn_instead_of_throwing_when_invalidation_fails", async () => {
    const logger = fakeLogger();
    const cache = createRedisCache({ ...fakeStore(), del: vi.fn(broken) }, { logger });

    await expect(cache.invalidate("k")).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ key: "cache:k" }),
      "cache invalidation failed",
    );
  });
});

describe("noCache", () => {
  it("should_call_the_loader_every_time", async () => {
    const loader = vi.fn(async () => "value");
    await noCache.getOrLoad("k", 30, loader);
    await noCache.getOrLoad("k", 30, loader);
    expect(loader).toHaveBeenCalledTimes(2);
    await expect(noCache.invalidate("k")).resolves.toBeUndefined();
  });
});
