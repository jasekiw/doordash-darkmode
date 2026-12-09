// Launches Chromium (Chrome for Testing) with the extension loaded and a
// remote-debugging port, detached so it outlives this script.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extDir = path.join(root, 'extension');
const profileDir = path.join(root, '.chrome-profile');
const port = process.env.CDP_PORT || '9222';

// Chromium only runs unpacked extensions with Developer mode on.
const prefsFile = path.join(profileDir, 'Default', 'Preferences');
if (!fs.existsSync(prefsFile)) {
  fs.mkdirSync(path.dirname(prefsFile), { recursive: true });
  fs.writeFileSync(prefsFile, JSON.stringify({ extensions: { ui: { developer_mode: true } } }));
}

const child = spawn(
  chromium.executablePath(),
  [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    `--disable-extensions-except=${extDir}`,
    `--load-extension=${extDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1400,1000',
    'https://www.doordash.com/',
  ],
  { detached: true, stdio: 'ignore' },
);
child.unref();
console.log(`Chromium started (pid ${child.pid}), CDP on http://localhost:${port}`);
