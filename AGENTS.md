# Agent notes

Chrome MV3 extension that dark-themes doordash.com. Published on the Chrome Web
Store as "Dark Mode for DoorDash" (item `fgopniimklkbmhikdmdhiikoibckelnp`);
source at github.com/jasekiw/doordash-darkmode (public, branch `master`).
See `README.md` for setup.

## Feedback loop with the live browser

- `npm run browser` launches Playwright Chromium (CDP on `:9222`, profile in
  `.chrome-profile/`, extension loaded unpacked, Developer mode pre-enabled).
  Branded Chrome ignores `--load-extension`, so don't switch to it.
- The user signs in to DoorDash in that window. Use `node scripts/cdp.mjs
  wait-login` to block until they have.
- Never reload, navigate, or close the user's tab. `scripts/cdp.mjs` works in
  its own tab (target id in `.agent-tab`) and exits without `browser.close()`.
  Follow the same pattern in any new script.
- Iterate with `node scripts/cdp.mjs reload`, then `shot <name> [url]` and read
  `screenshots/<name>.png`. `audit` lists light backgrounds the theme missed.
- The MV3 service worker isn't listed while idle, so the extension is reloaded
  by opening `chrome-extension://<id>/popup.html` and calling
  `chrome.runtime.reload()`. The unpacked id is derived from the folder path.

## How the theme works

- DoorDash uses the Prism design system: colors are CSS custom properties on
  `:where(.prism-theme)`. `dark.css` overrides them with
  `html.dd-dark .prism-theme` repeated for specificity; it flips the neutral
  scale, darkens pastel tints with `color-mix`, and restores the original
  inverse tokens inside regions that are already dark (footer, hero, store
  header, chat header).
- Hydration wipes the `<html>` class, so `content.js` re-applies `dd-dark` with
  a MutationObserver.
- `content.js` also patches hard-coded styled-components colors (white
  backgrounds, `#191919` text and icons, white text on colored fills) into
  `<style id="dd-dark-patches">`, rescanning every 1.5s.
- Order-tracking maps are Mapbox (not Google Maps). The canvas is inverted in
  CSS. `map.js` runs in the MAIN world, finds the map through the React fiber,
  and wraps `setPaintProperty`/`addLayer` so overlay lines stay black (white
  after inversion). DoorDash re-sets the route color every ~200ms, so a
  one-off repaint flickers; interception is required.
- `background.js` injects CSS and `map.js` into open DoorDash tabs on install,
  otherwise existing tabs stay light until reloaded.

## Privacy rules

- Never commit `.chrome-profile/` (DoorDash and Google sessions) or
  `screenshots/` (contains the user's name, address, and orders). Both are
  gitignored along with `.agent-tab`, `dist/`, and `*.zip`.
- Store images come from `npm run store-assets`, which renders at 1280x800 and
  replaces the address, city, and name greetings with placeholders. Check every
  new store image for personal info before committing.
- Never put the user's DoorDash credentials in the store's test instructions.

## Publishing

- Listing copy, permission justifications, and privacy answers live in
  `store/listing.md`; keep the dashboard in sync with it. Mention "DoorDash" at
  most ~4 times (keyword-spam policy) and keep the "not affiliated" disclaimer.
- To ship an update: bump `version` in `extension/manifest.json`, run
  `npm run zip`, upload `dist/dark-mode-for-doordash.zip` on the dashboard's
  Package tab, then submit.
- The dev browser is signed in to the developer dashboard, so it can be filled
  over CDP like the DoorDash tab. Save drafts but leave "Submit for review" to
  the user.
- Permissions are `storage`, `scripting`, and `*://*.doordash.com/*`. Adding
  any permission needs a new justification and slows review.
