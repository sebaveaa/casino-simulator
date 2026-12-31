function clamp01(value: number): number {
  if (!Number.isFinite(value)) return value > 0 ? 1 : 0;
  return Math.min(1, Math.max(0, value));
}

/** Race progress in [0, 1] for a wall-clock time. A non-positive duration is already finished. */
export function trackProgress(nowMs: number, startedAtMs: number, durationMs: number): number {
  if (durationMs <= 0) return 1;
  return clamp01((nowMs - startedAtMs) / durationMs);
}
