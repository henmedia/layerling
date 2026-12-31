"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Film, ImagePlay, Minimize2, RefreshCw, X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { PresentationBackground } from "@/components/workplane/PresentationBackground";
import { PresentationExplode } from "@/components/workplane/PresentationExplode";
import { PresentationTextTool } from "@/components/workplane/PresentationTextTool";
import { t } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { moveMenuFocus } from "@/lib/menuKeys";
import { PRESENTATION_SHORTCUT, PREVIEW_SHORTCUT, TURNTABLE_SHORTCUT, type ViewMode } from "@/lib/viewMode";
import type { TurnFormat } from "@/lib/turnRecording";
import { useTurnPercent, type TurnSaving } from "@/lib/useTurnRecording";

/** How long the button of the presentation stays clear after the pointer last moved, in milliseconds. */
const PRESENTATION_BUTTON_MS = 2500;

/** "Cancel (42 %)": the only part drawn again while the file is being made. */
function TurnPercent() {
  return <span>{t("viewMode.saveRunning", { percent: useTurnPercent() })}</span>;
}

/**
 * The way back from the preview and the presentation (Discussion #2858), for a tablet without keys as well: a small
 * button in the top right corner. In the presentation it fades while the pointer rests and comes back when it moves.
 * A sketch is flat and has no turntable (Discussion #2954): without `onTurntable` its button stays away, and so does
 * "Save", which makes a video or a GIF of one turn (Discussion #3031), "Explode" (Discussion #3129), "Background" (Discussion #3092) and "Text"
 * (Discussion #3173), as a sketch lies on a sheet with a colour of its own. All it has to say stands here as well: the
 * presentation hides the editor's own messages.
 */
