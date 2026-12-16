import React from 'react';
import {
  Play,
  LayoutGrid,
  ArrowLeft,
  ArrowRight,
  ChevronsLeft,
  ChevronsRight,
  PenTool,
  Boxes,
  Square,
  Undo2,
  Redo2,
  Code2,
  MousePointer2,
  Trash2,
} from 'lucide-react';
import type { Connection } from '@xyflow/react';
import { useTranslation } from '../../i18n/useTranslation';
import { pinnedSide, sides } from '../../engine/ports';
import type { OperationalNodeType, SubMachine, TuringEdge } from '../../types/turing';

interface CanvasToolbarProps {
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  hasGraphContent: boolean;
  onRequestClearCanvas: () => void;
  firstAlphabetSymbol: string;
  firstSubMachine?: SubMachine;
  insertionType?: OperationalNodeType;
  onChooseInsertion: (
    opType: OperationalNodeType,
    label: string,
    symbolToWrite?: string,
    subMachine?: SubMachine
  ) => void;
  onToggleCodePanel: () => void;
  onAutoLayout: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  chosenEdge?: TuringEdge;
  onReconnectEdge: (edgeId: string, connection: Connection, moved: 'source' | 'target') => void;
}

export const CanvasToolbar: React.FC<CanvasToolbarProps> = ({
  selectionMode,
  onToggleSelectionMode,
  hasGraphContent,
  onRequestClearCanvas,
  firstAlphabetSymbol,
  firstSubMachine,
  insertionType,
  onChooseInsertion,
  onToggleCodePanel,
  onAutoLayout,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  chosenEdge,
  onReconnectEdge,
}) => {
  const { t } = useTranslation();

  return (
    <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1 p-1 rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-600 shadow-md text-xs">
      <button
        type="button"
        aria-pressed={selectionMode}
        onClick={onToggleSelectionMode}
        title={t('Режим выделения: выделите узлы правой кнопкой мыши, затем перетащите левой')}
        className={`flex items-center gap-1 rounded border px-2 py-1 font-medium ${
          selectionMode
            ? 'border-sky-500 bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200'
            : 'border-zinc-200 bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
        }`}
      >
        <MousePointer2 className="h-3.5 w-3.5" /> {t('Выделение')}
      </button>
      <button
        type="button"
        disabled={!hasGraphContent}
        onClick={onRequestClearCanvas}
        title={t('Очистить холст')}
        className="flex items-center gap-1 rounded border border-zinc-200 bg-zinc-100 px-2 py-1 font-medium text-zinc-700 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-rose-950 dark:hover:text-rose-300"
      >
        <Trash2 className="h-3.5 w-3.5" /> {t('Очистить')}
      </button>

      <button
        type="button"
        aria-pressed={insertionType === 'START'}
        onClick={() => onChooseInsertion('START', 'START')}
        className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-800 transition-colors"
        title={t('Точка входа START')}
      >
        <Play className="w-3 h-3 fill-current" />
        <span>START</span>
      </button>
      <button
        type="button"
        aria-pressed={insertionType === 'SHIFT_L'}
        onClick={() => onChooseInsertion('SHIFT_L', 'l')}
        className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
        title={t('Сдвиг влево на 1 ячейку (l)')}
      >
        <ArrowLeft className="w-3 h-3" />
        <span>l</span>
      </button>
      <button
        type="button"
        aria-pressed={insertionType === 'SHIFT_R'}
        onClick={() => onChooseInsertion('SHIFT_R', 'r')}
        className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
        title={t('Сдвиг вправо на 1 ячейку (r)')}
      >
        <ArrowRight className="w-3 h-3" />
        <span>r</span>
      </button>
      <button
        type="button"
        aria-pressed={insertionType === 'SEARCH_L'}
        onClick={() => onChooseInsertion('SEARCH_L', 'L')}
        className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
        title={t('Поиск влево до пробела (L)')}
      >
        <ChevronsLeft className="w-3 h-3" />
        <span>L</span>
      </button>
      <button
        type="button"
        aria-pressed={insertionType === 'SEARCH_R'}
        onClick={() => onChooseInsertion('SEARCH_R', 'R')}
        className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
        title={t('Поиск вправо до пробела (R)')}
      >
        <ChevronsRight className="w-3 h-3" />
        <span>R</span>
      </button>
      <button
        type="button"
        aria-pressed={insertionType === 'WRITE_SYM'}
        onClick={() =>
          onChooseInsertion('WRITE_SYM', `[${firstAlphabetSymbol}]`, firstAlphabetSymbol)
        }
        className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
        title={t('Запись символа')}
      >
        <PenTool className="w-3 h-3" />
        <span>[a]</span>
      </button>
      <button
        type="button"
        aria-pressed={insertionType === 'COMPLEX_MACHINE'}
        onClick={() =>
          onChooseInsertion(
            'COMPLEX_MACHINE',
            firstSubMachine ? firstSubMachine.code || firstSubMachine.name : t('Подмашина'),
            undefined,
            firstSubMachine
          )
        }
        className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300 dark:border-amber-800 transition-colors"
        title={t('Вызов подмашины')}
      >
        <Boxes className="w-3 h-3" />
        <span>{t('Подмашина')}</span>
      </button>
      <button
        type="button"
        aria-pressed={insertionType === 'FINISH'}
        onClick={() => onChooseInsertion('FINISH', 'FINISH')}
        className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-800 transition-colors"
        title={t('Точка останова FINISH')}
      >
        <Square className="w-3 h-3" />
        <span>FINISH</span>
      </button>

      <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

      <button
        type="button"
        onClick={onToggleCodePanel}
        className="flex items-center gap-1.5 rounded px-2 py-1 text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
        title={t('Создать или вставить цепочку блоков из кода')}
      >
        <Code2 className="h-3.5 w-3.5" />
        <span>{t('Код')}</span>
      </button>

      <button
        type="button"
        onClick={onAutoLayout}
        className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition-colors"
        title={t('Автоматически расположить узлы (Dagre)')}
      >
        <LayoutGrid className="w-3.5 h-3.5 text-zinc-500" />
        <span>{t('Раскладка')}</span>
      </button>

      <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        className="p-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        title={t('Отменить изменение графа (U / Ctrl+Z)')}
        aria-label={t('Отменить изменение графа')}
      >
        <Undo2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        className="p-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        title={t('Повторить изменение графа (R / Ctrl+Shift+Z)')}
        aria-label={t('Повторить изменение графа')}
      >
        <Redo2 className="w-3.5 h-3.5" />
      </button>

      {chosenEdge && (
        <>
          <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />
          {(['source', 'target'] as const).map((end) => (
            <label
              key={end}
              className="flex items-center gap-1 px-1 text-[11px] text-zinc-600 dark:text-zinc-300"
            >
              <span>{end === 'source' ? t('Выход') : t('Вход')}</span>
              <select
                value={pinnedSide(chosenEdge, end) ?? ''}
                onChange={(event) => {
                  onReconnectEdge(
                    chosenEdge.id,
                    {
                      source: chosenEdge.source,
                      target: chosenEdge.target,
                      sourceHandle: chosenEdge.sourceHandle ?? null,
                      targetHandle: chosenEdge.targetHandle ?? null,
                      [`${end}Handle`]: event.target.value || null,
                    },
                    end
                  );
                }}
                className="rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-1 py-0.5 text-[11px]"
              >
                <option value="">{t('Авто')}</option>
                {sides.map((side, i) => (
                  <option key={side} value={side}>
                    {[t('Слева'), t('Справа'), t('Сверху'), t('Снизу')][i]}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </>
      )}
    </div>
  );
};
