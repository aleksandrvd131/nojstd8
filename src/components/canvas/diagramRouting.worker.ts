import { resolvePorts } from '../../engine/ports';
import { layoutWires } from '../../engine/wireLayout';
import type { TuringEdge, TuringNode } from '../../types/turing';

export interface DiagramRoutingInput {
  nodes: TuringNode[];
  edges: TuringEdge[];
  interactive: boolean;
}

export type DiagramRoutingOutput = ReturnType<typeof resolvePorts> & {
  wires: ReturnType<typeof layoutWires>;
};

self.onmessage = ({ data }: MessageEvent<DiagramRoutingInput>) => {
  const view = resolvePorts(data.nodes, data.edges);
  const wires = layoutWires(data.nodes, view.edges, { interactive: data.interactive });
  self.postMessage({ ...view, wires } satisfies DiagramRoutingOutput);
};
