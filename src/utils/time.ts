import { TimelineSpan, Lane, PALETTE } from '../schema';

export type GroupedSpans = Map<string, TimelineSpan[]>;

/**
 * Assign a color to a span based on category or palette fallback.
 */
export function resolveSpanColor(span: TimelineSpan, fallbackIndex: number): string {
  if (span.color) return span.color;
  const PALETTE_COLOR_MAP: Record<string, string> = {
    llm: '#a78bfa', openai: '#34d399', anthropic: '#678fff',
    http: '#22d3ee', database: '#fb923c', db: '#fb923c',
    sql: '#fb923c', render: '#f472b6', frontend: '#f472b6',
    backend: '#34d399', auth: '#facc15', cache: '#86efac',
    queue: '#fb7185', infra: '#93c5fd',
  };
  if (span.category) {
    const mapped = PALETTE_COLOR_MAP[span.category.toLowerCase()];
    if (mapped) return mapped;
  }
  return PALETTE[fallbackIndex % PALETTE.length];
}

/**
 * Group spans by laneId. Returns a map: laneId → spans in that lane.
 */
export function buildLanes(lanes: Lane[], spans: TimelineSpan[]): GroupedSpans {
  const result = new Map<string, TimelineSpan[]>();
  for (const lane of lanes) {
    result.set(lane.id, []);
  }
  for (const span of spans) {
    const arr = result.get(span.laneId);
    if (arr !== undefined) arr.push(span);
  }
  return result;
}

/**
 * Compute optimal zoom/pan to fit all spans.
 */
export function fitAllSpans(spans: TimelineSpan[], containerWidthPx: number): {
  pixelsPerMs: number;
  scrollLeftMs: number;
} {
  if (spans.length === 0) return { pixelsPerMs: 0.5, scrollLeftMs: 0 };
  const minMs = Math.min(...spans.map((s) => s.startMs));
  const maxMs = Math.max(...spans.map((s) => s.endMs));
  const durationMs = maxMs - minMs || 1000;
  const padding = durationMs * 0.05;
  const ppm = containerWidthPx / (durationMs + padding * 2);
  return { pixelsPerMs: ppm, scrollLeftMs: Math.max(0, minMs - padding) };
}