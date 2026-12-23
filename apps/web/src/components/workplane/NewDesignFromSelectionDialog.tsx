"use client";

import { sliceStartSafe } from "@/lib/exportNames";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { editorWindowHome } from "@/lib/editorKeyTargets";
import { t, tPlural } from "@/lib/i18n";
import { NEW_DESIGN_NAME_LIMIT } from "@/lib/newDesignFromSelection";
import { useLanguage } from "@/lib/useLanguage";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";

/**
 * Small movable dialog asking for the name of a new design made from the current
 * selection (Discussion #2500). Prefilled and selected so Enter creates right
 * away or typing replaces it; Escape cancels; editor shortcuts stay held while open.
 */
export function NewDesignFromSelectionDialog({
  initialName,
  count,
  busy,
  onConfirm,
  onCancel,
}: {
  initialName: string;
  count: number;
  busy: boolean;
  onConfirm: (name: string) => void;
  onCancel: () => void;
}) {
  useLanguage();
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(sliceStartSafe(initialName, NEW_DESIGN_NAME_LIMIT));
  const movable = useMovablePanel<HTMLFormElement>("layerling.editor.newFromSelectionPosition", {
    floatingStyle: { position: "absolute", margin: 0 },
  });

  useModalDialog(dialogRef, {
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
      }}
    >
      <form
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog dashboard-rename-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!trimmed || busy) return;
          onConfirm(trimmed);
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
        <p>{tPlural(count, "newFromSelection.bodyOne", "newFromSelection.body")}</p>
        <label>
          <span>{t("confirm.projectName")}</span>
          <input
            ref={inputRef}
            maxLength={NEW_DESIGN_NAME_LIMIT}
            value={name}
            disabled={busy}
            onChange={(event) => setName(event.currentTarget.value)}
            aria-label={t("confirm.projectName")}
            data-testid="new-from-selection-input"
          />
        </label>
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
