import { nodeBox, normals, type Side } from './ports';
import type { CustomEdgeData, EdgeRuleItem, TuringEdge } from '../types/turing';
import type { RoutingNode } from './ports';

type Point = { x: number; y: number };
type Box = ReturnType<typeof nodeBox>;
export type Wire = { points: Point[]; label: Point };
const dist = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const countOverlaps = (boxes: Box[], rect: Box) => {
  let count = 0;
  for (const box of boxes) {
    if (overlaps(box, rect)) count++;
  }
  return count;
};
const pickNearestObstacles = (obstacles: Box[], a: Point, b: Point, limit: number) => {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  if (obstacles.length <= 32) {
    const scored: { box: Box; d: number }[] = [];
    for (const box of obstacles) {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      const d = Math.max(0, minX - cx, cx - maxX) + Math.max(0, minY - cy, cy - maxY);
      scored.push({ box, d });
    }
    scored.sort((x, y) => x.d - y.d);
    return scored.slice(0, limit).map((item) => item.box);
  }
  const best: { box: Box; d: number }[] = [];
  for (const box of obstacles) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const d = Math.max(0, minX - cx, cx - maxX) + Math.max(0, minY - cy, cy - maxY);
    if (best.length < limit) {
      let i = best.length;
      while (i > 0 && best[i - 1].d > d) i--;
      best.splice(i, 0, { box, d });
    } else if (d < best[limit - 1].d) {
      let i = limit - 1;
      while (i > 0 && best[i - 1].d > d) {
        best[i] = best[i - 1];
        i--;
      }
      best[i] = { box, d };
    }
  }
  return best.map((item) => item.box);
};
const segmentBox = (a: Point, b: Point, pad = 1): Box => ({
  x: Math.min(a.x, b.x) - pad,
  y: Math.min(a.y, b.y) - pad,
  width: Math.abs(a.x - b.x) + 2 * pad,
  height: Math.abs(a.y - b.y) + 2 * pad,
});

// A conservative broad-phase index. Results retain insertion order because
// lane penalties are floating-point sums and their order affects tie breaks.
class BoxIndex {
  private readonly boxes: Box[] = [];
  private readonly cells = new Map<string, number[]>();
  private readonly overflow: number[] = [];
  private readonly cellSize = 256;
  private readonly maxCells = 4096;
  private seen: number[] = [];
  private stamp = 0;

  private range(box: Box): [number, number, number, number] | undefined {
    const x1 = Math.floor(box.x / this.cellSize),
      y1 = Math.floor(box.y / this.cellSize);
    const x2 = Math.floor((box.x + box.width) / this.cellSize),
      y2 = Math.floor((box.y + box.height) / this.cellSize);
    if (
      ![x1, y1, x2, y2].every(Number.isSafeInteger) ||
      x2 < x1 ||
      y2 < y1 ||
      (x2 - x1 + 1) * (y2 - y1 + 1) > this.maxCells
    )
      return undefined;
    return [x1, y1, x2, y2];
  }

  add(box: Box) {
    const id = this.boxes.push(box) - 1,
      range = this.range(box);
    this.seen.push(0);
    if (!range) {
      this.overflow.push(id);
      return;
    }
    const [x1, y1, x2, y2] = range;
    for (let x = x1; x <= x2; x++)
      for (let y = y1; y <= y2; y++) {
        const key = `${x},${y}`,
          cell = this.cells.get(key);
        if (cell) cell.push(id);
        else this.cells.set(key, [id]);
      }
  }

  hasOverlap(rect: Box): boolean {
    const range = this.range(rect);
    if (!range) return this.boxes.some((b) => overlaps(rect, b));
    for (const id of this.overflow) {
      if (overlaps(rect, this.boxes[id])) return true;
    }
    const [x1, y1, x2, y2] = range;
    for (let x = x1; x <= x2; x++)
      for (let y = y1; y <= y2; y++) {
        const cell = this.cells.get(`${x},${y}`);
        if (!cell) continue;
        for (const id of cell) {
          if (overlaps(rect, this.boxes[id])) return true;
        }
      }
    return false;
  }

