// Start Firefox with remote debugging as described in docs/PERFORMANCE_TESTING.md.
// WebDriver BiDi uses a disposable browser context, never the default profile's storage.
import { connectFirefox } from './firefox-bidi.mjs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const { command, close } = await connectFirefox();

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
      b.title.startsWith(${JSON.stringify(text)}) || b.innerText.trim() === ${JSON.stringify(text)} ||
      b.getAttribute('aria-label') === ${JSON.stringify(text)})`;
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

  const labels = {
    en: { settings: 'Settings', close: 'Close settings', dark: 'Dark', light: 'Light' },
    ru: { settings: 'Настройки', close: 'Закрыть настройки', dark: 'Тёмная', light: 'Светлая' },
  };
  const setAppearance = async (language, theme) => {
    const current = await evaluate('document.documentElement.lang');
    await click(labels[current].settings);
    const languageSelect = `document.querySelector('select:has(option[lang="en"])')`;
    await waitFor(languageSelect);
    await evaluate(`(() => {
      const select = ${languageSelect};
      select.value = ${JSON.stringify(language)};
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await waitFor(`document.documentElement.lang === ${JSON.stringify(language)}`);
    await click(labels[language][theme]);
    await waitFor(`document.documentElement.classList.contains('dark') === ${theme === 'dark'}`);
    await click(labels[language].close);
  };
  const setHeadField = async (placeholder, value) => {
    await evaluate(`(() => {
      const field = document.querySelector(${JSON.stringify(`input[placeholder="${placeholder}"]`)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(value)});
      field.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
  };
  await setAppearance('ru', 'light');
  await click('Быстрый запуск');
  await click('Сохранить как тест');
  await setHeadField('Любая позиция', '1');
  await click('Добавить тест в набор');
  await click('Запустить все тесты');
  await waitFor(`document.body.innerText.includes('Фактическая позиция: 0')`);
  await key('\uE00C');
  for (const [language, theme] of [
    ['ru', 'dark'],
    ['en', 'dark'],
    ['en', 'light'],
  ]) {
    await setAppearance(language, theme);
    await click(language === 'en' ? 'Tests' : 'Тесты');
    const result = language === 'en' ? 'Actual position: 0' : 'Фактическая позиция: 0';
    await waitFor(`document.body.innerText.includes(${JSON.stringify(result)})`);
    await key('\uE00C');
  }
  await command('browsingContext.reload', { context, wait: 'complete' });
  await click('Tests');
  await waitFor(`document.body.innerText.includes('Tape snapshot') &&
    document.body.innerText.includes('Actual position: 0')`);
  // Close normally so Firefox runs the unload handlers before removing the storage context.
  await command('browsingContext.close', { context, promptUnload: true });
  console.log(
    'Firefox smoke passed: execution, editing, persistence, and captured-tape tests in both languages and themes.'
  );
} finally {
  try {
    if (userContext) await command('browser.removeUserContext', { userContext });
    await command('session.end');
  } finally {
    close();
  }
}
