import { StateCreator } from 'zustand';
import {
  ProjectSession,
  BlankSymbolType,
  TuringNode,
  TuringEdge,
  TestCase,
  OperationalNodeType,
  RuntimeStats,
  SubMachine,
  InputHeadPosition,
} from '../types/turing';
import { RuntimeState } from '../engine/simulator';
import type { VTMCodePreview } from '../engine/transpiler';
import { ExportImageOptions } from '../utils/exportImage';
import { NodeChange, EdgeChange, Connection, type XYPosition } from '@xyflow/react';

export type VTMCodeInsertTarget =
  { nodeId: string } | { position: XYPosition } | { center: XYPosition };

export type SymbolRename = { from: string; to: string };

export type EditorSnapshot =
  | (Pick<ProjectSession, 'alphabet' | 'nodes' | 'edges' | 'rules4' | 'subMachines'> & {
      renameInputs?: SymbolRename;
    })
  | { positions: Map<string, { position: XYPosition; dragging?: boolean }> };

export interface RuleModalData {
  edgeId?: string;
  sourceNodeId?: string;
  targetNodeId?: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  ruleId?: string;
}

export interface ConfirmModalData {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

export type CanvasBackgroundVariant = 'dots' | 'lines' | 'none';
export type Language = 'ru' | 'en';

export interface UiSlice {
  theme: 'light' | 'dark';
  language: Language;
  activeTab: 'check' | 'tests';
  isInspectorOpen: boolean;
  tapeError: string | null;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  isSessionDrawerOpen: boolean;
  isAlphabetModalOpen: boolean;
  isSubMachineModalOpen: boolean;
  isExportModalOpen: boolean;
  isSettingsModalOpen: boolean;
  isRuleModalOpen: boolean;
  ruleModalData: RuleModalData | null;
  confirmModal: ConfirmModalData | null;
  executionSpeedMs: number;
  isRunning: boolean;
  keyboardShortcutsEnabled: boolean;
  hideEdgeRules: boolean;
  hideNodeDescriptions: boolean;
  showMiniMap: boolean;
  showCanvasControls: boolean;
  canvasBackground: CanvasBackgroundVariant;
  newYearAppearance: boolean;

  setTheme: (theme: 'light' | 'dark') => void;
  setLanguage: (language: Language) => void;
  toggleTheme: () => void;
  setActiveTab: (tab: 'check' | 'tests') => void;
  setInspectorOpen: (open: boolean) => void;
  setTapeError: (error: string | null) => void;
  setSelectedNodeId: (id: string | null) => void;
  setSelectedEdgeId: (id: string | null) => void;
  setSessionDrawerOpen: (open: boolean) => void;
  setAlphabetModalOpen: (open: boolean) => void;
  setSubMachineModalOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  openRuleModal: (data: RuleModalData) => void;
  closeRuleModal: () => void;
  openConfirmModal: (data: ConfirmModalData) => void;
  closeConfirmModal: () => void;
  setExecutionSpeedMs: (speed: number) => void;
  toggleKeyboardShortcuts: () => void;
  setKeyboardShortcutsEnabled: (enabled: boolean) => void;
  toggleHideEdgeRules: () => void;
  setHideEdgeRules: (hide: boolean) => void;
  setHideNodeDescriptions: (hide: boolean) => void;
  setShowMiniMap: (show: boolean) => void;
  setShowCanvasControls: (show: boolean) => void;
  setCanvasBackground: (variant: CanvasBackgroundVariant) => void;
  setNewYearAppearance: (enabled: boolean) => void;
  resetCosmeticSettings: () => void;
}

export interface ProjectSlice {
  projects: ProjectSession[];
  activeProjectId: string;

  getActiveProject: () => ProjectSession;
  updateActiveProject: (updater: (prev: ProjectSession) => ProjectSession) => void;
  switchProject: (id: string) => void;
  createProject: (name?: string) => void;
  duplicateProject: (id: string) => void;
  renameProject: (id: string, name: string) => void;
  updateProjectDescription: (id: string, description: string) => void;
  deleteProject: (id: string) => void;
  importProject: (project: ProjectSession) => void;
  addVTMCode: (code: string, name?: string, preview?: VTMCodePreview) => boolean;
  exportDiagramImage: (options?: ExportImageOptions) => Promise<string | null>;
}

export interface GraphSlice {
  editorUndoStack: EditorSnapshot[];
  editorRedoStack: EditorSnapshot[];
  portError: string | null;
  clearPortError: () => void;

