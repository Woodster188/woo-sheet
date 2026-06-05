export type StatusKind = "ready" | "modified" | "saved";

/** Native IronCalc binary file extension. */
export const FILE_EXT = "ic";
export const AUTOSAVE_NAME = "autosave.ic";
export const SETTINGS_NAME = "settings.json";

export type ThemeMode = "light" | "dark" | "system";

export interface Settings {
  theme: ThemeMode;
  recentFiles: string[];
  autosave: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  recentFiles: [],
  autosave: true,
};
