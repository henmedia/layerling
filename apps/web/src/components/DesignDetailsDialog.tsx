"use client";

import { X } from "lucide-react";
import { useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { DESIGN_DESCRIPTION_MAX_LENGTH } from "@/lib/designDescription";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";

/**
 * A design's name and its description in one window (Discussion #2998): they were two entries of the card's menu with a
 * window each, so naming a design and noting what it is took two rounds. Opened from the menu of a card on the start page
 * and from the button beside the name in the editor. Mounted only while it is open; an empty name is not taken.
 * A name longer than `nameLimit` (an imported file's, a server design's) that was left as it is goes to `onSave` empty,
 * which leaves it alone: cut to the limit, the design and its file on the server got another name with a new description.
 */
export function DesignDetailsDialog({ name, nameLimit, description, onSave, onClose }: {
  name: string;
  nameLimit: number;
  description: string;
  onSave: (name: string, description: string) => void;
  onClose: () => void;
}) {
  useLanguage();
  const [nameDraft, setNameDraft] = useState(name);
  const [descriptionDraft, setDescriptionDraft] = useState(description);
  const movable = useMovablePanel<HTMLFormElement>("layerling.dashboard.designDetailsPosition", {
    floatingStyle: { position: "absolute", margin: 0 },
  });
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, { onEscape: onClose, focusOnOpen: movable.panelRef });
  const save = () => {
    if (nameDraft.trim()) onSave(nameDraft === name && name.length > nameLimit ? "" : nameDraft, descriptionDraft);
  };
  return (
    <section ref={dialogRef} className="dashboard-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="design-details-title">
      <form
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog dashboard-rename-dialog dashboard-description-dialog design-details-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="design-details-title">{t("dashboard.nameAndDescription")}</strong>
          <GuideHelpLink chapter="files" section="backingUp" iconSize={16} />
          <button type="button" aria-label={t("confirm.cancel")} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <label>
          <span>{t("confirm.projectName")}</span>
          <input
            autoFocus
            maxLength={nameLimit}
            value={nameDraft}
            onChange={(event) => setNameDraft(event.currentTarget.value)}
          />
        </label>
        <label>
          <span>{t("dashboard.descriptionLabel")}</span>
          <textarea
            rows={8}
            maxLength={DESIGN_DESCRIPTION_MAX_LENGTH}
            value={descriptionDraft}
            placeholder={t("dashboard.descriptionPlaceholder")}
            onChange={(event) => setDescriptionDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              // Enter starts a new line; Ctrl+Enter saves.
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                save();
              }
            }}
          />
        </label>
        <p className="dashboard-description-hint">{t("dashboard.descriptionMarkdownHint")}</p>
        <div className="dashboard-confirm-actions">
          <button className="dashboard-confirm-cancel" type="button" onClick={onClose}>
            {t("confirm.cancel")}
          </button>
          <button className="dashboard-confirm-save" type="submit" disabled={!nameDraft.trim()}>
            {t("common.save")}
          </button>
        </div>
      </form>
    </section>
  );
}
