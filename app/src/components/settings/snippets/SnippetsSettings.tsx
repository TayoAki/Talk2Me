import React from "react";
import { useTranslation } from "react-i18next";
import { SettingsGroup } from "../../ui/SettingsGroup";
import { TrialEndedNotice } from "../license/TrialEndedNotice";
import { ReplacementsEditor } from "./ReplacementsEditor";
import { SnippetsEditor } from "./SnippetsEditor";

export const SnippetsSettings: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-3xl w-full mx-auto space-y-6">
      <TrialEndedNotice message={t("settings.snippets.trialEnded")} />

      <SettingsGroup
        title={t("settings.snippets.snippets.title")}
        description={t("settings.snippets.snippets.description")}
      >
        <SnippetsEditor />
      </SettingsGroup>

      <SettingsGroup
        title={t("settings.snippets.replacements.title")}
        description={t("settings.snippets.replacements.description")}
      >
        <ReplacementsEditor />
      </SettingsGroup>
    </div>
  );
};
