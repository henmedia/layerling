"use client";

import { X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { t, tPlural } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { useRef } from "react";

/**
 * Asked before a backup by hand when designs count shapes on their card but this browser no longer holds their content
 * (#2411): the backup would keep them as empty designs, and saved over an older backup it would take the last copy of
 * them away. Closing the window backs up nothing. Mounted only while the question is open.
 */
export function BackupLostDialog({ names, onAnswer }: { names: string[]; onAnswer: (backUp: boolean) => void }) {
  useLanguage();
  const movable = useMovablePanel<HTMLDivElement>("layerling.dashboard.backupLostPosition");
  // Escape answers as the X does; the window takes the focus, so that Escape and Tab reach it.
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, { onEscape: () => onAnswer(false), focusOnOpen: movable.panelRef });
  return (
    <section ref={dialogRef} className="dashboard-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="backup-lost-title">
      <div
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog backup-differs-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="backup-lost-title">{t("backupLost.title")}</strong>
          <span className="backup-differs-header-actions">
            <GuideHelpLink chapter="files" section="backingUp" />
            <button type="button" aria-label={t("common.cancel")} onClick={() => onAnswer(false)}>
              <X size={18} />
            </button>
          </span>
        </header>
        <p>{tPlural(names.length, "backupLost.bodyOne", "backupLost.body")}</p>
        <ul className="backup-differs-names">
          {names.map((name, index) => <li key={`${index}-${name}`}>{name}</li>)}
        </ul>
        <p>{t("backupLost.hint")}</p>
        <div className="dashboard-confirm-actions">
          <button className="dashboard-confirm-cancel" type="button" onClick={() => onAnswer(false)}>
            {t("common.cancel")}
          </button>
          <button className="dashboard-confirm-save" type="button" onClick={() => onAnswer(true)}>
            {t("backupLost.anyway")}
          </button>
        </div>
      </div>
    </section>
  );
}
