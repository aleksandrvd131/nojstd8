import React, { useCallback, useState } from 'react';
import { AlertTriangle, Boxes, Trash2, X } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import { useTuringStore, useActiveProject } from '../../store/useTuringStore';
import { getProjectFunctionCodeError } from '../../utils/projectFunctions';
import type { ProjectSession } from '../../types/turing';
import { RightDrawer } from '../sidebar/RightDrawer';

type Message = { kind: 'ok' | 'error'; text: string } | null;

const SUGGESTED_CODES = [...'KABCDEFGHIJLMNOPQRSTUVWXYZ'];

function suggestFunctionCode(project: ProjectSession): string {
  return SUGGESTED_CODES.find((code) => !getProjectFunctionCodeError(project, code)) ?? '';
}

export const SubMachineImportModal: React.FC = () => {
  const { t, message: translateMessage } = useTranslation();
  const isOpen = useTuringStore((s) => s.isSubMachineModalOpen);
  const setOpen = useTuringStore((s) => s.setSubMachineModalOpen);
  const closeModal = useCallback(() => setOpen(false), [setOpen]);
  const addProjectFunction = useTuringStore((s) => s.addProjectFunction);
  const deleteSubMachine = useTuringStore((s) => s.deleteSubMachine);
  const projects = useTuringStore((s) => s.projects);
  const project = useActiveProject();

  const [sourceId, setSourceId] = useState('');
  const [functionCode, setFunctionCode] = useState(() => suggestFunctionCode(project));
  const [message, setMessage] = useState<Message>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!isOpen) return null;

  const availableProjects = projects.filter(
    (candidate) =>
      candidate.id !== project.id &&
      candidate.mode === '4-tuple' &&
      candidate.subMode === 'operational' &&
      candidate.nodes.length > 0
  );
  const selectedSourceId = availableProjects.some((candidate) => candidate.id === sourceId)
    ? sourceId
    : (availableProjects[0]?.id ?? '');
  const codeError = getProjectFunctionCodeError(project, functionCode);
  const importedSubMachines = project.subMachines.filter(
    (machine) => Boolean(machine.code) || !machine.id.includes('_dependency_')
  );

  const handleImport = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedSourceId || codeError) return;
    const importedCode = functionCode;
    const ok = addProjectFunction(selectedSourceId, importedCode, undefined, false);
    if (ok) {
      setFunctionCode(suggestFunctionCode(useTuringStore.getState().getActiveProject()));
      setMessage({
        kind: 'ok',
        text: t(
          'Подмашина {0} импортирована. Её можно выбрать в узле или вызвать в коде.',
          importedCode
        ),
      });
    } else {
      setMessage({ kind: 'error', text: t('Не удалось импортировать машину.') });
    }
  };

  const handleConfirmDelete = (subMachineId: string) => {
    deleteSubMachine(subMachineId);
    setConfirmDeleteId(null);
    setMessage(null);
    const updated = useTuringStore.getState().getActiveProject();
    if (!functionCode || getProjectFunctionCodeError(updated, functionCode)) {
      setFunctionCode(suggestFunctionCode(updated));
    }
  };

  return (
    <RightDrawer id="submachine-drawer" label={t('Подмашины')} onClose={closeModal}>
      <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{t('Подмашины')}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t('Выберите проект и букву для вызова его копии.')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeModal}
          aria-label={t('Закрыть подмашины')}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-5">
        {availableProjects.length > 0 ? (
          <form onSubmit={handleImport} className="space-y-3">
            <div className="flex items-end gap-2.5">
              <label className="min-w-0 flex-1 text-xs text-zinc-600 dark:text-zinc-300">
                {t('Проект')}
                <select
                  value={selectedSourceId}
                  onChange={(event) => {
                    setSourceId(event.target.value);
                    setMessage(null);
                  }}
                  className="mt-1 w-full rounded border border-zinc-300 bg-white px-2.5 py-2 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  {availableProjects.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {t(candidate.name)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="w-20 text-xs text-zinc-600 dark:text-zinc-300">
                {t('Буква')}
                <input
                  aria-label={t('Буква функции')}
                  value={functionCode}
                  onChange={(event) => {
                    setFunctionCode(event.target.value.toUpperCase().slice(0, 1));
                    setMessage(null);
                  }}
                  maxLength={1}
                  className="mt-1 block w-full rounded border border-zinc-300 bg-white px-2.5 py-2 font-mono text-xs uppercase text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                />
              </label>
            </div>

            {codeError && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                {translateMessage(codeError)}
              </p>
            )}

            <button
              type="submit"
              disabled={!selectedSourceId || !!codeError}
              className="w-full px-3 py-2 rounded text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-700 disabled:bg-zinc-200 disabled:text-zinc-400 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 transition-colors"
            >
              {t('Импортировать подмашину')}
            </button>
          </form>
        ) : (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t('Нет других непустых операционных проектов.')}
          </p>
        )}

        {message && (
          <p
            className={`text-xs ${
              message.kind === 'ok'
                ? 'text-zinc-600 dark:text-zinc-300'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {message.text}
          </p>
        )}

        {importedSubMachines.length > 0 && (
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t('Доступны:')}
            </div>
            <ul className="space-y-2">
              {importedSubMachines.map((machine) => {
                const usageCount = project.nodes.filter(
                  (node) => node.data.subMachineId === machine.id
                ).length;
                const displayLabel = machine.code || t(machine.name);
                const isConfirming = confirmDeleteId === machine.id;

                return (
                  <li
                    key={machine.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-xs text-zinc-700 dark:text-zinc-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {machine.code && (
                          <>
                            <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                              {machine.code}
                            </span>
                            <span className="text-zinc-400">—</span>
                          </>
                        )}
                        <span className="truncate">{t(machine.name)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (usageCount > 0) {
                            setConfirmDeleteId(isConfirming ? null : machine.id);
                          } else {
                            handleConfirmDelete(machine.id);
                          }
                        }}
                        aria-label={t('Удалить подмашину {0}', displayLabel)}
                        title={t('Удалить подмашину')}
                        className="p-1 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex-shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {isConfirming && (
                      <div
                        role="alert"
                        className="rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-2.5 text-[11px] text-amber-900 dark:text-amber-200 space-y-2"
                      >
                        <div className="flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                          <span>
                            {t(
                              'На схеме есть узлы с подмашиной {0} ({1} шт.). При удалении эти узлы и их переходы будут удалены.',
                              displayLabel,
                              usageCount
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded text-[11px] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
                          >
                            {t('Отмена')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(machine.id)}
                            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-rose-600 hover:bg-rose-500 text-white"
                          >
                            {t('Удалить')}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </RightDrawer>
  );
};
