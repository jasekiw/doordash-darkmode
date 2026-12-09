// Generates Chrome Web Store assets into store/ from the signed-in dev browser
// (see scripts/launch.mjs). Personal details (address, city) are replaced
// before each capture.
//   store/screenshot-*.png   1280x800
//   store/promo-small.png    440x280
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'store');
const port = process.env.CDP_PORT || '9222';
const W = 1280;
const H = 800;
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const signedIn = browser.contexts()[0];

async function openTab(context) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  return page;
}

async function settle(page, ms = 6000) {
  await page.waitForTimeout(ms);
  // Dismiss announcement modals (e.g. fee-change notices).
  for (const label of ['Got it', 'Close', 'Dismiss', 'Not now']) {
    const btn = page.getByRole('button', { name: label, exact: true }).first();
    if (await btn.isVisible().catch(() => false)) await btn.click().catch(() => {});
  }
  await page.waitForTimeout(800);
}

async function sanitize(page) {
  await page.evaluate(() => {
    const address = document.querySelector('[data-testid="addressTextButton"]')?.innerText.trim();
    const swaps = [];
    if (address) swaps.push([address, '123 Main Street']);
    // Store breadcrumbs read "Home / <city> / <cuisine> / <store>".
    const breadcrumbs = [...document.querySelectorAll('[data-testid="link-label"]')].map((e) => e.textContent.trim());
    if (breadcrumbs[1]) swaps.push([breadcrumbs[1], 'Springfield']);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (const [from, to] of swaps) if (n.nodeValue.includes(from)) n.nodeValue = n.nodeValue.replaceAll(from, to);
    }
    // Greeting headings ("Welcome, Jason", "Hey there, Jason!") drop the name.
    for (const h of document.querySelectorAll('h1, h2, h3')) {
      const m = h.textContent.trim().match(/^(.{2,40}?),\s*[A-Z][\w'-]*([!.?]?)$/);
      if (m) h.textContent = m[1] + m[2];
    }
  });
}

async function capture(page, name) {
  await sanitize(page);
  const file = path.join(outDir, name);
  await page.screenshot({ path: file });
  console.log('wrote', path.relative(root, file));
  return file;
}

const page = await openTab(signedIn);
try {
  await page.goto('https://www.doordash.com/home', { waitUntil: 'domcontentloaded' });
  await settle(page);
  await capture(page, 'screenshot-1-home.png');

  const storeUrl = await page.evaluate(
    () => [...document.querySelectorAll('a[href*="/store/"]')].map((a) => a.href).find((h) => !h.includes('/search/')),
  );

  await page.goto('https://www.doordash.com/search/store/pizza', { waitUntil: 'domcontentloaded' });
  await settle(page);
  await capture(page, 'screenshot-3-search.png');

  await page.goto(storeUrl.split('?')[0], { waitUntil: 'domcontentloaded' });
  await settle(page);
  const darkStore = await capture(page, 'screenshot-2-store.png');

  await page.locator('[data-testid^="rx-item-card"][role="button"]').first().click();
  await page.waitForTimeout(2500);
  await capture(page, 'screenshot-4-item.png');

  // Same store without the extension: a fresh context has no extensions, so
  // copy the session cookies in to get the signed-in light theme.
  const plain = await browser.newContext();
  await plain.addCookies(await signedIn.cookies());
  const lightPage = await openTab(plain);
  await lightPage.goto(storeUrl.split('?')[0], { waitUntil: 'domcontentloaded' });
  await settle(lightPage);
  const lightStore = await capture(lightPage, '_light-store.png');
  await plain.close();

  const renderer = await chromium.launch();
  const canvas = await renderer.newPage({ viewport: { width: W, height: H } });
  const dataUrl = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
  await canvas.setContent(`
    <style>
      body { margin: 0; width: ${W}px; height: ${H}px; box-sizing: border-box; padding: 0 28px;
             display: flex; align-items: center; justify-content: space-between;
             background: #1b1c1f; font: 700 24px system-ui, sans-serif; color: #f2f2f3; }
      figure { margin: 0; width: 600px; text-align: center; }
      img { display: block; width: 600px; height: 375px; border-radius: 12px; box-shadow: 0 8px 32px #000a; }
      figcaption { margin-top: 20px; }
    </style>
    <figure><img src="${dataUrl(lightStore)}"><figcaption>Before</figcaption></figure>
    <figure><img src="${dataUrl(darkStore)}"><figcaption>After</figcaption></figure>`);
  await canvas.screenshot({ path: path.join(outDir, 'screenshot-0-before-after.png') });
  console.log('wrote store/screenshot-0-before-after.png');
  fs.rmSync(lightStore);

  const icon = dataUrl(path.join(root, 'extension/icons/icon128.png'));
  await canvas.setViewportSize({ width: 440, height: 280 });
  await canvas.setContent(`
    <style>
      body { margin: 0; width: 440px; height: 280px; display: flex; align-items: center; gap: 24px; padding: 0 36px;
             box-sizing: border-box; background: #121214; color: #f2f2f3; font-family: system-ui, sans-serif; }
      img { width: 104px; height: 104px; }
      h1 { margin: 0; font-size: 34px; line-height: 1.1; }
      p { margin: 10px 0 0; font-size: 16px; color: #aeb0b4; }
    </style>
    <img src="${icon}"><div><h1>Dark Mode for DoorDash</h1><p>Easy on the eyes, day or night.</p></div>`);
  await canvas.screenshot({ path: path.join(outDir, 'promo-small.png') });
  console.log('wrote store/promo-small.png');
  await renderer.close();
} finally {
  await page.close().catch(() => {});
  process.exit();
}