export function ViewModeExit({ mode, onLeave, turntable, onTurntable, saving, explodeOpen = false, onExplodeOpenChange, backgroundOpen = false, onBackgroundOpenChange, textOpen = false, onTextOpenChange, projectId = null }: {
  mode: ViewMode;
  onLeave: () => void;
  turntable: boolean;
  onTurntable?: () => void;
  saving?: TurnSaving;
  explodeOpen?: boolean;
  onExplodeOpenChange?: (open: boolean) => void;
  backgroundOpen?: boolean;
  onBackgroundOpenChange?: (open: boolean) => void;
  textOpen?: boolean;
  onTextOpenChange?: (open: boolean) => void;
  /** The design the text belongs to. */
  projectId?: string | null;
}) {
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

  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuOpen = saving?.menuOpen ?? false;
  const setMenuOpen = saving?.setMenuOpen;
  useEffect(() => {
    if (!menuOpen || !setMenuOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>("[role=menu] button:not(:disabled)")?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      // The entry that had the focus is gone: back to the button, so the keys go on from there.
      if (document.activeElement === document.body) menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    };
  }, [menuOpen, setMenuOpen]);

  const canSave = mode === "presentation" && onTurntable && saving;
  const state = saving?.state ?? { phase: "idle" as const };
  const running = state.phase === "running";
  // What went wrong stands under the button until it goes by itself.
  const save = (format: TurnFormat) => void saving?.save(format).catch(() => undefined);
  // One window at a time: by the keys there is no press beside the open one that would close it.
  const openExplode = useCallback((open: boolean) => {
    if (open) {
      setMenuOpen?.(false);
      onBackgroundOpenChange?.(false);
      onTextOpenChange?.(false);
    }
    onExplodeOpenChange?.(open);
  }, [onBackgroundOpenChange, onExplodeOpenChange, onTextOpenChange, setMenuOpen]);
  const openBackground = useCallback((open: boolean) => {
    if (open) {
      setMenuOpen?.(false);
      onExplodeOpenChange?.(false);
      onTextOpenChange?.(false);
    }
    onBackgroundOpenChange?.(open);
  }, [onBackgroundOpenChange, onExplodeOpenChange, onTextOpenChange, setMenuOpen]);
  const openText = useCallback((open: boolean) => {
    if (open) {
      setMenuOpen?.(false);
      onExplodeOpenChange?.(false);
      onBackgroundOpenChange?.(false);
    }
    onTextOpenChange?.(open);
  }, [onBackgroundOpenChange, onExplodeOpenChange, onTextOpenChange, setMenuOpen]);
  const awake = Boolean(canSave && (menuOpen || state.phase !== "idle")) || explodeOpen || backgroundOpen || textOpen;
  const keys = comboLabel(mode === "presentation" ? PRESENTATION_SHORTCUT : PREVIEW_SHORTCUT);
  const label = mode === "presentation" ? t("viewMode.leavePresentation") : t("viewMode.leavePreview");
  return (
    <div className={`view-mode-exit${resting && !awake ? " resting" : ""}`}>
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
      {mode === "presentation" && onTurntable && onExplodeOpenChange ? <PresentationExplode open={explodeOpen} onOpenChange={openExplode} /> : null}
      {mode === "presentation" && onTurntable && onBackgroundOpenChange ? <PresentationBackground open={backgroundOpen} onOpenChange={openBackground} /> : null}
      {mode === "presentation" && onTurntable && onTextOpenChange ? <PresentationTextTool projectId={projectId} open={textOpen} onOpenChange={openText} /> : null}
      {canSave ? (
        <div className="view-mode-save" ref={menuRef}>
          {running ? (
            <button type="button" aria-label={t("viewMode.saveCancelHint")} title={t("viewMode.saveCancelHint")} onClick={saving.cancel}>
              <X size={16} strokeWidth={2.2} aria-hidden="true" />
              <TurnPercent />
            </button>
          ) : (
            <button type="button" aria-haspopup="menu" aria-expanded={menuOpen} title={t("viewMode.saveHint")} onClick={() => {
              onExplodeOpenChange?.(false);
              onBackgroundOpenChange?.(false);
              onTextOpenChange?.(false);
              saving.setMenuOpen(!menuOpen);
            }}>
              <Download size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>{t("viewMode.save")}</span>
            </button>
          )}
          {menuOpen && !running ? (
            <div
              className="view-mode-save-menu"
              role="menu"
              aria-label={t("viewMode.saveHint")}
              onKeyDown={(event) => {
                if (moveMenuFocus(event.currentTarget, event)) event.stopPropagation();
                // Tab goes on to the question mark, and closes the menu where it leads out of it.
                else if (event.key === "Tab" && (event.shiftKey || !event.currentTarget.querySelector("a") || (event.target as Element).closest("a"))) saving.setMenuOpen(false);
              }}
            >
              <button type="button" role="menuitem" disabled={saving.videoKind === null} onClick={() => save("video")}>
                <Film size={18} strokeWidth={2} aria-hidden="true" />
                <span>
                  <strong>{saving.videoKind ? t("viewMode.saveVideo", { format: saving.videoKind === "mp4" ? "MP4" : "WebM" }) : t("viewMode.saveVideoPlain")}</strong>
                  <small>{saving.videoKind === null ? t("viewMode.saveNoVideo") : t("viewMode.saveVideoHint")}</small>
                </span>
              </button>
              <button type="button" role="menuitem" onClick={() => save("gif")}>
                <ImagePlay size={18} strokeWidth={2} aria-hidden="true" />
                <span>
                  <strong>{t("viewMode.saveGif")}</strong>
                  <small>{t("viewMode.saveGifHint")}</small>
                </span>
              </button>
              <GuideHelpLink section="viewMode" iconSize={16} />
            </div>
          ) : null}
          <p className={`view-mode-save-note${state.phase === "failed" ? " failed" : ""}`} role="status" hidden={state.phase !== "done" && state.phase !== "failed"}>
            {state.phase === "done" || state.phase === "failed" ? state.text : ""}
          </p>
        </div>
      ) : null}
      <button type="button" title={t("viewMode.leaveHint", { keys })} onClick={onLeave}>
        <Minimize2 size={16} strokeWidth={2.2} aria-hidden="true" />
        <span>{label}</span>
      </button>
    </div>
  );
}
