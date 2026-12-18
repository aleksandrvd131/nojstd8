import {
  FourTupleRule,
  TuringNode,
  TuringEdge,
  OperationNodeData,
  AlphabetConfig,
  OperationalNodeType,
  ParsedCodeOp,
  SubMachine,
  MAX_OPERATION_REPEAT,
  operationRepeatCount,
  EdgeRuleItem,
} from '../types/turing';

export function isWildcardRule(r: {
  isWildcard?: boolean;
  isComplement?: boolean;
  readSymbol: string;
}): boolean {
  return (
    r.isWildcard === true || (r.isWildcard === undefined && !r.isComplement && r.readSymbol === '*')
  );
}

export function formatRuleCondition(rule: EdgeRuleItem): string {
  if (isWildcardRule(rule)) return '*';
  return rule.isComplement ? `¬${rule.readSymbol}` : rule.readSymbol;
}

export function findMatchingOperationalEdge(
  outgoing: TuringEdge[],
  sym: string
): TuringEdge | undefined {
  return findMatchingOperationalRule(outgoing, sym)?.edge;
}

export function findMatchingOperationalRule(
  outgoing: TuringEdge[],
  symbol: string
): { edge: TuringEdge; rule: EdgeRuleItem } | undefined {
  let complement;
  let wildcard;
  for (const edge of outgoing) {
    const rules = edge.data?.rules ?? [];
    const wildcardRule = rules.find(isWildcardRule);
    if (wildcardRule) {
      wildcard ??= { edge, rule: wildcardRule };
      continue;
    }

    const exactRule = rules.find((rule) => !rule.isComplement && rule.readSymbol === symbol);
    if (exactRule) return { edge, rule: exactRule };
    if (!complement) {
      const rule = rules.find((rule) => rule.isComplement && rule.readSymbol !== symbol);
      if (rule) complement = { edge, rule };
    }
  }
  return complement ?? wildcard;
}

/**
 * Compiles an Operational Diagram (VTM style) into canonical 4-tuple rules,
 * including inline expansion of COMPLEX_MACHINE sub-machine calls.
 */
export function compileOperationalDiagramTo4Tuples(
  nodes: TuringNode[],
  edges: TuringEdge[],
  alphabet: AlphabetConfig,
  subMachines: SubMachine[] = [],
  reportUnsupportedCall?: (node: TuringNode, reason: 'recursive' | 'missing-start') => void
): FourTupleRule[] {
  const rules4: FourTupleRule[] = [];
  appendOperationalRules(
    rules4,
    nodes,
    edges,
    alphabet,
    subMachines,
    '',
    new Set(),
    undefined,
    reportUnsupportedCall
  );
  return rules4;
}

