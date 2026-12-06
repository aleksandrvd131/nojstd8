import { useTranslation } from '../../i18n/useTranslation';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ReactFlow,
  ConnectionMode,
  ConnectionLineType,
  Background,
  ControlButton,
  Controls,
  getViewportForBounds,
  MiniMap,
  MarkerType,
  BackgroundVariant,
  useReactFlow,
  useStore,
  useStoreApi,
  useUpdateNodeInternals,
  ReactFlowProvider,
  Connection,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { isPlaybackActive, useActiveProject, useTuringStore } from '../../store/useTuringStore';
import type { VTMCodeInsertTarget } from '../../store/types';
import { nodeBox, pinnedSide, sides } from '../../engine/ports';
import type { Wire } from '../../engine/wireLayout';
import { useDiagramRouting } from './useDiagramRouting';
import { useCanvasDrag } from './useCanvasDrag';
import { useCanvasMeasurements } from './useCanvasMeasurements';
import { FIT_VIEW_PADDING, getCanvasBounds, getMinimumCanvasZoom, MAX_CANVAS_ZOOM } from './canvasZoom';
import { DiagramOverview } from './DiagramOverview';
import { createOverviewScene, hitOverview } from './overviewScene';
import { createPortRolesStore, diffPortRoleMaps, PortInternalsUpdate, PortRoles, type PortRoleMap } from './NodePorts';
import { TuringNode, TuringEdge, StateNodeData } from '../../types/turing';
import { getProjectFunctionCodeError } from '../../utils/projectFunctions';
import { StateNode } from './StateNode';
import { OperationNode } from './OperationNode';
import { CompactCanvas, CustomTransitionEdge } from './CustomTransitionEdge';
import { RuleModal } from './RuleModal';
import { NodeInspector } from './NodeInspector';
import { VTMCodeInput } from '../inspector/VTMCodeInput';
import {
  Plus,
  Play,
  CircleDot,
  LayoutGrid,
  ArrowLeft,
  ArrowRight,
  ChevronsLeft,
  ChevronsRight,
  PenTool,
  Square,
  Undo2,
  Redo2,
  Code2,
  MousePointer2,
  Trash2,
  Maximize,
} from 'lucide-react';

const nodeTypes = {
  stateNode: StateNode,
  operationNode: OperationNode,
};

const edgeTypes = {
  customTransition: CustomTransitionEdge,
};

const defaultEdgeOptions = {
  type: 'customTransition',
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 14,
    height: 14,
    color: '#71717a',
  },
};

const EMPTY_NODES: TuringNode[] = [];
const EMPTY_EDGES: TuringEdge[] = [];

const miniMapNodeColor = (n: TuringNode) => {
  if (n.type === 'stateNode') {
    const data = n.data as StateNodeData;
    if (data?.stateType === 'initial') return '#10b981';
    if (data?.stateType === 'halt') return '#f59e0b';
    return '#71717a';
  }
  return '#6366f1';
};

interface CanvasContextMenuState {
  screenX: number;
  screenY: number;
  flowX: number;
  flowY: number;
  nodeId?: string;
}

const menuItemClass =
  'block w-full px-3 py-1.5 text-left text-xs text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800';

const menuSeparator = 'my-1 h-px bg-zinc-200 dark:bg-zinc-800';

function estimateFlowNode(node: TuringNode): TuringNode {
  const { width, height } = nodeBox(node);
  return {
    ...node,
    measured: { width, height },
    // React Flow mounts even off-screen nodes until it has handle bounds.
    // Seed those bounds on the view only; mounted nodes measure their real ports.
    handles: node.handles ?? [
      { id: 'left', type: 'source', position: Position.Left, x: 0, y: height / 2, width: 0, height: 0 },
      { id: 'right', type: 'source', position: Position.Right, x: width, y: height / 2, width: 0, height: 0 },
      { id: 'top', type: 'source', position: Position.Top, x: width / 2, y: 0, width: 0, height: 0 },
      { id: 'bottom', type: 'source', position: Position.Bottom, x: width / 2, y: height, width: 0, height: 0 },
    ],
  };
}

function sameWire(previous: Wire | undefined, next: Wire | undefined) {
  return previous === next || (previous && next &&
    previous.label.x === next.label.x && previous.label.y === next.label.y &&
    previous.points.length === next.points.length &&
    previous.points.every((point, index) => point.x === next.points[index].x && point.y === next.points[index].y));
}

