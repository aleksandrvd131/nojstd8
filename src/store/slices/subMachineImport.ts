import { ProjectSession, SubMachine, TuringEdge, TuringNode } from '../../types/turing';
import { compileOperationalDiagramTo4Tuples } from '../../engine/transpiler';
import { computeNonOverlappingPosition } from '../../utils/nodeLayoutHelpers';

export function getImportedSubMachineSource(
  machine: SubMachine,
  projects: ProjectSession[]
): ProjectSession | undefined {
  if (machine.sourceProjectId) {
    return projects.find((project) => project.id === machine.sourceProjectId);
  }
  // Older imported function IDs already encode their source project and import
  // timestamp: function_<project id>_<base36 timestamp>.
  return projects.find((project) => machine.id.startsWith(`function_${project.id}_`));
}

export function getImportedSubMachineSourceVersion(machine: SubMachine): number | undefined {
  if (machine.sourceUpdatedAt !== undefined) return machine.sourceUpdatedAt;
  if (!machine.code || !machine.id.startsWith('function_')) return undefined;
  const timestamp = machine.id.slice(machine.id.lastIndexOf('_') + 1);
  if (!/^[0-9a-z]+$/i.test(timestamp)) return undefined;
  const parsed = Number.parseInt(timestamp, 36);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function getOutdatedImportedSubMachines(
  project: ProjectSession,
  projects: ProjectSession[]
) {
  return project.subMachines.flatMap((machine) => {
    const source = getImportedSubMachineSource(machine, projects);
    const previousVersion = getImportedSubMachineSourceVersion(machine);
    return source && previousVersion !== undefined && source.updatedAt > previousVersion
      ? [{ machine, source, previousVersion }]
      : [];
  });
}

export function buildSubMachineImport(
  parent: ProjectSession,
  source: ProjectSession,
  functionCode: string,
  position?: { x: number; y: number },
  functionIdOverride?: string
): {
  sourceMachine: SubMachine;
  dependencies: SubMachine[];
  functionNode: TuringNode;
} {
  const functionId = functionIdOverride ?? `function_${source.id}_${Date.now().toString(36)}`;
  const sourceById = new Map(source.subMachines.map((machine) => [machine.id, machine]));
  const reachable = new Set<string>();
  const queue = source.nodes
    .map((node) => node.data.subMachineId)
    .filter((id): id is string => typeof id === 'string');
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (reachable.has(id)) continue;
    const dep = sourceById.get(id);
    if (!dep) continue;
    reachable.add(id);
    for (const node of dep.nodes) {
      if (typeof node.data.subMachineId === 'string') queue.push(node.data.subMachineId);
    }
  }
  const usedSubMachines = source.subMachines.filter((machine) => reachable.has(machine.id));
  const dependencyIds = new Map(
    usedSubMachines.map((machine, index) => [machine.id, `${functionId}_dependency_${index}`])
  );

  const copyNode = (node: TuringNode): TuringNode => {
    const data = { ...node.data };
    if (typeof data.subMachineId === 'string' && dependencyIds.has(data.subMachineId)) {
      data.subMachineId = dependencyIds.get(data.subMachineId);
    }
    return { ...node, position: { ...node.position }, data };
  };

  const dependencies: SubMachine[] = usedSubMachines.map((machine) => ({
    ...machine,
    id: dependencyIds.get(machine.id)!,
    code: undefined,
    nodes: machine.nodes.map(copyNode),
    edges: machine.edges.map((edge) => ({
      ...edge,
      data: edge.data
        ? { ...edge.data, rules: edge.data.rules.map((rule) => ({ ...rule })) }
        : edge.data,
    })),
  }));

  const sourceNodes = source.nodes.map(copyNode);
  const sourceEdges: TuringEdge[] = source.edges.map((edge) => ({
    ...edge,
    data: {
      ...edge.data,
      mode: '4-tuple',
      subMode: 'operational',
      rules: [...(edge.data?.rules ?? [])],
    },
  }));

  let startNodeId = sourceNodes.find((node) => node.data.opType === 'START')?.id;
  let finishNodeId = sourceNodes.find((node) => node.data.opType === 'FINISH')?.id;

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
      (node) => node.data.opType !== 'FINISH' && !nodesWithOutgoing.has(node.id)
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
    sourceProjectId: source.id,
    sourceUpdatedAt: source.updatedAt,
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

  return { sourceMachine, dependencies, functionNode };
}
