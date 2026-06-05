import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { FILE_EXT, AUTOSAVE_NAME, SETTINGS_NAME } from "../types/spreadsheet";

/** Portable app_data directory located next to the executable. */
export async function appDataDir(): Promise<string> {
  return invoke<string>("app_data_dir");
}

export async function readTextFile(path: string): Promise<string> {
  return invoke<string>("read_text_file", { path });
}

export async function writeTextFile(path: string, contents: string): Promise<void> {
  await invoke("write_text_file", { path, contents });
}

export async function readBinaryFile(path: string): Promise<Uint8Array> {
  const bytes = await invoke<number[]>("read_binary_file", { path });
  return new Uint8Array(bytes);
}

export async function writeBinaryFile(path: string, bytes: Uint8Array): Promise<void> {
  await invoke("write_binary_file", { path, contents: Array.from(bytes) });
}

export async function fileExists(path: string): Promise<boolean> {
  return invoke<boolean>("file_exists", { path });
}

export async function deleteFile(path: string): Promise<void> {
  await invoke("delete_file", { path });
}

function join(dir: string, name: string): string {
  const sep = dir.includes("\\") ? "\\" : "/";
  return dir.endsWith(sep) ? `${dir}${name}` : `${dir}${sep}${name}`;
}

export async function autosavePath(): Promise<string> {
  return join(await appDataDir(), AUTOSAVE_NAME);
}

export async function settingsPath(): Promise<string> {
  return join(await appDataDir(), SETTINGS_NAME);
}

/** Native open dialog for IronCalc files. Returns chosen path or null. */
export async function pickOpenPath(): Promise<string | null> {
  const result = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Spreadsheet", extensions: [FILE_EXT] }],
  });
  return typeof result === "string" ? result : null;
}

/** Native save dialog. Returns chosen path or null. */
export async function pickSavePath(defaultName = `untitled.${FILE_EXT}`): Promise<string | null> {
  const result = await save({
    defaultPath: defaultName,
    filters: [{ name: "Spreadsheet", extensions: [FILE_EXT] }],
  });
  return result ?? null;
}

/** Open dialog for importable formats (Excel / CSV / native). */
export async function pickImportPath(): Promise<string | null> {
  const result = await open({
    multiple: false,
    directory: false,
    filters: [
      { name: "Таблицы", extensions: ["xlsx", "csv", FILE_EXT] },
      { name: "Excel", extensions: ["xlsx"] },
      { name: "CSV", extensions: ["csv"] },
      { name: "Spreadsheet", extensions: [FILE_EXT] },
    ],
  });
  return typeof result === "string" ? result : null;
}

/** Save dialog for an export format (csv or xlsx). */
export async function pickExportPath(
  ext: "csv" | "xlsx",
  defaultName: string,
): Promise<string | null> {
  const result = await save({
    defaultPath: defaultName,
    filters: [{ name: ext === "csv" ? "CSV" : "Excel", extensions: [ext] }],
  });
  return result ?? null;
}

export function fileNameFromPath(path: string | null): string {
  if (!path) return "Untitled";
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || "Untitled";
}

/** Lower-cased file extension without the dot, or "" if none. */
export function extensionOf(path: string): string {
  const name = fileNameFromPath(path);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** Replace (or add) the extension on a file name. */
export function withExtension(name: string, ext: string): string {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  return `${base}.${ext}`;
}

export function bytesEqual(a: Uint8Array | null, b: Uint8Array | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
