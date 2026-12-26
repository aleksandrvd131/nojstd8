import {
  ProjectSession,
  ExecutionSnapshot,
  ExecutionConfiguration,
  ExecutionStep,
  CallStackFrame,
  SparseTape,
  TestCase,
  TapeWriter,
  AlphabetConfig,
  InputHeadPosition,
  operationRepeatCount,
  TuringEdge,
  TuringNode,
  SubMachine,
} from '../types/turing';
import { findMatchingOperationalRule, formatRuleCondition } from './transpiler';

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

export function getInputHeadOffset(length: number, position?: InputHeadPosition): number {
  if (length === 0) return 0;
  switch (position) {
    case 'before-input':
      return -1;
    case 'first-symbol':
      return 0;
    case 'last-symbol':
      return length - 1;
    default:
      return length;
  }
}

export function getTestHeadOverride(
  project: ProjectSession,
  testCase: Pick<TestCase, 'initialHeadPos'>
): number | undefined {
  // Tests in projects saved before this setting started at cell zero.
  return testCase.initialHeadPos ?? (project.inputHeadPosition === undefined ? 0 : undefined);
}

function getSnapshotHeadPosition(
  tape: SparseTape,
  blank: string,
  position: InputHeadPosition | undefined
): number {
  let first = Infinity;
  let last = -Infinity;
  for (const [key, symbol] of Object.entries(tape)) {
    if (symbol === blank) continue;
    const cell = Number(key);
    first = Math.min(first, cell);
    last = Math.max(last, cell);
  }
  if (first === Infinity) return 0;
  switch (position) {
    case 'before-input':
      return first - 1;
    case 'first-symbol':
      return first;
    case 'last-symbol':
      return last;
    default:
      return last + 1;
  }
}

const MAX_CYCLE_WINDOW = 256;
const MAX_SEARCH_CELLS = 100000;
const MAX_TEST_OUTPUT_CELLS = 1_000_000;
export const MAX_CALL_STACK_DEPTH = 64;
const visitedSetCache = new WeakMap<number[], Set<number>>();
const tapeEncodings = new WeakMap<SparseTape, { blank: string; encoded: string }>();
const nodeIndexes = new WeakMap<TuringNode[], Map<string, TuringNode>>();
const subMachineIndexes = new WeakMap<SubMachine[], Map<string, SubMachine>>();
const outgoingIndexes = new WeakMap<TuringEdge[], Map<string, TuringEdge[]>>();
const noEdges: TuringEdge[] = [];

function findById<T extends { id: string }>(
  items: T[] | undefined,
  indexes: WeakMap<T[], Map<string, T>>,
  id: string
): T | undefined {
  if (!items) return undefined;
  let index = indexes.get(items);
  if (!index) {
    index = new Map();
    for (const item of items) {
      if (!index.has(item.id)) index.set(item.id, item);
    }
    indexes.set(items, index);
  }
  return index.get(id);
}

function outgoingEdges(edges: TuringEdge[], source: string): TuringEdge[] {
  let index = outgoingIndexes.get(edges);
  if (!index) {
    index = new Map();
    for (const edge of edges) {
      const outgoing = index.get(edge.source);
      if (outgoing) outgoing.push(edge);
      else index.set(edge.source, [edge]);
    }
    outgoingIndexes.set(edges, index);
  }
  return index.get(source) ?? noEdges;
}

function appendVisitedPositions(visited: number[], positions: number[]): number[] {
  let set = visitedSetCache.get(visited);
  if (!set) {
    set = new Set(visited);
    visitedSetCache.set(visited, set);
  }
  let next: number[] | undefined;
  for (const pos of positions) {
    if (set.has(pos)) continue;
    next ??= visited.slice();
    next.push(pos);
    set.add(pos);
  }
  if (!next) return visited;
  // Only the new array describes the updated set. Rewinding rebuilds the old cache entry on demand.
  visitedSetCache.delete(visited);
  visitedSetCache.set(next, set);
  return next;
}

function getConfiguration(state: RuntimeState, blank: string): ExecutionConfiguration {
  let tape = tapeEncodings.get(state.tape);
  if (tape?.blank !== blank) {
    const positions = Object.keys(state.tape)
      .map(Number)
      .filter((pos) => state.tape[pos] !== undefined && state.tape[pos] !== blank)
      .sort((a, b) => a - b);
    tape = { blank, encoded: JSON.stringify(positions.map((pos) => [pos, state.tape[pos]])) };
    tapeEncodings.set(state.tape, tape);
  }
  const stackKey = state.callStack.map((f) => [
    f.subMachineId,
    f.callerNodeId,
    f.repeatRemaining ?? 1,
  ]);
  return {
    control: JSON.stringify([state.currentNodeId, state.headPosition, stackKey]),
    tape: tape.encoded,
  };
}

