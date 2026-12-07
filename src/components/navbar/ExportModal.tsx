import { useTranslation } from '../../i18n/useTranslation';
import React, { useCallback, useMemo, useState } from 'react';
import { useTuringStore, useActiveProject } from '../../store/useTuringStore';
import { RightDrawer } from '../sidebar/RightDrawer';
import {
  exportProjectToJSON,
  exportToLaTeX,
  exportToTikZ,
  exportToPlantUML,
  exportToMarkdown,
} from '../../engine/exporter';
import {
  X,
  Copy,
  Download,
  Check,
  FileCode,
  FileText,
  Image as ImageIcon,
  Share2,
  FileBox,
} from 'lucide-react';

export const ExportModal: React.FC = () => {
  const { language, t } = useTranslation();
  const isExportModalOpen = useTuringStore((s) => s.isExportModalOpen);
  const setExportModalOpen = useTuringStore((s) => s.setExportModalOpen);
  const closeExport = useCallback(() => setExportModalOpen(false), [setExportModalOpen]);
  const exportDiagramImage = useTuringStore((s) => s.exportDiagramImage);

  const project = useActiveProject();

  const [activeTab, setActiveTab] = useState<
    'json' | 'latex' | 'tikz' | 'plantuml' | 'markdown' | 'image'
  >('json');
  const [copied, setCopied] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const theme = useTuringStore((s) => s.theme);
  const [imageTheme, setImageTheme] = useState<'light' | 'dark'>(theme);
  const [highlightCurrentStep, setHighlightCurrentStep] = useState(false);

  const { content: exportContent, error: textExportError } = useMemo(() => {
    let content = '';
    try {
      if (isExportModalOpen) {
        switch (activeTab) {
          case 'json':
            content = exportProjectToJSON(project);
            break;
          case 'latex':
            content = exportToLaTeX(project, language);
            break;
          case 'tikz':
            content = exportToTikZ(project, language);
            break;
          case 'plantuml':
            content = exportToPlantUML(project);
            break;
          case 'markdown':
            content = exportToMarkdown(project, language);
            break;
        }
      }
      return { content };
    } catch (error) {
      return { content: '', error: error instanceof Error ? error.message : String(error) };
    }
  }, [activeTab, isExportModalOpen, language, project]);

  if (!isExportModalOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(exportContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadText = () => {
    let filename = `${project.name.replace(/\s+/g, '_')}`;
    let mime = 'text/plain';

    if (activeTab === 'json') {
      filename += '.json';
      mime = 'application/json';
    } else if (activeTab === 'latex' || activeTab === 'tikz') {
      filename += '.tex';
    } else if (activeTab === 'plantuml') {
      filename += '.puml';
    } else if (activeTab === 'markdown') {
      filename += '.md';
    }

    const blob = new Blob([exportContent], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportImage = async (format: 'png' | 'svg') => {
    try {
      setExportError(null);
      setIsCapturing(true);
      const dataUrl = await exportDiagramImage({
        format,
        filename: `${project.name.replace(/\s+/g, '_')}_diagram`,
        theme: imageTheme,
        highlightCurrentStep,
      });
      if (!dataUrl) {
        setExportError(t('Не удалось сформировать {0} снимок холста.', format.toUpperCase()));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setExportError(t('Ошибка при экспорте {0}: {1}', format.toUpperCase(), msg));
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <RightDrawer id="export-drawer" label={t('Экспорт проекта и отчётов')} onClose={closeExport}>
      {/* Modal Header */}
      <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {t('Экспорт проекта и отчётов')}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t(
                'JSON — формат для импорта проекта. Остальные форматы предназначены для отчётов и изображений.'
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeExport}
          aria-label={t('Закрыть экспорт')}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tab switcher */}
      <div className="flex shrink-0 flex-wrap gap-x-3 whitespace-nowrap border-b border-zinc-200 bg-zinc-50/50 px-4 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-950/50">
        <button
          type="button"
          onClick={() => setActiveTab('json')}
          className={`py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'json'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 font-semibold'
              : 'border-transparent text-sky-600 dark:text-sky-400 font-semibold hover:text-sky-800'
          }`}
        >
          <FileCode className="w-3.5 h-3.5" />
          JSON{' '}
          <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] text-sky-700 dark:bg-sky-900 dark:text-sky-200">
            {t('для импорта')}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('latex')}
          className={`py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'latex'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          LaTeX
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tikz')}
          className={`py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'tikz'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <FileCode className="w-3.5 h-3.5" />
          TikZ
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('plantuml')}
          className={`py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'plantuml'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <FileCode className="w-3.5 h-3.5" />
          PlantUML
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('markdown')}
          className={`py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'markdown'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Markdown
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('image')}
          className={`py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
            activeTab === 'image'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400 font-semibold'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          {t('Снимок (PNG / SVG)')}
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col min-h-0">
        {activeTab === 'image' ? (
          <div className="flex flex-col items-center justify-center py-10 text-center space-y-4">
            <div className="p-3 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
              <ImageIcon className="w-8 h-8" />
            </div>
            <div className="max-w-md">
              <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                {t('Графический экспорт диаграммы')}
              </h4>
              <p className="text-zinc-500 dark:text-zinc-400 text-xs mt-1">
                {t(
                  'Снимок графа состояний или операционной блок-схемы без управляющих панелей, подходящий для отчётов и презентаций.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-zinc-700 dark:text-zinc-300">
              <label className="flex items-center gap-2">
                {t('Тема диаграммы')}
                <select
                  value={imageTheme}
                  onChange={(event) => setImageTheme(event.target.value as 'light' | 'dark')}
                  className="rounded border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
                >
                  <option value="light">{t('Светлая')}</option>
                  <option value="dark">{t('Тёмная')}</option>
                </select>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={highlightCurrentStep}
                  onChange={(event) => setHighlightCurrentStep(event.target.checked)}
                />
                {t('Подсвечивать текущий шаг')}
              </label>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleExportImage('png')}
                disabled={isCapturing}
                className="flex items-center gap-1.5 px-4 py-2 rounded bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 font-semibold shadow-sm disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isCapturing ? t('Экспорт...') : t('Скачать PNG')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleExportImage('svg')}
                disabled={isCapturing}
                className="flex items-center gap-1.5 px-4 py-2 rounded bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 font-semibold disabled:opacity-40 transition-colors"
              >
                <FileBox className="w-3.5 h-3.5" />
                <span>{t('Векторный SVG')}</span>
              </button>
            </div>
            {exportError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{exportError}</p>
            )}
          </div>
        ) : textExportError ? (
          <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
            {textExportError}
          </p>
        ) : (
          <>
            <div className="relative flex-1 overflow-hidden rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 font-mono text-xs">
              <textarea
                readOnly
                value={exportContent}
                className="w-full h-full p-3 bg-transparent resize-none focus:outline-none text-zinc-800 dark:text-zinc-200 leading-relaxed font-mono select-all"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1.5 font-medium rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition-colors"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? t('Скопировано!') : t('Копировать')}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadText}
                className="flex items-center gap-1.5 px-3 py-1.5 font-semibold rounded bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 shadow-sm transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Скачать файл')}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </RightDrawer>
  );
};
