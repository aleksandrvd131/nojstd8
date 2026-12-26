import { useTranslation } from '../../i18n/useTranslation';
import React, { useId, useRef, useState } from 'react';
import type { SparseTape, TestCase } from '../../types/turing';
import { tapeMismatchMessage } from '../../engine/simulator';
import { isPlaybackActive, useTuringStore, useActiveProject } from '../../store/useTuringStore';
import {
  Play,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Edit2,
  AlertTriangle,
  Bug,
} from 'lucide-react';

const tickPluralRules = new Intl.PluralRules('ru');
const tickForms: Partial<Record<Intl.LDMLPluralRule, string>> = {
  one: 'такт',
  few: 'такта',
  many: 'тактов',
};

type OutputColumn = { expected?: string; actual?: string };
type TestFilter = 'all' | 'failed' | 'stale';
const contextRadius = 3;

function MismatchWriter({ mismatch }: { mismatch: NonNullable<TestCase['lastOutputMismatch']> }) {
  const { t } = useTranslation();
  const project = useActiveProject();
  const { tapePosition, writer } = mismatch;
  const machine = writer?.subMachineId
    ? project.subMachines.find((candidate) => candidate.id === writer.subMachineId)
    : undefined;
  const graph = writer?.subMachineId ? machine : project;
  const node = graph?.nodes.find((candidate) => candidate.id === writer?.nodeId);

  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
      <span>{t('Ячейка ленты: {0}', tapePosition)}</span>
      {writer ? (
        <span>
          {t('Последняя запись: {0}, шаг {1}', node?.data.label || writer.nodeId, writer.step)}
          {machine && ` · ${machine.name}`}
        </span>
      ) : (
        <span>{t('В эту ячейку не было записей')}</span>
      )}
    </div>
  );
}

