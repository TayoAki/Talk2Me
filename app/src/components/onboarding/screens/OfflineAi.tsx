import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatBytes } from "@/lib/utils/format";
import {
  RECOMMENDED_LOCAL_MODEL,
  downloadingModel,
  useLocalAiStore,
} from "@/stores/localAiStore";
import { Tag } from "../../shared/Tag";
import { Button } from "../../ui/Button";
import { Radio } from "../../ui/Radio";
import { OnboardingShell, ScreenHeader, ScreenMain } from "../OnboardingShell";
import type { AiChoice } from "../onboardingStore";

interface OfflineAiProps {
  progress: { index: number; count: number };
  /** The answer saved earlier, if they come back to this screen. */
  initial: AiChoice | null;
  onBack: () => void;
  onChoose: (choice: AiChoice) => void;
}

/**
 * Optional AI cleanup setup: download offline AI, use an API key later, or
 * skip. A download runs in the background, so it never holds up onboarding.
 */
export const OfflineAi: React.FC<OfflineAiProps> = ({
  progress,
  initial,
  onBack,
  onChoose,
}) => {
  const { t, i18n } = useTranslation();
  const { status, pending, refresh } = useLocalAiStore();
  const [picked, setPicked] = useState<AiChoice | null>(initial);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const available = status?.available !== false;
  const model =
    status?.models.find((m) => m.id === RECOMMENDED_LOCAL_MODEL) ??
    status?.models[0];
  const downloaded = !!model?.downloaded;
  const downloading = !!model && downloadingModel(status, pending) === model.id;
  // Offline AI is the suggestion, unless this build doesn't have it.
  const choice: AiChoice =
    picked === "local" && !available
      ? "skip"
      : (picked ?? (available ? "local" : "skip"));

  const localDetail = downloaded
    ? t("onboarding.ai.local.ready")
    : downloading
      ? t("onboarding.ai.local.downloading")
      : model
        ? t("onboarding.ai.local.detail", {
            size: formatBytes(model.size_bytes, i18n.language),
          })
        : t("onboarding.ai.local.detailNoSize");

  const options: {
    id: AiChoice;
    title: string;
    detail: string;
    tag?: string;
    disabled?: boolean;
  }[] = [
    {
      id: "local",
      title: t(
        downloaded
          ? "onboarding.ai.local.titleReady"
          : "onboarding.ai.local.title",
      ),
      detail: available ? localDetail : t("onboarding.ai.local.unavailable"),
      tag: available ? t("onboarding.ai.recommended") : undefined,
      disabled: !available,
    },
    {
      id: "ownKey",
      title: t("onboarding.ai.ownKey.title"),
      detail: t("onboarding.ai.ownKey.detail"),
    },
    {
      id: "skip",
      title: t("onboarding.ai.skip.title"),
      detail: t("onboarding.ai.skip.detail"),
    },
  ];

  const primaryLabel =
    choice === "local" && !downloaded && !downloading
      ? t("onboarding.ai.downloadContinue")
      : t("onboarding.shell.continue");

  return (
    <OnboardingShell
      progress={progress}
      onBack={onBack}
      hint={choice === "local" && !downloaded ? t("onboarding.ai.hint") : ""}
      primary={
        <Button variant="primary" size="lg" onClick={() => onChoose(choice)}>
          {primaryLabel}
        </Button>
      }
    >
      <ScreenMain
        align="stretch"
        header={
          <ScreenHeader
            title={t("onboarding.ai.title")}
            sub={t("onboarding.ai.subtitle")}
          />
        }
      >
        <div
          role="radiogroup"
          aria-label={t("onboarding.ai.label")}
          className="flex w-full flex-none flex-col gap-[8px] text-start"
        >
          {options.map((option) => {
            const on = option.id === choice;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={option.disabled}
                onClick={() => setPicked(option.id)}
                className={`grid w-full min-w-0 cursor-pointer grid-cols-[18px_minmax(0,1fr)] items-center gap-x-[12px] rounded-card border-[1.5px] bg-background px-5 py-[12px] text-start text-small leading-[1.45] text-text transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  on
                    ? "border-plum-pick"
                    : "border-line hover:border-ink-3 hover:bg-wash"
                }`}
              >
                <Radio checked={on} />
                <span className="flex min-w-0 flex-col items-start">
                  <span className="flex min-w-0 max-w-full items-center gap-[8px]">
                    <b className="truncate text-body font-[650]">
                      {option.title}
                    </b>
                    {option.tag && <Tag>{option.tag}</Tag>}
                  </span>
                  <span className="text-ink-3">{option.detail}</span>
                </span>
              </button>
            );
          })}
        </div>
      </ScreenMain>
    </OnboardingShell>
  );
};
