import { Node, Edge } from '@xyflow/react';

// File-format markers for existing JSON readers and browser saves, not editor settings.
export const VTM_PROJECT_FORMAT = { mode: '4-tuple', subMode: 'operational' } as const;
type ProjectFormat = typeof VTM_PROJECT_FORMAT;

export type BlankSymbolType = 'λ' | '_' | '␣' | 'a0';

export interface AlphabetConfig {
  symbols: string[]; // e.g. ['0', '1']
  blankSymbol: BlankSymbolType;
}

export type OperationalNodeType =
  | 'START'
  | 'FINISH'
  | 'SHIFT_L' // l
  | 'SHIFT_R' // r
  | 'SEARCH_L' // L (to the next blank)
  | 'SEARCH_R' // R (to the next blank)
  | 'WRITE_SYM' // [a]
  | 'COMPLEX_MACHINE'; // Nested sub-machine call

export const MAX_OPERATION_REPEAT = 100;

export function operationRepeatCount(value: unknown): number {
  return typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= MAX_OPERATION_REPEAT
    ? value
    : 1;
}

export interface ParsedCodeOp {
  opType: OperationalNodeType;
  symbolToWrite?: string;
  subMachineId?: string;
  subMachineName?: string;
  functionCode?: string;
  repeatCount?: number;
}

export interface FourTupleRule {
  readonly id: string;
  readonly fromState: string;
  readonly readSymbol: string;
  readonly command: string; // writeSymbol or 'L' | 'R' | 'N'
  readonly toState: string;
}

export interface OperationNodeData extends Record<string, unknown> {
  label: string;
  opType: OperationalNodeType;
  symbolToWrite?: string;
  subMachineId?: string;
  subMachineName?: string;
  repeatCount?: number;
  description?: string;
  isCurrent?: boolean;
  breakpoint?: boolean;
}

export type TuringNode = Node<OperationNodeData>;

export interface EdgeRuleItem {
  id: string;
  readSymbol: string;
  isWildcard?: boolean; // '*'
  isComplement?: boolean; // '¬a'
}

export interface CustomEdgeData extends Record<string, unknown> {
  sourcePortMode?: 'auto' | 'manual';
  targetPortMode?: 'auto' | 'manual';
  rules: EdgeRuleItem[];
  isBiDirectional?: boolean;
  offsetDirection?: 1 | -1;
  isActive?: boolean;
  labelOffset?: { x: number; y: number };
}

export type TuringEdge = Edge<CustomEdgeData>;

export interface SubMachine {
  id: string;
  name: string;
  code?: string;
  description?: string;
  sourceProjectId?: string;
  sourceUpdatedAt?: number;
  nodes: TuringNode[];
  edges: TuringEdge[];
  rules4?: readonly FourTupleRule[];
}

export interface TestCase {
  id: string;
  name: string;
  inputTape: string;
  inputTapeSnapshot?: SparseTape;
  initialHeadPos?: number;
  expectedTape?: string;
  expectedHeadPos?: number;
  lastActualTape?: string;
  lastActualHeadPos?: number;
  lastOutputMismatch?: { tapePosition: number; writer?: TapeWriter };
  lastStepsCount?: number;
  status?: 'idle' | 'passed' | 'failed' | 'error';
  resultStale?: boolean;
  errorMessage?: string;
  outputNormalizationWarning?: string;
}

export interface TapeWriter {
  nodeId: string;
  subMachineId?: string;
  step: number;
}

export type SparseTape = Record<number, string>;

export interface CallStackFrame {
  subMachineId: string;
  subMachineName: string;
  callerNodeId: string;
  enteredAtStep?: number;
  repeatRemaining?: number;
}

export interface ExecutionSnapshot {
  currentNodeId: string;
  headPosition: number;
  tape: SparseTape;
  stepCount: number;
  visitedPositions: number[];
  callStack: CallStackFrame[];
  recentConfigs?: ExecutionConfiguration[];
  activeEdgeId?: string;
  activeRuleId?: string;
  lastStep?: ExecutionStep;
}

export interface ExecutionConfiguration {
  control: string;
  tape: string;
}

export interface ExecutionStep {
  message: string;
  branch?: { symbol: string; condition: string };
  tapeChange?: { position: number; before: string; after: string };
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  nodeId?: string;
  edgeId?: string;
}

export interface RuntimeStats {
  stepCount: number;
  headPosition: number;
  minTapeIndex: number;
  maxTapeIndex: number;
  tapeSpan: number;
  nonBlankCellsCount: number;
  currentNodeId: string;
  currentNodeLabel: string;
  currentNodeType?: string;
  status: 'idle' | 'running' | 'paused' | 'halted' | 'error';
  statusMessage?: string;
  visitedPositionsCount: number;
  callStackDepth: number;
  currentSymbol: string;
}

export const INPUT_HEAD_POSITIONS = [
  'before-input',
  'first-symbol',
  'last-symbol',
  'after-input',
] as const;
export type InputHeadPosition = (typeof INPUT_HEAD_POSITIONS)[number];
export const DEFAULT_INPUT_HEAD_POSITION: InputHeadPosition = 'after-input';

export interface ProjectSession extends ProjectFormat {
  id: string;
  name: string;
  description: string;
  alphabet: AlphabetConfig;
  nodes: TuringNode[];
  edges: TuringEdge[];
  rules4: readonly FourTupleRule[];
  subMachines: SubMachine[];
  initialTape: SparseTape;
  initialHeadPosition: number;
  initialHeadPositionExplicit?: boolean;
  inputHeadPosition?: InputHeadPosition;
  testCases: TestCase[];
  createdAt: number;
  updatedAt: number;
}