function appendOperationalRules(
  rules4: FourTupleRule[],
  nodes: TuringNode[],
  edges: TuringEdge[],
  alphabet: AlphabetConfig,
  subMachines: SubMachine[],
  statePrefix: string,
  visitedSubMachineIds: Set<string>,
  returnTargetBySym: Map<string, string> | undefined,
  reportUnsupportedCall?: (node: TuringNode, reason: 'recursive' | 'missing-start') => void
) {
  // Expand repetitions only for compilation, never in the visual diagram.
  const expandedNodes: TuringNode[] = [];
  const expandedEdges: TuringEdge[] = [];
  const usedIds = new Set(nodes.map((node) => node.id));
  const lastIds = new Map<string, string>();
  const allocLocalId = (base: string) => {
    let id = base;
    while (usedIds.has(id)) id += '_';
    usedIds.add(id);
    return id;
  };

  for (const node of nodes) {
    const data = node.data as Partial<OperationNodeData>;
    const count =
      data.opType === 'START' || data.opType === 'FINISH'
        ? 1
        : operationRepeatCount(data.repeatCount);
    expandedNodes.push(node);
    let last = node.id;
    for (let i = 1; i < count; i++) {
      const id = allocLocalId(`${node.id}__repeat_${i}`);
      expandedNodes.push({ ...node, id, data: { ...node.data, repeatCount: 1 } });
      expandedEdges.push({
        id: `repeat_${last}_${id}`,
        source: last,
        target: id,
        data: {
          rules: [{ id: `repeat_rule_${last}_${id}`, readSymbol: '*', isWildcard: true }],
        },
      });
      last = id;
    }
    if (last !== node.id) lastIds.set(node.id, last);
  }
  if (expandedEdges.length) {
    nodes = expandedNodes;
    for (const edge of edges) {
      const source = lastIds.get(edge.source);
      expandedEdges.push(source === undefined ? edge : { ...edge, source });
    }
    edges = expandedEdges;
  }

  const allSymbols = [...alphabet.symbols, alphabet.blankSymbol];
  const prefixId = (id: string) => `${statePrefix}${id}`;
  const outgoingBySource = new Map<string, TuringEdge[]>();
  for (const edge of edges) {
    let list = outgoingBySource.get(edge.source);
    if (!list) {
      list = [];
      outgoingBySource.set(edge.source, list);
    }
    list.push(edge);
  }

  for (const node of nodes) {
    const data = node.data as Partial<OperationNodeData>;
    if (!data.opType) continue;

    const fromId = prefixId(node.id);
    const outgoing = outgoingBySource.get(node.id) ?? [];

    if (data.opType === 'FINISH') {
      if (returnTargetBySym) {
        for (const sym of allSymbols) {
          const returnTarget = returnTargetBySym.get(sym);
          if (returnTarget) {
            rules4.push({
              id: `op_${fromId}_ret_${sym}`,
              fromState: fromId,
              readSymbol: sym,
              command: 'N',
              toState: returnTarget,
            });
          }
        }
      }
      continue;
    }

    // Inline expansion for COMPLEX_MACHINE calls
    if (data.opType === 'COMPLEX_MACHINE') {
      const subMachine = subMachines.find((sm) => sm.id === data.subMachineId);
      if (subMachine && visitedSubMachineIds.has(subMachine.id)) {
        reportUnsupportedCall?.(node, 'recursive');
        continue;
      }
      if (subMachine) {
        const subStart = subMachine.nodes.find((n) => n.data.opType === 'START');
        if (subStart) {
          const nestedPrefix = `${fromId}__${subMachine.id}__`;
          const entryStateId = `${nestedPrefix}${subStart.id}`;

          for (const sym of allSymbols) {
            rules4.push({
              id: `op_${fromId}_call_${sym}`,
              fromState: fromId,
              readSymbol: sym,
              command: 'N',
              toState: entryStateId,
            });
          }

          const callerReturnMap = new Map<string, string>();
          for (const sym of allSymbols) {
            const matchingEdge = findMatchingOperationalEdge(outgoing, sym);
            if (matchingEdge) {
              callerReturnMap.set(sym, prefixId(matchingEdge.target));
            }
          }

          const nextVisited = new Set(visitedSubMachineIds);
          nextVisited.add(subMachine.id);
          appendOperationalRules(
            rules4,
            subMachine.nodes,
            subMachine.edges,
            alphabet,
            subMachines,
            nestedPrefix,
            nextVisited,
            callerReturnMap,
            reportUnsupportedCall
          );
          continue;
        }
      }
      reportUnsupportedCall?.(node, 'missing-start');
      continue;
    }

    if (data.opType === 'START') {
      for (const sym of allSymbols) {
        const matchingEdge = findMatchingOperationalEdge(outgoing, sym);
        if (matchingEdge) {
          rules4.push({
            id: `op_${fromId}_${sym}`,
            fromState: fromId,
            readSymbol: sym,
            command: 'N',
            toState: prefixId(matchingEdge.target),
          });
        }
      }
      continue;
    }

    if (data.opType === 'SEARCH_L' || data.opType === 'SEARCH_R') {
      const moveCmd = data.opType === 'SEARCH_L' ? 'L' : 'R';
      const blank = alphabet.blankSymbol;
      const scanState = prefixId(allocLocalId(`${node.id}__scan`));

      for (const sym of allSymbols) {
        rules4.push({
          id: `op_${fromId}_enter_${sym}`,
          fromState: fromId,
          readSymbol: sym,
          command: moveCmd,
          toState: scanState,
        });
        if (sym === blank) continue;
        rules4.push({
          id: `op_${scanState}_loop_${sym}`,
          fromState: scanState,
          readSymbol: sym,
          command: moveCmd,
          toState: scanState,
        });
      }

      const matchingEdge = findMatchingOperationalEdge(outgoing, blank);
      if (matchingEdge) {
        rules4.push({
          id: `op_${scanState}_exit_${blank}`,
          fromState: scanState,
          readSymbol: blank,
          command: 'N',
          toState: prefixId(matchingEdge.target),
        });
      }
      continue;
    }

    if (data.opType === 'WRITE_SYM') {
      const written = data.symbolToWrite || alphabet.blankSymbol;
      const matchingEdge = findMatchingOperationalEdge(outgoing, written);
      const targetState = matchingEdge
        ? prefixId(matchingEdge.target)
        : prefixId(allocLocalId(`${node.id}__post`));

      for (const sym of allSymbols) {
        rules4.push({
          id: `op_${fromId}_${sym}`,
          fromState: fromId,
          readSymbol: sym,
          command: written,
          toState: targetState,
        });
      }
      continue;
    }

    if (data.opType === 'SHIFT_L' || data.opType === 'SHIFT_R') {
      const moveCmd = data.opType === 'SHIFT_L' ? 'L' : 'R';
      const targetBySym = new Map<string, string>();
      for (const sym of allSymbols) {
        const matchingEdge = findMatchingOperationalEdge(outgoing, sym);
        if (matchingEdge) {
          targetBySym.set(sym, prefixId(matchingEdge.target));
        }
      }

      const distinctTargets = new Set(targetBySym.values());
      const uniformTarget =
        targetBySym.size === allSymbols.length && distinctTargets.size === 1
          ? distinctTargets.values().next().value!
          : null;

      if (uniformTarget) {
        for (const sym of allSymbols) {
          rules4.push({
            id: `op_${fromId}_${sym}`,
            fromState: fromId,
            readSymbol: sym,
            command: moveCmd,
            toState: uniformTarget,
          });
        }
      } else {
        // Conditional or partial post-shift branching needs an intermediate state so
        // the branch reads the symbol at the destination cell, matching VTM simulation.
        const postState = prefixId(allocLocalId(`${node.id}__post`));
        for (const sym of allSymbols) {
          rules4.push({
            id: `op_${fromId}_shift_${sym}`,
            fromState: fromId,
            readSymbol: sym,
            command: moveCmd,
            toState: postState,
          });
        }
        for (const [sym, target] of targetBySym.entries()) {
          rules4.push({
            id: `op_${postState}_branch_${sym}`,
            fromState: postState,
            readSymbol: sym,
            command: 'N',
            toState: target,
          });
        }
      }
      continue;
    }

    for (const sym of allSymbols) {
      const matchingEdge = findMatchingOperationalEdge(outgoing, sym);
      if (matchingEdge) {
        rules4.push({
          id: `op_${fromId}_${sym}`,
          fromState: fromId,
          readSymbol: sym,
          command: 'N',
          toState: prefixId(matchingEdge.target),
        });
      }
    }
  }
}

