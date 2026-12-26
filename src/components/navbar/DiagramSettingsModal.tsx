import { useTranslation } from '../../i18n/useTranslation';
import React, { useCallback } from 'react';
import { isPlaybackActive, useActiveProject, useTuringStore } from '../../store/useTuringStore';
import { CanvasBackgroundVariant } from '../../store/types';
import { INPUT_HEAD_POSITIONS, type InputHeadPosition } from '../../types/turing';
import { RightDrawer } from '../sidebar/RightDrawer';
import { X, Sun, Moon, SlidersHorizontal, RotateCcw, Grid, CircleDot, EyeOff } from 'lucide-react';

interface SettingSwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const SettingSwitchRow: React.FC<SettingSwitchRowProps> = ({
  label,
  description,
  checked,
  onChange,
}) => (
  <div className="flex items-center justify-between gap-3 py-2.5">
    <div className="min-w-0">
      <div className="font-medium text-zinc-900 dark:text-zinc-100">{label}</div>
      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="flex-shrink-0 p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
    >
      <span
        className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
          checked ? 'bg-sky-500' : 'bg-zinc-300 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  </div>
);

const BACKGROUND_OPTIONS: {
  value: CanvasBackgroundVariant;
  label: string;
  icon: React.ReactNode;
}[] = [
  { value: 'dots', label: 'Точки', icon: <CircleDot className="w-3.5 h-3.5" /> },
  { value: 'lines', label: 'Сетка', icon: <Grid className="w-3.5 h-3.5" /> },
  { value: 'none', label: 'Без фона', icon: <EyeOff className="w-3.5 h-3.5" /> },
];

const inputHeadLabels: Record<InputHeadPosition, string> = {
  'before-input': 'Пустая ячейка перед вводом',
  'first-symbol': 'Первый символ',
  'last-symbol': 'Последний символ',
  'after-input': 'Пустая ячейка после ввода',
};

