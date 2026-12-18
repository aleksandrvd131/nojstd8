# VTM regression checklist

Run `npm run check` for lint, type checking, tests and a production build.
Use [the performance guide](docs/PERFORMANCE_TESTING.md) for routing changes.

## Firefox smoke test

With Node 22+ and Firefox installed, run `npm run dev`, then in a second
terminal run `firefox --headless --no-remote --profile "$(mktemp -d)" --remote-debugging-port 9229`.
Run `node scripts/browser-smoke.mjs http://localhost:5173/` in a third terminal
using the URL printed by Vite. Stop Firefox and Vite after the test. The script
uses a disposable Firefox context with the default Russian UI.

## Manual checks

- [ ] Create a project, insert VTM code, connect nodes and edit a condition.
      Undo and redo the edit. Move the nodes and verify the wires follow.
- [ ] Rename a symbol used by a write node, a submachine, the initial tape
      and a test. Undo and redo, then run the test.
- [ ] Check an exact condition, a complement and a wildcard from the same
      node. Check a literal `*` separately from the wildcard.
- [ ] Step into and out of a submachine, step back, then resume execution.
      Verify the tape, head position and active transition.
- [ ] Save an initial tape, run the test suite, reload the browser and
      reopen the project. Verify that disjoint projects retain their own data.
- [ ] Export JSON and import it as a new project. Compare the diagram and
      test results. Check report and image exports in both languages.
- [ ] Refresh Graphify after code changes and run `npm run check:graph`.
