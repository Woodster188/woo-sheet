import { autosavePath, writeBinaryFile, deleteFile, bytesEqual } from "./fileService";

/**
 * Autosave for the IronCalc model. The Workbook component exposes no change
 * callback, so we poll the model's serialized bytes on an interval and write
 * to app_data/autosave.ic whenever the content differs from the last snapshot.
 */
export class AutosaveService {
  private interval: ReturnType<typeof setInterval> | null = null;
  private lastAutosaved: Uint8Array | null = null;
  private enabled = true;

  /** @param getBytes returns the current model bytes, or null if no model yet. */
  constructor(
    private getBytes: () => Uint8Array | null,
    private onStatus: (changedSinceLastSave: boolean) => void,
    private isDirty: () => boolean,
    private pollMs = 2000,
  ) {}

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  start(): void {
    this.stop();
    this.interval = setInterval(() => void this.tick(), this.pollMs);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  /** Reset the snapshot baseline (after manual save / open / new). */
  reset(bytes: Uint8Array | null): void {
    this.lastAutosaved = bytes;
  }

  private async tick(): Promise<void> {
    const bytes = this.getBytes();
    if (!bytes) return;
    this.onStatus(this.isDirty());
    if (!this.enabled) return;
    if (!bytesEqual(bytes, this.lastAutosaved)) {
      await this.flush(bytes);
    }
  }

  async flush(bytes?: Uint8Array | null): Promise<void> {
    const data = bytes ?? this.getBytes();
    if (!data || !this.enabled) return;
    try {
      await writeBinaryFile(await autosavePath(), data);
      this.lastAutosaved = data;
    } catch (err) {
      console.error("Autosave failed:", err);
    }
  }

  async clear(): Promise<void> {
    try {
      await deleteFile(await autosavePath());
    } catch (err) {
      console.error("Failed to clear autosave:", err);
    }
  }
}
