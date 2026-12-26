import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProjectSession } from '../types/turing';
import { DEMO_PROJECT_3, INITIAL_PROJECTS } from './demoProjects';
import { initRuntimeState, runTestCase } from '../engine/simulator';
import type { TestRunOutput } from '../engine/testRunner.worker';
import { exportProjectToJSON, importProjectFromJSON } from '../engine/exporter';
import {
  createDeferredJSONStorage,
  hasStoragePersistError,
  safeStorage,
  subscribeStoragePersistError,
} from './storage';
import { useTuringStore } from './useTuringStore';
import { handleDebuggerKeyboardShortcut } from '../hooks/useKeyboardShortcuts';

function resetStore() {
  const freshProjects: ProjectSession[] = JSON.parse(JSON.stringify(INITIAL_PROJECTS));
  useTuringStore.setState({
    projects: freshProjects,
    activeProjectId: freshProjects[0].id,
    runtime: initRuntimeState(freshProjects[0]),
    isRunning: false,
    isInspectorOpen: false,
    activeTab: 'check',
    selectedNodeId: null,
    selectedEdgeId: null,
    editorUndoStack: [],
    editorRedoStack: [],
    keyboardShortcutsEnabled: true,
  });
}

describe('Editor Undo/Redo & Debounced Storage', () => {
  beforeEach(() => {
    resetStore();
  });

  it('records the pre-drag positions when the canvas commits a group move on release', () => {
    const store = useTuringStore.getState();
    const original = store.getActiveProject().nodes;
    const originalEdges = store.getActiveProject().edges;
    const moved = original.slice(0, 2);
    store.onNodesChange(
      moved.map((node) => ({
        type: 'position',
        id: node.id,
        position: { x: node.position.x + 200, y: node.position.y },
        dragging: false,
      })),
      true
    );
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(1);
    expect(store.getActiveProject().nodes[0].position.x).toBe(moved[0].position.x + 200);
    expect(store.getActiveProject().nodes[1].position.x).toBe(moved[1].position.x + 200);
    store.undoEditor();
    expect(store.getActiveProject().nodes).toEqual(original);
    expect(store.getActiveProject().edges).toBe(originalEdges);
    expect(store.getActiveProject().nodes[2]).toBe(original[2]);
    store.redoEditor();
    expect(store.getActiveProject().nodes[0].position.x).toBe(moved[0].position.x + 200);
    expect(store.getActiveProject().edges).toBe(originalEdges);
  });

  it('reuses compiled commands for port edits and restores the correct target across undo and redo', () => {
    const store = useTuringStore.getState();
    store.createProject('Ports');
    store.addOperationNode('SHIFT_R', 'r');
    store.upsertOperationalEdgeRule({
      sourceNodeId: 'op_start',
      targetNodeId: 'op_finish',
      readSymbol: '*',
      isWildcard: true,
      isComplement: false,
    });
    const initial = store.getActiveProject();
    const edge = initial.edges[0];
    const connection = {
      source: edge.source,
      target: edge.target,
      sourceHandle: 'top',
      targetHandle: 'bottom',
    };
    store.reconnectEdge(edge.id, connection);
    expect(store.getActiveProject().edges[0].sourceHandle).toBe('top');
    expect(store.getActiveProject().rules4).toBe(initial.rules4);
    const target = initial.nodes.find((node) => node.data.opType === 'SHIFT_R')!.id;
    store.reconnectEdge(edge.id, { ...connection, target });
    const exportedTarget = () =>
      importProjectFromJSON(exportProjectToJSON(store.getActiveProject())).rules4.find(
        (rule) => rule.fromState === 'op_start'
      )?.toState;
    expect(exportedTarget()).toBe(target);
    store.undoEditor();
    expect(exportedTarget()).toBe('op_finish');
    expect(store.getActiveProject().rules4).toBe(initial.rules4);
    store.undoEditor();
    expect(store.getActiveProject().edges[0].sourceHandle).toBeUndefined();
    store.redoEditor();
    expect(store.getActiveProject().edges[0].sourceHandle).toBe('top');
    store.redoEditor();
    expect(exportedTarget()).toBe(target);
  });

  it('keeps earlier submachine commands intact across a symbol rename and undo', () => {
    const store = useTuringStore.getState();
    store.createProject('Nested commands');
    store.setAlphabetSymbols([...DEMO_PROJECT_3.alphabet.symbols]);
    expect(store.addProjectFunction(DEMO_PROJECT_3.id, 'K')).toBe(true);
    const original = store.getActiveProject().subMachines[0];
    expect(original.rules4?.some((rule) => rule.command === '*')).toBe(true);
    store.refactorSymbol('*', 'X');
    const edited = store.getActiveProject().subMachines[0];
    expect(edited.rules4?.some((rule) => rule.command === 'X')).toBe(true);
    store.undoEditor();
    const restored = store.getActiveProject().subMachines[0];
    expect(restored.nodes).not.toBe(original.nodes);
    expect(restored.rules4).toBe(original.rules4);
    expect(restored.rules4?.some((rule) => rule.command === '*')).toBe(true);
    store.redoEditor();
    expect(store.getActiveProject().subMachines[0].rules4).toBe(edited.rules4);
  });

  it('inserts a wrapped 500-operation VTM fragment as one undoable edit', () => {
    const store = useTuringStore.getState();
    store.createProject('Large VTM');
    const original = store.getActiveProject();
    const code = Array(500).fill('r').join(' ');
    expect(store.insertVTMCode(code)).toBe(true);
    const inserted = store.getActiveProject();
    expect(inserted.nodes).toHaveLength(original.nodes.length + 500);
    expect(inserted.edges).toHaveLength(original.edges.length + 499);
    expect(inserted.rules4.length).toBeGreaterThan(0);
    const fragment = inserted.nodes.slice(original.nodes.length);
    expect(new Set(fragment.map((node) => node.position.y)).size).toBeGreaterThan(1);
    expect(
      inserted.edges
        .slice(original.edges.length)
        .every((edge, i) => edge.source === fragment[i].id && edge.target === fragment[i + 1].id)
    ).toBe(true);
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(1);
    store.undoEditor();
    expect(store.getActiveProject().nodes).toEqual(original.nodes);
    store.redoEditor();
    expect(store.getActiveProject()).toMatchObject({
      nodes: inserted.nodes,
      edges: inserted.edges,
      rules4: inserted.rules4,
    });
  });

  it('defers serialization as well as storage writes and flushes the latest value', () => {
    vi.useFakeTimers();
    const setItem = vi.fn();
    const storage = createDeferredJSONStorage<{ count: number }>(
      {
        getItem: () => null,
        setItem,
        removeItem: () => {},
      },
      250
    );
    const toJSON = vi.fn(() => ({ count: 2 }));
    const latest = { count: 2, toJSON };
    storage.setItem('project', { state: { count: 1 }, version: 0 });
    storage.setItem('project', { state: latest, version: 0 });
    expect(toJSON).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(storage.getItem('project')).toMatchObject({ state: { count: 2 } });
    storage.flush();
    expect(toJSON).toHaveBeenCalledTimes(1);
    expect(setItem).toHaveBeenCalledWith(
      'project',
      JSON.stringify({ state: { count: 2 }, version: 0 })
    );
    vi.useRealTimers();
  });

  it('does not write digits to the tape without explicit tape focus', () => {
    const store = useTuringStore.getState();
    store.setHeadPosition(4);
    store.setTapeCell(4, '0');
    const key = new KeyboardEvent('keydown', { key: '1', code: 'Digit1', cancelable: true });

    expect(handleDebuggerKeyboardShortcut(key)).toBe(false);
    expect(key.defaultPrevented).toBe(false);
    expect(useTuringStore.getState().runtime.tape[4]).toBe('0');
  });

  it('does not write to the tape when typing in an input', () => {
    const input = document.createElement('input');
    const key = new KeyboardEvent('keydown', { key: '1', code: 'Digit1', bubbles: true });
    input.dispatchEvent(key);

    expect(handleDebuggerKeyboardShortcut(key)).toBe(false);
    expect(useTuringStore.getState().runtime.tape).toEqual(
      initRuntimeState(useTuringStore.getState().getActiveProject()).tape
    );
  });

  it('copies selected nodes with only their internal edges and supports undo', () => {
    const project = useTuringStore.getState().getActiveProject();
    const edge = project.edges.find((e) => e.source !== e.target)!;
    const ids = [edge.source, edge.target];
    useTuringStore
      .getState()
      .onNodesChange(ids.map((id) => ({ id, type: 'select', selected: true })));
    expect(
      handleDebuggerKeyboardShortcut(new KeyboardEvent('keydown', { code: 'KeyC', ctrlKey: true }))
    ).toBe(true);
    expect(
      handleDebuggerKeyboardShortcut(new KeyboardEvent('keydown', { code: 'KeyV', ctrlKey: true }))
    ).toBe(true);
    const result = useTuringStore.getState().getActiveProject();
    const pasted = result.nodes.filter((n) => n.selected);
    expect(pasted).toHaveLength(2);
    const pastedIds = new Set(pasted.map((n) => n.id));
    const addedEdges = result.edges.filter((e) => !project.edges.some((old) => old.id === e.id));
    expect(addedEdges.length).toBeGreaterThan(0);
    expect(addedEdges.every((e) => pastedIds.has(e.source) && pastedIds.has(e.target))).toBe(true);
    const moved = pasted[0];
    useTuringStore
      .getState()
      .onNodesChange([
        { id: moved.id, type: 'position', position: moved.position, dragging: true },
      ]);
    useTuringStore.getState().onNodesChange([
      {
        id: moved.id,
        type: 'position',
        position: { x: moved.position.x + 50, y: moved.position.y },
        dragging: false,
      },
    ]);
    useTuringStore.getState().undoEditor();
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(project.nodes.length);
  });

  it('does not add or edit an operational condition to a duplicate', () => {
    const store = useTuringStore.getState();
    const edge = store.getActiveProject().edges.find((e) => (e.data?.rules.length ?? 0) > 0)!;
    const rule = edge.data!.rules[0];
    const before = edge.data!.rules.length;
    store.upsertOperationalEdgeRule({
      edgeId: edge.id,
      sourceNodeId: edge.source,
      targetNodeId: edge.target,
      readSymbol: rule.readSymbol,
      isWildcard: !!rule.isWildcard,
      isComplement: !!rule.isComplement,
    });
    expect(
      useTuringStore
        .getState()
        .getActiveProject()
        .edges.find((e) => e.id === edge.id)!.data!.rules
    ).toHaveLength(before);
  });

  it('absorbs other conditions only on the transition receiving a wildcard', () => {
    const store = useTuringStore.getState();
    const project = store.getActiveProject();
    const edge = project.edges[0];
    const other = project.edges[1];
    const otherRules = JSON.stringify(other.data?.rules);
    store.upsertOperationalEdgeRule({
      edgeId: edge.id,
      sourceNodeId: edge.source,
      targetNodeId: edge.target,
      readSymbol: '*',
      isWildcard: true,
      isComplement: false,
    });
    let updated = useTuringStore.getState().getActiveProject();
    expect(updated.edges.find((e) => e.id === edge.id)!.data!.rules).toMatchObject([
      { readSymbol: '*', isWildcard: true },
    ]);
    expect(JSON.stringify(updated.edges.find((e) => e.id === other.id)!.data?.rules)).toBe(
      otherRules
    );
    store.upsertOperationalEdgeRule({
      edgeId: edge.id,
      sourceNodeId: edge.source,
      targetNodeId: edge.target,
      readSymbol: '0',
      isWildcard: false,
      isComplement: false,
    });
    updated = useTuringStore.getState().getActiveProject();
    expect(updated.edges.find((e) => e.id === edge.id)!.data!.rules).toHaveLength(1);
  });

  it('starts custom input after the last token unless a head position is specified', () => {
    const project = useTuringStore.getState().getActiveProject();
    expect(initRuntimeState(project, '1010').headPosition).toBe(4);
    expect(initRuntimeState(project, '1010', 0).headPosition).toBe(0);
  });

  it('uses the saved input head setting for typed input and tests, with per-test overrides', () => {
    const store = useTuringStore.getState();
    store.createProject();
    expect(store.getActiveProject().inputHeadPosition).toBe('after-input');
    store.updateActiveProject((project) => ({
      ...project,
      alphabet: { ...project.alphabet, symbols: ['aa', 'b'] },
    }));

    store.addTestCase({ name: 'Input', inputTape: 'aab', status: 'idle' });
    for (const [position, expectedHead] of [
      ['before-input', -1],
      ['first-symbol', 0],
      ['last-symbol', 1],
      ['after-input', 2],
    ] as const) {
      store.setInputHeadPosition(position);
      store.setTapeString('aab');
      expect(useTuringStore.getState().runtime.headPosition).toBe(expectedHead);

      store.runAllTestCases();
      const [testCase] = store.getActiveProject().testCases;
      expect(testCase.lastActualHeadPos).toBe(expectedHead);
      store.loadTestCaseToTape(testCase);
      expect(useTuringStore.getState().runtime.headPosition).toBe(expectedHead);
    }

    store.setInputHeadPosition('before-input');
    store.setTapeString('');
    expect(useTuringStore.getState().runtime.headPosition).toBe(0);
    store.loadTestCaseToTape({ inputTape: 'aab', initialHeadPos: 7 });
    expect(useTuringStore.getState().runtime.headPosition).toBe(7);
    const restored = importProjectFromJSON(exportProjectToJSON(store.getActiveProject()));
    expect(restored.inputHeadPosition).toBe('before-input');
  });

  it('starts legacy tapes after the word but preserves an explicitly saved zero position', () => {
    const project = {
      ...useTuringStore.getState().getActiveProject(),
      initialTape: { 0: '1', 1: '0', 2: '1', 3: '1' },
      initialHeadPosition: 0,
    };
    expect(initRuntimeState(project).headPosition).toBe(4);
    expect(initRuntimeState({ ...project, initialHeadPositionExplicit: true }).headPosition).toBe(
      0
    );
  });

  it('marks previous test results stale after transition changes but not layout edits', () => {
    const store = useTuringStore.getState();
    store.runAllTestCases();
    const project = store.getActiveProject();
    expect(project.testCases[0].status).toBe('passed');

    const [node] = project.nodes;
    const [edge] = project.edges;
    store.onNodesChange([{ id: node.id, type: 'position', position: { x: 45, y: 80 } }]);
    store.updateEdgeLabelOffset(edge.id, { x: 15, y: 5 });
    store.updateNodeData(node.id, { label: 'New label' });
    expect(store.getActiveProject().testCases).toBe(project.testCases);

    store.onEdgesChange([{ type: 'remove', id: edge.id }]);
    const changed = store.getActiveProject();
    expect(changed.testCases[0]).toEqual({
      ...project.testCases[0],
      resultStale: true,
    });
    const restored = importProjectFromJSON(exportProjectToJSON(changed));
    expect(restored.testCases[0].resultStale).toBe(true);

    store.runSingleTestCase(project.testCases[0].id);
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      status: 'failed',
      resultStale: undefined,
    });
    expect(store.getActiveProject().testCases[1].resultStale).toBe(true);
    store.undoEditor();
    expect(store.getActiveProject().testCases[0].resultStale).toBe(true);
  });

  it('reports test worker progress and saves only completed, current runs', () => {
    const worker = {
      postMessage: vi.fn(),
      terminate: vi.fn(),
      onmessage: null as ((event: MessageEvent<TestRunOutput>) => void) | null,
    };
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          return worker;
        }
      }
    );

    const store = useTuringStore.getState();
    const project = store.getActiveProject();
    const run = () => useTuringStore.getState().testRun;
    try {
      store.runAllTestCases();
      expect(worker.postMessage).toHaveBeenCalledWith({ project, tests: project.testCases });
      worker.onmessage?.(new MessageEvent('message', { data: { type: 'progress', completed: 1 } }));
      expect(run()).toEqual({ completed: 1, total: project.testCases.length });
      store.cancelTestRun();
      expect(run()).toBeNull();
      expect(worker.terminate).toHaveBeenCalledTimes(1);
      expect(store.getActiveProject().testCases).toBe(project.testCases);

      store.runAllTestCases();
      const results = project.testCases.map((test) => runTestCase(project, test));
      worker.onmessage?.(new MessageEvent('message', { data: { type: 'done', results } }));
      expect(run()).toBeNull();
      expect(store.getActiveProject().testCases).toEqual(results);

      const currentProject = store.getActiveProject();
      const [selected, other] = currentProject.testCases;
      store.runTestCases([selected.id, selected.id]);
      expect(worker.postMessage).toHaveBeenLastCalledWith({
        project: currentProject,
        tests: [selected],
      });
      expect(run()).toEqual({ completed: 0, total: 1 });
      store.updateTestCase(other.id, { expectedTape: '0' });
      expect(run()).not.toBeNull();
      const otherEdited = store.getActiveProject().testCases[1];
      worker.onmessage?.(
        new MessageEvent('message', {
          data: { type: 'done', results: [runTestCase(currentProject, selected)] },
        })
      );
      expect(run()).toBeNull();
      expect(store.getActiveProject().testCases[1]).toBe(otherEdited);

      store.runAllTestCases();
      const [node] = project.nodes;
      store.onNodesChange([{ id: node.id, type: 'position', position: { x: 45, y: 80 } }]);
      expect(run()).not.toBeNull();
      store.onEdgesChange([{ type: 'remove', id: project.edges[0].id }]);
      expect(run()).toBeNull();
      expect(worker.onmessage).toBeNull();
      expect(store.getActiveProject().testCases[0].resultStale).toBe(true);
    } finally {
      store.cancelTestRun();
      vi.unstubAllGlobals();
    }
  });

  it('resets on Escape while the tape is focused, but not under a modal', () => {
    const strip = document.createElement('div');
    strip.dataset.tapeStrip = '';
    const key = () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        bubbles: true,
        cancelable: true,
      });
      strip.dispatchEvent(event);
      return event;
    };
    const store = useTuringStore.getState();
    store.switchProject(DEMO_PROJECT_3.id);
    store.setTapeString('1#', -1);
    const { tape, headPosition, currentNodeId } = useTuringStore.getState().runtime;
    store.fastRun();
    expect(useTuringStore.getState().runtime.tape).toEqual({ '-1': '1', 0: '#', 1: '1' });
    expect(handleDebuggerKeyboardShortcut(key())).toBe(true);
    expect(useTuringStore.getState().runtime).toMatchObject({
      headPosition,
      currentNodeId,
      stepCount: 0,
      status: 'idle',
    });
    expect(useTuringStore.getState().runtime.tape).toEqual(tape);
    useTuringStore.getState().setHeadPosition(42);
    useTuringStore.setState({ isExportModalOpen: true });
    expect(handleDebuggerKeyboardShortcut(key())).toBe(false);
    expect(useTuringStore.getState().runtime.headPosition).toBe(42);
    useTuringStore.setState({ isExportModalOpen: false });
  });

  it('auto-layout restores automatic edge ports and undoes layout and ports together', () => {
    const store = useTuringStore.getState();
    store.updateActiveProject((project) => ({
      ...project,
      edges: project.edges.map((edge, i) =>
        i === 0
          ? {
              ...edge,
              sourceHandle: 'right',
              targetHandle: 'left',
              data: { ...edge.data!, sourcePortMode: 'manual', targetPortMode: 'manual' },
            }
          : edge
      ),
    }));
    const before = useTuringStore.getState().getActiveProject();
    store.applyAutoLayout();
    const after = useTuringStore.getState().getActiveProject();
    expect(after.edges[0].data?.sourcePortMode).toBe('auto');
    expect(after.edges[0].data?.targetPortMode).toBe('auto');
    expect(after.edges[0].data?.rules).toEqual(before.edges[0].data?.rules);
    expect(after.edges[0].source).toBe(before.edges[0].source);
    expect(after.edges[0].target).toBe(before.edges[0].target);
    store.undoEditor();
    expect(useTuringStore.getState().getActiveProject().edges[0].data?.sourcePortMode).toBe(
      'manual'
    );
    expect(
      useTuringStore
        .getState()
        .getActiveProject()
        .nodes.map((node) => node.position)
    ).toEqual(before.nodes.map((node) => node.position));
  });

  it('undoes and redoes node addition, deletion, and rule mutations', () => {
    const store = useTuringStore.getState();
    const initialCount = store.getActiveProject().nodes.length;

    store.addOperationNode('SHIFT_R', 'r');
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(initialCount + 1);
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(1);

    store.upsertOperationalEdgeRule({
      sourceNodeId: 'vtm_start',
      targetNodeId: 'vtm_finish',
      readSymbol: '0',
      isWildcard: false,
      isComplement: false,
    });
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(2);

    // Undo rule addition
    useTuringStore.getState().undoEditor();
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(initialCount + 1);
    expect(useTuringStore.getState().editorRedoStack).toHaveLength(1);

    // Undo node addition
    useTuringStore.getState().undoEditor();
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(initialCount);
    expect(useTuringStore.getState().editorRedoStack).toHaveLength(2);

    // Redo node addition
    useTuringStore.getState().redoEditor();
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(initialCount + 1);
  });

  it('groups multi-frame node drag into a single undo step', () => {
    const store = useTuringStore.getState();
    const targetId = store.getActiveProject().nodes[0].id;
    const origPos = { ...store.getActiveProject().nodes[0].position };

    store.onNodesChange([
      {
        id: targetId,
        type: 'position',
        position: { x: origPos.x + 20, y: origPos.y + 10 },
        dragging: true,
      },
    ]);
    store.onNodesChange([
      {
        id: targetId,
        type: 'position',
        position: { x: origPos.x + 60, y: origPos.y + 30 },
        dragging: true,
      },
    ]);
    // Still dragging -> undo stack should not grow yet
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(0);

    // Drag finishes
    store.onNodesChange([
      {
        id: targetId,
        type: 'position',
        position: { x: origPos.x + 100, y: origPos.y + 50 },
        dragging: false,
      },
    ]);
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(1);

    useTuringStore.getState().undoEditor();
    const restoredPos = useTuringStore.getState().getActiveProject().nodes[0].position;
    expect(restoredPos.x).toBe(origPos.x);
    expect(restoredPos.y).toBe(origPos.y);
  });

  it('deletes a selected group and connected edges in one undo step', () => {
    const project = useTuringStore.getState().getActiveProject();
    const ids = project.nodes.slice(0, 2).map((node) => node.id);
    useTuringStore
      .getState()
      .onNodesChange(ids.map((id) => ({ id, type: 'select', selected: true })));
    const key = new KeyboardEvent('keydown', { key: 'Delete', code: 'Delete', cancelable: true });
    expect(handleDebuggerKeyboardShortcut(key)).toBe(true);
    const result = useTuringStore.getState().getActiveProject();
    expect(result.nodes.some((node) => ids.includes(node.id))).toBe(false);
    expect(
      result.edges.some((edge) => ids.includes(edge.source) || ids.includes(edge.target))
    ).toBe(false);
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(1);
    useTuringStore.getState().undoEditor();
    expect(useTuringStore.getState().getActiveProject().edges).toHaveLength(project.edges.length);
  });

  it('clears the canvas while preserving the project and restores it with undo', () => {
    const before = useTuringStore.getState().getActiveProject();
    useTuringStore.getState().clearCanvas();
    const cleared = useTuringStore.getState().getActiveProject();
    expect(cleared.id).toBe(before.id);
    expect(cleared.nodes).toEqual([]);
    expect(cleared.edges).toEqual([]);
    expect(cleared.rules4).toEqual([]);
    expect(cleared.alphabet).toEqual(before.alphabet);
    expect(cleared.testCases).toEqual(before.testCases);
    useTuringStore.getState().undoEditor();
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(before.nodes.length);
  });

  it('handles Ctrl+Z and Ctrl+Shift+Z keyboard shortcuts for editor history', () => {
    const store = useTuringStore.getState();
    const initialCount = store.getActiveProject().nodes.length;
    store.addOperationNode('SHIFT_R', 'r');
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(initialCount + 1);

    const undoEvent = new KeyboardEvent('keydown', { code: 'KeyZ', ctrlKey: true });
    expect(handleDebuggerKeyboardShortcut(undoEvent)).toBe(true);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(initialCount);

    const redoEvent = new KeyboardEvent('keydown', { code: 'KeyZ', ctrlKey: true, shiftKey: true });
    expect(handleDebuggerKeyboardShortcut(redoEvent)).toBe(true);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(initialCount + 1);
  });

  it('clears editor undo/redo history when switching projects', () => {
    useTuringStore.getState().createProject('Вторая VTM');
    const secondId = useTuringStore.getState().activeProjectId;
    useTuringStore.getState().addOperationNode('SHIFT_L', 'l');
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(1);

    useTuringStore.getState().switchProject(DEMO_PROJECT_3.id);
    expect(useTuringStore.getState().activeProjectId).toBe(DEMO_PROJECT_3.id);
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(0);
    expect(useTuringStore.getState().editorRedoStack).toHaveLength(0);
    expect(secondId).not.toBe(DEMO_PROJECT_3.id);
  });

  it('returns null without throwing when stored JSON is corrupted', () => {
    const backing = new Map<string, string>([['k1', '{invalid json']]);
    const storage = createDeferredJSONStorage(
      {
        getItem: (k) => backing.get(k) ?? null,
        setItem: (k, v) => {
          backing.set(k, v);
        },
        removeItem: (k) => {
          backing.delete(k);
        },
      },
      100
    );

    expect(storage.getItem('k1')).toBeNull();
  });

  it('persists edge labelOffset across rule updates', () => {
    const store = useTuringStore.getState();
    const edge = store.getActiveProject().edges.find((e) => e.id === 'e_vtm_1')!;
    store.updateEdgeLabelOffset(edge.id, { x: 42, y: -18 });

    store.upsertOperationalEdgeRule({
      edgeId: edge.id,
      sourceNodeId: edge.source,
      targetNodeId: edge.target,
      readSymbol: '0',
      isWildcard: false,
      isComplement: false,
    });

    const updatedEdge = useTuringStore
      .getState()
      .getActiveProject()
      .edges.find((e) => e.id === 'e_vtm_1');
    expect(updatedEdge?.data?.labelOffset).toEqual({ x: 42, y: -18 });
  });

  it('deletes the selected node on Delete key and supports Undo, while respecting open modals', () => {
    const store = useTuringStore.getState();
    store.addOperationNode('SHIFT_R', 'r_temp');
    const targetNode = useTuringStore
      .getState()
      .getActiveProject()
      .nodes.find((n) => n.data.label === 'r_temp');
    expect(targetNode).toBeDefined();

    store.setSelectedNodeId(targetNode!.id);

    // Should ignore Delete when a modal is open
    useTuringStore.setState({ isRuleModalOpen: true });
    expect(handleDebuggerKeyboardShortcut(new KeyboardEvent('keydown', { code: 'Delete' }))).toBe(
      false
    );
    expect(
      useTuringStore
        .getState()
        .getActiveProject()
        .nodes.some((n) => n.id === targetNode!.id)
    ).toBe(true);

    // Close modal and press Delete
    useTuringStore.setState({ isRuleModalOpen: false });
    expect(handleDebuggerKeyboardShortcut(new KeyboardEvent('keydown', { code: 'Delete' }))).toBe(
      true
    );

    expect(
      useTuringStore
        .getState()
        .getActiveProject()
        .nodes.some((n) => n.id === targetNode!.id)
    ).toBe(false);
    expect(useTuringStore.getState().selectedNodeId).toBeNull();

    // Ctrl+Z restores the deleted node
    expect(
      handleDebuggerKeyboardShortcut(new KeyboardEvent('keydown', { code: 'KeyZ', ctrlKey: true }))
    ).toBe(true);
    expect(
      useTuringStore
        .getState()
        .getActiveProject()
        .nodes.some((n) => n.id === targetNode!.id)
    ).toBe(true);
  });

  it('closes the Check/Tests dropdown on Escape without resetting runtime execution', () => {
    const store = useTuringStore.getState();
    store.stepForward();
    expect(useTuringStore.getState().runtime.stepCount).toBe(1);

    useTuringStore.setState({ isInspectorOpen: true });
    const esc = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', cancelable: true });
    expect(handleDebuggerKeyboardShortcut(esc)).toBe(true);
    expect(useTuringStore.getState().isInspectorOpen).toBe(false);
    expect(useTuringStore.getState().runtime.stepCount).toBe(1);
  });

  it('deletes a selected edge on Delete even when Check/Tests dropdown is open unless focus is inside the dropdown', () => {
    const store = useTuringStore.getState();
    const edge = store.getActiveProject().edges[0];
    const edgesBefore = store.getActiveProject().edges.length;

    useTuringStore.setState({ isInspectorOpen: true, selectedEdgeId: edge.id });

    // Focus inside the dropdown -> Delete must not delete graph elements
    const dropdown = document.createElement('div');
    dropdown.setAttribute('data-inspector-dropdown', '');
    const innerBtn = document.createElement('button');
    dropdown.appendChild(innerBtn);
    document.body.appendChild(dropdown);
    try {
      const blockedDel = new KeyboardEvent('keydown', {
        key: 'Delete',
        code: 'Delete',
        bubbles: true,
      });
      innerBtn.dispatchEvent(blockedDel);
      expect(handleDebuggerKeyboardShortcut(blockedDel)).toBe(false);
      expect(useTuringStore.getState().getActiveProject().edges).toHaveLength(edgesBefore);
    } finally {
      dropdown.remove();
    }

    // Focus on canvas/body while Check is open -> Delete deletes the selected edge
    const del = new KeyboardEvent('keydown', { key: 'Delete', code: 'Delete', cancelable: true });
    expect(handleDebuggerKeyboardShortcut(del)).toBe(true);
    expect(useTuringStore.getState().getActiveProject().edges).toHaveLength(edgesBefore - 1);
    expect(useTuringStore.getState().selectedEdgeId).toBeNull();
  });

  it('tracks localStorage write errors and clears the flag on subsequent success', () => {
    const spy = vi
      .spyOn(Object.getPrototypeOf(window.localStorage), 'setItem')
      .mockImplementationOnce(() => {
        throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      });
    const events: boolean[] = [];
    const unsub = subscribeStoragePersistError((failed) => events.push(failed));
    try {
      safeStorage.setItem('quota_test_key', 'val');
      expect(hasStoragePersistError()).toBe(true);
      expect(safeStorage.getItem('quota_test_key')).toBe('val');
      safeStorage.setItem('other_key', 'saved');
      expect(hasStoragePersistError()).toBe(true);
      safeStorage.setItem('quota_test_key', 'val2');
      expect(hasStoragePersistError()).toBe(false);
      expect(events).toEqual([true, false]);
    } finally {
      unsub();
      spy.mockRestore();
      safeStorage.removeItem('quota_test_key');
      safeStorage.removeItem('other_key');
    }
  });
});
