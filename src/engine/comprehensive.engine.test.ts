import { describe, expect, it } from 'vitest';
import {
  MAX_CALL_STACK_DEPTH,
  getConfigurationKey,
  initRuntimeState,
  runTestCase,
  stepBackMachine,
  stepMachine,
  tokenizeTapeInput,
} from './simulator';
import { validateMachine, validateMachineCached } from './validator';
import {
  buildVTMCodeFragment,
  compileOperationalDiagramTo4Tuples,
  compileVTMCode,
  compileVTMCodeToNodesAndEdges,
  findFeedbackEdgeIds,
  parseVTMCodeDetailed,
  prepareVTMCode,
  resolveVTMCode,
} from './transpiler';
import {
  escapeLatex,
  exportProjectToJSON,
  exportToLaTeX,
  exportToMarkdown,
  exportToPlantUML,
  exportToTikZ,
  importProjectFromJSON,
} from './exporter';
import type {
  AlphabetConfig,
  FourTupleRule,
  OperationNodeData,
  ProjectSession,
  SubMachine,
  TestCase,
  TuringEdge,
  TuringNode,
} from '../types/turing';

function makeProject(overrides: Partial<ProjectSession> = {}): ProjectSession {
  return {
    id: 'proj_test',
    name: 'Test Machine',
    description: 'Unit test project',
    mode: '4-tuple',
    subMode: 'operational',
    alphabet: { symbols: ['0', '1', '#'], blankSymbol: 'λ' },
    nodes: [],
    edges: [],
    rules4: [],
    initialTape: {},
    initialHeadPosition: 0,
    testCases: [],
    subMachines: [],
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

function opNode(
  id: string,
  opType: OperationNodeData['opType'],
  label: string,
  extra: Partial<OperationNodeData> = {},
  x = 0,
  y = 0
): TuringNode {
  return {
    id,
    type: 'operationNode',
    position: { x, y },
    data: { label, opType, ...extra },
  };
}

function opEdge(
  id: string,
  source: string,
  target: string,
  rules: Array<{
    id?: string;
    readSymbol: string;
    isWildcard?: boolean;
    isComplement?: boolean;
  }>
): TuringEdge {
  return {
    id,
    source,
    target,
    type: 'customTransition',
    data: {
      rules: rules.map((r, i) => ({
        id: r.id ?? `${id}_r${i}`,
        readSymbol: r.readSymbol,
        isWildcard: r.isWildcard,
        isComplement: r.isComplement,
      })),
    },
  };
}

/** Minimal reference 4-tuple VM to verify compiled 4-tuple rules match VTM simulation. */
function runCompiled4Tuples(
  rules: FourTupleRule[],
  startState: string,
  tapeInit: Record<number, string>,
  headInit: number,
  blank: string,
  maxSteps = 200
) {
  let state = startState;
  let head = headInit;
  const tape: Record<number, string> = { ...tapeInit };
  let steps = 0;
  while (steps < maxSteps) {
    const sym = tape[head] ?? blank;
    const rule = rules.find((r) => r.fromState === state && r.readSymbol === sym);
    if (!rule) break;
    if (rule.command === 'L') head -= 1;
    else if (rule.command === 'R') head += 1;
    else if (rule.command !== 'N') tape[head] = rule.command;
    state = rule.toState;
    steps++;
  }
  return { state, head, tape, steps };
}

describe('simulator — tokenization, stepping, repeat, submachines, cycle detection & test runner', () => {
  it('tokenizeTapeInput matches longest multi-character symbols and handles blanks', () => {
    const alphabet: AlphabetConfig = { symbols: ['a', 'ab', 'abc', '0'], blankSymbol: 'λ' };
    expect(tokenizeTapeInput('', alphabet)).toEqual([]);
    expect(tokenizeTapeInput('abcab0aλ', alphabet)).toEqual(['abc', 'ab', '0', 'a', 'λ']);
    expect(tokenizeTapeInput('xyz', { symbols: ['0', '1'], blankSymbol: '_' })).toEqual([
      'x',
      'y',
      'z',
    ]);
  });

  it('initRuntimeState initializes tape map, head position, and detects missing entry node', () => {
    const emptyProj = makeProject();
    const errState = initRuntimeState(emptyProj);
    expect(errState.status).toBe('error');
    expect(errState.currentNodeId).toBe('');

    const opProj = makeProject({
      nodes: [opNode('s', 'START', 'START'), opNode('f', 'FINISH', 'FINISH')],
      initialTape: { [-2]: '1', 3: '0' },
      initialHeadPosition: -2,
    });
    const okState = initRuntimeState(opProj);
    expect(okState.status).toBe('idle');
    expect(okState.currentNodeId).toBe('s');
    expect(okState.headPosition).toBe(-2);
    expect(okState.tape[-2]).toBe('1');
    expect(okState.tape[3]).toBe('0');

    const customState = initRuntimeState(opProj, '101', 5);
    expect(customState.headPosition).toBe(5);
    expect(customState.tape).toEqual({ 0: '1', 1: '0', 2: '1' });
  });

  it('executes VTM forward and steps back restoring full history', () => {
    const proj = makeProject({
      nodes: [
        opNode('s', 'START', 'START'),
        opNode('w0', 'WRITE_SYM', '[0]', { symbolToWrite: '0' }),
        opNode('r', 'SHIFT_R', 'r'),
        opNode('w1', 'WRITE_SYM', '[1]', { symbolToWrite: '1' }),
        opNode('f', 'FINISH', 'FINISH'),
      ],
      edges: [
        opEdge('e1', 's', 'w0', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e2', 'w0', 'r', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e3', 'r', 'w1', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e4', 'w1', 'f', [{ readSymbol: '*', isWildcard: true }]),
      ],
      initialTape: { 0: '1', 1: '0' },
      initialHeadPosition: 0,
      initialHeadPositionExplicit: true,
    });

    let rt = initRuntimeState(proj);
    const key0 = getConfigurationKey(rt, 'λ');
    rt = stepMachine(proj, rt);
    expect(rt.currentNodeId).toBe('w0');
    rt = stepMachine(proj, rt);
    expect(rt.tape[0]).toBe('0');
    expect(getConfigurationKey(rt, 'λ')).not.toBe(key0);
    rt = stepMachine(proj, rt);
    expect(rt.headPosition).toBe(1);
    rt = stepMachine(proj, rt);
    expect(rt.tape[1]).toBe('1');
    rt = stepMachine(proj, rt);
    expect(rt.status).toBe('halted');

    rt = stepBackMachine(rt);
    expect(rt.status).toBe('paused');
    expect(rt.tape[1]).toBe('0');
    while (rt.history.length > 0) rt = stepBackMachine(rt);
    expect(rt.currentNodeId).toBe('s');
    expect(rt.tape[0]).toBe('1');
    expect(stepBackMachine(rt)).toBe(rt);
  });

  it('executes VTM SHIFT_R repeatCount, SEARCH_L, WRITE_SYM, and rule priority exact > complement > wildcard', () => {
    const nodes: TuringNode[] = [
      opNode('start', 'START', 'START'),
      opNode('sr2', 'SHIFT_R', 'r^2', { repeatCount: 2 }),
      opNode('write', 'WRITE_SYM', '[1]', { symbolToWrite: '1' }),
      opNode('sl1', 'SEARCH_L', 'L'),
      opNode('fin', 'FINISH', 'FINISH'),
    ];
    const edges: TuringEdge[] = [
      opEdge('e_s_exact', 'start', 'sr2', [{ readSymbol: '0' }]),
      opEdge('e_s_comp', 'start', 'fin', [{ readSymbol: '0', isComplement: true }]),
      opEdge('e_s_wild', 'start', 'fin', [{ readSymbol: '*', isWildcard: true }]),
      opEdge('e_sr_w', 'sr2', 'write', [{ readSymbol: '*', isWildcard: true }]),
      opEdge('e_w_sl', 'write', 'sl1', [{ readSymbol: '*', isWildcard: true }]),
      opEdge('e_sl_f', 'sl1', 'fin', [{ readSymbol: '*', isWildcard: true }]),
    ];
    const proj = makeProject({
      nodes,
      edges,
      initialTape: { 0: '0', 1: '1', 2: '0' },
      initialHeadPosition: 0,
      initialHeadPositionExplicit: true,
    });

    let rt = initRuntimeState(proj);
    rt = stepMachine(proj, rt);
    expect(rt.currentNodeId).toBe('sr2');
    rt = stepMachine(proj, rt);
    expect(rt.headPosition).toBe(2);
    expect(rt.currentNodeId).toBe('write');
    rt = stepMachine(proj, rt);
    expect(rt.tape[2]).toBe('1');
    expect(rt.currentNodeId).toBe('sl1');
    rt = stepMachine(proj, rt);
    expect(rt.headPosition).toBe(-1);
    expect(rt.currentNodeId).toBe('fin');
    rt = stepMachine(proj, rt);
    expect(rt.status).toBe('halted');
  });

  it('records a terminal write, restores the incoming edge on rewind, and accepts a halt at the limit', () => {
    const project = makeProject({
      nodes: [
        opNode('s', 'START', 'START'),
        opNode('w', 'WRITE_SYM', '[1]', { symbolToWrite: '1' }),
      ],
      edges: [opEdge('sw', 's', 'w', [{ readSymbol: '*', isWildcard: true }])],
    });
    const before = stepMachine(project, initRuntimeState(project));
    const halted = stepMachine(project, before);
    expect(halted).toMatchObject({
      status: 'halted',
      stepCount: 2,
      lastStep: { tapeChange: { position: 0, before: 'λ', after: '1' } },
    });
    expect(stepBackMachine(halted)).toMatchObject({
      currentNodeId: 'w',
      stepCount: 1,
      activeEdgeId: 'sw',
      tape: before.tape,
    });
    expect(stepBackMachine(halted, 2).stepCount).toBe(0);
    expect(
      runTestCase(
        project,
        { id: 'terminal', name: 'Terminal write', inputTape: '', expectedTape: '1' },
        2
      )
    ).toMatchObject({ status: 'passed', lastStepsCount: 2 });
  });

  it('does not charge a step for observing root FINISH at the batch limit', () => {
    const project = makeProject({
      nodes: [opNode('s', 'START', 'START'), opNode('f', 'FINISH', 'FINISH')],
      edges: [opEdge('sf', 's', 'f', [{ readSymbol: '*' }])],
    });
    const test = { id: 'budget', name: 'budget', inputTape: '' };
    expect(runTestCase(project, test, 0)).toMatchObject({ status: 'failed', lastStepsCount: 0 });
    expect(runTestCase(project, test, 1)).toMatchObject({ status: 'passed', lastStepsCount: 1 });
    expect(runTestCase(project, test)).toMatchObject({ status: 'passed', lastStepsCount: 1 });
  });

  it('does not execute a same-ID submachine node when a root target is missing', () => {
    const project = makeProject({
      nodes: [opNode('s', 'START', 'START')],
      edges: [opEdge('sf', 's', 'missing', [{ readSymbol: '*' }])],
      subMachines: [
        {
          id: 'other',
          name: 'other',
          nodes: [opNode('missing', 'FINISH', 'FINISH')],
          edges: [],
        },
      ],
    });
    const entered = stepMachine(project, initRuntimeState(project));
    expect(stepMachine(project, entered)).toMatchObject({ status: 'error' });
  });

  it('stops a search at the scan limit without taking a branch from a nonblank cell', () => {
    const project = makeProject({
      nodes: [
        opNode('s', 'START', 'START'),
        opNode('r', 'SEARCH_R', 'R'),
        opNode('f', 'FINISH', 'FINISH'),
      ],
      edges: [
        opEdge('sr', 's', 'r', [{ readSymbol: '*' }]),
        opEdge('rf', 'r', 'f', [{ readSymbol: '*' }]),
      ],
      initialTape: Object.fromEntries(Array.from({ length: 100001 }, (_, index) => [index, '1'])),
      initialHeadPositionExplicit: true,
    });
    const before = stepMachine(project, initRuntimeState(project));
    expect(stepMachine(project, before)).toMatchObject({
      status: 'error',
      currentNodeId: 'r',
      headPosition: 0,
      statusMessage: expect.stringContaining('100000'),
    });
  });

  it('executes nested COMPLEX_MACHINE submachines with repeatCount, conditional return routing, missing-edge halt & recursion guard', () => {
    const subMachine: SubMachine = {
      id: 'sub_inc',
      name: 'MarkAndRight',
      nodes: [
        opNode('sm_start', 'START', 'START'),
        opNode('sm_w', 'WRITE_SYM', '[#]', { symbolToWrite: '#' }),
        opNode('sm_r', 'SHIFT_R', 'r'),
        opNode('sm_fin', 'FINISH', 'FINISH'),
      ],
      edges: [
        opEdge('sm_e1', 'sm_start', 'sm_w', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('sm_e2', 'sm_w', 'sm_r', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('sm_e3', 'sm_r', 'sm_fin', [{ readSymbol: '*', isWildcard: true }]),
      ],
    };

    const mainProj = makeProject({
      nodes: [
        opNode('start', 'START', 'START'),
        opNode('call', 'COMPLEX_MACHINE', 'F^2', { subMachineId: 'sub_inc', repeatCount: 2 }),
        opNode('fin', 'FINISH', 'FINISH'),
      ],
      edges: [
        opEdge('e1', 'start', 'call', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e2', 'call', 'fin', [{ readSymbol: '*', isWildcard: true }]),
      ],
      subMachines: [subMachine],
      initialTape: { 0: '0', 1: '0' },
    });

    const tc: TestCase = {
      id: 'tc_sub',
      name: 'Submachine repeats twice',
      inputTape: '00',
      expectedTape: '##',
      expectedHeadPos: 2,
    };
    const res = runTestCase(mainProj, tc);
    expect(res.status).toBe('passed');
    expect(res.lastActualTape).toBe('##');
    const mismatch = runTestCase(mainProj, { ...tc, inputTape: '#0', expectedTape: '0#' });
    expect(mismatch.lastOutputMismatch).toEqual({
      tapePosition: 0,
      writer: { nodeId: 'sm_w', subMachineId: 'sub_inc', step: 4 },
    });

    // Conditional outgoing edges on COMPLEX_MACHINE must branch on the symbol AFTER submachine finishes
    const branchProj = makeProject({
      nodes: [
        opNode('start', 'START', 'START'),
        opNode('call', 'COMPLEX_MACHINE', 'F', { subMachineId: 'sub_inc' }),
        opNode('w0', 'WRITE_SYM', '[0]', { symbolToWrite: '0' }),
        opNode('w1', 'WRITE_SYM', '[1]', { symbolToWrite: '1' }),
        opNode('fin', 'FINISH', 'FINISH'),
      ],
      edges: [
        opEdge('e1', 'start', 'call', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e_if_0', 'call', 'w1', [{ readSymbol: '0' }]),
        opEdge('e_if_1', 'call', 'w0', [{ readSymbol: '1' }]),
        opEdge('e_f1', 'w1', 'fin', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e_f2', 'w0', 'fin', [{ readSymbol: '*', isWildcard: true }]),
      ],
      subMachines: [subMachine],
    });
    // Input "01": submachine writes '#' at 0 and moves right onto '1' -> must take e_if_1 -> write '0'
    expect(
      runTestCase(branchProj, { id: 'b1', name: 'branch1', inputTape: '01', expectedTape: '#0' })
        .status
    ).toBe('passed');
    // Input "00": submachine writes '#' at 0 and moves right onto '0' -> must take e_if_0 -> write '1'
    expect(
      runTestCase(branchProj, { id: 'b2', name: 'branch0', inputTape: '00', expectedTape: '#1' })
        .status
    ).toBe('passed');

    // COMPLEX_MACHINE with no outgoing edge must halt cleanly after returning (not self-loop)
    const noExitProj = makeProject({
      nodes: [
        opNode('start', 'START', 'START'),
        opNode('call', 'COMPLEX_MACHINE', 'F', { subMachineId: 'sub_inc' }),
      ],
      edges: [opEdge('e1', 'start', 'call', [{ readSymbol: '*', isWildcard: true }])],
      subMachines: [subMachine],
    });
    const noExitRes = runTestCase(noExitProj, {
      id: 'nx',
      name: 'noExit',
      inputTape: '0',
      expectedTape: '#',
    });
    expect(noExitRes.status).toBe('passed');
    let stopped = initRuntimeState(noExitProj, '0', 0);
    for (let step = 0; step < 6; step++) stopped = stepMachine(noExitProj, stopped);
    expect(stopped.haltReason).toBe('no-transition');
    expect(stopped.currentNodeId).toBe('sm_fin');
    expect(stopped.callStack.map((frame) => frame.subMachineId)).toEqual([subMachine.id]);

    // Direct recursion hits MAX_CALL_STACK_DEPTH error cleanly
    const recSub: SubMachine = {
      id: 'sub_rec',
      name: 'Recursive',
      nodes: [
        opNode('rs', 'START', 'START'),
        opNode('rr', 'SHIFT_R', 'r'),
        opNode('rc', 'COMPLEX_MACHINE', 'Rec', { subMachineId: 'sub_rec' }),
        opNode('rf', 'FINISH', 'FINISH'),
      ],
      edges: [
        opEdge('re1', 'rs', 'rr', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('re2', 'rr', 'rc', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('re3', 'rc', 'rf', [{ readSymbol: '*', isWildcard: true }]),
      ],
    };
    const recProj = makeProject({
      nodes: [
        opNode('start', 'START', 'START'),
        opNode('call', 'COMPLEX_MACHINE', 'Rec', { subMachineId: 'sub_rec' }),
      ],
      edges: [opEdge('e1', 'start', 'call', [{ readSymbol: '*', isWildcard: true }])],
      subMachines: [recSub],
    });
    const recRes = runTestCase(recProj, { id: 'rec', name: 'rec', inputTape: '' }, 5000);
    expect(recRes.status).toBe('failed');
    expect(recRes.errorMessage).toContain(String(MAX_CALL_STACK_DEPTH));
    expect(() => exportToMarkdown(recProj, 'en')).toThrow(/recursive call/);
    expect(() => exportToLaTeX(recProj, 'en')).toThrow(/recursive call/);
    expect(
      compileOperationalDiagramTo4Tuples(
        recProj.nodes,
        recProj.edges,
        recProj.alphabet,
        recProj.subMachines
      ).some((rule) => rule.fromState.endsWith('__rc'))
    ).toBe(false);

    // Missing submachine reports error cleanly
    const brokenProj = makeProject({
      nodes: [
        opNode('start', 'START', 'START'),
        opNode('call', 'COMPLEX_MACHINE', 'Broken', { subMachineId: 'does_not_exist' }),
      ],
      edges: [opEdge('e1', 'start', 'call', [{ readSymbol: '*', isWildcard: true }])],
    });
    let rt = initRuntimeState(brokenProj);
    rt = stepMachine(brokenProj, rt);
    rt = stepMachine(brokenProj, rt);
    expect(rt.status).toBe('error');
    expect(rt.statusMessage).toContain('не найдена');
  });

  it('finds feedback edges on a long chain without exhausting the call stack', () => {
    const nodes = Array.from({ length: 12000 }, (_, index) => opNode(`n${index}`, 'SHIFT_R', 'r'));
    const edges = nodes
      .slice(1)
      .map((node, index) => opEdge(`e${index}`, nodes[index].id, node.id, []));
    edges.push(opEdge('back', nodes[nodes.length - 1].id, nodes[0].id, []));
    expect(findFeedbackEdgeIds(nodes, edges)).toEqual(new Set(['back']));
  });

  it('detects repeating configurations (cycle detection) and evaluates runTestCase pass/fail modes', () => {
    const loopingProj = makeProject({
      nodes: [opNode('s', 'START', 'START')],
      edges: [opEdge('e_loop', 's', 's', [{ readSymbol: '*', isWildcard: true }])],
    });
    let rt = initRuntimeState(loopingProj);
    rt = stepMachine(loopingProj, rt);
    expect(rt.status).toBe('error');
    expect(rt.statusMessage).toContain('зацикливание');

    const failedLoop = runTestCase(loopingProj, { id: 'tc1', name: 'loop', inputTape: '' });
    expect(failedLoop.status).toBe('failed');
    expect(failedLoop.errorMessage).toContain('зацикливание');

    const infRight = makeProject({
      nodes: [opNode('s', 'START', 'START'), opNode('r', 'SHIFT_R', 'r')],
      edges: [
        opEdge('e1', 's', 'r', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e2', 'r', 'r', [{ readSymbol: '*', isWildcard: true }]),
      ],
    });
    const failedMax = runTestCase(infRight, { id: 'tc2', name: 'max', inputTape: '' }, 25);
    expect(failedMax.status).toBe('failed');
    expect(failedMax.errorMessage).toContain('25');

    const mismatchProj = makeProject({
      nodes: [
        opNode('s', 'START', 'START'),
        opNode('w', 'WRITE_SYM', '[0]', { symbolToWrite: '0' }),
        opNode('r', 'SHIFT_R', 'r'),
        opNode('f', 'FINISH', 'FINISH'),
      ],
      edges: [
        opEdge('e1', 's', 'w', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e2', 'w', 'r', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e3', 'r', 'f', [{ readSymbol: '*', isWildcard: true }]),
      ],
    });
    const mismatchRes = runTestCase(mismatchProj, {
      id: 'tc3',
      name: 'mismatch',
      inputTape: '1',
      expectedTape: '1',
      expectedHeadPos: 0,
    });
    expect(mismatchRes.status).toBe('failed');
    expect(mismatchRes.errorMessage).toContain('Ожидалась лента');
    expect(mismatchRes.errorMessage).toContain('Ожидалась позиция головки');

    const wideTape = {
      id: 'tc4',
      name: 'Wide snapshot',
      inputTape: '',
      inputTapeSnapshot: { 0: '1', 10_000_000: '1' },
    };
    expect(runTestCase(mismatchProj, wideTape).status).toBe('passed');
    const wideAssertion = runTestCase(mismatchProj, { ...wideTape, expectedTape: '01' });
    expect(wideAssertion).toMatchObject({ status: 'failed', lastActualTape: undefined });
    expect(wideAssertion.errorMessage).toContain('1000000');
  });
});

describe('validator — all diagnostic codes and cached invalidation', () => {
  it('flags alphabet blank collisions, reserved characters, duplicates, and unknown tape/test symbols', () => {
    const proj = makeProject({
      alphabet: { symbols: ['λ', 'R', '0', '0', '1'], blankSymbol: 'λ' },
      nodes: [opNode('s', 'START', 'START'), opNode('f', 'FINISH', 'FINISH')],
      edges: [opEdge('e1', 's', 'f', [{ readSymbol: '*', isWildcard: true }])],
      initialTape: { 0: 'Z' },
      testCases: [{ id: 'tc1', name: 'bad sym', inputTape: '0Q', expectedTape: '0W' }],
    });

    const codes = validateMachine(proj).map((i) => i.id);
    expect(codes.some((id) => id.startsWith('alpha_blank_dup_'))).toBe(true);
    expect(codes.some((id) => id.startsWith('alpha_reserved_'))).toBe(true);
    expect(codes.some((id) => id.startsWith('alpha_dup_'))).toBe(true);
    expect(codes).toContain('unknown_initial_tape_symbols');
    expect(codes).toContain('unknown_test_symbols_tc1');

    const first = validateMachineCached(proj);
    const second = validateMachineCached(proj);
    expect(second).toBe(first);
  });

  it('validates VTM operational diagrams: START/FINISH, outgoing from FINISH, complement overlap, and submachine cycles', () => {
    const brokenSubA: SubMachine = {
      id: 'subA',
      name: 'SubA',
      nodes: [
        opNode('sa_s', 'START', 'START'),
        opNode('sa_call', 'COMPLEX_MACHINE', 'B', { subMachineId: 'subB' }),
      ],
      edges: [opEdge('e_ab', 'sa_s', 'sa_call', [{ readSymbol: '*', isWildcard: true }])],
    };
    const brokenSubB: SubMachine = {
      id: 'subB',
      name: 'SubB',
      nodes: [
        opNode('sb_s', 'START', 'START'),
        opNode('sb_f', 'FINISH', 'FINISH'),
        opNode('sb_call', 'COMPLEX_MACHINE', 'A', { subMachineId: 'subA' }),
      ],
      edges: [
        opEdge('e_ba1', 'sb_s', 'sb_f', [{ readSymbol: '0' }]),
        opEdge('e_ba2', 'sb_f', 'sb_call', [{ readSymbol: '1' }]),
      ],
    };

    const proj = makeProject({
      nodes: [
        opNode('s1', 'START', 'START'),
        opNode('s2', 'START', 'START2'),
        opNode('f1', 'FINISH', 'FINISH'),
        opNode('op_miss', 'COMPLEX_MACHINE', 'Missing'),
        opNode('op_notfound', 'COMPLEX_MACHINE', 'Ghost', { subMachineId: 'ghost' }),
        opNode('op_cyc', 'COMPLEX_MACHINE', 'Cycle', { subMachineId: 'subA' }),
        opNode('op_b', 'COMPLEX_MACHINE', 'CallB', { subMachineId: 'subB' }),
        opNode('op_unreach', 'SHIFT_R', 'r'),
      ],
      edges: [
        opEdge('e1', 's1', 'op_miss', [
          { readSymbol: '0', isComplement: true },
          { readSymbol: '1', isComplement: true },
        ]),
        opEdge('e2', 's1', 'f1', [{ readSymbol: '0', isComplement: true }]),
        opEdge('e3', 'f1', 'op_notfound', [{ readSymbol: '1' }]),
        opEdge('e4', 's2', 'op_cyc', [{ readSymbol: '*', isWildcard: true }]),
        opEdge('e5', 's2', 'op_b', [{ readSymbol: '1' }]),
        opEdge('e6', 'op_unreach', 'f1', [{ readSymbol: '0' }]),
      ],
      subMachines: [brokenSubA, brokenSubB],
    });

    const ids = validateMachine(proj).map((i) => i.id);
    expect(ids).toContain('multiple_start_ops');
    expect(ids).toContain('finish_outgoing_f1');
    expect(ids).toContain('non_det_op_s1_¬0');
    expect(ids).toContain('overlap_complement_s1');
    expect(ids).toContain('missing_submachine_op_miss');
    expect(ids).toContain('submachine_not_found_op_notfound');
    expect(ids).toContain('submachine_no_finish_op_cyc');
    expect(ids).toContain('submachine_finish_outgoing_op_b');
    expect(ids).toContain('submachine_cycle_subA');
    expect(ids).toContain('unreachable_op_unreach');

    const noStartOrFinish = makeProject({ nodes: [opNode('r', 'SHIFT_R', 'r')] });
    const idsEmpty = validateMachine(noStartOrFinish).map((i) => i.id);
    expect(idsEmpty).toContain('no_start_op');
    expect(idsEmpty).toContain('no_finish_op');
  });
});

describe('transpiler — operational compilation, feedback cycles & VTM parser', () => {
  it('compiles operational diagram with repeatCount, SEARCH_R, complement and wildcard rules into 4-tuples', () => {
    const alphabet: AlphabetConfig = { symbols: ['0', '1'], blankSymbol: 'λ' };
    const nodes: TuringNode[] = [
      opNode('s', 'START', 'START'),
      opNode('r2', 'SHIFT_R', 'r^2', { repeatCount: 2 }),
      opNode('sr', 'SEARCH_R', 'R'),
      opNode('w', 'WRITE_SYM', '[1]', { symbolToWrite: '1' }),
      opNode('f', 'FINISH', 'FINISH'),
    ];
    const edges: TuringEdge[] = [
      opEdge('e1', 's', 'r2', [{ readSymbol: '0' }]),
      opEdge('e2', 's', 'f', [{ readSymbol: '0', isComplement: true }]),
      opEdge('e3', 'r2', 'sr', [{ readSymbol: '*', isWildcard: true }]),
      opEdge('e4', 'sr', 'w', [{ readSymbol: '*', isWildcard: true }]),
      opEdge('e5', 'w', 'f', [{ readSymbol: '*', isWildcard: true }]),
    ];

    const compiled = compileOperationalDiagramTo4Tuples(nodes, edges, alphabet);
    expect(
      compiled.some((r) => r.fromState === 's' && r.readSymbol === '0' && r.toState === 'r2')
    ).toBe(true);
    expect(
      compiled.some((r) => r.fromState === 's' && r.readSymbol === '1' && r.toState === 'f')
    ).toBe(true);
    expect(
      compiled.some((r) => r.fromState === 's' && r.readSymbol === 'λ' && r.toState === 'f')
    ).toBe(true);
    expect(
      compiled.some(
        (r) => r.fromState === 'r2' && r.command === 'R' && r.toState === 'r2__repeat_1'
      )
    ).toBe(true);
    expect(compiled).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fromState: 'sr',
          readSymbol: 'λ',
          command: 'R',
          toState: 'sr__scan',
        }),
        expect.objectContaining({
          fromState: 'sr__scan',
          readSymbol: '1',
          command: 'R',
          toState: 'sr__scan',
        }),
        expect.objectContaining({
          fromState: 'sr__scan',
          readSymbol: 'λ',
          command: 'N',
          toState: 'w',
        }),
      ])
    );
  });

  it('compiles conditional post-SHIFT and post-WRITE branches to match VTM simulation semantics', () => {
    const alphabet: AlphabetConfig = { symbols: ['0', '1'], blankSymbol: '_' };
    const proj = makeProject({
      alphabet,
      nodes: [
        opNode('s', 'START', 'START'),
        opNode('r', 'SHIFT_R', 'r'),
        opNode('w1', 'WRITE_SYM', '[1]', { symbolToWrite: '1' }),
        opNode('w0', 'WRITE_SYM', '[0]', { symbolToWrite: '0' }),
        opNode('f_a', 'FINISH', 'FINISH_A'),
        opNode('f_b', 'FINISH', 'FINISH_B'),
      ],
      edges: [
        opEdge('e1', 's', 'r', [{ readSymbol: '*', isWildcard: true }]),
        // After SHIFT_R, branch on the NEW cell under head: '1' -> w0, '0' -> w1
        opEdge('e_r_1', 'r', 'w0', [{ readSymbol: '1' }]),
        opEdge('e_r_0', 'r', 'w1', [{ readSymbol: '0' }]),
        // After WRITE_SYM writes '0', only the '0' edge matches -> f_a (never f_b)
        opEdge('e_w0_a', 'w0', 'f_a', [{ readSymbol: '0' }]),
        opEdge('e_w0_b', 'w0', 'f_b', [{ readSymbol: '1' }]),
        opEdge('e_w1_b', 'w1', 'f_b', [{ readSymbol: '1' }]),
      ],
    });

    const compiled = compileOperationalDiagramTo4Tuples(proj.nodes, proj.edges, alphabet);

    // Tape "01", head=0: cell 0 is '0', cell 1 is '1'.
    // SHIFT_R moves to pos 1 (sees '1') -> w0 writes '0' at pos 1 -> f_a.
    let sim = initRuntimeState(proj, '01', 0);
    for (let i = 0; i < 20 && sim.status !== 'halted'; i++) sim = stepMachine(proj, sim);
    const vm1 = runCompiled4Tuples(compiled, 's', { 0: '0', 1: '1' }, 0, '_');
    expect(sim.currentNodeId).toBe('f_a');
    expect(vm1.state).toBe('f_a');
    expect(vm1.tape[1]).toBe('0');

    // Tape "10", head=0: cell 0 is '1', cell 1 is '0'.
    // SHIFT_R moves to pos 1 (sees '0') -> w1 writes '1' at pos 1 -> f_b.
    let sim2 = initRuntimeState(proj, '10', 0);
    for (let i = 0; i < 20 && sim2.status !== 'halted'; i++) sim2 = stepMachine(proj, sim2);
    const vm2 = runCompiled4Tuples(compiled, 's', { 0: '1', 1: '0' }, 0, '_');
    expect(sim2.currentNodeId).toBe('f_b');
    expect(vm2.state).toBe('f_b');
    expect(vm2.tape[1]).toBe('1');
  });

  it('detects DFS feedback cycles', () => {
    const nodes = [
      opNode('s', 'START', 'START', {}, 0, 0),
      opNode('r', 'SHIFT_R', 'r', {}, 300, 0),
    ];
    const edges = [
      opEdge('e_fwd', 's', 'r', [{ readSymbol: '*', isWildcard: true }]),
      opEdge('e_back', 'r', 's', [{ readSymbol: '*', isWildcard: true }]),
    ];

    const feedback = findFeedbackEdgeIds(nodes, edges);
    expect(feedback.has('e_back')).toBe(true);
    expect(feedback.has('e_fwd')).toBe(false);
  });

  it('parses, prepares, resolves, and compiles VTM shorthand code across success and syntax error paths', () => {
    const alphabet: AlphabetConfig = { symbols: ['0', '1'], blankSymbol: 'λ' };
    const fn: SubMachine = { id: 'fn_h', name: 'Helper', code: 'H', nodes: [], edges: [] };
    const fns = [fn];

    const preview = prepareVTMCode('r^2 l R L 1 λ H', alphabet, fns);
    expect(preview.errors).toEqual([]);
    expect(resolveVTMCode('r^2 l R L 1 λ H', alphabet, fns, preview)).toBe(preview);

    expect(preview.ops.map((o) => o.opType)).toEqual([
      'SHIFT_R',
      'SHIFT_L',
      'SEARCH_R',
      'SEARCH_L',
      'WRITE_SYM',
      'WRITE_SYM',
      'COMPLEX_MACHINE',
    ]);
    expect(preview.ops[0].repeatCount).toBe(2);

    const bad = parseVTMCodeDetailed('^3 r^9999 ?unknown', alphabet);
    expect(bad.errors.length).toBe(3);

    const frag = buildVTMCodeFragment(preview.ops, 'v1');
    expect(frag.nodes).toHaveLength(7);
    expect(frag.edges).toHaveLength(6);

    const directOps = compileVTMCodeToNodesAndEdges(preview.ops, alphabet, {
      idPrefix: 'c1',
      functions: [fn],
    });
    expect(directOps.nodes).toHaveLength(7);
    expect(directOps.rules4.length).toBeGreaterThan(0);

    const compiled = compileVTMCode('r 1', alphabet, { name: 'Write1' });
    expect(compiled.errors).toEqual([]);
    expect(compiled.projectName).toBe('Write1');
    expect(compiled.nodes.map((n) => n.data.opType)).toEqual(['SHIFT_R', 'WRITE_SYM']);
  });
});

describe('exporter — JSON roundtrip, LaTeX/TikZ/PlantUML/Markdown generation', () => {
  it('keeps legacy markers at the file boundary for root and nested transitions', () => {
    const edge = opEdge('e', 's', 'f', [{ readSymbol: '0', isComplement: true }]);
    edge.data!.sourcePortMode = 'manual';
    edge.data!.labelOffset = { x: 13, y: -7 };
    const diagram = {
      nodes: [opNode('s', 'START', 'START'), opNode('f', 'FINISH', 'FINISH')],
      edges: [edge],
    };
    const project = makeProject({
      ...diagram,
      subMachines: [{ id: 'nested', name: 'Nested', ...diagram }],
    });
    const file = JSON.parse(exportProjectToJSON(project));
    const format = { mode: '4-tuple', subMode: 'operational' };
    expect(file).toMatchObject(format);
    expect(file.edges[0].data).toMatchObject(format);
    expect(file.subMachines[0].edges[0].data).toMatchObject(format);
    expect(edge.data).not.toHaveProperty('mode');
    const imported = importProjectFromJSON(JSON.stringify(file));
    expect(imported.edges).toEqual(diagram.edges);
    expect(imported.subMachines).toEqual(project.subMachines);

    delete file.mode;
    delete file.subMode;
    expect(importProjectFromJSON(JSON.stringify(file))).toMatchObject(format);
    expect(() =>
      importProjectFromJSON(JSON.stringify({ ...file, subMode: 'state-graph' }))
    ).toThrow('VTM');
  });

  it('exports and re-imports VTM project JSON and rejects non-VTM or invalid payloads', () => {
    const proj = makeProject({
      nodes: [opNode('s', 'START', 'START'), opNode('f', 'FINISH', 'FINISH')],
      edges: [opEdge('e1', 's', 'f', [{ readSymbol: '0' }])],
      rules4: [{ id: 'r1', fromState: 's', readSymbol: '0', command: 'R', toState: 'f' }],
    });

    const json = exportProjectToJSON(proj);
    const imported = importProjectFromJSON(json);
    expect(imported.name).toBe('Test Machine');
    expect(imported.nodes).toHaveLength(2);
    expect(imported.edges).toHaveLength(1);
    expect(imported.createdAt).toBeGreaterThanOrEqual(1000);

    const minimalJson = JSON.stringify({
      id: 'min_1',
      name: 'Minimal',
      mode: '4-tuple',
      alphabet: { symbols: ['0'], blankSymbol: 'λ' },
      nodes: [],
      edges: [],
    });
    expect(importProjectFromJSON(minimalJson).subMode).toBe('operational');
    for (const invalid of [
      { nodes: [null] },
      { nodes: [{ id: 'state', data: { stateType: 'initial' }, position: { x: 0, y: 0 } }] },
      { edges: [{ ...proj.edges[0], data: { rules: [null] } }] },
      { subMachines: [{ id: 'sub', name: 'broken', nodes: [null], edges: [] }] },
      { testCases: [{ id: 'bad', name: 'bad', inputTape: 123 }] },
      { initialTape: { bad: '1' } },
      { initialHeadPosition: 0.5 },
    ]) {
      expect(() => importProjectFromJSON(JSON.stringify({ ...proj, ...invalid }))).toThrow(
        'Некорректный формат'
      );
    }

    const legacy5Json = JSON.stringify({
      id: 'old_5',
      mode: '5-tuple',
      alphabet: { symbols: ['0'], blankSymbol: '_' },
      nodes: [],
      edges: [],
    });
    expect(() => importProjectFromJSON(legacy5Json)).toThrow('VTM');
    expect(() => importProjectFromJSON('{bad json')).toThrow();
    expect(() => importProjectFromJSON(JSON.stringify({ name: 'Missing fields' }))).toThrow(
      'Некорректный формат'
    );
  });

  it('escapes LaTeX special characters and renders LaTeX, TikZ, PlantUML, and Markdown', () => {
    const escaped = escapeLatex('a_b #1 $2 % & \\ { }');
    expect(escaped).toContain('\\_');
    expect(escaped).toContain('\\#');
    expect(escaped).toContain('\\textbackslash{}');

    const opProj = makeProject({
      name: 'Ops_#1',
      nodes: [
        opNode('s', 'START', 'START', {}, 0, 0),
        opNode('r', 'SHIFT_R', 'r', { repeatCount: 2 }, 150, 0),
        opNode('f', 'FINISH', 'FINISH', {}, 300, 0),
      ],
      edges: [
        opEdge('e1', 's', 'r', [{ readSymbol: '0' }]),
        opEdge('e2', 'r', 'f', [{ readSymbol: '0', isComplement: true }]),
      ],
      rules4: [{ id: 'r1', fromState: 's', readSymbol: '0', command: 'R', toState: 'r' }],
    });

    const texOp = exportToLaTeX(opProj);
    expect(texOp).toContain('% Отчет по Машине Тьюринга: Ops_#1');
    expect(texOp).toContain('Операционная диаграмма VTM');
    expect(texOp).toContain('$\\neg$0');

    const tikzOp = exportToTikZ(opProj);
    expect(tikzOp).toContain('\\begin{tikzpicture}');
    expect(tikzOp).toContain('$^{2}$');

    const pumlOp = exportToPlantUML(opProj);
    expect(pumlOp).toContain('@startuml');
    expect(pumlOp).toContain('state "START" as s');
    expect(pumlOp).toContain('s --> r : "0"');
    expect(pumlOp).toContain('r --> f : "¬0"');

    const mdOp = exportToMarkdown(opProj);
    expect(mdOp).toContain('### Таблица переходов машины Тьюринга: Ops_#1');
    expect(mdOp).toContain("| Состояние $q$ | Символ $a$ | Команда $C$ | След. сост. $q'$ |");
  });
});
