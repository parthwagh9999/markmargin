const $ = (id) => document.getElementById(id);

const SWATCHES = {
  yellow: "#EAB308",
  mint: "#10B981",
  sky: "#0EA5E9",
  pink: "#EC4899",
  lavender: "#A855F7"
};

let scope = "all"; // "all" | "page"
let activeTabInfo = { id: null, pageKey: "", isWeb: false };
let undoSnapshot = null;
let pendingConfirm = null;

function toast(m) {
  const t = $("toast");
  if (!t) return;
  t.textContent = m;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1700);
}

function toPageKey(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.origin + u.pathname + u.search;
  } catch {
    return "";
  }
}

async function refreshActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const pageKey = tab?.url ? toPageKey(tab.url) : "";
    activeTabInfo = { id: tab?.id || null, pageKey, isWeb: Boolean(pageKey) };
  } catch {
    activeTabInfo = { id: null, pageKey: "", isWeb: false };
  }
}

async function scrollToHighlight(pageUrl, highlightId) {
  try {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (active?.id && toPageKey(active.url || "") === pageUrl) {
      const ok = await sendScrollWithFallback(active.id, highlightId);
      if (ok) { toast("Scrolled to highlight"); return; }
    }
    const allTabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    const match = allTabs.find((t) => toPageKey(t.url || "") === pageUrl);
    if (match?.id) {
      await chrome.tabs.update(match.id, { active: true });
      const ok = await sendScrollWithFallback(match.id, highlightId);
      toast(ok ? "Jumped to highlight" : "Switched to tab");
    } else {
      await chrome.tabs.create({ url: pageUrl });
    }
  } catch {
    toast("Could not scroll tab");
  }
}

async function sendScrollWithFallback(tabId, highlightId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "MM_SCROLL_TO", id: highlightId });
    return Boolean(res?.ok);
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ["content/highlighter.js"] });
      const res = await chrome.tabs.sendMessage(tabId, { type: "MM_SCROLL_TO", id: highlightId });
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }
}

function clonePages(mmPages) {
  return JSON.parse(JSON.stringify(mmPages || {}));
}

function setUndoSnapshot(snapshot) {
  undoSnapshot = snapshot;
  $("undoBtn").hidden = !undoSnapshot;
}

function askConfirm(msg, onConfirm) {
  pendingConfirm = onConfirm;
  $("confirmMsg").textContent = msg;
  $("confirmBar").hidden = false;
}

function closeConfirm() {
  pendingConfirm = null;
  $("confirmBar").hidden = true;
}

async function getFilteredPages() {
  const { mmPages = {} } = await chrome.storage.local.get("mmPages");
  let pages = Object.values(mmPages).filter((p) => p.highlights?.length);
  if (scope === "page") {
    pages = activeTabInfo.pageKey ? pages.filter((p) => p.url === activeTabInfo.pageKey) : [];
  }
  pages.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return { mmPages, pages };
}

async function render() {
  await refreshActiveTab();
  const { mmPages, pages } = await getFilteredPages();
  const q = $("searchInp").value.trim().toLowerCase();
  const feed = $("hlFeed");
  feed.textContent = "";

  const totalCount = pages.reduce((sum, p) => sum + p.highlights.length, 0);
  $("statsPill").textContent = `${totalCount} highlight${totalCount === 1 ? "" : "s"}`;
  $("clearPageBtn").disabled = !activeTabInfo.pageKey || !mmPages[activeTabInfo.pageKey]?.highlights?.length;
  $("clearAllBtn").disabled = !Object.values(mmPages).some((p) => p.highlights?.length);

  if (!pages.length) {
    const empty = document.createElement("div");
    empty.className = "card empty";
    empty.textContent = scope === "page"
      ? (activeTabInfo.isWeb
        ? "No highlights saved on this page yet. Select text on the page to highlight."
        : "Open an http/https page to view page-specific highlights.")
      : "Highlight any text on a webpage to see your saved ink & notes here.";
    feed.appendChild(empty);
    return;
  }

  let renderedCount = 0;
  pages.forEach((p) => {
    const matched = p.highlights.filter((h) => !q || (h.text + " " + (h.note || "") + " " + (p.title || "")).toLowerCase().includes(q));
    if (!matched.length) return;
    renderedCount += matched.length;

    const card = document.createElement("div");
    card.className = "card col";

    const hdrRow = document.createElement("div");
    hdrRow.className = "row";
    const hdr = document.createElement("a");
    hdr.href = p.url;
    hdr.target = "_blank";
    hdr.rel = "noopener noreferrer";
    hdr.style.cssText = "font-weight:700;color:var(--primary);text-decoration:none;flex:1;";
    hdr.className = "truncate";
    hdr.textContent = p.title || p.url;
    const countBadge = document.createElement("span");
    countBadge.className = "pill muted tabular";
    countBadge.textContent = String(matched.length);
    hdrRow.append(hdr, countBadge);
    card.appendChild(hdrRow);

    matched.forEach((h) => {
      const box = document.createElement("div");
      const borderCol = SWATCHES[h.color] || "var(--primary)";
      box.style.cssText = `padding:8px 10px;border-radius:10px;background:var(--bg);border-left:3px solid ${borderCol};display:flex;justify-content:space-between;gap:8px;align-items:flex-start;`;

      const body = document.createElement("div");
      body.style.cssText = "flex:1;cursor:pointer;min-width:0;";
      body.title = "Click to scroll to highlight";
      body.addEventListener("click", () => scrollToHighlight(p.url, h.id));

      const qt = document.createElement("div");
      qt.textContent = h.text;
      body.appendChild(qt);

      if (h.note) {
        const nt = document.createElement("div");
        nt.style.cssText = "margin-top:4px;font-size:11.5px;color:var(--muted);";
        nt.textContent = "Note: " + h.note;
        body.appendChild(nt);
      }

      const del = document.createElement("button");
      del.className = "btn btn-ghost";
      del.textContent = "×";
      del.title = "Remove highlight";
      del.style.padding = "1px 6px";
      del.addEventListener("click", async () => {
        const current = await chrome.storage.local.get("mmPages");
        const allPages = current.mmPages || {};
        setUndoSnapshot(clonePages(allPages));
        if (allPages[p.url]) {
          allPages[p.url].highlights = (allPages[p.url].highlights || []).filter((x) => x.id !== h.id);
          if (!allPages[p.url].highlights.length) delete allPages[p.url];
          else allPages[p.url].updatedAt = Date.now();
          await chrome.storage.local.set({ mmPages: allPages });
        }
        toast("Highlight removed");
      });

      box.append(body, del);
      card.appendChild(box);
    });
    feed.appendChild(card);
  });

  if (!renderedCount) {
    const noMatch = document.createElement("div");
    noMatch.className = "card empty";
    noMatch.textContent = "No highlights match your search.";
    feed.appendChild(noMatch);
  }
}

