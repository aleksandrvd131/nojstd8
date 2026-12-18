import { getViewportForBounds } from '@xyflow/react';
import { getCanvasBounds } from '../../engine/ports';
import type { TuringNode } from '../../types/turing';

export const MAX_CANVAS_ZOOM = 2.5;
export const FIT_VIEW_PADDING = 0.2;
export const LARGE_DIAGRAM_THRESHOLD = 150;
export const OVERVIEW_ZOOM = 0.48;
const DEFAULT_MIN_ZOOM = 0.05;
export const LOWEST_ZOOM = 0.000001;

export function getMinimumCanvasZoom(nodes: TuringNode[], width: number, height: number): number {
  if (width <= 0 || height <= 0) return LOWEST_ZOOM;
  const bounds = getCanvasBounds(nodes);
  if (!bounds) return DEFAULT_MIN_ZOOM;
  const { zoom } = getViewportForBounds(
    bounds,
    width,
    height,
    LOWEST_ZOOM,
    MAX_CANVAS_ZOOM,
    FIT_VIEW_PADDING
  );
  // Leave some room to zoom out past Fit View and round away measurement jitter.
  const belowFit = 2 ** Math.floor(Math.log2(zoom / 2));
  return Math.max(LOWEST_ZOOM, Math.min(DEFAULT_MIN_ZOOM, belowFit));
}
