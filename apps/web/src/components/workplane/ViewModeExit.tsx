"use client";

import { useEffect, useState } from "react";
import { Minimize2, RefreshCw } from "lucide-react";
import { t } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { PRESENTATION_SHORTCUT, PREVIEW_SHORTCUT, TURNTABLE_SHORTCUT, type ViewMode } from "@/lib/viewMode";

/** How long the button of the presentation stays clear after the pointer last moved, in milliseconds. */
const PRESENTATION_BUTTON_MS = 2500;

/**
 * The way back from the preview and the presentation (Discussion #2858), for a tablet without keys as well: a small
 * button in the top right corner. In the presentation it fades while the pointer rests and comes back when it moves.
 * A sketch is flat and has no turntable (Discussion #2954): without `onTurntable` its button stays away.
 */
export function ViewModeExit({ mode, onLeave, turntable, onTurntable }: { mode: ViewMode; onLeave: () => void; turntable: boolean; onTurntable?: () => void }) {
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
    <div className={`view-mode-exit${resting ? " resting" : ""}`}>
      {mode === "presentation" && onTurntable ? (
        <button
          type="button"
          className={turntable ? "active" : undefined}
          aria-pressed={turntable}
          title={t("viewMode.turntableHint", { keys: comboLabel(TURNTABLE_SHORTCUT) })}
          onClick={onTurntable}
        >
          <RefreshCw size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>{t("viewMode.turntable")}</span>
        </button>
      ) : null}
      <button type="button" title={t("viewMode.leaveHint", { keys })} onClick={onLeave}>
        <Minimize2 size={16} strokeWidth={2.2} aria-hidden="true" />
        <span>{label}</span>
      </button>
    </div>
  );
}