/** Find DFS back-edges so auto-layout can route cycles without distorting the forward flow. */
export function findFeedbackEdgeIds(nodes: TuringNode[], edges: TuringEdge[]): Set<string> {
  const outgoing = new Map<string, TuringEdge[]>();
  const incomingCount = new Map(nodes.map((node) => [node.id, 0]));
  for (const edge of edges) {
    const adjacent = outgoing.get(edge.source);
    if (adjacent) adjacent.push(edge);
    else outgoing.set(edge.source, [edge]);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
  }

  const state = new Map<string, 0 | 1 | 2>();
  const feedback = new Set<string>();
  const starts = nodes.filter((node) => node.data.opType === 'START');
  const roots = nodes.filter((node) => (incomingCount.get(node.id) ?? 0) === 0);
  for (const node of [...starts, ...roots, ...nodes]) {
    if (state.has(node.id)) continue;
    state.set(node.id, 1);
    const stack = [{ id: node.id, nextEdge: 0 }];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const edge = outgoing.get(frame.id)?.[frame.nextEdge++];
      if (!edge) {
        state.set(frame.id, 2);
        stack.pop();
      } else if (state.get(edge.target) === 1) {
        feedback.add(edge.id);
      } else if (!state.has(edge.target)) {
        state.set(edge.target, 1);
        stack.push({ id: edge.target, nextEdge: 0 });
      }
    }
  }
  return feedback;
}

