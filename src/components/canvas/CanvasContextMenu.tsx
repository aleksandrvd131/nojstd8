import React, { useLayoutEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Code2,
  Link2,
  PenTool,
  Play,
  Square,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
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
  hasBreakpoint: boolean;
  breakpointDisabled: boolean;
  onClose: () => void;
  onToggleBreakpoint: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onOpenCodeAtContextMenu: () => void;
  onOpenCodeAttachedToNode: () => void;
  onAddSubMachine: () => void;
  onAddOperationAt: (opType: OperationalNodeType, label?: string, symbolToWrite?: string) => void;
}

const buttonColors = {
  neutral:
    'border-zinc-200 bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700',
  green:
    'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50',
  red: 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50',
  amber:
    'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/50',
};

function MenuButton({
  icon: Icon,
  color = 'neutral',
  disabled = false,
  onClick,
  children,
}: {
  icon: LucideIcon;
  color?: keyof typeof buttonColors;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`mx-1.5 my-1 flex items-center gap-1.5 rounded border px-2 py-1 text-left font-medium disabled:opacity-50 ${buttonColors[color]}`}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      {children}
    </button>
  );
}

const menuSeparator = 'my-1 h-px bg-zinc-200 dark:bg-zinc-800';

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  menu,
  firstAlphabetSymbol,
  hasBreakpoint,
  breakpointDisabled,
  onClose,
  onToggleBreakpoint,
  onDeleteNode,
  onOpenCodeAtContextMenu,
  onOpenCodeAttachedToNode,
  onAddSubMachine,
  onAddOperationAt,
}) => {
  const { t } = useTranslation();
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element) return;
    const positionMenu = () => {
      const { width, height } = element.getBoundingClientRect();
      element.style.left = `${Math.max(8, Math.min(menu.screenX, window.innerWidth - width - 8))}px`;
      element.style.top = `${Math.max(8, Math.min(menu.screenY, window.innerHeight - height - 8))}px`;
    };
    positionMenu();
    window.addEventListener('resize', positionMenu);
    return () => window.removeEventListener('resize', positionMenu);
  }, [menu, t]);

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
        ref={menuRef}
        className="fixed z-50 w-52 max-w-[calc(100vw-1rem)] max-h-[calc(100vh-1rem)] overflow-y-auto py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-md text-xs"
      >
        {menu.nodeId ? (
          <>
            <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
              {t('Узел')}
            </div>
            <MenuButton
              icon={Circle}
              disabled={breakpointDisabled}
              onClick={() => onToggleBreakpoint(menu.nodeId!)}
            >
              {t(hasBreakpoint ? 'Снять точку останова' : 'Поставить точку останова')}
            </MenuButton>
            <MenuButton icon={Trash2} color="red" onClick={() => onDeleteNode(menu.nodeId!)}>
              {t('Удалить узел')}
            </MenuButton>
            <div className={menuSeparator} />
            <MenuButton icon={Link2} onClick={onOpenCodeAttachedToNode}>
              {t('Присоединить код к узлу…')}
            </MenuButton>
          </>
        ) : (
          <>
            <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
              {t('Добавить')}
            </div>
            <MenuButton icon={Code2} onClick={onOpenCodeAtContextMenu}>
              {t('Ввести код…')}
            </MenuButton>
            <div className={menuSeparator} />
            <MenuButton
              icon={Play}
              color="green"
              onClick={() => onAddOperationAt('START', 'START')}
            >
              START
            </MenuButton>
            <MenuButton
              icon={Square}
              color="red"
              onClick={() => onAddOperationAt('FINISH', 'FINISH')}
            >
              FINISH
            </MenuButton>
            <div className={menuSeparator} />
            <MenuButton icon={ArrowLeft} onClick={() => onAddOperationAt('SHIFT_L', 'l')}>
              {t('Сдвиг влево (l)')}
            </MenuButton>
            <MenuButton icon={ArrowRight} onClick={() => onAddOperationAt('SHIFT_R', 'r')}>
              {t('Сдвиг вправо (r)')}
            </MenuButton>
            <MenuButton icon={ChevronsLeft} onClick={() => onAddOperationAt('SEARCH_L', 'L')}>
              {t('Поиск влево (L)')}
            </MenuButton>
            <MenuButton icon={ChevronsRight} onClick={() => onAddOperationAt('SEARCH_R', 'R')}>
              {t('Поиск вправо (R)')}
            </MenuButton>
            <MenuButton
              icon={PenTool}
              onClick={() =>
                onAddOperationAt('WRITE_SYM', `[${firstAlphabetSymbol}]`, firstAlphabetSymbol)
              }
            >
              {t('Запись')}
            </MenuButton>
            <MenuButton icon={Boxes} color="amber" onClick={onAddSubMachine}>
              {t('Подмашина')}
            </MenuButton>
          </>
        )}
      </div>
    </>
  );
};
