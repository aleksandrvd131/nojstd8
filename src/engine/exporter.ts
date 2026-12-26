import {
  ProjectSession,
  TuringNode,
  TuringEdge,
  OperationalNodeType,
  VTM_PROJECT_FORMAT,
  operationRepeatCount,
  INPUT_HEAD_POSITIONS,
} from '../types/turing';
import { compileOperationalDiagramTo4Tuples, formatRuleCondition } from './transpiler';
import type { Language } from '../store/types';

const reportText = (language: Language) => (russian: string, english: string) =>
  language === 'en' ? english : russian;

function nodeLabel(node: TuringNode): string {
  const data = node.data;
  const count =
    data.opType && data.opType !== 'START' && data.opType !== 'FINISH'
      ? operationRepeatCount(data.repeatCount)
      : 1;
  const superscript = (n: number) =>
    String(n).replace(/\d/g, (digit) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)]);
  return `${data.label || node.id}${count > 1 ? superscript(count) : ''}`;
}

function latexNodeLabel(node: TuringNode, inMath = false): string {
  const data = node.data;
  const count =
    data.opType && data.opType !== 'START' && data.opType !== 'FINISH'
      ? operationRepeatCount(data.repeatCount)
      : 1;
  return `${escapeLatex(String(data.label || node.id))}${count > 1 ? (inMath ? `^{${count}}` : `$^{${count}}$`) : ''}`;
}

function mapProjectEdges(
  project: ProjectSession,
  transform: (edge: TuringEdge) => TuringEdge
): ProjectSession {
  return {
    ...project,
    edges: project.edges.map(transform),
    subMachines: project.subMachines.map((machine) => ({
      ...machine,
      edges: machine.edges.map(transform),
    })),
  };
}

export function exportProjectToJSON(project: ProjectSession): string {
  // Older readers use the redundant per-edge markers to size labels.
  const file = mapProjectEdges(project, (edge) =>
    edge.data ? { ...edge, data: { ...edge.data, ...VTM_PROJECT_FORMAT } } : edge
  );
  return JSON.stringify(file, null, 2);
}

export function importProjectFromJSON(jsonString: string): ProjectSession {
  return parseProject(JSON.parse(jsonString));
}

const operations = new Set<OperationalNodeType>([
  'START',
  'FINISH',
  'SHIFT_L',
  'SHIFT_R',
  'SEARCH_L',
  'SEARCH_R',
  'WRITE_SYM',
  'COMPLEX_MACHINE',
]);

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function validDiagram(nodes: TuringNode[], edges: TuringEdge[]) {
  return (
    Array.isArray(nodes) &&
    nodes.every(
      (node) =>
        isId(node?.id) &&
        Number.isFinite(node.position?.x) &&
        Number.isFinite(node.position?.y) &&
        operations.has(node.data?.opType) &&
        typeof node.data.label === 'string' &&
        (node.data.symbolToWrite === undefined || typeof node.data.symbolToWrite === 'string')
    ) &&
    Array.isArray(edges) &&
    edges.every(
      (edge) =>
        isId(edge?.id) &&
        isId(edge.source) &&
        isId(edge.target) &&
        (edge.data === undefined ||
          (Array.isArray(edge.data?.rules) &&
            edge.data.rules.every((rule) => isId(rule?.id) && typeof rule.readSymbol === 'string')))
    )
  );
}

export function hasCompatibleProjectFormat(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const { mode, subMode } = value as { mode?: unknown; subMode?: unknown };
  return (
    (mode === undefined || mode === VTM_PROJECT_FORMAT.mode) &&
    (subMode === undefined || subMode === VTM_PROJECT_FORMAT.subMode)
  );
}

function stripEdgeFormat(edge: TuringEdge): TuringEdge {
  if (!edge.data || !('mode' in edge.data || 'subMode' in edge.data)) return edge;
  const data = { ...edge.data };
  delete data.mode;
  delete data.subMode;
  return { ...edge, data };
}

