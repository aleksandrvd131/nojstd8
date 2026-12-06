import {
  ProjectSession,
  ExecutionSnapshot,
  CallStackFrame,
  SparseTape,
  TestCase,
  AlphabetConfig,
  operationRepeatCount,
} from '../types/turing';
import { findMatchingOperationalEdge } from './transpiler';

export function tokenizeTapeInput(word: string, alphabet: AlphabetConfig): string[] {
  if (!word) return [];
  const knownTokens = [...alphabet.symbols, alphabet.blankSymbol]
    .filter((s) => s.length > 0)
    .sort((a, b) => b.length - a.length);

  const tokens: string[] = [];
  let i = 0;
  while (i < word.length) {
    const matched = knownTokens.find((tok) => tok.length > 1 && word.startsWith(tok, i));
    if (matched) {
      tokens.push(matched);
      i += matched.length;
    } else {
      tokens.push(word[i]);
      i += 1;
    }
  }
  return tokens;
}

const MAX_CYCLE_WINDOW = 256;
export const MAX_CALL_STACK_DEPTH = 64;
const visitedSetCache = new WeakMap<number[], Set<number>>();

function appendVisitedPosition(visited: number[], pos: number): number[] {
  let set = visitedSetCache.get(visited);
  if (!set) {
    set = new Set(visited);
    visitedSetCache.set(visited, set);
  }
  if (set.has(pos)) return visited;
  const next = [...visited, pos];
  const nextSet = new Set(set);
  nextSet.add(pos);
  visitedSetCache.set(next, nextSet);
  return next;
}

export function getConfigurationKey(state: RuntimeState, blank: string): string {
  const positions: number[] = [];
  for (const key in state.tape) {
    const pos = Number(key);
    const sym = state.tape[pos];
    if (sym !== undefined && sym !== blank) {
      positions.push(pos);
    }
  }
  positions.sort((a, b) => a - b);
  // Tuple encoding keeps arbitrary symbols and IDs from aliasing delimiters.
  const tapeEntries = positions.map((pos) => [pos, state.tape[pos]]);
  const stackKey = state.callStack.map((f) => [
    f.subMachineId,
    f.callerNodeId,
    f.repeatRemaining ?? 1,
  ]);
  return JSON.stringify([state.currentNodeId, state.headPosition, stackKey, tapeEntries]);
}

export interface RuntimeState {
  currentNodeId: string;
  headPosition: number;
  tape: SparseTape;
  executionStart?: Pick<RuntimeState, 'tape' | 'headPosition'>;
  stepCount: number;
  visitedPositions: number[];
  callStack: CallStackFrame[];
  history: ExecutionSnapshot[];
  recentConfigs?: string[];
  status: 'idle' | 'running' | 'paused' | 'halted' | 'error';
  statusMessage?: string;
  outputNormalizationWarning?: string;
  activeEdgeId?: string;
  activeRuleId?: string;
}

export function getRootExecutionNodeId(state: RuntimeState): string {
  return state.callStack.length ? state.callStack[0].callerNodeId : state.currentNodeId;
}

export function getRootExecutionEdgeId(state: RuntimeState): string | undefined {
  return state.callStack.length ? undefined : state.activeEdgeId;
}

function getRightmostNonBlankPosition(tape: SparseTape, blank: string): number | undefined {
  let rightmost: number | undefined;
  for (const [key, symbol] of Object.entries(tape)) {
    const position = Number(key);
    if (symbol !== undefined && symbol !== blank && Number.isFinite(position)) {
      rightmost = rightmost === undefined ? position : Math.max(rightmost, position);
    }
  }
  return rightmost;
}

function findChangedInputPosition(
  input: SparseTape,
  tape: SparseTape,
  blank: string
): number | undefined {
  let left = Infinity;
  let right = -Infinity;
  for (const [key, symbol] of Object.entries(input)) {
    const position = Number(key);
    if (!Number.isFinite(position) || symbol === undefined || symbol === blank) continue;
    if ((tape[position] ?? blank) !== symbol) return position;
    left = Math.min(left, position);
    right = Math.max(right, position);
  }

  // Blanks between input symbols are part of the input; cells outside its span are not.
  for (const [key, symbol] of Object.entries(tape)) {
    const position = Number(key);
    if (position >= left && position <= right && (symbol ?? blank) !== (input[position] ?? blank)) {
      return position;
    }
  }
  return undefined;
}

