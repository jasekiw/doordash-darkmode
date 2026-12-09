chrome.runtime.onInstalled.addListener(async () => {
  const { enabled } = await chrome.storage.sync.get('enabled');
  if (enabled === undefined) await chrome.storage.sync.set({ enabled: true });

  // Chrome doesn't refresh content-script CSS in already-open tabs when the
  // extension is reloaded or updated, so push the current stylesheet in.
  const tabs = await chrome.tabs.query({ url: '*://*.doordash.com/*' });
  for (const tab of tabs) {
    chrome.scripting
      .insertCSS({ target: { tabId: tab.id, allFrames: true }, files: ['dark.css'] })
      .catch(() => {});
    chrome.scripting
      .executeScript({ target: { tabId: tab.id }, files: ['map.js'], world: 'MAIN' })
      .catch(() => {});
  }
});