function OutputMismatch({
  position,
  columns,
  firstPosition,
  mismatch,
}: {
  position: number;
  columns: OutputColumn[];
  firstPosition: number;
  mismatch?: TestCase['lastOutputMismatch'];
}) {
  const { t } = useTranslation();
  const mismatchCell = useRef<HTMLTableCellElement>(null);
  const firstDifference = columns[position - firstPosition];
  return (
    <details
      className="mt-1 text-zinc-700 dark:text-zinc-200"
      onToggle={(event) => {
        if (event.currentTarget.open) mismatchCell.current?.focus();
      }}
    >
      <summary className="w-fit cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
        {t('Первое отличие: символ {0}', position)} ·{' '}
        <mark className="rounded bg-emerald-100 px-1 font-mono text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100">
          {firstDifference.expected ?? t('конец')}
        </mark>
        {' → '}
        <mark className="rounded bg-rose-200 px-1 font-mono text-rose-900 dark:bg-rose-900 dark:text-rose-100">
          {firstDifference.actual ?? t('конец')}
        </mark>
      </summary>
      <div className="overflow-x-auto">
        <table className="mt-1 border-separate border-spacing-1 text-center">
          <caption className="sr-only">{t('Сравнение выходных лент')}</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left">
                {t('Символ')}
              </th>
              {columns.map((_, index) => {
                const cell = firstPosition + index;
                return (
                  <th key={cell} scope="col" className="min-w-6 font-mono">
                    {cell === position ? (
                      <span className="font-bold text-rose-700 dark:text-rose-300">
                        {cell}
                        <span className="sr-only"> {t('(первое отличие)')}</span>
                      </span>
                    ) : (
                      cell
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {(['expected', 'actual'] as const).map((side) => (
              <tr key={side}>
                <th scope="row" className="text-left font-medium">
                  {t(side === 'expected' ? 'Ожидается:' : 'Получено:')}
                </th>
                {columns.map((column, index) => {
                  const cell = firstPosition + index;
                  const isMismatch = cell === position;
                  const isFocusTarget = isMismatch && side === 'actual';
                  return (
                    <td
                      key={cell}
                      ref={isFocusTarget ? mismatchCell : undefined}
                      tabIndex={isFocusTarget ? -1 : undefined}
                      className="font-mono"
                    >
                      <span
                        className={
                          isMismatch
                            ? 'block rounded bg-rose-100 px-1 font-bold text-rose-900 dark:bg-rose-900 dark:text-rose-100'
                            : 'block rounded bg-zinc-100 px-1 dark:bg-zinc-800'
                        }
                      >
                        {column[side] ?? (isMismatch ? t('конец') : '—')}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {mismatch && <MismatchWriter mismatch={mismatch} />}
    </details>
  );
}

function TestFailure({ test }: { test: TestCase }) {
  const { message } = useTranslation();
  const { expectedTape, lastActualTape, expectedHeadPos, lastActualHeadPos } = test;
  let error = test.errorMessage ?? '';
  let difference = null;
  if (
    expectedTape !== undefined &&
    lastActualTape !== undefined &&
    expectedTape !== lastActualTape
  ) {
    const mismatch = tapeMismatchMessage(expectedTape, lastActualTape);
    if (error.startsWith(mismatch)) {
      error = error.slice(mismatch.length).trim();
      const expected = expectedTape[Symbol.iterator]();
      const actual = lastActualTape[Symbol.iterator]();
      const previous: OutputColumn[] = [];
      const limit = Math.max(expectedTape.length, lastActualTape.length);
      for (let position = 0; position < limit; position++) {
        const left = expected.next().value;
        const right = actual.next().value;
        if (left === right) {
          if (previous.length === contextRadius) previous.shift();
          previous.push({ expected: left, actual: right });
          continue;
        }
        const columns = [...previous, { expected: left, actual: right }];
        for (let offset = 0; offset < contextRadius; offset++) {
          const nextExpected = expected.next().value;
          const nextActual = actual.next().value;
          if (nextExpected === undefined && nextActual === undefined) break;
          columns.push({ expected: nextExpected, actual: nextActual });
        }
        difference = (
          <OutputMismatch
            position={position}
            columns={columns}
            firstPosition={position - previous.length}
            mismatch={test.lastOutputMismatch}
          />
        );
        break;
      }
    }
  }
  if (expectedHeadPos !== undefined && lastActualHeadPos !== undefined) {
    const headMismatch = `Ожидалась позиция головки ${expectedHeadPos}, получено ${lastActualHeadPos}.`;
    if (error.endsWith(headMismatch)) error = error.slice(0, -headMismatch.length).trim();
  }
  if (!difference && !error) return null;
  return (
    <div className="mt-1 break-words text-[11px] text-rose-700 dark:text-rose-300 font-medium">
      {difference}
      {error && message(error)}
    </div>
  );
}

export const BatchTestRunner: React.FC<{
  onDebugTest?: (test: TestCase) => void;
  runDraft?: Pick<
    TestCase,
    'inputTapeSnapshot' | 'initialHeadPos' | 'expectedTape' | 'expectedHeadPos'
  >;
  onDismissRunDraft?: () => void;
}> = ({ onDebugTest, runDraft, onDismissRunDraft }) => {
  const { language, t } = useTranslation();
  const addTestCase = useTuringStore((s) => s.addTestCase);
  const updateTestCase = useTuringStore((s) => s.updateTestCase);
  const deleteTestCase = useTuringStore((s) => s.deleteTestCase);
  const runAllTestCases = useTuringStore((s) => s.runAllTestCases);
  const runTestCases = useTuringStore((s) => s.runTestCases);
  const runSingleTestCase = useTuringStore((s) => s.runSingleTestCase);
  const testRun = useTuringStore((s) => s.testRun);
  const testRunError = useTuringStore((s) => s.testRunError);
  const cancelTestRun = useTuringStore((s) => s.cancelTestRun);
  const loadTestCaseToTape = useTuringStore((s) => s.loadTestCaseToTape);
  const tapeLocked = useTuringStore(isPlaybackActive);

  const project = useActiveProject();
  const testCases = project.testCases;

  const [newName, setNewName] = useState('');
  const [newInput, setNewInput] = useState('');
  const [inputSnapshot, setInputSnapshot] = useState<SparseTape | undefined>(
    runDraft?.inputTapeSnapshot
  );
  const [newExpected, setNewExpected] = useState(runDraft?.expectedTape ?? '');
  const [initialHead, setInitialHead] = useState(runDraft?.initialHeadPos?.toString() ?? '');
  const [expectedHead, setExpectedHead] = useState(runDraft?.expectedHeadPos?.toString() ?? '');
  const [expectEmptyTape, setExpectEmptyTape] = useState(runDraft?.expectedTape === '');
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(Boolean(runDraft) || testCases.length === 0);
  const formId = useId();
  const [filter, setFilter] = useState<TestFilter>('all');
  const tapeInputHintId = useId();

  const resetTestForm = () => {
    if (runDraft) onDismissRunDraft?.();
    setFormOpen(false);
    setEditingTestId(null);
    setNewName('');
    setNewInput('');
    setInputSnapshot(undefined);
    setNewExpected('');
    setInitialHead('');
    setExpectedHead('');
    setExpectEmptyTape(false);
  };

  const handleAddTest = (e: React.FormEvent) => {
    e.preventDefault();

    const initialHeadPos = initialHead === '' ? undefined : Number(initialHead);
    const expectedHeadPos = expectedHead === '' ? undefined : Number(expectedHead);
    if (
      (initialHeadPos !== undefined && !Number.isSafeInteger(initialHeadPos)) ||
      (expectedHeadPos !== undefined && !Number.isSafeInteger(expectedHeadPos))
    ) {
      return;
    }

    const originalExpected = editingTestId
      ? testCases.find((test) => test.id === editingTestId)?.expectedTape
      : runDraft?.expectedTape;
    const expectedTape = newExpected === originalExpected ? newExpected : newExpected.trim();
    const testData = {
      name: newName.trim() || t('Тест {0}', testCases.length + 1),
      inputTape: newInput.trim(),
      inputTapeSnapshot: inputSnapshot,
      expectedTape: expectEmptyTape ? '' : expectedTape || undefined,
      initialHeadPos,
      expectedHeadPos,
    };

    if (editingTestId) {
      updateTestCase(editingTestId, testData);
    } else {
      addTestCase(testData);
    }

    resetTestForm();
  };

  const handleEditTest = (testCase: (typeof testCases)[number]) => {
    setFormOpen(true);
    setEditingTestId(testCase.id);
    setNewName(testCase.name);
    setNewInput(testCase.inputTape);
    setInputSnapshot(testCase.inputTapeSnapshot);
    setNewExpected(testCase.expectedTape ?? '');
    setExpectEmptyTape(testCase.expectedTape === '');
    setInitialHead(testCase.initialHeadPos?.toString() ?? '');
    setExpectedHead(testCase.expectedHeadPos?.toString() ?? '');
  };

  const passedCount = testCases.filter((tc) => tc.status === 'passed' && !tc.resultStale).length;
  const failedTests = testCases.filter(
    (tc) => !tc.resultStale && (tc.status === 'failed' || tc.status === 'error')
  );
  const staleTests = testCases.filter((tc) => tc.resultStale);
  const testsByFilter = { all: testCases, failed: failedTests, stale: staleTests };
  const filters: { id: TestFilter; label: string }[] = [
    { id: 'all', label: t('Все тесты') },
    { id: 'failed', label: t('Не прошли') },
    { id: 'stale', label: t('Устарели') },
  ];
  const visibleTests = testsByFilter[filter];
  const formatTape = (tape: string) => (tape === '' ? t('Пустая лента') : `"${tape}"`);

  return (
    <div className="flex flex-col h-full overflow-hidden text-xs">
      {/* Header bar */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">
            {t('Пакетное тестирование (Multiple Run)')}
          </h3>
          <p className="text-[11px] text-zinc-500">
            {t('Успешно пройдено:')} <strong className="text-emerald-600">{passedCount}</strong>{' '}
            {t('из')} {testCases.length}
          </p>
          {testRun && (
            <p role="status" className="mt-1 text-[11px] text-sky-700 dark:text-sky-300">
              {t('Выполнено тестов: {0} из {1}', testRun.completed, testRun.total)}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={testRun ? cancelTestRun : runAllTestCases}
          disabled={!testRun && testCases.length === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold shadow-sm disabled:opacity-40 transition-colors"
        >
          {!testRun && <Play className="w-3.5 h-3.5 fill-current" />}
          <span>{t(testRun ? 'Отменить запуск тестов' : 'Запустить все тесты')}</span>
        </button>
      </div>
      {testRunError?.projectId === project.id && (
        <p role="alert" className="px-4 pt-2 text-[11px] text-amber-700 dark:text-amber-300">
          {t(testRunError.message)}
        </p>
      )}
      {testCases.length > 0 && (
        <div
          role="group"
          aria-label={t('Фильтр тестов')}
          className="flex flex-wrap gap-1 border-b border-zinc-200 px-4 py-2 dark:border-zinc-800"
        >
          {filters.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-pressed={id === filter}
              className="rounded-full px-2 py-1 font-medium text-zinc-600 hover:bg-zinc-100 aria-pressed:bg-sky-100 aria-pressed:text-sky-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:aria-pressed:bg-sky-950 dark:aria-pressed:text-sky-200"
            >
              {label} <span className="ml-0.5 tabular-nums">{testsByFilter[id].length}</span>
            </button>
          ))}
          {filter !== 'all' && (
            <button
              type="button"
              onClick={() => runTestCases(visibleTests.map((tc) => tc.id))}
              disabled={Boolean(testRun) || visibleTests.length === 0}
              className="ml-auto rounded-full px-2 py-1 font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-50 dark:text-sky-300 dark:hover:bg-sky-950"
            >
              {t(filter === 'failed' ? 'Перезапустить не прошедшие' : 'Перезапустить устаревшие')}
            </button>
          )}
        </div>
      )}

      {/* Tests List */}
      <div key={filter} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 space-y-3">
        {testCases.length === 0 ? (
          <div className="py-8 text-center text-zinc-400">
            {t('Нет тестовых наборов. Добавьте входную строку ниже для автоматической проверки.')}
          </div>
        ) : visibleTests.length === 0 ? (
          <p role="status" className="py-8 text-center text-zinc-500 dark:text-zinc-400">
            {t('Нет тестов, подходящих под фильтр')}
          </p>
        ) : (
          visibleTests.map((tc) => (
            <div
              key={tc.id}
              className={`p-3 rounded-xl border transition-all ${
                tc.resultStale
                  ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
                  : tc.status === 'passed'
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60'
                    : tc.status === 'failed'
                      ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                      : 'bg-white dark:bg-zinc-800/80 border-zinc-200 dark:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {!tc.resultStale && tc.status === 'passed' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  )}
                  {!tc.resultStale && tc.status === 'failed' && (
                    <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                  )}
                  {(!tc.status || tc.status === 'idle') && (
                    <div className="w-4 h-4 rounded-full border border-zinc-300 dark:border-zinc-600 flex-shrink-0" />
                  )}

                  <span className="font-bold text-zinc-800 dark:text-zinc-200">{t(tc.name)}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => loadTestCaseToTape(tc)}
                    disabled={tapeLocked}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 text-zinc-600 dark:text-zinc-300 text-[10px] font-semibold disabled:opacity-50"
                    title={t('Загрузить входные данные и позицию головки из теста')}
                  >
                    <Copy className="w-3 h-3" />
                    {t('На ленту')}
                  </button>

                  <button
                    type="button"
                    onClick={() => runSingleTestCase(tc.id)}
                    disabled={Boolean(testRun)}
                    className="p-1 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-600 hover:bg-sky-100 disabled:opacity-50"
                    title={t('Запустить тест')}
                  >
                    <Play className="w-3 h-3 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEditTest(tc)}
                    className="p-1 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
                    title={t('Редактировать тест')}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteTestCase(tc.id)}
                    className="p-1 rounded text-zinc-400 hover:text-rose-500"
                    title={t('Удалить тест')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {tc.resultStale && (
                <p
                  role="status"
                  className="mt-2 flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300"
                >
                  <AlertTriangle aria-hidden="true" className="h-3 w-3 shrink-0" />
                  {t('Запустите тест снова, чтобы обновить результат.')}
                </p>
              )}

              {/* Tape In/Out comparison */}
              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 font-mono text-[11px] break-all">
                <div>
                  <span className="text-zinc-400 text-[10px] block font-sans">{t('Вход:')}</span>
                  <span className="text-zinc-800 dark:text-zinc-200 font-bold bg-zinc-100 dark:bg-zinc-700/60 px-1.5 py-0.5 rounded">
                    {tc.inputTapeSnapshot ? t('Снимок ленты') : formatTape(tc.inputTape)}
                  </span>
                </div>

                <div>
                  <span className="text-zinc-400 text-[10px] block font-sans">
                    {t('Ожидается:')}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-zinc-800 dark:text-zinc-200 font-bold bg-zinc-100 dark:bg-zinc-700/60 px-1.5 py-0.5 rounded">
                      {tc.expectedTape !== undefined ? formatTape(tc.expectedTape) : t('любой')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actual result if executed */}
              {!tc.resultStale && tc.lastActualTape !== undefined && (
                <div className="mt-2 text-[11px] pt-1.5 border-t border-zinc-100 dark:border-zinc-800/60 flex items-center justify-between">
                  <div className="font-mono break-all">
                    {t('Получено:')}{' '}
                    <strong
                      className={tc.status === 'passed' ? 'text-emerald-600' : 'text-rose-600'}
                    >
                      {formatTape(tc.lastActualTape)}
                    </strong>
                  </div>
                  {tc.lastStepsCount !== undefined && (
                    <div className="text-zinc-400 text-[10px] flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {tc.lastStepsCount}{' '}
                      {language === 'en'
                        ? t(tc.lastStepsCount === 1 ? 'такт' : 'тактов')
                        : (tickForms[tickPluralRules.select(tc.lastStepsCount)] ?? 'такта')}
                    </div>
                  )}
                </div>
              )}

              {tc.expectedHeadPos !== undefined && (
                <p className="mt-1 break-words text-[11px] text-zinc-600 dark:text-zinc-300">
                  {t('Ожидаемая позиция головки: {0}', tc.expectedHeadPos)}
                  {!tc.resultStale && tc.lastActualHeadPos !== undefined && (
                    <>
                      {' · '}
                      <strong
                        className={
                          tc.lastActualHeadPos !== tc.expectedHeadPos
                            ? 'text-rose-700 dark:text-rose-300'
                            : undefined
                        }
                      >
                        {t('Фактическая позиция: {0}', tc.lastActualHeadPos)}
                      </strong>
                    </>
                  )}
                </p>
              )}
              {!tc.resultStale && tc.errorMessage && <TestFailure test={tc} />}
              {!tc.resultStale && tc.status === 'failed' && onDebugTest && (
                <button
                  type="button"
                  disabled={tapeLocked}
                  onClick={() => onDebugTest(tc)}
                  className="mt-2 flex items-center gap-1.5 rounded bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50 dark:bg-sky-950 dark:text-sky-300 dark:hover:bg-sky-900"
                >
                  <Bug aria-hidden="true" className="h-3.5 w-3.5" />
                  {t('Отладить тест')}
                </button>
              )}
              {!tc.resultStale && tc.outputNormalizationWarning && (
                <p
                  role="status"
                  className="mt-1 flex items-start gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                >
                  <AlertTriangle aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" />
                  {t('Результат не нормирован')}
                </p>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add new test form */}
      <button
        type="button"
        aria-expanded={formOpen}
        aria-controls={formId}
        onClick={() => setFormOpen(!formOpen)}
        className="flex shrink-0 items-center gap-2 border-t border-zinc-200 bg-zinc-50 px-3 py-2 text-left font-semibold dark:border-zinc-800 dark:bg-zinc-900"
      >
        <Plus aria-hidden="true" className={`h-4 w-4 ${formOpen ? 'rotate-45' : ''}`} />
        {editingTestId
          ? t('Редактировать тестовый пример')
          : runDraft
            ? t('Новый тест из запуска')
            : t('Добавить тестовый пример')}
      </button>
      <form
        id={formId}
        hidden={!formOpen}
        onSubmit={handleAddTest}
        className="max-h-[55%] shrink-0 overflow-y-auto overscroll-contain px-3 pb-3 bg-zinc-50 dark:bg-zinc-900 space-y-2"
      >
        {runDraft && !editingTestId && (
          <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
            {t('Проверьте ожидаемую ленту и позицию головки перед сохранением.')}
            {runDraft.expectedTape === undefined &&
              ` ${t('Выходная лента слишком длинная для проверки.')}`}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <input
            type="text"
            placeholder={t('Название (опц.)')}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="col-span-2 px-2 py-1.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
          />
          {inputSnapshot ? (
            <span className="min-w-0 self-center px-2 font-sans">{t('Снимок ленты')}</span>
          ) : (
            <input
              type="text"
              placeholder={t('Вход (Input)')}
              value={newInput}
              onChange={(e) => setNewInput(e.target.value)}
              className="min-w-0 px-2 py-1.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
              aria-describedby={tapeInputHintId}
            />
          )}
          <input
            type="text"
            placeholder={t('Ожидание (Exp)')}
            value={newExpected}
            onChange={(e) => setNewExpected(e.target.value)}
            disabled={expectEmptyTape}
            aria-describedby={tapeInputHintId}
            className="px-2 py-1.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 disabled:opacity-50"
          />
          {[
            {
              label: 'Начальная позиция в тесте',
              placeholder: 'Как в проекте',
              value: initialHead,
              change: setInitialHead,
            },
            {
              label: 'Позиция головки после результата',
              placeholder: 'Любая позиция',
              value: expectedHead,
              change: setExpectedHead,
            },
          ].map(({ label, placeholder, value, change }) => (
            <label key={label} className="flex min-w-0 flex-col gap-1 font-sans text-[11px]">
              {t(label)}
              <input
                type="number"
                step={1}
                min={Number.MIN_SAFE_INTEGER}
                max={Number.MAX_SAFE_INTEGER}
                placeholder={t(placeholder)}
                value={value}
                onChange={(event) => change(event.target.value)}
                className="min-w-0 rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
          ))}
        </div>
        {inputSnapshot && (
          <button
            type="button"
            onClick={() => setInputSnapshot(undefined)}
            className="text-[11px] text-zinc-600 hover:underline dark:text-zinc-300"
          >
            {t('Заменить снимок текстом')}
          </button>
        )}
        <label className="flex items-center gap-1.5 text-[11px] text-zinc-700 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={expectEmptyTape}
            onChange={(event) => setExpectEmptyTape(event.target.checked)}
            className="accent-sky-600 [color-scheme:light] dark:[color-scheme:dark]"
          />
          {t('Ожидать пустую ленту')}
        </label>
        <p id={tapeInputHintId} className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {t('Пустой вход — пустая лента. Без ожидания выходная лента не проверяется.')}
        </p>
        <button
          type="submit"
          className="w-full py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-1 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{editingTestId ? t('Сохранить изменения') : t('Добавить тест в набор')}</span>
        </button>
        {(editingTestId || runDraft) && (
          <button
            type="button"
            onClick={resetTestForm}
            className="w-full py-1 text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            {t(editingTestId ? 'Отменить редактирование' : 'Отмена')}
          </button>
        )}
      </form>
    </div>
  );
};
