# Graph Report - nojstd8  (2026-12-16)

## Corpus Check
- 92 files · ~79,484 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 742 nodes · 2010 edges · 49 communities (37 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a45af5c5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- SessionManagerDrawer.tsx
- wireLayout.ts
- eslint.config.js
- GitHub Pages Deploy Workflow
- devDependencies
- simulator.ts
- TuringCanvasInner
- turing.ts
- CI Verification Workflow
- exporter.ts
- App.tsx
- simulator.ts
- useTuringStore.ts
- Tailwind & Test DevDependencies
- Graph Freshness CLI Checker
- TypeScript Compiler Configuration
- transpiler.ts
- createRuntimeSlice
- initRuntimeState
- useKeyboardShortcuts.ts
- AlphabetBuilder.tsx
- createGraphSlice
- nodeBox
- types.ts
- nodeBox
- vitest
- createDeferredJSONStorage
- Project Optimization Audit (2026-11-30)
- engine.test.ts
- useTranslation
- Vite Bundle Chunk Configuration
- ports.ts
- compileOperationalDiagramTo4Tuples
- useTranslation.ts
- TuringCanvas.tsx
- SubMachineImportModal.tsx
- VTMCodeInput.tsx
- canvasZoom.ts
- startRectangleSelection
- handleHeaderMouseDown
- .pasteSelectedNodes
- InfiniteTapeDock
- Pre-Commit Git Hook Script
- @types/dagre@^0.7.52
- @types/react@^18.3.12
- @types/react-dom@^18.3.1

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 57 edges
2. `useTranslation()` - 48 edges
3. `initRuntimeState()` - 37 edges
4. `TuringCanvasInner()` - 32 edges
5. `react` - 32 edges
6. `TuringNode` - 30 edges
7. `createUiSlice()` - 30 edges
8. `TuringEdge` - 27 edges
9. `useActiveProject()` - 25 edges
10. `createGraphSlice()` - 24 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `TuringCanvasInner()` --indirect_call--> `isPlaybackActive()`  [INFERRED]
  src/components/canvas/TuringCanvas.tsx → src/store/slices/runtimeSlice.ts
- `handleExportJSON()` --calls--> `exportProjectToJSON()`  [EXTRACTED]
  src/components/sidebar/SessionManagerDrawer.tsx → src/engine/exporter.ts
- `BatchTestRunner()` --indirect_call--> `isPlaybackActive()`  [INFERRED]
  src/components/tape/BatchTestRunner.tsx → src/store/slices/runtimeSlice.ts

## Import Cycles
- None detected.

## Communities (49 total, 12 thin omitted)

### Community 0 - "SessionManagerDrawer.tsx"
Cohesion: 0.16
Nodes (11): zustand, SessionManagerDrawer(), handleExportJSON(), DEMO_PROJECT_3, INITIAL_PROJECTS, deferredProjectStorage, hasStoragePersistError(), memoryStorage (+3 more)

### Community 1 - "wireLayout.ts"
Cohesion: 0.20
Nodes (15): lucide-react, react, CustomTransitionEdge, NodeInspector(), RuleModal(), DiagnosticsPanel(), ConfirmModal(), checkBadges (+7 more)

### Community 2 - "eslint.config.js"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 3 - "GitHub Pages Deploy Workflow"
Cohesion: 0.13
Nodes (17): clsx, @xyflow/react, CompactCanvas, createPortRolesStore(), diffPortRoleMaps(), NodePorts(), PortInternalsUpdate, PortRoleMap (+9 more)

### Community 5 - "simulator.ts"
Cohesion: 0.05
Nodes (68): ExportModal(), handleImportFile(), resetStore(), searchProject, subMachineProject, cleanId(), compileReportRules(), escapeLatex() (+60 more)

### Community 6 - "TuringCanvasInner"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 7 - "turing.ts"
Cohesion: 0.21
Nodes (15): addArrow(), addWire(), DiagramOverview, Props, centerOf(), createOverviewScene(), faceToward(), hitOverview() (+7 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 9 - "exporter.ts"
Cohesion: 0.23
Nodes (11): CanvasContextMenuProps, CanvasToolbarProps, sides, buildSubMachineImport(), GraphSlice, CodeOperation, OperationalNodeType, SubMachine (+3 more)

### Community 10 - "App.tsx"
Cohesion: 0.15
Nodes (10): AlphabetBuilder, App(), ConfirmModal, DiagramSettingsModal, ExportModal, SessionManagerDrawer, SubMachineImportModal, TuringCanvas() (+2 more)

### Community 11 - "simulator.ts"
Cohesion: 0.15
Nodes (9): columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, samples, size (+1 more)

### Community 12 - "useTuringStore.ts"
Cohesion: 0.21
Nodes (11): EXAMPLE_PROJECTS, getRuntimeStats(), DEFAULT_COSMETIC_SETTINGS, RuntimeSlice, TuringStoreState, UiSlice, LEGACY_PHANTOM_SUBMACHINE_IDS, stripLegacyPhantomSubMachines() (+3 more)

### Community 13 - "Tailwind & Test DevDependencies"
Cohesion: 0.13
Nodes (20): DiagramRoutingInput, DiagramRoutingOutput, emptyConflicts, emptyRoles, FakeWorker, useDiagramRouting(), RoutingNode, anchor() (+12 more)

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "transpiler.ts"
Cohesion: 0.17
Nodes (6): resetStore(), resetStore(), initRuntimeState(), createProjectSlice(), resetStoreToFresh(), resetStore()

### Community 17 - "createRuntimeSlice"
Cohesion: 0.17
Nodes (9): BACKGROUND_OPTIONS, DiagramSettingsModal(), SettingSwitchRow(), SettingSwitchRowProps, AlphabetBuilder(), RESERVED_SYMBOLS, RightDrawer(), RightDrawerProps (+1 more)

### Community 18 - "initRuntimeState"
Cohesion: 0.12
Nodes (6): compileOperationalDiagramTo4Tuples(), applyEditorSnapshot(), captureEditorSnapshot(), createGraphSlice(), ruleId(), unique()

### Community 19 - "useKeyboardShortcuts.ts"
Cohesion: 0.18
Nodes (10): autoprefixer@^10.4.20, @testing-library/jest-dom@^6.9.1, typescript@^5.6.3, name, private, type, version, autoprefixer (+2 more)

### Community 20 - "AlphabetBuilder.tsx"
Cohesion: 0.15
Nodes (13): devDependencies, eslint@^10.16.0, jsdom@^25.0.1, postcss@^8.4.49, prettier@^3.10.2, tailwindcss@^3.4.15, @testing-library/react@^16.3.3, vitest@^2.1.9 (+5 more)

### Community 21 - "createGraphSlice"
Cohesion: 0.14
Nodes (14): scripts, build, check, check:graph, dev, format, format:check, lint (+6 more)

### Community 22 - "nodeBox"
Cohesion: 0.29
Nodes (10): anchor(), Box, dist(), layoutWires(), overlaps(), Point, roundedWire(), segmentBox() (+2 more)

### Community 23 - "types.ts"
Cohesion: 0.22
Nodes (13): VTMCodePreview, ALPHABET_PRESETS, ConfirmModalData, EditorSnapshot, Language, RuleModalData, RulesSlice, SliceCreator (+5 more)

### Community 24 - "nodeBox"
Cohesion: 0.21
Nodes (9): run(), nodeBox(), pinnedSide(), resolvePorts(), edges, nodes, clearCodeInsertionSpace(), getTerminalSourceError() (+1 more)

### Community 25 - "vitest"
Cohesion: 0.24
Nodes (4): @testing-library/react, vitest, Drag, useCanvasDrag()

### Community 26 - "createDeferredJSONStorage"
Cohesion: 0.38
Nodes (3): createDeferredJSONStorage(), flushKey(), parseStoredJSON()

### Community 27 - "Project Optimization Audit (2026-11-30)"
Cohesion: 0.18
Nodes (11): PortRolesStore, End, Endpoint, ends, normals, OPERATION_NODE_WIDTH, Point, PortEdge (+3 more)

### Community 29 - "useTranslation"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 30 - "Vite Bundle Chunk Configuration"
Cohesion: 0.27
Nodes (8): english, messages, escapeRegExp(), interpolate(), makeTranslator(), messagePatterns, translateMessageEnglish(), translators

### Community 31 - "ports.ts"
Cohesion: 0.20
Nodes (10): dependencies, clsx@^2.1.1, dagre@^0.8.5, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6, zustand@^5.0.1 (+2 more)

### Community 32 - "compileOperationalDiagramTo4Tuples"
Cohesion: 0.22
Nodes (9): html-to-image@^1.11.11, html-to-image, ImportFunctionModalProps, ProjectSlice, ProjectSession, exportDiagramAsImage(), ExportImageOptions, HtmlToImageOptions (+1 more)

### Community 33 - "useTranslation.ts"
Cohesion: 0.42
Nodes (7): Message, SubMachineImportModal(), handleConfirmDelete(), handleImport(), SUGGESTED_CODES, suggestFunctionCode(), getProjectFunctionCodeError()

### Community 34 - "TuringCanvas.tsx"
Cohesion: 0.10
Nodes (20): CanvasContextMenu(), CanvasContextMenuState, CanvasToolbar(), ImportFunctionModal(), defaultEdgeOptions, edgeTypes, EMPTY_EDGES, EMPTY_NODES (+12 more)

### Community 35 - "SubMachineImportModal.tsx"
Cohesion: 0.64
Nodes (7): getTapeDirection(), handleDebuggerKeyboardShortcut(), isEditorHistoryKey(), isEnterKey(), isPlaybackNavigationKey(), isUnmodified(), useKeyboardShortcuts()

### Community 36 - "VTMCodeInput.tsx"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

### Community 37 - "canvasZoom.ts"
Cohesion: 0.70
Nodes (3): FIT_VIEW_PADDING, getMinimumCanvasZoom(), MAX_CANVAS_ZOOM

### Community 38 - "startRectangleSelection"
Cohesion: 0.60
Nodes (5): startRectangleSelection(), cleanup(), onMove(), onUp(), updateRect()

### Community 41 - "InfiniteTapeDock"
Cohesion: 0.50
Nodes (5): InfiniteTapeDock(), focusTape(), handleApplyInputWord(), handleTapeKeyDown(), panTape()

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 259 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useTuringStore` connect `wireLayout.ts` to `SessionManagerDrawer.tsx`, `GitHub Pages Deploy Workflow`, `devDependencies`, `simulator.ts`, `turing.ts`, `App.tsx`, `simulator.ts`, `useTuringStore.ts`, `Graph Freshness CLI Checker`, `transpiler.ts`, `createRuntimeSlice`, `initRuntimeState`, `vitest`, `engine.test.ts`, `Vite Bundle Chunk Configuration`, `useTranslation.ts`, `TuringCanvas.tsx`, `SubMachineImportModal.tsx`, `InfiniteTapeDock`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `eslint.config.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Why does `createUiSlice()` connect `devDependencies` to `wireLayout.ts`, `useTuringStore.ts`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `GitHub Pages Deploy Workflow` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `SessionManagerDrawer.tsx`, `wireLayout.ts`, `compileOperationalDiagramTo4Tuples`, `GitHub Pages Deploy Workflow`, `VTMCodeInput.tsx`, `canvasZoom.ts`, `simulator.ts`, `exporter.ts`, `useTuringStore.ts`, `Tailwind & Test DevDependencies`, `useKeyboardShortcuts.ts`, `AlphabetBuilder.tsx`, `nodeBox`, `nodeBox`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._