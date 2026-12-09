// Renders extension/icons/icon{16,32,48,128}.png from an inline SVG.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../extension/icons');
fs.mkdirSync(outDir, { recursive: true });

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#eb1700"/>
  <path d="M84 24a40 40 0 1 0 20 62A34 34 0 0 1 84 24z" fill="#121214"/>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  await page.screenshot({ path: path.join(outDir, `icon${size}.png`), omitBackground: true });
}
await browser.close();
console.log('wrote icons to', outDir);
