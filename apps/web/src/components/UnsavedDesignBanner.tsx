"use client";

import { ChevronDown, ChevronUp, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import { modalHoldsKeys } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { t } from "@/lib/i18n";
import type { SaveFailureKind } from "@/lib/saveFailureDiagnosis";
import { useLanguage } from "@/lib/useLanguage";
import { useMovablePanel } from "@/lib/useMovablePanel";

/** Where the stylesheet docks the folded strip: right of the touch button and of a view cube in the lower left. */
function foldedLeft(areaWidth: number) {
  if (areaWidth >= 641 && document.documentElement.dataset.viewCubePosition === "bottom-left") return 100;
  if (document.querySelector(".layerling-editor .touch-multi-select")) return 84;
  return 16;
}

/** Room the open plate bar takes at the foot of the view, matching `--plate-bar-room` in globals.css. */
function plateBarRoom() {
  const fromCss = Number.parseFloat(getComputedStyle(document.body).getPropertyValue("--plate-bar-room"));
  if (Number.isFinite(fromCss) && fromCss > 0) return fromCss;
  return document.querySelector(".plate-bar") ? 54 : 0;
}

export type UnsavedDesign = { message: string; kind: SaveFailureKind; detail: string; writeRefused?: boolean };

/**
 * The red note "This design is not saved". It stays while saving fails, as the newest changes are only in this tab. It
 * lay in the middle of the work area and could not be put away (Facebook, RD Evans and Helie Gibbs, 05.12.2026), so it
 * folds to a small strip in the corner and moves by its title bar like every other window. A different reason brings it
 * back open: folded away, it stays folded for the same reason only.
 */
export function UnsavedDesignBanner({ unsaved, historyLength, onDeleteHistory, onSaveCopy, savingCopy = false }: {
  unsaved: UnsavedDesign;
  historyLength: number;
  onDeleteHistory: () => void;
  /** Downloads the design as it is now, without its history, as a LYL file. */
  onSaveCopy?: () => void;
  /** A save is running: the button waits for it. */
  savingCopy?: boolean;
}) {
  useLanguage();
  // Folded or not changes where the stylesheet docks the note; dropping it near that spot docks it again.
  const foldedRef = useRef(false);
  const heightRef = useRef<() => number>(() => 0);
  const movable = useMovablePanel<HTMLDivElement>("layerling.unsavedDesignBannerPosition", {
    // Moved, the panel is placed by its own left and top: the bottom edge gives way.
    floatingStyle: { right: "auto", bottom: "auto" },
    // Fixed to the window, the panel has no offset parent: the window is its area.
    area: () => document.documentElement,
    dockedAt: (area, panel) => {
      const top = area.height - (foldedRef.current ? 42 : 140) - plateBarRoom() - heightRef.current();
      // The folded strip's dock stays within what the window lets the panel reach, as the docked strip is wider once it floats.
      return { left: foldedRef.current ? Math.min(foldedLeft(area.width), Math.max(0, area.width - panel.width)) : Math.max(16, (area.width - panel.width) / 2), top };
    },
    keepInside: true,
    watchSize: true,
  });
  heightRef.current = () => movable.panelRef.current?.offsetHeight ?? 0;
  // Asked before the history goes, as the History view asks.
  const [deleteAsked, setDeleteAsked] = useState(false);
  const deleteHistoryBtnRef = useRef<HTMLButtonElement>(null);
  const restoreDeleteFocusRef = useRef(false);
  // What was folded away: the reason, not the wording alone, since the browser's own words fill in a moment later.
  const reason = unsaved.writeRefused ? "writeRefused" : unsaved.kind;
  const [foldedFor, setFoldedFor] = useState<string | null>(null);
  const folded = foldedFor === reason;
  foldedRef.current = folded;
  // Folded for one reason, opened by another: it does not fold itself when the first one comes back.
  useEffect(() => {
    if (foldedFor !== null && foldedFor !== reason) setFoldedFor(null);
  }, [foldedFor, reason]);

  const shown = unsaved.writeRefused ? t("notice.storageBroken", { backupAll: t("dashboard.backupAll") }) : unsaved.message;
  const lighter = unsaved.kind === "outOfMemory" || unsaved.kind === "tooLarge" || unsaved.kind === "partTooLarge";
  // Don't offer to discard undo steps while the independent write test is pending.
  const mayBenefitFromTrim = unsaved.kind === "storageFull" ? unsaved.writeRefused === false : lighter && unsaved.kind !== "partTooLarge";
  const canDeleteHistory = mayBenefitFromTrim && !unsaved.writeRefused && historyLength > 1;
  useEffect(() => {
    if (!canDeleteHistory && deleteAsked) setDeleteAsked(false);
  }, [canDeleteHistory, deleteAsked]);
  useEffect(() => {
    if (!deleteAsked || !canDeleteHistory) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || escapeWasHandled(event) || modalHoldsKeys()) return;
      event.preventDefault();
      event.stopPropagation();
      markEscapeHandled(event);
      restoreDeleteFocusRef.current = true;
      setDeleteAsked(false);
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [deleteAsked, canDeleteHistory]);
  useEffect(() => {
    if (deleteAsked || !restoreDeleteFocusRef.current) return;
    restoreDeleteFocusRef.current = false;
    deleteHistoryBtnRef.current?.focus({ preventScroll: true });
  }, [deleteAsked, canDeleteHistory]);
  const classes = `unsaved-design-banner${folded ? " folded" : ""}${movable.moved ? " floating" : ""}${movable.dragging ? " moving" : ""}`;

  if (folded) {
    return (
      <div ref={movable.panelRef} className={classes} style={movable.style} role="alert">
        <header className="unsaved-design-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong>{t("notice.designNotSavedTitle")}</strong>
          <button
            type="button"
            className="unsaved-design-fold"
            data-testid="unsaved-design-unfold"
            aria-label={t("notice.designNotSavedUnfold")}
            title={t("notice.designNotSavedUnfold")}
            onClick={() => setFoldedFor(null)}
          >
            <ChevronUp size={16} aria-hidden="true" />
          </button>
        </header>
      </div>
    );
  }

  return (
    <div ref={movable.panelRef} className={classes} style={movable.style} role="alert">
      <header className="unsaved-design-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
        <strong>{t("notice.designNotSavedTitle")}</strong>
        <button
          type="button"
          className="unsaved-design-fold"
          data-testid="unsaved-design-fold"
          aria-label={t("notice.designNotSavedFold")}
          title={t("notice.designNotSavedFold")}
          onClick={() => {
            setDeleteAsked(false);
            setFoldedFor(reason);
          }}
        >
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </header>
      {/* Both lead to their own answer in the FAQ (Facebook, 29.11.2026); NoticeHelpLink is this note's question mark, a GuideHelpLink to the FAQ. */}
      <span>{shown} <NoticeHelpLink message={shown} /></span>
      {/* Lighter meshes help only where size or memory was the reason; a design of a few plates is refused all the same (#1639). */}
      <span>{t(lighter ? "notice.designNotSavedHint" : "notice.designNotSavedHintCopy")}</span>
      {/* The history goes from here, without the History view: opening that on a design this heavy could take the
          tab down, and the earlier steps are what fills the memory (it asks first, as the History view does). */}
      {deleteAsked && canDeleteHistory ? (
        <div className="unsaved-design-actions" role="alertdialog" aria-labelledby="unsaved-delete-title" aria-describedby="unsaved-delete-body">
          <strong id="unsaved-delete-title">{t("historyView.deleteTitle")}</strong>
          <span id="unsaved-delete-body">{t("historyView.deleteBody")}</span>
          <div className="unsaved-design-buttons">
            <button type="button" autoFocus onClick={() => { restoreDeleteFocusRef.current = true; setDeleteAsked(false); }}>{t("common.cancel")}</button>
            <button
              type="button"
              className="danger"
              data-testid="unsaved-design-confirm-delete-history"
              onClick={() => {
                setDeleteAsked(false);
                onDeleteHistory();
              }}
            >
              {t("historyView.deleteConfirm")}
            </button>
          </div>
        </div>
      ) : onSaveCopy || canDeleteHistory ? (
        <div className="unsaved-design-buttons">
          {/* The way out that always works (Facebook user group, 16.12.2026): the note said "keep a copy with Export",
              but had no button for it, and where the browser's storage itself is full, deleting the history frees
              nothing. The copy leaves the history out, so it is small, and goes to the disk, not into the browser. */}
          {onSaveCopy ? (
            <button
              type="button"
              className="primary"
              data-testid="unsaved-design-save-copy"
              disabled={savingCopy}
              aria-busy={savingCopy || undefined}
              onClick={onSaveCopy}
            >
              <Download size={15} aria-hidden="true" />
              {t("notice.designNotSavedSaveCopy")}
            </button>
          ) : null}
          {canDeleteHistory ? (
            <button
              ref={deleteHistoryBtnRef}
              type="button"
              className={onSaveCopy ? "secondary" : undefined}
              data-testid="unsaved-design-delete-history"
              title={t("historyView.deleteHint")}
              onClick={() => setDeleteAsked(true)}
            >
              {t("historyView.delete")}
            </button>
          ) : null}
        </div>
      ) : null}
      {onSaveCopy && !(deleteAsked && canDeleteHistory) ? <small className="unsaved-design-copy-hint">{t("notice.designNotSavedSaveCopyHint")}</small> : null}
      {unsaved.detail ? <small className="unsaved-design-detail">{t("notice.designNotSavedDetail", { detail: unsaved.detail })}</small> : null}
    </div>
  );
}
