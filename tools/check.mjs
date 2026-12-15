// SITE CHECK: one command that looks at the built site like a visitor would.
// It starts the local server with the real headers (tools/serve.mjs) for a moment,
// opens every page in headless Chrome at phone and desktop sizes, and reports:
// screenshots, console errors (Content Security Policy included), broken links,
// the demos' answers, keyboard focus, and the weight of a first visit.
// Everything it starts, it stops. No package needed.
//
// Usage: npm run build && node tools/check.mjs [outDir] [--external]
//   --external  also checks links to other sites (GitHub, Netlify apps)

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { startServer } from './serve.mjs';

// BLOCK A — Settings
const args = process.argv.slice(2);
const OUT = args.find((a) => !a.startsWith('--')) ?? 'docs/shots/v1';
const CHECK_EXTERNAL = args.includes('--external');
const SITE_PORT = 4400 + Math.floor(Math.random() * 400);
const CDP_PORT = 9300 + Math.floor(Math.random() * 500);
const BASE = `http://localhost:${SITE_PORT}`;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { console: [], pages: {}, demos: {}, links: {}, weight: {} };

// BLOCK B — A small DevTools client: commands with answers, and lasting event listeners
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const handlers = new Map();
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      data.error ? reject(new Error(data.error.message)) : resolve(data.result);
    } else if (data.method) {
      for (const fn of handlers.get(data.method) ?? []) fn(data.params);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const on = (method, fn) => handlers.set(method, [...(handlers.get(method) ?? []), fn]);
  const once = (method) =>
    new Promise((resolve) => {
      const fn = (p) => {
        handlers.set(method, (handlers.get(method) ?? []).filter((f) => f !== fn));
        resolve(p);
      };
      on(method, fn);
    });
  return new Promise((resolve) => {
    ws.onopen = () => resolve({ send, on, once, close: () => ws.close() });
  });
}

async function pageSocketUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      const page = tabs.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      /* Chrome not ready yet */
    }
    await sleep(200);
  }
  throw new Error('Chrome did not start.');
}

// BLOCK C — Page helpers: size, load, evaluate, screenshot, keys
let cdp;
let currentPath = '';
const evaluate = async (expression) => {
  const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.text + ' ' + (exceptionDetails.exception?.description ?? ''));
  return result.value;
};

async function setSize({ width, height, mobile, scale }) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
}

async function load(path, { reducedMotion = false } = {}) {
  currentPath = path;
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: reducedMotion ? 'reduce' : 'no-preference' }],
  });
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url: BASE + path });
  await loaded;
  await evaluate('document.fonts.ready.then(() => true)');
  await sleep(900); // let the one entrance animation finish
}

async function shot(file, { full = false } = {}) {
  let clip;
  if (full) {
    const { cssContentSize } = await cdp.send('Page.getLayoutMetrics');
    const { cssLayoutViewport } = await cdp.send('Page.getLayoutMetrics');
    clip = { x: 0, y: 0, width: cssLayoutViewport.clientWidth, height: Math.ceil(cssContentSize.height), scale: 1 };
  }
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: Boolean(clip),
    ...(clip ? { clip } : {}),
  });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, file), Buffer.from(data, 'base64'));
}

async function pressTab(times = 1) {
  for (let i = 0; i < times; i++) {
    const key = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  }
  await sleep(150);
}

// BLOCK D — Quick page audit, run inside the page
const AUDIT = `(() => {
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
  const levels = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1]));
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim() || (el.labels && el.labels.length ? 'label' : '');
  const controls = [...document.querySelectorAll('a[href], button, input, select, summary')];
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const inText = (el) => el.tagName === 'A' && el.parentElement && el.parentElement.tagName === 'P' && el.parentElement.textContent.trim() !== el.textContent.trim();
  const small = controls.filter((el) => visible(el) && !inText(el) && el.getBoundingClientRect().height < 40)
    .map((el) => el.tagName.toLowerCase() + ': ' + (el.textContent || el.value || '').trim().slice(0, 40) + ' (' + Math.round(el.getBoundingClientRect().height) + 'px)');
  return {
    title: document.title,
    h1: levels.filter((l) => l === 1).length,
    headingSkips: levels.filter((l, i) => i > 0 && l > levels[i - 1] + 1).length,
    duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
    imagesWithoutAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
    unnamedControls: controls.filter((el) => !name(el) && el.type !== 'range').length,
    positiveTabindex: document.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])').length,
    sidewaysScroll: document.documentElement.scrollWidth > window.innerWidth,
    smallTargets: [...new Set(small)].slice(0, 12),
    links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
  };
})()`;

