import { ProjectSession, TuringNode, operationRepeatCount } from '../types/turing';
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

export function exportProjectToJSON(project: ProjectSession): string {
  return JSON.stringify(project, null, 2);
}

export function importProjectFromJSON(jsonString: string): ProjectSession {
  const parsed = JSON.parse(jsonString) as Partial<ProjectSession> & {
    mode?: string;
    subMode?: string;
  };
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.id ||
    !parsed.alphabet ||
    !Array.isArray(parsed.alphabet.symbols) ||
    !Array.isArray(parsed.nodes) ||
    !Array.isArray(parsed.edges)
  ) {
    throw new Error('Некорректный формат файла проекта Машины Тьюринга.');
  }
  if (
    (parsed.mode && parsed.mode !== '4-tuple') ||
    (parsed.subMode && parsed.subMode !== 'operational')
  ) {
    throw new Error('Поддерживаются только проекты операционных диаграмм VTM (4-tuple).');
  }
  return {
    id: parsed.id,
    name: parsed.name || 'Импортированный проект',
    description: parsed.description || '',
    mode: '4-tuple',
    subMode: 'operational',
    alphabet: parsed.alphabet,
    nodes: parsed.nodes,
    edges: parsed.edges,
    rules4: Array.isArray(parsed.rules4) ? parsed.rules4 : [],
    subMachines: Array.isArray(parsed.subMachines) ? parsed.subMachines : [],
    initialTape:
      parsed.initialTape && typeof parsed.initialTape === 'object' ? parsed.initialTape : {},
    initialHeadPosition:
      typeof parsed.initialHeadPosition === 'number' ? parsed.initialHeadPosition : 0,
    initialHeadPositionExplicit: parsed.initialHeadPositionExplicit,
    testCases: Array.isArray(parsed.testCases) ? parsed.testCases : [],
    createdAt: parsed.createdAt || Date.now(),
    updatedAt: parsed.updatedAt || Date.now(),
  };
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
  latex += `  \\item ${text('Режим работы', 'Operating mode')}: ${text('Операционная диаграмма VTM (четвёрки)', 'Operational VTM diagram (four-tuples)')}\n`;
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
