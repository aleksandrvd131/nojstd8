import React from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import type { ProjectSession } from '../../types/turing';

interface ImportFunctionModalProps {
  functionSources: ProjectSession[];
  selectedProjectId: string;
  functionCode: string;
  codeError: string | null;
  importError: string;
  onSelectProject: (projectId: string) => void;
  onChangeCode: (code: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onClose: () => void;
}

export const ImportFunctionModal: React.FC<ImportFunctionModalProps> = ({
  functionSources,
  selectedProjectId,
  functionCode,
  codeError,
  importError,
  onSelectProject,
  onChangeCode,
  onSubmit,
  onClose,
}) => {
  const { t, message } = useTranslation();

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-function-dialog-title"
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-md border border-zinc-200 bg-white p-4 text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
      >
        <h2
          id="project-function-dialog-title"
          className="font-medium text-zinc-900 dark:text-zinc-100"
        >
          {t('Добавить функцию из проекта')}
        </h2>
        <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          {t(
            'На схеме появится блок вызова выбранного проекта. Если в проекте нет START или FINISH, они будут добавлены только в копию.'
          )}
        </p>
        <label className="mt-4 block text-xs text-zinc-600 dark:text-zinc-300">
          {t('Проект')}
          <select
            value={selectedProjectId}
            onChange={(event) => onSelectProject(event.target.value)}
            className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          >
            {functionSources.length === 0 && (
              <option value="">{t('Нет других операционных проектов')}</option>
            )}
            {functionSources.map((p) => (
              <option key={p.id} value={p.id}>
                {t(p.name)}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-xs text-zinc-600 dark:text-zinc-300">
          {t('Буква функции')}
          <input
            value={functionCode}
            onChange={(event) => onChangeCode(event.target.value.toUpperCase().slice(0, 1))}
            maxLength={1}
            className="mt-1 w-20 rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-sm uppercase dark:border-zinc-700 dark:bg-zinc-950"
            aria-label={t('Буква функции')}
          />
          <span className="ml-2 text-[11px] text-zinc-400">
            {t('Эту же букву можно использовать для вызова функции в коде.')}
          </span>
        </label>
        {(codeError || importError) && (
          <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
            {codeError ? message(codeError) : importError}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {t('Отмена')}
          </button>
          <button
            type="submit"
            disabled={!selectedProjectId || !!codeError}
            className="rounded bg-zinc-900 px-3 py-1.5 text-xs text-white hover:bg-zinc-700 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            {t('Добавить на схему')}
          </button>
        </div>
      </form>
    </div>
  );
};
