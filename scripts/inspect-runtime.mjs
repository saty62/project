// Observations for the assessment audit. This command never uses a supplied database.
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { AxeBuilder } from '@axe-core/playwright';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { createCoverageMap } from '@vitest/istanbul-lib-coverage';
import { convert } from 'ast-v8-to-istanbul';
import { Client } from 'pg';
import { chromium } from 'playwright';
import { parseAstAsync, preview } from 'vite';
import { createApp } from '../apps/api/dist/app.js';
import { disconnectDatabase } from '../apps/api/dist/shared/database.js';

const database = await new PostgreSqlContainer('postgres:17-alpine')
  .withDatabase('eventverse_audit').withPassword(randomUUID()).start();
process.env.DATABASE_URL = database.getConnectionUri();
const client = new Client({ connectionString: process.env.DATABASE_URL });

async function observeApi(baseURL) {
  const responses = [];
  async function send(scenario, method, path, payload, mediaType = 'application/json') {
    const response = await fetch(baseURL + path, {
      method,
      headers: payload ? { 'Content-Type': mediaType } : {},
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    const type = response.headers.get('content-type')?.split(';')[0];
    const json = type === 'application/json' ? await response.json() : {};
    responses.push({
      scenario, method, path, status: response.status, type,
      errorCode: json.error?.code, role: json.data?.role,
      userFields: json.data?.email ? Object.keys(json.data).sort() : undefined,
    });
    return json;
  }

  const registration = '/api/auth/register';
  const user = { email: 'audit@example.test', password: randomUUID() };
  await send('valid account', 'POST', registration, user);
  await send('duplicate', 'POST', registration, user);
  await send('malformed JSON', 'POST', registration, '{');
  await send('unsupported media type', 'POST', registration, '{}', 'text/plain');
  await send('same address in uppercase', 'POST', registration, { ...user, email: 'AUDIT@example.test' });
  await send('invalid address', 'POST', registration, { ...user, email: 'invalid' });
  await send('empty password', 'POST', registration, { email: 'empty@example.test', password: '' });
  await send('over bcrypt byte limit', 'POST', registration, {
    email: 'long@example.test', password: randomUUID().repeat(3),
  });
  await send('extra role field', 'POST', registration, {
    ...user, email: 'role@example.test', role: 'ADMIN',
  });
  const race = { ...user, email: 'race@example.test' };
  await Promise.all([1, 2].map(i => send('concurrent duplicate ' + i, 'POST', registration, race)));
  await send('registered account', 'POST', '/api/auth/login', user);
  const id = '234ddf0a-51be-427f-b7ac-22df6290f6b9';
  for (const [method, path] of [
    ['POST', '/api/events'], ['GET', '/api/events'], ['GET', '/api/events/search'],
    ['PUT', '/api/events/' + id], ['DELETE', '/api/events/' + id],
    ['POST', '/api/events/' + id + '/book'], ['POST', '/api/events/' + id + '/add-seats'],
    ['GET', '/api/bookings/me'], ['POST', '/api/bookings/' + id + '/cancel'],
  ]) {
    await send('no bearer token', method, path);
  }
  const summary = await client.query(`
    SELECT count(*) FILTER (WHERE lower(email)='audit@example.test')::int AS case_variants,
           count(*) FILTER (WHERE email='race@example.test')::int AS race_rows,
           count(*) FILTER (WHERE role='ADMIN')::int AS admins
    FROM users
  `);
  return { responses, observedRows: summary.rows[0] };
}

const site = new URL('../apps/web/coverage/site/', import.meta.url);

// Measure Chromium separately from the Node process that hosts the Playwright test.
async function summarizeCoverage(entries) {
  const report = createCoverageMap({});
  for (const entry of entries) {
    if (!entry.url.startsWith('http://127.0.0.1:')) continue;
    const asset = new URL(new URL(entry.url).pathname.slice(1), site);
    if (!asset.href.startsWith(site.href + 'assets/') || !asset.pathname.endsWith('.js')) continue;
    const sourceMap = JSON.parse(await readFile(new URL(asset.href + '.map'), 'utf8'));
    const data = await convert({
      ast: parseAstAsync(entry.source), code: entry.source, wrapperLength: 0, sourceMap,
      coverage: { ...entry, url: asset.href },
    });
    for (const [file, counts] of Object.entries(data)) {
      if (/\/src\/.*\.tsx?$/.test(file) && !file.includes('node_modules')) report.addFileCoverage(counts);
    }
  }
  if (!report.files().length) throw new Error('Could not map browser coverage to TSX');
  return {
    total: report.getCoverageSummary(),
    files: Object.fromEntries(report.files().map(file => [
      file.slice(file.lastIndexOf('/src/') + 1), report.fileCoverageFor(file).toSummary(),
    ])),
  };
}

function reviewNeeded(result) {
  return result.incomplete.map(rule => ({
    rule: rule.id, targets: rule.nodes.map(n => n.target),
  }));
}

async function observeRegistration(page, width) {
  const directory = new URL('../docs/screenshots/', import.meta.url);
  await mkdir(directory, { recursive: true });
  await page.screenshot({
    path: fileURLToPath(new URL(`register-${width}.png`, directory)), fullPage: true,
  });
  const colors = await page.locator('#email').evaluate(input => ({
    background: getComputedStyle(document.documentElement).backgroundColor,
    input: getComputedStyle(input).backgroundColor,
    border: getComputedStyle(input).borderColor,
    placeholder: getComputedStyle(input, '::placeholder').color,
    button: getComputedStyle(document.querySelector('.submit')).backgroundColor,
    buttonText: getComputedStyle(document.querySelector('.submit')).color,
  }));
  const tabOrder = [];
  for (let step = 0; step < 4; step++) {
    await page.keyboard.press('Tab');
    const target = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        label: el.id || el.getAttribute('aria-label') || el.textContent.trim(),
        outline: getComputedStyle(el).outlineStyle,
      };
    });
    tabOrder.push(target);
    if (step === 0) await page.keyboard.insertText(`${randomUUID()}@example.test`);
    if (step === 1) await page.keyboard.insertText(randomUUID());
  }
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/auth/register'), { timeout: 5000 }),
    page.keyboard.press('Enter'),
  ]);
  await page.waitForLoadState('networkidle');
  await page.getByRole('status').filter({ hasText: /account created/i }).waitFor({ timeout: 5000 });
  const scan = await new AxeBuilder({ page }).analyze();
  return {
    colors, tabOrder, status: response.status(), confirmation: await page.getByRole('status').innerText(),
    violations: scan.violations.map(v => v.id), incomplete: reviewNeeded(scan),
  };
}

