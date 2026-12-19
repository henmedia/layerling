"use client";

import { useEffect, useState } from "react";
import { Minimize2 } from "lucide-react";
import { t } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { PRESENTATION_SHORTCUT, PREVIEW_SHORTCUT, type ViewMode } from "@/lib/viewMode";

/** How long the button of the presentation stays clear after the pointer last moved, in milliseconds. */
const PRESENTATION_BUTTON_MS = 2500;

/**
 * The way back from the preview and the presentation (Discussion #2858), for a tablet without keys as well: a small
 * button in the top right corner. In the presentation it fades while the pointer rests and comes back when it moves.
 */
export function ViewModeExit({ mode, onLeave }: { mode: ViewMode; onLeave: () => void }) {
  const [resting, setResting] = useState(false);

  useEffect(() => {
    setResting(false);
    if (mode !== "presentation") return;
    let timer = window.setTimeout(() => setResting(true), PRESENTATION_BUTTON_MS);
    const wake = () => {
      setResting(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setResting(true), PRESENTATION_BUTTON_MS);
    };
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("pointerdown", wake, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
    };
  }, [mode]);

  const keys = comboLabel(mode === "presentation" ? PRESENTATION_SHORTCUT : PREVIEW_SHORTCUT);
  const label = mode === "presentation" ? t("viewMode.leavePresentation") : t("viewMode.leavePreview");
  return (
    <button
      type="button"
      className={`view-mode-exit${resting ? " resting" : ""}`}
      title={t("viewMode.leaveHint", { keys })}
      onClick={onLeave}
    >
      <Minimize2 size={16} strokeWidth={2.2} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
