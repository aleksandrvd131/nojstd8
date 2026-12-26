# Graph performance tests

`npm run perf:graph -- <operation> <shape> <nodes> [samples]` generates a
deterministic graph in memory and measures the actual application engine.
It does not change saved projects. Operations are `ports`, `route`, `drag`
(interactive routing), `layout`, `compile`, `history` (snapshot creation with
an empty rule table), `history-compiled` (with a populated rule table), and
`serialize`. Shapes are `isolated`, `chain`, `grid`, `hub`, and `loops`.
The output includes node and edge counts, sorted sample times, median, and
Node's heap usage at the end of the case. The first sample is cold; heap
usage includes the process baseline and is not peak or retained memory.

For example:

```sh
npm run perf:graph -- ports grid 1000 3
timeout 20s npm run perf:graph -- route grid 200 3
npm run perf:graph -- history chain 2000 50
node --expose-gc node_modules/vite-node/vite-node.mjs scripts/perf-graph.ts history-compiled chain 2000 50
```

Run each case in a separate process and use a timeout for large routed graphs.
The timeout includes process startup, setup, and all samples; a timeout does
not establish an individual sample duration. Timings include inexpensive
correctness checks; port resolution is performed outside router timings.
Use the same hardware, runtime, sample count and concurrency when comparing
results. Do not interpret these Node measurements as browser frame rates.

The fixture deliberately varies edge count and topology: the grid has
horizontal and vertical connections, the hub stresses high-degree ports,
and loops include self-loops and return edges. Route tests check that every
edge has a finite path; layout checks finite node positions. These checks do
not prove absence of overlaps or that the diagram executes correctly.

## Browser follow-up

With the Vite dev server running, start Firefox with WebDriver BiDi enabled
(`firefox --no-remote --profile <scratch-profile> --remote-debugging-port 9229`).
Add `--headless` for unattended runs. The benchmark opens a disposable browser
context and seeds its project through the real persistence entry point.

```sh
npm run perf:browser -- http://localhost:5173/ 64
npm run perf:browser -- http://localhost:5173/ 1000
npm run perf:browser -- http://localhost:5173/ 256 --dense
```

Run each case again with `--snow`. The cross-linked fixture adds two
symbol-specific branches per non-terminal node to the regular grid's wildcard
path. For pointer and wheel gestures the script reports p95 and worst frame
interval at gesture start, during movement, and during the 450 ms after the
last input. Large-diagram zoom-in cases check that full detail returns; large
drags check that the wire preview moves during the gesture. The undo/redo
cases replay a real move, rule edit, and four-node paste, verifying
both sides of each edit before timing repeated undo/redo shortcuts.

Use `--profile` in a separate run to count node and handle geometry reads,
record their measured time, count the mounted cards and label portals at
the end of each interaction, and time snapshot cloning and persistence calls.
`--hide-labels` uses the project's existing label visibility setting to isolate
the effect of labels. Geometry timings cover the instrumented DOM reads, not
all React rendering, layout, or paint. Before recording editing gestures and
history, the benchmark waits for the previous setup or edit to settle.

### Firefox interaction sample

Firefox 162.0.2, headless Linux on a Core Ultra 5 336H, Vite dev build.
Each cell is **p95 / worst frame interval** in ms from one sequential run per
configuration. The zoom below is the return from 0.19× to 0.80×. One-off start
and settle delays can be much larger than the p95 for the whole gesture.

| Fixture | Snow | Start | Movement | Settle |
| --- | --- | ---: | ---: | ---: |
| 64-node grid | Off | 16.1 / 16.1 | 17.1 / 17.2 | 17.1 / 17.2 |
| 64-node grid | On | 16.1 / 16.1 | 17.1 / 17.1 | 17.1 / 17.1 |
| 1,000-node grid | Off | 17.1 / 17.1 | 17.1 / 17.3 | 17.1 / 17.5 |
| 1,000-node grid | On | 17.1 / 17.1 | 17.1 / 17.5 | 17.5 / 34.2 |
| 256-node cross-linked (765 edges) | Off | 17.1 / 17.1 | 17.1 / 17.2 | 33.2 / 67.5 |
| 256-node cross-linked (765 edges) | On | 17.1 / 17.1 | 17.2 / 17.2 | 17.1 / 65.9 |

On the cross-linked fixture, drag movement and undo/redo measured:

| Interaction | Snow off | Snow on |
| --- | ---: | ---: |
| Drag 1 node: movement | 33.2 / 50.4 | 33.2 / 50.3 |
| Drag 4 nodes: movement | 17.1 / 17.2 | 17.1 / 17.3 |
| Drag 128 nodes: movement | 17.1 / 17.1 | 17.1 / 17.1 |
| Drag 128 nodes: release and settle | 33.3 / 33.3 | 17.3 / 33.2 |
| Undo/redo a move | 17.2 / 49.2 | 33.2 / 50.2 |
| Undo/redo a rule edit | 66.4 / 99.7 | 50.4 / 149.7 |
| Undo/redo a four-node paste | 67.3 / 100.6 | 133.2 / 167.1 |

