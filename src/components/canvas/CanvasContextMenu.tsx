import React from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import type { OperationalNodeType } from '../../types/turing';

export interface CanvasContextMenuState {
  screenX: number;
  screenY: number;
  flowX: number;
  flowY: number;
  nodeId?: string;
}

interface CanvasContextMenuProps {
  menu: CanvasContextMenuState;
  firstAlphabetSymbol: string;
  onClose: () => void;
  onDeleteNode: (nodeId: string) => void;
  onOpenCodeAtContextMenu: () => void;
  onOpenCodeAttachedToNode: () => void;
  onOpenFunctionDialog: (position: { x: number; y: number }) => void;
  onAddOperationAt: (opType: OperationalNodeType, label?: string, symbolToWrite?: string) => void;
}

const menuItemClass =
  'block w-full px-3 py-1.5 text-left text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800';

const menuSeparator = 'my-1 h-px bg-zinc-200 dark:bg-zinc-800';

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  menu,
  firstAlphabetSymbol,
  onClose,
  onDeleteNode,
  onOpenCodeAtContextMenu,
  onOpenCodeAttachedToNode,
  onOpenFunctionDialog,
  onAddOperationAt,
}) => {
  const { t } = useTranslation();

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        onMouseDown={onClose}
        onContextMenu={(event) => {
          event.preventDefault();
          onClose();
        }}
      />
      <div
        className="fixed z-50 w-52 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-md text-xs"
        style={{
          left: Math.min(menu.screenX, window.innerWidth - 220),
          top: Math.min(menu.screenY, window.innerHeight - 320),
        }}
      >
        {menu.nodeId ? (
          <>
            <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
              {t('Узел')}
            </div>
            <button
              type="button"
              className={`${menuItemClass} text-red-600 dark:text-red-400`}
              onClick={() => onDeleteNode(menu.nodeId!)}
            >
              {t('Удалить узел')}
            </button>
            <div className={menuSeparator} />
            <button type="button" className={menuItemClass} onClick={onOpenCodeAtContextMenu}>
              {t('Ввести код…')}
            </button>
            <button type="button" className={menuItemClass} onClick={onOpenCodeAttachedToNode}>
              {t('Присоединить код к узлу…')}
            </button>
          </>
        ) : (
          <>
            <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
              {t('Добавить')}
            </div>
            <button type="button" className={menuItemClass} onClick={onOpenCodeAtContextMenu}>
              {t('Ввести код…')}
            </button>
            <div className={menuSeparator} />
            <button
              type="button"
              className={menuItemClass}
              onClick={() => onAddOperationAt('START', 'START')}
            >
              START
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => onAddOperationAt('FINISH', 'FINISH')}
            >
              FINISH
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => onOpenFunctionDialog({ x: menu.flowX, y: menu.flowY })}
            >
              {t('Добавить функцию из проекта…')}
            </button>
            <div className={menuSeparator} />
            <button
              type="button"
              className={menuItemClass}
              onClick={() => onAddOperationAt('SHIFT_L', 'l')}
            >
              {t('Сдвиг влево (l)')}
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => onAddOperationAt('SHIFT_R', 'r')}
            >
              {t('Сдвиг вправо (r)')}
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => onAddOperationAt('SEARCH_L', 'L')}
            >
              {t('Поиск влево (L)')}
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => onAddOperationAt('SEARCH_R', 'R')}
            >
              {t('Поиск вправо (R)')}
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() =>
                onAddOperationAt('WRITE_SYM', `[${firstAlphabetSymbol}]`, firstAlphabetSymbol)
              }
            >
              {t('Запись «')}
              {firstAlphabetSymbol}»
            </button>
          </>
        )}
      </div>
    </>
  );
};
