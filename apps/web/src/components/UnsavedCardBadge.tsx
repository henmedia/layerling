"use client";

import { AlertTriangle } from "lucide-react";
import { t } from "@/lib/i18n";

/** Persistent badge on start-page cards whose newest state lives only in this tab. */
export function UnsavedCardBadge() {
  return (
    <span
      className="project-card-unsaved"
      data-testid="project-card-unsaved"
      title={t("dashboard.unsavedBadgeTitle")}
    >
      <AlertTriangle size={12} strokeWidth={2.3} aria-hidden="true" />
      <span>{t("dashboard.unsavedBadge")}</span>
    </span>
  );
}
