import { describe, expect, it } from 'vitest';
import {
  getConfigurationKey,
  initRuntimeState,
  runTestCase,
  stepBackMachine,
  stepMachine,
  tokenizeTapeInput,
} from './simulator';
import { validateMachine, validateMachineCached } from './validator';
import {
  assignNearestEdgeHandles,
  buildEdgesFromRules,
  buildVTMCodeFragment,
  compileOperationalDiagramTo4Tuples,
  compileVTMCode,
  compileVTMCodeToNodesAndEdges,
  convert4TupleTo5Tuple,
  convert5TupleTo4Tuple,
  findFeedbackEdgeIds,
  parseVTMCode,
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
  FiveTupleRule,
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
    rules5: [],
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

function stateNode(
  id: string,
  stateType: 'initial' | 'normal' | 'halt' | 'accept' | 'reject',
  label = id,
  x = 0,
  y = 0
): TuringNode {
  return {
    id,
    type: 'stateNode',
    position: { x, y },
    data: { label, stateType },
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
      mode: '4-tuple',
      subMode: 'operational',
      rules: rules.map((r, i) => ({
        id: r.id ?? `${id}_r${i}`,
        readSymbol: r.readSymbol,
        isWildcard: r.isWildcard,
        isComplement: r.isComplement,
      })),
    },
  };
}