function getOutputNormalizationWarning(
  state: RuntimeState,
  input: SparseTape,
  blank: string
): string | undefined {
  if (state.status !== 'halted') return undefined;
  const reasons: string[] = [];
  const changedPosition = findChangedInputPosition(input, state.tape, blank);
  if (changedPosition !== undefined) {
    reasons.push(`Изменены входные данные (ячейка ${changedPosition}).`);
  }

  const rightmost = getRightmostNonBlankPosition(state.tape, blank);
  if (rightmost !== undefined && state.headPosition !== rightmost + 1) {
    reasons.push(
      `Головка остановилась в позиции ${state.headPosition}, ` +
        `а должна быть на пустой ячейке сразу справа от результата (позиция ${rightmost + 1}).`
    );
  }
  return reasons.length > 0 ? `Результат не нормирован. ${reasons.join(' ')}` : undefined;
}

export function initRuntimeState(
  session: ProjectSession,
  customInputString?: string,
  customHeadPos?: number
): RuntimeState {
  let initialTape: SparseTape = { ...session.initialTape };
  const rightmost = getRightmostNonBlankPosition(initialTape, session.alphabet.blankSymbol);
  const defaultHeadPosition = rightmost === undefined ? 0 : rightmost + 1;
  const headPosition =
    customHeadPos !== undefined
      ? customHeadPos
      : customInputString !== undefined
        ? tokenizeTapeInput(customInputString, session.alphabet).length
        : session.initialHeadPositionExplicit || session.initialHeadPosition !== 0
          ? (session.initialHeadPosition ?? defaultHeadPosition)
          : defaultHeadPosition;

  if (customInputString !== undefined) {
    initialTape = {};
    const tokens = tokenizeTapeInput(customInputString, session.alphabet);
    for (let i = 0; i < tokens.length; i++) {
      initialTape[i] = tokens[i];
    }
  }

  const startNode = session.nodes.find((n) => n.data.opType === 'START');
  const startNodeId = startNode ? startNode.id : session.nodes[0]?.id || '';

  const initialState: RuntimeState = {
    currentNodeId: startNodeId,
    headPosition,
    tape: initialTape,
    stepCount: 0,
    visitedPositions: [headPosition],
    callStack: [],
    history: [],
    status: startNodeId ? 'idle' : 'error',
    statusMessage: startNodeId ? 'Готов к запуску' : 'Не найден начальный узел (START)',
  };
  if (startNodeId) {
    initialState.recentConfigs = [getConfigurationKey(initialState, session.alphabet.blankSymbol)];
  }
  return initialState;
}

export function stepMachine(session: ProjectSession, state: RuntimeState): RuntimeState {
  let nextState = stepMachineCore(session, state, true);
  if (nextState !== state && !state.executionStart) {
    // Keep the original tape and head even after the bounded undo history rolls over.
    nextState = {
      ...nextState,
      executionStart: { tape: state.tape, headPosition: state.headPosition },
    };
  }
  if (nextState !== state && nextState.status === 'halted') {
    return {
      ...nextState,
      outputNormalizationWarning: getOutputNormalizationWarning(
        nextState,
        state.executionStart?.tape ?? state.tape,
        session.alphabet.blankSymbol
      ),
    };
  }
  if (nextState.status !== 'running') {
    return nextState;
  }

  const prevConfigs = state.recentConfigs ?? [];
  const nextKey = getConfigurationKey(nextState, session.alphabet.blankSymbol);
  if (prevConfigs.includes(nextKey)) {
    return {
      ...nextState,
      status: 'error',
      statusMessage: `Обнаружено зацикливание (повтор конфигурации на такте ${nextState.stepCount}).`,
    };
  }

  const updatedConfigs = [...prevConfigs, nextKey];
  if (updatedConfigs.length > MAX_CYCLE_WINDOW) {
    updatedConfigs.shift();
  }

  return {
    ...nextState,
    recentConfigs: updatedConfigs,
  };
}

