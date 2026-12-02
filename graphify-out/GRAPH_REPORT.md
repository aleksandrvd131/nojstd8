# Graph Report - nojstd8  (2026-12-02)

## Corpus Check
- 98 files · ~103,568 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 1, .pptx 1, .css 1)

## Summary
- 841 nodes · 1969 edges · 54 communities (45 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 34 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3b438faa`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Debugger UI & Docs Map
- wireLayout.ts
- Canvas UI & Store Sync
- GitHub Pages Deploy Workflow
- Project Map Component Index
- transpiler.ts
- exporter.ts
- MCP Graphify Tool Snapshot
- CI Verification Workflow
- Graphify Skill Overview Sections
- overviewScene.ts
- perf-graph.ts
- graphSlice.ts
- Tailwind & Test DevDependencies
- Graph Freshness CLI Checker
- TypeScript Compiler Configuration
- App Main Workspace Screenshot
- Graphify Export & Server Modes
- Semantic Extraction Spec & Ingest
- useDiagramRouting.ts
- Graph Visualization UI Screenshot
- wireLayoutReference.ts
- Performance Testing Methodology
- Core Frontend Runtime Packages
- Swarm Coordination & Channels
- Package NPM Scripts
- Swarm Coordinator Guidelines
- Bundle & Cycle Optimization Audit
- ports.ts
- Graphify Export Reference Steps
- Vite Bundle Chunk Configuration
- Git Commit Hooks & Watcher
- Graph Traversal & Memory Queries
- Vitest Testing Library Setup
- exportImage.ts
- Graph Query Step Workflow
- Browser QA Scenarios
- QA Verification Roadmap
- Browser Skill Overview Docs
- Add URL & Watch Docs
- Incremental Update Docs
- Project Architecture Invariants
- GitHub Clone & Merge Docs
- Media Transcription Reference Docs
- Extraction Spec Header Docs
- Prior Graphify Review Query
- simulator.ts
- initRuntimeState
- types.ts
- turing.ts
- useCanvasDrag.ts

## God Nodes (most connected - your core abstractions)
1. `useTuringStore` - 55 edges
2. `TuringNode` - 32 edges
3. `react` - 27 edges
4. `Graphify Skill (/graphify)` - 27 edges
5. `TuringEdge` - 25 edges
6. `initRuntimeState()` - 23 edges
7. `useActiveProject()` - 23 edges
8. `TuringCanvasInner()` - 22 edges
9. `layoutWires()` - 21 edges
10. `ProjectSession` - 20 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `layoutWires()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/wireLayout.ts
- `run()` --calls--> `resolvePorts()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/ports.ts
- `run()` --calls--> `compileOperationalDiagramTo4Tuples()`  [EXTRACTED]
  scripts/perf-graph.ts → src/engine/transpiler.ts
- `Swarm Coordinator Skill (swarm)` --semantically_similar_to--> `Parallel Semantic Extraction (Part B)`  [INFERRED] [semantically similar]
  skills/swarm/SKILL.md → skills/graphify/SKILL.md
- `swarm_wait Sleep Mechanism` --semantically_similar_to--> `Folder Watcher (--watch / graphify.watch)`  [INFERRED] [semantically similar]
  skills/swarm/SKILL.md → skills/graphify/references/add-watch.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Bidirectional Canvas-Rules-Editor Synchronization** — docs_map_components_turingcanvas, docs_map_components_tupletableeditor, docs_map_components_matrixeditor, docs_map_state_and_types_use_turing_store, docs_map_engine_buildedgesfromrules [EXTRACTED 1.00]
- **Bidirectional Graph, Table, and Matrix Synchronization** — project_map_turing_canvas, project_map_tuple_table_editor, project_map_matrix_editor, project_map_transpiler_engine, project_map_use_turing_store [EXTRACTED 1.00]
- **Community Color and Hull Visual Encoding** — docs_screenshots_graphify_viz_degree_sized_nodes, docs_screenshots_graphify_viz_community_hull_overlay, docs_screenshots_graphify_viz_community_legend_rows [EXTRACTED 1.00]
- **Query Results: Engine to Zustand Store and React Flow Canvas** — docs_screenshots_mcp_graphify_call_call_query_graph, docs_screenshots_mcp_graphify_call_node_zustand, docs_screenshots_mcp_graphify_call_node_turing_store_state, docs_screenshots_mcp_graphify_call_node_graph_slice, docs_screenshots_mcp_graphify_call_node_runtime_slice, docs_screenshots_mcp_graphify_call_node_resolve_ports, docs_screenshots_mcp_graphify_call_node_restore_edge_ports, docs_screenshots_mcp_graphify_call_node_estimate_flow_node [EXTRACTED 1.00]
- **graphify-mcp Tool Invocations on nojstd8** — docs_screenshots_mcp_graphify_call_graphify_mcp_server, docs_screenshots_mcp_graphify_call_call_graph_stats, docs_screenshots_mcp_graphify_call_call_god_nodes, docs_screenshots_mcp_graphify_call_call_query_graph [EXTRACTED 1.00]
- **Graphify Partial-Read & Retry Integrity Contract** — skills_graphify_skill_coverage_verification, skills_graphify_skill_semantic_cache, skills_graphify_skill_manifest_cost_tracking, skills_graphify_references_extraction_spec_complete_read_coverage, skills_graphify_references_update_incremental_detect [EXTRACTED 1.00]
- **Graphify Query Expansion & Work Memory Loop** — skills_graphify_references_query_constrained_query_expansion, skills_graphify_references_query_graph_traversal, skills_graphify_references_query_work_memory_loop [EXTRACTED 1.00]
- **Interactive Step Simulation and Tape Debugging Flow** — project_map_use_turing_store, project_map_simulator_engine, project_map_infinite_tape_dock, project_map_debugger_controls [EXTRACTED 1.00]
- **Multimodal Turing Machine Transpilation Pipeline** — docs_map_engine_convert5tupleto4tuple, docs_map_engine_convert4tupleto5tuple, docs_map_engine_compileoperationaldiagramto4tuples, docs_map_engine_multimodal_formalism [EXTRACTED 1.00]
- **Swarm Parallel Coordination & Stall Recovery Pattern** — skills_swarm_skill_swarmskill, skills_swarm_skill_shared_message_board, skills_swarm_skill_swarm_wait, skills_swarm_skill_addressing_protocol, skills_swarm_skill_swarm_monitor [EXTRACTED 1.00]
- **Step-by-Step Simulation & Undo Loop** — docs_map_components_debuggercontrols, docs_map_components_infinitetapedock, docs_map_engine_stepmachine, docs_map_engine_stepbackmachine, docs_map_state_and_types_executionsnapshot [EXTRACTED 1.00]
- **VTM Operational Diagram Compilation and Execution** — project_map_operation_node, project_map_custom_transition_edge, project_map_transpiler_engine, project_map_simulator_engine [EXTRACTED 1.00]
- **Synchronized VTM Halted Execution Feedback** — docs_screenshots_app_main_scenario_node_finish, docs_screenshots_app_main_scenario_transition_edge_pills, docs_screenshots_app_main_scenario_tape_strip, docs_screenshots_app_main_scenario_execution_footer, docs_screenshots_app_main_scenario_design_visual_state_feedback [INFERRED 0.85]
- **Interactive Test Verification Workflow** — docs_screenshots_app_main_scenario_batch_testing_drawer, docs_screenshots_app_main_scenario_test_case_cards, docs_screenshots_app_main_scenario_add_test_form, docs_screenshots_app_main_scenario_tape_strip [INFERRED 0.85]
- **Interactive Graph Filtering and Inspection Loop** — docs_screenshots_graphify_viz_force_directed_canvas, docs_screenshots_graphify_viz_node_search_input, docs_screenshots_graphify_viz_node_info_inspector, docs_screenshots_graphify_viz_communities_filter_panel [INFERRED 0.85]

## Communities (54 total, 9 thin omitted)

### Community 0 - "Debugger UI & Docs Map"
Cohesion: 0.06
Nodes (81): DebuggerControls, MatrixEditor, SessionManagerDrawer, TupleTableEditor, Two-Way Canvas-Inspector Synchronization, clsx, lucide-react, react (+73 more)

### Community 1 - "wireLayout.ts"
Cohesion: 0.20
Nodes (12): anchor(), Box, BoxIndex, countOverlaps(), dist(), layoutWires(), overlaps(), pickNearestObstacles() (+4 more)

### Community 2 - "Canvas UI & Store Sync"
Cohesion: 0.05
Nodes (34): AlphabetBuilder, CustomTransitionEdge, Dagre Auto-Layout, exportImage (src/utils/exportImage.ts), ExportModal, HeaderNavbar, NodeInspector, OperationNode (+26 more)

### Community 3 - "GitHub Pages Deploy Workflow"
Cohesion: 0.06
Nodes (35): concurrency, cancel-in-progress, group, environment, if, name, needs, runs-on (+27 more)

### Community 4 - "Project Map Component Index"
Cohesion: 0.07
Nodes (30): AlphabetBuilder Component, App() Root Workspace Layout, BatchTestRunner Component, CustomTransitionEdge Component, DebuggerControls Component, demoProjects.ts Reference Sessions, DiagnosticsPanel Component, engine.test.ts Integration Suite (+22 more)

### Community 5 - "transpiler.ts"
Cohesion: 0.12
Nodes (25): DiagnosticsPanel, Multimodal Turing Formalism (5-tuple, 4-tuple, VTM), validateMachine, searchProject, subMachineProject, tokenizeTapeInput(), assignNearestEdgeHandles(), buildEdgesFromRules() (+17 more)

### Community 6 - "exporter.ts"
Cohesion: 0.11
Nodes (26): exportProjectToJSON, exportToLaTeX, exportToMarkdown, exportToPlantUML, importProjectFromJSON, SessionManagerDrawer(), cleanId(), escapeLatex() (+18 more)

### Community 7 - "MCP Graphify Tool Snapshot"
Cohesion: 0.11
Nodes (25): call_mcp_tool: graphify / god_nodes, call_mcp_tool: graphify / graph_stats, call_mcp_tool: graphify / query_graph, graphify-out/graph.json (618 nodes), graphify-mcp Server, initRuntimeState() (18 edges), layoutWires() (20 edges), lucide-react (19 edges) (+17 more)

### Community 8 - "CI Verification Workflow"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, jobs, verify, name, on, pull_request (+16 more)

### Community 9 - "Graphify Skill Overview Sections"
Cohesion: 0.08
Nodes (24): For /graphify add and --watch, For /graphify query, For the commit hook and native CLAUDE.md integration, For --update and --cluster-only, /graphify, Graphify Cloud (hosted), Interpreter guard for subcommands, Part A - Structural extraction for code files (+16 more)

### Community 10 - "overviewScene.ts"
Cohesion: 0.28
Nodes (11): FIT_VIEW_PADDING, getCanvasBounds(), getMinimumCanvasZoom(), MAX_CANVAS_ZOOM, centerOf(), createOverviewScene(), faceToward(), hitOverview() (+3 more)

### Community 11 - "perf-graph.ts"
Cohesion: 0.13
Nodes (12): columns, durations, edges, nodes, [operation = 'ports', shape = 'chain', sizeArg = '100', samplesArg = '3'], project, run(), samples (+4 more)

### Community 12 - "graphSlice.ts"
Cohesion: 0.29
Nodes (10): resolveVTMCode(), applyEditorSnapshot(), captureEditorSnapshot(), createGraphSlice(), getTerminalSourceError(), TERMINAL_STATE_TYPES, GraphSlice, OperationalNodeType (+2 more)

### Community 13 - "Tailwind & Test DevDependencies"
Cohesion: 0.12
Nodes (22): devDependencies, autoprefixer@^10.4.20, jsdom@^25.0.1, postcss@^8.4.49, tailwindcss@^3.4.15, @types/dagre@^0.7.52, @types/react@^18.3.12, @types/react-dom@^18.3.1 (+14 more)

### Community 14 - "Graph Freshness CLI Checker"
Cohesion: 0.16
Nodes (16): CODE_EXTENSIONS, DOC_EXTENSIONS, gitBytes(), gitText(), isStagedMode, isTrackedGraphifyInput(), listFilesFromDisk(), loadStagedCorpus() (+8 more)

### Community 15 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 16 - "App Main Workspace Screenshot"
Cohesion: 0.17
Nodes (17): Add Test Case Form (Добавить тестовый пример), Alphabet Configuration Button (A: {0,1,#..,_}), nojstd VTM Main Workspace Screenshot, Batch Testing Drawer (Тесты / Multiple Run), Canvas Minimap & Zoom Controls, VTM Node Palette & Canvas Toolbar, Synchronized Execution State Highlighting, Interactive VTM Node-Graph Canvas (+9 more)

### Community 17 - "Graphify Export & Server Modes"
Cohesion: 0.16
Nodes (17): FalkorDB Export (--falkordb / --falkordb-push), MCP Stdio Server (graphify.serve), Neo4j Export (--neo4j / --neo4j-push), SVG & GraphML Exports (--svg / --graphml), Token Reduction Benchmark (graphify benchmark), Wiki Export (--wiki), GitHub Repo Clone (graphify clone), Cross-Repo & Monorepo Graph Merge (graphify merge-graphs) (+9 more)

### Community 18 - "Semantic Extraction Spec & Ingest"
Cohesion: 0.17
Nodes (10): URL Ingestion (/graphify add / graphify.ingest.ingest), Extraction Subagent Specification, Semantic Similarity & Hyperedge Rules, Whisper Video/Audio Transcription (transcribe_all), Incremental Graph Merge (build_merge), Graph Diff Reporting (graph_diff), Incremental Change Detection (detect_incremental), AST Structural Extraction (graphify.extract.extract) (+2 more)

### Community 19 - "useDiagramRouting.ts"
Cohesion: 0.24
Nodes (12): vitest, DiagramRoutingInput, DiagramRoutingOutput, emptyConflicts, emptyRoles, FakeWorker, useDiagramRouting(), resolvePorts() (+4 more)

### Community 20 - "Graph Visualization UI Screenshot"
Cohesion: 0.19
Nodes (15): Nojstd8 Codebase Knowledge Graph Snapshot, Communities Filter List Panel, Translucent Community Hull Overlay, Community Rows with Color Swatch and Node Counts, Active Dark Mode Theme, Degree-Scaled Color-Coded Nodes, Force-Directed Graph Canvas, Graph Summary Footer (618 nodes, 1540 edges, 21 communities) (+7 more)

### Community 21 - "wireLayoutReference.ts"
Cohesion: 0.29
Nodes (10): anchor(), Box, dist(), layoutWires(), overlaps(), Point, roundedWire(), segmentBox() (+2 more)

### Community 22 - "Performance Testing Methodology"
Cohesion: 0.24
Nodes (11): Observed Linux x86-64 Baseline (Node 26.13.1), Deterministic Graph Fixture, Edge Routing (route / drag), Graph Compilation (compile), Graph Layout (layout), Graph performance tests, Graph Serialization (serialize), History Snapshot Creation (history) (+3 more)

### Community 23 - "Core Frontend Runtime Packages"
Cohesion: 0.17
Nodes (12): dependencies, clsx@^2.1.1, dagre@^0.8.5, html-to-image@^1.11.11, lucide-react@^0.460.0, react@^18.3.1, react-dom@^18.3.1, @xyflow/react@^12.3.6 (+4 more)

### Community 24 - "Swarm Coordination & Channels"
Cohesion: 0.21
Nodes (7): Channels, Quota Exhaustion & Model Switching, Shared Message Board, Swarm Stall Monitor (swarm_monitor), Swarm Narrator (swarm_narrator), swarm Management Tool, Swarm Coordinator Skill (swarm)

### Community 25 - "Package NPM Scripts"
Cohesion: 0.18
Nodes (11): scripts, build, check, check:graph, dev, perf:graph, prepare, preview (+3 more)

### Community 26 - "Swarm Coordinator Guidelines"
Cohesion: 0.18
Nodes (10): Addressing, Do not do the work, Keep it going, Shape it, Start it, The monitor, The narrator, Things that will bite (+2 more)

### Community 27 - "Bundle & Cycle Optimization Audit"
Cohesion: 0.27
Nodes (6): Project Optimization Audit (2026-11-30), index.html Root Shell, nojstd Turing Diagram Editor, Project Persistence and Export Formats, Frontend Stack (React, TypeScript, React Flow, Zustand, Tailwind CSS, Vite, Vitest), Code Input for Diagram Blocks

### Community 28 - "ports.ts"
Cohesion: 0.17
Nodes (12): PortRolesStore, End, Endpoint, ends, normals, pinnedSide(), Point, restoreEdgePorts() (+4 more)

### Community 29 - "Graphify Export Reference Steps"
Cohesion: 0.22
Nodes (8): graphify reference: extra exports and benchmark, Step 6b - Wiki (only if --wiki flag), Step 7 - Neo4j export (only if --neo4j or --neo4j-push flag), Step 7a - FalkorDB export (only if --falkordb or --falkordb-push flag), Step 7b - SVG export (only if --svg flag), Step 7c - GraphML export (only if --graphml flag), Step 7d - MCP server (only if --mcp flag), Step 8 - Token reduction benchmark (only if total_words > 5000)

### Community 30 - "Vite Bundle Chunk Configuration"
Cohesion: 0.29
Nodes (4): vite@^5.4.11, @vitejs/plugin-react@^4.3.3, vite, @vitejs/plugin-react

### Community 31 - "Git Commit Hooks & Watcher"
Cohesion: 0.29
Nodes (6): Folder Watcher (--watch / graphify.watch), For git commit hook, For native CLAUDE.md integration, Git Post-Commit Auto-Rebuild Hook (graphify hook), graphify reference: commit hook and native CLAUDE.md integration, Source-read freshness

### Community 32 - "Graph Traversal & Memory Queries"
Cohesion: 0.29
Nodes (4): Node Explanation (/graphify explain), BFS/DFS Graph Traversal (graphify query), Shortest Path Query (/graphify path), Work Memory & Reflection Loop (save-result / reflect)

### Community 34 - "exportImage.ts"
Cohesion: 0.53
Nodes (4): html-to-image, exportDiagramAsImage(), HtmlToImageOptions, waitForDiagramRouting()

### Community 35 - "Graph Query Step Workflow"
Cohesion: 0.33
Nodes (5): For /graphify explain, For /graphify path, graphify reference: query, path, explain, Step 0 — Constrained query expansion (REQUIRED before traversal), Step 1 — Traversal

### Community 36 - "Browser QA Scenarios"
Cohesion: 0.40
Nodes (4): Browser Verification Skill (/browser), Empty & Invalid Input Handling, Confirmation Screenshot Capture, VTM / 5-Tuple Main Scenario

### Community 37 - "QA Verification Roadmap"
Cohesion: 0.50
Nodes (4): 12-Step Manual QA Verification Route, Future Work & Out-of-Scope Features (Multi-tape, NTM BFS, Conditional Breakpoints), Turing Machine IDE Check Route & QA Roadmap (Verified e6d601a), Resolved P0/P1/P2 Fixes (Drag, Submachine, Load-to-Tape, Edge Delete, SEARCH_L/R, LaTeX, Wire Routing, BFS Reachability, NodeInspector)

### Community 38 - "Browser Skill Overview Docs"
Cohesion: 0.50
Nodes (3): /browser — Браузерная проверка веб-приложения nojstd, Предварительные условия, Сценарии проверки в браузере

### Community 39 - "Add URL & Watch Docs"
Cohesion: 0.50
Nodes (3): For /graphify add, For --watch, graphify reference: add a URL and watch a folder

### Community 40 - "Incremental Update Docs"
Cohesion: 0.50
Nodes (3): For --cluster-only, For --update (incremental re-extraction), graphify reference: incremental update and cluster-only

### Community 49 - "simulator.ts"
Cohesion: 0.20
Nodes (17): appendVisitedPosition(), getConfigurationKey(), runTestCase(), RuntimeState, stepBackMachine(), stepMachine(), stepMachineCore(), visitedSetCache (+9 more)

### Community 50 - "initRuntimeState"
Cohesion: 0.15
Nodes (17): DEMO_PROJECT_1 (5-tuple symbol replacement), DEMO_PROJECT_2 (4-tuple binary increment), DEMO_PROJECT_3 (VTM word copy), resetStore(), resetStore(), initRuntimeState(), handleDebuggerKeyboardShortcut(), DEMO_PROJECT_1 (+9 more)

### Community 51 - "types.ts"
Cohesion: 0.27
Nodes (16): VTMCodePreview, ConfirmModalData, EditorSnapshot, ProjectSlice, RuleModalData, RulesSlice, SliceCreator, TuringStoreState (+8 more)

### Community 52 - "turing.ts"
Cohesion: 0.14
Nodes (16): BatchTestRunner, InfiniteTapeDock, RuntimeState, AlphabetConfig, FiveTupleRule, FourTupleRule, ProjectSession, TestCase (+8 more)

### Community 53 - "useCanvasDrag.ts"
Cohesion: 0.40
Nodes (4): @testing-library/react@^16.3.3, @testing-library/react, Drag, useCanvasDrag()

## Knowledge Gaps
- **78 isolated node(s):** `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `FalkorDB Export (--falkordb / --falkordb-push)`, `Neo4j Export (--neo4j / --neo4j-push)`, `SVG & GraphML Exports (--svg / --graphml)` (+73 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 313 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `useDiagramRouting.ts` to `Debugger UI & Docs Map`, `Vitest Testing Library Setup`, `exportImage.ts`, `transpiler.ts`, `exporter.ts`, `overviewScene.ts`, `Tailwind & Test DevDependencies`, `initRuntimeState`, `useCanvasDrag.ts`, `wireLayoutReference.ts`, `ports.ts`, `Vite Bundle Chunk Configuration`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **What connects `SessionManagerDrawer`, `Two-Way Canvas-Inspector Synchronization`, `FalkorDB Export (--falkordb / --falkordb-push)` to the rest of the system?**
  _78 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Debugger UI & Docs Map` be split into smaller, more focused modules?**
  _Cohesion score 0.06036662452591656 - nodes in this community are weakly interconnected._
- **Why does `@xyflow/react` connect `Debugger UI & Docs Map` to `exportImage.ts`, `overviewScene.ts`, `graphSlice.ts`, `Tailwind & Test DevDependencies`, `types.ts`, `turing.ts`, `useCanvasDrag.ts`, `Core Frontend Runtime Packages`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `Canvas UI & Store Sync` be split into smaller, more focused modules?**
  _Cohesion score 0.05226480836236934 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Debugger UI & Docs Map` to `exporter.ts`, `Tailwind & Test DevDependencies`, `useDiagramRouting.ts`, `useCanvasDrag.ts`, `Core Frontend Runtime Packages`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **Should `GitHub Pages Deploy Workflow` be split into smaller, more focused modules?**
  _Cohesion score 0.05873015873015873 - nodes in this community are weakly interconnected._