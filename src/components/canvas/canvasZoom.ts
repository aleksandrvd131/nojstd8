import { getViewportForBounds } from '@xyflow/react';
import { nodeBox } from '../../engine/ports';
import type { TuringNode } from '../../types/turing';

export const MAX_CANVAS_ZOOM = 2.5;
export const FIT_VIEW_PADDING = 0.2;
const DEFAULT_MIN_ZOOM = 0.05;
const LOWEST_ZOOM = 0.000001;

export function getCanvasBounds(nodes: TuringNode[]) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const node of nodes) {
    if (node.hidden) continue;
    const box = nodeBox(node);
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  if (!Number.isFinite(right - left) || !Number.isFinite(bottom - top)) return undefined;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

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
