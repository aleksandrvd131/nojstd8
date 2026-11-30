# Graph Report - nojstd8  (2026-11-30)

## Corpus Check
- 93 files · ~96,160 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 1, .pptx 1, .css 1)

## Summary
- 709 nodes · 1641 edges · 36 communities (28 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5d5578a4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Store Slices & Inspector Sync
- turing.ts
- Canvas Components & Layout
- transpiler.ts
- What You Must Do When Invoked
- GitHub Pages Deploy Workflow
- dependencies
- Component Architecture Docs
- TuringNode
- CI Verification Pipeline
- package.json
- Graph Freshness Check Script
- Demo Projects & Storage
- TypeScript Compiler Config
- Performance Testing Docs
- TuringCanvas.tsx
- You are the swarm coordinator
- Optimization Audit & App Overview
- scripts
- graphify reference: extra exports and benchmark
- @testing-library/react
- QA Roadmap & Turing Formalisms
- Project Map & Graphify Docs
- Prior Graphify Review Query
- @vitejs/plugin-react
- graphify reference: query, path, explain
- graphify reference: commit hook and native CLAUDE.md integration
- /browser — Браузерная проверка веб-приложения nojstd
- graphify reference: add a URL and watch a folder
- graphify reference: incremental update and cluster-only
- graphify reference: GitHub clone and cross-repo merge
- graphify reference: transcribe video and audio
- extraction-spec.md

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 53 edges
2. `TuringNode` - 30 edges
3. `react` - 27 edges
4. `TuringEdge` - 23 edges
5. `useActiveProject()` - 22 edges
6. `TuringCanvasInner()` - 21 edges
7. `layoutWires()` - 21 edges
8. `lucide-react` - 19 edges
9. `initRuntimeState()` - 18 edges
10. `@xyflow/react` - 18 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `Project Optimization Audit (2026-11-30)` --conceptually_related_to--> `Frontend Stack (React, TypeScript, React Flow, Zustand, Tailwind CSS, Vite, Vitest)`  [INFERRED]
  graphify-out/memory/query_20261130_141720_af128318_привет__я_хочу_оптимизировать_данный_проект__посмо.md → README.md
- `Bundle Chunking Audit (Vite, dagre, html-to-image)` --conceptually_related_to--> `Project Persistence and Export Formats`  [INFERRED]
  graphify-out/memory/query_20261130_141720_af128318_привет__я_хочу_оптимизировать_данный_проект__посмо.md → README.md
- `Simulator Tape Cloning and O(N) Cycle Check` --conceptually_related_to--> `Cycle Detector (256-Configuration Window)`  [INFERRED]
  graphify-out/memory/query_20261130_141720_af128318_привет__я_хочу_оптимизировать_данный_проект__посмо.md → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Bidirectional Canvas-Rules-Editor Synchronization** — docs_map_components_turingcanvas, docs_map_components_tupletableeditor, docs_map_components_matrixeditor, docs_map_state_and_types_use_turing_store, docs_map_engine_buildedgesfromrules [EXTRACTED 1.00]
- **Bidirectional Graph, Table, and Matrix Synchronization** — project_map_turing_canvas, project_map_tuple_table_editor, project_map_matrix_editor, project_map_transpiler_engine, project_map_use_turing_store [EXTRACTED 1.00]
- **Interactive Step Simulation and Tape Debugging Flow** — project_map_use_turing_store, project_map_simulator_engine, project_map_infinite_tape_dock, project_map_debugger_controls [EXTRACTED 1.00]
- **Multimodal Turing Machine Transpilation Pipeline** — docs_map_engine_convert5tupleto4tuple, docs_map_engine_convert4tupleto5tuple, docs_map_engine_compileoperationaldiagramto4tuples, docs_map_engine_multimodal_formalism [EXTRACTED 1.00]
- **Step-by-Step Simulation & Undo Loop** — docs_map_components_debuggercontrols, docs_map_components_infinitetapedock, docs_map_engine_stepmachine, docs_map_engine_stepbackmachine, docs_map_state_and_types_executionsnapshot [EXTRACTED 1.00]
- **VTM Operational Diagram Compilation and Execution** — project_map_operation_node, project_map_custom_transition_edge, project_map_transpiler_engine, project_map_simulator_engine [EXTRACTED 1.00]

## Communities (36 total, 8 thin omitted)

### Community 0 - "Store Slices & Inspector Sync"
Cohesion: 0.09
Nodes (48): BatchTestRunner, DebuggerControls, DiagnosticsPanel, MatrixEditor, SessionManagerDrawer, TupleTableEditor, validateMachine, TestCase (+40 more)

### Community 1 - "turing.ts"
Cohesion: 0.07
Nodes (67): InfiniteTapeDock, RuntimeState, AlphabetConfig, FiveTupleRule, FourTupleRule, ProjectSession, TuringEdge, TuringNode (+59 more)

### Community 2 - "Canvas Components & Layout"
Cohesion: 0.05
Nodes (34): AlphabetBuilder, CustomTransitionEdge, Dagre Auto-Layout, exportImage (src/utils/exportImage.ts), ExportModal, HeaderNavbar, NodeInspector, OperationNode (+26 more)

### Community 3 - "transpiler.ts"
Cohesion: 0.08
Nodes (46): exportProjectToJSON, exportToLaTeX, exportToMarkdown, exportToPlantUML, importProjectFromJSON, Multimodal Turing Formalism (5-tuple, 4-tuple, VTM), run(), ExportModal() (+38 more)

### Community 4 - "What You Must Do When Invoked"
Cohesion: 0.08
Nodes (25): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Graphify Cloud (hosted), Honesty Rules, Interpreter guard for subcommands (+17 more)

### Community 5 - "GitHub Pages Deploy Workflow"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 6 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, clsx@^2.1.1, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6 (+4 more)

### Community 7 - "Component Architecture Docs"
Cohesion: 0.07
Nodes (30): AlphabetBuilder Component, App() Root Workspace Layout, BatchTestRunner Component, CustomTransitionEdge Component, DebuggerControls Component, demoProjects.ts Reference Sessions, DiagnosticsPanel Component, engine.test.ts Integration Suite (+22 more)

### Community 8 - "TuringNode"
Cohesion: 0.06
Nodes (48): vitest, columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, samples (+40 more)

### Community 9 - "CI Verification Pipeline"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 10 - "package.json"
Cohesion: 0.12
Nodes (22): devDependencies, autoprefixer@^10.4.20, jsdom@^25.0.1, postcss@^8.4.49, tailwindcss@^3.4.15, @types/dagre@^0.7.52, @types/react@^18.3.12, @types/react-dom@^18.3.1 (+14 more)

### Community 11 - "Graph Freshness Check Script"
Cohesion: 0.16
Nodes (16): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadStagedCorpus() (+8 more)

### Community 12 - "Demo Projects & Storage"
Cohesion: 0.13
Nodes (21): DEMO_PROJECT_1 (5-tuple symbol replacement), DEMO_PROJECT_2 (4-tuple binary increment), DEMO_PROJECT_3 (VTM word copy), SessionManagerDrawer(), exportProjectToJSON(), importProjectFromJSON(), DEMO_PROJECT_1, DEMO_PROJECT_2 (+13 more)

### Community 13 - "TypeScript Compiler Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 14 - "Performance Testing Docs"
Cohesion: 0.24
Nodes (11): Observed Linux x86-64 Baseline (Node 26.13.1), Deterministic Graph Fixture, Edge Routing (route / drag), Graph Compilation (compile), Graph Layout (layout), Graph performance tests, Graph Serialization (serialize), History Snapshot Creation (history) (+3 more)

### Community 15 - "TuringCanvas.tsx"
Cohesion: 0.08
Nodes (47): @xyflow/react, FIT_VIEW_PADDING, getCanvasBounds(), getMinimumCanvasZoom(), MAX_CANVAS_ZOOM, addArrow(), addWire(), DiagramOverview (+39 more)

### Community 16 - "You are the swarm coordinator"
Cohesion: 0.17
Nodes (11): Addressing, Channels, Do not do the work, Keep it going, Shape it, Start it, The monitor, The narrator (+3 more)

### Community 17 - "Optimization Audit & App Overview"
Cohesion: 0.27
Nodes (6): Project Optimization Audit (2026-11-30), index.html Root Shell, nojstd Turing Machine Diagram IDE, Project Persistence and Export Formats, Frontend Stack (React, TypeScript, React Flow, Zustand, Tailwind CSS, Vite, Vitest), VTM Code Diagram Representation

### Community 18 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, check, check:graph, dev, perf:graph, prepare, preview (+3 more)

### Community 19 - "graphify reference: extra exports and benchmark"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 20 - "@testing-library/react"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 21 - "QA Roadmap & Turing Formalisms"
Cohesion: 0.50
Nodes (4): 12-Step Manual QA Verification Route, Future Work & Out-of-Scope Features (Multi-tape, NTM BFS, Conditional Breakpoints), Turing Machine IDE Check Route & QA Roadmap (Verified e6d601a), Resolved P0/P1/P2 Fixes (Drag, Submachine, Load-to-Tape, Edge Delete, SEARCH_L/R, LaTeX, Wire Routing, BFS Reachability, NodeInspector)

### Community 27 - "@vitejs/plugin-react"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

### Community 28 - "graphify reference: query, path, explain"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 29 - "graphify reference: commit hook and native CLAUDE.md integration"
Cohesion: 0.40
Nodes (4): For git commit hook, For native CLAUDE.md integration, graphify reference: commit hook and native CLAUDE.md integration, Source-read freshness

### Community 30 - "/browser — Браузерная проверка веб-приложения nojstd"
Cohesion: 0.50
Nodes (3): /browser — Браузерная проверка веб-приложения nojstd, Предварительные условия, Сценарии проверки в браузере

### Community 31 - "graphify reference: add a URL and watch a folder"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 32 - "graphify reference: incremental update and cluster-only"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

## Knowledge Gaps
- **48 isolated node(s):** `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `DEMO_PROJECT_1 (5-tuple symbol replacement)`, `DEMO_PROJECT_2 (4-tuple binary increment)`, `DEMO_PROJECT_3 (VTM word copy)` (+43 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 273 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `TuringNode` to `Store Slices & Inspector Sync`, `turing.ts`, `transpiler.ts`, `package.json`, `Demo Projects & Storage`, `TuringCanvas.tsx`, `@testing-library/react`, `@vitejs/plugin-react`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **What connects `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `DEMO_PROJECT_1 (5-tuple symbol replacement)` to the rest of the system?**
  _48 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Store Slices & Inspector Sync` be split into smaller, more focused modules?**
  _Cohesion score 0.08724569640062597 - nodes in this community are weakly interconnected._
- **Why does `@xyflow/react` connect `TuringCanvas.tsx` to `Store Slices & Inspector Sync`, `turing.ts`, `dependencies`, `TuringNode`, `package.json`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `turing.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06597819850831899 - nodes in this community are weakly interconnected._
- **Why does `useTuringStore` connect `Store Slices & Inspector Sync` to `turing.ts`, `transpiler.ts`, `TuringNode`, `Demo Projects & Storage`, `TuringCanvas.tsx`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `Canvas Components & Layout` be split into smaller, more focused modules?**
  _Cohesion score 0.05226480836236934 - nodes in this community are weakly interconnected._