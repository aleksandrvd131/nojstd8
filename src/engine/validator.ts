import { ProjectSession, ValidationIssue, TuringEdge } from '../types/turing';
import { tokenizeTapeInput } from './simulator';
import { isWildcardRule } from './transpiler';

const RESERVED_SYMBOLS = new Set(['L', 'R', 'N', '<', '>', '.']);

// Position, selection and measured dimensions do not affect diagnostics.
// Share the result between consumers without rerunning validation on a drag.
let cachedSession: ProjectSession | undefined;
let cachedIssues: ValidationIssue[] = [];
export function validateMachineCached(session: ProjectSession): ValidationIssue[] {
  const old = cachedSession;
  if (old === session) return cachedIssues;
  const sameNodes =
    old &&
    old.nodes.length === session.nodes.length &&
    old.nodes.every(
      (node, i) => node.id === session.nodes[i].id && node.data === session.nodes[i].data
    );
  const sameEdges =
    old &&
    old.edges.length === session.edges.length &&
    old.edges.every(
      (edge, i) =>
        edge.id === session.edges[i].id &&
        edge.source === session.edges[i].source &&
        edge.target === session.edges[i].target &&
        edge.data === session.edges[i].data
    );
  if (
    old &&
    old.id === session.id &&
    old.alphabet === session.alphabet &&
    old.subMachines === session.subMachines &&
    old.initialTape === session.initialTape &&
    old.testCases === session.testCases &&
    sameNodes &&
    sameEdges
  ) {
    return cachedIssues;
  }
  cachedSession = session;
  cachedIssues = validateMachine(session);
  return cachedIssues;
}

