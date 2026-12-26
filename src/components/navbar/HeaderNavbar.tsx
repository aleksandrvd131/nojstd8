import { useTranslation } from '../../i18n/useTranslation';
import React, { useId, useMemo, useState } from 'react';
import { useTuringStore, useActiveProject } from '../../store/useTuringStore';
import { validateMachineCached } from '../../engine/validator';
import { getOutdatedImportedSubMachines } from '../../store/slices/subMachineImport';
import {
  FolderOpen,
  Boxes,
  BookOpen,
  Share2,
  SlidersHorizontal,
  Info,
  Check,
  Edit2,
  ShieldCheck,
  CheckSquare,
  Sparkles,
} from 'lucide-react';

const warningBadgeColor = 'bg-amber-500/15 text-amber-700 dark:text-amber-400';

const checkBadges = [
  { severity: 'error', label: 'Ошибки', color: 'bg-rose-500/15 text-rose-600 dark:text-rose-400' },
  {
    severity: 'warning',
    label: 'Предупреждения',
    color: warningBadgeColor,
  },
  { severity: 'info', label: 'Инфо', color: 'bg-sky-500/15 text-sky-700 dark:text-sky-400' },
] as const;

function NewYearBadge() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const greetingId = useId();
  const greeting = t('С Новым 2027 годом!');

  return (
    <div
      data-inspector-dropdown=""
      className="relative shrink-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        aria-label={t('Новогоднее поздравление')}
        aria-expanded={open}
        aria-controls={greetingId}
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen((value) => !value);
        }}
        className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-300/30 dark:bg-amber-400/10 dark:text-amber-200 dark:hover:bg-amber-400/20"
      >
        <Sparkles aria-hidden="true" className="h-3 w-3" />
        2027
      </button>
      <div
        id={greetingId}
        role="region"
        aria-label={greeting}
        hidden={!open}
        className="absolute -left-12 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950 shadow-lg dark:border-amber-800 dark:bg-zinc-900 dark:text-amber-100"
      >
        <p className="flex items-center gap-2 text-sm font-bold">
          <Sparkles
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300"
          />
          {greeting}
        </p>
        <p className="mt-1.5">
          {t('Пусть в новом году машины останавливаются там, где задумано!')}
        </p>
      </div>
    </div>
  );
}

