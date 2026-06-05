# Spreadsheet Notepad

A lightweight desktop spreadsheet — *"Notepad for tables."* It launches fast, opens in a single window, and gets out of your way. Built on the [IronCalc](https://github.com/ironcalc/ironcalc) calculation engine and UI, wrapped in a native [Tauri](https://tauri.app/) shell.

> Not an Excel replacement — a quick scratchpad for tabular data, with real formulas, autosave, and Excel/CSV interchange.

<!-- Add a screenshot at docs/screenshot.png and uncomment:
![Spreadsheet Notepad](docs/screenshot.png)
-->

## Features

- **Real spreadsheet engine** — formulas, a formula bar with a name box, an icon toolbar, and a sheet tab, all powered by IronCalc's WebAssembly engine.
- **Native `.ic` documents** — fast binary format that preserves formulas and styles.
- **Excel & CSV import/export** — read and write `.xlsx` and `.csv` alongside the native format (see [File formats](#file-formats)).
- **Autosave & session restore** — work is continuously snapshotted; reopen the app and pick up where you left off.
- **Portable storage** — settings and autosave live in an `app_data/` folder next to the executable, so the app leaves no trace elsewhere and can run from a USB stick.
- **Light / dark / system themes.**
- **Recent files** list.
- **Keyboard-first** — the usual shortcuts work out of the box.

## Tech stack

| Layer | Technology |
| --- | --- |
| Desktop shell | [Tauri 2](https://tauri.app/) (Rust + system WebView) |
| UI | [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) |
| Build tool | [Vite 6](https://vite.dev/) |
| Spreadsheet engine & UI | [@ironcalc/workbook](https://www.npmjs.com/package/@ironcalc/workbook) (WASM) |
| XLSX interchange | [ExcelJS](https://github.com/exceljs/exceljs) |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ and npm
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- Platform dependencies for Tauri — follow the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/). On Windows this means the **Microsoft C++ Build Tools** and the **WebView2** runtime.

### Install

```bash
npm install
```

### Run in development

Launches the desktop app with hot reload:

```bash
npm run tauri dev
```

To run just the web frontend in a browser (useful for quick UI work):

```bash
npm run dev
```

### Build a release

```bash
npm run tauri build
```

The bundled executable is written to `src-tauri/target/release/`.

## File formats

The app's working document is the native **`.ic`** format (used by *New / Open / Save / Save As* and by autosave). Other formats are offered as explicit **Import** and **Export** actions so that autosave never silently downgrades your document:

| Format | Direction | Preserved | Notes |
| --- | --- | --- | --- |
| `.ic` (native) | open / save | formulas, styles | the working document; autosaved |
| `.xlsx` | import / export | values **and formulas** | single sheet; styles, number formats and column widths are not carried over |
| `.csv` | import / export | values only | single sheet; formulas are exported as their computed result |

XLSX and CSV conversion runs entirely on the frontend (ExcelJS for `.xlsx`), so it has no dependency on the engine's internal binary layout.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New | `Ctrl` + `N` |
| Open | `Ctrl` + `O` |
| Save | `Ctrl` + `S` |
| Save As | `Ctrl` + `Shift` + `S` |

## Where your data lives

Everything is stored in a portable `app_data/` directory next to the application executable:

```
app_data/
├── autosave.ic     # latest autosaved session
└── settings.json   # theme, recent files, preferences
```

## Project structure

```
.
├── src/                    # React frontend
│   ├── App.tsx             # app shell, file/import/export orchestration
│   ├── components/         # MenuBar and other UI chrome
│   ├── services/           # file I/O, autosave, settings, CSV & XLSX
│   └── types/              # shared types and constants
├── src-tauri/              # Rust backend (Tauri commands, window config)
│   ├── src/lib.rs          # file-system commands exposed to the frontend
│   └── tauri.conf.json     # app metadata and window settings
└── package.json
```

## Acknowledgements

- [IronCalc](https://github.com/ironcalc/ironcalc) — the spreadsheet engine and UI components (MIT / Apache-2.0).
- [ExcelJS](https://github.com/exceljs/exceljs) — XLSX reading and writing (MIT).

## License

No license has been chosen for this project yet. Until one is added, all rights are reserved. The bundled dependencies retain their own licenses (IronCalc: MIT/Apache-2.0, ExcelJS: MIT).
