"use client";

import { sliceStartSafe } from "@/lib/exportNames";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { editorWindowHome } from "@/lib/editorKeyTargets";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { t, tPlural } from "@/lib/i18n";
import { NEW_DESIGN_NAME_LIMIT, newDesignFromSelectionBodyKeys } from "@/lib/newDesignFromSelection";
import { useLanguage } from "@/lib/useLanguage";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";

/**
 * Small movable dialog asking for the name of a new design made from the current
 * selection (Discussions #2500, #3191). Prefilled and selected so Enter creates right
 * away or typing replaces it; Escape cancels; editor shortcuts stay held while open.
 */
export function NewDesignFromSelectionDialog({
  initialName,
  count,
  removeCount = count,
  busy,
  defaultOpen = false,
  canOpen = true,
  removeDisabledReason = null,
  problem = null,
  onClearProblem,
  onConfirm,
  onCancel,
}: {
  initialName: string;
  count: number;
  /** Number of objects copied and removed when "Remove from this design" is ticked (includes unlocked U-channel lids). */
  removeCount?: number;
  busy: boolean;
  /** Whether "Open the new design right away" starts ticked (true from the plus button, false otherwise). */
  defaultOpen?: boolean;
  /** Whether opening the new design right away is available (false in embedded or framed editors). */
  canOpen?: boolean;
  /** Why "Remove from this design" cannot be used right now (for example while a group is open for editing). */
  removeDisabledReason?: string | null;
  /** Refusal message shown inline when confirming was refused (for example a locked selection with Remove). */
  problem?: string | null;
  onClearProblem?: () => void;
  onConfirm: (name: string, options: { open: boolean; remove: boolean }) => void;
  onCancel: () => void;
}) {
  useLanguage();
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(sliceStartSafe(initialName, NEW_DESIGN_NAME_LIMIT));
  const [openRightAway, setOpenRightAway] = useState(Boolean(defaultOpen && canOpen));
  // Always starts unticked; never remembered across openings.
  const [removeFromCurrent, setRemoveFromCurrent] = useState(false);
  const movable = useMovablePanel<HTMLFormElement>("layerling.editor.newFromSelectionPosition", {
    floatingStyle: { position: "absolute", margin: 0 },
  });

  const effectiveOpen = canOpen && openRightAway;
  const effectiveRemove = !removeDisabledReason && removeFromCurrent;
  const displayedCount = effectiveRemove ? removeCount : count;
  const bodyKeys = newDesignFromSelectionBodyKeys(effectiveOpen, effectiveRemove);
  const bodyText = bodyKeys.kind === "default"
    ? tPlural(displayedCount, bodyKeys.one, bodyKeys.many)
    : `${tPlural(displayedCount, bodyKeys.one, bodyKeys.many)} ${t(bodyKeys.effect)}`;

  useModalDialog(dialogRef, {
    ownEscapeInside: true,
    onEscape: () => {
      if (!busy) onCancel();
    },
  });

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <section
      ref={dialogRef}
      className="dashboard-confirm-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="new-from-selection-dialog"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape" && !event.nativeEvent.isComposing && event.keyCode !== 229) {
          event.preventDefault();
          event.nativeEvent.stopPropagation();
          markEscapeHandled(event.nativeEvent);
          if (!busy) onCancel();
        }
      }}
    >
      <form
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog dashboard-rename-dialog new-from-selection-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!trimmed || busy) return;
          onConfirm(trimmed, { open: effectiveOpen, remove: effectiveRemove });
        }}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id={titleId}>{t("newFromSelection.title")}</strong>
          <GuideHelpLink section="newFromSelection" iconSize={16} />
          <button
            type="button"
            aria-label={t("confirm.cancel")}
            disabled={busy}
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </header>
        <p>{bodyText}</p>
        <label>
          <span>{t("confirm.projectName")}</span>
          <input
            ref={inputRef}
            maxLength={NEW_DESIGN_NAME_LIMIT}
            value={name}
            disabled={busy}
            onChange={(event) => {
              setName(event.currentTarget.value);
              onClearProblem?.();
            }}
            aria-label={t("confirm.projectName")}
            data-testid="new-from-selection-input"
          />
        </label>
        <div className="new-from-selection-options">
          {canOpen ? (
            <label className="new-from-selection-option">
              <input
                type="checkbox"
                checked={effectiveOpen}
                disabled={busy}
                onChange={(event) => {
                  setOpenRightAway(event.currentTarget.checked);
                  onClearProblem?.();
                }}
                data-testid="new-from-selection-open"
              />
              <span>{t("newFromSelection.openRightAway")}</span>
            </label>
          ) : null}
          <label
            className={`new-from-selection-option${removeDisabledReason ? " disabled" : ""}`}
            title={removeDisabledReason ?? undefined}
          >
            <input
              type="checkbox"
              checked={effectiveRemove}
              disabled={busy || Boolean(removeDisabledReason)}
              onChange={(event) => {
                setRemoveFromCurrent(event.currentTarget.checked);
                onClearProblem?.();
              }}
              data-testid="new-from-selection-remove"
            />
            <span>{t("newFromSelection.removeFromCurrent")}</span>
          </label>
          {removeDisabledReason ? (
            <p className="new-from-selection-option-note">{removeDisabledReason}</p>
          ) : null}
          {problem ? (
            <p className="dashboard-dialog-problem" role="alert" data-testid="new-from-selection-problem">{problem}</p>
          ) : null}
        </div>
        <div className="dashboard-confirm-actions">
          <button
            className="dashboard-confirm-cancel"
            type="button"
            disabled={busy}
            onClick={onCancel}
          >
            {t("confirm.cancel")}
          </button>
          <button
            className="dashboard-confirm-save"
            type="submit"
            disabled={busy || !name.trim()}
            data-testid="new-from-selection-confirm"
          >
            {t("newFromSelection.create")}
          </button>
        </div>
      </form>
    </section>,
    editorWindowHome(),
  );
}