export const DiagramSettingsModal: React.FC = () => {
  const { language, t } = useTranslation();
  const { inputHeadPosition } = useActiveProject();
  const setInputHeadPosition = useTuringStore((s) => s.setInputHeadPosition);
  const tapeLocked = useTuringStore(isPlaybackActive);
  const setLanguage = useTuringStore((s) => s.setLanguage);
  const isSettingsModalOpen = useTuringStore((s) => s.isSettingsModalOpen);
  const setSettingsModalOpen = useTuringStore((s) => s.setSettingsModalOpen);
  const theme = useTuringStore((s) => s.theme);
  const setTheme = useTuringStore((s) => s.setTheme);
  const hideEdgeRules = useTuringStore((s) => s.hideEdgeRules);
  const setHideEdgeRules = useTuringStore((s) => s.setHideEdgeRules);
  const hideNodeDescriptions = useTuringStore((s) => s.hideNodeDescriptions);
  const setHideNodeDescriptions = useTuringStore((s) => s.setHideNodeDescriptions);
  const showMiniMap = useTuringStore((s) => s.showMiniMap);
  const setShowMiniMap = useTuringStore((s) => s.setShowMiniMap);
  const showCanvasControls = useTuringStore((s) => s.showCanvasControls);
  const setShowCanvasControls = useTuringStore((s) => s.setShowCanvasControls);
  const canvasBackground = useTuringStore((s) => s.canvasBackground);
  const setCanvasBackground = useTuringStore((s) => s.setCanvasBackground);
  const newYearAppearance = useTuringStore((s) => s.newYearAppearance);
  const setNewYearAppearance = useTuringStore((s) => s.setNewYearAppearance);
  const resetCosmeticSettings = useTuringStore((s) => s.resetCosmeticSettings);

  const closeSettings = useCallback(() => setSettingsModalOpen(false), [setSettingsModalOpen]);

  if (!isSettingsModalOpen) return null;

  return (
    <RightDrawer id="settings-drawer" label={t('Настройки')} onClose={closeSettings}>
      {/* Header */}
      <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{t('Настройки')}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t('Интерфейс и параметры запуска')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeSettings}
          aria-label={t('Закрыть настройки')}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4">
        <label className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t('Язык интерфейса')}
          </span>
          <select
            value={language}
            onChange={(event) => setLanguage(event.target.value === 'en' ? 'en' : 'ru')}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-700 dark:bg-zinc-800"
          >
            <option value="ru" lang="ru">
              Русский
            </option>
            <option value="en" lang="en">
              English
            </option>
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t('Начальная позиция головки')}
          </span>
          <select
            value={inputHeadPosition ?? ''}
            disabled={tapeLocked}
            onChange={(event) => {
              const position = INPUT_HEAD_POSITIONS.find((value) => value === event.target.value);
              if (position) setInputHeadPosition(position);
            }}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800"
          >
            {inputHeadPosition === undefined && (
              <option value="" disabled>
                {t('Как раньше: в тестах — первый символ')}
              </option>
            )}
            {INPUT_HEAD_POSITIONS.map((position) => (
              <option key={position} value={position}>
                {t(inputHeadLabels[position])}
              </option>
            ))}
          </select>
        </label>
        {/* Theme selector */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
            {t('Тема оформления')}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md border font-medium transition-colors ${
                theme === 'light'
                  ? 'bg-sky-500/10 border-sky-500 text-sky-700 dark:text-sky-300'
                  : 'bg-zinc-50 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-600'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>{t('Светлая')}</span>
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md border font-medium transition-colors ${
                theme === 'dark'
                  ? 'bg-sky-500/10 border-sky-500 text-sky-700 dark:text-sky-300'
                  : 'bg-zinc-50 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-600'
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-sky-400" />
              <span>{t('Тёмная')}</span>
            </button>
          </div>
        </div>

        {/* Canvas background selector */}
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2">
            {t('Фон холста')}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {BACKGROUND_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={canvasBackground === opt.value}
                onClick={() => setCanvasBackground(opt.value)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md border font-medium transition-colors ${
                  canvasBackground === opt.value
                    ? 'bg-sky-500/10 border-sky-500 text-sky-700 dark:text-sky-300'
                    : 'bg-zinc-50 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-600'
                }`}
              >
                {opt.icon}
                <span>{t(opt.label)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800 pt-1">
          <SettingSwitchRow
            label={t('Новогоднее оформление')}
            description={t('Значок 2027 и снежинки на фоне холста')}
            checked={newYearAppearance}
            onChange={setNewYearAppearance}
          />
          <SettingSwitchRow
            label={t('Скрывать правила переходов')}
            description={t('Показывать условия на рёбрах только при выборе перехода')}
            checked={hideEdgeRules}
            onChange={setHideEdgeRules}
          />
          <SettingSwitchRow
            label={t('Скрывать описания узлов')}
            description={t('Убирать поясняющий текст под названиями узлов на холсте')}
            checked={hideNodeDescriptions}
            onChange={setHideNodeDescriptions}
          />
          <SettingSwitchRow
            label={t('Показывать миникарту')}
            description={t('Панель навигации в правом нижнем углу холста')}
            checked={showMiniMap}
            onChange={setShowMiniMap}
          />
          <SettingSwitchRow
            label={t('Показывать панель масштаба')}
            description={t('Кнопки масштабирования и центрирования на холсте')}
            checked={showCanvasControls}
            onChange={setShowCanvasControls}
          />
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 flex shrink-0 items-center justify-between">
        <button
          type="button"
          onClick={resetCosmeticSettings}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('Сбросить оформление')}</span>
        </button>
        <button
          type="button"
          onClick={closeSettings}
          className="px-4 py-1.5 rounded font-semibold bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 transition-colors"
        >
          {t('Готово')}
        </button>
      </div>
    </RightDrawer>
  );
};
