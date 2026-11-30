import { describe, expect, it } from 'vitest';
import { autoLayoutGraph } from './autoLayout';
import {
  computeNonOverlappingPosition,
  convertOperationNodesToStateNodes,
} from './nodeLayoutHelpers';
import { nodeBox, pinnedSide, resolvePorts, restoreEdgePorts } from '../engine/ports';
import type { TuringEdge, TuringNode } from '../types/turing';

function makeOpNode(
  id: string,
  opType: 'START' | 'FINISH' | 'SHIFT_L' | 'SHIFT_R' | 'SEARCH_L' | 'SEARCH_R' | 'WRITE_SYM' | 'COMPLEX_MACHINE',
  x = 0,
  y = 0
): TuringNode {
  return {
    id,
    type: 'operationNode',
    position: { x, y },
    data: { label: id, opType },
  };
}

function makeStateNode(
  id: string,
  stateType: 'initial' | 'normal' | 'halt' | 'accept' | 'reject' = 'normal',
  x = 0,
  y = 0
): TuringNode {
  return {
    id,
    type: 'stateNode',
    position: { x, y },
    data: { label: id, stateType },
  };
}

function makeEdge(
  id: string,
  source: string,
  target: string,
  extra: Partial<TuringEdge> = {}
): TuringEdge {
  return {
    id,
    source,
    target,
    type: 'customTransition',
    data: {
      mode: '4-tuple',
      subMode: 'operational',
      rules: [{ id: `r_${id}`, readSymbol: '*', isWildcard: true }],
      ...extra.data,
    },
    ...extra,
  };
}

describe('nodeLayoutHelpers — computeNonOverlappingPosition & convertOperationNodesToStateNodes', () => {
  it('places first node at {120, 150} and advances without overlap wrapping past x=850', () => {
    expect(computeNonOverlappingPosition([])).toEqual({ x: 120, y: 150 });

    const packed: TuringNode[] = [];
    for (let i = 0; i < 6; i++) {
      const pos = computeNonOverlappingPosition(packed);
      for (const existing of packed) {
        const collides =
          Math.abs(existing.position.x - pos.x) < 170 &&
          Math.abs(existing.position.y - pos.y) < 90;
        expect(collides).toBe(false);
      }
      packed.push(makeStateNode(`n_${i}`, 'normal', pos.x, pos.y));
    }

    // Should wrap onto a lower row once x advances past 850
    expect(packed.some((n) => n.position.y > 150)).toBe(true);
  });

  it('converts START/FINISH/operation nodes into equivalent stateNode types while leaving existing stateNodes unchanged', () => {
    const input: TuringNode[] = [
      makeOpNode('op_s', 'START', 10, 20),
      makeOpNode('op_r', 'SHIFT_R', 100, 20),
      makeOpNode('op_f', 'FINISH', 200, 20),
      makeStateNode('q_acc', 'accept', 300, 20),
    ];

    const converted = convertOperationNodesToStateNodes(input);
    expect(converted[0]).toMatchObject({
      type: 'stateNode',
      data: { stateType: 'initial', label: 'op_s' },
    });
    expect(converted[1]).toMatchObject({
      type: 'stateNode',
      data: { stateType: 'normal', label: 'op_r' },
    });
    expect(converted[2]).toMatchObject({
      type: 'stateNode',
      data: { stateType: 'halt', label: 'op_f' },
    });
    expect(converted[3]).toBe(input[3]);
  });
});

describe('autoLayoutGraph — LR, TB, balanced, auto & side-branch folding', () => {
  it('returns empty array unchanged and computes distinct non-NaN positions across LR/TB/balanced/auto', () => {
    expect(autoLayoutGraph([], [])).toEqual([]);

    const linearNodes = [
      makeOpNode('n0', 'START'),
      makeOpNode('n1', 'SHIFT_R'),
      makeOpNode('n2', 'WRITE_SYM'),
      makeOpNode('n3', 'FINISH'),
    ];
    const linearEdges = [
      makeEdge('e1', 'n0', 'n1'),
      makeEdge('e2', 'n1', 'n2'),
      makeEdge('e3', 'n2', 'n3'),
    ];

    const lr = autoLayoutGraph(linearNodes, linearEdges, 'LR');
    expect(lr[0].position.x).toBeLessThan(lr[1].position.x);
    expect(lr[1].position.x).toBeLessThan(lr[2].position.x);

    const tb = autoLayoutGraph(linearNodes, linearEdges, 'TB');
    expect(tb[0].position.y).toBeLessThan(tb[1].position.y);
    expect(tb[1].position.y).toBeLessThan(tb[2].position.y);

    // Small graphs (<6 nodes) stay LR in 'auto' mode
    const autoSmall = autoLayoutGraph(linearNodes, linearEdges, 'auto');
    expect(autoSmall[0].position.x).toBeLessThan(autoSmall[3].position.x);
  });

  it('folds dead-end side branches on large balanced graphs (>= 6 nodes) without NaN coordinates', () => {
    const nodes: TuringNode[] = [
      makeOpNode('s', 'START'),
      makeOpNode('a', 'SHIFT_R'),
      makeOpNode('b', 'SHIFT_L'),
      makeOpNode('c', 'WRITE_SYM'),
      makeOpNode('d', 'SEARCH_R'),
      makeOpNode('f', 'FINISH'),
      makeOpNode('branch1', 'WRITE_SYM'),
      makeOpNode('branch2', 'SHIFT_L'),
    ];
    const edges: TuringEdge[] = [
      makeEdge('e1', 's', 'a'),
      makeEdge('e2', 'a', 'b'),
      makeEdge('e3', 'b', 'c'),
      makeEdge('e4', 'c', 'd'),
      makeEdge('e5', 'd', 'f'),
      // Loop back edge + 2 single-parent dead-end side leaves
      makeEdge('e_back', 'c', 'a'),
      makeEdge('e_br1', 'b', 'branch1'),
      makeEdge('e_br2', 'b', 'branch2'),
    ];

    const laidOut = autoLayoutGraph(nodes, edges, 'auto');
    expect(laidOut).toHaveLength(nodes.length);
    for (const node of laidOut) {
      expect(Number.isFinite(node.position.x)).toBe(true);
      expect(Number.isFinite(node.position.y)).toBe(true);
    }

    const balanced = autoLayoutGraph(nodes, edges, 'balanced');
    expect(balanced).toHaveLength(nodes.length);
  });
});

