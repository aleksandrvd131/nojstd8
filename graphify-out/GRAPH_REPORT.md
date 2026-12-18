# Graph Report - nojstd8  (2026-12-18)

## Corpus Check
- 95 files · ~85,875 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 6)

## Summary
- 797 nodes · 2209 edges · 44 communities (34 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `66a69892`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- exporter.ts
- useTuringStore.ts
- eslint.config.js
- overviewScene.ts
- runTestCase
- simulator.ts
- TuringCanvasInner
- createRuntimeSlice
- CI Verification Workflow
- compileOperationalDiagramTo4Tuples
- createUiSlice
- ProjectSession
- turing.ts
- wireLayout.ts
- TuringCanvas.tsx
- TypeScript Compiler Configuration
- ExecutionView.tsx
- validator.ts
- initRuntimeState
- startRectangleSelection
- package.json
- createGraphSlice
- handleHeaderMouseDown
- exportImage.ts
- types.ts
- @testing-library/react
- wireLayoutReference.ts
- slicesAndHooks.test.ts
- TuringCanvasInner
- useTranslation
- replaceSymbol
- ports.ts
- comprehensive.ui.test.tsx
- @xyflow/react
- captureEditorSnapshot
- useKeyboardShortcuts.ts
- VTMCodeInput.tsx
- browser-smoke.mjs
- appendOperationalRules
- handleHeaderMouseDown
- Pre-Commit Git Hook Script

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 62 edges
2. `useTranslation()` - 52 edges
3. `initRuntimeState()` - 38 edges
4. `react` - 33 edges
5. `TuringNode` - 31 edges
6. `createUiSlice()` - 30 edges
7. `TuringCanvasInner()` - 29 edges
8. `TuringEdge` - 28 edges
9. `useActiveProject()` - 27 edges
10. `compileOperationalDiagramTo4Tuples()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `CanvasContextMenuProps` --references--> `OperationalNodeType`  [EXTRACTED]
  src/components/canvas/CanvasContextMenu.tsx → src/types/turing.ts
- `resetStore()` --calls--> `initRuntimeState()`  [EXTRACTED]
  src/store/store.test.ts → src/engine/simulator.ts
- `AlphabetBuilder()` --indirect_call--> `isPlaybackActive()`  [INFERRED]
  src/components/sidebar/AlphabetBuilder.tsx → src/store/slices/runtimeSlice.ts

## Import Cycles
- None detected.

## Communities (44 total, 10 thin omitted)

### Community 0 - "exporter.ts"
Cohesion: 0.07
Nodes (40): SessionManagerDrawer(), handleExportJSON(), handleImportFile(), cleanId(), compileReportRules(), escapeLatex(), exportProjectToJSON(), exportToLaTeX() (+32 more)

### Community 1 - "useTuringStore.ts"
Cohesion: 0.05
Nodes (71): lucide-react, react, AlphabetBuilder, App(), ConfirmModal, DiagramSettingsModal, ExportModal, SessionManagerDrawer (+63 more)

### Community 2 - "eslint.config.js"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 3 - "overviewScene.ts"
Cohesion: 0.22
Nodes (13): addArrow(), addWire(), DiagramOverview, Props, centerOf(), createOverviewScene(), faceToward(), hitOverview() (+5 more)

### Community 4 - "runTestCase"
Cohesion: 0.18
Nodes (10): advanceMachine(), findChangedInputPosition(), finishAtStepLimit(), getConfiguration(), getConfigurationKey(), getOutputNormalizationWarning(), getRightmostNonBlankPosition(), runTestCase() (+2 more)

### Community 5 - "simulator.ts"
Cohesion: 0.15
Nodes (20): appendVisitedPositions(), findById(), MAX_CALL_STACK_DEPTH, nodeIndexes, noEdges, outgoingEdges(), outgoingIndexes, RuntimeState (+12 more)

### Community 6 - "TuringCanvasInner"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 9 - "compileOperationalDiagramTo4Tuples"
Cohesion: 0.13
Nodes (5): compileOperationalDiagramTo4Tuples(), createGraphSlice(), ruleId(), unique(), getTerminalSourceError()

### Community 11 - "ProjectSession"
Cohesion: 0.23
Nodes (8): binaryCopyProject, EXAMPLE_PROJECTS, importedExamples, normalizedIncrementProject, ProjectSlice, ProjectFormat, ProjectSession, ExportImageOptions

### Community 12 - "turing.ts"
Cohesion: 0.05
Nodes (63): vitest, columns, durations, edges, endHeap, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project (+55 more)

### Community 13 - "wireLayout.ts"
Cohesion: 0.17
Nodes (17): CustomTransitionEdge, anchor(), attachWireEndpoints(), Box, BoxIndex, countOverlaps(), dist(), layoutWires() (+9 more)

### Community 14 - "TuringCanvas.tsx"
Cohesion: 0.12
Nodes (16): react-dom@^18.3.1, react-dom, buttonColors, CanvasContextMenu(), CanvasContextMenuProps, CanvasContextMenuState, MenuButton(), CompactCanvas (+8 more)

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "ExecutionView.tsx"
Cohesion: 0.18
Nodes (17): FIT_VIEW_PADDING, getMinimumCanvasZoom(), LARGE_DIAGRAM_THRESHOLD, LOWEST_ZOOM, MAX_CANVAS_ZOOM, OVERVIEW_ZOOM, defaultEdgeOptions, edgeTypes (+9 more)

### Community 17 - "validator.ts"
Cohesion: 0.22
Nodes (8): handleApplyInputWord(), tokenizeTapeInput(), cachedIssues, RESERVED_SYMBOLS, validateMachine(), renameProjectInputs(), renameTape(), ValidationIssue

### Community 18 - "initRuntimeState"
Cohesion: 0.18
Nodes (5): resetStore(), resetStore(), resetStore(), initRuntimeState(), createProjectSlice()

### Community 19 - "startRectangleSelection"
Cohesion: 0.60
Nodes (5): startRectangleSelection(), cleanup(), onMove(), onUp(), updateRect()

### Community 20 - "package.json"
Cohesion: 0.10
Nodes (26): devDependencies, autoprefixer@^10.4.20, eslint@^10.16.0, jsdom@^25.0.1, postcss@^8.4.49, prettier@^3.10.2, tailwindcss@^3.4.15, @types/dagre@^0.7.52 (+18 more)

### Community 21 - "createGraphSlice"
Cohesion: 0.14
Nodes (14): scripts, build, check, check:graph, dev, format, format:check, lint (+6 more)

### Community 23 - "exportImage.ts"
Cohesion: 0.36
Nodes (4): html-to-image, exportDiagramAsImage(), HtmlToImageOptions, waitForDiagramRouting()

### Community 24 - "types.ts"
Cohesion: 0.28
Nodes (12): zustand, ConfirmModalData, EditorSnapshot, RuleModalData, RulesSlice, RuntimeSlice, SliceCreator, SymbolRename (+4 more)

### Community 25 - "@testing-library/react"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 26 - "wireLayoutReference.ts"
Cohesion: 0.27
Nodes (11): anchor(), Box, dist(), layoutWires(), overlaps(), Point, roundedWire(), segmentBox() (+3 more)

### Community 27 - "slicesAndHooks.test.ts"
Cohesion: 0.29
Nodes (5): getRuntimeStats(), DEFAULT_COSMETIC_SETTINGS, resetStoreToFresh(), CanvasBackgroundVariant, UiSlice

### Community 28 - "TuringCanvasInner"
Cohesion: 0.33
Nodes (6): diffPortRoleMaps(), OperationPreview(), sameWire(), TuringCanvasInner(), placeOperation(), updateInsertionPointer()

### Community 29 - "useTranslation"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 30 - "replaceSymbol"
Cohesion: 0.24
Nodes (4): createRulesSlice(), replaceSymbol(), swap(), swapTape()

### Community 31 - "ports.ts"
Cohesion: 0.20
Nodes (10): dependencies, clsx@^2.1.1, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, @xyflow/react@^12.3.6, zustand@^5.0.1 (+2 more)

### Community 32 - "comprehensive.ui.test.tsx"
Cohesion: 0.16
Nodes (9): createPortRolesStore(), PortInternalsUpdate, PortRoleMap, PortRoles, PortRolesStore, PortRolesValue, positions, Role (+1 more)

### Community 33 - "@xyflow/react"
Cohesion: 0.36
Nodes (4): @xyflow/react, Drag, useCanvasDrag(), useCanvasMeasurements()

### Community 34 - "captureEditorSnapshot"
Cohesion: 0.38
Nodes (3): applyEditorSnapshot(), captureEditorSnapshot(), reverseRename()

### Community 35 - "useKeyboardShortcuts.ts"
Cohesion: 0.53
Nodes (8): handleTapeKeyDown(), getTapeDirection(), handleDebuggerKeyboardShortcut(), isEditorHistoryKey(), isEnterKey(), isPlaybackNavigationKey(), isUnmodified(), useKeyboardShortcuts()

### Community 36 - "VTMCodeInput.tsx"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 277 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useTuringStore` connect `useTuringStore.ts` to `exporter.ts`, `@xyflow/react`, `overviewScene.ts`, `useKeyboardShortcuts.ts`, `createRuntimeSlice`, `compileOperationalDiagramTo4Tuples`, `createUiSlice`, `turing.ts`, `wireLayout.ts`, `TuringCanvas.tsx`, `ExecutionView.tsx`, `initRuntimeState`, `slicesAndHooks.test.ts`, `TuringCanvasInner`, `replaceSymbol`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `exporter.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06988120195667366 - nodes in this community are weakly interconnected._
- **Why does `createUiSlice()` connect `createUiSlice` to `useTuringStore.ts`, `slicesAndHooks.test.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `useTuringStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.052778888444622155 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `turing.ts` to `exporter.ts`, `@xyflow/react`, `useTuringStore.ts`, `VTMCodeInput.tsx`, `ExecutionView.tsx`, `package.json`, `exportImage.ts`, `@testing-library/react`, `slicesAndHooks.test.ts`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `eslint.config.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._