const TuringCanvasInner: React.FC = () => {
  const { t, message } = useTranslation();
  const activeProjectId = useTuringStore((s) => s.activeProjectId);
  const playbackActive = useTuringStore(isPlaybackActive);
  const theme = useTuringStore((s) => s.theme);
  const canvasBackground = useTuringStore((s) => s.canvasBackground);
  const showMiniMap = useTuringStore((s) => s.showMiniMap);
  const showCanvasControls = useTuringStore((s) => s.showCanvasControls);
  const onNodesChange = useTuringStore((s) => s.onNodesChange);
  const onEdgesChange = useTuringStore((s) => s.onEdgesChange);
  const onConnect = useTuringStore((s) => s.onConnect);
  const reconnectEdge = useTuringStore((s) => s.reconnectEdge);
  const setSelectedNodeId = useTuringStore((s) => s.setSelectedNodeId);
  const setSelectedEdgeId = useTuringStore((s) => s.setSelectedEdgeId);
  const deleteNode = useTuringStore((s) => s.deleteNode);
  const clearCanvas = useTuringStore((s) => s.clearCanvas);
  const openConfirmModal = useTuringStore((s) => s.openConfirmModal);

  const addStateNode = useTuringStore((s) => s.addStateNode);
  const addOperationNode = useTuringStore((s) => s.addOperationNode);
  const addProjectFunction = useTuringStore((s) => s.addProjectFunction);
  const projects = useTuringStore((s) => s.projects);
  const applyAutoLayout = useTuringStore((s) => s.applyAutoLayout);
  const undoEditor = useTuringStore((s) => s.undoEditor);
  const redoEditor = useTuringStore((s) => s.redoEditor);
  const canUndoEditor = useTuringStore((s) => s.editorUndoStack.length > 0);
  const canRedoEditor = useTuringStore((s) => s.editorRedoStack.length > 0);

  const activeProject = useActiveProject();
  const nodes = activeProject.nodes ?? EMPTY_NODES;
  const edges = activeProject.edges ?? EMPTY_EDGES;
  const { onNodesChange: applyCanvasNodeChanges, preview: dragPreview } = useCanvasDrag(activeProjectId, onNodesChange);
  // Selection and other presentation-only node updates should not reroute
  // the entire graph. The routing engines only inspect these box properties.
  const geometryRef = React.useRef(nodes);
  const previousGeometry = geometryRef.current;
  if (!dragPreview && (nodes.length !== previousGeometry.length || nodes.some((node, index) => {
    const old = previousGeometry[index];
    return !old || node.id !== old.id || node.type !== old.type || node.hidden !== old.hidden ||
      node.position.x !== old.position.x || node.position.y !== old.position.y ||
      node.width !== old.width || node.height !== old.height ||
      node.measured?.width !== old.measured?.width || node.measured?.height !== old.measured?.height;
  }))) geometryRef.current = nodes;
  const geometryNodes = geometryRef.current;
  const viewportWidth = useStore(state => state.width);
  const viewportHeight = useStore(state => state.height);
  const minZoom = useMemo(
    () => getMinimumCanvasZoom(geometryNodes, viewportWidth, viewportHeight),
    [geometryNodes, viewportWidth, viewportHeight],
  );
  const routingEdgesRef = React.useRef(edges);
  const previousRoutingEdges = routingEdgesRef.current;
  if (edges !== previousRoutingEdges && (edges.length !== previousRoutingEdges.length || edges.some((edge, index) => {
    const prior = previousRoutingEdges[index];
    return edge.id !== prior.id || edge.source !== prior.source || edge.target !== prior.target ||
      edge.sourceHandle !== prior.sourceHandle || edge.targetHandle !== prior.targetHandle ||
      edge.data?.sourcePortMode !== prior.data?.sourcePortMode || edge.data?.targetPortMode !== prior.data?.targetPortMode ||
      edge.data?.subMode !== prior.data?.subMode || edge.data?.rules !== prior.data?.rules;
  }))) routingEdgesRef.current = edges;
  const { edges: routedEdges, roles, conflicts, wires, pending } = useDiagramRouting(
    activeProjectId, geometryNodes, routingEdgesRef.current, false,
  );
  const portRolesStoreRef = useRef<ReturnType<typeof createPortRolesStore> | null>(null);
  if (!portRolesStoreRef.current) {
    portRolesStoreRef.current = createPortRolesStore(roles);
  }
  const portRolesStore = portRolesStoreRef.current;
  portRolesStore.setRoles(roles);
  const prevRolesRef = useRef<PortRoleMap>(roles);
  useLayoutEffect(() => {
    const prev = prevRolesRef.current;
    if (prev === roles) return;
    prevRolesRef.current = roles;
    const changed = diffPortRoleMaps(prev, roles);
    if (changed.length > 0) portRolesStore.notify(changed);
  }, [roles, portRolesStore]);
  const edgeRenderCache = React.useRef(new WeakMap<TuringEdge, TuringEdge>());
  const displayEdges = useMemo(() => {
    return edges.map((edge, index) => {
      const { sourceHandle, targetHandle } = routedEdges[index];
      const wire = wires?.get(edge.id);
      const cached = edgeRenderCache.current.get(edge);
      if (cached && cached.sourceHandle === sourceHandle && cached.targetHandle === targetHandle &&
          sameWire(cached.data?.wire as Wire | undefined, wire)) return cached;
      const display = {
        ...edge, sourceHandle, targetHandle,
        data: { ...(edge.data ?? { rules: [], mode: '4-tuple' as const, subMode: 'operational' as const }), wire },
      };
      edgeRenderCache.current.set(edge, display);
      return display;
    });
  }, [edges, routedEdges, wires]);
  const draggedIds = dragPreview?.ids;
  const previewEdges = useMemo(() => {
    if (!draggedIds) return displayEdges;
    return displayEdges.map(edge => edge.data?.wire && (draggedIds.has(edge.source) || draggedIds.has(edge.target))
      ? { ...edge, data: { ...edge.data, wire: undefined } }
      : edge);
  }, [displayEdges, draggedIds]);
  const selectedEdgeId = useTuringStore(s => s.selectedEdgeId);
  const selectedNodeId = useTuringStore(s => s.selectedNodeId);
  const chosenEdge = edges.find(e => e.id === selectedEdgeId);
  const portError = useTuringStore(s => s.portError);
  const clearPortError = useTuringStore(s => s.clearPortError);
  const moved = React.useRef<'source' | 'target'>();
  const mode = activeProject.mode;
  const subMode = activeProject.subMode;
  const firstAlphabetSymbol = activeProject.alphabet.symbols[0] || '1';

  const { setViewport, screenToFlowPosition } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const pendingPortUpdates = React.useRef(new Set<string>());
  const enqueuePortUpdate = useCallback((id: string) => {
    const queue = pendingPortUpdates.current;
    if (queue.size === 0) {
      queueMicrotask(() => {
        const ids = [...queue];
        queue.clear();
        updateNodeInternals(ids);
      });
    }
    queue.add(id);
  }, [updateNodeInternals]);
  const canvasRef = React.useRef<HTMLDivElement>(null);
  const largeDiagram = nodes.length >= 150 || edges.length >= 150;
  const canDrawOverview = largeDiagram && typeof Path2D !== 'undefined';
  const [showAllForExport, setShowAllForExport] = useState(false);
  const [detail, setDetail] = useState<'full' | 'compact' | 'overview'>('full');
  const flowStore = useStoreApi();
  useEffect(() => {
    if (!largeDiagram) {
      setDetail('full');
      return;
    }
    let level: typeof detail = 'full';
    let restoreTimer: ReturnType<typeof setTimeout> | undefined;
    const publish = (next: typeof detail) => {
      if (level === next) return;
      level = next;
      setDetail(next);
    };
    const syncZoom = (zoom: number, previousZoom = zoom) => {
      clearTimeout(restoreTimer);
      const next = zoom < (level === 'overview' ? 0.58 : 0.48)
        ? 'overview'
        : zoom < (level === 'full' ? 0.5 : 0.62) ? 'compact' : 'full';
      if (zoom < previousZoom && zoom < 1.25 && canDrawOverview) publish('overview');
      if (level === 'overview' && next !== 'overview') {
        // Restore detail at the destination, without mounting nodes while the
        // wheel is still changing which parts of the diagram are visible.
        restoreTimer = setTimeout(() => publish(next), 110);
      } else {
        publish(next);
      }
    };
    syncZoom(flowStore.getState().transform[2]);
    const unsubscribe = flowStore.subscribe((state, previous) => {
      if (state.transform[2] !== previous.transform[2]) syncZoom(state.transform[2], previous.transform[2]);
    });
    return () => {
      clearTimeout(restoreTimer);
      unsubscribe();
    };
  }, [canDrawOverview, flowStore, largeDiagram]);
  const compactCanvas = largeDiagram && detail !== 'full' && !showAllForExport;
  const overview = compactCanvas && detail === 'overview' && canDrawOverview;
  const { measuredIds, onNodesChange: handleNodesChange } = useCanvasMeasurements(
    activeProjectId, largeDiagram && !showAllForExport, applyCanvasNodeChanges,
  );
  const lastOverview = React.useRef(false);
  // React Flow drops the internal measurements of nodes removed from its DOM
  // layer. Seed their known dimensions again when switching back to detail.
  if (lastOverview.current && !overview) measuredIds.clear();
  lastOverview.current = overview;
  const estimates = useMemo(() => new WeakMap<TuringNode, TuringNode>(), [activeProjectId]);
  const flowNodes = useMemo(() => {
    if (!largeDiagram) return nodes;
    return nodes.map((node) => {
      if (!overview && measuredIds.has(node.id) && node.measured) return node;
      const prior = estimates.get(node);
      if (prior) return prior;
      const estimated = estimateFlowNode(node);
      estimates.set(node, estimated);
      return estimated;
    });
  }, [nodes, largeDiagram, measuredIds, estimates, overview]);
  const previewNodes = useMemo(() => {
    if (!dragPreview) return flowNodes;
    return flowNodes.map(node => {
      const change = dragPreview.changes.get(node.id);
      return change ? { ...node, position: change.position ?? node.position, dragging: true } : node;
    });
  }, [flowNodes, dragPreview]);
  const scene = useMemo(() => overview ? createOverviewScene(nodes, displayEdges) : undefined,
    [displayEdges, nodes, overview]);
  const mapScene = useMemo(() => canDrawOverview && showMiniMap
    ? createOverviewScene(nodes, EMPTY_EDGES) : undefined, [canDrawOverview, nodes, showMiniMap]);
  const overviewDetails = useMemo(() => {
    if (!overview) return undefined;
    const nodeIds = new Set<string>();
    const edgeIds = new Set<string>();
    for (const node of nodes) {
      if (!node.hidden && (node.selected || node.id === selectedNodeId || draggedIds?.has(node.id))) nodeIds.add(node.id);
    }
    for (const edge of edges) {
      if (edge.hidden || !(edge.selected || edge.id === selectedEdgeId)) continue;
      edgeIds.add(edge.id);
      nodeIds.add(edge.source);
      nodeIds.add(edge.target);
    }
    return { nodeIds, edgeIds };
  }, [draggedIds, edges, nodes, overview, selectedEdgeId, selectedNodeId]);
  const interactiveNodes = useMemo(() => overviewDetails
    ? previewNodes.filter(node => overviewDetails.nodeIds.has(node.id)) : previewNodes, [overviewDetails, previewNodes]);
  const interactiveEdges = useMemo(() => overviewDetails
    ? previewEdges.filter(edge => overviewDetails.edgeIds.has(edge.id)) : previewEdges, [overviewDetails, previewEdges]);
  const fitDiagram = useCallback((duration = 300) => {
    const { width, height } = flowStore.getState();
    const projectNodes = useTuringStore.getState().getActiveProject().nodes;
    const bounds = getCanvasBounds(projectNodes);
    if (!bounds || !width || !height) return;
    const minimum = getMinimumCanvasZoom(projectNodes, width, height);
    const viewport = getViewportForBounds(bounds, width, height, minimum, MAX_CANVAS_ZOOM, FIT_VIEW_PADDING);
    void setViewport(viewport, { duration });
  }, [flowStore, setViewport]);
  const initializeViewport = useCallback(() => fitDiagram(0), [fitDiagram]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const setExportVisibility = (event: Event) => {
      flushSync(() => setShowAllForExport((event as CustomEvent<boolean>).detail));
    };
    canvas?.addEventListener('diagram-export-visibility', setExportVisibility);
    return () => canvas?.removeEventListener('diagram-export-visibility', setExportVisibility);
  }, []);
  const selectionCleanup = React.useRef<(() => void) | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<CanvasContextMenuState | null>(null);
  const [codePanel, setCodePanel] = useState<{ target?: VTMCodeInsertTarget } | null>(null);
  const [functionProjectId, setFunctionProjectId] = useState('');
  const [functionCode, setFunctionCode] = useState('');
  const [functionPosition, setFunctionPosition] = useState<{ x: number; y: number } | null>(null);
  const [functionImportError, setFunctionImportError] = useState('');
  const functionSources = useMemo(() => projects.filter((project) =>
    project.id !== activeProjectId && project.mode === '4-tuple' &&
    project.subMode === 'operational' && project.nodes.length > 0
  ), [projects, activeProjectId]);
  const selectedFunctionProjectId = functionSources.some((project) => project.id === functionProjectId)
    ? functionProjectId : functionSources[0]?.id ?? '';
  const suggestedFunctionCode = [...'KABCDEFGHIJLMNOPQRSTUVWXYZ']
    .find((code) => !getProjectFunctionCodeError(activeProject, code));
  const functionCodeError = suggestedFunctionCode
    ? getProjectFunctionCodeError(activeProject, functionCode)
    : t("Нет свободных букв для новой функции.");

  const handlePaneContextMenu = useCallback(
    (event: React.MouseEvent | MouseEvent) => {
      event.preventDefault();
      const flow = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const hit = scene && hitOverview(scene, flow, flowStore.getState().transform[2]);
      if (hit?.edgeId) return;
      setContextMenu({
        screenX: event.clientX,
        screenY: event.clientY,
        flowX: flow.x,
        flowY: flow.y,
        nodeId: hit?.nodeId,
      });
    },
    [flowStore, scene, screenToFlowPosition]
  );

  const handlePaneClick = useCallback((event: React.MouseEvent) => {
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const hit = scene && hitOverview(scene, position, flowStore.getState().transform[2]);
    setSelectedNodeId(hit?.nodeId ?? null);
    setSelectedEdgeId(hit?.edgeId ?? null);
    setContextMenu(null);
    if (portError) clearPortError();
    const nodeId = hit?.nodeId;
    if (nodeId) {
      const selected = (event.ctrlKey || event.metaKey)
        ? nodes.filter(node => node.selected && node.id !== nodeId).map(node => node.id) : [];
      // The pane clears React Flow's old selection after calling onPaneClick.
      queueMicrotask(() => {
        if (useTuringStore.getState().activeProjectId !== activeProjectId) return;
        onNodesChange([...selected, nodeId].map(id => ({ id, type: 'select', selected: true })));
      });
    }
  }, [activeProjectId, clearPortError, flowStore, nodes, onNodesChange, portError, scene,
    screenToFlowPosition, setSelectedEdgeId, setSelectedNodeId]);

  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: TuringNode) => {
      event.preventDefault();
      event.stopPropagation();
      const flow = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      setContextMenu({
        screenX: event.clientX,
        screenY: event.clientY,
        flowX: flow.x,
        flowY: flow.y,
        nodeId: node.id,
      });
    },
    [screenToFlowPosition]
  );

  const addOperationAt = useCallback(
    (opType: Parameters<typeof addOperationNode>[0], label?: string, symbolToWrite?: string) => {
      if (!contextMenu) return;
      addOperationNode(opType, label, symbolToWrite, {
        x: contextMenu.flowX,
        y: contextMenu.flowY,
      });
      setContextMenu(null);
    },
    [addOperationNode, contextMenu]
  );

  const addStateAt = useCallback(
    (stateType: Parameters<typeof addStateNode>[0], label?: string) => {
      if (!contextMenu) return;
      addStateNode(stateType, label, {
        x: contextMenu.flowX,
        y: contextMenu.flowY,
      });
      setContextMenu(null);
    },
    [addStateNode, contextMenu]
  );

  const openCodeAtContextMenu = () => {
    if (!contextMenu) return;
    setCodePanel({
      target: contextMenu.nodeId
        ? { nodeId: contextMenu.nodeId }
        : { position: { x: contextMenu.flowX, y: contextMenu.flowY } },
    });
    setContextMenu(null);
  };

  // Re-fit view when switching active project
  useEffect(() => {
    setContextMenu(null);
    setCodePanel((panel) => panel?.target ? {} : panel);
    setFunctionPosition(null);
    selectionCleanup.current?.();
    setSelectionRect(null);
    const timer = setTimeout(() => {
      fitDiagram();
    }, 50);
    return () => clearTimeout(timer);
  }, [activeProjectId, fitDiagram]);

  useEffect(() => () => selectionCleanup.current?.(), []);

  const startRectangleSelection = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!selectionMode || event.button !== 2) return;
    const target = event.target as HTMLElement;
    if (!target.closest('.react-flow__pane') && !target.closest('.react-flow__background')) return;
    event.preventDefault();
    event.stopPropagation();
    setContextMenu(null);
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const start = { x: event.clientX, y: event.clientY };
    const updateRect = (x: number, y: number) => setSelectionRect({
      x: Math.min(start.x, x) - bounds.left,
      y: Math.min(start.y, y) - bounds.top,
      width: Math.abs(x - start.x),
      height: Math.abs(y - start.y),
    });
    updateRect(start.x, start.y);
    const onMove = (move: MouseEvent) => updateRect(move.clientX, move.clientY);
    const cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      selectionCleanup.current = null;
    };
    const onUp = (up: MouseEvent) => {
      if (up.button !== 2) return;
      const a = screenToFlowPosition(start);
      const b = screenToFlowPosition({ x: up.clientX, y: up.clientY });
      const left = Math.min(a.x, b.x);
      const right = Math.max(a.x, b.x);
      const top = Math.min(a.y, b.y);
      const bottom = Math.max(a.y, b.y);
      const changes = previewNodes.map(node => {
        const box = nodeBox(node);
        return {
          type: 'select' as const, id: node.id,
          selected: !node.hidden && Math.abs(up.clientX - start.x) >= 3 && Math.abs(up.clientY - start.y) >= 3 &&
            box.x < right && box.x + box.width > left && box.y < bottom && box.y + box.height > top,
        };
      });
      onNodesChange(changes);
      onEdgesChange(useTuringStore.getState().getActiveProject().edges.filter((edge) => edge.selected).map((edge) => ({
        type: 'select' as const, id: edge.id, selected: false,
      })));
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setSelectionRect(null);
      cleanup();
    };
    selectionCleanup.current?.();
    selectionCleanup.current = cleanup;
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleAutoLayout = useCallback(() => {
    applyAutoLayout();
    setTimeout(() => {
      fitDiagram();
    }, 50);
  }, [applyAutoLayout, fitDiagram]);

  const handleReconnect = useCallback(
    (edge: TuringEdge, connection: Connection) => {
      reconnectEdge(edge.id, connection, moved.current);
    },
    [reconnectEdge]
  );

  const importProjectFunction = (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFunctionProjectId || !functionPosition || functionCodeError) return;
    if (addProjectFunction(selectedFunctionProjectId, functionCode, functionPosition)) {
      setFunctionPosition(null);
    } else {
      setFunctionImportError(t("Не удалось добавить функцию на схему."));
    }
  };

  return (
    <div ref={canvasRef} data-compact-canvas={compactCanvas || undefined} data-canvas-overview={overview || undefined} onMouseDownCapture={startRectangleSelection} className="relative w-full h-full bg-zinc-100 dark:bg-black overflow-hidden">
      {/* Precision Floating Action Bar */}
      <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1 p-1 rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-600 shadow-md text-xs">
        <button
          type="button"
          aria-pressed={selectionMode}
          onClick={() => { setSelectionMode((value) => !value); setContextMenu(null); }}
          title={t("Режим выделения: выделите узлы правой кнопкой мыши, затем перетащите левой")}
          className={`flex items-center gap-1 rounded border px-2 py-1 font-medium ${selectionMode ? 'border-sky-500 bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' : 'border-zinc-200 bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'}`}
        >
          <MousePointer2 className="h-3.5 w-3.5" /> {t("Выделение")}
        </button>
        <button
          type="button"
          disabled={!nodes.length && !edges.length}
          onClick={() => {
            const projectId = activeProjectId;
            openConfirmModal({
              title: t("Очистить холст?"),
              message: t("Все узлы, связи и правила текущей схемы будут удалены. Проект, алфавит и тесты сохранятся. Действие можно отменить."),
              confirmLabel: t("Очистить"),
              onConfirm: () => {
                if (useTuringStore.getState().activeProjectId === projectId) clearCanvas();
              },
            });
          }}
          title={t("Очистить холст")}
          className="flex items-center gap-1 rounded border border-zinc-200 bg-zinc-100 px-2 py-1 font-medium text-zinc-700 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-rose-950 dark:hover:text-rose-300"
        >
          <Trash2 className="h-3.5 w-3.5" /> {t("Очистить")}
        </button>
        {mode === '5-tuple' || subMode === 'state-graph' ? (
          <>
            <button
              type="button"
              onClick={() => addStateNode('normal')}
              className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition-colors"
              title={t("Добавить промежуточное состояние (q)")}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("+ Состояние")}</span>
            </button>
            <button
              type="button"
              onClick={() => addStateNode('halt')}
              className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-amber-700 dark:text-amber-400 border border-zinc-200 dark:border-zinc-700 transition-colors"
              title={t("Добавить состояние останова (Halt)")}
            >
              <CircleDot className="w-3.5 h-3.5" />
              <span>+ Halt</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => addOperationNode('START', 'START')}
              className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-800 transition-colors"
              title={t("Точка входа START")}
            >
              <Play className="w-3 h-3 fill-current" />
              <span>START</span>
            </button>
            <button
              type="button"
              onClick={() => addOperationNode('SHIFT_L', 'l')}
              className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
              title={t("Сдвиг влево на 1 ячейку (l)")}
            >
              <ArrowLeft className="w-3 h-3" />
              <span>l</span>
            </button>
            <button
              type="button"
              onClick={() => addOperationNode('SHIFT_R', 'r')}
              className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
              title={t("Сдвиг вправо на 1 ячейку (r)")}
            >
              <ArrowRight className="w-3 h-3" />
              <span>r</span>
            </button>
            <button
              type="button"
              onClick={() => addOperationNode('SEARCH_L', 'L')}
              className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
              title={t("Поиск влево до пробела (L)")}
            >
              <ChevronsLeft className="w-3 h-3" />
              <span>L</span>
            </button>
            <button
              type="button"
              onClick={() => addOperationNode('SEARCH_R', 'R')}
              className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
              title={t("Поиск вправо до пробела (R)")}
            >
              <ChevronsRight className="w-3 h-3" />
              <span>R</span>
            </button>
            <button
              type="button"
              onClick={() =>
                addOperationNode('WRITE_SYM', `[${firstAlphabetSymbol}]`, firstAlphabetSymbol)
              }
              className="flex items-center gap-1 px-2 py-1 font-mono font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 transition-colors"
              title={t("Запись символа")}
            >
              <PenTool className="w-3 h-3" />
              <span>[a]</span>
            </button>
            <button
              type="button"
              onClick={() => addOperationNode('FINISH', 'FINISH')}
              className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-800 transition-colors"
              title={t("Точка останова FINISH")}
            >
              <Square className="w-3 h-3" />
              <span>FINISH</span>
            </button>
          </>
        )}

        <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

        <button
          type="button"
          onClick={() => setCodePanel((panel) => panel ? null : {})}
          className="flex items-center gap-1.5 rounded px-2 py-1 text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          title={t("Создать или вставить цепочку блоков из кода")}
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>{t("Код")}</span>
        </button>

        <button
          type="button"
          onClick={handleAutoLayout}
          className="flex items-center gap-1 px-2 py-1 font-medium rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition-colors"
          title={t("Автоматически расположить узлы (Dagre)")}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-zinc-500" />
          <span>{t("Раскладка")}</span>
        </button>

        <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />

        <button
          type="button"
          onClick={undoEditor}
          disabled={!canUndoEditor}
          className="p-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={t("Отменить изменение графа (U / Ctrl+Z)")}
          aria-label={t("Отменить изменение графа")}
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={redoEditor}
          disabled={!canRedoEditor}
          className="p-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={t("Повторить изменение графа (R / Ctrl+Shift+Z)")}
          aria-label={t("Повторить изменение графа")}
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        {chosenEdge && (
          <>
            <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800 mx-0.5" />
            {(['source', 'target'] as const).map((end) => (
              <label key={end} className="flex items-center gap-1 px-1 text-[11px] text-zinc-600 dark:text-zinc-300">
                <span>{end === 'source' ? t("Выход") : t("Вход")}</span>
                <select
                  value={pinnedSide(chosenEdge, end) ?? ''}
                  onChange={(event) => {
                    reconnectEdge(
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
                  <option value="">{t("Авто")}</option>
                  {sides.map((side, i) => (
                    <option key={side} value={side}>
                      {[t("Слева"), t("Справа"), t("Сверху"), t("Снизу")][i]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </>
        )}
      </div>
      {selectionMode && (
        <div className="pointer-events-none absolute bottom-3 left-14 z-10 rounded border border-zinc-300 bg-white/95 px-2 py-1 text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-300">
          {t("ПКМ — выделить · ЛКМ — переместить · Delete — удалить")}
        </div>
      )}
      {selectionRect && (
        <div
          className="pointer-events-none absolute z-30 border border-sky-500 bg-sky-500/15"
          style={{ left: selectionRect.x, top: selectionRect.y, width: selectionRect.width, height: selectionRect.height }}
        />
      )}
      {(portError || conflicts.size > 0) && (
        <div
          role="alert"
          className={`absolute bottom-4 left-14 z-20 flex items-center gap-2 rounded border px-3 py-2 text-xs shadow-md ${
            portError
              ? 'border-rose-300 bg-rose-100 text-rose-950 dark:border-rose-800 dark:bg-rose-950/95 dark:text-rose-200'
              : 'border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-200'
          }`}
        >
          <span>
            {portError ? message(portError) : t("Конфликт направлений ({0}). Выберите переход и измените точку.", [...conflicts].join(', '))}
          </span>
          {portError && (
            <button
              type="button"
              onClick={clearPortError}
              aria-label={t("Закрыть сообщение об ошибке")}
              className="rounded px-1 text-rose-700 hover:bg-rose-200/70 dark:text-rose-300 dark:hover:bg-rose-900/60"
            >
              ×
            </button>
          )}
        </div>
      )}
      {codePanel && (
        <div className="absolute left-3 top-14 z-20 flex max-h-[calc(100%-4rem)] w-80 flex-col overflow-hidden rounded-md border border-zinc-300 bg-white shadow-lg dark:border-zinc-600 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 text-xs font-medium dark:border-zinc-800">
            <span>{t("Код")}</span>
            <button
              type="button"
              onClick={() => setCodePanel(null)}
              className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              aria-label={t("Закрыть панель кода")}
            >
              ×
            </button>
          </div>
          <VTMCodeInput insertTarget={codePanel.target} />
        </div>
      )}

      <CompactCanvas.Provider value={compactCanvas}><PortInternalsUpdate.Provider value={enqueuePortUpdate}><PortRoles.Provider value={portRolesStore}><ReactFlow
        data-routing-pending={pending || undefined}
        data-viewport-only={largeDiagram || undefined}
        onlyRenderVisibleElements={largeDiagram && !showAllForExport}
        nodes={interactiveNodes}
        edges={interactiveEdges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onReconnect={handleReconnect}
        onReconnectStart={(_, __, fixed) => { moved.current = fixed === 'source' ? 'target' : 'source'; }}
        edgesReconnectable
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        nodesDraggable={true}
        nodesConnectable={true}
        elementsSelectable={true}
        connectionMode={ConnectionMode.Loose}
        connectionLineType={ConnectionLineType.SmoothStep}
        connectionLineStyle={{ stroke: '#2563eb', strokeWidth: 2.5 }}
        deleteKeyCode={null}
        disableKeyboardA11y={playbackActive}
        onPaneContextMenu={selectionMode ? (event) => event.preventDefault() : handlePaneContextMenu}
        onNodeContextMenu={handleNodeContextMenu}
        onEdgeContextMenu={(event) => event.preventDefault()}
        onMoveStart={() => setContextMenu(null)}
        onNodeClick={(_, node) => {
          setSelectedNodeId(node.id);
          setSelectedEdgeId(null);
          setContextMenu(null);
        }}
        onEdgeClick={(_, edge) => {
          setSelectedEdgeId(edge.id);
          setSelectedNodeId(null);
          setContextMenu(null);
        }}
        onPaneClick={handlePaneClick}
        onInit={initializeViewport}
        minZoom={minZoom}
        maxZoom={MAX_CANVAS_ZOOM}
        colorMode={theme}
      >
        {scene && overviewDetails && (
          <DiagramOverview scene={scene} dark={theme === 'dark'} detailedNodes={overviewDetails.nodeIds}
            detailedEdges={overviewDetails.edgeIds} drag={dragPreview?.changes} />
        )}
        {canvasBackground !== 'none' && !overview && (
          <Background
            variant={
              canvasBackground === 'lines'
                ? BackgroundVariant.Lines
                : BackgroundVariant.Dots
            }
            gap={compactCanvas ? 64 : 16}
            size={1.2}
            color={theme === 'dark' ? '#27272a' : '#d4d4d8'}
          />
        )}
        {showCanvasControls && (
          <Controls
            showInteractive={false}
            showFitView={false}
            className="!bg-white/95 dark:!bg-zinc-900/95 !border-zinc-200 dark:!border-zinc-800 !shadow-sm !rounded-md overflow-hidden"
          >
            <ControlButton className="react-flow__controls-fitview" onClick={() => fitDiagram()}
              title={t("Вписать схему в экран")} aria-label={t("Вписать схему в экран")}>
              <Maximize />
            </ControlButton>
          </Controls>
        )}
        {mapScene && !showAllForExport && <DiagramOverview scene={mapScene} dark={theme === 'dark'} mini />}
        {showMiniMap && !canDrawOverview && (
          <MiniMap
            nodeColor={miniMapNodeColor}
            maskColor={theme === 'dark' ? 'rgba(9, 9, 11, 0.75)' : 'rgba(244, 244, 245, 0.75)'}
            className="!bg-white/95 dark:!bg-zinc-900/95 !border-zinc-200 dark:!border-zinc-800 !shadow-sm !rounded-md overflow-hidden"
          />
        )}
      </ReactFlow></PortRoles.Provider></PortInternalsUpdate.Provider></CompactCanvas.Provider>
      {pending && (
        <div role="status" className="pointer-events-none absolute bottom-2 left-2 z-10 rounded bg-zinc-100 px-2 py-1 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          {t("Расчёт переходов…")}
        </div>
      )}

      {contextMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onMouseDown={() => setContextMenu(null)}
            onContextMenu={(event) => {
              event.preventDefault();
              setContextMenu(null);
            }}
          />
          <div
            className="fixed z-50 w-52 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-md text-xs"
            style={{
              left: Math.min(contextMenu.screenX, window.innerWidth - 220),
              top: Math.min(contextMenu.screenY, window.innerHeight - 320),
            }}
          >
            {contextMenu.nodeId ? (
              <>
                <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  {t("Узел")}
                </div>
                <button
                  type="button"
                  className={`${menuItemClass} text-red-600 dark:text-red-400`}
                  onClick={() => {
                    deleteNode(contextMenu.nodeId!);
                    setSelectedNodeId(null);
                    setContextMenu(null);
                  }}
                >
                  {t("Удалить узел")}
                </button>
                <div className={menuSeparator} />
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={openCodeAtContextMenu}
                >
                  {t("Ввести код…")}
                </button>
              </>
            ) : (
              <>
                <div className="px-3 py-1 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  {t("Добавить")}
                </div>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={openCodeAtContextMenu}
                >
                  {t("Ввести код…")}
                </button>
                <div className={menuSeparator} />
              </>
            )}

            {!contextMenu.nodeId && (mode === '5-tuple' || subMode === 'state-graph') ? (
              <>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addStateAt('normal')}
                >
                  {t("Состояние")}
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addStateAt('halt')}
                >
                  {t("Состояние останова")}
                </button>
              </>
            ) : !contextMenu.nodeId ? (
              <>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addOperationAt('START', 'START')}
                >
                  START
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addOperationAt('FINISH', 'FINISH')}
                >
                  FINISH
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    setFunctionProjectId(functionSources[0]?.id ?? '');
                    setFunctionCode(suggestedFunctionCode ?? '');
                    setFunctionImportError('');
                    setFunctionPosition({ x: contextMenu.flowX, y: contextMenu.flowY });
                    setContextMenu(null);
                  }}
                >
                  {t("Добавить функцию из проекта…")}
                </button>
                <div className={menuSeparator} />
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addOperationAt('SHIFT_L', 'l')}
                >
                  {t("Сдвиг влево (l)")}
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addOperationAt('SHIFT_R', 'r')}
                >
                  {t("Сдвиг вправо (r)")}
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addOperationAt('SEARCH_L', 'L')}
                >
                  {t("Поиск влево (L)")}
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => addOperationAt('SEARCH_R', 'R')}
                >
                  {t("Поиск вправо (R)")}
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    addOperationAt(
                      'WRITE_SYM',
                      `[${firstAlphabetSymbol}]`,
                      firstAlphabetSymbol
                    )
                  }
                >
                  {t("Запись «")}{firstAlphabetSymbol}»
                </button>
              </>
            ) : null}
          </div>
        </>
      )}

      {functionPosition && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setFunctionPosition(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-function-dialog-title"
            onSubmit={importProjectFunction}
            className="w-full max-w-sm rounded-md border border-zinc-200 bg-white p-4 text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          >
            <h2 id="project-function-dialog-title" className="font-medium text-zinc-900 dark:text-zinc-100">
              {t("Добавить функцию из проекта")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
              {t("На схеме появится блок вызова выбранного проекта. Если в проекте нет START или FINISH, они будут добавлены только в копию.")}
            </p>
            <label className="mt-4 block text-xs text-zinc-600 dark:text-zinc-300">
              {t("Проект")}
              <select
                value={selectedFunctionProjectId}
                onChange={(event) => {
                  setFunctionProjectId(event.target.value);
                  setFunctionImportError('');
                }}
                className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                {functionSources.length === 0 && <option value="">{t("Нет других операционных проектов")}</option>}
                {functionSources.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t(p.name)}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-xs text-zinc-600 dark:text-zinc-300">
              {t("Буква функции")}
              <input
                value={functionCode}
                onChange={(event) => {
                  setFunctionCode(event.target.value.toUpperCase().slice(0, 1));
                  setFunctionImportError('');
                }}
                maxLength={1}
                className="mt-1 w-20 rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-sm uppercase dark:border-zinc-700 dark:bg-zinc-950"
                aria-label={t("Буква функции")}
              />
              <span className="ml-2 text-[11px] text-zinc-400">
                {t("Эту же букву можно использовать для вызова функции в коде.")}
              </span>
            </label>
            {(functionCodeError || functionImportError) && (
              <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
                {functionCodeError ? message(functionCodeError) : functionImportError}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFunctionPosition(null)}
                className="rounded px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {t("Отмена")}
              </button>
              <button
                type="submit"
                disabled={!selectedFunctionProjectId || !!functionCodeError}
                className="rounded bg-zinc-900 px-3 py-1.5 text-xs text-white hover:bg-zinc-700 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                {t("Добавить на схему")}
              </button>
            </div>
          </form>
        </div>
      )}

      <RuleModal />
      <NodeInspector />
    </div>
  );
};

export const TuringCanvas: React.FC = () => {
  return (
    <ReactFlowProvider>
      <TuringCanvasInner />
    </ReactFlowProvider>
  );
};
