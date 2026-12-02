import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink } from "lucide-react";
import { commands, type LicenseStatus } from "@/bindings";
import { Alert } from "../../ui/Alert";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";
import { SettingContainer } from "../../ui/SettingContainer";
import { SettingsGroup } from "../../ui/SettingsGroup";
import { isComposingKeyEvent } from "../../../lib/utils/keyboard";
import { useLicenseStatus } from "./useLicenseStatus";

/** Error codes `activateLicense` and `removeLicense` can return. */
const LICENSE_ERROR_CODES = [
  "malformed",
  "bad_signature",
  "unsupported_version",
  "revoked",
  "no_public_key",
  "storage",
  "offline",
  "server",
  "refunded",
] as const;

type LicenseErrorCode = (typeof LICENSE_ERROR_CODES)[number];

const isLicenseErrorCode = (code: string): code is LicenseErrorCode =>
  (LICENSE_ERROR_CODES as readonly string[]).includes(code);

const OTHER_DEVICE = "other_device:";

const licenseErrorMessage = (t: TFunction, code: string) => {
  if (code.startsWith(OTHER_DEVICE)) {
    const device = code.slice(OTHER_DEVICE.length).trim();
    return device
      ? t("settings.license.errors.other_device", { device })
      : t("settings.license.errors.other_device_unnamed");
  }
  return isLicenseErrorCode(code)
    ? t(`settings.license.errors.${code}`)
    : t("settings.license.errors.unknown", { error: code });
};

/** A license's YYYY-MM-DD issue date in the app's language. */
const formatIssued = (issued: string, locale: string) => {
  const match = issued.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return issued;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  if (isNaN(date.getTime())) return issued;
  try {
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  } catch {
    return issued;
  }
};

const StatusSummary: React.FC<{ status: LicenseStatus }> = ({ status }) => {
  const { t, i18n } = useTranslation();
  const { entitlement } = status;

  if (entitlement.kind === "licensed") {
    const { license } = entitlement;
    const holder = license.name?.trim() || license.email;
    return (
      <div className="text-end">
        <p className="text-sm font-semibold">
          {t("settings.license.status.licensedTo", { name: holder })}
        </p>
        <p className="text-xs text-ink-3">
          {t("settings.license.status.issued", {
            date: formatIssued(license.issued, i18n.language),
          })}
        </p>
      </div>
    );
  }

  if (entitlement.kind === "trial") {
    return (
      <p className="text-sm font-semibold">
        {t("settings.license.status.trial", {
          count: entitlement.days_left,
          total: status.trial_days,
        })}
      </p>
    );
  }

  return (
    <p className="text-sm font-semibold text-warning">
      {t("settings.license.status.expired")}
    </p>
  );
};