describe('simulator — tokenization, stepping, repeat, submachines, cycle detection & test runner', () => {
  it('tokenizeTapeInput matches longest multi-character symbols and handles blanks', () => {
    const alphabet: AlphabetConfig = { symbols: ['a', 'ab', 'abc', '0'], blankSymbol: 'λ' };
    expect(tokenizeTapeInput('', alphabet)).toEqual([]);
    expect(tokenizeTapeInput('abcab0aλ', alphabet)).toEqual(['abc', 'ab', '0', 'a', 'λ']);
    expect(tokenizeTapeInput('xyz', { symbols: ['0', '1'], blankSymbol: '_' })).toEqual(['x', 'y', 'z']);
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

  it('executes 5-tuple machine forward and steps back restoring full history', () => {
    const proj = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      nodes: [
        stateNode('q0', 'initial', 'q0'),
        stateNode('q1', 'normal', 'q1'),
        stateNode('qf', 'accept', 'qf'),
      ],
      rules5: [
        { id: 'r1', fromState: 'q0', readSymbol: '1', writeSymbol: '0', move: 'R', toState: 'q1' },
        { id: 'r2', fromState: 'q1', readSymbol: '0', writeSymbol: '1', move: 'N', toState: 'qf' },
      ],
      initialTape: { 0: '1', 1: '0' },
      initialHeadPosition: 0,
      initialHeadPositionExplicit: true,
    });

    let rt = initRuntimeState(proj);
    const key0 = getConfigurationKey(rt, 'λ');
    rt = stepMachine(proj, rt);
    expect(rt.currentNodeId).toBe('q1');
    expect(rt.headPosition).toBe(1);
    expect(rt.tape[0]).toBe('0');
    expect(rt.stepCount).toBe(1);
    expect(getConfigurationKey(rt, 'λ')).not.toBe(key0);

    rt = stepMachine(proj, rt);
    expect(rt.status).toBe('halted');
    expect(rt.currentNodeId).toBe('qf');
    expect(rt.tape[1]).toBe('1');

    // Step back restores prior configurations cleanly
    rt = stepBackMachine(rt);
    expect(rt.currentNodeId).toBe('q1');
    expect(rt.status).toBe('paused');
    expect(rt.tape[1]).toBe('0');

    rt = stepBackMachine(rt);
    expect(rt.currentNodeId).toBe('q0');
    expect(rt.headPosition).toBe(0);
    expect(rt.tape[0]).toBe('1');
    // Stepping back when history is empty is a no-op
    expect(stepBackMachine(rt)).toBe(rt);
  });

  it('executes 4-tuple state-graph machine for move commands and write commands', () => {
    const proj = makeProject({
      mode: '4-tuple',
      subMode: 'state-graph',
      nodes: [
        stateNode('q0', 'initial'),
        stateNode('q1', 'normal'),
        stateNode('qf', 'halt'),
      ],
      rules4: [
        { id: 'r1', fromState: 'q0', readSymbol: '0', command: '1', toState: 'q1' },
        { id: 'r2', fromState: 'q1', readSymbol: '1', command: 'L', toState: 'qf' },
      ],
      initialTape: { 0: '0' },
      initialHeadPosition: 0,
      initialHeadPositionExplicit: true,
    });

    let rt = initRuntimeState(proj);
    rt = stepMachine(proj, rt);
    expect(rt.currentNodeId).toBe('q1');
    expect(rt.tape[0]).toBe('1');
    expect(rt.headPosition).toBe(0);

    rt = stepMachine(proj, rt);
    expect(rt.status).toBe('halted');
    expect(rt.currentNodeId).toBe('qf');
    expect(rt.headPosition).toBe(-1);
    expect(rt.visitedPositions).toEqual(expect.arrayContaining([0, -1]));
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
    // START -> sr2 (exact '0' wins over complement & wildcard)
    rt = stepMachine(proj, rt);
    expect(rt.currentNodeId).toBe('sr2');
    // SHIFT_R repeatCount=2 performs both moves 0->2 in one tick and enters write
    rt = stepMachine(proj, rt);
    expect(rt.headPosition).toBe(2);
    expect(rt.currentNodeId).toBe('write');
    // WRITE_SYM writes '1' at pos 2 and moves to sl1
    rt = stepMachine(proj, rt);
    expect(rt.tape[2]).toBe('1');
    expect(rt.currentNodeId).toBe('sl1');
    // SEARCH_L scans left past non-blank cells to pos -1 in one tick and enters fin
    rt = stepMachine(proj, rt);
    expect(rt.headPosition).toBe(-1);
    expect(rt.currentNodeId).toBe('fin');
    // Stepping on FINISH node halts the machine
    rt = stepMachine(proj, rt);
    expect(rt.status).toBe('halted');
  });

  it('executes nested COMPLEX_MACHINE submachines with repeatCount and handles missing submachine error', () => {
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
      expectedHalt: 'any',
    };
    const res = runTestCase(mainProj, tc);
    expect(res.status).toBe('passed');
    expect(res.lastActualTape).toBe('##');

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

  it('detects repeating configurations (cycle detection) and evaluates runTestCase pass/fail modes', () => {
    const loopingProj = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      nodes: [stateNode('q0', 'initial'), stateNode('qf', 'halt')],
      rules5: [
        { id: 'r_loop', fromState: 'q0', readSymbol: 'λ', writeSymbol: 'λ', move: 'N', toState: 'q0' },
      ],
    });
    let rt = initRuntimeState(loopingProj);
    rt = stepMachine(loopingProj, rt);
    expect(rt.status).toBe('error');
    expect(rt.statusMessage).toContain('зацикливание');

    const tcLoop: TestCase = { id: 'tc1', name: 'loop', inputTape: '' };
    const failedLoop = runTestCase(loopingProj, tcLoop);
    expect(failedLoop.status).toBe('failed');
    expect(failedLoop.errorMessage).toContain('зацикливание');

    // Moving infinitely right without halting hits maxSteps timeout
    const infRight = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      nodes: [stateNode('q0', 'initial')],
      rules5: [
        { id: 'r_r', fromState: 'q0', readSymbol: 'λ', writeSymbol: 'λ', move: 'R', toState: 'q0' },
      ],
    });
    const failedMax = runTestCase(infRight, { id: 'tc2', name: 'max', inputTape: '' }, 25);
    expect(failedMax.status).toBe('failed');
    expect(failedMax.errorMessage).toContain('25');

    // Accept / reject / headPos mismatch checks
    const acceptProj = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      nodes: [stateNode('q0', 'initial'), stateNode('qacc', 'accept')],
      rules5: [
        { id: 'r1', fromState: 'q0', readSymbol: '1', writeSymbol: '0', move: 'R', toState: 'qacc' },
      ],
    });
    const mismatchRes = runTestCase(acceptProj, {
      id: 'tc3',
      name: 'mismatch',
      inputTape: '1',
      expectedTape: '1',
      expectedHeadPos: 0,
      expectedHalt: 'reject',
    });
    expect(mismatchRes.status).toBe('failed');
    expect(mismatchRes.errorMessage).toContain('Ожидалась лента');
    expect(mismatchRes.errorMessage).toContain('Ожидалась позиция головки');
    expect(mismatchRes.errorMessage).toContain('reject');
  });
});

