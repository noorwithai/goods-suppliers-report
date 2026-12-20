# Goods Suppliers Report

A lightweight, single-page web app for the **Quality section** to record the daily check of goods received from suppliers, keep a history of saved reports, and print them as clean A4-landscape sheets.

No build step, no backend, no installation — it runs entirely in the browser and stores data locally.

## Features

- **Daily report entry** — 12-row table per page covering invoice, expiry, damage, shortage, Arabic-language labelling and other notes.
- **Supplier auto-complete** — type a supplier name or code and the matching pair is suggested and filled in automatically. New pairs are remembered.
- **Supplier management** — view and delete saved suppliers, with backup/restore to a JSON file. Starter suppliers are loaded from `supplier.json`.
- **Saved reports** — save, search, reload and delete reports. Export/import them as JSON to move between devices.
- **Print-ready output** — *Generate* / *Print* combines all saved reports into A4-landscape pages, each with its own header, page number, table and signature line.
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
| `script.js` | Application logic (pagination, suppliers, storage, report generation) |
| `supplier.json` | Starter supplier list (`code` → `name`) |
| `wao-removebg-preview.png` | Header image |

## Data & privacy

All data stays in your browser's `localStorage` (`suppliers` and `specialistsData` keys). Nothing is sent to a server. Clearing site data removes it, so export a backup regularly.

## Tech

HTML, CSS and vanilla JavaScript, with [Bootstrap 5.3](https://getbootstrap.com/) and [Bootstrap Icons](https://icons.getbootstrap.com/) loaded from a CDN (an internet connection is required on first load).

## Known issues

- `script.js` rotates the header image to `logo-removebg-preview.png`, which is not included in the repository. Add that file next to `index.html` to complete the rotation.
