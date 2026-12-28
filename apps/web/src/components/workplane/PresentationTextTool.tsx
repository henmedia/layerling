"use client";

import { useCallback, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDownLeft, ArrowDownRight, ArrowUpLeft, ArrowUpRight, Check, Type } from "lucide-react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { PresentationWindow } from "@/components/workplane/PresentationWindow";
import { t } from "@/lib/i18n";
import {
  DEFAULT_PRESENTATION_TEXT,
  PRESENTATION_TEXT_MAX_LENGTH,
  PRESENTATION_TEXT_PRESETS,
  presentationTextColor,
  readPresentationText,
  subscribeToPresentationText,
  writePresentationText,
  type PresentationText,
} from "@/lib/presentationText";
import { drawPresentationText, presentationTextLayout } from "@/lib/presentationTextDrawing";

const CORNERS = [
  { corner: "topLeft", label: "workspace.viewCubePositionTopLeft", Icon: ArrowUpLeft },
  { corner: "topRight", label: "workspace.viewCubePositionTopRight", Icon: ArrowUpRight },
  { corner: "bottomLeft", label: "workspace.viewCubePositionBottomLeft", Icon: ArrowDownLeft },
  { corner: "bottomRight", label: "workspace.viewCubePositionBottomRight", Icon: ArrowDownRight },
] as const;

/**
 * How far down the text has to stand on the screen so that it is not under the presentation's buttons, which are there
 * while the mouse moves; in a narrow window they take two rows and all of its width. The film has none.
 */
export function belowButtons({ x, y, width }: { x: number; y: number; width: number }, buttons: Iterable<Pick<DOMRect, "left" | "right" | "bottom">>) {
  let top = y;
  for (const { left, right, bottom } of buttons) if (left < x + width && right > x) top = Math.max(top, bottom + 10);
  return top;
}

function usePresentationText(projectId: string | null) {
  return useSyncExternalStore(subscribeToPresentationText, useCallback(() => readPresentationText(projectId), [projectId]), () => DEFAULT_PRESENTATION_TEXT);
}

/**
 * "Text" beside the presentation's turntable (Discussion #3173): a few lines about the design in a corner of the
 * presentation and of the film made there, kept with the design.
 */
export function PresentationTextTool({ projectId, open, onOpenChange }: { projectId: string | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const shown = usePresentationText(projectId);
  const [part, setPart] = useState<"color" | "box">("color");
  // What was typed stands in the field as typed: "#8a9" is a colour already, but may be on its way to "#8a949c".
  const [typed, setTyped] = useState("");
  const showId = useId();
  const change = (patch: Partial<PresentationText>) => writePresentationText(projectId, { ...readPresentationText(projectId), ...patch });
  const color = shown[part];
  const partLabel = part === "color" ? t("viewMode.textColor") : t("viewMode.textBox");
  const setColor = (next: string) => {
    const known = presentationTextColor(next);
    if (known) change({ [part]: known });
  };
  return (
    <PresentationWindow
      open={open}
      onOpenChange={onOpenChange}
      label={t("viewMode.text")}
      hint={t("viewMode.textHint")}
      icon={<Type size={16} strokeWidth={2.2} aria-hidden="true" />}
      className="view-mode-text-menu"
    >
      <label className="view-mode-text-show" htmlFor={showId}>
        <input id={showId} type="checkbox" role="switch" checked={shown.on} onChange={(event) => change({ on: event.currentTarget.checked })} />
        <span>{t("viewMode.textShow")}</span>
      </label>
      <textarea
        rows={4}
        dir="auto"
        value={shown.text}
        maxLength={PRESENTATION_TEXT_MAX_LENGTH}
        placeholder={t("viewMode.textPlaceholder")}
        aria-label={t("viewMode.text")}
        // Whoever writes wants to see it.
        onChange={(event) => change({ text: event.currentTarget.value, on: true })}
      />
      <div className="view-mode-text-row" role="group" aria-label={t("viewMode.textCorner")}>
        {CORNERS.map(({ corner, label, Icon }) => (
          <button key={corner} type="button" title={t(label)} aria-label={t(label)} aria-pressed={shown.corner === corner} onClick={() => change({ corner })}>
            <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="view-mode-text-row">
        <button type="button" aria-pressed={part === "color"} onClick={() => setPart("color")}>{t("viewMode.textColor")}</button>
        <button type="button" aria-pressed={part === "box"} onClick={() => setPart("box")}>{t("viewMode.textBox")}</button>
      </div>
      {part === "box" ? (
        <button type="button" className="view-mode-background-editor" aria-pressed={shown.box === ""} onClick={() => change({ box: shown.box ? "" : DEFAULT_PRESENTATION_TEXT.box })}>
          <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>{t("viewMode.textNoBox")}</span>
        </button>
      ) : null}
      <div className="workspace-color-presets" role="group" aria-label={t("aria.colorPresets", { name: partLabel })}>
        {PRESENTATION_TEXT_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={preset === color ? "selected" : ""}
            aria-label={t("aria.useColor", { name: partLabel, color: preset })}
            aria-pressed={preset === color}
            style={{ backgroundColor: preset }}
            onClick={() => setColor(preset)}
          />
        ))}
      </div>
      <HexColorPicker key={part} className="workspace-hex-color-picker" color={color || DEFAULT_PRESENTATION_TEXT[part]} onChange={setColor} />
      <div className="workspace-color-popover-footer view-mode-background-footer">
        <label>
          <span>HEX</span>
          <HexColorInput
            key={part}
            color={presentationTextColor(typed) === color ? typed : color}
            onChange={(next) => {
              setTyped(next);
              setColor(next);
            }}
            prefixed
            aria-label={t("aria.colorHex", { name: partLabel })}
          />
        </label>
        <GuideHelpLink section="viewMode" iconSize={16} />
      </div>
    </PresentationWindow>
  );
}

/** The text over the presentation, drawn as the film draws it. The mouse goes through it to the model. */
export function PresentationTextBox({ projectId }: { projectId: string | null }) {
  const shown = usePresentationText(projectId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [, setSize] = useState("");
  const [, setBar] = useState(0);
  useLayoutEffect(() => {
    // The full screen comes a moment after the presentation, and a zoomed page has finer pixels.
    const resized = () => setSize(`${window.innerWidth} ${window.innerHeight} ${window.devicePixelRatio}`);
    window.addEventListener("resize", resized);
    // The buttons break into rows anew when one of them says something longer.
    const bar = document.querySelector(".view-mode-exit");
    const watch = bar && typeof ResizeObserver !== "undefined" ? new ResizeObserver(([{ contentRect }]) => setBar(contentRect.height)) : null;
    if (bar) watch?.observe(bar);
    return () => {
      window.removeEventListener("resize", resized);
      watch?.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const layout = presentationTextLayout(context, shown, window.innerWidth, window.innerHeight);
    canvas.hidden = !layout;
    if (!layout) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.ceil(layout.width * ratio);
    canvas.height = Math.ceil(layout.height * ratio);
    canvas.style.width = `${layout.width}px`;
    canvas.style.height = `${layout.height}px`;
    canvas.style.left = `${layout.x}px`;
    const buttons = shown.corner.startsWith("top") ? document.querySelectorAll(".view-mode-exit > button, .view-mode-exit > div > button") : [];
    canvas.style.top = `${belowButtons(layout, Array.from(buttons, (button) => button.getBoundingClientRect()))}px`;
    context.scale(ratio, ratio);
    drawPresentationText(context, layout, shown);
  });
  return <canvas ref={canvasRef} className="presentation-text" role="img" aria-label={shown.text} hidden />;
}
