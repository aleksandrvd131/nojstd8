import { expect, it } from 'vitest';
import type { TuringEdge, TuringNode } from '../../types/turing';
import { createOverviewScene, hitOverview } from './overviewScene';

it('finds overview cards and routed wires in flow coordinates, skipping hidden elements', () => {
  const nodes: TuringNode[] = [
    {
      id: 'a',
      position: { x: 0, y: 0 },
      width: 100,
      height: 40,
      data: { label: 'A', opType: 'SHIFT_R' },
    },
    {
      id: 'b',
      position: { x: 300, y: 0 },
      width: 100,
      height: 40,
      data: { label: 'B', opType: 'SHIFT_L' },
    },
    {
      id: 'hidden',
      position: { x: 800, y: 0 },
      hidden: true,
      data: { label: 'Hidden', opType: 'FINISH' },
    },
  ];
  const edges: TuringEdge[] = [
    {
      id: 'path',
      source: 'a',
      target: 'b',
      data: {
        mode: '4-tuple',
        rules: [],
        wire: {
          points: [
            { x: 100, y: 80 },
            { x: 300, y: 80 },
          ],
          label: { x: 200, y: 80 },
        },
      },
    },
    { id: 'hidden-edge', source: 'a', target: 'hidden' },
  ];
  const scene = createOverviewScene(nodes, edges);
  expect(scene.bounds).toEqual({ x: 0, y: 0, width: 400, height: 40 });
  expect(hitOverview(scene, { x: 98, y: 20 }, 0.3)).toEqual({ nodeId: 'a' });
  expect(hitOverview(scene, { x: 200, y: 84 }, 0.3)).toEqual({ edgeId: 'path' });
  expect(hitOverview(scene, { x: 200, y: 20 }, 0.3)).toBeUndefined();
  expect(hitOverview(scene, { x: 800, y: 20 }, 0.3)).toBeUndefined();
});
