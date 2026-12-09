const box = document.getElementById('enabled');

chrome.storage.sync.get('enabled', ({ enabled }) => {
  box.checked = enabled !== false;
});
box.addEventListener('change', () => chrome.storage.sync.set({ enabled: box.checked }));
