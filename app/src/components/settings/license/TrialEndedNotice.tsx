import React from "react";
import { Alert } from "../../ui/Alert";
import { useLicenseStatus } from "./useLicenseStatus";

interface TrialEndedNoticeProps {
  /** Which features on this page are off, already translated. */
  message: string;
}

/** Shown on Pro settings pages once the trial is over and no key is set. */
export const TrialEndedNotice: React.FC<TrialEndedNoticeProps> = ({
  message,
}) => {
  const { status } = useLicenseStatus();

  if (status?.entitlement.kind !== "expired") return null;

  return <Alert variant="warning">{message}</Alert>;
};
