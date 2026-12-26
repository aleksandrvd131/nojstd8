import { useTranslation } from '../../i18n/useTranslation';
import React, { useMemo } from 'react';
import { isPlaybackActive, useTuringStore, useActiveProject } from '../../store/useTuringStore';
import { validateMachineCached } from '../../engine/validator';
import type { ValidationIssue } from '../../types/turing';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, ShieldCheck, X } from 'lucide-react';
import { getOutdatedImportedSubMachines } from '../../store/slices/subMachineImport';

export const DiagnosticsPanel: React.FC<{
  onLocateBreakpoint?: (nodeId: string, subMachineId?: string) => void;
}> = ({ onLocateBreakpoint }) => {
  const { t, message, language } = useTranslation();
  const setSelectedNodeId = useTuringStore((s) => s.setSelectedNodeId);
  const setSelectedEdgeId = useTuringStore((s) => s.setSelectedEdgeId);
  const setNodeBreakpoint = useTuringStore((s) => s.setNodeBreakpoint);
  const playbackActive = useTuringStore(isPlaybackActive);
  const updateImportedSubMachine = useTuringStore((s) => s.updateImportedSubMachine);
  const setInspectorOpen = useTuringStore((s) => s.setInspectorOpen);
  const setSubMachineModalOpen = useTuringStore((s) => s.setSubMachineModalOpen);
  const switchProject = useTuringStore((s) => s.switchProject);
  const outputNormalizationWarning = useTuringStore((s) => s.runtime.outputNormalizationWarning);

  const project = useActiveProject();
  const projects = useTuringStore((s) => s.projects);
  const breakpointGroups = [
    { id: undefined, name: t('Основная машина'), nodes: project.nodes },
    ...project.subMachines,
  ]
    .map(({ id, name, nodes }) => ({
      id,
      name,
      nodes: nodes.filter((node) => node.data.breakpoint === true),
    }))
    .filter(({ nodes }) => nodes.length > 0);
  const outdatedSubMachines = useMemo(
    () => getOutdatedImportedSubMachines(project, projects),
    [project, projects]
  );
  const staticIssues = useMemo(() => validateMachineCached(project), [project]);
  const issues: ValidationIssue[] = [
    ...outdatedSubMachines.map(({ machine }) => ({
      id: `outdated-submachine:${machine.id}`,
      severity: 'warning' as const,
      message: 'Доступно обновление подмашины.',
    })),
    ...(outputNormalizationWarning
      ? [
          {
            id: 'output-normalization',
            severity: 'warning' as const,
            message: outputNormalizationWarning,
          },
          ...staticIssues,
        ]
      : staticIssues),
  ];

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const infos = issues.filter((i) => i.severity === 'info');

  const handleIssueClick = (nodeId?: string, edgeId?: string) => {
    if (edgeId) {
      setSelectedEdgeId(edgeId);
      setSelectedNodeId(null);
    } else if (nodeId) {
      setSelectedNodeId(nodeId);
      setSelectedEdgeId(null);
    }
  };

  const navigateToNode = (nodeId: string) => {
    handleIssueClick(nodeId);
    setInspectorOpen(false);
    window.dispatchEvent(new CustomEvent('diagram-focus-node', { detail: nodeId }));
  };

  const navigateToSubMachine = (subMachineId: string) => {
    const callNode = project.nodes.find((node) => node.data.subMachineId === subMachineId);
    if (callNode) {
      navigateToNode(callNode.id);
      return;
    }
    setInspectorOpen(false);
    setSubMachineModalOpen(true);
  };

  const navigateToSourceProject = (projectId: string) => {
    setInspectorOpen(false);
    setSubMachineModalOpen(false);
    switchProject(projectId);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden text-xs">
      {/* Header status */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-sky-500" />
            <h3 className="font-bold text-zinc-900 dark:text-zinc-100">
              {t('Статический Анализатор (Debug)')}
            </h3>
          </div>

          {errors.length === 0 ? (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] border border-emerald-500/20">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t('Корректна')}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-[11px] border border-rose-500/20">
              <AlertCircle className="w-3.5 h-3.5" />
              {errors.length} {errors.length === 1 ? t('ошибка') : t('ошибок')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 mt-3 text-[11px] text-zinc-500">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            {t('Ошибки:')}{' '}
            <strong className="text-zinc-800 dark:text-zinc-200">{errors.length}</strong>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            {t('Предупреждения:')}{' '}
            <strong className="text-zinc-800 dark:text-zinc-200">{warnings.length}</strong>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-500" />
            {t('Инфо:')}{' '}
            <strong className="text-zinc-800 dark:text-zinc-200">{infos.length}</strong>
          </span>
        </div>
      </div>

      {/* Issues list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {breakpointGroups.length > 0 && (
          <details open className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
            <summary className="cursor-pointer font-semibold">{t('Точки останова')}</summary>
            {breakpointGroups.map(({ id, name, nodes }) => (
              <div key={id ?? project.id} className="mt-2">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{name}</p>
                <ul className="mt-1 space-y-1">
                  {nodes.map(({ id: nodeId, data }) => (
                    <li key={nodeId} className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={id !== undefined && !onLocateBreakpoint}
                        onClick={() =>
                          onLocateBreakpoint
                            ? onLocateBreakpoint(nodeId, id)
                            : navigateToNode(nodeId)
                        }
                        className="flex min-w-0 items-center gap-1.5 text-left hover:underline disabled:no-underline"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-full bg-red-500"
                        />
                        <span className="truncate">{data.label || nodeId}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNodeBreakpoint(nodeId, false, id)}
                        disabled={playbackActive}
                        aria-label={t('Снять точку останова: {0}', data.label || nodeId)}
                        title={t('Снять точку останова')}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
                      >
                        <X aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        )}
        {issues.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center text-zinc-400">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mb-2 opacity-80" />
            <p className="font-semibold text-zinc-700 dark:text-zinc-300">
              {t('Инварианты диаграммы соблюдены')}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1 max-w-xs">
              {t(
                'Задана точка входа, есть состояние останова, нет конфликтующих недетерминированных правил.'
              )}
            </p>
          </div>
        ) : (
          issues.map((issue) => {
            const outdated = issue.id.startsWith('outdated-submachine:')
              ? outdatedSubMachines.find(
                  ({ machine }) => `outdated-submachine:${machine.id}` === issue.id
                )
              : undefined;
            const isError = issue.severity === 'error';
            const isWarning = issue.severity === 'warning';
            const canNavigate = Boolean(issue.nodeId || issue.edgeId);

            return (
              <div
                key={issue.id}
                onClick={
                  canNavigate ? () => handleIssueClick(issue.nodeId, issue.edgeId) : undefined
                }
                className={`p-3 rounded-xl border transition-all ${canNavigate ? 'cursor-pointer' : ''} ${
                  isError
                    ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60 hover:border-rose-400'
                    : isWarning
                      ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60 hover:border-amber-400'
                      : 'bg-sky-50/60 dark:bg-sky-950/20 border-sky-200 dark:border-sky-900/60 hover:border-sky-400'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex-shrink-0">
                    {isError && <AlertCircle className="w-4 h-4 text-rose-500" />}
                    {isWarning && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                    {!isError && !isWarning && <Info className="w-4 h-4 text-sky-500" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`font-semibold ${
                        isError
                          ? 'text-rose-900 dark:text-rose-200'
                          : isWarning
                            ? 'text-amber-900 dark:text-amber-200'
                            : 'text-sky-900 dark:text-sky-200'
                      }`}
                    >
                      {message(issue.message)}
                    </p>

                    {outdated && (
                      <div className="mt-1 space-y-1 text-[11px] font-normal text-zinc-600 dark:text-zinc-300">
                        <p>
                          {t('Подмашина:')}{' '}
                          <button
                            type="button"
                            aria-label={t('Перейти к подмашине {0}', outdated.machine.name)}
                            onClick={() => navigateToSubMachine(outdated.machine.id)}
                            className="font-medium text-sky-700 hover:underline dark:text-sky-300"
                          >
                            {outdated.machine.name}
                          </button>
                          {' · '}
                          {t('Проект-источник:')}{' '}
                          <button
                            type="button"
                            aria-label={t('Открыть проект {0}', outdated.source.name)}
                            onClick={() => navigateToSourceProject(outdated.source.id)}
                            className="font-medium text-sky-700 hover:underline dark:text-sky-300"
                          >
                            {outdated.source.name}
                          </button>
                        </p>
                        <p>
                          {t(
                            'Предыдущая версия: {0}',
                            new Date(outdated.previousVersion).toLocaleString(
                              language === 'en' ? 'en-US' : 'ru-RU'
                            )
                          )}
                        </p>
                        <p>
                          {t(
                            'Текущая версия источника: {0}',
                            new Date(outdated.source.updatedAt).toLocaleString(
                              language === 'en' ? 'en-US' : 'ru-RU'
                            )
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => updateImportedSubMachine(outdated.machine.id)}
                          className="mt-1 rounded-md border border-amber-300 px-2 py-1 font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-900/50"
                        >
                          {t('Обновить')}
                        </button>
                      </div>
                    )}

                    {issue.nodeId && (
                      <p className="text-[11px] text-zinc-500 mt-1">
                        {t('Узел:')}{' '}
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            navigateToNode(issue.nodeId!);
                          }}
                          className="font-mono font-bold text-sky-600 hover:underline dark:text-sky-400"
                        >
                          {issue.nodeId}
                        </button>{' '}
                        {t('(нажмите для перехода)')}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
