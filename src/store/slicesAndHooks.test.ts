import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initRuntimeState } from '../engine/simulator';
import { validateMachine } from '../engine/validator';
import {
  handleDebuggerKeyboardShortcut,
  useKeyboardShortcuts,
} from '../hooks/useKeyboardShortcuts';
import type { ProjectSession } from '../types/turing';
import { INITIAL_PROJECTS } from './demoProjects';
import { EXAMPLE_PROJECTS } from './exampleProjects';
import { DEFAULT_COSMETIC_SETTINGS } from './slices/uiSlice';
import { getRuntimeStats } from './slices/runtimeSlice';
import { useActiveProject, useTuringStore } from './useTuringStore';

function resetStoreToFresh(activeIndex = 0) {
  const projects: ProjectSession[] = JSON.parse(JSON.stringify(INITIAL_PROJECTS));
  const active = projects[activeIndex] ?? projects[0];
  useTuringStore.setState({
    projects,
    activeProjectId: active.id,
    runtime: initRuntimeState(active),
    ...DEFAULT_COSMETIC_SETTINGS,
    activeTab: 'check',
    isInspectorOpen: false,
    tapeError: null,
    selectedNodeId: null,
    selectedEdgeId: null,
    isSessionDrawerOpen: false,
    isAlphabetModalOpen: false,
    isSubMachineModalOpen: false,
    isExportModalOpen: false,
    isSettingsModalOpen: false,
    isRuleModalOpen: false,
    ruleModalData: null,
    confirmModal: null,
    executionSpeedMs: 250,
    isRunning: false,
    isFastRunning: false,
    keyboardShortcutsEnabled: true,
    portError: null,
    editorUndoStack: [],
    editorRedoStack: [],
  });
}

