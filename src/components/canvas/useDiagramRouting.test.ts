import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { resolvePorts } from '../../engine/ports';
import { layoutWires } from '../../engine/wireLayout';
import type { TuringEdge, TuringNode } from '../../types/turing';
import type { DiagramRoutingInput, DiagramRoutingOutput } from './diagramRouting.worker';
import { useDiagramRouting } from './useDiagramRouting';

afterEach(() => vi.unstubAllGlobals());

it('coalesces geometry changes, ignores obsolete results, and cancels on project switch', () => {
  const workers: FakeWorker[] = [];
  class FakeWorker {
    onmessage: ((event: MessageEvent<DiagramRoutingOutput>) => void) | null = null;
    postMessage = vi.fn<(input: DiagramRoutingInput) => void>();
    terminate = vi.fn();
    constructor() {
      workers.push(this);
    }
    finish(output: DiagramRoutingOutput) {
      this.onmessage?.(new MessageEvent('message', { data: output }));
    }
  }
  vi.stubGlobal('Worker', FakeWorker);

  const nodes: TuringNode[] = Array.from({ length: 150 }, (_, i) => ({
    id: `n${i}`,
    position: { x: i * 200, y: 0 },
    data: { label: `n${i}`, opType: 'SHIFT_R' },
  }));
  const edges: TuringEdge[] = [
    {
      id: 'e',
      source: 'n0',
      target: 'n1',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'rule', readSymbol: 'long-symbol' }],
        labelOffset: { x: 8, y: 3 },
      },
    },
  ];
  const { result, rerender, unmount } = renderHook(
    ({ id, geometry }) => useDiagramRouting(id, geometry, edges, false),
    { initialProps: { id: 'first', geometry: nodes } }
  );
  const worker = workers[0];
  expect(result.current.pending).toBe(true);
  expect(worker.postMessage).toHaveBeenCalledTimes(1);

  const moved = [{ ...nodes[0], position: { x: 20, y: 50 } }, ...nodes.slice(1)];
  rerender({ id: 'first', geometry: [...nodes] });
  rerender({ id: 'first', geometry: moved });
  expect(worker.postMessage).toHaveBeenCalledTimes(1);

  const output: DiagramRoutingOutput = {
    edges: [{ sourceHandle: 'right' }],
    roles: new Map(),
    conflicts: new Set(),
    wires: new Map([
      [
        'e',
        {
          points: [
            { x: 0, y: 0 },
            { x: 200, y: 0 },
          ],
          label: { x: 100, y: 0 },
        },
      ],
    ]),
  };
  act(() => worker.finish(output));
  expect(result.current.pending).toBe(true);
  expect(result.current.wires).toBeUndefined();
  const [request] = worker.postMessage.mock.lastCall!;
  expect(request.interactive).toBe(false);
  expect(request.nodes[0]).toMatchObject({ id: 'n0', position: moved[0].position });
  expect(request.nodes[0]).not.toHaveProperty('data');
  expect(request.edges[0].data?.rules).toEqual([{ readSymbol: 'long-symbol' }]);
  expect(request.edges[0].data).not.toHaveProperty('labelOffset');
  const workerPorts = resolvePorts(request.nodes, request.edges);
  const originalPorts = resolvePorts(moved, edges);
  expect(workerPorts.roles).toEqual(originalPorts.roles);
  expect(layoutWires(request.nodes, workerPorts.edges)).toEqual(
    layoutWires(moved, originalPorts.edges)
  );
  act(() => worker.finish(output));
  expect(result.current.pending).toBe(false);
  expect(result.current.wires).toBe(output.wires);

  rerender({ id: 'second', geometry: nodes });
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(result.current.wires).toBeUndefined();
  unmount();
  expect(workers[1].terminate).toHaveBeenCalledOnce();
});
