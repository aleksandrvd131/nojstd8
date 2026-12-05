import { ProjectSession, TuringMode, FourTupleSubMode } from '../../types/turing';
import { initRuntimeState } from '../../engine/simulator';
import { compileVTMCode } from '../../engine/transpiler';
import { exportDiagramAsImage, ExportImageOptions } from '../../utils/exportImage';
import { EXAMPLE_PROJECTS } from '../exampleProjects';
import { ProjectSlice, SliceCreator } from '../types';

export const createProjectSlice: SliceCreator<ProjectSlice> = (set, get) => ({
  projects: EXAMPLE_PROJECTS,
  activeProjectId: EXAMPLE_PROJECTS[0].id,

  getActiveProject: () => {
    const { projects, activeProjectId } = get();
    return projects.find((p) => p.id === activeProjectId) || projects[0] || EXAMPLE_PROJECTS[0];
  },

  updateActiveProject: (updater) => {
    const { activeProjectId, projects } = get();
    const updatedProjects = projects.map((p) => {
      if (p.id === activeProjectId) {
        const updated = updater(p);
        return { ...updated, updatedAt: Date.now() };
      }
      return p;
    });
    set({ projects: updatedProjects });
  },

  switchProject: (id: string) => {
    const project = get().projects.find((p) => p.id === id);
    if (project) {
      set({
        activeProjectId: id,
        runtime: initRuntimeState(project),
        selectedNodeId: null,
        selectedEdgeId: null,
        isRunning: false,
        portError: null,
        editorUndoStack: [],
        editorRedoStack: [],
      });
    }
  },

  createProject: (mode: TuringMode = '4-tuple', subMode: FourTupleSubMode = 'operational', name?: string) => {
    const newId = `project_${Date.now()}`;
    const newProject: ProjectSession = {
      id: newId,
      name: name || 'Новая ВТМ-схема',
      description: 'Описание и условие задачи...',
      mode,
      subMode,
      alphabet: {
        symbols: ['0', '1'],
        blankSymbol: '_',
      },
      nodes:
        mode === '5-tuple' || subMode === 'state-graph'
          ? [
              {
                id: 'q0',
                type: 'stateNode',
                position: { x: 150, y: 150 },
                data: { label: 'q0', stateType: 'initial' },
              },
              {
                id: 'q_halt',
                type: 'stateNode',
                position: { x: 400, y: 150 },
                data: { label: 'q_halt', stateType: 'halt' },
              },
            ]
          : [
              {
                id: 'op_start',
                type: 'operationNode',
                position: { x: 150, y: 150 },
                data: { label: 'START', opType: 'START' },
              },
              {
                id: 'op_finish',
                type: 'operationNode',
                position: { x: 400, y: 150 },
                data: { label: 'FINISH', opType: 'FINISH' },
              },
            ],
      edges: [],
      rules5: [],
      rules4: [],
      subMachines: [],
      initialTape: {},
      initialHeadPosition: 0,
      testCases: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    set((state) => ({
      projects: [newProject, ...state.projects],
      activeProjectId: newId,
      runtime: initRuntimeState(newProject),
      isSessionDrawerOpen: false,
      selectedNodeId: null,
      selectedEdgeId: null,
      isRunning: false,
      portError: null,
      editorUndoStack: [],
      editorRedoStack: [],
    }));
  },

  duplicateProject: (id: string) => {
    const target = get().projects.find((p) => p.id === id);
    if (!target) return;
    const copyId = `project_copy_${Date.now()}`;
    const duplicated: ProjectSession = {
      ...structuredClone(target),
      id: copyId,
      name: `${target.name} (Копия)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    set((state) => ({
      projects: [duplicated, ...state.projects],
      activeProjectId: copyId,
      runtime: initRuntimeState(duplicated),
      selectedNodeId: null,
      selectedEdgeId: null,
      isRunning: false,
      portError: null,
      editorUndoStack: [],
      editorRedoStack: [],
    }));
  },

  renameProject: (id: string, name: string) => {
    set((state) => ({
      projects: state.projects.map((p) =>
        p.id === id ? { ...p, name, updatedAt: Date.now() } : p
      ),
    }));
  },

  updateProjectDescription: (id: string, description: string) => {
    set((state) => ({
      projects: state.projects.map((p) =>
        p.id === id ? { ...p, description, updatedAt: Date.now() } : p
      ),
    }));
  },

  deleteProject: (id: string) => {
    const { projects, activeProjectId } = get();
    if (projects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== id);
    const nextActiveId = activeProjectId === id ? remaining[0].id : activeProjectId;
    const nextActive = remaining.find((p) => p.id === nextActiveId) || remaining[0];
    set({
      projects: remaining,
      activeProjectId: nextActiveId,
      runtime: initRuntimeState(nextActive),
      selectedNodeId: null,
      selectedEdgeId: null,
      isRunning: false,
      portError: null,
      editorUndoStack: [],
      editorRedoStack: [],
    });
  },

  importProject: (project: ProjectSession) => {
    const newProject: ProjectSession = {
      ...project,
      id: `imported_${Date.now()}`,
      updatedAt: Date.now(),
    };
    set((state) => ({
      projects: [newProject, ...state.projects],
      activeProjectId: newProject.id,
      runtime: initRuntimeState(newProject),
      selectedNodeId: null,
      selectedEdgeId: null,
      isRunning: false,
      portError: null,
      editorUndoStack: [],
      editorRedoStack: [],
    }));
  },

  addVTMCode: (code, name, preview) => {
    const project = get().getActiveProject();
    const alphabet = project.alphabet;

    const result = compileVTMCode(code, alphabet, {
      name,
      functions: project.subMachines,
      preview,
    });

    if (result.errors.length > 0 || result.parsedOps.length === 0) {
      return false;
    }

    const newId = `project_vtm_${Date.now()}`;
    const newProject: ProjectSession = {
      id: newId,
      name: name?.trim() || result.projectName,
      description: `Операционная диаграмма ВТМ, сгенерированная из кода: "${code}"`,
      mode: '4-tuple',
      subMode: 'operational',
      alphabet: { ...alphabet, symbols: [...alphabet.symbols] },
      nodes: result.nodes,
      edges: result.edges,
      rules4: result.rules4,
      rules5: [],
      subMachines: project.subMachines.map((machine) => ({
        ...machine,
        nodes: machine.nodes.map((node) => ({ ...node, data: { ...node.data } })),
        edges: machine.edges.map((edge) => ({
          ...edge,
          data: {
            ...edge.data,
            mode: edge.data?.mode ?? '4-tuple',
            subMode: edge.data?.subMode ?? 'operational',
            rules: [...(edge.data?.rules ?? [])],
          },
        })),
      })),
      initialTape: {},
      initialHeadPosition: 0,
      testCases: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    set((state) => ({
      projects: [newProject, ...state.projects],
      activeProjectId: newId,
      runtime: initRuntimeState(newProject),
      isSessionDrawerOpen: false,
      selectedNodeId: null,
      selectedEdgeId: null,
      isRunning: false,
      portError: null,
      editorUndoStack: [],
      editorRedoStack: [],
    }));

    return true;
  },

  exportDiagramImage: async (options?: ExportImageOptions) => {
    const canvas = typeof document === 'undefined' ? null : document.querySelector('.react-flow[data-viewport-only]');
    try {
      const project = get().getActiveProject();
      const filename = options?.filename ?? `${project.name.replace(/\s+/g, '_')}_diagram`;
      if (canvas) {
        canvas.dispatchEvent(new CustomEvent('diagram-export-visibility', { bubbles: true, detail: true }));
        // Let React Flow measure the nodes mounted specifically for capture.
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        if (!canvas.isConnected || project.id !== get().activeProjectId) return null;
      }
      return await exportDiagramAsImage('.react-flow', {
        ...options,
        nodes: get().getActiveProject().nodes,
        filename,
      });
    } catch (err) {
      console.error('Failed to export diagram image:', err);
      return null;
    } finally {
      canvas?.dispatchEvent(new CustomEvent('diagram-export-visibility', { bubbles: true, detail: false }));
    }
  },
});
