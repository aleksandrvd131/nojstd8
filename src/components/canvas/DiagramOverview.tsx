import { useTranslation } from '../../i18n/useTranslation';
import { memo, useLayoutEffect, useMemo, useRef, type PointerEvent } from 'react';
import {
  getViewportForBounds,
  useStoreApi,
  type NodePositionChange,
  type Rect,
  type XYPosition,
} from '@xyflow/react';
import { getRootExecutionEdgeId, getRootExecutionNodeId } from '../../engine/simulator';
import { useTuringStore } from '../../store/useTuringStore';
import { centerOf, type OverviewScene } from './overviewScene';

type Props = {
  scene: OverviewScene;
  dark: boolean;
  detailedNodes?: ReadonlySet<string>;
  detailedEdges?: ReadonlySet<string>;
  drag?: ReadonlyMap<string, NodePositionChange>;
  onMiniMapNavigate?: (position: XYPosition) => void;
  execution?: { nodeId?: string; edgeId?: string };
};

const MAP_WIDTH = 200;
const MAP_HEIGHT = 150;
const addWire = (path: Path2D, points: readonly { x: number; y: number }[]) => {
  if (!points.length) return;
  path.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) path.lineTo(points[i].x, points[i].y);
};
const addArrow = (path: Path2D, points: readonly { x: number; y: number }[]) => {
  if (points.length < 2) return;
  const tip = points[points.length - 1],
    from = points[points.length - 2];
  const length = Math.hypot(tip.x - from.x, tip.y - from.y);
  if (length < 8) return;
  const dx = (tip.x - from.x) / length,
    dy = (tip.y - from.y) / length;
  const baseX = tip.x - dx * 12,
    baseY = tip.y - dy * 12;
  path.moveTo(tip.x, tip.y);
  path.lineTo(baseX - dy * 5, baseY + dx * 5);
  path.lineTo(baseX + dy * 5, baseY - dx * 5);
  path.closePath();
};

