import React from "react";
import { useTranslation } from "react-i18next";
import { ToggleSwitch } from "../../ui/ToggleSwitch";
import { useSettings } from "../../../hooks/useSettings";

interface SmartFormattingToggleProps {
  descriptionMode?: "inline" | "tooltip";
  grouped?: boolean;
}

export const SmartFormattingToggle: React.FC<SmartFormattingToggleProps> =
  React.memo(({ descriptionMode = "tooltip", grouped = false }) => {
    const { t } = useTranslation();
    const { getSetting, updateSetting, isUpdating } = useSettings();

    const enabled = getSetting("smart_formatting_enabled") ?? true;

    return (
      <ToggleSwitch
        checked={enabled}
        onChange={(enabled) =>
          updateSetting("smart_formatting_enabled", enabled)
        }
        isUpdating={isUpdating("smart_formatting_enabled")}
        label={t("settings.styles.smartFormatting.label")}
        description={t("settings.styles.smartFormatting.description")}
        descriptionMode={descriptionMode}
        grouped={grouped}
      />
    );
  });
