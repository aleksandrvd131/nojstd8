# Graph Report - nojstd8  (2026-12-18)

## Corpus Check
- 93 files · ~80,616 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 6)

## Summary
- 763 nodes · 2064 edges · 40 communities (32 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6640e442`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- slicesAndHooks.test.ts
- exporter.ts
- eslint.config.js
- wireLayout.ts
- devDependencies
- createRuntimeSlice
- TuringCanvasInner
- perf-graph.ts
- CI Verification Workflow
- types.ts
- useTuringStore.ts
- resolvePorts
- transpiler.ts
- simulator.ts
- initRuntimeState
- TypeScript Compiler Configuration
- turing.ts
- eslint.config.js
- compileOperationalDiagramTo4Tuples
- setup.ts
- package.json
- createGraphSlice
- startRectangleSelection
- browser-smoke.mjs
- validator.ts
- engine.test.ts
- exportImage.ts
- nodeBox
- transpiler.ts
- ports.ts
- slicesAndHooks.test.ts
- ports.ts
- TuringCanvas.tsx
- VTMCodeInput.tsx
- handleHeaderMouseDown
- .pasteSelectedNodes
- Pre-Commit Git Hook Script

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 58 edges
2. `useTranslation()` - 48 edges
3. `initRuntimeState()` - 37 edges
4. `TuringCanvasInner()` - 32 edges
5. `react` - 32 edges
6. `TuringNode` - 30 edges
7. `createUiSlice()` - 30 edges
8. `TuringEdge` - 27 edges
9. `useActiveProject()` - 25 edges
10. `ProjectSession` - 25 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `run()` --calls--> `autoLayoutGraph()`  [EXTRACTED]
  scripts/perf-graph.ts → src/utils/autoLayout.ts
- `TuringCanvasInner()` --indirect_call--> `isPlaybackActive()`  [INFERRED]
  src/components/canvas/TuringCanvas.tsx → src/store/slices/runtimeSlice.ts

## Import Cycles
- None detected.

## Communities (40 total, 8 thin omitted)

### Community 0 - "slicesAndHooks.test.ts"
Cohesion: 0.11
Nodes (24): SessionManagerDrawer(), handleExportJSON(), handleImportFile(), handleTapeKeyDown(), getTapeDirection(), handleDebuggerKeyboardShortcut(), isEditorHistoryKey(), isEnterKey() (+16 more)

### Community 1 - "exporter.ts"
Cohesion: 0.17
Nodes (21): cleanId(), compileReportRules(), escapeLatex(), exportProjectToJSON(), exportToLaTeX(), exportToMarkdown(), exportToPlantUML(), exportToTikZ() (+13 more)

### Community 2 - "eslint.config.js"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 3 - "wireLayout.ts"
Cohesion: 0.16
Nodes (16): CompactCanvas, anchor(), Box, BoxIndex, countOverlaps(), dist(), layoutWires(), overlaps() (+8 more)

### Community 5 - "createRuntimeSlice"
Cohesion: 0.11
Nodes (4): stepBackMachine(), createRulesSlice(), createRuntimeSlice(), isPlaybackActive()

### Community 6 - "TuringCanvasInner"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 7 - "perf-graph.ts"
Cohesion: 0.11
Nodes (14): columns, durations, edges, endHeap, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run() (+6 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 9 - "types.ts"
Cohesion: 0.20
Nodes (15): DEFAULT_COSMETIC_SETTINGS, CanvasBackgroundVariant, ConfirmModalData, EditorSnapshot, RuleModalData, RulesSlice, RuntimeSlice, SliceCreator (+7 more)

### Community 10 - "useTuringStore.ts"
Cohesion: 0.06
Nodes (60): lucide-react, react, AlphabetBuilder, App(), ConfirmModal, DiagramSettingsModal, ExportModal, SessionManagerDrawer (+52 more)

### Community 11 - "resolvePorts"
Cohesion: 0.26
Nodes (9): DiagramRoutingInput, DiagramRoutingOutput, emptyConflicts, emptyRoles, FakeWorker, useDiagramRouting(), resolvePorts(), RoutingNode (+1 more)

### Community 12 - "transpiler.ts"
Cohesion: 0.22
Nodes (8): MAX_CALL_STACK_DEPTH, buildVTMCodeFragment(), compileVTMCode(), compileVTMCodeToNodesAndEdges(), createVTMCodeTransition(), parseVTMCodeDetailed(), prepareVTMCode(), resolveVTMCode()

### Community 13 - "simulator.ts"
Cohesion: 0.12
Nodes (26): advanceMachine(), appendVisitedPositions(), findById(), findChangedInputPosition(), finishAtStepLimit(), getConfiguration(), getConfigurationKey(), getOutputNormalizationWarning() (+18 more)

### Community 14 - "initRuntimeState"
Cohesion: 0.17
Nodes (6): resetStore(), resetStore(), resetStore(), initRuntimeState(), createProjectSlice(), resetStore()

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "turing.ts"
Cohesion: 0.21
Nodes (13): vitest, CanvasToolbar(), CanvasToolbarProps, pinnedSide(), edges, nodes, buildSubMachineImport(), GraphSlice (+5 more)

### Community 17 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 18 - "compileOperationalDiagramTo4Tuples"
Cohesion: 0.11
Nodes (8): compileOperationalDiagramTo4Tuples(), applyEditorSnapshot(), captureEditorSnapshot(), createGraphSlice(), ruleId(), unique(), getTerminalSourceError(), reverseRename()

### Community 19 - "setup.ts"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 20 - "package.json"
Cohesion: 0.10
Nodes (26): devDependencies, autoprefixer@^10.4.20, eslint@^10.16.0, jsdom@^25.0.1, postcss@^8.4.49, prettier@^3.10.2, tailwindcss@^3.4.15, @types/dagre@^0.7.52 (+18 more)

### Community 21 - "createGraphSlice"
Cohesion: 0.14
Nodes (14): scripts, build, check, check:graph, dev, format, format:check, lint (+6 more)

### Community 22 - "startRectangleSelection"
Cohesion: 0.60
Nodes (5): startRectangleSelection(), cleanup(), onMove(), onUp(), updateRect()

### Community 24 - "validator.ts"
Cohesion: 0.18
Nodes (9): handleApplyInputWord(), tokenizeTapeInput(), isWildcardRule(), cachedIssues, RESERVED_SYMBOLS, validateMachine(), renameProjectInputs(), renameTape() (+1 more)

### Community 25 - "engine.test.ts"
Cohesion: 0.24
Nodes (6): searchProject, subMachineProject, DEMO_PROJECT_3, FourTupleRule, ProjectFormat, ProjectSession

### Community 26 - "exportImage.ts"
Cohesion: 0.26
Nodes (7): html-to-image, ProjectSlice, VTM_PROJECT_FORMAT, exportDiagramAsImage(), ExportImageOptions, HtmlToImageOptions, waitForDiagramRouting()

### Community 27 - "nodeBox"
Cohesion: 0.24
Nodes (12): anchor(), Box, dist(), layoutWires(), overlaps(), Point, roundedWire(), segmentBox() (+4 more)

### Community 28 - "transpiler.ts"
Cohesion: 0.26
Nodes (9): appendOperationalRules(), findMatchingOperationalEdge(), findMatchingOperationalRule(), ParseVTMCodeResult, VTMCodePreview, AlphabetConfig, MAX_OPERATION_REPEAT, operationRepeatCount() (+1 more)

### Community 29 - "ports.ts"
Cohesion: 0.20
Nodes (10): PortRolesStore, End, Endpoint, ends, normals, Point, PortEdge, Role (+2 more)

### Community 30 - "slicesAndHooks.test.ts"
Cohesion: 0.29
Nodes (3): EXAMPLE_PROJECTS, getRuntimeStats(), resetStoreToFresh()

### Community 31 - "ports.ts"
Cohesion: 0.15
Nodes (13): dependencies, clsx@^2.1.1, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6 (+5 more)

### Community 34 - "TuringCanvas.tsx"
Cohesion: 0.06
Nodes (52): @xyflow/react, CanvasContextMenu(), CanvasContextMenuProps, CanvasContextMenuState, FIT_VIEW_PADDING, getMinimumCanvasZoom(), MAX_CANVAS_ZOOM, addArrow() (+44 more)

### Community 36 - "VTMCodeInput.tsx"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 265 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useTuringStore` connect `useTuringStore.ts` to `slicesAndHooks.test.ts`, `exporter.ts`, `TuringCanvas.tsx`, `wireLayout.ts`, `devDependencies`, `createRuntimeSlice`, `perf-graph.ts`, `initRuntimeState`, `compileOperationalDiagramTo4Tuples`, `engine.test.ts`, `slicesAndHooks.test.ts`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `slicesAndHooks.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10756302521008404 - nodes in this community are weakly interconnected._
- **Why does `createUiSlice()` connect `devDependencies` to `types.ts`, `useTuringStore.ts`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `eslint.config.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `turing.ts` to `slicesAndHooks.test.ts`, `TuringCanvas.tsx`, `VTMCodeInput.tsx`, `useTuringStore.ts`, `resolvePorts`, `transpiler.ts`, `setup.ts`, `package.json`, `engine.test.ts`, `exportImage.ts`, `nodeBox`, `slicesAndHooks.test.ts`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._