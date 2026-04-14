import React, { useState, useEffect, useRef } from 'react';
import styles from '../styles/CommandBar.module.css';

export interface ParsedCommand {
  line: number;      // 1-indexed lane order
  startMs: number;   // start time in ms
  durationMs?: number;
  endMs?: number;
  color?: string;    // undefined = default palette color
  label?: string;    // optional span label (after :name)
}

// Parse neovim-style command: /<line>s<start>(l<duration>|t<end>)(r)?(:<label>)?
export function parseCommand(input: string): { entry: ParsedCommand | null; error?: string } {
  const raw = input.trim();
  if (!raw.startsWith('/')) return { entry: null, error: 'Must start with /' };

  const body = raw.slice(1).trim();
  if (!body) return { entry: null, error: 'Empty command' };

  // Split label suffix — only the LAST : that doesn't start with a digit
  let timingPart = body;
  let label: string | undefined;
  const lastColon = body.lastIndexOf(':');
  if (lastColon !== -1) {
    const afterColon = body.slice(lastColon + 1);
    const beforeColon = body.slice(0, lastColon);
    const timingPattern = /^(\d+)s(\d+)(l(\d+)|t(\d+))?(r)?$/i;

    if (afterColon === 'r' && timingPattern.test(beforeColon)) {
      // "r" as a color flag — not a label
      label = undefined;
    } else if (/^\d/.test(afterColon)) {
      // Starts with a digit — time value, not a label
      label = undefined;
    } else {
      label = afterColon.trim();
      timingPart = beforeColon;
    }
  }

  const fullMatch = timingPart.match(/^(\d+)s(\d+)(l(\d+)|t(\d+))?(r)?$/i);
  if (!fullMatch) {
    const lineOnly = timingPart.match(/^(\d+)$/);
    if (lineOnly) {
      return { entry: { line: parseInt(lineOnly[1], 10), startMs: 0, durationMs: 500, label } };
    }
    return { entry: null, error: 'Invalid. Try /2s500l300 or /2s500t800:Label' };
  }

  const line = parseInt(fullMatch[1], 10);
  const startMs = parseInt(fullMatch[2], 10);
  const durationMs = fullMatch[4] ? parseInt(fullMatch[4], 10) : undefined;
  const endMs = fullMatch[5] ? parseInt(fullMatch[5], 10) : undefined;
  const red = !!fullMatch[6];

  if (line < 1) return { entry: null, error: 'Line must be ≥ 1' };
  if (startMs < 0) return { entry: null, error: 'Start must be ≥ 0' };
  if (durationMs !== undefined && durationMs <= 0) return { entry: null, error: 'Duration must be > 0' };
  if (endMs !== undefined && endMs <= startMs) return { entry: null, error: 'End must be > start' };

  return {
    entry: {
      line,
      startMs,
      durationMs,
      endMs: endMs ?? (startMs + (durationMs ?? 500)),
      color: red ? '#f87171' : undefined,
      label,
    },
  };
}

interface CommandBarProps {
  inputRef: React.RefObject<HTMLInputElement>;
  visible: boolean;
  onSubmit: (cmd: ParsedCommand) => void;
  onClose: () => void;
  lanes: { id: string; label: string; order: number }[];
}

export const CommandBar: React.FC<CommandBarProps> = ({ inputRef, visible, onSubmit, onClose, lanes }) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(true);

  useEffect(() => {
    if (visible) {
      setValue('');
      setError(null);
      setShowHint(true);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [visible]);

  // Click outside to close
  useEffect(() => {
    if (!visible) return;
    const handler = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      if (!el.closest(`.${styles.container}`)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [visible, onClose]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value);
    setError(null);
    if (e.target.value) setShowHint(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const handleSubmit = () => {
    const result = parseCommand(value);
    if (result.error || !result.entry) {
      setError(result.error ?? 'Invalid command');
      return;
    }
    if (result.entry.line > lanes.length) {
      setError(`Line ${result.entry.line} doesn't exist (only ${lanes.length})`);
      return;
    }
    onSubmit(result.entry);
    onClose();
  };

  if (!visible) return null;

  return (
    <div className={styles.container}>
      <div className={styles.inner}>
        <span className={styles.prompt}>/</span>
        <input
          ref={inputRef}
          className={styles.input}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="2s500l300 :Label"
          spellCheck={false}
          autoComplete="off"
        />
      </div>
      {error && <div className={styles.error}>{error}</div>}
      {showHint && !error && (
        <div className={styles.hintBar}>
          <code>/2s500l300</code> dur · <code>/2s500t800</code> end · <code>/2s500t800r:API</code> red+label
        </div>
      )}
    </div>
  );
};