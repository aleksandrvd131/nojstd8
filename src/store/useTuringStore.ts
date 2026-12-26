import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ProjectSession } from '../types/turing';
import { hasCompatibleProjectFormat, parseProject } from '../engine/exporter';
import { EXAMPLE_PROJECTS, refreshBundledNormalizedIncrement } from './exampleProjects';
import { deferredProjectStorage, safeStorage } from './storage';
import { TuringStoreState } from './types';
import { createUiSlice } from './slices/uiSlice';
import { createProjectSlice } from './slices/projectSlice';
import { createGraphSlice } from './slices/graphSlice';
import { createRulesSlice, ALPHABET_PRESETS } from './slices/rulesSlice';
import { createRuntimeSlice, getRuntimeStats, isPlaybackActive } from './slices/runtimeSlice';

export { ALPHABET_PRESETS, safeStorage, getRuntimeStats, isPlaybackActive };
export type { TuringStoreState } from './types';

const STORAGE_KEY = 'turing_diagrammer_storage_v1';

// Unreferenced phantom submachines shipped in early example JSON files.
const LEGACY_PHANTOM_SUBMACHINE_IDS = new Set([
  'function_demo-project-5tuple-replace_mwv2vxwn',
  'function_project_vtm_1795522053504_mwvyaujr',
  'function_project_vtm_1795522090410_mx53j88c_dependency_0',
  'function_project_vtm_1795522090410_mx53j88c_dependency_1',
]);

function stripLegacyPhantomSubMachines(project: ProjectSession): ProjectSession {
  if (!Array.isArray(project.subMachines) || project.subMachines.length === 0) return project;
  const referenced = new Set(
    [...project.nodes, ...project.subMachines.flatMap((sm) => sm.nodes)]
      .map((node) => node.data?.subMachineId)
      .filter((id): id is string => typeof id === 'string')
  );
  const cleaned = project.subMachines.filter(
    (sm) => !LEGACY_PHANTOM_SUBMACHINE_IDS.has(sm.id) || referenced.has(sm.id)
  );
  return cleaned.length === project.subMachines.length
    ? project
    : { ...project, subMachines: cleaned };
}

export const useTuringStore = create<TuringStoreState>()(
  persist(
    (set, get, store) => ({
      ...createUiSlice(set, get, store),
      ...createProjectSlice(set, get, store),
      ...createGraphSlice(set, get, store),
      ...createRulesSlice(set, get, store),
      ...createRuntimeSlice(set, get, store),
    }),
    {
      name: STORAGE_KEY,
      storage: deferredProjectStorage,
      partialize: (state) => ({
        projects: state.projects,
        activeProjectId: state.activeProjectId,
        theme: state.theme,
        language: state.language,
        executionSpeedMs: state.executionSpeedMs,
        keyboardShortcutsEnabled: state.keyboardShortcutsEnabled,
        hideEdgeRules: state.hideEdgeRules,
        hideNodeDescriptions: state.hideNodeDescriptions,
        showMiniMap: state.showMiniMap,
        showCanvasControls: state.showCanvasControls,
        canvasBackground: state.canvasBackground,
        newYearAppearance: state.newYearAppearance,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<TuringStoreState>;
        const rawProjects = Array.isArray(persisted.projects) ? persisted.projects : [];
        const vtmProjects: ProjectSession[] = [];
        const rejected: unknown[] = [];
        for (const project of rawProjects) {
          if (!hasCompatibleProjectFormat(project)) continue;
          try {
            vtmProjects.push(stripLegacyPhantomSubMachines(parseProject(project)));
          } catch {
            rejected.push(project);
          }
        }
        // Keep a recovery copy before autosave replaces the old project list.
        if (rejected.length) {
          safeStorage.setItem(`${STORAGE_KEY}_recovery`, JSON.stringify(rejected));
        }
        const projects = refreshBundledNormalizedIncrement(
          vtmProjects.length > 0 ? vtmProjects : EXAMPLE_PROJECTS
        );
        const activeProjectId = projects.some((p) => p.id === persisted.activeProjectId)
          ? (persisted.activeProjectId as string)
          : projects[0].id;
        return {
          ...currentState,
          theme:
            persisted.theme === 'light' || persisted.theme === 'dark'
              ? persisted.theme
              : currentState.theme,
          canvasBackground:
            persisted.canvasBackground === 'none' ||
            persisted.canvasBackground === 'lines' ||
            persisted.canvasBackground === 'dots'
              ? persisted.canvasBackground
              : currentState.canvasBackground,
          executionSpeedMs:
            typeof persisted.executionSpeedMs === 'number' &&
            Number.isFinite(persisted.executionSpeedMs) &&
            persisted.executionSpeedMs >= 0
              ? persisted.executionSpeedMs
              : currentState.executionSpeedMs,
          ...Object.fromEntries(
            (
              [
                'keyboardShortcutsEnabled',
                'hideEdgeRules',
                'hideNodeDescriptions',
                'showMiniMap',
                'showCanvasControls',
                'newYearAppearance',
              ] as const
            )
              .filter((key) => typeof persisted[key] === 'boolean')
              .map((key) => [key, persisted[key]])
          ),
          language: persisted.language === 'en' ? 'en' : 'ru',
          projects,
          activeProjectId,
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.resetTapeFromInitialBuffer();
      },
    }
  )
);

export const useActiveProject = (): ProjectSession => {
  return useTuringStore((s) => {
    return (
      s.projects.find((p) => p.id === s.activeProjectId) || s.projects[0] || EXAMPLE_PROJECTS[0]
    );
  });
};
