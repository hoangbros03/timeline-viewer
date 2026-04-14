import React, { useMemo, useRef } from 'react';
import styles from '../styles/TimelineView.module.css';
import { TimelineLane } from './TimelineLane';
import { Lane, ZoomState, TimelineSpan, msToPx } from '../schema';
import { generateTicks } from '../utils/format';

interface TimelineViewProps {
  zoom: ZoomState;
  lanes: Lane[];
  spansByLane: Map<string, TimelineSpan[]>;
  totalWidth: number;
  viewStartMs: number;
  viewEndMs: number;
  onPan: (deltaMs: number) => void;
  onZoomAtPoint: (newPpm: number, anchorMs: number) => void;
  onSpanDragStart: (e: React.MouseEvent, id: string, startMs: number) => void;
  onSpanResizeStart: (
    e: React.MouseEvent,
    id: string,
    edge: 'left' | 'right',
    originalStartMs: number,
    originalEndMs: number
  ) => void;
  onSpanSelect: (spanId: string) => void;
  onLaneLabelClick: (laneId: string) => void;
  onAddSpan: (laneId: string, startMs: number, endMs: number) => void;
  onAddLane: () => void;
  onHoveredLaneChange: (laneId: string | null) => void;
  onHoveredSpanChange: (spanId: string | null) => void;
  canvasRef?: React.RefObject<HTMLDivElement | null>;
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  zoom,
  lanes,
  spansByLane,
  totalWidth,
  viewStartMs,
  viewEndMs,
  onPan,
  onZoomAtPoint,
  onSpanDragStart,
  onSpanResizeStart,
  onSpanSelect,
  onLaneLabelClick,
  onAddSpan,
  onAddLane,
  onHoveredLaneChange,
  onHoveredSpanChange,
  canvasRef,
}) => {
  const localRef = useRef<HTMLDivElement>(null);
  const scrollRef = canvasRef ?? localRef;

  // Explicit heights for alignment (sidebar + canvas must match exactly)
  const LANE_UNIT = 48; // var(--lane-height) 44px + var(--lane-gap) 4px
  const lanesHeight = lanes.length * LANE_UNIT;

  const ticks = useMemo(
    () => generateTicks(viewStartMs, viewEndMs, zoom.pixelsPerMs),
    [viewStartMs, viewEndMs, zoom.pixelsPerMs]
  );

  const handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const rect = scrollRef.current!.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const anchorMs = mouseX / zoom.pixelsPerMs + zoom.scrollLeftMs;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const newPpm = Math.min(500, Math.max(0.0001, zoom.pixelsPerMs * factor));
      onZoomAtPoint(newPpm, anchorMs);
    } else {
      onPan(-e.deltaX / zoom.pixelsPerMs - e.deltaY / zoom.pixelsPerMs);
    }
  };

  return (
    <div className={styles.timelineView}>
      {/* ── Lane area + sidebar ─────────────────────────────────────── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sticky lane labels */}
        <div className={styles.laneLabels} style={{ height: lanesHeight + LANE_UNIT * 2 }}>
          <div className={styles.laneLabelsHeader} style={{ height: LANE_UNIT }} />
          {lanes.map((lane, i) => (
            <div
              key={lane.id}
              className={`${styles.laneLabelRow}${i % 2 === 1 ? ` ${styles.alt}` : ''}`}
              onClick={() => onLaneLabelClick(lane.id)}
              style={{ cursor: 'pointer' }}
              title="Click to edit lane"
            >
              <span className={styles.laneNum}>{i + 1}.</span>
              {lane.label}
            </div>
          ))}
          {/* Add lane button pinned below last lane */}
          <div className={styles.addLaneRow}>
            <button className={styles.addLaneBtn} onClick={onAddLane} title="Add a new lane">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 5v14M5 12h14"/>
              </svg>
              Add Lane
            </button>
          </div>
        </div>

        {/* Shared horizontal scroll container — moves ruler AND lanes in sync */}
        <div
          ref={scrollRef as React.MutableRefObject<HTMLDivElement>}
          className={styles.canvas}
          onWheel={handleWheel as unknown as React.WheelEventHandler}
        >
          {/* ── Ruler ─────────────────────────────────────────────────── */}
          <div className={styles.rulerContainer} style={{ height: LANE_UNIT }}>
            <div style={{ position: 'relative', height: '100%', width: totalWidth, overflow: 'hidden' }}>
              {ticks.map((tick, i) => (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: `${msToPx(tick.ms, zoom)}px`,
                    top: 0,
                    width: 1,
                    height: tick.major ? 20 : 8,
                    background: tick.major ? 'var(--border)' : 'var(--border-light)',
                    pointerEvents: 'none',
                  }}
                />
              ))}
              {ticks.filter(t => t.major).map((tick, i) => (
                <span
                  key={`lbl-${i}`}
                  style={{
                    position: 'absolute',
                    left: `${msToPx(tick.ms, zoom)}px`,
                    top: 20,
                    fontSize: 10,
                    color: 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums',
                    pointerEvents: 'none',
                    transform: 'translateX(-50%)',
                  }}
                >
                  {tick.label}
                </span>
              ))}
            </div>
          </div>

          {/* ── Lane rows ────────────────────────────────────────────── */}
          <div className={styles.lanesWrapper} style={{ width: totalWidth, height: lanesHeight + LANE_UNIT }}>
            {lanes.map((lane, laneIndex) => {
              const laneSpans = spansByLane.get(lane.id) ?? [];
              return (
                <TimelineLane
                  key={lane.id}
                  laneIndex={laneIndex}
                  laneId={lane.id}
                  spans={laneSpans}
                  zoom={zoom}
                  onSpanDragStart={onSpanDragStart}
                  onSpanResizeStart={onSpanResizeStart}
                  onSpanSelect={onSpanSelect}
                  onAddSpan={onAddSpan}
                  onHoveredLaneChange={onHoveredLaneChange}
                  onHoveredSpanChange={onHoveredSpanChange}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
