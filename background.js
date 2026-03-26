// Background Service Worker

// Clean up storage when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.remove([
    `volume-${tabId}`,
    `muted-${tabId}`
  ]);
});
