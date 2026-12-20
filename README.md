# Goods Suppliers Report

A lightweight, single-page web app for the **Quality section** to record the daily check of goods received from suppliers, keep a history of saved reports, and print them as clean A4-landscape sheets.

No build step, no backend, no installation — it runs entirely in the browser and stores data locally.

## Features

- **Daily report entry** — 12-row table per page covering invoice, expiry, damage, shortage, Arabic-language labelling and other notes.
- **Supplier auto-complete** — type a supplier name or code and the matching pair is suggested and filled in automatically. New pairs are remembered.
- **Supplier management** — view and delete saved suppliers, with backup/restore to a JSON file. Starter suppliers are loaded from `supplier.json`.
- **Saved reports** — save, search, reload and delete reports. Export/import them as JSON to move between devices.
- **Print-ready output** — *Generate* / *Print* combines all saved reports into A4-landscape pages, each with its own header, page number, table and signature line.
- **Dark mode** — switch themes with the sun/moon toggle in the header. Your choice is remembered. Printing is always light, so printed reports look the same in either theme.
- **Living background** — a drifting aurora, a subtle engineering grid and an interactive “supply network” of nodes that reacts to your cursor. It pauses when the tab is hidden and is never printed.
- **Works on phones and tablets** — the layout adapts to small screens: stacked toolbar with large tap targets, 2 × 2 summary tiles, and wide tables that scroll sideways with the row number pinned.
- **Smart supplier lookup** — type part of a name or code to get a styled suggestion list with the match highlighted; pick with the mouse or <kbd>↑</kbd>/<kbd>↓</kbd> and <kbd>Enter</kbd>.
- **Searchable supplier list** — *Manage Suppliers* slides open with a search box that filters by name or code.
- **Safe deletes** — every delete or clear asks first in a clear confirmation dialog that names exactly what will be removed.
- **Polished interactions** — animated feedback throughout: ripple buttons, icon hints, a circular theme switch, scroll-in sections, save confirmations, a database activity bar and richer notifications. Motion is screen-only and switches off automatically when the operating system's *reduce motion* setting is on.
- **Dashboard tiles** — live counts of saved reports, suppliers, the current page and the report date.
- **Keyboard shortcuts** — <kbd>Ctrl</kbd>+<kbd>S</kbd> saves the report, <kbd>Ctrl</kbd>+<kbd>P</kbd> prints.
- **Keyboard navigation** — move between table cells with the arrow keys, Excel-style.

## Getting started

The app is static, so any web server (or just opening the file) will do.

```powershell
# Option 1: open index.html directly in your browser

# Option 2: serve the folder locally (needed for supplier.json to be loaded)
python -m http.server 8000
# then browse to http://localhost:8000
```

> Browsers block `fetch()` on `file://` pages, so the starter list in `supplier.json` is only loaded when the app is served over HTTP. Everything else works either way.

## Usage

1. Pick the **date**, enter the **quality specialist** name and the **store location**.
2. Fill in the table. Use **Page +** to continue numbering on a new page, or **Reset** to go back to page 1.
3. Press **Save** to store the report. The table is cleared, ready for the next one.
4. Press **Generate** to preview the combined report, or **Print** to open the print dialog.
5. Use **Export** / **Import** to back up saved reports, and **Backup** / **Restore** for the supplier list.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page markup |
| `styles.css` | Screen and print styles |
| `background.js` | Animated background (particle network, pointer spotlight) |
| `db.js` | Database layer (IndexedDB, one-time migration, localStorage fallback) |
| `script.js` | Application logic (pagination, suppliers, report generation) |
| `supplier.json` | Starter supplier list (`code` → `name`) |
| `wao-removebg-preview.png`, `logo-removebg-preview.png` | Header images (the banner alternates between the two every minute) |

## Database

Data is stored in a real database, **IndexedDB**, built into every modern browser. There is nothing to install or configure.

| Table | Contents |
| --- | --- |
| `suppliers` | `code` → `name` |
| `reports` | Saved daily reports (header details and all table rows) |
| `meta` | Internal flags, e.g. the one-time migration marker |

- **Automatic migration** — reports and suppliers saved by earlier versions (in `localStorage`) are copied into the database the first time the new version opens. This happens once.
- **Fast and durable** — much larger than `localStorage`, writes are ordered, and the app asks the browser to protect the data from automatic clean-up.
- **Live status** — the *Database* chip in the header shows *Saving… / Saved* and, on hover, what is stored and how much space it uses.
- **Fallback** — if a browser blocks IndexedDB (some private modes), the app transparently uses `localStorage` instead.

Data stays in *your browser on this device* and nothing is sent to a server. Clearing site data removes it, so use **Export** (reports) and **Backup** (suppliers) regularly, and to move data to another computer.

## Tech

HTML, CSS and vanilla JavaScript, with [Bootstrap 5.3](https://getbootstrap.com/) and [Bootstrap Icons](https://icons.getbootstrap.com/) loaded from a CDN (an internet connection is required on first load).

## Customising the logo

`logo-removebg-preview.png` is a placeholder emblem. To use your own, replace it with a PNG of the same name (the banner is shown at 100 px wide, so a transparent 408 × 612 image works well).