export const LicenseSettings: React.FC = () => {
  const { t } = useTranslation();
  const { status, setStatus, refresh, loadFailed } = useLicenseStatus();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  const licensed = status?.entitlement.kind === "licensed";
  const acceptsKeys = status?.accepts_keys ?? true;

  const handleActivate = async () => {
    const trimmed = key.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await commands.activateLicense(trimmed);
      if (result.status === "ok") {
        setStatus(result.data);
        setKey("");
      } else {
        setError(licenseErrorMessage(t, result.error));
      }
    } catch (e) {
      setError(licenseErrorMessage(t, String(e)));
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await commands.removeLicense();
      if (result.status === "ok") {
        setStatus(result.data);
      } else {
        setError(licenseErrorMessage(t, result.error));
      }
    } catch (e) {
      setError(licenseErrorMessage(t, String(e)));
    } finally {
      await refresh();
      setConfirmingRemove(false);
      setBusy(false);
    }
  };

  const handleReactivate = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await commands.reactivateLicense();
      if (result.status === "ok") {
        setStatus(result.data);
      } else {
        setError(licenseErrorMessage(t, result.error));
      }
    } catch (e) {
      setError(licenseErrorMessage(t, String(e)));
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  const open = async (url: string | null | undefined) => {
    if (!url) return;
    try {
      await openUrl(url);
    } catch (e) {
      console.error("Failed to open the link:", e);
    }
  };
  const handleBuy = () => open(status?.buy_url);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKeyEvent(e.nativeEvent)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      handleActivate();
    }
  };

  return (
    <div className="max-w-3xl w-full mx-auto space-y-6">
      <SettingsGroup
        title={t("settings.license.title")}
        description={
          status
            ? t("settings.license.description", { days: status.trial_days })
            : undefined
        }
      >
        <SettingContainer
          title={t("settings.license.status.title")}
          description={t("settings.license.status.description")}
          descriptionMode="tooltip"
          grouped={true}
        >
          {status ? (
            <StatusSummary status={status} />
          ) : (
            <p className="text-sm text-ink-3">{t("common.loading")}</p>
          )}
        </SettingContainer>

        {loadFailed && (
          <Alert variant="error" contained>
            {t("settings.license.loadFailed")}
          </Alert>
        )}

        {status && !licensed && status.moved && (
          <Alert variant="warning" contained>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {status.moved === "refunded"
                  ? t("settings.license.moved.refunded")
                  : t("settings.license.moved.released")}
              </span>
              {status.saved_license && status.moved !== "refunded" && (
                <Button
                  onClick={handleReactivate}
                  disabled={busy}
                  variant="secondary"
                  size="md"
                >
                  {t("settings.license.moved.reactivate")}
                </Button>
              )}
            </div>
          </Alert>
        )}

        {status && !licensed && (
          <SettingContainer
            title={t("settings.license.buy.title")}
            description={t("settings.license.buy.description")}
            descriptionMode="inline"
            grouped={true}
          >
            <Button
              onClick={handleBuy}
              variant="primary"
              size="md"
              className="inline-flex items-center gap-1.5"
            >
              {t("settings.license.buy.button")}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </SettingContainer>
        )}

        {status && !licensed && (
          <SettingContainer
            title={t("settings.license.key.title")}
            description={t("settings.license.key.description")}
            descriptionMode="inline"
            layout="stacked"
            grouped={true}
          >
            {acceptsKeys ? (
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  value={key}
                  onChange={(e) => {
                    setKey(e.target.value);
                    setError(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t("settings.license.key.placeholder")}
                  aria-label={t("settings.license.key.title")}
                  spellCheck={false}
                  autoComplete="off"
                  variant="compact"
                  className="flex-1 min-w-0 font-mono"
                />
                <Button
                  onClick={handleActivate}
                  disabled={!key.trim() || busy}
                  variant="primary"
                  size="md"
                  className="shrink-0"
                >
                  {busy
                    ? t("settings.license.key.activating")
                    : t("settings.license.key.activate")}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-ink-3">
                {t("settings.license.errors.no_public_key")}
              </p>
            )}
          </SettingContainer>
        )}

        {status?.manage_url && (
          <SettingContainer
            title={t("settings.license.manage.title")}
            description={t("settings.license.manage.description")}
            descriptionMode="inline"
            grouped={true}
          >
            <Button
              onClick={() => open(status.manage_url)}
              variant="secondary"
              size="md"
              className="inline-flex items-center gap-1.5"
            >
              {t("settings.license.manage.button")}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </SettingContainer>
        )}

        {licensed && (
          <SettingContainer
            title={t("settings.license.remove.title")}
            description={t("settings.license.remove.description")}
            descriptionMode="inline"
            grouped={true}
          >
            {confirmingRemove ? (
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleRemove}
                  disabled={busy}
                  variant="danger"
                  size="md"
                >
                  {t("settings.license.remove.confirm")}
                </Button>
                <Button
                  onClick={() => setConfirmingRemove(false)}
                  disabled={busy}
                  variant="secondary"
                  size="md"
                >
                  {t("settings.license.remove.cancel")}
                </Button>
              </div>
            ) : (
              <Button
                onClick={() => setConfirmingRemove(true)}
                variant="secondary"
                size="md"
              >
                {t("settings.license.remove.button")}
              </Button>
            )}
          </SettingContainer>
        )}

        {error && (
          <Alert variant="error" contained>
            {error}
          </Alert>
        )}
      </SettingsGroup>
    </div>
  );
};
