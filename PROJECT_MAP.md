# Карта проекта nojstd

Редактор работает с операционными диаграммами ВТМ. Узлы задают действия,
рёбра — условия перехода. Симулятор выполняет диаграмму напрямую.

## От схемы до результата

1. [TuringCanvas](src/components/canvas/TuringCanvas.tsx) отображает `OperationNode`
   и `CustomTransitionEdge`. [RuleModal](src/components/canvas/RuleModal.tsx)
   редактирует условия. За точки подключения и трассировку отвечают
   [ports.ts](src/engine/ports.ts) и [wireLayout.ts](src/engine/wireLayout.ts).
2. [useTuringStore](src/store/useTuringStore.ts) объединяет разделы Zustand:
   `projectSlice` управляет проектами, `graphSlice` — холстом и историей,
   `rulesSlice` — алфавитом и условиями, `runtimeSlice` — выполнением,
   `uiSlice` — интерфейсом. [storage.ts](src/store/storage.ts) сохраняет проекты
   и настройки в браузере.
3. [transpiler.ts](src/engine/transpiler.ts) разбирает код ВТМ и создаёт
   фрагменты схемы. При выборе перехода точное совпадение имеет приоритет
   над отрицанием, отрицание — над условием «любой символ».
4. [validator.ts](src/engine/validator.ts) проверяет структуру, достижимость
   и условия. [simulator.ts](src/engine/simulator.ts) выполняет шаги,
   обрабатывает вызовы подмашин и запускает тесты. История выполнения
   не зависит от истории редактирования.
5. [exporter.ts](src/engine/exporter.ts) импортирует и экспортирует JSON,
   формирует отчёты. [exportImage.ts](src/utils/exportImage.ts) сохраняет
   изображения.

## Формат проекта

В [ProjectSession](src/types/turing.ts) источником правил служат `nodes`,
`edges[].data.rules`, `alphabet` и `subMachines`. Поля `mode: '4-tuple'`
и `subMode: 'operational'` — фиксированные метки формата проекта.
В редакторе и `localStorage` они хранятся только в корне проекта.
При экспорте JSON метки добавляются также на рёбра схемы и подмашин
для старых версий приложения. При импорте эти копии удаляются.
`rules4` — производная таблица команд. Для отчёта она компилируется заново
с раскрытием повторов и вызовов подмашин.

При загрузке из браузера редактор проверяет каждый проект отдельно.
Если структура проекта ВТМ повреждена, редактор пытается сохранить
отклонённые проекты последней такой загрузки в `localStorage` под ключом
`turing_diagrammer_storage_v1_recovery`. Остальные проекты можно открыть
как обычно.

## Проверки и навигация

- [Запуск и команды](README.md) · [Чек-лист](CHECKLIST_ROADMAP.md) · [Производительность](docs/PERFORMANCE_TESTING.md)
- [Граф связей](graphify-out/graph.html) · [Отчёт Graphify](graphify-out/GRAPH_REPORT.md)
- После изменения кода: `graphify update .`, затем `npm run check:graph`.
