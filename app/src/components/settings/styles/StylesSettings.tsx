import React from "react";
import { useTranslation } from "react-i18next";
import { SettingsGroup } from "../../ui/SettingsGroup";
import { PostProcessingToggle } from "../PostProcessingToggle";
import { TrialEndedNotice } from "../license/TrialEndedNotice";
import { AppDetectionTest } from "./AppDetectionTest";
import { AppRules } from "./AppRules";
import { CategoryStyles } from "./CategoryStyles";
import { ShareWindowTitlesToggle } from "./ShareWindowTitlesToggle";
import { SmartFormattingToggle } from "./SmartFormattingToggle";

export const StylesSettings: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-3xl w-full mx-auto space-y-6">
      <TrialEndedNotice message={t("settings.styles.trialEnded")} />

      <SettingsGroup
        title={t("settings.styles.formatting.title")}
        description={t("settings.styles.formatting.description")}
      >
        <PostProcessingToggle descriptionMode="tooltip" grouped={true} />
        <SmartFormattingToggle descriptionMode="tooltip" grouped={true} />
        <ShareWindowTitlesToggle descriptionMode="tooltip" grouped={true} />
      </SettingsGroup>

      <SettingsGroup
        title={t("settings.styles.categories.title")}
        description={t("settings.styles.categories.description")}
      >
        <CategoryStyles />
      </SettingsGroup>

      <SettingsGroup
        title={t("settings.styles.rules.title")}
        description={t("settings.styles.rules.description")}
      >
        <AppRules />
      </SettingsGroup>

      <SettingsGroup>
        <AppDetectionTest />
      </SettingsGroup>
    </div>
  );
};