export interface ParseVTMCodeResult {
  ops: ParsedCodeOp[];
  errors: string[];
}

export interface VTMCodePreview extends ParseVTMCodeResult {
  code: string;
  alphabet: AlphabetConfig;
  functions: SubMachine[];
}

export function prepareVTMCode(
  code: string,
  alphabet: AlphabetConfig,
  functions: SubMachine[]
): VTMCodePreview {
  return { code, alphabet, functions, ...parseVTMCodeDetailed(code, alphabet, functions) };
}

export function resolveVTMCode(
  code: string,
  alphabet: AlphabetConfig,
  functions?: SubMachine[],
  preview?: VTMCodePreview
): ParseVTMCodeResult {
  return preview &&
    preview.code === code &&
    preview.alphabet === alphabet &&
    preview.functions === functions
    ? preview
    : parseVTMCodeDetailed(code, alphabet, functions);
}

export function getVTMCodeOpLabel(op: ParsedCodeOp): string {
  if (op.opType === 'COMPLEX_MACHINE') {
    return op.functionCode || op.subMachineName || 'K';
  }
  switch (op.opType) {
    case 'SHIFT_R':
      return 'r';
    case 'SHIFT_L':
      return 'l';
    case 'SEARCH_R':
      return 'R';
    case 'SEARCH_L':
      return 'L';
    case 'WRITE_SYM':
      return `[${op.symbolToWrite ?? '?'}]`;
    default:
      return op.opType;
  }
}

export function parseVTMCodeDetailed(
  code: string,
  alphabet: AlphabetConfig,
  functions: SubMachine[] = []
): ParseVTMCodeResult {
  const ops: ParsedCodeOp[] = [];
  const errors: string[] = [];
  const symbols = new Set([...alphabet.symbols, alphabet.blankSymbol]);

  const tokens = code.trim().split(/\s+/).filter(Boolean);

  for (const token of tokens) {
    const repeatMatch = token.match(/^(.*)\^(\d+)$/);
    const base = repeatMatch ? repeatMatch[1] : token;
    const count = repeatMatch ? Number(repeatMatch[2]) : 1;

    if (!base) {
      errors.push(`Некорректный токен: "${token}"`);
      continue;
    }

    if (!Number.isSafeInteger(count) || count < 1 || count > MAX_OPERATION_REPEAT) {
      errors.push(`Некорректное число повторений в "${token}" (нужно 1–${MAX_OPERATION_REPEAT})`);
      continue;
    }

    const functionDefinition = functions.find((candidate) => candidate.code === base);
    if (functionDefinition) {
      ops.push({
        opType: 'COMPLEX_MACHINE',
        subMachineId: functionDefinition.id,
        subMachineName: functionDefinition.name,
        functionCode: functionDefinition.code,
        repeatCount: count,
      });
      continue;
    }

    let opType: OperationalNodeType | null = null;
    switch (base) {
      case 'r':
        opType = 'SHIFT_R';
        break;
      case 'l':
        opType = 'SHIFT_L';
        break;
      case 'R':
        opType = 'SEARCH_R';
        break;
      case 'L':
        opType = 'SEARCH_L';
        break;
      default:
        break;
    }

    if (opType) {
      ops.push({ opType, repeatCount: count });
      continue;
    }

    if (symbols.has(base)) {
      ops.push({ opType: 'WRITE_SYM', symbolToWrite: base, repeatCount: count });
      continue;
    }

    errors.push(
      `Неизвестная операция или символ: "${token}". ` +
        `Доступные символы: ${[...symbols].join(', ')}`
    );
  }

  return { ops, errors };
}

