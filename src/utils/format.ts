/**
 * Format a timestamp in ms to a human-readable relative string.
 * 0 → "0ms", 1000 → "1000ms", 1500 → "1.500s", 62000 → "1m 2s"
 */
export function formatTimestamp(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 3)}s`;
  const m = Math.floor(ms / 60_000);
  const s = ms % 60_000;
  if (s === 0) return `${m}m`;
  return `${m}m ${(s / 1000).toFixed(0)}s`;
}

/**
 * Format a duration in milliseconds.
 * e.g. "450ms", "1.23s", "2m 10s"
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)}s`;
  const m = Math.floor(ms / 60_000);
  const s = ((ms % 60_000) / 1000).toFixed(0);
  return `${m}m ${s}s`;
}

/**
 * Generate time tick marks for a given zoom level.
 */
export function generateTicks(
  viewStartMs: number,
  viewEndMs: number,
  pixelsPerMs: number
): { ms: number; label: string; major: boolean }[] {
  const durationMs = viewEndMs - viewStartMs;
  if (durationMs <= 0) return [];

  const targetTickSpacingPx = 80;
  const targetMsPerTick = targetTickSpacingPx / pixelsPerMs;
  const intervalMs = pickNiceInterval(targetMsPerTick);
  const majorIntervalMs = intervalMs * 5;

  const ticks: { ms: number; label: string; major: boolean }[] = [];
  const firstTickMs = Math.ceil(viewStartMs / intervalMs) * intervalMs;
  const lastTickMs = Math.floor(viewEndMs / intervalMs) * intervalMs;

  for (let ms = firstTickMs; ms <= lastTickMs; ms += intervalMs) {
    const isMajor = ms % majorIntervalMs === 0;
    ticks.push({ ms, label: formatTickLabel(ms, intervalMs), major: isMajor });
  }

  return ticks;
}

function pickNiceInterval(targetMs: number): number {
  const candidates = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000,
    10_000, 20_000, 30_000, 60_000, 120_000, 300_000, 600_000];
  for (const c of candidates) {
    if (c >= targetMs) return c;
  }
  return candidates[candidates.length - 1];
}

function formatTickLabel(ms: number, intervalMs: number): string {
  if (intervalMs >= 600_000) {
    const h = ms / 3_600_000;
    return `${h.toFixed(1)}h`;
  }
  if (intervalMs >= 60_000) {
    const m = Math.floor(ms / 60_000);
    const rem = ms % 60_000;
    const h = Math.floor(ms / 3_600_000);
    return h > 0 ? `${h}h${m % 60}m` : `${m}m`;
  }
  if (intervalMs >= 1000) {
    const s = ms / 1000;
    return `${Number.isInteger(s) ? s : s.toFixed(1)}s`;
  }
  return `${ms.toFixed(0)}ms`;
}
