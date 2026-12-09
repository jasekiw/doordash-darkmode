const root = document.documentElement;
let enabled = true;

const apply = () => {
  if (root.classList.contains('dd-dark') !== enabled) root.classList.toggle('dd-dark', enabled);
};

// Some routes re-render <html> during hydration and wipe its class list.
new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class'] });
apply();

// A handful of styled-components rules hard-code light-theme colors instead of
// Prism tokens, under hashed class names that change between deploys. Find
// them in the live stylesheets and emit token-based overrides, scoped to
// html.dd-dark so they're inert when the theme is off.
const WHITE = /^(white|#fff(fff)?|rgb\(255, 255, 255\))$/i;
// Near-white neutral grays like #f7f7f7 (light-theme neutral-0).
function isLightGray(value) {
  const m = value.match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/i);
  if (!m) return false;
  const [r, g, b] = [m[1], m[2], m[3]].map(Number);
  const alpha = m[4] === undefined ? 1 : Number(m[4]);
  return Math.min(r, g, b) >= 238 && Math.max(r, g, b) - Math.min(r, g, b) <= 8 && alpha > 0.9;
}
const INK = /^(#191919|rgb\(25, 25, 25\))$/i;
// Saturated brand/status fills keep white "inverse" content on top of them.
const COLORED_FILL =
  /var\(--(usage-color-(action-primary|brand-primary|brand-dashpass|dashpass|membership-background|negative|positive|warning|highlight|deal)(-strong)?-?(default|hovered|pressed)?|comp-color-[\w-]*primary-background[\w-]*)\)/;
const WHITE_INVERSE = [
  '--usage-color-text-inverse-default: #fff',
  '--usage-color-text-inverse-hovered: #fff',
  '--usage-color-text-inverse-pressed: #fff',
  '--usage-color-icon-inverse-default: #fff',
  '--usage-color-icon-inverse-hovered: #fff',
  '--usage-color-icon-inverse-pressed: #fff',
];
const seen = new WeakSet();
const patchStyle = document.createElement('style');
patchStyle.id = 'dd-dark-patches';
let ruleCount = 0;

function overridesFor(style) {
  const decls = [];
  const masked = style.maskImage || style.webkitMaskImage;
  if (WHITE.test(style.backgroundColor)) {
    decls.push('background-color: var(--usage-color-background-default, #121214)');
  } else if (isLightGray(style.backgroundColor)) {
    decls.push('background-color: var(--base-color-neutral-0, #1b1c1f)');
  } else if (masked && INK.test(style.backgroundColor)) {
    decls.push('background-color: var(--usage-color-icon-default, #f2f2f3)');
  }
  if (COLORED_FILL.test(style.backgroundColor) || COLORED_FILL.test(style.background)) {
    decls.push(...WHITE_INVERSE);
  }
  if (INK.test(style.color)) decls.push('color: var(--usage-color-text-default, #f2f2f3)');
  return decls.join('; ');
}

function scoped(selector) {
  if (selector.includes('(')) return `html.dd-dark :is(${selector})`;
  return selector
    .split(',')
    .map((s) => `html.dd-dark ${s.trim()}`)
    .join(', ');
}

function collect(rules, out) {
  for (const rule of rules) {
    if (!rule.style) {
      if (rule.cssRules) collect(rule.cssRules, out);
      continue;
    }
    if (seen.has(rule)) continue;
    seen.add(rule);
    if (!rule.selectorText || rule.selectorText.includes('prism-theme')) continue;
    const decls = overridesFor(rule.style);
    if (decls) out.push(`${scoped(rule.selectorText)} { ${decls} }`);
  }
}

function readableSheets() {
  const sheets = [];
  for (const sheet of document.styleSheets) {
    if (sheet.ownerNode === patchStyle) continue;
    try {
      sheets.push(sheet.cssRules);
    } catch {
      // Cross-origin sheet.
    }
  }
  return sheets;
}

function patchStylesheets() {
  const sheets = readableSheets();
  const count = sheets.reduce((n, rules) => n + rules.length, 0);
  if (count === ruleCount && patchStyle.isConnected) return;
  ruleCount = count;
  const out = [];
  for (const rules of sheets) collect(rules, out);
  if (out.length) patchStyle.textContent += `${out.join('\n')}\n`;
  if (!patchStyle.isConnected) (document.head || root).append(patchStyle);
}

// Server-driven components can set light backgrounds as inline styles, which
// no stylesheet rule can see. Tag them so dark.css can override them.
function tagInlineBackgrounds() {
  for (const el of document.querySelectorAll('[style*="background"]:not([data-dd-dark-bg])')) {
    const bg = el.style.backgroundColor;
    if (WHITE.test(bg)) el.dataset.ddDarkBg = 'white';
    else if (isLightGray(bg)) el.dataset.ddDarkBg = 'gray';
  }
}

function patch() {
  patchStylesheets();
  tagInlineBackgrounds();
}

document.addEventListener('DOMContentLoaded', patch);
setInterval(patch, 1500);

chrome.storage.sync.get('enabled', (items) => {
  enabled = items.enabled !== false;
  apply();
});
chrome.storage.onChanged.addListener((changes) => {
  if (!changes.enabled) return;
  enabled = changes.enabled.newValue !== false;
  apply();
});
