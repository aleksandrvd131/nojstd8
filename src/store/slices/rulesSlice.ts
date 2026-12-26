import type { StoreApi } from 'zustand';
import type {
  BlankSymbolType,
  ProjectSession,
  TuringEdge,
  TuringNode,
  AlphabetConfig,
  SparseTape,
} from '../../types/turing';
import { initRuntimeState, tokenizeTapeInput } from '../../engine/simulator';
import { compileOperationalDiagramTo4Tuples, isWildcardRule } from '../../engine/transpiler';
import { RulesSlice, SliceCreator, SymbolRename, TuringStoreState } from '../types';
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

function mapTapeSymbols(tape: SparseTape, mapSymbol: (symbol: string) => string): SparseTape {
  return Object.fromEntries(
    Object.entries(tape).map(([position, symbol]) => [position, mapSymbol(symbol)])
  );
}

// Apply the rename to current inputs, including tests edited since the last graph change.
export function renameProjectInputs(project: ProjectSession, { from, to }: SymbolRename) {
  const rename = (symbol: string) => (symbol === from ? to : symbol);
  const renameTape = (word: string) =>
    tokenizeTapeInput(word, project.alphabet).map(rename).join('');
  const initialTape = mapTapeSymbols(project.initialTape, rename);
  const testCases = project.testCases.map((tc) => ({
    ...tc,
    inputTape: renameTape(tc.inputTape),
    inputTapeSnapshot: tc.inputTapeSnapshot && mapTapeSymbols(tc.inputTapeSnapshot, rename),
    expectedTape: tc.expectedTape === undefined ? undefined : renameTape(tc.expectedTape),
  }));
  return { initialTape, testCases };
}

function replaceSymbol(
  set: StoreApi<TuringStoreState>['setState'],
  get: StoreApi<TuringStoreState>['getState'],
  oldSymbol: string,
  newSymbol: string,
  alphabet: AlphabetConfig,
  historyRename?: SymbolRename
) {
  const swap = (symbol: string) => (symbol === oldSymbol ? newSymbol : symbol);
  const swapTape = (tape: SparseTape): SparseTape => mapTapeSymbols(tape, swap);
  const swapWriteNode = (node: TuringNode): TuringNode => {
    const { data } = node;
    if (data.opType !== 'WRITE_SYM' || data.symbolToWrite !== oldSymbol) return node;
    const label =
      data.label === `[${oldSymbol}]` || data.label === oldSymbol ? `[${newSymbol}]` : data.label;
    return { ...node, data: { ...data, symbolToWrite: newSymbol, label } };
  };

  const { runtime } = get();
  const blankChanged = get().getActiveProject().alphabet.blankSymbol !== alphabet.blankSymbol;
  get().pushEditorSnapshot(historyRename);
  get().updateActiveProject((prev) => {
    const swapTapeText = (tape: string) =>
      tokenizeTapeInput(tape, prev.alphabet).map(swap).join('');
    const swapEdge = (edge: TuringEdge): TuringEdge => ({
      ...edge,
      data: {
        ...edge.data,
        rules: (edge.data?.rules ?? []).map((rule) => ({
          ...rule,
          readSymbol: isWildcardRule(rule) ? rule.readSymbol : swap(rule.readSymbol),
        })),
      },
    });

    const nodes = prev.nodes.map(swapWriteNode);
    const edges = prev.edges.map(swapEdge);
    const subMachines = (prev.subMachines ?? []).map((machine) => ({
      ...machine,
      nodes: machine.nodes.map(swapWriteNode),
      edges: (machine.edges ?? []).map(swapEdge),
      rules4: (machine.rules4 ?? []).map((rule) => ({
        ...rule,
        readSymbol: swap(rule.readSymbol),
        command: swap(rule.command),
      })),
    }));

    return {
      ...prev,
      alphabet,
      nodes,
      edges,
      subMachines,
      rules4: compileOperationalDiagramTo4Tuples(nodes, edges, alphabet, subMachines),
      initialTape: swapTape(prev.initialTape),
      testCases: prev.testCases.map((test) => ({
        ...test,
        inputTape: swapTapeText(test.inputTape),
        inputTapeSnapshot: test.inputTapeSnapshot && swapTape(test.inputTapeSnapshot),
        expectedTape: test.expectedTape === undefined ? undefined : swapTapeText(test.expectedTape),
      })),
    };
  });

  const active = get().getActiveProject();
  set({
    runtime:
      blankChanged && runtime.stepCount === 0
        ? initRuntimeState(
            { ...active, initialTape: swapTape(runtime.tape) },
            undefined,
            runtime.headPosition
          )
        : initRuntimeState(active),
    isRunning: false,
  });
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
    const { alphabet } = get().getActiveProject();
    if (alphabet.blankSymbol === blankSymbol || alphabet.symbols.includes(blankSymbol)) return;
    replaceSymbol(set, get, alphabet.blankSymbol, blankSymbol, { ...alphabet, blankSymbol });
  },

  applyAlphabetPreset: (presetKey: string) => {
    if (isPlaybackActive(get())) return;
    const preset = ALPHABET_PRESETS[presetKey];
    if (!preset) return;
    const { blankSymbol } = get().getActiveProject().alphabet;
    if (blankSymbol !== preset.blank) {
      replaceSymbol(set, get, blankSymbol, preset.blank, {
        symbols: [...preset.symbols],
        blankSymbol: preset.blank,
      });
      return;
    }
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
    const { alphabet } = get().getActiveProject();
    if (alphabet.symbols.includes(newSymbol) || alphabet.blankSymbol === newSymbol) {
      return;
    }

    replaceSymbol(
      set,
      get,
      oldSymbol,
      newSymbol,
      {
        symbols: alphabet.symbols.map((symbol) => (symbol === oldSymbol ? newSymbol : symbol)),
        blankSymbol:
          alphabet.blankSymbol === oldSymbol
            ? (newSymbol as BlankSymbolType)
            : alphabet.blankSymbol,
      },
      { from: newSymbol, to: oldSymbol }
    );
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
