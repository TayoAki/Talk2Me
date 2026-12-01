import { create } from "zustand";
import { commands, type LocalAiStatus } from "@/bindings";
import { useSettingsStore } from "./settingsStore";

/** Provider id of Marshmemos Local AI in the AI cleanup provider list. */
export const LOCAL_AI_PROVIDER_ID = "local_ai";

/** The model onboarding offers and the AI Cleanup page recommends. */
export const RECOMMENDED_LOCAL_MODEL = "qwen2.5-1.5b-instruct-q4";

/** How often progress is read while a download runs. */
const POLL_MS = 500;

/** The backend's error when a download was stopped on purpose. */
const CANCELLED = "cancelled";

interface LocalAiStore {
  status: LocalAiStatus | null;
  loadFailed: boolean;
  /** A download started from this window that hasn't returned yet. */
  pending: string | null;

  refresh: () => Promise<void>;
  /**
   * Downloads a model, reporting progress through `status` while it runs.
   * With `useWhenDone`, makes it the AI cleanup provider once it's on disk.
   * Resolves with the error, if any (not for a cancelled download).
   */
  download: (
    modelId: string,
    options?: { useWhenDone?: boolean },
  ) => Promise<string | null>;
  cancel: () => Promise<void>;
  remove: (modelId: string) => Promise<string | null>;
  /** Makes a downloaded model the AI cleanup provider and turns cleanup on. */
  use: (modelId: string) => Promise<string | null>;
}

let pollTimer: ReturnType<typeof setTimeout> | null = null;

/** Whether a download is running, here or one the backend reports. */
export const isDownloading = (
  status: LocalAiStatus | null,
  pending: string | null,
) => pending !== null || (!!status?.download && !status.download.error);

/** The model being downloaded, if any. */
export const downloadingModel = (
  status: LocalAiStatus | null,
  pending: string | null,
) =>
  pending ??
  (status?.download && !status.download.error
    ? status.download.model_id
    : null);

/** The error of the last download, unless it was cancelled. */
export const downloadError = (status: LocalAiStatus | null) => {
  const error = status?.download?.error;
  return error && error !== CANCELLED
    ? { modelId: status.download!.model_id, error }
    : null;
};

export const useLocalAiStore = create<LocalAiStore>()((set, get) => {
  // Keeps reading the status while a download runs, wherever it started.
  const schedule = () => {
    if (pollTimer) return;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      void get().refresh();
    }, POLL_MS);
  };

  return {
    status: null,
    loadFailed: false,
    pending: null,

    refresh: async () => {
      try {
        const status = await commands.getLocalAiStatus();
        set({ status, loadFailed: false });
      } catch (error) {
        console.error("Failed to read Local AI status:", error);
        set({ loadFailed: true });
      }
      if (isDownloading(get().status, get().pending)) schedule();
    },

    download: async (modelId, options) => {
      if (isDownloading(get().status, get().pending)) {
        return null;
      }
      set({ pending: modelId });
      schedule();
      let error: string | null = null;
      try {
        const result = await commands.downloadLocalAiModel(modelId);
        if (result.status === "error") error = result.error;
      } catch (e) {
        error = String(e);
      }
      set({ pending: null });
      await get().refresh();
      if (error) return error === CANCELLED ? null : error;
      if (options?.useWhenDone) return get().use(modelId);
      return null;
    },

    cancel: async () => {
      try {
        await commands.cancelLocalAiDownload();
      } catch (error) {
        console.error("Failed to cancel the Local AI download:", error);
      }
      await get().refresh();
    },

    remove: async (modelId) => {
      let error: string | null = null;
      try {
        const result = await commands.deleteLocalAiModel(modelId);
        if (result.status === "error") error = result.error;
      } catch (e) {
        error = String(e);
      }
      await get().refresh();
      return error;
    },

    use: async (modelId) => {
      let error: string | null = null;
      try {
        const result = await commands.useLocalAiModel(modelId);
        if (result.status === "error") error = result.error;
      } catch (e) {
        error = String(e);
      }
      // The backend changed the provider, model and cleanup switch.
      await useSettingsStore.getState().refreshSettings();
      return error;
    },
  };
});