  countOverlaps(rect: Box): number {
    const range = this.range(rect);
    if (!range) return countOverlaps(this.boxes, rect);
    const [x1, y1, x2, y2] = range;
    if (x1 === x2 && y1 === y2 && this.overflow.length === 0) {
      const cell = this.cells.get(`${x1},${y1}`);
      if (!cell) return 0;
      let count = 0;
      for (const id of cell) {
        if (overlaps(rect, this.boxes[id])) count++;
      }
      return count;
    }
    const mark = ++this.stamp;
    let count = 0;
    for (const id of this.overflow) {
      this.seen[id] = mark;
      if (overlaps(rect, this.boxes[id])) count++;
    }
    for (let x = x1; x <= x2; x++)
      for (let y = y1; y <= y2; y++) {
        const cell = this.cells.get(`${x},${y}`);
        if (!cell) continue;
        for (const id of cell) {
          if (this.seen[id] === mark) continue;
          this.seen[id] = mark;
          if (overlaps(rect, this.boxes[id])) count++;
        }
      }
    return count;
  }

  candidates(box: Box): Box[] {
    const range = this.range(box);
    if (!range) return this.boxes;
    const [x1, y1, x2, y2] = range;
    if (x1 === x2 && y1 === y2 && this.overflow.length === 0) {
      const cell = this.cells.get(`${x1},${y1}`);
      return cell ? cell.map((id) => this.boxes[id]) : [];
    }
    const ids = new Set(this.overflow);
    for (let x = x1; x <= x2; x++)
      for (let y = y1; y <= y2; y++) {
        for (const id of this.cells.get(`${x},${y}`) ?? []) ids.add(id);
      }
    return [...ids].sort((a, b) => a - b).map((id) => this.boxes[id]);
  }

  sumLaneOverlapPenalty(span: Box, budget: number, maxOverlaps = 48): number {
    const range = this.range(span);
    if (!range) {
      let penalty = 0;
      let checks = 0;
      for (const lane of this.boxes) {
        if (!overlaps(span, lane)) continue;
        penalty += 12 + Math.min(span.width, lane.width) * Math.min(span.height, lane.height) * 0.3;
        if (penalty >= budget || ++checks >= maxOverlaps) return penalty;
      }
      return penalty;
    }
    const [x1, y1, x2, y2] = range;
    if (x1 === x2 && y1 === y2 && this.overflow.length === 0) {
      const cell = this.cells.get(`${x1},${y1}`);
      if (!cell) return 0;
      let penalty = 0;
      let checks = 0;
      for (const id of cell) {
        const lane = this.boxes[id];
        if (!overlaps(span, lane)) continue;
        penalty += 12 + Math.min(span.width, lane.width) * Math.min(span.height, lane.height) * 0.3;
        if (penalty >= budget || ++checks >= maxOverlaps) return penalty;
      }
      return penalty;
    }
    const mark = ++this.stamp;
    let penalty = 0;
    let checks = 0;
    for (const id of this.overflow) {
      this.seen[id] = mark;
      const lane = this.boxes[id];
      if (!overlaps(span, lane)) continue;
      penalty += 12 + Math.min(span.width, lane.width) * Math.min(span.height, lane.height) * 0.3;
      if (penalty >= budget || ++checks >= maxOverlaps) return penalty;
    }
    for (let x = x1; x <= x2; x++)
      for (let y = y1; y <= y2; y++) {
        const cell = this.cells.get(`${x},${y}`);
        if (!cell) continue;
        for (const id of cell) {
          if (this.seen[id] === mark) continue;
          this.seen[id] = mark;
          const lane = this.boxes[id];
          if (!overlaps(span, lane)) continue;
          penalty +=
            12 + Math.min(span.width, lane.width) * Math.min(span.height, lane.height) * 0.3;
          if (penalty >= budget || ++checks >= maxOverlaps) return penalty;
        }
      }
    return penalty;
  }
}
const simplified = (points: Point[]) => {
  const result: Point[] = [];
  for (const p of points) {
    const b = result[result.length - 1],
      a = result[result.length - 2];
    if (b && !dist(p, b)) continue;
    if (
      a &&
      dist(a, b) + dist(b, p) === dist(a, p) &&
      ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))
    )
      result.pop();
    result.push(p);
  }
  return result;
};
const anchor = (box: Box, side: Side, gap: number) => ({
  x: box.x + box.width / 2 + normals[side].x * (box.width / 2 + gap),
  y: box.y + box.height / 2 + normals[side].y * (box.height / 2 + gap),
});

