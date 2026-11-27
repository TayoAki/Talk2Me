import React, { useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import type { Snippet } from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";
import { ResetButton } from "../../ui/ResetButton";
import { Switch } from "../../ui/Switch";
import { Textarea } from "../../ui/Textarea";
import { useSettings } from "../../../hooks/useSettings";
import { blurOnEnter } from "../../../lib/utils/keyboard";

const MAX_TRIGGER_LENGTH = 100;
const MAX_EXPANSION_LENGTH = 5000;

/** Roughly how the backend compares triggers: case and punctuation ignored. */
const normalizeTrigger = (trigger: string) =>
  trigger
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const variableCode = <code className="font-mono text-xs" />;

interface SnippetRowProps {
  snippet: Snippet;
  disabled: boolean;
  onChange: (snippet: Snippet) => void;
  onRemove: () => void;
  isDuplicate: (trigger: string) => boolean;
}

const SnippetRow: React.FC<SnippetRowProps> = ({
  snippet,
  disabled,
  onChange,
  onRemove,
  isDuplicate,
}) => {
  const { t } = useTranslation();
  const [trigger, setTrigger] = useState(snippet.trigger);
  const [expansion, setExpansion] = useState(snippet.expansion);
  const enabled = snippet.enabled ?? true;

  useEffect(() => {
    setTrigger(snippet.trigger);
  }, [snippet.trigger]);

  useEffect(() => {
    setExpansion(snippet.expansion);
  }, [snippet.expansion]);

  const handleTriggerBlur = () => {
    const next = trigger.trim();
    if (!normalizeTrigger(next) || next === snippet.trigger) {
      setTrigger(snippet.trigger);
      return;
    }
    if (isDuplicate(next)) {
      notify({
        title: t("settings.snippets.snippets.duplicate", { trigger: next }),
      });
      setTrigger(snippet.trigger);
      return;
    }
    onChange({ ...snippet, trigger: next });
  };

  const handleExpansionBlur = () => {
    if (!expansion.trim()) {
      setExpansion(snippet.expansion);
      return;
    }
    if (expansion !== snippet.expansion) {
      onChange({ ...snippet, expansion });
    }
  };

  return (
    <div className="px-4 p-2 space-y-2">
      <div className="flex items-center gap-2">
        <Input
          type="text"
          value={trigger}
          onChange={(e) => setTrigger(e.target.value)}
          onBlur={handleTriggerBlur}
          onKeyDown={blurOnEnter}
          maxLength={MAX_TRIGGER_LENGTH}
          aria-label={t("settings.snippets.snippets.triggerLabel")}
          variant="compact"
          className="flex-1 min-w-0"
        />
        <Switch
          checked={enabled}
          onChange={(checked) => onChange({ ...snippet, enabled: checked })}
          disabled={disabled}
          ariaLabel={t("settings.snippets.snippets.enabledLabel", {
            trigger: snippet.trigger,
          })}
        />
        <ResetButton
          onClick={onRemove}
          disabled={disabled}
          ariaLabel={t("settings.snippets.snippets.remove", {
            trigger: snippet.trigger,
          })}
          className="flex h-8 w-8 shrink-0 items-center justify-center"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </ResetButton>
      </div>
      <Textarea
        value={expansion}
        onChange={(e) => setExpansion(e.target.value)}
        onBlur={handleExpansionBlur}
        maxLength={MAX_EXPANSION_LENGTH}
        aria-label={t("settings.snippets.snippets.expansionLabel", {
          trigger: snippet.trigger,
        })}
        variant="compact"
        className={`w-full ${enabled ? "" : "opacity-60"}`}
      />
    </div>
  );
};

/** Spoken trigger phrases that type saved text. */
export const SnippetsEditor: React.FC = () => {
  const { t } = useTranslation();
  const { getSetting, updateSetting, isUpdating } = useSettings();
  const snippets = getSetting("snippets") ?? [];
  const [trigger, setTrigger] = useState("");
  const [expansion, setExpansion] = useState("");
  const updating = isUpdating("snippets");
  const canAdd = !!normalizeTrigger(trigger) && !!expansion.trim();

  const isTaken = (next: string, exceptId?: string) =>
    snippets.some(
      (s) =>
        s.id !== exceptId &&
        normalizeTrigger(s.trigger) === normalizeTrigger(next),
    );

  const handleAdd = () => {
    if (!canAdd) return;
    const next = trigger.trim();
    if (isTaken(next)) {
      notify({
        title: t("settings.snippets.snippets.duplicate", { trigger: next }),
      });
      return;
    }
    updateSetting("snippets", [
      ...snippets,
      { id: crypto.randomUUID(), trigger: next, expansion, enabled: true },
    ]);
    setTrigger("");
    setExpansion("");
  };

  const replace = (snippet: Snippet) =>
    updateSetting(
      "snippets",
      snippets.map((s) => (s.id === snippet.id ? snippet : s)),
    );

  const remove = (id: string) =>
    updateSetting(
      "snippets",
      snippets.filter((s) => s.id !== id),
    );

  return (
    <>
      <div className="px-4 p-2 space-y-1 text-sm text-ink-3">
        <p>{t("settings.snippets.snippets.howTriggers")}</p>
        <p>
          <Trans
            i18nKey="settings.snippets.snippets.howVariables"
            components={{ code: variableCode }}
          />
        </p>
      </div>

      <div className="px-4 p-2 space-y-2">
        <Input
          type="text"
          value={trigger}
          onChange={(e) => setTrigger(e.target.value)}
          maxLength={MAX_TRIGGER_LENGTH}
          placeholder={t("settings.snippets.snippets.triggerPlaceholder")}
          aria-label={t("settings.snippets.snippets.triggerLabel")}
          variant="compact"
          className="w-full"
        />
        <Textarea
          value={expansion}
          onChange={(e) => setExpansion(e.target.value)}
          maxLength={MAX_EXPANSION_LENGTH}
          placeholder={t("settings.snippets.snippets.expansionPlaceholder")}
          aria-label={t("settings.snippets.snippets.newExpansionLabel")}
          variant="compact"
          className="w-full"
        />
        <div className="flex justify-end">
          <Button
            onClick={handleAdd}
            disabled={!canAdd || updating}
            variant="primary"
            size="md"
          >
            {t("settings.snippets.snippets.add")}
          </Button>
        </div>
      </div>

      {snippets.length === 0 ? (
        <p className="px-4 p-2 text-sm text-ink-3">
          {t("settings.snippets.snippets.empty")}
        </p>
      ) : (
        snippets.map((snippet) => (
          <SnippetRow
            key={snippet.id}
            snippet={snippet}
            disabled={updating}
            onChange={replace}
            onRemove={() => remove(snippet.id)}
            isDuplicate={(next) => isTaken(next, snippet.id)}
          />
        ))
      )}
    </>
  );
};
