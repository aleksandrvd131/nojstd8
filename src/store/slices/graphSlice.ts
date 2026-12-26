import { applyNodeChanges, applyEdgeChanges, EdgeChange, Connection } from '@xyflow/react';
import {
  ProjectSession,
  TuringNode,
  TuringEdge,
  OperationalNodeType,
  OperationNodeData,
  SubMachine,
} from '../../types/turing';
import {
  compileOperationalDiagramTo4Tuples,
  buildVTMCodeFragment,
  createVTMCodeTransition,
  resolveVTMCode,
} from '../../engine/transpiler';
import { getCanvasBounds, nodeBox, pinnedSide, resolvePorts } from '../../engine/ports';
import { initRuntimeState } from '../../engine/simulator';
import { autoLayoutGraph } from '../../utils/autoLayout';
import { computeNonOverlappingPosition } from '../../utils/nodeLayoutHelpers';
import { getProjectFunctionCodeError } from '../../utils/projectFunctions';
import { markStaleTestResults } from '../testResults';
import { EditorSnapshot, GraphSlice, SliceCreator, SymbolRename } from '../types';
import { renameProjectInputs } from './rulesSlice';
import { buildSubMachineImport, getImportedSubMachineSource } from './subMachineImport';

const MAX_EDITOR_HISTORY = 50;

function captureEditorSnapshot(
  project: ProjectSession,
  renameInputs?: SymbolRename
): EditorSnapshot {
  // Compilers replace entire readonly tables. Keep those references across
  // layout edits, but isolate editable nodes, edges and nested diagrams.
  return {
    ...structuredClone({
      renameInputs,
      alphabet: project.alphabet,
      nodes: project.nodes,
      edges: project.edges,
    }),
    rules4: project.rules4,
    subMachines: project.subMachines.map(({ rules4, ...machine }) => ({
      ...structuredClone(machine),
      ...(rules4 && { rules4 }),
    })),
  };
}

function capturePositions(
  project: ProjectSession,
  ids: ReadonlySet<string> | ReadonlyMap<string, unknown>
): EditorSnapshot {
  const positions = new Map<string, Pick<TuringNode, 'position' | 'dragging'>>();
  for (const { id, position, dragging } of project.nodes) {
    if (ids.has(id)) positions.set(id, { position: { ...position }, dragging });
  }
  return { positions };
}

function inverseSnapshot(project: ProjectSession, snapshot: EditorSnapshot) {
  if ('positions' in snapshot) return capturePositions(project, snapshot.positions);
  const rename = snapshot.renameInputs;
  return captureEditorSnapshot(project, rename && { from: rename.to, to: rename.from });
}

function applyEditorSnapshot(project: ProjectSession, snapshot: EditorSnapshot) {
  if ('positions' in snapshot) {
    return {
      ...project,
      nodes: project.nodes.map((node) => {
        const change = snapshot.positions.get(node.id);
        return change ? { ...node, ...change } : node;
      }),
    };
  }
  const { renameInputs, ...graph } = snapshot;
  return {
    ...project,
    ...graph,
    ...(renameInputs && renameProjectInputs(project, renameInputs)),
  };
}

function getTerminalSourceError(node: TuringNode | undefined): string | null {
  if (!node) return null;
  const opData = node.data as OperationNodeData;
  if (opData.opType === 'FINISH') {
    return 'Невозможно провести переход из конечного узла FINISH (точки останова).';
  }
  return null;
}

function clearCodeInsertionSpace(
  fragment: TuringNode[],
  existing: TuringNode[],
  shiftX: number,
  shiftY: number,
  beforeAnchor: boolean
): number {
  const boxes = fragment.map(nodeBox);
  const left = Math.min(...boxes.map((box) => box.x));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const top = Math.min(...boxes.map((box) => box.y)) + shiftY;
  const bottom = Math.max(...boxes.map((box) => box.y + box.height)) + shiftY;
  const obstacles = existing
    .map(nodeBox)
    .filter((box) => box.y < bottom && box.y + box.height > top);
  obstacles.sort((a, b) => (beforeAnchor ? b.x + b.width - (a.x + a.width) : a.x - b.x));

  for (const box of obstacles) {
    if (left + shiftX < box.x + box.width && right + shiftX > box.x) {
      shiftX = beforeAnchor ? box.x - right - 32 : box.x + box.width - left + 32;
    }
  }
  return shiftX;
}

