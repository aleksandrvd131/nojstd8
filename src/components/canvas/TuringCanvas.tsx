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
  type XYPosition,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { isPlaybackActive, useActiveProject, useTuringStore } from '../../store/useTuringStore';
import type { VTMCodeInsertTarget } from '../../store/types';
import { getCanvasBounds, nodeBox } from '../../engine/ports';
import type { Wire } from '../../engine/wireLayout';
import { useDiagramRouting } from './useDiagramRouting';
import { useCanvasDrag } from './useCanvasDrag';
import { estimateFlowNode, useCanvasMeasurements } from './useCanvasMeasurements';
import {
  FIT_VIEW_PADDING,
  getMinimumCanvasZoom,
  LARGE_DIAGRAM_THRESHOLD,
  MAX_CANVAS_ZOOM,
  OVERVIEW_ZOOM,
} from './canvasZoom';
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
import { OperationNode, OperationNodeCard } from './OperationNode';
import { CanvasEdgeLabels, CustomTransitionEdge } from './CustomTransitionEdge';
import { RuleModal } from './RuleModal';
import { NodeInspector } from './NodeInspector';
import { VTMCodeInput } from '../inspector/VTMCodeInput';
import { CanvasToolbar } from './CanvasToolbar';
import { CanvasContextMenu, type CanvasContextMenuState } from './CanvasContextMenu';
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

interface TuringCanvasProps {
  onOpenExecutionView?: () => void;
}

const snowTileWidth = 1792;
const snowTileHeight = 1024;
const snowTile = (() => {
  // Keep the scatter fixed as the viewport moves.
  let seed = 267;
  const sample = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  return Array.from({ length: 86 }, (_, index) => ({
    x: 10 + sample() * (snowTileWidth - 20),
    y: 10 + sample() * (snowTileHeight - 20),
    size: 0.68 + sample() * 0.72,
    rotation: sample() * 60,
    opacity: 0.45 + sample() * 0.55,
    isDot: index % 3 === 0,
  }));
})();

