# Graph Report - nojstd8  (2026-12-18)

## Corpus Check
- 95 files · ~85,235 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 6)

## Summary
- 784 nodes · 2165 edges · 42 communities (34 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3302ab15`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- slicesAndHooks.test.ts
- useTuringStore.ts
- eslint.config.js
- overviewScene.ts
- nojstd — Turing machine diagram editor
- simulator.ts
- TuringCanvasInner
- createRuntimeSlice
- CI Verification Workflow
- compileOperationalDiagramTo4Tuples
- createUiSlice
- CustomTransitionEdge.tsx
- transpiler.ts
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
- turing.ts
- @testing-library/react
- wireLayoutReference.ts
- ports.ts
- TuringCanvasInner
- useTranslation
- replaceSymbol
- ports.ts
- comprehensive.ui.test.tsx
- vitest
- .pasteSelectedNodes
- useKeyboardShortcuts.ts
- VTMCodeInput.tsx
- handleHeaderMouseDown
- Pre-Commit Git Hook Script

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 61 edges
2. `useTranslation()` - 52 edges
3. `initRuntimeState()` - 38 edges
4. `react` - 33 edges
5. `TuringNode` - 32 edges
6. `createUiSlice()` - 30 edges
7. `TuringCanvasInner()` - 29 edges
8. `TuringEdge` - 28 edges
9. `useActiveProject()` - 27 edges
10. `compileOperationalDiagramTo4Tuples()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `CustomTransitionEdge` --indirect_call--> `isWildcardRule()`  [INFERRED]
  src/components/canvas/CustomTransitionEdge.tsx → src/engine/transpiler.ts
- `TuringCanvasInner()` --indirect_call--> `isPlaybackActive()`  [INFERRED]
  src/components/canvas/TuringCanvas.tsx → src/store/slices/runtimeSlice.ts

## Import Cycles
- None detected.

## Communities (42 total, 8 thin omitted)

### Community 0 - "slicesAndHooks.test.ts"
Cohesion: 0.12
Nodes (14): SessionManagerDrawer(), handleExportJSON(), DEMO_PROJECT_3, INITIAL_PROJECTS, createDeferredJSONStorage(), flushKey(), deferredProjectStorage, hasStoragePersistError() (+6 more)

### Community 1 - "useTuringStore.ts"
Cohesion: 0.05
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

### Community 5 - "simulator.ts"
Cohesion: 0.06
Nodes (51): html-to-image, zustand, advanceMachine(), appendVisitedPositions(), findById(), findChangedInputPosition(), getConfiguration(), getConfigurationKey() (+43 more)

### Community 6 - "TuringCanvasInner"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 7 - "createRuntimeSlice"
Cohesion: 0.15
Nodes (3): createRuntimeSlice(), runBatch(), isPlaybackActive()

### Community 8 - "CI Verification Workflow"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 9 - "compileOperationalDiagramTo4Tuples"
Cohesion: 0.12
Nodes (5): compileOperationalDiagramTo4Tuples(), applyEditorSnapshot(), captureEditorSnapshot(), createGraphSlice(), buildSubMachineImport()

### Community 11 - "CustomTransitionEdge.tsx"
Cohesion: 0.25
Nodes (8): clsx@^2.1.1, clsx, CompactCanvas, OperationNodeCardProps, ReadOnlyDiagram, OPERATION_NODE_WIDTH, EdgeRuleItem, OperationNodeData

### Community 12 - "transpiler.ts"
Cohesion: 0.08
Nodes (42): handleImportFile(), handleApplyInputWord(), resetStore(), searchProject, subMachineProject, cleanId(), compileReportRules(), escapeLatex() (+34 more)

### Community 13 - "wireLayout.ts"
Cohesion: 0.19
Nodes (14): CustomTransitionEdge, anchor(), attachWireEndpoints(), Box, BoxIndex, countOverlaps(), dist(), layoutWires() (+6 more)

### Community 14 - "TuringCanvas.tsx"
Cohesion: 0.12
Nodes (18): react-dom@^18.3.1, react-dom, buttonColors, CanvasContextMenu(), CanvasContextMenuProps, CanvasContextMenuState, MenuButton(), OperationNode (+10 more)

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "ExecutionView.tsx"
Cohesion: 0.19
Nodes (16): @xyflow/react, FIT_VIEW_PADDING, getMinimumCanvasZoom(), LARGE_DIAGRAM_THRESHOLD, LOWEST_ZOOM, MAX_CANVAS_ZOOM, OVERVIEW_ZOOM, defaultEdgeOptions (+8 more)

### Community 17 - "useDiagramRouting.ts"
Cohesion: 0.20
Nodes (10): DiagramRoutingInput, DiagramRoutingOutput, emptyConflicts, emptyRoles, FakeWorker, useDiagramRouting(), resolvePorts(), RoutingNode (+2 more)

### Community 18 - "initRuntimeState"
Cohesion: 0.20
Nodes (4): resetStore(), resetStore(), initRuntimeState(), createProjectSlice()

### Community 19 - "startRectangleSelection"
Cohesion: 0.60
Nodes (5): startRectangleSelection(), cleanup(), onMove(), onUp(), updateRect()

### Community 20 - "package.json"
Cohesion: 0.10
Nodes (26): devDependencies, autoprefixer@^10.4.20, eslint@^10.16.0, jsdom@^25.0.1, postcss@^8.4.49, prettier@^3.10.2, tailwindcss@^3.4.15, @types/dagre@^0.7.52 (+18 more)

### Community 21 - "createGraphSlice"
Cohesion: 0.14
Nodes (14): scripts, build, check, check:graph, dev, format, format:check, lint (+6 more)

### Community 23 - "perf-graph.ts"
Cohesion: 0.13
Nodes (12): columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run(), samples (+4 more)

### Community 24 - "turing.ts"
Cohesion: 0.24
Nodes (12): CanvasToolbarProps, EditorSnapshot, GraphSlice, CodeOperation, FourTupleRule, FourTupleSubMode, OperationalNodeType, SubMachine (+4 more)

### Community 25 - "@testing-library/react"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 26 - "wireLayoutReference.ts"
Cohesion: 0.23
Nodes (13): anchor(), Box, dist(), layoutWires(), overlaps(), Point, roundedWire(), segmentBox() (+5 more)

### Community 27 - "ports.ts"
Cohesion: 0.19
Nodes (12): CanvasToolbar(), PortRolesStore, End, Endpoint, ends, pinnedSide(), Point, PortEdge (+4 more)

### Community 28 - "TuringCanvasInner"
Cohesion: 0.28
Nodes (6): sameWire(), TuringCanvasInner(), placeOperation(), updateInsertionPointer(), Drag, useCanvasDrag()

### Community 29 - "useTranslation"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 30 - "replaceSymbol"
Cohesion: 0.24
Nodes (4): createRulesSlice(), replaceSymbol(), swap(), swapTape()

### Community 31 - "ports.ts"
Cohesion: 0.25
Nodes (8): dependencies, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, @xyflow/react@^12.3.6, zustand@^5.0.1, dagre

### Community 32 - "comprehensive.ui.test.tsx"
Cohesion: 0.21
Nodes (9): createPortRolesStore(), diffPortRoleMaps(), NodePorts(), PortInternalsUpdate, PortRoleMap, PortRoles, PortRolesValue, portSignature() (+1 more)

### Community 33 - "vitest"
Cohesion: 0.33
Nodes (4): vitest, useCanvasMeasurements(), edges, nodes

### Community 35 - "useKeyboardShortcuts.ts"
Cohesion: 0.53
Nodes (8): handleTapeKeyDown(), getTapeDirection(), handleDebuggerKeyboardShortcut(), isEditorHistoryKey(), isEnterKey(), isPlaybackNavigationKey(), isUnmodified(), useKeyboardShortcuts()

### Community 36 - "VTMCodeInput.tsx"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 278 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useTuringStore` connect `useTuringStore.ts` to `comprehensive.ui.test.tsx`, `vitest`, `slicesAndHooks.test.ts`, `overviewScene.ts`, `useKeyboardShortcuts.ts`, `simulator.ts`, `createRuntimeSlice`, `compileOperationalDiagramTo4Tuples`, `createUiSlice`, `CustomTransitionEdge.tsx`, `transpiler.ts`, `wireLayout.ts`, `TuringCanvas.tsx`, `ExecutionView.tsx`, `initRuntimeState`, `perf-graph.ts`, `TuringCanvasInner`, `replaceSymbol`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `slicesAndHooks.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11692307692307692 - nodes in this community are weakly interconnected._
- **Why does `createUiSlice()` connect `createUiSlice` to `useTuringStore.ts`, `simulator.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `useTuringStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.053673163418290856 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `comprehensive.ui.test.tsx`, `useTuringStore.ts`, `slicesAndHooks.test.ts`, `VTMCodeInput.tsx`, `simulator.ts`, `transpiler.ts`, `wireLayout.ts`, `ExecutionView.tsx`, `useDiagramRouting.ts`, `package.json`, `turing.ts`, `@testing-library/react`, `TuringCanvasInner`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `eslint.config.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._