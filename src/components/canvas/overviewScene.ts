import { nodeBox } from '../../engine/ports';
import type { Wire } from '../../engine/wireLayout';
import type { TuringEdge, TuringNode } from '../../types/turing';
import { getCanvasBounds } from './canvasZoom';

type Point = { x: number; y: number };

export function centerOf(box: ReturnType<typeof nodeBox>): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function faceToward(box: ReturnType<typeof nodeBox>, point: Point): Point {
  const center = centerOf(box);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  if (!dx && !dy) return center;
  const scale = Math.min(box.width / (2 * Math.abs(dx)), box.height / (2 * Math.abs(dy)));
  return { x: center.x + dx * scale, y: center.y + dy * scale };
}

export function createOverviewScene(nodes: TuringNode[], edges: TuringEdge[]) {
  const cards = new Map<string, ReturnType<typeof nodeBox> & { node: TuringNode }>();
  for (const node of nodes) {
    if (!node.hidden) cards.set(node.id, { ...nodeBox(node), node });
  }
  const wires = new Map<string, { edge: TuringEdge; points: Point[] }>();
  for (const edge of edges) {
    const source = cards.get(edge.source),
      target = cards.get(edge.target);
    if (edge.hidden || !source || !target) continue;
    const center = centerOf(source);
    const points =
      (edge.data?.wire as Wire | undefined)?.points ??
      (source === target
        ? [
            { x: center.x, y: source.y },
            { x: center.x, y: source.y - 20 },
            { x: source.x + source.width + 20, y: source.y - 20 },
            { x: source.x + source.width + 20, y: center.y },
            { x: source.x + source.width, y: center.y },
          ]
        : [faceToward(source, centerOf(target)), faceToward(target, center)]);
    wires.set(edge.id, { edge, points });
  }
  return { cards, wires, bounds: getCanvasBounds(nodes) };
}

export type OverviewScene = ReturnType<typeof createOverviewScene>;

function squaredSegmentDistance(point: Point, start: Point, end: Point) {
  const dx = end.x - start.x,
    dy = end.y - start.y;
  const length = dx * dx + dy * dy;
  const t = length
    ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length))
    : 0;
  return (point.x - start.x - dx * t) ** 2 + (point.y - start.y - dy * t) ** 2;
}

export function hitOverview(scene: OverviewScene, point: Point, zoom: number) {
  let closestNode: string | undefined;
  let best = (2 / zoom) ** 2;
  for (const [id, box] of scene.cards) {
    const dx = Math.max(box.x - point.x, point.x - box.x - box.width, 0);
    const dy = Math.max(box.y - point.y, point.y - box.y - box.height, 0);
    const distance = dx * dx + dy * dy;
    if (distance <= best) {
      closestNode = id;
      best = distance;
    }
  }
  if (closestNode !== undefined) return { nodeId: closestNode };

  let closestEdge: string | undefined;
  best = (4 / zoom) ** 2;
  for (const [id, { points }] of scene.wires) {
    for (let i = 1; i < points.length; i++) {
      const distance = squaredSegmentDistance(point, points[i - 1], points[i]);
      if (distance < best) {
        closestEdge = id;
        best = distance;
      }
    }
  }
  return closestEdge === undefined ? undefined : { edgeId: closestEdge };
}
