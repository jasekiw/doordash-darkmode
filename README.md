# Dark Mode for DoorDash

A Manifest V3 Chrome extension that gives doordash.com a dark theme. Not
affiliated with or endorsed by DoorDash, Inc.

DoorDash's UI is built on its Prism design system, where every color is a CSS
custom property on `.prism-theme` elements. `extension/dark.css` re-declares
that palette (flipped neutrals, dark tints for pastel backgrounds, brighter
semantic text colors), so the theme follows the site's own components instead
of hashed class names. The toolbar popup toggles it on and off.

Order-tracking maps are Mapbox canvases, so `dark.css` inverts the canvas and
`extension/map.js` (run in the page's main world) repaints overlay lines like
the Dasher route black, which the inversion turns white.

## Install in your normal Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.

## Development loop

```bash
npm install
npx playwright install chromium
npm run browser          # Chromium + extension, CDP on :9222, persistent profile
```

Branded Google Chrome ignores `--load-extension`, so the dev browser is
Playwright's Chromium. Sign in once in that window; the session is kept in
`.chrome-profile/`.

`scripts/cdp.mjs` attaches to the running browser and works in its own tab, so
it never disturbs the tab you're using:

```bash
node scripts/cdp.mjs reload                         # reload extension + agent tab
node scripts/cdp.mjs shot store https://www.doordash.com/store/...  # screenshots/store.png
FULL=1 node scripts/cdp.mjs shot home               # full-page screenshot
node scripts/cdp.mjs eval "document.title"
```

## Publishing to the Chrome Web Store

```bash
npm run zip              # dist/dark-mode-for-doordash.zip
npm run store-assets     # store/*.png screenshots + promo tile (needs the dev browser)
```

Listing copy, permission justifications, and privacy answers are in
`store/listing.md`; the privacy policy is `PRIVACY.md`. Bump `version` in
`extension/manifest.json` for every upload.
