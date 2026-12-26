import { runTestCase } from '../../engine/simulator';
import type { TestRunInput, TestRunOutput } from '../../engine/testRunner.worker';
import type { TestCase } from '../../types/turing';
import { sameTestDefinition, sameTestMachine } from '../testResults';
import type { RuntimeSlice, SliceCreator } from '../types';

type TestRunSlice = Pick<
  RuntimeSlice,
  | 'testRun'
  | 'testRunError'
  | 'runAllTestCases'
  | 'runTestCases'
  | 'runSingleTestCase'
  | 'cancelTestRun'
>;

export const createTestRunSlice: SliceCreator<TestRunSlice> = (set, get, store) => {
  let stopWorker: (() => void) | undefined;

  const runTests = (ids?: readonly string[]) => {
    if (stopWorker) return;
    const project = get().getActiveProject();
    const selectedIds = ids === undefined ? undefined : new Set(ids);
    const tests = selectedIds
      ? project.testCases.filter((test) => selectedIds.has(test.id))
      : project.testCases;
    if (!tests.length) return;

    const saveResults = (results: TestCase[]) => {
      const byId = new Map(results.map((result) => [result.id, result]));
      get().updateActiveProject((current) => ({
        ...current,
        testCases: current.testCases.map((test) => {
          const result = byId.get(test.id);
          return result ? { ...result, name: test.name } : test;
        }),
      }));
    };

    set({ testRunError: null });
    if (typeof Worker === 'undefined') {
      saveResults(tests.map((test) => runTestCase(project, test)));
      return;
    }

    const fail = () => {
      stopWorker?.();
      set({
        testRun: null,
        testRunError: { projectId: project.id, message: 'Не удалось запустить тесты.' },
      });
    };

    let worker: Worker;
    try {
      worker = new Worker(new URL('../../engine/testRunner.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      fail();
      return;
    }

    let latestProject = project;
    const unsubscribe = store.subscribe((state) => {
      const current = state.getActiveProject();
      if (current === latestProject) return;
      latestProject = current;
      if (current.id !== project.id) {
        get().cancelTestRun();
        return;
      }

      const currentTests = current.testCases;
      const currentTestsById =
        currentTests === project.testCases
          ? undefined
          : new Map(currentTests.map((test) => [test.id, test]));
      const definitionsChanged =
        currentTestsById &&
        ((ids === undefined && currentTests.length !== tests.length) ||
          tests.some((test) => {
            const currentTest = currentTestsById.get(test.id);
            return !currentTest || !sameTestDefinition(test, currentTest);
          }));
      const startingPositionChanged =
        current.inputHeadPosition !== project.inputHeadPosition &&
        tests.some((test) => test.initialHeadPos === undefined);
      if (!sameTestMachine(project, current) || startingPositionChanged || definitionsChanged) {
        stopWorker?.();
        set({
          testRun: null,
          testRunError: {
            projectId: project.id,
            message: 'Тесты остановлены: проект или тесты изменились.',
          },
        });
      }
    });

    stopWorker = () => {
      unsubscribe();
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      worker.terminate();
      stopWorker = undefined;
    };

    worker.onmessage = ({ data }: MessageEvent<TestRunOutput>) => {
      if (data.type === 'progress') {
        set({ testRun: { completed: data.completed, total: tests.length } });
        return;
      }
      stopWorker?.();
      saveResults(data.results);
      set({ testRun: null });
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    set({ testRun: { completed: 0, total: tests.length } });
    try {
      worker.postMessage({ project, tests } satisfies TestRunInput);
    } catch {
      fail();
    }
  };

  return {
    testRun: null,
    testRunError: null,
    runAllTestCases: () => runTests(),
    runTestCases: (ids) => runTests(ids),
    runSingleTestCase: (id) => runTests([id]),
    cancelTestRun: () => {
      if (!stopWorker) return;
      stopWorker();
      set({ testRun: null });
    },
  };
};