function validSparseTape(tape: unknown): boolean {
  return (
    !!tape &&
    typeof tape === 'object' &&
    !Array.isArray(tape) &&
    Object.entries(tape).every(
      ([key, symbol]) =>
        Number.isSafeInteger(Number(key)) &&
        String(Number(key)) === key &&
        typeof symbol === 'string'
    )
  );
}

// Both JSON imports and persisted sessions cross the same untyped boundary.
// Incomplete diagrams remain editable; semantic errors belong to the validator.
export function parseProject(value: unknown): ProjectSession {
  const parsed = value as Partial<ProjectSession>;
  if (parsed && typeof parsed === 'object' && !hasCompatibleProjectFormat(parsed)) {
    throw new Error('Поддерживаются только проекты операционных диаграмм VTM.');
  }
  if (
    !isId(parsed?.id) ||
    !Array.isArray(parsed.alphabet?.symbols) ||
    !parsed.alphabet.symbols.every(isId) ||
    !isId(parsed.alphabet.blankSymbol) ||
    !parsed.nodes ||
    !parsed.edges ||
    !validDiagram(parsed.nodes, parsed.edges) ||
    (parsed.subMachines !== undefined &&
      (!Array.isArray(parsed.subMachines) ||
        !parsed.subMachines.every(
          (sm) =>
            isId(sm?.id) &&
            typeof sm.name === 'string' &&
            (sm.code === undefined || typeof sm.code === 'string') &&
            validDiagram(sm.nodes, sm.edges)
        ))) ||
    (parsed.testCases !== undefined &&
      (!Array.isArray(parsed.testCases) ||
        !parsed.testCases.every(
          (tc) =>
            isId(tc?.id) &&
            typeof tc.name === 'string' &&
            typeof tc.inputTape === 'string' &&
            (tc.inputTapeSnapshot === undefined || validSparseTape(tc.inputTapeSnapshot)) &&
            (tc.expectedTape === undefined || typeof tc.expectedTape === 'string') &&
            (tc.initialHeadPos === undefined || Number.isSafeInteger(tc.initialHeadPos))
        ))) ||
    (parsed.initialTape !== undefined && !validSparseTape(parsed.initialTape)) ||
    (parsed.initialHeadPosition !== undefined &&
      !Number.isSafeInteger(parsed.initialHeadPosition)) ||
    (parsed.inputHeadPosition !== undefined &&
      !INPUT_HEAD_POSITIONS.includes(parsed.inputHeadPosition))
  ) {
    throw new Error('Некорректный формат файла проекта Машины Тьюринга.');
  }
  return mapProjectEdges(
    {
      id: parsed.id,
      name: isId(parsed.name) ? parsed.name : 'Импортированный проект',
      description: typeof parsed.description === 'string' ? parsed.description : '',
      ...VTM_PROJECT_FORMAT,
      alphabet: parsed.alphabet,
      nodes: parsed.nodes,
      edges: parsed.edges,
      rules4: Array.isArray(parsed.rules4) ? parsed.rules4.filter((rule) => isId(rule?.id)) : [],
      subMachines: parsed.subMachines ?? [],
      initialTape: parsed.initialTape ?? {},
      initialHeadPosition: parsed.initialHeadPosition ?? 0,
      initialHeadPositionExplicit: parsed.initialHeadPositionExplicit === true,
      inputHeadPosition: parsed.inputHeadPosition,
      testCases: parsed.testCases ?? [],
      createdAt: parsed.createdAt || Date.now(),
      updatedAt: parsed.updatedAt || Date.now(),
    },
    stripEdgeFormat
  );
}

export function escapeLatex(text: string): string {
  if (!text) return '';
  return text.replace(/[\\#$_%&{}]/g, (char) => {
    switch (char) {
      case '\\':
        return '\\textbackslash{}';
      case '#':
        return '\\#';
      case '$':
        return '\\$';
      case '_':
        return '\\_';
      case '%':
        return '\\%';
      case '&':
        return '\\&';
      case '{':
        return '\\{';
      case '}':
        return '\\}';
      default:
        return char;
    }
  });
}

