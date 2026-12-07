import { resolvePorts } from '../../engine/ports';
import type { RoutingNode } from '../../engine/ports';
import { layoutWires } from '../../engine/wireLayout';
import type { WireRoutingEdge } from '../../engine/wireLayout';

export interface DiagramRoutingInput {
  nodes: RoutingNode[];
  edges: WireRoutingEdge[];
  interactive: boolean;
}

export type DiagramRoutingOutput = Pick<ReturnType<typeof resolvePorts>, 'roles' | 'conflicts'> & {
  edges: Pick<WireRoutingEdge, 'sourceHandle' | 'targetHandle'>[];
  wires: ReturnType<typeof layoutWires>;
};

self.onmessage = ({ data }: MessageEvent<DiagramRoutingInput>) => {
  const view = resolvePorts(data.nodes, data.edges);
  const wires = layoutWires(data.nodes, view.edges, { interactive: data.interactive });
  self.postMessage({
    edges: view.edges.map(({ sourceHandle, targetHandle }) => ({ sourceHandle, targetHandle })),
    roles: view.roles,
    conflicts: view.conflicts,
    wires,
  } satisfies DiagramRoutingOutput);
};
