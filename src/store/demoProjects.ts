import { ProjectSession } from '../types/turing';

export const DEMO_PROJECT_3: ProjectSession = {
  id: 'demo-project-vtm-copy',
  name: 'Копирование слова через # (VTM Диаграмма)',
  description:
    'Академическая операционная диаграмма Тьюринга в стандарте VTM. Циклически копирует унарное слово из единиц слева от # вправо от # с маркировкой обработанных символов.',
  mode: '4-tuple',
  subMode: 'operational',
  alphabet: {
    symbols: ['0', '1', '#', '*'],
    blankSymbol: '_',
  },
  nodes: [
    {
      id: 'vtm_start',
      type: 'operationNode',
      position: { x: 60, y: 150 },
      data: {
        label: 'START',
        opType: 'START',
        description: 'Точка входа на операционную диаграмму',
      },
    },
    {
      id: 'vtm_seek_left',
      type: 'operationNode',
      position: { x: 60, y: -30 },
      data: {
        label: 'Шаг к слову [l]',
        opType: 'SHIFT_L',
        description: 'Сдвиг влево с пустой клетки после слова',
      },
    },
    {
      id: 'vtm_rewind',
      type: 'operationNode',
      position: { x: 240, y: -30 },
      data: {
        label: 'В начало [L]',
        opType: 'SEARCH_L',
        description: 'Переход к левой границе слова',
      },
    },
    {
      id: 'vtm_to_first',
      type: 'operationNode',
      position: { x: 420, y: -30 },
      data: {
        label: 'На первый [r]',
        opType: 'SHIFT_R',
        description: 'Установка головки на первый символ слова',
      },
    },
    {
      id: 'vtm_mark_x',
      type: 'operationNode',
      position: { x: 260, y: 90 },
      data: {
        label: 'Запись [*]',
        opType: 'WRITE_SYM',
        symbolToWrite: '*',
        description: 'Временная маркировка обработанного символа',
      },
    },
    {
      id: 'vtm_search_right',
      type: 'operationNode',
      position: { x: 460, y: 90 },
      data: {
        label: 'Поиск R (_)',
        opType: 'SEARCH_R',
        description: 'Переход вправо до свободного места ленты',
      },
    },
    {
      id: 'vtm_write_copy',
      type: 'operationNode',
      position: { x: 660, y: 90 },
      data: {
        label: 'Копия [1]',
        opType: 'WRITE_SYM',
        symbolToWrite: '1',
        description: 'Запись скопированного символа',
      },
    },
    {
      id: 'vtm_return_left',
      type: 'operationNode',
      position: { x: 660, y: 240 },
      data: {
        label: 'Поиск L (_)',
        opType: 'SEARCH_L',
        description: 'Возврат влево до левого пробела перед словом',
      },
    },
    {
      id: 'vtm_find_mark',
      type: 'operationNode',
      position: { x: 460, y: 240 },
      data: {
        label: 'К маркеру [*]',
        opType: 'SHIFT_R',
        description: 'Поиск маркера * слева направо',
      },
    },
    {
      id: 'vtm_restore_char',
      type: 'operationNode',
      position: { x: 260, y: 240 },
      data: {
        label: 'Восст. [1]',
        opType: 'WRITE_SYM',
        symbolToWrite: '1',
        description: 'Восстановление исходного символа',
      },
    },
    {
      id: 'vtm_check_char',
      type: 'operationNode',
      position: { x: 60, y: 310 },
      data: {
        label: 'След. [a]',
        opType: 'SHIFT_R',
        description: 'Переход к следующему символу исходного слова',
      },
    },
    {
      id: 'vtm_finish',
      type: 'operationNode',
      position: { x: 260, y: 390 },
      data: {
        label: 'FINISH',
        opType: 'FINISH',
        description: 'Успешное завершение алгоритма копирования',
      },
    },
  ],
  edges: [
    {
      id: 'e_vtm_1',
      source: 'vtm_start',
      target: 'vtm_mark_x',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r1', readSymbol: '1' }],
      },
    },
    {
      id: 'e_vtm_start_finish',
      source: 'vtm_start',
      target: 'vtm_finish',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r1_hash', readSymbol: '#' }],
      },
    },
    {
      id: 'e_vtm_start_seek',
      source: 'vtm_start',
      target: 'vtm_seek_left',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r1_blank', readSymbol: '_' }],
      },
    },
    {
      id: 'e_vtm_seek_rewind',
      source: 'vtm_seek_left',
      target: 'vtm_rewind',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r_seek_rewind', readSymbol: '*', isWildcard: true }],
      },
    },
    {
      id: 'e_vtm_rewind_first',
      source: 'vtm_rewind',
      target: 'vtm_to_first',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r_rewind_first', readSymbol: '_', isWildcard: true }],
      },
    },
    {
      id: 'e_vtm_first_mark',
      source: 'vtm_to_first',
      target: 'vtm_mark_x',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r_first_mark', readSymbol: '1' }],
      },
    },
    {
      id: 'e_vtm_first_finish',
      source: 'vtm_to_first',
      target: 'vtm_finish',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r_first_finish', readSymbol: '*', isWildcard: true }],
      },
    },
    {
      id: 'e_vtm_4',
      source: 'vtm_mark_x',
      target: 'vtm_search_right',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r4', readSymbol: '*', isWildcard: true }],
      },
    },
    {
      id: 'e_vtm_5',
      source: 'vtm_search_right',
      target: 'vtm_write_copy',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r5', readSymbol: '_' }],
      },
    },
    {
      id: 'e_vtm_6',
      source: 'vtm_write_copy',
      target: 'vtm_return_left',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r6', readSymbol: '*', isWildcard: true }],
      },
    },
    {
      id: 'e_vtm_7',
      source: 'vtm_return_left',
      target: 'vtm_find_mark',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r7', readSymbol: '_', isWildcard: true }],
      },
    },
    {
      id: 'e_vtm_find_loop',
      source: 'vtm_find_mark',
      target: 'vtm_find_mark',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r7_loop', readSymbol: '*', isComplement: true, isWildcard: false }],
      },
    },
    {
      id: 'e_vtm_find_hit',
      source: 'vtm_find_mark',
      target: 'vtm_restore_char',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r7_hit', readSymbol: '*', isWildcard: false }],
      },
    },
    {
      id: 'e_vtm_8',
      source: 'vtm_restore_char',
      target: 'vtm_check_char',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r8', readSymbol: '*', isWildcard: true }],
      },
    },
    {
      id: 'e_vtm_2',
      source: 'vtm_check_char',
      target: 'vtm_mark_x',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [{ id: 'r2', readSymbol: '1' }],
      },
    },
    {
      id: 'e_vtm_3',
      source: 'vtm_check_char',
      target: 'vtm_finish',
      type: 'customTransition',
      data: {
        mode: '4-tuple',
        subMode: 'operational',
        rules: [
          { id: 'r3', readSymbol: '_' },
          { id: 'r3_hash', readSymbol: '#' },
          { id: 'r3_wildcard', readSymbol: '*', isWildcard: true },
        ],
      },
    },
  ],
  rules4: [],
  subMachines: [],
  initialTape: {
    0: '1',
    1: '1',
    2: '#',
  },
  initialHeadPosition: 3,
  testCases: [
    {
      id: 'tc_vtm_1',
      name: 'Копирование единицы',
      inputTape: '1#',
      expectedTape: '1#1',
      status: 'idle',
    },
    {
      id: 'tc_vtm_2',
      name: 'Копирование слова 11#',
      inputTape: '11#',
      expectedTape: '11#11',
      status: 'idle',
    },
  ],
  createdAt: 1730764800000,
  updatedAt: 1730764800000,
};

export const INITIAL_PROJECTS: ProjectSession[] = [DEMO_PROJECT_3];
