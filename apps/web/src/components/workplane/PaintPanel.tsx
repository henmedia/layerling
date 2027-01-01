"use client";

import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { Check, Eraser, Pipette, Spline, X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { t } from "@/lib/i18n";
import { SOLID_COLORS } from "@/lib/solidColors";
import { PAINT_MAX_ANGLE, PAINT_MAX_GAP_AREA, PAINT_MIN_ANGLE, PAINT_MIN_BAND, PAINT_MIN_DIAMETER, PAINT_MIN_GAP_AREA, PAINT_MIRROR_AXES, PAINT_SMOOTH_MAX_ANGLE, PAINT_SMOOTH_MAX_STRENGTH, PAINT_SMOOTH_MIN_ANGLE, PAINT_SMOOTH_MIN_STRENGTH, type PaintMirrorAxis, type PaintToolMode, type PaintToolSettings } from "@/lib/paint";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const MODES: readonly PaintToolMode[] = ["fill", "circle", "brush", "height", "lasso", "magnet", "smooth"];
const MIRROR_SETTING: Record<PaintMirrorAxis, "mirrorX" | "mirrorY" | "mirrorZ"> = { x: "mirrorX", y: "mirrorY", z: "mirrorZ" };

/**
 * "Paint" (paint.ts): colours on parts of the body's surface, for printing in several colours. The panel
 * holds the tool, the colour and the eraser; the strokes themselves are made in the view, a click for a
 * fill or a circle, a line drawn with the button held for the brush, a shape drawn round the place for the
 * lasso, clicks along the body's edges for the magnetic lasso. Each stroke is a step of the history, so
 * Undo takes the last one back; "Clear all" takes them all off at once. A colour is picked from the palette or off a
 * body in the view, and one the bodies show is replaced everywhere at once (Discussion #3232).
 *
 * "Smooth borders" is a tool among them that paints nothing: the borders between the colours, where they run in steps or
 * waves, become smooth lines, under its brush or all at once; the view shows the new lines before anything is laid. With
 * the mirror on, every stroke is laid on the other side of the body too (paintMirror.ts).
 */
export function PaintPanel({
  targetName,
  bodies = 1,
  settings,
  picking = false,
  colors,
  shownColors = [],
  strokes,
  wholeFaces,
  bodyHeight,
  workspace,
  onChange,
  onPickColor,
  onReplaceColor,
  onClear,
  onFillGaps,
  onSmoothAll,
  onPaintBand,
  onClose,
}: {
  targetName: string;
  /** How many bodies are painted at once. */
  bodies?: number;
  settings: PaintToolSettings;
  /** The next click in the view takes the colour a body shows there, instead of painting. */
  picking?: boolean;
  /** The colours to offer: the design's own and those painted with before; the basic colours follow under them. */
  colors: readonly string[];
  /** The colours the painted bodies show, their own among them: each can be replaced. */
  shownColors?: readonly string[];
  /** How many strokes the bodies carry together. */
  strokes: number;
  /** The body's mesh is not closed: its circles and lassos colour whole triangles instead of being cut in. */
  wholeFaces: boolean;
  /** How far the bodies reach from their lowest point to their highest, in mm: where a band can lie. */
  bodyHeight: number;
  workspace: WorkplaneWorkspaceSettings;
  onChange: (patch: Partial<PaintToolSettings>) => void;
  /** Picks a colour off a body in the view, or stops waiting for that click. */
  onPickColor: () => void;
  /** Turns a colour the bodies show into another one, everywhere on them. */
  onReplaceColor: (from: string, to: string) => void;
  onClear: () => void;
  /** Fill gaps: a stroke that gives specks smaller than the area set the colour round them. */
  onFillGaps: () => void;
  /** Smooth borders, all of them at once: a stroke that smooths every border of the bodies. */
  onSmoothAll: () => void;
  /** Height band: lays it at the height set, without a click on the body. */
  onPaintBand: () => void;
  onClose: () => void;
}) {
  useLanguage();
  const title = t("paint.title");
  const colorInputRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const smoothing = settings.mode === "smooth";
  // The browser's picker reports every movement; the colour counts when it is closed (the change event), as on the colour card.
  // The tool that smooths shows no colours: coming back from it, the picker is a new one and is listened to anew.
  useEffect(() => {
    const input = colorInputRef.current;
    if (!input) return;
    const commit = () => changeRef.current({ color: input.value, erase: false });
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [smoothing]);
  useEffect(() => {
    const input = colorInputRef.current;
    if (input && input.value.toLowerCase() !== settings.color.toLowerCase()) input.value = settings.color;
  }, [settings.color, smoothing]);
  // The brush that smooths has no colour, so no eraser either.
  const hint = picking ? t("paint.hint.pick") : settings.mode === "smooth" ? t("paint.hint.smooth") : settings.erase ? t(`paint.hint.erase.${settings.mode}`) : t(`paint.hint.${settings.mode}`);
  // A band that starts under the body is set as a click near its foot sets it; the slider goes there in its own steps of 0.5 mm.
  const bandLowest = -Math.ceil(settings.band * 2) / 2;
  const bandMeets = settings.bandFrom + settings.band > 0 && settings.bandFrom < bodyHeight;
  const mirrored = settings.mirrorX || settings.mirrorY || settings.mirrorZ;
  // The colour to replace counts as long as the bodies show it and it is not the one it would become.
  const replaceable = shownColors.filter((color) => color !== settings.color);
  const [replaceChoice, setReplaceChoice] = useState<string | null>(null);
  const replaceFrom = replaceable.find((color) => color === replaceChoice) ?? null;

  // While the colour picker waits, the eraser is not what a click does, though it was on: pressed then, it is taken again.
  const erasing = settings.erase && !picking;

  const swatches = (label: string, list: readonly string[], chosen = settings.erase ? null : settings.color, choose = (color: string) => onChange({ color, erase: false })) => (
    <div className="color-grid" role="radiogroup" aria-label={label}>
      {list.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={chosen === color}
          className={chosen === color ? "selected" : ""}
          style={{ "--shape-swatch": color } as CSSProperties}
          title={color.toUpperCase()}
          aria-label={t("aria.setColor", { color })}
          onClick={() => choose(color)}
        />
      ))}
    </div>
  );

  return (
    <MovableToolPanel className="edge-modifier-panel paint-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("paint.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="paint" />
          <button type="button" aria-label={t("paint.close")} onClick={onClose}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span role="status">{hint}</span>
        {bodies > 1 ? <span>{t("paint.severalHint")}</span> : null}
      </div>

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("paint.mode")}>
        <span {...settingHintProps(t("paint.mode"), t(`paint.mode.${settings.mode}Hint`))}>{t("paint.mode")}</span>
        <div className="shell-opening-options">
          {MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={settings.mode === mode}
              className={settings.mode === mode ? "active" : ""}
              title={t(`paint.mode.${mode}Hint`)}
              onClick={() => onChange({ mode })}
            >
              {t(`paint.mode.${mode}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="edge-modifier-field shell-openings paint-mirror" role="group" aria-label={t("paint.mirror")}>
        <span {...settingHintProps(t("paint.mirror"), t("paint.mirrorHint"))}>{t("paint.mirror")}</span>
        <div className="shell-opening-options">
          {PAINT_MIRROR_AXES.map((axis) => {
            const on = settings[MIRROR_SETTING[axis]];
            return (
              <button
                key={axis}
                type="button"
                aria-pressed={on}
                className={on ? "active" : ""}
                title={t(`paint.mirror.${axis}Hint`)}
                onClick={() => onChange({ [MIRROR_SETTING[axis]]: !on })}
              >
                {t(`paint.mirror.${axis}`)}
              </button>
            );
          })}
        </div>
      </div>
      {mirrored ? <p className="cylinder-wrap-hint">{t("paint.mirrorHint")}</p> : null}

      {smoothing ? (<>
        <EdgeModifierSlider
          label={t("paint.smoothStrength")}
          hint={t("paint.smoothStrengthHint")}
          value={settings.smoothStrength}
          min={PAINT_SMOOTH_MIN_STRENGTH}
          max={PAINT_SMOOTH_MAX_STRENGTH}
          step={0.1}
          coarse={{ step: 0.1, max: 10 }}
          workspace={workspace}
          length
          onChange={(value) => onChange({ smoothStrength: value })}
        />
        <p className="cylinder-wrap-hint">{t("paint.smoothStrengthHint")}</p>
        <EdgeModifierSlider
          label={t("paint.smoothAngle")}
          hint={t("paint.smoothAngleHint")}
          value={settings.smoothAngle}
          min={PAINT_SMOOTH_MIN_ANGLE}
          max={PAINT_SMOOTH_MAX_ANGLE}
          step={5}
          unit="°"
          workspace={workspace}
          onChange={(value) => onChange({ smoothAngle: value })}
        />
        <p className="cylinder-wrap-hint">{t("paint.smoothAngleHint")}</p>
        <EdgeModifierSlider
          label={t("paint.smoothBrush")}
          value={settings.diameter}
          min={PAINT_MIN_DIAMETER}
          max={100}
          step={0.5}
          coarse={{ step: 0.5, max: 100 }}
          workspace={workspace}
          length
          onChange={(value) => onChange({ diameter: value })}
        />
        <p className="cylinder-wrap-hint">{t("paint.smoothBrushHint")}</p>
        <div className="paint-gaps">
          <button type="button" className="paint-eraser paint-gaps-button" disabled={!strokes} onClick={onSmoothAll}>
            <Spline size={16} />
            {t("paint.smoothAll")}
          </button>
          <p className="cylinder-wrap-hint">{t("paint.smoothAllHint")}</p>
        </div>
      </>) : null}

      {smoothing ? null : (
      <div className="edge-modifier-field paint-colors">
        <span>{t("paint.color")}</span>
        <div className="paint-color-row">
          {swatches(t("paint.color"), colors)}
          <span>{t("paint.basicColors")}</span>
          {swatches(t("paint.basicColors"), SOLID_COLORS)}
          <label className="custom-color" title={t("paint.customColor")}>
            <input ref={colorInputRef} type="color" defaultValue={settings.color} aria-label={t("paint.customColor")} />
            <span>{settings.color.toUpperCase()}</span>
          </label>
        </div>
        <div className="paint-color-tools">
          <button
            type="button"
            className={picking ? "paint-eraser active" : "paint-eraser"}
            aria-pressed={picking}
            title={t("paint.pickHint")}
            onClick={onPickColor}
          >
            <Pipette size={16} />
            {t("paint.pick")}
          </button>
          <button
            type="button"
            className={erasing ? "paint-eraser active" : "paint-eraser"}
            aria-pressed={erasing}
            title={t("paint.eraserHint")}
            onClick={() => onChange({ erase: !erasing })}
          >
            <Eraser size={16} />
            {t("paint.eraser")}
          </button>
        </div>
      </div>
      )}

      {settings.mode === "fill" ? (
        <EdgeModifierSlider
          label={t("paint.angle")}
          hint={t("paint.angleHint")}
          value={settings.angle}
          min={PAINT_MIN_ANGLE}
          max={PAINT_MAX_ANGLE}
          step={1}
          unit="°"
          workspace={workspace}
          onChange={(value) => onChange({ angle: value })}
        />
      ) : null}
      {settings.mode === "circle" || settings.mode === "brush" ? (
        <EdgeModifierSlider
          label={t("paint.diameter")}
          value={settings.diameter}
          min={PAINT_MIN_DIAMETER}
          max={100}
          step={0.5}
          coarse={{ step: 0.5, max: 100 }}
          workspace={workspace}
          length
          onChange={(value) => onChange({ diameter: value })}
        />
      ) : null}
      {settings.mode === "circle" || settings.mode === "brush" ? (<>
        <p className="cylinder-wrap-hint">{t("paint.resizeHint")}</p>
        <label className="edge-modifier-field offset-copy">
          <input type="checkbox" checked={settings.ball} onChange={(event) => onChange({ ball: event.target.checked })} />
          <span {...settingHintProps(t("paint.ball"), t("paint.ballHint"))}>{t("paint.ball")}</span>
        </label>
        <p className="cylinder-wrap-hint">{t("paint.ballHint")}</p>
      </>) : null}
      {settings.mode === "height" ? (<>
        <EdgeModifierSlider
          label={t("paint.band")}
          hint={t("paint.bandHint")}
          value={settings.band}
          min={PAINT_MIN_BAND}
          max={100}
          step={0.5}
          coarse={{ step: 0.5, max: 100 }}
          workspace={workspace}
          length
          onChange={(value) => onChange({ band: value })}
        />
        <EdgeModifierSlider
          label={t("paint.bandFrom")}
          hint={t("paint.bandFromHint")}
          value={settings.bandFrom}
          min={bandLowest}
          max={Math.max(bodyHeight, 0.5)}
          step={0.5}
          coarse={{ step: 0.5, max: Math.max(bodyHeight, 0.5) }}
          workspace={workspace}
          length
          onChange={(value) => onChange({ bandFrom: value })}
        />
        <p className="cylinder-wrap-hint">{t("paint.bandFromHint")}</p>
        <div className="paint-gaps">
          <button type="button" className="paint-eraser paint-gaps-button" disabled={!bandMeets} onClick={onPaintBand}>
            {t(settings.erase ? "paint.bandErase" : "paint.bandPaint")}
          </button>
        </div>
      </>) : null}
      {settings.mode === "brush" ? (<>
        <label className="edge-modifier-field offset-copy">
          <input type="checkbox" checked={settings.pressure} onChange={(event) => onChange({ pressure: event.target.checked })} />
          <span {...settingHintProps(t("paint.pressure"), t("paint.pressureHint"))}>{t("paint.pressure")}</span>
        </label>
        <p className="cylinder-wrap-hint">{t("paint.pressureHint")}</p>
      </>) : null}
      {settings.mode === "fill" ? (<>
        <p className="cylinder-wrap-hint">{t("paint.angleHint")}</p>
        <p className="cylinder-wrap-hint">{t("paint.fillHint")}</p>
      </>) : null}
      {settings.mode === "lasso" || settings.mode === "magnet" ? (<>
        <EdgeModifierSlider
          label={t("paint.smooth")}
          hint={t("paint.smoothHint")}
          value={settings.smooth}
          min={0}
          max={100}
          step={5}
          unit="%"
          workspace={workspace}
          onChange={(value) => onChange({ smooth: value })}
        />
        <p className="cylinder-wrap-hint">{t("paint.smoothHint")}</p>
      </>) : null}
      {settings.mode === "magnet" ? <p className="cylinder-wrap-hint">{t("paint.magnetHint")}</p> : null}

      {wholeFaces ? <p className="cylinder-wrap-hint">{t("paint.wholeFaces")}</p> : null}
      <div className="paint-gaps">
        <EdgeModifierSlider
          label={t("paint.gapArea")}
          hint={t("paint.gapsHint")}
          value={settings.gapArea}
          min={PAINT_MIN_GAP_AREA}
          max={Math.min(PAINT_MAX_GAP_AREA, 100)}
          step={0.5}
          unit="mm²"
          workspace={workspace}
          onChange={(value) => onChange({ gapArea: value })}
        />
        <button type="button" className="paint-eraser paint-gaps-button" disabled={!strokes} onClick={onFillGaps}>{t("paint.gaps")}</button>
        <p className="cylinder-wrap-hint">{t("paint.gapsHint")}</p>
      </div>
      {replaceable.length ? (
        <div className="paint-gaps paint-replace">
          <span {...settingHintProps(t("paint.replace"), t("paint.replaceHint"))}>{t("paint.replace")}</span>
          <div className="paint-color-row">{swatches(t("paint.replace"), replaceable, replaceFrom, setReplaceChoice)}</div>
          <button
            type="button"
            className="paint-eraser paint-gaps-button"
            disabled={!replaceFrom}
            onClick={() => {
              if (replaceFrom) onReplaceColor(replaceFrom, settings.color);
            }}
          >
            {replaceFrom ? <i className="paint-replace-swatch" style={{ backgroundColor: replaceFrom }} aria-hidden="true" /> : null}
            {t("paint.replaceButton", { color: settings.color.toUpperCase() })}
            <i className="paint-replace-swatch" style={{ backgroundColor: settings.color }} aria-hidden="true" />
          </button>
          <p className="cylinder-wrap-hint">{t("paint.replaceHint")}</p>
        </div>
      ) : null}
      <p className="cylinder-wrap-hint paint-count">
        {strokes ? t(bodies > 1 ? "paint.strokesMany" : "paint.strokes", { count: strokes }) : t(bodies > 1 ? "paint.noStrokesMany" : "paint.noStrokes")}
      </p>

      <div className="edge-modifier-footer">
        <button type="button" className="secondary" disabled={!strokes} onClick={onClear}>
          {t("paint.clear")}
        </button>
        <button type="button" className="primary" onClick={onClose}>
          <Check size={17} />
          {t("paint.done")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
