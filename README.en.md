# nojstd — Turing machine diagram editor

[Русский](README.md) · **English**

nojstd is a web app for creating, editing, and debugging Turing machine diagrams. Use the visual editor to build diagrams, define alphabets and transition rules, and run machines on a tape with test inputs.

## Features

- **Diagram editor:** add blocks, configure connections and transition conditions, move and select elements, arrange diagrams automatically, and undo or redo edits.
- **Code input:** write a sequence of operations and turn it into a chain of blocks. Insert it into an existing diagram or use it to start a new project.
- **Machine operations:** start and halt the machine, move the tape head, search for a blank cell, write a symbol, or call a nested submachine.
- **Alphabet and tape:** use built-in or custom alphabets, choose the blank symbol, edit the two-way tape, and set the head's starting position.
- **Validation and debugging:** run static checks, step forward or backward, run or pause the machine, and use fast execution or batch testing.
- **Project management:** create, search, duplicate, and delete projects. Projects are saved in the browser's `localStorage`.

## Importing and exporting diagrams

- **Import JSON:** click **Import** in the project manager and select a previously exported JSON file.
- **Export JSON:** save a project from the project manager or the export dialog. You can import the JSON file later to continue editing.
- **Export for reports:** the export dialog supports LaTeX, TikZ, PlantUML, and Markdown.
- **Export images:** download a diagram as PNG or SVG.
- **Reuse machines:** call an existing machine from code or use it as a submachine in a diagram.

Use the report and image formats for publishing, and JSON for sharing editable projects.

## Getting started

[Open the app](https://aleksandrvd131.github.io/nojstd8/) to use it in your browser. Local development requires Node.js and npm.

```bash
# Go to the cloned repository
cd nojstd8

# Install dependencies and start the development server
npm install
npm run dev
```

Other commands:

```bash
npm test                 # Run tests
npm run test:watch       # Run tests in watch mode
npm run typecheck        # Check TypeScript types
npm run build            # Create a production build
npm run preview          # Preview the production build
npm run check            # Lint, type-check, test, and build
npm run check:graph      # Check that Graphify artifacts are up to date
```

## Simulation limits

The simulator runs deterministically on a single sparse tape that extends in both directions. It does not support multiple tapes or nondeterministic branching. The cycle detector tracks the last 256 configurations, so it can miss some cycles. Fast execution and batch testing default to a limit of 10,000 steps.

## Project structure

The app uses React, TypeScript, React Flow, Zustand, and Tailwind CSS, with Vite for builds and Vitest for tests. The authors developed the idea and set the requirements. They used ChatGPT and Gemini to help write application code and automated tests and to optimize the app. The authors reviewed the changes and test results.

```text
src/
├── components/
│   ├── canvas/       # Diagram editor, nodes, transitions, and inspector
│   ├── inspector/    # Diagnostics and code input
│   ├── navbar/       # Navigation and export dialog
│   ├── sidebar/      # Projects and alphabets
│   └── tape/         # Tape, debugger, and batch testing
├── engine/           # Simulation, validation, conversion, and export
├── store/            # Zustand state, persistence, and sample projects
├── hooks/            # Keyboard shortcuts
├── types/            # Diagram, rule, and project types
├── utils/            # Layout and image export
├── App.tsx
└── main.tsx
```

## License

The application code is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). The license allows you to use and modify the software for noncommercial and other expressly permitted purposes, and to distribute original and permitted modified copies. Uses outside those terms require separate permission from the copyright holders.

When distributing copies, include the license text or the URL stated in it, along with the required notice in [`NOTICE`](NOTICE). Third-party components retain their own licenses.
