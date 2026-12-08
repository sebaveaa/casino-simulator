import { withTimeout } from "./timeout";

/**
 * How long one cache command may take before the request gives up on Valkey and reads PostgreSQL.
 * Valkey answers in about a millisecond inside the VPC; anything slower means it is in trouble.
 */
export const CACHE_TIMEOUT_MS = 100;

/** The Redis commands the cache uses; ioredis's client satisfies it and tests pass a double. */
export type CacheStore = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", seconds: number): Promise<unknown>;
  del(key: string): Promise<number>;
};

/** The two pino levels the cache logs at. */
export type CacheLogger = {
  debug(details: object, message: string): void;
  warn(details: object, message: string): void;
};

export type GetOrLoadOptions<T> = {
  /** Checks a stored value before it is returned; a throw counts as a miss. Default: as stored. */
  parse?: (value: unknown) => T;
  /** Whether a freshly loaded value may be stored. Default: always. */
  cacheIf?: (value: T) => boolean;
};

/**
 * Cache-aside over public, rebuildable reads (README §6.1). It fails open: when Valkey errors or is
 * slow the value comes from `loader` and the request answers normally. Values are stored as JSON,
 * so a loader returns what the API already sends (amounts as strings, dates as ISO text).
 */
export type Cache = {
  getOrLoad<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
    options?: GetOrLoadOptions<T>,
  ): Promise<T>;
  /** Deletes a key. Never throws: the key's TTL is the fallback when the delete fails. */
  invalidate(key: string): Promise<void>;
};

/** Always loads and never stores: the stub service, and the behaviour when there is no Valkey. */
export const noCache: Cache = {
  getOrLoad: (_key, _ttlSeconds, loader) => loader(),
  invalidate: async () => {},
};

export type RedisCacheOptions = {
  logger: CacheLogger;
  /** Prepended to every key so cache entries never collide with other Redis data. */
  prefix?: string;
  timeoutMs?: number;
};

export function createRedisCache(
  store: CacheStore,
  { logger, prefix = "cache:", timeoutMs = CACHE_TIMEOUT_MS }: RedisCacheOptions,
): Cache {
  return {
    async getOrLoad<T>(
      name: string,
      ttlSeconds: number,
      loader: () => Promise<T>,
      { parse = (value: unknown) => value as T, cacheIf }: GetOrLoadOptions<T> = {},
    ): Promise<T> {
      const key = prefix + name;
      try {
        const stored = await withTimeout(store.get(key), timeoutMs);
        if (stored !== null) {
          const value = parse(JSON.parse(stored));
          logger.debug({ key }, "cache hit");
          return value;
        }
        logger.debug({ key }, "cache miss");
      } catch (error) {
        logger.warn({ key, err: error }, "cache read failed, loading from the source");
      }

      // A loader error is a real failure (PostgreSQL), so it propagates like it would uncached.
      const value = await loader();
      if (cacheIf && !cacheIf(value)) return value;
      try {
        await withTimeout(store.set(key, JSON.stringify(value), "EX", ttlSeconds), timeoutMs);
      } catch (error) {
        logger.warn({ key, err: error }, "cache write failed");
      }
      return value;
    },

    async invalidate(name: string): Promise<void> {
      const key = prefix + name;
      try {
        await withTimeout(store.del(key), timeoutMs);
        logger.debug({ key }, "cache invalidated");
      } catch (error) {
        logger.warn({ key, err: error }, "cache invalidation failed");
      }
    },
  };
}
