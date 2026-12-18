# iopea — offline notebook

[Open IOPEA](https://stately-salmiakki-acb898.netlify.app)

An iPhone-first React PWA for notes, diary, dream journal, tasks, books, albums, daily habits and calendar files. All notes and settings are stored in the existing `commonplace-local-v1` IndexedDB database. No account, notes server, AI model, telemetry, or cloud synchronization is used by this build. The earlier hosted application files in this checkout are not part of the Vite build.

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

Memories opens a local graph. Solid edges come from lists (except Inbox) and explicit @tags. Dashed edges suggest recurring words, activities with related English or German vocabulary, and possible people, places or projects based on nearby words. These clues can be ambiguous. No embeddings or network requests are used. Select a topic and choose Focus to find matches across pages. Select a note to see its neighbors, open it or visit its calendar dates. Drag a network node to reposition it and gently pull its neighbors along. Reset view clears these temporary adjustments. Drag the background or use arrow keys to pan, pinch or use the zoom buttons, and press Escape within the graph to reset the camera.

The timeline groups original writing dates by day, Monday-based week, month or year. Unknown writing dates appear last and stay outside date ranges. Search and filters run across the eligible notebook. Layout is bounded to 12–60 entries per page and prioritizes four topics per entry plus the focused or searched topic. Ring size reflects occurrences on that page. Analysis uses a weak cache keyed by immutable entry objects. Only live records in the current notebook are candidates. Archived means completed in the primary list or hidden as a habit. For an item that is also deleted, enable both filters.

Calendar combines creation, journal, planned, carried and completion dates. Switch the Show menu for individual date types, including reading and import dates. New notes and diary entries from the calendar use the selected journal date and keep the real creation time. The links to Memories filter by writing date, so scheduled or backdated records may differ. The calendar retains its selected date and week or month view while the app stays open.

Home keeps quick text drafts on this device. Scroll down or use the arrow to contract the full writing page into a compact composer. Scroll back or use Expand to return. Automatic settling is interruptible and respects reduced motion. The compact preview opens the full editor. See [DESIGN.md](DESIGN.md) for ongoing UI guidance.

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
