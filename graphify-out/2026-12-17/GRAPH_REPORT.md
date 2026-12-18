# Graph Report - nojstd8  (2026-12-17)

## Corpus Check
- 92 files · ~80,372 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 6)

## Summary
- 754 nodes · 2024 edges · 32 communities (25 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6640e442`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- SessionManagerDrawer.tsx
- useTuringStore.ts
- eslint.config.js
- TuringCanvas.tsx
- nojstd — Turing machine diagram editor
- types.ts
- TuringCanvasInner
- initRuntimeState
- CI Verification Workflow
- transpiler.ts
- createUiSlice
- transpiler.ts
- simulator.ts
- Tailwind & Test DevDependencies
- engine.test.ts
- TypeScript Compiler Configuration
- exporter.ts
- turing.ts
- exampleProjects.ts
- startRectangleSelection
- package.json
- createGraphSlice
- handleHeaderMouseDown
- @testing-library/react
- useTranslation
- ports.ts
- VTMCodeInput.tsx
- handleHeaderMouseDown
- Pre-Commit Git Hook Script

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 57 edges
2. `useTranslation()` - 46 edges
3. `initRuntimeState()` - 37 edges
4. `react` - 31 edges
5. `TuringNode` - 31 edges
6. `createUiSlice()` - 30 edges
7. `TuringCanvasInner()` - 29 edges
8. `TuringEdge` - 27 edges
9. `useActiveProject()` - 25 edges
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
- `CanvasContextMenuProps` --references--> `OperationalNodeType`  [EXTRACTED]
  src/components/canvas/CanvasContextMenu.tsx → src/types/turing.ts

## Import Cycles
- None detected.

## Communities (32 total, 7 thin omitted)

### Community 0 - "SessionManagerDrawer.tsx"
Cohesion: 0.19
Nodes (8): createDeferredJSONStorage(), flushKey(), deferredProjectStorage, memoryStorage, parseStoredJSON(), safeStorage, storagePersistListeners, subscribeStoragePersistError()

### Community 1 - "useTuringStore.ts"
Cohesion: 0.05
Nodes (65): lucide-react, react, AlphabetBuilder, App(), ConfirmModal, DiagramSettingsModal, ExportModal, SessionManagerDrawer (+57 more)

### Community 2 - "eslint.config.js"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 3 - "TuringCanvas.tsx"
Cohesion: 0.06
Nodes (54): @xyflow/react, buttonColors, CanvasContextMenu(), CanvasContextMenuProps, CanvasContextMenuState, MenuButton(), CanvasToolbar(), FIT_VIEW_PADDING (+46 more)

### Community 4 - "nojstd — Turing machine diagram editor"
Cohesion: 0.25
Nodes (7): Features, Getting started, Importing and exporting diagrams, License, nojstd — Turing machine diagram editor, Project structure, Simulation limits

### Community 5 - "types.ts"
Cohesion: 0.11
Nodes (25): zustand@^5.0.1, html-to-image, zustand, VTMCodePreview, DEFAULT_COSMETIC_SETTINGS, CanvasBackgroundVariant, ConfirmModalData, EditorSnapshot (+17 more)

### Community 6 - "TuringCanvasInner"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 7 - "initRuntimeState"
Cohesion: 0.07
Nodes (16): resetStore(), resetStore(), handleApplyInputWord(), resetStore(), initRuntimeState(), tokenizeTapeInput(), createProjectSlice(), createRulesSlice() (+8 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 9 - "transpiler.ts"
Cohesion: 0.06
Nodes (35): columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run(), samples (+27 more)

### Community 11 - "transpiler.ts"
Cohesion: 0.12
Nodes (17): MAX_CALL_STACK_DEPTH, appendOperationalRules(), compileVTMCode(), compileVTMCodeToNodesAndEdges(), findMatchingOperationalEdge(), isWildcardRule(), parseVTMCodeDetailed(), ParseVTMCodeResult (+9 more)

### Community 12 - "simulator.ts"
Cohesion: 0.12
Nodes (20): advanceMachine(), appendVisitedPositions(), findById(), findChangedInputPosition(), getConfiguration(), getConfigurationKey(), getOutputNormalizationWarning(), getRightmostNonBlankPosition() (+12 more)

### Community 13 - "Tailwind & Test DevDependencies"
Cohesion: 0.07
Nodes (41): DiagramRoutingInput, DiagramRoutingOutput, PortRolesStore, emptyConflicts, emptyRoles, FakeWorker, useDiagramRouting(), anchor() (+33 more)

### Community 14 - "engine.test.ts"
Cohesion: 0.22
Nodes (14): vitest, handleTapeKeyDown(), searchProject, subMachineProject, getTapeDirection(), handleDebuggerKeyboardShortcut(), isEditorHistoryKey(), isEnterKey() (+6 more)

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "exporter.ts"
Cohesion: 0.31
Nodes (12): cleanId(), compileReportRules(), escapeLatex(), exportToLaTeX(), exportToMarkdown(), exportToPlantUML(), exportToTikZ(), latexNodeLabel() (+4 more)

### Community 17 - "turing.ts"
Cohesion: 0.25
Nodes (11): RuntimeState, stepBackMachine(), RuntimeSlice, CallStackFrame, CodeOperation, ExecutionConfiguration, ExecutionSnapshot, ExecutionStep (+3 more)

### Community 18 - "exampleProjects.ts"
Cohesion: 0.33
Nodes (3): handleImportFile(), importProjectFromJSON(), EXAMPLE_PROJECTS

### Community 19 - "startRectangleSelection"
Cohesion: 0.60
Nodes (5): startRectangleSelection(), cleanup(), onMove(), onUp(), updateRect()

### Community 20 - "package.json"
Cohesion: 0.10
Nodes (26): devDependencies, autoprefixer@^10.4.20, eslint@^10.16.0, jsdom@^25.0.1, postcss@^8.4.49, prettier@^3.10.2, tailwindcss@^3.4.15, @types/dagre@^0.7.52 (+18 more)

### Community 21 - "createGraphSlice"
Cohesion: 0.14
Nodes (14): scripts, build, check, check:graph, dev, format, format:check, lint (+6 more)

### Community 25 - "@testing-library/react"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 29 - "useTranslation"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 31 - "ports.ts"
Cohesion: 0.18
Nodes (11): dependencies, clsx@^2.1.1, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6 (+3 more)

### Community 36 - "VTMCodeInput.tsx"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 268 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useTuringStore` connect `useTuringStore.ts` to `TuringCanvas.tsx`, `initRuntimeState`, `transpiler.ts`, `createUiSlice`, `engine.test.ts`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `useTuringStore.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05355362483976642 - nodes in this community are weakly interconnected._
- **Why does `createUiSlice()` connect `createUiSlice` to `useTuringStore.ts`, `types.ts`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `eslint.config.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `engine.test.ts` to `SessionManagerDrawer.tsx`, `useTuringStore.ts`, `TuringCanvas.tsx`, `VTMCodeInput.tsx`, `types.ts`, `transpiler.ts`, `transpiler.ts`, `Tailwind & Test DevDependencies`, `package.json`, `@testing-library/react`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `TuringCanvas.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.055135135135135134 - nodes in this community are weakly interconnected._