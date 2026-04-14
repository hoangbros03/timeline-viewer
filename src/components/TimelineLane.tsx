import React, { useState, useRef, useCallback, useEffect } from 'react';
import styles from '../styles/TimelineLane.module.css';
import { TimelineSpan } from './TimelineSpan';
import { ZoomState, TimelineSpan as TSpan } from '../schema';

interface TimelineLaneProps {
  laneIndex: number;
  laneId: string;
  spans: TSpan[];
  zoom: ZoomState;
  onSpanDragStart: (e: React.MouseEvent, id: string, startMs: number) => void;
  onSpanResizeStart: (
    e: React.MouseEvent,
    id: string,
    edge: 'left' | 'right',
    originalStartMs: number,
    originalEndMs: number
  ) => void;
  onSpanSelect: (spanId: string) => void;
  onAddSpan: (laneId: string, startMs: number, endMs: number) => void;
  onHoveredLaneChange: (laneId: string | null) => void;
  onHoveredSpanChange: (spanId: string | null) => void;
}

export const TimelineLane: React.FC<TimelineLaneProps> = ({
  laneIndex,
  laneId,
  spans,
  zoom,
  onSpanDragStart,
  onSpanResizeStart,
  onSpanSelect,
  onAddSpan,
  onHoveredLaneChange,
  onHoveredSpanChange,
}) => {
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; startMs: number } | null>(null);
  const hoveredSpanRef = useRef<string | null>(null);
  const laneRef = useRef<HTMLDivElement>(null);

  // Track which lane is hovered for S key shortcut
  useEffect(() => {
    const el = laneRef.current;
    if (!el) return;
    const onEnter = () => onHoveredLaneChange(laneId);
    const onLeave = () => onHoveredLaneChange(null);
    el.addEventListener('mouseenter', onEnter);
    el.addEventListener('mouseleave', onLeave);
    return () => {
      el.removeEventListener('mouseenter', onEnter);
      el.removeEventListener('mouseleave', onLeave);
    };
  }, [laneId, onHoveredLaneChange]);

  // E key → open hovered span's edit modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'e' || e.key === 'E') {
        if (hoveredSpanRef.current) {
          onSpanSelect(hoveredSpanRef.current);
          hoveredSpanRef.current = null;
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onSpanSelect]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const scrollEl = laneRef.current?.closest('[class*="canvas"]') as HTMLDivElement | null;
    const scrollLeft = scrollEl?.scrollLeft ?? 0;
    const rect = laneRef.current!.getBoundingClientRect();
    const mouseX = e.clientX - rect.left + scrollLeft;
    const startMs = Math.max(0, mouseX / zoom.pixelsPerMs + zoom.scrollLeftMs);
    setContextMenu({ x: e.clientX, y: e.clientY, startMs });
  }, [zoom]);

  const handleClick = useCallback(() => {
    setContextMenu(null);
  }, []);

  const handleAddSpanHere = useCallback((startMs: number) => {
    onAddSpan(laneId, startMs, startMs + 500);
    setContextMenu(null);
  }, [laneId, onAddSpan]);

  const handleSpanHover = useCallback((spanId: string | null) => {
    hoveredSpanRef.current = spanId;
    onHoveredSpanChange(spanId);
  }, [onHoveredSpanChange]);

  return (
    <div
      ref={laneRef}
      className={`${styles.lane}${laneIndex % 2 === 1 ? ` ${styles.alt}` : ''}`}
      onContextMenu={handleContextMenu}
      onClick={handleClick}
    >
      {spans.map((span, i) => (
        <TimelineSpan
          key={span.id}
          span={span}
          zoom={zoom}
          colorIndex={i}
          onDragStart={onSpanDragStart}
          onResizeStart={onSpanResizeStart}
          onDoubleClick={() => onSpanSelect(span.id)}
          onHoverChange={handleSpanHover}
        />
      ))}

      {/* Context menu */}
      {contextMenu && (
        <>
          <div className={styles.ctxOverlay} onClick={handleClick} />
          <div
            className={styles.ctxMenu}
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className={styles.ctxItem}
              onClick={() => handleAddSpanHere(contextMenu.startMs)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 5v14M5 12h14"/>
              </svg>
              Add span here
            </button>
          </div>
        </>
      )}
    </div>
  );
};
