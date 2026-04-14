import { useCallback } from 'react';
import { ZoomState, msToPx, pxToMs } from '../schema';

const MIN_PPM = 0.0001;
const MAX_PPM = 1000;

interface UseZoomOptions {
  zoom: ZoomState;
  setZoomAtPoint: (newPpm: number, anchorMs: number, currentZoom: ZoomState) => void;
  pan: (deltaMs: number) => void;
}

export function useZoom({ zoom, setZoomAtPoint, pan }: UseZoomOptions) {
  /** Zoom in / out centered on a mouse wheel event */
  const onWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();

    if (e.ctrlKey || e.metaKey) {
      // Pinch-to-zoom
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const newPpm = Math.min(MAX_PPM, Math.max(MIN_PPM, zoom.pixelsPerMs * factor));
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const anchorMs = pxToMs(mouseX, zoom);
      setZoomAtPoint(newPpm, anchorMs, zoom);
    } else {
      // Pan
      pan(-e.deltaX / zoom.pixelsPerMs - e.deltaY / zoom.pixelsPerMs);
    }
  }, [zoom, setZoomAtPoint, pan]);

  return { onWheel };
}
