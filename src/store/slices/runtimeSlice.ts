import { ProjectSession, RuntimeStats, TestCase, OperationNodeData } from '../../types/turing';
import {
  RuntimeState,
  initRuntimeState,
  stepMachine,
  stepBackMachine,
  tokenizeTapeInput,
  finishAtStepLimit,
  getInputHeadOffset,
  initTestRuntimeState,
  pauseAtBreakpoint,
} from '../../engine/simulator';
import { EXAMPLE_PROJECTS } from '../exampleProjects';
import { RuntimeSlice, SliceCreator, TuringStoreState } from '../types';
import { createTestRunSlice } from './testRunSlice';

let fastRunGeneration = 0;

export function isPlaybackActive(
  state: Pick<TuringStoreState, 'isRunning' | 'isFastRunning'>
): boolean {
  return state.isRunning || state.isFastRunning;
}

export function getRuntimeStats(project: ProjectSession, runtime: RuntimeState): RuntimeStats {
  const blank = project.alphabet.blankSymbol;
  let minTapeIndex = runtime.headPosition;
  let maxTapeIndex = runtime.headPosition;
  let nonBlankCellsCount = 0;
  for (const [key, symbol] of Object.entries(runtime.tape)) {
    const position = Number(key);
    if (!Number.isSafeInteger(position)) continue;
    minTapeIndex = Math.min(minTapeIndex, position);
    maxTapeIndex = Math.max(maxTapeIndex, position);
    if (symbol !== undefined && symbol !== blank) nonBlankCellsCount++;
  }

  const topFrame = runtime.callStack[runtime.callStack.length - 1];
  const activeSubMachine = project.subMachines?.find((m) => m.id === topFrame?.subMachineId);
  let currentNode = (activeSubMachine?.nodes ?? project.nodes).find(
    (n) => n.id === runtime.currentNodeId
  );
  if (!currentNode && activeSubMachine) {
    currentNode = project.nodes.find((n) => n.id === runtime.currentNodeId);
  }
  if (!currentNode && project.subMachines) {
    for (const sm of project.subMachines) {
      const found = sm.nodes.find((n) => n.id === runtime.currentNodeId);
      if (found) {
        currentNode = found;
        break;
      }
    }
  }
  const currentNodeLabel = currentNode?.data?.label ?? runtime.currentNodeId;
  const currentNodeData = currentNode?.data as Partial<OperationNodeData> | undefined;
  const currentNodeType = currentNodeData?.opType;
  const currentSymbol = runtime.tape[runtime.headPosition] ?? blank;

  return {
    stepCount: runtime.stepCount,
    headPosition: runtime.headPosition,
    minTapeIndex,
    maxTapeIndex,
    tapeSpan: Math.max(1, maxTapeIndex - minTapeIndex + 1),
    nonBlankCellsCount,
    currentNodeId: runtime.currentNodeId,
    currentNodeLabel,
    currentNodeType,
    status: runtime.status,
    statusMessage: runtime.statusMessage,
    visitedPositionsCount: runtime.visitedPositions.length,
    callStackDepth: runtime.callStack.length,
    currentSymbol,
  };
}

