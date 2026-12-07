# Graph Report - nojstd8  (2026-12-07)

## Corpus Check
- 90 files · ~79,185 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 4, .css 1)

## Summary
- 586 nodes · 1776 edges · 22 communities (17 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `34aefa9a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Debugger UI & Docs Map
- ports.ts
- eslint.config.js
- GitHub Pages Deploy Workflow
- package.json
- CI Verification Workflow
- TuringCanvas.tsx
- simulator.ts
- Tailwind & Test DevDependencies
- Graph Freshness CLI Checker
- TypeScript Compiler Configuration
- slicesAndHooks.test.ts
- Core Frontend Runtime Packages
- Package NPM Scripts
- Project Optimization Audit (2026-11-30)
- Vite Bundle Chunk Configuration
- Vitest Testing Library Setup
- Prior Graphify Review Query
- turing.ts

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 54 edges
2. `useTranslation()` - 46 edges
3. `react` - 31 edges
4. `TuringNode` - 30 edges
5. `TuringCanvasInner()` - 27 edges
6. `TuringEdge` - 27 edges
7. `initRuntimeState()` - 24 edges
8. `useActiveProject()` - 23 edges
9. `layoutWires()` - 22 edges
10. `ProjectSession` - 22 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `TuringCanvasInner()` --indirect_call--> `isPlaybackActive()`  [INFERRED]
  src/components/canvas/TuringCanvas.tsx → src/store/slices/runtimeSlice.ts
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `CanvasContextMenuProps` --references--> `OperationalNodeType`  [EXTRACTED]
  src/components/canvas/CanvasContextMenu.tsx → src/types/turing.ts

## Import Cycles
- None detected.

## Communities (22 total, 5 thin omitted)

### Community 0 - "Debugger UI & Docs Map"
Cohesion: 0.10
Nodes (60): lucide-react, react, AlphabetBuilder, App(), ConfirmModal, DiagramSettingsModal, ExportModal, SessionManagerDrawer (+52 more)

### Community 1 - "ports.ts"
Cohesion: 0.06
Nodes (51): vitest, columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, samples (+43 more)

### Community 2 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, typescript-eslint@^8.74.0, eslint-config-prettier, @eslint/js, eslint-plugin-react-hooks (+2 more)

### Community 3 - "GitHub Pages Deploy Workflow"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 4 - "package.json"
Cohesion: 0.15
Nodes (12): autoprefixer@^10.4.20, jsdom@^25.0.1, postcss@^8.4.49, tailwindcss@^3.4.15, name, private, type, version (+4 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 10 - "TuringCanvas.tsx"
Cohesion: 0.06
Nodes (48): CanvasContextMenu(), CanvasContextMenuProps, CanvasContextMenuState, CanvasToolbar(), CanvasToolbarProps, FIT_VIEW_PADDING, getMinimumCanvasZoom(), MAX_CANVAS_ZOOM (+40 more)

### Community 11 - "simulator.ts"
Cohesion: 0.06
Nodes (61): resetStore(), resetStore(), resetStore(), searchProject, subMachineProject, cleanId(), compileReportRules(), escapeLatex() (+53 more)

### Community 13 - "Tailwind & Test DevDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, eslint@^10.16.0, prettier@^3.10.2, @types/dagre@^0.7.52, @types/react@^18.3.12, @types/react-dom@^18.3.1, typescript@^5.6.3, vitest@^2.1.9 (+6 more)

### Community 14 - "Graph Freshness CLI Checker"
Cohesion: 0.16
Nodes (17): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadGraphifyIgnoreRules() (+9 more)

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 19 - "slicesAndHooks.test.ts"
Cohesion: 0.19
Nodes (15): getTapeDirection(), handleDebuggerKeyboardShortcut(), isEditorHistoryKey(), isEnterKey(), isPlaybackNavigationKey(), isUnmodified(), useKeyboardShortcuts(), DEMO_PROJECT_3 (+7 more)

### Community 23 - "Core Frontend Runtime Packages"
Cohesion: 0.15
Nodes (13): dependencies, clsx@^2.1.1, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6 (+5 more)

### Community 25 - "Package NPM Scripts"
Cohesion: 0.14
Nodes (14): scripts, build, check, check:graph, dev, format, format:check, lint (+6 more)

### Community 30 - "Vite Bundle Chunk Configuration"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

### Community 33 - "Vitest Testing Library Setup"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 49 - "turing.ts"
Cohesion: 0.07
Nodes (61): html-to-image, @xyflow/react, run(), OperationNodeCardProps, Drag, useCanvasMeasurements(), getCanvasBounds(), nodeBox() (+53 more)

## Knowledge Gaps
- **1 isolated node(s):** `Prior Graphify Review Query (2026-11-25)`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 173 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ports.ts` to `Debugger UI & Docs Map`, `Vitest Testing Library Setup`, `package.json`, `TuringCanvas.tsx`, `simulator.ts`, `Tailwind & Test DevDependencies`, `turing.ts`, `slicesAndHooks.test.ts`, `Vite Bundle Chunk Configuration`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **What connects `Prior Graphify Review Query (2026-11-25)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Debugger UI & Docs Map` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Debugger UI & Docs Map` to `ports.ts`, `package.json`, `TuringCanvas.tsx`, `turing.ts`, `slicesAndHooks.test.ts`, `Core Frontend Runtime Packages`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `ports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05672926447574335 - nodes in this community are weakly interconnected._
- **Why does `@xyflow/react` connect `turing.ts` to `Debugger UI & Docs Map`, `TuringCanvas.tsx`, `package.json`, `Core Frontend Runtime Packages`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `GitHub Pages Deploy Workflow` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._