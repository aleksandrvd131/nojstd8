# Graph Report - nojstd8  (2026-12-26)

## Corpus Check
- 100 files · ~96,062 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 6)

## Summary
- 859 nodes · 2392 edges · 44 communities (37 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 22 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `461fd207`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- storage.ts
- useTuringStore
- eslint.config.js
- SubMachineImportModal.tsx
- transpiler.ts
- TuringCanvas.tsx
- TuringCanvasInner
- exporter.ts
- CI Verification Workflow
- overviewScene.ts
- createUiSlice
- initRuntimeState
- turing.ts
- wireLayout.ts
- exportImage.ts
- TypeScript Compiler Configuration
- ExecutionView.tsx
- graphSlice.ts
- useTranslation
- wireLayoutReference.ts
- package.json
- createGraphSlice
- handleHeaderMouseDown
- @xyflow/react
- @testing-library/react
- compileOperationalDiagramTo4Tuples
- OperationNode.tsx
- useTranslation
- HeaderNavbar.tsx
- dependencies
- useDiagramRouting.ts
- perf-graph.ts
- VTMCodeInput.tsx
- VTMCodeInput.tsx
- firefox-bidi.mjs
- useTranslation
- handleHeaderMouseDown
- Pre-Commit Git Hook Script
- useTranslation.ts
- comprehensive.ui.test.tsx
- startRectangleSelection

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 63 edges
2. `useTranslation()` - 57 edges
3. `initRuntimeState()` - 40 edges
4. `react` - 33 edges
5. `isPlaybackActive()` - 32 edges
6. `TuringNode` - 31 edges
7. `useActiveProject()` - 31 edges
8. `createUiSlice()` - 31 edges
9. `TuringCanvasInner()` - 30 edges
10. `TuringEdge` - 28 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `run()` --calls--> `autoLayoutGraph()`  [EXTRACTED]
  scripts/perf-graph.ts → src/utils/autoLayout.ts
- `CustomTransitionEdge` --indirect_call--> `isWildcardRule()`  [INFERRED]
  src/components/canvas/CustomTransitionEdge.tsx → src/engine/transpiler.ts

## Import Cycles
- None detected.

## Communities (44 total, 7 thin omitted)

### Community 0 - "storage.ts"
Cohesion: 0.21
Nodes (11): createDeferredJSONStorage(), clearPending(), flush(), flushKey(), onVisibilityChange(), watchPageExit(), deferredProjectStorage, memoryStorage (+3 more)

### Community 1 - "useTuringStore"
Cohesion: 0.12
Nodes (20): lucide-react, react, NodeInspector(), RuleModal(), ConfirmModal(), BACKGROUND_OPTIONS, DiagramSettingsModal(), inputHeadLabels (+12 more)

### Community 2 - "eslint.config.js"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 3 - "SubMachineImportModal.tsx"
Cohesion: 0.33
Nodes (8): Message, SubMachineImportModal(), handleConfirmDelete(), handleImport(), SUGGESTED_CODES, suggestFunctionCode(), getImportedSubMachineSource(), getProjectFunctionCodeError()

### Community 4 - "transpiler.ts"
Cohesion: 0.06
Nodes (48): handleApplyInputWord(), resetStore(), searchProject, subMachineProject, cleanId(), compileReportRules(), escapeLatex(), exportToLaTeX() (+40 more)

### Community 5 - "TuringCanvas.tsx"
Cohesion: 0.12
Nodes (20): buttonColors, CanvasContextMenu(), CanvasContextMenuProps, CanvasContextMenuState, MenuButton(), CanvasToolbar(), defaultEdgeOptions, edgeTypes (+12 more)

### Community 6 - "TuringCanvasInner"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 7 - "exporter.ts"
Cohesion: 0.16
Nodes (17): SessionManagerDrawer(), handleExportJSON(), handleImportFile(), exportProjectToJSON(), hasCompatibleProjectFormat(), importProjectFromJSON(), isId(), mapProjectEdges() (+9 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 9 - "overviewScene.ts"
Cohesion: 0.21
Nodes (13): addArrow(), addWire(), DiagramOverview, Props, centerOf(), createOverviewScene(), faceToward(), hitOverview() (+5 more)

### Community 11 - "initRuntimeState"
Cohesion: 0.06
Nodes (19): debugTest(), resetStore(), resetStore(), handleTapeKeyDown(), getInputHeadOffset(), getSnapshotHeadPosition(), initRuntimeState(), getTapeDirection() (+11 more)

### Community 12 - "turing.ts"
Cohesion: 0.06
Nodes (66): saveRunAsTest(), advanceMachine(), appendVisitedPositions(), findById(), findChangedInputPosition(), findMismatchTapePosition(), finishAtStepLimit(), getConfiguration() (+58 more)

### Community 13 - "wireLayout.ts"
Cohesion: 0.17
Nodes (17): CustomTransitionEdge, anchor(), attachWireEndpoints(), Box, BoxIndex, countOverlaps(), dist(), layoutWires() (+9 more)

### Community 14 - "exportImage.ts"
Cohesion: 0.36
Nodes (4): html-to-image, exportDiagramAsImage(), HtmlToImageOptions, waitForDiagramRouting()

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "ExecutionView.tsx"
Cohesion: 0.17
Nodes (17): react-dom@^18.3.1, react-dom, FIT_VIEW_PADDING, getMinimumCanvasZoom(), LARGE_DIAGRAM_THRESHOLD, LOWEST_ZOOM, MAX_CANVAS_ZOOM, OVERVIEW_ZOOM (+9 more)

### Community 17 - "graphSlice.ts"
Cohesion: 0.20
Nodes (15): CanvasToolbarProps, nodeBox(), pinnedSide(), sides, edges, nodes, VTMCodePreview, clearCodeInsertionSpace() (+7 more)

### Community 18 - "useTranslation"
Cohesion: 0.18
Nodes (15): ExecutionView(), BatchTestRunner(), handleAddTest(), resetTestForm(), MismatchWriter(), OutputColumn, OutputMismatch(), TestFailure() (+7 more)

### Community 19 - "wireLayoutReference.ts"
Cohesion: 0.16
Nodes (17): anchor(), Box, dist(), layoutWires(), overlaps(), Point, roundedWire(), segmentBox() (+9 more)

### Community 20 - "package.json"
Cohesion: 0.11
Nodes (25): devDependencies, autoprefixer@^10.4.20, eslint@^10.16.0, jsdom@^25.0.1, postcss@^8.4.49, prettier@^3.10.2, tailwindcss@^3.4.15, @types/dagre@^0.7.52 (+17 more)

### Community 21 - "createGraphSlice"
Cohesion: 0.13
Nodes (15): scripts, build, check, check:graph, dev, format, format:check, lint (+7 more)

### Community 23 - "@xyflow/react"
Cohesion: 0.36
Nodes (4): @xyflow/react, Drag, useCanvasDrag(), useCanvasMeasurements()

### Community 25 - "@testing-library/react"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 27 - "compileOperationalDiagramTo4Tuples"
Cohesion: 0.06
Nodes (19): compileOperationalDiagramTo4Tuples(), binaryCopyProject, importedExamples, normalizedIncrementProject, refreshBundledNormalizedIncrement(), applyEditorSnapshot(), captureEditorSnapshot(), capturePositions() (+11 more)

### Community 28 - "OperationNode.tsx"
Cohesion: 0.25
Nodes (9): clsx@^2.1.1, clsx, NodePorts(), OperationNode, OperationNodeCard, OperationNodeCardProps, ReadOnlyDiagram, OPERATION_NODE_WIDTH (+1 more)

### Community 29 - "useTranslation"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 30 - "HeaderNavbar.tsx"
Cohesion: 0.19
Nodes (9): DiagnosticsPanel(), handleIssueClick(), navigateToNode(), navigateToSubMachine(), checkBadges, HeaderNavbar(), NewYearBadge(), validateMachineCached() (+1 more)

### Community 31 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, @xyflow/react@^12.3.6, zustand@^5.0.1, dagre (+1 more)

### Community 33 - "useDiagramRouting.ts"
Cohesion: 0.26
Nodes (9): DiagramRoutingInput, DiagramRoutingOutput, emptyConflicts, emptyRoles, FakeWorker, useDiagramRouting(), resolvePorts(), RoutingNode (+1 more)

### Community 34 - "perf-graph.ts"
Cohesion: 0.12
Nodes (12): columns, durations, edges, endHeap, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run() (+4 more)

### Community 35 - "VTMCodeInput.tsx"
Cohesion: 0.29
Nodes (3): EXAMPLES, Message, VTMCodeInput()

### Community 36 - "VTMCodeInput.tsx"
Cohesion: 0.22
Nodes (6): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vitest@^2.1.9, vite, @vitejs/plugin-react, vitest

### Community 37 - "firefox-bidi.mjs"
Cohesion: 0.24
Nodes (6): dense, hideLabels, profile, size, snow, connectFirefox()

### Community 38 - "useTranslation"
Cohesion: 0.22
Nodes (12): AlphabetBuilder, App(), ConfirmModal, DiagramSettingsModal, ExportModal, SessionManagerDrawer, SubMachineImportModal, BreakpointPreview() (+4 more)

### Community 47 - "useTranslation.ts"
Cohesion: 0.27
Nodes (8): english, messages, escapeRegExp(), interpolate(), makeTranslator(), messagePatterns, translateMessageEnglish(), translators

### Community 49 - "comprehensive.ui.test.tsx"
Cohesion: 0.16
Nodes (12): CanvasEdgeLabels, createPortRolesStore(), diffPortRoleMaps(), getSignature(), PortInternalsUpdate, PortRoleMap, PortRoles, PortRolesStore (+4 more)

### Community 52 - "startRectangleSelection"
Cohesion: 0.60
Nodes (5): startRectangleSelection(), cleanup(), onMove(), onUp(), updateRect()

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 292 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useTuringStore` connect `useTuringStore` to `SubMachineImportModal.tsx`, `transpiler.ts`, `TuringCanvas.tsx`, `exporter.ts`, `overviewScene.ts`, `createUiSlice`, `initRuntimeState`, `turing.ts`, `wireLayout.ts`, `ExecutionView.tsx`, `useTranslation`, `@xyflow/react`, `compileOperationalDiagramTo4Tuples`, `OperationNode.tsx`, `HeaderNavbar.tsx`, `perf-graph.ts`, `VTMCodeInput.tsx`, `useTranslation`, `useTranslation.ts`, `comprehensive.ui.test.tsx`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `isPlaybackActive()` (e.g. with `TuringCanvasInner()` and `DiagnosticsPanel()`) actually correct?**
  _`isPlaybackActive()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `useTuringStore` be split into smaller, more focused modules?**
  _Cohesion score 0.11738648947951273 - nodes in this community are weakly interconnected._
- **Why does `createUiSlice()` connect `createUiSlice` to `useTuringStore`, `turing.ts`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Should `eslint.config.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `VTMCodeInput.tsx` to `storage.ts`, `useDiagramRouting.ts`, `useTuringStore`, `transpiler.ts`, `overviewScene.ts`, `turing.ts`, `exportImage.ts`, `ExecutionView.tsx`, `comprehensive.ui.test.tsx`, `graphSlice.ts`, `wireLayoutReference.ts`, `package.json`, `@xyflow/react`, `@testing-library/react`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._