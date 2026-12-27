"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, PaintBucket } from "lucide-react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { t } from "@/lib/i18n";
import {
  getPresentationBackground,
  normalizePresentationBackground,
  PRESENTATION_BACKGROUND_PRESETS,
  setPresentationBackground,
  subscribeToPresentationBackground,
} from "@/lib/presentationBackground";

/** Where the colour field starts while the presentation has the editor's background. */
const PICKER_START = "#8a949c";

/**
 * "Background" beside the presentation's turntable (Discussion #3092): a colour for the presentation and the film made
 * there, which the editor does not take over. Whether its window is open is the editor's to know, as Esc closes the
 * window first and the presentation after it.
 */
export function PresentationBackground({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const color = useSyncExternalStore(subscribeToPresentationBackground, getPresentationBackground, () => "");
  // What was typed stands in the field as typed: "#8a9" is a colour already, but may be on its way to "#8a949c".
  const [typed, setTyped] = useState("");
  const shownHex = normalizePresentationBackground(typed) === color ? typed : color;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    root?.querySelector<HTMLButtonElement>("[role=dialog] button")?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node && root?.contains(event.target))) onOpenChange(false);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      // What had the focus is gone with the window: back to the button, so the keys go on from there.
      if (document.activeElement === document.body) buttonRef.current?.focus({ preventScroll: true });
    };
  }, [onOpenChange, open]);

  const label = t("viewMode.background");
  return (
    <div className="view-mode-background" ref={rootRef}>
      <button ref={buttonRef} type="button" aria-haspopup="dialog" aria-expanded={open} title={t("viewMode.backgroundHint")} onClick={() => onOpenChange(!open)}>
        <PaintBucket size={16} strokeWidth={2.2} aria-hidden="true" />
        <span>{label}</span>
      </button>
      {open ? (
        <div
          className="view-mode-background-menu"
          role="dialog"
          aria-label={label}
          onKeyDown={(event) => {
            const field = event.target instanceof HTMLInputElement;
            if (event.key === "Escape") {
              event.stopPropagation();
              onOpenChange(false);
            } else if (event.key.startsWith("Arrow")) {
              // The arrow keys move the colour here, not the view, and Alt+left leaves no page.
              event.stopPropagation();
              if (!field || event.altKey) event.preventDefault();
            }
          }}
        >
          <button type="button" className="view-mode-background-editor" aria-pressed={color === ""} onClick={() => setPresentationBackground("")}>
            <Check size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>{t("viewMode.backgroundEditor")}</span>
          </button>
          <div className="workspace-color-presets" role="group" aria-label={t("aria.colorPresets", { name: label })}>
            {PRESENTATION_BACKGROUND_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={preset === color ? "selected" : ""}
                aria-label={t("aria.useColor", { name: label, color: preset })}
                aria-pressed={preset === color}
                style={{ backgroundColor: preset }}
                onClick={() => setPresentationBackground(preset)}
              />
            ))}
          </div>
          <HexColorPicker className="workspace-hex-color-picker" color={color || PICKER_START} onChange={setPresentationBackground} />
          <div className="workspace-color-popover-footer view-mode-background-footer">
            <label>
              <span>HEX</span>
              <HexColorInput
                color={shownHex}
                onChange={(next) => {
                  setTyped(next);
                  setPresentationBackground(next);
                }}
                prefixed
                aria-label={t("aria.colorHex", { name: label })}
              />
            </label>
            <GuideHelpLink section="viewMode" iconSize={16} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