export const createRuntimeSlice: SliceCreator<RuntimeSlice> = (set, get, store) => ({
  ...createTestRunSlice(set, get, store),
  runtime: initRuntimeState(EXAMPLE_PROJECTS[0]),
  isFastRunning: false,

  setTapeCell: (pos: number, sym: string) => {
    if (isPlaybackActive(get())) return;
    set((state) => ({
      runtime: {
        ...state.runtime,
        tape: { ...state.runtime.tape, [pos]: sym },
        recentConfigs: undefined,
      },
      tapeError: null,
    }));
  },

  setTapeString: (word: string, startPos = 0) => {
    if (isPlaybackActive(get())) return;
    const active = get().getActiveProject();
    const tokens = tokenizeTapeInput(word, active.alphabet);
    const newTape: Record<number, string> = {};
    for (let i = 0; i < tokens.length; i++) {
      newTape[startPos + i] = tokens[i];
    }
    const headPosition = startPos + getInputHeadOffset(tokens.length, active.inputHeadPosition);
    const baseRuntime = initRuntimeState(active);
    set({
      runtime: {
        ...baseRuntime,
        tape: newTape,
        headPosition,
        visitedPositions: [headPosition],
        recentConfigs: undefined,
      },
      isRunning: false,
      tapeError: null,
    });
  },

  setInputHeadPosition: (inputHeadPosition) => {
    if (isPlaybackActive(get()) || get().getActiveProject().inputHeadPosition === inputHeadPosition)
      return;
    get().updateActiveProject((project) => ({
      ...project,
      inputHeadPosition,
    }));
  },

  loadTestCaseToTape: (testCase) => {
    if (isPlaybackActive(get())) return;
    const project = get().getActiveProject();
    set({
      runtime: initTestRuntimeState(project, testCase),
      tapeError: null,
    });
  },

  clearTape: () => {
    if (isPlaybackActive(get())) return;
    const active = get().getActiveProject();
    const baseRuntime = initRuntimeState(active);
    set({
      runtime: {
        ...baseRuntime,
        tape: {},
        headPosition: 0,
        visitedPositions: [0],
        recentConfigs: undefined,
      },
      isRunning: false,
      tapeError: null,
    });
  },

  setHeadPosition: (pos: number) => {
    if (isPlaybackActive(get())) return;
    set((state) => ({
      runtime: {
        ...state.runtime,
        headPosition: pos,
        recentConfigs: undefined,
      },
      tapeError: null,
    }));
  },

  saveTapeToInitialBuffer: () => {
    if (isPlaybackActive(get())) return;
    const currentTape = { ...get().runtime.tape };
    const currentHead = get().runtime.headPosition;
    get().updateActiveProject((prev) => ({
      ...prev,
      initialTape: currentTape,
      initialHeadPosition: currentHead,
      initialHeadPositionExplicit: true,
    }));
  },

  resetTapeFromInitialBuffer: () => {
    if (isPlaybackActive(get())) return;
    const active = get().getActiveProject();
    set({
      runtime: initRuntimeState(active),
      isRunning: false,
      isFastRunning: false,
      tapeError: null,
    });
  },

  resetExecution: () => {
    const { getActiveProject, runtime } = get();
    const { tape, headPosition } = runtime.executionStart ?? runtime;
    set({
      runtime: initRuntimeState(
        { ...getActiveProject(), initialTape: tape },
        undefined,
        headPosition
      ),
      isRunning: false,
      isFastRunning: false,
      tapeError: null,
    });
  },

  stepForward: () => {
    const project = get().getActiveProject();
    const nextRuntime = stepMachine(project, get().runtime);
    set({ runtime: nextRuntime, tapeError: null });
  },

  stepRunning: () => {
    const { getActiveProject, runtime, isRunning } = get();
    if (!isRunning) return;
    const project = getActiveProject();
    const next = pauseAtBreakpoint(project, stepMachine(project, runtime));
    const stopped = next.breakpointHit || next.status === 'halted' || next.status === 'error';
    set({ runtime: next, isRunning: !stopped, tapeError: null });
  },

  stepBack: (steps) => {
    const prevRuntime = stepBackMachine(get().runtime, steps);
    set({ runtime: prevRuntime, isRunning: false, isFastRunning: false, tapeError: null });
  },

  fastRun: () => {
    let current = get().runtime;
    if (get().isFastRunning || current.status === 'halted' || current.status === 'error') return;
    const project = get().getActiveProject();
    if (!current.breakpointHit) {
      const paused = pauseAtBreakpoint(project, current);
      if (paused.breakpointHit) {
        set({ runtime: paused, isRunning: false, tapeError: null });
        return;
      }
    }
    const generation = ++fastRunGeneration;
    const maxSteps = 10000;
    let steps = 0;
    set({ isRunning: false, isFastRunning: true, tapeError: null });
    const runBatch = () => {
      if (generation !== fastRunGeneration || !get().isFastRunning) return;
      if (get().runtime !== current || get().getActiveProject() !== project) {
        set({ isFastRunning: false });
        return;
      }
      for (let i = 0; i < 100 && steps < maxSteps; i++, steps++) {
        current = pauseAtBreakpoint(project, stepMachine(project, current));
        if (current.breakpointHit || current.status === 'halted' || current.status === 'error')
          break;
      }
      if (steps >= maxSteps) current = finishAtStepLimit(project, current, true);
      const finished =
        current.breakpointHit || current.status === 'halted' || current.status === 'error';
      if (!finished && steps >= maxSteps) {
        current = {
          ...current,
          status: 'paused',
          statusMessage: `Быстрый запуск приостановлен: достигнут лимит ${maxSteps} шагов.`,
        };
      }
      set({ runtime: current, isFastRunning: !finished && steps < maxSteps });
      if (get().isFastRunning) setTimeout(runBatch, 0);
    };
    runBatch();
  },

  startRunning: () => {
    const { runtime, getActiveProject } = get();
    if (!runtime.breakpointHit) {
      const paused = pauseAtBreakpoint(getActiveProject(), runtime);
      if (paused.breakpointHit) {
        set({ runtime: paused, isRunning: false, isFastRunning: false, tapeError: null });
        return;
      }
    }
    set({ isRunning: true, isFastRunning: false, tapeError: null });
  },

  pauseRunning: () => {
    set({ isRunning: false, isFastRunning: false });
  },

  toggleRunning: () => {
    const { isRunning, isFastRunning, startRunning, pauseRunning } = get();
    if (isRunning || isFastRunning) pauseRunning();
    else startRunning();
  },

  getRuntimeStats: () => {
    const project = get().getActiveProject();
    return getRuntimeStats(project, get().runtime);
  },

  addTestCase: (tc) => {
    const newTc: TestCase = {
      ...tc,
      id: `tc_${Date.now()}`,
      status: 'idle',
    };
    get().updateActiveProject((prev) => ({
      ...prev,
      testCases: [...prev.testCases, newTc],
    }));
  },

  updateTestCase: (id, partial) => {
    get().updateActiveProject((prev) => ({
      ...prev,
      testCases: prev.testCases.map((tc) => (tc.id === id ? { ...tc, ...partial } : tc)),
    }));
  },

  deleteTestCase: (id) => {
    get().updateActiveProject((prev) => ({
      ...prev,
      testCases: prev.testCases.filter((tc) => tc.id !== id),
    }));
  },
});
