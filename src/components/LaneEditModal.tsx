import React, { useState, useEffect, useCallback } from 'react';
import styles from '../styles/SpanEditModal.module.css';
import { Lane } from '../schema';

interface LaneEditModalProps {
  lane: Lane;
  onSave: (id: string, patch: Partial<Lane>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const LaneEditModal: React.FC<LaneEditModalProps> = ({
  lane,
  onSave,
  onDelete,
  onClose,
}) => {
  const [label, setLabel] = useState(lane.label);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = useCallback(() => {
    if (!label.trim()) return;
    onSave(lane.id, { label: label.trim() });
    onClose();
  }, [label, lane.id, onSave, onClose]);

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div className={styles.title}>
            <div className={styles.colorDot} style={{ background: 'var(--accent)' }} />
            Edit Lane
          </div>
          <button className={styles.closeBtn} onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label}>Lane Label</label>
            <input
              className={styles.input}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. HTTP, LLM, Database"
              autoFocus
            />
          </div>
        </div>

        <div className={styles.footer}>
          <div className={styles.footerLeft}>
            <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => { onDelete(lane.id); onClose(); }}>
              Delete Lane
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
