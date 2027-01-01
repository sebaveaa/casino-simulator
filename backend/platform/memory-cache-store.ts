import type { CacheStore } from "./cache";

/** An in-memory `CacheStore` for route tests. It ignores the TTL: tests never wait for one. */
export function createMemoryCacheStore(): CacheStore {
  const values = new Map<string, string>();
  return {
    get: async (key) => values.get(key) ?? null,
    set: async (key, value) => {
      values.set(key, value);
      return "OK";
    },
    del: async (key) => (values.delete(key) ? 1 : 0),
  };
}
