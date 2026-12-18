import { useCallback, useLayoutEffect, useMemo } from 'react';
import { useStoreApi, type NodeChange, type NodeDimensionChange } from '@xyflow/react';
import type { TuringNode } from '../../types/turing';
import { useTuringStore } from '../../store/useTuringStore';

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
