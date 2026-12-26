import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ConnectionMode,
  ControlButton,
  Controls,
  MarkerType,
  ReactFlow,
  useReactFlow,
  useStore,
  useStoreApi,
  type Rect,
} from '@xyflow/react';
import { Maximize, X } from 'lucide-react';
import clsx from 'clsx';
import { useTranslation } from '../../i18n/useTranslation';
import { getCanvasBounds, nodeBox } from '../../engine/ports';
import { useActiveProject, useTuringStore } from '../../store/useTuringStore';
import type { CallStackFrame, TuringEdge, TuringNode } from '../../types/turing';
import { ExecutionStepDetails } from '../tape/ExecutionStepDetails';
import { DiagramOverview } from './DiagramOverview';
import {
  FIT_VIEW_PADDING,
  LARGE_DIAGRAM_THRESHOLD,
  LOWEST_ZOOM,
  MAX_CANVAS_ZOOM,
  OVERVIEW_ZOOM,
} from './canvasZoom';
import { CustomTransitionEdge } from './CustomTransitionEdge';
import { PortRoles } from './NodePorts';
import { OperationNode } from './OperationNode';
import { ReadOnlyDiagram } from './ReadOnlyDiagram';
import { createOverviewScene } from './overviewScene';
import { estimateFlowNode } from './useCanvasMeasurements';
import { useDiagramRouting } from './useDiagramRouting';

const nodeTypes = { operationNode: OperationNode };
const edgeTypes = { customTransition: CustomTransitionEdge };
const defaultEdgeOptions = {
  markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: '#71717a' },
};
const emptyNodes: TuringNode[] = [];
const emptyEdges: TuringEdge[] = [];

const ExecutionDiagram = memo(function ExecutionDiagram({
  graphId,
  nodes,
  edges,
  nodeId,
  focusNodeId = nodeId,
  edgeId,
  ruleId,
  follow,
}: {
  graphId: string;
  nodes: TuringNode[];
  edges: TuringEdge[];
  nodeId?: string;
  focusNodeId?: string;
  edgeId?: string;
  ruleId?: string;
  follow: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTuringStore((s) => s.theme);
  const { edges: ports, roles, wires } = useDiagramRouting(graphId, nodes, edges, false);
  const large = nodes.length >= LARGE_DIAGRAM_THRESHOLD || edges.length >= LARGE_DIAGRAM_THRESHOLD;
  const canDrawOverview = large && typeof Path2D !== 'undefined';
  const [zoomedOut, setZoomedOut] = useState(true);
  const overview = canDrawOverview && zoomedOut;
  const handleViewportChange = ({ zoom }: { zoom: number }) => {
    if (!canDrawOverview) return;
    const next = zoom < OVERVIEW_ZOOM;
    if (next === zoomedOut) return;
    // Drop detailed cards before React Flow calculates visibility at the new zoom.
    if (next) flushSync(() => setZoomedOut(true));
    else setZoomedOut(false);
  };
  const viewNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...(large ? estimateFlowNode(node) : node),
        type: 'operationNode',
        selected: false,
        draggable: false,
        selectable: false,
        connectable: false,
        focusable: false,
      })),
    [nodes, large]
  );
  const viewEdges = useMemo(
    () =>
      edges.map((edge, index) => ({
        ...edge,
        type: 'customTransition',
        sourceHandle: ports[index].sourceHandle,
        targetHandle: ports[index].targetHandle,
        selected: false,
        selectable: false,
        reconnectable: false,
        focusable: false,
        data: edge.data && { ...edge.data, wire: wires?.get(edge.id) },
      })),
    [edges, ports, wires]
  );
  const scene = useMemo(
    () => (overview ? createOverviewScene(viewNodes, viewEdges) : undefined),
    [overview, viewNodes, viewEdges]
  );
  const execution = useMemo(() => ({ nodeId, edgeId, ruleId }), [nodeId, edgeId, ruleId]);
  const bounds = useMemo(() => getCanvasBounds(nodes), [nodes]);
  const focus = useMemo(() => {
    const node =
      follow && nodes.find((candidate) => candidate.id === focusNodeId && !candidate.hidden);
    return node ? nodeBox(node) : undefined;
  }, [follow, focusNodeId, nodes]);

  if (!bounds) {
    return <p className="p-3 text-xs text-zinc-500">{t('Нет доступной схемы для просмотра.')}</p>;
  }

  return (
    <ReadOnlyDiagram.Provider value={execution}>
      <PortRoles.Provider value={roles}>
        <ReactFlow
          id="execution-diagram"
          nodes={overview ? emptyNodes : viewNodes}
          edges={overview ? emptyEdges : viewEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          defaultEdgeOptions={defaultEdgeOptions}
          connectionMode={ConnectionMode.Loose}
          onViewportChange={handleViewportChange}
          onlyRenderVisibleElements={large}
          colorMode={theme}
          minZoom={LOWEST_ZOOM}
          maxZoom={MAX_CANVAS_ZOOM}
          deleteKeyCode={null}
          elementsSelectable={false}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesReconnectable={false}
        >
          {scene && <DiagramOverview scene={scene} dark={theme === 'dark'} execution={execution} />}
          <ExecutionDiagramControls
            bounds={bounds}
            focus={focus}
            focusNodeId={follow ? focusNodeId : undefined}
          />
        </ReactFlow>
      </PortRoles.Provider>
    </ReadOnlyDiagram.Provider>
  );
});