export const createGraphSlice: SliceCreator<GraphSlice> = (set, get) => {
  let pendingDragSnapshot: EditorSnapshot | null = null;
  let lastNodeEditMeta: { id: string; at: number } | null = null;
  let pendingPasteDrag: { ids: Set<string>; historyLength: number } | null = null;
  let clipboard: {
    projectId: string;
    nodes: TuringNode[];
    edges: TuringEdge[];
    pastes: number;
  } | null = null;

  return {
    editorUndoStack: [],
    editorRedoStack: [],
    portError: null,
    clearPortError: () => set({ portError: null }),

    copySelectedNodes: () => {
      const project = get().getActiveProject();
      const selected = project.nodes.filter((node) => node.selected);
      const nodes = selected.length
        ? selected
        : project.nodes.filter((node) => node.id === get().selectedNodeId);
      if (!nodes.length) return false;
      const ids = new Set(nodes.map((node) => node.id));
      clipboard = structuredClone({
        projectId: project.id,
        nodes,
        edges: project.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
        pastes: 0,
      });
      return true;
    },

    pasteSelectedNodes: () => {
      const project = get().getActiveProject();
      if (!clipboard || clipboard.projectId !== project.id) return false;
      const copied = clipboard;
      const used = new Set([
        ...project.nodes.map((n) => n.id),
        ...project.edges.map((e) => e.id),
        ...project.rules4.map((r) => r.id),
        ...project.edges.flatMap((e) => (e.data?.rules ?? []).map((r) => r.id)),
      ]);
      const unique = (id: string) => {
        let n = 1;
        while (used.has(`${id}_copy${n}`)) n++;
        const result = `${id}_copy${n}`;
        used.add(result);
        return result;
      };
      const nodeIds = new Map(copied.nodes.map((n) => [n.id, unique(n.id)]));
      const ruleIds = new Map<string, string>();
      const ruleId = (id: string) => {
        if (!ruleIds.has(id)) ruleIds.set(id, unique(id));
        return ruleIds.get(id)!;
      };
      const offset = 40 * ++copied.pastes;
      const newNodes = copied.nodes.map((n) => ({
        ...n,
        id: nodeIds.get(n.id)!,
        selected: true,
        position: { x: n.position.x + offset, y: n.position.y + offset },
        dragging: false,
      }));
      const newEdges = copied.edges.map((e) => {
        const data = e.data
          ? { ...e.data, rules: e.data.rules.map((r) => ({ ...r, id: ruleId(r.id) })) }
          : undefined;
        if (data) delete (data as Record<string, unknown>).wire;
        return {
          ...e,
          id: unique(e.id),
          source: nodeIds.get(e.source)!,
          target: nodeIds.get(e.target)!,
          selected: false,
          data,
        };
      });
      get().pushEditorSnapshot();
      get().updateActiveProject((prev) => {
        const nodes = [...prev.nodes.map((n) => ({ ...n, selected: false })), ...newNodes];
        const edges = [...prev.edges.map((e) => ({ ...e, selected: false })), ...newEdges];
        return {
          ...prev,
          nodes,
          edges,
          rules4: compileOperationalDiagramTo4Tuples(nodes, edges, prev.alphabet, prev.subMachines),
        };
      });
      set({ selectedNodeId: newNodes.length === 1 ? newNodes[0].id : null, selectedEdgeId: null });
      pendingPasteDrag = {
        ids: new Set(newNodes.map((n) => n.id)),
        historyLength: get().editorUndoStack.length,
      };
      return true;
    },

    pushEditorSnapshot: (snapshot) => {
      pendingPasteDrag = null;
      const snap =
        snapshot && ('nodes' in snapshot || 'positions' in snapshot)
          ? snapshot
          : captureEditorSnapshot(get().getActiveProject(), snapshot);
      set((state) => {
        const nextStack = [...state.editorUndoStack, snap];
        if (nextStack.length > MAX_EDITOR_HISTORY) {
          nextStack.shift();
        }
        return {
          editorUndoStack: nextStack,
          editorRedoStack: [],
        };
      });
    },

    clearEditorHistory: () => {
      pendingDragSnapshot = null;
      pendingPasteDrag = null;
      lastNodeEditMeta = null;
      set({ editorUndoStack: [], editorRedoStack: [] });
    },

    undoEditor: () => {
      pendingPasteDrag = null;
      pendingDragSnapshot = null;
      const { editorUndoStack, editorRedoStack } = get();
      if (editorUndoStack.length === 0) return;

      const previous = editorUndoStack[editorUndoStack.length - 1];
      const currentSnapshot = inverseSnapshot(get().getActiveProject(), previous);

      get().updateActiveProject((prev) => applyEditorSnapshot(prev, previous));
      const updatedProject = get().getActiveProject();

      set({
        editorUndoStack: editorUndoStack.slice(0, -1),
        editorRedoStack: [...editorRedoStack, currentSnapshot].slice(-MAX_EDITOR_HISTORY),
        runtime: initRuntimeState(updatedProject),
        isRunning: false,
        selectedNodeId: null,
        selectedEdgeId: null,
        portError: null,
      });
    },

    redoEditor: () => {
      pendingPasteDrag = null;
      pendingDragSnapshot = null;
      const { editorUndoStack, editorRedoStack } = get();
      if (editorRedoStack.length === 0) return;

      const next = editorRedoStack[editorRedoStack.length - 1];
      const currentSnapshot = inverseSnapshot(get().getActiveProject(), next);

      get().updateActiveProject((prev) => applyEditorSnapshot(prev, next));
      const updatedProject = get().getActiveProject();

      set({
        editorUndoStack: [...editorUndoStack, currentSnapshot].slice(-MAX_EDITOR_HISTORY),
        editorRedoStack: editorRedoStack.slice(0, -1),
        runtime: initRuntimeState(updatedProject),
        isRunning: false,
        selectedNodeId: null,
        selectedEdgeId: null,
        portError: null,
      });
    },

    onNodesChange: (changes, commitCanvasDrag = false) => {
      const hasRemove = changes.some((c) => c.type === 'remove');
      const isDragStart = changes.some((c) => c.type === 'position' && c.dragging === true);
      const isDragEnd = changes.some((c) => c.type === 'position' && c.dragging === false);

      if (hasRemove) {
        get().pushEditorSnapshot();
      } else if (isDragStart && !pendingDragSnapshot) {
        pendingDragSnapshot = captureEditorSnapshot(get().getActiveProject());
      } else if (isDragEnd && (pendingDragSnapshot || commitCanvasDrag)) {
        const dragIds = changes.filter((c) => c.type === 'position').map((c) => c.id);
        const isPastePlacement =
          pendingPasteDrag &&
          pendingPasteDrag.historyLength === get().editorUndoStack.length &&
          dragIds.length > 0 &&
          dragIds.every((id) => pendingPasteDrag!.ids.has(id));
        if (!isPastePlacement) {
          // A committed canvas gesture already contains the full set of moved IDs.
          const positionsOnly = commitCanvasDrag && changes.every((c) => c.type === 'position');
          const snapshot = positionsOnly
            ? capturePositions(get().getActiveProject(), new Set(dragIds))
            : undefined;
          get().pushEditorSnapshot(pendingDragSnapshot ?? snapshot);
        }
        pendingPasteDrag = null;
        pendingDragSnapshot = null;
      }

      get().updateActiveProject((prev) => {
        const newNodes = applyNodeChanges(changes, prev.nodes);
        const removedIds = new Set(changes.filter((c) => c.type === 'remove').map((c) => c.id));
        if (removedIds.size === 0) {
          return {
            ...prev,
            nodes: newNodes,
          };
        }
        const newEdges = prev.edges.filter(
          (e) => !removedIds.has(e.source) && !removedIds.has(e.target)
        );
        const rules4 = compileOperationalDiagramTo4Tuples(
          newNodes,
          newEdges,
          prev.alphabet,
          prev.subMachines
        );
        return {
          ...prev,
          nodes: newNodes,
          edges: newEdges,
          rules4,
        };
      });
      const currentSelectedNodeId = get().selectedNodeId;
      if (
        currentSelectedNodeId &&
        changes.some((c) => c.type === 'remove' && c.id === currentSelectedNodeId)
      ) {
        get().setSelectedNodeId(null);
      }
    },

    onEdgesChange: (changes: EdgeChange<TuringEdge>[]) => {
      const removedChanges = changes.filter((c) => c.type === 'remove');
      if (removedChanges.length > 0) {
        get().pushEditorSnapshot();
      }

      get().updateActiveProject((prev) => {
        if (removedChanges.length === 0) {
          return {
            ...prev,
            edges: applyEdgeChanges(changes, prev.edges),
          };
        }

        const newEdges = applyEdgeChanges(changes, prev.edges);
        const rules4 = compileOperationalDiagramTo4Tuples(
          prev.nodes,
          newEdges,
          prev.alphabet,
          prev.subMachines
        );

        return {
          ...prev,
          edges: newEdges,
          rules4,
        };
      });
    },

    onConnect: (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (
        connection.source === connection.target &&
        connection.sourceHandle &&
        connection.targetHandle &&
        connection.sourceHandle === connection.targetHandle
      ) {
        set({
          portError:
            'Невозможно подключить узел к самому себе через одну и ту же точку. Выберите разные точки.',
        });
        return;
      }
      const project = get().getActiveProject();
      const sourceNode = project.nodes.find((n) => n.id === connection.source);
      const terminalError = getTerminalSourceError(sourceNode);
      if (terminalError) {
        set({ portError: terminalError });
        return;
      }
      const previous = project.edges.find(
        (e) => e.source === connection.source && e.target === connection.target
      );
      const proposed: TuringEdge = {
        ...connection,
        source: connection.source,
        target: connection.target,
        id: previous?.id ?? 'pending',
        data: {
          ...(previous?.data ?? { rules: [] }),
          ...(connection.sourceHandle ? { sourcePortMode: 'manual' as const } : {}),
          ...(connection.targetHandle ? { targetPortMode: 'manual' as const } : {}),
        },
      };
      const check = resolvePorts(project.nodes, [
        ...project.edges.filter((e) => e !== previous),
        proposed,
      ]);
      if (check.conflicts.has(connection.source) || check.conflicts.has(connection.target)) {
        set({
          portError:
            'Эта точка уже закреплена в другом направлении. Выберите свободную точку или измените подключение.',
        });
        return;
      }
      set({ portError: null });
      get().openRuleModal({
        edgeId: previous?.id,
        sourceNodeId: connection.source,
        targetNodeId: connection.target,
        sourceHandle: connection.sourceHandle,
        targetHandle: connection.targetHandle,
      });
    },

    reconnectEdge: (edgeId: string, connection: Connection, moved?: 'source' | 'target') => {
      if (!connection.source || !connection.target) return;
      const project = get().getActiveProject();
      const sourceNode = project.nodes.find((n) => n.id === connection.source);
      const terminalError = getTerminalSourceError(sourceNode);
      if (terminalError) {
        set({ portError: terminalError });
        return;
      }
      const current = project.edges.find((e) => e.id === edgeId);
      if (!current) return;

      const nextSourceHandle =
        moved === 'target' ? pinnedSide(current, 'source') : connection.sourceHandle;
      const nextTargetHandle =
        moved === 'source' ? pinnedSide(current, 'target') : connection.targetHandle;

      if (
        connection.source === connection.target &&
        nextSourceHandle &&
        nextTargetHandle &&
        nextSourceHandle === nextTargetHandle
      ) {
        set({ portError: 'Невозможно совместить вход и выход в одной точке.' });
        return;
      }

      const replacement: TuringEdge = {
        ...current,
        source: connection.source,
        target: connection.target,
        sourceHandle: nextSourceHandle,
        targetHandle: nextTargetHandle,
        data: {
          ...(current.data ?? { rules: [] }),
          sourcePortMode:
            moved === 'target'
              ? current.data?.sourcePortMode
              : connection.sourceHandle
                ? 'manual'
                : 'auto',
          targetPortMode:
            moved === 'source'
              ? current.data?.targetPortMode
              : connection.targetHandle
                ? 'manual'
                : 'auto',
        },
      };

      const edges = project.edges.map((e) => (e.id === edgeId ? replacement : e));
      const check = resolvePorts(project.nodes, edges);
      if (check.conflicts.has(connection.source) || check.conflicts.has(connection.target)) {
        set({ portError: 'Невозможно совместить вход и выход в одной точке.' });
        return;
      }

      get().pushEditorSnapshot();
      set({ portError: null });

      get().updateActiveProject((prev) => {
        // Moving a handle without changing its node only changes the drawing.
        if (current.source === replacement.source && current.target === replacement.target) {
          return { ...prev, edges };
        }
        return {
          ...prev,
          edges,
          rules4: compileOperationalDiagramTo4Tuples(
            prev.nodes,
            edges,
            prev.alphabet,
            prev.subMachines
          ),
        };
      });
    },

    addOperationNode: (
      opType: OperationalNodeType,
      label?: string,
      symbolToWrite?: string,
      position?: { x: number; y: number },
      subMachine?: Pick<SubMachine, 'id' | 'name'>
    ) => {
      get().pushEditorSnapshot();
      const project = get().getActiveProject();
      let count = project.nodes.length;
      let newId = `op_${opType.toLowerCase()}_${count}`;
      const existingIds = new Set(project.nodes.map((n) => n.id));
      while (existingIds.has(newId)) {
        count++;
        newId = `op_${opType.toLowerCase()}_${count}`;
      }

      const pos = position ?? computeNonOverlappingPosition(project.nodes);
      const newNode: TuringNode = {
        id: newId,
        type: 'operationNode',
        position: pos,
        data: {
          label: label || opType,
          opType,
          symbolToWrite,
          ...(subMachine ? { subMachineId: subMachine.id, subMachineName: subMachine.name } : {}),
        },
      };

      get().updateActiveProject((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
      }));
    },

    insertVTMCode: (code, preview, target, selectFragment = false) => {
      const project = get().getActiveProject();
      const { ops, errors } = resolveVTMCode(code, project.alphabet, project.subMachines, preview);

      if (errors.length > 0 || ops.length === 0) {
        return false;
      }

      const existingNodes = project.nodes;
      const anchor =
        target && 'nodeId' in target
          ? existingNodes.find((node) => node.id === target.nodeId)
          : undefined;
      if (target && 'nodeId' in target && !anchor) return false;

      const prefix = `vtm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const fragment = buildVTMCodeFragment(ops, prefix);
      const firstNode = fragment.nodes[0];
      const lastNode = fragment.nodes[fragment.nodes.length - 1];
      const defaultX = existingNodes.length
        ? existingNodes.reduce((max, node) => Math.max(max, node.position.x), -Infinity) + 220
        : firstNode.position.x;
      let shiftX = defaultX - firstNode.position.x;
      let shiftY = 0;
      let beforeAnchor = false;

      if (anchor) {
        beforeAnchor = Boolean(getTerminalSourceError(anchor));
        const anchorBox = nodeBox(anchor);
        const attachedBox = nodeBox(beforeAnchor ? lastNode : firstNode);
        const gap = 80;
        shiftX = beforeAnchor
          ? anchorBox.x - gap - attachedBox.width - attachedBox.x
          : anchorBox.x + anchorBox.width + gap - attachedBox.x;
        shiftY = anchorBox.y + (anchorBox.height - attachedBox.height) / 2 - attachedBox.y;
        fragment.edges.push(
          beforeAnchor
            ? createVTMCodeTransition(lastNode.id, anchor.id)
            : createVTMCodeTransition(anchor.id, firstNode.id)
        );
      } else if (target && 'position' in target) {
        shiftX = target.position.x - firstNode.position.x;
        shiftY = target.position.y - firstNode.position.y;
      } else if (target && 'center' in target) {
        const bounds = getCanvasBounds(fragment.nodes);
        if (!bounds) return false;
        shiftX = target.center.x - (bounds.x + bounds.width / 2);
        shiftY = target.center.y - (bounds.y + bounds.height / 2);
      }

      if (anchor) {
        shiftX = clearCodeInsertionSpace(
          fragment.nodes,
          existingNodes,
          shiftX,
          shiftY,
          beforeAnchor
        );
      }

      const insertedNodes = fragment.nodes.map((node) => ({
        ...node,
        position: { x: node.position.x + shiftX, y: node.position.y + shiftY },
        selected: selectFragment || node.selected,
      }));

      const nodes = [
        ...(selectFragment
          ? existingNodes.map((node) => (node.selected ? { ...node, selected: false } : node))
          : existingNodes),
        ...insertedNodes,
      ];
      const edges = [
        ...(selectFragment
          ? project.edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge))
          : project.edges),
        ...fragment.edges,
      ];
      const rules4 = compileOperationalDiagramTo4Tuples(
        nodes,
        edges,
        project.alphabet,
        project.subMachines
      );

      pendingPasteDrag = null;
      const snapshot = captureEditorSnapshot(project);
      set((state) => ({
        projects: state.projects.map((item) =>
          item.id === project.id
            ? markStaleTestResults(item, { ...item, nodes, edges, rules4, updatedAt: Date.now() })
            : item
        ),
        editorUndoStack: [...state.editorUndoStack.slice(-(MAX_EDITOR_HISTORY - 1)), snapshot],
        editorRedoStack: [],
        selectedNodeId: selectFragment ? null : insertedNodes[0].id,
        selectedEdgeId: null,
      }));

      return true;
    },

    addProjectFunction: (
      sourceProjectId: string,
      code: string,
      position?: { x: number; y: number },
      insertNode = true
    ) => {
      const { projects, activeProjectId } = get();
      const parent = get().getActiveProject();
      const source = projects.find((candidate) => candidate.id === sourceProjectId);
      const functionCode = code.trim().toUpperCase();

      if (
        !source ||
        source.id === activeProjectId ||
        getProjectFunctionCodeError(parent, functionCode) ||
        source.nodes.length === 0
      ) {
        return false;
      }

      get().pushEditorSnapshot();

      const { sourceMachine, dependencies, functionNode } = buildSubMachineImport(
        parent,
        source,
        functionCode,
        position
      );

      get().updateActiveProject((prev) => ({
        ...prev,
        subMachines: [...prev.subMachines, sourceMachine, ...dependencies],
        nodes: insertNode ? [...prev.nodes, functionNode] : prev.nodes,
      }));
      if (insertNode) set({ selectedNodeId: functionNode.id, selectedEdgeId: null });
      return true;
    },

    updateImportedSubMachine: (subMachineId: string) => {
      const parent = get().getActiveProject();
      const imported = parent.subMachines.find((machine) => machine.id === subMachineId);
      if (!imported?.code) return false;
      const source = getImportedSubMachineSource(imported, get().projects);
      if (!source || source.mode !== '4-tuple' || source.subMode !== 'operational') return false;

      const rebuilt = buildSubMachineImport(parent, source, imported.code, { x: 0, y: 0 });
      const idMap = new Map<string, string>([[rebuilt.sourceMachine.id, imported.id]]);
      rebuilt.dependencies.forEach((machine, index) => {
        idMap.set(machine.id, `${imported.id}_dependency_${index}`);
      });
      const remapMachine = (machine: SubMachine): SubMachine => ({
        ...machine,
        id: idMap.get(machine.id) ?? machine.id,
        nodes: machine.nodes.map((node) => ({
          ...node,
          data: {
            ...node.data,
            subMachineId:
              typeof node.data.subMachineId === 'string'
                ? (idMap.get(node.data.subMachineId) ?? node.data.subMachineId)
                : node.data.subMachineId,
          },
        })),
      });
      const updatedRoot = remapMachine(rebuilt.sourceMachine);
      const updatedDependencies = rebuilt.dependencies.map(remapMachine);

      get().pushEditorSnapshot();
      get().updateActiveProject((prev) => {
        const oldDependencyPrefix = `${imported.id}_dependency_`;
        const subMachines = prev.subMachines.filter(
          (machine) => machine.id !== imported.id && !machine.id.startsWith(oldDependencyPrefix)
        );
        const merged = [...subMachines, updatedRoot, ...updatedDependencies];
        const root = {
          ...updatedRoot,
          rules4: compileOperationalDiagramTo4Tuples(
            updatedRoot.nodes,
            updatedRoot.edges,
            source.alphabet,
            merged
          ),
        };
        return {
          ...prev,
          subMachines: [...subMachines, root, ...updatedDependencies],
          rules4: compileOperationalDiagramTo4Tuples(prev.nodes, prev.edges, prev.alphabet, [
            ...subMachines,
            root,
            ...updatedDependencies,
          ]),
        };
      });
      set({ runtime: initRuntimeState(get().getActiveProject()), isRunning: false });
      return true;
    },

    deleteSubMachine: (subMachineId: string) => {
      const project = get().getActiveProject();
      if (!project.subMachines.some((sm) => sm.id === subMachineId)) return;

      get().pushEditorSnapshot();

      const removedNodeIds = new Set(
        project.nodes
          .filter((node) => node.data.subMachineId === subMachineId)
          .map((node) => node.id)
      );
      const removedEdgeIds = new Set(
        project.edges
          .filter((edge) => removedNodeIds.has(edge.source) || removedNodeIds.has(edge.target))
          .map((edge) => edge.id)
      );

      get().updateActiveProject((prev) => {
        const nodes = prev.nodes.filter((node) => !removedNodeIds.has(node.id));
        const edges = prev.edges.filter((edge) => !removedEdgeIds.has(edge.id));
        const candidates = prev.subMachines.filter((sm) => sm.id !== subMachineId);
        const byId = new Map(candidates.map((sm) => [sm.id, sm]));
        const keep = new Set(
          candidates
            .filter((sm) => Boolean(sm.code) || !sm.id.includes('_dependency_'))
            .map((sm) => sm.id)
        );
        const queue = [
          ...nodes.map((node) => node.data.subMachineId),
          ...candidates
            .filter((sm) => keep.has(sm.id))
            .flatMap((sm) => sm.nodes.map((n) => n.data.subMachineId)),
        ].filter((id): id is string => typeof id === 'string');
        while (queue.length > 0) {
          const id = queue.pop()!;
          if (keep.has(id)) continue;
          const dep = byId.get(id);
          if (!dep) continue;
          keep.add(id);
          for (const n of dep.nodes) {
            if (typeof n.data.subMachineId === 'string') queue.push(n.data.subMachineId);
          }
        }
        const subMachines = candidates.filter((sm) => keep.has(sm.id));
        return {
          ...prev,
          nodes,
          edges,
          subMachines,
          rules4: compileOperationalDiagramTo4Tuples(nodes, edges, prev.alphabet, subMachines),
        };
      });

      const currentSelectedNodeId = get().selectedNodeId;
      const currentSelectedEdgeId = get().selectedEdgeId;
      set({
        selectedNodeId:
          currentSelectedNodeId && removedNodeIds.has(currentSelectedNodeId)
            ? null
            : currentSelectedNodeId,
        selectedEdgeId:
          currentSelectedEdgeId && removedEdgeIds.has(currentSelectedEdgeId)
            ? null
            : currentSelectedEdgeId,
        runtime: initRuntimeState(get().getActiveProject()),
        isRunning: false,
        portError: null,
      });
    },

    updateNodeData: (id: string, data: Record<string, unknown>) => {
      const now = Date.now();
      if (!lastNodeEditMeta || lastNodeEditMeta.id !== id || now - lastNodeEditMeta.at > 800) {
        get().pushEditorSnapshot();
      }
      lastNodeEditMeta = { id, at: now };

      get().updateActiveProject((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n)),
      }));
    },

    setNodeBreakpoint: (nodeId, breakpoint, subMachineId) => {
      const { getActiveProject, runtime, isRunning, isFastRunning } = get();
      if (isRunning || isFastRunning) return;
      const project = getActiveProject();
      const machine = subMachineId
        ? project.subMachines.find((candidate) => candidate.id === subMachineId)
        : project;
      const node = machine?.nodes.find((candidate) => candidate.id === nodeId);
      if (!machine || !node || (node.data.breakpoint === true) === breakpoint) return;

      get().pushEditorSnapshot();
      const nodes = machine.nodes.map((candidate) =>
        candidate === node ? { ...candidate, data: { ...candidate.data, breakpoint } } : candidate
      );
      get().updateActiveProject((prev) =>
        subMachineId
          ? {
              ...prev,
              subMachines: prev.subMachines.map((candidate) =>
                candidate === machine ? { ...candidate, nodes } : candidate
              ),
            }
          : { ...prev, nodes }
      );

      const frame = runtime.callStack[runtime.callStack.length - 1];
      if (
        !breakpoint &&
        runtime.breakpointHit &&
        runtime.currentNodeId === nodeId &&
        frame?.subMachineId === subMachineId
      ) {
        set({ runtime: { ...runtime, breakpointHit: undefined, statusMessage: 'Пауза.' } });
      }
    },

    updateEdgeLabelOffset: (edgeId: string, labelOffset: { x: number; y: number }) => {
      get().updateActiveProject((prev) => ({
        ...prev,
        edges: prev.edges.map((e) =>
          e.id === edgeId
            ? {
                ...e,
                data: {
                  ...e.data,
                  rules: e.data?.rules ?? [],
                  labelOffset,
                },
              }
            : e
        ),
      }));
    },

    deleteGraphElements: (nodeIds, edgeIds) => {
      const project = get().getActiveProject();
      const removedNodes = new Set(nodeIds);
      const removedEdges = project.edges.filter(
        (edge) =>
          edgeIds.includes(edge.id) ||
          removedNodes.has(edge.source) ||
          removedNodes.has(edge.target)
      );
      if (!project.nodes.some((node) => removedNodes.has(node.id)) && removedEdges.length === 0)
        return;
      get().pushEditorSnapshot();
      const removedEdgeIds = new Set(removedEdges.map((edge) => edge.id));
      get().updateActiveProject((prev) => {
        const nodes = prev.nodes.filter((node) => !removedNodes.has(node.id));
        const edges = prev.edges.filter((edge) => !removedEdgeIds.has(edge.id));
        return {
          ...prev,
          nodes,
          edges,
          rules4: compileOperationalDiagramTo4Tuples(nodes, edges, prev.alphabet, prev.subMachines),
        };
      });
      set({
        selectedNodeId: null,
        selectedEdgeId: null,
        runtime: initRuntimeState(get().getActiveProject()),
        isRunning: false,
        portError: null,
      });
    },

    clearCanvas: () => {
      const project = get().getActiveProject();
      if (!project.nodes.length && !project.edges.length && !project.rules4.length) return;
      get().pushEditorSnapshot();
      get().updateActiveProject((prev) => ({ ...prev, nodes: [], edges: [], rules4: [] }));
      set({
        selectedNodeId: null,
        selectedEdgeId: null,
        runtime: initRuntimeState(get().getActiveProject()),
        isRunning: false,
        portError: null,
      });
    },

    deleteNode: (id: string) => {
      get().pushEditorSnapshot();
      get().updateActiveProject((prev) => {
        const newNodes = prev.nodes.filter((n) => n.id !== id);
        const newEdges = prev.edges.filter((e) => e.source !== id && e.target !== id);
        const rules4 = compileOperationalDiagramTo4Tuples(
          newNodes,
          newEdges,
          prev.alphabet,
          prev.subMachines
        );
        return {
          ...prev,
          nodes: newNodes,
          edges: newEdges,
          rules4,
        };
      });
      if (get().selectedNodeId === id) {
        get().setSelectedNodeId(null);
      }
    },

    applyAutoLayout: () => {
      get().pushEditorSnapshot();
      const project = get().getActiveProject();
      const newNodes = autoLayoutGraph(project.nodes, project.edges);
      get().updateActiveProject((prev) => ({
        ...prev,
        nodes: newNodes,
        edges: prev.edges.map((edge) => ({
          ...edge,
          sourceHandle: undefined,
          targetHandle: undefined,
          data: {
            ...edge.data,
            rules: edge.data?.rules ?? [],
            sourcePortMode: 'auto',
            targetPortMode: 'auto',
          },
        })),
      }));
      set({ portError: null });
    },
  };
};