describe('projectSlice, uiSlice & useTuringStore persist merge', () => {
  beforeEach(() => {
    resetStoreToFresh(0);
  });

  it('creates, duplicates, renames, updates description, switches, imports, and guards last project deletion', () => {
    const initialCount = useTuringStore.getState().projects.length;
    useTuringStore.getState().createProject('Custom VTM');
    expect(useTuringStore.getState().projects).toHaveLength(initialCount + 1);
    const created = useTuringStore.getState().getActiveProject();
    expect(created.name).toBe('Custom VTM');
    expect(created.mode).toBe('4-tuple');
    expect(created.subMode).toBe('operational');
    expect(created.nodes.map((n) => n.id)).toEqual(['op_start', 'op_finish']);

    useTuringStore.getState().duplicateProject(created.id);
    const copy = useTuringStore.getState().getActiveProject();
    expect(copy.name).toBe('Custom VTM (Копия)');

    useTuringStore.getState().renameProject(copy.id, 'Renamed Copy');
    useTuringStore.getState().updateProjectDescription(copy.id, 'Updated description');
    expect(useTuringStore.getState().getActiveProject().name).toBe('Renamed Copy');
    expect(useTuringStore.getState().getActiveProject().description).toBe('Updated description');

    useTuringStore.getState().switchProject(INITIAL_PROJECTS[0].id);
    expect(useTuringStore.getState().activeProjectId).toBe(INITIAL_PROJECTS[0].id);

    useTuringStore.getState().deleteProject(copy.id);
    expect(useTuringStore.getState().projects.some((p) => p.id === copy.id)).toBe(false);

    // Import adds new project and switches activeProjectId
    useTuringStore.getState().importProject({
      ...created,
      id: 'ext_id',
      name: 'Imported Machine',
    });
    expect(useTuringStore.getState().getActiveProject().name).toBe('Imported Machine');

    // Never deletes the very last project
    while (useTuringStore.getState().projects.length > 1) {
      const idToDelete = useTuringStore.getState().projects[0].id;
      useTuringStore.getState().deleteProject(idToDelete);
    }
    expect(useTuringStore.getState().projects).toHaveLength(1);
    useTuringStore.getState().deleteProject(useTuringStore.getState().projects[0].id);
    expect(useTuringStore.getState().projects).toHaveLength(1);
  });

  it('addVTMCode creates a new operational project and ignores invalid shorthand syntax', () => {
    // Prepare active project with operational alphabet ['0', '1']
    useTuringStore.getState().createProject('Host VTM');
    expect(useTuringStore.getState().addVTMCode('???bad', 'Invalid')).toBe(false);
    expect(useTuringStore.getState().addVTMCode('r 1', 'FromCode')).toBe(true);
    const active = useTuringStore.getState().getActiveProject();
    expect(active.name).toBe('FromCode');
    expect(active.subMode).toBe('operational');
    expect(active.nodes).toHaveLength(2);
  });

  it('uiSlice manages modals, theme, inspector, cosmetic settings, and useActiveProject hook', () => {
    const s = useTuringStore.getState();
    s.setTheme('light');
    expect(useTuringStore.getState().theme).toBe('light');
    s.toggleTheme();
    expect(useTuringStore.getState().theme).toBe('dark');

    s.setActiveTab('tests');
    s.setInspectorOpen(true);
    s.setAlphabetModalOpen(true);
    s.setSubMachineModalOpen(true);
    s.setExportModalOpen(true);
    s.setSettingsModalOpen(true);
    s.setSessionDrawerOpen(true);
    s.setTapeError('Bad cell');
    s.toggleKeyboardShortcuts();
    s.toggleHideEdgeRules();
    s.setShowMiniMap(false);
    s.setShowCanvasControls(false);
    s.setCanvasBackground('lines');
    s.setExecutionSpeedMs(100);

    const next = useTuringStore.getState();
    expect(next.activeTab).toBe('tests');
    expect(next.isInspectorOpen).toBe(true);
    expect(next.isAlphabetModalOpen).toBe(true);
    expect(next.isSubMachineModalOpen).toBe(true);
    expect(next.isExportModalOpen).toBe(true);
    expect(next.isSettingsModalOpen).toBe(true);
    expect(next.isSessionDrawerOpen).toBe(true);
    expect(next.keyboardShortcutsEnabled).toBe(false);
    expect(next.hideEdgeRules).toBe(true);
    expect(next.showMiniMap).toBe(false);
    expect(next.showCanvasControls).toBe(false);
    expect(next.canvasBackground).toBe('lines');
    expect(next.executionSpeedMs).toBe(100);

    s.resetCosmeticSettings();
    expect(useTuringStore.getState().canvasBackground).toBe(
      DEFAULT_COSMETIC_SETTINGS.canvasBackground
    );
    expect(useTuringStore.getState().showMiniMap).toBe(true);

    const { result } = renderHook(() => useActiveProject());
    expect(result.current.id).toBe(useTuringStore.getState().activeProjectId);
  });

  it('keeps saved operational projects and falls back to the bundled examples if empty', () => {
    const merge = useTuringStore.persist.getOptions().merge!;
    const current = useTuringStore.getState();

    const vtmProj = INITIAL_PROJECTS[0];
    const legacyFiveTuple = {
      ...vtmProj,
      id: 'fake-5-tuple',
      mode: '5-tuple',
      subMode: 'state-graph',
    } as unknown as ProjectSession;

    const mergedFiltered = merge(
      { projects: [legacyFiveTuple, vtmProj], activeProjectId: legacyFiveTuple.id },
      current
    );
    expect(mergedFiltered.projects.map((p) => p.id)).toEqual([vtmProj.id]);
    expect(mergedFiltered.activeProjectId).toBe(vtmProj.id);
    const oldSave = {
      ...vtmProj,
      edges: vtmProj.edges.map((edge) => ({
        ...edge,
        data: { ...edge.data, mode: '4-tuple', subMode: 'operational' },
      })),
    };
    const restored = merge({ projects: [oldSave] }, current).projects[0];
    expect(restored.edges).toEqual(vtmProj.edges);
    expect(oldSave.edges[0].data.subMode).toBe('operational');
    expect(merge({ projects: [restored] }, current).projects[0].edges).toEqual(vtmProj.edges);

    const mergedFallback = merge(
      { projects: [legacyFiveTuple], activeProjectId: legacyFiveTuple.id },
      current
    );
    expect(mergedFallback.projects).toEqual(EXAMPLE_PROJECTS);
    expect(merge(undefined, current).projects.map((p) => p.name)).toEqual([
      'Инкремент нормированный',
      'Копирование двоичного слова',
    ]);
    expect(merge({ language: 'en', projects: [vtmProj] }, current).language).toBe('en');

    const incrementProject = EXAMPLE_PROJECTS.find((p) => p.name === 'Инкремент нормированный')!;
    const copyProject = EXAMPLE_PROJECTS.find((p) => p.name === 'Копирование двоичного слова')!;
    const copyCall = incrementProject.nodes.find((node) => node.data.subMachineId);
    const importedCopy = incrementProject.subMachines.find((machine) => machine.code === 'K')!;
    expect(copyProject.subMachines).toEqual([]);
    expect(copyCall?.data.subMachineId).toBe(importedCopy.id);
    expect(importedCopy.sourceProjectId).toBe(copyProject.id);
    expect(importedCopy.sourceUpdatedAt).toBe(copyProject.updatedAt);
    const withPhantom = {
      ...vtmProj,
      subMachines: [
        {
          id: 'function_demo-project-5tuple-replace_mwv2vxwn',
          name: 'Замена # и $ на нули (5-tuple)',
          code: 'K',
          nodes: [],
          edges: [],
          rules4: [],
        },
      ],
    };
    expect(merge({ projects: [withPhantom] }, current).projects[0].subMachines).toEqual([]);
  });

  it('recovers valid projects without restoring malformed data or overwriting store actions', () => {
    const merge = useTuringStore.persist.getOptions().merge!;
    const current = useTuringStore.getState();
    const project = EXAMPLE_PROJECTS[1];
    const recovered = merge(
      {
        projects: [null, { ...project, id: 'broken', nodes: [null] }, project],
        activeProjectId: 'broken',
        getActiveProject: null,
        runtime: null,
        theme: 'invalid',
        showMiniMap: false,
      },
      current
    );
    expect(recovered.projects.map((p) => p.id)).toEqual([project.id]);
    expect(recovered.activeProjectId).toBe(project.id);
    expect(recovered.getActiveProject).toBe(current.getActiveProject);
    expect(recovered.runtime).toBe(current.runtime);
    expect(recovered.theme).toBe(current.theme);
    expect(recovered.showMiniMap).toBe(false);
    const recoveryKey = 'turing_diagrammer_storage_v1_recovery';
    expect(JSON.parse(localStorage.getItem(recoveryKey)!)).toMatchObject([{ id: 'broken' }]);
    localStorage.removeItem(recoveryKey);
  });

  it('refreshes the bundled normalized-increment submachine from its saved source project', () => {
    const merge = useTuringStore.persist.getOptions().merge!;
    const projects = structuredClone(EXAMPLE_PROJECTS);
    const source = projects.find((project) => project.id === 'project_vtm_1795522090410')!;
    const target = projects.find((project) => project.id === 'project_1796153682301')!;
    const imported = target.subMachines.find((machine) => machine.code === 'K')!;
    const callNode = target.nodes.find((node) => node.data.subMachineId === imported.id)!;
    source.updatedAt = Number.MAX_SAFE_INTEGER;

    const restored = merge({ projects, activeProjectId: target.id }, useTuringStore.getState());
    const refreshedTarget = restored.projects.find((project) => project.id === target.id)!;
    const refreshedImport = refreshedTarget.subMachines.find((machine) => machine.code === 'K')!;

    expect(refreshedTarget.nodes.find((node) => node.id === callNode.id)?.data.subMachineId).toBe(
      imported.id
    );
    expect(refreshedImport.id).toBe(imported.id);
    expect(refreshedImport.sourceProjectId).toBe(source.id);
    expect(refreshedImport.sourceUpdatedAt).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('addProjectFunction copies only reachable dependencies from the source project', () => {
    const source: ProjectSession = {
      ...INITIAL_PROJECTS[0],
      id: 'source-with-unused',
      name: 'Source',
      subMachines: [
        {
          id: 'unused_sub',
          name: 'Unused Phantom',
          code: 'Z',
          nodes: [],
          edges: [],
          rules4: [],
        },
      ],
    };
    useTuringStore.setState((state) => ({ projects: [...state.projects, source] }));
    expect(useTuringStore.getState().addProjectFunction(source.id, 'K', undefined, false)).toBe(
      true
    );
    expect(
      useTuringStore
        .getState()
        .getActiveProject()
        .subMachines.map((sm) => sm.name)
    ).toEqual(['Source']);
  });

  it('finds and updates a legacy imported function from its encoded source project', () => {
    useTuringStore.getState().addOperationNode('SHIFT_R', 'r');
    const sourceId = useTuringStore.getState().activeProjectId;
    useTuringStore.getState().createProject('Update host');
    const hostId = useTuringStore.getState().activeProjectId;
    expect(useTuringStore.getState().addProjectFunction(sourceId, 'M')).toBe(true);

    const imported = useTuringStore
      .getState()
      .getActiveProject()
      .subMachines.find((machine) => machine.code === 'M')!;
    const callNode = useTuringStore
      .getState()
      .getActiveProject()
      .nodes.find((node) => node.data.subMachineId === imported.id)!;
    // Simulate an import created before sourceProjectId/sourceUpdatedAt were stored.
    useTuringStore.getState().updateActiveProject((project) => ({
      ...project,
      subMachines: project.subMachines.map((machine) =>
        machine.id === imported.id
          ? { ...machine, sourceProjectId: undefined, sourceUpdatedAt: undefined }
          : machine
      ),
    }));

    useTuringStore.getState().switchProject(sourceId);
    useTuringStore.getState().addOperationNode('SHIFT_L', 'l');
    useTuringStore.getState().switchProject(hostId);
    useTuringStore.setState((state) => ({
      projects: state.projects.map((project) =>
        project.id === sourceId ? { ...project, updatedAt: Number.MAX_SAFE_INTEGER } : project
      ),
    }));
    expect(useTuringStore.getState().updateImportedSubMachine(imported.id)).toBe(true);

    const updatedProject = useTuringStore.getState().getActiveProject();
    const updatedMachine = updatedProject.subMachines.find(
      (machine) => machine.id === imported.id
    )!;
    expect(updatedProject.nodes.find((node) => node.id === callNode.id)?.data.subMachineId).toBe(
      imported.id
    );
    expect(updatedMachine.nodes.some((node) => node.data.opType === 'SHIFT_L')).toBe(true);
    expect(updatedMachine.sourceUpdatedAt).toBe(
      useTuringStore.getState().projects.find((project) => project.id === sourceId)!.updatedAt
    );
  });
});

describe('rulesSlice — alphabet presets, refactorSymbol & operational edge rule CRUD', () => {
  beforeEach(() => {
    resetStoreToFresh(0);
  });

  it('refactors symbol cleanly across alphabet, WRITE_SYM labels, rules, edges, initialTape, testCases & subMachines', () => {
    useTuringStore.getState().createProject('RefactorProj');
    useTuringStore.getState().setAlphabetSymbols(['a', 'b']);
    useTuringStore.getState().setBlankSymbol('λ');
    useTuringStore.getState().addOperationNode('WRITE_SYM', '[a]', 'a', { x: 260, y: 150 });
    const writeNode = useTuringStore
      .getState()
      .getActiveProject()
      .nodes.find((n) => n.data.label === '[a]')!;

    useTuringStore.getState().upsertOperationalEdgeRule({
      sourceNodeId: 'op_start',
      targetNodeId: writeNode.id,
      readSymbol: 'a',
      isWildcard: false,
      isComplement: false,
    });
    useTuringStore.getState().setTapeString('ab');
    useTuringStore.getState().saveTapeToInitialBuffer();
    useTuringStore.getState().addTestCase({
      name: 'tc_a',
      inputTape: 'aba',
      expectedTape: 'aab',
    });

    useTuringStore.getState().refactorSymbol('a', 'x');
    const p = useTuringStore.getState().getActiveProject();
    expect(p.alphabet.symbols).toEqual(['x', 'b']);
    expect(p.nodes.find((n) => n.id === writeNode.id)?.data.label).toBe('[x]');
    expect(p.nodes.find((n) => n.id === writeNode.id)?.data.symbolToWrite).toBe('x');
    expect(p.edges[0].data?.rules[0].readSymbol).toBe('x');
    expect(p.initialTape[0]).toBe('x');
    expect(p.testCases[0].inputTape).toBe('xbx');
    expect(p.testCases[0].expectedTape).toBe('xxb');

    const store = useTuringStore.getState();
    store.addTestCase({ name: 'added later', inputTape: 'xb' });
    store.undoEditor();
    expect(store.getActiveProject().testCases[1].inputTape).toBe('ab');
    expect(store.getActiveProject().initialTape[0]).toBe('a');
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      inputTape: 'aba',
      expectedTape: 'aab',
    });
    store.redoEditor();
    expect(store.getActiveProject().initialTape).toEqual(p.initialTape);
    expect(store.getActiveProject().testCases[0]).toEqual(p.testCases[0]);
    expect(store.getActiveProject().testCases[1].inputTape).toBe('xb');

    // Applying preset overwrites symbols & blankSymbol
    useTuringStore.getState().applyAlphabetPreset('unary');
    expect(useTuringStore.getState().getActiveProject().alphabet).toEqual({
      symbols: ['1', '*', 'x', '='],
      blankSymbol: '_',
    });
  });

  it('renames whole tape symbols and preserves an explicitly empty expected tape', () => {
    const store = useTuringStore.getState();
    store.createProject();
    store.setBlankSymbol('a0');
    store.addTestCase({ name: 'blank', inputTape: '0a00', expectedTape: '' });
    store.refactorSymbol('0', 'x');
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      inputTape: 'xa0x',
      expectedTape: '',
    });
  });

  it('targets parallel edges by ID and distinguishes a literal star from a wildcard', () => {
    const store = useTuringStore.getState();
    store.createProject();
    store.setAlphabetSymbols(['*', '1']);
    const endpoints = { sourceNodeId: 'op_start', targetNodeId: 'op_finish' };
    store.updateActiveProject((project) => ({
      ...project,
      edges: ['any', 'literal'].map((id) => ({
        id,
        source: 'op_start',
        target: 'op_finish',
        data: {
          rules: [
            { id: 'shared', readSymbol: '*', ...(id === 'literal' && { isWildcard: false }) },
          ],
        },
      })),
    }));
    expect(
      validateMachine(store.getActiveProject()).some((i) => i.id.startsWith('non_det_op_'))
    ).toBe(false);
    store.refactorSymbol('*', 'x');
    const conditions = () =>
      store.getActiveProject().edges.map((e) => e.data?.rules[0]?.readSymbol);
    expect(conditions()).toEqual(['*', 'x']);
    store.upsertOperationalEdgeRule({
      ...endpoints,
      edgeId: 'literal',
      ruleId: 'shared',
      readSymbol: '1',
      isWildcard: false,
      isComplement: false,
    });
    expect(conditions()).toEqual(['*', '1']);
    store.deleteEdgeRule('literal', 'shared');
    expect(conditions()).toEqual(['*', undefined]);
  });

  it('performs CRUD on VTM operational edge rules (including deleteEdgeRule & wildcard dedup)', () => {
    // Operational VTM edge rule upsert + wildcard dedup + deleteEdgeRule
    useTuringStore.getState().createProject('OpCRUD');
    useTuringStore.getState().upsertOperationalEdgeRule({
      sourceNodeId: 'op_start',
      targetNodeId: 'op_finish',
      readSymbol: '0',
      isWildcard: false,
      isComplement: false,
    });
    const edgeId = useTuringStore.getState().getActiveProject().edges[0].id;
    const ruleId = useTuringStore.getState().getActiveProject().edges[0].data!.rules[0].id;

    // Duplicate non-wildcard is rejected
    useTuringStore.getState().upsertOperationalEdgeRule({
      edgeId,
      sourceNodeId: 'op_start',
      targetNodeId: 'op_finish',
      readSymbol: '0',
      isWildcard: false,
      isComplement: false,
    });
    expect(useTuringStore.getState().getActiveProject().edges[0].data?.rules).toHaveLength(1);

    useTuringStore.getState().deleteEdgeRule(edgeId, ruleId);
    expect(useTuringStore.getState().getActiveProject().edges[0].data?.rules).toHaveLength(0);
  });

  it('updates blank writes and transitions in the project and its submachines in one undo step', () => {
    const store = useTuringStore.getState();
    store.createProject('Blank writes');
    store.setAlphabetSymbols(['0', 'x_']);
    store.addOperationNode('WRITE_SYM', '[_]', '_');
    const write = store.getActiveProject().nodes.find((node) => node.data.opType === 'WRITE_SYM')!;
    store.upsertOperationalEdgeRule({
      sourceNodeId: 'op_start',
      targetNodeId: write.id,
      readSymbol: '_',
      isWildcard: false,
      isComplement: false,
    });
    store.updateActiveProject((project) => ({
      ...project,
      subMachines: [{ id: 'nested', name: 'Nested', nodes: project.nodes, edges: project.edges }],
      initialTape: { 0: '_', 1: 'x_' },
    }));
    store.setTapeString('0_x_');
    store.addTestCase({ name: 'Blanks', inputTape: '0_x_', expectedTape: '_0' });

    store.setBlankSymbol('a0');
    const updated = store.getActiveProject();
    expect(updated.alphabet.blankSymbol).toBe('a0');
    for (const graph of [updated, updated.subMachines[0]]) {
      expect(graph.nodes.find((node) => node.id === write.id)?.data).toMatchObject({
        label: '[a0]',
        symbolToWrite: 'a0',
      });
      expect(graph.edges[0].data?.rules[0].readSymbol).toBe('a0');
    }
    expect(updated.initialTape).toEqual({ 0: 'a0', 1: 'x_' });
    expect(useTuringStore.getState().runtime.tape).toEqual({ 0: '0', 1: 'a0', 2: 'x_' });
    expect(updated.testCases[0]).toMatchObject({ inputTape: '0a0x_', expectedTape: 'a00' });
    expect(updated.rules4).toEqual(
      expect.arrayContaining([expect.objectContaining({ fromState: write.id, command: 'a0' })])
    );

    store.undoEditor();
    const restored = store.getActiveProject();
    expect(restored.alphabet.blankSymbol).toBe('_');
    expect(restored.nodes.find((node) => node.id === write.id)?.data.symbolToWrite).toBe('_');
  });
});

