"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, PaintBucket } from "lucide-react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { PresentationWindow } from "@/components/workplane/PresentationWindow";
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
 * there, which the editor does not take over.
 */
export function PresentationBackground({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const color = useSyncExternalStore(subscribeToPresentationBackground, getPresentationBackground, () => "");
  // What was typed stands in the field as typed: "#8a9" is a colour already, but may be on its way to "#8a949c".
  const [typed, setTyped] = useState("");
  const shownHex = normalizePresentationBackground(typed) === color ? typed : color;
  const label = t("viewMode.background");
  return (
    <PresentationWindow
      open={open}
      onOpenChange={onOpenChange}
      label={label}
      hint={t("viewMode.backgroundHint")}
      icon={<PaintBucket size={16} strokeWidth={2.2} aria-hidden="true" />}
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
    </PresentationWindow>
  );
}
