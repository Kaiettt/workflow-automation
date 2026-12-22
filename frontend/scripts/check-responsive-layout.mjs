import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const workflowId = 'd93c825e-1f08-4a22-adb7-45d91562cdfb';
const versionId = 'fb493c01-20eb-4818-88e8-611e7f1559e5';
const executionId = 'dd268485-23a6-49da-9bc4-36d5a67e42b2';
const timestamp = '2026-12-21T03:00:00.000Z';
const versionRoute = `/workflows/${workflowId}/versions/${versionId}`;
const fixtures = new Map([
  [`/api${versionRoute}`, { id: versionId, workflowId, versionNumber: 1, publishedAt: timestamp, definition: { nodes: [], edges: [] } }],
  ['/api/node-types', []],
  ['/api/executions', { items: [{ id: executionId, workflowId, workflowVersionId: versionId, status: 'SUCCESS', queuedAt: timestamp }], nextCursor: null }],
]);

const frontend = fileURLToPath(new URL('../', import.meta.url));
const vite = await createServer({
  root: frontend,
  define: { 'import.meta.env.VITE_API_URL': 'window.location.origin', 'import.meta.env.VITE_GOOGLE_CLIENT_ID': '""' },
  server: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'responsive-layout-fixtures',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0];
        if (!pathname?.startsWith('/api/')) return next();
        res.writeHead(fixtures.has(pathname) ? 200 : 404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: fixtures.get(pathname) ?? null }));
      });
    },
  }],
});

async function waitFor(read, description) {
  for (let i = 0; i < 100; i += 1) {
    const result = await read();
    if (result) return result;
    await delay(200);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

let browser;
let socket;
let profile;
try {
  await vite.listen();
  const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
  const tempRoot = await realpath(tmpdir());
  profile = await mkdtemp(join(tempRoot, 'flowpilot-layout-'));
  browser = spawn(process.env.CHROME_BIN || (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : 'google-chrome'), [
    '--headless=new', '--disable-background-networking', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, '--no-first-run', 'about:blank',
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  browser.stderr.on('data', (chunk) => { stderr += chunk; });
  const port = await Promise.race([
    waitFor(() => stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1], 'Chrome DevTools'),
    once(browser, 'exit').then(() => { throw new Error(`Chrome exited: ${stderr}`); }),
  ]);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  const requests = new Map();
  let nextId = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const request = requests.get(message.id);
    if (!request) return;
    requests.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    requests.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(result.description ?? exceptionDetails.text);
    return result.value;
  };

  const failures = [];
  async function measure(name, controls) {
    for (const width of [360, 768, 1280]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await evaluate('document.fonts.ready.then(() => true)');
      await delay(250);
      const result = await evaluate(`(() => {
        const width = document.documentElement.clientWidth;
        const content = document.documentElement.scrollWidth;
        const controls = Array.from(document.querySelectorAll(${JSON.stringify(controls)})).map(e => e.getBoundingClientRect());
        const outside = Array.from(document.querySelectorAll('body *')).filter(e => e.getBoundingClientRect().right > width + 1 && e.getBoundingClientRect().width > 0).slice(0, 10).map(e => String(e.className).slice(0, 120));
        return { width, content, outside, controlsFit: controls.length > 0 && controls.every(r => r.width && r.left >= 0 && r.right <= width + 1) };
      })()`);
      console.log(`${name} ${width}px: ${result.content}/${result.width}px, controls fit: ${result.controlsFit}`);
      if (result.content > result.width || !result.controlsFit) failures.push({ name, viewport: width, ...result });
    }
  }

  await send('Page.navigate', { url: origin });
  await waitFor(() => evaluate(`[...document.querySelectorAll('header button')].some(e => e.textContent.trim() === 'Đăng nhập')`), 'login button');
  await evaluate(`[...document.querySelectorAll('header button')].find(e => e.textContent.trim() === 'Đăng nhập').click()`);
  await waitFor(() => evaluate('Boolean(document.querySelector("#login-email"))'), 'login form');
  await measure('login', 'form button[type="submit"]');

  await send('Page.navigate', { url: origin + versionRoute });
  await waitFor(() => evaluate(`Boolean(document.querySelector('button[aria-label^="Lượt chạy ${executionId}"]'))`), 'execution history');
  await measure('execution history', 'section[aria-labelledby="execution-history-heading"] button');
  assert.deepEqual(failures, [], 'Responsive page or controls overflow horizontally');
} finally {
  socket?.close();
  if (browser?.pid && browser.exitCode === null) {
    const exited = once(browser, 'exit');
    browser.kill();
    await exited;
  }
  await vite.close();
  if (profile) {
    const resolved = await realpath(profile);
    if (dirname(resolved) === await realpath(tmpdir()) && basename(resolved).startsWith('flowpilot-layout-')) {
      await rm(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  }
}
