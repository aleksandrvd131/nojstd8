/// <reference types="vite/client" />

import { compileOperationalDiagramTo4Tuples } from '../engine/transpiler';
import { importProjectFromJSON } from '../engine/exporter';
import {
  buildSubMachineImport,
  getImportedSubMachineSourceVersion,
} from './slices/subMachineImport';
import type { ProjectSession } from '../types/turing';
import { markStaleTestResults } from './testResults';
import binaryCopy from './examples/binary-copy.json?raw';
import normalizedIncrement from './examples/normalized-increment.json?raw';

const importedExamples = [binaryCopy, normalizedIncrement].map(importProjectFromJSON);
const binaryCopyProject = importedExamples.find(
  (project) => project.id === 'project_vtm_1795522090410'
);
const normalizedIncrementProject = importedExamples.find(
  (project) => project.id === 'project_1796153682301'
);

if (binaryCopyProject && normalizedIncrementProject) {
  const existingFunction = normalizedIncrementProject.subMachines.find(
    (machine) => machine.code === 'K'
  );
  if (existingFunction) {
    // Keep the shipped normalized-increment call node's stable ID, but rebuild
    // its embedded K machine from the current copy project.
    const refreshed = buildSubMachineImport(
      normalizedIncrementProject,
      binaryCopyProject,
      existingFunction.code!,
      { x: 0, y: 0 },
      existingFunction.id
    );
    const dependencyPrefix = `${existingFunction.id}_dependency_`;
    const retained = normalizedIncrementProject.subMachines.filter(
      (machine) => machine.id !== existingFunction.id && !machine.id.startsWith(dependencyPrefix)
    );
    normalizedIncrementProject.subMachines = [
      ...retained,
      refreshed.sourceMachine,
      ...refreshed.dependencies,
    ];
    normalizedIncrementProject.rules4 = compileOperationalDiagramTo4Tuples(
      normalizedIncrementProject.nodes,
      normalizedIncrementProject.edges,
      normalizedIncrementProject.alphabet,
      normalizedIncrementProject.subMachines
    );
  }
}

// Keep the composite project first so a fresh install opens the project that
// demonstrates the connection to the separately editable copy machine.
export const EXAMPLE_PROJECTS =
  normalizedIncrementProject && binaryCopyProject
    ? [normalizedIncrementProject, binaryCopyProject]
    : importedExamples;

export function refreshBundledNormalizedIncrement(projects: ProjectSession[]): ProjectSession[] {
  const source = projects.find((project) => project.id === 'project_vtm_1795522090410');
  const targetIndex = projects.findIndex((project) => project.id === 'project_1796153682301');
  if (!source || targetIndex < 0) return projects;

  const target = projects[targetIndex];
  const imported = target.subMachines.find(
    (machine) => machine.code === 'K' && machine.id.startsWith(`function_${source.id}_`)
  );
  if (!imported || source.updatedAt <= (getImportedSubMachineSourceVersion(imported) ?? 0)) {
    return projects;
  }

  const refreshed = buildSubMachineImport(target, source, 'K', { x: 0, y: 0 }, imported.id);
  const dependencyPrefix = `${imported.id}_dependency_`;
  const retained = target.subMachines.filter(
    (machine) => machine.id !== imported.id && !machine.id.startsWith(dependencyPrefix)
  );
  const subMachines = [...retained, refreshed.sourceMachine, ...refreshed.dependencies];
  const updated = markStaleTestResults(target, {
    ...target,
    subMachines,
    rules4: compileOperationalDiagramTo4Tuples(
      target.nodes,
      target.edges,
      target.alphabet,
      subMachines
    ),
    updatedAt: Date.now(),
  });
  return projects.map((project, index) => (index === targetIndex ? updated : project));
}
