import { Model } from "@ironcalc/workbook";

/**
 * CSV import/export for the active sheet.
 *
 * IronCalc's WASM engine has no whole-file CSV reader/writer (only
 * clipboard paste), so we build it from the public Model API:
 *  - export: walk the used range and emit each cell's *formatted* value
 *  - import: parse rows and feed them back via setUserInput
 *
 * Limitations (inherent to CSV): single sheet, values only — formulas are
 * exported as their computed result, styles / column widths are not kept.
 */

// How far past the last seen data we keep probing before giving up, and a
// hard ceiling so a stray far-away cell can't make us scan forever.
const COLUMN_GAP = 64;
const MAX_SCAN_COLUMNS = 16384;

export interface Bounds {
  maxRow: number;
  maxCol: number;
}

/** Find the used range of a sheet using the per-column data index. */
export function usedBounds(model: Model, sheet: number): Bounds {
  let maxRow = 0;
  let maxCol = 0;
  let emptyRun = 0;
  for (let col = 1; col <= MAX_SCAN_COLUMNS && emptyRun < COLUMN_GAP; col++) {
    const rows = model.getRowsWithData(sheet, col);
    if (rows.length === 0) {
      emptyRun++;
      continue;
    }
    emptyRun = 0;
    maxCol = col;
    for (const r of rows) if (r > maxRow) maxRow = r;
  }
  return { maxRow, maxCol };
}

/** Escape a single CSV field per RFC 4180. */
function escapeField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Serialize the active sheet to CSV text. */
export function modelToCsv(model: Model): string {
  const sheet = model.getSelectedSheet();
  const { maxRow, maxCol } = usedBounds(model, sheet);
  if (maxRow === 0 || maxCol === 0) return "";

  const lines: string[] = [];
  for (let row = 1; row <= maxRow; row++) {
    const cells: string[] = [];
    for (let col = 1; col <= maxCol; col++) {
      cells.push(escapeField(model.getFormattedCellValue(sheet, row, col)));
    }
    lines.push(cells.join(","));
  }
  return lines.join("\r\n");
}

/**
 * Parse CSV text into a grid of strings. Handles quoted fields, escaped
 * quotes (""), and CR/LF/CRLF line endings inside and outside quotes.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  while (i < n) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i++;
        }
      } else {
        field += ch;
        i++;
      }
    } else if (ch === '"') {
      inQuotes = true;
      i++;
    } else if (ch === ",") {
      endField();
      i++;
    } else if (ch === "\r") {
      // swallow CRLF as a single break
      if (text[i + 1] === "\n") i++;
      endRow();
      i++;
    } else if (ch === "\n") {
      endRow();
      i++;
    } else {
      field += ch;
      i++;
    }
  }
  // flush trailing field/row unless the text ended exactly on a row break
  if (field !== "" || row.length > 0) endRow();
  return rows;
}

/** Build a fresh single-sheet Model populated from CSV text. */
export function csvToModel(text: string): Model {
  const grid = parseCsv(text);
  const model = new Model("Workbook", "en", "UTC");
  const sheet = model.getSelectedSheet();
  model.pauseEvaluation();
  for (let r = 0; r < grid.length; r++) {
    const cols = grid[r];
    for (let c = 0; c < cols.length; c++) {
      const value = cols[c];
      if (value !== "") model.setUserInput(sheet, r + 1, c + 1, value);
    }
  }
  model.resumeEvaluation();
  model.evaluate();
  return model;
}
