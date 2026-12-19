# iopea — offline notebook

[Open IOPEA](https://stately-salmiakki-acb898.netlify.app)

An iPhone-first React PWA for notes, diary, dream journal, tasks, books, albums, daily habits and calendar files. All notes and settings are stored in the existing `commonplace-local-v1` IndexedDB database. The app needs no account, notes server, telemetry or cloud sync. Optional passage ranking uses an already available browser model only when requested. The earlier hosted application files in this checkout are not part of the Vite build.

## Install and update

Deploy the contents of `dist-local/` to the existing HTTPS site. `index.html` must be at the deployment root. On iPhone, open the site in Safari, Share → Add to Home Screen, then open that installed app. In Settings, wait for **Ready offline**; this verifies every app and English/German OCR file. Initial installation requires internet.

Installed navigation and assets are served from that release's cache. Unknown or external requests controlled by the worker return a local error instead of going online. Normal writing, search, local imports/exports and scanning require no connection. The browser can still perform its own service-worker lifecycle/update checks; this is not a device-wide network firewall. Email or cloud sharing uses the service explicitly chosen by the user.

Settings → **Check for updates** explicitly checks and downloads an update. **Apply update & reopen** activates it. It refuses to interrupt an unsaved draft. Failed installation does not replace the working release. If the current release has missing offline files, Check for updates also attempts a repair. A waiting worker may also activate when all old app windows close, according to browser lifecycle rules. Development previews do not install a service worker.

Keep the same site address to keep the same storage. Export a backup before updating; never clear website/app data to force an update. Browser storage can be removed by the user or system. Automatic recovery copies are in the same storage and are not a replacement for a separate file. “On My iPhone” saves a local backup; iCloud or email is optional. Devices transfer data using backups rather than automatic sync.

## Writing and collections

Ordinary note paragraphs render as plain text; a paragraph starting with `# ` renders as a heading. Blank paragraphs retain their spacing. Albums always show the artist and title as their heading. Cards place icons and menus in a header, dates and metadata below it, and text across the full width. The editor autosaves and places the caret at the end only when first opened.

Albums include a collapsible 2D mood/energy map with selectable dots, an album legend and overlapping-dot cycling, plus the 0–10 rating overview. Optional mood and energy scores are edited in album details. Books support Read, My inventory and Want to get. Lists can have custom layouts, colors, order and links. Tasks have date groups. University (General, ADL, SL, CI, NE, SE) and Work folders initialize once; custom lists can be added, assigned to folders or removed with their notes moved to Inbox. “Most entries first” sorts once, after which manual dragging still works. Search returns matching entries and shortcuts to matching lists. Long press opens selection and moving; selected notes can be moved together into an existing or newly created list. Calendar is accessible in the top-right corner; Kanban and AI are removed.

A rightward swipe in noninteractive main-content space goes to the prior page. It excludes note cards (which retain their own swipe actions), inputs, controls, selection and horizontal scrollers. A visible back button provides the same navigation. Physical iPhone gestures and keyboard behavior still require device testing.

Daily habits start with Sport, Read, Meditate, Say something nice, Creatine, Duo and Chess. Existing habits remain. Customize habits supports add, rename, hide, soft-delete and restore. Hidden/deleted habits retain completionDates and appear in the archive for dates completed. Initialization runs only once and its marker is backed up, so removed defaults do not reappear on transfer.

The Daily page combines habits with a separate amber agenda, with Habits / Agenda / Both views. Unfinished dated tasks appear on the current day without rewriting their original planned date. Completion records its day; reopening resumes carry-forward. Undated agenda tasks remain accessible. Calendar opens on a daily overview. Deleted notes are opt-in. Unknown creation dates are never inferred from import times.

Settings shows the browser storage estimate and a note-data estimate. Nested Advanced data controls supports recoverable deletion or explicitly confirmed permanent deletion of notes and recovery copies. Lists and settings remain.

The note menu, long-press actions and editor’s List & dates panel include **Split into notes**. Choose sentence, line, paragraph or bullet boundaries, review/edit/select pieces and pick one destination for all. The original remains by default; optional soft-deletion keeps it recoverable. Splitting is transactional and version-checked, preserving original creation dates (including unknown dates), metadata and provenance.

## Memories and calendar

Memories opens a local graph. Solid edges come from lists (except Inbox) and explicit @tags. Dashed edges suggest recurring words, activities with related English or German vocabulary, and possible people, places or projects based on nearby words. These clues can be ambiguous. No embeddings or network requests are used. Select a topic and choose Focus to see all matches. Switch to Rotate or hold Shift while dragging the background to turn the 3D view. Browse all nodes provides keyboard access to the complete set. Select a note to see its neighbors, open it or visit its calendar dates. Drag a network node to reposition it and gently pull its neighbors along. Reset view clears these temporary adjustments. Drag the background or use arrow keys to pan, pinch or use the zoom buttons, and press Escape within the graph to reset the camera.

The timeline groups original writing dates by day, Monday-based week, month or year. Unknown writing dates appear last and stay outside date ranges. Search and filters run across the eligible notebook. One canvas projects the entire graph with a perspective camera. Small graphs use force relaxation. Larger graphs group entries by preferred topic, pack clusters on a spiral and place shared hubs near their members. Overview, Balanced and Detailed keep one, four or ten connections per entry plus a focused or searched topic. Zoomed-out views sample edges and hide overlapping labels. Selection reveals direct links. Ring sizes grow with recurrence up to a readability cap. Analysis uses a weak cache keyed by immutable entry objects. Only live records in the current notebook are candidates. Archived means completed in the primary list or hidden as a habit. For an item that is also deleted, enable both filters.

Calendar combines creation, journal, planned, carried and completion dates. Switch the Show menu for individual date types, including reading and import dates. New notes and diary entries from the calendar use the selected journal date and keep the real creation time. The links to Memories filter by writing date, so scheduled or backdated records may differ. The calendar retains its selected date and week or month view while the app stays open.

Home keeps quick text drafts on this device. Scroll down or use the arrow to contract the full writing page into a compact composer. Scroll back or use Expand to return. Automatic settling is interruptible and respects reduced motion. The compact preview opens the full editor. See [DESIGN.md](DESIGN.md) for ongoing UI guidance.

## Words, search and appearance

Memories → Words counts original writing once per matching entry. Filters apply to both rankings. Most used shows raw counts. Distinctive compares the observed count to the expected count for the same total length in English or German. Rates come from the [wordfreq 3.1.1](https://github.com/rspeer/wordfreq) top 50,000 entries per language, with [attribution and license](public/frequencies/credits.txt). The reference data is included in the offline release. Words with no reference value, fewer than three occurrences or no positive excess are omitted from this second ranking. Ranking uses the positive root of Poisson deviance. The displayed multiplier is observed divided by expected, independent of the ranking score. Very short or multilingual notebooks can produce extreme ratios.

Use the magnifying glass or Cmd/Ctrl K to search. Ask my notes extracts exact passages from active notes. Ranking with AI only runs on request when the [browser Prompt API](https://developer.chrome.com/docs/ai/prompt-api) reports an available local model. Only validated passage numbers are accepted. The app displays original text and links to the notes. It does not install a model or call an external inference endpoint. No ready model is required for offline keyword retrieval.

Netlify can serve a [Transformers.js runtime](https://huggingface.co/docs/transformers.js/en/guides/webgpu) and separately hosted weights. WebGPU availability and memory limits vary, and CPU inference via WebAssembly can be slow. A [quantized SmolLM2 360M file](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct/blob/028493fd3c93bfb0536d0b07a124d8e302e187dd/onnx/model_q4.onnx) alone is 417 MB, roughly 167 seconds on a 20 Mbps connection before overhead. Inference also needs working memory for activations and context. This project's service worker preloads the entire app release. A future model download would need separate opt-in storage, capability checks and a recovery path for interrupted downloads. A remote model would require explicit consent to send selected text. Neither is included here.

Settings → Appearance → Design template → Clean 3.8 enables the optional light style. Custom uses five colors. The previous colorway remains saved for other templates. List columns support Auto or a fixed 2, 3 or 4. These preferences use the existing settings record and backup format.

## Metadata and imports

New notes get creation and edit timestamps; existing creation timestamps are immutable on save. Edits update only the edit timestamp. Unknown old timestamps remain null; original date labels and entry dates remain separate. Backup restore preserves these values rather than substituting the import time. Text imports retain any date labels and use an import timestamp without inventing creation/edit times.

Bulk import accepts mixed text, Markdown, JSON and ZIP backups, plus book libraries with a `books` array. Book conversion maps authors, reading dates, status and ownership, preserves complete source records and leaves unknown note timestamps unknown. Original wording, dates, decimal ratings, custom list links, settings, habit history, deleted state and additional fields are preserved. JSON takes priority over readable duplicate copies in a ZIP. Identical backup entries are skipped; changed versions and conflicting lists are copied separately. Imports are transactional and keep a recovery snapshot first.

Limits: 2,000 entries per import, ZIP 100 MB compressed, data documents 24 MB combined and 12 MB each. Version 1/2 backups supported; newer formats are rejected without changes. Empty full backups can restore settings. App-only ZIPs contain no notes and are rejected as data imports. Complete JSON backups are the restoration format; Markdown is for reading.

Scan a diary uses bundled Tesseract OCR. Photos stay local. Review the recognized text before continuing to the autosaving editor. Printed text works better than handwriting. Email backup generation is local; sending is an optional user action in their mail application.

## Develop and verify

```
npm ci
npm run dev
npm run check
npm run build
node --experimental-strip-types --test tests/*.test.*
npm run start
```

Production output: `dist-local/`. Active entry points: `index.html`, `local-main.tsx`, `app/page.tsx`. Offline lifecycle: `lib/offline.ts`, `scripts/build-offline.mjs`. Storage: `lib/local-store.ts`.

The database stays at the same name and upgrades from schema 1 to 2 in place, adding a recovery metadata index so normal reads do not deserialize every full snapshot. Quick capture keeps its typing state isolated; memoized cards do not rerender on capture keystrokes. The browser check used 250 synthetic notes and observed zero card rerenders while typing.

Tests cover old-schema migration, agenda rollover, custom folders, atomic multi-move, 250-note storage stress, bounded recovery, deep deletion confirmation, offline cache completeness, no-network page/script/OCR serving, failed installation, explicit activation, transactional writes, creation-date immutability, old unknown dates, export/ZIP/import into empty storage, habits and history, navigation guard logic, conflict-safe autosave, search and calendar imports. Browser QA uses synthetic notes in isolated local origins. Reopening, saving, reloading and actual OCR recognition were verified with the app server stopped. No personal files were read. Physical iPhone installation and gestures remain unverified.
