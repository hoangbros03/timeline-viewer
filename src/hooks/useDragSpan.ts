import { useCallback, useRef } from 'react';
import { ZoomState } from '../schema';

interface UseDragSpanOptions {
  zoom: ZoomState;
  onMove: (id: string, deltaMs: number) => void;
}

export function useDragSpan({ zoom, onMove }: UseDragSpanOptions) {
  const dragState = useRef<{
    spanId: string;
    startMouseX: number;
    startSpanMs: number;
  } | null>(null);

  const startDrag = useCallback((e: React.MouseEvent, spanId: string, startMs: number) => {
    if ((e.target as HTMLElement).closest('[data-resize]')) return;
    e.preventDefault();
    e.stopPropagation();

    dragState.current = {
      spanId,
      startMouseX: e.clientX,
      startSpanMs: startMs,
    };

    const onMouseMove = (me: MouseEvent) => {
      if (!dragState.current) return;
      const deltaPx = me.clientX - dragState.current.startMouseX;
      const deltaMs = deltaPx / zoom.pixelsPerMs;
      onMove(dragState.current.spanId, deltaMs);
    };

    const onMouseUp = () => {
      dragState.current = null;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
  }, [zoom, onMove]);

  return { startDrag };
}