function buildMd(pages) {
  return pages.map((p) =>
    `## [${p.title || p.url}](${p.url})\n\n` +
    p.highlights.map((h) => `> ${h.text}` + (h.note ? `\n\n*Note:* ${h.note}` : "")).join("\n\n")
  ).join("\n\n---\n\n");
}

$("scopeAllBtn").addEventListener("click", () => {
  scope = "all";
  $("scopeAllBtn").classList.add("active");
  $("scopeThisBtn").classList.remove("active");
  render();
});

$("scopeThisBtn").addEventListener("click", () => {
  scope = "page";
  $("scopeThisBtn").classList.add("active");
  $("scopeAllBtn").classList.remove("active");
  render();
});

$("searchInp").addEventListener("input", render);

$("copyBtn").addEventListener("click", async () => {
  const { pages } = await getFilteredPages();
  if (!pages.length) { toast("Nothing to copy"); return; }
  await navigator.clipboard.writeText(buildMd(pages));
  toast("Copied Markdown!");
});

$("exportBtn").addEventListener("click", async () => {
  const { pages } = await getFilteredPages();
  if (!pages.length) { toast("Nothing to export"); return; }
  const md = buildMd(pages);
  const blobUrl = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = scope === "page" ? "markmargin-page.md" : "markmargin-highlights.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  toast("Exported Markdown!");
});

$("clearPageBtn").addEventListener("click", async () => {
  await refreshActiveTab();
  if (!activeTabInfo.pageKey) { toast("No active web page"); return; }
  askConfirm("Clear all highlights on this page?", async () => {
    const { mmPages = {} } = await chrome.storage.local.get("mmPages");
    if (!mmPages[activeTabInfo.pageKey]?.highlights?.length) return;
    setUndoSnapshot(clonePages(mmPages));
    delete mmPages[activeTabInfo.pageKey];
    await chrome.storage.local.set({ mmPages });
    toast("Page highlights cleared");
  });
});

$("clearAllBtn").addEventListener("click", () => {
  askConfirm("Clear ALL saved highlights across all pages?", async () => {
    const { mmPages = {} } = await chrome.storage.local.get("mmPages");
    setUndoSnapshot(clonePages(mmPages));
    await chrome.storage.local.set({ mmPages: {} });
    toast("All highlights cleared");
  });
});

$("confirmCancelBtn").addEventListener("click", closeConfirm);
$("confirmOkBtn").addEventListener("click", async () => {
  const fn = pendingConfirm;
  closeConfirm();
  if (fn) await fn();
});

$("undoBtn").addEventListener("click", async () => {
  if (!undoSnapshot) return;
  const restored = undoSnapshot;
  setUndoSnapshot(null);
  await chrome.storage.local.set({ mmPages: restored });
  toast("Restored deleted highlights");
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.mmPages) render();
});
chrome.tabs.onActivated.addListener(render);
chrome.tabs.onUpdated.addListener((_id, info) => {
  if (info.status === "complete" || info.url) render();
});

render();
