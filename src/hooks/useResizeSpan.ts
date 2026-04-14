import { useCallback, useRef } from 'react';
import { ZoomState } from '../schema';

type ResizeEdge = 'left' | 'right';

interface UseResizeSpanOptions {
  zoom: ZoomState;
  onResize: (id: string, edge: ResizeEdge, deltaMs: number) => void;
}

export function useResizeSpan({ zoom, onResize }: UseResizeSpanOptions) {
  const resizeState = useRef<{
    spanId: string;
    edge: ResizeEdge;
    startMouseX: number;
    originalStartMs: number;
    originalEndMs: number;
  } | null>(null);

  const startResize = useCallback((
    e: React.MouseEvent,
    spanId: string,
    edge: ResizeEdge,
    originalStartMs: number,
    originalEndMs: number
  ) => {
    e.preventDefault();
    e.stopPropagation();

    resizeState.current = {
      spanId,
      edge,
      startMouseX: e.clientX,
      originalStartMs,
      originalEndMs,
    };

    const onMouseMove = (me: MouseEvent) => {
      if (!resizeState.current) return;
      const deltaMs = (me.clientX - resizeState.current.startMouseX) / zoom.pixelsPerMs;
      onResize(resizeState.current.spanId, resizeState.current.edge, deltaMs);
    };

    const onMouseUp = () => {
      resizeState.current = null;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = edge === 'left' ? 'w-resize' : 'e-resize';
  }, [zoom, onResize]);

  return { startResize };
}
