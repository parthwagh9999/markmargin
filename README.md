# MarkMargin — Persistent Web Highlighter & Margin Notes

> Highlight passages on any webpage in pastel ink, attach margin notes, jump via scrollbar ink-ticks, and export to Markdown.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![MarkMargin Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Floating Ink Bar | 2. Persistent Page Highlight |
| :---: | :---: |
| ![1. Floating Ink Bar](docs/01-overview.png)<br>_Shadow DOM color highlighter bar appears cleanly over selected text._ | ![2. Persistent Page Highlight](docs/02-action.png)<br>_Highlights stay anchored across page reloads via DOM offsets._ |

| 3. Side Panel Margin Feed | 4. Search & Export View |
| :---: | :---: |
| ![3. Side Panel Margin Feed](docs/03-controls.png)<br>_Lists highlights across pages with color tags and Copy/Markdown export._ | ![4. Search & Export View](docs/04-result.png)<br>_Filter highlights dynamically or delete individual notes._ |

## Overview
Highlight text on any webpage in pastel ink, add margin notes, and export cleanly to Markdown. Built using `Chrome Side Panel, Content Script Page Integration, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Shadow DOM selection ink bar with 5 pastel inks + margin note support (with ink color picker)
- W3C-style text-quote anchoring across inline tags (`<a>`, `<b>`, `<i>`, `<code>`), SPA route changes, and page reloads
- Right-edge VS-Code-style Scrollbar Ink-Ticks that live-sync on resize, DOM changes, and deletions
- Chrome Side Panel library with This Page / All Pages filter, full-text search, click-to-scroll, Undo Delete, Clear Page / Clear All, and Markdown export
- 100% local & zero account

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Undo Delete`
- `Clear Page`
- `Clear All`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `storage, sidePanel, activeTab, scripting, tabs`

- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`sidePanel`**: Hosts the extension workspace inside Chrome's native Side Panel.
- **`activeTab`**: Grants temporary access to the currently active tab solely upon explicit toolbar or shortcut invocation.
- **`scripting`**: Injects local styles or reader/helper scripts into pages when requested.
- **`tabs`**: Reads/manages open browser tabs, URLs, or titles only when performing user-initiated tab actions.

- **Host access (`<all_urls>`)**: Used solely for local DOM integration without sending page data off-device.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/markmargin.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `markmargin` folder.

## Project Structure
```text
markmargin/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
content/
  highlighter.js
docs/
  preview.png
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
icons/
  icon128.png
  icon16.png
  icon48.png
sidepanel/
  sidepanel.css
  sidepanel.html
  sidepanel.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
