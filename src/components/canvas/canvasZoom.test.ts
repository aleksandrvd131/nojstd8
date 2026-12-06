import { getViewportForBounds } from '@xyflow/react';
import { expect, it } from 'vitest';
import type { TuringNode } from '../../types/turing';
import { FIT_VIEW_PADDING, getMinimumCanvasZoom, MAX_CANVAS_ZOOM } from './canvasZoom';

it('allows the viewport to fit and zoom past a legacy 500-node row', () => {
  const nodes: TuringNode[] = Array.from({ length: 500 }, (_, i) => ({
    id: `n${i}`,
    type: 'operationNode',
    position: { x: 100 + i * 180, y: 150 },
    measured: { width: 190, height: 52 },
    data: { opType: 'SHIFT_R', label: 'r' },
  }));
  const bounds = { x: 100, y: 150, width: 499 * 180 + 190, height: 52 };
  for (const width of [400, 1280]) {
    const minZoom = getMinimumCanvasZoom(nodes, width, 600);
    const view = getViewportForBounds(
      bounds,
      width,
      600,
      minZoom,
      MAX_CANVAS_ZOOM,
      FIT_VIEW_PADDING
    );
    expect(view.zoom).toBeGreaterThan(minZoom);
    expect(view.zoom).toBeLessThan(0.05);
    expect(bounds.width * view.zoom).toBeLessThan(width);
  }
});
