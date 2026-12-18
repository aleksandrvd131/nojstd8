import { describe, expect, it } from 'vitest';
import { resolvePorts } from './ports';
import { attachWireEndpoints, layoutWires } from './wireLayout';
import { layoutWires as referenceLayoutWires } from './__fixtures__/wireLayoutReference';
import type { TuringEdge, TuringNode } from '../types/turing';

describe('optimized wire layout', () => {
  it('keeps bends orthogonal when measured ports are offset from the routed endpoints', () => {
    const points = [
      { x: 100, y: 120 },
      { x: 100, y: 80 },
      { x: 20, y: 80 },
    ];
    expect(attachWireEndpoints(points, { x: 64, y: 124 }, { x: 18, y: 76 })).toEqual([
      { x: 64, y: 124 },
      { x: 64, y: 76 },
      { x: 18, y: 76 },
    ]);
    expect(
      attachWireEndpoints(
        [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
        { x: 0, y: 8 },
        { x: 100, y: 0 }
      )
    ).toEqual([
      { x: 0, y: 8 },
      { x: 50, y: 8 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
    ]);
    expect(
      attachWireEndpoints(
        [
          { x: 0, y: 0 },
          { x: 50, y: 0 },
          { x: 20, y: 0 },
        ],
        { x: 0, y: 8 },
        { x: 20, y: 0 }
      )
    ).toEqual([
      { x: 0, y: 8 },
      { x: 50, y: 8 },
      { x: 50, y: 0 },
      { x: 20, y: 0 },
    ]);
    expect(points[1]).toEqual({ x: 100, y: 80 });
  });

  it('matches the original paths and labels for varied deterministic graphs', () => {
    let seed = 123456789;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let trial = 0; trial < 100; trial++) {
      const count = 2 + Math.floor(random() * 17);
      const nodes: TuringNode[] = Array.from({ length: count }, (_, i) => ({
        id: `n${i}`,
        type: 'operationNode',
        // Includes overlapping boxes, aligned rows, negative coordinates and cell boundaries.
        position: { x: Math.floor(random() * 8 - 4) * 128, y: Math.floor(random() * 8 - 4) * 128 },
        measured: {
          width: [52, 132, 256][Math.floor(random() * 3)],
          height: [40, 52, 128][Math.floor(random() * 3)],
        },
        data: { label: `node${i}`, opType: 'SHIFT_R' },
      }));
      if (trial % 10 === 0) nodes[0].measured = { width: 2_000_000, height: 52 };
      const edges: TuringEdge[] = Array.from(
        { length: count + Math.floor(random() * count) },
        (_, i) => ({
          id: `e${i}`,
          source: `n${Math.floor(random() * count)}`,
          target: `n${Math.floor(random() * count)}`,
          data: {
            mode: '4-tuple',
            subMode: 'operational',
            rules: Array.from({ length: i % 4 }, (_, j) => ({
              id: `r${i}-${j}`,
              readSymbol: 'a'.repeat(j + 1),
            })),
          },
        })
      );
      const resolved = resolvePorts(nodes, edges).edges;
      const untagged = resolved.map((edge) => ({ ...edge, data: { rules: edge.data!.rules } }));
      for (const interactive of [false, true]) {
        expect(
          [...layoutWires(nodes, untagged, { interactive })],
          `trial ${trial}, interactive ${interactive}`
        ).toEqual([...referenceLayoutWires(nodes, resolved, { interactive })]);
      }
    }
  });

  it('preserves pinned ports, reverse edges, self-loops, and missing endpoints', () => {
    const nodes: TuringNode[] = Array.from({ length: 3 }, (_, i) => ({
      id: `n${i}`,
      type: 'operationNode',
      position: { x: i * 300, y: 0 },
      data: { label: `n${i}`, opType: 'SHIFT_R' },
    }));
    const edges: TuringEdge[] = [
      { id: 'a', source: 'n0', target: 'n1', sourceHandle: 'top', targetHandle: 'bottom' },
      { id: 'b', source: 'n1', target: 'n0', sourceHandle: 'right', targetHandle: 'left' },
      { id: 'c', source: 'n1', target: 'n1', sourceHandle: 'top', targetHandle: 'right' },
      { id: 'd', source: 'n2', target: 'missing', sourceHandle: 'right', targetHandle: 'left' },
    ];
    for (const interactive of [false, true]) {
      expect([...layoutWires(nodes, edges, { interactive })]).toEqual([
        ...referenceLayoutWires(nodes, edges, { interactive }),
      ]);
    }
  });

  it('matches the reference for fractional cell boundaries and long wires in either edge order', () => {
    const nodes: TuringNode[] = [
      { x: -1_100_000.25, y: -256.125 },
      { x: 1_100_000.25, y: -256.125 },
      { x: -256.125, y: -256.125 },
      { x: 255.875, y: 255.875 },
    ].map((position, i) => ({
      id: `n${i}`,
      type: 'operationNode',
      position,
      measured: { width: 132.25, height: 52.5 },
      data: { label: `node${i}`, opType: 'SHIFT_R' },
    }));
    const edges: TuringEdge[] = [
      { id: 'span', source: 'n0', target: 'n1', sourceHandle: 'right', targetHandle: 'left' },
      { id: 'cross', source: 'n2', target: 'n3', sourceHandle: 'bottom', targetHandle: 'top' },
      { id: 'return', source: 'n1', target: 'n0', sourceHandle: 'top', targetHandle: 'top' },
    ];
    for (const order of [edges, [...edges].reverse()]) {
      for (const interactive of [false, true]) {
        const options = { interactive };
        const result = layoutWires(nodes, order, options);
        expect([...result]).toEqual([...referenceLayoutWires(nodes, order, options)]);
        expect(result.size).toBe(edges.length);
        for (const { points } of result.values()) {
          expect(points.length).toBeGreaterThan(1);
          expect(
            points.every(
              ({ x, y }, i) =>
                Number.isFinite(x) &&
                Number.isFinite(y) &&
                (i === 0 || x === points[i - 1].x || y === points[i - 1].y)
            )
          ).toBe(true);
        }
      }
    }
  });

  it('routes a 500-node hub graph cleanly with finite points and labels', () => {
    const hubNodes: TuringNode[] = Array.from({ length: 500 }, (_, i) => ({
      id: `h${i}`,
      type: 'operationNode',
      position: { x: (i % 23) * 250, y: Math.floor(i / 23) * 150 },
      measured: { width: 190, height: 52 },
      data: { label: `h${i}`, opType: i === 0 ? 'START' : 'SHIFT_R' },
    }));
    const hubEdges: TuringEdge[] = Array.from({ length: 499 }, (_, i) => ({
      id: `he${i}`,
      source: 'h0',
      target: `h${i + 1}`,
      data: {
        rules: [{ id: `hr${i}`, readSymbol: '*', isWildcard: true }],
      },
    }));
    const resolved = resolvePorts(hubNodes, hubEdges).edges;
    const wires = layoutWires(hubNodes, resolved);
    expect(wires.size).toBe(499);
    for (const wire of wires.values()) {
      expect(wire.points.length).toBeGreaterThanOrEqual(2);
      expect(wire.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
      expect(Number.isFinite(wire.label.x) && Number.isFinite(wire.label.y)).toBe(true);
    }
  });
});