export const HeaderNavbar: React.FC = () => {
  const { t } = useTranslation();
  const activeTab = useTuringStore((s) => s.activeTab);
  const setActiveTab = useTuringStore((s) => s.setActiveTab);
  const isInspectorOpen = useTuringStore((s) => s.isInspectorOpen);
  const setInspectorOpen = useTuringStore((s) => s.setInspectorOpen);
  const setSessionDrawerOpen = useTuringStore((s) => s.setSessionDrawerOpen);
  const isAlphabetModalOpen = useTuringStore((s) => s.isAlphabetModalOpen);
  const setAlphabetModalOpen = useTuringStore((s) => s.setAlphabetModalOpen);
  const isSubMachineModalOpen = useTuringStore((s) => s.isSubMachineModalOpen);
  const setSubMachineModalOpen = useTuringStore((s) => s.setSubMachineModalOpen);
  const isExportModalOpen = useTuringStore((s) => s.isExportModalOpen);
  const setExportModalOpen = useTuringStore((s) => s.setExportModalOpen);
  const isSettingsModalOpen = useTuringStore((s) => s.isSettingsModalOpen);
  const setSettingsModalOpen = useTuringStore((s) => s.setSettingsModalOpen);
  const renameProject = useTuringStore((s) => s.renameProject);
  const updateProjectDescription = useTuringStore((s) => s.updateProjectDescription);
  const projects = useTuringStore((s) => s.projects);
  const newYearAppearance = useTuringStore((s) => s.newYearAppearance);
  const hasNormalizationWarning = useTuringStore((s) =>
    Boolean(s.runtime.outputNormalizationWarning)
  );

  const project = useActiveProject();
  const staleTestCount = project.testCases.filter((test) => test.resultStale).length;
  const testWarning = staleTestCount
    ? t('Устаревшие результаты тестов: {0}', staleTestCount)
    : undefined;
  const checkCounts = useMemo(() => {
    const counts = { error: 0, warning: Number(hasNormalizationWarning), info: 0 };
    for (const issue of validateMachineCached(project)) counts[issue.severity]++;
    counts.warning += getOutdatedImportedSubMachines(project, projects).length;
    return counts;
  }, [project, projects, hasNormalizationWarning]);
  const checkSummary = checkBadges
    .map(({ severity, label }) => `${t(label)}: ${checkCounts[severity]}`)
    .join(', ');

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(project.name);
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const [descInput, setDescInput] = useState(project.description);
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  const handleToggleToolsTab = (tab: 'check' | 'tests') => {
    setIsDescriptionOpen(false);
    setSubMachineModalOpen(false);
    setExportModalOpen(false);
    setSettingsModalOpen(false);
    if (isInspectorOpen && activeTab === tab) {
      setInspectorOpen(false);
    } else {
      setActiveTab(tab);
      setInspectorOpen(true);
    }
  };

  const handleOpenDrawer = (drawer: 'submachine' | 'export' | 'settings') => {
    setIsDescriptionOpen(false);
    setInspectorOpen(false);
    setSubMachineModalOpen(drawer === 'submachine');
    setExportModalOpen(drawer === 'export');
    setSettingsModalOpen(drawer === 'settings');
  };

  const handleTitleSubmit = () => {
    if (titleInput.trim()) {
      renameProject(project.id, titleInput.trim());
    }
    setIsEditingTitle(false);
  };

  const handleSaveDescription = () => {
    updateProjectDescription(project.id, descInput);
    setIsDescriptionOpen(false);
  };

  return (
    <header
      className={`flex h-12 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white px-2 text-xs select-none z-20 dark:border-zinc-800 dark:bg-zinc-900 sm:gap-3 sm:px-3 max-[479px]:h-auto max-[479px]:flex-col max-[479px]:items-stretch max-[479px]:gap-1 max-[479px]:py-1 ${
        newYearAppearance
          ? 'bg-gradient-to-r from-amber-50 via-transparent dark:from-amber-950/30'
          : ''
      }`}
    >
      {/* Left: Brand & Project Name */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="relative shrink-0"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setIsAboutOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && isAboutOpen) {
              event.stopPropagation();
              setIsAboutOpen(false);
            }
          }}
        >
          <button
            type="button"
            aria-expanded={isAboutOpen}
            aria-controls="about-nojstd"
            onClick={() => setIsAboutOpen((open) => !open)}
            className="font-mono text-xs font-semibold tracking-tight lowercase text-zinc-900 dark:text-zinc-100 hover:text-sky-600"
          >
            nojstd
          </button>
          {isAboutOpen && (
            <div
              id="about-nojstd"
              role="region"
              aria-label={t('О проекте nojstd')}
              data-inspector-dropdown
              className="absolute -left-2 top-8 z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-lg border border-zinc-200 bg-white p-4 text-xs leading-relaxed text-zinc-700 shadow-xl dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <h2 className="mb-2 font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
                nojstd
              </h2>
              <p>{t('© Александр Ведышев и Иван Харьков')}</p>
              <p className="mt-2">
                {t(
                  'Проект выполнен в рамках курсовой работы по Фундаментальной информатике в Московском авиационном институте.'
                )}
              </p>
              <a
                className="mt-3 inline-block text-sky-600 underline hover:text-sky-800 dark:text-sky-400"
                href="https://github.com/aleksandrvd131/nojstd8"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('Репозиторий на GitHub ↗')}
              </a>
            </div>
          )}
        </div>

        {newYearAppearance && <NewYearBadge />}

        <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-1 hidden sm:block" />

        {/* Project Name & Description */}
        <div className="flex items-center gap-1.5 min-w-0">
          {isEditingTitle ? (
            <div className="flex min-w-0 items-center gap-1">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                className="w-full min-w-0 px-2 py-0.5 text-xs font-semibold rounded bg-zinc-100 dark:bg-zinc-800 border border-sky-500 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleTitleSubmit();
                  if (e.key === 'Escape') setIsEditingTitle(false);
                }}
              />
              <button
                type="button"
                onClick={handleTitleSubmit}
                className="p-1 rounded bg-sky-600 hover:bg-sky-500 text-white"
              >
                <Check className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-1 group">
              <button
                type="button"
                onClick={() => {
                  setTitleInput(project.name);
                  setIsEditingTitle(true);
                }}
                className="font-medium text-zinc-800 dark:text-zinc-200 hover:text-sky-600 dark:hover:text-sky-400 truncate text-left max-w-[180px] md:max-w-[260px] transition-colors"
                title={t(project.name)}
              >
                {t(project.name)}
              </button>
              <Edit2 className="hidden sm:block shrink-0 w-2.5 h-2.5 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          )}

          {/* Condition / Description popover button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setDescInput(project.description);
                setIsDescriptionOpen(!isDescriptionOpen);
              }}
              className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              title={t('Условие задачи и примечания')}
            >
              <Info className="w-3.5 h-3.5" />
            </button>

            {isDescriptionOpen && (
              <div className="absolute top-8 left-0 w-80 p-3.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl z-50">
                <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
                  {t('Условие задачи и заметки')}
                </h4>
                <textarea
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  placeholder={t(
                    'Запишите сюда текст лабораторной работы, формулировку алгоритма или заметки...'
                  )}
                  rows={4}
                  className="w-full p-2 text-xs rounded bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 resize-none focus:outline-none focus:border-sky-500 font-sans"
                />
                <div className="flex justify-end gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsDescriptionOpen(false)}
                    className="px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  >
                    {t('Отмена')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDescription}
                    className="px-3 py-1 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded transition-colors shadow-sm"
                  >
                    {t('Сохранить')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 max-[479px]:self-end">
        {/* Debug & Tests Dropdown Triggers */}
        <div className="flex items-center bg-zinc-100 dark:bg-zinc-800/90 p-0.5 rounded border border-zinc-200 dark:border-zinc-700/80">
          <button
            type="button"
            onClick={() => handleToggleToolsTab('check')}
            aria-expanded={isInspectorOpen && activeTab === 'check'}
            aria-label={`Debug. ${checkSummary}`}
            className={`flex items-center gap-1.5 px-1.5 sm:px-2.5 py-1 rounded text-xs transition-colors ${
              isInspectorOpen && activeTab === 'check'
                ? 'bg-white dark:bg-zinc-900 text-sky-600 dark:text-sky-400 font-semibold shadow-sm border border-zinc-200 dark:border-zinc-700'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
            title={t('Статический анализ схемы (Debug)')}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Debug</span>
            {checkBadges
              .filter(({ severity }) => checkCounts[severity] > 0)
              .map(({ severity, label, color }) => (
                <span
                  key={severity}
                  aria-hidden="true"
                  title={`${t(label)}: ${checkCounts[severity]}`}
                  className={`hidden sm:inline text-[10px] px-1 rounded font-mono font-bold ${color}`}
                >
                  {checkCounts[severity]}
                </span>
              ))}
          </button>

          <button
            type="button"
            onClick={() => handleToggleToolsTab('tests')}
            aria-expanded={isInspectorOpen && activeTab === 'tests'}
            aria-label={t('Тесты')}
            aria-description={testWarning}
            className={`flex items-center gap-1.5 px-1.5 sm:px-2.5 py-1 rounded text-xs transition-colors ${
              isInspectorOpen && activeTab === 'tests'
                ? 'bg-white dark:bg-zinc-900 text-sky-600 dark:text-sky-400 font-semibold shadow-sm border border-zinc-200 dark:border-zinc-700'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
            title={t('Пакетное тестирование (Тесты)')}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Тесты')}</span>
            {project.testCases.length > 0 && (
              <span
                title={testWarning}
                className={`hidden sm:inline text-[10px] px-1 rounded font-mono ${
                  staleTestCount
                    ? `${warningBadgeColor} font-bold`
                    : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {project.testCases.length}
              </span>
            )}
          </button>
        </div>

        <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5 hidden sm:block" />

        {/* Alphabet Trigger */}
        <button
          type="button"
          onClick={() => setAlphabetModalOpen(true)}
          aria-expanded={isAlphabetModalOpen}
          aria-controls="alphabet-drawer"
          className="flex items-center gap-1.5 px-1.5 sm:px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-xs transition-colors"
          title={t('Настройка алфавита машины')}
        >
          <BookOpen className="w-3.5 h-3.5 text-zinc-500" />
          <span className="hidden md:inline font-sans">A:</span>
          <span className="hidden sm:inline font-mono text-zinc-900 dark:text-zinc-100 font-semibold">
            {`{${project.alphabet.symbols.slice(0, 3).join(',')}${
              project.alphabet.symbols.length > 3 ? '…' : ''
            },${project.alphabet.blankSymbol}}`}
          </span>
        </button>

        {/* Submachines Drawer Trigger */}
        <button
          type="button"
          onClick={() => handleOpenDrawer('submachine')}
          aria-expanded={isSubMachineModalOpen}
          aria-controls="submachine-drawer"
          className="flex items-center gap-1.5 px-1.5 sm:px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-xs transition-colors"
          title={t('Подмашины проекта')}
        >
          <Boxes className="w-3.5 h-3.5 text-zinc-500" />
          <span className="hidden lg:inline font-sans">{t('Подмашины')}</span>
        </button>

        {/* Sessions Drawer Trigger */}
        <button
          type="button"
          onClick={() => setSessionDrawerOpen(true)}
          className="flex items-center gap-1.5 px-1.5 sm:px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-xs transition-colors"
          title={t('Список проектов и демонстраций')}
        >
          <FolderOpen className="w-3.5 h-3.5 text-zinc-500" />
          <span className="hidden lg:inline font-sans">{t('Проекты')}</span>
          <span className="text-[10px] px-1 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-mono">
            {projects.length}
          </span>
        </button>

        {/* Export Trigger */}
        <button
          type="button"
          onClick={() => handleOpenDrawer('export')}
          aria-expanded={isExportModalOpen}
          aria-controls="export-drawer"
          className="flex items-center gap-1.5 px-1.5 sm:px-3 py-1 rounded bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold shadow-sm transition-colors"
          title={t('Экспорт проекта (LaTeX, JSON, PlantUML, Markdown, PNG)')}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('Экспорт')}</span>
        </button>

        {/* Diagram Cosmetic Settings Trigger */}
        <button
          type="button"
          onClick={() => handleOpenDrawer('settings')}
          aria-expanded={isSettingsModalOpen}
          aria-controls="settings-drawer"
          aria-label={t('Настройки')}
          title={t('Косметические настройки диаграммера')}
          className="flex items-center gap-1.5 px-1.5 sm:px-3 py-1 rounded bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold shadow-sm transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('Настройки')}</span>
        </button>
      </div>
    </header>
  );
};
