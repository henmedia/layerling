"use client";

import { X } from "lucide-react";
import { useRef } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { t } from "@/lib/i18n";
import { designSaveState, releaseLeaveGuard } from "@/lib/leaveGuard";
import type { NewerDesign } from "@/lib/newerDesignWarning";
import { useLanguage } from "@/lib/useLanguage";
import { shownVersion } from "@/lib/shownVersion.mjs";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";

/**
 * Designs of a newer layerling were opened: says what can go wrong, and stays until it is closed. Mounted only while
 * there is something to warn of, over the start page and the editor alike.
 */
export function NewerDesignDialog({ designs, current, onClose }: { designs: readonly NewerDesign[]; current: string; onClose: () => void }) {
  useLanguage();
  const movable = useMovablePanel<HTMLDivElement>("layerling.dashboard.newerDesignPosition");
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, { onEscape: onClose, focusOnOpen: movable.panelRef });
  return (
    <section ref={dialogRef} className="dashboard-confirm-overlay" role="alertdialog" aria-modal="true" aria-labelledby="newer-design-title" aria-describedby="newer-design-risk">
      <div
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog backup-differs-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="newer-design-title">{t("newerDesign.title")}</strong>
          <span className="backup-differs-header-actions">
            <GuideHelpLink chapter="files" section="importing" />
            <button type="button" aria-label={t("backups.close")} onClick={onClose}>
              <X size={18} />
            </button>
          </span>
        </header>
        <p>{t("newerDesign.body", { current: shownVersion(current) })}</p>
        <ul className="backup-differs-names">
          {designs.map((design, index) => <li key={`${index}-${design.name}`}>{design.name} (layerling {shownVersion(design.saved)})</li>)}
        </ul>
        <p id="newer-design-risk">{t("newerDesign.risk")}</p>
        <p>{t("newerDesign.advice")}</p>
        <div className="dashboard-confirm-actions">
          <button className="dashboard-confirm-cancel" type="button" onClick={() => {
            // A design not stored yet keeps the browser's own question in the way, as in the note about another tab.
            const { saving, unsaved } = designSaveState();
            if (!saving && !unsaved) releaseLeaveGuard();
            window.location.reload();
          }}>
            {t("tabs.reload")}
          </button>
          <button className="dashboard-confirm-save" type="button" onClick={onClose}>
            {t("newerDesign.anyway")}
          </button>
        </div>
      </div>
    </section>
  );
}