describe('validator — all diagnostic codes and cached invalidation', () => {
  it('flags alphabet blank collisions, reserved characters, duplicates, and unknown tape/test symbols', () => {
    const proj = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      alphabet: { symbols: ['λ', 'R', '0', '0', '1'], blankSymbol: 'λ' },
      nodes: [stateNode('q0', 'initial'), stateNode('qf', 'halt')],
      rules5: [{ id: 'r1', fromState: 'q0', readSymbol: 'λ', writeSymbol: 'λ', move: 'N', toState: 'qf' }],
      initialTape: { 0: 'Z' },
      testCases: [{ id: 'tc1', name: 'bad sym', inputTape: '0Q', expectedTape: '0W' }],
    });

    const codes = validateMachine(proj).map((i) => i.id);
    expect(codes.some((id) => id.startsWith('alpha_blank_dup_'))).toBe(true);
    expect(codes.some((id) => id.startsWith('alpha_reserved_'))).toBe(true);
    expect(codes.some((id) => id.startsWith('alpha_dup_'))).toBe(true);
    expect(codes).toContain('unknown_initial_tape_symbols');
    expect(codes).toContain('unknown_test_symbols_tc1');

    // Cache hit returns identical reference
    const first = validateMachineCached(proj);
    const second = validateMachineCached(proj);
    expect(second).toBe(first);
  });

  it('validates 5-tuple & 4-tuple state graphs: start/halt counts, terminal outgoing, determinism, reachability, completeness', () => {
    const noStartOrHalt = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      nodes: [stateNode('q1', 'normal'), stateNode('q2', 'normal')],
    });
    const ids1 = validateMachine(noStartOrHalt).map((i) => i.id);
    expect(ids1).toContain('no_initial_state');
    expect(ids1).toContain('no_halt_state');
    expect(ids1).toContain('isolated_q1');

    const conflictProj = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      nodes: [
        stateNode('q0a', 'initial'),
        stateNode('q0b', 'initial'),
        stateNode('qf', 'accept'),
        stateNode('q_unreach', 'normal'),
      ],
      rules5: [
        { id: 'r1', fromState: 'q0a', readSymbol: '0', writeSymbol: '1', move: 'R', toState: 'qf' },
        { id: 'r2', fromState: 'q0a', readSymbol: '0', writeSymbol: '0', move: 'L', toState: 'q0b' },
        { id: 'r_term', fromState: 'qf', readSymbol: 'λ', writeSymbol: 'λ', move: 'N', toState: 'q0a' },
        { id: 'r_un', fromState: 'q_unreach', readSymbol: '1', writeSymbol: '1', move: 'N', toState: 'qf' },
      ],
      edges: buildEdgesFromRules(
        [
          { id: 'r1', fromState: 'q0a', readSymbol: '0', writeSymbol: '1', move: 'R', toState: 'qf' },
          { id: 'r_term', fromState: 'qf', readSymbol: 'λ', writeSymbol: 'λ', move: 'N', toState: 'q0a' },
          { id: 'r_un', fromState: 'q_unreach', readSymbol: '1', writeSymbol: '1', move: 'N', toState: 'qf' },
        ],
        '5-tuple',
        'state-graph'
      ),
    });
    const ids2 = validateMachine(conflictProj).map((i) => i.id);
    expect(ids2).toContain('multiple_initial_states');
    expect(ids2).toContain('non_det_q0a:::0');
    expect(ids2).toContain('terminal_outgoing_qf');
    expect(ids2).toContain('unreachable_q_unreach');
    expect(ids2).toContain('incomplete_q0a');
  });

  it('validates VTM operational diagrams: START/FINISH, outgoing from FINISH, complement overlap, and submachine cycles', () => {
    const brokenSubA: SubMachine = {
      id: 'subA',
      name: 'SubA',
      nodes: [opNode('sa_s', 'START', 'START'), opNode('sa_call', 'COMPLEX_MACHINE', 'B', { subMachineId: 'subB' })],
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

describe('transpiler — 5<->4 conversion, operational compilation, edges, feedback cycles & VTM parser', () => {
  it('converts 5-tuple rules to 4-tuple (avoiding existing aux ID collisions) and back', () => {
    const rules5: FiveTupleRule[] = [
      { id: 'r_same', fromState: 'q0', readSymbol: '0', writeSymbol: '0', move: 'R', toState: 'q1' },
      { id: 'r_stay', fromState: 'q0', readSymbol: '1', writeSymbol: '0', move: 'N', toState: 'q1' },
      { id: 'r_both', fromState: 'q1', readSymbol: '0', writeSymbol: '1', move: 'L', toState: 'q2' },
    ];
    const { rules4: r4, auxiliaryNodes } = convert5TupleTo4Tuple(rules5, new Set(['q0', 'q1', 'q2', 'q_aux_1']));
    expect(r4).toHaveLength(4);
    expect(auxiliaryNodes.some((n) => n.id === 'q_aux_1')).toBe(false);
    expect(r4.some((r) => r.toState === 'q_aux_1')).toBe(false);
    expect(r4.some((r) => r.toState === 'q_aux_2')).toBe(true);

    const directRules4: FourTupleRule[] = [
      { id: 'a', fromState: 'q0', readSymbol: '0', command: '1', toState: 'q1' },
      { id: 'b', fromState: 'q0', readSymbol: '1', command: 'R', toState: 'q2' },
    ];
    const backTo5 = convert4TupleTo5Tuple(directRules4);
    expect(backTo5[0]).toMatchObject({ readSymbol: '0', writeSymbol: '1', move: 'N', toState: 'q1' });
    expect(backTo5[1]).toMatchObject({ readSymbol: '1', writeSymbol: '1', move: 'R', toState: 'q2' });
  });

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
    expect(compiled.some((r) => r.fromState === 's' && r.readSymbol === '0' && r.toState === 'r2')).toBe(true);
    expect(compiled.some((r) => r.fromState === 's' && r.readSymbol === '1' && r.toState === 'f')).toBe(true);
    expect(compiled.some((r) => r.fromState === 's' && r.readSymbol === 'λ' && r.toState === 'f')).toBe(true);
    expect(compiled.some((r) => r.fromState === 'r2' && r.command === 'R' && r.toState === 'r2__repeat_1')).toBe(true);
    // SEARCH_R leaves the starting cell, scans non-blanks, and exits on the next blank.
    expect(compiled).toEqual(expect.arrayContaining([
      expect.objectContaining({ fromState: 'sr', readSymbol: 'λ', command: 'R', toState: 'sr__scan' }),
      expect.objectContaining({ fromState: 'sr__scan', readSymbol: '1', command: 'R', toState: 'sr__scan' }),
      expect.objectContaining({ fromState: 'sr__scan', readSymbol: 'λ', command: 'N', toState: 'w' }),
    ]));
  });

  it('builds edges preserving handles/offsets, assigns nearest handles, and detects DFS feedback cycles', () => {
    const rules4: FourTupleRule[] = [
      { id: 'r1', fromState: 'q0', readSymbol: '0', command: 'R', toState: 'q1' },
      { id: 'r2', fromState: 'q1', readSymbol: '1', command: 'L', toState: 'q0' },
    ];
    const existing: TuringEdge[] = [
      {
        id: 'custom_e',
        source: 'q0',
        target: 'q1',
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'customTransition',
        data: {
          mode: '4-tuple',
          subMode: 'state-graph',
          sourcePortMode: 'manual',
          targetPortMode: 'manual',
          labelOffset: { x: 10, y: -15 },
          rules: [],
        },
      },
    ];

    const built = buildEdgesFromRules(rules4, '4-tuple', 'state-graph', existing);
    expect(built).toHaveLength(2);
    const forward = built.find((e) => e.source === 'q0' && e.target === 'q1')!;
    expect(forward.id).toBe('custom_e');
    expect(forward.data?.isBiDirectional).toBe(true);
    expect(forward.data?.labelOffset).toEqual({ x: 10, y: -15 });
    expect(forward.sourceHandle).toBe('right');

    const nodes = [stateNode('q0', 'initial', 'q0', 0, 0), stateNode('q1', 'normal', 'q1', 300, 0)];
    const assigned = assignNearestEdgeHandles(nodes, built);
    expect(assigned).toHaveLength(2);

    const feedback = findFeedbackEdgeIds(nodes, built);
    expect(feedback.has('edge_q1_q0')).toBe(true);
    expect(feedback.has('custom_e')).toBe(false);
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
    expect(parseVTMCode('r', alphabet)).toHaveLength(1);

    const bad = parseVTMCodeDetailed('^3 r^9999 ?unknown', alphabet);
    expect(bad.errors.length).toBe(3);

    const frag = buildVTMCodeFragment(preview.ops, 'v1');
    expect(frag.nodes).toHaveLength(7);
    expect(frag.edges).toHaveLength(6);

    const directOps = compileVTMCodeToNodesAndEdges(preview.ops, alphabet, { idPrefix: 'c1', functions: [fn] });
    expect(directOps.nodes).toHaveLength(7);
    expect(directOps.rules4.length).toBeGreaterThan(0);

    const compiled = compileVTMCode('r 1', alphabet, { name: 'Write1' });
    expect(compiled.errors).toEqual([]);
    expect(compiled.projectName).toBe('Write1');
    expect(compiled.nodes.map((n) => (n.data as OperationNodeData).opType)).toEqual([
      'SHIFT_R',
      'WRITE_SYM',
    ]);
  });
});

describe('exporter — JSON roundtrip, LaTeX/TikZ/PlantUML/Markdown generation', () => {
  it('exports and re-imports project JSON with default hydration and validation on bad payloads', () => {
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
    expect(importProjectFromJSON(minimalJson).subMode).toBe('state-graph');

    expect(() => importProjectFromJSON('{bad json')).toThrow();
    expect(() => importProjectFromJSON(JSON.stringify({ name: 'Missing fields' }))).toThrow(
      'Некорректный формат'
    );
  });

  it('escapes LaTeX special characters and renders LaTeX, TikZ, PlantUML, and Markdown across all machine modes', () => {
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
    expect(mdOp).toContain('| Состояние $q$ | Символ $a$ | Команда $C$ | След. сост. $q\'$ |');

    const proj5 = makeProject({
      mode: '5-tuple',
      subMode: 'state-graph',
      nodes: [stateNode('q0', 'initial', 'q0'), stateNode('qa', 'accept', 'qa')],
      rules5: [{ id: 'r5', fromState: 'q0', readSymbol: '1', writeSymbol: '0', move: 'L', toState: 'qa' }],
      edges: [
        {
          id: 'e5',
          source: 'q0',
          target: 'qa',
          type: 'customTransition',
          data: {
            mode: '5-tuple',
            rules: [{ id: 'r5', readSymbol: '1', writeSymbol: '0', move: 'L' }],
          },
        },
      ],
    });
    expect(exportToLaTeX(proj5)).toContain('5-кортежах');
    expect(exportToTikZ(proj5)).toContain('1 -> 0, L');
    expect(exportToPlantUML(proj5)).toContain('q0 --> qa : "1 -> 0, L"');
    expect(exportToMarkdown(proj5)).toContain('Сдвиг $d$');
  });
});