export function getConfigurationKey(state: RuntimeState, blank: string): string {
  const { control, tape } = getConfiguration(state, blank);
  return `${control.slice(0, -1)},${tape}]`;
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
  recentConfigs?: ExecutionConfiguration[];
  lastStep?: ExecutionStep;
  status: 'idle' | 'running' | 'paused' | 'halted' | 'error';
  statusMessage?: string;
  haltReason?: 'finish' | 'no-transition';
  breakpointHit?: boolean;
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

export function pauseAtBreakpoint(project: ProjectSession, state: RuntimeState): RuntimeState {
  if (state.status === 'halted' || state.status === 'error') return state;
  const frame = state.callStack[state.callStack.length - 1];
  const machine = frame
    ? findById(project.subMachines, subMachineIndexes, frame.subMachineId)
    : project;
  const node = machine && findById(machine.nodes, nodeIndexes, state.currentNodeId);
  if (node?.data.breakpoint !== true) return state;
  return {
    ...state,
    status: 'paused',
    breakpointHit: true,
    statusMessage: `Пауза перед узлом «${node.data.label || node.id}».`,
  };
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
  customInput?: string | SparseTape,
  customHeadPos?: number
): RuntimeState {
  const tokens =
    typeof customInput === 'string' ? tokenizeTapeInput(customInput, session.alphabet) : undefined;
  const snapshot = typeof customInput === 'object' ? customInput : undefined;
  const initialTape: SparseTape = tokens ? {} : { ...(snapshot ?? session.initialTape) };
  tokens?.forEach((symbol, index) => {
    initialTape[index] = symbol;
  });
  let headPosition = customHeadPos;
  if (headPosition === undefined) {
    if (tokens) {
      headPosition = getInputHeadOffset(tokens.length, session.inputHeadPosition);
    } else if (snapshot) {
      headPosition = getSnapshotHeadPosition(
        snapshot,
        session.alphabet.blankSymbol,
        session.inputHeadPosition
      );
    } else if (
      session.initialHeadPosition != null &&
      (session.initialHeadPositionExplicit || session.initialHeadPosition !== 0)
    ) {
      headPosition = session.initialHeadPosition;
    } else {
      const rightmost = getRightmostNonBlankPosition(initialTape, session.alphabet.blankSymbol);
      headPosition = rightmost === undefined ? 0 : rightmost + 1;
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
    initialState.recentConfigs = [getConfiguration(initialState, session.alphabet.blankSymbol)];
  }
  return initialState;
}

export function stepMachine(session: ProjectSession, state: RuntimeState): RuntimeState {
  return advanceMachine(session, state, true);
}

function advanceMachine(
  session: ProjectSession,
  state: RuntimeState,
  recordHistory: boolean,
  onWrite?: (position: number) => void
): RuntimeState {
  if (state.status === 'halted' || state.status === 'error') return state;
  const blank = session.alphabet.blankSymbol;
  const nextState = stepMachineCore(session, state, recordHistory, onWrite);
  // Observing a root FINISH does not execute another operation.
  if (nextState.haltReason === 'finish') {
    if (recordHistory) {
      nextState.outputNormalizationWarning = getOutputNormalizationWarning(
        nextState,
        state.executionStart?.tape ?? state.tape,
        blank
      );
    }
    return nextState;
  }
  nextState.stepCount = state.stepCount + 1;
  if (nextState.status === 'running') {
    const previous = state.recentConfigs ?? [getConfiguration(state, blank)];
    const next = getConfiguration(nextState, blank);
    if (previous.some((entry) => entry.control === next.control && entry.tape === next.tape)) {
      nextState.status = 'error';
      nextState.statusMessage = `Обнаружено зацикливание (повтор конфигурации на такте ${nextState.stepCount}).`;
    } else {
      nextState.recentConfigs = previous.slice(1 - MAX_CYCLE_WINDOW);
      nextState.recentConfigs.push(next);
    }
  }

  if (recordHistory) {
    const snapshot: ExecutionSnapshot = {
      currentNodeId: state.currentNodeId,
      headPosition: state.headPosition,
      tape: state.tape,
      stepCount: state.stepCount,
      visitedPositions: state.visitedPositions,
      callStack: state.callStack,
      recentConfigs: state.recentConfigs,
      activeEdgeId: state.activeEdgeId,
      activeRuleId: state.activeRuleId,
      lastStep: state.lastStep,
    };
    nextState.history = state.history.slice(-499);
    nextState.history.push(snapshot);
    nextState.executionStart = state.executionStart ?? {
      tape: state.tape,
      headPosition: state.headPosition,
    };
    const before = state.tape[state.headPosition] ?? blank;
    const after = nextState.tape[state.headPosition] ?? blank;
    nextState.lastStep = {
      ...nextState.lastStep,
      message: nextState.statusMessage ?? '',
      tapeChange: before === after ? undefined : { position: state.headPosition, before, after },
    };
    nextState.outputNormalizationWarning = getOutputNormalizationWarning(
      nextState,
      nextState.executionStart.tape,
      blank
    );
  }
  return nextState;
}

function stepMachineCore(
  session: ProjectSession,
  state: RuntimeState,
  trackVisited: boolean,
  onWrite?: (position: number) => void
): RuntimeState {
  const { alphabet, nodes, edges, subMachines } = session;
  const blank = alphabet.blankSymbol;
  const currentSymbol = state.tape[state.headPosition] ?? blank;
  const next = {
    ...state,
    breakpointHit: undefined,
    activeEdgeId: undefined,
    activeRuleId: undefined,
    lastStep: undefined,
    haltReason: undefined,
  };
  let activeNodes = nodes;
  let activeEdges = edges;
  let activeSubMachineName = '';

  if (state.callStack.length > 0) {
    const topFrame = state.callStack[state.callStack.length - 1];
    const subMachine = findById(subMachines, subMachineIndexes, topFrame.subMachineId);
    if (!subMachine) {
      return {
        ...next,
        status: 'error',
        statusMessage: `Подмашина '${topFrame.subMachineId}' не найдена.`,
      };
    }
    activeNodes = subMachine.nodes;
    activeEdges = subMachine.edges;
    activeSubMachineName = subMachine.name;
  }

  // Node IDs are local to the active diagram, including after edits during a pause.
  const currentNode = findById(activeNodes, nodeIndexes, state.currentNodeId);
  if (!currentNode) {
    return {
      ...next,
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
        const machine = findById(subMachines, subMachineIndexes, topFrame.subMachineId);
        const start = machine?.nodes.find((n) => n.data.opType === 'START');
        if (!start) {
          return { ...next, status: 'error', statusMessage: 'Не найден START подмашины.' };
        }
        return {
          ...next,
          currentNodeId: start.id,
          callStack: [
            ...state.callStack.slice(0, -1),
            { ...topFrame, repeatRemaining: topFrame.repeatRemaining! - 1 },
          ],
          status: 'running',
          statusMessage: `Повтор подмашины '${topFrame.subMachineName}'.`,
        };
      }

      const remainingStack = state.callStack.slice(0, -1);
      const parentMachine =
        remainingStack.length > 0
          ? findById(
              subMachines,
              subMachineIndexes,
              remainingStack[remainingStack.length - 1].subMachineId
            )
          : undefined;
      const parentEdges = parentMachine ? parentMachine.edges : edges;
      const match = findMatchingOperationalRule(
        outgoingEdges(parentEdges, topFrame.callerNodeId),
        currentSymbol
      );

      if (!match) {
        return {
          ...next,
          status: 'halted',
          haltReason: 'no-transition',
          statusMessage: `Останов: после подмашины '${topFrame.subMachineName}' нет перехода для символа '${currentSymbol}'.`,
        };
      }

      const { edge, rule } = match;
      const statusMessage = `Возврат из подмашины '${topFrame.subMachineName}' в узел '${edge.target}'.`;
      return {
        ...next,
        currentNodeId: edge.target,
        activeEdgeId: edge.id,
        activeRuleId: rule.id,
        callStack: remainingStack,
        status: 'running',
        statusMessage,
        lastStep: trackVisited
          ? {
              message: statusMessage,
              branch: { symbol: currentSymbol, condition: formatRuleCondition(rule) },
            }
          : undefined,
      };
    }

    return {
      ...state,
      breakpointHit: undefined,
      status: 'halted',
      haltReason: 'finish',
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
      if (trackVisited) scannedPositions.push(newHead);
    } else if (opData.opType === 'SHIFT_R') {
      newHead += 1;
      if (trackVisited) scannedPositions.push(newHead);
    } else if (opData.opType === 'SEARCH_L' || opData.opType === 'SEARCH_R') {
      const direction = opData.opType === 'SEARCH_L' ? -1 : 1;
      let scanned = 0;
      do {
        newHead += direction;
        if (trackVisited) scannedPositions.push(newHead);
        scanned++;
      } while ((newTape[newHead] ?? blank) !== blank && scanned < MAX_SEARCH_CELLS);
      if ((newTape[newHead] ?? blank) !== blank) {
        return {
          ...next,
          status: 'error',
          statusMessage: `Поиск остановлен: бланк не найден за ${MAX_SEARCH_CELLS} ячеек.`,
        };
      }
    } else if (opData.opType === 'WRITE_SYM') {
      if (iteration === 0) onWrite?.(newHead);
      const symToWrite = opData.symbolToWrite ?? blank;
      if ((newTape[newHead] ?? blank) !== symToWrite) {
        newTape = { ...state.tape, [newHead]: symToWrite };
      }
    }
  }

  if (opData.opType === 'COMPLEX_MACHINE') {
    if (state.callStack.length >= MAX_CALL_STACK_DEPTH) {
      return {
        ...next,
        status: 'error',
        statusMessage: `Превышена максимальная глубина вызовов подмашин (${MAX_CALL_STACK_DEPTH}). Возможна рекурсия.`,
      };
    }

    const subMachine = opData.subMachineId
      ? findById(subMachines, subMachineIndexes, opData.subMachineId)
      : undefined;
    if (!subMachine) {
      return {
        ...next,
        status: 'error',
        statusMessage: `Подмашина '${opData.subMachineId}' не найдена.`,
      };
    }
    const subStartNode = subMachine.nodes.find((n) => n.data.opType === 'START');
    if (!subStartNode) {
      return {
        ...next,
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
        enteredAtStep: state.stepCount + 1,
        repeatRemaining: repeat,
      },
    ];

    return {
      ...next,
      currentNodeId: subStartNode.id,
      callStack: newStack,
      status: 'running',
      statusMessage: `Вызов подмашины '${subMachine.name}' -> вход в ${subStartNode.id}`,
    };
  }

  const symbolAfterOp = newTape[newHead] ?? blank;

  // C. Find matching outgoing branch edge (priority: exact > complement > wildcard)
  const match = findMatchingOperationalRule(
    outgoingEdges(activeEdges, currentNode.id),
    symbolAfterOp
  );

  const newVisited = trackVisited
    ? appendVisitedPositions(
        state.visitedPositions,
        scannedPositions.length ? scannedPositions : [newHead]
      )
    : state.visitedPositions;

  if (!match?.edge.target) {
    return {
      ...next,
      tape: newTape,
      headPosition: newHead,
      visitedPositions: newVisited,
      status: 'halted',
      haltReason: 'no-transition',
      statusMessage: `Останов: из узла '${opData.label}' нет перехода для символа '${symbolAfterOp}'.`,
    };
  }

  const { edge, rule } = match;
  const statusMessage = `Шаг ${state.stepCount + 1}: ${opData.label} -> перешли в ${edge.target}`;
  return {
    ...next,
    currentNodeId: edge.target,
    headPosition: newHead,
    tape: newTape,
    visitedPositions: newVisited,
    activeEdgeId: edge.id,
    activeRuleId: rule.id,
    status: 'running',
    statusMessage,
    lastStep: trackVisited
      ? {
          message: statusMessage,
          branch: { symbol: symbolAfterOp, condition: formatRuleCondition(rule) },
        }
      : undefined,
  };
}

export function stepBackMachine(state: RuntimeState, steps = 1): RuntimeState {
  if (!Number.isSafeInteger(steps) || steps < 1 || steps > state.history.length) return state;
  const index = state.history.length - steps;
  const previous = state.history[index];

  return {
    ...state,
    currentNodeId: previous.currentNodeId,
    headPosition: previous.headPosition,
    tape: previous.tape,
    stepCount: previous.stepCount,
    visitedPositions: previous.visitedPositions,
    callStack: previous.callStack,
    history: state.history.slice(0, index),
    recentConfigs: previous.recentConfigs,
    activeEdgeId: previous.activeEdgeId,
    activeRuleId: previous.activeRuleId,
    lastStep: previous.lastStep,
    outputNormalizationWarning: undefined,
    haltReason: undefined,
    breakpointHit: undefined,
    status: 'paused',
    statusMessage: `Шаг назад: вернулись на такт ${previous.stepCount}.`,
  };
}

// Observing FINISH is free, even when the last operation used the entire step budget.
export function finishAtStepLimit(
  session: ProjectSession,
  state: RuntimeState,
  recordHistory: boolean
) {
  if (
    state.callStack.length ||
    findById(session.nodes, nodeIndexes, state.currentNodeId)?.data.opType !== 'FINISH'
  )
    return state;
  return advanceMachine(session, state, recordHistory);
}

export function tapeMismatchMessage(expected: string, actual: string) {
  return `Ожидалась лента "${expected}", получено "${actual}".`;
}

function findMismatchTapePosition(
  expected: string,
  actual: string,
  tape: SparseTape,
  blank: string,
  firstCell: number,
  lastCell: number
): number {
  const expectedSymbols = expected[Symbol.iterator]();
  let offset = 0;
  for (const symbol of actual) {
    if (symbol !== expectedSymbols.next().value) break;
    offset += symbol.length;
  }
  for (let cell = firstCell; cell <= lastCell; cell++) {
    offset -= (tape[cell] ?? blank).length;
    if (offset < 0) return cell;
  }
  return lastCell + 1;
}

export function initTestRuntimeState(
  project: ProjectSession,
  test: Pick<TestCase, 'inputTape' | 'inputTapeSnapshot' | 'initialHeadPos'>
): RuntimeState {
  return initRuntimeState(
    project,
    test.inputTapeSnapshot ?? test.inputTape,
    getTestHeadOverride(project, test)
  );
}

export function getTestTapeOutput(tape: SparseTape, blank: string) {
  let minPos = Infinity;
  let maxPos = -Infinity;
  for (const [key, symbol] of Object.entries(tape)) {
    const position = Number(key);
    if (symbol === blank || symbol === undefined || !Number.isSafeInteger(position)) continue;
    minPos = Math.min(minPos, position);
    maxPos = Math.max(maxPos, position);
  }
  if (maxPos - minPos >= MAX_TEST_OUTPUT_CELLS) return { minPos, maxPos, text: undefined };
  let text = '';
  for (let i = minPos; i <= maxPos; i++) text += tape[i] ?? blank;
  return { minPos, maxPos, text };
}

export function runTestCase(
  session: ProjectSession,
  testCase: TestCase,
  maxSteps = 10000
): TestCase {
  let state = initTestRuntimeState(session, testCase);
  const inputTape = state.tape;
  const blank = session.alphabet.blankSymbol;
  const lastWriters = new Map<number, TapeWriter>();
  const recordWrite =
    testCase.expectedTape === undefined
      ? undefined
      : (position: number) => {
          lastWriters.set(position, {
            nodeId: state.currentNodeId,
            subMachineId: state.callStack[state.callStack.length - 1]?.subMachineId,
            step: state.stepCount + 1,
          });
        };
  while (state.status !== 'halted' && state.status !== 'error' && state.stepCount < maxSteps) {
    state = advanceMachine(session, state, false, recordWrite);
  }
  if (state.stepCount >= maxSteps) state = finishAtStepLimit(session, state, false);

  const { minPos, maxPos, text: actualTapeStr } = getTestTapeOutput(state.tape, blank);

  let passed = true;
  let lastOutputMismatch: TestCase['lastOutputMismatch'];
  const errors: string[] = [];

  if (state.status === 'error') {
    passed = false;
    errors.push(state.statusMessage || 'Ошибка выполнения');
  } else if (state.status !== 'halted') {
    passed = false;
    errors.push(`Превышен лимит шагов (${maxSteps}). Возможно, зацикливание.`);
  } else {
    if (actualTapeStr === undefined && testCase.expectedTape !== undefined) {
      passed = false;
      errors.push(`Выходная лента занимает более ${MAX_TEST_OUTPUT_CELLS} ячеек.`);
    } else if (
      actualTapeStr !== undefined &&
      testCase.expectedTape !== undefined &&
      actualTapeStr !== testCase.expectedTape
    ) {
      passed = false;
      errors.push(tapeMismatchMessage(testCase.expectedTape, actualTapeStr));
      // An entirely blank output has no physical origin to align the expected string against.
      if (Number.isFinite(minPos)) {
        const tapePosition = findMismatchTapePosition(
          testCase.expectedTape,
          actualTapeStr,
          state.tape,
          blank,
          minPos,
          maxPos
        );
        lastOutputMismatch = { tapePosition, writer: lastWriters.get(tapePosition) };
      }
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
    lastOutputMismatch,
    lastStepsCount: state.stepCount,
    status: passed ? 'passed' : 'failed',
    resultStale: undefined,
    errorMessage: errors.length > 0 ? errors.join(' ') : undefined,
    outputNormalizationWarning: getOutputNormalizationWarning(state, inputTape, blank),
  };
}