export const DiagramOverview = memo(function DiagramOverview({
  scene,
  dark,
  detailedNodes,
  detailedEdges,
  drag,
  onMiniMapNavigate,
  execution,
}: Props) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapOutlineRef = useRef<SVGRectElement>(null);
  const flow = useStoreApi();
  const requestDraw = useRef<() => void>();
  const dragRef = useRef(drag);
  const executionRef = useRef(execution);
  const mapDrag = useRef<{
    pointerId: number;
    start: XYPosition;
    center: XYPosition;
    scale: number;
    moved: boolean;
  }>();
  const mini = Boolean(onMiniMapNavigate);
  const tracksRootExecution = !mini && execution === undefined;
  const mapViewport = useMemo(
    () =>
      mini && scene.bounds
        ? getViewportForBounds(scene.bounds, MAP_WIDTH, MAP_HEIGHT, 0, Infinity, 0.08)
        : undefined,
    [mini, scene.bounds]
  );

  useLayoutEffect(() => {
    dragRef.current = drag;
    requestDraw.current?.();
  }, [drag]);

  useLayoutEffect(() => {
    executionRef.current = execution;
    requestDraw.current?.();
  }, [execution]);

  useLayoutEffect(() => {
    const element = canvasRef.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;

    // Build graph paths only when geometry changes, never on every zoom tick.
    const edgePath = new Path2D();
    const arrowPath = new Path2D();
    const movable: OverviewScene['wires'] = new Map();
    if (!mini)
      for (const [id, wire] of scene.wires) {
        if (detailedEdges?.has(id)) continue;
        if (detailedNodes?.has(wire.edge.source) || detailedNodes?.has(wire.edge.target))
          movable.set(id, wire);
        else {
          addWire(edgePath, wire.points);
          addArrow(arrowPath, wire.points);
        }
      }
    const cardsByColor = new Map<string, Path2D>();
    const breakpointCards: Rect[] = [];
    const labels: { text: string; x: number; y: number; width: number }[] = [];
    for (const [id, box] of scene.cards) {
      if (!mini && detailedNodes?.has(id)) continue;
      const { data } = box.node;
      if (data.breakpoint === true) breakpointCards.push(box);
      const color =
        !mini && box.node.selected
          ? dark
            ? 'rgba(125, 211, 252, 0.65)'
            : 'rgba(14, 165, 233, 0.6)'
          : data.opType === 'START'
            ? '#10b981'
            : data.opType === 'FINISH'
              ? '#f59e0b'
              : box.node.type === 'operationNode'
                ? dark
                  ? '#a5b4fc'
                  : '#818cf8'
                : dark
                  ? '#a1a1aa'
                  : '#a3a3a3';
      const path = cardsByColor.get(color) ?? new Path2D();
      path.rect(box.x, box.y, box.width, box.height);
      cardsByColor.set(color, path);
      if (!mini) {
        const text = data.label || id;
        labels.push({
          text: text.length > 18 ? `${text.slice(0, 17)}…` : text,
          ...centerOf(box),
          width: box.width,
        });
      }
    }
    let frame: number | null = null;
    let mapDrawnAtDpr: number | undefined;
    const draw = () => {
      frame = null;
      const {
        width: viewportWidth,
        height: viewportHeight,
        transform: [x, y, zoom],
      } = flow.getState();
      const width = mini ? MAP_WIDTH : viewportWidth;
      const height = mini ? MAP_HEIGHT : viewportHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const outline = mapOutlineRef.current;
      if (mini && mapViewport && outline) {
        const scale = mapViewport.zoom / zoom;
        outline.setAttribute('x', String(mapViewport.x - x * scale));
        outline.setAttribute('y', String(mapViewport.y - y * scale));
        outline.setAttribute('width', String(viewportWidth * scale));
        outline.setAttribute('height', String(viewportHeight * scale));
        // Panning and zooming move only the outline. Keep the map bitmap until
        // the scene, theme, or device pixel ratio changes.
        if (dpr === mapDrawnAtDpr) return;
        mapDrawnAtDpr = dpr;
      }
      const runtime = useTuringStore.getState().runtime;
      const pixelsX = Math.ceil(width * dpr),
        pixelsY = Math.ceil(height * dpr);
      if (element.width !== pixelsX) element.width = pixelsX;
      if (element.height !== pixelsY) element.height = pixelsY;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, pixelsX, pixelsY);
      if (mini) {
        if (!mapViewport) return;
        context.setTransform(
          dpr * mapViewport.zoom,
          0,
          0,
          dpr * mapViewport.zoom,
          dpr * mapViewport.x,
          dpr * mapViewport.y
        );
      } else {
        context.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * x, dpr * y);
        context.strokeStyle = dark ? '#a1a1aa' : '#71717a';
        context.lineWidth = 1 / zoom;
        context.stroke(edgePath);
        if (zoom >= 0.28) {
          context.fillStyle = context.strokeStyle;
          context.fill(arrowPath);
        }
        if (movable.size) {
          const path = new Path2D();
          for (const { edge, points } of movable.values()) {
            const source = dragRef.current?.get(edge.source)?.position;
            const target = dragRef.current?.get(edge.target)?.position;
            if (!source && !target) addWire(path, points);
            else
              addWire(
                path,
                [edge.source, edge.target].map((id) => {
                  const box = scene.cards.get(id)!;
                  return centerOf({ ...box, ...dragRef.current?.get(id)?.position });
                })
              );
          }
          context.stroke(path);
        }
        const activeEdgeId = tracksRootExecution
          ? getRootExecutionEdgeId(runtime)
          : executionRef.current?.edgeId;
        const activeWire =
          activeEdgeId && !detailedEdges?.has(activeEdgeId)
            ? scene.wires.get(activeEdgeId)
            : undefined;
        if (activeWire) {
          const highlight = new Path2D();
          addWire(highlight, activeWire.points);
          context.lineWidth = 2 / zoom;
          context.strokeStyle = '#f59e0b';
          context.stroke(highlight);
        }
      }
      for (const [color, path] of cardsByColor) {
        context.fillStyle = color;
        context.fill(path);
      }
      if (!mini) {
        const activeId = tracksRootExecution
          ? getRootExecutionNodeId(runtime)
          : executionRef.current?.nodeId;
        const active = activeId && !detailedNodes?.has(activeId) && scene.cards.get(activeId);
        if (active) {
          context.fillStyle = '#f59e0b';
          context.fillRect(active.x, active.y, active.width, active.height);
        }
        if (zoom >= 0.38) {
          context.fillStyle = '#18181b';
          context.font = `600 ${Math.max(14, 9 / zoom)}px system-ui`;
          context.textAlign = 'center';
          context.textBaseline = 'middle';
          for (const label of labels) {
            const screenX = label.x * zoom + x,
              screenY = label.y * zoom + y;
            if (screenX >= 0 && screenX <= width && screenY >= 0 && screenY <= height) {
              context.fillText(label.text, label.x, label.y, label.width * 0.9);
            }
          }
        }
      }
      if (breakpointCards.length) {
        const scale = mini && mapViewport ? mapViewport.zoom : zoom;
        context.beginPath();
        for (const box of breakpointCards) {
          const radius = Math.min(3 / scale, box.width / 4, box.height / 4);
          const markerX = box.x + box.width - 2 * radius;
          const markerY = box.y + 2 * radius;
          context.moveTo(markerX + radius, markerY);
          context.arc(markerX, markerY, radius, 0, 2 * Math.PI);
        }
        context.fillStyle = '#ef4444';
        context.fill();
      }
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(draw);
    };
    requestDraw.current = schedule;
    const unsubscribeViewport = flow.subscribe((state, previous) => {
      if (
        state.transform !== previous.transform ||
        state.width !== previous.width ||
        state.height !== previous.height
      )
        schedule();
    });
    const unsubscribeRuntime = tracksRootExecution
      ? useTuringStore.subscribe((state, previous) => {
          if (
            getRootExecutionNodeId(state.runtime) !== getRootExecutionNodeId(previous.runtime) ||
            getRootExecutionEdgeId(state.runtime) !== getRootExecutionEdgeId(previous.runtime)
          )
            schedule();
        })
      : undefined;
    draw();
    return () => {
      unsubscribeViewport();
      unsubscribeRuntime?.();
      if (frame !== null) cancelAnimationFrame(frame);
      requestDraw.current = undefined;
    };
  }, [dark, detailedEdges, detailedNodes, flow, mapViewport, mini, scene, tracksRootExecution]);

  const startMapDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !mapViewport || mapDrag.current) return;
    event.preventDefault();
    const {
      width,
      height,
      transform: [x, y, zoom],
    } = flow.getState();
    mapDrag.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      center: { x: (width / 2 - x) / zoom, y: (height / 2 - y) / zoom },
      scale: mapViewport.zoom,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const dragMap = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = mapDrag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const dx = event.clientX - gesture.start.x;
    const dy = event.clientY - gesture.start.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 3) return;
    gesture.moved = true;
    onMiniMapNavigate?.({
      x: gesture.center.x + dx / gesture.scale,
      y: gesture.center.y + dy / gesture.scale,
    });
  };

  const endMapDrag = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = mapDrag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    dragMap(event);
    mapDrag.current = undefined;
    if (gesture.moved || !mapViewport) return;
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    onMiniMapNavigate?.({
      x: (event.clientX - bounds.left - element.clientLeft - mapViewport.x) / mapViewport.zoom,
      y: (event.clientY - bounds.top - element.clientTop - mapViewport.y) / mapViewport.zoom,
    });
  };

  return mini ? (
    <div
      role="img"
      aria-label={t('Мини-карта')}
      style={{ width: MAP_WIDTH, height: MAP_HEIGHT }}
      onPointerDown={startMapDrag}
      onPointerMove={dragMap}
      onPointerUp={endMapDrag}
      onLostPointerCapture={(event) => {
        if (mapDrag.current?.pointerId === event.pointerId) mapDrag.current = undefined;
      }}
      onClick={(event) => event.stopPropagation()}
      className="react-flow__minimap nopan absolute bottom-4 right-4 z-[5] box-content touch-none cursor-grab overflow-hidden rounded-md border border-zinc-300 bg-white/95 shadow-sm active:cursor-grabbing dark:border-zinc-700 dark:bg-zinc-900/95"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />
      {mapViewport && (
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
          <rect
            ref={mapOutlineRef}
            fill="none"
            strokeWidth={1.25}
            className="stroke-zinc-800 dark:stroke-zinc-50"
          />
        </svg>
      )}
    </div>
  ) : (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-diagram-overview=""
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
    />
  );
});
