"use client";

import { X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import type { BackupDiffersChoice } from "@/lib/projectBackup";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { useRef } from "react";

/**
 * Asked at the end of a restore: designs of the backup that are already here, with a newer version in the backup. The
 * answer is one for all of them. Closing the window leaves them as they are. Mounted only while the question is open,
 * so the panel is measured when it appears.
 */
export function BackupDiffersDialog({ names, onAnswer }: { names: string[]; onAnswer: (choice: BackupDiffersChoice) => void }) {
  useLanguage();
  const movable = useMovablePanel<HTMLDivElement>("layerling.dashboard.backupDiffersPosition");
  // Escape answers as the X does; the window takes the focus, so that Escape and Tab reach it.
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, { onEscape: () => onAnswer("skip"), focusOnOpen: movable.panelRef });
  return (
    <section ref={dialogRef} className="dashboard-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="backup-differs-title">
      <div
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog backup-differs-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="backup-differs-title">{t("backupDiffers.title")}</strong>
          <span className="backup-differs-header-actions">
            <GuideHelpLink chapter="files" section="backingUp" />
            <button type="button" aria-label={t("backupDiffers.skip")} onClick={() => onAnswer("skip")}>
              <X size={18} />
            </button>
          </span>
        </header>
        <p>{t("backupDiffers.body", { count: names.length })}</p>
        <ul className="backup-differs-names">
          {names.map((name, index) => <li key={`${index}-${name}`}>{name}</li>)}
        </ul>
        <p>{t("backupDiffers.replaceHint")}</p>
        <div className="dashboard-confirm-actions">
          <button className="dashboard-confirm-cancel" type="button" onClick={() => onAnswer("skip")}>
            {t("backupDiffers.skip")}
          </button>
          <button className="dashboard-confirm-cancel" type="button" onClick={() => onAnswer("copy")}>
            {t("backupDiffers.copy")}
          </button>
          <button className="dashboard-confirm-save" type="button" onClick={() => onAnswer("replace")}>
            {t("backupDiffers.replace")}
          </button>
        </div>
      </div>
    </section>
  );
}
