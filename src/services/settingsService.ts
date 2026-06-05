import { settingsPath, readTextFile, writeTextFile, fileExists } from "./fileService";
import { DEFAULT_SETTINGS, type Settings } from "../types/spreadsheet";

const MAX_RECENT = 10;

export async function loadSettings(): Promise<Settings> {
  try {
    const path = await settingsPath();
    if (await fileExists(path)) {
      const parsed = JSON.parse(await readTextFile(path));
      return {
        theme: parsed.theme ?? DEFAULT_SETTINGS.theme,
        recentFiles: Array.isArray(parsed.recentFiles) ? parsed.recentFiles : [],
        autosave: parsed.autosave ?? DEFAULT_SETTINGS.autosave,
      };
    }
  } catch (err) {
    console.error("Failed to load settings:", err);
  }
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: Settings): Promise<void> {
  try {
    await writeTextFile(await settingsPath(), JSON.stringify(settings, null, 2));
  } catch (err) {
    console.error("Failed to save settings:", err);
  }
}

export function addRecent(recent: string[], path: string): string[] {
  return [path, ...recent.filter((p) => p !== path)].slice(0, MAX_RECENT);
}
