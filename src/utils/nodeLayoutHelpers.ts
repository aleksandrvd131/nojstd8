import { FourTupleRule, TuringNode, OperationNodeData, StateNodeData } from '../types/turing';

export function computeNonOverlappingPosition(existingNodes: TuringNode[]): { x: number; y: number } {
  if (existingNodes.length === 0) return { x: 120, y: 150 };

  const lastNode = existingNodes[existingNodes.length - 1];
  const maxX = Math.max(...existingNodes.map((n) => n.position.x));
  const minX = Math.min(...existingNodes.map((n) => n.position.x));

  let candidateX = lastNode ? lastNode.position.x + 200 : maxX + 200;
  let candidateY = lastNode ? lastNode.position.y : 150;

  if (candidateX > 850) {
    candidateX = Math.max(100, minX);
    const maxY = Math.max(...existingNodes.map((n) => n.position.y));
    candidateY = maxY + 140;
  }

  const isColliding = (x: number, y: number) =>
    existingNodes.some((n) => Math.abs(n.position.x - x) < 170 && Math.abs(n.position.y - y) < 90);

  let attempts = 0;
  while (isColliding(candidateX, candidateY) && attempts < 50) {
    candidateX += 190;
    if (candidateX > 900) {
      candidateX = Math.max(100, minX);
      candidateY += 130;
    }
    attempts++;
  }

  return { x: Math.round(candidateX), y: Math.round(candidateY) };
}

export function convertOperationNodesToStateNodes(
  nodes: TuringNode[],
  compiledRules: FourTupleRule[] = [],
): TuringNode[] {
  const stateNodes = nodes.map((n) => {
    if (n.type === 'operationNode') {
      const opData = n.data as OperationNodeData;
      const isInitial = opData.opType === 'START';
      const isHalt = opData.opType === 'FINISH';
      return {
        id: n.id,
        type: 'stateNode' as const,
        position: { ...n.position },
        data: {
          label: opData.label || n.id,
          stateType: isInitial ? 'initial' : isHalt ? 'halt' : 'normal',
          description: opData.description,
        } satisfies StateNodeData,
      };
    }
    return n;
  });

  const existingIds = new Set(stateNodes.map((node) => node.id));
  const compiledIds = new Set(compiledRules.flatMap((rule) => [rule.fromState, rule.toState]));
  for (const id of compiledIds) {
    if (existingIds.has(id)) continue;
    stateNodes.push({
      id,
      type: 'stateNode',
      position: computeNonOverlappingPosition(stateNodes),
      data: { label: id, stateType: 'normal' },
    });
  }
  return stateNodes;
}
