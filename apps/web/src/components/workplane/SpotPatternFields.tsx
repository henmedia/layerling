"use client";

import type { ReactNode } from "react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { t, tPlural } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages.en";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { settingHintProps } from "@/lib/settingHelpCard";
import { MAX_EDGE_SPOTS, SPOT_CIRCLE_CENTERS, SPOT_PATTERN_LIMITS, type SpotArrangement, type SpotPattern } from "@/lib/spotPattern";
import type { SpotPatternState, SpotReport } from "@/lib/spotReport";
import { useLanguage } from "@/lib/useLanguage";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

/** What the fields need: the settings, how they come out on the picked face, and whether the spots fit (spotReport.ts). */
export type SpotPatternFieldsProps = {
  state: SpotPatternState;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  onPattern: (patch: Partial<SpotPattern>) => void;
};

/** One choice out of a few, as buttons. */
export function SpotChoice<T extends string>({ label, hint, options, value, busy, onChoose }: {
  label: string;
  hint: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  busy: boolean;
  onChoose: (value: T) => void;
}) {
  return (
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={label}>
      <span {...settingHintProps(label, hint)}>{label}</span>
      <div className={options.length % 3 === 0 ? "shell-opening-options shell-side-options" : "shell-opening-options"}>
        {options.map((option) => (
          <button key={option.value} type="button" role="radio" aria-checked={value === option.value} className={value === option.value ? "active" : ""} disabled={busy} onClick={() => onChoose(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The value a field would take by itself, as a button, once a number of one's own stands in it. */
function Suggested({ show, value, busy, onTake }: { show: boolean; value: string; busy: boolean; onTake: () => void }) {
  return show ? (
    <div className="shell-opening-options spot-single">
      <button type="button" disabled={busy} onClick={onTake}>{t("spots.suggested", { value })}</button>
    </div>
  ) : null;
}

const ARRANGEMENT_LABELS: Record<SpotArrangement, MessageKey> = {
  single: "spots.arrangement.single",
  corners: "threadInsert.allCorners",
  row: "spots.arrangement.row",
  circle: "spots.arrangement.circle",
  edge: "spots.arrangement.edge",
};

/**
 * Several spots at once in the thread insert, the magnet pocket and the drilling jig: a row, a circle, along the edge,
 * the four corners, and the same on another side (Discussion #3241). One spot is what the tools start with; the fields
 * of an arrangement show only while it is chosen.
 */
export function SpotPatternFields({ state, workspace, busy, onPattern }: SpotPatternFieldsProps) {
  useLanguage();
  const { pattern, arrangement, arrangements, resolved, suggested, wall, reach } = state;
  const lengths = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const length = (value: number) => formatLengthWithUnit(value, lengths);
  const slider = { workspace, disabled: busy };
  const count = (value: number, field: "rowCount" | "circleCount" | "edgeCount", most: number) => (
    <EdgeModifierSlider
      {...slider}
      label={t("holePattern.mounting.count")}
      value={value}
      min={SPOT_PATTERN_LIMITS[field].min}
      max={SPOT_PATTERN_LIMITS[field].max}
      step={1}
      coarse={{ step: 1, max: most }}
      onChange={(next) => onPattern({ [field]: Math.round(next) })}
    />
  );
  // The slider goes as far as the face does; the field takes more.
  const far = (field: keyof typeof SPOT_PATTERN_LIMITS, wide: number, step = 0.5) => ({
    min: SPOT_PATTERN_LIMITS[field].min,
    max: SPOT_PATTERN_LIMITS[field].max,
    step: 0.1,
    coarse: { step, max: Math.max(10, Math.ceil(wide)) },
  });

  return (
    <>
      <label className="edge-modifier-field">
        <span {...settingHintProps(t("spots.arrangement"), t("spots.arrangementHint"), "array-circle")}>{t("spots.arrangement")}</span>
        <select value={arrangement} disabled={busy} onChange={(event) => onPattern({ arrangement: event.target.value as SpotArrangement })}>
          {arrangements.map((name) => (
            <option key={name} value={name}>{t(name === "circle" && wall ? "spots.arrangement.round" : ARRANGEMENT_LABELS[name])}</option>
          ))}
        </select>
        {arrangement === "corners" ? <span className="shell-openings-summary">{t("threadInsert.allCornersHint")}</span> : null}
      </label>

      {arrangement === "row" && resolved && suggested ? (
        <>
          {count(pattern.rowCount, "rowCount", 12)}
          <SpotChoice
            label={t("spots.row.angle")}
            hint={t("spots.row.angleHint")}
            options={[{ value: "0", label: t(wall ? "spots.arrangement.round" : "spots.row.across") }, { value: "90", label: t(wall ? "spots.row.along" : "spots.row.up") }]}
            value={String(resolved.rowAngle)}
            busy={busy}
            onChoose={(value) => onPattern({ rowAngle: Number(value) })}
          />
          <EdgeModifierSlider {...slider} label={t("edge.angle")} hint={t("spots.row.angleHint")} value={resolved.rowAngle} min={-180} max={180} step={1} decimals={2} unit="°" coarse={{ step: 5, max: 180 }} onChange={(rowAngle) => onPattern({ rowAngle })} />
          <SpotChoice
            label={t("spots.row.by")}
            hint={t("spots.row.byHint")}
            options={[{ value: "edges", label: t("spots.row.by.edges") }, { value: "spacing", label: t("spots.row.by.spacing") }]}
            value={pattern.rowBy}
            busy={busy}
            onChoose={(rowBy) => onPattern({ rowBy })}
          />
          {pattern.rowBy === "edges" ? (
            <>
              <EdgeModifierSlider {...slider} length label={t("spots.row.margin")} hint={t("spots.row.marginHint")} value={resolved.rowMargin} {...far("rowMargin", reach / 2)} onChange={(rowMargin) => onPattern({ rowMargin })} />
              <Suggested show={pattern.rowMargin !== null && Math.abs(suggested.rowMargin - resolved.rowMargin) > 1e-6} value={length(suggested.rowMargin)} busy={busy} onTake={() => onPattern({ rowMargin: null })} />
            </>
          ) : (
            <>
              <EdgeModifierSlider {...slider} length label={t("holePattern.spacing")} value={resolved.rowSpacing} {...far("rowSpacing", reach / Math.max(1, pattern.rowCount - 1))} onChange={(rowSpacing) => onPattern({ rowSpacing })} />
              <SpotChoice
                label={t("spots.row.from")}
                hint={t("spots.row.fromHint")}
                options={[{ value: "middle", label: t("spots.row.from.middle") }, { value: "start", label: t("spots.row.from.start") }]}
                value={pattern.rowFrom}
                busy={busy}
                onChoose={(rowFrom) => onPattern({ rowFrom })}
              />
            </>
          )}
        </>
      ) : null}

      {arrangement === "circle" && resolved && suggested ? (
        <>
          {count(pattern.circleCount, "circleCount", 24)}
          {wall ? null : (
            <>
              <SpotChoice
                label={t("spots.circle.center")}
                hint={t("spots.circle.centerHint")}
                options={SPOT_CIRCLE_CENTERS.filter((name) => name !== "round" || resolved.roundAvailable).map((value) => ({ value, label: t(`spots.circle.center.${value}`) }))}
                value={resolved.circleCenter}
                busy={busy}
                // Another middle has another circle that suits it.
                onChoose={(circleCenter) => onPattern({ circleCenter, circleDiameter: null })}
              />
              <EdgeModifierSlider {...slider} length label={t("spots.circle.diameter")} hint={t("spots.circle.diameterHint")} value={resolved.circleDiameter} {...far("circleDiameter", reach)} onChange={(circleDiameter) => onPattern({ circleDiameter })} />
              <Suggested show={pattern.circleDiameter !== null && Math.abs(suggested.circleDiameter - resolved.circleDiameter) > 1e-6} value={`Ø ${length(suggested.circleDiameter)}`} busy={busy} onTake={() => onPattern({ circleDiameter: null })} />
            </>
          )}
          <EdgeModifierSlider {...slider} label={t("spots.circle.start")} hint={t("spots.circle.startHint")} value={pattern.circleStart} min={-360} max={360} step={1} decimals={2} unit="°" coarse={{ step: 5, max: 180 }} onChange={(circleStart) => onPattern({ circleStart })} />
          <EdgeModifierSlider {...slider} label={t("spots.circle.span")} hint={t("spots.circle.spanHint")} value={pattern.circleSpan} min={1} max={360} step={1} decimals={2} unit="°" coarse={{ step: 5, max: 360 }} onChange={(circleSpan) => onPattern({ circleSpan })} />
        </>
      ) : null}

      {arrangement === "edge" && resolved && suggested ? (
        <>
          <SpotChoice
            label={t("holePattern.perimeterBy")}
            hint={t("holePattern.perimeterByHint")}
            options={[{ value: "count", label: t("holePattern.perimeterBy.count") }, { value: "spacing", label: t("holePattern.perimeterBy.spacing") }]}
            value={pattern.edgeBy}
            busy={busy}
            onChoose={(edgeBy) => onPattern({ edgeBy })}
          />
          {pattern.edgeBy === "count"
            ? count(pattern.edgeCount, "edgeCount", 24)
            : <EdgeModifierSlider {...slider} length label={t("holePattern.spacing")} value={pattern.edgeSpacing} {...far("edgeSpacing", reach)} onChange={(edgeSpacing) => onPattern({ edgeSpacing })} />}
          <EdgeModifierSlider {...slider} length label={t("spots.edge.distance")} hint={t("spots.edge.distanceHint")} value={resolved.edgeDistance} {...far("edgeDistance", reach / 3)} onChange={(edgeDistance) => onPattern({ edgeDistance })} />
          <Suggested show={pattern.edgeDistance !== null && Math.abs(suggested.edgeDistance - resolved.edgeDistance) > 1e-6} value={length(suggested.edgeDistance)} busy={busy} onTake={() => onPattern({ edgeDistance: null })} />
          {state.hasCorners ? (
            <label className="edge-modifier-check" title={t("holePattern.perimeterCornersHint")}>
              <input type="checkbox" checked={pattern.edgeCorners} disabled={busy} onChange={(event) => onPattern({ edgeCorners: event.currentTarget.checked })} />
              <span {...settingHintProps(t("holePattern.perimeterCorners"), t("holePattern.perimeterCornersHint"))}>{t("holePattern.perimeterCorners")}</span>
            </label>
          ) : null}
          {state.onCorners ? null : (
            <EdgeModifierSlider {...slider} length label={t("holePattern.perimeterStart")} hint={t("holePattern.perimeterStartHint")} value={pattern.edgeStart} {...far("edgeStart", reach)} onChange={(edgeStart) => onPattern({ edgeStart })} />
          )}
        </>
      ) : null}

      {state.sides.length > 1 ? (
        <SpotChoice
          label={t("spots.side")}
          hint={t("spots.sideHint")}
          options={state.sides.map((value) => ({ value, label: t(`spots.side.${value}`) }))}
          value={state.side}
          busy={busy}
          onChoose={(side) => onPattern({ side })}
        />
      ) : null}
      {state.side === "faces" ? (
        <div className="edge-modifier-target">
          <span>{t("spots.side.pick")}</span>
          {state.otherFaces > 0 ? <strong role="status">{tPlural(state.otherFaces, "spots.side.countOne", "spots.side.count")}</strong> : null}
        </div>
      ) : null}
      {state.noOpposite ? <div className="edge-modifier-target"><span role="alert">{t("spots.side.noOpposite")}</span></div> : null}
      {state.several ? (
        <label className="edge-modifier-check" title={t("spots.leaveOutHint")}>
          <input type="checkbox" checked={pattern.leaveOut} disabled={busy} onChange={(event) => onPattern({ leaveOut: event.currentTarget.checked })} />
          <span {...settingHintProps(t("spots.leaveOut"), t("spots.leaveOutHint"))}>{t("spots.leaveOut")}</span>
        </label>
      ) : null}
    </>
  );
}

const TROUBLE_ORDER = ["off", "unread", "wall", "depth", "close", "meets"] as const;

/** How the spots of an arrangement came out, for the box at the top of the window: how many fit, and which do not and why. */
export function SpotReportLines({ report, workspace }: { report: SpotReport; workspace: WorkplaneWorkspaceSettings }): ReactNode {
  useLanguage();
  const lengths = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const length = (value: number) => formatLengthWithUnit(value, lengths);
  if (report.problem) return <span role="alert">{t(`spots.problem.${report.problem}`, { limit: MAX_EDGE_SPOTS })}</span>;
  return (
    <>
      <span role="status">{report.fit === report.count ? tPlural(report.count, "spots.status.fit", "spots.status.fit") : t("spots.status.some", { fit: report.fit, count: report.count })}</span>
      {TROUBLE_ORDER.flatMap((name) => {
        const trouble = report.troubles[name];
        return trouble ? [(
          <span key={name} role="alert">
            {t(`spots.trouble.${name}`, { spots: trouble.spots, wall: length(trouble.has), depth: length(trouble.has), required: length(trouble.wants), distance: length(trouble.wants) })}
          </span>
        )] : [];
      })}
    </>
  );
}
