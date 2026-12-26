import type { ComponentProps } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  render,
  renderHook,
  screen,
  createEvent,
  fireEvent,
  waitFor,
  act,
  within,
} from '@testing-library/react';
import { INITIAL_PROJECTS } from '../store/demoProjects';
import {
  getImportedSubMachineSource,
  getImportedSubMachineSourceVersion,
} from '../store/slices/subMachineImport';
import { useTuringStore } from '../store/useTuringStore';
import { getRootExecutionEdgeId, initRuntimeState } from '../engine/simulator';
import { buildVTMCodeFragment } from '../engine/transpiler';
import { getCanvasBounds } from '../engine/ports';
import { ProjectSession } from '../types/turing';
import { RuleModal } from './canvas/RuleModal';
import { NodeInspector } from './canvas/NodeInspector';
import { DiagnosticsPanel } from './inspector/DiagnosticsPanel';
import { BatchTestRunner } from './tape/BatchTestRunner';
import { InfiniteTapeDock } from './tape/InfiniteTapeDock';
import { DebuggerControls } from './tape/DebuggerControls';
import { ExportModal } from './navbar/ExportModal';
import { SubMachineImportModal } from './navbar/SubMachineImportModal';
import { ConfirmModal } from './navbar/ConfirmModal';
import { DiagramSettingsModal } from './navbar/DiagramSettingsModal';
import { SessionManagerDrawer } from './sidebar/SessionManagerDrawer';
import { AlphabetBuilder } from './sidebar/AlphabetBuilder';
import { VTMCodeInput } from './inspector/VTMCodeInput';
import { HeaderNavbar } from './navbar/HeaderNavbar';
import { App } from '../App';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { ReactFlow, ReactFlowProvider, Position } from '@xyflow/react';
import { OperationNode } from './canvas/OperationNode';
import { TuringCanvas } from './canvas/TuringCanvas';
import { CustomTransitionEdge } from './canvas/CustomTransitionEdge';

function resetStore(projectId = INITIAL_PROJECTS[0].id) {
  const freshProjects: ProjectSession[] = JSON.parse(JSON.stringify(INITIAL_PROJECTS));
  const active = freshProjects.find((p) => p.id === projectId) || freshProjects[0];
  useTuringStore.setState({
    projects: freshProjects,
    activeProjectId: active.id,
    runtime: initRuntimeState(active),
    isRunning: false,
    isFastRunning: false,
    language: 'ru',
    isInspectorOpen: false,
    activeTab: 'check',
    selectedNodeId: null,
    selectedEdgeId: null,
    isRuleModalOpen: false,
    ruleModalData: null,
    confirmModal: null,
    isExportModalOpen: false,
    isSubMachineModalOpen: false,
    isAlphabetModalOpen: false,
    isSettingsModalOpen: false,
    isSessionDrawerOpen: false,
    keyboardShortcutsEnabled: true,
    theme: 'dark',
    hideEdgeRules: false,
    hideNodeDescriptions: false,
    showMiniMap: true,
    showCanvasControls: true,
    canvasBackground: 'dots',
    newYearAppearance: true,
  });
}