function ExecutionDiagramControls({
  bounds,
  focus,
  focusNodeId,
}: {
  bounds: Rect;
  focus?: Rect;
  focusNodeId?: string;
}) {
  const { t } = useTranslation();
  const { fitBounds, setCenter, viewportInitialized } = useReactFlow();
  const flow = useStoreApi();
  const viewportWidth = useStore((state) => state.width);
  const viewportHeight = useStore((state) => state.height);
  const { x, y, width, height } = bounds;
  const fit = useCallback(
    () => fitBounds({ x, y, width, height }, { padding: FIT_VIEW_PADDING }),
    [fitBounds, x, y, width, height]
  );
  const cameraReady = viewportInitialized && viewportWidth > 0 && viewportHeight > 0;
  const positioned = useRef(false);
  useEffect(() => {
    if (!cameraReady || (!focus && positioned.current)) return;
    const frame = requestAnimationFrame(() => {
      positioned.current = true;
      if (!focus) {
        void fit();
        return;
      }
      // Keep space around the active node so its adjoining transitions remain visible.
      const measured = focusNodeId
        ? flow.getState().nodeLookup.get(focusNodeId)?.measured
        : undefined;
      const nodeWidth = measured?.width || focus.width;
      const nodeHeight = measured?.height || focus.height;
      const zoom = Math.min(
        1.25,
        viewportWidth / (2.5 * nodeWidth),
        viewportHeight / (2.5 * nodeHeight)
      );
      void setCenter(focus.x + nodeWidth / 2, focus.y + nodeHeight / 2, { zoom });
    });
    return () => cancelAnimationFrame(frame);
  }, [cameraReady, fit, flow, focus, focusNodeId, setCenter, viewportWidth, viewportHeight]);

  const fitLabel = t('Вписать схему в экран');
  return (
    <Controls showFitView={false} showInteractive={false}>
      <ControlButton aria-label={fitLabel} title={fitLabel} onClick={fit}>
        <Maximize />
      </ControlButton>
    </Controls>
  );
}

export function BreakpointPreview({
  subMachineId,
  nodeId,
  onClose,
  label,
}: {
  subMachineId: string;
  nodeId: string;
  onClose: () => void;
  label?: string;
}) {
  const { t } = useTranslation();
  const project = useActiveProject();
  const machine = project.subMachines.find((candidate) => candidate.id === subMachineId);
  if (!machine) return null;

  return (
    <aside
      data-execution-view=""
      aria-label={label ?? t('Просмотр точки останова')}
      className="flex min-h-0 min-w-0 flex-col overflow-hidden border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 max-md:h-2/3 md:w-2/5 md:border-l md:border-t-0"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <h2 className="truncate text-sm font-semibold">{machine.name}</h2>
        <button
          type="button"
          aria-label={t('Закрыть')}
          onClick={onClose}
          className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden bg-zinc-50 dark:bg-zinc-950">
        <ExecutionDiagram
          key={machine.id}
          graphId={machine.id}
          nodes={machine.nodes}
          edges={machine.edges}
          focusNodeId={nodeId}
          follow
        />
      </div>
    </aside>
  );
}

