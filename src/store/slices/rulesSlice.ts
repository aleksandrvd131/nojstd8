import { BlankSymbolType, ProjectSession, TuringEdge, TuringNode } from '../../types/turing';
import { initRuntimeState, tokenizeTapeInput } from '../../engine/simulator';
import { compileOperationalDiagramTo4Tuples, isWildcardRule } from '../../engine/transpiler';
import { RulesSlice, SliceCreator, SymbolRename } from '../types';
import { isPlaybackActive } from './runtimeSlice';

export const ALPHABET_PRESETS: Record<
  string,
  { name: string; symbols: string[]; blank: BlankSymbolType }
> = {
  binary: {
    name: 'Бинарный',
    symbols: ['0', '1'],
    blank: '_',
  },
  unary: {
    name: 'Унарный с маркерами',
    symbols: ['1', '*', 'x', '='],
    blank: '_',
  },
  decimal: {
    name: 'Десятичный',
    symbols: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
    blank: '_',
  },
  hexadecimal: {
    name: 'Шестнадцатеричный',
    symbols: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F'],
    blank: '_',
  },
  symbolic: {
    name: 'Символьно-логический',
    symbols: ['a', 'b', 'c', '#', '$', 'T', 'F'],
    blank: '_',
  },
};

// Apply the rename to current inputs, including tests edited since the last graph change.
export function renameProjectInputs(project: ProjectSession, { from, to }: SymbolRename) {
  const rename = (symbol: string) => (symbol === from ? to : symbol);
  const renameTape = (word: string) =>
    tokenizeTapeInput(word, project.alphabet).map(rename).join('');
  const initialTape: Record<number, string> = {};
  for (const [pos, val] of Object.entries(project.initialTape)) {
    initialTape[Number(pos)] = rename(val);
  }
  const testCases = project.testCases.map((tc) => ({
    ...tc,
    inputTape: renameTape(tc.inputTape),
    expectedTape: tc.expectedTape === undefined ? undefined : renameTape(tc.expectedTape),
  }));
  return { initialTape, testCases };
}