  pushEditorSnapshot: (snapshot?: EditorSnapshot | SymbolRename) => void;
  clearEditorHistory: () => void;
  undoEditor: () => void;
  redoEditor: () => void;
  copySelectedNodes: () => boolean;
  pasteSelectedNodes: () => boolean;

  onNodesChange: (changes: NodeChange<TuringNode>[], commitCanvasDrag?: boolean) => void;
  onEdgesChange: (changes: EdgeChange<TuringEdge>[]) => void;
  onConnect: (connection: Connection) => void;
  reconnectEdge: (edgeId: string, connection: Connection, moved?: 'source' | 'target') => void;
  addOperationNode: (
    opType: OperationalNodeType,
    label?: string,
    symbolToWrite?: string,
    position?: { x: number; y: number },
    subMachine?: Pick<SubMachine, 'id' | 'name'>
  ) => void;
  insertVTMCode: (
    code: string,
    preview?: VTMCodePreview,
    target?: VTMCodeInsertTarget,
    selectFragment?: boolean
  ) => boolean;
  addProjectFunction: (
    sourceProjectId: string,
    code: string,
    position?: { x: number; y: number },
    insertNode?: boolean
  ) => boolean;
  updateImportedSubMachine: (subMachineId: string) => boolean;
  deleteSubMachine: (subMachineId: string) => void;
  updateNodeData: (id: string, data: Record<string, unknown>) => void;
  setNodeBreakpoint: (nodeId: string, breakpoint: boolean, subMachineId?: string) => void;
  updateEdgeLabelOffset: (edgeId: string, labelOffset: { x: number; y: number }) => void;
  deleteNode: (id: string) => void;
  deleteGraphElements: (nodeIds: string[], edgeIds: string[]) => void;
  clearCanvas: () => void;
  applyAutoLayout: () => void;
}

export interface RulesSlice {
  setAlphabetSymbols: (symbols: string[]) => void;
  setBlankSymbol: (blank: BlankSymbolType) => void;
  applyAlphabetPreset: (presetKey: string) => void;
  refactorSymbol: (oldSymbol: string, newSymbol: string) => void;

  deleteEdgeRule: (edgeId: string, ruleId: string) => void;
  upsertOperationalEdgeRule: (params: {
    edgeId?: string;
    sourceNodeId: string;
    targetNodeId: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
    ruleId?: string;
    readSymbol: string;
    isWildcard: boolean;
    isComplement: boolean;
  }) => void;
}

export interface RuntimeSlice {
  runtime: RuntimeState;
  isFastRunning: boolean;

  setTapeCell: (pos: number, sym: string) => void;
  setTapeString: (word: string, startPos?: number) => void;
  setInputHeadPosition: (position: InputHeadPosition) => void;
  loadTestCaseToTape: (
    testCase: Pick<TestCase, 'inputTape' | 'inputTapeSnapshot' | 'initialHeadPos'>
  ) => void;
  clearTape: () => void;
  setHeadPosition: (pos: number) => void;
  saveTapeToInitialBuffer: () => void;
  resetTapeFromInitialBuffer: () => void;

  resetExecution: () => void;
  stepForward: () => void;
  stepRunning: () => void;
  stepBack: (steps?: number) => void;
  fastRun: () => void;
  startRunning: () => void;
  pauseRunning: () => void;
  toggleRunning: () => void;
  getRuntimeStats: () => RuntimeStats;

  addTestCase: (tc: Omit<TestCase, 'id'>) => void;
  updateTestCase: (id: string, tc: Partial<TestCase>) => void;
  deleteTestCase: (id: string) => void;
  testRun: { completed: number; total: number } | null;
  testRunError: { projectId: string; message: string } | null;
  runAllTestCases: () => void;
  runTestCases: (ids: readonly string[]) => void;
  runSingleTestCase: (id: string) => void;
  cancelTestRun: () => void;
}

export type TuringStoreState = UiSlice & ProjectSlice & GraphSlice & RulesSlice & RuntimeSlice;

export type SliceCreator<T> = StateCreator<TuringStoreState, [], [], T>;
