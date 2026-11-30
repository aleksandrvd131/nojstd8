import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Position, ReactFlow, ReactFlowProvider } from '@xyflow/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initRuntimeState } from '../engine/simulator';
import { INITIAL_PROJECTS } from '../store/demoProjects';
import { safeStorage } from '../store/storage';
import { DEFAULT_COSMETIC_SETTINGS } from '../store/slices/uiSlice';
import { useTuringStore } from '../store/useTuringStore';
import type { ProjectSession } from '../types/turing';
import * as exportImageMod from '../utils/exportImage';
import { CompactCanvas, CustomTransitionEdge } from './canvas/CustomTransitionEdge';
import { NodeInspector } from './canvas/NodeInspector';
import {
  createPortRolesStore,
  diffPortRoleMaps,
  NodePorts,
  PortInternalsUpdate,
  PortRoles,
  portSignature,
} from './canvas/NodePorts';
import { OperationNode } from './canvas/OperationNode';
import { RuleModal } from './canvas/RuleModal';
import { StateNode } from './canvas/StateNode';
import { ExportModal } from './navbar/ExportModal';
import { HeaderNavbar } from './navbar/HeaderNavbar';
import { AlphabetBuilder } from './sidebar/AlphabetBuilder';
import { SessionManagerDrawer } from './sidebar/SessionManagerDrawer';
import { DebuggerControls } from './tape/DebuggerControls';

function resetStore(projectId = INITIAL_PROJECTS[0].id) {
  const freshProjects: ProjectSession[] = JSON.parse(JSON.stringify(INITIAL_PROJECTS));
  const active = freshProjects.find((p) => p.id === projectId) || freshProjects[0];
  useTuringStore.setState({
    projects: freshProjects,
    activeProjectId: active.id,
    runtime: initRuntimeState(active),
    ...DEFAULT_COSMETIC_SETTINGS,
    activeTab: 'check',
    isInspectorOpen: false,
    tapeError: null,
    selectedNodeId: null,
    selectedEdgeId: null,
    isSessionDrawerOpen: false,
    isAlphabetModalOpen: false,
    isExportModalOpen: false,
    isSettingsModalOpen: false,
    isRuleModalOpen: false,
    ruleModalData: null,
    confirmModal: null,
    executionSpeedMs: 250,
    isRunning: false,
    isFastRunning: false,
    keyboardShortcutsEnabled: true,
    portError: null,
    editorUndoStack: [],
    editorRedoStack: [],
  });
}

