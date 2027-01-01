"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { numberLocale, shownNumber, t, tPlural } from "@/lib/i18n";
import {
  CUSTOM_MAGNET_SIZE,
  MAGNET_POCKET_SHAPES,
  MAGNET_POCKET_SIZES,
  MAX_MAGNET_POCKET_CHAMFER,
  MAX_MAGNET_POCKET_DIAMETER,
  MAX_MAGNET_POCKET_GAP,
  MAX_MAGNET_POCKET_HEIGHT,
  MIN_MAGNET_POCKET_DIAMETER,
  MIN_MAGNET_POCKET_GAP,
  MIN_MAGNET_POCKET_HEIGHT,
  magnetPocketMeasures,
  magnetPocketMouthSummary,
  magnetPocketSummary,
  magnetSizeFromId,
  magnetSizeId,
  magnetSizeName,
  normalizeMagnetPocketSpec,
  type MagnetPocketSpec,
} from "@/lib/magnetPocket";
import type { ThreadInsertResult } from "@/lib/threadInsert";
import type { ThreadInsertFace } from "@/lib/threadInsertGeometry";
import { displayToMillimeters, formatLengthWithUnit, lengthDisplayUnit, millimetersToDisplay, parseLengthInput } from "@/lib/measurementUnits";
import { mmFieldSteps } from "@/lib/wheelAnyField";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";
import { SpotCornerFields } from "@/components/workplane/SpotCornerFields";
import { SpotPatternFields, SpotReportLines, type SpotPatternFieldsProps } from "@/components/workplane/SpotPatternFields";
import type { SpotCorner } from "@/lib/threadInsertGeometry";
import type { MeasurementAccuracy, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

type Coordinates = { x: number; y: number };
const DEFAULT_COORDINATE_UNITS: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> = { units: "Metric (Default)", scale: "1:1 (millimeters)" };

/** The part that meets the picked spot, for the same pocket facing it (magnetPocketGeometry.ts). */
export type MagnetPartnerState =
  | { state: "none" }
  | { state: "looking" }
  | { state: "missing" }
  | { state: "unreadable"; name: string }
  | { state: "found"; shape: WorkplaneShape; name: string; face: ThreadInsertFace; fingerprint: string };

/**
 * "Magnet pocket": the magnet's size, the spot picked on the part, whether the part has the wall and the depth for the
 * pocket, and whether the part that meets it there gets the same pocket facing it. The ring on the part is green where
 * the pocket may be made, red where not, as the thread insert's.
 */
export function MagnetPocketPanel({
  targetName,
  spec,
  both,
  partner,
  partnerResult,
  result,
  ready,
  busy,
  made,
  coordinates,
  workspace = DEFAULT_COORDINATE_UNITS,
  corner,
  several,
  centerAvailable,
  onSpec,
  onBoth,
  onCoordinates,
  onCorner,
  onCenter,
  onRepick,
  onApply,
  onCancel,
}: {
  targetName: string;
  spec: MagnetPocketSpec;
  /** The same pocket in the part that meets the spot. */
  both: boolean;
  partner: MagnetPartnerState;
  /** Whether the partner gets the pocket at its spot, and whether it is locked (checkMagnetPartner); null without one. */
  partnerResult: { allowed: boolean; locked?: boolean } | null;
  /** What the part offers at the picked spot; null before a spot is picked. */
  result: ThreadInsertResult | null;
  ready: boolean;
  busy: boolean;
  /** How many pockets were made since the tool opened: it stays open for the next spot. */
  made: number;
  coordinates: Coordinates | null;
  /** Workspace unit and scale used to format and parse the X/Y position fields. */
  workspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & Partial<Pick<WorkplaneWorkspaceSettings, "accuracy" | "inchFormat">>;
  /** The corner of the face the spot is measured from. */
  corner: SpotCorner;
  /** Several spots at once: a row, a circle, along the edge, in the corners, on another side as well. */
  several?: Omit<SpotPatternFieldsProps, "busy">;
  centerAvailable: boolean;
  onSpec: (spec: MagnetPocketSpec) => void;
  onBoth: (both: boolean) => void;
  onCoordinates: (x: number, y: number) => void;
  onCorner: (corner: SpotCorner) => void;
  onCenter: () => void;
  onRepick: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("magnetPocket.title");
  const millimetres = (value: number) => (Math.round(value * 100) / 100).toLocaleString(numberLocale(), { useGrouping: false });
  const lengthWs = {
    units: workspace.units,
    scale: workspace.scale,
    accuracy: Math.max(workspace.accuracy ?? 1, 2) as MeasurementAccuracy,
    inchFormat: workspace.inchFormat,
  };
  const lengthText = (value: number) => formatLengthWithUnit(value, lengthWs);
  const unit = lengthDisplayUnit(workspace);
  const formatCoordinate = (mm: number) => {
    const display = millimetersToDisplay(mm, workspace);
    const decimals = unit.millimetersPerUnit >= 100 ? 5 : unit.millimetersPerUnit > 1 ? 3 : 2;
    const factor = 10 ** decimals;
    return (Math.round(display * factor) / factor).toLocaleString(numberLocale(), { useGrouping: false, maximumFractionDigits: decimals });
  };
  const focusedRef = useRef<"x" | "y" | "diameter" | "height" | "gap" | "chamfer" | null>(null);
  const entryValueRef = useRef<number | null>(null);
  const [xText, setXText] = useState("");
  const [yText, setYText] = useState("");
  const [diameterText, setDiameterText] = useState(millimetres(spec.diameter));
  const [heightText, setHeightText] = useState(millimetres(spec.height));
  const [gapText, setGapText] = useState(millimetres(spec.gap));
  const [chamferText, setChamferText] = useState(millimetres(spec.chamfer ?? 0));
  useEffect(() => {
    if (busy) {
      focusedRef.current = null;
      entryValueRef.current = null;
    } else if ((!ready || !coordinates) && (focusedRef.current === "x" || focusedRef.current === "y")) {
      focusedRef.current = null;
      entryValueRef.current = null;
    }
  }, [busy, ready, coordinates]);
  useEffect(() => { if (focusedRef.current !== "x") setXText(coordinates ? formatCoordinate(coordinates.x) : ""); }, [coordinates?.x, ready, unit.label, unit.millimetersPerUnit]);
  useEffect(() => { if (focusedRef.current !== "y") setYText(coordinates ? formatCoordinate(coordinates.y) : ""); }, [coordinates?.y, ready, unit.label, unit.millimetersPerUnit]);
  useEffect(() => { if (focusedRef.current !== "diameter") setDiameterText(millimetres(spec.diameter)); }, [spec.diameter]);
  useEffect(() => { if (focusedRef.current !== "height") setHeightText(millimetres(spec.height)); }, [spec.height]);
  useEffect(() => { if (focusedRef.current !== "gap") setGapText(millimetres(spec.gap)); }, [spec.gap, spec.shape]);
  useEffect(() => { if (focusedRef.current !== "chamfer") setChamferText(millimetres(spec.chamfer ?? 0)); }, [spec.chamfer]);
  const focusField = (field: "x" | "y" | "diameter" | "height" | "gap" | "chamfer") => {
    focusedRef.current = field;
    if (field === "x") entryValueRef.current = coordinates ? coordinates.x : null;
    else if (field === "y") entryValueRef.current = coordinates ? coordinates.y : null;
    else entryValueRef.current = spec[field] ?? 0;
  };
  const blurField = (field: "x" | "y" | "diameter" | "height" | "gap" | "chamfer") => {
    if (focusedRef.current !== field) return;
    focusedRef.current = null;
    entryValueRef.current = null;
    if (field === "x") setXText(coordinates ? formatCoordinate(coordinates.x) : "");
    else if (field === "y") setYText(coordinates ? formatCoordinate(coordinates.y) : "");
    else if (field === "diameter") setDiameterText(millimetres(spec.diameter));
    else if (field === "height") setHeightText(millimetres(spec.height));
    else if (field === "gap") setGapText(millimetres(spec.gap));
    else setChamferText(millimetres(spec.chamfer ?? 0));
  };
  const onFieldKeyDown = (field: "x" | "y" | "diameter" | "height" | "gap" | "chamfer", event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      markEscapeHandled(event.nativeEvent);
      const saved = entryValueRef.current;
      focusedRef.current = null;
      entryValueRef.current = null;
      if (field === "x" || field === "y") {
        const value = saved ?? (coordinates ? coordinates[field] : null);
        if (field === "x") setXText(value !== null ? formatCoordinate(value) : "");
        else setYText(value !== null ? formatCoordinate(value) : "");
        if (coordinates && saved !== null && coordinates[field] !== saved) {
          onCoordinates(field === "x" ? saved : coordinates.x, field === "y" ? saved : coordinates.y);
        }
      } else {
        const value = saved ?? spec[field] ?? 0;
        if (field === "diameter") setDiameterText(millimetres(value));
        else if (field === "height") setHeightText(millimetres(value));
        else if (field === "gap") setGapText(millimetres(value));
        else setChamferText(millimetres(value));
        if (saved !== null && spec[field] !== saved) {
          onSpec({ ...spec, [field]: saved });
        }
      }
      event.currentTarget.blur();
    } else if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }
  };
  const changeCoordinate = (axis: "x" | "y", text: string) => {
    if (axis === "x") setXText(text);
    else setYText(text);
    if (!coordinates || busy || text.trim() === "") return;
    const parsed = parseLengthInput(text, workspace);
    if (Number.isFinite(parsed)) {
      const mm = displayToMillimeters(parsed, workspace);
      onCoordinates(axis === "x" ? mm : coordinates.x, axis === "y" ? mm : coordinates.y);
    }
  };
  /** A typed measure is taken when it is a number, held within its limits. */
  const changeMeasure = (field: "diameter" | "height" | "gap" | "chamfer", text: string, setText: (text: string) => void) => {
    setText(text);
    const value = parseLengthInput(text);
    if (text.trim() !== "" && Number.isFinite(value)) onSpec(normalizeMagnetPocketSpec({ ...spec, [field]: value }));
  };

  // The box at the top speaks for all the spots once there are several, else for the one picked.
  const all = ready && several?.state.several ? several.state : null;
  const status = !ready
    ? made > 0 ? t("magnetPocket.step.next", { count: made }) : t("magnetPocket.step.pick")
    : all ? null
    : !result || result.invalid
      ? t("threadInsert.invalidMeasure")
      : result.allowed
        ? t("threadInsert.allowed", { wall: lengthText(result.wall), depth: lengthText(result.materialDepth) })
        : null;
  const problems = ready && !all && result && !result.invalid && !result.allowed ? (
    <>
      {result.wallShort ? (
        <span role="alert">
          {t("magnetPocket.wallShort", { wall: lengthText(Math.max(0, result.wall)), required: lengthText(result.requiredWall), minimum: lengthText(Math.round(result.minimumOuterDiameter * 10 + 1) / 10) })}
        </span>
      ) : null}
      {result.depthShort ? (
        <span role="alert">{t("magnetPocket.depthShort", { depth: lengthText(result.materialDepth), required: lengthText(result.requiredDepth) })}</span>
      ) : null}
    </>
  ) : null;
  const partnerLine = !both || !ready || all
    ? null
    : partner.state === "looking"
      ? t("magnetPocket.partner.looking")
      : partner.state === "missing" || partner.state === "none"
        ? t("magnetPocket.partner.missing")
        : partner.state === "unreadable"
          ? t("magnetPocket.partner.unreadable", { name: partner.name })
          : partnerResult?.allowed
            ? t("magnetPocket.partner.found", { name: partner.name })
            : t(partnerResult?.locked ? "status.shapeLocked" : "magnetPocket.partner.blocked", { name: partner.name });
  const making = all ? all.make?.length ?? 0 : result?.allowed ? 1 : 0;
  const allowed = ready && making > 0;
  const sizeId = magnetSizeId(spec);
  const measures = magnetPocketMeasures(spec);
  const mouth = magnetPocketMouthSummary(measures, workspace);
  // The press fit was tried and found good with the hexagon only, so a round pocket's window does not suggest it (Discussion #2963).
  const gapHint = spec.shape === "hex" ? t("magnetPocket.gapHint") : undefined;

  return (
    <MovableToolPanel className="edge-modifier-panel thread-insert-panel magnet-pocket-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("magnetPocket.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="magnetPocket" />
          <button type="button" aria-label={t("magnetPocket.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        {status ? <span role="status">{status}</span> : null}
        {problems}
        {all && several ? <SpotReportLines report={all.report} workspace={several.workspace} /> : null}
      </div>

      <label className="edge-modifier-field">
        <span {...settingHintProps(t("magnetPocket.size"), t("magnetPocket.sizeHint"))}>{t("magnetPocket.size")}</span>
        <select
          value={sizeId}
          disabled={busy}
          onChange={(event) => {
            const size = magnetSizeFromId(event.target.value);
            if (size) onSpec({ ...spec, diameter: size.diameter, height: size.height });
          }}
        >
          {MAGNET_POCKET_SIZES.map((size) => (
            <option key={`${size.diameter}x${size.height}`} value={`${size.diameter}x${size.height}`}>{t("magnetPocket.sizeOption", { size: shownNumber(magnetSizeName(size)) })}</option>
          ))}
          <option value={CUSTOM_MAGNET_SIZE}>{t("magnetPocket.custom")}</option>
        </select>
      </label>
      <div className="edge-modifier-field">
        <div className="shell-opening-options">
          <label>
            <span>{t("magnetPocket.diameter")}</span>
            <input type="text" inputMode="decimal" aria-label={t("magnetPocket.diameter")} {...mmFieldSteps(MIN_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_DIAMETER)} value={diameterText} disabled={busy} onFocus={() => focusField("diameter")} onBlur={() => blurField("diameter")} onKeyDown={(event) => onFieldKeyDown("diameter", event)} onChange={(event) => changeMeasure("diameter", event.target.value, setDiameterText)} />
          </label>
          <label>
            <span>{t("magnetPocket.height")}</span>
            <input type="text" inputMode="decimal" aria-label={t("magnetPocket.height")} {...mmFieldSteps(MIN_MAGNET_POCKET_HEIGHT, MAX_MAGNET_POCKET_HEIGHT)} value={heightText} disabled={busy} onFocus={() => focusField("height")} onBlur={() => blurField("height")} onKeyDown={(event) => onFieldKeyDown("height", event)} onChange={(event) => changeMeasure("height", event.target.value, setHeightText)} />
          </label>
        </div>
      </div>
      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("magnetPocket.shape")} title={t("magnetPocket.shapeHint")}>
        <span {...settingHintProps(t("magnetPocket.shape"), t("magnetPocket.shapeHint"))}>{t("magnetPocket.shape")}</span>
        <div className="shell-opening-options">
          {MAGNET_POCKET_SHAPES.map((shape) => (
            <button key={shape} type="button" role="radio" aria-checked={spec.shape === shape} className={spec.shape === shape ? "active" : ""} disabled={busy} onClick={() => {
              if (focusedRef.current === "gap") {
                focusedRef.current = null;
                entryValueRef.current = null;
              }
              onSpec({ ...spec, shape });
            }}>
              {t(shape === "hex" ? "holePattern.form.hexagon" : "holePattern.form.round")}
            </button>
          ))}
        </div>
      </div>
      <label className="edge-modifier-field">
        <span {...settingHintProps(t("magnetPocket.gap"), gapHint ?? t("magnetPocket.gapRoundHint"), "clearance")}>{t("magnetPocket.gap")}</span>
        <input type="text" inputMode="text" aria-label={t("magnetPocket.gap")} {...mmFieldSteps(MIN_MAGNET_POCKET_GAP, MAX_MAGNET_POCKET_GAP)} value={gapText} disabled={busy} onFocus={() => focusField("gap")} onBlur={() => blurField("gap")} onKeyDown={(event) => onFieldKeyDown("gap", event)} onChange={(event) => changeMeasure("gap", event.target.value, setGapText)} />
        {gapHint ? <span className="shell-openings-summary">{gapHint}</span> : null}
      </label>
      <label className="edge-modifier-field" title={t("magnetPocket.chamferHint")}>
        <span {...settingHintProps(t("magnetPocket.chamfer"), t("magnetPocket.chamferHint"), "chamfer")}>{t("magnetPocket.chamfer")}</span>
        <input type="text" inputMode="decimal" {...mmFieldSteps(0, MAX_MAGNET_POCKET_CHAMFER)} value={chamferText} disabled={busy} onFocus={() => focusField("chamfer")} onBlur={() => blurField("chamfer")} onKeyDown={(event) => onFieldKeyDown("chamfer", event)} onChange={(event) => changeMeasure("chamfer", event.target.value, setChamferText)} />
      </label>
      <label className="edge-modifier-check" title={t("magnetPocket.wellHint")}>
        <input type="checkbox" checked={spec.well} disabled={busy} onChange={(event) => onSpec({ ...spec, well: event.currentTarget.checked })} />
        <span {...settingHintProps(t("magnetPocket.well"), t("magnetPocket.wellHint"))}>{t("magnetPocket.well")}</span>
      </label>
      <div className="edge-modifier-target">
        <span>{magnetPocketSummary(measures, workspace)}</span>
        {mouth ? <span>{mouth}</span> : null}
      </div>
      <label className="edge-modifier-check" title={t("magnetPocket.bothHint")}>
        <input type="checkbox" checked={both} disabled={busy} onChange={(event) => onBoth(event.currentTarget.checked)} />
        <span {...settingHintProps(t("magnetPocket.both"), t("magnetPocket.bothHint"))}>{t("magnetPocket.both")}</span>
      </label>
      {partnerLine ? <div className="edge-modifier-target"><span role="status">{partnerLine}</span></div> : null}

      {ready ? (
        <>
          {coordinates ? (
            <div className="edge-modifier-field">
              <span {...settingHintProps(t("threadInsert.position"), t("threadInsert.positionHint"))}>{t("threadInsert.position")}</span>
              <div className="shell-opening-options">
                <label>
                  <span>X ({unit.label})</span>
                  <input type="text" inputMode="decimal" aria-label={t("threadInsert.positionX")} data-wheel-step="length" value={xText} disabled={busy} onFocus={() => focusField("x")} onBlur={() => blurField("x")} onKeyDown={(event) => onFieldKeyDown("x", event)} onChange={(event) => changeCoordinate("x", event.target.value)} />
                </label>
                <label>
                  <span>Y ({unit.label})</span>
                  <input type="text" inputMode="decimal" aria-label={t("threadInsert.positionY")} data-wheel-step="length" value={yText} disabled={busy} onFocus={() => focusField("y")} onBlur={() => blurField("y")} onKeyDown={(event) => onFieldKeyDown("y", event)} onChange={(event) => changeCoordinate("y", event.target.value)} />
                </label>
              </div>
              <span>{t("threadInsert.positionHint")}</span>
            </div>
          ) : null}
          {coordinates ? <SpotCornerFields corner={corner} busy={busy} onCorner={onCorner} /> : null}
          {several ? <SpotPatternFields {...several} busy={busy} /> : null}
          <div className="edge-modifier-field shell-openings">
            <div className="shell-opening-options">
              <button type="button" disabled={!centerAvailable || busy} onClick={onCenter}>{t("threadInsert.center")}</button>
            </div>
            <span>{centerAvailable ? t("threadInsert.centerHint") : t("threadInsert.centerNone")}</span>
          </div>
          <div className="edge-modifier-field"><span>{t("magnetPocket.dragHint")}</span></div>
        </>
      ) : null}
      <div className="edge-modifier-field"><span>{t("magnetPocket.polarityHint")}</span></div>

      <div className="edge-modifier-footer">
        <button type="button" className="secondary" disabled={ready && busy} onClick={ready ? onRepick : onCancel}>
          {ready ? t("threadInsert.repick") : made > 0 ? t("threadInsert.done") : t("common.cancel")}
        </button>
        <button type="button" className="primary" disabled={!allowed || busy} onClick={onApply}>
          <Check size={17} />
          {making > 1 ? tPlural(making, "magnetPocket.applyMany", "magnetPocket.applyMany") : t("magnetPocket.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