async function observeWeb(api) {
  await using browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  const web = await preview({
    root: fileURLToPath(new URL('../apps/web/', import.meta.url)), configFile: false,
    build: { outDir: fileURLToPath(site) },
    preview: { host: '127.0.0.1', port: 0, proxy: { '/api': api } },
  });
  try {
    const pages = [];
    let browserCoverage;
    for (const [width, height, colorScheme] of [[1440, 900, 'light'], [390, 844, 'dark'], [320, 640, 'light']]) {
      const context = await browser.newContext({
        baseURL: web.resolvedUrls.local[0], viewport: { width, height }, colorScheme,
      });
      const page = await context.newPage();
      const paths = width === 320 ? ['/register'] : ['/', '/register', '/login', '/bookings', '/admin'];
      for (const path of paths) {
        const measure = path === '/register' && width === 1440;
        if (measure) await page.coverage.startJSCoverage();
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const metrics = await page.evaluate(() => ({
          title: document.title, textLength: document.body.innerText.trim().length,
          forms: document.forms.length, headings: document.querySelectorAll('h1').length,
          controls: document.querySelectorAll('button,input,select,textarea,a[href]').length,
          overflow: document.documentElement.scrollWidth > innerWidth,
        }));
        const axe = await new AxeBuilder({ page }).analyze();
        pages.push({
          path, width, height, colorScheme, ...metrics, axeVersion: axe.testEngine.version,
          violations: axe.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
          incomplete: reviewNeeded(axe),
          keyboard: path === '/register' ? await observeRegistration(page, width) : undefined,
        });
        if (measure) browserCoverage = await summarizeCoverage(await page.coverage.stopJSCoverage());
      }
      await context.close();
    }
    return { chromium: browser.version(), pages, browserCoverage };
  } finally {
    await web.close();
  }
}

try {
  const cli = fileURLToPath(import.meta.resolve('prisma/build/index.js'));
  await promisify(execFile)(process.execPath, [cli, 'migrate', 'deploy'], {
    cwd: new URL('../apps/api/', import.meta.url),
  });
  await client.connect();
  const version = (await client.query('SHOW server_version')).rows[0].server_version;
  const tables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;
  await using server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const api = await observeApi(origin);
  const web = await observeWeb(origin);
  console.log(JSON.stringify({ timestamp: new Date(), version, tables, ...api, ...web }, null, 2));
} finally {
  try {
    await Promise.all([client.end(), disconnectDatabase()]);
  } finally {
    await database.stop();
  }
}