function compileReportRules(project: ProjectSession, language: Language) {
  const text = reportText(language);
  return compileOperationalDiagramTo4Tuples(
    project.nodes,
    project.edges,
    project.alphabet,
    project.subMachines,
    (node, reason) => {
      const label = node.data.label;
      throw new Error(
        reason === 'recursive'
          ? text(
              `Нельзя экспортировать рекурсивный вызов «${label}» в таблицу четвёрок.`,
              `Cannot export recursive call “${label}” to a four-tuple table.`
            )
          : text(
              `Нельзя экспортировать вызов «${label}»: подмашина или её START отсутствует.`,
              `Cannot export call “${label}”: the submachine or its START node is missing.`
            )
      );
    }
  );
}

export function exportToLaTeX(project: ProjectSession, language: Language = 'ru'): string {
  const text = reportText(language);
  const { alphabet, nodes, edges } = project;
  const blank = escapeLatex(alphabet.blankSymbol);
  const symbols = alphabet.symbols.map(escapeLatex).join(', ');
  const states = nodes.map((n) => latexNodeLabel(n, true)).join(', ');

  let latex = `% ${text('Отчет по Машине Тьюринга', 'Turing machine report')}: ${project.name}\n`;
  latex += `% ${text('Сгенерировано в nojstd', 'Generated with nojstd')}\n\n`;
  latex += `\\subsection*{${text('Формальное определение машины Тьюринга', 'Formal definition of the Turing machine')}}\n`;
  latex += `${text('Формально машина Тьюринга задается кортежем:', 'The Turing machine is defined by the following tuple:')}\n`;
  latex += `\\[ M = \\langle Q, \\Sigma, \\Gamma, \\delta, q_0, B, F \\rangle \\]\n`;
  latex += `\\begin{itemize}\n`;
  latex += `  \\item ${text('Множество состояний', 'Set of states')}: $Q = \\{ ${states} \\}$\n`;
  latex += `  \\item ${text('Входной алфавит', 'Input alphabet')}: $\\Sigma = \\{ ${symbols} \\}$\n`;
  latex += `  \\item ${text('Алфавит ленты', 'Tape alphabet')}: $\\Gamma = \\{ ${symbols}, ${blank} \\}$\n`;
  latex += `  \\item ${text('Пустой символ', 'Blank symbol')}: $B = '${blank}'$\n`;
  latex += `  \\item ${text('Режим работы', 'Operating mode')}: ${text('Операционная диаграмма VTM', 'Operational VTM diagram')}\n`;
  latex += `\\end{itemize}\n\n`;

  latex += `\\subsection*{${text('Таблица команд и переходов', 'Commands and transitions')}}\n`;
  const tableHeader = (columns: string[]) =>
    `${columns.map((column) => `\\textbf{${column}}`).join(' & ')} \\\\ \\hline\n`;

  const compiled = compileReportRules(project, language);
  latex += `\\begin{table}[h!]\n\\centering\n`;
  latex += `\\begin{tabular}{|c|c|c|}\n\\hline\n`;
  latex += tableHeader([
    text('Узел', 'Node'),
    text('Условие перехода', 'Transition condition'),
    text('След. узел', 'Next node'),
  ]);
  for (const e of edges) {
    const conds = (e.data?.rules || [])
      .map((r) => escapeLatex(formatRuleCondition(r)).replace(/¬/g, '$\\neg$'))
      .join(', ');
    latex += `$${escapeLatex(e.source)}$ & ${conds || '$\\varepsilon$'} & $${escapeLatex(e.target)}$ \\\\ \\hline\n`;
  }
  latex += `\\end{tabular}\n\\caption{${text('Переходы операционной диаграммы VTM', 'Operational VTM transitions')} (${compiled.length} ${text('скомпилированных 4-кортежей', 'compiled four-tuples')})}\n\\end{table}\n`;

  return latex;
}

