import { useState, useCallback, useMemo } from 'react';
import { TimelineSpan, ZoomState, Lane, SAMPLE_LANES, SAMPLE_SPANS } from '../schema';
import { adaptJson, detectOtelFormat } from '../utils/otelAdapter';
import { buildLanes } from '../utils/time';

let _spanCounter = 1000;
let _laneCounter = 1000;
export const genSpanId = () => `span-${++_spanCounter}`;
export const genLaneId = () => `lane-${++_laneCounter}`;

// ─── Undo History ────────────────────────────────────────────────────────────

export interface HistoryEntry {
  spans: TimelineSpan[];
  lanes: Lane[];
}

export interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

const MAX_HISTORY = 50;
let _toastCounter = 0;

export function useTimelineState() {
  const [spans, setSpans] = useState<TimelineSpan[]>(SAMPLE_SPANS);
  const [lanes, setLanes] = useState<Lane[]>(SAMPLE_LANES);
  const [zoom, setZoom] = useState<ZoomState>({
    pixelsPerMs: 0.5,
    scrollLeftMs: 0,
  });

  // ── Undo history ───────────────────────────────────────────────────────────
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  /** Push current state before a mutating action (delete, drag, resize, etc.) */
  const pushHistory = useCallback(() => {
    const entry: HistoryEntry = {
      spans: JSON.parse(JSON.stringify(spans)),
      lanes: JSON.parse(JSON.stringify(lanes)),
    };
    setHistory((prev) => {
      // Truncate forward history when pushing from the middle
      const trimmed = prev.slice(0, historyIndex + 1);
      return [...trimmed, entry].slice(-MAX_HISTORY);
    });
    setHistoryIndex((prev) => Math.min(prev + 1, MAX_HISTORY - 1));
  }, [spans, lanes, historyIndex]);

  const canUndo = historyIndex >= 0;

  const undo = useCallback(() => {
    if (historyIndex < 0) return;
    const entry = history[historyIndex];
    if (!entry) return;
    setSpans(entry.spans);
    setLanes(entry.lanes);
    setHistoryIndex((prev) => prev - 1);
  }, [history, historyIndex]);

  // ── Toast notifications ────────────────────────────────────────────────────
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = `toast-${++_toastCounter}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // ─── Lane CRUD ───────────────────────────────────────────────────────────

  const addLane = useCallback((label: string) => {
    const id = genLaneId();
    const order = lanes.length;
    setLanes((prev) => [...prev, { id, label, order }]);
    return id;
  }, [lanes.length]);

  const updateLane = useCallback((id: string, patch: Partial<Lane>) => {
    setLanes((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }, []);

  const deleteLane = useCallback((id: string) => {
    setLanes((prev) => {
      const filtered = prev.filter((l) => l.id !== id);
      return filtered.map((l, i) => ({ ...l, order: i }));
    });
    setSpans((prev) => prev.filter((s) => s.laneId !== id));
  }, []);

  const reorderLane = useCallback((fromIndex: number, toIndex: number) => {
    setLanes((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next.map((l, i) => ({ ...l, order: i }));
    });
  }, []);

  // ─── Span CRUD ───────────────────────────────────────────────────────────

  const addSpan = useCallback((span: Omit<TimelineSpan, 'id'> & { id?: string }) => {
    const id = span.id ?? genSpanId();
    setSpans((prev) => [...prev, { ...span, id } as TimelineSpan]);
    return id;
  }, []);

  const updateSpan = useCallback((id: string, patch: Partial<TimelineSpan>) => {
    setSpans((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const deleteSpan = useCallback((id: string) => {
    pushHistory();
    setSpans((prev) => prev.filter((s) => s.id !== id));
  }, [pushHistory]);

  // ─── Lane + pixel positions ──────────────────────────────────────────────

  const sortedLanes = useMemo(
    () => [...lanes].sort((a, b) => a.order - b.order),
    [lanes]
  );

  const spansByLane = useMemo(() => buildLanes(lanes, spans), [lanes, spans]);

  // ─── Import / Export ─────────────────────────────────────────────────────

  const importSpans = useCallback((json: string) => {
    try {
      const result = adaptJson(json);

      if (result.format === 'otlp') {
        setLanes(result.lanes);
        setSpans(result.spans);
        return result;
      }

      // Native / custom format
      const data = JSON.parse(json);
      let importedLanes: Lane[] = [];
      let importedSpans: TimelineSpan[] = [];

      if (Array.isArray(data)) {
        const arr: TimelineSpan[] = data;
        if (!arr.length) throw new Error('No spans found in JSON');
        const laneIds = [...new Set(arr.map((s) => s.laneId))];
        importedLanes = laneIds.map((id, i) => ({
          id,
          label: id.replace(/^lane-/, 'Lane '),
          order: i,
        }));
        importedSpans = arr;
      } else {
        if (data.lanes) importedLanes = data.lanes;
        if (data.spans) importedSpans = data.spans;
      }

      setLanes(importedLanes);
      setSpans(importedSpans);
      return { format: 'native' as const, lanes: importedLanes, spans: importedSpans };
    } catch (err) {
      throw new Error(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, []);

  const exportSpans = useCallback((): string => {
    return JSON.stringify({ lanes, spans }, null, 2);
  }, [lanes, spans]);

  // ─── Zoom helpers ───────────────────────────────────────────────────────

  const zoomIn = useCallback(() => {
    setZoom((z) => ({ ...z, pixelsPerMs: z.pixelsPerMs * 1.5 }));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => ({ ...z, pixelsPerMs: Math.max(z.pixelsPerMs / 1.5, 0.0001) }));
  }, []);

  const pan = useCallback((deltaMs: number) => {
    setZoom((z) => ({ ...z, scrollLeftMs: Math.max(0, z.scrollLeftMs + deltaMs) }));
  }, []);

  const fitAll = useCallback((containerWidthPx: number) => {
    if (!spans.length) return;
    const minMs = Math.min(...spans.map((s) => s.startMs));
    const maxMs = Math.max(...spans.map((s) => s.endMs));
    const durationMs = maxMs - minMs || 1000;
    const padding = durationMs * 0.05 || 500;
    const ppm = containerWidthPx / (durationMs + padding * 2);
    setZoom({ pixelsPerMs: ppm, scrollLeftMs: Math.max(0, minMs - padding) });
  }, [spans]);

  const setZoomAtPoint = useCallback((
    newPpm: number,
    anchorMs: number,
    currentZoom: ZoomState
  ) => {
    const anchorPx = (anchorMs - currentZoom.scrollLeftMs) * currentZoom.pixelsPerMs;
    const newScrollLeftMs = anchorMs - anchorPx / newPpm;
    setZoom({ pixelsPerMs: newPpm, scrollLeftMs: Math.max(0, newScrollLeftMs) });
  }, []);

  const reset = useCallback(() => {
    setSpans(SAMPLE_SPANS);
    setLanes(SAMPLE_LANES);
    setZoom({ pixelsPerMs: 0.5, scrollLeftMs: 0 });
    setToasts([]); // clear any pending toasts
  }, []);

  return {
    spans,
    lanes: sortedLanes,
    zoom,
    spansByLane,
    addLane,
    updateLane,
    deleteLane,
    reorderLane,
    addSpan,
    updateSpan,
    deleteSpan,
    importSpans,
    exportSpans,
    zoomIn,
    zoomOut,
    pan,
    fitAll,
    setZoomAtPoint,
    setZoom,
    reset,
    // Undo
    undo,
    canUndo,
    pushHistory,
    // Toasts
    toasts,
    showToast,
    dismissToast,
  };
}