In the initial dense zoom-in profile with snow off, movement was 17.2 / 17.3 ms
and settle was 49.3 / 83.4 ms. Returning to detail displayed 25 cards and 121
edge labels, with 50 node and 200 port rectangle reads. Letting React Flow's
resize observer do the first measurement reduced the reads to 25 and 100.
Culling offscreen label portals reduced the mounted label count to 77. The
detailed view now restores cards, wires, and labels on separate frames while
the overview remains visible. In separate profiled runs, hiding labels lowered
settle from 33.5 / 83.5 ms to 17.3 / 49.5 ms, with the same node and port read
counts. The remaining delay includes work outside the label portals.

Over 16 undo/redo pairs per case, the history profile recorded 37 ms of main
thread cloning for rule edits and 46 ms for paste. Paste triggered 1,556 port
rectangle reads compared with 300 for rule edits and zero for moves.
Position-only undo/redo avoids the full graph clone. Persistence is debounced,
so its serialization and writes may land after the timed shortcut burst.

### Further browser coverage

With an actual browser and representative hardware, load the same scales
into an isolated project and measure first render, pan/zoom, node drag (including
release), selection, multi-select, copy/paste, delete, undo/redo, auto-layout,
save/reload, project switching and simulation. Record frame times, long tasks,
and peak/retained memory after repeated edits. Repeat with minimap on and off,
mostly off-screen nodes, long labels, many edge rules, overlapping nodes,
and dense/obstructed edges. Check correctness and persistence after every
operation. This requires a browser: jsdom or engine timings cannot establish
interactive responsiveness.

## Baseline observed

On Linux x86-64 with Node 26.13.1, three samples per case (two cases running
concurrently) gave these medians. These figures are diagnostic, not budgets:

| Shape | Nodes | Edges | Normal routing | Interactive routing |
| --- | ---: | ---: | ---: | ---: |
| Chain | 200 | 199 | 10.62 ms | 15.20 ms |
| Grid | 100 | 189 | 596.17 ms | 131.14 ms |
| Grid | 200 | 384 | 3974.57 ms | 217.92 ms |
| Hub | 200 | 199 | 5302.65 ms | 317.99 ms |
| Loops | 200 | 278 | 3130.56 ms | 220.96 ms |

At 2,000 nodes, port resolution took 208.47 ms for a chain and 315.88 ms
for a grid; compilation took 41.99 ms and 70.55 ms respectively. These
figures include the benchmark's checks but exclude browser rendering.

After optimizing the router, follow-up runs on the same machine produced
medians of 120.52 ms for the 200-node grid, 613.65 ms for the 200-node hub,
100.27 ms for the 200-node loops, and 74.41 ms for interactive 200-node grid
routing. A 500-node grid completed normal routing in 685.58 ms in one sample;
the original run timed out after 15 seconds including startup and setup.
Runs were made under differing concurrent load, so these are indicative rather
than controlled speedup measurements.

### Review baseline (Node 26.14.0, Linux x86-64)

Three samples per case, separate processes run sequentially. Medians include
the cold sample. These engine measurements are not browser frame times.

| Operation | Shape | Nodes | Edges | Median |
| --- | --- | ---: | ---: | ---: |
| Ports | Grid | 2,000 | 3,954 | 97.38 ms |
| Compile | Grid | 2,000 | 3,954 | 3.19 ms |
| Route | Grid | 200 | 384 | 16.10 ms |
| Route | Hub | 200 | 199 | 26.76 ms |
| Drag | Grid | 200 | 384 | 12.48 ms |
| History | Chain | 2,000 | 1,999 | 7.40 ms |
| Serialize | Chain | 2,000 | 1,999 | 5.39 ms |

### Port resolution profile

The 2,000-node grid CPU profile attributed 653 of 854 samples in `ports.ts`
to scanning for obstacles along aligned edges. When both ports already match
the proposed pair, that scan cannot change the result. Skipping it, computing
distance once per endpoint and building the role map only after refinement
gave the following medians (ms):

| Shape | Nodes | Edges | Before | After |
| --- | ---: | ---: | ---: | ---: |
| Grid | 2,000 | 3,954 | 85.46 | 14.49 |
| Chain | 2,000 | 1,999 | 39.37 | 6.33 |
| Hub | 2,000 | 1,999 | 13.83 | 6.01 |
| Loops | 2,000 | 2,798 | 35.63 | 10.33 |

These are paired measurements, not comparisons with the earlier three-sample
baseline. Both versions ran in one Node process on the same fixtures, with a
correctness comparison before timing and 11 runs per version alternating
which ran first. Edges, roles and conflicts matched on all four fixtures
and 1,000 additional seeded graphs.

### Undo history and compiled rules

The history cases repeatedly snapshot one project, modeling edits where the
compiled commands stay the same. `history-compiled` compiles once before timing.
With `--expose-gc`, `retainedMiB` is the change in process heap after forced
garbage collection before and after the entire run. This estimates the added
heap retained by history, not peak memory or the total size of the application.

On a 2,000-node chain with 5,997 rules and 50 snapshots, deep-copying the
compiled table retained 125.08 MiB versus 72.62 MiB with an empty table.
Sharing the read-only table reduced the populated case to 72.58 MiB and
`distinctRuleTables` from 50 to 1. Editable graph data is still cloned.
Edits that generate new commands can retain multiple table versions.
