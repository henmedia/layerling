"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { getLanguage, t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { useLanguage } from "@/lib/useLanguage";
import { ARRAY_MAX_COUNT, ARRAY_MIN_COUNT, arrayGridSize, arrayGroupsCopies, arrayLayerCount, arrayPieceCount, arrayRings, clampArrayCount, type ArrayMode, type ArraySettings } from "@/lib/shapeArray";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const ARRAY_MODES: readonly ArrayMode[] = ["row", "grid", "circle"];
/** Spread the row over a body along X or Y, or not (null). */
const FIT_OPTIONS = [null, "x", "y"] as const;
const MAX_SPACING = 300;
const MAX_SPIRAL_STEP = 100;
const MAX_RINGS = 20;
/** The row steps along all three axes at once; each has its own spacing. */
const ROW_AXES = [
  { key: "spacingX", label: "array.spacingX", hint: "array.spacingXHint" },
  { key: "spacingY", label: "array.spacingY", hint: "array.spacingYHint" },
  { key: "spacingZ", label: "array.spacingZ", hint: "array.spacingZHint" },
] as const;

/**
 * The range of a circle centre's field, counted from the middle of the selection's build plate: as far as the
 * inspector lets a pivot go (1.5 plates either way), and always round the centre it holds, so leaving the field
 * without typing never moves a centre set further out (the slider's field keeps what it takes inside its range).
 */
export function arrayCenterRange(value: number, plate: number) {
  const reach = plate * 1.5;
  const at = Number.isFinite(value) ? value : 0;
  return { min: Math.min(-reach, at), max: Math.max(reach, at) };
}

/**
 * Repeating the selection n times in a row, a grid or around a circle. The copies
 * show on the workplane while the numbers change and only land in the design
 * with "Create".
 */