export type WireRoutingEdge = Pick<
  TuringEdge,
  'id' | 'source' | 'target' | 'sourceHandle' | 'targetHandle'
> & {
  data?: Pick<CustomEdgeData, 'sourcePortMode' | 'targetPortMode' | 'subMode'> & {
    rules?: Pick<EdgeRuleItem, 'readSymbol'>[];
  };
};

export function layoutWires(
  nodes: RoutingNode[],
  edges: WireRoutingEdge[],
  options: { interactive?: boolean } = {}
) {
  const boxes = new Map(nodes.map((n) => [n.id, nodeBox(n)]));
  const obstacles = [...boxes.values()];
  const largeGraph = obstacles.length > 32 || edges.length > 64;
  const wires = new Map<string, Wire>();
  const obstacleIndex = new BoxIndex(),
    laneIndex = new BoxIndex(),
    labelIndex = new BoxIndex();
  for (const obstacle of obstacles) obstacleIndex.add(obstacle);
  for (const edge of edges) {
    const source = boxes.get(edge.source),
      target = boxes.get(edge.target);
    const s = edge.sourceHandle as Side,
      t = edge.targetHandle as Side;
    if (!source || !target || !normals[s] || !normals[t]) continue;
    const a = anchor(source, s, 20),
      b = anchor(target, t, 20);
    const start = anchor(source, s, 4),
      end = anchor(target, t, 4);
    const candidates: Point[][] = [];
    const xs = new Set<string>(),
      ys = new Set<string>();
    const key = (n: number) => (Object.is(n, -0) ? '-0' : String(n));
    const addX = (x: number) => {
      if (!xs.has(key(x))) {
        xs.add(key(x));
        candidates.push([
          { x, y: a.y },
          { x, y: b.y },
        ]);
      }
    };
    const addY = (y: number) => {
      if (!ys.has(key(y))) {
        ys.add(key(y));
        candidates.push([
          { x: a.x, y },
          { x: b.x, y },
        ]);
      }
    };
    const facing =
      (s === 'right' && t === 'left' && a.x <= b.x && a.y === b.y) ||
      (s === 'left' && t === 'right' && a.x >= b.x && a.y === b.y) ||
      (s === 'bottom' && t === 'top' && a.y <= b.y && a.x === b.x) ||
      (s === 'top' && t === 'bottom' && a.y >= b.y && a.x === b.x);
    const directSpan = segmentBox(start, end);
    const clearDirect =
      facing &&
      !obstacleIndex.hasOverlap(directSpan) &&
      !laneIndex.hasOverlap(directSpan) &&
      !labelIndex.hasOverlap(directSpan);
    if (clearDirect) {
      candidates.push([]);
    } else {
      candidates.push([{ x: a.x, y: b.y }], [{ x: b.x, y: a.y }]);
      addX((a.x + b.x) / 2);
      addY((a.y + b.y) / 2);
      // While dragging, keep the full collision checks but limit the number
      // of detour candidates. The normal router runs again on drag end.
      const detours = options.interactive
        ? pickNearestObstacles(obstacles, a, b, 8)
        : largeGraph
          ? pickNearestObstacles(obstacles, a, b, 16)
          : obstacles;
      for (const o of detours) {
        addX(o.x - 32);
        addX(o.x + o.width + 32);
        addY(o.y - 32);
        addY(o.y + o.height + 32);
      }
    }
    let best = Infinity,
      points: Point[] = [];
    for (const middle of candidates) {
      const path = simplified([start, a, ...middle, b, end]);
      let cost = path.length * 14;
      for (let i = 1; i < path.length; i++) {
        const p = path[i - 1],
          q = path[i],
          span = segmentBox(p, q);
        cost += dist(p, q);
        cost += obstacleIndex.countOverlaps(span) * 1e6;
        if (cost >= best) break;
        if (largeGraph) {
          cost += laneIndex.sumLaneOverlapPenalty(span, best - cost);
        } else {
          for (const lane of laneIndex.candidates(span))
            if (overlaps(span, lane)) {
              // Long coincident runs are much harder to follow than single crossings.
              cost +=
                12 + Math.min(span.width, lane.width) * Math.min(span.height, lane.height) * 0.3;
            }
        }
        if (labelIndex.hasOverlap(span)) cost += 200;
        if (cost >= best) break; // All remaining penalties and distances are nonnegative.
      }
      if (cost < best) {
        points = path;
        best = cost;
      }
    }
    const w = Math.min(
      240,
      44 +
        (edge.data?.rules ?? []).reduce(
          (n, r) => n + 26 + (edge.data?.subMode === 'operational' ? r.readSymbol.length : 9) * 7,
          0
        )
    );
    let label = a,
      score = Infinity;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1],
        q = points[i],
        horizontal = p.y === q.y;
      for (const f of [0.5, 0.35, 0.65])
        for (const side of [-1, 1]) {
          const x = p.x + (q.x - p.x) * f + (horizontal ? 0 : side * (w / 2 + 4));
          const y = p.y + (q.y - p.y) * f + (horizontal ? side * 19 : 0);
          const rect = { x: x - w / 2, y: y - 16, width: w, height: 32 };
          const cost =
            (obstacleIndex.countOverlaps(rect) + labelIndex.countOverlaps(rect)) * 1e5 +
            laneIndex.countOverlaps(rect) * 500 -
            Math.min(300, dist(p, q)) +
            Math.abs(f - 0.5);
          if (cost < score) {
            score = cost;
            label = { x, y };
          }
        }
    }
    labelIndex.add({ x: label.x - w / 2, y: label.y - 16, width: w, height: 32 });
    for (let i = 1; i < points.length; i++) laneIndex.add(segmentBox(points[i - 1], points[i]));
    wires.set(edge.id, { points, label });
  }
  return wires;
}

