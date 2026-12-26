// Start the Vite dev server and Firefox with remote debugging as for browser-smoke.mjs.
// Run: npm run perf:browser -- http://localhost:5173/ 1000 [--dense] [--snow] [--profile] [--hide-labels]
import { connectFirefox } from './firefox-bidi.mjs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const size = Number(process.argv[3] ?? 1000);
const snow = process.argv.includes('--snow');
const dense = process.argv.includes('--dense');
const profile = process.argv.includes('--profile');
const hideLabels = process.argv.includes('--hide-labels');
if (!Number.isSafeInteger(size) || size < 42) throw new Error('Use at least 42 nodes.');

const { command, close } = await connectFirefox();
let userContext;
try {
  await command('session.new', { capabilities: {} });
  ({ userContext } = await command('browser.createUserContext'));
  const { context } = await command('browsingContext.create', { type: 'tab', userContext });
  await command('browsingContext.setViewport', { context, viewport: { width: 1440, height: 900 } });

  const evaluate = async (expression) => {
    const response = await command('script.evaluate', {
      target: { context },
      expression,
      awaitPromise: true,
    });
    if (response.type === 'exception') throw new Error(response.exceptionDetails.text);
    return response.result.value;
  };
  const waitFor = (condition) =>
    evaluate(`new Promise((resolve, reject) => {
      const deadline = performance.now() + 5000;
      const check = () => {
        if (${condition}) resolve(true);
        else if (performance.now() > deadline) reject(Error(${JSON.stringify(condition)}));
        else requestAnimationFrame(check);
      };
      check();
    })`);
  const settleEditor = async () => {
    // Let resize batches and deferred persistence from fixture setup finish
    // before sampling a different interaction.
    await evaluate(`new Promise(resolve => setTimeout(() => resolve(true), 300))`);
    await waitFor(`!document.querySelector('[data-routing-pending], [data-viewport-preview]')`);
  };
  const input = (type, actions) =>
    command('input.performActions', { context, actions: [{ type, id: type, actions }] });
  const move = (x, y, duration = 0) => ({ type: 'pointerMove', x, y, duration });
  const down = { type: 'pointerDown', button: 0 };
  const up = { type: 'pointerUp', button: 0 };
  const pause = { type: 'pause', duration: 16 };
  const key = (value) => [
    { type: 'keyDown', value },
    { type: 'keyUp', value },
  ];
  const drag = (x, y, dx, dy) => [
    move(x, y),
    down,
    ...Array.from({ length: 24 }, (_, i) =>
      move(x + Math.round((dx * (i + 1)) / 24), y + Math.round((dy * (i + 1)) / 24), 16)
    ),
    up,
  ];

  // Seed the real persistence entry before opening the app, in a disposable context.
  await command('browsingContext.navigate', {
    context,
    url: new URL('/src/store/useTuringStore.ts', url).href,
    wait: 'complete',
  });
  const firstNode = await evaluate(`(() => {
    const columns = Math.ceil(Math.sqrt(${size}));
    const nodes = Array.from({ length: ${size} }, (_, i) => ({
      id: 'node-' + i,
      type: 'operationNode',
      position: { x: (i % columns) * 220, y: Math.floor(i / columns) * 100 },
      data: { label: 'Node ' + i, opType: i === 0 ? 'START' : i === ${size} - 1 ? 'FINISH' : 'SHIFT_R' },
    }));
    const edges = nodes.slice(1).map((target, i) => ({
      id: 'edge-' + i,
      source: nodes[i].id,
      target: target.id,
      data: { rules: [{ id: 'rule-' + i, readSymbol: '*', isWildcard: true }] },
    }));
    if (${dense}) {
      // Keep the wildcard path executable, and add forward and backward
      // symbol branches that cross rows and columns.
      for (let i = 0; i < nodes.length - 1; i++) {
        for (const [symbol, offset] of [['0', columns + 3], ['1', -columns * 2 + 1]]) {
          const target = (i + offset + nodes.length) % nodes.length;
          edges.push({
            id: 'cross-' + i + '-' + symbol, source: nodes[i].id, target: nodes[target].id,
            data: { rules: [{ id: 'cross-rule-' + i + '-' + symbol, readSymbol: symbol }] },
          });
        }
      }
    }
    const project = {
      id: 'browser-perf-project', name: 'Browser performance fixture',
      alphabet: { symbols: ['0', '1'], blankSymbol: '_' },
      nodes, edges, rules4: [], subMachines: [], testCases: [],
    };
    localStorage.setItem('turing_diagrammer_storage_v1', JSON.stringify({
      state: {
         projects: [project], activeProjectId: project.id, newYearAppearance: ${snow},
         hideEdgeRules: ${hideLabels},
        showMiniMap: true, showCanvasControls: true,
      },
      version: 0,
    }));
    return nodes[0].id;
  })()`);
  await command('browsingContext.navigate', { context, url, wait: 'complete' });
  await waitFor(`document.querySelector('.react-flow__controls-fitview') &&
    Boolean(document.querySelector('[data-new-year-backdrop]')) === ${snow}`);
  await evaluate(`document.querySelector('.react-flow__controls-fitview').click()`);
  await evaluate(`new Promise(resolve => setTimeout(() => resolve(true), 500))`);

  await evaluate(`import(performance.getEntriesByType('resource').find(entry =>
    new URL(entry.name).pathname === '/src/store/useTuringStore.ts').name).then(module => {
    window.benchmarkStore = module.useTuringStore;
  })`);

  const measure = async (interaction, action, gesture, verifyWires = false) => {
    await evaluate(`(() => {
      const times = [];
      const events = [];
      const types = ${JSON.stringify(gesture === 'wheel' ? ['wheel'] : gesture === 'pointer' ? ['pointerdown', 'pointermove', 'pointerup'] : [])};
      const record = (event) => {
        if (event.type !== 'pointermove' || event.buttons) {
          events.push({ type: event.type, time: performance.now() });
        }
      };
      types.forEach(type => window.addEventListener(type, record, { capture: true, passive: true }));
      const costs = { nodeReads: 0, portReads: 0, geometryMs: 0, cloneMs: 0, serializeMs: 0, storageMs: 0 };
      const restore = [];
      if (${profile}) {
        const instrument = (object, name, key, classify) => {
          const original = object[name];
          object[name] = function (...args) {
            const counter = classify?.(this, args);
            if (classify && !counter) return original.apply(this, args);
            const start = performance.now();
            try { return original.apply(this, args); }
            finally {
              costs[key] += performance.now() - start;
              if (typeof counter === 'string') costs[counter]++;
            }
          };
          restore.push(() => { object[name] = original; });
        };
        instrument(Element.prototype, 'getBoundingClientRect', 'geometryMs', element =>
          element.classList.contains('react-flow__handle') ? 'portReads' :
          element.classList.contains('react-flow__node') ? 'nodeReads' : undefined);
        instrument(window, 'structuredClone', 'cloneMs');
        instrument(JSON, 'stringify', 'serializeMs', (_, args) => Boolean(args[0]?.state?.projects));
        instrument(Storage.prototype, 'setItem', 'storageMs');
      }
      const measureFrame = (time) => {
        times.push(time);
        const benchmark = window.diagramBenchmark;
        if (${verifyWires} && !benchmark.wiresMoved) {
          const wirePath = document.querySelector('[data-bulk-drag-wires]')?.getAttribute('d');
          if (wirePath) {
            benchmark.wiresMoved = Boolean(benchmark.lastWirePath && benchmark.lastWirePath !== wirePath);
            benchmark.lastWirePath = wirePath;
          }
        }
        window.diagramBenchmark.frame = requestAnimationFrame(measureFrame);
      };
      window.diagramBenchmark = { times, events, costs, cleanup() {
        types.forEach(type => window.removeEventListener(type, record, true));
        restore.forEach(undo => undo());
      } };
      window.diagramBenchmark.frame = requestAnimationFrame(measureFrame);
      return new Promise(resolve => requestAnimationFrame(() => resolve(true)));
    })()`);
    await action();
    const result = await evaluate(`new Promise((resolve) => requestAnimationFrame(() => {
      const { frame, times, events, costs, cleanup, wiresMoved } = window.diagramBenchmark;
      cancelAnimationFrame(frame);
      cleanup();
      const phase = { start: [], movement: [], settle: [], total: [] };
      const first = events[0]?.time;
      const startEnd = events.find(event => event.type === 'pointermove')?.time ?? first;
      const last = events.at(-1)?.time;
      for (let i = 1; i < times.length; i++) {
        const gap = times[i] - times[i - 1];
        if (first === undefined || times[i] < first) {
          if (!${Boolean(gesture)}) phase.total.push(gap);
          continue;
        }
        phase.total.push(gap);
        const name = times[i - 1] < startEnd ? 'start' : times[i] < last ? 'movement' : 'settle';
        phase[name].push(gap);
      }
      const rows = Object.entries(phase).filter(([name]) => name === 'total' || ${Boolean(gesture)}).map(([name, gaps]) => {
        gaps.sort((a, b) => a - b);
        return {
          phase: name, frames: gaps.length,
          p95Ms: gaps.length ? +gaps[Math.ceil(gaps.length * 0.95) - 1].toFixed(1) : null,
          maxMs: gaps.length ? +gaps.at(-1).toFixed(1) : null,
        };
      });
      resolve(JSON.stringify({ rows, costs, wiresMoved, events: events.length, detail: {
        nodes: document.querySelectorAll('.react-flow__node').length,
        labels: document.querySelector('.react-flow__edgelabel-renderer')?.children.length ?? 0,
      } }));
    }))`);
    const data = JSON.parse(result);
    if (gesture && data.events < 2) throw new Error(`${interaction}: missing gesture events`);
    if (verifyWires && !data.wiresMoved)
      throw new Error(`${interaction}: wire preview did not move`);
    if (profile) console.log(interaction, data.costs, data.detail);
    results.push(...data.rows.map((row) => ({ interaction, ...row })));
  };

  const results = [];
  const transform = `document.querySelector('.react-flow__viewport').style.transform`;
  const initialView = await evaluate(transform);
  const pauseAfter = { type: 'pause', duration: 450 };
  const measureDrag = (label, x, y, dx, dy, verifyWires) =>
    measure(
      label,
      () => input('pointer', [...drag(x, y, dx, dy), pauseAfter]),
      'pointer',
      verifyWires
    );
  await measureDrag('Pan', 75, 265, 250, 140);
  const pannedView = await evaluate(transform);
  if (pannedView === initialView) throw new Error('Pan did not move the viewport.');
  const wheel = (deltaY, steps) =>
    input('wheel', [
      ...Array.from({ length: steps }, () => ({
        type: 'scroll',
        x: 550,
        y: 265,
        deltaX: 0,
        deltaY,
        duration: 16,
      })),
      pauseAfter,
    ]);
  await measure('Zoom', () => wheel(-10, 24), 'wheel');
  if ((await evaluate(transform)) === pannedView) {
    throw new Error('Zoom did not change the viewport.');
  }
  await measure('Step', () =>
    input('key', Array.from({ length: 40 }, () => [...key('e'), pause]).flat())
  );
  await waitFor(`/TICK:\\s*40\\b/.test(document.body.innerText)`);

  const target = `document.querySelector('.react-flow__node[data-id="' + ${JSON.stringify(firstNode)} + '"]')`;
  // Start all edit/detail cases at the same centered viewing scale for both
  // snow settings, regardless of how the earlier wheel input was coalesced.
  await evaluate(`document.querySelector('.react-flow__controls-fitview').click()`);
  await evaluate(`new Promise(resolve => setTimeout(() => resolve(true), 500))`);
  await evaluate(`window.dispatchEvent(new CustomEvent('diagram-focus-node', {
    detail: ${JSON.stringify(firstNode)},
  }))`);
  const [x, y] = JSON.parse(
    await evaluate(`new Promise((resolve, reject) => {
      const deadline = performance.now() + 5000;
      const locate = () => {
        const box = (${target})?.getBoundingClientRect();
        const view = document.querySelector('.react-flow').getBoundingClientRect();
        if (box && Math.abs(box.x + box.width / 2 - (view.x + view.width / 2)) < 2 &&
            Math.abs(box.y + box.height / 2 - (view.y + view.height / 2)) < 2) {
          resolve(JSON.stringify([Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)]));
        } else if (performance.now() > deadline) reject(Error('Could not focus the first node.'));
        else requestAnimationFrame(locate);
      };
      locate();
    })`)
  );
  const position = `(${target})?.style.transform`;
  await settleEditor();
  const before = await evaluate(position);
  await measureDrag('Drag node', x, y, 150, 70);
  await waitFor(`${position} && ${position} !== ${JSON.stringify(before)}`);
  const moved = await evaluate(position);
  const history = async (label, read, beforeEdit, afterEdit) => {
    await input('key', key('u'));
    await waitFor(`${read} === ${JSON.stringify(beforeEdit)}`);
    await input('key', key('r'));
    await waitFor(`${read} === ${JSON.stringify(afterEdit)}`);
    await settleEditor();
    await measure(`Undo/redo: ${label}`, () =>
      input(
        'key',
        Array.from({ length: 16 }, () => [...key('u'), pause, ...key('r'), pause]).flat()
      )
    );
    await waitFor(`${read} === ${JSON.stringify(afterEdit)}`);
  };
  await history('move', position, before, moved);
  const store = 'window.benchmarkStore.getState()';
  const project = `${store}.getActiveProject()`;
  const rule = `${project}.edges.find(edge => edge.id === 'edge-0').data.rules[0].readSymbol`;
  await evaluate(`${store}.upsertOperationalEdgeRule({
    edgeId: 'edge-0', sourceNodeId: 'node-0', targetNodeId: 'node-1',
    ruleId: 'rule-0', readSymbol: '_', isWildcard: false, isComplement: false,
  })`);
  await history('rule edit', rule, '*', '_');
  const select = (count) =>
    evaluate(`${store}.onNodesChange(${project}.nodes.map((node, i) =>
    ({ id: node.id, type: 'select', selected: i < ${count} })))`);
  await select(4);
  await evaluate(`${store}.copySelectedNodes() && ${store}.pasteSelectedNodes()`);
  await history('paste 4 nodes', `${project}.nodes.length`, size, size + 4);
  await input('key', key('u'));
  await waitFor(`${project}.nodes.length === ${size}`);
  for (const count of [4, Math.min(256, Math.floor(size / 2))]) {
    await select(count);
    await settleEditor();
    const read = `JSON.stringify(${project}.nodes.slice(0, ${count}).map(node => node.position))`;
    const initial = await evaluate(read);
    const [dragX, dragY] = JSON.parse(
      await evaluate(`(() => {
      const box = (${target}).getBoundingClientRect();
      return JSON.stringify([Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)]);
    })()`)
    );
    await measureDrag(`Drag ${count} nodes`, dragX, dragY, 65, 38, count >= 32);
    const final = JSON.parse(await evaluate(read));
    if (JSON.parse(initial).some((point, index) => point.x === final[index].x)) {
      throw new Error(`Drag did not move all ${count} selected nodes.`);
    }
    await input('key', key('u'));
    await waitFor(`${read} === ${JSON.stringify(initial)}`);
  }
  await select(0);
  await settleEditor();
  const scale = `new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a`;
  const zoomBy = async (label, delta, steps = 32) => {
    const from = await evaluate(scale);
    await measure(label, () => wheel(delta, steps), 'wheel');
    const to = await evaluate(scale);
    if ((from - to) * delta <= 0) throw new Error(`${label}: scale ${from} → ${to}`);
    results.at(-1).scale = `${from.toFixed(2)} → ${to.toFixed(2)}`;
  };
  await zoomBy('Zoom out', 32);
  await zoomBy('Zoom in', -32);
  await waitFor(`!document.querySelector('[data-compact-canvas], [data-viewport-preview]')`);
  if ((await evaluate(scale)) < 2.45) {
    await zoomBy('Zoom into detail', -20, 20);
    await zoomBy('Zoom back', 20, 20);
  }
  const detailView = await evaluate(transform);
  await measureDrag('Pan in detail', 75, 265, 250, 140);
  if ((await evaluate(transform)) === detailView) throw new Error('Detail pan failed.');
  await waitFor(`!document.querySelector('[data-viewport-preview]') && ${target}`);
  if (snow) {
    await waitFor(`(() => {
      const layer = document.querySelector('[data-new-year-backdrop]');
      if (!layer || getComputedStyle(layer).visibility === 'hidden') return false;
      const moving = layer.getAnimations().some(animation => animation.playState === 'running');
      return moving !== matchMedia('(prefers-reduced-motion: reduce)').matches;
    })()`);
  }
  console.log(
    `Firefox · ${size} nodes · ${dense ? 'cross-linked' : 'grid'} · snow ${snow ? 'on' : 'off'} · labels ${hideLabels ? 'hidden' : 'shown'} · frame intervals`
  );
  console.table(results);
} finally {
  try {
    if (userContext) await command('browser.removeUserContext', { userContext });
    await command('session.end');
  } finally {
    close();
  }
}
