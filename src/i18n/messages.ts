// Runtime and validation carry Russian messages for compatibility with saved results.
// Translate their templates at the display boundary so changing language also updates old results.
export const messages: Readonly<Record<string, string>> = {
  'Готов к запуску': 'Ready to run',
  'Не найден начальный узел (START)': 'Start node (START) not found',
  'Обнаружено зацикливание (повтор конфигурации на такте {0}).':
    'Loop detected (configuration repeated at tick {0}).',
  "Текущее состояние '{0}' не найдено на диаграмме (подмашина '{1}').":
    "Current state '{0}' was not found in submachine '{1}'.",
  "Текущее состояние '{0}' не найдено на диаграмме.":
    "Current state '{0}' was not found in the diagram.",
  'Останов в конечном состоянии {0} ({1}).': 'Halted in final state {0} ({1}).',
  "Останов: нет правила для состояния '{0}' и символа '{1}'.":
    "Halted: no rule for state '{0}' and symbol '{1}'.",
  'Останов в конечном состоянии {0}.': 'Halted in final state {0}.',
  'Достигнуто состояние останова {0}.': 'Reached halting state {0}.',
  'Шаг {0}: {1} ({2} -> {3}, {4}) -> {5}': 'Step {0}: {1} ({2} -> {3}, {4}) -> {5}',
  'Шаг {0}: {1} [{2} : {3}] -> {4}': 'Step {0}: {1} [{2} : {3}] -> {4}',
  'Шаг {0}: {1} -> перешли в {2}': 'Step {0}: {1} -> moved to {2}',
  'Шаг назад: вернулись на такт {0}.': 'Stepped back to tick {0}.',
  'Не найден START подмашины.': 'Submachine START node not found.',
  "Повтор подмашины '{0}'.": "Repeating submachine '{0}'.",
  'Поиск остановлен: бланк не найден за {0} ячеек.':
    'Search stopped: no blank found within {0} cells.',
  "Возврат из подмашины '{0}' в узел '{1}'.": "Returned from submachine '{0}' to node '{1}'.",
  'Программа успешно завершена (узел FINISH).': 'Program completed successfully (FINISH node).',
  "Подмашина '{0}' не найдена.": "Submachine '{0}' not found.",
  "У подмашины '{0}' отсутствует узел START.": "Submachine '{0}' has no START node.",
  "Вызов подмашины '{0}' -> вход в {1}": "Calling submachine '{0}' -> entering {1}",
  "Останов: из узла '{0}' нет перехода для символа '{1}'.":
    "Halted: node '{0}' has no transition for symbol '{1}'.",
  'Ошибка выполнения': 'Execution error',
  'Превышен лимит шагов ({0}). Возможно, зацикливание.':
    'Step limit ({0}) exceeded. The machine may be looping.',
  'Ожидалась лента "{0}", получено "{1}".': 'Expected tape "{0}", got "{1}".',
  'Ожидалась позиция головки {0}, получено {1}.': 'Expected head position {0}, got {1}.',
  "Ожидался останов в состоянии '{0}', получено '{1}'.": "Expected a halt in '{0}', got '{1}'.",
  'Быстрый запуск приостановлен: достигнут лимит {0} шагов.':
    'Fast run paused at the limit of {0} steps.',
  'Результат не нормирован.': 'Result is not normalized.',
  'Изменены входные данные (ячейка {0}).': 'The input was changed (cell {0}).',
  'Головка остановилась в позиции {0}, а должна быть на пустой ячейке сразу справа от результата (позиция {1}).':
    'The head stopped at position {0}. It should be on the blank cell immediately to the right of the result (position {1}).',
  "Символ '{0}' совпадает с пустым символом (blank).": "Symbol '{0}' is also the blank symbol.",
  "Символ '{0}' является зарезервированным служебным обозначением (L, R, N, <, >, .).":
    "Symbol '{0}' is reserved (L, R, N, <, >, .).",
  "Символ '{0}' дублируется в алфавите.": "Symbol '{0}' occurs more than once in the alphabet.",
  'Отсутствует начальное состояние (initial state). Отметьте одно из состояний как начальное.':
    'Mark one state as the initial state.',
  'Обнаружено {0} начальных состояний. Должно быть ровно одно.':
    'Found {0} initial states. There must be exactly one.',
  'Не задано ни одного конечного состояния (Halt / Accept / Reject). Машина может зациклиться.':
    'No final state (Halt / Accept / Reject) is defined. The machine may loop.',
  'На операционной диаграмме отсутствует узел START (точка входа).':
    'The operational diagram has no START node.',
  'Обнаружено {0} узлов START. На диаграмме должна быть ровно одна точка входа.':
    'Found {0} START nodes. The diagram must have exactly one entry point.',
  'На операционной диаграмме отсутствует узел FINISH (точка останова).':
    'The operational diagram has no FINISH node.',
  "Из конечного состояния '{0}' ({1}) не могут выходить переходы.":
    "Final state '{0}' ({1}) cannot have outgoing transitions.",
  "Из конечного узла FINISH ('{0}') не могут выходить переходы.":
    "FINISH node '{0}' cannot have outgoing transitions.",
  "Нарушение детерминированности: из состояния '{0}' задано {1} перехода(ов) по символу '{2}'.":
    "Nondeterministic rules: state '{0}' has {1} transitions for symbol '{2}'.",
  "Из узла '{0}' выходит {1} ветвления по условию '{2}'.":
    "Node '{0}' has {1} branches for condition '{2}'.",
  "У узла '{0}' несколько рёбер с условием '¬' ({1}) — они пересекаются на остальных символах.":
    "Node '{0}' has several complement conditions ({1}) that overlap on other symbols.",
  "Узел '{0}' полностью изолирован (нет входящих и исходящих связей).":
    "Node '{0}' is isolated (no incoming or outgoing transitions).",
  "Узел '{0}' недостижим из начального состояния.":
    "Node '{0}' is unreachable from the initial state.",
  "Вложенный блок '{0}' не привязан к подмашине.": "Block '{0}' is not linked to a submachine.",
  "Подмашина с ID '{0}' не найдена в проекте.":
    "Submachine with ID '{0}' was not found in this project.",
  "В подмашине '{0}' отсутствует узел START.": "Submachine '{0}' has no START node.",
  "В подмашине '{0}' отсутствует узел FINISH.": "Submachine '{0}' has no FINISH node.",
  "В подмашине '{0}' из узла FINISH выходят переходы.":
    "The FINISH node in submachine '{0}' has outgoing transitions.",
  "Состояние '{0}' не содержит правил для символов: {1}.":
    "State '{0}' has no rules for these symbols: {1}.",
  "Узел '{0}' не имеет переходов для символов: {1}.":
    "Node '{0}' has no transitions for these symbols: {1}.",
  "Обнаружена циклическая рекурсия в подмашине '{0}'.":
    "Recursive cycle detected in submachine '{0}'.",
  'На начальной ленте есть символы вне алфавита: {0}.':
    'The initial tape contains symbols outside the alphabet: {0}.',
  "В тесте '{0}' есть символы вне алфавита: {1}.":
    "Test '{0}' contains symbols outside the alphabet: {1}.",
  'Некорректный токен: "{0}"': 'Invalid token: "{0}"',
  'Некорректное число повторений в "{0}" (нужно 1–{1})':
    'Invalid repeat count in "{0}" (expected 1–{1})',
  'Неизвестная операция или символ: "{0}". Доступные символы: {1}':
    'Unknown operation or symbol: "{0}". Available symbols: {1}',
  'Введите одну латинскую букву.': 'Enter one Latin letter.',
  'L и R обозначают поиск и недоступны для функции.': 'L and R are reserved for search operations.',
  'Эта буква уже используется в алфавите.': 'This letter is already in the alphabet.',
  'Эта буква уже занята другой функцией.': 'This letter is already used by another function.',
  'Невозможно провести переход из конечного узла FINISH (точки останова).':
    'Cannot create an outgoing transition from the FINISH node.',
  "Невозможно провести переход из конечного состояния '{0}' ({1}).":
    "Cannot create an outgoing transition from final state '{0}' ({1}).",
  'Невозможно подключить узел к самому себе через одну и ту же точку. Выберите разные точки.':
    'A self-loop must use two different ports.',
  'Эта точка уже закреплена в другом направлении. Выберите свободную точку или измените подключение.':
    'This port already points the other way. Choose a free port or change the connection.',
  'Невозможно совместить вход и выход в одной точке.':
    'A port cannot be used for both entry and exit.',
  'Переключение в режим VTM': 'Switch to VTM mode',
  'Переключение в режим операционной диаграммы (VTM) заменит текущий граф состояний на схему VTM. Продолжить?':
    'Switching to operational (VTM) mode will replace the current state graph with a VTM diagram. Continue?',
  Переключить: 'Switch',
  'Некорректный формат файла проекта Машины Тьюринга.': 'Invalid Turing machine project file.',
};