const NewYearBackdrop = React.memo(function NewYearBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flow = useStoreApi();
  const theme = useTuringStore((state) => state.theme);

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element || typeof Path2D === 'undefined') return;
    const ctx = element.getContext('2d');
    if (!ctx) return;
    // Cache one vector path per flake so fine branches stay sharp at fractional zoom.
    const branch = new Path2D('M0 -9V9 M-2.5 -7L0 -4.5L2.5 -7 M-2.5 7L0 4.5L2.5 7');
    const dot = new Path2D();
    dot.arc(0, 0, 1, 0, 2 * Math.PI);
    const flakes = snowTile.map((flake) => {
      const path = new Path2D();
      for (let arm = 0; arm < 3; arm++) {
        path.addPath(branch, new DOMMatrix().rotate(flake.rotation + arm * 60));
      }
      return { ...flake, path };
    });

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const margin = 64;
    let animation: Animation | undefined;
    let origin: { x: number; y: number; zoom: number; dpr: number; reduced: boolean } | undefined;
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    function draw(time: number) {
      frame = 0;
      if (!element || !ctx) return;
      const { width, height, transform } = flow.getState();
      const [x, y, zoom] = transform;
      if (!width || !height || zoom <= 0.15) {
        animation?.cancel();
        element.style.visibility = 'hidden';
        origin = undefined;
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelsX = Math.ceil((width + 2 * margin) * dpr);
      const pixelsY = Math.ceil((height + 2 * margin) * dpr);
      // Reuse the painted border during pans. Falling and panning use independent
      // CSS properties. Repaint from the same clock when the border runs out.
      if (
        origin &&
        origin.zoom === zoom &&
        origin.dpr === dpr &&
        origin.reduced === reduced.matches &&
        element.width === pixelsX &&
        element.height === pixelsY &&
        Math.abs(x - origin.x) <= margin &&
        Math.abs(y - origin.y) <= margin / 2
      ) {
        element.style.translate = `${x - origin.x}px ${y - origin.y}px`;
        return;
      }
      animation?.cancel();
      origin = { x, y, zoom, dpr, reduced: reduced.matches };
      element.style.visibility = '';
      element.style.translate = 'none';
      element.style.inset = `-${margin}px`;
      element.style.width = `${width + 2 * margin}px`;
      element.style.height = `${height + 2 * margin}px`;
      if (element.width !== pixelsX) element.width = pixelsX;
      if (element.height !== pixelsY) element.height = pixelsY;
      ctx.resetTransform();
      ctx.clearRect(0, 0, pixelsX, pixelsY);
      ctx.strokeStyle = ctx.fillStyle = theme === 'dark' ? '#bae6fd' : '#075985';
      ctx.lineCap = 'round';
      const alpha = 0.2 * Math.min(1, (zoom - 0.15) / 0.2);
      const fall = reduced.matches ? 0 : (time * 0.008) % snowTileHeight;
      const dx = snowTileWidth * zoom;
      const dy = snowTileHeight * zoom;
      for (const flake of flakes) {
        const scale = flake.size * zoom;
        const small = flake.isDot || scale < 0.45;
        const radius = small ? Math.max(0.65, scale * 1.8) : scale * 10;
        const left = (x + flake.x * zoom) % dx;
        const top = (y + (flake.y + fall) * zoom) % dy;
        const factor = (small ? radius : scale) * dpr;
        ctx.globalAlpha = alpha * flake.opacity;
        ctx.lineWidth = Math.max(1, 0.8 / scale);
        for (let px = left - dx; px < width + margin + radius; px += dx) {
          if (px < -margin - radius) continue;
          for (let py = top - dy; py < height + margin + radius; py += dy) {
            if (py < -margin - radius) continue;
            ctx.setTransform(factor, 0, 0, factor, (px + margin) * dpr, (py + margin) * dpr);
            if (small) ctx.fill(dot);
            else ctx.stroke(flake.path);
          }
        }
      }
      if (!reduced.matches) {
        const distance = margin / 2;
        animation = element.animate(
          [{ transform: 'translateY(0)' }, { transform: `translateY(${distance}px)` }],
          { duration: distance / (0.008 * zoom), fill: 'forwards' }
        );
        animation.onfinish = () => {
          origin = undefined;
          schedule();
        };
      }
    }
    const unsubscribe = flow.subscribe((state, previous) => {
      if (
        state.transform !== previous.transform ||
        state.width !== previous.width ||
        state.height !== previous.height
      ) {
        schedule();
      }
    });
    reduced.addEventListener('change', schedule);
    schedule();
    return () => {
      unsubscribe();
      reduced.removeEventListener('change', schedule);
      animation?.cancel();
      cancelAnimationFrame(frame);
    };
  }, [flow, theme]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-new-year-backdrop=""
      data-export-control=""
      className="pointer-events-none absolute -z-[1]"
    />
  );
});