export function attachWireEndpoints(points: Point[], source: Point, target: Point): Point[] {
  const firstBend = points[1];
  const lastBend = points[points.length - 2];
  const endIndex = points.length - 1;
  const end = points[endIndex];
  const startsHorizontal = points[0].y === firstBend.y;
  const endsHorizontal = end.y === lastBend.y;

  if (points.length === 2) {
    if (source.x === target.x || source.y === target.y) return [source, target];
    if (startsHorizontal) {
      const x = (source.x + target.x) / 2;
      return [source, { x, y: source.y }, { x, y: target.y }, target];
    }
    const y = (source.y + target.y) / 2;
    return [source, { x: source.x, y }, { x: target.x, y }, target];
  }

  // Keep the routed lanes and move the adjoining bends onto the measured ports' axes.
  const attached = [source, ...points.slice(1, -1), target];
  attached[1] = startsHorizontal ? { ...firstBend, y: source.y } : { ...firstBend, x: source.x };
  const last = attached.length - 2;
  attached[last] = endsHorizontal
    ? { ...attached[last], y: target.y }
    : { ...attached[last], x: target.x };

  // Collinear reversals can share a lane near a port. Add a corner where the
  // port adjustment separates that lane, keeping the final approach to the handle.
  const connected = [source];
  for (let i = 1; i < attached.length; i++) {
    const from = attached[i - 1];
    const to = attached[i];
    if (from.x !== to.x && from.y !== to.y) {
      const horizontal = points[i - 1].y === points[i].y;
      const horizontalFirst = i === endIndex ? !horizontal : horizontal;
      connected.push(horizontalFirst ? { x: to.x, y: from.y } : { x: from.x, y: to.y });
    }
    connected.push(to);
  }
  return simplified(connected);
}

export function roundedWire(points: Point[]) {
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const radius = Math.min(8, dist(a, b) / 2, dist(b, c) / 2);
    const toward = (p: Point) => {
      const scale = radius / (Math.hypot(p.x - b.x, p.y - b.y) || 1);
      return `${b.x + (p.x - b.x) * scale} ${b.y + (p.y - b.y) * scale}`;
    };
    path += ` L ${toward(a)} Q ${b.x} ${b.y} ${toward(c)}`;
  }
  const end = points[points.length - 1];
  return `${path} L ${end.x} ${end.y}`;
}
