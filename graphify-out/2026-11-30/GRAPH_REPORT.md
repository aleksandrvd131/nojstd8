# Graph Report - nojstd8  (2026-11-30)

## Corpus Check
- 82 files · ~77,909 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .css 1)

## Summary
- 618 nodes · 1540 edges · 21 communities (16 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6b430395`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Store Slices & Inspector Sync
- turing.ts
- Canvas Components & Layout
- transpiler.ts
- GitHub Pages Deploy Workflow
- Component Architecture Docs
- TuringNode
- CI Verification Pipeline
- package.json
- Graph Freshness Check Script
- Demo Projects & Storage
- TypeScript Compiler Config
- Performance Testing Docs
- TuringCanvas.tsx
- Optimization Audit & App Overview
- QA Roadmap & Turing Formalisms
- Project Map & Graphify Docs
- Prior Graphify Review Query

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 53 edges
2. `TuringNode` - 30 edges
3. `react` - 27 edges
4. `TuringEdge` - 23 edges
5. `useActiveProject()` - 22 edges
6. `layoutWires()` - 20 edges
7. `TuringCanvasInner()` - 19 edges
8. `lucide-react` - 19 edges
9. `initRuntimeState()` - 18 edges
10. `@xyflow/react` - 18 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `autoLayoutGraph()`  [EXTRACTED]
  scripts/perf-graph.ts → src/utils/autoLayout.ts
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

## Communities (21 total, 5 thin omitted)

### Community 0 - "Store Slices & Inspector Sync"
Cohesion: 0.09
Nodes (49): DebuggerControls, MatrixEditor, SessionManagerDrawer, TupleTableEditor, Two-Way Canvas-Inspector Synchronization, lucide-react, react, AlphabetBuilder (+41 more)

### Community 1 - "turing.ts"
Cohesion: 0.07
Nodes (57): BatchTestRunner, InfiniteTapeDock, RuntimeState, stepBackMachine, AlphabetConfig, ExecutionSnapshot, FiveTupleRule, FourTupleRule (+49 more)

### Community 2 - "Canvas Components & Layout"
Cohesion: 0.06
Nodes (32): AlphabetBuilder, CustomTransitionEdge, Dagre Auto-Layout, exportImage (src/utils/exportImage.ts), ExportModal, HeaderNavbar, NodeInspector, OperationNode (+24 more)

### Community 3 - "transpiler.ts"
Cohesion: 0.07
Nodes (57): DiagnosticsPanel, exportProjectToJSON, exportToLaTeX, exportToMarkdown, exportToPlantUML, importProjectFromJSON, Multimodal Turing Formalism (5-tuple, 4-tuple, VTM), validateMachine (+49 more)

### Community 5 - "GitHub Pages Deploy Workflow"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 7 - "Component Architecture Docs"
Cohesion: 0.07
Nodes (30): AlphabetBuilder Component, App() Root Workspace Layout, BatchTestRunner Component, CustomTransitionEdge Component, DebuggerControls Component, demoProjects.ts Reference Sessions, DiagnosticsPanel Component, engine.test.ts Integration Suite (+22 more)

### Community 8 - "TuringNode"
Cohesion: 0.05
Nodes (63): vitest, columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run() (+55 more)

### Community 9 - "CI Verification Pipeline"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 10 - "package.json"
Cohesion: 0.05
Nodes (43): dagre@^0.8.5, devDependencies, autoprefixer@^10.4.20, jsdom@^25.0.1, postcss@^8.4.49, tailwindcss@^3.4.15, @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3 (+35 more)

### Community 11 - "Graph Freshness Check Script"
Cohesion: 0.16
Nodes (16): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadStagedCorpus() (+8 more)

### Community 12 - "Demo Projects & Storage"
Cohesion: 0.17
Nodes (14): DEMO_PROJECT_1 (5-tuple symbol replacement), DEMO_PROJECT_2 (4-tuple binary increment), DEMO_PROJECT_3 (VTM word copy), DEMO_PROJECT_1, DEMO_PROJECT_2, DEMO_PROJECT_3, INITIAL_PROJECTS, createDebouncedStorage() (+6 more)

### Community 13 - "TypeScript Compiler Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 14 - "Performance Testing Docs"
Cohesion: 0.24
Nodes (11): Observed Linux x86-64 Baseline (Node 26.13.1), Deterministic Graph Fixture, Edge Routing (route / drag), Graph Compilation (compile), Graph Layout (layout), Graph performance tests, Graph Serialization (serialize), History Snapshot Creation (history) (+3 more)

### Community 15 - "TuringCanvas.tsx"
Cohesion: 0.07
Nodes (38): dependencies, clsx@^2.1.1, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6, zustand@^5.0.1, clsx (+30 more)

### Community 17 - "Optimization Audit & App Overview"
Cohesion: 0.27
Nodes (6): Project Optimization Audit (2026-11-30), index.html Root Shell, nojstd Turing Machine Diagram IDE, Project Persistence and Export Formats, Frontend Stack (React, TypeScript, React Flow, Zustand, Tailwind CSS, Vite, Vitest), VTM Code Diagram Representation

### Community 21 - "QA Roadmap & Turing Formalisms"
Cohesion: 0.50
Nodes (4): 12-Step Manual QA Verification Route, Future Work & Out-of-Scope Features (Multi-tape, NTM BFS, Conditional Breakpoints), Turing Machine IDE Check Route & QA Roadmap (Verified e6d601a), Resolved P0/P1/P2 Fixes (Drag, Submachine, Load-to-Tape, Edge Delete, SEARCH_L/R, LaTeX, Wire Routing, BFS Reachability, NodeInspector)

## Knowledge Gaps
- **48 isolated node(s):** `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `Multimodal Turing Formalism (5-tuple, 4-tuple, VTM)`, `DEMO_PROJECT_1 (5-tuple symbol replacement)`, `DEMO_PROJECT_2 (4-tuple binary increment)` (+43 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 203 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `TuringNode` to `Store Slices & Inspector Sync`, `turing.ts`, `transpiler.ts`, `package.json`, `Demo Projects & Storage`, `TuringCanvas.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **What connects `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `Multimodal Turing Formalism (5-tuple, 4-tuple, VTM)` to the rest of the system?**
  _48 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Store Slices & Inspector Sync` be split into smaller, more focused modules?**
  _Cohesion score 0.09194053208137715 - nodes in this community are weakly interconnected._
- **Why does `@xyflow/react` connect `TuringCanvas.tsx` to `Store Slices & Inspector Sync`, `turing.ts`, `transpiler.ts`, `TuringNode`, `package.json`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `turing.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06915113871635611 - nodes in this community are weakly interconnected._
- **Why does `useTuringStore` connect `Store Slices & Inspector Sync` to `turing.ts`, `transpiler.ts`, `TuringNode`, `Demo Projects & Storage`, `TuringCanvas.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `Canvas Components & Layout` be split into smaller, more focused modules?**
  _Cohesion score 0.05668016194331984 - nodes in this community are weakly interconnected._