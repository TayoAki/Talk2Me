import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Trash2 } from "lucide-react";
import type { LocalModelStatus } from "@/bindings";
import { useSettings } from "@/hooks/useSettings";
import { formatBytes } from "@/lib/utils/format";
import {
  LOCAL_AI_PROVIDER_ID,
  RECOMMENDED_LOCAL_MODEL,
  downloadError,
  downloadingModel,
  useLocalAiStore,
} from "@/stores/localAiStore";
import { ProgressLine } from "../../shared/ProgressLine";
import { Alert } from "../../ui/Alert";
import Badge from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { ResetButton } from "../../ui/ResetButton";

/** The Local AI model AI cleanup is set to use, if Local AI is the provider. */
export const useLocalModelInUse = (): string | null => {
  const { settings } = useSettings();
  if (settings?.post_process_provider_id !== LOCAL_AI_PROVIDER_ID) return null;
  return settings.post_process_models?.[LOCAL_AI_PROVIDER_ID] || null;
};

interface LocalModelRowProps {
  model: LocalModelStatus;
  recommended: boolean;
  inUse: boolean;
  running: boolean;
  /** Some download is running (this model's or another's). */
  busy: boolean;
  /** This model is downloading: done / total bytes, or null until known. */
  progress: { done: number; total: number } | null;
  downloading: boolean;
  error: string | null;
  onDownload: () => void;
  onCancel: () => void;
  onUse: () => void;
  onDelete: () => void;
}

const LocalModelRow: React.FC<LocalModelRowProps> = ({
  model,
  recommended,
  inUse,
  running,
  busy,
  progress,
  downloading,
  error,
  onDownload,
  onCancel,
  onUse,
  onDelete,
}) => {
  const { t, i18n } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const size = formatBytes(model.size_bytes, i18n.language);
  const fraction =
    progress && progress.total > 0 ? progress.done / progress.total : 0;

  let actions: React.ReactNode;
  if (downloading) {
    actions = (
      <Button variant="secondary" size="md" onClick={onCancel}>
        {t("settings.postProcessing.localAi.cancel")}
      </Button>
    );
  } else if (!model.downloaded) {
    actions = (
      <Button
        variant={recommended ? "primary" : "secondary"}
        size="md"
        onClick={onDownload}
        disabled={busy}
      >
        {t("settings.postProcessing.localAi.download", { size })}
      </Button>
    );
  } else if (confirming) {
    actions = (
      <>
        <Button
          variant="danger"
          size="md"
          onClick={() => {
            setConfirming(false);
            onDelete();
          }}
        >
          {t("settings.postProcessing.localAi.confirmDelete", { size })}
        </Button>
        <Button
          variant="secondary"
          size="md"
          onClick={() => setConfirming(false)}
        >
          {t("settings.postProcessing.localAi.keep")}
        </Button>
      </>
    );
  } else {
    actions = (
      <>
        {inUse ? (
          <span className="inline-flex items-center gap-1 px-2 text-sm font-medium text-moss">
            <Check className="h-4 w-4" aria-hidden="true" />
            {t("settings.postProcessing.localAi.inUse")}
          </span>
        ) : (
          <Button variant="primary" size="md" onClick={onUse}>
            {t("settings.postProcessing.localAi.use")}
          </Button>
        )}
        <ResetButton
          onClick={() => setConfirming(true)}
          ariaLabel={t("settings.postProcessing.localAi.delete", {
            name: model.name,
          })}
          className="flex h-8 w-8 items-center justify-center"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </ResetButton>
      </>
    );
  }

  return (
    <div className="px-4 p-3 space-y-2">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">{model.name}</h3>
            {recommended && (
              <Badge variant="secondary" className="px-2! py-0.5!">
                {t("settings.postProcessing.localAi.recommended")}
              </Badge>
            )}
          </div>
          <p className="text-xs text-ink-3">
            {t("settings.postProcessing.localAi.details", {
              size,
              license: model.license,
            })}
            {inUse &&
              ` · ${t(
                running
                  ? "settings.postProcessing.localAi.loaded"
                  : "settings.postProcessing.localAi.loadsOnUse",
              )}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
      {downloading && (
        <div className="space-y-1" role="status">
          <ProgressLine value={fraction} busy={!progress} />
          <p className="text-xs tabular-nums text-ink-3">
            {progress
              ? t("settings.postProcessing.localAi.progress", {
                  percent: Math.min(99, Math.floor(fraction * 100)),
                  done: formatBytes(progress.done, i18n.language),
                  total: formatBytes(progress.total, i18n.language),
                })
              : t("settings.postProcessing.localAi.starting")}
          </p>
        </div>
      )}
      {error && (
        <p className="text-xs text-error">
          {t("settings.postProcessing.localAi.failed", { error })}
        </p>
      )}
    </div>
  );
};

/** Offline AI cleanup: download a small model and run it on this computer. */
export const LocalAiCard: React.FC = () => {
  const { t } = useTranslation();
  const {
    status,
    loadFailed,
    pending,
    refresh,
    download,
    cancel,
    remove,
    use,
  } = useLocalAiStore();
  const inUseId = useLocalModelInUse();
  // Errors from this page's own actions, by model.
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!status) {
    return loadFailed ? (
      <Alert variant="error" contained>
        {t("settings.postProcessing.localAi.loadFailed")}
      </Alert>
    ) : (
      <p className="px-4 p-3 text-sm text-ink-3">{t("common.loading")}</p>
    );
  }

  if (!status.available) {
    return (
      <Alert variant="info" contained>
        {t("settings.postProcessing.localAi.unavailable")}
      </Alert>
    );
  }

  const activeId = downloadingModel(status, pending);
  const lastError = downloadError(status);
  const recommendedId = status.models.some(
    (m) => m.id === RECOMMENDED_LOCAL_MODEL,
  )
    ? RECOMMENDED_LOCAL_MODEL
    : status.models[0]?.id;

  const run = async (modelId: string, action: () => Promise<string | null>) => {
    setErrors((all) => {
      const next = { ...all };
      delete next[modelId];
      return next;
    });
    const error = await action();
    if (error) setErrors((all) => ({ ...all, [modelId]: error }));
  };

  return (
    <>
      {status.models.map((model) => {
        const downloading = activeId === model.id;
        const backendProgress =
          downloading && status.download?.model_id === model.id
            ? {
                done: status.download.done_bytes,
                total: status.download.total_bytes || model.size_bytes,
              }
            : null;
        return (
          <LocalModelRow
            key={model.id}
            model={model}
            recommended={model.id === recommendedId}
            inUse={model.id === inUseId}
            running={status.running}
            busy={activeId !== null}
            downloading={downloading}
            progress={backendProgress}
            error={
              errors[model.id] ??
              (lastError?.modelId === model.id ? lastError.error : null)
            }
            onDownload={() => run(model.id, () => download(model.id))}
            onCancel={() => cancel()}
            onUse={() => run(model.id, () => use(model.id))}
            onDelete={() => run(model.id, () => remove(model.id))}
          />
        );
      })}
    </>
  );
};
