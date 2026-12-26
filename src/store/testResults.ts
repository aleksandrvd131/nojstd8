import { isWildcardRule } from '../engine/transpiler';
import { shallow } from 'zustand/shallow';
import { operationRepeatCount, ProjectSession, TestCase } from '../types/turing';

function sameItems<T>(
  before: readonly T[],
  after: readonly T[],
  sameItem: (left: T, right: T) => boolean = Object.is
): boolean {
  return (
    before === after ||
    (before.length === after.length &&
      before.every((item, index) => item === after[index] || sameItem(item, after[index])))
  );
}

type Diagram = Pick<ProjectSession, 'nodes' | 'edges'>;

function sameMachine(before: Diagram, after: Diagram): boolean {
  // The simulator follows the diagram directly. It uses node and edge order
  // for start-node selection and transition priority, but ignores layout.
  return (
    sameItems(
      before.nodes,
      after.nodes,
      (left, right) =>
        left.id === right.id &&
        left.data.opType === right.data.opType &&
        left.data.symbolToWrite === right.data.symbolToWrite &&
        left.data.subMachineId === right.data.subMachineId &&
        operationRepeatCount(left.data.repeatCount) === operationRepeatCount(right.data.repeatCount)
    ) &&
    sameItems(
      before.edges,
      after.edges,
      (left, right) =>
        left.source === right.source &&
        left.target === right.target &&
        sameItems(
          left.data?.rules ?? [],
          right.data?.rules ?? [],
          (a, b) =>
            a.readSymbol === b.readSymbol &&
            Boolean(a.isComplement) === Boolean(b.isComplement) &&
            isWildcardRule(a) === isWildcardRule(b)
        )
    )
  );
}

function hasResult(test: TestCase): boolean {
  return (
    (test.status !== undefined && test.status !== 'idle') ||
    test.lastActualTape !== undefined ||
    test.lastActualHeadPos !== undefined ||
    test.lastStepsCount !== undefined ||
    test.errorMessage !== undefined ||
    test.outputNormalizationWarning !== undefined
  );
}

export function sameTestMachine(before: ProjectSession, after: ProjectSession): boolean {
  return (
    before.alphabet.blankSymbol === after.alphabet.blankSymbol &&
    sameItems(before.alphabet.symbols, after.alphabet.symbols) &&
    sameMachine(before, after) &&
    sameItems(before.subMachines, after.subMachines, (a, b) => a.id === b.id && sameMachine(a, b))
  );
}

export function sameTestDefinition(before: TestCase, after: TestCase): boolean {
  return (
    before.id === after.id &&
    before.inputTape === after.inputTape &&
    shallow(before.inputTapeSnapshot, after.inputTapeSnapshot) &&
    before.initialHeadPos === after.initialHeadPos &&
    before.expectedTape === after.expectedTape &&
    before.expectedHeadPos === after.expectedHeadPos
  );
}

export function markStaleTestResults(
  before: ProjectSession,
  after: ProjectSession
): ProjectSession {
  if (!after.testCases.some(hasResult)) return after;

  const machineChanged = !sameTestMachine(before, after);
  const headDefaultChanged = before.inputHeadPosition !== after.inputHeadPosition;
  if (!machineChanged && !headDefaultChanged && before.testCases === after.testCases) return after;

  const previousTests =
    before.testCases === after.testCases
      ? undefined
      : new Map(before.testCases.map((test) => [test.id, test]));

  let marked = false;
  const testCases = after.testCases.map((test) => {
    if (test.resultStale || !hasResult(test)) return test;
    const previous = previousTests?.get(test.id);
    const testChanged = previous && !sameTestDefinition(previous, test);
    const usesChangedDefault = headDefaultChanged && test.initialHeadPos === undefined;
    if (!machineChanged && !testChanged && !usesChangedDefault) return test;
    marked = true;
    return { ...test, resultStale: true };
  });
  return marked ? { ...after, testCases } : after;
}