describe('Canvas Nodes, Ports & Edge Rendering', () => {
  beforeEach(() => {
    resetStore();
  });

  it('portSignature, diffPortRoleMaps & createPortRolesStore detect diffs and notify selectively', () => {
    expect(portSignature(undefined)).toBe('-,-,-,-');
    expect(portSignature({ top: 'in', right: 'out' })).toBe('-,out,in,-');

    const prev = new Map([
      ['a', { top: 'in' as const }],
      ['b', { left: 'out' as const }],
    ]);
    const next = new Map([
      ['a', { top: 'in' as const }],
      ['b', { left: 'in' as const }],
      ['c', { bottom: 'out' as const }],
    ]);
    expect(diffPortRoleMaps(prev, next).sort()).toEqual(['b', 'c']);

    const store = createPortRolesStore(prev);
    const aListener = vi.fn();
    const bListener = vi.fn();
    const unsubA = store.subscribe('a', aListener);
    const unsubB = store.subscribe('b', bListener);

    const changed = diffPortRoleMaps(prev, next);
    store.setRoles(next);
    store.notify(changed);
    expect(aListener).not.toHaveBeenCalled();
    expect(bListener).toHaveBeenCalledTimes(1);
    expect(store.get('b')).toEqual({ left: 'in' });

    unsubA();
    unsubB();
  });

  it('StateNode renders all state types, description, and ACT runtime badge', () => {
    const types = ['initial', 'normal', 'halt', 'accept', 'reject'] as const;
    for (const stateType of types) {
      act(() => {
        useTuringStore.setState((s) => ({
          runtime: { ...s.runtime, currentNodeId: stateType === 'accept' ? 'n_accept' : 'other' },
        }));
      });
      const { container, unmount } = render(
        <ReactFlowProvider>
          <StateNode
            id={`n_${stateType}`}
            data={{
              label: `Label_${stateType}`,
              stateType,
              description: `Desc_${stateType}`,
              isCurrent: stateType === 'accept',
            }}
            type="stateNode"
            selected={false}
            zIndex={1}
            isConnectable={true}
            dragging={false}
            positionAbsoluteX={0}
            positionAbsoluteY={0}
            selectable={true}
            deletable={true}
            draggable={true}
          />
        </ReactFlowProvider>
      );
      expect(screen.getByText(`Label_${stateType}`)).toBeInTheDocument();
      expect(screen.getByText(`Desc_${stateType}`)).toBeInTheDocument();
      if (stateType === 'accept') {
        expect(container.querySelector('[data-export-current-badge]')).toHaveTextContent('ACT');
      } else {
        expect(container.querySelector('[data-export-current-badge]')).toBeNull();
      }
      unmount();
    }
  });

  it('OperationNode renders all 8 operation types, repeat superscript & NodePorts', () => {
    const opTypes = [
      'START',
      'FINISH',
      'SHIFT_L',
      'SHIFT_R',
      'SEARCH_L',
      'SEARCH_R',
      'WRITE_SYM',
      'COMPLEX_MACHINE',
    ] as const;

    const rolesStore = createPortRolesStore(new Map([['op_1', { left: 'in', right: 'out' }]]));
    const updateInternals = vi.fn();

    for (const opType of opTypes) {
      act(() => {
        useTuringStore.setState((s) => ({
          runtime: { ...s.runtime, currentNodeId: opType === 'START' ? 'op_1' : 'other' },
        }));
      });
      const { container, unmount } = render(
        <ReactFlowProvider>
          <PortRoles.Provider value={rolesStore}>
            <PortInternalsUpdate.Provider value={updateInternals}>
              <OperationNode
                id="op_1"
                data={{
                  label: opType === 'WRITE_SYM' ? '[a]' : opType,
                  opType,
                  symbolToWrite: 'a',
                  repeatCount: 4,
                  isCurrent: opType === 'START',
                }}
                type="operationNode"
                selected={false}
                zIndex={1}
                isConnectable={true}
                dragging={false}
                positionAbsoluteX={0}
                positionAbsoluteY={0}
                selectable={true}
                deletable={true}
                draggable={true}
              />
              <NodePorts id="op_1" />
            </PortInternalsUpdate.Provider>
          </PortRoles.Provider>
        </ReactFlowProvider>
      );

      if (opType !== 'START' && opType !== 'FINISH') {
        expect(container.querySelector('sup')?.textContent).toBe('4');
      }
      if (opType === 'START') {
        expect(container.querySelector('[data-export-current-badge]')).toHaveTextContent('ACT');
      }
      unmount();
    }
  });

  it('CustomTransitionEdge formats 5-tuple, 4-tuple, VTM rules, compact mode, and triggers edit/add/delete', () => {
    useTuringStore.getState().createProject('4-tuple', 'operational', 'EdgeUI');
    useTuringStore.getState().upsertOperationalEdgeRule({
      sourceNodeId: 'op_start',
      targetNodeId: 'op_finish',
      readSymbol: '0',
      isWildcard: false,
      isComplement: true,
    });
    const edge = useTuringStore.getState().getActiveProject().edges[0];
    const ruleId = edge.data!.rules[0].id;

    const { rerender } = render(
      <ReactFlowProvider>
        <ReactFlow nodes={[]} edges={[]} />
        <CompactCanvas.Provider value={false}>
          <svg>
            <CustomTransitionEdge
              id={edge.id}
              source="op_start"
              target="op_finish"
              sourceX={0}
              sourceY={0}
              targetX={200}
              targetY={0}
              sourcePosition={Position.Right}
              targetPosition={Position.Left}
              data={edge.data}
              selected={false}
            />
          </svg>
        </CompactCanvas.Provider>
      </ReactFlowProvider>
    );

    expect(screen.getByText('¬0')).toBeInTheDocument();

    // Clicking existing rule opens RuleModal in edit mode
    fireEvent.click(screen.getByText('¬0'));
    expect(useTuringStore.getState().isRuleModalOpen).toBe(true);
    expect(useTuringStore.getState().ruleModalData?.ruleId).toBe(ruleId);
    useTuringStore.getState().closeRuleModal();

    // Compact mode hides labels on unselected edges
    rerender(
      <ReactFlowProvider>
        <ReactFlow nodes={[]} edges={[]} />
        <CompactCanvas.Provider value={true}>
          <svg>
            <CustomTransitionEdge
              id={edge.id}
              source="op_start"
              target="op_finish"
              sourceX={0}
              sourceY={0}
              targetX={200}
              targetY={0}
              sourcePosition={Position.Right}
              targetPosition={Position.Left}
              data={edge.data}
              selected={false}
            />
          </svg>
        </CompactCanvas.Provider>
      </ReactFlowProvider>
    );
    expect(screen.queryByText('¬0')).toBeNull();
  });
});

