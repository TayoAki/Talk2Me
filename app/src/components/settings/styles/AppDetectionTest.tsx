import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { commands, type DetectedApp } from "@/bindings";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { SettingContainer } from "../../ui/SettingContainer";
import { useSettings } from "../../../hooks/useSettings";
import { DEFAULT_PRESETS, categoryNameKey, presetNameKey } from "./categories";

/** How long the user has to switch to another app. */
const DETECT_DELAY_MS = 3000;

type TestState =
  | { kind: "idle" }
  | { kind: "counting"; secondsLeft: number }
  | { kind: "found"; app: DetectedApp }
  | { kind: "unavailable" }
  | { kind: "error"; message: string };

interface DetailRowProps {
  label: string;
  value: string;
  muted?: boolean;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value, muted }) => (
  <div className="grid grid-cols-[8rem_1fr] gap-2 text-sm">
    <dt className="text-ink-3">{label}</dt>
    <dd className={`min-w-0 break-words ${muted ? "text-ink-3" : ""}`}>
      {value}
    </dd>
  </div>
);

/** Waits a few seconds, then shows which app is in front and its style. */
export const AppDetectionTest: React.FC = () => {
  const { t } = useTranslation();
  const { getSetting } = useSettings();
  const [state, setState] = useState<TestState>({ kind: "idle" });
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopTimer();
    };
  }, []);

  const runTest = async () => {
    const startedAt = Date.now();
    const secondsLeft = () =>
      Math.max(
        1,
        Math.ceil((DETECT_DELAY_MS - (Date.now() - startedAt)) / 1000),
      );
    setState({ kind: "counting", secondsLeft: secondsLeft() });
    stopTimer();
    timer.current = setInterval(() => {
      if (mounted.current) {
        setState({ kind: "counting", secondsLeft: secondsLeft() });
      }
    }, 250);

    let next: TestState;
    try {
      const result = await commands.detectActiveApp(DETECT_DELAY_MS);
      if (result.status === "error") {
        next = { kind: "error", message: result.error };
      } else if (result.data) {
        next = { kind: "found", app: result.data };
      } else {
        next = { kind: "unavailable" };
      }
    } catch (error) {
      next = { kind: "error", message: String(error) };
    }

    stopTimer();
    if (mounted.current) setState(next);
  };

  const presetFor = (app: DetectedApp) => {
    const style = (getSetting("category_styles") ?? []).find(
      (s) => s.category === app.category,
    );
    return style?.preset ?? DEFAULT_PRESETS[app.category];
  };

  const counting = state.kind === "counting";

  return (
    <>
      <SettingContainer
        title={t("settings.styles.detect.title")}
        description={t("settings.styles.detect.description")}
        descriptionMode="tooltip"
        grouped={true}
      >
        <Button
          onClick={runTest}
          disabled={counting}
          variant="secondary"
          size="md"
        >
          {state.kind === "idle"
            ? t("settings.styles.detect.button")
            : t("settings.styles.detect.again")}
        </Button>
      </SettingContainer>

      {state.kind === "counting" && (
        <div className="px-4 p-3" aria-live="polite">
          <p className="text-sm">
            {t("settings.styles.detect.countdown", {
              seconds: state.secondsLeft,
            })}
          </p>
        </div>
      )}

      {state.kind === "found" && (
        <dl className="px-4 p-3 space-y-1" aria-live="polite">
          <DetailRow
            label={t("settings.styles.detect.app")}
            value={
              state.app.context.app_name || t("settings.styles.detect.unknown")
            }
          />
          <DetailRow
            label={t("settings.styles.detect.appId")}
            value={
              state.app.context.app_id || t("settings.styles.detect.unknown")
            }
          />
          <DetailRow
            label={t("settings.styles.detect.windowTitle")}
            value={
              state.app.context.window_title ||
              t("settings.styles.detect.noTitle")
            }
            muted={!state.app.context.window_title}
          />
          <DetailRow
            label={t("settings.styles.detect.category")}
            value={t("settings.styles.detect.categoryValue", {
              category: t(categoryNameKey(state.app.category)),
              preset: t(presetNameKey(presetFor(state.app))),
            })}
          />
          <DetailRow
            label={t("settings.styles.detect.why")}
            value={t(`settings.styles.detect.source.${state.app.source}`)}
          />
        </dl>
      )}

      {state.kind === "unavailable" && (
        <Alert variant="info" contained>
          {t("settings.styles.detect.unavailable")}
        </Alert>
      )}

      {state.kind === "error" && (
        <Alert variant="error" contained>
          {t("settings.styles.detect.failed", { error: state.message })}
        </Alert>
      )}
    </>
  );
};
