// MarkMargin — Persistent Web Highlighter + Scrollbar Ink-Ticks
(() => {
  if (window.__markMarginLoaded) return;
  window.__markMarginLoaded = true;

  const COLORS = {
    yellow: "rgba(254, 240, 138, 0.72)",
    mint: "rgba(187, 247, 208, 0.72)",
    sky: "rgba(186, 230, 253, 0.72)",
    pink: "rgba(251, 207, 232, 0.72)",
    lavender: "rgba(233, 213, 255, 0.72)"
  };
  const SWATCHES = {
    yellow: "#FEF08A",
    mint: "#BBF7D0",
    sky: "#BAE6FD",
    pink: "#FBCFE8",
    lavender: "#E9D5FF"
  };

  let barHost = null;
  let ticksHost = null;
  let modalHost = null;
  let lastHref = location.href;
  let isMutatingDom = false;
  let tickTimer = null;

  const getPageKey = () => location.origin + location.pathname + location.search;

  function removeBar() {
    barHost?.remove();
    barHost = null;
  }

  function scheduleTicks() {
    clearTimeout(tickTimer);
    tickTimer = setTimeout(renderTicks, 140);
  }

  function openNoteModal({ title, value = "", color = "yellow", allowColor = true, allowDelete = false }) {
    return new Promise((resolve) => {
      modalHost?.remove();
      modalHost = document.createElement("div");
      modalHost.dataset.mmUi = "1";
      const sh = modalHost.attachShadow({ mode: "open" });
      let selectedColor = COLORS[color] ? color : "yellow";

      sh.innerHTML = `<style>
        .bg{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,0.52);backdrop-filter:blur(5px);display:grid;place-items:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;}
        .card{background:#fff;color:#0F172A;border-radius:16px;padding:16px;width:330px;max-width:92vw;box-shadow:0 20px 50px rgba(0,0,0,0.3);display:flex;flex-direction:column;gap:10px;}
        textarea{width:100%;box-sizing:border-box;border:1px solid #CBD5E1;border-radius:10px;padding:8px 10px;font:13px/1.45 inherit;resize:vertical;color:#0F172A;background:#fff;}
        textarea:focus{outline:none;border-color:#D97706;box-shadow:0 0 0 3px rgba(217,119,6,0.18);}
        .colors{display:flex;align-items:center;gap:8px;}
        .colors-lbl{font-size:11.5px;color:#64748B;font-weight:600;margin-right:2px;}
        .cdot{width:20px;height:20px;border-radius:50%;border:2px solid #CBD5E1;cursor:pointer;padding:0;transition:transform 0.12s ease;}
        .cdot.active{border-color:#0F172A;transform:scale(1.16);box-shadow:0 0 0 2px rgba(15,23,42,0.15);}
        .row{display:flex;gap:8px;justify-content:flex-end;}
        button.btn{border:none;border-radius:9999px;padding:7px 14px;font-weight:600;cursor:pointer;font-size:12px;}
        .ok{background:#D97706;color:#fff;} .no{background:#E2E8F0;color:#0F172A;} .del{background:#FEE2E2;color:#B91C1C;margin-right:auto;}
      </style>
      <div class="bg">
        <div class="card">
          <strong style="font-size:13.5px" id="ttl"></strong>
          ${allowColor ? `<div class="colors"><span class="colors-lbl">Ink:</span>${Object.entries(SWATCHES).map(([k, hex]) => `<button type="button" class="cdot${k === selectedColor ? " active" : ""}" data-c="${k}" style="background:${hex}" title="${k}"></button>`).join("")}</div>` : ""}
          <textarea id="ta" rows="3" placeholder="Write a margin note..."></textarea>
          <div class="row">${allowDelete ? '<button type="button" class="btn del" id="delBtn">Delete</button>' : ""}<button type="button" class="btn no" id="canBtn">Cancel</button><button type="button" class="btn ok" id="okBtn">Save</button></div>
        </div>
      </div>`;

      sh.getElementById("ttl").textContent = title;
      const ta = sh.getElementById("ta");
      ta.value = value;
      setTimeout(() => ta.focus(), 20);

      sh.querySelectorAll(".cdot").forEach((dot) => {
        dot.addEventListener("click", () => {
          selectedColor = dot.dataset.c;
          sh.querySelectorAll(".cdot").forEach((d) => d.classList.toggle("active", d === dot));
        });
      });

      const done = (res) => {
        modalHost?.remove();
        modalHost = null;
        resolve(res);
      };
      sh.getElementById("okBtn").addEventListener("click", () => done({ action: "save", note: ta.value.trim(), color: selectedColor }));
      sh.getElementById("canBtn").addEventListener("click", () => done(null));
      sh.getElementById("delBtn")?.addEventListener("click", () => done({ action: "delete" }));
      sh.querySelector(".bg").addEventListener("click", (ev) => {
        if (ev.target === ev.currentTarget) done(null);
      });
      document.documentElement.appendChild(modalHost);
    });
  }

  function renderTicks() {
    ticksHost?.remove();
    ticksHost = null;
    const marks = [...document.querySelectorAll("mark[data-mm-id]")];
    if (!marks.length) return;

    // Group segments of the same highlight ID so multi-node wraps create one tick per highlight
    const seen = new Set();
    const uniqueMarks = [];
    for (const m of marks) {
      const id = m.dataset.mmId;
      if (seen.has(id)) continue;
      seen.add(id);
      uniqueMarks.push(m);
    }

    ticksHost = document.createElement("div");
    ticksHost.dataset.mmUi = "1";
    const sh = ticksHost.attachShadow({ mode: "open" });
    const docH = Math.max(1, document.documentElement.scrollHeight);
    sh.innerHTML = `<style>.rail{position:fixed;top:0;right:2px;bottom:0;width:9px;z-index:2147483645;pointer-events:none;}
      .tick{position:absolute;right:0;width:8px;height:6px;border-radius:3px;cursor:pointer;pointer-events:auto;box-shadow:0 1px 2px rgba(0,0,0,0.28);transition:transform 0.12s ease;}
      .tick:hover{transform:scaleX(1.35);}</style><div class="rail" id="rail"></div>`;
    const rail = sh.getElementById("rail");
    uniqueMarks.forEach((m) => {
      const rect = m.getBoundingClientRect();
      const topPct = ((rect.top + window.scrollY) / docH) * 100;
      const tk = document.createElement("div");
      tk.className = "tick";
      tk.style.top = `${Math.min(98, Math.max(1, topPct))}%`;
      tk.style.background = m.style.backgroundColor || "#FACC15";
      tk.title = (m.textContent || "").slice(0, 60);
      tk.addEventListener("click", () => m.scrollIntoView({ behavior: "smooth", block: "center" }));
      rail.appendChild(tk);
    });
    document.documentElement.appendChild(ticksHost);
  }

  function unwrapHighlightById(id) {
    const marks = [...document.querySelectorAll(`mark[data-mm-id="${CSS.escape(id)}"]`)];
    if (!marks.length) return;
    isMutatingDom = true;
    try {
      const parents = new Set();
      marks.forEach((mark) => {
        const parent = mark.parentNode;
        if (parent) parents.add(parent);
        const frag = document.createDocumentFragment();
        while (mark.firstChild) frag.appendChild(mark.firstChild);
        mark.replaceWith(frag);
      });
      parents.forEach((p) => p.normalize());
    } finally {
      isMutatingDom = false;
    }
  }

  function clearAllDomHighlights() {
    const marks = [...document.querySelectorAll("mark[data-mm-id]")];
    if (!marks.length) return;
    isMutatingDom = true;
    try {
      const parents = new Set();
      marks.forEach((mark) => {
        if (mark.parentNode) parents.add(mark.parentNode);
        const frag = document.createDocumentFragment();
        while (mark.firstChild) frag.appendChild(mark.firstChild);
        mark.replaceWith(frag);
      });
      parents.forEach((p) => p.normalize());
    } finally {
      isMutatingDom = false;
    }
  }

  function collectTextIndex() {
    if (!document.body) return { entries: [], fullText: "" };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const el = node.parentElement;
        if (!el) return NodeFilter.FILTER_REJECT;
        if (el.closest("script,style,textarea,input,select,noscript,[data-mm-ui]")) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue.length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const entries = [];
    let fullText = "";
    let node;
    while ((node = walker.nextNode())) {
      const start = fullText.length;
      fullText += node.nodeValue;
      entries.push({ node, start, end: fullText.length });
    }
    return { entries, fullText };
  }

  function getGlobalOffset(entries, container, offset) {
    if (container.nodeType === Node.TEXT_NODE) {
      const entry = entries.find((e) => e.node === container);
      return entry ? entry.start + offset : -1;
    }
    const range = document.createRange();
    range.setStart(container, 0);
    range.setEnd(container, offset);
    for (const entry of entries) {
      if (range.comparePoint(entry.node, 0) >= 0) {
        return entry.start;
      }
    }
    return entries.length ? entries[entries.length - 1].end : 0;
  }

  function extractW3CContext(range, exactText) {
    const { entries, fullText } = collectTextIndex();
    if (!fullText) return { prefix: "", suffix: "", occurrence: 0 };
    let startIdx = getGlobalOffset(entries, range.startContainer, range.startOffset);
    const rawStr = range.toString();
    const leadingWs = rawStr.length - rawStr.trimStart().length;
    if (startIdx >= 0) {
      startIdx += leadingWs;
    } else {
      startIdx = fullText.indexOf(exactText);
    }
    if (startIdx < 0) return { prefix: "", suffix: "", occurrence: 0 };

    // Verify match at startIdx; if slight offset mismatch, find nearest occurrence
    if (fullText.slice(startIdx, startIdx + exactText.length) !== exactText) {
      const nearest = findNearestOccurrence(fullText, exactText, startIdx);
      if (nearest !== -1) startIdx = nearest;
    }

    const prefix = fullText.slice(Math.max(0, startIdx - 32), startIdx);
    const suffix = fullText.slice(startIdx + exactText.length, startIdx + exactText.length + 32);
    let occurrence = 0;
    let pos = fullText.indexOf(exactText);
    while (pos !== -1 && pos < startIdx) {
      occurrence += 1;
      pos = fullText.indexOf(exactText, pos + 1);
    }
    return { prefix, suffix, occurrence };
  }

  function findNearestOccurrence(haystack, needle, targetIdx) {
    let best = -1;
    let bestDist = Infinity;
    let pos = haystack.indexOf(needle);
    while (pos !== -1) {
      const d = Math.abs(pos - targetIdx);
      if (d < bestDist) {
        bestDist = d;
        best = pos;
      }
      pos = haystack.indexOf(needle, pos + 1);
    }
    return best;
  }

  function attachMarkHandler(mark, item) {
    mark.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const pageKey = getPageKey();
      const { mmPages = {} } = await chrome.storage.local.get("mmPages");
      const page = mmPages[pageKey];
      const latest = page?.highlights?.find((h) => h.id === item.id) || item;

      const res = await openNoteModal({
        title: "Edit Margin Note",
        value: latest.note || "",
        color: latest.color || "yellow",
        allowColor: true,
        allowDelete: true
      });
      if (!res) return;

      const freshData = await chrome.storage.local.get("mmPages");
      const pages = freshData.mmPages || {};
      const pg = pages[pageKey];
      if (!pg) return;

      if (res.action === "delete") {
        pg.highlights = (pg.highlights || []).filter((h) => h.id !== item.id);
        pg.updatedAt = Date.now();
        unwrapHighlightById(item.id);
        renderTicks();
      } else {
        const target = (pg.highlights || []).find((h) => h.id === item.id);
        if (target) {
          target.note = res.note;
          target.color = res.color || target.color;
          pg.updatedAt = Date.now();
          document.querySelectorAll(`mark[data-mm-id="${CSS.escape(item.id)}"]`).forEach((m) => {
            m.style.backgroundColor = COLORS[target.color] || COLORS.yellow;
            m.title = target.note ? `Note: ${target.note}` : "Click to edit/remove MarkMargin highlight";
          });
          renderTicks();
        }
      }
      await chrome.storage.local.set({ mmPages: pages });
    });
  }

  function wrapSlices(slices, item) {
    if (!slices.length) return false;
    isMutatingDom = true;
    try {
      for (const s of slices) {
        let targetNode = s.node;
        let endOff = s.endOffset;
        if (s.startOffset > 0) {
          targetNode = targetNode.splitText(s.startOffset);
          endOff -= s.startOffset;
        }
        if (endOff < targetNode.nodeValue.length) {
          targetNode.splitText(endOff);
        }
        const mark = document.createElement("mark");
        mark.dataset.mmId = item.id;
        mark.style.backgroundColor = COLORS[item.color] || COLORS.yellow;
        mark.style.borderRadius = "3px";
        mark.style.padding = "0 2px";
        mark.style.cursor = "pointer";
        mark.title = item.note ? `Note: ${item.note}` : "Click to edit/remove MarkMargin highlight";
        attachMarkHandler(mark, item);
        targetNode.parentNode.insertBefore(mark, targetNode);
        mark.appendChild(targetNode);
      }
      return true;
    } catch {
      return false;
    } finally {
      isMutatingDom = false;
    }
  }

  function wrapRangeDirectly(range, item) {
    if (!range || range.collapsed || !document.body) return false;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const el = node.parentElement;
        if (!el || el.closest("script,style,textarea,input,select,noscript,mark[data-mm-id],[data-mm-ui]")) {
          return NodeFilter.FILTER_REJECT;
        }
        return range.intersectsNode(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const slices = [];
    let node;
    while ((node = walker.nextNode())) {
      const startOffset = node === range.startContainer ? range.startOffset : 0;
      const endOffset = node === range.endContainer ? range.endOffset : node.nodeValue.length;
      if (endOffset > startOffset && node.nodeValue.slice(startOffset, endOffset).length > 0) {
        slices.push({ node, startOffset, endOffset });
      }
    }
    return wrapSlices(slices, item);
  }

  function scoreCandidate(fullText, idx, exactLen, item, occIdx) {
    let score = 0;
    if (item.prefix) {
      const actualPrefix = fullText.slice(Math.max(0, idx - item.prefix.length), idx);
      if (actualPrefix === item.prefix) score += 100;
      else if (actualPrefix.endsWith(item.prefix.slice(-10))) score += 40;
    }
    if (item.suffix) {
      const actualSuffix = fullText.slice(idx + exactLen, idx + exactLen + item.suffix.length);
      if (actualSuffix === item.suffix) score += 100;
      else if (actualSuffix.startsWith(item.suffix.slice(0, 10))) score += 40;
    }
    if (typeof item.occurrence === "number" && occIdx === item.occurrence) {
      score += 20;
    }
    return score;
  }

  function wrapQuoteInDom(item) {
    if (!item?.text || !document.body) return false;
    if (document.querySelector(`mark[data-mm-id="${CSS.escape(item.id)}"]`)) return true;

    const { entries, fullText } = collectTextIndex();
    if (!fullText) return false;

    const matches = [];
    let pos = fullText.indexOf(item.text);
    let occIdx = 0;
    while (pos !== -1) {
      matches.push({ idx: pos, score: scoreCandidate(fullText, pos, item.text.length, item, occIdx) });
      occIdx += 1;
      pos = fullText.indexOf(item.text, pos + 1);
    }
    if (!matches.length) return false;

    matches.sort((a, b) => b.score - a.score);
    const matchStart = matches[0].idx;
    const matchEnd = matchStart + item.text.length;

    const slices = [];
    for (const entry of entries) {
      if (entry.end <= matchStart || entry.start >= matchEnd) continue;
      if (entry.node.parentElement?.closest("mark[data-mm-id]")) continue;
      const startOffset = Math.max(0, matchStart - entry.start);
      const endOffset = Math.min(entry.node.nodeValue.length, matchEnd - entry.start);
      if (endOffset > startOffset) {
        slices.push({ node: entry.node, startOffset, endOffset });
      }
    }
    return wrapSlices(slices, item);
  }

  async function saveHighlight(color, note = "", forcedText = "", forcedRange = null) {
    const sel = window.getSelection();
    let range = forcedRange;
    if (!range && sel && sel.rangeCount > 0) {
      range = sel.getRangeAt(0).cloneRange();
    }
    const text = (forcedText || range?.toString() || sel?.toString() || "").trim();
    if (text.length < 3) return;

    const ctx = range ? extractW3CContext(range, text) : { prefix: "", suffix: "", occurrence: 0 };
    const item = {
      id: "h_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      text,
      color: COLORS[color] ? color : "yellow",
      note,
      prefix: ctx.prefix,
      suffix: ctx.suffix,
      occurrence: ctx.occurrence,
      at: Date.now()
    };

    // Paint highlight immediately for instant UX; sync storage right after
    const wrappedDirect = range ? wrapRangeDirectly(range, item) : false;
    if (!wrappedDirect) wrapQuoteInDom(item);
    renderTicks();
    sel?.removeAllRanges();
    removeBar();

    const pageKey = getPageKey();
    const { mmPages = {} } = await chrome.storage.local.get("mmPages");
    mmPages[pageKey] = mmPages[pageKey] || { url: pageKey, title: document.title || pageKey, highlights: [] };
    mmPages[pageKey].title = document.title || mmPages[pageKey].title || pageKey;
    mmPages[pageKey].highlights.push(item);
    mmPages[pageKey].updatedAt = Date.now();
    await chrome.storage.local.set({ mmPages });
  }

  function restoreCurrentPage() {
    const pageKey = getPageKey();
    chrome.storage.local.get("mmPages", ({ mmPages = {} }) => {
      const page = mmPages[pageKey];
      if (page?.highlights?.length) {
        page.highlights.forEach(wrapQuoteInDom);
      }
      renderTicks();
    });
  }

  function syncWithStorage(mmPages) {
    const pageKey = getPageKey();
    const page = mmPages?.[pageKey];
    const highlights = page?.highlights || [];
    const byId = new Map(highlights.map((h) => [h.id, h]));

    // Remove deleted marks or update changed colors/notes
    const domIds = new Set();
    document.querySelectorAll("mark[data-mm-id]").forEach((m) => domIds.add(m.dataset.mmId));
    domIds.forEach((id) => {
      const h = byId.get(id);
      if (!h) {
        unwrapHighlightById(id);
      } else {
        document.querySelectorAll(`mark[data-mm-id="${CSS.escape(id)}"]`).forEach((m) => {
          m.style.backgroundColor = COLORS[h.color] || COLORS.yellow;
          m.title = h.note ? `Note: ${h.note}` : "Click to edit/remove MarkMargin highlight";
        });
      }
    });

    // Add newly restored highlights not yet in DOM
    highlights.forEach((h) => {
      if (!domIds.has(h.id)) wrapQuoteInDom(h);
    });
    renderTicks();
  }

  function handleUrlChange() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    removeBar();
    clearAllDomHighlights();
    ticksHost?.remove();
    ticksHost = null;
    setTimeout(restoreCurrentPage, 250);
  }

  // Track SPA navigation via pushState/replaceState/popstate + lightweight polling
  const origPush = history.pushState;
  const origReplace = history.replaceState;
  history.pushState = function (...args) {
    const res = origPush.apply(this, args);
    handleUrlChange();
    return res;
  };
  history.replaceState = function (...args) {
    const res = origReplace.apply(this, args);
    handleUrlChange();
    return res;
  };
  window.addEventListener("popstate", handleUrlChange);
  window.addEventListener("hashchange", handleUrlChange);
  setInterval(handleUrlChange, 800);

  document.addEventListener("mouseup", (e) => {
    if (e.target.closest?.("#markmargin-bar-host") || e.target.closest?.("[data-mm-ui]")) return;
    const ae = document.activeElement;
    if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) return;
    const sel = window.getSelection();
    const txt = (sel?.toString() || "").trim();
    if (txt.length < 4 || txt.length > 1500 || !sel.rangeCount) {
      removeBar();
      return;
    }
    const rangeClone = sel.getRangeAt(0).cloneRange();
    const rect = rangeClone.getBoundingClientRect();
    removeBar();
    barHost = document.createElement("div");
    barHost.id = "markmargin-bar-host";
    barHost.dataset.mmUi = "1";
    const sh = barHost.attachShadow({ mode: "open" });
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - 120, window.innerWidth - 255));
    const top = Math.max(12, rect.top - 46);
    sh.innerHTML = `<style>
      .bar{position:fixed;left:${left}px;top:${top}px;z-index:2147483647;background:#1C1917;padding:6px 10px;
        border-radius:9999px;box-shadow:0 12px 30px rgba(0,0,0,0.3);display:flex;align-items:center;gap:7px;}
      .dot{width:18px;height:18px;border-radius:50%;border:2px solid rgba(255,255,255,0.45);cursor:pointer;padding:0;transition:transform 0.12s ease;}
      .dot:hover{transform:scale(1.18);}
      .note{border:none;background:#3F3F46;color:#FFFDFB;border-radius:9999px;padding:3px 9px;font:600 11px -apple-system,sans-serif;cursor:pointer;}
      .note:hover{background:#52525B;}
    </style><div class="bar">
      <button class="dot" data-c="yellow" style="background:#FEF08A" title="Yellow"></button>
      <button class="dot" data-c="mint" style="background:#BBF7D0" title="Mint"></button>
      <button class="dot" data-c="sky" style="background:#BAE6FD" title="Sky"></button>
      <button class="dot" data-c="pink" style="background:#FBCFE8" title="Pink"></button>
      <button class="dot" data-c="lavender" style="background:#E9D5FF" title="Lavender"></button>
      <button class="note" id="noteBtn">+ Note</button>
    </div>`;
    sh.querySelectorAll(".dot").forEach((b) => {
      b.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        saveHighlight(b.dataset.c, "", txt, rangeClone);
      });
    });
    sh.getElementById("noteBtn").addEventListener("mousedown", async (ev) => {
      ev.preventDefault();
      removeBar();
      const res = await openNoteModal({ title: "Attach Margin Note", value: "", color: "yellow", allowColor: true });
      if (!res) return;
      saveHighlight(res.color || "yellow", res.note, txt, rangeClone);
    });
    document.documentElement.appendChild(barHost);
  });

  document.addEventListener("mousedown", (e) => {
    if (barHost && !e.target.closest?.("#markmargin-bar-host")) removeBar();
  });

  window.addEventListener("resize", scheduleTicks);
  if (document.body) {
    const mo = new MutationObserver((mutations) => {
      if (isMutatingDom) return;
      const relevant = mutations.some((m) => !m.target?.closest?.("[data-mm-ui]"));
      if (relevant && document.querySelector("mark[data-mm-id]")) {
        scheduleTicks();
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.mmPages) {
      syncWithStorage(changes.mmPages.newValue || {});
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "MM_PING") {
      sendResponse({ ok: true });
      return;
    }
    if (msg?.type === "MM_SCROLL_TO" && msg.id) {
      const mark = document.querySelector(`mark[data-mm-id="${CSS.escape(msg.id)}"]`);
      if (mark) {
        mark.scrollIntoView({ behavior: "smooth", block: "center" });
        const prevOutline = mark.style.outline;
        mark.style.outline = "2px solid #D97706";
        setTimeout(() => { mark.style.outline = prevOutline; }, 1400);
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false });
      }
    }
  });

  restoreCurrentPage();
})();