describe('React UI Components', () => {
  beforeEach(() => {
    resetStore();
  });

  it('imports and removes submachines via the Submachines menu, warning before disintegrating used nodes', async () => {
    resetStore('demo-project-vtm-copy');
    const source = { ...INITIAL_PROJECTS[0], id: 'vtm-source', name: 'Моя машина' };
    useTuringStore.setState((state) => ({ projects: [...state.projects, source] }));
    const before = useTuringStore.getState().getActiveProject().nodes.length;
    const { unmount } = render(
      <>
        <HeaderNavbar />
        <SubMachineImportModal />
        <VTMCodeInput />
      </>
    );

    expect(screen.queryByText('Импорт машины в код')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Подмашины' }));
    const drawer = screen.getByRole('dialog', { name: 'Подмашины' });
    fireEvent.focus(within(drawer).getByRole('combobox'));
    fireEvent.change(within(drawer).getByRole('combobox'), {
      target: { value: 'Моя машина' },
    });
    fireEvent.click(within(drawer).getByRole('option', { name: 'Выбрать проект Моя машина' }));
    fireEvent.change(within(drawer).getByLabelText('Буква функции'), { target: { value: 'K' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Импортировать подмашину' }));

    expect(useTuringStore.getState().getActiveProject().nodes).toHaveLength(before);
    expect(within(drawer).getByRole('listitem')).toHaveTextContent(/K.*Моя машина/);
    const hostId = useTuringStore.getState().activeProjectId;
    fireEvent.click(within(drawer).getByRole('button', { name: 'Открыть проект Моя машина' }));
    expect(useTuringStore.getState().activeProjectId).toBe(source.id);
    useTuringStore.getState().switchProject(hostId);
    fireEvent.click(screen.getByRole('button', { name: 'Подмашины' }));
    const reopenedDrawer = screen.getByRole('dialog', { name: 'Подмашины' });
    fireEvent.click(within(reopenedDrawer).getByRole('button', { name: 'Закрыть подмашины' }));

    fireEvent.change(screen.getByLabelText('Код'), { target: { value: 'K r' } });
    expect(screen.getByRole('button', { name: 'Вставить в текущую схему' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Вставить в текущую схему' }));
    const project = useTuringStore.getState().getActiveProject();
    const subMachineId = project.subMachines.find((sm) => sm.code === 'K')?.id;
    expect(project.nodes.some((node) => node.data.subMachineId === subMachineId)).toBe(true);

    // Deleting a submachine used on the canvas warns and removes its nodes + edges on confirm
    fireEvent.click(screen.getByRole('button', { name: 'Подмашины' }));
    const reopened = screen.getByRole('dialog', { name: 'Подмашины' });
    fireEvent.click(within(reopened).getByRole('button', { name: 'Удалить подмашину K' }));
    expect(within(reopened).getByRole('alert')).toHaveTextContent(/подмашиной K.*1 шт\./);
    expect(useTuringStore.getState().getActiveProject().subMachines).toHaveLength(1);

    fireEvent.click(within(reopened).getByRole('button', { name: 'Удалить' }));
    const afterDelete = useTuringStore.getState().getActiveProject();
    expect(afterDelete.subMachines).toHaveLength(0);
    expect(afterDelete.nodes.some((node) => node.data.subMachineId === subMachineId)).toBe(false);

    // Undo restores both the submachine and its node
    act(() => useTuringStore.getState().undoEditor());
    const afterUndo = useTuringStore.getState().getActiveProject();
    expect(afterUndo.subMachines.some((sm) => sm.id === subMachineId)).toBe(true);
    expect(afterUndo.nodes.some((node) => node.data.subMachineId === subMachineId)).toBe(true);
    unmount();
  });

  it('limits source-project search results for large project collections', () => {
    const source = INITIAL_PROJECTS[0];
    const manyProjects = Array.from({ length: 1000 }, (_, index) => ({
      ...source,
      id: `search-project-${index}`,
      name: `Search project ${index}`,
    }));
    useTuringStore.setState((state) => ({ projects: [...state.projects, ...manyProjects] }));
    render(
      <>
        <HeaderNavbar />
        <SubMachineImportModal />
      </>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Подмашины' }));
    const drawer = screen.getByRole('dialog', { name: 'Подмашины' });

    fireEvent.focus(within(drawer).getByRole('combobox'));
    expect(
      within(drawer).getAllByRole('option', { name: /Выбрать проект Search project/ })
    ).toHaveLength(8);
    expect(screen.getByText('Показано 8 из 1000. Уточните поиск.')).toBeInTheDocument();

    fireEvent.change(within(drawer).getByRole('combobox'), {
      target: { value: 'Search project 999' },
    });
    expect(
      within(drawer).getAllByRole('option', { name: /Выбрать проект Search project/ })
    ).toHaveLength(1);
    fireEvent.click(
      within(drawer).getByRole('option', { name: 'Выбрать проект Search project 999' })
    );
    const projectPicker = within(drawer).getByRole('combobox');
    expect(projectPicker).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(projectPicker);
    expect(projectPicker).toHaveAttribute('aria-expanded', 'true');
    const pickerToggle = within(drawer).getByRole('button', { name: 'Открыть список проектов' });
    fireEvent.click(pickerToggle);
    expect(projectPicker).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(pickerToggle);
    expect(projectPicker).toHaveAttribute('aria-expanded', 'true');
  });

  it('hides internal dependency submachines in NodeInspector', () => {
    const store = useTuringStore.getState();
    store.updateActiveProject((prev) => ({
      ...prev,
      nodes: [
        ...prev.nodes,
        {
          id: 'op_complex_1',
          type: 'operationNode',
          position: { x: 0, y: 0 },
          data: { label: 'Sub', opType: 'COMPLEX_MACHINE' },
        },
      ],
      subMachines: [
        {
          id: 'function_real_1',
          name: 'Реальная подмашина',
          code: 'K',
          nodes: [],
          edges: [],
          rules4: [],
        },
        {
          id: 'function_real_1_dependency_0',
          name: 'Фантомная зависимость',
          nodes: [],
          edges: [],
          rules4: [],
        },
      ],
    }));
    store.setSelectedNodeId('op_complex_1');
    render(<NodeInspector />);

    expect(screen.getByRole('option', { name: 'Реальная подмашина' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Фантомная зависимость' })).not.toBeInTheDocument();
  });

  it.each(['START', 'FINISH'] as const)(
    'inserts code aligned with a right-clicked %s node',
    (opType) => {
      const store = useTuringStore.getState();
      const [anchor] = buildVTMCodeFragment([{ opType }], 'code-anchor').nodes;
      anchor.position = { x: 420, y: 275 };
      const [neighbor] = buildVTMCodeFragment([{ opType: 'SHIFT_L' }], 'neighbor').nodes;
      neighbor.position = { x: opType === 'START' ? 608 : 232, y: 275 };
      store.updateActiveProject((project) => ({
        ...project,
        nodes: [anchor, neighbor],
        edges: [],
      }));
      store.setSelectedNodeId(neighbor.id);
      render(<TuringCanvas />);

      fireEvent.contextMenu(screen.getByTestId(`rf__node-${anchor.id}`), {
        clientX: 450,
        clientY: 300,
      });
      fireEvent.click(screen.getByRole('button', { name: 'Присоединить код к узлу…' }));
      fireEvent.change(screen.getByLabelText('Код'), { target: { value: 'r 0' } });
      fireEvent.click(screen.getByRole('button', { name: 'Вставить в текущую схему' }));

      const { nodes, edges } = store.getActiveProject();
      const [first, last] = nodes.slice(2);
      expect(first.position.y).toBe(anchor.position.y);
      expect(last.position.y).toBe(anchor.position.y);
      expect(first.position.x).toBeLessThan(last.position.x);
      const [source, target] = opType === 'START' ? [anchor, first] : [last, anchor];
      if (opType === 'START') {
        expect(first.position.x).toBeGreaterThan(neighbor.position.x);
      } else {
        expect(last.position.x).toBeLessThan(neighbor.position.x);
      }
      expect(edges).toEqual([
        expect.objectContaining({ source: first.id, target: last.id }),
        expect.objectContaining({ source: source.id, target: target.id }),
      ]);
      for (const edge of edges) {
        expect(edge.data?.rules).toEqual([
          expect.objectContaining({ readSymbol: '*', isWildcard: true }),
        ]);
      }

      act(() => store.undoEditor());
      expect(store.getActiveProject().nodes.map((node) => node.id)).toEqual([
        anchor.id,
        neighbor.id,
      ]);
      expect(store.getActiveProject().edges).toHaveLength(0);
    }
  );

  it('toggles a node breakpoint from the context menu and displays its marker', () => {
    const store = useTuringStore.getState();
    const [node] = store.getActiveProject().nodes;
    render(<TuringCanvas />);

    const nodeCard = screen.getByTestId(`rf__node-${node.id}`);
    fireEvent.contextMenu(nodeCard);
    fireEvent.click(screen.getByRole('button', { name: 'Поставить точку останова' }));
    expect(within(nodeCard).getByTitle('Точка останова')).toBeInTheDocument();
    expect(store.getActiveProject().nodes.find(({ id }) => id === node.id)?.data.breakpoint).toBe(
      true
    );

    fireEvent.contextMenu(nodeCard);
    fireEvent.click(screen.getByRole('button', { name: 'Снять точку останова' }));
    expect(within(nodeCard).queryByTitle('Точка останова')).not.toBeInTheDocument();

    fireEvent.contextMenu(nodeCard);
    fireEvent.click(screen.getByRole('button', { name: 'Удалить узел' }));
    expect(store.getActiveProject().nodes.some(({ id }) => id === node.id)).toBe(false);
  });

  it('finds and removes main diagram and submachine breakpoints from Debug', () => {
    const store = useTuringStore.getState();
    const root = store.getActiveProject();
    const [start] = root.nodes;
    const markedStart = { ...start, data: { ...start.data, breakpoint: true } };
    const calledStart = { ...start, data: { ...markedStart.data, label: 'Nested entry' } };
    store.updateActiveProject((project) => ({
      ...project,
      nodes: [markedStart, ...project.nodes.slice(1)],
      subMachines: [{ id: 'nested', name: 'Nested machine', nodes: [calledStart], edges: [] }],
    }));
    render(<App />);
    const debug = screen.getByRole('button', { name: /^Debug\./ });
    const debugPanel = () => within(screen.getByRole('dialog', { name: 'Debug и Тесты' }));

    fireEvent.click(debug);
    const jump = vi.fn();
    window.addEventListener('diagram-focus-node', jump, { once: true });
    fireEvent.click(debugPanel().getByRole('button', { name: start.data.label }));
    expect(jump).toHaveBeenCalledWith(expect.objectContaining({ detail: start.id }));

    fireEvent.click(debug);
    fireEvent.click(debugPanel().getByRole('button', { name: 'Nested entry' }));
    const preview = within(screen.getByRole('complementary', { name: 'Просмотр точки останова' }));
    expect(preview.getByText('Nested entry')).toBeInTheDocument();

    fireEvent.click(debug);
    fireEvent.click(
      debugPanel().getByRole('button', { name: 'Снять точку останова: Nested entry' })
    );
    expect(debugPanel().queryByRole('button', { name: 'Nested entry' })).not.toBeInTheDocument();
    expect(store.getActiveProject().subMachines[0].nodes[0].data.breakpoint).toBe(false);
    expect(store.getActiveProject().nodes[0].data.breakpoint).toBe(true);
    fireEvent.click(
      debugPanel().getByRole('button', { name: `Снять точку останова: ${start.data.label}` })
    );
    expect(debugPanel().queryByText('Точки останова')).not.toBeInTheDocument();
  });

  it('pauses before a breakpoint during playback and fast run, then resumes past it', () => {
    const store = useTuringStore.getState();
    const graph = buildVTMCodeFragment([
      { opType: 'START' },
      { opType: 'WRITE_SYM', symbolToWrite: '1' },
      { opType: 'FINISH' },
    ]);
    const target = graph.nodes[1];
    target.data.breakpoint = true;
    store.updateActiveProject((project) => ({ ...project, ...graph }));
    store.setTapeString('');
    store.startRunning();
    store.stepRunning();
    expect(useTuringStore.getState()).toMatchObject({
      isRunning: false,
      runtime: { currentNodeId: target.id, stepCount: 1, status: 'paused', breakpointHit: true },
    });
    expect(useTuringStore.getState().runtime.tape[0]).toBeUndefined();
    store.startRunning();
    store.stepRunning();
    expect(useTuringStore.getState().runtime.tape[0]).toBe('1');
    expect(useTuringStore.getState().runtime.breakpointHit).toBeUndefined();

    store.resetExecution();
    render(<App />);
    const fastRun = screen.getByRole('button', { name: 'Быстрый запуск' });
    fireEvent.click(fastRun);
    expect(useTuringStore.getState()).toMatchObject({
      isFastRunning: false,
      runtime: { currentNodeId: target.id, stepCount: 1, status: 'paused', breakpointHit: true },
    });
    const jump = vi.fn();
    window.addEventListener('diagram-focus-node', jump, { once: true });
    fireEvent.click(screen.getByRole('button', { name: 'Перейти к точке останова' }));
    expect(jump).toHaveBeenCalledWith(expect.objectContaining({ detail: target.id }));
    fireEvent.click(fastRun);
    expect(useTuringStore.getState().runtime).toMatchObject({
      status: 'halted',
      tape: { 0: '1' },
    });
  });

  it.each([
    ['l', 'SHIFT_L'],
    ['r', 'SHIFT_R'],
    ['L', 'SEARCH_L'],
    ['R', 'SEARCH_R'],
    ['[a]', 'WRITE_SYM'],
    ['Подмашина', 'COMPLEX_MACHINE'],
    ['START', 'START'],
    ['FINISH', 'FINISH'],
  ])(
    'previews and repeatedly places %s centered under the pointer until Escape',
    (name, opType) => {
      const store = useTuringStore.getState();
      const before = store.getActiveProject().nodes.length;
      const { container } = render(<TuringCanvas />);
      const pane = container.querySelector('.react-flow__pane')!;
      const insertButton = screen.getByRole('button', { name });

      fireEvent.click(insertButton);
      fireEvent.mouseMove(pane, { clientX: 410, clientY: 260 });
      const preview = container.querySelector<HTMLElement>('.opacity-50[aria-hidden="true"]')!;
      vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue(new DOMRect(356, 242, 108, 36));
      expect(insertButton).toHaveAttribute('aria-pressed', 'true');
      expect(preview).toBeVisible();
      expect(preview.style.transform).toBe('scale(1) translate(-50%, -50%)');
      expect(store.getActiveProject().nodes).toHaveLength(before);

      fireEvent.click(pane, { clientX: 410, clientY: 260 });
      fireEvent.click(pane, { clientX: 610, clientY: 260 });
      expect(store.getActiveProject().nodes.slice(before)).toEqual([
        expect.objectContaining({
          position: { x: 356, y: 242 },
          data: expect.objectContaining({ opType }),
        }),
        expect.objectContaining({
          position: { x: 556, y: 242 },
          data: expect.objectContaining({ opType }),
        }),
      ]);

      fireEvent.keyDown(insertButton, { key: 'Escape' });
      fireEvent.click(pane, { clientX: 810, clientY: 260 });
      expect(insertButton).toHaveAttribute('aria-pressed', 'false');
      expect(store.getActiveProject().nodes).toHaveLength(before + 2);
    }
  );

  it('auto-fills first selectable submachine code into label and name into subMachineName when placing from toolbar', () => {
    const store = useTuringStore.getState();
    store.updateActiveProject((prev) => ({
      ...prev,
      subMachines: [
        {
          id: 'function_dep_dependency_0',
          name: 'Скрытая зависимость',
          nodes: [],
          edges: [],
          rules4: [],
        },
        {
          id: 'function_copy_1',
          name: 'Копирование слова',
          code: 'K',
          nodes: [],
          edges: [],
          rules4: [],
        },
      ],
    }));
    const before = store.getActiveProject().nodes.length;
    const { container } = render(<TuringCanvas />);
    const pane = container.querySelector('.react-flow__pane')!;

    fireEvent.click(screen.getByRole('button', { name: 'Подмашина' }));
    fireEvent.mouseMove(pane, { clientX: 410, clientY: 260 });
    const preview = container.querySelector<HTMLElement>('.opacity-50[aria-hidden="true"]')!;
    vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue(new DOMRect(356, 242, 108, 36));
    fireEvent.click(pane, { clientX: 410, clientY: 260 });

    const placed = store.getActiveProject().nodes[before];
    expect(placed.data).toMatchObject({
      opType: 'COMPLEX_MACHINE',
      label: 'K',
      subMachineId: 'function_copy_1',
      subMachineName: 'Копирование слова',
    });
  });

  it('places an operation on the first click even if the pointer moves slightly', () => {
    const store = useTuringStore.getState();
    const before = store.getActiveProject().nodes.length;
    const { container } = render(<TuringCanvas />);
    const pane = container.querySelector('.react-flow__pane')!;
    fireEvent.click(screen.getByRole('button', { name: 'l' }));

    const down = createEvent.mouseDown(pane, { clientX: 410, clientY: 260 });
    const up = createEvent.mouseUp(pane, { clientX: 412, clientY: 260 });
    Object.defineProperty(down, 'view', { value: window });
    Object.defineProperty(up, 'view', { value: window });
    fireEvent(pane, down);
    fireEvent.mouseMove(pane, { buttons: 1, clientX: 412, clientY: 260 });
    fireEvent(pane, up);
    fireEvent.click(pane, { clientX: 412, clientY: 260 });

    expect(store.getActiveProject().nodes).toHaveLength(before + 1);
  });

  it('starts context-menu code at the right-click position even when the fragment overlaps a node', () => {
    const store = useTuringStore.getState();
    const nodeId = store.getActiveProject().nodes[0].id;
    const before = store.getActiveProject().nodes.length;
    store.onNodesChange([{ id: nodeId, type: 'position', position: { x: 10, y: 90 } }]);
    const { container } = render(<TuringCanvas />);

    fireEvent.contextMenu(container.querySelector('.react-flow__pane')!, {
      clientX: 5,
      clientY: 100,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ввести код…' }));
    fireEvent.change(screen.getByLabelText('Код'), { target: { value: 'r 0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Вставить в текущую схему' }));

    const { nodes, edges } = store.getActiveProject();
    const [first, last] = nodes.slice(before);
    expect(first.position).toEqual({ x: 5, y: 100 });
    expect(edges.filter((edge) => edge.source === first.id || edge.target === first.id)).toEqual([
      expect.objectContaining({ source: first.id, target: last.id }),
    ]);
  });

  it('centers and selects the whole sequence after toolbar code insertion', () => {
    const store = useTuringStore.getState();
    const initial = store.getActiveProject();
    store.onNodesChange([{ id: initial.nodes[0].id, type: 'select', selected: true }]);
    const { container } = render(<TuringCanvas />);
    const canvasBounds = new DOMRect(75, 85, 900, 600);
    vi.spyOn(container.firstElementChild!, 'getBoundingClientRect').mockReturnValue(canvasBounds);
    vi.spyOn(screen.getByTestId('rf__wrapper'), 'getBoundingClientRect').mockReturnValue(
      canvasBounds
    );

    fireEvent.click(screen.getByRole('button', { name: 'Код' }));
    fireEvent.change(screen.getByLabelText('Код'), { target: { value: 'r 0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Вставить в текущую схему' }));

    const { nodes, edges } = store.getActiveProject();
    const inserted = nodes.slice(initial.nodes.length);
    expect(inserted).toHaveLength(2);
    const bounds = getCanvasBounds(inserted)!;
    expect(bounds.x + bounds.width / 2).toBe(450);
    expect(bounds.y + bounds.height / 2).toBe(300);
    expect(nodes.filter((node) => node.selected)).toEqual(inserted);
    expect(edges).toContainEqual(
      expect.objectContaining({ source: inserted[0].id, target: inserted[1].id })
    );
    expect(screen.getByRole('button', { name: 'Выделение' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.queryByLabelText('Код')).not.toBeInTheDocument();
  });

  it('defaults a new operational transition to Any', () => {
    const store = useTuringStore.getState();
    const { nodes } = buildVTMCodeFragment(
      [{ opType: 'START' }, { opType: 'FINISH' }],
      'any-default'
    );
    store.updateActiveProject((project) => ({ ...project, nodes, edges: [] }));
    store.openRuleModal({ sourceNodeId: nodes[0].id, targetNodeId: nodes[1].id });
    render(<RuleModal />);

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    expect(store.getActiveProject().edges[0].data?.rules).toEqual([
      expect.objectContaining({ readSymbol: '*', isWildcard: true }),
    ]);
  });

  it('places a submachine from the canvas menu and uses right-click to cancel toolbar insertion', () => {
    const source = { ...INITIAL_PROJECTS[0], id: 'canvas-source', name: 'Машина для схемы' };
    const store = useTuringStore.getState();
    useTuringStore.setState({ projects: [...store.projects, source] });
    expect(store.addProjectFunction(source.id, 'K', undefined, false)).toBe(true);
    const before = store.getActiveProject();
    const { container } = render(<TuringCanvas />);
    const pane = container.querySelector('.react-flow__pane')!;
    const toolbarButton = screen.getByRole('button', { name: 'Подмашина' });

    fireEvent.click(toolbarButton);
    expect(toolbarButton).toHaveAttribute('aria-pressed', 'true');
    expect(fireEvent.contextMenu(pane, { button: 2 })).toBe(false);
    expect(toolbarButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: 'Запись' })).not.toBeInTheDocument();

    fireEvent.contextMenu(pane, { clientX: 410, clientY: 260 });
    const write = screen.getByRole('button', { name: 'Запись' });
    const menuSubmachine = within(write.parentElement!).getByRole('button', { name: 'Подмашина' });
    expect(write.nextElementSibling).toBe(menuSubmachine);
    expect(
      screen.queryByRole('button', { name: 'Добавить функцию из проекта…' })
    ).not.toBeInTheDocument();
    fireEvent.click(menuSubmachine);

    const after = store.getActiveProject();
    const imported = after.subMachines.find((machine) => machine.code === 'K');
    expect(after.nodes).toHaveLength(before.nodes.length + 1);
    expect(after.nodes[after.nodes.length - 1]).toMatchObject({
      position: { x: 410, y: 260 },
      data: { label: 'K', opType: 'COMPLEX_MACHINE', subMachineId: imported?.id },
    });
  });

  it('imports a comma-separated alphabet preset only when all entries are valid', () => {
    const store = useTuringStore.getState();
    store.setAlphabetModalOpen(true);
    const before = store.getActiveProject().alphabet;
    render(<AlphabetBuilder />);
    const input = screen.getByRole('textbox', { name: 'Символы пресета через запятую' });
    const submit = screen.getByRole('button', { name: 'Импортировать пресет' });
    for (const invalid of ['', 'a, b', 'a,,b', 'a,a', 'a,R', `a,${before.blankSymbol}`]) {
      fireEvent.change(input, { target: { value: invalid } });
      fireEvent.click(submit);
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(store.getActiveProject().alphabet).toBe(before);
    }

    fireEvent.change(input, { target: { value: 'a,b,*' } });
    fireEvent.click(submit);
    expect(store.getActiveProject().alphabet).toEqual({ ...before, symbols: ['a', 'b', '*'] });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('highlights K on the main diagram while an imported function runs with overlapping IDs', () => {
    const store = useTuringStore.getState();
    const root = store.getActiveProject();
    const start = root.nodes.find((node) => node.data.opType === 'START')!;
    const finish = root.nodes.find((node) => node.data.opType === 'FINISH')!;
    const entry = root.edges.find((edge) => edge.source === start.id)!;
    const source = {
      ...root,
      id: 'overlapping-function',
      name: 'Функция с общими ID',
      nodes: [{ ...start, data: { ...start.data, label: 'Вход функции' } }, finish],
      edges: [{ ...entry, target: finish.id }],
    };
    useTuringStore.setState({ projects: [...store.projects, source] });
    expect(store.addProjectFunction(source.id, 'K')).toBe(true);
    const caller = store.getActiveProject().nodes.find((node) => node.data.label === 'K')!;
    store.updateActiveProject((project) => ({
      ...project,
      edges: [
        ...project.edges.map((edge) =>
          edge.id === entry.id ? { ...edge, target: caller.id } : edge
        ),
        { ...entry, id: 'return-from-k', source: caller.id },
      ],
    }));
    store.setTapeString('1');
    store.setHeadPosition(0);

    const { container } = render(<TuringCanvas />);
    const highlightedNode = () =>
      container
        .querySelector('[data-export-current-node]')
        ?.closest('.react-flow__node')
        ?.getAttribute('data-id');
    act(() => store.stepForward());
    expect(highlightedNode()).toBe(caller.id);
    expect(getRootExecutionEdgeId(useTuringStore.getState().runtime)).toBe(entry.id);

    act(() => store.stepForward());
    expect(store.getRuntimeStats().currentNodeLabel).toBe('Вход функции');
    expect(highlightedNode()).toBe(caller.id);

    act(() => store.stepForward());
    const runtime = useTuringStore.getState().runtime;
    expect(runtime.activeEdgeId).toBe(entry.id);
    expect(getRootExecutionEdgeId(runtime)).toBeUndefined();
    expect(highlightedNode()).toBe(caller.id);

    act(() => store.stepForward());
    expect(highlightedNode()).toBe(entry.target);
  });

  it('inspects nested calls, pins the caller, and follows the return and step back', () => {
    const store = useTuringStore.getState();
    const root = buildVTMCodeFragment(
      [
        { opType: 'START' },
        {
          opType: 'COMPLEX_MACHINE',
          subMachineId: 'outer',
          subMachineName: 'Outer',
          repeatCount: 2,
        },
        { opType: 'FINISH' },
      ],
      'shared'
    );
    const outer = buildVTMCodeFragment(
      [
        { opType: 'START' },
        { opType: 'COMPLEX_MACHINE', subMachineId: 'inner', subMachineName: 'Inner' },
        { opType: 'FINISH' },
      ],
      'shared'
    );
    const inner = buildVTMCodeFragment(
      [{ opType: 'START' }, { opType: 'WRITE_SYM', symbolToWrite: '1' }, { opType: 'FINISH' }],
      'shared'
    );
    outer.nodes[0].data.label = 'Outer start';
    outer.nodes[2].data.label = 'Outer finish';
    inner.nodes[0].data.label = 'Inner start';
    inner.nodes[0].data.breakpoint = true;
    inner.nodes[2].data.label = 'Inner finish';
    store.updateActiveProject((project) => ({
      ...project,
      ...root,
      subMachines: [
        { ...outer, id: 'outer', name: 'Outer' },
        { ...inner, id: 'inner', name: 'Inner' },
      ],
    }));
    store.setTapeString('0', 0);
    store.setHeadPosition(0);
    render(<App />);
    const step = () => fireEvent.click(screen.getByTitle('Один такт вперед [E]'));

    step();
    step();
    expect(screen.queryByRole('complementary', { name: 'Ход выполнения' })).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Открыть ход выполнения: Основная машина → Outer/ })
    ).toBeVisible();
    fireEvent.click(screen.getByTestId(`rf__node-${root.nodes[1].id}`));
    const panel = within(screen.getByRole('complementary', { name: 'Ход выполнения' }));
    expect(panel.getByText('Текущий узел: Outer start')).toBeVisible();
    expect(panel.getByText('Осталось повторов: 2')).toBeVisible();

    step();
    step();
    expect(panel.getByText('Текущий узел: Inner start')).toBeVisible();
    const innerStart = panel.getByTestId(`rf__node-${inner.nodes[0].id}`);
    expect(innerStart.querySelector('[data-export-current-node]')).toBeInTheDocument();
    expect(panel.getByTestId(`rf__node-${inner.nodes[2].id}`)).toHaveTextContent('Inner finish');
    expect(
      within(screen.getByRole('main'))
        .getByTestId(`rf__node-${root.nodes[1].id}`)
        .querySelector('[data-export-current-node]')
    ).toBeInTheDocument();
    fireEvent.click(
      within(panel.getByRole('navigation', { name: 'Стек вызовов' })).getByRole('button', {
        name: 'Outer',
      })
    );
    expect(panel.getByText('Ожидание возврата из Inner')).toBeVisible();
    expect(panel.getByRole('button', { name: 'Следить за выполнением' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    fireEvent.click(panel.getByRole('button', { name: 'Следить за выполнением' }));
    step();
    step();
    expect(panel.getByText('Текущий узел: Inner finish')).toBeVisible();
    expect(panel.getByText('Ячейка 0: 0 → 1')).toBeVisible();
    fireEvent.click(panel.getByRole('button', { name: 'Следить за выполнением' }));
    step();
    expect(panel.getByText('Этот вызов больше не активен.')).toBeVisible();
    fireEvent.click(panel.getByRole('button', { name: 'Следить за выполнением' }));
    expect(panel.getByText('Текущий узел: Outer finish')).toBeVisible();
    expect(useTuringStore.getState().runtime.activeEdgeId).toBe(outer.edges[1].id);
    expect(getRootExecutionEdgeId(useTuringStore.getState().runtime)).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: 'История выполнения' }));
    expect(
      screen.getAllByText('Основная машина → Outer → Inner', { selector: 'li span' }).length
    ).toBeGreaterThan(0);
    act(() => store.stepBack());
    expect(panel.getByText('Текущий узел: Inner finish')).toBeVisible();
    act(() => store.resetExecution());
    expect(panel.getByText('Текущий узел: START')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Быстрый запуск' }));
    expect(useTuringStore.getState().runtime.breakpointHit).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Перейти к точке останова' }));
    expect(
      within(screen.getByRole('complementary', { name: 'Ход выполнения' })).getByText(
        'Текущий узел: Inner start'
      )
    ).toBeVisible();
  });

  it('DiagnosticsPanel reacts to store mutations via useActiveProject', () => {
    render(<DiagnosticsPanel />);
    expect(screen.getByText('Корректна')).toBeInTheDocument();

    // Remove START designation -> DiagnosticsPanel must reactively show error
    act(() => {
      useTuringStore.getState().updateNodeData('vtm_start', { opType: 'SHIFT_R' });
    });
    expect(screen.getByText(/отсутствует узел START/i)).toBeInTheDocument();

    // Outgoing edge from FINISH -> DiagnosticsPanel must show error and clicking it selects the offending edge
    act(() => {
      useTuringStore.getState().updateNodeData('vtm_start', { opType: 'START' });
      useTuringStore.getState().upsertOperationalEdgeRule({
        sourceNodeId: 'vtm_finish',
        targetNodeId: 'vtm_start',
        readSymbol: '0',
        isWildcard: false,
        isComplement: true,
      });
    });
    const finishErr = screen.getByText(/Из конечного узла FINISH/i);
    expect(finishErr).toBeInTheDocument();
    fireEvent.click(finishErr);
    expect(useTuringStore.getState().selectedEdgeId).toBe('edge_vtm_finish_vtm_start');
    expect(useTuringStore.getState().selectedNodeId).toBeNull();
  });

  it('navigates from a diagnostic node link to the reported node on the canvas', () => {
    useTuringStore.getState().updateActiveProject((project) => ({
      ...project,
      nodes: [
        ...project.nodes,
        {
          id: 'isolated_diagnostic_target',
          type: 'operationNode',
          position: { x: 900, y: 400 },
          data: { label: 'isolated', opType: 'SHIFT_R' },
        },
      ],
    }));
    const focusListener = vi.fn();
    window.addEventListener('diagram-focus-node', focusListener);
    render(<DiagnosticsPanel />);

    fireEvent.click(screen.getAllByRole('button', { name: 'isolated_diagnostic_target' })[0]);
    expect(useTuringStore.getState().selectedNodeId).toBe('isolated_diagnostic_target');
    expect(focusListener).toHaveBeenCalledOnce();
    expect(focusListener.mock.calls[0][0]).toMatchObject({
      detail: 'isolated_diagnostic_target',
    });
    window.removeEventListener('diagram-focus-node', focusListener);
  });

  it('DiagnosticsPanel offers an update for an outdated legacy submachine', () => {
    const source = { ...INITIAL_PROJECTS[0], id: 'legacy-source', updatedAt: Date.now() - 10_000 };
    useTuringStore.setState((state) => ({ projects: [...state.projects, source] }));
    useTuringStore.getState().createProject('Legacy import host');
    expect(useTuringStore.getState().addProjectFunction(source.id, 'K')).toBe(true);

    const imported = useTuringStore
      .getState()
      .getActiveProject()
      .subMachines.find((machine) => machine.code === 'K')!;
    expect(getImportedSubMachineSource(imported, useTuringStore.getState().projects)?.id).toBe(
      source.id
    );
    expect(getImportedSubMachineSourceVersion(imported)).toBeDefined();
    useTuringStore.getState().updateActiveProject((project) => ({
      ...project,
      subMachines: project.subMachines.map((machine) =>
        machine.id === imported.id
          ? { ...machine, sourceProjectId: undefined, sourceUpdatedAt: undefined }
          : machine
      ),
    }));
    const legacyImported = useTuringStore
      .getState()
      .getActiveProject()
      .subMachines.find((machine) => machine.id === imported.id)!;
    expect(
      getImportedSubMachineSource(legacyImported, useTuringStore.getState().projects)?.id
    ).toBe(source.id);
    expect(getImportedSubMachineSourceVersion(legacyImported)).toBeDefined();
    render(<DiagnosticsPanel />);
    const warningCountBefore = Number(
      screen.getByText('Предупреждения:').closest('span')?.querySelector('strong')?.textContent
    );
    const newerSourceVersion = Date.now() + 10_000;
    act(() => {
      useTuringStore.setState((state) => ({
        projects: state.projects.map((project) =>
          project.id === source.id ? { ...project, updatedAt: newerSourceVersion } : project
        ),
      }));
    });
    expect(screen.getByText('Доступно обновление подмашины.')).toBeInTheDocument();
    expect(screen.getByText(/Предыдущая версия:/i)).toBeInTheDocument();
    expect(screen.getByText(/Текущая версия источника:/i)).toBeInTheDocument();
    const warningCount = Number(
      screen.getByText('Предупреждения:').closest('span')?.querySelector('strong')?.textContent
    );
    expect(warningCount).toBe(warningCountBefore + 1);
    fireEvent.click(screen.getByRole('button', { name: `Перейти к подмашине ${imported.name}` }));
    expect(useTuringStore.getState().selectedNodeId).toBe(
      useTuringStore
        .getState()
        .getActiveProject()
        .nodes.find((node) => node.data.subMachineId === imported.id)?.id
    );
    fireEvent.click(screen.getByRole('button', { name: `Открыть проект ${source.name}` }));
    expect(useTuringStore.getState().activeProjectId).toBe(source.id);
  });

  it('RuleModal loads and edits VTM operational edge rules including complement (¬a)', () => {
    resetStore('demo-project-vtm-copy');
    useTuringStore.getState().openRuleModal({
      edgeId: 'e_vtm_2',
      sourceNodeId: 'vtm_check_char',
      targetNodeId: 'vtm_mark_x',
      ruleId: 'r2',
    });

    render(<RuleModal />);
    expect(screen.getByText('Редактирование правила')).toBeInTheDocument();

    // Switch condition to complement (¬a) and save
    fireEvent.click(screen.getByText('Кроме (¬a)'));
    fireEvent.click(screen.getByText('Сохранить'));

    const edge = useTuringStore
      .getState()
      .getActiveProject()
      .edges.find((e) => e.id === 'e_vtm_2');
    const rule = edge?.data?.rules.find((r) => r.id === 'r2');
    expect(rule?.isComplement).toBe(true);
    expect(rule?.isWildcard).toBe(false);
    expect(rule?.readSymbol).toBe('1');
  });

  it('RuleModal appends to existing edge on onConnect instead of creating duplicate edge', () => {
    resetStore('demo-project-vtm-copy');
    const initialEdgeCount = useTuringStore.getState().getActiveProject().edges.length;

    // Simulate onConnect between vtm_check_char -> vtm_mark_x (e_vtm_2 already exists)
    useTuringStore.getState().onConnect({
      source: 'vtm_check_char',
      target: 'vtm_mark_x',
      sourceHandle: null,
      targetHandle: null,
    });

    render(<RuleModal />);
    fireEvent.click(screen.getByText('Сохранить'));

    const afterEdges = useTuringStore.getState().getActiveProject().edges;
    expect(afterEdges.length).toBe(initialEdgeCount);
    const updated = afterEdges.find((e) => e.id === 'e_vtm_2');
    expect(updated?.data?.rules.length).toBe(2);
  });

  it('BatchTestRunner adds a test case, runs all tests, and loads input onto tape', () => {
    render(
      <>
        <HeaderNavbar />
        <BatchTestRunner />
      </>
    );

    const addTest = screen.getByRole('button', { name: 'Добавить тестовый пример' });
    expect(addTest).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(addTest);
    fireEvent.change(screen.getByPlaceholderText('Название (опц.)'), {
      target: { value: 'Новый тест' },
    });
    fireEvent.change(screen.getByPlaceholderText('Вход (Input)'), { target: { value: '111#' } });
    fireEvent.change(screen.getByPlaceholderText('Ожидание (Exp)'), {
      target: { value: '111#111' },
    });
    fireEvent.click(screen.getByText('Добавить тест в набор'));
    expect(addTest).toHaveAttribute('aria-expanded', 'false');

    expect(screen.getByText('Новый тест')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Запустить все тесты'));
    const project = useTuringStore.getState().getActiveProject();
    expect(project.testCases.map((test) => test.status)).toEqual(['passed', 'passed', 'passed']);
    const filters = within(screen.getByRole('group', { name: 'Фильтр тестов' }));
    fireEvent.click(filters.getByRole('button', { name: 'Не прошли 0' }));
    expect(screen.getByText('Нет тестов, подходящих под фильтр')).toBeVisible();
    expect(filters.getByRole('button', { name: 'Перезапустить не прошедшие' })).toBeDisabled();
    expect(useTuringStore.getState().getActiveProject().testCases).toBe(project.testCases);
    fireEvent.click(filters.getByRole('button', { name: 'Все тесты 3' }));

    const loadButtons = screen.getAllByText('На ленту');
    fireEvent.click(loadButtons[0]);
    expect(useTuringStore.getState().runtime.tape[0]).toBe('1');
    expect(useTuringStore.getState().runtime.headPosition).toBe(0);

    act(() => useTuringStore.getState().setInputHeadPosition('before-input'));
    fireEvent.click(loadButtons[0]);
    expect(useTuringStore.getState().runtime.headPosition).toBe(-1);
    expect(useTuringStore.getState().getActiveProject().testCases[0]).toMatchObject({
      status: 'passed',
      resultStale: true,
    });
    expect(screen.getAllByText('Запустите тест снова, чтобы обновить результат.')).toHaveLength(3);
    expect(screen.queryByText('Получено:')).not.toBeInTheDocument();
    const badge = screen.getByTitle('Устаревшие результаты тестов: 3');
    expect(badge).toHaveClass('bg-amber-500/15');
    expect(badge).toHaveTextContent('3');

    fireEvent.click(filters.getByRole('button', { name: 'Устарели 3' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Запустить тест' })[0]);
    expect(screen.getAllByText('Запустите тест снова, чтобы обновить результат.')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Запустить тест' })).toHaveLength(2);
    expect(badge).toHaveAttribute('title', 'Устаревшие результаты тестов: 2');

    const alreadyCurrent = useTuringStore.getState().getActiveProject().testCases[0];
    fireEvent.click(filters.getByRole('button', { name: 'Перезапустить устаревшие' }));
    expect(badge).not.toHaveClass('bg-amber-500/15');
    expect(useTuringStore.getState().getActiveProject().testCases[0]).toBe(alreadyCurrent);
    expect(filters.getByRole('button', { name: 'Устарели 0' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('opens a failed test at the start node without stepping or rerunning it', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([
      { opType: 'START' },
      { opType: 'SHIFT_R', repeatCount: 3 },
      { opType: 'WRITE_SYM', symbolToWrite: '0' },
      { opType: 'WRITE_SYM', symbolToWrite: '#' },
      { opType: 'FINISH' },
    ]);
    store.updateActiveProject((project) => ({
      ...project,
      nodes,
      edges,
      inputHeadPosition: 'before-input',
      testCases: [{ id: 'fail', name: 'Mismatch', inputTape: '11#', expectedTape: '111' }],
    }));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Тесты/i }));
    expect(screen.queryByText('Отладить тест')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Запустить тест' }));
    const result = store.getActiveProject().testCases[0];
    expect(screen.getByText(/Первое отличие: символ 2/)).toHaveTextContent('1 → #');
    expect(result.lastOutputMismatch).toEqual({
      tapePosition: 2,
      writer: { nodeId: nodes[3].id, step: 4 },
    });
    fireEvent.click(screen.getByText(/Первое отличие: символ 2/));
    expect(screen.getByText('Ячейка ленты: 2')).toBeVisible();
    expect(screen.getByText(/Последняя запись:/)).toBeVisible();
    const debug = screen.getByRole('button', { name: 'Отладить тест' });
    act(() => useTuringStore.setState({ isFastRunning: true }));
    expect(debug).toBeDisabled();
    act(() => useTuringStore.setState({ isFastRunning: false }));
    const jump = vi.fn();
    window.addEventListener('diagram-focus-node', jump, { once: true });
    fireEvent.click(debug);
    expect(jump).toHaveBeenCalledWith(expect.objectContaining({ detail: nodes[0].id }));
    expect(useTuringStore.getState()).toMatchObject({
      isInspectorOpen: false,
      isRunning: false,
      isFastRunning: false,
      runtime: initRuntimeState(store.getActiveProject(), '11#', -1),
    });
    expect(store.getActiveProject().testCases[0]).toBe(result);
    act(() => store.setInputHeadPosition('after-input'));
    fireEvent.click(screen.getByRole('button', { name: /Тесты/i }));
    expect(screen.queryByText(/Первое отличие/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отладить тест' })).not.toBeInTheDocument();
    expect(store.getActiveProject().testCases[0]).toMatchObject({ ...result, resultStale: true });

    fireEvent.click(screen.getByRole('button', { name: 'Запустить тест' }));
    fireEvent.click(screen.getByRole('button', { name: 'Отладить тест' }));
    expect(useTuringStore.getState().runtime.headPosition).toBe(3);
  });

  it('captures sparse tape and edits head positions independently from the expected tape', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([
      { opType: 'START' },
      { opType: 'WRITE_SYM', symbolToWrite: '0' },
      { opType: 'SHIFT_R' },
      { opType: 'FINISH' },
    ]);
    store.updateActiveProject((project) => ({ ...project, nodes, edges, testCases: [] }));
    store.setTapeString('11', -3);
    store.setTapeCell(5, '1');
    store.setHeadPosition(-2);
    render(<App />);
    for (let i = 0; i < 4; i++) act(() => store.stepForward());
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить как тест' }));
    expect(store.getActiveProject().testCases).toHaveLength(0);

    const startingHead = screen.getByRole('spinbutton', { name: 'Начальная позиция в тесте' });
    const finalHead = screen.getByRole('spinbutton', { name: 'Позиция головки после результата' });
    expect(startingHead).toHaveValue(-2);
    expect(finalHead).toHaveValue(-1);
    const expectedTape = screen.getByPlaceholderText('Ожидание (Exp)');
    expect(expectedTape).toHaveValue('10______1');
    fireEvent.change(expectedTape, { target: { value: '' } });
    fireEvent.change(finalHead, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Добавить тест в набор' }));
    act(() => store.clearTape());
    fireEvent.click(screen.getByRole('button', { name: 'На ленту' }));
    expect(useTuringStore.getState().runtime.headPosition).toBe(-2);
    expect(useTuringStore.getState().runtime.tape).toEqual({ '-3': '1', '-2': '1', 5: '1' });
    fireEvent.click(screen.getByRole('button', { name: 'Запустить тест' }));
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      status: 'failed',
      initialHeadPos: -2,
      inputTapeSnapshot: { '-3': '1', '-2': '1', 5: '1' },
      expectedHeadPos: 0,
      lastActualHeadPos: -1,
      expectedTape: undefined,
    });
    expect(screen.getByText(/Фактическая позиция: -1/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Редактировать тест' }));
    const editedStart = screen.getByRole('spinbutton', { name: 'Начальная позиция в тесте' });
    const editedEnd = screen.getByRole('spinbutton', { name: 'Позиция головки после результата' });
    expect(editedStart).toHaveValue(-2);
    expect(editedEnd).toHaveValue(0);
    fireEvent.change(editedStart, { target: { value: '' } });
    fireEvent.change(editedEnd, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      initialHeadPos: undefined,
      expectedHeadPos: undefined,
      resultStale: true,
    });
  });

  it('tests an empty tape and distinguishes empty output from unchecked output', async () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([{ opType: 'START' }, { opType: 'FINISH' }]);
    store.updateActiveProject((project) => ({ ...project, nodes, edges, testCases: [] }));
    render(<BatchTestRunner />);

    const expectEmpty = screen.getByRole('checkbox', { name: 'Ожидать пустую ленту' });
    const submit = screen.getByRole('button', { name: 'Добавить тест в набор' });
    fireEvent.click(expectEmpty);
    expect(screen.getByPlaceholderText('Ожидание (Exp)')).toBeDisabled();
    fireEvent.click(submit);
    expect(expectEmpty).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Запустить тест' }));
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      inputTape: '',
      expectedTape: '',
      lastActualTape: '',
      status: 'passed',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Редактировать тест' }));
    expect(expectEmpty).toBeChecked();
    fireEvent.change(screen.getByPlaceholderText('Вход (Input)'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    fireEvent.click(screen.getByRole('button', { name: 'Запустить тест' }));
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      expectedTape: '',
      lastActualTape: '1',
      status: 'failed',
    });
    const firstDifference = screen.getByText(/Первое отличие: символ 0/);
    expect(firstDifference).toHaveTextContent('конец → 1');
    expect(firstDifference.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(firstDifference);
    expect(firstDifference.closest('details')).toHaveAttribute('open');
    const comparison = within(screen.getByRole('table', { name: 'Сравнение выходных лент' }));
    expect(comparison.getByRole('columnheader', { name: '0 (первое отличие)' })).toBeVisible();
    expect(comparison.getByRole('cell', { name: 'конец' })).toBeVisible();
    await waitFor(() => expect(comparison.getByRole('cell', { name: '1' })).toHaveFocus());

    fireEvent.click(screen.getByRole('button', { name: 'Редактировать тест' }));
    fireEvent.click(expectEmpty);
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить изменения' }));
    fireEvent.click(screen.getByRole('button', { name: 'Запустить тест' }));
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      expectedTape: undefined,
      lastActualTape: '1',
      status: 'passed',
    });
  });

  it('shows a short test warning and full normalization details in Debug', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([
      { opType: 'START' },
      ...Array.from({ length: 51 }, () => ({ opType: 'SHIFT_R' as const })),
      { opType: 'FINISH' },
    ]);
    const normalizedTape = '1'.repeat(51);
    const nonNormalizedTape = `${normalizedTape}1`;
    store.updateActiveProject((prev) => ({
      ...prev,
      nodes,
      edges,
      testCases: [
        {
          id: 'normalized',
          name: 'Нормированный',
          inputTape: normalizedTape,
          expectedTape: normalizedTape,
        },
        {
          id: 'non-normalized',
          name: 'Ненормированный',
          inputTape: nonNormalizedTape,
          expectedTape: nonNormalizedTape,
        },
      ],
    }));

    const tests = render(<BatchTestRunner />);
    fireEvent.click(screen.getByText('Запустить все тесты'));
    // START and 51 shifts; observing FINISH does not execute another tick.
    expect(tests.getAllByText('52 такта')).toHaveLength(2);
    expect(tests.getByRole('status')).toHaveTextContent(/^Результат не нормирован$/);
    expect(store.getActiveProject().testCases.map((tc) => tc.status)).toEqual(['passed', 'passed']);
    tests.unmount();

    act(() => {
      store.setTapeString(nonNormalizedTape);
      store.setHeadPosition(0);
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Быстрый запуск/ }));
    expect(screen.queryByText(/Результат не нормирован/)).not.toBeInTheDocument();

    const checkButton = screen.getByRole('button', { name: /^Debug\..*Предупреждения: 1/ });
    expect(within(checkButton).getByTitle('Предупреждения: 1')).toBeInTheDocument();
    fireEvent.click(checkButton);
    const check = within(screen.getByRole('dialog', { name: 'Debug и Тесты' }));
    expect(check.getByText(/Результат не нормирован/)).toHaveTextContent(/позиции 51.*позиция 52/);
    fireEvent.click(screen.getByRole('button', { name: 'Esc' }));
    expect(check.queryByText(/Результат не нормирован/)).not.toBeInTheDocument();
  });

  it('warns in Debug when the input changed even if the final head position is correct', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([
      { opType: 'START' },
      { opType: 'SHIFT_R' },
      { opType: 'WRITE_SYM', symbolToWrite: '0' },
      { opType: 'SHIFT_R', repeatCount: 2 },
      { opType: 'FINISH' },
    ]);
    store.updateActiveProject((prev) => ({
      ...prev,
      nodes,
      edges,
      testCases: [
        { id: 'changed-input', name: 'Изменённый вход', inputTape: '1_1', expectedTape: '101' },
      ],
    }));
    act(() => {
      store.runAllTestCases();
      store.setTapeString('1_1');
      store.setHeadPosition(0);
    });
    expect(store.getActiveProject().testCases[0]).toMatchObject({
      status: 'passed',
      lastActualHeadPos: 3,
      outputNormalizationWarning: expect.stringContaining('Изменены входные данные'),
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^Debug\./ }));
    fireEvent.click(screen.getByRole('button', { name: /Быстрый запуск/ }));
    const check = within(screen.getByRole('dialog', { name: 'Debug и Тесты' }));
    expect(
      check.getByText('Результат не нормирован. Изменены входные данные (ячейка 1).')
    ).toBeInTheDocument();
    expect(useTuringStore.getState().runtime.headPosition).toBe(3);
  });

  it('HeaderNavbar omits mode switcher and App opens Debug/Tests dropdown closing on X or Escape', () => {
    render(<App />);

    // Mode switcher and Table/Matrix tabs are removed
    expect(screen.queryByText('5-Tuple')).not.toBeInTheDocument();
    expect(screen.queryByText('4-Tuple (Граф)')).not.toBeInTheDocument();
    expect(screen.queryByText('4-Tuple (VTM)')).not.toBeInTheDocument();
    expect(screen.queryByText('Таблица')).not.toBeInTheDocument();
    expect(screen.queryByText('Матрица')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Debug и Тесты' })).not.toBeInTheDocument();

    // Click Debug in the header to open its tab.
    fireEvent.click(screen.getByRole('button', { name: /Debug/i }));
    const dialog = screen.getByRole('dialog', { name: 'Debug и Тесты' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(/Статический Анализатор/i)).toBeInTheDocument();

    // Switch to Тесты inside dropdown
    const testsButtons = screen.getAllByRole('button', { name: /Тесты/i });
    fireEvent.click(testsButtons[testsButtons.length - 1]);
    expect(screen.getByText(/Пакетное тестирование/i)).toBeInTheDocument();

    // Pressing Escape even inside an input closes the dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Добавить тестовый пример' }));
    const input = screen.getByPlaceholderText('Вход (Input)');
    fireEvent.keyDown(input, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Debug и Тесты' })).not.toBeInTheDocument();

    // Re-open via Тесты button in HeaderNavbar and close with X button
    fireEvent.click(screen.getByRole('button', { name: /Тесты/i }));
    expect(screen.getByRole('dialog', { name: 'Debug и Тесты' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Закрыть меню'));
    expect(screen.queryByRole('dialog', { name: 'Debug и Тесты' })).not.toBeInTheDocument();
  });

  it('HeaderNavbar renders Debug and Tests buttons without mode switcher', () => {
    render(<HeaderNavbar />);
    expect(screen.queryByText('5-Tuple')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Debug/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Тесты/i })).toBeInTheDocument();
  });

  it('opens the New Year greeting from the badge and closes it with Escape', () => {
    render(<HeaderNavbar />);
    const badge = screen.getByRole('button', { name: 'Новогоднее поздравление' });
    const greeting = () => screen.queryByRole('region', { name: 'С Новым 2027 годом!' });
    expect(greeting()).not.toBeInTheDocument();
    fireEvent.click(badge);
    expect(greeting()).toBeVisible();
    expect(badge).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(badge, { key: 'Escape' });
    expect(greeting()).not.toBeInTheDocument();
    expect(badge).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens Export and Settings as full-height right drawers', async () => {
    useTuringStore
      .getState()
      .updateActiveProject((project) => ({ ...project, nodes: [], edges: [] }));
    const { container } = render(<App />);
    const exportButton = screen.getByRole('button', { name: 'Экспорт' });
    const settingsButton = screen.getByRole('button', { name: 'Настройки' });
    expect(screen.queryByLabelText('Начальная позиция головки')).not.toBeInTheDocument();
    expect(screen.getByText('2027')).toBeVisible();
    expect(container.querySelector('[data-new-year-backdrop]')).toHaveAttribute(
      'data-export-control'
    );

    fireEvent.click(screen.getByRole('button', { name: /^Debug\./ }));
    fireEvent.click(exportButton);
    const exportDrawer = await screen.findByRole('dialog', { name: 'Экспорт проекта и отчётов' });
    expect(exportDrawer).toHaveClass('h-full', 'max-w-xl');
    expect(exportDrawer.parentElement).toHaveClass('fixed', 'justify-end', 'backdrop-blur-sm');
    expect(exportButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('dialog', { name: 'Debug и Тесты' })).not.toBeInTheDocument();
    fireEvent.click(within(exportDrawer).getByRole('button', { name: 'Закрыть экспорт' }));

    fireEvent.click(settingsButton);
    const settingsDrawer = await screen.findByRole('dialog', {
      name: 'Настройки',
    });
    expect(settingsDrawer).toHaveClass('h-full', 'max-w-xl');
    expect(settingsDrawer.parentElement).toHaveClass('fixed', 'justify-end', 'backdrop-blur-sm');
    const newYearToggle = within(settingsDrawer).getByRole('switch', {
      name: 'Новогоднее оформление',
    });
    expect(newYearToggle).toBeChecked();
    fireEvent.click(newYearToggle);
    expect(screen.queryByText('2027')).not.toBeInTheDocument();
    expect(container.querySelector('[data-new-year-backdrop]')).not.toBeInTheDocument();
    fireEvent.change(within(settingsDrawer).getByLabelText('Начальная позиция головки'), {
      target: { value: 'last-symbol' },
    });
    expect(useTuringStore.getState().getActiveProject().inputHeadPosition).toBe('last-symbol');
    fireEvent.mouseDown(settingsDrawer.parentElement!);
    expect(settingsDrawer).not.toBeInTheDocument();

    fireEvent.click(exportButton);
    expect(
      await screen.findByRole('dialog', { name: 'Экспорт проекта и отчётов' })
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Экспорт проекта и отчётов' })
    ).not.toBeInTheDocument();
    expect(exportButton).toHaveFocus();
  });

  it('switches the interface to English and opens the alphabet as a right drawer', async () => {
    useTuringStore
      .getState()
      .updateActiveProject((project) => ({ ...project, nodes: [], edges: [] }));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Настройки' }));
    const settings = await screen.findByRole('dialog', {
      name: 'Настройки',
    });
    fireEvent.change(within(settings).getByLabelText('Язык интерфейса'), {
      target: { value: 'en' },
    });

    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByRole('button', { name: 'Run [Enter]' })).toBeInTheDocument();
    expect(screen.getByText('Ready to run')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    fireEvent.click(screen.getByTitle('Machine alphabet settings'));
    const alphabet = await screen.findByRole('dialog', { name: 'Alphabet editor and validator' });
    expect(alphabet).toHaveClass('h-full', 'max-w-xl');
    expect(alphabet.parentElement).toHaveClass('justify-end');
    expect(within(alphabet).getByText('Blank symbol')).toBeInTheDocument();
    fireEvent.click(within(alphabet).getByRole('button', { name: 'Done' }));
    fireEvent.click(screen.getByRole('button', { name: /^Debug\. Errors:/ }));
    expect(screen.getByText('The operational diagram has no START node.')).toBeInTheDocument();
  });

  it('shows separate Debug badges for errors, warnings, and info', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([{ opType: 'START' }, { opType: 'FINISH' }]);
    const [unreachable] = buildVTMCodeFragment([{ opType: 'SHIFT_R' }], 'unreachable').nodes;
    store.updateActiveProject((prev) => ({ ...prev, nodes, edges }));
    render(<HeaderNavbar />);
    expect(
      screen.getByRole('button', { name: 'Debug. Ошибки: 0, Предупреждения: 0, Инфо: 0' })
    ).toBeInTheDocument();

    act(() =>
      store.updateActiveProject((prev) => ({
        ...prev,
        alphabet: { ...prev.alphabet, symbols: [...prev.alphabet.symbols, '1', 'L'] },
        nodes: [...prev.nodes, unreachable],
        edges: [
          ...prev.edges,
          { ...edges[0], id: 'unreachable_to_finish', source: unreachable.id },
        ],
      }))
    );
    const check = within(
      screen.getByRole('button', { name: 'Debug. Ошибки: 1, Предупреждения: 1, Инфо: 1' })
    );
    expect(check.getByTitle('Ошибки: 1')).toHaveTextContent('1');
    expect(check.getByTitle('Предупреждения: 1')).toHaveTextContent('1');
    expect(check.getByTitle('Инфо: 1')).toHaveTextContent('1');
  });

  it('includes outdated submachines in the Debug warning badge', () => {
    const source = {
      ...INITIAL_PROJECTS[0],
      id: 'legacy-badge-source',
      updatedAt: Date.now() - 10_000,
    };
    useTuringStore.setState((state) => ({ projects: [...state.projects, source] }));
    useTuringStore.getState().createProject('Outdated badge host');
    expect(useTuringStore.getState().addProjectFunction(source.id, 'K')).toBe(true);

    render(<HeaderNavbar />);
    const debugButton = screen.getByRole('button', { name: /^Debug\./ });
    const baselineWarnings = Number(
      debugButton.getAttribute('aria-label')?.match(/Предупреждения: (\d+)/)?.[1]
    );
    act(() => {
      useTuringStore.setState((state) => ({
        projects: state.projects.map((project) =>
          project.id === source.id ? { ...project, updatedAt: Date.now() + 10_000 } : project
        ),
      }));
    });
    expect(
      Number(
        screen
          .getByRole('button', { name: /^Debug\./ })
          .getAttribute('aria-label')
          ?.match(/Предупреждения: (\d+)/)?.[1]
      )
    ).toBe(baselineWarnings + 1);
  });

  it('opens and closes the project credits from the brand', () => {
    render(<HeaderNavbar />);
    const brand = screen.getByRole('button', { name: 'nojstd' });
    fireEvent.click(brand);
    expect(screen.getByText(/Александр Ведышев и Иван Харьков/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Репозиторий на GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/aleksandrvd131/nojstd8'
    );
    fireEvent.keyDown(brand, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'О проекте nojstd' })).not.toBeInTheDocument();
  });

  it('shows an unsuccessful halt in red and places fast run after step', () => {
    useTuringStore.setState((state) => ({
      runtime: {
        ...state.runtime,
        status: 'halted',
        statusMessage: "Останов: из узла 'r' нет перехода для символа '_'.",
      },
    }));
    render(<DebuggerControls />);
    expect(screen.getByRole('alert')).toHaveClass('text-rose-700');
    const step = screen.getByRole('button', { name: 'Шаг E' });
    const fast = screen.getByRole('button', { name: /Быстрый запуск/ });
    expect(step.compareDocumentPosition(fast) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(['hl3', 'half-life 3'])(
    'drops a crowbar for %s without bypassing tape validation',
    (word) => {
      render(<InfiniteTapeDock />);
      const input = screen.getByPlaceholderText(/Входное слово на ленту/i);
      fireEvent.change(input, { target: { value: word } });
      fireEvent.submit(input.closest('form')!);
      expect(screen.getByTestId('falling-crowbar')).toBeInTheDocument();
      expect(useTuringStore.getState().tapeError).toBeTruthy();
      fireEvent.animationEnd(screen.getByTestId('falling-crowbar'));
      expect(screen.queryByTestId('falling-crowbar')).not.toBeInTheDocument();
    }
  );

  it.each(['isRunning', 'isFastRunning'] as const)(
    'locks tape editing while %s is active',
    (runFlag) => {
      const store = useTuringStore.getState();
      store.setTapeString('10');
      const before = useTuringStore.getState().runtime;
      const project = store.getActiveProject();
      useTuringStore.setState({ [runFlag]: true });
      const { container } = render(
        <>
          <InfiniteTapeDock />
          <BatchTestRunner />
        </>
      );

      expect(screen.getByPlaceholderText(/Входное слово на ленту/)).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Загрузить' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Очистить ленту' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'В буфер' })).toBeDisabled();
      expect(
        screen
          .getAllByRole('button', { name: 'На ленту' })
          .every((button) => button.hasAttribute('disabled'))
      ).toBe(true);

      const strip = container.querySelector('[data-tape-strip]')!;
      fireEvent.keyDown(strip, { key: '0' });
      fireEvent.keyDown(strip, { key: 'Backspace' });
      fireEvent.keyDown(strip, { key: 'ArrowLeft' });
      fireEvent.click(screen.getByTitle('Ячейка [0]'));
      act(() => {
        store.setTapeCell(0, '0');
        store.setTapeString('11');
        store.clearTape();
        store.setHeadPosition(0);
        store.saveTapeToInitialBuffer();
        store.resetTapeFromInitialBuffer();
        store.refactorSymbol('1', 'a');
      });
      expect(useTuringStore.getState().runtime).toBe(before);
      expect(store.getActiveProject()).toBe(project);

      act(() => store.pauseRunning());
      expect(screen.getByRole('button', { name: 'Очистить ленту' })).toBeEnabled();
      fireEvent.keyDown(strip, { key: 'ArrowLeft' });
      fireEvent.keyDown(strip, { key: '1' });
      expect(useTuringStore.getState().runtime.headPosition).toBe(1);
      expect(useTuringStore.getState().runtime.tape[1]).toBe('1');
    }
  );

  it('InfiniteTapeDock sets head after word, supports keyboard-only cell editing, routes errors to DebuggerControls, and hides Reset Tape', () => {
    render(
      <>
        <InfiniteTapeDock />
        <DebuggerControls />
      </>
    );

    expect(screen.queryByText('Сброс ленты')).not.toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Входное слово на ленту/i);
    fireEvent.change(input, { target: { value: '110' } });
    fireEvent.submit(input.closest('form')!);

    const rt = useTuringStore.getState().runtime;
    expect(rt.tape[0]).toBe('1');
    expect(rt.tape[1]).toBe('1');
    expect(rt.tape[2]).toBe('0');
    expect(rt.headPosition).toBe(3);

    // The tape accepts valid symbols when explicitly focused for editing.
    const strip = screen.getByLabelText(/Лента Тьюринга/i);
    strip.focus();
    fireEvent.keyDown(strip, { key: '1' });
    expect(useTuringStore.getState().runtime.tape[3]).toBe('1');

    // An unrelated key does not edit the cell or report an input error.
    fireEvent.keyDown(strip, { key: 'Z' });
    expect(useTuringStore.getState().runtime.tape[3]).toBe('1');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Single click on a cell selects it without opening any popup menu and allows immediate keyboard edit
    fireEvent.click(screen.getByTitle(/Ячейка \[0\]/));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.keyDown(strip, { key: '0' });
    expect(useTuringStore.getState().runtime.tape[0]).toBe('0');

    // Scroll right shows "К головке" button and clicking resets offset
    fireEvent.click(screen.getByTitle(/Прокрутить ленту вправо/i));
    const centerBtn = screen.getByText('К головке');
    fireEvent.click(centerBtn);
    expect(screen.queryByText('К головке')).not.toBeInTheDocument();

    // Clear tape empties cells
    fireEvent.click(screen.getByLabelText('Очистить ленту'));
    expect(Object.keys(useTuringStore.getState().runtime.tape)).toHaveLength(0);
  });

  it('ignores incidental keys and keeps Enter, Q, and E working when the tape is focused', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([
      { opType: 'START' },
      { opType: 'SHIFT_R' },
      { opType: 'FINISH' },
    ]);
    store.updateActiveProject((project) => ({ ...project, nodes, edges }));
    store.setTapeString('1');
    renderHook(() => useKeyboardShortcuts());
    render(<InfiniteTapeDock />);
    const strip = screen.getByLabelText(/Лента Тьюринга/i);
    const input = screen.getByPlaceholderText(/Входное слово на ленту/i);
    input.focus();
    fireEvent.mouseEnter(strip);
    expect(input).toHaveFocus();

    strip.focus();
    fireEvent.keyDown(strip, { key: 'Enter', code: 'Enter' });
    expect(useTuringStore.getState().isRunning).toBe(true);
    const before = useTuringStore.getState().runtime;
    fireEvent.keyDown(strip, { key: '0', code: 'Digit0' });
    fireEvent.keyDown(strip, { key: 'ArrowLeft', code: 'ArrowLeft' });
    fireEvent.keyDown(strip, { key: 'r', code: 'KeyR' });
    expect(useTuringStore.getState().runtime).toBe(before);
    expect(useTuringStore.getState().isRunning).toBe(true);

    fireEvent.keyDown(strip, { key: 'e', code: 'KeyE' });
    expect(useTuringStore.getState().isRunning).toBe(false);
    expect(useTuringStore.getState().runtime.stepCount).toBe(1);
    fireEvent.keyDown(strip, { key: 'Enter', code: 'Enter' });
    fireEvent.keyDown(strip, { key: 'q', code: 'KeyQ' });
    expect(useTuringStore.getState().isRunning).toBe(false);
    expect(useTuringStore.getState().runtime.stepCount).toBe(0);
  });

  it('focuses the tape for navigation and reserves U/R for outside the tape', () => {
    const store = useTuringStore.getState();
    store.clearEditorHistory();
    store.pushEditorSnapshot();
    store.pushEditorSnapshot();
    store.undoEditor();
    renderHook(() => useKeyboardShortcuts());
    render(
      <>
        <div data-testid="workspace" />
        <button type="button">Workspace action</button>
        <InfiniteTapeDock />
      </>
    );
    const strip = screen.getByLabelText(/Лента Тьюринга/i);
    const workspace = screen.getByTestId('workspace');
    const action = screen.getByRole('button', { name: 'Workspace action' });
    const {
      runtime: { headPosition, stepCount },
      editorUndoStack,
      editorRedoStack,
    } = useTuringStore.getState();

    fireEvent.keyDown(workspace, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(strip).toHaveFocus();
    expect(useTuringStore.getState().runtime.headPosition).toBe(headPosition + 1);
    fireEvent.keyDown(strip, { key: 'ArrowLeft', code: 'ArrowLeft' });
    expect(useTuringStore.getState().runtime.headPosition).toBe(headPosition);
    expect(useTuringStore.getState().runtime.stepCount).toBe(stepCount);
    fireEvent.keyDown(strip, { key: 'u', code: 'KeyU' });
    expect(useTuringStore.getState().editorUndoStack).toBe(editorUndoStack);
    fireEvent.keyDown(strip, { key: 'r', code: 'KeyR' });
    expect(useTuringStore.getState().editorRedoStack).toBe(editorRedoStack);

    fireEvent.click(workspace);
    expect(strip).not.toHaveFocus();
    fireEvent.keyDown(workspace, { key: 'u', code: 'KeyU' });
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(0);
    fireEvent.keyDown(workspace, { key: 'r', code: 'KeyR' });
    expect(useTuringStore.getState().editorUndoStack).toHaveLength(1);

    fireEvent.wheel(strip, { deltaY: 1 });
    expect(strip).toHaveFocus();
    fireEvent.click(action);
    expect(strip).not.toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Прокрутить ленту вправо' }));
    expect(strip).toHaveFocus();
    act(() => store.clearEditorHistory());
  });

  it('runs on Enter after clicking a workspace button and preserves keyboard button activation', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([
      { opType: 'START' },
      { opType: 'SHIFT_R' },
      { opType: 'FINISH' },
    ]);
    store.updateActiveProject((project) => ({ ...project, nodes, edges }));
    renderHook(() => useKeyboardShortcuts());
    const action = vi.fn();
    render(
      <>
        <button type="button" onClick={action}>
          Workspace action
        </button>
        <button type="button">Other action</button>
      </>
    );
    const button = screen.getByRole('button', { name: 'Workspace action' });
    const enter = { key: 'Enter', code: 'Enter' };
    button.focus();
    fireEvent.click(button, { detail: 1 });
    expect(fireEvent.keyDown(button, enter)).toBe(false);
    expect(action).toHaveBeenCalledOnce();
    expect(useTuringStore.getState().isRunning).toBe(true);
    expect(fireEvent.keyDown(button, enter)).toBe(false);
    expect(useTuringStore.getState().isRunning).toBe(false);

    screen.getByRole('button', { name: 'Other action' }).focus();
    button.focus();
    expect(fireEvent.keyDown(button, enter)).toBe(true);
    expect(useTuringStore.getState().isRunning).toBe(false);
  });

  it('starts playback with Enter after loading the tape or clicking Reset', () => {
    const store = useTuringStore.getState();
    const { nodes, edges } = buildVTMCodeFragment([
      { opType: 'START' },
      { opType: 'SHIFT_R' },
      { opType: 'FINISH' },
    ]);
    store.updateActiveProject((project) => ({ ...project, nodes, edges }));
    renderHook(() => useKeyboardShortcuts());
    render(
      <>
        <InfiniteTapeDock />
        <DebuggerControls />
      </>
    );

    const enter = { key: 'Enter', code: 'Enter' };
    const input = screen.getByPlaceholderText(/Входное слово на ленту/i);
    const form = input.closest('form')!;
    input.focus();
    fireEvent.change(input, { target: { value: '10' } });
    expect(fireEvent.keyDown(input, enter)).toBe(true);
    expect(useTuringStore.getState().isRunning).toBe(false);
    fireEvent.submit(form);
    expect(form).toHaveFocus();
    expect(useTuringStore.getState().runtime.tape).toEqual({ 0: '1', 1: '0' });

    fireEvent.keyDown(form, enter);
    expect(useTuringStore.getState().isRunning).toBe(true);
    const resetButton = screen.getByRole('button', { name: 'Esc' });
    resetButton.focus();
    fireEvent.click(resetButton);
    expect(useTuringStore.getState().isRunning).toBe(false);
    expect(resetButton.parentElement).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, enter);
    expect(useTuringStore.getState().isRunning).toBe(true);

    fireEvent.keyDown(document.activeElement!, enter);
    input.focus();
    fireEvent.keyDown(input, enter);
    expect(useTuringStore.getState().isRunning).toBe(true);
  });

  it('fast-runs until the first execution error and shows the failing node', () => {
    act(() => {
      useTuringStore.getState().resetExecution();
      const id = useTuringStore.getState().runtime.currentNodeId;
      useTuringStore.getState().updateActiveProject((project) => ({
        ...project,
        nodes: project.nodes.map((node) =>
          node.id === id
            ? {
                ...node,
                data: { ...node.data, opType: 'COMPLEX_MACHINE', subMachineId: 'missing' },
              }
            : node
        ),
      }));
    });
    const startId = useTuringStore.getState().runtime.currentNodeId;
    render(<DebuggerControls />);
    fireEvent.click(screen.getByRole('button', { name: /Быстрый запуск/i }));
    expect(useTuringStore.getState().runtime.status).toBe('error');
    expect(useTuringStore.getState().runtime.currentNodeId).toBe(startId);
    expect(useTuringStore.getState().isFastRunning).toBe(false);
  });

  it('shows imported function code and project description on its node', () => {
    const source = {
      ...INITIAL_PROJECTS[0],
      id: 'source-for-s',
      name: 'Source',
      description: 'Описание исходной машины',
    };
    useTuringStore.setState((state) => ({ projects: [...state.projects, source] }));
    expect(useTuringStore.getState().addProjectFunction(source.id, 'S')).toBe(true);
    const node = useTuringStore
      .getState()
      .getActiveProject()
      .nodes.find((n) => n.data.subMachineName === source.name)!;
    render(
      <ReactFlowProvider>
        <OperationNode
          {...({ id: node.id, data: node.data, selected: false } as unknown as ComponentProps<
            typeof OperationNode
          >)}
        />
      </ReactFlowProvider>
    );
    expect(screen.getAllByText('S').length).toBeGreaterThan(0);
    expect(screen.getByText('Описание исходной машины')).toBeInTheDocument();
    expect(screen.queryByText('K')).not.toBeInTheDocument();
  });

  it('NodeInspector updates selected node label', () => {
    useTuringStore.getState().setSelectedNodeId('vtm_mark_x');
    render(<NodeInspector />);

    const labelInput = screen.getByDisplayValue('Запись [*]');
    fireEvent.change(labelInput, { target: { value: 'Маркер [*]' } });

    const node = useTuringStore
      .getState()
      .getActiveProject()
      .nodes.find((n) => n.id === 'vtm_mark_x');
    expect(node?.data.label).toBe('Маркер [*]');
  });

  it('ExportModal renders TikZ tab with tikzpicture output', () => {
    useTuringStore.getState().setExportModalOpen(true);
    render(<ExportModal />);

    fireEvent.click(screen.getByText('TikZ'));
    expect(screen.getByDisplayValue(/\\begin\{tikzpicture\}/)).toBeInTheDocument();
  });

  it('ConfirmModal opens on openConfirmModal and runs callback on confirm', () => {
    let confirmed = false;
    render(<ConfirmModal />);
    act(() => {
      useTuringStore.getState().openConfirmModal({
        title: 'Подтверждение',
        message: 'Продолжить действие?',
        confirmLabel: 'Подтвердить',
        onConfirm: () => {
          confirmed = true;
        },
      });
    });

    expect(screen.getByText('Подтверждение')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Подтвердить'));
    expect(confirmed).toBe(true);
  });

  it('SessionManagerDrawer confirms deletion inline without native confirm and creates VTM projects', () => {
    useTuringStore.getState().createProject('Вторая ВТМ');
    useTuringStore.getState().setSessionDrawerOpen(true);
    render(<SessionManagerDrawer />);

    expect(screen.queryByText(/5-кортежи/)).not.toBeInTheDocument();
    const initialCount = useTuringStore.getState().projects.length;
    const deleteButtons = screen.getAllByTitle('Удалить');
    fireEvent.click(deleteButtons[0]);

    expect(screen.getByText('Удалить?')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Удалить?'));
    expect(useTuringStore.getState().projects.length).toBe(initialCount - 1);
  });

  it('opens cosmetic settings from HeaderNavbar and updates canvas appearance', () => {
    render(
      <>
        <HeaderNavbar />
        <DiagramSettingsModal />
        <ReactFlowProvider>
          <ReactFlow
            nodeTypes={{ operationNode: OperationNode }}
            nodes={[
              {
                id: 'a',
                type: 'operationNode',
                position: { x: 0, y: 0 },
                data: { label: 'Move', opType: 'SHIFT_R' },
              },
              {
                id: 'b',
                type: 'operationNode',
                position: { x: 300, y: 0 },
                data: { label: 'Step', opType: 'COMPLEX_MACHINE', description: 'State details' },
              },
            ]}
            edges={[]}
          />
          <svg>
            <CustomTransitionEdge
              {...({
                id: 'e_test',
                source: 'a',
                target: 'b',
                sourceX: 0,
                sourceY: 0,
                targetX: 100,
                targetY: 0,
                sourcePosition: Position.Right,
                targetPosition: Position.Left,
                selected: false,
                data: {
                  rules: [{ id: 'r_test', readSymbol: '*', isWildcard: true }],
                },
              } as unknown as ComponentProps<typeof CustomTransitionEdge>)}
            />
          </svg>
        </ReactFlowProvider>
      </>
    );

    expect(screen.queryByRole('dialog', { name: 'Настройки' })).not.toBeInTheDocument();
    expect(screen.getByTitle('Нажмите для редактирования правила')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Настройки' }));
    expect(screen.getByRole('dialog', { name: 'Настройки' })).toBeInTheDocument();

    // Theme switching
    fireEvent.click(screen.getByRole('button', { name: 'Светлая' }));
    expect(useTuringStore.getState().theme).toBe('light');

    // Canvas background switching
    fireEvent.click(screen.getByRole('button', { name: 'Сетка' }));
    expect(useTuringStore.getState().canvasBackground).toBe('lines');

    // MiniMap and Canvas Controls toggles
    const miniMapToggle = screen.getByRole('switch', { name: 'Показывать миникарту' });
    fireEvent.click(miniMapToggle);
    expect(useTuringStore.getState().showMiniMap).toBe(false);

    const controlsToggle = screen.getByRole('switch', { name: 'Показывать панель масштаба' });
    fireEvent.click(controlsToggle);
    expect(useTuringStore.getState().showCanvasControls).toBe(false);

    // Hide edge rules toggle
    const rulesToggle = screen.getByRole('switch', { name: 'Скрывать правила переходов' });
    expect(rulesToggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(rulesToggle);
    expect(rulesToggle).toHaveAttribute('aria-checked', 'true');
    expect(useTuringStore.getState().hideEdgeRules).toBe(true);
    expect(screen.queryByTitle('Нажмите для редактирования правила')).not.toBeInTheDocument();

    act(() => {
      useTuringStore.getState().setSelectedEdgeId('e_test');
    });
    expect(screen.getByTitle('Нажмите для редактирования правила')).toBeInTheDocument();

    act(() => {
      useTuringStore.getState().setSelectedEdgeId(null);
    });
    expect(screen.queryByTitle('Нажмите для редактирования правила')).not.toBeInTheDocument();

    const descriptionsToggle = screen.getByRole('switch', { name: 'Скрывать описания узлов' });
    expect(descriptionsToggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Сдвиг вправо')).toBeInTheDocument();
    expect(screen.getByText('State details')).toBeInTheDocument();
    fireEvent.click(descriptionsToggle);
    expect(descriptionsToggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText('Сдвиг вправо')).not.toBeInTheDocument();
    expect(screen.queryByText('State details')).not.toBeInTheDocument();
    expect(screen.getByText('Move')).toBeInTheDocument();
    expect(screen.getByText('Step')).toBeInTheDocument();

    // Reset restores defaults
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить оформление' }));
    expect(useTuringStore.getState().theme).toBe('dark');
    expect(useTuringStore.getState().canvasBackground).toBe('dots');
    expect(useTuringStore.getState().showMiniMap).toBe(true);
    expect(useTuringStore.getState().showCanvasControls).toBe(true);
    expect(useTuringStore.getState().hideEdgeRules).toBe(false);
    expect(descriptionsToggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Сдвиг вправо')).toBeInTheDocument();
    expect(screen.getByText('State details')).toBeInTheDocument();

    // Escape closes the settings popup
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Настройки' })).not.toBeInTheDocument();
  });
});