export function createVTMCodeTransition(source: string, target: string): TuringEdge {
  return {
    id: `e_${source}_${target}`,
    source,
    target,
    type: 'customTransition',
    data: {
      sourcePortMode: 'auto',
      targetPortMode: 'auto',
      rules: [{ id: `r_${source}_${target}`, readSymbol: '*', isWildcard: true }],
    },
  };
}

export function buildVTMCodeFragment(
  parsedOps: ParsedCodeOp[],
  prefix = 'vtm'
): { nodes: TuringNode[]; edges: TuringEdge[] } {
  const nodes: TuringNode[] = [];
  const edges: TuringEdge[] = [];
  const wrapRows = parsedOps.length > 16;
  const columns = wrapRows
    ? Math.max(4, Math.ceil(Math.sqrt(parsedOps.length * 1.5)))
    : parsedOps.length || 1;
  const xStep = wrapRows ? 250 : 240;
  const yStep = 180;

  parsedOps.forEach((op, index) => {
    const nodeId = `${prefix}_op_${index}`;
    const row = Math.floor(index / columns);
    const column = index % columns;
    const col = row % 2 === 0 ? column : columns - 1 - column;

    nodes.push({
      id: nodeId,
      type: 'operationNode',
      position: { x: 100 + col * xStep, y: 150 + row * yStep },
      data: {
        label: getVTMCodeOpLabel(op),
        opType: op.opType,
        symbolToWrite: op.symbolToWrite,
        subMachineId: op.subMachineId,
        subMachineName: op.subMachineName,
        repeatCount: operationRepeatCount(op.repeatCount),
      },
    });

    if (index > 0) {
      const previousId = `${prefix}_op_${index - 1}`;
      edges.push({
        ...createVTMCodeTransition(previousId, nodeId),
        ...(wrapRows ? {} : { sourceHandle: 'right', targetHandle: 'left' }),
      });
    }
  });

  return { nodes, edges };
}

export function compileVTMCodeToNodesAndEdges(
  parsedOps: ParsedCodeOp[],
  alphabet: AlphabetConfig,
  options: { idPrefix?: string; functions?: SubMachine[] } = {}
): { nodes: TuringNode[]; edges: TuringEdge[]; rules4: FourTupleRule[] } {
  const { nodes, edges } = buildVTMCodeFragment(parsedOps, options.idPrefix);
  return {
    nodes,
    edges,
    rules4: compileOperationalDiagramTo4Tuples(nodes, edges, alphabet, options.functions),
  };
}

export function compileVTMCode(
  code: string,
  alphabet: AlphabetConfig,
  options: {
    name?: string;
    idPrefix?: string;
    functions?: SubMachine[];
    preview?: VTMCodePreview;
  } = {}
) {
  const { ops, errors } = resolveVTMCode(code, alphabet, options.functions, options.preview);
  const { nodes, edges, rules4 } = compileVTMCodeToNodesAndEdges(ops, alphabet, {
    idPrefix: options.idPrefix,
    functions: options.functions,
  });

  const normalizedCode = code.replace(/\s+/g, ' ').trim();
  const shortCode = normalizedCode.length > 60 ? `${normalizedCode.slice(0, 57)}…` : normalizedCode;
  const projectName = options.name?.trim() || `Код: ${shortCode}`;

  return {
    nodes,
    edges,
    rules4,
    parsedOps: ops,
    errors,
    projectName,
  };
}
