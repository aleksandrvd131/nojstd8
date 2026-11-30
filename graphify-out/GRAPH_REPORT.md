# Graph Report - nojstd8  (2026-11-30)

## Corpus Check
- 67 files · ~70,913 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .css 1)

## Summary
- 551 nodes · 1311 edges · 26 communities (20 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 10 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `91bd323b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Canvas Routing, VTM Code & Ports
- Store Slices & Inspector Sync
- simulator.ts
- perf-graph.ts
- Diagram Editing & Canvas Docs
- GitHub Pages Deploy Workflow
- Component Architecture & Reference Docs
- CI Verification Pipeline
- package.json
- check-graph-freshness.mjs
- TypeScript Compiler Config
- QA Roadmap & Turing Formalisms
- LaTeX, TikZ & Document Exporters
- storage.ts
- dependencies
- scripts
- setup.ts
- vitest
- Project Map & Graphify Docs
- Browser Entrypoint
- main.tsx
- Bi-directional Binding (Canvas <-> Tables/Matrix)
- Graph performance tests

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 50 edges
2. `react` - 23 edges
3. `useActiveProject()` - 20 edges
4. `lucide-react` - 19 edges
5. `TuringNode` - 19 edges
6. `initRuntimeState()` - 18 edges
7. `useTuringStore (src/store/useTuringStore.ts)` - 17 edges
8. `useTuringStore (Zustand Hub)` - 17 edges
9. `App()` - 16 edges
10. `layoutWires()` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Prior Graphify Review Query (2026-11-25)` --conceptually_related_to--> `nojstd Turing Machine IDE & Simulator`  [INFERRED]
  graphify-out/memory/query_20261125_092734_709079ac_просмотри_проект_и_расскажи__что_в_нем_хорошо__а_ч.md → README.md
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `run()` --calls--> `autoLayoutGraph()`  [EXTRACTED]
  scripts/perf-graph.ts → src/utils/autoLayout.ts

## Import Cycles
- 2-file cycle: `src/hooks/useKeyboardShortcuts.ts -> src/store/useTuringStore.ts -> src/hooks/useKeyboardShortcuts.ts`

## Hyperedges (group relationships)
- **Bidirectional Canvas-Rules-Editor Synchronization** — docs_map_components_turingcanvas, docs_map_components_tupletableeditor, docs_map_components_matrixeditor, docs_map_state_and_types_use_turing_store, docs_map_engine_buildedgesfromrules [EXTRACTED 1.00]
- **Bidirectional Graph, Table, and Matrix Synchronization** — project_map_turing_canvas, project_map_tuple_table_editor, project_map_matrix_editor, project_map_transpiler_engine, project_map_use_turing_store [EXTRACTED 1.00]
- **Interactive Step Simulation and Tape Debugging Flow** — project_map_use_turing_store, project_map_simulator_engine, project_map_infinite_tape_dock, project_map_debugger_controls [EXTRACTED 1.00]
- **Multimodal Turing Machine Transpilation Pipeline** — docs_map_engine_convert5tupleto4tuple, docs_map_engine_convert4tupleto5tuple, docs_map_engine_compileoperationaldiagramto4tuples, docs_map_engine_multimodal_formalism [EXTRACTED 1.00]
- **Step-by-Step Simulation & Undo Loop** — docs_map_components_debuggercontrols, docs_map_components_infinitetapedock, docs_map_engine_stepmachine, docs_map_engine_stepbackmachine, docs_map_state_and_types_executionsnapshot [EXTRACTED 1.00]
- **VTM Operational Diagram Compilation and Execution** — project_map_operation_node, project_map_custom_transition_edge, project_map_transpiler_engine, project_map_simulator_engine [EXTRACTED 1.00]

## Communities (26 total, 6 thin omitted)

### Community 0 - "Canvas Routing, VTM Code & Ports"
Cohesion: 0.07
Nodes (65): BatchTestRunner, Multimodal Turing Formalism (5-tuple, 4-tuple, VTM), AlphabetConfig, FiveTupleRule, FourTupleRule, ProjectSession, TestCase, TuringEdge (+57 more)

### Community 1 - "Store Slices & Inspector Sync"
Cohesion: 0.09
Nodes (55): DebuggerControls, SessionManagerDrawer, clsx@^2.1.1, @xyflow/react@^12.3.6, clsx, lucide-react, react, @xyflow/react (+47 more)

### Community 2 - "simulator.ts"
Cohesion: 0.08
Nodes (39): DiagnosticsPanel, InfiniteTapeDock, RuntimeState, validateMachine, DEMO_PROJECT_1 (5-tuple symbol replacement), DEMO_PROJECT_2 (4-tuple binary increment), DEMO_PROJECT_3 (VTM word copy), resetStore() (+31 more)

### Community 3 - "perf-graph.ts"
Cohesion: 0.06
Nodes (42): columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, samples, size (+34 more)

### Community 4 - "Diagram Editing & Canvas Docs"
Cohesion: 0.05
Nodes (35): AlphabetBuilder, CustomTransitionEdge, Dagre Auto-Layout, exportImage (src/utils/exportImage.ts), ExportModal, HeaderNavbar, html-to-image, NodeInspector (+27 more)

### Community 5 - "GitHub Pages Deploy Workflow"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 6 - "Component Architecture & Reference Docs"
Cohesion: 0.07
Nodes (30): AlphabetBuilder Component, App() Root Workspace Layout, BatchTestRunner Component, CustomTransitionEdge Component, DebuggerControls Component, demoProjects.ts Reference Sessions, DiagnosticsPanel Component, engine.test.ts Integration Suite (+22 more)

### Community 7 - "CI Verification Pipeline"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 8 - "package.json"
Cohesion: 0.13
Nodes (21): devDependencies, autoprefixer@^10.4.20, jsdom@^25.0.1, postcss@^8.4.49, tailwindcss@^3.4.15, @types/dagre@^0.7.52, @types/react@^18.3.12, @types/react-dom@^18.3.1 (+13 more)

### Community 9 - "check-graph-freshness.mjs"
Cohesion: 0.16
Nodes (16): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadStagedCorpus() (+8 more)

### Community 10 - "TypeScript Compiler Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 11 - "QA Roadmap & Turing Formalisms"
Cohesion: 0.24
Nodes (16): exportProjectToJSON, exportToLaTeX, exportToMarkdown, exportToPlantUML, importProjectFromJSON, cleanId(), escapeLatex(), exportToLaTeX() (+8 more)

### Community 12 - "LaTeX, TikZ & Document Exporters"
Cohesion: 0.17
Nodes (12): 12-Step Manual QA Verification Route, Future Work & Out-of-Scope Features (Multi-tape, NTM BFS, Conditional Breakpoints), Turing Machine IDE Check Route & QA Roadmap (Verified e6d601a), Resolved P0/P1/P2 Fixes (Drag, Submachine, Load-to-Tape, Edge Delete, SEARCH_L/R, LaTeX, Wire Routing, BFS Reachability, NodeInspector), Prior Graphify Review Query (2026-11-25), 4-Tuple Post-Turing & VTM Operational Mode, 5-Tuple Turing Machine Mode, Export Formats (JSON, LaTeX, TikZ, PlantUML, Markdown, PNG/SVG/JPEG) (+4 more)

### Community 13 - "storage.ts"
Cohesion: 0.25
Nodes (7): createDebouncedStorage(), createDeferredJSONStorage(), debouncedPersistStorage, DebouncedStateStorage, deferredProjectStorage, memoryStorage, safeStorage

### Community 14 - "dependencies"
Cohesion: 0.25
Nodes (8): dependencies, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, zustand@^5.0.1, dagre, zustand

### Community 15 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, check, check:graph, dev, perf:graph, prepare, preview (+3 more)

### Community 16 - "setup.ts"
Cohesion: 0.25
Nodes (4): @testing-library/jest-dom@^6.9.1, @testing-library/react@^16.3.3, @testing-library/jest-dom, @testing-library/react

### Community 17 - "vitest"
Cohesion: 0.25
Nodes (6): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vitest@^2.1.9, vite, @vitejs/plugin-react, vitest

### Community 24 - "Bi-directional Binding (Canvas <-> Tables/Matrix)"
Cohesion: 0.50
Nodes (3): MatrixEditor, TupleTableEditor, Two-Way Canvas-Inspector Synchronization

### Community 25 - "Graph performance tests"
Cohesion: 0.50
Nodes (3): Baseline observed, Browser follow-up, Graph performance tests

## Knowledge Gaps
- **49 isolated node(s):** `Multimodal Turing Formalism (5-tuple, 4-tuple, VTM)`, `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `exportProjectToJSON`, `exportToLaTeX` (+44 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 200 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `Canvas Routing, VTM Code & Ports`, `Store Slices & Inspector Sync`, `simulator.ts`, `perf-graph.ts`, `package.json`, `setup.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **What connects `Multimodal Turing Formalism (5-tuple, 4-tuple, VTM)`, `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization` to the rest of the system?**
  _49 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Canvas Routing, VTM Code & Ports` be split into smaller, more focused modules?**
  _Cohesion score 0.07368421052631578 - nodes in this community are weakly interconnected._
- **Why does `@xyflow/react` connect `Store Slices & Inspector Sync` to `package.json`, `Canvas Routing, VTM Code & Ports`, `perf-graph.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `Store Slices & Inspector Sync` be split into smaller, more focused modules?**
  _Cohesion score 0.0899058747160013 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `simulator.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08081632653061224 - nodes in this community are weakly interconnected._