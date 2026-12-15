// SCREENSHOT TOOL: opens a page in headless Chrome and saves a PNG.
// No package needed: Node 22 has fetch and WebSocket built in, and Chrome speaks the
// "DevTools protocol" (the same one the browser's own inspector uses).
//
// Usage:
//   node tools/screenshot.mjs <url> <out.png> [width] [height] [--full] [--mobile] [--reduced-motion] [--wait=ms]
// Examples:
//   node tools/screenshot.mjs http://localhost:4321/ shots/desktop.png 1440 900
//   node tools/screenshot.mjs http://localhost:4321/ shots/phone.png 390 844 --mobile --full

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// BLOCK A — Read the command line.
const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const [url, out, w = "1440", h = "900"] = args.filter((a) => !a.startsWith("--"));
const waitFlag = [...flags].find((f) => f.startsWith("--wait="));
const extraWait = waitFlag ? Number(waitFlag.split("=")[1]) : 600;
if (!url || !out) {
  console.error("Usage: node tools/screenshot.mjs <url> <out.png> [width] [height] [--full] [--mobile] [--reduced-motion] [--wait=ms]");
  process.exit(1);
}

// BLOCK B — Start Chrome without a window, with a throwaway profile (never the user's own).
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "shot-profile-"));
const chrome = spawn(CHROME, [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// BLOCK C — Wait until Chrome answers, then find the open tab's control address.
async function pageSocketUrl() {
  for (let i = 0; i < 50; i++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = tabs.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not ready yet */ }
    await sleep(200);
  }
  throw new Error("Chrome did not start.");
}

// BLOCK D — A tiny client: send a command, wait for its answer; or wait for an event.
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      data.error ? reject(new Error(data.error.message)) : resolve(data.result);
    } else if (data.method && listeners.has(data.method)) {
      listeners.get(data.method)(data.params);
      listeners.delete(data.method);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const once = (method) => new Promise((resolve) => listeners.set(method, resolve));
  return new Promise((resolve) => { ws.onopen = () => resolve({ send, once, close: () => ws.close() }); });
}

// BLOCK E — Set the screen size, load the page, wait for fonts, take the picture.
try {
  const cdp = await connect(await pageSocketUrl());
  const width = Number(w);
  const height = Number(h);
  const mobile = flags.has("--mobile");
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  if (flags.has("--reduced-motion")) {
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  }
  const loaded = cdp.once("Page.loadEventFired");
  await cdp.send("Page.navigate", { url });
  await loaded;
  await cdp.send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => true)", awaitPromise: true });
  await sleep(extraWait);

  let clip;
  if (flags.has("--full")) {
    const { cssContentSize } = await cdp.send("Page.getLayoutMetrics");
    clip = { x: 0, y: 0, width, height: Math.ceil(cssContentSize.height), scale: 1 };
  }
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: Boolean(clip), ...(clip ? { clip } : {}) });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(data, "base64"));
  console.log(`Saved ${out} (${width}x${clip ? clip.height : height})`);
  cdp.close();
} finally {
  // BLOCK F — Always close Chrome and delete the throwaway profile.
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