export function ExecutionView({ onClose }: { onClose: () => void }) {
  const { t, message } = useTranslation();
  const project = useActiveProject();
  const runtime = useTuringStore((s) => s.runtime);
  const [pinnedStack, setPinnedStack] = useState<CallStackFrame[] | null>(null);
  const liveStack = runtime.callStack;

  useEffect(() => {
    if (runtime.status === 'idle') setPinnedStack(null);
  }, [runtime.status]);

  const follow = pinnedStack === null;
  const stack = pinnedStack ?? liveStack;
  const depth = stack.length;
  const frame = stack[depth - 1];
  const isLive = stack.every((call, index) => {
    const liveCall = liveStack[index];
    return (
      liveCall?.subMachineId === call.subMachineId &&
      liveCall.callerNodeId === call.callerNodeId &&
      liveCall.enteredAtStep === call.enteredAtStep
    );
  });
  const isCurrent = isLive && depth === liveStack.length;
  const machine = frame
    ? project.subMachines.find((subMachine) => subMachine.id === frame.subMachineId)
    : project;
  const nodeId = isCurrent
    ? runtime.currentNodeId
    : isLive
      ? liveStack[depth]?.callerNodeId
      : undefined;
  const nodeLabel = machine?.nodes.find((node) => node.id === nodeId)?.data.label;
  const path = [t('Основная машина'), ...liveStack.map((call) => t(call.subMachineName))];
  const title = frame ? t(frame.subMachineName) : path[0];
  const blank = project.alphabet.blankSymbol;
  const symbol = runtime.tape[runtime.headPosition] ?? blank;
  const failed = runtime.status === 'error' || runtime.haltReason === 'no-transition';

  return (
    <aside
      id="execution-view"
      data-execution-view=""
      aria-labelledby="execution-view-title"
      className="flex min-h-0 min-w-0 flex-col overflow-hidden border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 max-md:h-2/3 md:w-2/5 md:border-l md:border-t-0"
    >
      <header className="shrink-0 space-y-1 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 id="execution-view-title" className="text-sm font-semibold">
              {t('Ход выполнения')}
            </h2>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400" title={title}>
              {title}
            </p>
          </div>
          <button
            type="button"
            aria-pressed={follow}
            className={clsx(
              'rounded border px-2 py-1 text-xs font-medium',
              follow
                ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200'
                : 'border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800'
            )}
            onClick={() => setPinnedStack(follow ? liveStack : null)}
          >
            {t('Следить за выполнением')}
          </button>
          <button
            type="button"
            aria-label={t('Закрыть ход выполнения')}
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav aria-label={t('Стек вызовов')} className="overflow-x-auto">
          <ol className="flex items-center gap-1 whitespace-nowrap text-xs">
            {path.map((label, index) => (
              <li key={index} className="flex items-center gap-1">
                {index > 0 && (
                  <span aria-hidden="true" className="text-zinc-400">
                    →
                  </span>
                )}
                <button
                  type="button"
                  aria-current={isLive && index === depth ? 'location' : undefined}
                  className="rounded px-1.5 py-0.5 hover:bg-zinc-100 aria-[current=location]:bg-amber-100 aria-[current=location]:text-amber-900 dark:hover:bg-zinc-800 dark:aria-[current=location]:bg-amber-950 dark:aria-[current=location]:text-amber-200"
                  onClick={() => setPinnedStack(liveStack.slice(0, index))}
                >
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-zinc-50 dark:bg-zinc-950">
        {machine ? (
          <ExecutionDiagram
            key={machine.id}
            graphId={machine.id}
            nodes={machine.nodes}
            edges={machine.edges}
            nodeId={nodeId}
            edgeId={isCurrent ? runtime.activeEdgeId : undefined}
            ruleId={isCurrent ? runtime.activeRuleId : undefined}
            follow={follow}
          />
        ) : (
          <p className="p-3 text-xs text-zinc-500">{t('Нет доступной схемы для просмотра.')}</p>
        )}
      </div>

      <div className="max-h-28 shrink-0 space-y-1 overflow-auto border-t border-zinc-200 px-3 py-2 text-xs dark:border-zinc-800">
        {isCurrent ? (
          <>
            {nodeLabel && (
              <p className="font-semibold">
                {t(failed ? 'Узел остановки: {0}' : 'Текущий узел: {0}', t(nodeLabel))}
              </p>
            )}
            <div className="flex flex-wrap gap-x-3">
              <span className="font-mono">
                {t('Головка: {0} · Символ: {1}', runtime.headPosition, symbol)}
              </span>
              <ExecutionStepDetails step={runtime.lastStep} />
            </div>
            {failed && runtime.statusMessage && (
              <p className="text-rose-700 dark:text-rose-300">{message(runtime.statusMessage)}</p>
            )}
          </>
        ) : (
          <p className="font-medium text-zinc-600 dark:text-zinc-300">
            {isLive
              ? t('Ожидание возврата из {0}', t(liveStack[depth]?.subMachineName ?? 'Подмашина'))
              : t('Этот вызов больше не активен.')}
          </p>
        )}
        {isLive && (liveStack[depth - 1]?.repeatRemaining ?? 1) > 1 && (
          <p>{t('Осталось повторов: {0}', liveStack[depth - 1].repeatRemaining)}</p>
        )}
      </div>
    </aside>
  );
}
