# Graph Report - nojstd8  (2026-11-30)

## Corpus Check
- 6 files · ~71,582 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 571 nodes · 1349 edges · 27 communities (22 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Store Slices & Inspector Sync
- Domain Types & Batch Tests
- Canvas Components & Layout
- LaTeX, TikZ & Document Exporters
- Wire Routing & Graph Benchmarks
- GitHub Pages Deploy Workflow
- Simulator Engine & Tape Dock
- Component Architecture Docs
- React Flow Ports & Wire Reference
- CI Verification Pipeline
- Dev Dependencies Config
- Graph Freshness Check Script
- Demo Projects & Storage
- TypeScript Compiler Config
- Performance Testing Docs
- Runtime Package Dependencies
- NPM Scripts & Perf Runner
- Optimization Audit & App Overview
- Vite & Vitest Configuration
- Testing Setup & DOM Mocks
- Diagram Image Export Pipeline
- QA Roadmap & Turing Formalisms
- Project Map & Graphify Docs
- Prior Graphify Review Query

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 50 edges
2. `react` - 23 edges
3. `useActiveProject()` - 22 edges
4. `TuringNode` - 20 edges
5. `lucide-react` - 19 edges
6. `initRuntimeState()` - 18 edges
7. `layoutWires()` - 18 edges
8. `TuringEdge` - 17 edges
9. `useTuringStore (src/store/useTuringStore.ts)` - 17 edges
10. `useTuringStore (Zustand Hub)` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Project Optimization Audit (2026-11-30)` --conceptually_related_to--> `Frontend Stack (React, TypeScript, React Flow, Zustand, Tailwind CSS, Vite, Vitest)`  [INFERRED]
  graphify-out/memory/query_20261130_141720_af128318_привет__я_хочу_оптимизировать_данный_проект__посмо.md → README.md
- `Bundle Chunking Audit (Vite, dagre, html-to-image)` --conceptually_related_to--> `Project Persistence and Export Formats`  [INFERRED]
  graphify-out/memory/query_20261130_141720_af128318_привет__я_хочу_оптимизировать_данный_проект__посмо.md → README.md
- `Simulator Tape Cloning and O(N) Cycle Check` --conceptually_related_to--> `Cycle Detector (256-Configuration Window)`  [INFERRED]
  graphify-out/memory/query_20261130_141720_af128318_привет__я_хочу_оптимизировать_данный_проект__посмо.md → README.md
- `Simulator Tape Cloning and O(N) Cycle Check` --conceptually_related_to--> `Deterministic Sparse Tape Simulator`  [INFERRED]
  graphify-out/memory/query_20261130_141720_af128318_привет__я_хочу_оптимизировать_данный_проект__посмо.md → README.md
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Bidirectional Canvas-Rules-Editor Synchronization** — docs_map_components_turingcanvas, docs_map_components_tupletableeditor, docs_map_components_matrixeditor, docs_map_state_and_types_use_turing_store, docs_map_engine_buildedgesfromrules [EXTRACTED 1.00]
- **Bidirectional Graph, Table, and Matrix Synchronization** — project_map_turing_canvas, project_map_tuple_table_editor, project_map_matrix_editor, project_map_transpiler_engine, project_map_use_turing_store [EXTRACTED 1.00]
- **Interactive Step Simulation and Tape Debugging Flow** — project_map_use_turing_store, project_map_simulator_engine, project_map_infinite_tape_dock, project_map_debugger_controls [EXTRACTED 1.00]
- **Multimodal Turing Machine Transpilation Pipeline** — docs_map_engine_convert5tupleto4tuple, docs_map_engine_convert4tupleto5tuple, docs_map_engine_compileoperationaldiagramto4tuples, docs_map_engine_multimodal_formalism [EXTRACTED 1.00]
- **Step-by-Step Simulation & Undo Loop** — docs_map_components_debuggercontrols, docs_map_components_infinitetapedock, docs_map_engine_stepmachine, docs_map_engine_stepbackmachine, docs_map_state_and_types_executionsnapshot [EXTRACTED 1.00]
- **VTM Operational Diagram Compilation and Execution** — project_map_operation_node, project_map_custom_transition_edge, project_map_transpiler_engine, project_map_simulator_engine [EXTRACTED 1.00]

## Communities (27 total, 5 thin omitted)

### Community 0 - "Store Slices & Inspector Sync"
Cohesion: 0.08
Nodes (55): DebuggerControls, MatrixEditor, SessionManagerDrawer, TupleTableEditor, Two-Way Canvas-Inspector Synchronization, lucide-react, react, AlphabetBuilder (+47 more)

### Community 1 - "Domain Types & Batch Tests"
Cohesion: 0.10
Nodes (47): BatchTestRunner, AlphabetConfig, FiveTupleRule, FourTupleRule, ProjectSession, TestCase, TuringEdge, TuringNode (+39 more)

### Community 2 - "Canvas Components & Layout"
Cohesion: 0.05
Nodes (34): AlphabetBuilder, CustomTransitionEdge, Dagre Auto-Layout, exportImage (src/utils/exportImage.ts), ExportModal, HeaderNavbar, NodeInspector, OperationNode (+26 more)

### Community 3 - "LaTeX, TikZ & Document Exporters"
Cohesion: 0.11
Nodes (34): exportProjectToJSON, exportToLaTeX, exportToMarkdown, exportToPlantUML, importProjectFromJSON, Multimodal Turing Formalism (5-tuple, 4-tuple, VTM), searchProject, subMachineProject (+26 more)

### Community 4 - "Wire Routing & Graph Benchmarks"
Cohesion: 0.09
Nodes (26): columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run(), samples (+18 more)

### Community 5 - "GitHub Pages Deploy Workflow"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 6 - "Simulator Engine & Tape Dock"
Cohesion: 0.11
Nodes (28): DiagnosticsPanel, InfiniteTapeDock, RuntimeState, validateMachine, resetStore(), resetStore(), getConfigurationKey(), initRuntimeState() (+20 more)

### Community 7 - "Component Architecture Docs"
Cohesion: 0.07
Nodes (30): AlphabetBuilder Component, App() Root Workspace Layout, BatchTestRunner Component, CustomTransitionEdge Component, DebuggerControls Component, demoProjects.ts Reference Sessions, DiagnosticsPanel Component, engine.test.ts Integration Suite (+22 more)

### Community 8 - "React Flow Ports & Wire Reference"
Cohesion: 0.12
Nodes (24): PortRoles, positions, anchor(), Box, dist(), layoutWires(), overlaps(), Point (+16 more)

### Community 9 - "CI Verification Pipeline"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 10 - "Dev Dependencies Config"
Cohesion: 0.13
Nodes (21): devDependencies, autoprefixer@^10.4.20, jsdom@^25.0.1, postcss@^8.4.49, tailwindcss@^3.4.15, @types/dagre@^0.7.52, @types/react@^18.3.12, @types/react-dom@^18.3.1 (+13 more)

### Community 11 - "Graph Freshness Check Script"
Cohesion: 0.16
Nodes (16): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadStagedCorpus() (+8 more)

### Community 12 - "Demo Projects & Storage"
Cohesion: 0.15
Nodes (15): DEMO_PROJECT_1 (5-tuple symbol replacement), DEMO_PROJECT_2 (4-tuple binary increment), DEMO_PROJECT_3 (VTM word copy), DEMO_PROJECT_1, DEMO_PROJECT_2, DEMO_PROJECT_3, INITIAL_PROJECTS, createDebouncedStorage() (+7 more)

### Community 13 - "TypeScript Compiler Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 14 - "Performance Testing Docs"
Cohesion: 0.24
Nodes (11): Observed Linux x86-64 Baseline (Node 26.13.1), Deterministic Graph Fixture, Edge Routing (route / drag), Graph Compilation (compile), Graph Layout (layout), Graph performance tests, Graph Serialization (serialize), History Snapshot Creation (history) (+3 more)

### Community 15 - "Runtime Package Dependencies"
Cohesion: 0.17
Nodes (12): dependencies, clsx@^2.1.1, dagre@^0.8.5, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6, zustand@^5.0.1 (+4 more)

### Community 16 - "NPM Scripts & Perf Runner"
Cohesion: 0.18
Nodes (11): scripts, build, check, check:graph, dev, perf:graph, prepare, preview (+3 more)

### Community 17 - "Optimization Audit & App Overview"
Cohesion: 0.27
Nodes (6): Project Optimization Audit (2026-11-30), index.html Root Shell, nojstd Turing Machine Diagram IDE, Project Persistence and Export Formats, Frontend Stack (React, TypeScript, React Flow, Zustand, Tailwind CSS, Vite, Vitest), VTM Code Diagram Representation

### Community 18 - "Vite & Vitest Configuration"
Cohesion: 0.22
Nodes (6): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vitest@^2.1.9, vite, @vitejs/plugin-react, vitest

### Community 19 - "Testing Setup & DOM Mocks"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 20 - "Diagram Image Export Pipeline"
Cohesion: 0.50
Nodes (4): html-to-image@^1.11.11, html-to-image, createProjectSlice(), exportDiagramAsImage()

### Community 21 - "QA Roadmap & Turing Formalisms"
Cohesion: 0.50
Nodes (4): 12-Step Manual QA Verification Route, Future Work & Out-of-Scope Features (Multi-tape, NTM BFS, Conditional Breakpoints), Turing Machine IDE Check Route & QA Roadmap (Verified e6d601a), Resolved P0/P1/P2 Fixes (Drag, Submachine, Load-to-Tape, Edge Delete, SEARCH_L/R, LaTeX, Wire Routing, BFS Reachability, NodeInspector)

## Knowledge Gaps
- **48 isolated node(s):** `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `exportProjectToJSON`, `exportToLaTeX`, `exportToMarkdown` (+43 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 198 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@xyflow/react` connect `Domain Types & Batch Tests` to `Store Slices & Inspector Sync`, `Wire Routing & Graph Benchmarks`, `React Flow Ports & Wire Reference`, `Dev Dependencies Config`, `Runtime Package Dependencies`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **What connects `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `exportProjectToJSON` to the rest of the system?**
  _48 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Store Slices & Inspector Sync` be split into smaller, more focused modules?**
  _Cohesion score 0.0824074074074074 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `Vite & Vitest Configuration` to `Store Slices & Inspector Sync`, `Domain Types & Batch Tests`, `LaTeX, TikZ & Document Exporters`, `React Flow Ports & Wire Reference`, `Dev Dependencies Config`, `Demo Projects & Storage`, `Testing Setup & DOM Mocks`, `Diagram Image Export Pipeline`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `Domain Types & Batch Tests` be split into smaller, more focused modules?**
  _Cohesion score 0.09837092731829573 - nodes in this community are weakly interconnected._
- **Why does `useTuringStore` connect `Store Slices & Inspector Sync` to `Domain Types & Batch Tests`, `LaTeX, TikZ & Document Exporters`, `Wire Routing & Graph Benchmarks`, `Simulator Engine & Tape Dock`, `Demo Projects & Storage`, `Diagram Image Export Pipeline`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Canvas Components & Layout` be split into smaller, more focused modules?**
  _Cohesion score 0.05094130675526024 - nodes in this community are weakly interconnected._