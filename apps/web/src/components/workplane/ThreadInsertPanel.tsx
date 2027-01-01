"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { numberLocale, t, tPlural } from "@/lib/i18n";
import { CUSTOM_THREAD_INSERT, THREAD_INSERT_MIN_SIZE, THREAD_INSERT_SIZES, type ThreadInsertResult, type ThreadInsertSpec } from "@/lib/threadInsert";
import { displayToMillimeters, formatLengthWithUnit, lengthDisplayUnit, millimetersToDisplay, parseLengthInput } from "@/lib/measurementUnits";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";
import { SpotCornerFields } from "@/components/workplane/SpotCornerFields";
import { SpotPatternFields, SpotReportLines, type SpotPatternFieldsProps } from "@/components/workplane/SpotPatternFields";
import type { SpotCorner } from "@/lib/threadInsertGeometry";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

type Coordinates = { x: number; y: number };
const DEFAULT_COORDINATE_UNITS: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> = { units: "Metric (Default)", scale: "1:1 (millimeters)" };

/**
 * "Thread insert" (PR #1828 by @markopo1982): the size of a heat-set insert, the spot picked on the part, and whether
 * the part has the wall and the depth for it. The ring on the part is green where the hole may be made, red where not.
 */
export function ThreadInsertPanel({
  targetName,
  preset,
  customDiameter,
  customLength,
  spec,
  result,
  ready,
  busy,
  made,
  coordinates,
  workspace = DEFAULT_COORDINATE_UNITS,
  corner,
  several,
  centerAvailable,
  onPreset,
  onCustomDiameter,
  onCustomLength,
  onCoordinates,
  onCorner,
  onCenter,
  onDrillJig,
  onRepick,
  onApply,
  onCancel,
}: {
  targetName: string;
  preset: string;
  customDiameter: string;
  customLength: string;
  /** The size as chosen; null while the typed numbers are not usable. */
  spec: ThreadInsertSpec | null;
  /** What the part offers at the picked spot; null before a spot is picked. */
  result: ThreadInsertResult | null;
  ready: boolean;
  busy: boolean;
  /** How many holes were made since the tool opened: it stays open for the next spot. */
  made: number;
  /** Where the spot is, in mm from the lower left corner of a flat face's extent; null on a round wall. */
  coordinates: Coordinates | null;
  /** Workspace unit and scale used to format and parse the X/Y position fields. */
  workspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & Partial<Pick<WorkplaneWorkspaceSettings, "accuracy" | "inchFormat">>;
  /** The corner of the face the spot is measured from. */
  corner: SpotCorner;
  /** Several spots at once: a row, a circle, along the edge, in the corners, on another side as well. */
  several?: Omit<SpotPatternFieldsProps, "busy">;
  centerAvailable: boolean;
  onPreset: (preset: string) => void;
  onCustomDiameter: (value: string) => void;
  onCustomLength: (value: string) => void;
  onCoordinates: (x: number, y: number) => void;
  onCorner: (corner: SpotCorner) => void;
  onCenter: () => void;
  /** Opens the drilling jig with the spots laid out here. */
  onDrillJig?: () => void;
  onRepick: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("threadInsert.title");
  const lengthWs = {
    units: workspace.units,
    scale: workspace.scale,
    accuracy: Math.max(workspace.accuracy ?? 1, 2) as MeasurementAccuracy,
    inchFormat: workspace.inchFormat,
  };
  const millimetres = (value: number) => formatLengthWithUnit(value, lengthWs);
  const unit = lengthDisplayUnit(workspace);
  const formatCoordinate = (mm: number) => {
    const display = millimetersToDisplay(mm, workspace);
    const decimals = unit.millimetersPerUnit >= 100 ? 5 : unit.millimetersPerUnit > 1 ? 3 : 2;
    const factor = 10 ** decimals;
    return (Math.round(display * factor) / factor).toLocaleString(numberLocale(), { useGrouping: false, maximumFractionDigits: decimals });
  };
  const focusedRef = useRef<"x" | "y" | null>(null);
  const entryCoordinateRef = useRef<number | null>(null);
  const entryCustomRef = useRef<string | null>(null);
  const [xText, setXText] = useState("");
  const [yText, setYText] = useState("");
  useEffect(() => {
    if (busy) {
      focusedRef.current = null;
      entryCoordinateRef.current = null;
      entryCustomRef.current = null;
    } else if ((!ready || !coordinates) && (focusedRef.current === "x" || focusedRef.current === "y")) {
      focusedRef.current = null;
      entryCoordinateRef.current = null;
    }
  }, [busy, ready, coordinates]);
  useEffect(() => { if (focusedRef.current !== "x") setXText(coordinates ? formatCoordinate(coordinates.x) : ""); }, [coordinates?.x, ready, unit.label, unit.millimetersPerUnit]);
  useEffect(() => { if (focusedRef.current !== "y") setYText(coordinates ? formatCoordinate(coordinates.y) : ""); }, [coordinates?.y, ready, unit.label, unit.millimetersPerUnit]);
  const focusCoordinate = (axis: "x" | "y") => {
    focusedRef.current = axis;
    entryCoordinateRef.current = coordinates ? coordinates[axis] : null;
  };
  const blurCoordinate = (axis: "x" | "y") => {
    if (focusedRef.current !== axis) return;
    focusedRef.current = null;
    entryCoordinateRef.current = null;
    if (axis === "x") setXText(coordinates ? formatCoordinate(coordinates.x) : "");
    else setYText(coordinates ? formatCoordinate(coordinates.y) : "");
  };
  const onCoordinateKeyDown = (axis: "x" | "y", event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      markEscapeHandled(event.nativeEvent);
      const saved = entryCoordinateRef.current;
      focusedRef.current = null;
      entryCoordinateRef.current = null;
      const value = saved ?? (coordinates ? coordinates[axis] : null);
      if (axis === "x") setXText(value !== null ? formatCoordinate(value) : "");
      else setYText(value !== null ? formatCoordinate(value) : "");
      if (coordinates && saved !== null && coordinates[axis] !== saved) {
        onCoordinates(axis === "x" ? saved : coordinates.x, axis === "y" ? saved : coordinates.y);
      }
      event.currentTarget.blur();
    } else if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }
  };
  const onCustomKeyDown = (field: "diameter" | "length", event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      markEscapeHandled(event.nativeEvent);
      const saved = entryCustomRef.current;
      entryCustomRef.current = null;
      if (saved !== null) {
        if (field === "diameter" && customDiameter !== saved) onCustomDiameter(saved);
        else if (field === "length" && customLength !== saved) onCustomLength(saved);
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

  // The box at the top speaks for all the spots once there are several, else for the one picked.
  const all = ready && spec && several?.state.several ? several.state : null;
  const status = !spec
    ? t("threadInsert.invalidSize")
    : !ready
      ? made > 0 ? t("threadInsert.step.next", { count: made }) : t("threadInsert.step.pick")
      : all ? null
      : !result || result.invalid
        ? t("threadInsert.invalidMeasure")
        : result.allowed
          ? t("threadInsert.allowed", { wall: millimetres(result.wall), depth: millimetres(result.materialDepth) })
          : null;
  const problems = ready && !all && result && !result.invalid && !result.allowed ? (
    <>
      {result.wallShort ? (
        <span role="alert">
          {t("threadInsert.wallShort", { wall: millimetres(Math.max(0, result.wall)), required: millimetres(result.requiredWall), minimum: millimetres(Math.round(result.minimumOuterDiameter * 10 + 1) / 10) })}
        </span>
      ) : null}
      {result.depthShort ? (
        <span role="alert">{t("threadInsert.depthShort", { depth: millimetres(result.materialDepth), required: millimetres(result.requiredDepth) })}</span>
      ) : null}
    </>
  ) : null;
  const making = all ? all.make?.length ?? 0 : result?.allowed ? 1 : 0;
  const allowed = Boolean(ready && spec && making > 0);

  return (
    <MovableToolPanel className="edge-modifier-panel thread-insert-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("threadInsert.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="threadInsert" />
          <button type="button" aria-label={t("threadInsert.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        {status ? <span role="status">{status}</span> : null}
        {problems}
        {all && several ? <SpotReportLines report={all.report} workspace={several.workspace} /> : null}
      </div>

      <label className="edge-modifier-field">
        <span {...settingHintProps(t("threadInsert.size"), t("threadInsert.sizeHint"))}>{t("threadInsert.size")}</span>
        <select value={preset} disabled={busy} onChange={(event) => onPreset(event.target.value)}>
          {THREAD_INSERT_SIZES.map((size) => <option key={size.name} value={size.name}>{size.name}</option>)}
          <option value={CUSTOM_THREAD_INSERT}>{t("threadInsert.custom")}</option>
        </select>
      </label>
      {preset === CUSTOM_THREAD_INSERT ? (
        <>
          <label className="edge-modifier-field">
            <span>{t("threadInsert.customDiameter")}</span>
            <input type="text" inputMode="decimal" data-wheel-step="mm" data-wheel-min={THREAD_INSERT_MIN_SIZE} value={customDiameter} disabled={busy} onFocus={() => { entryCustomRef.current = customDiameter; }} onBlur={() => { entryCustomRef.current = null; }} onKeyDown={(event) => onCustomKeyDown("diameter", event)} onChange={(event) => onCustomDiameter(event.target.value)} />
          </label>
          <label className="edge-modifier-field">
            <span>{t("threadInsert.customLength")}</span>
            <input type="text" inputMode="decimal" data-wheel-step="mm" data-wheel-min={THREAD_INSERT_MIN_SIZE} value={customLength} disabled={busy} onFocus={() => { entryCustomRef.current = customLength; }} onBlur={() => { entryCustomRef.current = null; }} onKeyDown={(event) => onCustomKeyDown("length", event)} onChange={(event) => onCustomLength(event.target.value)} />
          </label>
        </>
      ) : null}
      {spec ? (
        <div className="edge-modifier-target">
          <span>{t("threadInsert.summary", { diameter: millimetres(spec.d3), depth: millimetres(spec.L), wall: millimetres(spec.W) })}</span>
        </div>
      ) : null}

      {ready ? (
        <>
          {coordinates ? (
            <div className="edge-modifier-field">
              <span {...settingHintProps(t("threadInsert.position"), t("threadInsert.positionHint"))}>{t("threadInsert.position")}</span>
              <div className="shell-opening-options">
                <label>
                  <span>X ({unit.label})</span>
                  <input type="text" inputMode="decimal" aria-label={t("threadInsert.positionX")} data-wheel-step="length" value={xText} disabled={busy} onFocus={() => focusCoordinate("x")} onBlur={() => blurCoordinate("x")} onKeyDown={(event) => onCoordinateKeyDown("x", event)} onChange={(event) => changeCoordinate("x", event.target.value)} />
                </label>
                <label>
                  <span>Y ({unit.label})</span>
                  <input type="text" inputMode="decimal" aria-label={t("threadInsert.positionY")} data-wheel-step="length" value={yText} disabled={busy} onFocus={() => focusCoordinate("y")} onBlur={() => blurCoordinate("y")} onKeyDown={(event) => onCoordinateKeyDown("y", event)} onChange={(event) => changeCoordinate("y", event.target.value)} />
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
          <div className="edge-modifier-field"><span>{t("threadInsert.dragHint")}</span></div>
          {onDrillJig ? (
            <div className="edge-modifier-field shell-openings">
              <div className="shell-opening-options spot-single">
                <button type="button" disabled={busy} {...settingHintProps(t("drillJig.title"), t("drillJig.fromSpotsHint"))} onClick={onDrillJig}>{t("drillJig.fromSpots")}</button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <div className="edge-modifier-footer">
        <button type="button" className="secondary" disabled={ready && busy} onClick={ready ? onRepick : onCancel}>
          {ready ? t("threadInsert.repick") : made > 0 ? t("threadInsert.done") : t("common.cancel")}
        </button>
        <button type="button" className="primary" disabled={!allowed || busy} onClick={onApply}>
          <Check size={17} />
          {making > 1 ? tPlural(making, "threadInsert.applyMany", "threadInsert.applyMany") : t("threadInsert.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