export function validateMachine(session: ProjectSession): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { nodes, edges, alphabet, subMachines } = session;
  const outgoingBySource = new Map<string, TuringEdge[]>();
  const incomingTargets = new Set<string>();
  for (const edge of edges) {
    let list = outgoingBySource.get(edge.source);
    if (!list) {
      list = [];
      outgoingBySource.set(edge.source, list);
    }
    list.push(edge);
    incomingTargets.add(edge.target);
  }

  // 1. Alphabet Validation
  const seenSymbols = new Set<string>();
  for (const sym of alphabet.symbols) {
    if (sym === alphabet.blankSymbol) {
      issues.push({
        id: `alpha_blank_dup_${sym}`,
        severity: 'error',
        message: `Символ '${sym}' совпадает с пустым символом (blank).`,
      });
    }
    if (RESERVED_SYMBOLS.has(sym)) {
      issues.push({
        id: `alpha_reserved_${sym}`,
        severity: 'error',
        message: `Символ '${sym}' является зарезервированным служебным обозначением (L, R, N, <, >, .).`,
      });
    }
    if (seenSymbols.has(sym)) {
      issues.push({
        id: `alpha_dup_${sym}`,
        severity: 'warning',
        message: `Символ '${sym}' дублируется в алфавите.`,
      });
    }
    seenSymbols.add(sym);
  }

  // 2. START / FINISH Node Check
  const startNodes = nodes.filter((n) => n.data.opType === 'START');
  if (startNodes.length === 0) {
    issues.push({
      id: 'no_start_op',
      severity: 'error',
      message: 'На операционной диаграмме отсутствует узел START (точка входа).',
    });
  } else if (startNodes.length > 1) {
    issues.push({
      id: 'multiple_start_ops',
      severity: 'error',
      message: `Обнаружено ${startNodes.length} узлов START. На диаграмме должна быть ровно одна точка входа.`,
    });
  }

  const finishNodes = nodes.filter((n) => n.data.opType === 'FINISH');
  if (finishNodes.length === 0) {
    issues.push({
      id: 'no_finish_op',
      severity: 'warning',
      message: 'На операционной диаграмме отсутствует узел FINISH (точка останова).',
    });
  }

  // 2.5. Terminal Nodes Must Not Have Outgoing Transitions
  for (const node of nodes) {
    if (node.data.opType !== 'FINISH') continue;
    const outgoing = outgoingBySource.get(node.id) ?? [];
    if (outgoing.length > 0) {
      issues.push({
        id: `finish_outgoing_${node.id}`,
        severity: 'error',
        message: `Из конечного узла FINISH ('${node.data.label || node.id}') не могут выходить переходы.`,
        nodeId: node.id,
        edgeId: outgoing[0].id,
      });
    }
  }

  // 3. Operational Diagram Determinism Check
  for (const node of nodes) {
    const outgoing = outgoingBySource.get(node.id) ?? [];
    const conditionMap = new Map<string, number>();
    for (const e of outgoing) {
      for (const r of e.data?.rules || []) {
        // Literal '*' and '¬…' must not collide with wildcard or complement rules.
        const key = isWildcardRule(r)
          ? '*'
          : r.isComplement
            ? `¬${r.readSymbol}`
            : /^[*¬"]/.test(r.readSymbol)
              ? JSON.stringify(r.readSymbol)
              : r.readSymbol;
        conditionMap.set(key, (conditionMap.get(key) || 0) + 1);
      }
    }
    for (const [cond, count] of conditionMap.entries()) {
      if (count > 1) {
        issues.push({
          id: `non_det_op_${node.id}_${cond}`,
          severity: 'error',
          message: `Из узла '${node.id}' выходит ${count} ветвления по условию '${cond}'.`,
          nodeId: node.id,
        });
      }
    }

    // Check overlapping complement (¬a vs ¬b) across different outgoing edges
    const complementEdges = outgoing
      .map((e) => ({
        edgeId: e.id,
        syms: (e.data?.rules || []).filter((r) => !!r.isComplement).map((r) => r.readSymbol),
      }))
      .filter((item) => item.syms.length > 0);
    if (complementEdges.length > 1) {
      const distinctComps = new Set(complementEdges.flatMap((c) => c.syms));
      if (distinctComps.size > 1) {
        issues.push({
          id: `overlap_complement_${node.id}`,
          severity: 'warning',
          message: `У узла '${node.data.label || node.id}' несколько рёбер с условием '¬' (${Array.from(
            distinctComps
          )
            .map((s) => `¬${s}`)
            .join(', ')}) — они пересекаются на остальных символах.`,
          nodeId: node.id,
        });
      }
    }
  }

  // 4. Isolated / BFS Reachability Check
  const reachableNodeIds = new Set<string>();
  if (startNodes.length > 0) {
    const queue: string[] = [];
    for (const initNode of startNodes) {
      reachableNodeIds.add(initNode.id);
      queue.push(initNode.id);
    }

    for (let head = 0; head < queue.length; head++) {
      for (const { target } of outgoingBySource.get(queue[head]) ?? []) {
        if (!reachableNodeIds.has(target)) {
          reachableNodeIds.add(target);
          queue.push(target);
        }
      }
    }
  }

  for (const node of nodes) {
    const isInitial = node.data.opType === 'START';
    const incoming = incomingTargets.has(node.id);
    const outgoing = (outgoingBySource.get(node.id)?.length ?? 0) > 0;

    if (!incoming && !outgoing) {
      issues.push({
        id: `isolated_${node.id}`,
        severity: 'warning',
        message: `Узел '${node.data.label || node.id}' полностью изолирован (нет входящих и исходящих связей).`,
        nodeId: node.id,
      });
    } else if (!isInitial && startNodes.length > 0 && !reachableNodeIds.has(node.id)) {
      issues.push({
        id: `unreachable_${node.id}`,
        severity: 'info',
        message: `Узел '${node.data.label || node.id}' недостижим из начального состояния.`,
        nodeId: node.id,
      });
    }
  }

  // 5. Complex Sub-machine Integrity Check
  for (const node of nodes) {
    const opData = node.data;
    if (opData.opType !== 'COMPLEX_MACHINE') continue;

    if (!opData.subMachineId) {
      issues.push({
        id: `missing_submachine_${node.id}`,
        severity: 'error',
        message: `Вложенный блок '${opData.label}' не привязан к подмашине.`,
        nodeId: node.id,
      });
    } else {
      const found = subMachines.find((sm) => sm.id === opData.subMachineId);
      if (!found) {
        issues.push({
          id: `submachine_not_found_${node.id}`,
          severity: 'error',
          message: `Подмашина с ID '${opData.subMachineId}' не найдена в проекте.`,
          nodeId: node.id,
        });
      } else {
        const hasStart = found.nodes.some((sn) => sn.data.opType === 'START');
        if (!hasStart) {
          issues.push({
            id: `submachine_no_start_${node.id}`,
            severity: 'error',
            message: `В подмашине '${found.name}' отсутствует узел START.`,
            nodeId: node.id,
          });
        }
        const hasFinish = found.nodes.some((sn) => sn.data.opType === 'FINISH');
        if (!hasFinish) {
          issues.push({
            id: `submachine_no_finish_${node.id}`,
            severity: 'warning',
            message: `В подмашине '${found.name}' отсутствует узел FINISH.`,
            nodeId: node.id,
          });
        }
        const finishWithOutgoing = found.nodes.some(
          (sn) =>
            sn.data.opType === 'FINISH' && (found.edges || []).some((se) => se.source === sn.id)
        );
        if (finishWithOutgoing) {
          issues.push({
            id: `submachine_finish_outgoing_${node.id}`,
            severity: 'error',
            message: `В подмашине '${found.name}' из узла FINISH выходят переходы.`,
            nodeId: node.id,
          });
        }
      }
    }
  }

  // 6. Operational Diagram Completeness Check
  const allSymbols = [...alphabet.symbols, alphabet.blankSymbol];
  for (const node of nodes) {
    const opData = node.data;
    if (
      opData.opType === 'FINISH' ||
      opData.opType === 'SEARCH_L' ||
      opData.opType === 'SEARCH_R'
    ) {
      continue;
    }
    const outgoing = outgoingBySource.get(node.id) ?? [];
    const hasWildcard = outgoing.some((e) => e.data?.rules?.some(isWildcardRule));
    if (hasWildcard) continue;

    const coveredSymbols = new Set<string>();
    for (const e of outgoing) {
      for (const r of e.data?.rules || []) {
        if (r.isComplement) {
          for (const s of allSymbols) {
            if (s !== r.readSymbol) coveredSymbols.add(s);
          }
        } else {
          coveredSymbols.add(r.readSymbol);
        }
      }
    }

    const missing = allSymbols.filter((s) => !coveredSymbols.has(s));
    if (missing.length > 0) {
      issues.push({
        id: `incomplete_op_${node.id}`,
        severity: 'warning',
        message: `Узел '${opData.label || node.id}' не имеет переходов для символов: ${missing.join(', ')}.`,
        nodeId: node.id,
      });
    }
  }

  // 7. Sub-machine call cycle detection
  if (subMachines && subMachines.length > 0) {
    const subAdj = new Map<string, string[]>();
    for (const sm of subMachines) {
      const callees = sm.nodes.map((n) => n.data.subMachineId).filter((id): id is string => !!id);
      subAdj.set(sm.id, callees);
    }

    const visiting = new Set<string>();
    const visited = new Set<string>();
    const hasCycle = (id: string): boolean => {
      if (visiting.has(id)) return true;
      if (visited.has(id)) return false;
      visiting.add(id);
      for (const nextId of subAdj.get(id) || []) {
        if (hasCycle(nextId)) return true;
      }
      visiting.delete(id);
      visited.add(id);
      return false;
    };

    for (const sm of subMachines) {
      if (hasCycle(sm.id)) {
        issues.push({
          id: `submachine_cycle_${sm.id}`,
          severity: 'error',
          message: `Обнаружена циклическая рекурсия в подмашине '${sm.name}'.`,
        });
        break;
      }
    }
  }

  // 8. Tape & test case symbol check against current alphabet
  const knownSymbolSet = new Set(allSymbols);
  const invalidTapeSymbols = new Set<string>();
  for (const sym of Object.values(session.initialTape || {})) {
    if (!knownSymbolSet.has(sym)) {
      invalidTapeSymbols.add(sym);
    }
  }
  if (invalidTapeSymbols.size > 0) {
    issues.push({
      id: 'unknown_initial_tape_symbols',
      severity: 'warning',
      message: `На начальной ленте есть символы вне алфавита: ${Array.from(invalidTapeSymbols).join(', ')}.`,
    });
  }

  for (const tc of session.testCases || []) {
    const tokens = tc.inputTapeSnapshot
      ? Object.values(tc.inputTapeSnapshot)
      : tokenizeTapeInput(tc.inputTape, alphabet);
    const unknown = Array.from(new Set(tokens.filter((t) => !knownSymbolSet.has(t))));
    if (unknown.length > 0) {
      issues.push({
        id: `unknown_test_symbols_${tc.id}`,
        severity: 'warning',
        message: `В тесте '${tc.name}' есть символы вне алфавита: ${unknown.join(', ')}.`,
      });
    }
  }

  return issues;
}
