import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Toolbar } from './components/Toolbar';
import { ImportExportBar } from './components/ImportExportBar';
import { TimelineView } from './components/TimelineView';
import { SpanEditModal } from './components/SpanEditModal';
import { LaneEditModal } from './components/LaneEditModal';
import { ToastContainer } from './components/ToastContainer';
import { CommandBar } from './components/CommandBar';
import { useTimelineState, genSpanId } from './hooks/useTimelineState';
import { useDragSpan } from './hooks/useDragSpan';
import { useResizeSpan } from './hooks/useResizeSpan';

const CANVAS_WIDTH = 4000;

export default function App() {
  const {
    spans,
    lanes,
    zoom,
    spansByLane,
    addLane,
    addSpan,
    updateLane,
    deleteLane,
    updateSpan,
    deleteSpan,
    importSpans,
    exportSpans,
    zoomIn,
    zoomOut,
    pan,
    fitAll,
    setZoomAtPoint,
    reset,
    undo,
    canUndo,
    toasts,
    showToast,
    dismissToast,
  } = useTimelineState();

  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  const [editingLaneId, setEditingLaneId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [hoveredSpanId, setHoveredSpanId] = useState<string | null>(null);
  const [hoveredLaneId, setHoveredLaneId] = useState<string | null>(null);
  const [showCommandBar, setShowCommandBar] = useState(false);
  const [lastMouseX, setLastMouseX] = useState<number | null>(null);
  const commandBarInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  // Track mouse X within the canvas for span creation via 's' key
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onMove = (e: MouseEvent) => setLastMouseX(e.clientX);
    el.addEventListener('mousemove', onMove);
    return () => el.removeEventListener('mousemove', onMove);
  }, []);

  // ── Global keyboard shortcuts ────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ignore when typing in an input or textarea
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      const key = e.key;

      // / → open command bar
      if (key === '/') {
        e.preventDefault();
        setShowCommandBar(true);
        // Focus the input on next tick
        setTimeout(() => commandBarInputRef.current?.focus(), 0);
        return;
      }

      // Escape → close command bar
      if (key === 'Escape' && showCommandBar) {
        setShowCommandBar(false);
        return;
      }

      // Ctrl+Z / Cmd+Z → undo
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (canUndo) {
          undo();
          showToast('Undone', 'info');
        }
        return;
      }

      // d → delete hovered span
      if (key === 'd' || key === 'D') {
        if (hoveredSpanId) {
          const span = spans.find((s) => s.id === hoveredSpanId);
          if (span) {
            deleteSpan(hoveredSpanId);
            showToast(`Deleted "${span.label}"  — Ctrl+Z to undo`, 'info');
            setHoveredSpanId(null);
          }
        }
        return;
      }

      // s → create new span in hovered lane at mouse position
      if (key === 's' || key === 'S') {
        if (hoveredLaneId) {
          const lane = lanes.find((l) => l.id === hoveredLaneId);
          const mouseX = lastMouseX ?? 200;
          const rect = canvasRef.current?.getBoundingClientRect();
          const startMs = rect
            ? Math.round((mouseX - rect.left) / zoom.pixelsPerMs + zoom.scrollLeftMs)
            : zoom.scrollLeftMs;
          const newId = addSpan({
            id: genSpanId(),
            label: 'New Span',
            startMs,
            endMs: startMs + 500,
            laneId: hoveredLaneId,
          });
          setHoveredSpanId(newId);
          setSelectedSpanId(newId);
          showToast(`New span in "${lane?.label ?? hoveredLaneId}"  — configure in panel`, 'success');
        }
        return;
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hoveredSpanId, hoveredLaneId, spans, lanes, zoom, canUndo, undo, deleteSpan, addSpan, showToast, showCommandBar, lastMouseX]);

  // ── Drag a span ────────────────────────────────────────────────────────
  const handleMove = useCallback((id: string, deltaMs: number) => {
    const span = spans.find((s) => s.id === id);
    if (!span) return;
    updateSpan(id, {
      startMs: Math.max(0, span.startMs + deltaMs),
      endMs: Math.max(0, span.endMs + deltaMs),
    });
  }, [spans, updateSpan]);

  const { startDrag } = useDragSpan({ zoom, onMove: handleMove });

  // ── Resize a span ────────────────────────────────────────────────────
  const handleResize = useCallback((id: string, edge: 'left' | 'right', deltaMs: number) => {
    const span = spans.find((s) => s.id === id);
    if (!span) return;
    if (edge === 'left') {
      const newStart = Math.max(0, span.startMs + deltaMs);
      if (newStart < span.endMs - 1) updateSpan(id, { startMs: newStart });
    } else {
      const newEnd = Math.max(span.startMs + 1, span.endMs + deltaMs);
      updateSpan(id, { endMs: newEnd });
    }
  }, [spans, updateSpan]);

  const { startResize } = useResizeSpan({ zoom, onResize: handleResize });

  // ── Add span (right-click context menu) ───────────────────────────
  const handleAddSpan = useCallback((laneId: string, startMs: number, endMs: number) => {
    addSpan({
      id: genSpanId(),
      label: 'New Span',
      startMs,
      endMs,
      laneId,
    });
  }, [addSpan]);

  // ── Add lane ────────────────────────────────────────────────────────
  const handleAddLane = useCallback(() => {
    addLane(`Lane ${lanes.length + 1}`);
  }, [addLane, lanes.length]);

  // ── Edit lane ───────────────────────────────────────────────────────
  const handleEditLane = useCallback((laneId: string) => {
    setEditingLaneId(laneId);
  }, []);

  // ── Zoom ────────────────────────────────────────────────────────────
  const handleZoomAtPoint = useCallback((newPpm: number, anchorMs: number) => {
    setZoomAtPoint(newPpm, anchorMs, zoom);
  }, [zoom, setZoomAtPoint]);

  // ── Fit all ─────────────────────────────────────────────────────────
  const handleFitAll = useCallback(() => {
    fitAll(CANVAS_WIDTH);
  }, [fitAll]);

  // ── Command bar submit ───────────────────────────────────────────────
  const handleCommandSubmit = useCallback((cmd: { line: number; startMs: number; endMs?: number; color?: string; label?: string }) => {
    // lanes are sorted by order, so index = line - 1
    const laneIndex = cmd.line - 1;
    if (laneIndex < 0 || laneIndex >= lanes.length) {
      showToast(`Line ${cmd.line} doesn't exist`, 'error');
      return;
    }
    const lane = lanes[laneIndex];
    const endMs = cmd.endMs ?? cmd.startMs + 500;
    const spanLabel = cmd.label ?? 'New Span';
    addSpan({
      id: genSpanId(),
      label: spanLabel,
      startMs: cmd.startMs,
      endMs,
      color: cmd.color,
      laneId: lane.id,
    });
    const colorHint = cmd.color ? ' (red)' : '';
    const labelHint = cmd.label ? ` "${cmd.label}"` : '';
    showToast(`Created${labelHint} in "${lane.label}"${colorHint}`, 'success');
  }, [lanes, addSpan, showToast]);

  // ── Import ─────────────────────────────────────────────────────────
  const handleImport = useCallback((json: string) => {
    try {
      const result = importSpans(json) as { format: string; spans: { length: number }; warning?: string } | undefined;
      setImportError(null);
      const count = result?.spans?.length ?? 0;
      const formatLabel = result?.format === 'otlp' ? 'OpenTelemetry trace' : 'Timeline JSON';
      const warning = result?.warning ? `  ·  ${result.warning}` : '';
      showToast(`Imported ${count} spans from ${formatLabel}${warning}`, 'success');
    } catch (e) {
      setImportError(e instanceof Error ? e.message : String(e));
      setTimeout(() => setImportError(null), 4000);
    }
  }, [importSpans, showToast]);

  // ── Zoom level display ───────────────────────────────────────────────
  const zoomLevel = useMemo(() => {
    const ppm = zoom.pixelsPerMs;
    if (ppm >= 1) return `${ppm.toFixed(1)}x`;
    if (ppm >= 0.001) return `${(ppm * 1000).toFixed(1)} px/ms`;
    return `${(ppm * 1_000_000).toFixed(0)} px/s`;
  }, [zoom.pixelsPerMs]);

  const viewEndMs = zoom.scrollLeftMs + CANVAS_WIDTH / zoom.pixelsPerMs;
  const selectedSpan = selectedSpanId ? spans.find((s) => s.id === selectedSpanId) ?? null : null;

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}
      onDragOver={(e) => e.preventDefault()}
    >
      <Toolbar />

      <ImportExportBar
        spanCount={spans.length}
        laneCount={lanes.length}
        onImport={handleImport}
        onExport={exportSpans}
        onReset={reset}
        onFitAll={handleFitAll}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onEditLane={handleEditLane}
        zoomLevel={zoomLevel}
      />

      {importError && (
        <div style={{
          background: 'rgba(248,113,113,0.15)',
          border: '1px solid var(--danger)',
          color: 'var(--danger)',
          padding: '8px 16px',
          fontSize: 13,
          zIndex: 999,
          textAlign: 'center',
        }}>
          {importError}
        </div>
      )}

      <div style={{ flex: 1, overflow: 'hidden' }}>
        <TimelineView
          zoom={zoom}
          lanes={lanes}
          spansByLane={spansByLane}
          totalWidth={CANVAS_WIDTH}
          viewStartMs={zoom.scrollLeftMs}
          viewEndMs={viewEndMs}
          onPan={pan}
          onZoomAtPoint={handleZoomAtPoint}
          onSpanDragStart={startDrag}
          onSpanResizeStart={startResize}
          onSpanSelect={setSelectedSpanId}
          onLaneLabelClick={setEditingLaneId}
          onAddSpan={handleAddSpan}
          onAddLane={handleAddLane}
          onHoveredLaneChange={setHoveredLaneId}
          onHoveredSpanChange={setHoveredSpanId}
          canvasRef={canvasRef}
        />
      </div>

      {selectedSpan && (
        <SpanEditModal
          span={selectedSpan}
          colorIndex={spans.findIndex((s) => s.id === selectedSpan.id)}
          lanes={lanes}
          onSave={(id, patch) => { updateSpan(id, patch); setSelectedSpanId(null); }}
          onDelete={(id) => { deleteSpan(id); setSelectedSpanId(null); }}
          onClose={() => setSelectedSpanId(null)}
        />
      )}

      {editingLaneId && (
        <LaneEditModal
          lane={lanes.find((l) => l.id === editingLaneId)!}
          onSave={(id, patch) => { updateLane(id, patch); setEditingLaneId(null); }}
          onDelete={(id) => { deleteLane(id); setEditingLaneId(null); }}
          onClose={() => setEditingLaneId(null)}
        />
      )}

      <CommandBar
        inputRef={commandBarInputRef}
        visible={showCommandBar}
        lanes={lanes}
        onSubmit={handleCommandSubmit}
        onClose={() => setShowCommandBar(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
