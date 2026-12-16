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
  ViewportPortal,
  ReactFlowProvider,
  Connection,
  Position,
  type XYPosition,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { isPlaybackActive, useActiveProject, useTuringStore } from '../../store/useTuringStore';
import type { VTMCodeInsertTarget } from '../../store/types';
import { getCanvasBounds, nodeBox } from '../../engine/ports';
import type { Wire } from '../../engine/wireLayout';
import { useDiagramRouting } from './useDiagramRouting';
import { useCanvasDrag } from './useCanvasDrag';
import { useCanvasMeasurements } from './useCanvasMeasurements';
import { FIT_VIEW_PADDING, getMinimumCanvasZoom, MAX_CANVAS_ZOOM } from './canvasZoom';
import { DiagramOverview } from './DiagramOverview';
import { createOverviewScene, hitOverview } from './overviewScene';
import {
  createPortRolesStore,
  diffPortRoleMaps,
  PortInternalsUpdate,
  PortRoles,
  type PortRoleMap,
} from './NodePorts';
import { TuringNode, TuringEdge, type OperationNodeData } from '../../types/turing';
import { getProjectFunctionCodeError } from '../../utils/projectFunctions';
import { OperationNode, OperationNodeCard } from './OperationNode';
import { CompactCanvas, CustomTransitionEdge } from './CustomTransitionEdge';
import { RuleModal } from './RuleModal';
import { NodeInspector } from './NodeInspector';
import { VTMCodeInput } from '../inspector/VTMCodeInput';
import { CanvasToolbar } from './CanvasToolbar';
import { CanvasContextMenu, type CanvasContextMenuState } from './CanvasContextMenu';
import { ImportFunctionModal } from './ImportFunctionModal';
import { Maximize } from 'lucide-react';

