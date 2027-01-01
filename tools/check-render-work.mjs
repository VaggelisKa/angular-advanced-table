#!/usr/bin/env node
// Guards the speed of NatTable, NatGrid and NatList with counts instead of timings, so
// the result does not depend on how fast or busy the machine is.
//
// Each step of `apps/render-work` runs in Chrome and gets two counts:
//
//   calls         Every JavaScript function call, counted by V8.
//   browserCalls  Calls to a few browser APIs that are slow by themselves, such
//                 as the ones that force layout or compare DOM positions.
//
// Both must match tools/render-work-baseline.json, in both directions: more work
// undoes an optimization, and less is a new gain that is not protected until it
// is recorded. `calls` may move by TOLERANCE, because small changes to the
// library or to Angular shift it a little. `browserCalls` must be equal.
//
// The counts do not see style, layout and paint, or a slow loop inside one
// function, and nothing here checks that the tables render the right content.
// The unit and e2e tests do that.
//
// Usage: nx run render-work:render-work
//        node tools/check-render-work.mjs --update   (after nx build render-work)
//
// Set CHROME_PATH to use a browser other than the installed Chrome.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const TOLERANCE = { calls: 0.02, browserCalls: 0 };
const ORIGIN = 'http://render-work.local';

const toolsDir = dirname(fileURLToPath(import.meta.url));
const appDir = join(toolsDir, '../dist/apps/render-work/browser');
const baselinePath = join(toolsDir, 'render-work-baseline.json');
const update = process.argv.includes('--update');

/** Runs in the page before the app. */
function countBrowserCalls() {
  globalThis.browserCalls = 0;

  const count = (owner, name) => {
    const descriptor = Object.getOwnPropertyDescriptor(owner, name);
    const key = descriptor.get ? 'get' : 'value';

    descriptor[key] = new Proxy(descriptor[key], {
      // The library writes some numbers itself, but only next to a built-in `Intl.NumberFormat`.
      get: (target, property) => (property === 'toString' ? () => String(target) : Reflect.get(target, property)),
      apply(target, self, args) {
        globalThis.browserCalls++;

        return Reflect.apply(target, self, args);
      },
      construct(target, args) {
        globalThis.browserCalls++;

        return Reflect.construct(target, args);
      }
    });
    Object.defineProperty(owner, name, descriptor);
  };

  const layoutReads = ['clientHeight', 'clientWidth', 'scrollHeight', 'scrollLeft', 'scrollTop', 'scrollWidth'];

  for (const name of [...layoutReads, 'getBoundingClientRect']) count(Element.prototype, name);
  for (const name of ['offsetHeight', 'offsetLeft', 'offsetTop', 'offsetWidth']) count(HTMLElement.prototype, name);
  for (const name of ['Collator', 'DateTimeFormat', 'NumberFormat']) count(Intl, name);
  count(Node.prototype, 'compareDocumentPosition');
  count(globalThis, 'getComputedStyle');
}

async function openApp(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];

  await page.addInitScript(countBrowserCalls);
  page.on('pageerror', (error) => errors.push(error));
  // Angular reports errors from templates to the console.
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url());
    const path = join(appDir, pathname === '/' ? 'index.html' : pathname);

    return origin === ORIGIN && existsSync(path) ? route.fulfill({ path }) : route.abort();
  });
  await page.goto(ORIGIN);
  await page.waitForFunction(() => 'renderWork' in globalThis);

  return { page, errors };
}

/** Function calls in the app's scripts since the previous call. */
async function takeCalls(session) {
  const { result } = await session.send('Profiler.takePreciseCoverage');
  let calls = 0;

  for (const script of result) {
    if (!script.url.startsWith(ORIGIN)) continue;

    for (const { ranges } of script.functions) calls += ranges[0].count;
  }

  return calls;
}

async function measureScenario(browser, scenario) {
  const { page, errors } = await openApp(browser);
  const session = await page.context().newCDPSession(page);
  const steps = await page.evaluate((name) => globalThis.renderWork.scenarios[name], scenario);
  const work = {};

  await session.send('Profiler.enable');
  await session.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false });

  for (const step of steps) {
    await page.evaluate(([name, next]) => globalThis.renderWork.prepare(name, next), [scenario, step]);
    await takeCalls(session);
    const browserCalls = await page.evaluate(async () => {
      globalThis.browserCalls = 0;
      await globalThis.renderWork.apply();

      return globalThis.browserCalls;
    });

    work[step] = { calls: await takeCalls(session), browserCalls };
  }

  await page.close();

  if (errors.length > 0) throw new Error(`"${scenario}" failed in the page`, { cause: errors[0] });

  return work;
}

async function measure() {
  if (!existsSync(join(appDir, 'index.html'))) throw new Error(`Nothing at ${appDir} — was render-work built?`);

  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });

  try {
    const { page } = await openApp(browser);
    const scenarios = await page.evaluate(() => Object.keys(globalThis.renderWork.scenarios));
    const measured = {};

    await page.close();

    for (const scenario of scenarios) measured[scenario] = await measureScenario(browser, scenario);

    return measured;
  } finally {
    await browser.close();
  }
}

const measured = await measure();

if (update) {
  writeFileSync(baselinePath, `${JSON.stringify(measured, null, 2)}\n`);
  console.log(`Recorded ${baselinePath}`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const rows = [];

function compare(recorded, now, tolerance) {
  if (recorded === undefined || now === undefined) return 'NOT RECORDED';
  if (Math.abs(now - recorded) <= recorded * tolerance) return 'ok';

  return now > recorded ? 'MORE WORK' : 'LESS WORK';
}

for (const scenario of new Set([...Object.keys(baseline), ...Object.keys(measured)])) {
  for (const step of new Set([...Object.keys(baseline[scenario] ?? {}), ...Object.keys(measured[scenario] ?? {})])) {
    for (const [count, tolerance] of Object.entries(TOLERANCE)) {
      const recorded = baseline[scenario]?.[step]?.[count];
      const now = measured[scenario]?.[step]?.[count];

      rows.push({ scenario, step, count, recorded, now, change: now - recorded, status: compare(recorded, now, tolerance) });
    }
  }
}

console.table(rows);

if (rows.some(({ status }) => status !== 'ok')) {
  console.error(
    '\nThe work per step no longer matches tools/render-work-baseline.json.\n\n' +
      '  MORE WORK     The change makes this step slower. Fix it, or record the new\n' +
      '                numbers and give the reason in the PR body.\n' +
      '  LESS WORK     The change makes this step faster. Record the new numbers, so\n' +
      '                that a later change cannot lose the gain unnoticed.\n' +
      '  NOT RECORDED  The scenario or step was added, renamed or removed.\n\n' +
      'To record: pnpm exec nx build render-work && node tools/check-render-work.mjs --update\n'
  );
  process.exit(1);
}

console.log('\nEvery step does the recorded amount of work.\n');
