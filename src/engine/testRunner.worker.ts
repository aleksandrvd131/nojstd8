import { runTestCase } from './simulator';
import type { ProjectSession, TestCase } from '../types/turing';

export interface TestRunInput {
  project: ProjectSession;
  tests: TestCase[];
}

export type TestRunOutput =
  { type: 'progress'; completed: number } | { type: 'done'; results: TestCase[] };

self.onmessage = ({ data: { project, tests } }: MessageEvent<TestRunInput>) => {
  const results: TestCase[] = [];
  for (const test of tests) {
    results.push(runTestCase(project, test));
    if (results.length < tests.length) {
      self.postMessage({ type: 'progress', completed: results.length } satisfies TestRunOutput);
    }
  }
  self.postMessage({ type: 'done', results } satisfies TestRunOutput);
};