const nodeTypes = {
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
const INSERTION_PAN_BUTTONS = [1];
const BULK_DRAG_MIN_NODES = 32;

const miniMapNodeColor = () => '#6366f1';

function OperationPreview({
  operation,
  position,
  previewRef,
}: {
  operation: OperationNodeData;
  position: XYPosition | null;
  previewRef: React.Ref<HTMLDivElement>;
}) {
  const zoom = useStore((state) => state.transform[2]);
  return (
    <div
      ref={previewRef}
      aria-hidden="true"
      className="pointer-events-none absolute z-10 w-max origin-top-left opacity-50"
      style={{
        left: position?.x ?? 0,
        top: position?.y ?? 0,
        visibility: position ? undefined : 'hidden',
        transform: `scale(${zoom}) translate(-50%, -50%)`,
      }}
    >
      <OperationNodeCard nodeData={operation} />
    </div>
  );
}

function estimateFlowNode(node: TuringNode): TuringNode {
  const { width, height } = nodeBox(node);
  return {
    ...node,
    measured: { width, height },
    // React Flow mounts even off-screen nodes until it has handle bounds.
    // Seed those bounds on the view only; mounted nodes measure their real ports.
    handles: node.handles ?? [
      {
        id: 'left',
        type: 'source',
        position: Position.Left,
        x: 0,
        y: height / 2,
        width: 0,
        height: 0,
      },
      {
        id: 'right',
        type: 'source',
        position: Position.Right,
        x: width,
        y: height / 2,
        width: 0,
        height: 0,
      },
      {
        id: 'top',
        type: 'source',
        position: Position.Top,
        x: width / 2,
        y: 0,
        width: 0,
        height: 0,
      },
      {
        id: 'bottom',
        type: 'source',
        position: Position.Bottom,
        x: width / 2,
        y: height,
        width: 0,
        height: 0,
      },
    ],
  };
}

function sameWire(previous: Wire | undefined, next: Wire | undefined) {
  return (
    previous === next ||
    (previous &&
      next &&
      previous.label.x === next.label.x &&
      previous.label.y === next.label.y &&
      previous.points.length === next.points.length &&
      previous.points.every(
        (point, index) => point.x === next.points[index].x && point.y === next.points[index].y
      ))
  );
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
  const { onNodesChange: applyCanvasNodeChanges, preview: dragPreview } = useCanvasDrag(
    activeProjectId,
    onNodesChange
  );
  // Selection and other presentation-only node updates should not reroute
  // the entire graph. The routing engines only inspect these box properties.
  const geometryRef = React.useRef(nodes);
  const previousGeometry = geometryRef.current;
  if (
    !dragPreview &&
    (nodes.length !== previousGeometry.length ||
      nodes.some((node, index) => {
        const old = previousGeometry[index];
        return (
          !old ||
          node.id !== old.id ||
          node.type !== old.type ||
          node.hidden !== old.hidden ||
          node.position.x !== old.position.x ||
          node.position.y !== old.position.y ||
          node.width !== old.width ||
          node.height !== old.height ||
          node.measured?.width !== old.measured?.width ||
          node.measured?.height !== old.measured?.height
        );
      }))
  )
    geometryRef.current = nodes;
  const geometryNodes = geometryRef.current;
  const viewportWidth = useStore((state) => state.width);
  const viewportHeight = useStore((state) => state.height);
  const minZoom = useMemo(
    () => getMinimumCanvasZoom(geometryNodes, viewportWidth, viewportHeight),
    [geometryNodes, viewportWidth, viewportHeight]
  );
  const routingEdgesRef = React.useRef(edges);
  const previousRoutingEdges = routingEdgesRef.current;
  if (
    edges !== previousRoutingEdges &&
    (edges.length !== previousRoutingEdges.length ||
      edges.some((edge, index) => {
        const prior = previousRoutingEdges[index];
        return (
          edge.id !== prior.id ||
          edge.source !== prior.source ||
          edge.target !== prior.target ||
          edge.sourceHandle !== prior.sourceHandle ||
          edge.targetHandle !== prior.targetHandle ||
          edge.data?.sourcePortMode !== prior.data?.sourcePortMode ||
          edge.data?.targetPortMode !== prior.data?.targetPortMode ||
          edge.data?.subMode !== prior.data?.subMode ||
          edge.data?.rules !== prior.data?.rules
        );
      }))
  )
    routingEdgesRef.current = edges;
  const {
    edges: routedEdges,
    roles,
    conflicts,
    wires,
    pending,
  } = useDiagramRouting(activeProjectId, geometryNodes, routingEdgesRef.current, false);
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
      if (
        cached &&
        cached.sourceHandle === sourceHandle &&
        cached.targetHandle === targetHandle &&
        sameWire(cached.data?.wire as Wire | undefined, wire)
      )
        return cached;
      const display = {
        ...edge,
        sourceHandle,
        targetHandle,
        data: {
          ...(edge.data ?? {
            rules: [],
            mode: '4-tuple' as const,
            subMode: 'operational' as const,
          }),
          wire,
        },
      };
      edgeRenderCache.current.set(edge, display);
      return display;
    });
  }, [edges, routedEdges, wires]);
  const draggedIds = dragPreview?.ids;
  const bulkSelection = useMemo(() => {
    let count = 0;
    for (const node of nodes) {
      if (!node.selected || node.hidden) continue;
      count += 1;
      if (count === BULK_DRAG_MIN_NODES) return true;
    }
    return false;
  }, [nodes]);
  const bulkDragNodes = useMemo(() => {
    if (!draggedIds || draggedIds.size < BULK_DRAG_MIN_NODES) return undefined;
    const moving = nodes.filter((node) => !node.hidden && draggedIds.has(node.id));
    // Child coordinates are relative to their parent, so leave those gestures to React Flow.
    if (moving.length < BULK_DRAG_MIN_NODES || moving.some((node) => node.parentId))
      return undefined;
    return moving.map((node) => ({ id: node.id, box: nodeBox(node) }));
  }, [draggedIds, nodes]);
  const liveDraggedIds = bulkDragNodes ? undefined : draggedIds;
  const previewEdges = useMemo(() => {
    if (!liveDraggedIds) return displayEdges;
    return displayEdges.map((edge) =>
      edge.data?.wire && (liveDraggedIds.has(edge.source) || liveDraggedIds.has(edge.target))
        ? { ...edge, data: { ...edge.data, wire: undefined } }
        : edge
    );
  }, [displayEdges, liveDraggedIds]);
  const selectedEdgeId = useTuringStore((s) => s.selectedEdgeId);
  const selectedNodeId = useTuringStore((s) => s.selectedNodeId);
  const chosenEdge = edges.find((e) => e.id === selectedEdgeId);
  const portError = useTuringStore((s) => s.portError);
  const clearPortError = useTuringStore((s) => s.clearPortError);
  const moved = React.useRef<'source' | 'target'>();
  const firstAlphabetSymbol = activeProject.alphabet.symbols[0] || '1';
  const firstSubMachine = (activeProject.subMachines ?? []).find(
    (sm) => Boolean(sm.code) || !sm.id.includes('_dependency_')
  );

  const { setViewport, screenToFlowPosition } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const pendingPortUpdates = React.useRef(new Set<string>());
  const enqueuePortUpdate = useCallback(
    (id: string) => {
      const queue = pendingPortUpdates.current;
      if (queue.size === 0) {
        queueMicrotask(() => {
          const ids = [...queue];
          queue.clear();
          updateNodeInternals(ids);
        });
      }
      queue.add(id);
    },
    [updateNodeInternals]
  );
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
      const next =
        zoom < (level === 'overview' ? 0.58 : 0.48)
          ? 'overview'
          : zoom < (level === 'full' ? 0.5 : 0.62)
            ? 'compact'
            : 'full';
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
      if (state.transform[2] !== previous.transform[2])
        syncZoom(state.transform[2], previous.transform[2]);
    });
    return () => {
      clearTimeout(restoreTimer);
      unsubscribe();
    };
  }, [canDrawOverview, flowStore, largeDiagram]);
  const compactCanvas = largeDiagram && detail !== 'full' && !showAllForExport;
  const overview = compactCanvas && detail === 'overview' && canDrawOverview;
  const bulkOverview = overview && bulkSelection;
  useEffect(() => {
    if (!bulkOverview || flowStore.getState().nodesSelectionActive) return;
    // Hidden view nodes still participate in React Flow's native group drag.
    flowStore.setState({ nodesSelectionActive: true });
    return () => flowStore.setState({ nodesSelectionActive: false });
  }, [activeProjectId, bulkOverview, flowStore]);
  const { measuredIds, onNodesChange: handleNodesChange } = useCanvasMeasurements(
    activeProjectId,
    largeDiagram && !showAllForExport,
    applyCanvasNodeChanges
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
    // Keep React Flow's nodes and wires stationary while only the group outline moves.
    if (!dragPreview || bulkDragNodes) return flowNodes;
    return flowNodes.map((node) => {
      const change = dragPreview.changes.get(node.id);
      return change
        ? { ...node, position: change.position ?? node.position, dragging: true }
        : node;
    });
  }, [flowNodes, dragPreview, bulkDragNodes]);
  let bulkDragBounds;
  if (bulkDragNodes && dragPreview) {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const { id, box } of bulkDragNodes) {
      const { x, y } = dragPreview.changes.get(id)?.position ?? box;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + box.width);
      bottom = Math.max(bottom, y + box.height);
    }
    bulkDragBounds = { x: left, y: top, width: right - left, height: bottom - top };
  }
  const scene = useMemo(
    () => (overview ? createOverviewScene(nodes, displayEdges) : undefined),
    [displayEdges, nodes, overview]
  );
  const mapScene = useMemo(
    () => (canDrawOverview && showMiniMap ? createOverviewScene(nodes, EMPTY_EDGES) : undefined),
    [canDrawOverview, nodes, showMiniMap]
  );
  const overviewDetails = useMemo(() => {
    if (!overview) return undefined;
    const nodeIds = new Set<string>();
    const edgeIds = new Set<string>();
    for (const node of nodes) {
      if (
        !node.hidden &&
        ((!bulkOverview && node.selected) ||
          node.id === selectedNodeId ||
          liveDraggedIds?.has(node.id))
      )
        nodeIds.add(node.id);
    }
    for (const edge of edges) {
      if (edge.hidden || !((!bulkOverview && edge.selected) || edge.id === selectedEdgeId))
        continue;
      edgeIds.add(edge.id);
      nodeIds.add(edge.source);
      nodeIds.add(edge.target);
    }
    return { nodeIds, edgeIds };
  }, [bulkOverview, edges, liveDraggedIds, nodes, overview, selectedEdgeId, selectedNodeId]);
  const interactiveNodes = useMemo(() => {
    if (!overviewDetails) return previewNodes;
    const overviewNodes: TuringNode[] = [];
    for (const node of previewNodes) {
      if (overviewDetails.nodeIds.has(node.id)) overviewNodes.push(node);
      else if (bulkOverview && node.selected && !node.hidden)
        overviewNodes.push({ ...node, hidden: true });
    }
    return overviewNodes;
  }, [bulkOverview, overviewDetails, previewNodes]);
  const interactiveEdges = useMemo(() => {
    if (!overviewDetails) return previewEdges;
    const overviewEdges: TuringEdge[] = [];
    for (const edge of previewEdges) {
      if (overviewDetails.edgeIds.has(edge.id)) overviewEdges.push(edge);
      else if (bulkOverview && edge.selected && !edge.hidden)
        overviewEdges.push({ ...edge, hidden: true });
    }
    return overviewEdges;
  }, [bulkOverview, overviewDetails, previewEdges]);
  const fitDiagram = useCallback(
    (duration = 300) => {
      const { width, height } = flowStore.getState();
      const projectNodes = useTuringStore.getState().getActiveProject().nodes;
      const bounds = getCanvasBounds(projectNodes);
      if (!bounds || !width || !height) return;
      const minimum = getMinimumCanvasZoom(projectNodes, width, height);
      const viewport = getViewportForBounds(
        bounds,
        width,
        height,
        minimum,
        MAX_CANVAS_ZOOM,
        FIT_VIEW_PADDING
      );
      void setViewport(viewport, { duration });
    },
    [flowStore, setViewport]
  );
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
  const [insertion, setInsertion] = useState<OperationNodeData | null>(null);
  const [insertionPointer, setInsertionPointer] = useState<XYPosition | null>(null);
  const insertionPreviewRef = useRef<HTMLDivElement>(null);
  const [selectionRect, setSelectionRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<CanvasContextMenuState | null>(null);
  const [codePanel, setCodePanel] = useState<{ target?: VTMCodeInsertTarget } | null>(null);
  const [functionProjectId, setFunctionProjectId] = useState('');
  const [functionCode, setFunctionCode] = useState('');
  const [functionPosition, setFunctionPosition] = useState<{ x: number; y: number } | null>(null);
  const [functionImportError, setFunctionImportError] = useState('');
  const functionSources = useMemo(
    () =>
      projects.filter(
        (project) =>
          project.id !== activeProjectId &&
          project.mode === '4-tuple' &&
          project.subMode === 'operational' &&
          project.nodes.length > 0
      ),
    [projects, activeProjectId]
  );
  const selectedFunctionProjectId = functionSources.some(
    (project) => project.id === functionProjectId
  )
    ? functionProjectId
    : (functionSources[0]?.id ?? '');
  const suggestedFunctionCode = [...'KABCDEFGHIJLMNOPQRSTUVWXYZ'].find(
    (code) => !getProjectFunctionCodeError(activeProject, code)
  );
  const functionCodeError = suggestedFunctionCode
    ? getProjectFunctionCodeError(activeProject, functionCode)
    : t('Нет свободных букв для новой функции.');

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

  const handlePaneClick = useCallback(
    (event: React.MouseEvent) => {
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const hit = scene && hitOverview(scene, position, flowStore.getState().transform[2]);
      setSelectedNodeId(hit?.nodeId ?? null);
      setSelectedEdgeId(hit?.edgeId ?? null);
      setContextMenu(null);
      if (portError) clearPortError();
      const nodeId = hit?.nodeId;
      if (nodeId) {
        const selected =
          event.ctrlKey || event.metaKey
            ? nodes.filter((node) => node.selected && node.id !== nodeId).map((node) => node.id)
            : [];
        // The pane clears React Flow's old selection after calling onPaneClick.
        queueMicrotask(() => {
          if (useTuringStore.getState().activeProjectId !== activeProjectId) return;
          onNodesChange(
            [...selected, nodeId].map((id) => ({ id, type: 'select', selected: true }))
          );
        });
      }
    },
    [
      activeProjectId,
      clearPortError,
      flowStore,
      nodes,
      onNodesChange,
      portError,
      scene,
      screenToFlowPosition,
      setSelectedEdgeId,
      setSelectedNodeId,
    ]
  );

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

  const openCodeAtContextMenu = (attachToNode = false) => {
    if (!contextMenu) return;
    setInsertion(null);
    setCodePanel({
      target:
        attachToNode && contextMenu.nodeId
          ? { nodeId: contextMenu.nodeId }
          : { position: { x: contextMenu.flowX, y: contextMenu.flowY } },
    });
    setContextMenu(null);
  };

  // Re-fit view when switching active project
  useEffect(() => {
    setContextMenu(null);
    setInsertion(null);
    setInsertionPointer(null);
    setCodePanel((panel) => (panel?.target ? {} : panel));
    setFunctionPosition(null);
    selectionCleanup.current?.();
    setSelectionRect(null);
    const timer = setTimeout(() => {
      fitDiagram();
    }, 50);
    return () => clearTimeout(timer);
  }, [activeProjectId, fitDiagram]);

  useEffect(() => () => selectionCleanup.current?.(), []);

  useEffect(() => {
    if (!insertion) return;
    const cancelInsertion = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setInsertion(null);
      setInsertionPointer(null);
    };
    document.addEventListener('keydown', cancelInsertion, true);
    return () => document.removeEventListener('keydown', cancelInsertion, true);
  }, [insertion]);

  const updateInsertionPointer = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!insertion) return;
    if (!(event.target as Element).closest('.react-flow__renderer')) {
      setInsertionPointer(null);
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    setInsertionPointer({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
  };

  const placeOperation = (event: React.MouseEvent<HTMLDivElement>) => {
    const preview = insertionPreviewRef.current;
    if (
      !insertion ||
      !preview ||
      event.button !== 0 ||
      !(event.target as Element).closest('.react-flow__renderer')
    ) {
      return;
    }
    event.stopPropagation();
    const { width, height } = preview.getBoundingClientRect();
    const position = screenToFlowPosition({
      x: event.clientX - width / 2,
      y: event.clientY - height / 2,
    });
    addOperationNode(
      insertion.opType,
      insertion.label,
      insertion.symbolToWrite,
      position,
      insertion.subMachineId
        ? { id: insertion.subMachineId, name: insertion.subMachineName ?? insertion.label }
        : undefined
    );
    updateInsertionPointer(event);
  };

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
    const updateRect = (x: number, y: number) =>
      setSelectionRect({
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
      const changes = previewNodes.map((node) => {
        const box = nodeBox(node);
        return {
          type: 'select' as const,
          id: node.id,
          selected:
            !node.hidden &&
            Math.abs(up.clientX - start.x) >= 3 &&
            Math.abs(up.clientY - start.y) >= 3 &&
            box.x < right &&
            box.x + box.width > left &&
            box.y < bottom &&
            box.y + box.height > top,
        };
      });
      onNodesChange(changes);
      onEdgesChange(
        useTuringStore
          .getState()
          .getActiveProject()
          .edges.filter((edge) => edge.selected)
          .map((edge) => ({
            type: 'select' as const,
            id: edge.id,
            selected: false,
          }))
      );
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
      setFunctionImportError(t('Не удалось добавить функцию на схему.'));
    }
  };

  return (
    <div
      ref={canvasRef}
      data-compact-canvas={compactCanvas || undefined}
      data-canvas-overview={overview || undefined}
      data-bulk-selection={bulkSelection || undefined}
      data-bulk-drag={Boolean(bulkDragBounds) || undefined}
      onMouseDownCapture={startRectangleSelection}
      onMouseMove={updateInsertionPointer}
      onMouseLeave={() => setInsertionPointer(null)}
      onClickCapture={placeOperation}
      className="relative w-full h-full bg-zinc-100 dark:bg-black overflow-hidden"
    >
      <CanvasToolbar
        selectionMode={selectionMode}
        onToggleSelectionMode={() => {
          setInsertion(null);
          setSelectionMode((value) => !value);
          setContextMenu(null);
        }}
        hasGraphContent={nodes.length > 0 || edges.length > 0}
        onRequestClearCanvas={() => {
          const projectId = activeProjectId;
          openConfirmModal({
            title: t('Очистить холст?'),
            message: t(
              'Все узлы, связи и правила текущей схемы будут удалены. Проект, алфавит и тесты сохранятся. Действие можно отменить.'
            ),
            confirmLabel: t('Очистить'),
            onConfirm: () => {
              if (useTuringStore.getState().activeProjectId === projectId) clearCanvas();
            },
          });
        }}
        firstAlphabetSymbol={firstAlphabetSymbol}
        firstSubMachine={firstSubMachine}
        insertionType={insertion?.opType}
        onChooseInsertion={(opType, label, symbolToWrite, subMachine) => {
          setSelectionMode(false);
          setCodePanel(null);
          setContextMenu(null);
          setInsertionPointer(null);
          setInsertion({
            opType,
            label,
            symbolToWrite,
            subMachineId: subMachine?.id,
            subMachineName: subMachine?.name,
          });
        }}
        onToggleCodePanel={() => {
          setInsertion(null);
          setCodePanel((panel) => (panel ? null : {}));
        }}
        onAutoLayout={handleAutoLayout}
        canUndo={canUndoEditor}
        canRedo={canRedoEditor}
        onUndo={undoEditor}
        onRedo={redoEditor}
        chosenEdge={chosenEdge}
        onReconnectEdge={reconnectEdge}
      />
      {(selectionMode || insertion) && (
        <div className="pointer-events-none absolute bottom-3 left-14 z-10 rounded border border-zinc-300 bg-white/95 px-2 py-1 text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-300">
          {insertion
            ? t('ЛКМ — вставить · Esc — выйти из режима вставки')
            : t('ПКМ — выделить · ЛКМ — переместить · Delete — удалить')}
        </div>
      )}
      {selectionRect && (
        <div
          className="pointer-events-none absolute z-30 border border-sky-500 bg-sky-500/15"
          style={{
            left: selectionRect.x,
            top: selectionRect.y,
            width: selectionRect.width,
            height: selectionRect.height,
          }}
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
            {portError
              ? message(portError)
              : t(
                  'Конфликт направлений ({0}). Выберите переход и измените точку.',
                  [...conflicts].join(', ')
                )}
          </span>
          {portError && (
            <button
              type="button"
              onClick={clearPortError}
              aria-label={t('Закрыть сообщение об ошибке')}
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
            <span>{t('Код')}</span>
            <button
              type="button"
              onClick={() => setCodePanel(null)}
              className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              aria-label={t('Закрыть панель кода')}
            >
              ×
            </button>
          </div>
          <VTMCodeInput
            getInsertTarget={() => {
              if (codePanel.target) return codePanel.target;
              const bounds = canvasRef.current?.getBoundingClientRect();
              if (!bounds) return;
              return {
                center: screenToFlowPosition({
                  x: bounds.left + bounds.width / 2,
                  y: bounds.top + bounds.height / 2,
                }),
              };
            }}
            onInsertAndSelect={
              codePanel.target
                ? undefined
                : () => {
                    setCodePanel(null);
                    setSelectionMode(true);
                  }
            }
          />
        </div>
      )}

      <CompactCanvas.Provider value={compactCanvas}>
        <PortInternalsUpdate.Provider value={enqueuePortUpdate}>
          <PortRoles.Provider value={portRolesStore}>
            <ReactFlow
              data-routing-pending={pending || undefined}
              data-viewport-only={largeDiagram || undefined}
              onlyRenderVisibleElements={largeDiagram && !showAllForExport}
              nodes={interactiveNodes}
              edges={interactiveEdges}
              onNodesChange={handleNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onReconnect={handleReconnect}
              onReconnectStart={(_, __, fixed) => {
                moved.current = fixed === 'source' ? 'target' : 'source';
              }}
              edgesReconnectable={!insertion}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              defaultEdgeOptions={defaultEdgeOptions}
              nodesDraggable={!insertion}
              nodesConnectable={!insertion}
              elementsSelectable={!insertion}
              // Pan gestures swallow clicks if the pointer moves between press and release.
              panOnDrag={insertion ? INSERTION_PAN_BUTTONS : true}
              panActivationKeyCode={insertion ? null : 'Space'}
              zoomOnDoubleClick={!insertion}
              connectionMode={ConnectionMode.Loose}
              connectionLineType={ConnectionLineType.SmoothStep}
              connectionLineStyle={{ stroke: '#2563eb', strokeWidth: 2.5 }}
              deleteKeyCode={null}
              disableKeyboardA11y={playbackActive}
              onPaneContextMenu={
                selectionMode ? (event) => event.preventDefault() : handlePaneContextMenu
              }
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
                <DiagramOverview
                  scene={scene}
                  dark={theme === 'dark'}
                  detailedNodes={overviewDetails.nodeIds}
                  detailedEdges={overviewDetails.edgeIds}
                  drag={bulkDragBounds ? undefined : dragPreview?.changes}
                />
              )}
              {bulkDragBounds && (
                <ViewportPortal>
                  <svg
                    aria-hidden="true"
                    data-bulk-drag-outline=""
                    className="pointer-events-none absolute left-0 top-0 overflow-visible"
                    style={{ transform: `translate(${bulkDragBounds.x}px, ${bulkDragBounds.y}px)` }}
                    width={bulkDragBounds.width}
                    height={bulkDragBounds.height}
                  >
                    <rect
                      width="100%"
                      height="100%"
                      className="fill-none stroke-sky-600 dark:stroke-sky-400"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                </ViewportPortal>
              )}
              {canvasBackground !== 'none' && !overview && (
                <Background
                  variant={
                    canvasBackground === 'lines' ? BackgroundVariant.Lines : BackgroundVariant.Dots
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
                  <ControlButton
                    className="react-flow__controls-fitview"
                    onClick={() => fitDiagram()}
                    title={t('Вписать схему в экран')}
                    aria-label={t('Вписать схему в экран')}
                  >
                    <Maximize />
                  </ControlButton>
                </Controls>
              )}
              {mapScene && !showAllForExport && (
                <DiagramOverview scene={mapScene} dark={theme === 'dark'} mini />
              )}
              {showMiniMap && !canDrawOverview && (
                <MiniMap
                  nodeColor={miniMapNodeColor}
                  maskColor={
                    theme === 'dark' ? 'rgba(9, 9, 11, 0.75)' : 'rgba(244, 244, 245, 0.75)'
                  }
                  className="!bg-white/95 dark:!bg-zinc-900/95 !border-zinc-200 dark:!border-zinc-800 !shadow-sm !rounded-md overflow-hidden"
                />
              )}
            </ReactFlow>
          </PortRoles.Provider>
        </PortInternalsUpdate.Provider>
      </CompactCanvas.Provider>
      {insertion && !showAllForExport && (
        <OperationPreview
          operation={insertion}
          position={contextMenu ? null : insertionPointer}
          previewRef={insertionPreviewRef}
        />
      )}
      {pending && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-2 left-2 z-10 rounded bg-zinc-100 px-2 py-1 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
        >
          {t('Расчёт переходов…')}
        </div>
      )}

      {contextMenu && (
        <CanvasContextMenu
          menu={contextMenu}
          firstAlphabetSymbol={firstAlphabetSymbol}
          onClose={() => setContextMenu(null)}
          onDeleteNode={(nodeId) => {
            deleteNode(nodeId);
            setSelectedNodeId(null);
            setContextMenu(null);
          }}
          onOpenCodeAtContextMenu={() => openCodeAtContextMenu()}
          onOpenCodeAttachedToNode={() => openCodeAtContextMenu(true)}
          onOpenFunctionDialog={(position) => {
            setFunctionProjectId(functionSources[0]?.id ?? '');
            setFunctionCode(suggestedFunctionCode ?? '');
            setFunctionImportError('');
            setFunctionPosition(position);
            setContextMenu(null);
          }}
          onAddOperationAt={addOperationAt}
        />
      )}

      {functionPosition && (
        <ImportFunctionModal
          functionSources={functionSources}
          selectedProjectId={selectedFunctionProjectId}
          functionCode={functionCode}
          codeError={functionCodeError}
          importError={functionImportError}
          onSelectProject={(projectId) => {
            setFunctionProjectId(projectId);
            setFunctionImportError('');
          }}
          onChangeCode={(code) => {
            setFunctionCode(code);
            setFunctionImportError('');
          }}
          onSubmit={importProjectFunction}
          onClose={() => setFunctionPosition(null)}
        />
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