describe('graphSlice, runtimeSlice & useKeyboardShortcuts', () => {
  beforeEach(() => {
    resetStoreToFresh(0);
  });

  it('adds/updates/deletes nodes, copies/pastes, runs addProjectFunction with dependencies, reconnects, applies autoLayout & undo/redo', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_700_000_000_000);
      // Source project for addProjectFunction
      useTuringStore.getState().createProject('SourceFn');
      useTuringStore.getState().addOperationNode('SHIFT_R', 'r', undefined, { x: 250, y: 150 });
      const srcFnProjId = useTuringStore.getState().activeProjectId;

      vi.advanceTimersByTime(50);
      // Host project with distinct project ID
      useTuringStore.getState().createProject('HostFn');
      expect(useTuringStore.getState().addProjectFunction(srcFnProjId, 'M')).toBe(true);
      // Duplicate function code 'M' or reserved 'R' rejected
      expect(useTuringStore.getState().addProjectFunction(srcFnProjId, 'M')).toBe(false);
      expect(useTuringStore.getState().addProjectFunction(srcFnProjId, 'R')).toBe(false);

      const fnNode = useTuringStore
        .getState()
        .getActiveProject()
        .nodes.find((n) => n.data.label === 'M')!;
      expect(fnNode).toBeDefined();

      // Update label & select for copy/paste
      useTuringStore.getState().updateNodeData(fnNode.id, { label: 'M_edited' });
      useTuringStore.getState().setSelectedNodeId(fnNode.id);
      expect(useTuringStore.getState().copySelectedNodes()).toBe(true);
      expect(useTuringStore.getState().pasteSelectedNodes()).toBe(true);
      const pastedId = useTuringStore.getState().selectedNodeId!;
      expect(pastedId).not.toBe(fnNode.id);

      // onConnect opens RuleModal for valid connections, and sets portError for FINISH source
      useTuringStore.getState().onConnect({
        source: 'op_start',
        target: pastedId,
        sourceHandle: null,
        targetHandle: null,
      });
      expect(useTuringStore.getState().isRuleModalOpen).toBe(true);
      useTuringStore.getState().closeRuleModal();

      useTuringStore.getState().upsertOperationalEdgeRule({
        sourceNodeId: 'op_start',
        targetNodeId: pastedId,
        readSymbol: '*',
        isWildcard: true,
        isComplement: false,
      });
      expect(useTuringStore.getState().getActiveProject().edges).toHaveLength(1);
      const edgeId = useTuringStore.getState().getActiveProject().edges[0].id;
      useTuringStore.getState().updateEdgeLabelOffset(edgeId, { x: 12, y: -8 });
      expect(useTuringStore.getState().getActiveProject().edges[0].data?.labelOffset).toEqual({
        x: 12,
        y: -8,
      });

      // Cannot start connection from FINISH terminal node
      useTuringStore.getState().onConnect({
        source: 'op_finish',
        target: 'op_start',
        sourceHandle: null,
        targetHandle: null,
      });
      expect(useTuringStore.getState().portError).toBeTruthy();
      expect(useTuringStore.getState().getActiveProject().edges).toHaveLength(1);

      useTuringStore.getState().applyAutoLayout();
      const countBeforeClear = useTuringStore.getState().getActiveProject().nodes.length;
      useTuringStore.getState().clearCanvas();
      expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(0);
      useTuringStore.getState().undoEditor();
      expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(countBeforeClear);
      useTuringStore.getState().redoEditor();
      expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('runtimeSlice manipulates tape, fastRun, runtimeStats, and batch test cases', () => {
    vi.useFakeTimers();
    try {
      const demo = INITIAL_PROJECTS[0];
      useTuringStore.getState().switchProject(demo.id);

      useTuringStore.getState().setTapeString('101', -1);
      expect(useTuringStore.getState().runtime.tape[-1]).toBe('1');
      useTuringStore.getState().setHeadPosition(0);
      useTuringStore.getState().setTapeCell(0, '1');
      useTuringStore.getState().saveTapeToInitialBuffer();
      useTuringStore.getState().clearTape();
      expect(useTuringStore.getState().runtime.tape).toEqual({});
      useTuringStore.getState().resetTapeFromInitialBuffer();
      expect(useTuringStore.getState().runtime.tape[0]).toBe('1');

      const stats = getRuntimeStats(
        useTuringStore.getState().getActiveProject(),
        useTuringStore.getState().runtime
      );
      expect(stats.currentSymbol).toBe('1');

      // Run all / single test cases
      const tcCountBefore = useTuringStore.getState().getActiveProject().testCases.length;
      useTuringStore.getState().addTestCase({ name: 'NewTC', inputTape: '01' });
      const newTc = useTuringStore.getState().getActiveProject().testCases[tcCountBefore];
      useTuringStore.getState().updateTestCase(newTc.id, { name: 'EditedTC' });
      useTuringStore.getState().runSingleTestCase(newTc.id);
      useTuringStore.getState().runAllTestCases();
      expect(useTuringStore.getState().getActiveProject().testCases[tcCountBefore].name).toBe(
        'EditedTC'
      );
      useTuringStore.getState().deleteTestCase(newTc.id);
      expect(useTuringStore.getState().getActiveProject().testCases).toHaveLength(tcCountBefore);

      // fastRun executes asynchronously in batches
      useTuringStore.getState().fastRun();
      vi.runAllTimers();
      expect(useTuringStore.getState().isFastRunning).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('handleDebuggerKeyboardShortcut & useKeyboardShortcuts handle execution, undo/redo, copy/paste, delete & blockers', () => {
    // Prepare simple executable VTM operational machine
    useTuringStore.getState().createProject('ShortcutTest');
    useTuringStore.getState().upsertOperationalEdgeRule({
      sourceNodeId: 'op_start',
      targetNodeId: 'op_finish',
      readSymbol: '*',
      isWildcard: true,
      isComplement: false,
    });
    useTuringStore.getState().setTapeCell(0, '0');
    useTuringStore.getState().saveTapeToInitialBuffer();
    useTuringStore.getState().resetExecution();

    const makeKey = (init: KeyboardEventInit & { target?: EventTarget }) => {
      const ev = new KeyboardEvent('keydown', { cancelable: true, bubbles: true, ...init });
      Object.defineProperty(ev, 'target', { value: init.target ?? document.body });
      return ev;
    };

    // Typing outside the tape editor does not write to the tape.
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: '1', code: 'Digit1' }))).toBe(false);
    expect(useTuringStore.getState().runtime.tape[0]).toBe('0');

    // Leave Space and Shift+Space to the focused control or canvas.
    const space = makeKey({ key: ' ', code: 'Space', target: document.createElement('button') });
    expect(handleDebuggerKeyboardShortcut(space)).toBe(false);
    expect(space.defaultPrevented).toBe(false);
    const shiftedSpace = makeKey({ key: ' ', code: 'Space', shiftKey: true });
    expect(handleDebuggerKeyboardShortcut(shiftedSpace)).toBe(false);
    expect(useTuringStore.getState().runtime.stepCount).toBe(0);

    // Q/E step on the physical keys, including on the Russian layout.
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'у', code: 'KeyE' }))).toBe(true);
    expect(useTuringStore.getState().runtime.stepCount).toBe(1);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'й', code: 'KeyQ' }))).toBe(true);
    expect(useTuringStore.getState().runtime.stepCount).toBe(0);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'e', code: 'KeyE', ctrlKey: true }))).toBe(
      false
    );

    // Arrows move the tape head without stepping the machine.
    const { headPosition } = useTuringStore.getState().runtime;
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'ArrowRight', code: 'ArrowRight' }))).toBe(
      true
    );
    expect(useTuringStore.getState().runtime.headPosition).toBe(headPosition + 1);
    expect(useTuringStore.getState().runtime.stepCount).toBe(0);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'ArrowLeft', code: 'ArrowLeft' }))).toBe(
      true
    );
    expect(useTuringStore.getState().runtime.headPosition).toBe(headPosition);
    expect(useTuringStore.getState().runtime.stepCount).toBe(0);

    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'r', code: 'KeyR' }))).toBe(true);
    expect(useTuringStore.getState().isRunning).toBe(false);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'Enter', code: 'Enter' }))).toBe(true);
    expect(useTuringStore.getState().isRunning).toBe(true);
    const playbackSpace = makeKey({ key: ' ', code: 'Space' });
    expect(handleDebuggerKeyboardShortcut(playbackSpace)).toBe(false);
    expect(playbackSpace.defaultPrevented).toBe(false);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: '1', code: 'Digit1' }))).toBe(false);
    expect(useTuringStore.getState().runtime.tape[0]).toBe('0');
    useTuringStore.getState().setSelectedNodeId('op_start');
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'Delete', code: 'Delete' }))).toBe(false);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(2);
    expect(
      handleDebuggerKeyboardShortcut(makeKey({ key: 'Enter', code: 'Enter', repeat: true }))
    ).toBe(true);
    expect(useTuringStore.getState().isRunning).toBe(true);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'Enter', code: 'NumpadEnter' }))).toBe(
      true
    );
    expect(useTuringStore.getState().isRunning).toBe(false);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'Escape', code: 'Escape' }))).toBe(true);

    // Ctrl+C / Ctrl+V copies & pastes selected node; Delete deletes it
    useTuringStore.getState().setSelectedNodeId('op_start');
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'c', code: 'KeyC', ctrlKey: true }))).toBe(
      true
    );
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'v', code: 'KeyV', ctrlKey: true }))).toBe(
      true
    );
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(3);

    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'Delete', code: 'Delete' }))).toBe(true);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(2);

    // U undoes deletion and R redoes it, independent of keyboard layout.
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'г', code: 'KeyU' }))).toBe(true);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(3);
    expect(handleDebuggerKeyboardShortcut(makeKey({ key: 'к', code: 'KeyR' }))).toBe(true);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(2);

    // A dialog must not pass undo through to the diagram.
    useTuringStore.setState({ isAlphabetModalOpen: true });
    const undo = makeKey({ key: 'z', code: 'KeyZ', ctrlKey: true });
    expect(handleDebuggerKeyboardShortcut(undo)).toBe(false);
    expect(undo.defaultPrevented).toBe(false);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(2);
    useTuringStore.setState({ isAlphabetModalOpen: false });
    expect(handleDebuggerKeyboardShortcut(undo)).toBe(true);
    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(3);

    // Ignores events originating inside <input>
    const inputEl = document.createElement('input');
    expect(
      handleDebuggerKeyboardShortcut(makeKey({ key: ' ', code: 'Space', target: inputEl }))
    ).toBe(false);
    expect(
      handleDebuggerKeyboardShortcut(makeKey({ key: 'e', code: 'KeyE', target: inputEl }))
    ).toBe(false);
    expect(
      handleDebuggerKeyboardShortcut(makeKey({ key: 'Enter', code: 'Enter', target: inputEl }))
    ).toBe(false);
    expect(
      handleDebuggerKeyboardShortcut(makeKey({ key: 'u', code: 'KeyU', target: inputEl }))
    ).toBe(false);

    // Mounts window keydown listener cleanly
    const { unmount } = renderHook(() => useKeyboardShortcuts());
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight' }));
    });
    expect(useTuringStore.getState().runtime.headPosition).toBe(headPosition + 1);
    unmount();
  });
});
