import { useEffect, useMemo, useRef, useState } from 'react';
import { resolvePorts } from '../../engine/ports';
import { layoutWires } from '../../engine/wireLayout';
import type { TuringEdge, TuringNode } from '../../types/turing';
import type { DiagramRoutingInput, DiagramRoutingOutput } from './diagramRouting.worker';

const emptyRoles: DiagramRoutingOutput['roles'] = new Map();
const emptyConflicts: DiagramRoutingOutput['conflicts'] = new Set();

export function useDiagramRouting(
  projectId: string,
  nodes: TuringNode[],
  edges: TuringEdge[],
  interactive: boolean
) {
  const input = useMemo(() => ({ nodes, edges, interactive }), [nodes, edges, interactive]);
  const [workerFailed, setWorkerFailed] = useState(false);
  const useWorker =
    !workerFailed &&
    typeof Worker !== 'undefined' &&
    edges.length > 0 &&
    (nodes.length >= 150 || edges.length >= 150);
  const latest = useRef<DiagramRoutingInput | null>(null);
  const schedule = useRef<(() => void) | null>(null);
  const [completed, setCompleted] = useState<{
    projectId: string;
    input: DiagramRoutingInput;
    output: DiagramRoutingOutput;
  }>();

  useEffect(() => {
    if (!useWorker) return;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./diagramRouting.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      setWorkerFailed(true);
      return;
    }

    let inFlight: DiagramRoutingInput | null = null;
    let sent: DiagramRoutingInput | null = null;
    const sendLatest = () => {
      if (inFlight || !latest.current || latest.current === sent) return;
      inFlight = sent = latest.current;
      try {
        const { nodes, edges, interactive } = inFlight;
        worker.postMessage({
          interactive,
          nodes: nodes.map(({ id, position, width, height, measured }) => ({
            id,
            position,
            width,
            height,
            measured,
          })),
          edges: edges.map(({ id, source, target, sourceHandle, targetHandle, data }) => ({
            id,
            source,
            target,
            sourceHandle,
            targetHandle,
            data: data && {
              sourcePortMode: data.sourcePortMode,
              targetPortMode: data.targetPortMode,
              subMode: data.subMode,
              rules: data.rules?.map(({ readSymbol }) => ({ readSymbol })),
            },
          })),
        } satisfies DiagramRoutingInput);
      } catch {
        setWorkerFailed(true);
      }
    };
    worker.onmessage = ({ data }: MessageEvent<DiagramRoutingOutput>) => {
      if (inFlight && inFlight === latest.current) {
        setCompleted({ projectId, input: inFlight, output: data });
      }
      inFlight = null;
      sendLatest();
    };
    const fail = () => {
      setWorkerFailed(true);
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    schedule.current = sendLatest;
    return () => {
      worker.onmessage = null;
      worker.terminate();
      schedule.current = null;
      latest.current = null;
    };
  }, [projectId, useWorker]);

  useEffect(() => {
    if (!useWorker) return;
    latest.current = input;
    schedule.current?.();
  }, [input, projectId, useWorker]);

  const synchronous = useMemo(
    () => (useWorker ? undefined : resolvePorts(nodes, edges)),
    [nodes, edges, useWorker]
  );
  const synchronousWires = useMemo(
    () => (synchronous ? layoutWires(nodes, synchronous.edges, { interactive }) : undefined),
    [nodes, synchronous, interactive]
  );

  const exact =
    completed?.projectId === projectId && completed.input === input ? completed.output : undefined;
  const previousPorts =
    completed?.projectId === projectId && completed.input.edges === edges
      ? completed.output
      : undefined;
  const routed = synchronous ?? exact ?? previousPorts;
  const retainedWires = useMemo(() => {
    if (exact || synchronous || !previousPorts || !completed) return undefined;
    const previous = new Map(completed.input.nodes.map((node) => [node.id, node.position]));
    const stationary = new Set(
      nodes
        .filter((node) => {
          const position = previous.get(node.id);
          return position?.x === node.position.x && position.y === node.position.y;
        })
        .map((node) => node.id)
    );
    const wires: DiagramRoutingOutput['wires'] = new Map();
    for (const edge of edges) {
      const wire = previousPorts.wires.get(edge.id);
      if (wire && stationary.has(edge.source) && stationary.has(edge.target))
        wires.set(edge.id, wire);
    }
    return wires;
  }, [completed, edges, exact, nodes, previousPorts, synchronous]);
  return {
    edges: routed?.edges ?? edges,
    roles: routed?.roles ?? emptyRoles,
    conflicts: routed?.conflicts ?? emptyConflicts,
    wires: synchronousWires ?? exact?.wires ?? retainedWires,
    pending: useWorker && !exact,
  };
}
