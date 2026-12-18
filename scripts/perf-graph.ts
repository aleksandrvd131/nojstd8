// Run with: npx vite-node scripts/perf-graph.ts <operation> <shape> <nodes> [samples]
// Each invocation runs one case so an external timeout can stop pathological inputs.
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { resolvePorts } from '../src/engine/ports';
import { layoutWires } from '../src/engine/wireLayout';
import { compileOperationalDiagramTo4Tuples } from '../src/engine/transpiler';
import { autoLayoutGraph } from '../src/utils/autoLayout';
import { useTuringStore } from '../src/store/useTuringStore';
import type { TuringEdge, TuringNode } from '../src/types/turing';

const [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'] =
  process.argv.slice(2);
const size = Number(sizeArg),
  samples = Number(samplesArg);
if (
  !Number.isSafeInteger(size) ||
  size < 1 ||
  !Number.isSafeInteger(samples) ||
  samples < 1 ||
  !['isolated', 'chain', 'grid', 'hub', 'loops'].includes(shape) ||
  ![
    'ports',
    'route',
    'drag',
    'layout',
    'compile',
    'history',
    'history-compiled',
    'serialize',
  ].includes(operation)
) {
  throw new Error(
    'Usage: perf-graph.ts ports|route|drag|layout|compile|history|history-compiled|serialize isolated|chain|grid|hub|loops <positive nodes> [positive samples]'
  );
}

const columns = Math.ceil(Math.sqrt(size));
const nodes: TuringNode[] = Array.from({ length: size }, (_, i) => ({
  id: `n${i}`,
  type: 'operationNode',
  position:
    shape === 'chain'
      ? { x: i * 250, y: 0 }
      : { x: (i % columns) * 250, y: Math.floor(i / columns) * 150 },
  measured: { width: 132, height: 52 },
  data: { label: `Node ${i}`, opType: i === 0 ? 'START' : i === size - 1 ? 'FINISH' : 'SHIFT_R' },
}));
const edges: TuringEdge[] = [];
function add(source: number, target: number) {
  edges.push({
    id: `e${edges.length}`,
    source: `n${source}`,
    target: `n${target}`,
    data: {
      rules: [{ id: `r${edges.length}`, readSymbol: '*', isWildcard: true }],
    },
  });
}
if (shape !== 'isolated') {
  for (let i = 1; i < size; i++) add(shape === 'hub' ? 0 : i - 1, i);
  if (shape === 'grid') for (let i = columns; i < size; i++) add(i - columns, i);
  if (shape === 'loops')
    for (let i = 0; i < size; i += 5) {
      add(i, i);
      if (i > 0) add(i, i - 1);
    }
}

// Setup is excluded from timing: routing measures the router, not port resolution.
const resolved =
  operation === 'route' || operation === 'drag' ? resolvePorts(nodes, edges).edges : [];
const store = useTuringStore.getState();
const project = {
  ...store.getActiveProject(),
  id: 'perf-project',
  nodes,
  edges,
  rules4:
    operation === 'history-compiled'
      ? compileOperationalDiagramTo4Tuples(nodes, edges, store.getActiveProject().alphabet)
      : [],
  subMachines: [],
};
const measureHistory = operation === 'history' || operation === 'history-compiled';
if (measureHistory)
  useTuringStore.setState({
    projects: [project],
    activeProjectId: project.id,
    editorUndoStack: [],
    editorRedoStack: [],
  });

function run() {
  switch (operation) {
    case 'ports': {
      const result = resolvePorts(nodes, edges);
      assert.equal(result.edges.length, edges.length);
      break;
    }
    case 'route':
    case 'drag': {
      const result = layoutWires(nodes, resolved, { interactive: operation === 'drag' });
      assert.equal(result.size, edges.length, 'all edges must have routes');
      for (const wire of result.values())
        assert.ok(
          wire.points.length >= 2 &&
            wire.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
        );
      break;
    }
    case 'layout': {
      const result = autoLayoutGraph(nodes, edges);
      assert.equal(result.length, nodes.length);
      assert.ok(
        result.every((n) => Number.isFinite(n.position.x) && Number.isFinite(n.position.y))
      );
      break;
    }
    case 'compile':
      compileOperationalDiagramTo4Tuples(nodes, edges, { symbols: ['0', '1'], blankSymbol: 'λ' });
      break;
    case 'history':
    case 'history-compiled':
      useTuringStore.getState().pushEditorSnapshot();
      assert.ok(useTuringStore.getState().editorUndoStack.length > 0);
      break;
    case 'serialize':
      assert.ok(JSON.stringify(project).length > 0);
  }
}

function retainedHeap() {
  if (!measureHistory || !globalThis.gc) return undefined;
  globalThis.gc();
  return process.memoryUsage().heapUsed;
}

const startHeap = retainedHeap();
const durations: number[] = [];
for (let i = 0; i < samples; i++) {
  const start = performance.now();
  run();
  durations.push(performance.now() - start);
}
durations.sort((a, b) => a - b);
const endHeap = retainedHeap();
const history = useTuringStore.getState().editorUndoStack;
console.log(
  JSON.stringify({
    operation,
    shape,
    nodes: nodes.length,
    edges: edges.length,
    samples,
    ...(measureHistory && {
      compiledRules: project.rules4.length,
      snapshots: history.length,
      distinctRuleTables: new Set(history.map((snapshot) => snapshot.rules4)).size,
      retainedMiB:
        startHeap !== undefined && endHeap !== undefined
          ? Math.round(((endHeap - startHeap) / 1024 / 1024) * 100) / 100
          : undefined,
    }),
    milliseconds: durations.map((n) => Math.round(n * 100) / 100),
    medianMs: Math.round(durations[Math.floor(durations.length / 2)] * 100) / 100,
    heapUsedMiB: Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 100) / 100,
  })
);
