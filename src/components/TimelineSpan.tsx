import React, { useState, useRef, useCallback } from 'react';
import styles from '../styles/TimelineSpan.module.css';
import { TimelineSpan as TSpan, ZoomState } from '../schema';
import { formatTimestamp, formatDuration } from '../utils/format';
import { resolveSpanColor } from '../utils/time';

interface TimelineSpanProps {
  span: TSpan;
  zoom: ZoomState;
  colorIndex: number;
  onDragStart: (e: React.MouseEvent, id: string, startMs: number) => void;
  onResizeStart: (
    e: React.MouseEvent,
    id: string,
    edge: 'left' | 'right',
    originalStartMs: number,
    originalEndMs: number
  ) => void;
  /** Open edit modal on double-click */
  onDoubleClick: () => void;
  /** Notify parent when mouse enters/leaves for E-key shortcut */
  onHoverChange: (spanId: string | null) => void;
}

export const TimelineSpan: React.FC<TimelineSpanProps> = ({
  span,
  zoom,
  colorIndex,
  onDragStart,
  onResizeStart,
  onDoubleClick,
  onHoverChange,
}) => {
  const left = (span.startMs - zoom.scrollLeftMs) * zoom.pixelsPerMs;
  const width = Math.max((span.endMs - span.startMs) * zoom.pixelsPerMs, 4);
  const color = resolveSpanColor(span, colorIndex);

  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDragging = useRef(false);

  const handleMouseEnter = useCallback((e: React.MouseEvent) => {
    if (isDragging.current) return;
    onHoverChange(span.id);
    tooltipTimer.current = setTimeout(() => {
      setTooltipPos({ x: e.clientX + 12, y: e.clientY - 36 });
      setShowTooltip(true);
    }, 400);
  }, [span.id, onHoverChange]);

  const handleMouseLeave = useCallback(() => {
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    setShowTooltip(false);
    onHoverChange(null);
  }, [onHoverChange]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (showTooltip) setTooltipPos({ x: e.clientX + 12, y: e.clientY - 36 });
  }, [showTooltip]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-resize]')) return;
    isDragging.current = true;
    onDragStart(e, span.id, span.startMs);
    setTimeout(() => { isDragging.current = false; }, 50);
  }, [span.id, span.startMs, onDragStart]);

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-resize]')) return;
    onDoubleClick();
  }, [span.id, onDoubleClick]);

  const duration = span.endMs - span.startMs;
  const showLabel = width > 40;

  return (
    <>
      <div
        className={styles.span}
        style={{ left: `${left}px`, width: `${width}px`, background: color }}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
        title={span.label}
      >
        {/* Left resize handle */}
        <div
          className={`${styles.resizeHandle} ${styles.left}`}
          data-resize="left"
          onMouseDown={(e) => {
            e.stopPropagation();
            onResizeStart(e, span.id, 'left', span.startMs, span.endMs);
          }}
        />

        {showLabel && <span className={styles.spanLabel}>{span.label}</span>}

        {/* Right resize handle */}
        <div
          className={`${styles.resizeHandle} ${styles.right}`}
          data-resize="right"
          onMouseDown={(e) => {
            e.stopPropagation();
            onResizeStart(e, span.id, 'right', span.startMs, span.endMs);
          }}
        />
      </div>

      {showTooltip && (
        <div className={styles.tooltip} style={{ left: tooltipPos.x, top: tooltipPos.y }}>
          <div className={styles.tooltipLabel}>
            {span.label}
            <span className={styles.tooltipHint}> — Dbl-click/E edit · D delete</span>
          </div>
          <div className={styles.tooltipMeta}>
            <div className={styles.tooltipRow}>
              <span>Duration</span>
              <span className={styles.tooltipDuration}>{formatDuration(duration)}</span>
            </div>
            <div className={styles.tooltipRow}>
              <span>Start</span>
              <span className={styles.tooltipTime}>{formatTimestamp(span.startMs)}</span>
            </div>
            <div className={styles.tooltipRow}>
              <span>End</span>
              <span className={styles.tooltipTime}>{formatTimestamp(span.endMs)}</span>
            </div>
            {span.category && (
              <div className={styles.tooltipRow}>
                <span>Category</span>
                <span className={styles.tooltipTime}>{span.category}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
