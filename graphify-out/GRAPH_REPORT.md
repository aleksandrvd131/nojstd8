# Graph Report - nojstd8  (2026-12-17)

## Corpus Check
- 95 files · ~83,073 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 6)

## Summary
- 772 nodes · 2120 edges · 41 communities (31 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4900cf4e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- slicesAndHooks.test.ts
- useTuringStore.ts
- eslint.config.js
- overviewScene.ts
- nojstd — Turing machine diagram editor
- vitest
- TuringCanvasInner
- createRuntimeSlice
- CI Verification Workflow
- compileOperationalDiagramTo4Tuples
- createUiSlice
- appendOperationalRules
- turing.ts
- wireLayout.ts
- TuringCanvas.tsx
- TypeScript Compiler Configuration
- ExecutionView.tsx
- useDiagramRouting.ts
- initRuntimeState
- startRectangleSelection
- package.json
- createGraphSlice
- handleHeaderMouseDown
- perf-graph.ts
- nodeBox
- @testing-library/react
- wireLayoutReference.ts
- ports.ts
- TuringCanvasInner
- useTranslation
- replaceSymbol
- ports.ts
- NodePorts.tsx
- @xyflow/react
- .pasteSelectedNodes
- VTMCodeInput.tsx
- handleHeaderMouseDown
- Pre-Commit Git Hook Script

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 60 edges
2. `useTranslation()` - 52 edges
3. `initRuntimeState()` - 37 edges
4. `react` - 33 edges
5. `TuringNode` - 32 edges
6. `createUiSlice()` - 30 edges
7. `TuringCanvasInner()` - 29 edges
8. `TuringEdge` - 28 edges
9. `useActiveProject()` - 27 edges
10. `compileOperationalDiagramTo4Tuples()` - 24 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `autoLayoutGraph()`  [EXTRACTED]
  scripts/perf-graph.ts → src/utils/autoLayout.ts
- `CustomTransitionEdge` --indirect_call--> `isWildcardRule()`  [INFERRED]
  src/components/canvas/CustomTransitionEdge.tsx → src/engine/transpiler.ts

## Import Cycles
- None detected.

## Communities (41 total, 10 thin omitted)

### Community 0 - "slicesAndHooks.test.ts"
Cohesion: 0.07
Nodes (29): SessionManagerDrawer(), handleExportJSON(), handleImportFile(), handleTapeKeyDown(), getTapeDirection(), handleDebuggerKeyboardShortcut(), isEditorHistoryKey(), isEnterKey() (+21 more)

### Community 1 - "useTuringStore.ts"
Cohesion: 0.06
Nodes (68): lucide-react, react, AlphabetBuilder, App(), ConfirmModal, DiagramSettingsModal, ExportModal, SessionManagerDrawer (+60 more)

### Community 2 - "eslint.config.js"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 3 - "overviewScene.ts"
Cohesion: 0.20
Nodes (14): addArrow(), addWire(), DiagramOverview, Props, centerOf(), createOverviewScene(), faceToward(), hitOverview() (+6 more)

### Community 4 - "nojstd — Turing machine diagram editor"
Cohesion: 0.25
Nodes (7): Features, Getting started, Importing and exporting diagrams, License, nojstd — Turing machine diagram editor, Project structure, Simulation limits

### Community 5 - "vitest"
Cohesion: 0.33
Nodes (5): vitest@^2.1.9, html-to-image, vitest, exportDiagramAsImage(), waitForDiagramRouting()

### Community 6 - "TuringCanvasInner"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 9 - "compileOperationalDiagramTo4Tuples"
Cohesion: 0.11
Nodes (6): compileOperationalDiagramTo4Tuples(), applyEditorSnapshot(), captureEditorSnapshot(), createGraphSlice(), getTerminalSourceError(), buildSubMachineImport()

### Community 12 - "turing.ts"
Cohesion: 0.05
Nodes (93): CanvasToolbarProps, OperationNodeCardProps, handleApplyInputWord(), searchProject, subMachineProject, cleanId(), compileReportRules(), escapeLatex() (+85 more)

### Community 13 - "wireLayout.ts"
Cohesion: 0.20
Nodes (13): anchor(), attachWireEndpoints(), Box, BoxIndex, countOverlaps(), dist(), layoutWires(), overlaps() (+5 more)

### Community 14 - "TuringCanvas.tsx"
Cohesion: 0.13
Nodes (15): react-dom@^18.3.1, react-dom, buttonColors, CanvasContextMenu(), CanvasContextMenuProps, CanvasContextMenuState, MenuButton(), defaultEdgeOptions (+7 more)

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "ExecutionView.tsx"
Cohesion: 0.20
Nodes (15): FIT_VIEW_PADDING, getMinimumCanvasZoom(), LARGE_DIAGRAM_THRESHOLD, LOWEST_ZOOM, MAX_CANVAS_ZOOM, OVERVIEW_ZOOM, defaultEdgeOptions, edgeTypes (+7 more)

### Community 17 - "useDiagramRouting.ts"
Cohesion: 0.26
Nodes (9): DiagramRoutingInput, DiagramRoutingOutput, emptyConflicts, emptyRoles, FakeWorker, useDiagramRouting(), resolvePorts(), RoutingNode (+1 more)

### Community 18 - "initRuntimeState"
Cohesion: 0.18
Nodes (5): resetStore(), resetStore(), resetStore(), initRuntimeState(), createProjectSlice()

### Community 19 - "startRectangleSelection"
Cohesion: 0.60
Nodes (5): startRectangleSelection(), cleanup(), onMove(), onUp(), updateRect()

### Community 20 - "package.json"
Cohesion: 0.11
Nodes (25): devDependencies, autoprefixer@^10.4.20, eslint@^10.16.0, jsdom@^25.0.1, postcss@^8.4.49, prettier@^3.10.2, tailwindcss@^3.4.15, @types/dagre@^0.7.52 (+17 more)

### Community 21 - "createGraphSlice"
Cohesion: 0.14
Nodes (14): scripts, build, check, check:graph, dev, format, format:check, lint (+6 more)

### Community 23 - "perf-graph.ts"
Cohesion: 0.14
Nodes (10): columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run(), samples (+2 more)

### Community 24 - "nodeBox"
Cohesion: 0.23
Nodes (7): nodeBox(), edges, nodes, findFeedbackEdgeIds(), clearCodeInsertionSpace(), autoLayoutGraph(), computeNonOverlappingPosition()

### Community 25 - "@testing-library/react"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 26 - "wireLayoutReference.ts"
Cohesion: 0.27
Nodes (11): anchor(), Box, dist(), layoutWires(), overlaps(), Point, roundedWire(), segmentBox() (+3 more)

### Community 27 - "ports.ts"
Cohesion: 0.24
Nodes (9): CanvasToolbar(), End, Endpoint, ends, OPERATION_NODE_WIDTH, pinnedSide(), Point, PortEdge (+1 more)

### Community 28 - "TuringCanvasInner"
Cohesion: 0.20
Nodes (6): createPortRolesStore(), OperationPreview(), sameWire(), TuringCanvasInner(), placeOperation(), updateInsertionPointer()

### Community 29 - "useTranslation"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 30 - "replaceSymbol"
Cohesion: 0.24
Nodes (4): createRulesSlice(), replaceSymbol(), swap(), swapTape()

### Community 31 - "ports.ts"
Cohesion: 0.18
Nodes (11): dependencies, clsx@^2.1.1, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, @xyflow/react@^12.3.6, zustand@^5.0.1 (+3 more)

### Community 32 - "NodePorts.tsx"
Cohesion: 0.24
Nodes (9): diffPortRoleMaps(), PortInternalsUpdate, PortRoleMap, PortRoles, PortRolesStore, PortRolesValue, positions, Role (+1 more)

### Community 33 - "@xyflow/react"
Cohesion: 0.36
Nodes (4): @xyflow/react, Drag, useCanvasDrag(), useCanvasMeasurements()

### Community 36 - "VTMCodeInput.tsx"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 274 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useTuringStore` connect `useTuringStore.ts` to `slicesAndHooks.test.ts`, `@xyflow/react`, `overviewScene.ts`, `createRuntimeSlice`, `compileOperationalDiagramTo4Tuples`, `createUiSlice`, `turing.ts`, `TuringCanvas.tsx`, `ExecutionView.tsx`, `initRuntimeState`, `perf-graph.ts`, `TuringCanvasInner`, `replaceSymbol`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `slicesAndHooks.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06914893617021277 - nodes in this community are weakly interconnected._
- **Why does `createUiSlice()` connect `createUiSlice` to `slicesAndHooks.test.ts`, `useTuringStore.ts`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `useTuringStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05560224089635854 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `slicesAndHooks.test.ts`, `@xyflow/react`, `useTuringStore.ts`, `VTMCodeInput.tsx`, `turing.ts`, `wireLayout.ts`, `ExecutionView.tsx`, `useDiagramRouting.ts`, `package.json`, `nodeBox`, `@testing-library/react`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `eslint.config.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._