function stepMachineCore(
  session: ProjectSession,
  state: RuntimeState,
  recordHistory = true
): RuntimeState {
  if (state.status === 'halted' || state.status === 'error') {
    return state;
  }

  const { alphabet, nodes, edges, subMachines } = session;
  const blank = alphabet.blankSymbol;
  const currentSymbol = state.tape[state.headPosition] ?? blank;

  let nextHistory = state.history;
  if (recordHistory) {
    const snapshot: ExecutionSnapshot = {
      currentNodeId: state.currentNodeId,
      headPosition: state.headPosition,
      tape: state.tape,
      stepCount: state.stepCount,
      visitedPositions: state.visitedPositions,
      callStack: state.callStack,
      recentConfigs: state.recentConfigs,
    };
    nextHistory =
      state.history.length >= 500
        ? [...state.history.slice(state.history.length - 499), snapshot]
        : [...state.history, snapshot];
  }

  let activeNodes = nodes;
  let activeEdges = edges;
  let activeSubMachineName = '';

  if (state.callStack.length > 0) {
    const topFrame = state.callStack[state.callStack.length - 1];
    const subMachine = subMachines?.find((sm) => sm.id === topFrame.subMachineId);
    if (subMachine) {
      activeNodes = subMachine.nodes;
      activeEdges = subMachine.edges;
      activeSubMachineName = subMachine.name;
    }
  }

  let currentNode = activeNodes.find((n) => n.id === state.currentNodeId);
  if (!currentNode) {
    currentNode = nodes.find((n) => n.id === state.currentNodeId);
    if (currentNode) {
      activeEdges = edges;
    } else {
      for (const sm of subMachines || []) {
        const found = sm.nodes.find((n) => n.id === state.currentNodeId);
        if (found) {
          currentNode = found;
          activeEdges = sm.edges;
          activeSubMachineName = sm.name;
          break;
        }
      }
    }
  }

  if (!currentNode) {
    return {
      ...state,
      status: 'error',
      statusMessage: `Текущее состояние '${state.currentNodeId}' не найдено на диаграмме${activeSubMachineName ? ` (подмашина '${activeSubMachineName}')` : ''}.`,
    };
  }

  const opData = currentNode.data;

  // A. Check for FINISH
  if (opData.opType === 'FINISH') {
    if (state.callStack.length > 0) {
      const topFrame = state.callStack[state.callStack.length - 1];
      if ((topFrame.repeatRemaining ?? 1) > 1) {
        const machine = subMachines.find((sm) => sm.id === topFrame.subMachineId);
        const start = machine?.nodes.find((n) => n.data.opType === 'START');
        if (!start) {
          return { ...state, status: 'error', statusMessage: 'Не найден START подмашины.' };
        }
        return {
          ...state,
          currentNodeId: start.id,
          callStack: [
            ...state.callStack.slice(0, -1),
            { ...topFrame, repeatRemaining: topFrame.repeatRemaining! - 1 },
          ],
          stepCount: state.stepCount + 1,
          history: nextHistory,
          status: 'running',
        };
      }

      const remainingStack = state.callStack.slice(0, -1);
      const parentMachine =
        remainingStack.length > 0
          ? subMachines.find(
              (sm) => sm.id === remainingStack[remainingStack.length - 1].subMachineId
            )
          : undefined;
      const parentEdges = parentMachine ? parentMachine.edges : edges;
      const callerOutgoing = parentEdges.filter((e) => e.source === topFrame.callerNodeId);
      const returnEdge = findMatchingOperationalEdge(callerOutgoing, currentSymbol);

      if (!returnEdge) {
        return {
          ...state,
          callStack: remainingStack,
          activeEdgeId: undefined,
          status: 'halted',
          statusMessage: `Останов: после подмашины '${topFrame.subMachineName}' нет перехода для символа '${currentSymbol}'.`,
        };
      }

      return {
        ...state,
        currentNodeId: returnEdge.target,
        activeEdgeId: remainingStack.length === 0 ? returnEdge.id : undefined,
        callStack: remainingStack,
        stepCount: state.stepCount + 1,
        history: nextHistory,
        status: 'running',
        statusMessage: `Возврат из подмашины '${topFrame.subMachineName}' в узел '${returnEdge.target}'.`,
      };
    }

    return {
      ...state,
      status: 'halted',
      statusMessage: 'Программа успешно завершена (узел FINISH).',
    };
  }

  // B. Perform Node Operation
  let newTape = state.tape;
  let newHead = state.headPosition;
  const scannedPositions: number[] = [];
  const repeat = opData.opType === 'START' ? 1 : operationRepeatCount(opData.repeatCount);

  for (let iteration = 0; iteration < repeat && opData.opType !== 'COMPLEX_MACHINE'; iteration++) {
    if (opData.opType === 'SHIFT_L') {
      newHead -= 1;
      scannedPositions.push(newHead);
    } else if (opData.opType === 'SHIFT_R') {
      newHead += 1;
      scannedPositions.push(newHead);
    } else if (opData.opType === 'SEARCH_L' || opData.opType === 'SEARCH_R') {
      const direction = opData.opType === 'SEARCH_L' ? -1 : 1;
      let scanned = 0;
      do {
        newHead += direction;
        scannedPositions.push(newHead);
        scanned++;
      } while ((newTape[newHead] ?? blank) !== blank && scanned < 100000);
    } else if (opData.opType === 'WRITE_SYM') {
      const symToWrite = opData.symbolToWrite ?? blank;
      if (newTape === state.tape) {
        newTape = { ...state.tape };
      }
      newTape[newHead] = symToWrite;
    }
  }

  if (opData.opType === 'COMPLEX_MACHINE') {
    if (state.callStack.length >= MAX_CALL_STACK_DEPTH) {
      return {
        ...state,
        status: 'error',
        statusMessage: `Превышена максимальная глубина вызовов подмашин (${MAX_CALL_STACK_DEPTH}). Возможна рекурсия.`,
      };
    }

    const subMachine = subMachines.find((sm) => sm.id === opData.subMachineId);
    if (!subMachine) {
      return {
        ...state,
        status: 'error',
        statusMessage: `Подмашина '${opData.subMachineId}' не найдена.`,
      };
    }
    const subStartNode = subMachine.nodes.find((n) => n.data.opType === 'START');
    if (!subStartNode) {
      return {
        ...state,
        status: 'error',
        statusMessage: `У подмашины '${subMachine.name}' отсутствует узел START.`,
      };
    }

    const newStack: CallStackFrame[] = [
      ...state.callStack,
      {
        subMachineId: subMachine.id,
        subMachineName: subMachine.name,
        callerNodeId: currentNode.id,
        repeatRemaining: repeat,
      },
    ];

    return {
      ...state,
      currentNodeId: subStartNode.id,
      activeEdgeId: undefined,
      callStack: newStack,
      stepCount: state.stepCount + 1,
      history: nextHistory,
      status: 'running',
      statusMessage: `Вызов подмашины '${subMachine.name}' -> вход в ${subStartNode.id}`,
    };
  }

  const symbolAfterOp = newTape[newHead] ?? blank;

  // C. Find matching outgoing branch edge (priority: exact > complement > wildcard)
  const outgoingEdges = activeEdges.filter((e) => e.source === currentNode.id);
  const chosenEdge = findMatchingOperationalEdge(outgoingEdges, symbolAfterOp);
  const nextTargetNodeId = chosenEdge?.target ?? null;

  let newVisited = state.visitedPositions;
  if (
    scannedPositions.length === 0 ||
    (scannedPositions.length === 1 && scannedPositions[0] === newHead)
  ) {
    newVisited = appendVisitedPosition(state.visitedPositions, newHead);
  } else {
    const visitedSet = new Set(state.visitedPositions);
    for (const pos of scannedPositions) visitedSet.add(pos);
    visitedSet.add(newHead);
    if (visitedSet.size !== state.visitedPositions.length) {
      newVisited = Array.from(visitedSet);
    }
  }

  if (!nextTargetNodeId) {
    return {
      ...state,
      tape: newTape,
      headPosition: newHead,
      visitedPositions: newVisited,
      status: 'halted',
      statusMessage: `Останов: из узла '${opData.label}' нет перехода для символа '${symbolAfterOp}'.`,
    };
  }

  return {
    ...state,
    currentNodeId: nextTargetNodeId,
    headPosition: newHead,
    tape: newTape,
    stepCount: state.stepCount + 1,
    visitedPositions: newVisited,
    history: nextHistory,
    activeEdgeId: chosenEdge?.id,
    status: 'running',
    statusMessage: `Шаг ${state.stepCount + 1}: ${opData.label} -> перешли в ${nextTargetNodeId}`,
  };
}

