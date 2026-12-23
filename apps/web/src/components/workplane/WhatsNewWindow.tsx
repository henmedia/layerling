"use client";

import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { WhatsNewList, WhatsNewNote } from "@/components/WhatsNewCard";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { t } from "@/lib/i18n";
import { isSaveShortcut } from "@/lib/keyPressed";
import { LYL_CREATED_WITH_VERSION } from "@/lib/lylConstants";
import { useLanguage } from "@/lib/useLanguage";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { useWhatsNewEntries } from "@/lib/useWhatsNew";
import { latestWhatsNew, whatsNewBefore } from "@/lib/whatsNew";

/**
 * The list of updates inside the editor (Discussion #1530): the cards the start page shows, newest version first,
 * and below them a button for the versions before. On the start page the list came only after leaving the design,
 * so reading about a new tool and trying it meant leaving and opening the design again and again.
 *
 * Unlike the guide it is not modal: there is no backdrop and the editor stays usable around it, so the list can
 * stay open beside the part while a new tool is tried. Keys typed while the window has the focus stay in it (the
 * editor and the viewport listen on the window); a click into the view takes the focus back to the editor. It is
 * moved by its title bar and remembered where it stood, like every panel. Opening it does not touch the version
 * the start page remembers as seen: that stays the start page's card.
 */
export function WhatsNewWindow({ onClose }: { onClose: () => void }) {
  useLanguage();
  const { all, status } = useWhatsNewEntries();
  const entries = useMemo(() => latestWhatsNew(LYL_CREATED_WITH_VERSION, all), [all]);
  const [showEarlier, setShowEarlier] = useState(false);
  const oldestShown = entries[entries.length - 1]?.version;
  const earlier = useMemo(() => (oldestShown ? whatsNewBefore(oldestShown, all) : []), [oldestShown, all]);
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.whatsNewPosition", { floatingStyle: { position: "absolute", margin: 0 } });
  const cardRef = movable.panelRef;
  const title = t("whatsNew.footerLink");

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const previousFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    card.focus({ preventScroll: true });
    // Native listener so stopPropagation keeps keys from reaching the editor/viewport on window,
    // and Escape is marked handled so nothing behind the window also closes or clears selection.
    const onKeyDown = (event: KeyboardEvent) => {
      if (isSaveShortcut(event)) return;
      event.stopPropagation();
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        markEscapeHandled(event);
        onCloseRef.current();
      }
    };
    card.addEventListener("keydown", onKeyDown);
    return () => {
      card.removeEventListener("keydown", onKeyDown);
      const now = document.activeElement;
      if (previousFocus?.isConnected && (!now || now === document.body || card.contains(now))) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [cardRef]);

  return (
    <div
      className="workspace-modal shortcuts-modal whats-new-window"
      role="dialog"
      aria-label={title}
    >
      <div
        className={`workspace-modal-card shortcuts-modal-card ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        ref={cardRef}
        style={movable.style}
        tabIndex={-1}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className="workspace-modal-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong>{title}</strong>
          <GuideHelpLink section="whatsNew" />
          <button aria-label={t("panel.close", { title })} title={t("panel.close", { title })} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="workspace-modal-content">
          <div className="workspace-modal-body whats-new-window-body">
            <WhatsNewNote />
            {status === "loading" ? <p aria-live="polite">{t("whatsNew.loading")}</p> : null}
            {status === "failed" ? <p aria-live="polite">{t("whatsNew.unavailable")}</p> : null}
            <WhatsNewList entries={entries} />
            {showEarlier && earlier.length > 0 ? (
              <>
                <h3 className="whats-new-earlier-heading">{t("whatsNew.earlierHeading")}</h3>
                <WhatsNewList entries={earlier} />
              </>
            ) : null}
          </div>
          {earlier.length > 0 && !showEarlier ? (
            <div className="workspace-modal-footer whats-new-window-footer">
              <button
                className="whats-new-earlier"
                type="button"
                onClick={() => {
                  // The button goes, and with it the focus went to the page: Escape no longer closed the window.
                  cardRef.current?.focus({ preventScroll: true });
                  setShowEarlier(true);
                }}
              >
                {t("whatsNew.earlier", { count: earlier.length })}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
