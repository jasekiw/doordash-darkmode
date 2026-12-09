// Dev helper that attaches to the running browser over CDP.
//   node scripts/cdp.mjs shot [name] [url]   screenshot the DoorDash tab
//   node scripts/cdp.mjs reload              reload the extension + DoorDash tab
//   node scripts/cdp.mjs eval "<js>"         evaluate JS in the DoorDash tab
//   node scripts/cdp.mjs wait-login [secs]   block until the user has signed in
//   node scripts/cdp.mjs audit               list light backgrounds the theme missed
//   node scripts/cdp.mjs click "<text>" [loose]  click the first element with that text
import { chromium } from 'playwright';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = process.env.CDP_PORT || '9222';
const [cmd, ...args] = process.argv.slice(2);

const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const context = browser.contexts()[0];

// The agent works in its own tab (target id persisted on disk) so it never
// reloads or navigates the tab the user is interacting with.
const tabFile = path.join(root, '.agent-tab');

async function targetId(page) {
  const session = await context.newCDPSession(page);
  const { targetInfo } = await session.send('Target.getTargetInfo');
  await session.detach();
  return targetInfo.targetId;
}

async function ddPage() {
  const saved = fs.existsSync(tabFile) ? fs.readFileSync(tabFile, 'utf8').trim() : null;
  for (const p of context.pages()) {
    if (saved && (await targetId(p)) === saved) return p;
  }
  const page = await context.newPage();
  fs.writeFileSync(tabFile, await targetId(page));
  await page.goto('https://www.doordash.com/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  return page;
}

// Unpacked extension IDs are the first 32 hex chars of sha256(path), mapped 0-f -> a-p.
function extensionId() {
  const hex = crypto.createHash('sha256').update(path.join(root, 'extension')).digest('hex');
  return [...hex.slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

async function reloadExtension() {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId()}/popup.html`);
  await page.evaluate(() => chrome.runtime.reload()).catch(() => {});
  await page.close().catch(() => {});
  await new Promise((r) => setTimeout(r, 1000));
}

// Runs in the page: lists visible elements with a light background plus the
// stylesheet rules that set it, to find colors the theme doesn't cover yet.
function auditLightBackgrounds() {
  const rulesFor = (el) => {
    const hits = [];
    for (const sheet of document.styleSheets) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const r of rules) {
        if (!r.selectorText || !(r.style.background || r.style.backgroundColor)) continue;
        try {
          if (el.matches(r.selectorText)) hits.push(`${r.selectorText} { ${r.style.background || r.style.backgroundColor} }`);
        } catch {}
      }
    }
    return hits.slice(-3);
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const parts = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number);
    if (!parts || (parts.length === 4 && parts[3] < 0.5)) continue;
    const [r, g, b] = parts;
    if (0.2126 * r + 0.7152 * g + 0.0722 * b < 170) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width * rect.height < 1500 || rect.bottom < 0 || rect.top > innerHeight) continue;
    out.push({
      el: `${el.tagName.toLowerCase()}.${String(el.className).split(' ').join('.')}`.slice(0, 80),
      testid: el.closest('[data-testid]')?.dataset.testid,
      bg: getComputedStyle(el).backgroundColor,
      size: `${Math.round(rect.width)}x${Math.round(rect.height)}`,
      rules: rulesFor(el),
    });
  }
  return out.slice(0, 25);
}

try {
  if (cmd === 'shot') {
    const [name = 'shot', url] = args;
    const page = await ddPage();
    if (url) await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(url ? 4000 : 500);
    fs.mkdirSync(path.join(root, 'screenshots'), { recursive: true });
    const file = path.join(root, 'screenshots', `${name}.png`);
    await page.screenshot({ path: file, fullPage: process.env.FULL === '1' });
    console.log(file, page.url());
  } else if (cmd === 'reload') {
    await reloadExtension();
    const page = await ddPage();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    console.log('reloaded', page.url());
  } else if (cmd === 'wait-login') {
    const timeout = Date.now() + Number(args[0] ?? 600) * 1000;
    for (;;) {
      const cookies = await context.cookies('https://www.doordash.com');
      const hit = cookies.find((c) => /logged_in|token|consumer/i.test(c.name));
      if (hit) {
        console.log('signed in (cookie:', hit.name + ')');
        break;
      }
      if (Date.now() > timeout) throw new Error('timed out waiting for sign-in');
      await new Promise((r) => setTimeout(r, 3000));
    }
  } else if (cmd === 'click') {
    const page = await ddPage();
    await page.getByText(args[0], { exact: args[1] !== 'loose' }).first().click({ timeout: 10000 });
    await page.waitForTimeout(2500);
    console.log('clicked', args[0], page.url());
  } else if (cmd === 'audit') {
    const page = await ddPage();
    console.log(JSON.stringify(await page.evaluate(auditLightBackgrounds), null, 2));
  } else if (cmd === 'eval') {
    const page = await ddPage();
    console.log(JSON.stringify(await page.evaluate(args[0]), null, 2));
  } else {
    console.log('usage: shot [name] [url] | reload | eval "<js>"');
  }
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  // Exit without browser.close() so the user's browser keeps running.
  process.exit();
}