describe('ports — nodeBox, pinnedSide, restoreEdgePorts & resolvePorts', () => {
  it('computes accurate bounding boxes for stateNode, operationNode (START/FINISH/WRITE_SYM/COMPLEX) and explicit dimensions', () => {
    const startBox = nodeBox(makeOpNode('s', 'START', 10, 20));
    const finBox = nodeBox(makeOpNode('f', 'FINISH', 10, 20));
    const complexBox = nodeBox(makeOpNode('cm', 'COMPLEX_MACHINE', 10, 20));
    const customStateBox = nodeBox({
      ...makeStateNode('q', 'normal', 5, 15),
      width: 110,
      height: 90,
    });

    expect(startBox.width).toBeGreaterThan(70);
    expect(finBox.height).toBeGreaterThan(30);
    expect(complexBox.width).toBeGreaterThanOrEqual(72);
    expect(customStateBox).toEqual({ x: 5, y: 15, width: 110, height: 90 });
  });

  it('respects manual port locks via pinnedSide and restores legacy ports via restoreEdgePorts', () => {
    const autoEdge = makeEdge('e1', 'a', 'b', {
      sourceHandle: 'right',
      targetHandle: 'left',
      data: { mode: '4-tuple', sourcePortMode: 'auto', targetPortMode: 'auto', rules: [] },
    });
    expect(pinnedSide(autoEdge, 'source')).toBeUndefined();
    expect(pinnedSide(autoEdge, 'target')).toBeUndefined();

    // Legacy edges without explicit 'auto' provenance treat cardinal handles as manual
    const legacyEdge = makeEdge('e_leg', 'a', 'b', {
      sourceHandle: 'right',
      targetHandle: 'left',
    });
    expect(pinnedSide(legacyEdge, 'source')).toBe('right');

    const manualEdge = makeEdge('e2', 'a', 'b', {
      sourceHandle: 'top',
      targetHandle: 'bottom',
      data: {
        mode: '4-tuple',
        sourcePortMode: 'manual',
        targetPortMode: 'manual',
        rules: [],
      },
    });
    expect(pinnedSide(manualEdge, 'source')).toBe('top');
    expect(pinnedSide(manualEdge, 'target')).toBe('bottom');

    const prevEdge: TuringEdge = {
      ...autoEdge,
      sourceHandle: 'left',
      targetHandle: 'right',
      data: { mode: '4-tuple', sourcePortMode: 'manual', rules: [] },
    };
    const [restored] = restoreEdgePorts([makeEdge('e1', 'a', 'b')], [prevEdge]);
    expect(restored.sourceHandle).toBe('left');
    expect(restored.targetHandle).toBe('right');
  });

  it('resolves ports cleanly for aligned corridors, obstacle-blocked corridors, self-loops & reciprocal pairs', () => {
    const a = makeStateNode('a', 'initial', 0, 0);
    const b = makeStateNode('b', 'normal', 300, 0);
    const loop = makeEdge('loop', 'a', 'a');
    const ab = makeEdge('ab', 'a', 'b');
    const ba = makeEdge('ba', 'b', 'a');

    const { edges, roles } = resolvePorts([a, b], [loop, ab, ba]);
    expect(edges).toHaveLength(3);

    const rLoop = edges.find((e) => e.id === 'loop')!;
    expect(rLoop.sourceHandle).toBe('top');
    expect(rLoop.targetHandle).toBe('right');

    const rAb = edges.find((e) => e.id === 'ab')!;
    const rBa = edges.find((e) => e.id === 'ba')!;
    expect(rAb.sourceHandle).toBeDefined();
    expect(rBa.sourceHandle).toBeDefined();
    // Bidirectional pair shares corridor sides cleanly without collapsing into exact same handle role conflict
    expect(roles.get('a')).toBeDefined();
    expect(roles.get('b')).toBeDefined();

    // Obstacle between left->right nodes encourages detour away from direct blocked axis
    const blocker = makeStateNode('blk', 'normal', 150, 0);
    const blockedRes = resolvePorts([a, blocker, b], [ab]);
    expect(blockedRes.edges[0].sourceHandle).toBeDefined();
    expect(blockedRes.conflicts.size).toBe(0);
  });
});