export function stepBackMachine(state: RuntimeState): RuntimeState {
  if (state.history.length === 0) return state;

  const previous = state.history[state.history.length - 1];
  const newHistory = state.history.slice(0, -1);

  return {
    ...state,
    currentNodeId: previous.currentNodeId,
    headPosition: previous.headPosition,
    tape: previous.tape,
    stepCount: previous.stepCount,
    visitedPositions: previous.visitedPositions,
    callStack: previous.callStack,
    history: newHistory,
    recentConfigs: previous.recentConfigs,
    outputNormalizationWarning: undefined,
    status: 'paused',
    statusMessage: `Шаг назад: вернулись на такт ${previous.stepCount}.`,
  };
}

export function runTestCase(
  session: ProjectSession,
  testCase: TestCase,
  maxSteps = 10000
): TestCase {
  let state = initRuntimeState(session, testCase.inputTape, testCase.initialHeadPos ?? 0);
  const inputTape = state.tape;
  const blank = session.alphabet.blankSymbol;
  const recentQueue: string[] = [...(state.recentConfigs ?? [])];
  const recentSet = new Set<string>(recentQueue);

  let steps = 0;
  while (state.status !== 'halted' && state.status !== 'error' && steps < maxSteps) {
    state = stepMachineCore(session, state, false);
    steps++;
    if (state.status !== 'running') break;

    const nextKey = getConfigurationKey(state, blank);
    if (recentSet.has(nextKey)) {
      state = {
        ...state,
        status: 'error',
        statusMessage: `Обнаружено зацикливание (повтор конфигурации на такте ${state.stepCount}).`,
      };
      break;
    }
    recentSet.add(nextKey);
    recentQueue.push(nextKey);
    if (recentQueue.length > MAX_CYCLE_WINDOW) {
      const evicted = recentQueue.shift()!;
      if (!recentQueue.includes(evicted)) {
        recentSet.delete(evicted);
      }
    }
  }

  const positions = Object.keys(state.tape)
    .map(Number)
    .filter((pos) => state.tape[pos] !== blank);

  let actualTapeStr = '';
  if (positions.length > 0) {
    const minPos = Math.min(...positions);
    const maxPos = Math.max(...positions);
    for (let i = minPos; i <= maxPos; i++) {
      actualTapeStr += state.tape[i] ?? blank;
    }
  }

  let passed = true;
  const errors: string[] = [];

  if (state.status === 'error') {
    passed = false;
    errors.push(state.statusMessage || 'Ошибка выполнения');
  } else if (steps >= maxSteps) {
    passed = false;
    errors.push(`Превышен лимит шагов (${maxSteps}). Возможно, зацикливание.`);
  } else {
    if (testCase.expectedTape !== undefined && actualTapeStr !== testCase.expectedTape) {
      passed = false;
      errors.push(`Ожидалась лента "${testCase.expectedTape}", получено "${actualTapeStr}".`);
    }
    if (testCase.expectedHeadPos !== undefined && state.headPosition !== testCase.expectedHeadPos) {
      passed = false;
      errors.push(
        `Ожидалась позиция головки ${testCase.expectedHeadPos}, получено ${state.headPosition}.`
      );
    }
  }

  return {
    ...testCase,
    lastActualTape: actualTapeStr,
    lastActualHeadPos: state.headPosition,
    lastStepsCount: steps,
    status: passed ? 'passed' : 'failed',
    errorMessage: errors.length > 0 ? errors.join(' ') : undefined,
    outputNormalizationWarning: getOutputNormalizationWarning(state, inputTape, blank),
  };
}