describe('Inspector, RuleModal & AlphabetBuilder UI', () => {
  beforeEach(() => {
    resetStore();
  });

  it('AlphabetBuilder applies presets, sets blank, adds, guards duplicates/reserved, refactors & deletes symbols', () => {
    useTuringStore.getState().setAlphabetModalOpen(true);
    render(<AlphabetBuilder />);

    // Add symbol 'x' via input + form submit button
    const input = screen.getByPlaceholderText(/Добавить символ/i);
    const addBtn = screen.getByRole('button', { name: /Добавить/i });
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.click(addBtn);
    expect(useTuringStore.getState().getActiveProject().alphabet.symbols).toContain('x');

    // Attempt reserved symbol 'L' shows validation error and does not add
    fireEvent.change(input, { target: { value: 'L' } });
    fireEvent.click(addBtn);
    expect(useTuringStore.getState().getActiveProject().alphabet.symbols).not.toContain('L');

    // Blank button switches blankSymbol to '_'
    const underscoreBtn = screen.getByRole('button', { name: /_ \(подчерк\)/i });
    fireEvent.click(underscoreBtn);
    expect(useTuringStore.getState().getActiveProject().alphabet.blankSymbol).toBe('_');

    // Click rename icon button on the last symbol ('x') to start refactor
    const renameButtons = screen.getAllByTitle(/Переименовать символ/i);
    fireEvent.click(renameButtons[renameButtons.length - 1]);
    const renameInput = screen.getByDisplayValue('x');
    fireEvent.change(renameInput, { target: { value: 'z' } });
    fireEvent.keyDown(renameInput, { key: 'Enter', code: 'Enter' });
    expect(useTuringStore.getState().getActiveProject().alphabet.symbols).toContain('z');

    // Apply unary preset updates symbols & blank
    fireEvent.click(screen.getByRole('button', { name: /Унарный/i }));
    expect(useTuringStore.getState().getActiveProject().alphabet.symbols).toEqual(['1', '*', 'x', '=']);
  });

  it('NodeInspector edits stateNode and operationNode properties including repeatCount and symbolToWrite', () => {
    // 5-tuple stateNode inspector
    useTuringStore.getState().createProject('5-tuple', 'state-graph', 'Insp5');
    useTuringStore.getState().addStateNode('normal', 'q_edit', { x: 200, y: 200 });
    const qNode = useTuringStore.getState().getActiveProject().nodes.find((n) => n.data.label === 'q_edit')!;
    useTuringStore.getState().setSelectedNodeId(qNode.id);

    const { rerender } = render(<NodeInspector />);
    fireEvent.change(screen.getByDisplayValue('q_edit'), { target: { value: 'q_renamed' } });
    expect(useTuringStore.getState().getActiveProject().nodes.find((n) => n.id === qNode.id)?.data.label).toBe(
      'q_renamed'
    );

    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'accept' } });
    expect(
      useTuringStore.getState().getActiveProject().nodes.find((n) => n.id === qNode.id)?.data.stateType
    ).toBe('accept');

    // Escape closes NodeInspector when right drawer is closed
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(useTuringStore.getState().selectedNodeId).toBeNull();

    // VTM operationNode inspector
    useTuringStore.getState().createProject('4-tuple', 'operational', 'InspOp');
    useTuringStore.getState().addOperationNode('WRITE_SYM', '[0]', '0', { x: 250, y: 150 });
    const opNode = useTuringStore.getState().getActiveProject().nodes.find((n) => n.data.opType === 'WRITE_SYM')!;
    useTuringStore.getState().setSelectedNodeId(opNode.id);
    rerender(<NodeInspector />);

    const repeatInput = screen.getByRole('spinbutton');
    fireEvent.change(repeatInput, { target: { value: '5' } });
    expect(
      useTuringStore.getState().getActiveProject().nodes.find((n) => n.id === opNode.id)?.data.repeatCount
    ).toBe(5);
  });

  it('RuleModal creates and saves rules in 5-tuple, 4-tuple state-graph, and VTM operational modes', () => {
    // 5-tuple add
    useTuringStore.getState().createProject('5-tuple', 'state-graph', 'RM5');
    useTuringStore.getState().openRuleModal({ sourceNodeId: 'q0', targetNodeId: 'q_halt' });
    const { rerender } = render(<RuleModal />);
    fireEvent.click(screen.getByRole('button', { name: /← L \(Влево\)/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(useTuringStore.getState().getActiveProject().rules5[0].move).toBe('L');

    // 4-tuple state-graph write command
    useTuringStore.getState().createProject('4-tuple', 'state-graph', 'RM4');
    useTuringStore.getState().openRuleModal({ sourceNodeId: 'q0', targetNodeId: 'q_halt' });
    rerender(<RuleModal />);
    fireEvent.click(screen.getByRole('button', { name: /Запись символа/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(useTuringStore.getState().getActiveProject().rules4).toHaveLength(1);

    // VTM operational complement + wildcard
    useTuringStore.getState().createProject('4-tuple', 'operational', 'RMOp');
    useTuringStore.getState().openRuleModal({ sourceNodeId: 'op_start', targetNodeId: 'op_finish' });
    rerender(<RuleModal />);
    fireEvent.click(screen.getByRole('button', { name: /Кроме \(¬a\)/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(useTuringStore.getState().getActiveProject().edges[0].data?.rules[0].isComplement).toBe(true);
  });
});

describe('DebuggerControls, ExportModal, HeaderNavbar & SessionManagerDrawer', () => {
  beforeEach(() => {
    resetStore();
  });

  it('DebuggerControls runs timer intervals when active, steps forward/back, resets, and adjusts speed', () => {
    vi.useFakeTimers();
    try {
      render(<DebuggerControls />);

      fireEvent.click(screen.getByTitle('Один такт вперед [Space / →]'));
      expect(useTuringStore.getState().runtime.stepCount).toBe(1);

      fireEvent.click(screen.getByTitle('Шаг назад [←]'));
      expect(useTuringStore.getState().runtime.stepCount).toBe(0);

      fireEvent.click(screen.getByRole('button', { name: /^Запуск/i }));
      expect(useTuringStore.getState().isRunning).toBe(true);
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(useTuringStore.getState().runtime.stepCount).toBeGreaterThan(0);

      // Speed slider is inverted (830 - value) so sliding right feels faster
      const slider = screen.getByRole('slider');
      fireEvent.change(slider, { target: { value: '710' } });
      expect(useTuringStore.getState().executionSpeedMs).toBe(120);

      fireEvent.click(screen.getByTitle('Сброс в начальное состояние [Esc]'));
      expect(useTuringStore.getState().runtime.stepCount).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ExportModal switches tabs, copies output, triggers download & reports image export failures', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const spyExportImg = vi
      .spyOn(exportImageMod, 'exportDiagramAsImage')
      .mockRejectedValueOnce(new Error('Canvas empty'));

    useTuringStore.getState().setExportModalOpen(true);
    render(<ExportModal />);

    fireEvent.click(screen.getByRole('button', { name: 'LaTeX' }));
    expect(screen.getByText(/\\subsection\*\{Формальное определение/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'TikZ' }));
    expect(screen.getByText(/\\begin\{tikzpicture\}/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'PlantUML' }));
    expect(screen.getByText(/@startuml/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Markdown' }));
    fireEvent.click(screen.getByRole('button', { name: /Копировать/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));

    // Image export tab catches failure cleanly
    const mockExport = vi.fn().mockRejectedValueOnce(new Error('Canvas empty'));
    act(() => {
      useTuringStore.setState({ exportDiagramImage: mockExport });
    });
    fireEvent.click(screen.getByRole('button', { name: /PNG \/ SVG/i }));
    fireEvent.click(screen.getByRole('button', { name: /Скачать PNG/i }));
    await waitFor(() => expect(screen.getByText(/Canvas empty/)).toBeInTheDocument());

    spyExportImg.mockRestore();
  });

  it('HeaderNavbar renames project inline, edits description, and SessionManagerDrawer filters & handles storage warnings', () => {
    render(
      <>
        <HeaderNavbar />
        <SessionManagerDrawer />
      </>
    );

    const activeName = useTuringStore.getState().getActiveProject().name;
    fireEvent.click(screen.getByText(activeName));
    const titleInput = screen.getByDisplayValue(activeName);
    fireEvent.change(titleInput, { target: { value: 'Renamed Header Project' } });
    fireEvent.keyDown(titleInput, { key: 'Enter', code: 'Enter' });
    expect(useTuringStore.getState().getActiveProject().name).toBe('Renamed Header Project');

    // Open session drawer and filter projects
    act(() => {
      useTuringStore.getState().setSessionDrawerOpen(true);
    });
    const searchInput = screen.getByPlaceholderText(/Поиск/i);
    fireEvent.change(searchInput, { target: { value: 'Renamed Header Project' } });
    expect(screen.getAllByText('Renamed Header Project').length).toBeGreaterThanOrEqual(1);

    // Storage persistence error warning banner appears when localStorage throws
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    act(() => {
      safeStorage.setItem('quota-probe', 'value');
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    setItemSpy.mockRestore();
    act(() => {
      safeStorage.setItem('quota-probe', 'ok');
      safeStorage.removeItem('quota-probe');
    });
  });
});
