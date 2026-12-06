import { BlankSymbolType, TuringEdge, OperationNodeData } from '../../types/turing';
import { initRuntimeState } from '../../engine/simulator';
import { compileOperationalDiagramTo4Tuples, isWildcardRule } from '../../engine/transpiler';
import { RulesSlice, SliceCreator } from '../types';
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

    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => {
      const symbols = prev.alphabet.symbols.map((s) => (s === oldSymbol ? newSymbol : s));
      const blankSymbol =
        prev.alphabet.blankSymbol === oldSymbol
          ? (newSymbol as BlankSymbolType)
          : prev.alphabet.blankSymbol;

      const nodes = prev.nodes.map((node) => {
        if (node.type === 'operationNode') {
          const opData = node.data as OperationNodeData;
          if (opData.opType === 'WRITE_SYM' && opData.symbolToWrite === oldSymbol) {
            const updatedLabel =
              opData.label === `[${oldSymbol}]` || opData.label === oldSymbol
                ? `[${newSymbol}]`
                : opData.label;
            return {
              ...node,
              data: {
                ...opData,
                symbolToWrite: newSymbol,
                label: updatedLabel,
              },
            };
          }
        }
        return node;
      });

      const edges = prev.edges.map((e) => ({
        ...e,
        data: {
          ...e.data,
          mode: e.data?.mode || prev.mode,
          subMode: e.data?.subMode || prev.subMode,
          rules: (e.data?.rules || []).map((r) => ({
            ...r,
            readSymbol: r.readSymbol === oldSymbol ? newSymbol : r.readSymbol,
          })),
        },
      }));

      const rules4 = compileOperationalDiagramTo4Tuples(
        nodes,
        edges,
        { symbols, blankSymbol },
        prev.subMachines
      );

      const initialTape: Record<number, string> = {};
      for (const [pos, val] of Object.entries(prev.initialTape)) {
        initialTape[Number(pos)] = val === oldSymbol ? newSymbol : val;
      }

      const testCases = prev.testCases.map((tc) => ({
        ...tc,
        inputTape: tc.inputTape.split(oldSymbol).join(newSymbol),
        expectedTape: tc.expectedTape
          ? tc.expectedTape.split(oldSymbol).join(newSymbol)
          : undefined,
      }));

      const subMachines = (prev.subMachines || []).map((sm) => ({
        ...sm,
        nodes: sm.nodes.map((node) => {
          if (node.type === 'operationNode') {
            const opData = node.data as OperationNodeData;
            if (opData.opType === 'WRITE_SYM' && opData.symbolToWrite === oldSymbol) {
              return {
                ...node,
                data: {
                  ...opData,
                  symbolToWrite: newSymbol,
                  label: opData.label === `[${oldSymbol}]` ? `[${newSymbol}]` : opData.label,
                },
              };
            }
          }
          return node;
        }),
        rules4: (sm.rules4 || []).map((r) => ({
          ...r,
          readSymbol: r.readSymbol === oldSymbol ? newSymbol : r.readSymbol,
          command: r.command === oldSymbol ? newSymbol : r.command,
        })),
        edges: (sm.edges || []).map((e) => ({
          ...e,
          data: {
            ...e.data,
            mode: e.data?.mode || prev.mode,
            subMode: e.data?.subMode || prev.subMode,
            rules: (e.data?.rules || []).map((r) => ({
              ...r,
              readSymbol: r.readSymbol === oldSymbol ? newSymbol : r.readSymbol,
            })),
          },
        })),
      }));

      return {
        ...prev,
        alphabet: { symbols, blankSymbol },
        nodes,
        rules4,
        edges,
        initialTape,
        testCases,
        subMachines,
      };
    });

    const active = get().getActiveProject();
    set({ runtime: initRuntimeState(active), isRunning: false });
  },

  deleteEdgeRule: (edgeId: string, ruleId: string) => {
    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => {
      const newEdges: TuringEdge[] = prev.edges.map((e) => {
        if (e.id === edgeId || (e.data?.rules || []).some((r) => r.id === ruleId)) {
          const rules = (e.data?.rules || []).filter((r) => r.id !== ruleId);
          return {
            ...e,
            data: {
              ...e.data,
              mode: e.data?.mode ?? prev.mode,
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
    const existing = get()
      .getActiveProject()
      .edges.find(
        (e) =>
          (providedEdgeId && e.id === providedEdgeId) ||
          (e.source === sourceNodeId && e.target === targetNodeId)
      );
    const duplicate = existing?.data?.rules.some((r) => {
      const wildcard = isWildcardRule(r);
      return (
        r.id !== ruleId &&
        wildcard === !!isWildcard &&
        (wildcard || (r.readSymbol === readSymbol && !!r.isComplement === !!isComplement))
      );
    });
    const existingWildcard = existing?.data?.rules.some(
      (r) => r.id !== ruleId && isWildcardRule(r)
    );
    if (
      (duplicate && !(isWildcard && (existing?.data?.rules.length ?? 0) > 1)) ||
      (!isWildcard && existingWildcard)
    )
      return;
    get().pushEditorSnapshot();
    get().updateActiveProject((prev) => {
      const matchedEdge = prev.edges.find(
        (e) =>
          (providedEdgeId && e.id === providedEdgeId) ||
          (e.source === sourceNodeId && e.target === targetNodeId)
      );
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
                mode: e.data?.mode || prev.mode,
                subMode: e.data?.subMode || prev.subMode,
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
            mode: prev.mode,
            subMode: prev.subMode,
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
                  mode: e.data?.mode || prev.mode,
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
