import React from "react";
import { useTranslation } from "react-i18next";
import { ToggleSwitch } from "../../ui/ToggleSwitch";
import { useSettings } from "../../../hooks/useSettings";

interface ShareWindowTitlesToggleProps {
  descriptionMode?: "inline" | "tooltip";
  grouped?: boolean;
}

export const ShareWindowTitlesToggle: React.FC<ShareWindowTitlesToggleProps> =
  React.memo(({ descriptionMode = "tooltip", grouped = false }) => {
    const { t } = useTranslation();
    const { getSetting, updateSetting, isUpdating } = useSettings();

    const enabled = getSetting("share_window_titles") ?? true;

    return (
      <ToggleSwitch
        checked={enabled}
        onChange={(enabled) => updateSetting("share_window_titles", enabled)}
        isUpdating={isUpdating("share_window_titles")}
        label={t("settings.styles.shareWindowTitles.label")}
        description={t("settings.styles.shareWindowTitles.description")}
        descriptionMode={descriptionMode}
        grouped={grouped}
      />
    );
  });
