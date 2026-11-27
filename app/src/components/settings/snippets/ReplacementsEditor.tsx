import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Trash2 } from "lucide-react";
import type { Replacement } from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";
import { ResetButton } from "../../ui/ResetButton";
import { Switch } from "../../ui/Switch";
import { useSettings } from "../../../hooks/useSettings";
import { blurOnEnter, isComposingKeyEvent } from "../../../lib/utils/keyboard";

const MAX_LENGTH = 200;

/** Rules match whole words, ignoring case and extra spaces. */
const normalizeFrom = (from: string) =>
  from.toLowerCase().replace(/\s+/g, " ").trim();

const Arrow: React.FC = () => (
  <ArrowRight className="h-4 w-4 shrink-0 text-ink-3 rtl:rotate-180" />
);

interface ReplacementRowProps {
  rule: Replacement;
  disabled: boolean;
  onChange: (rule: Replacement) => void;
  onRemove: () => void;
  isDuplicate: (from: string) => boolean;
}

const ReplacementRow: React.FC<ReplacementRowProps> = ({
  rule,
  disabled,
  onChange,
  onRemove,
  isDuplicate,
}) => {
  const { t } = useTranslation();
  const [from, setFrom] = useState(rule.from);
  const [to, setTo] = useState(rule.to);
  const enabled = rule.enabled ?? true;

  useEffect(() => {
    setFrom(rule.from);
  }, [rule.from]);

  useEffect(() => {
    setTo(rule.to);
  }, [rule.to]);

  const handleFromBlur = () => {
    const next = from.trim();
    if (!next || next === rule.from) {
      setFrom(rule.from);
      return;
    }
    if (isDuplicate(next)) {
      notify({
        title: t("settings.snippets.replacements.duplicate", { from: next }),
      });
      setFrom(rule.from);
      return;
    }
    onChange({ ...rule, from: next });
  };

  const handleToBlur = () => {
    const next = to.trim();
    setTo(next);
    if (next !== rule.to) onChange({ ...rule, to: next });
  };

  return (
    <div className="flex items-center gap-2 px-4 p-2">
      <Input
        type="text"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        onBlur={handleFromBlur}
        onKeyDown={blurOnEnter}
        maxLength={MAX_LENGTH}
        aria-label={t("settings.snippets.replacements.fromLabel")}
        variant="compact"
        className={`flex-1 min-w-0 ${enabled ? "" : "opacity-60"}`}
      />
      <Arrow />
      <Input
        type="text"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        onBlur={handleToBlur}
        onKeyDown={blurOnEnter}
        maxLength={MAX_LENGTH}
        aria-label={t("settings.snippets.replacements.toLabel")}
        variant="compact"
        className={`flex-1 min-w-0 ${enabled ? "" : "opacity-60"}`}
      />
      <Switch
        checked={enabled}
        onChange={(checked) => onChange({ ...rule, enabled: checked })}
        disabled={disabled}
        ariaLabel={t("settings.snippets.replacements.enabledLabel", {
          from: rule.from,
        })}
      />
      <ResetButton
        onClick={onRemove}
        disabled={disabled}
        ariaLabel={t("settings.snippets.replacements.remove", {
          from: rule.from,
        })}
        className="flex h-8 w-8 shrink-0 items-center justify-center"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </ResetButton>
    </div>
  );
};

/** Find-and-replace rules applied to every dictation. */
export const ReplacementsEditor: React.FC = () => {
  const { t } = useTranslation();
  const { getSetting, updateSetting, isUpdating } = useSettings();
  const rules = getSetting("text_replacements") ?? [];
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const updating = isUpdating("text_replacements");
  const trimmedFrom = from.trim();

  const isTaken = (next: string, exceptIndex?: number) =>
    rules.some(
      (rule, i) =>
        i !== exceptIndex && normalizeFrom(rule.from) === normalizeFrom(next),
    );

  const handleAdd = () => {
    if (!trimmedFrom) return;
    if (isTaken(trimmedFrom)) {
      notify({
        title: t("settings.snippets.replacements.duplicate", {
          from: trimmedFrom,
        }),
      });
      return;
    }
    updateSetting("text_replacements", [
      ...rules,
      { from: trimmedFrom, to: to.trim(), enabled: true },
    ]);
    setFrom("");
    setTo("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKeyEvent(e.nativeEvent)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  };

  const replaceAt = (index: number, rule: Replacement) =>
    updateSetting(
      "text_replacements",
      rules.map((existing, i) => (i === index ? rule : existing)),
    );

  const removeAt = (index: number) =>
    updateSetting(
      "text_replacements",
      rules.filter((_, i) => i !== index),
    );

  return (
    <>
      <div className="flex items-center gap-2 px-4 p-2">
        <Input
          type="text"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_LENGTH}
          placeholder={t("settings.snippets.replacements.fromPlaceholder")}
          aria-label={t("settings.snippets.replacements.fromLabel")}
          variant="compact"
          className="flex-1 min-w-0"
        />
        <Arrow />
        <Input
          type="text"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_LENGTH}
          placeholder={t("settings.snippets.replacements.toPlaceholder")}
          aria-label={t("settings.snippets.replacements.toLabel")}
          variant="compact"
          className="flex-1 min-w-0"
        />
        <Button
          onClick={handleAdd}
          disabled={!trimmedFrom || updating}
          variant="primary"
          size="md"
          className="shrink-0"
        >
          {t("settings.snippets.replacements.add")}
        </Button>
      </div>
      {rules.length === 0 ? (
        <p className="px-4 p-2 text-sm text-ink-3">
          {t("settings.snippets.replacements.empty")}
        </p>
      ) : (
        rules.map((rule, index) => (
          <ReplacementRow
            key={`${index}:${rule.from}`}
            rule={rule}
            disabled={updating}
            onChange={(next) => replaceAt(index, next)}
            onRemove={() => removeAt(index)}
            isDuplicate={(next) => isTaken(next, index)}
          />
        ))
      )}
    </>
  );
};
