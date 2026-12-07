import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { NodeChange, NodePositionChange } from '@xyflow/react';
import type { TuringNode } from '../../types/turing';
import type { GraphSlice } from '../../store/types';

type Drag = {
  changes: Map<string, NodePositionChange>;
  ids: ReadonlySet<string>;
  frame: number | null;
};

export function useCanvasDrag(projectId: string, commit: GraphSlice['onNodesChange']) {
  const dragRef = useRef<Drag>();
  const [preview, setPreview] = useState<{
    projectId: string;
    changes: ReadonlyMap<string, NodePositionChange>;
    ids: ReadonlySet<string>;
  }>();

  useLayoutEffect(() => {
    setPreview(undefined);
    return () => {
      const frame = dragRef.current?.frame;
      if (frame != null) cancelAnimationFrame(frame);
      dragRef.current = undefined;
    };
  }, [projectId]);

  const onNodesChange = useCallback(
    (changes: NodeChange<TuringNode>[]) => {
      const drag = dragRef.current;
      if (
        drag &&
        changes.some((change) => change.type === 'position' && change.dragging === false)
      ) {
        if (drag.frame != null) cancelAnimationFrame(drag.frame);
        dragRef.current = undefined;
        setPreview(undefined);
        const updates = new Map(drag.changes);
        const other: NodeChange<TuringNode>[] = [];
        for (const change of changes) {
          if (change.type === 'position' && change.dragging !== undefined) {
            updates.set(change.id, { ...updates.get(change.id), ...change });
          } else {
            other.push(change);
          }
        }
        commit(
          [...other, ...Array.from(updates.values(), (change) => ({ ...change, dragging: false }))],
          true
        );
        return;
      }

      const other: NodeChange<TuringNode>[] = [];
      for (const change of changes) {
        // React Flow can deliver an old gesture's final event after a project switch.
        if (change.type === 'position' && change.dragging === false) continue;
        if (change.type !== 'position' || change.dragging !== true) {
          other.push(change);
          continue;
        }
        const drag = (dragRef.current ??= { changes: new Map(), ids: new Set(), frame: null });
        drag.changes.set(change.id, { ...drag.changes.get(change.id), ...change });
        if (drag.frame === null) {
          drag.frame = requestAnimationFrame(() => {
            drag.frame = null;
            if (drag.ids.size !== drag.changes.size) drag.ids = new Set(drag.changes.keys());
            setPreview({ projectId, changes: new Map(drag.changes), ids: drag.ids });
          });
        }
      }
      if (other.length) commit(other);
    },
    [commit, projectId]
  );

  return { onNodesChange, preview: preview?.projectId === projectId ? preview : undefined };
}
