import { useTranslation } from '../../i18n/useTranslation';
import React, { useState } from 'react';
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
} from 'lucide-react';

const tickPluralRules = new Intl.PluralRules('ru');
const tickForms: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'такт', few: 'такта', many: 'тактов' };

export const BatchTestRunner: React.FC = () => {
  const { language, t, message } = useTranslation();
  const addTestCase = useTuringStore((s) => s.addTestCase);
  const updateTestCase = useTuringStore((s) => s.updateTestCase);
  const deleteTestCase = useTuringStore((s) => s.deleteTestCase);
  const runAllTestCases = useTuringStore((s) => s.runAllTestCases);
  const runSingleTestCase = useTuringStore((s) => s.runSingleTestCase);
  const setTapeString = useTuringStore((s) => s.setTapeString);
  const tapeLocked = useTuringStore(isPlaybackActive);

  const project = useActiveProject();
  const testCases = project.testCases;

  const [newName, setNewName] = useState('');
  const [newInput, setNewInput] = useState('');
  const [newExpected, setNewExpected] = useState('');
  const [newExpectedHalt, setNewExpectedHalt] = useState<'any' | 'accept' | 'reject'>('any');
  const [editingTestId, setEditingTestId] = useState<string | null>(null);

  const handleAddTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInput.trim()) return;

    const testData = {
      name: newName.trim() || t("Тест {0}", testCases.length + 1),
      inputTape: newInput.trim(),
      expectedTape: newExpected.trim() || undefined,
      expectedHalt: newExpectedHalt !== 'any' ? newExpectedHalt : undefined,
      status: 'idle' as const,
      lastActualTape: undefined,
      lastActualHeadPos: undefined,
      lastStepsCount: undefined,
      errorMessage: undefined,
      outputNormalizationWarning: undefined,
    };

    if (editingTestId) {
      updateTestCase(editingTestId, testData);
      setEditingTestId(null);
    } else {
      addTestCase(testData);
    }

    setNewName('');
    setNewInput('');
    setNewExpected('');
    setNewExpectedHalt('any');
  };

  const handleLoadToMainTape = (input: string) => {
    setTapeString(input, 0);
  };

  const handleEditTest = (testCase: (typeof testCases)[number]) => {
    setEditingTestId(testCase.id);
    setNewName(testCase.name);
    setNewInput(testCase.inputTape);
    setNewExpected(testCase.expectedTape ?? '');
    setNewExpectedHalt(testCase.expectedHalt ?? 'any');
  };

  const passedCount = testCases.filter((tc) => tc.status === 'passed').length;

  return (
    <div className="flex flex-col h-full overflow-hidden text-xs">
      {/* Header bar */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">
            {t("Пакетное тестирование (Multiple Run)")}
          </h3>
          <p className="text-[11px] text-zinc-500">
            {t("Успешно пройдено:")} <strong className="text-emerald-600">{passedCount}</strong> {t("из")} {testCases.length}
          </p>
        </div>

        <button
          type="button"
          onClick={runAllTestCases}
          disabled={testCases.length === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold shadow-sm disabled:opacity-40 transition-colors"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{t("Запустить все тесты")}</span>
        </button>
      </div>

      {/* Tests List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {testCases.length === 0 ? (
          <div className="py-8 text-center text-zinc-400">
            {t("Нет тестовых наборов. Добавьте входную строку ниже для автоматической проверки.")}
          </div>
        ) : (
          testCases.map((tc) => (
            <div
              key={tc.id}
              className={`p-3 rounded-xl border transition-all ${
                tc.status === 'passed'
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60'
                  : tc.status === 'failed'
                  ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                  : 'bg-white dark:bg-zinc-800/80 border-zinc-200 dark:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {tc.status === 'passed' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  )}
                  {tc.status === 'failed' && (
                    <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                  )}
                  {(!tc.status || tc.status === 'idle') && (
                    <div className="w-4 h-4 rounded-full border border-zinc-300 dark:border-zinc-600 flex-shrink-0" />
                  )}

                  <span className="font-bold text-zinc-800 dark:text-zinc-200">
                    {t(tc.name)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLoadToMainTape(tc.inputTape)}
                    disabled={tapeLocked}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 text-zinc-600 dark:text-zinc-300 text-[10px] font-semibold disabled:opacity-50"
                    title={t("Загрузить входные данные на ленту холста")}
                  >
                    <Copy className="w-3 h-3" />
                    {t("На ленту")}
                  </button>

                  <button
                    type="button"
                    onClick={() => runSingleTestCase(tc.id)}
                    className="p-1 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-600 hover:bg-sky-100"
                    title={t("Запустить тест")}
                  >
                    <Play className="w-3 h-3 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEditTest(tc)}
                    className="p-1 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
                    title={t("Редактировать тест")}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteTestCase(tc.id)}
                    className="p-1 rounded text-zinc-400 hover:text-rose-500"
                    title={t("Удалить тест")}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Tape In/Out comparison */}
              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 font-mono text-[11px]">
                <div>
                  <span className="text-zinc-400 text-[10px] block font-sans">{t("Вход:")}</span>
                  <span className="text-zinc-800 dark:text-zinc-200 font-bold bg-zinc-100 dark:bg-zinc-700/60 px-1.5 py-0.5 rounded">
                    "{tc.inputTape}"
                  </span>
                </div>

                <div>
                  <span className="text-zinc-400 text-[10px] block font-sans">{t("Ожидается:")}</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-zinc-800 dark:text-zinc-200 font-bold bg-zinc-100 dark:bg-zinc-700/60 px-1.5 py-0.5 rounded">
                      {tc.expectedTape !== undefined ? `"${tc.expectedTape}"` : t("любой")}
                    </span>
                    {tc.expectedHalt && tc.expectedHalt !== 'any' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 font-semibold">
                        {tc.expectedHalt}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actual result if executed */}
              {tc.lastActualTape !== undefined && (
                <div className="mt-2 text-[11px] pt-1.5 border-t border-zinc-100 dark:border-zinc-800/60 flex items-center justify-between">
                  <div className="font-mono">
                    {t("Получено:")}{' '}
                    <strong
                      className={
                        tc.status === 'passed' ? 'text-emerald-600' : 'text-rose-600'
                      }
                    >
                      "{tc.lastActualTape}"
                    </strong>
                  </div>
                  {tc.lastStepsCount !== undefined && (
                    <div className="text-zinc-400 text-[10px] flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {tc.lastStepsCount} {language === 'en'
                        ? t(tc.lastStepsCount === 1 ? 'такт' : 'тактов')
                        : tickForms[tickPluralRules.select(tc.lastStepsCount)] ?? 'такта'}
                    </div>
                  )}
                </div>
              )}

              {tc.errorMessage && (
                <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                  {message(tc.errorMessage)}
                </p>
              )}
              {tc.outputNormalizationWarning && (
                <p role="status" className="mt-1 flex items-start gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <AlertTriangle aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" />
                  {t("Результат не нормирован")}
                </p>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add new test form */}
      <form
        onSubmit={handleAddTest}
        className="p-3 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 space-y-2"
      >
        <span className="font-semibold text-zinc-700 dark:text-zinc-300 block text-[11px]">
          {editingTestId ? t("Редактировать тестовый пример") : t("Добавить тестовый пример")}
        </span>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <input
            type="text"
            placeholder={t("Название (опц.)")}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="px-2 py-1.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
          />
          <select
            value={newExpectedHalt}
            onChange={(e) => setNewExpectedHalt(e.target.value as 'any' | 'accept' | 'reject')}
            aria-label={t("Ожидаемый останов")}
            className="px-2 py-1.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
          >
            <option value="any">{t("Останов: любой")}</option>
            <option value="accept">{t("Останов: accept")}</option>
            <option value="reject">{t("Останов: reject")}</option>
          </select>
          <input
            type="text"
            placeholder={t("Вход (Input)")}
            value={newInput}
            onChange={(e) => setNewInput(e.target.value)}
            className="px-2 py-1.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            required
          />
          <input
            type="text"
            placeholder={t("Ожидание (Exp)")}
            value={newExpected}
            onChange={(e) => setNewExpected(e.target.value)}
            className="px-2 py-1.5 rounded bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
          />
        </div>
        <button
          type="submit"
          className="w-full py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-1 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{editingTestId ? t("Сохранить изменения") : t("Добавить тест в набор")}</span>
        </button>
        {editingTestId && (
          <button
            type="button"
            onClick={() => {
              setEditingTestId(null);
              setNewName('');
              setNewInput('');
              setNewExpected('');
            }}
            className="w-full py-1 text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            {t("Отменить редактирование")}
          </button>
        )}
      </form>
    </div>
  );
};
