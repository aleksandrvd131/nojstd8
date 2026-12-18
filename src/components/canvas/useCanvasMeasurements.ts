import { useCallback, useLayoutEffect, useMemo } from 'react';
import { Position, useStoreApi, type NodeChange, type NodeDimensionChange } from '@xyflow/react';
import { nodeBox } from '../../engine/ports';
import type { TuringNode } from '../../types/turing';
import { useTuringStore } from '../../store/useTuringStore';

export function estimateFlowNode(node: TuringNode): TuringNode {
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

export function useCanvasMeasurements(
  projectId: string,
  defer: boolean,
  apply: (changes: NodeChange<TuringNode>[]) => void
) {
  const flowStore = useStoreApi();
  const measurements = useMemo(
    () => ({
      projectId,
      estimates: new WeakMap<TuringNode, TuringNode>(),
      ids: new Set<string>(),
      pending: new Map<string, NodeDimensionChange>(),
      timer: undefined as ReturnType<typeof setTimeout> | undefined,
    }),
    [projectId]
  );
  const { ids, pending } = measurements;

  const drain = useCallback(() => {
    clearTimeout(measurements.timer);
    measurements.timer = undefined;
    const changes = [...pending.values()];
    pending.clear();
    return changes;
  }, [measurements, pending]);

  const schedule = useCallback(() => {
    if (!pending.size) return;
    clearTimeout(measurements.timer);
    measurements.timer = setTimeout(() => {
      const changes = drain();
      if (changes.length && useTuringStore.getState().activeProjectId === measurements.projectId)
        apply(changes);
    }, 120);
  }, [apply, drain, measurements, pending]);

  useLayoutEffect(() => {
    if (!defer) {
      const changes = drain();
      if (changes.length && useTuringStore.getState().activeProjectId === measurements.projectId)
        apply(changes);
      return;
    }
    const unsubscribe = flowStore.subscribe((state, previous) => {
      if (state.transform !== previous.transform) schedule();
    });
    return () => {
      unsubscribe();
      clearTimeout(measurements.timer);
    };
  }, [apply, defer, drain, flowStore, measurements, schedule]);

  const onNodesChange = useCallback(
    (changes: NodeChange<TuringNode>[]) => {
      const immediate: NodeChange<TuringNode>[] = [];
      for (const change of changes) {
        if (change.type === 'dimensions') {
          ids.add(change.id);
          if (defer && !change.setAttributes && !change.resizing) {
            pending.set(change.id, change);
            continue;
          }
          pending.delete(change.id);
        } else if (change.type === 'remove' || change.type === 'replace') {
          ids.delete(change.id);
          pending.delete(change.id);
        }
        immediate.push(change);
      }
      if (immediate.some((change) => change.type === 'position' && change.dragging === false)) {
        immediate.unshift(...drain());
      } else {
        schedule();
      }
      if (immediate.length) apply(immediate);
    },
    [apply, defer, drain, ids, pending, schedule]
  );

  return { measuredIds: ids, estimates: measurements.estimates, onNodesChange };
}
