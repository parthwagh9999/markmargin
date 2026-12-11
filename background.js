chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

async function backfillHighlighter() {
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    for (const tab of tabs) {
      if (!tab.id) continue;
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content/highlighter.js"]
      }).catch(() => {});
    }
  } catch {
    // Ignore restricted tab query errors
  }
}

chrome.runtime.onInstalled.addListener(() => {
  backfillHighlighter();
});

chrome.runtime.onStartup.addListener(() => {
  backfillHighlighter();
});