const TuringCanvasInner: React.FC<TuringCanvasProps> = ({ onOpenExecutionView }) => {
  const { t, message } = useTranslation();
  const activeProjectId = useTuringStore((s) => s.activeProjectId);
  const playbackActive = useTuringStore(isPlaybackActive);
  const theme = useTuringStore((s) => s.theme);
  const canvasBackground = useTuringStore((s) => s.canvasBackground);
  const newYearAppearance = useTuringStore((s) => s.newYearAppearance);
  const showMiniMap = useTuringStore((s) => s.showMiniMap);
  const showCanvasControls = useTuringStore((s) => s.showCanvasControls);
  const onNodesChange = useTuringStore((s) => s.onNodesChange);
  const onEdgesChange = useTuringStore((s) => s.onEdgesChange);
  const onConnect = useTuringStore((s) => s.onConnect);
  const reconnectEdge = useTuringStore((s) => s.reconnectEdge);
  const setSelectedNodeId = useTuringStore((s) => s.setSelectedNodeId);
  const setSelectedEdgeId = useTuringStore((s) => s.setSelectedEdgeId);
  const deleteNode = useTuringStore((s) => s.deleteNode);
  const setNodeBreakpoint = useTuringStore((s) => s.setNodeBreakpoint);
  const clearCanvas = useTuringStore((s) => s.clearCanvas);
  const openConfirmModal = useTuringStore((s) => s.openConfirmModal);

  const addOperationNode = useTuringStore((s) => s.addOperationNode);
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
          ...(edge.data ?? { rules: [] }),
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
  const bulkDragWires = useMemo(() => {
    if (!bulkDragNodes || !draggedIds) return undefined;
    const incident = displayEdges.filter(
      (edge) => draggedIds.has(edge.source) || draggedIds.has(edge.target)
    );
    return createOverviewScene(nodes, incident);
  }, [bulkDragNodes, displayEdges, draggedIds, nodes]);
  const liveDraggedIds = bulkDragNodes ? undefined : draggedIds;
  const previewEdges = useMemo(() => {
    if (bulkDragWires) return displayEdges.filter((edge) => !bulkDragWires.wires.has(edge.id));
    if (!liveDraggedIds) return displayEdges;
    return displayEdges.map((edge) =>
      edge.data?.wire && (liveDraggedIds.has(edge.source) || liveDraggedIds.has(edge.target))
        ? { ...edge, data: { ...edge.data, wire: undefined } }
        : edge
    );
  }, [bulkDragWires, displayEdges, liveDraggedIds]);
  const selectedEdgeId = useTuringStore((s) => s.selectedEdgeId);
  const selectedNodeId = useTuringStore((s) => s.selectedNodeId);
  const chosenEdge = edges.find((e) => e.id === selectedEdgeId);
  const portError = useTuringStore((s) => s.portError);
  const clearPortError = useTuringStore((s) => s.clearPortError);
  const moved = React.useRef<'source' | 'target'>();
  const firstAlphabetSymbol =
    activeProject.alphabet.symbols[0] || activeProject.alphabet.blankSymbol;
  const firstSubMachine = (activeProject.subMachines ?? []).find(
    (sm) => Boolean(sm.code) || !sm.id.includes('_dependency_')
  );

  const { setViewport, screenToFlowPosition, setCenter, getNode } = useReactFlow();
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
  const largeDiagram =
    nodes.length >= LARGE_DIAGRAM_THRESHOLD || edges.length >= LARGE_DIAGRAM_THRESHOLD;
  const canDrawOverview = (largeDiagram || nodes.length >= 50) && typeof Path2D !== 'undefined';
  const [movingViewport, setMovingViewport] = useState(false);
  const [showAllForExport, setShowAllForExport] = useState(false);
  const [detail, setDetail] = useState<
    'full' | 'compact' | 'overview' | 'restoring-nodes' | 'restoring-labels'
  >('full');
  const detailRef = useRef(detail);
  const restoreDetailTimer = useRef<ReturnType<typeof setTimeout>>();
  const restoreDetailFrame = useRef<number>();
  const cancelDetailRestore = useCallback(() => {
    clearTimeout(restoreDetailTimer.current);
    if (restoreDetailFrame.current !== undefined) cancelAnimationFrame(restoreDetailFrame.current);
  }, []);
  const flowStore = useStoreApi();
  const focusDiagramNode = useCallback(
    (event: Event) => {
      const nodeId = (event as CustomEvent<string>).detail;
      const node = getNode(nodeId) ?? nodes.find((candidate) => candidate.id === nodeId);
      if (!node || node.hidden) return;
      const bounds = nodeBox(node);
      void setCenter(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, {
        zoom: Math.max(flowStore.getState().transform[2], 0.8),
        duration: 250,
      });
    },
    [flowStore, getNode, nodes, setCenter]
  );
  useEffect(() => {
    window.addEventListener('diagram-focus-node', focusDiagramNode);
    return () => window.removeEventListener('diagram-focus-node', focusDiagramNode);
  }, [focusDiagramNode]);
  const showOverview = useCallback(() => {
    if (detailRef.current === 'overview') return;
    detailRef.current = 'overview';
    // Remove detailed elements before React Flow recalculates visibility at the new zoom.
    flushSync(() => setDetail('overview'));
  }, []);
  const syncDetail = useCallback(
    (zoom: number, beforeViewportChange = false) => {
      cancelDetailRestore();
      const publish = (next: typeof detail) => {
        if (detailRef.current === next) return;
        if (beforeViewportChange && next === 'overview') return showOverview();
        detailRef.current = next;
        setDetail(next);
      };
      if (!largeDiagram) {
        publish('full');
        return;
      }

      const level = detailRef.current;
      const next =
        canDrawOverview && zoom < (level === 'overview' ? 0.58 : OVERVIEW_ZOOM)
          ? 'overview'
          : zoom < (level === 'full' ? 0.5 : 0.62)
            ? 'compact'
            : 'full';
      // At editing scales keep the visible cards mounted behind the gesture preview.
      if (canDrawOverview && beforeViewportChange && zoom < 0.75) {
        publish('overview');
      }
      if (detailRef.current === 'overview' && next !== 'overview' && canDrawOverview) {
        // Restore detail once zoom settles instead of mounting cards on every wheel step.
        restoreDetailTimer.current = setTimeout(() => {
          if (next !== 'full') return publish(next);
          const afterPaint = (action: () => void) => {
            restoreDetailFrame.current = requestAnimationFrame(() => {
              restoreDetailFrame.current = requestAnimationFrame(action);
            });
          };
          // Keep the overview visible while cards and handles mount, then
          // wire up React Flow edges before showing their HTML label portals.
          publish('restoring-nodes');
          afterPaint(() => {
            publish('restoring-labels');
            afterPaint(() => publish('full'));
          });
        }, 110);
      } else {
        publish(next);
      }
    },
    [cancelDetailRestore, canDrawOverview, largeDiagram, showOverview]
  );
  useLayoutEffect(() => {
    syncDetail(flowStore.getState().transform[2]);
    return cancelDetailRestore;
  }, [cancelDetailRestore, flowStore, syncDetail]);
  const handleViewportChange = useCallback(
    ({ zoom }: { zoom: number }) => {
      const currentZoom = flowStore.getState().transform[2];
      if (zoom !== currentZoom) syncDetail(zoom, true);
    },
    [flowStore, syncDetail]
  );
  const compactCanvas = largeDiagram && detail !== 'full' && !showAllForExport;
  const overview = compactCanvas && detail === 'overview' && canDrawOverview;
  const restoringDetail = detail === 'restoring-nodes' || detail === 'restoring-labels';
  const previewViewport =
    !overview && canDrawOverview && (movingViewport || restoringDetail) && !showAllForExport;
  const bulkOverview = overview && bulkSelection;
  useEffect(() => {
    if (!bulkOverview || flowStore.getState().nodesSelectionActive) return;
    // Hidden view nodes still participate in React Flow's native group drag.
    flowStore.setState({ nodesSelectionActive: true });
    return () => flowStore.setState({ nodesSelectionActive: false });
  }, [activeProjectId, bulkOverview, flowStore]);
  const {
    measuredIds,
    estimates,
    onNodesChange: handleNodesChange,
  } = useCanvasMeasurements(
    activeProjectId,
    largeDiagram && !showAllForExport,
    applyCanvasNodeChanges
  );
  const lastOverview = React.useRef(false);
  // React Flow drops the internal measurements of nodes removed from its DOM
  // layer. Seed their known dimensions again when switching back to detail.
  if (lastOverview.current && !overview) measuredIds.clear();
  lastOverview.current = overview;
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
  let bulkDragPath: string | undefined;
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
    if (bulkDragWires) {
      const shift = (id: string) => {
        const from = bulkDragWires.cards.get(id);
        const to = dragPreview.changes.get(id)?.position;
        return from && to ? { x: to.x - from.x, y: to.y - from.y } : { x: 0, y: 0 };
      };
      const segments: string[] = [];
      for (const { edge, points } of bulkDragWires.wires.values()) {
        const first = points[0];
        const last = points[points.length - 1];
        if (!first || !last) continue;
        const source = shift(edge.source);
        const target = shift(edge.target);
        segments.push(`M${first.x + source.x},${first.y + source.y}`);
        if (source.x === target.x && source.y === target.y) {
          for (let i = 1; i < points.length; i++) {
            segments.push(`L${points[i].x + source.x},${points[i].y + source.y}`);
          }
        } else {
          segments.push(`L${last.x + target.x},${last.y + target.y}`);
        }
      }
      bulkDragPath = segments.join('');
    }
  }
  const scene = useMemo(
    () => (overview || previewViewport ? createOverviewScene(nodes, previewEdges) : undefined),
    [previewEdges, nodes, overview, previewViewport]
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
    if (detail === 'restoring-nodes' && !showAllForExport) return EMPTY_EDGES;
    if (!overviewDetails) return previewEdges;
    const overviewEdges: TuringEdge[] = [];
    for (const edge of previewEdges) {
      if (overviewDetails.edgeIds.has(edge.id)) overviewEdges.push(edge);
      else if (bulkOverview && edge.selected && !edge.hidden)
        overviewEdges.push({ ...edge, hidden: true });
    }
    return overviewEdges;
  }, [bulkOverview, detail, overviewDetails, previewEdges, showAllForExport]);
  const fitDiagram = useCallback(
    (duration = 300) => {
      const { width, height } = flowStore.getState();
      const { nodes: projectNodes, edges: projectEdges } = useTuringStore
        .getState()
        .getActiveProject();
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
      if (
        viewport.zoom < OVERVIEW_ZOOM &&
        typeof Path2D !== 'undefined' &&
        (projectNodes.length >= LARGE_DIAGRAM_THRESHOLD ||
          projectEdges.length >= LARGE_DIAGRAM_THRESHOLD)
      ) {
        cancelDetailRestore();
        showOverview();
      }
      void setViewport(viewport, { duration });
    },
    [cancelDetailRestore, flowStore, setViewport, showOverview]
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
  const contextMenuNode = contextMenu?.nodeId
    ? nodes.find((node) => node.id === contextMenu.nodeId)
    : undefined;
  const [codePanel, setCodePanel] = useState<{ target?: VTMCodeInsertTarget } | null>(null);
  const centerOnMiniMap = useCallback(
    (position: XYPosition) => {
      setCenter(position.x, position.y, { zoom: flowStore.getState().transform[2] });
    },
    [flowStore, setCenter]
  );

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

  const openActiveCall = useCallback(
    (event: React.MouseEvent, nodeId: string) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (useTuringStore.getState().runtime.callStack[0]?.callerNodeId === nodeId) {
        onOpenExecutionView?.();
      }
    },
    [onOpenExecutionView]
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
        openActiveCall(event, nodeId);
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
      openActiveCall,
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
    (
      opType: Parameters<typeof addOperationNode>[0],
      label?: string,
      symbolToWrite?: string,
      subMachine?: typeof firstSubMachine
    ) => {
      if (!contextMenu) return;
      addOperationNode(
        opType,
        label,
        symbolToWrite,
        { x: contextMenu.flowX, y: contextMenu.flowY },
        subMachine
      );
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
    const target = event.target as Element;
    if (!target.closest('.react-flow__renderer') || target.closest('.react-flow__minimap')) {
      setInsertionPointer(null);
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    setInsertionPointer({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
  };

  const placeOperation = (event: React.MouseEvent<HTMLDivElement>) => {
    const preview = insertionPreviewRef.current;
    const target = event.target as Element;
    if (
      !insertion ||
      !preview ||
      event.button !== 0 ||
      !target.closest('.react-flow__renderer') ||
      target.closest('.react-flow__minimap')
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

  // React Flow passes these handlers to every mounted node and edge. Keep
  // their identities stable when the viewport switches to and from preview.
  const handleNodeClick = useCallback(
    (event: React.MouseEvent, node: TuringNode) => {
      openActiveCall(event, node.id);
      setSelectedNodeId(node.id);
      setSelectedEdgeId(null);
      setContextMenu(null);
    },
    [openActiveCall, setSelectedNodeId, setSelectedEdgeId]
  );
  const handleEdgeClick = useCallback(
    (_event: React.MouseEvent, edge: TuringEdge) => {
      setSelectedEdgeId(edge.id);
      setSelectedNodeId(null);
      setContextMenu(null);
    },
    [setSelectedEdgeId, setSelectedNodeId]
  );
  const handleReconnectStart = useCallback(
    (_event: React.MouseEvent, _edge: TuringEdge, fixed: 'source' | 'target') => {
      moved.current = fixed === 'source' ? 'target' : 'source';
    },
    []
  );
  const handleReconnect = useCallback(
    (edge: TuringEdge, connection: Connection) => {
      reconnectEdge(edge.id, connection, moved.current);
    },
    [reconnectEdge]
  );
  const handleMoveStart = useCallback(() => setContextMenu(null), []);
  const handleMove = useCallback(
    (event: MouseEvent | TouchEvent | null) => {
      // React Flow starts a pan on mouse-down, even for an ordinary pane click.
      if (event && canDrawOverview && !movingViewport && !draggedIds) setMovingViewport(true);
    },
    [canDrawOverview, movingViewport, draggedIds]
  );
  const handleMoveEnd = useCallback(() => setMovingViewport(false), []);
  const preventEdgeMenu = useCallback((event: React.MouseEvent) => event.preventDefault(), []);

  return (
    <div
      ref={canvasRef}
      data-compact-canvas={compactCanvas || undefined}
      data-canvas-overview={overview || undefined}
      data-viewport-preview={previewViewport || undefined}
      data-bulk-selection={bulkSelection || undefined}
      data-bulk-drag={Boolean(bulkDragBounds) || undefined}
      onMouseDownCapture={startRectangleSelection}
      onContextMenuCapture={(event) => {
        if (!insertion) return;
        event.preventDefault();
        event.stopPropagation();
        setInsertion(null);
        setInsertionPointer(null);
      }}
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
            ? t('ЛКМ — вставить · ПКМ или Esc — выйти из режима вставки')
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

      <CanvasEdgeLabels.Provider
        value={
          restoringDetail && !showAllForExport
            ? 'selected'
            : largeDiagram && !showAllForExport
              ? 'visible'
              : 'all'
        }
      >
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
              onReconnectStart={handleReconnectStart}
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
              onEdgeContextMenu={preventEdgeMenu}
              onMoveStart={handleMoveStart}
              onMove={handleMove}
              onMoveEnd={handleMoveEnd}
              onNodeClick={handleNodeClick}
              onEdgeClick={handleEdgeClick}
              onPaneClick={handlePaneClick}
              onInit={initializeViewport}
              onViewportChange={handleViewportChange}
              minZoom={minZoom}
              maxZoom={MAX_CANVAS_ZOOM}
              colorMode={theme}
            >
              {scene && (
                <DiagramOverview
                  scene={scene}
                  dark={theme === 'dark'}
                  detailedNodes={overviewDetails?.nodeIds}
                  detailedEdges={overviewDetails?.edgeIds}
                  drag={bulkDragBounds ? undefined : dragPreview?.changes}
                />
              )}
              {bulkDragBounds && (
                <ViewportPortal>
                  {bulkDragPath && (
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 top-0 overflow-visible"
                      width={1}
                      height={1}
                    >
                      <path
                        data-bulk-drag-wires=""
                        d={bulkDragPath}
                        className="fill-none stroke-zinc-500 dark:stroke-zinc-400"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                  )}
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
              {canvasBackground !== 'none' && !overview && !previewViewport && (
                <Background
                  variant={
                    canvasBackground === 'lines' ? BackgroundVariant.Lines : BackgroundVariant.Dots
                  }
                  gap={compactCanvas ? 64 : 16}
                  size={1.2}
                  color={theme === 'dark' ? '#27272a' : '#d4d4d8'}
                />
              )}
              {newYearAppearance && canvasBackground !== 'none' && !showAllForExport && (
                <NewYearBackdrop />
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
                <DiagramOverview
                  scene={mapScene}
                  dark={theme === 'dark'}
                  onMiniMapNavigate={centerOnMiniMap}
                />
              )}
              {showMiniMap && !canDrawOverview && (
                <MiniMap
                  pannable
                  nodeColor={miniMapNodeColor}
                  onClick={(_, position) => centerOnMiniMap(position)}
                  ariaLabel={t('Мини-карта')}
                  maskColor={
                    theme === 'dark' ? 'rgba(9, 9, 11, 0.75)' : 'rgba(244, 244, 245, 0.75)'
                  }
                  className="!bg-white/95 dark:!bg-zinc-900/95 !border-zinc-200 dark:!border-zinc-800 !shadow-sm !rounded-md cursor-grab active:cursor-grabbing overflow-hidden"
                />
              )}
            </ReactFlow>
          </PortRoles.Provider>
        </PortInternalsUpdate.Provider>
      </CanvasEdgeLabels.Provider>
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
          hasBreakpoint={contextMenuNode?.data.breakpoint === true}
          breakpointDisabled={playbackActive}
          onClose={() => setContextMenu(null)}
          onToggleBreakpoint={(nodeId) => {
            if (contextMenuNode && !playbackActive) {
              setNodeBreakpoint(nodeId, contextMenuNode.data.breakpoint !== true);
            }
            setContextMenu(null);
          }}
          onDeleteNode={(nodeId) => {
            deleteNode(nodeId);
            setSelectedNodeId(null);
            setContextMenu(null);
          }}
          onOpenCodeAtContextMenu={() => openCodeAtContextMenu()}
          onOpenCodeAttachedToNode={() => openCodeAtContextMenu(true)}
          onAddSubMachine={() =>
            addOperationAt(
              'COMPLEX_MACHINE',
              firstSubMachine?.code || firstSubMachine?.name || t('Подмашина'),
              undefined,
              firstSubMachine
            )
          }
          onAddOperationAt={addOperationAt}
        />
      )}

      <RuleModal />
      <NodeInspector />
    </div>
  );
};

export const TuringCanvas: React.FC<TuringCanvasProps> = (props) => {
  return (
    <ReactFlowProvider>
      <TuringCanvasInner {...props} />
    </ReactFlowProvider>
  );
};