// BLOCK E — Start the site and Chrome
const server = startServer(SITE_PORT);
const profile = mkdtempSync(join(tmpdir(), 'check-profile-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

try {
  cdp = await connect(await pageSocketUrl());
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  cdp.on('Runtime.exceptionThrown', (p) => report.console.push({ page: currentPath, type: 'exception', text: p.exceptionDetails.text }));
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error' || p.type === 'warning') report.console.push({ page: currentPath, type: p.type, text: p.args.map((a) => a.value ?? a.description).join(' ') });
  });
  cdp.on('Log.entryAdded', (p) => {
    if (p.entry.level === 'error' || p.entry.level === 'warning') report.console.push({ page: currentPath, type: p.entry.source, text: p.entry.text });
  });

  const desktop = { width: 1440, height: 900, mobile: false, scale: 1 };
  const phone = { width: 390, height: 844, mobile: true, scale: 2 };
  const phoneFull = { width: 390, height: 844, mobile: true, scale: 1 };
  const pages = [
    ['home', '/'],
    ['duebook', '/work/duebook/'],
    ['health-check', '/work/health-check/'],
    ['not-found', '/no-such-page'],
  ];

  // BLOCK F — Screenshots and audits of every page, desktop then phone
  for (const [label, path] of pages) {
    await setSize(desktop);
    await load(path);
    await shot(`${label}-desktop.png`);
    report.pages[`${label} desktop`] = await evaluate(AUDIT);
    if (label !== 'not-found') await shot(`${label}-desktop-full.png`, { full: true });

    await setSize(phone);
    await load(path);
    await shot(`${label}-phone.png`);
    report.pages[`${label} phone`] = await evaluate(AUDIT);
    if (label !== 'not-found') {
      await setSize(phoneFull);
      await load(path);
      await shot(`${label}-phone-full.png`, { full: true });
    }
  }

  // BLOCK G — Reduced motion and keyboard focus on the home page
  await setSize(desktop);
  await load('/', { reducedMotion: true });
  await shot('home-desktop-reduced-motion.png');
  await load('/');
  await pressTab(1);
  report.pages.focusAfterOneTab = await evaluate('document.activeElement.textContent.trim()');
  await shot('focus-1-skip-link.png');
  await pressTab(6);
  report.pages.focusAfterSevenTabs = await evaluate('document.activeElement.textContent.trim()');
  await shot('focus-7.png');

  // BLOCK H — Play with the two demos and write down their answers
  report.demos = await evaluate(`(() => {
    const out = {};
    const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
    const r = document.querySelector('[data-reminder-demo]');
    const say = () => r.querySelector('[data-tag]').textContent + ' | ' + r.querySelector('[data-verdict]').textContent + (r.querySelector('[data-message]').hidden ? '' : ' | ' + r.querySelector('[data-message]').textContent.split('\\n')[0]);
    const time = r.querySelector('[name=time]');
    const last = r.querySelector('[name=last]');
    const amount = r.querySelector('[name=amount]');
    time.value = '20'; fire(time, 'input'); out['reminder 10:00'] = say();
    time.value = '38'; fire(time, 'input'); out['reminder 19:00'] = say();
    time.value = '6'; fire(time, 'input'); out['reminder 03:00'] = say();
    time.value = '29'; fire(time, 'input');
    last.value = '1'; fire(last, 'change'); out['reminder after one yesterday'] = say();
    last.value = '4'; fire(last, 'change'); out['reminder after one 4 days ago'] = say();
    last.value = 'none'; fire(last, 'change');
    amount.value = 'abc'; fire(amount, 'input'); out['reminder amount abc'] = say() + ' | ' + r.querySelector('.field-error').textContent;
    amount.value = '0'; fire(amount, 'input'); out['reminder amount 0'] = say();
    amount.value = '1,234.5'; fire(amount, 'input'); out['reminder amount 1,234.5'] = say();
    const g = document.querySelector('[data-guard-demo]');
    for (const value of ['example.com', '169.254.169.254', 'http://localhost/admin', 'https://mybank.com@evil.example', 'example.com:8080', 'http://example.com:8080', 'javascript:alert(1)', 'http://10.0.0.5', 'http://[::1]/', '']) {
      g.querySelector('[name=url]').value = value;
      g.querySelector('form').requestSubmit();
      out['guard "' + value + '"'] = g.querySelector('[data-tag]').textContent + ' | ' + g.querySelector('[data-rule]').textContent + ' | ' + g.querySelector('[data-reason]').textContent;
    }
    g.querySelector('[data-example="http://localhost/admin"]').click();
    out['guard example button'] = g.querySelector('[name=url]').value + ' -> ' + g.querySelector('[data-tag]').textContent;
    time.value = '39'; fire(time, 'input');
    document.querySelector('#work').scrollIntoView();
    return out;
  })()`);
  await sleep(300);
  await shot('demos-in-use-desktop.png');

  // BLOCK I — Weight of a first visit: what the browser fetched, then the same files compressed
  await load('/');
  const firstScreen = await evaluate(`[...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].map((e) => ({ url: e.name, bytes: e.encodedBodySize }))`);
  await evaluate(`(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } return true; })()`);
  await sleep(800);
  const wholePage = await evaluate(`[...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].map((e) => ({ url: e.name, bytes: e.encodedBodySize }))`);
  report.weight.receiptShown = await evaluate(`document.querySelector('[data-receipt-bytes]').textContent`);
  const compressed = (list) =>
    list.reduce((sum, { url, bytes }) => {
      const path = new URL(url).pathname;
      if (/\.(html|css|js|svg|txt)$|\/$/.test(path)) {
        const file = join('dist', path.endsWith('/') ? path + 'index.html' : path);
        try {
          return sum + gzipSync(readFileSync(file), { level: 9 }).length;
        } catch {
          return sum + bytes;
        }
      }
      return sum + bytes;
    }, 0);
  const kb = (n) => `${(n / 1000).toFixed(1)} kB`;
  report.weight.firstScreen = { files: firstScreen.length, raw: kb(firstScreen.reduce((s, e) => s + e.bytes, 0)), gzipped: kb(compressed(firstScreen)) };
  report.weight.wholePageScrolled = { files: wholePage.length, raw: kb(wholePage.reduce((s, e) => s + e.bytes, 0)), gzipped: kb(compressed(wholePage)) };
  report.weight.files = wholePage.map(({ url, bytes }) => `${new URL(url).pathname} ${kb(bytes)}`);
  await setSize(desktop);
  await shot('footer-receipt.png');

  // BLOCK J — Links: every internal link must answer 200; external ones only with --external
  const allLinks = [...new Set(Object.values(report.pages).flatMap((p) => p.links ?? []))];
  const internal = allLinks.filter((h) => h.startsWith('/'));
  for (const href of internal) {
    const res = await fetch(BASE + href.split('#')[0]);
    report.links[href] = res.status;
  }
  if (CHECK_EXTERNAL) {
    const external = allLinks.filter((h) => h.startsWith('https://') && !h.includes('linkedin.com'));
    for (const href of external) {
      try {
        const res = await fetch(href, { redirect: 'follow', headers: { 'User-Agent': 'portfolio-link-check' } });
        report.links[href] = res.status;
      } catch (error) {
        report.links[href] = String(error.message);
      }
    }
  }
  for (const page of Object.values(report.pages)) if (page && page.links) delete page.links;

  cdp.close();
} finally {
  // BLOCK K — Stop Chrome and the server, delete the throwaway profile, print the report
  chrome.kill();
  server.close();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