export const createRulesSlice: SliceCreator<RulesSlice> = (set, get) => ({
  setAlphabetSymbols: (symbols: string[]) => {
    if (isPlaybackActive(get())) return;
    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => ({
      ...prev,
      alphabet: { ...prev.alphabet, symbols },
    }));
  },

  setBlankSymbol: (blankSymbol: BlankSymbolType) => {
    if (isPlaybackActive(get())) return;
    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => ({
      ...prev,
      alphabet: { ...prev.alphabet, blankSymbol },
    }));
  },

  applyAlphabetPreset: (presetKey: string) => {
    if (isPlaybackActive(get())) return;
    const preset = ALPHABET_PRESETS[presetKey];
    if (!preset) return;
    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => ({
      ...prev,
      alphabet: {
        symbols: [...preset.symbols],
        blankSymbol: preset.blank,
      },
    }));
  },

  refactorSymbol: (oldSymbol: string, newSymbol: string) => {
    if (isPlaybackActive(get())) return;
    if (!oldSymbol || !newSymbol || oldSymbol === newSymbol) return;
    const current = get().getActiveProject();
    if (
      current.alphabet.symbols.includes(newSymbol) ||
      current.alphabet.blankSymbol === newSymbol
    ) {
      return;
    }

    get().pushEditorSnapshot({ from: newSymbol, to: oldSymbol });
    get().updateActiveProject((prev) => {
      const symbols = prev.alphabet.symbols.map((s) => (s === oldSymbol ? newSymbol : s));
      const blankSymbol =
        prev.alphabet.blankSymbol === oldSymbol
          ? (newSymbol as BlankSymbolType)
          : prev.alphabet.blankSymbol;

      const renameNode = (node: TuringNode) => {
        const { opType, symbolToWrite, label } = node.data;
        if (opType !== 'WRITE_SYM' || symbolToWrite !== oldSymbol) return node;
        return {
          ...node,
          data: {
            ...node.data,
            symbolToWrite: newSymbol,
            label: label === `[${oldSymbol}]` || label === oldSymbol ? `[${newSymbol}]` : label,
          },
        };
      };
      const renameEdge = (e: TuringEdge) => ({
        ...e,
        data: {
          ...e.data,
          rules: (e.data?.rules || []).map((r) =>
            isWildcardRule(r) || r.readSymbol !== oldSymbol
              ? r
              : { ...r, readSymbol: newSymbol, isWildcard: false }
          ),
        },
      });
      const nodes = prev.nodes.map(renameNode);
      const edges = prev.edges.map(renameEdge);

      const subMachines = (prev.subMachines || []).map((sm) => ({
        ...sm,
        nodes: sm.nodes.map(renameNode),
        edges: sm.edges.map(renameEdge),
      }));
      const alphabet = { symbols, blankSymbol };
      for (const sm of subMachines) {
        sm.rules4 = compileOperationalDiagramTo4Tuples(sm.nodes, sm.edges, alphabet, subMachines);
      }

      return {
        ...prev,
        alphabet,
        nodes,
        rules4: compileOperationalDiagramTo4Tuples(nodes, edges, alphabet, subMachines),
        edges,
        ...renameProjectInputs(prev, { from: oldSymbol, to: newSymbol }),
        subMachines,
      };
    });

    const active = get().getActiveProject();
    set({ runtime: initRuntimeState(active), isRunning: false });
  },

  deleteEdgeRule: (edgeId: string, ruleId: string) => {
    const edge = get()
      .getActiveProject()
      .edges.find(
        (e) => (!edgeId || e.id === edgeId) && e.data?.rules.some((r) => r.id === ruleId)
      );
    if (!edge) return;
    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => {
      const newEdges: TuringEdge[] = prev.edges.map((e) => {
        if (e === edge) {
          const rules = (e.data?.rules || []).filter((r) => r.id !== ruleId);
          return {
            ...e,
            data: {
              ...e.data,
              rules,
            },
          };
        }
        return e;
      });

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

  upsertOperationalEdgeRule: ({
    edgeId: providedEdgeId,
    sourceNodeId,
    targetNodeId,
    sourceHandle,
    targetHandle,
    ruleId,
    readSymbol,
    isWildcard,
    isComplement,
  }) => {
    const matchedEdge = get()
      .getActiveProject()
      .edges.find((e) =>
        providedEdgeId
          ? e.id === providedEdgeId
          : e.source === sourceNodeId && e.target === targetNodeId
      );
    const duplicate = matchedEdge?.data?.rules.some((r) => {
      const wildcard = isWildcardRule(r);
      return (
        r.id !== ruleId &&
        wildcard === !!isWildcard &&
        (wildcard || (r.readSymbol === readSymbol && !!r.isComplement === !!isComplement))
      );
    });
    const existingWildcard = matchedEdge?.data?.rules.some(
      (r) => r.id !== ruleId && isWildcardRule(r)
    );
    if (
      (duplicate && !(isWildcard && (matchedEdge?.data?.rules.length ?? 0) > 1)) ||
      (!isWildcard && existingWildcard)
    )
      return;
    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => {
      const edgeId = matchedEdge?.id || providedEdgeId || `edge_${sourceNodeId}_${targetNodeId}`;

      const newRuleItem = {
        id: ruleId || `r_op_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        readSymbol: isWildcard ? '*' : readSymbol,
        isWildcard,
        isComplement,
      };

      const isSelfLoop = sourceNodeId === targetNodeId;
      const hasReverse =
        !isSelfLoop &&
        prev.edges.some((e) => e.source === targetNodeId && e.target === sourceNodeId);

      let updatedEdges: TuringEdge[];
      if (matchedEdge) {
        updatedEdges = prev.edges.map((e) => {
          if (e.id === matchedEdge.id) {
            const rules = e.data?.rules || [];
            const updatedRules = isWildcard
              ? [newRuleItem]
              : ruleId
                ? rules.map((r) => (r.id === ruleId ? newRuleItem : r))
                : [...rules, newRuleItem];
            return {
              ...e,
              ...(sourceHandle ? { sourceHandle } : {}),
              ...(targetHandle ? { targetHandle } : {}),
              data: {
                ...e.data,
                ...(sourceHandle ? { sourcePortMode: 'manual' as const } : {}),
                ...(targetHandle ? { targetPortMode: 'manual' as const } : {}),
                rules: updatedRules,
              },
            };
          }
          return e;
        });
      } else {
        const newEdge: TuringEdge = {
          id: edgeId,
          source: sourceNodeId,
          target: targetNodeId,
          ...(sourceHandle ? { sourceHandle } : {}),
          ...(targetHandle ? { targetHandle } : {}),
          type: 'customTransition',
          data: {
            ...(sourceHandle ? { sourcePortMode: 'manual' as const } : {}),
            ...(targetHandle ? { targetPortMode: 'manual' as const } : {}),
            isBiDirectional: hasReverse,
            rules: [newRuleItem],
          },
        };
        updatedEdges = prev.edges.map((e) =>
          !isSelfLoop && e.source === targetNodeId && e.target === sourceNodeId
            ? {
                ...e,
                data: {
                  ...e.data,
                  rules: e.data?.rules || [],
                  isBiDirectional: true,
                },
              }
            : e
        );
        updatedEdges.push(newEdge);
      }

      const compiledRules4 = compileOperationalDiagramTo4Tuples(
        prev.nodes,
        updatedEdges,
        prev.alphabet,
        prev.subMachines
      );

      return {
        ...prev,
        edges: updatedEdges,
        rules4: compiledRules4,
      };
    });
  },
});
