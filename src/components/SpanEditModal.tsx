import React, { useState, useEffect, useCallback } from 'react';
import styles from '../styles/SpanEditModal.module.css';
import { TimelineSpan, Lane } from '../schema';
import { formatTimestamp } from '../utils/format';
import { resolveSpanColor } from '../utils/time';

interface SpanEditModalProps {
  span: TimelineSpan;
  colorIndex: number;
  lanes: Lane[];
  onSave: (id: string, patch: Partial<TimelineSpan>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const CATEGORIES = [
  '', 'llm', 'openai', 'anthropic', 'http', 'database', 'db', 'sql',
  'render', 'frontend', 'backend', 'auth', 'cache', 'queue', 'infra', 'other'
];

export const SpanEditModal: React.FC<SpanEditModalProps> = ({
  span,
  colorIndex,
  lanes,
  onSave,
  onDelete,
  onClose,
}) => {
  const [label, setLabel] = useState(span.label);
  const [startMs, setStartMs] = useState(String(span.startMs));
  const [endMs, setEndMs] = useState(String(span.endMs));
  const [color, setColor] = useState(span.color || resolveSpanColor(span, colorIndex));
  const [category, setCategory] = useState(span.category || '');
  const [laneId, setLaneId] = useState(span.laneId);
  const [metadata, setMetadata] = useState(
    span.metadata ? JSON.stringify(span.metadata, null, 2) : ''
  );
  const [metaError, setMetaError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = useCallback(() => {
    let parsedMeta: Record<string, unknown> | undefined;
    if (metadata.trim()) {
      try { parsedMeta = JSON.parse(metadata); setMetaError(''); }
      catch { setMetaError('Invalid JSON'); return; }
    }
    onSave(span.id, {
      label: label.trim() || span.label,
      startMs: Number(startMs),
      endMs: Number(endMs),
      color,
      category: category || undefined,
      laneId,
      metadata: parsedMeta,
    });
    onClose();
  }, [label, startMs, endMs, color, category, laneId, metadata, span, onSave, onClose]);

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div className={styles.title}>
            <div className={styles.colorDot} style={{ background: color || resolveSpanColor(span, colorIndex) }} />
            Edit Span
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>Label</label>
            <input className={styles.input} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Span label" autoFocus />
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Start (ms)</label>
              <input className={styles.input} type="number" value={startMs} onChange={(e) => setStartMs(e.target.value)} />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>End (ms)</label>
              <input className={styles.input} type="number" value={endMs} onChange={(e) => setEndMs(e.target.value)} />
            </div>
          </div>

          <div className={styles.row}>
            <div className={styles.field}>
              <label className={styles.label}>Lane</label>
              <select className={styles.select} value={laneId} onChange={(e) => setLaneId(e.target.value)}>
                {lanes.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Category</label>
              <select className={styles.select} value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c === '' ? '— none —' : c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Color</label>
            <div className={styles.colorInput}>
              <input type="color" className={styles.colorSwatch} value={color} onChange={(e) => setColor(e.target.value)} />
              <input className={`${styles.input} ${styles.colorHex}`} value={color} onChange={(e) => setColor(e.target.value)} placeholder="#678fff" maxLength={7} />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>
              Metadata
              {metaError && <span style={{ color: 'var(--danger)', marginLeft: 8, fontSize: 10, textTransform: 'none' }}>{metaError}</span>}
            </label>
            <textarea
              className={styles.textarea}
              value={metadata}
              onChange={(e) => { setMetadata(e.target.value); setMetaError(''); }}
              placeholder='{ "key": "value" }'
              rows={4}
            />
          </div>
        </div>

        <div className={styles.footer}>
          <div className={styles.footerLeft}>
            <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => { onDelete(span.id); onClose(); }}>
              Delete
            </button>
          </div>
          <div className={styles.footerRight}>
            <button className={`${styles.btn} ${styles.btnGhost}`} onClick={onClose}>Cancel</button>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSave}>Save</button>
          </div>
        </div>
      </div>
    </div>
  );
};
