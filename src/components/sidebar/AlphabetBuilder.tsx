import { useTranslation } from '../../i18n/useTranslation';
import React, { useCallback, useState } from 'react';
import {
  isPlaybackActive,
  useTuringStore,
  useActiveProject,
  ALPHABET_PRESETS,
} from '../../store/useTuringStore';
import { BlankSymbolType } from '../../types/turing';
import { X, Plus, Trash2, Edit3, Check, BookOpen, AlertCircle } from 'lucide-react';
import { RightDrawer } from './RightDrawer';

const RESERVED_SYMBOLS = new Set(['L', 'R', 'N', '<', '>', '.']);

export const AlphabetBuilder: React.FC = () => {
  const { t } = useTranslation();
  const isAlphabetModalOpen = useTuringStore((s) => s.isAlphabetModalOpen);
  const setAlphabetModalOpen = useTuringStore((s) => s.setAlphabetModalOpen);
  const closeAlphabet = useCallback(() => setAlphabetModalOpen(false), [setAlphabetModalOpen]);
  const setAlphabetSymbols = useTuringStore((s) => s.setAlphabetSymbols);
  const setBlankSymbol = useTuringStore((s) => s.setBlankSymbol);
  const applyAlphabetPreset = useTuringStore((s) => s.applyAlphabetPreset);
  const refactorSymbol = useTuringStore((s) => s.refactorSymbol);
  const tapeLocked = useTuringStore(isPlaybackActive);

  const project = useActiveProject();
  const { symbols, blankSymbol } = project.alphabet;

  const [newChar, setNewChar] = useState('');
  const [presetInput, setPresetInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Rename / Refactor state
  const [editingSymbol, setEditingSymbol] = useState<string | null>(null);
  const [renamedValue, setRenamedValue] = useState('');

  if (!isAlphabetModalOpen) return null;

  const handleImportPreset = (event: React.FormEvent) => {
    event.preventDefault();
    const presetSymbols = presetInput.split(',');
    if (presetSymbols.some((symbol) => !symbol || /[\s\p{Cc}]/u.test(symbol))) {
      setErrorMessage(t('Введите символы через запятую, без пробелов и пустых элементов.'));
      return;
    }

    const seen = new Set<string>([blankSymbol]);
    for (const symbol of presetSymbols) {
      if (RESERVED_SYMBOLS.has(symbol)) {
        setErrorMessage(t("Символ '{0}' зарезервирован.", symbol));
        return;
      }
      if (seen.has(symbol)) {
        setErrorMessage(t("Символ '{0}' повторяется или совпадает с пустым символом.", symbol));
        return;
      }
      seen.add(symbol);
    }

    setAlphabetSymbols(presetSymbols);
    setPresetInput('');
    setEditingSymbol(null);
    setErrorMessage(null);
  };

  const handleAddSymbol = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = newChar.trim();
    if (!trimmed) return;

    if (RESERVED_SYMBOLS.has(trimmed)) {
      setErrorMessage(
        t("Символ '{0}' зарезервирован для команд сдвига (L, R, N, <, >, .).", trimmed)
      );
      return;
    }

    if (trimmed === blankSymbol) {
      setErrorMessage(t("Символ '{0}' уже используется как пустой символ.", trimmed));
      return;
    }

    if (symbols.includes(trimmed)) {
      setErrorMessage(t("Символ '{0}' уже есть в алфавите.", trimmed));
      return;
    }

    setAlphabetSymbols([...symbols, trimmed]);
    setNewChar('');
  };

  const handleRemoveSymbol = (sym: string) => {
    if (symbols.length <= 1) {
      setErrorMessage(t('В алфавите должен оставаться как минимум один рабочий символ.'));
      return;
    }
    setAlphabetSymbols(symbols.filter((s) => s !== sym));
  };

  const handleStartRename = (sym: string) => {
    setEditingSymbol(sym);
    setRenamedValue(sym);
    setErrorMessage(null);
  };

  const handleSaveRename = (oldSym: string) => {
    const trimmed = renamedValue.trim();
    if (!trimmed || trimmed === oldSym) {
      setEditingSymbol(null);
      return;
    }

    if (RESERVED_SYMBOLS.has(trimmed)) {
      setErrorMessage(t("Символ '{0}' зарезервирован.", trimmed));
      return;
    }

    if (symbols.includes(trimmed) && trimmed !== oldSym) {
      setErrorMessage(t("Символ '{0}' уже присутствует в алфавите.", trimmed));
      return;
    }

    refactorSymbol(oldSym, trimmed);
    setEditingSymbol(null);
  };

  return (
    <RightDrawer
      id="alphabet-drawer"
      label={t('Конструктор & Валидатор Алфавита')}
      onClose={closeAlphabet}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 p-5 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {t('Конструктор & Валидатор Алфавита')}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t('Внешний алфавит ленты с авторефакторингом правил')}
            </p>
          </div>
        </div>
        <button
          onClick={closeAlphabet}
          aria-label={t('Закрыть алфавит')}
          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <fieldset disabled={tapeLocked} className="min-w-0 disabled:opacity-50">
          {/* Presets */}
          <div className="mt-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              {t('Готовые академические пресеты')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(ALPHABET_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setEditingSymbol(null);
                    applyAlphabetPreset(key);
                  }}
                  className="p-2.5 text-left rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-sky-400 dark:hover:border-sky-600 hover:bg-sky-50/50 dark:hover:bg-sky-950/20 transition-all group"
                >
                  <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200 group-hover:text-sky-600">
                    {t(preset.name)}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400 mt-1 truncate">
                    {preset.symbols.join(', ')}
                  </div>
                </button>
              ))}
            </div>
            <form onSubmit={handleImportPreset} className="mt-3 flex flex-wrap items-start gap-2">
              <textarea
                rows={1}
                aria-label={t('Символы пресета через запятую')}
                placeholder="a,b,c"
                value={presetInput}
                onChange={(event) => setPresetInput(event.target.value)}
                className="min-w-0 flex-1 resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 focus:ring-2 focus:ring-sky-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
              <button
                type="submit"
                className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-500"
              >
                {t('Импортировать пресет')}
              </button>
            </form>
          </div>

          {/* Blank symbol configuration */}
          <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              {t('Обозначение пустого символа (Blank Symbol)')}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['λ', '_', '␣', 'a0'] as BlankSymbolType[]).map((blank) => (
                <button
                  key={blank}
                  type="button"
                  onClick={() => {
                    if (symbols.includes(blank)) {
                      setErrorMessage(t("Символ '{0}' уже есть в алфавите.", blank));
                      return;
                    }
                    setErrorMessage(null);
                    setBlankSymbol(blank);
                  }}
                  className={`py-2 px-3 text-sm font-mono font-bold rounded-xl border transition-all text-center ${
                    blankSymbol === blank
                      ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                      : 'bg-zinc-50 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-sky-300'
                  }`}
                >
                  {blank === '_'
                    ? t('_ (подчерк)')
                    : blank === 'λ'
                      ? t('λ (лямбда)')
                      : blank === '␣'
                        ? t('␣ (пробел)')
                        : 'a0'}
                </button>
              ))}
            </div>
          </div>

          {/* Active alphabet symbols */}
          <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              {t('Рабочие символы (')}
              {symbols.length})
            </label>

            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-2 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200 dark:border-zinc-800">
              {/* Blank symbol badge */}
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-mono font-bold">
                <span>{blankSymbol}</span>
                <span className="text-[10px] font-sans font-normal opacity-80">(blank)</span>
              </div>

              {symbols.map((sym) => {
                const isEditing = editingSymbol === sym;

                return (
                  <div
                    key={sym}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shadow-sm text-xs font-mono font-bold text-zinc-800 dark:text-zinc-100"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={renamedValue}
                          onChange={(e) => setRenamedValue(e.target.value)}
                          className="w-8 px-1 py-0.5 text-xs font-mono bg-sky-50 dark:bg-sky-950 border border-sky-500 rounded text-center"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(sym);
                            if (e.key === 'Escape') setEditingSymbol(null);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(sym)}
                          className="text-emerald-500 hover:text-emerald-600"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span>{sym}</span>
                        <button
                          type="button"
                          onClick={() => handleStartRename(sym)}
                          className="text-zinc-400 hover:text-sky-500 transition-colors"
                          title={t('Переименовать символ с авторефакторингом правил')}
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSymbol(sym)}
                          className="text-zinc-400 hover:text-rose-500 transition-colors"
                          title={t('Удалить символ')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add custom symbol input */}
            <form onSubmit={handleAddSymbol} className="flex gap-2 mt-3">
              <input
                type="text"
                placeholder={t('Добавить символ (букву, цифру, спецзнак)...')}
                value={newChar}
                onChange={(e) => setNewChar(e.target.value)}
                className="flex-1 px-3 py-2 text-xs font-mono rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-sky-600 hover:bg-sky-500 text-white shadow-sm"
              >
                <Plus className="w-4 h-4" />
                {t('Добавить')}
              </button>
            </form>
          </div>
        </fieldset>
      </div>

      {/* Footer */}
      <div className="flex shrink-0 justify-end border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={closeAlphabet}
          className="px-5 py-2 text-xs font-semibold rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-colors"
        >
          {t('Готово')}
        </button>
      </div>
    </RightDrawer>
  );
};
