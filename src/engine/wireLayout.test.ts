import { describe, expect, it } from 'vitest';
import { resolvePorts } from './ports';
import { layoutWires } from './wireLayout';
import { layoutWires as referenceLayoutWires } from './__fixtures__/wireLayoutReference';
import type { TuringEdge, TuringNode } from '../types/turing';

describe('optimized wire layout', () => {
  it('matches the original paths and labels for varied deterministic graphs', () => {
    let seed = 123456789;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let trial = 0; trial < 100; trial++) {
      const count = 2 + Math.floor(random() * 17);
      const nodes: TuringNode[] = Array.from({ length: count }, (_, i) => ({
        id: `n${i}`, type: 'operationNode',
        // Includes overlapping boxes, aligned rows, negative coordinates and cell boundaries.
        position: { x: Math.floor(random() * 8 - 4) * 128, y: Math.floor(random() * 8 - 4) * 128 },
        measured: { width: [52, 132, 256][Math.floor(random() * 3)], height: [40, 52, 128][Math.floor(random() * 3)] },
        data: { label: `node${i}`, opType: 'SHIFT_R' },
      }));
      if (trial % 10 === 0) nodes[0].measured = { width: 2_000_000, height: 52 };
      const edges: TuringEdge[] = Array.from({ length: count + Math.floor(random() * count) }, (_, i) => ({
        id: `e${i}`, source: `n${Math.floor(random() * count)}`, target: `n${Math.floor(random() * count)}`,
        data: { mode: '4-tuple', subMode: 'operational', rules: Array.from({ length: i % 4 }, (_, j) => ({
          id: `r${i}-${j}`, readSymbol: 'a'.repeat(j + 1),
        })) },
      }));
      const resolved = resolvePorts(nodes, edges).edges;
      for (const interactive of [false, true]) {
        expect([...layoutWires(nodes, resolved, { interactive })], `trial ${trial}, interactive ${interactive}`)
          .toEqual([...referenceLayoutWires(nodes, resolved, { interactive })]);
      }
    }
  });

  it('preserves pinned ports, reverse edges, self-loops, and missing endpoints', () => {
    const nodes: TuringNode[] = Array.from({ length: 3 }, (_, i) => ({
      id: `n${i}`, type: 'operationNode', position: { x: i * 300, y: 0 },
      data: { label: `n${i}`, opType: 'SHIFT_R' },
    }));
    const edges: TuringEdge[] = [
      { id: 'a', source: 'n0', target: 'n1', sourceHandle: 'top', targetHandle: 'bottom' },
      { id: 'b', source: 'n1', target: 'n0', sourceHandle: 'right', targetHandle: 'left' },
      { id: 'c', source: 'n1', target: 'n1', sourceHandle: 'top', targetHandle: 'right' },
      { id: 'd', source: 'n2', target: 'missing', sourceHandle: 'right', targetHandle: 'left' },
    ];
    for (const interactive of [false, true]) {
      expect([...layoutWires(nodes, edges, { interactive })]).toEqual([...referenceLayoutWires(nodes, edges, { interactive })]);
    }
  });
});
