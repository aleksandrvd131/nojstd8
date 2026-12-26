import { useTranslation } from '../../i18n/useTranslation';
import React, { createContext, memo, useContext, useState, useRef, useEffect } from 'react';
import { getRootExecutionEdgeId } from '../../engine/simulator';
import { isWildcardRule } from '../../engine/transpiler';
import { attachWireEndpoints, roundedWire, type Wire } from '../../engine/wireLayout';
import {
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  Position,
  getBezierPath,
  useStore,
} from '@xyflow/react';
import { CustomEdgeData, EdgeRuleItem } from '../../types/turing';
import { useTuringStore } from '../../store/useTuringStore';
import { useShallow } from 'zustand/react/shallow';
import { Plus, X, GripVertical } from 'lucide-react';
import clsx from 'clsx';
import { ReadOnlyDiagram } from './ReadOnlyDiagram';

export const CanvasEdgeLabels = createContext<'all' | 'visible' | 'selected'>('all');

export const CustomTransitionEdge = memo(
  ({
    id,
    source,
    target,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    data,
    selected,
    markerEnd,
  }: EdgeProps) => {
    const { t } = useTranslation();
    const edgeData = data as unknown as CustomEdgeData;
    const execution = useContext(ReadOnlyDiagram);
    const labelDetail = useContext(CanvasEdgeLabels);
    const [isRootActive, isStoreSelected, hideEdgeRules] = useTuringStore(
      useShallow((s) => [
        !execution && getRootExecutionEdgeId(s.runtime) === id,
        !execution && s.selectedEdgeId === id,
        s.hideEdgeRules,
      ])
    );
    const isActive = execution ? execution.edgeId === id : isRootActive;
    const {
      setSelectedEdgeId,
      setSelectedNodeId,
      openRuleModal,
      deleteEdgeRule,
      updateEdgeLabelOffset,
    } = useTuringStore.getState();
    const isSelected = !execution && Boolean(selected || isStoreSelected);

    const wire = edgeData?.wire as Wire | undefined;
    const isSelfLoop = source === target;
    const isBiDirectional = !!edgeData?.isBiDirectional;

    let edgePath: string;
    let labelX: number;
    let labelY: number;

    if (wire && wire.points.length >= 2) {
      edgePath = roundedWire(
        attachWireEndpoints(wire.points, { x: sourceX, y: sourceY }, { x: targetX, y: targetY })
      );
      labelX = wire.label.x;
      labelY = wire.label.y;
    } else if (isSelfLoop && sourcePosition === targetPosition) {
      const loopHeight = 70;
      const loopWidth = 40;
      if (sourcePosition === Position.Bottom) {
        edgePath = `M ${sourceX - 12} ${sourceY} C ${sourceX - loopWidth} ${
          sourceY + loopHeight
        }, ${sourceX + loopWidth} ${sourceY + loopHeight}, ${sourceX + 12} ${sourceY}`;
        labelX = sourceX;
        labelY = sourceY + loopHeight - 8;
      } else if (sourcePosition === Position.Left) {
        edgePath = `M ${sourceX} ${sourceY - 12} C ${sourceX - loopHeight} ${
          sourceY - loopWidth
        }, ${sourceX - loopHeight} ${sourceY + loopWidth}, ${sourceX} ${sourceY + 12}`;
        labelX = sourceX - loopHeight + 8;
        labelY = sourceY;
      } else if (sourcePosition === Position.Right) {
        edgePath = `M ${sourceX} ${sourceY - 12} C ${sourceX + loopHeight} ${
          sourceY - loopWidth
        }, ${sourceX + loopHeight} ${sourceY + loopWidth}, ${sourceX} ${sourceY + 12}`;
        labelX = sourceX + loopHeight - 8;
        labelY = sourceY;
      } else {
        edgePath = `M ${sourceX - 12} ${sourceY} C ${sourceX - loopWidth} ${
          sourceY - loopHeight
        }, ${sourceX + loopWidth} ${sourceY - loopHeight}, ${sourceX + 12} ${sourceY}`;
        labelX = sourceX;
        labelY = sourceY - loopHeight + 8;
      }
    } else if (isBiDirectional) {
      const dx = targetX - sourceX;
      const dy = targetY - sourceY;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const curvature = 36;

      const midX = (sourceX + targetX) / 2 + nx * curvature;
      const midY = (sourceY + targetY) / 2 + ny * curvature;

      edgePath = `M ${sourceX} ${sourceY} Q ${midX} ${midY} ${targetX} ${targetY}`;
      labelX = midX;
      labelY = midY;
    } else {
      const [bezierPath, bx, by] = getBezierPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
      });
      edgePath = bezierPath;
      labelX = bx;
      labelY = by;
    }

    const allRules: EdgeRuleItem[] = edgeData?.rules || [];
    const wildcard = allRules.find(isWildcardRule);
    const rules = wildcard ? [wildcard] : allRules;

    const handleRuleClick = (e: React.MouseEvent, rule: EdgeRuleItem) => {
      e.stopPropagation();
      openRuleModal({
        edgeId: id,
        sourceNodeId: source,
        targetNodeId: target,
        ruleId: rule.id,
      });
    };

    const handleAddRuleClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      openRuleModal({
        edgeId: id,
        sourceNodeId: source,
        targetNodeId: target,
      });
    };

    const handleDeleteRule = (e: React.MouseEvent, ruleId: string) => {
      e.stopPropagation();
      deleteEdgeRule(id, ruleId);
    };

    const { x: savedX = 0, y: savedY = 0 } = edgeData?.labelOffset ?? {};
    const [offset, setOffset] = useState({ x: savedX, y: savedY });
    const latestOffsetRef = useRef(offset);
    useEffect(() => {
      const next = { x: savedX, y: savedY };
      setOffset(next);
      latestOffsetRef.current = next;
    }, [savedX, savedY]);

    const dragRef = useRef<{
      startX: number;
      startY: number;
      originX: number;
      originY: number;
      moved: boolean;
    } | null>(null);

    const handleDragStart = (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('button, .group\\/pill')) return;
      e.stopPropagation();
      e.preventDefault();
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        originX: offset.x,
        originY: offset.y,
        moved: false,
      };

      const onMouseMove = (moveEvent: MouseEvent) => {
        if (!dragRef.current) return;
        const dx = moveEvent.clientX - dragRef.current.startX;
        const dy = moveEvent.clientY - dragRef.current.startY;
        if (Math.abs(dx) >= 3 || Math.abs(dy) >= 3) {
          dragRef.current.moved = true;
        }
        const nextOffset = {
          x: dragRef.current.originX + dx,
          y: dragRef.current.originY + dy,
        };
        latestOffsetRef.current = nextOffset;
        setOffset(nextOffset);
      };

      const onMouseUp = () => {
        const wasMoved = dragRef.current?.moved ?? false;
        dragRef.current = null;
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        if (wasMoved) {
          updateEdgeLabelOffset(id, latestOffsetRef.current);
        } else {
          setSelectedEdgeId(id);
          setSelectedNodeId(null);
        }
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    const showActionWindow = !execution && (isSelected || isActive);
    const labelVisible = useStore(({ transform: [x, y, zoom], width, height }) => {
      if (labelDetail === 'all' || isSelected || isActive || dragRef.current) return true;
      if (labelDetail === 'selected' || hideEdgeRules) return false;
      const screenX = x + (labelX + offset.x) * zoom;
      const screenY = y + (labelY + offset.y) * zoom;
      // Include the label's overhang even if each rule wraps onto its own row.
      const paddingX = 140 * zoom;
      const paddingY = Math.max(140, rules.length * 14 + 20) * zoom;
      return (
        screenX >= -paddingX &&
        screenX <= width + paddingX &&
        screenY >= -paddingY &&
        screenY <= height + paddingY
      );
    });
    const showEdgeLabel = execution
      ? rules.length > 0 && (!hideEdgeRules || isActive)
      : labelVisible && (!hideEdgeRules || isSelected);

    return (
      <>
        <BaseEdge
          id={id}
          className={isActive ? 'export-active-edge' : undefined}
          path={edgePath}
          markerEnd={markerEnd}
          interactionWidth={execution ? 0 : 24}
          style={{
            stroke: isActive ? '#f59e0b' : isSelected ? '#0284c7' : '#71717a',
            strokeWidth: isActive ? 2.5 : isSelected ? 2 : 1.5,
            strokeDasharray: isActive ? '5 4' : undefined,
            cursor: execution ? undefined : 'pointer',
            transition: 'stroke 0.15s, stroke-width 0.15s',
          }}
        />

        {showEdgeLabel && (
          <EdgeLabelRenderer>
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX + offset.x}px,${labelY + offset.y}px)`,
                pointerEvents: execution ? 'none' : 'all',
              }}
              className="flex items-center justify-center z-20"
            >
              <div
                onMouseDown={execution ? undefined : handleDragStart}
                data-export-active-label={isActive ? '' : undefined}
                className={clsx(
                  'flex max-w-[240px] flex-wrap items-center justify-center gap-1 rounded-full border bg-white/95 px-1.5 py-1 shadow-sm dark:bg-zinc-900/95 select-none',
                  !execution && 'cursor-move',
                  showActionWindow
                    ? 'border-sky-400 dark:border-sky-500'
                    : 'border-zinc-200/90 dark:border-zinc-700'
                )}
                title={execution ? undefined : t('Окно действий перехода. Перетащите для смещения')}
              >
                {showActionWindow && (
                  <div
                    data-export-control=""
                    className="flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-grab active:cursor-grabbing px-0.5"
                    title={t('Перетащите окно действий')}
                  >
                    <GripVertical className="w-3 h-3" />
                  </div>
                )}
                {rules.map((rule) => {
                  const text = isWildcardRule(rule)
                    ? '*'
                    : rule.isComplement
                      ? `¬${rule.readSymbol}`
                      : rule.readSymbol;
                  const isActiveRule = isActive && (!execution || execution.ruleId === rule.id);

                  return (
                    <div
                      key={rule.id}
                      data-export-active-rule={isActiveRule ? '' : undefined}
                      onClick={execution ? undefined : (e) => handleRuleClick(e, rule)}
                      className={clsx(
                        'group/pill flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-mono font-medium transition-colors',
                        !execution && 'cursor-pointer',
                        isActiveRule
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 font-bold'
                          : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                      )}
                      title={execution ? undefined : t('Нажмите для редактирования правила')}
                    >
                      <span>{text}</span>
                      {!execution && (
                        <button
                          data-export-control=""
                          type="button"
                          onClick={(e) => handleDeleteRule(e, rule.id)}
                          className="opacity-0 group-hover/pill:opacity-100 text-zinc-400 hover:text-rose-500 transition-opacity ml-0.5"
                          title={t('Удалить правило')}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {!execution && (
                  <button
                    data-export-control=""
                    type="button"
                    onClick={handleAddRuleClick}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                    title={t('Добавить правило перехода')}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </EdgeLabelRenderer>
        )}
      </>
    );
  }
);

CustomTransitionEdge.displayName = 'CustomTransitionEdge';
