import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AppCategory, CategoryStyle, StylePreset } from "@/bindings";
import { Dropdown } from "../../ui/Dropdown";
import { Input } from "../../ui/Input";
import { useSettings } from "../../../hooks/useSettings";
import { blurOnEnter } from "../../../lib/utils/keyboard";
import {
  APP_CATEGORIES,
  DEFAULT_PRESETS,
  MAX_INSTRUCTION_LENGTH,
  STYLE_PRESETS,
  categoryDescriptionKey,
  categoryNameKey,
  presetDescriptionKey,
  presetNameKey,
} from "./categories";

interface CategoryStyleRowProps {
  category: AppCategory;
  style: CategoryStyle;
}

const CategoryStyleRow: React.FC<CategoryStyleRowProps> = ({
  category,
  style,
}) => {
  const { t } = useTranslation();
  const { setCategoryStyle, isUpdating } = useSettings();
  const saved = style.custom_instruction ?? "";
  const [draft, setDraft] = useState(saved);
  const updating = isUpdating(`category_style:${category}`);
  const name = t(categoryNameKey(category));

  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const presetOptions = STYLE_PRESETS.map((preset) => ({
    value: preset,
    label: t(presetNameKey(preset)),
    description: t(presetDescriptionKey(preset)),
  }));

  const handlePresetSelect = (value: string) => {
    if (value === style.preset) return;
    setCategoryStyle({
      category,
      preset: value as StylePreset,
      custom_instruction: saved,
    });
  };

  const handleInstructionBlur = () => {
    const instruction = draft.trim();
    setDraft(instruction);
    if (instruction === saved.trim()) return;
    setCategoryStyle({
      category,
      preset: style.preset,
      custom_instruction: instruction,
    });
  };

  return (
    <div className="px-4 p-2 space-y-2">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-sm font-medium">{name}</h3>
          <p className="text-xs text-ink-3">
            {t(categoryDescriptionKey(category))}
          </p>
        </div>
        <Dropdown
          options={presetOptions}
          selectedValue={style.preset}
          onSelect={handlePresetSelect}
          disabled={updating}
          className="w-52 shrink-0"
        />
      </div>
      <Input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handleInstructionBlur}
        onKeyDown={blurOnEnter}
        maxLength={MAX_INSTRUCTION_LENGTH}
        placeholder={t("settings.styles.instruction.placeholder")}
        aria-label={t("settings.styles.instruction.label", { category: name })}
        variant="compact"
        className="w-full"
      />
    </div>
  );
};

/** One row per app category: its preset and an optional extra instruction. */
export const CategoryStyles: React.FC = () => {
  const { getSetting } = useSettings();
  const styles = getSetting("category_styles") ?? [];

  return (
    <>
      {APP_CATEGORIES.map((category) => {
        const style = styles.find((s) => s.category === category) ?? {
          category,
          preset: DEFAULT_PRESETS[category],
          custom_instruction: "",
        };
        return (
          <CategoryStyleRow key={category} category={category} style={style} />
        );
      })}
    </>
  );
};
