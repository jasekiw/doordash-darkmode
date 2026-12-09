# Chrome Web Store listing

Copy/paste source for the Developer Dashboard. Upload `dist/dark-mode-for-doordash.zip`
(built with `npm run zip`).

## Store listing tab

**Name** (from manifest): Dark Mode for DoorDash

**Summary** (from manifest description, max 132 chars):
A dark theme for doordash.com. Not affiliated with or endorsed by DoorDash, Inc.

**Category:** Accessibility

**Language:** English

**Description:**

```
Dark Mode for DoorDash gives doordash.com a polished dark theme that's easy on the eyes, especially when you're ordering late at night.

Instead of crudely inverting the page, it re-colors DoorDash's own design system, so menus, buttons, dialogs, the cart, checkout, account pages, and order tracking all look like they were designed dark from the start. Food photos and brand colors stay true to life.

Features
• Dark home feed, search results, store pages, menus, and item options
• Dark cart, orders, account, and sign-in screens
• Dark order-tracking map with a bright, easy-to-see delivery route
• One-click on/off toggle from the toolbar button
• No account, no tracking, no data collection; it only changes how doordash.com looks

Dark Mode for DoorDash is an independent project and is not affiliated with, endorsed by, or sponsored by DoorDash, Inc. "DoorDash" is a trademark of DoorDash, Inc.
```

**Graphic assets:**

| Field | File |
| --- | --- |
| Store icon (128x128) | `extension/icons/icon128.png` |
| Screenshots (1280x800) | `store/screenshot-0-before-after.png`, `store/screenshot-1-home.png`, `store/screenshot-2-store.png`, `store/screenshot-3-search.png`, `store/screenshot-4-item.png` |
| Small promo tile (440x280) | `store/promo-small.png` |

Regenerate screenshots with `node scripts/store-assets.mjs` (needs the signed-in dev
browser from `npm run browser`; address and city are replaced automatically).

## Privacy practices tab

**Single purpose description:**

```
Applies a dark color theme to doordash.com pages, with a toolbar toggle to turn it on or off.
```

**Permission justifications:**

`storage`:
```
Saves the user's on/off preference for the dark theme and syncs it across their browsers.
```

`scripting`:
```
When the extension is installed or updated, re-applies the theme stylesheet (and the map route fix) to doordash.com tabs that are already open, so users don't have to reload them.
```

Host permission (`*://*.doordash.com/*`):
```
The extension's only function is restyling doordash.com, so it needs to inject its stylesheet and scripts on DoorDash pages. It runs on no other sites.
```

Main-world content script (`map.js`), if asked about code running in the page context:
```
DoorDash draws its order-tracking route on a map canvas that CSS can't recolor. A small script in the page context finds that map and sets the route line color so it stays visible in dark mode. It reads and transmits no data.
```

**Remote code:** No, I am not using remote code. (All code ships in the package.)

**Data usage:** check none of the data categories. Certify all three statements:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://github.com/jasekiw/doordash-darkmode/blob/master/PRIVACY.md
