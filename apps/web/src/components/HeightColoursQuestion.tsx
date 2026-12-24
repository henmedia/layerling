"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { shownNumber, t } from "@/lib/i18n";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { currentLengthUnitLabel, formatLengthMm } from "@/lib/measurementUnits";
import type { HeightColourQuestion } from "@/lib/modelImport";

/**
 * The question a 3MF with colour changes by height brings (Discussion #2108): cut it at those heights into a body per
 * colour, or keep it in one piece as before. `ask` waits for the answer; `dialog` is put in the page while it is asked.
 * Escape and the close button keep it in one piece.
 */
export function useHeightColoursQuestion() {
  const [pending, setPending] = useState<{ question: HeightColourQuestion; resolve: (cut: boolean) => void } | null>(null);
  const pendingRef = useRef<{ question: HeightColourQuestion; resolve: (cut: boolean) => void } | null>(null);
  pendingRef.current = pending;

  useEffect(() => () => {
    pendingRef.current?.resolve(false);
    pendingRef.current = null;
  }, []);

  const ask = useCallback((question: HeightColourQuestion) => new Promise<boolean>((resolve) => {
    pendingRef.current?.resolve(false);
    const next = { question, resolve };
    pendingRef.current = next;
    setPending(next);
  }), []);
  const answer = (cut: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(cut);
  };
  const dialog = pending ? <HeightColoursDialog question={pending.question} onAnswer={answer} /> : null;
  return { ask, dialog };
}

/**
 * The question itself, mounted only while it is asked: it can be moved by its title bar like the other windows, keeps
 * Tab inside, and Escape answers "keep" also after a click on the dimmed page round it (round 35).
 */
function HeightColoursDialog({ question, onAnswer }: { question: HeightColourQuestion; onAnswer: (cut: boolean) => void }) {
  const movable = useMovablePanel<HTMLDivElement>("layerling.heightColoursPosition");
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, { onEscape: () => onAnswer(false), ownEscapeInside: true });
  const heights = question.heights.map((height) => `${shownNumber(formatLengthMm(height, 2).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ""))} ${currentLengthUnitLabel()}`).join(", ");
  return (
    <section
      ref={dialogRef}
      className="dashboard-confirm-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="height-colours-title"
      aria-describedby="height-colours-body"
      onKeyDown={(event) => {
        // No key reaches the editor behind the question.
        event.stopPropagation();
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        markEscapeHandled(event.nativeEvent);
        onAnswer(false);
      }}
    >
      <div
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog height-colours-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="height-colours-title">{t("heightColours.title")}</strong>
          <GuideHelpLink chapter="files" section="importing" />
          <button type="button" aria-label={t("heightColours.keep")} onClick={() => onAnswer(false)}>
            <X size={18} />
          </button>
        </header>
        <p id="height-colours-body">{t("heightColours.ask", { name: question.fileName, heights })}</p>
        <div className="height-colours-swatches" aria-hidden="true">
          {question.colors.map((color, index) => (
            <span key={`${color}-${index}`} className="height-colours-swatch" style={{ backgroundColor: color }} />
          ))}
        </div>
        <div className="dashboard-confirm-actions">
          <button className="dashboard-confirm-cancel" type="button" data-testid="height-colours-keep" onClick={() => onAnswer(false)}>
            {t("heightColours.keep")}
          </button>
          <button className="dashboard-confirm-save" type="button" autoFocus data-testid="height-colours-cut" onClick={() => onAnswer(true)}>
            {t("heightColours.cut")}
          </button>
        </div>
      </div>
    </section>
  );
}