export function exportToTikZ(project: ProjectSession, language: Language = 'ru'): string {
  const text = reportText(language);
  const { nodes, edges } = project;
  let tikz = `% ${text('TikZ диаграмма для Машины Тьюринга', 'TikZ diagram for the Turing machine')}: ${project.name}\n`;
  tikz += `% ${text('Требует', 'Requires')}: \\usepackage{tikz} ${text('и', 'and')} \\usetikzlibrary{automata, positioning, arrows.meta}\n\n`;
  tikz += `\\begin{tikzpicture}[->, >=Stealth, shorten >=1pt, auto, semithick]\n`;
  tikz += `  \\tikzstyle{every state}=[fill=white, draw=black, text=black, minimum size=1.1cm]\n\n`;

  const minX = nodes.length > 0 ? Math.min(...nodes.map((n) => n.position.x)) : 0;
  const minY = nodes.length > 0 ? Math.min(...nodes.map((n) => n.position.y)) : 0;

  for (const n of nodes) {
    const x = ((n.position.x - minX) / 80).toFixed(2);
    const y = (-((n.position.y - minY) / 80)).toFixed(2);
    const label = latexNodeLabel(n);

    const opts = ['state'];
    if (n.data.opType === 'START') opts.push('initial');
    if (n.data.opType === 'FINISH') opts.push('accepting');

    tikz += `  \\node[${opts.join(', ')}] (${cleanId(n.id)}) at (${x}, ${y}) {$${label}$};\n`;
  }

  if (edges.length > 0) {
    tikz += `\n  \\path\n`;
    for (const e of edges) {
      const rules = e.data?.rules || [];
      const labelText = rules
        .map((r) => escapeLatex(formatRuleCondition(r)).replace(/¬/g, '\\neg '))
        .join(', ');
      const isSelf = e.source === e.target;
      const edgeOpt = isSelf ? 'loop above' : e.data?.isBiDirectional ? 'bend left=18' : '';
      const optStr = edgeOpt ? `[${edgeOpt}]` : '';
      tikz += `    (${cleanId(e.source)}) edge ${optStr} node {\\footnotesize $${labelText}$} (${cleanId(e.target)})\n`;
    }
    tikz += `  ;\n`;
  }

  tikz += `\\end{tikzpicture}\n`;
  return tikz;
}

export function exportToPlantUML(project: ProjectSession): string {
  const { edges, nodes } = project;
  let puml = `@startuml\n`;
  puml += `' Turing Machine: ${project.name}\n`;
  puml += `skinparam state {\n`;
  puml += `  BackgroundColor White\n`;
  puml += `  BorderColor Black\n`;
  puml += `  ArrowColor DarkBlue\n`;
  puml += `}\n\n`;

  const startNode = nodes.find((n) => n.data.opType === 'START');
  if (startNode) {
    puml += `[*] --> ${cleanId(startNode.id)}\n`;
  }

  for (const n of nodes) {
    const label = nodeLabel(n).replace(/"/g, '\\"');
    puml += `state "${label}" as ${cleanId(n.id)}\n`;
    if (n.data.opType === 'FINISH') {
      puml += `${cleanId(n.id)} --> [*]\n`;
    }
  }

  puml += `\n`;

  for (const e of edges) {
    const rules = e.data?.rules || [];
    const labels = rules
      .map((r) => formatRuleCondition(r))
      .join(' \\n ')
      .replace(/"/g, '\\"');

    puml += `${cleanId(e.source)} --> ${cleanId(e.target)} : "${labels}"\n`;
  }

  puml += `@enduml\n`;
  return puml;
}

export function exportToMarkdown(project: ProjectSession, language: Language = 'ru'): string {
  const text = reportText(language);
  let md = `### ${text('Таблица переходов машины Тьюринга', 'Turing machine transition table')}: ${project.name}\n\n`;
  const state = text('Состояние', 'State');
  const symbol = text('Символ', 'Symbol');
  const nextState = text('След. сост.', 'Next state');

  const effectiveRules4 = compileReportRules(project, language);
  md += `| ${state} $q$ | ${symbol} $a$ | ${text('Команда', 'Command')} $C$ | ${nextState} $q'$ |\n`;
  md += `| :---: | :---: | :---: | :---: |\n`;
  for (const r of effectiveRules4) {
    md += `| \`${r.fromState}\` | \`${r.readSymbol}\` | \`${r.command}\` | \`${r.toState}\` |\n`;
  }

  return md;
}

function cleanId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_]/g, '_');
}
