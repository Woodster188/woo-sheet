import type { Cell } from "exceljs";
import { Model } from "@ironcalc/workbook";
import { usedBounds } from "./csvService";

/** Lazy-load ExcelJS so its ~1 MB bundle is fetched only on import/export. */
async function loadExcel() {
  return (await import("exceljs")).default;
}

/**
 * XLSX import/export for the active sheet, done entirely in the browser via
 * ExcelJS.
 *
 * Why not the Rust `ironcalc` crate: the WASM engine here is 0.5.4 and its
 * native `.ic` byte layout does not match any published crate version
 * (0.5.0 fails to decode it), so sharing bytes with Rust is not an option.
 * ExcelJS is version-independent and keeps everything on the frontend.
 *
 * Preserved: cell values and formulas. Not preserved: cell styles, number
 * formats and column widths (single sheet, like CSV but typed + formulas).
 */

const SHEET_NAME = "Sheet1";

/** Is this raw cell input a formula? */
function isFormula(input: string): boolean {
  return input.startsWith("=");
}

/** Coerce a raw numeric string to a number, else return the original string. */
function coerce(raw: string): number | string {
  if (raw === "") return raw;
  const num = Number(raw);
  return Number.isFinite(num) && raw.trim() !== "" ? num : raw;
}

/** Serialize the active sheet to an XLSX file (as bytes). */
export async function modelToXlsx(model: Model): Promise<Uint8Array> {
  const sheet = model.getSelectedSheet();
  const { maxRow, maxCol } = usedBounds(model, sheet);

  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(SHEET_NAME);

  for (let row = 1; row <= maxRow; row++) {
    for (let col = 1; col <= maxCol; col++) {
      const raw = model.getCellContent(sheet, row, col);
      if (raw === "") continue;
      const cell = ws.getCell(row, col);
      if (isFormula(raw)) {
        cell.value = {
          formula: raw.slice(1),
          result: coerce(model.getFormattedCellValue(sheet, row, col)),
        };
      } else {
        cell.value = coerce(raw);
      }
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

/** Map an ExcelJS cell to the string IronCalc's setUserInput expects. */
function cellToInput(cell: Cell): string {
  // Formula cells (incl. shared formulas): cell.formula holds the text.
  if (cell.formula) return `=${cell.formula}`;

  const value = cell.value;
  if (value === null || value === undefined) return "";
  // Objects: Date, rich text, hyperlink, error — use the formatted display text.
  if (typeof value === "object") return cell.text ?? "";
  return String(value);
}

/** Build a fresh single-sheet Model from an XLSX file (bytes). */
export async function xlsxToModel(bytes: Uint8Array): Promise<Model> {
  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  // ExcelJS wants an ArrayBuffer; hand it a fresh slice of our bytes.
  await wb.xlsx.load(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );

  const ws = wb.worksheets[0];
  const model = new Model("Workbook", "en", "UTC");
  if (!ws) return model;

  const sheet = model.getSelectedSheet();
  model.pauseEvaluation();
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const input = cellToInput(cell);
      if (input !== "") model.setUserInput(sheet, rowNumber, colNumber, input);
    });
  });
  model.resumeEvaluation();
  model.evaluate();
  return model;
}
