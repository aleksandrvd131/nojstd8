import { useTranslation } from '../../i18n/useTranslation';
import { memo, useContext } from 'react';
import type { NodeProps } from '@xyflow/react';
import { NodePorts } from './NodePorts';
import { ReadOnlyDiagram } from './ReadOnlyDiagram';
import { OPERATION_NODE_WIDTH } from '../../engine/ports';
import { getRootExecutionNodeId } from '../../engine/simulator';
import { OperationNodeData } from '../../types/turing';
import { useTuringStore } from '../../store/useTuringStore';
import {
  ArrowLeft,
  ArrowRight,
  ChevronsLeft,
  ChevronsRight,
  PenTool,
  Boxes,
  Play,
  Square,
} from 'lucide-react';
import clsx from 'clsx';

interface OperationNodeCardProps {
  id?: string;
  nodeData: OperationNodeData;
  selected?: boolean;
}

export const OperationNodeCard = memo(({ id, nodeData, selected }: OperationNodeCardProps) => {
  const { t } = useTranslation();
  const execution = useContext(ReadOnlyDiagram);
  const isRootCurrent = useTuringStore(
    (s) => !execution && id !== undefined && getRootExecutionNodeId(s.runtime) === id
  );
  const isCurrent = execution ? id !== undefined && execution.nodeId === id : isRootCurrent;
  const hideNodeDescriptions = useTuringStore((s) => s.hideNodeDescriptions);
  const writeSymbol = useTuringStore((s) =>
    nodeData.opType === 'WRITE_SYM'
      ? nodeData.symbolToWrite || s.getActiveProject().alphabet.blankSymbol
      : undefined
  );
  const subMachine = useTuringStore((s) => {
    if (!nodeData.subMachineId) return undefined;
    return s.projects
      .find((project) => project.id === s.activeProjectId)
      ?.subMachines.find((machine) => machine.id === nodeData.subMachineId);
  });

  const isFinish = nodeData.opType === 'FINISH';

  const getOpBadge = () => {
    switch (nodeData.opType) {
      case 'START':
        return {
          icon: (
            <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 fill-current" />
          ),
          label: t('Начало'),
          code: '.',
          color: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        };
      case 'FINISH':
        return {
          icon: <Square className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 fill-current" />,
          label: t('Конец'),
          code: 'HALT',
          color: 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400',
        };
      case 'SHIFT_L':
        return {
          icon: <ArrowLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
          label: t('Сдвиг влево'),
          code: 'l',
          color: 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400',
        };
      case 'SHIFT_R':
        return {
          icon: <ArrowRight className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
          label: t('Сдвиг вправо'),
          code: 'r',
          color: 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400',
        };
      case 'SEARCH_L':
        return {
          icon: <ChevronsLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />,
          label: t('Влево на слово'),
          code: 'L',
          color: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
        };
      case 'SEARCH_R':
        return {
          icon: <ChevronsRight className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />,
          label: t('Вправо на слово'),
          code: 'R',
          color: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
        };
      case 'WRITE_SYM':
        return {
          icon: <PenTool className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />,
          label: t('Запись [{0}]', writeSymbol),
          code: `[${writeSymbol}]`,
          color: 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400',
        };
      case 'COMPLEX_MACHINE':
        return {
          icon: <Boxes className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
          label: t(
            subMachine?.description ||
              nodeData.description ||
              nodeData.subMachineName ||
              'Подмашина'
          ),
          code: subMachine?.code || '?',
          color: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
        };
      default:
        return {
          icon: null,
          label: nodeData.label,
          code: '?',
          color:
            'border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400',
        };
    }
  };

  const badge = getOpBadge();

  return (
    <div
      data-canvas-node-card={id === undefined ? undefined : ''}
      data-export-current-node={isCurrent ? '' : undefined}
      style={{ width: OPERATION_NODE_WIDTH }}
      className={clsx(
        'relative group flex min-h-9 flex-col justify-center rounded-md px-1.5 py-1.5 select-none transition-colors border cursor-grab active:cursor-grabbing',
        isCurrent
          ? 'bg-amber-500/10 dark:bg-amber-400/10 border-amber-500 dark:border-amber-400 shadow-sm ring-1 ring-amber-500/40'
          : selected
            ? 'bg-sky-50/50 dark:bg-sky-950/30 border-sky-500 ring-1 ring-sky-500/30'
            : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-500 shadow-sm',
        isFinish && 'outline outline-1 outline-offset-2 outline-rose-500/50'
      )}
    >
      {id !== undefined && <NodePorts id={id} readOnly={execution !== null} />}
      {nodeData.breakpoint === true && (
        <span
          role="img"
          aria-label={t('Точка останова')}
          title={t('Точка останова')}
          className="absolute right-1.5 top-1.5 z-10 h-2.5 w-2.5 rounded-full bg-red-500"
        />
      )}
      <div data-canvas-node-content="" className="flex items-center gap-1">
        <div className="flex-shrink-0">{badge.icon}</div>
        <div className="flex-1 min-w-0">
          <div
            className={clsx(
              'flex items-center justify-between gap-0.5',
              nodeData.breakpoint === true && 'pr-3'
            )}
          >
            <span
              title={nodeData.label || badge.label}
              className="font-mono text-xs font-bold truncate text-zinc-900 dark:text-zinc-100"
            >
              {nodeData.label || badge.label}
              {nodeData.opType !== 'START' &&
                nodeData.opType !== 'FINISH' &&
                (nodeData.repeatCount ?? 1) > 1 && <sup>{nodeData.repeatCount}</sup>}
            </span>
          </div>

          {!hideNodeDescriptions && (
            <div
              data-canvas-node-detail=""
              title={badge.label}
              className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5"
            >
              {badge.label}
            </div>
          )}
        </div>
      </div>

      {/* Discrete active execution badge */}
      {isCurrent && (
        <span
          data-export-current-badge=""
          className="absolute -top-2 right-2 px-1 py-0.5 rounded bg-amber-500 text-white font-mono text-[8px] font-bold tracking-wider shadow-sm"
        >
          ACT
        </span>
      )}
    </div>
  );
});

OperationNodeCard.displayName = 'OperationNodeCard';

export const OperationNode = memo(({ id, data, selected }: NodeProps) => (
  <OperationNodeCard id={id} nodeData={data as OperationNodeData} selected={selected} />
));

OperationNode.displayName = 'OperationNode';
