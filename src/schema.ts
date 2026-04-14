// ─── Core Data Types ─────────────────────────────────────────────────────────

export interface TimelineSpan {
  /** Unique identifier */
  id: string;
  /** Display label */
  label: string;
  /** Start time in milliseconds (relative to timeline origin) */
  startMs: number;
  /** End time in milliseconds (relative to timeline origin) */
  endMs: number;
  /** Hex color, e.g. "#678fff". Auto-assigned if omitted. */
  color?: string;
  /** Category used for color-keying */
  category?: string;
  /** Arbitrary extra data */
  metadata?: Record<string, unknown>;
  /** Parent span id (for hierarchical nesting inside a lane) */
  parentId?: string | null;
  /** Which lane this span lives in */
  laneId: string;
}

/** A span positioned inside a specific lane row */
export interface LaneSpan {
  span: TimelineSpan;
  laneId: string;
  leftPx: number;
  widthPx: number;
}

// ─── Lane ────────────────────────────────────────────────────────────────────

export interface Lane {
  id: string;
  /** Display label shown in the sidebar */
  label: string;
  /** Order in the timeline */
  order: number;
}

// ─── Color Palette ───────────────────────────────────────────────────────────

export const PALETTE = [
  '#678fff', '#a78bfa', '#34d399', '#fb923c',
  '#f472b6', '#facc15', '#22d3ee', '#fb7185',
  '#86efac', '#c084fc', '#fdba74', '#93c5fd',
];

const CATEGORY_COLOR_MAP: Record<string, string> = {
  llm: '#a78bfa', openai: '#34d399', anthropic: '#678fff',
  http: '#22d3ee', database: '#fb923c', db: '#fb923c',
  sql: '#fb923c', render: '#f472b6', frontend: '#f472b6',
  backend: '#34d399', auth: '#facc15', cache: '#86efac',
  queue: '#fb7185', infra: '#93c5fd',
};

export function getColorForSpan(span: TimelineSpan, fallbackIndex: number): string {
  if (span.color) return span.color;
  if (span.category) {
    const cached = CATEGORY_COLOR_MAP[span.category.toLowerCase()];
    if (cached) return cached;
  }
  return PALETTE[fallbackIndex % PALETTE.length];
}

// ─── Zoom / View State ───────────────────────────────────────────────────────

export interface ZoomState {
  pixelsPerMs: number;
  scrollLeftMs: number; // always relative (≥ 0 when not zoomed)
}

export function msToPx(ms: number, zoom: ZoomState): number {
  return (ms - zoom.scrollLeftMs) * zoom.pixelsPerMs;
}

export function pxToMs(px: number, zoom: ZoomState): number {
  return px / zoom.pixelsPerMs + zoom.scrollLeftMs;
}

// ─── Sample Data ─────────────────────────────────────────────────────────────

export const SAMPLE_LANES: Lane[] = [
  { id: 'lane-1', label: 'HTTP',          order: 0 },
  { id: 'lane-2', label: 'LLM',           order: 1 },
  { id: 'lane-3', label: 'Database',     order: 2 },
  { id: 'lane-4', label: 'Response',     order: 3 },
];

export const SAMPLE_SPANS: TimelineSpan[] = [
  { id: 's1',  label: 'User Request',           startMs: 0,    endMs: 3200,  color: '#678fff', category: 'http',     laneId: 'lane-1', metadata: { method: 'POST', path: '/api/chat' } },
  { id: 's2',  label: 'Auth Middleware',         startMs: 10,   endMs: 210,   color: '#facc15', category: 'auth',     laneId: 'lane-1', parentId: 's1',  metadata: { tokenValid: true } },
  { id: 's3',  label: 'LLM Call',               startMs: 220,  endMs: 2100,  color: '#a78bfa', category: 'llm',     laneId: 'lane-2', parentId: 's1',  metadata: { model: 'gpt-4o', tokens: 1840 } },
  { id: 's4',  label: 'Prompt Rendering',       startMs: 225,  endMs: 390,   color: '#f472b6', category: 'render',  laneId: 'lane-2', parentId: 's3',  metadata: { template: 'chat.j2' } },
  { id: 's5',  label: 'Tokenisation',            startMs: 395,  endMs: 510,   color: '#c084fc', category: 'llm',     laneId: 'lane-2', parentId: 's3' },
  { id: 's6',  label: 'Model Inference',        startMs: 515,  endMs: 2080,  color: '#a78bfa', category: 'llm',     laneId: 'lane-2', parentId: 's3' },
  { id: 's7',  label: 'DB Query — Fetch Context', startMs: 420, endMs: 880,   color: '#fb923c', category: 'db',      laneId: 'lane-3', parentId: 's3', metadata: { rowsReturned: 48 } },
  { id: 's8',  label: 'Vector Search',           startMs: 425, endMs: 760,   color: '#fb923c', category: 'db',      laneId: 'lane-3', parentId: 's7' },
  { id: 's9',  label: 'Cache Lookup',            startMs: 765, endMs: 872,   color: '#86efac', category: 'cache',   laneId: 'lane-3', parentId: 's7' },
  { id: 's10', label: 'Response Assembly',       startMs: 2090, endMs: 2280, color: '#34d399', category: 'backend', laneId: 'lane-4', parentId: 's1' },
  { id: 's11', label: 'JSON Serialise',          startMs: 2095, endMs: 2160, color: '#34d399', category: 'backend', laneId: 'lane-4', parentId: 's10' },
  { id: 's12', label: 'HTTP Response',           startMs: 2285, endMs: 3180, color: '#678fff', category: 'http',    laneId: 'lane-1', parentId: 's1',  metadata: { statusCode: 200 } },
];
