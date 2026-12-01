import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderSync, Plug, Trash2, Webhook } from "lucide-react";
import { commands, type McpSetup } from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { useSettings } from "@/hooks/useSettings";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";
import { SettingsGroup } from "../../ui/SettingsGroup";
import { ToggleSwitch } from "../../ui/ToggleSwitch";
import { copyToClipboard } from "../history/clipboard";

/** Meeting capture, the webhook, saved rewrites and the MCP connection. */
export const NotesOptions: React.FC = () => {
  const { t } = useTranslation();
  const { getSetting, updateSetting, isUpdating, refreshSettings } =
    useSettings();
  const savedUrl = getSetting("notes_webhook_url") ?? "";
  const savedAuto = getSetting("notes_webhook_auto") ?? false;
  const styles = getSetting("note_styles") ?? [];
  const [url, setUrl] = useState(savedUrl);
  const [auto, setAuto] = useState(savedAuto);
  const [styleName, setStyleName] = useState("");
  const [styleInstruction, setStyleInstruction] = useState("");
  const [mcp, setMcp] = useState<McpSetup | null>(null);
  const syncFolder = getSetting("notes_sync_folder") ?? "";

  const reportSync = (
    result: { status: "ok"; data: number } | { status: "error"; error: string },
  ) =>
    notify({
      title:
        result.status === "ok"
          ? t("settings.notes.options.syncDone", { count: result.data })
          : t("settings.notes.options.syncFailed", { error: result.error }),
    });

  const chooseSyncFolder = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (typeof selected !== "string") return;
    const result = await commands.setNotesSyncFolder(selected);
    await refreshSettings();
    reportSync(result);
  };

  const stopSync = async () => {
    await commands.setNotesSyncFolder("");
    await refreshSettings();
  };

  useEffect(() => setUrl(savedUrl), [savedUrl]);
  useEffect(() => setAuto(savedAuto), [savedAuto]);
  useEffect(() => {
    void commands.getMcpSetup().then((r) => {
      if (r.status === "ok") setMcp(r.data);
    });
  }, []);

  const saveWebhook = async () => {
    const result = await commands.setNotesWebhook(url, auto);
    await refreshSettings();
    notify({
      title:
        result.status === "ok"
          ? t("settings.notes.options.webhookSaved")
          : t("settings.notes.options.webhookFailed", { error: result.error }),
    });
  };

  const testWebhook = async () => {
    if (url !== savedUrl || auto !== savedAuto) await saveWebhook();
    const result = await commands.testNotesWebhook();
    notify({
      title:
        result.status === "ok"
          ? t("settings.notes.options.webhookTestSent")
          : t("settings.notes.options.webhookFailed", { error: result.error }),
    });
  };

  const addStyle = () => {
    if (!styleName.trim() || !styleInstruction.trim()) return;
    updateSetting("note_styles", [
      ...styles,
      {
        id: crypto.randomUUID(),
        name: styleName.trim(),
        instruction: styleInstruction.trim(),
      },
    ]);
    setStyleName("");
    setStyleInstruction("");
  };

  const copyConfig = async () => {
    if (!mcp) return;
    const ok = await copyToClipboard(mcp.config_json);
    notify({
      title: ok
        ? t("settings.notes.detail.copied")
        : t("settings.notes.detail.copyFailed"),
    });
  };

  return (
    <SettingsGroup title={t("settings.notes.options.title")}>
      <ToggleSwitch
        checked={getSetting("meeting_system_audio") ?? true}
        onChange={(enabled) => updateSetting("meeting_system_audio", enabled)}
        isUpdating={isUpdating("meeting_system_audio")}
        label={t("settings.notes.options.systemAudio")}
        description={t("settings.notes.options.systemAudioDescription")}
        descriptionMode="inline"
        grouped
      />

      <div className="px-4 py-3 space-y-2">
        <div className="flex items-center gap-2">
          <Webhook className="w-4 h-4 text-ink-3" />
          <p className="text-sm font-medium text-text">
            {t("settings.notes.options.webhook")}
          </p>
        </div>
        <p className="text-xs text-ink-3">
          {t("settings.notes.options.webhookDescription")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t("settings.notes.options.webhookPlaceholder")}
            aria-label={t("settings.notes.options.webhook")}
            className="flex-1 min-w-[220px]"
          />
          <Button size="sm" onClick={saveWebhook}>
            {t("settings.notes.options.webhookSave")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={testWebhook}
            disabled={!url.trim()}
          >
            {t("settings.notes.options.webhookTest")}
          </Button>
        </div>
        <label className="flex items-center gap-2 text-xs text-text cursor-pointer">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
            disabled={!url.trim()}
          />
          {t("settings.notes.options.webhookAuto")}
        </label>
      </div>

      <div className="px-4 py-3 space-y-2">
        <div className="flex items-center gap-2">
          <FolderSync className="w-4 h-4 text-ink-3" />
          <p className="text-sm font-medium text-text">
            {t("settings.notes.options.sync")}
          </p>
        </div>
        <p className="text-xs text-ink-3">
          {t("settings.notes.options.syncDescription")}
        </p>
        <p className="text-xs text-ink-3">
          {t("settings.notes.options.syncInbox")}
        </p>
        <p className="text-xs text-text break-all select-text">
          {syncFolder || t("settings.notes.options.syncNone")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={chooseSyncFolder}>
            {t("settings.notes.options.syncChoose")}
          </Button>
          {syncFolder && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => reportSync(await commands.syncNotesNow())}
              >
                {t("settings.notes.options.syncNow")}
              </Button>
              <Button size="sm" variant="ghost" onClick={stopSync}>
                {t("settings.notes.options.syncOff")}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="px-4 py-3 space-y-2">
        <p className="text-sm font-medium text-text">
          {t("settings.notes.options.styles")}
        </p>
        <p className="text-xs text-ink-3">
          {t("settings.notes.options.stylesDescription")}
        </p>
        {styles.map((style) => (
          <div key={style.id} className="flex items-start gap-2 text-sm">
            <span className="font-medium text-text shrink-0">{style.name}</span>
            <span className="text-ink-3 flex-1">{style.instruction}</span>
            <button
              type="button"
              onClick={() =>
                updateSetting(
                  "note_styles",
                  styles.filter((s) => s.id !== style.id),
                )
              }
              className="text-ink-3 hover:text-red-500 cursor-pointer"
              aria-label={t("settings.notes.options.removeStyle", {
                name: style.name,
              })}
              title={t("settings.notes.options.removeStyle", {
                name: style.name,
              })}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Input
            value={styleName}
            onChange={(e) => setStyleName(e.target.value)}
            placeholder={t("settings.notes.options.styleName")}
            aria-label={t("settings.notes.options.styleName")}
            className="w-40"
          />
          <Input
            value={styleInstruction}
            onChange={(e) => setStyleInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addStyle();
            }}
            placeholder={t("settings.notes.options.styleInstruction")}
            aria-label={t("settings.notes.options.styleInstruction")}
            className="flex-1 min-w-[200px]"
          />
          <Button
            size="sm"
            onClick={addStyle}
            disabled={!styleName.trim() || !styleInstruction.trim()}
          >
            {t("settings.notes.options.addStyle")}
          </Button>
        </div>
      </div>

      {mcp && (
        <div className="px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <Plug className="w-4 h-4 text-ink-3" />
            <p className="text-sm font-medium text-text">
              {t("settings.notes.options.mcp")}
            </p>
          </div>
          <p className="text-xs text-ink-3">
            {t("settings.notes.options.mcpDescription")}
          </p>
          <pre className="text-xs bg-wash rounded-md p-2 overflow-x-auto select-text">
            {mcp.config_json}
          </pre>
          <Button size="sm" variant="secondary" onClick={copyConfig}>
            {t("settings.notes.options.copyConfig")}
          </Button>
        </div>
      )}
    </SettingsGroup>
  );
};
