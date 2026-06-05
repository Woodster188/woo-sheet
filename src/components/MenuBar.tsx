import { useEffect, useRef, useState } from "react";
import type { ThemeMode } from "../types/spreadsheet";
import { fileNameFromPath } from "../services/fileService";

interface MenuBarProps {
  recentFiles: string[];
  theme: ThemeMode;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onImport: () => void;
  onExportCsv: () => void;
  onExportXlsx: () => void;
  onOpenRecent: (path: string) => void;
  onTheme: (mode: ThemeMode) => void;
  statusText: string;
  fileName: string;
}

type OpenMenu = "file" | "view" | null;

const THEME_LABELS: Record<ThemeMode, string> = {
  light: "Светлая",
  dark: "Тёмная",
  system: "Системная",
};

export default function MenuBar({
  recentFiles,
  theme,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onImport,
  onExportCsv,
  onExportXlsx,
  onOpenRecent,
  onTheme,
  statusText,
  fileName,
}: MenuBarProps) {
  const [open, setOpen] = useState<OpenMenu>(null);
  const barRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpen(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const run = (fn: () => void) => () => {
    setOpen(null);
    fn();
  };

  const toggle = (menu: OpenMenu) => () =>
    setOpen((cur) => (cur === menu ? null : menu));

  const hover = (menu: OpenMenu) => () =>
    setOpen((cur) => (cur ? menu : cur));

  return (
    <div className="menubar" ref={barRef}>
      <div className="menubar-menus">
        {/* File menu */}
        <div className="menu">
          <button
            type="button"
            className={`menu-trigger${open === "file" ? " active" : ""}`}
            onClick={toggle("file")}
            onMouseEnter={hover("file")}
          >
            Файл
          </button>
          {open === "file" && (
            <div className="menu-dropdown">
              <button type="button" className="menu-item" onClick={run(onNew)}>
                <span>Новый</span>
                <span className="menu-shortcut">Ctrl+N</span>
              </button>
              <button type="button" className="menu-item" onClick={run(onOpen)}>
                <span>Открыть…</span>
                <span className="menu-shortcut">Ctrl+O</span>
              </button>
              <button type="button" className="menu-item" onClick={run(onSave)}>
                <span>Сохранить</span>
                <span className="menu-shortcut">Ctrl+S</span>
              </button>
              <button type="button" className="menu-item" onClick={run(onSaveAs)}>
                <span>Сохранить как…</span>
                <span className="menu-shortcut">Ctrl+Shift+S</span>
              </button>

              <div className="menu-separator" />
              <button type="button" className="menu-item" onClick={run(onImport)}>
                <span>Импорт (Excel, CSV)…</span>
              </button>
              <button type="button" className="menu-item" onClick={run(onExportXlsx)}>
                <span>Экспорт в Excel…</span>
              </button>
              <button type="button" className="menu-item" onClick={run(onExportCsv)}>
                <span>Экспорт в CSV…</span>
              </button>

              <div className="menu-separator" />
              <div className="menu-label">Недавние файлы</div>
              {recentFiles.length === 0 ? (
                <div className="menu-empty">Нет недавних файлов</div>
              ) : (
                recentFiles.map((path) => (
                  <button
                    type="button"
                    key={path}
                    className="menu-item menu-recent"
                    title={path}
                    onClick={run(() => onOpenRecent(path))}
                  >
                    {fileNameFromPath(path)}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* View menu */}
        <div className="menu">
          <button
            type="button"
            className={`menu-trigger${open === "view" ? " active" : ""}`}
            onClick={toggle("view")}
            onMouseEnter={hover("view")}
          >
            Вид
          </button>
          {open === "view" && (
            <div className="menu-dropdown">
              <div className="menu-label">Тема</div>
              {(Object.keys(THEME_LABELS) as ThemeMode[]).map((mode) => (
                <button
                  type="button"
                  key={mode}
                  className="menu-item"
                  onClick={run(() => onTheme(mode))}
                >
                  <span>{THEME_LABELS[mode]}</span>
                  {theme === mode && <span className="menu-check">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="menubar-title">{fileName}</div>

      <div className="menubar-status">{statusText}</div>
    </div>
  );
}
