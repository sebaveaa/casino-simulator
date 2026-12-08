import type { RateLimitStore } from "./rate-limit";

/**
 * An in-process `RateLimitStore` for tests. Expiry is recorded but never enforced: the limiter puts
 * the window in each key, so an old window is simply never read again.
 */
export function createMemoryRateLimitStore(): RateLimitStore & { keys(): string[] } {
  const counts = new Map<string, number>();
  return {
    incr: async (key) => {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return count;
    },
    expire: async () => 1,
    keys: () => [...counts.keys()],
  };
}