export function ArrayPanel({
  targetName,
  settings,
  workspace,
  plateCenter,
  pivotSet,
  fitBody,
  fitGap,
  fitGapMax,
  onFitGap,
  overallSize = null,
  onChange,
  onApply,
  onCancel,
}: {
  targetName: string;
  /** With a fit to a body already worked out into the spacings. */
  settings: ArraySettings;
  workspace: WorkplaneWorkspaceSettings;
  /** The middle of the selection's build plate, as centerX/centerY count: the centre shows and is typed from there. */
  plateCenter: { x: number; y: number };
  /** A rotation pivot is set - the circle centre was taken from it. */
  pivotSet: boolean;
  /** The body the row can be spread over (#1037): the one chosen, or else the one under the pieces; none, no choice. */
  fitBody: { id: string; name: string } | null;
  /** The pieces' gap to the body's nearer end along the chosen axis, while the row is spread over it. */
  fitGap: number | null;
  fitGapMax: number;
  /** Moves the originals so their gap to the nearer end is this. */
  onFitGap: (gap: number) => void;
  /** How large the whole pattern gets, the originals included, along X, Y (to the back) and Z (up). */
  overallSize?: { x: number; y: number; z: number } | null;
  onChange: (patch: Partial<ArraySettings>) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("array.title");
  const centerX = settings.centerX - plateCenter.x;
  const centerY = settings.centerY - plateCenter.y;
  const centerXRange = arrayCenterRange(centerX, workspace.width);
  const centerYRange = arrayCenterRange(centerY, workspace.depth);
  const grid = settings.mode === "grid" ? arrayGridSize(settings) : null;
  // Layers one above the other for a grid and a circle (#2740): as many as the pattern's piece limit leaves room for.
  const rings = settings.mode === "circle" ? arrayRings(settings) : null;
  const perLayer = grid ? grid.columns * grid.rows : (rings?.rings ?? []).reduce((sum, ring) => sum + ring.count, 0);
  const ringsAsked = settings.rings ?? 1;
  const layers = arrayLayerCount(settings);
  // Over half the limit in one layer, a second does not fit: the slider is off (Antigravity round 1).
  const maxLayers = Math.max(1, Math.floor(ARRAY_MAX_COUNT / perLayer));
  const layerSliders = (
    <>
      <EdgeModifierSlider
        label={t("array.layers")}
        hint={t("array.helpLayers")}
        value={layers}
        min={1}
        max={maxLayers}
        step={1}
        workspace={workspace}
        disabled={maxLayers < 2}
        onChange={(value) => onChange({ layers: Math.round(value) })}
      />
      {layers > 1 ? (
        <EdgeModifierSlider
          label={t("array.layerSpacing")}
          hint={t("array.layerSpacingHint")}
          value={settings.layerSpacing ?? 0}
          min={-MAX_SPACING}
          max={MAX_SPACING}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange({ layerSpacing: value })}
        />
      ) : null}
    </>
  );
  // A number and its unit stay on one line, and in that order in Arabic and Hebrew too.
  const unbroken = (length: number) => {
    const text = formatLengthWithUnit(length, workspace).replace(/ /g, "\u00a0");
    return ["ar", "he"].includes(getLanguage()) ? `\u2066${text}\u2069` : text;
  };
  const help = settings.mode === "row" ? "array.helpRow" : grid ? "array.helpGrid" : pivotSet ? "array.helpCirclePivot" : "array.helpCircle";
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel array-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("array.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="pattern" />
          <button type="button" aria-label={t("array.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        {/* A grid and a circle can stack in layers along Z; said here, since it is easy to look for under Surface texture instead (Discussion #2833). */}
        <span>{settings.mode === "row" ? t(help) : `${t(help)} ${t("array.helpLayers")}`}</span>
      </div>

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("array.mode")}>
        <span {...settingHintProps(t("array.mode"), settings.mode === "row" ? t(help) : `${t(help)} ${t("array.helpLayers")}`, "array-circle")}>{t("array.mode")}</span>
        <div className="shell-opening-options">
          {ARRAY_MODES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={settings.mode === option}
              className={settings.mode === option ? "active" : ""}
              onClick={() => onChange({ mode: option })}
            >
              {t(`array.mode.${option}`)}
            </button>
          ))}
        </div>
      </div>

      <label className="edge-modifier-check">
        <input type="checkbox" checked={arrayGroupsCopies(settings)} onChange={(event) => onChange({ groupCopies: event.currentTarget.checked })} />
        <span {...settingHintProps(t("array.groupCopies"), t("array.groupCopiesHint"))}>{t("array.groupCopies")}</span>
      </label>

      {(settings.mode === "circle" && layers <= 1) || (settings.mode === "row" && settings.fit && fitBody) ? null : (
        <label className="edge-modifier-check">
          <input type="checkbox" checked={Boolean(settings.gap)} onChange={(event) => onChange({ gap: event.currentTarget.checked })} />
          <span {...settingHintProps(t("array.gap"), t("array.gapHint"))}>{t("array.gap")}</span>
        </label>
      )}

      {grid ? null : (
        <EdgeModifierSlider
          label={t("array.count")}
          hint={t("array.countHint")}
          value={clampArrayCount(settings.count)}
          min={ARRAY_MIN_COUNT}
          max={ARRAY_MAX_COUNT}
          step={1}
          workspace={workspace}
          onChange={(value) => onChange({ count: Math.round(value) })}
        />
      )}

      {grid ? (
        <>
          <EdgeModifierSlider
            label={t("array.columns")}
            hint={t("array.columnsHint")}
            value={grid.columns}
            min={1}
            max={ARRAY_MAX_COUNT}
            step={1}
            workspace={workspace}
            onChange={(value) => onChange({ count: Math.round(value) })}
          />
          <EdgeModifierSlider
            label={t("array.spacingX")}
            hint={t("array.spacingXHint")}
            value={settings.spacingX}
            min={-MAX_SPACING}
            max={MAX_SPACING}
            step={0.5}
            workspace={workspace}
            length
            onChange={(value) => onChange({ spacingX: value })}
          />
          <EdgeModifierSlider
            label={t("array.rows")}
            hint={t("array.rowsHint")}
            value={settings.rows ?? 1}
            min={1}
            max={ARRAY_MAX_COUNT}
            step={1}
            workspace={workspace}
            onChange={(value) => onChange({ rows: Math.round(value) })}
          />
          <EdgeModifierSlider
            label={t("array.spacingY")}
            hint={t("array.spacingYHint")}
            value={settings.rowSpacing ?? 0}
            min={-MAX_SPACING}
            max={MAX_SPACING}
            step={0.5}
            workspace={workspace}
            length
            onChange={(value) => onChange({ rowSpacing: value })}
          />
          {layerSliders}
          <span className="shell-openings-summary">
            {layers > 1
              ? t("array.gridTotalLayers", { columns: grid.columns, rows: grid.rows, layers, count: grid.columns * grid.rows * layers })
              : t(grid.capped ? "array.gridCapped" : "array.gridTotal", { columns: grid.columns, rows: grid.rows, count: grid.columns * grid.rows, max: ARRAY_MAX_COUNT })}
          </span>
        </>
      ) : settings.mode === "row" ? (
        <>
          {ROW_AXES.map(({ key, label, hint }) => (
            <EdgeModifierSlider
              key={key}
              label={t(label)}
              hint={t(hint)}
              value={settings[key]}
              min={-MAX_SPACING}
              max={MAX_SPACING}
              step={0.5}
              workspace={workspace}
              length
              // Spread over a body, the spacing follows the count and the gap.
              disabled={Boolean(settings.fit && fitBody)}
              onChange={(value) => onChange({ [key]: value })}
            />
          ))}
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("array.fit")}>
            <span {...settingHintProps(t("array.fit"), fitBody ? t("array.fitHint", { name: fitBody.name }) : t("array.fitNone"))}>{t("array.fit")}</span>
            <div className="shell-opening-options">
              {FIT_OPTIONS.map((option) => {
                const active = (fitBody ? (settings.fit?.axis ?? null) : null) === option;
                return (
                  <button
                    key={option ?? "off"}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={active ? "active" : ""}
                    disabled={option !== null && !fitBody}
                    // Back to spacings, the row keeps the ones it was spread with: steps, or gaps still when the body is gone.
                    onClick={() => onChange(option && fitBody
                      ? { fit: { axis: option, bodyId: fitBody.id } }
                      : { fit: null, gap: settings.gap, spacingX: settings.spacingX, spacingY: settings.spacingY, spacingZ: settings.spacingZ })}
                  >
                    {t(option ? `array.fit.${option}` : "array.fit.off")}
                  </button>
                );
              })}
            </div>
          </div>
          {settings.fit && fitBody && fitGap !== null ? (
            <>
              <span className="shell-openings-summary">{t("array.fitHint", { name: fitBody.name })}</span>
              <EdgeModifierSlider
                label={t("array.fitGap")}
                hint={t("array.fitGapHint")}
                value={Math.round(fitGap * 100) / 100}
                min={0}
                max={Math.max(1, Math.floor(fitGapMax))}
                step={0.5}
                workspace={workspace}
                length
                onChange={onFitGap}
              />
            </>
          ) : fitBody ? null : (
            <span className="shell-openings-summary">{t("array.fitNone")}</span>
          )}
        </>
      ) : (
        <>
          <EdgeModifierSlider
            label={t("array.rings")}
            hint={t("array.ringsHint")}
            value={ringsAsked}
            min={1}
            max={MAX_RINGS}
            step={1}
            workspace={workspace}
            onChange={(value) => onChange({ rings: Math.round(value) })}
          />
          {ringsAsked > 1 && rings ? (
            <>
              <EdgeModifierSlider
                label={t("array.ringSpacing")}
                hint={t("array.ringSpacingHint")}
                value={settings.ringSpacing ?? 0}
                min={-MAX_SPACING}
                max={MAX_SPACING}
                step={0.5}
                workspace={workspace}
                length
                onChange={(value) => onChange({ ringSpacing: value })}
              />
              <label className="edge-modifier-check">
                <input type="checkbox" checked={Boolean(settings.ringsSameCount)} onChange={(event) => onChange({ ringsSameCount: event.currentTarget.checked })} />
                <span {...settingHintProps(t("array.ringsSameCount"), t("array.ringsSameCountHint"))}>{t("array.ringsSameCount")}</span>
              </label>
              <span className="shell-openings-summary">
                {t("array.ringTotal", { rings: rings.rings.length, count: arrayPieceCount(settings) })}
              </span>
              {rings.cappedBy ? (
                <span className="shell-openings-summary">
                  {t(rings.cappedBy === "centre" ? "array.ringCentre" : "array.ringCapped", { rings: rings.rings.length, max: ARRAY_MAX_COUNT })}
                </span>
              ) : null}
            </>
          ) : null}
          <EdgeModifierSlider
            label={t("array.angle")}
            hint={t("array.angleHint")}
            value={settings.angle}
            min={-360}
            max={360}
            step={1}
            unit="°"
            workspace={workspace}
            onChange={(value) => onChange({ angle: value })}
          />
          <EdgeModifierSlider
            label={t("array.rise")}
            hint={t("array.riseHint")}
            value={settings.rise}
            min={-MAX_SPIRAL_STEP}
            max={MAX_SPIRAL_STEP}
            step={0.5}
            workspace={workspace}
            length
            onChange={(value) => onChange({ rise: value })}
          />
          <EdgeModifierSlider
            label={t("array.radiusChange")}
            hint={t("array.radiusChangeHint")}
            value={settings.radiusChange}
            min={-MAX_SPIRAL_STEP}
            max={MAX_SPIRAL_STEP}
            step={0.5}
            workspace={workspace}
            length
            onChange={(value) => onChange({ radiusChange: value })}
          />
          {layerSliders}
          <EdgeModifierSlider
            label={t("array.centerX")}
            hint={t("array.centerXHint")}
            value={centerX}
            min={centerXRange.min}
            max={centerXRange.max}
            step={0.5}
            workspace={workspace}
            length
            onChange={(value) => onChange({ centerX: value + plateCenter.x })}
          />
          <EdgeModifierSlider
            label={t("array.centerY")}
            hint={t("array.centerYHint")}
            value={centerY}
            min={centerYRange.min}
            max={centerYRange.max}
            step={0.5}
            workspace={workspace}
            length
            onChange={(value) => onChange({ centerY: value + plateCenter.y })}
          />
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("array.rotateCopies")}>
            <span {...settingHintProps(t("array.rotateCopies"), t("array.rotateCopiesHint"))}>{t("array.rotateCopies")}</span>
            <div className="shell-opening-options">
              {[true, false].map((option) => (
                <button
                  key={String(option)}
                  type="button"
                  role="radio"
                  aria-checked={settings.rotateCopies === option}
                  className={settings.rotateCopies === option ? "active" : ""}
                  onClick={() => onChange({ rotateCopies: option })}
                >
                  {t(option ? "array.rotateCopies.yes" : "array.rotateCopies.no")}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="edge-modifier-footer">
        {/* With the buttons, which stay in view: a grid's or a circle's fields are longer than the window. */}
        {overallSize ? (
          <span className="shell-openings-summary array-overall-size">
            {t("array.overallSize", {
              width: unbroken(overallSize.x),
              length: unbroken(overallSize.y),
              height: unbroken(overallSize.z),
            })}
          </span>
        ) : null}
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" onClick={onApply}>
          <Check size={17} />
          {t("array.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
