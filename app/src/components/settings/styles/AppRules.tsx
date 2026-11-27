import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import type { AppCategory, AppRule } from "@/bindings";
import { notify } from "@/stores/noticeStore";
import { Button } from "../../ui/Button";
import { Dropdown } from "../../ui/Dropdown";
import { Input } from "../../ui/Input";
import { ResetButton } from "../../ui/ResetButton";
import { useSettings } from "../../../hooks/useSettings";
import { blurOnEnter, isComposingKeyEvent } from "../../../lib/utils/keyboard";
import { APP_CATEGORIES, categoryNameKey } from "./categories";

const MAX_PATTERN_LENGTH = 200;

const samePattern = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

const useCategoryOptions = () => {
  const { t } = useTranslation();
  return APP_CATEGORIES.map((category) => ({
    value: category,
    label: t(categoryNameKey(category)),
  }));
};

interface AppRuleRowProps {
  rule: AppRule;
  disabled: boolean;
  onChange: (rule: AppRule) => void;
  onRemove: () => void;
  isDuplicate: (pattern: string) => boolean;
}

const AppRuleRow: React.FC<AppRuleRowProps> = ({
  rule,
  disabled,
  onChange,
  onRemove,
  isDuplicate,
}) => {
  const { t } = useTranslation();
  const categoryOptions = useCategoryOptions();
  const [draft, setDraft] = useState(rule.pattern);

  useEffect(() => {
    setDraft(rule.pattern);
  }, [rule.pattern]);

  const handleBlur = () => {
    const pattern = draft.trim();
    if (!pattern || pattern === rule.pattern) {
      setDraft(rule.pattern);
      return;
    }
    if (isDuplicate(pattern)) {
      notify({ title: t("settings.styles.rules.duplicate", { pattern }) });
      setDraft(rule.pattern);
      return;
    }
    onChange({ ...rule, pattern });
  };

  return (
    <div className="flex items-center gap-2 px-4 p-2">
      <Input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={blurOnEnter}
        maxLength={MAX_PATTERN_LENGTH}
        aria-label={t("settings.styles.rules.patternLabel")}
        variant="compact"
        className="flex-1 min-w-0"
      />
      <Dropdown
        options={categoryOptions}
        selectedValue={rule.category}
        onSelect={(value) => {
          if (value !== rule.category) {
            onChange({ ...rule, category: value as AppCategory });
          }
        }}
        disabled={disabled}
        className="w-52 shrink-0"
      />
      <ResetButton
        onClick={onRemove}
        disabled={disabled}
        ariaLabel={t("settings.styles.rules.remove", {
          pattern: rule.pattern,
        })}
        className="flex h-8 w-8 shrink-0 items-center justify-center"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </ResetButton>
    </div>
  );
};

/** The user's own app-to-category rules, checked before the built-in list. */
export const AppRules: React.FC = () => {
  const { t } = useTranslation();
  const { getSetting, updateSetting, isUpdating } = useSettings();
  const categoryOptions = useCategoryOptions();
  const rules = getSetting("app_rules") ?? [];
  const [pattern, setPattern] = useState("");
  const [category, setCategory] = useState<AppCategory>("work_chat");
  const updating = isUpdating("app_rules");
  const trimmed = pattern.trim();

  const handleAdd = () => {
    if (!trimmed) return;
    if (rules.some((rule) => samePattern(rule.pattern, trimmed))) {
      notify({
        title: t("settings.styles.rules.duplicate", { pattern: trimmed }),
      });
      return;
    }
    updateSetting("app_rules", [...rules, { pattern: trimmed, category }]);
    setPattern("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKeyEvent(e.nativeEvent)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  };

  const replaceAt = (index: number, rule: AppRule) =>
    updateSetting(
      "app_rules",
      rules.map((existing, i) => (i === index ? rule : existing)),
    );

  const removeAt = (index: number) =>
    updateSetting(
      "app_rules",
      rules.filter((_, i) => i !== index),
    );

  return (
    <>
      <div className="flex items-center gap-2 px-4 p-2">
        <Input
          type="text"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_PATTERN_LENGTH}
          placeholder={t("settings.styles.rules.patternPlaceholder")}
          aria-label={t("settings.styles.rules.patternLabel")}
          variant="compact"
          className="flex-1 min-w-0"
        />
        <Dropdown
          options={categoryOptions}
          selectedValue={category}
          onSelect={(value) => setCategory(value as AppCategory)}
          className="w-52 shrink-0"
        />
        <Button
          onClick={handleAdd}
          disabled={!trimmed || updating}
          variant="primary"
          size="md"
          className="shrink-0"
        >
          {t("settings.styles.rules.add")}
        </Button>
      </div>
      {rules.length === 0 ? (
        <p className="px-4 p-2 text-sm text-ink-3">
          {t("settings.styles.rules.empty")}
        </p>
      ) : (
        rules.map((rule, index) => (
          <AppRuleRow
            key={`${index}:${rule.pattern}`}
            rule={rule}
            disabled={updating}
            onChange={(next) => replaceAt(index, next)}
            onRemove={() => removeAt(index)}
            isDuplicate={(next) =>
              rules.some((r, i) => i !== index && samePattern(r.pattern, next))
            }
          />
        ))
      )}
    </>
  );
};
