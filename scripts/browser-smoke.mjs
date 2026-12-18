// Start Firefox with remote debugging as described in CHECKLIST_ROADMAP.md.
// WebDriver BiDi uses a disposable browser context, never the default profile's storage.
import { once } from 'node:events';

const url = process.argv[2] ?? 'http://localhost:5173/';
const socket = new WebSocket('ws://127.0.0.1:9229/session');
await once(socket, 'open');
let sequence = 0;
async function command(method, params = {}) {
  const id = ++sequence;
  socket.send(JSON.stringify({ id, method, params }));
  for (;;) {
    const [event] = await once(socket, 'message', { signal: AbortSignal.timeout(15000) });
    const response = JSON.parse(event.data);
    if (response.id !== id) continue;
    if (response.type !== 'success') throw new Error(response.message);
    return response.result;
  }
}

let userContext;
try {
  await command('session.new', { capabilities: {} });
  ({ userContext } = await command('browser.createUserContext'));
  const openTab = async () =>
    (await command('browsingContext.create', { type: 'tab', userContext })).context;
  let context = await openTab();
  const evaluate = async (expression) => {
    const result = await command('script.evaluate', {
      target: { context },
      expression,
      awaitPromise: true,
    });
    if (result.type === 'exception') throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const waitFor = (condition) =>
    evaluate(`new Promise((resolve, reject) => {
    const start = performance.now();
    function check() {
      if (${condition}) resolve(true);
      else if (performance.now() - start > 5000) reject(Error(${JSON.stringify(condition)}));
      else requestAnimationFrame(check);
    }
    check();
  })`);
  const click = async (text) => {
    const button = `[...document.querySelectorAll('button')].find(b =>
      b.title.startsWith(${JSON.stringify(text)}) || b.innerText.trim() === ${JSON.stringify(text)})`;
    await waitFor(button);
    await evaluate(`${button}.click()`);
  };
  const key = (value) =>
    command('input.performActions', {
      context,
      actions: [
        {
          type: 'key',
          id: 'keyboard',
          actions: [
            { type: 'keyDown', value },
            { type: 'keyUp', value },
          ],
        },
      ],
    });
  const nodes = `document.querySelectorAll('.react-flow__node').length`;
  await command('browsingContext.navigate', { context, url, wait: 'complete' });
  await waitFor(`${nodes} > 2`);
  await key('e');
  await waitFor(`/TICK:\\s*1\\b/.test(document.body.innerText)`);
  await key('q');
  await waitFor(`/TICK:\\s*0\\b/.test(document.body.innerText)`);
  await click('Список проектов');
  await click('Новый проект');
  await click('Создать и открыть');
  await waitFor(`${nodes} === 2`);
  await click('Сдвиг вправо на 1');
  await waitFor(
    `document.querySelector('button[title^="Сдвиг вправо на 1"][aria-pressed="true"]')`
  );
  const [x, y] = JSON.parse(
    await evaluate(`(() => {
    const r = document.querySelector('.react-flow__renderer').getBoundingClientRect();
    return JSON.stringify([Math.round(r.left + r.width / 2), Math.round(r.top + r.height * .65)]);
  })()`)
  );
  await command('input.performActions', {
    context,
    actions: [
      {
        type: 'pointer',
        id: 'mouse',
        actions: [
          { type: 'pointerMove', x, y },
          { type: 'pause', duration: 100 },
          { type: 'pointerDown', button: 0 },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ],
  });
  await waitFor(`${nodes} === 3`);
  await key('\uE00C');
  await key('u');
  await waitFor(`${nodes} === 2`);
  await key('r');
  await waitFor(`${nodes} === 3`);
  await command('browsingContext.reload', { context, wait: 'complete' });
  await waitFor(`${nodes} === 3 && document.body.innerText.includes('Новая ВТМ-схема')`);
  await click('Список проектов');
  await click('Новый проект');
  await click('Создать и открыть');
  await waitFor(`${nodes} === 2`);
  await command('browsingContext.close', { context, promptUnload: true });
  context = await openTab();
  await command('browsingContext.navigate', { context, url, wait: 'complete' });
  await waitFor(`${nodes} === 2 && document.body.innerText.includes('Новая ВТМ-схема')`);
  // Close normally so Firefox runs the unload handlers before removing the storage context.
  await command('browsingContext.close', { context, promptUnload: true });
  console.log(
    'Firefox smoke passed: execution, rewind, project creation, edit, undo/redo, reload, tab close and reopen.'
  );
} finally {
  try {
    if (userContext) await command('browser.removeUserContext', { userContext });
    await command('session.end');
  } finally {
    socket.close();
  }
}
