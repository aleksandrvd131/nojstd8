import { applyNodeChanges, applyEdgeChanges, EdgeChange, Connection } from '@xyflow/react';
import {
  ProjectSession,
  TuringNode,
  TuringEdge,
  StateNodeType,
  StateNodeData,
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
import { nodeBox, pinnedSide, resolvePorts } from '../../engine/ports';
import { initRuntimeState } from '../../engine/simulator';
import { autoLayoutGraph } from '../../utils/autoLayout';
import { computeNonOverlappingPosition } from '../../utils/nodeLayoutHelpers';
import { getProjectFunctionCodeError } from '../../utils/projectFunctions';
import { EditorSnapshot, GraphSlice, SliceCreator } from '../types';

const MAX_EDITOR_HISTORY = 50;

function captureEditorSnapshot(project: ProjectSession): EditorSnapshot {
  return structuredClone({
    mode: project.mode,
    subMode: project.subMode,
    alphabet: project.alphabet,
    nodes: project.nodes,
    edges: project.edges,
    rules5: project.rules5,
    rules4: project.rules4,
    subMachines: project.subMachines,
  });
}

function applyEditorSnapshot(prev: ProjectSession, snapshot: EditorSnapshot): ProjectSession {
  return {
    ...prev,
    mode: snapshot.mode,
    subMode: snapshot.subMode,
    alphabet: snapshot.alphabet,
    nodes: snapshot.nodes,
    edges: snapshot.edges,
    rules5: snapshot.rules5,
    rules4: snapshot.rules4,
    subMachines: snapshot.subMachines ?? prev.subMachines,
  };
}

const TERMINAL_STATE_TYPES = new Set<StateNodeType>(['halt', 'accept', 'reject']);

function getTerminalSourceError(node: TuringNode | undefined): string | null {
  if (!node) return null;
  if (node.type === 'operationNode') {
    const opData = node.data as OperationNodeData;
    if (opData.opType === 'FINISH') {
      return 'Невозможно провести переход из конечного узла FINISH (точки останова).';
    }
    return null;
  }
  const stateData = node.data as StateNodeData;
  if (TERMINAL_STATE_TYPES.has(stateData.stateType)) {
    return `Невозможно провести переход из конечного состояния '${stateData.label || node.id}' (${stateData.stateType}).`;
  }
  return null;
}

function clearCodeInsertionSpace(
  fragment: TuringNode[], existing: TuringNode[], shiftX: number, shiftY: number, beforeAnchor: boolean
): number {
  const boxes = fragment.map(nodeBox);
  const left = Math.min(...boxes.map((box) => box.x));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const top = Math.min(...boxes.map((box) => box.y)) + shiftY;
  const bottom = Math.max(...boxes.map((box) => box.y + box.height)) + shiftY;
  const obstacles = existing.map(nodeBox).filter((box) => box.y < bottom && box.y + box.height > top);
  obstacles.sort((a, b) => beforeAnchor ? (b.x + b.width) - (a.x + a.width) : a.x - b.x);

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
  let clipboard: { projectId: string; nodes: TuringNode[]; edges: TuringEdge[]; rules5: ProjectSession['rules5']; rules4: ProjectSession['rules4']; pastes: number } | null = null;

  return {
    editorUndoStack: [],
    editorRedoStack: [],
    portError: null,
    clearPortError: () => set({ portError: null }),

    copySelectedNodes: () => {
      const project = get().getActiveProject();
      const selected = project.nodes.filter((node) => node.selected);
      const nodes = selected.length ? selected : project.nodes.filter((node) => node.id === get().selectedNodeId);
      if (!nodes.length) return false;
      const ids = new Set(nodes.map((node) => node.id));
      clipboard = structuredClone({
        projectId: project.id, nodes,
        edges: project.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
        rules5: project.rules5.filter((rule) => ids.has(rule.fromState) && ids.has(rule.toState)),
        rules4: project.rules4.filter((rule) => ids.has(rule.fromState) && ids.has(rule.toState)),
        pastes: 0,
      });
      return true;
    },

    pasteSelectedNodes: () => {
      const project = get().getActiveProject();
      if (!clipboard || clipboard.projectId !== project.id) return false;
      const copied = clipboard;
      const used = new Set([
        ...project.nodes.map((n) => n.id), ...project.edges.map((e) => e.id),
        ...project.rules4.map((r) => r.id), ...project.rules5.map((r) => r.id),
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
        ...n, id: nodeIds.get(n.id)!, selected: true,
        position: { x: n.position.x + offset, y: n.position.y + offset },
        dragging: false,
      }));
      const newEdges = copied.edges.map((e) => {
        const data = e.data ? { ...e.data, rules: e.data.rules.map((r) => ({ ...r, id: ruleId(r.id) })) } : undefined;
        if (data) delete (data as Record<string, unknown>).wire;
        return { ...e, id: unique(e.id), source: nodeIds.get(e.source)!, target: nodeIds.get(e.target)!, selected: false, data };
      });
      const remapRule = <T extends { id: string; fromState: string; toState: string }>(rule: T): T => ({
        ...rule, id: ruleId(rule.id), fromState: nodeIds.get(rule.fromState)!, toState: nodeIds.get(rule.toState)!,
      });
      get().pushEditorSnapshot();
      get().updateActiveProject((prev) => {
        const nodes = [...prev.nodes.map((n) => ({ ...n, selected: false })), ...newNodes];
        const edges = [...prev.edges.map((e) => ({ ...e, selected: false })), ...newEdges];
        return {
          ...prev, nodes, edges,
          rules5: [...prev.rules5, ...copied.rules5.map(remapRule)],
          rules4: prev.subMode === 'operational'
            ? compileOperationalDiagramTo4Tuples(nodes, edges, prev.alphabet, prev.subMachines)
            : [...prev.rules4, ...copied.rules4.map(remapRule)],
        };
      });
      set({ selectedNodeId: newNodes.length === 1 ? newNodes[0].id : null, selectedEdgeId: null });
      pendingPasteDrag = { ids: new Set(newNodes.map((n) => n.id)), historyLength: get().editorUndoStack.length };
      return true;
    },

    pushEditorSnapshot: (snapshot?: EditorSnapshot) => {
      pendingPasteDrag = null;
      const snap = snapshot ?? captureEditorSnapshot(get().getActiveProject());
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
      const currentSnapshot = captureEditorSnapshot(get().getActiveProject());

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
      const currentSnapshot = captureEditorSnapshot(get().getActiveProject());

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
        const isPastePlacement = pendingPasteDrag &&
          pendingPasteDrag.historyLength === get().editorUndoStack.length &&
          dragIds.length > 0 && dragIds.every((id) => pendingPasteDrag!.ids.has(id));
        if (!isPastePlacement) get().pushEditorSnapshot(pendingDragSnapshot ?? undefined);
        pendingPasteDrag = null;
        pendingDragSnapshot = null;
      }

      get().updateActiveProject((prev) => {
        const newNodes = applyNodeChanges(changes, prev.nodes);
        const removedIds = new Set(
          changes.filter((c) => c.type === 'remove').map((c) => c.id)
        );
        if (removedIds.size === 0) {
          return {
            ...prev,
            nodes: newNodes,
          };
        }
        const newEdges = prev.edges.filter(
          (e) => !removedIds.has(e.source) && !removedIds.has(e.target)
        );
        const rules5 = prev.rules5.filter(
          (r) => !removedIds.has(r.fromState) && !removedIds.has(r.toState)
        );
        let rules4 = prev.rules4.filter(
          (r) => !removedIds.has(r.fromState) && !removedIds.has(r.toState)
        );
        if (prev.subMode === 'operational') {
          rules4 = compileOperationalDiagramTo4Tuples(
            newNodes,
            newEdges,
            prev.alphabet,
            prev.subMachines
          );
        }
        return {
          ...prev,
          nodes: newNodes,
          edges: newEdges,
          rules5,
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

        const removedIds = new Set(removedChanges.map((c) => c.id));
        const removedEdges = prev.edges.filter((e) => removedIds.has(e.id));
        const newEdges = applyEdgeChanges(changes, prev.edges);

        const removedPairs = new Set(removedEdges.map((e) => `${e.source}->${e.target}`));
        const removedRuleIds = new Set<string>();
        for (const e of removedEdges) {
          for (const r of e.data?.rules || []) {
            if (r.id) removedRuleIds.add(r.id);
          }
        }

        const rules5 = prev.rules5.filter(
          (r) => !removedPairs.has(`${r.fromState}->${r.toState}`) && !removedRuleIds.has(r.id)
        );

        let rules4 = prev.rules4.filter(
          (r) => !removedPairs.has(`${r.fromState}->${r.toState}`) && !removedRuleIds.has(r.id)
        );

        if (prev.subMode === 'operational') {
          rules4 = compileOperationalDiagramTo4Tuples(
            prev.nodes,
            newEdges,
            prev.alphabet,
            prev.subMachines
          );
        }

        return {
          ...prev,
          edges: newEdges,
          rules5,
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
          ...(previous?.data ?? { mode: project.mode, subMode: project.subMode, rules: [] }),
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
          ...(current.data ?? { mode: project.mode, rules: [] }),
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

      const check = resolvePorts(
        project.nodes,
        project.edges.map((e) => (e.id === edgeId ? replacement : e))
      );
      if (check.conflicts.has(connection.source) || check.conflicts.has(connection.target)) {
        set({ portError: 'Невозможно совместить вход и выход в одной точке.' });
        return;
      }

      get().pushEditorSnapshot();
      set({ portError: null });

      get().updateActiveProject((prev) => {
        const oldEdge = prev.edges.find((edge) => edge.id === edgeId);
        if (!oldEdge) return prev;

        const edges = prev.edges.map((edge) => (edge.id === edgeId ? replacement : edge));
        const rules5 = prev.rules5.map((rule) =>
          rule.fromState === oldEdge.source && rule.toState === oldEdge.target
            ? { ...rule, fromState: connection.source!, toState: connection.target! }
            : rule
        );
        let rules4 = prev.rules4.map((rule) =>
          rule.fromState === oldEdge.source && rule.toState === oldEdge.target
            ? { ...rule, fromState: connection.source!, toState: connection.target! }
            : rule
        );

        if (prev.subMode === 'operational') {
          rules4 = compileOperationalDiagramTo4Tuples(
            prev.nodes,
            edges,
            prev.alphabet,
            prev.subMachines
          );
        }

        return { ...prev, edges, rules5, rules4 };
      });
    },

    addStateNode: (type: StateNodeType, label?: string, position?: { x: number; y: number }) => {
      get().pushEditorSnapshot();
      const project = get().getActiveProject();
      let idx = project.nodes.length;
      let newId = type === 'halt' ? 'q_halt' : `q${idx}`;
      const existingIds = new Set(project.nodes.map((n) => n.id));
      while (existingIds.has(newId)) {
        idx++;
        newId = type === 'halt' ? `q_halt_${idx}` : `q${idx}`;
      }

      const pos = position ?? computeNonOverlappingPosition(project.nodes);
      const newNode: TuringNode = {
        id: newId,
        type: 'stateNode',
        position: pos,
        data: {
          label: label || newId,
          stateType: type,
        },
      };

      get().updateActiveProject((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
      }));
    },

    addOperationNode: (
      opType: OperationalNodeType,
      label?: string,
      symbolToWrite?: string,
      position?: { x: number; y: number }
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
        },
      };

      get().updateActiveProject((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
      }));
    },

    insertVTMCode: (code, preview, target) => {
      const project = get().getActiveProject();
      if (project.subMode !== 'operational') {
        return false;
      }

      const { ops, errors } = resolveVTMCode(code, project.alphabet, project.subMachines, preview);

      if (errors.length > 0 || ops.length === 0) {
        return false;
      }

      const existingNodes = project.nodes;
      const anchor = target && 'nodeId' in target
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
        fragment.edges.push(beforeAnchor
          ? createVTMCodeTransition(lastNode.id, anchor.id)
          : createVTMCodeTransition(anchor.id, firstNode.id));
      } else if (target && 'position' in target) {
        shiftX = target.position.x - firstNode.position.x;
        shiftY = target.position.y - firstNode.position.y;
      }

      if (target) {
        shiftX = clearCodeInsertionSpace(fragment.nodes, existingNodes, shiftX, shiftY, beforeAnchor);
      }

      const insertedNodes = fragment.nodes.map((node) => ({
        ...node,
        position: { x: node.position.x + shiftX, y: node.position.y + shiftY },
      }));

      const nodes = [...existingNodes, ...insertedNodes];
      const edges = [...project.edges, ...fragment.edges];
      const rules4 = compileOperationalDiagramTo4Tuples(
        nodes,
        edges,
        project.alphabet,
        project.subMachines
      );

      pendingPasteDrag = null;
      const snapshot = captureEditorSnapshot(project);
      set((state) => ({
        projects: state.projects.map((item) => item.id === project.id
          ? { ...item, nodes, edges, rules4, updatedAt: Date.now() }
          : item),
        editorUndoStack: [...state.editorUndoStack.slice(-(MAX_EDITOR_HISTORY - 1)), snapshot],
        editorRedoStack: [],
        selectedNodeId: insertedNodes[0]?.id ?? null,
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
        source.mode !== '4-tuple' ||
        source.subMode !== 'operational' ||
        getProjectFunctionCodeError(parent, functionCode) ||
        source.nodes.length === 0
      ) {
        return false;
      }

      get().pushEditorSnapshot();

      const functionId = `function_${source.id}_${Date.now().toString(36)}`;
      const dependencyIds = new Map(source.subMachines.map((machine, index) => [
        machine.id, `${functionId}_dependency_${index}`,
      ]));
      const copyNode = (node: TuringNode): TuringNode => {
        const data = { ...node.data };
        if (typeof data.subMachineId === 'string' && dependencyIds.has(data.subMachineId)) {
          data.subMachineId = dependencyIds.get(data.subMachineId);
        }
        return { ...node, position: { ...node.position }, data };
      };
      const dependencies = source.subMachines.map((machine) => ({
        ...machine,
        id: dependencyIds.get(machine.id)!,
        code: undefined,
        nodes: machine.nodes.map(copyNode),
        edges: machine.edges.map((edge) => ({
          ...edge,
          data: edge.data ? { ...edge.data, rules: edge.data.rules.map((rule) => ({ ...rule })) } : edge.data,
        })),
      }));
      const sourceNodes = source.nodes.map((node) => ({
        ...copyNode(node),
      }));
      const sourceEdges: TuringEdge[] = source.edges.map((edge) => ({
        ...edge,
        data: {
          ...edge.data,
          mode: edge.data?.mode ?? source.mode,
          subMode: edge.data?.subMode ?? source.subMode,
          rules: [...(edge.data?.rules ?? [])],
        },
      }));
      let startNodeId = sourceNodes.find(
        (node) => (node.data as OperationNodeData).opType === 'START'
      )?.id;
      let finishNodeId = sourceNodes.find(
        (node) => (node.data as OperationNodeData).opType === 'FINISH'
      )?.id;

      if (!startNodeId) {
        startNodeId = `${functionId}_start`;
        sourceNodes.unshift({
          id: startNodeId,
          type: 'operationNode',
          position: { x: 0, y: 0 },
          data: { label: 'START', opType: 'START' },
        });
        const firstNode = source.nodes[0];
        sourceEdges.push({
          id: `${functionId}_entry`,
          source: startNodeId,
          target: firstNode.id,
          sourceHandle: 'right',
          targetHandle: 'left',
          type: 'customTransition',
          data: {
            mode: '4-tuple',
            subMode: 'operational',
            rules: [{ id: `${functionId}_entry_rule`, readSymbol: '*', isWildcard: true }],
          },
        });
      }

      if (!finishNodeId) {
        finishNodeId = `${functionId}_finish`;
        sourceNodes.push({
          id: finishNodeId,
          type: 'operationNode',
          position: { x: 900, y: 0 },
          data: { label: 'FINISH', opType: 'FINISH' },
        });
        const nodesWithOutgoing = new Set(sourceEdges.map((edge) => edge.source));
        const terminalNodes = source.nodes.filter(
          (node) =>
            (node.data as OperationNodeData).opType !== 'FINISH' &&
            !nodesWithOutgoing.has(node.id)
        );
        for (const node of terminalNodes) {
          sourceEdges.push({
            id: `${functionId}_exit_${node.id}`,
            source: node.id,
            target: finishNodeId,
            sourceHandle: 'right',
            targetHandle: 'left',
            type: 'customTransition',
            data: {
              mode: '4-tuple',
              subMode: 'operational',
              rules: [{ id: `${functionId}_exit_rule_${node.id}`, readSymbol: '*', isWildcard: true }],
            },
          });
        }
      }

      const sourceMachine: SubMachine = {
        id: functionId,
        name: source.name,
        code: functionCode,
        description: source.description,
        nodes: sourceNodes,
        edges: sourceEdges,
        rules4: compileOperationalDiagramTo4Tuples(
          sourceNodes,
          sourceEdges,
          source.alphabet,
          dependencies
        ),
      };

      let suffix = parent.nodes.length;
      let nodeId = `op_function_${functionCode}_${suffix}`;
      const existingIds = new Set(parent.nodes.map((node) => node.id));
      while (existingIds.has(nodeId)) nodeId = `op_function_${functionCode}_${++suffix}`;

      const functionNode: TuringNode = {
        id: nodeId,
        type: 'operationNode',
        position: position ?? computeNonOverlappingPosition(parent.nodes),
        data: {
          label: functionCode,
          opType: 'COMPLEX_MACHINE',
          subMachineId: functionId,
          subMachineName: source.name,
          description: `Функция ${functionCode}: ${source.name}`,
        },
      };

      get().updateActiveProject((prev) => ({
        ...prev,
        subMachines: [...prev.subMachines, sourceMachine, ...dependencies],
        nodes: insertNode ? [...prev.nodes, functionNode] : prev.nodes,
      }));
      if (insertNode) set({ selectedNodeId: nodeId, selectedEdgeId: null });
      return true;
    },

    updateNodeData: (id: string, data: Record<string, unknown>) => {
      const now = Date.now();
      if (!lastNodeEditMeta || lastNodeEditMeta.id !== id || now - lastNodeEditMeta.at > 800) {
        get().pushEditorSnapshot();
      }
      lastNodeEditMeta = { id, at: now };

      get().updateActiveProject((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === id ? { ...n, data: { ...n.data, ...data } } : n
        ),
      }));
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
                  mode: e.data?.mode ?? prev.mode,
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
      const removedEdges = project.edges.filter((edge) =>
        edgeIds.includes(edge.id) || removedNodes.has(edge.source) || removedNodes.has(edge.target)
      );
      if (!project.nodes.some((node) => removedNodes.has(node.id)) && removedEdges.length === 0) return;
      get().pushEditorSnapshot();
      const removedEdgeIds = new Set(removedEdges.map((edge) => edge.id));
      const removedRuleIds = new Set(removedEdges.flatMap((edge) => (edge.data?.rules ?? []).map((rule) => rule.id)));
      const removedPairs = new Set(removedEdges.map((edge) => `${edge.source}->${edge.target}`));
      get().updateActiveProject((prev) => {
        const nodes = prev.nodes.filter((node) => !removedNodes.has(node.id));
        const edges = prev.edges.filter((edge) => !removedEdgeIds.has(edge.id));
        const keepRule = (rule: { id: string; fromState: string; toState: string }) =>
          !removedNodes.has(rule.fromState) && !removedNodes.has(rule.toState) &&
          !removedRuleIds.has(rule.id) && !removedPairs.has(`${rule.fromState}->${rule.toState}`);
        return {
          ...prev,
          nodes,
          edges,
          rules5: prev.rules5.filter(keepRule),
          rules4: prev.subMode === 'operational'
            ? compileOperationalDiagramTo4Tuples(nodes, edges, prev.alphabet, prev.subMachines)
            : prev.rules4.filter(keepRule),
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
      if (!project.nodes.length && !project.edges.length && !project.rules4.length && !project.rules5.length) return;
      get().pushEditorSnapshot();
      get().updateActiveProject((prev) => ({ ...prev, nodes: [], edges: [], rules4: [], rules5: [] }));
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
        const rules5 = prev.rules5.filter((r) => r.fromState !== id && r.toState !== id);
        let rules4 = prev.rules4.filter((r) => r.fromState !== id && r.toState !== id);
        if (prev.subMode === 'operational') {
          rules4 = compileOperationalDiagramTo4Tuples(
            newNodes,
            newEdges,
            prev.alphabet,
            prev.subMachines
          );
        }
        return {
          ...prev,
          nodes: newNodes,
          edges: newEdges,
          rules5,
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
            mode: edge.data?.mode ?? prev.mode,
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
