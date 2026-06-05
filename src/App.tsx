import { useCallback, useEffect, useRef, useState } from "react";
import { IronCalc, init, Model } from "@ironcalc/workbook";
import MenuBar from "./components/MenuBar";
import { AutosaveService } from "./services/autosaveService";
import { loadSettings, saveSettings, addRecent } from "./services/settingsService";
import {
  pickOpenPath,
  pickSavePath,
  pickImportPath,
  pickExportPath,
  readTextFile,
  writeTextFile,
  readBinaryFile,
  writeBinaryFile,
  fileExists,
  autosavePath,
  fileNameFromPath,
  extensionOf,
  withExtension,
  bytesEqual,
} from "./services/fileService";
import { modelToCsv, csvToModel } from "./services/csvService";
import { modelToXlsx, xlsxToModel } from "./services/xlsxService";
import {
  DEFAULT_SETTINGS,
  type Settings,
  type StatusKind,
  type ThemeMode,
} from "./types/spreadsheet";

function newModel(): Model {
  return new Model("Workbook", "en", "UTC");
}

function statusLabel(status: StatusKind): string {
  switch (status) {
    case "modified":
      return "Изменено";
    case "saved":
      return "Сохранено";
    default:
      return "Готово";
  }
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [model, setModel] = useState<Model | null>(null);
  const [refreshId, setRefreshId] = useState(0);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusKind>("ready");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  const modelRef = useRef<Model | null>(null);
  const lastSavedRef = useRef<Uint8Array | null>(null);
  const autosaveRef = useRef<AutosaveService | null>(null);
  const filePathRef = useRef<string | null>(null);

  const getBytes = useCallback((): Uint8Array | null => {
    try {
      return modelRef.current ? modelRef.current.toBytes() : null;
    } catch {
      return null;
    }
  }, []);

  const isDirty = useCallback(
    () => !bytesEqual(getBytes(), lastSavedRef.current),
    [getBytes],
  );

  const installModel = useCallback((m: Model, baseline: Uint8Array | null) => {
    modelRef.current = m;
    setModel(m);
    setRefreshId((id) => id + 1);
    lastSavedRef.current = baseline;
    autosaveRef.current?.reset(baseline);
  }, []);

  /* ---------------- Theme ---------------- */
  const applyTheme = useCallback((mode: ThemeMode) => {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = mode === "dark" || (mode === "system" && prefersDark);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, []);

  const changeTheme = useCallback(
    (mode: ThemeMode) => {
      setSettings((s) => {
        const next = { ...s, theme: mode };
        void saveSettings(next);
        return next;
      });
      applyTheme(mode);
    },
    [applyTheme],
  );

  /* ---------------- File operations ---------------- */
  const doNew = useCallback(() => {
    const m = newModel();
    const bytes = m.toBytes();
    installModel(m, bytes);
    setFilePath(null);
    filePathRef.current = null;
    setStatus("ready");
  }, [installModel]);

  const loadFromPath = useCallback(
    async (path: string) => {
      try {
        const bytes = await readBinaryFile(path);
        const m = Model.from_bytes(bytes);
        installModel(m, bytes);
        setFilePath(path);
        filePathRef.current = path;
        setStatus("saved");
        setSettings((s) => {
          const next = { ...s, recentFiles: addRecent(s.recentFiles, path) };
          void saveSettings(next);
          return next;
        });
      } catch (err) {
        window.alert(`Не удалось открыть файл:\n${String(err)}`);
      }
    },
    [installModel],
  );

  const doOpen = useCallback(async () => {
    const path = await pickOpenPath();
    if (path) await loadFromPath(path);
  }, [loadFromPath]);

  const writeTo = useCallback((path: string): boolean => {
    const bytes = getBytes();
    if (!bytes) return false;
    void writeBinaryFile(path, bytes)
      .then(() => {
        lastSavedRef.current = bytes;
        autosaveRef.current?.reset(bytes);
        setStatus("saved");
      })
      .catch((err) => window.alert(`Не удалось сохранить:\n${String(err)}`));
    return true;
  }, [getBytes]);

  const doSaveAs = useCallback(async (): Promise<boolean> => {
    const path = await pickSavePath(fileNameFromPath(filePathRef.current));
    if (!path) return false;
    setFilePath(path);
    filePathRef.current = path;
    setSettings((s) => {
      const next = { ...s, recentFiles: addRecent(s.recentFiles, path) };
      void saveSettings(next);
      return next;
    });
    return writeTo(path);
  }, [writeTo]);

  const doSave = useCallback(async (): Promise<boolean> => {
    if (!filePathRef.current) return doSaveAs();
    return writeTo(filePathRef.current);
  }, [doSaveAs, writeTo]);

  const openRecent = useCallback(
    async (path: string) => {
      if (await fileExists(path)) await loadFromPath(path);
      else window.alert("Файл не найден.");
    },
    [loadFromPath],
  );

  /* ---------------- Import / Export (CSV, XLSX) ---------------- */
  const doImport = useCallback(async () => {
    const path = await pickImportPath();
    if (!path) return;
    const ext = extensionOf(path);
    if (ext === "ic") {
      await loadFromPath(path);
      return;
    }
    try {
      let m: Model;
      if (ext === "csv") {
        m = csvToModel(await readTextFile(path));
      } else if (ext === "xlsx") {
        m = await xlsxToModel(await readBinaryFile(path));
      } else {
        window.alert("Неподдерживаемый формат файла.");
        return;
      }
      // Imported content becomes a new, unsaved native document.
      installModel(m, null);
      setFilePath(null);
      filePathRef.current = null;
      setStatus("modified");
    } catch (err) {
      window.alert(`Не удалось импортировать файл:\n${String(err)}`);
    }
  }, [installModel, loadFromPath]);

  const doExportCsv = useCallback(async () => {
    if (!modelRef.current) return;
    const def = withExtension(fileNameFromPath(filePathRef.current), "csv");
    const path = await pickExportPath("csv", def);
    if (!path) return;
    try {
      await writeTextFile(path, modelToCsv(modelRef.current));
    } catch (err) {
      window.alert(`Не удалось экспортировать в CSV:\n${String(err)}`);
    }
  }, []);

  const doExportXlsx = useCallback(async () => {
    if (!modelRef.current) return;
    const def = withExtension(fileNameFromPath(filePathRef.current), "xlsx");
    const path = await pickExportPath("xlsx", def);
    if (!path) return;
    try {
      const bytes = await modelToXlsx(modelRef.current);
      await writeBinaryFile(path, bytes);
    } catch (err) {
      window.alert(`Не удалось экспортировать в Excel:\n${String(err)}`);
    }
  }, []);

  /* ---------------- Hotkeys (kept fresh via ref) ---------------- */
  const actionsRef = useRef({ doNew, doOpen, doSave, doSaveAs });
  actionsRef.current = { doNew, doOpen, doSave, doSaveAs };

  useEffect(() => {
    const onKeydown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      const a = actionsRef.current;
      if (key === "n") {
        e.preventDefault();
        a.doNew();
      } else if (key === "o") {
        e.preventDefault();
        void a.doOpen();
      } else if (key === "s") {
        e.preventDefault();
        if (e.shiftKey) void a.doSaveAs();
        else void a.doSave();
      }
    };
    window.addEventListener("keydown", onKeydown);
    return () => window.removeEventListener("keydown", onKeydown);
  }, []);

  /* ---------------- Init / lifecycle ---------------- */
  useEffect(() => {
    let cancelled = false;
    const onBeforeUnload = () => void autosaveRef.current?.flush();

    (async () => {
      const loaded = await loadSettings();
      if (cancelled) return;
      setSettings(loaded);
      applyTheme(loaded.theme);

      await init(); // load the WASM engine
      if (cancelled) return;

      const autosave = new AutosaveService(getBytes, (dirty) => {
        setStatus(dirty ? "modified" : filePathRef.current ? "saved" : "ready");
      }, isDirty);
      autosave.setEnabled(loaded.autosave);
      autosaveRef.current = autosave;

      // Session restore
      let restored = false;
      try {
        const apath = await autosavePath();
        if (await fileExists(apath)) {
          if (window.confirm("Восстановить последнюю сессию?")) {
            const bytes = await readBinaryFile(apath);
            const m = Model.from_bytes(bytes);
            installModel(m, null); // null baseline => marked as modified/unsaved
            setStatus("modified");
            restored = true;
          }
        }
      } catch (err) {
        console.error("Restore failed:", err);
      }

      if (!restored) doNew();

      autosave.start();
      setReady(true);
      window.addEventListener("beforeunload", onBeforeUnload);
    })();

    return () => {
      cancelled = true;
      autosaveRef.current?.stop();
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title = `${isDirty() ? "*" : ""}${fileNameFromPath(filePath)} — Spreadsheet Notepad`;
  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <div className="app">
      <MenuBar
        recentFiles={settings.recentFiles}
        theme={settings.theme}
        onNew={doNew}
        onOpen={doOpen}
        onSave={doSave}
        onSaveAs={doSaveAs}
        onImport={doImport}
        onExportCsv={doExportCsv}
        onExportXlsx={doExportXlsx}
        onOpenRecent={openRecent}
        onTheme={changeTheme}
        statusText={statusLabel(status)}
        fileName={fileNameFromPath(filePath)}
      />
      <div className="sheet-area">
        {ready && model ? (
          <IronCalc model={model} refreshId={refreshId} />
        ) : (
          <div className="loading">Загрузка…</div>
        )}
      </div>
    </div>
  );
}
