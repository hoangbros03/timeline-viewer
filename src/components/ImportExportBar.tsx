import React, { useState, useRef, useCallback } from 'react';
import styles from '../styles/ImportExportBar.module.css';

interface ImportExportBarProps {
  spanCount: number;
  laneCount: number;
  onImport: (json: string) => void;
  onExport: () => string;
  onReset: () => void;
  onFitAll: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onEditLane: (laneId: string) => void;
  zoomLevel: string;
}

export const ImportExportBar: React.FC<ImportExportBarProps> = ({
  spanCount,
  laneCount,
  onImport,
  onExport,
  onReset,
  onFitAll,
  onZoomIn,
  onZoomOut,
  onEditLane,
  zoomLevel,
}) => {
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [showLaneMenu, setShowLaneMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDraggingFile(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files[0];
    if (!file?.name.endsWith('.json')) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) onImport(ev.target.result as string);
    };
    reader.readAsText(file);
  }, [onImport]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) onImport(ev.target.result as string);
    };
    reader.readAsText(file);
    e.target.value = '';
  }, [onImport]);

  const handleExport = useCallback(() => {
    const json = onExport();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timeline-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [onExport]);

  return (
    <>
      <div
        className={styles.bar}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Import */}
        <input ref={fileInputRef} type="file" accept=".json" className={styles.fileInput} onChange={handleFileSelect} />
        <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => fileInputRef.current?.click()} title="Import JSON">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
          </svg>
          Import
        </button>

        {/* Export */}
        <button className={styles.btn} onClick={handleExport} title="Export as JSON">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
          </svg>
          Export
        </button>

        <div className={styles.divider} />

        {/* Fit */}
        <button className={styles.btn} onClick={onFitAll} title="Fit all spans">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3"/>
          </svg>
          Fit All
        </button>

        {/* Reset */}
        <button className={styles.btn} onClick={onReset} title="Reset to sample data">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M1 4v6h6M23 20v-6h-6"/>
            <path d="M20.49 9A9 9 0 005.64 5.64L1 10M23 14l-4.64 4.36A9 9 0 013.51 15"/>
          </svg>
          Reset
        </button>

        <span className={styles.countBadge}>
          {spanCount} span{spanCount !== 1 ? 's' : ''} · {laneCount} lane{laneCount !== 1 ? 's' : ''}
        </span>

        {/* Zoom */}
        <div className={styles.zoomControls}>
          <button className={styles.zoomBtn} onClick={onZoomOut} title="Zoom out">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M8 11h6"/>
            </svg>
          </button>
          <button className={styles.zoomBtn} onClick={onZoomIn} title="Zoom in">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/>
            </svg>
          </button>
          <span className={styles.zoomLabel}>{zoomLevel}</span>
        </div>
      </div>

      {/* Drag overlay */}
      {isDraggingFile && (
        <div className={styles.dropZone}>
          <div className={styles.dropLabel}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: 8, verticalAlign: 'middle' }}>
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
            </svg>
            Drop JSON to import
          </div>
        </div>
      )}
    </>
  );
};
