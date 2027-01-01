"use client";

import { Check, X } from "lucide-react";
import { useId } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { SpotCornerFields } from "@/components/workplane/SpotCornerFields";
import { SpotChoice, SpotPatternFields, SpotReportLines, type SpotPatternFieldsProps } from "@/components/workplane/SpotPatternFields";
import {
  DRILL_JIG_LIMITS,
  DRILL_USES,
  drillBushing,
  drillSizes,
  jigBushingDiameter,
  jigGuideDiameter,
  MAX_JIG_SIZE,
  type DrillJigSettings,
  type DrillUse,
  type JigPlan,
  type JigProblem,
  type JigSide,
} from "@/lib/drillJig";
import { formatDrill } from "@/lib/drillJigShapes";
import { t, tPlural } from "@/lib/i18n";
import { formatLengthWithUnit, lengthDisplayUnit } from "@/lib/measurementUnits";
import { settingHintProps, type SettingPictureId } from "@/lib/settingHelpCard";
import type { SpotCorner } from "@/lib/threadInsertGeometry";
import { useLanguage } from "@/lib/useLanguage";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * "Drilling jig" (Discussion #3241): a printed plate that guides the drill, from spots laid out here or from the round
 * holes the picked face has. The jig shows on the part while the settings change and is laid beside it once it is made.
 */
export function DrillJigPanel({
  targetName,
  ready,
  busy,
  workspace,
  source,
  holeSizes,
  holeSize,
  coordinates,
  extent,
  corner,
  centerAvailable,
  several,
  settings,
  plan,
  count,
  onSource,
  onHoleSize,
  onCoordinates,
  onCorner,
  onCenter,
  onSettings,
  onSize,
  onRepick,
  onApply,
  onCancel,
}: {
  targetName: string;
  ready: boolean;
  busy: boolean;
  workspace: WorkplaneWorkspaceSettings;
  /** Spots laid out here, or the round holes the face already has. */
  source: "spots" | "holes";
  holeSizes: readonly { diameter: number; count: number }[];
  holeSize: number | null;
  /** Where the picked spot is on a flat face, from the chosen corner, and how large the face is; null on a round wall. */
  coordinates: { x: number; y: number } | null;
  extent: { width: number; height: number };
  corner: SpotCorner;
  centerAvailable: boolean;
  several: Omit<SpotPatternFieldsProps, "busy"> | null;
  settings: DrillJigSettings;
  /** The jig as it would be made, or why there is none; null while nothing is picked. */
  plan: JigPlan | { problem: JigProblem } | null;
  count: number;
  onSource: (source: "spots" | "holes") => void;
  onHoleSize: (diameter: number) => void;
  onCoordinates: (x: number, y: number) => void;
  onCorner: (corner: SpotCorner) => void;
  onCenter: () => void;
  onSettings: (patch: Partial<DrillJigSettings>) => void;
  onSize: (use: DrillUse, name?: string) => void;
  onRepick: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const centerNoneId = useId();
  const title = t("drillJig.title");
  const lengths = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const length = (value: number) => formatLengthWithUnit(value, lengths);
  const drillText = (value: number) => formatDrill(value, workspace);
  // A drill is told to a thousandth of an inch; the fields' hundredth is a quarter of a millimetre.
  const drillDecimals = workspace.units === "Imperial" ? 1 : undefined;
  const unit = ` ${lengthDisplayUnit(workspace).label}`;
  const bare = (value: number) => {
    const text = length(value);
    return text.endsWith(unit) ? text.slice(0, -unit.length) : text;
  };
  const jig = plan && !("problem" in plan) ? plan : null;
  const problem = plan && "problem" in plan ? plan.problem : null;
  const slider = (field: keyof typeof DRILL_JIG_LIMITS, label: string, hint: string, value: number, reach: number, step = 0.5, decimals?: number, picture?: SettingPictureId) => (
    <EdgeModifierSlider
      label={label}
      hint={hint}
      picture={picture}
      value={value}
      min={DRILL_JIG_LIMITS[field].min}
      max={DRILL_JIG_LIMITS[field].max}
      step={Math.min(step, 0.1)}
      coarse={{ step, max: reach }}
      decimals={decimals}
      workspace={workspace}
      length
      disabled={busy}
      onChange={(next) => onSettings({ [field]: next })}
    />
  );
  const sizes = drillSizes(settings.use);
  const bushing = drillBushing(settings.drill);
  const blocked = source === "spots" && several ? several.state.make === null : false;
  const wall = several?.state.wall ?? false;
  const across = jig?.sides.find((side) => side === "left" || side === "right");
  const upright = jig?.sides.find((side) => side === "top" || side === "bottom");
  const cornerValue = `${upright ?? "bottom"}${across === "right" ? "Right" : "Left"}` as SpotCorner;

  return (
    <MovableToolPanel className="edge-modifier-panel drill-jig-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("drillJig.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="drillJig" />
          <button type="button" aria-label={t("drillJig.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        {!ready ? <span role="status">{t("drillJig.step.pick")}</span> : null}
        {ready && source === "spots" && several && (several.state.report.fit < several.state.report.count || several.state.report.problem) ? <SpotReportLines report={several.state.report} workspace={workspace} /> : null}
        {ready && jig && !blocked ? (
          <span role="status">{tPlural(count, "drillJig.summaryOne", "drillJig.summary", { diameter: drillText(jigGuideDiameter(settings)), width: bare(jig.size.width), depth: bare(jig.size.depth), height: length(jig.size.height) })}</span>
        ) : null}
        {ready && jig && jig.form !== "plate" ? <span>{t(jig.form === "saddle" ? "drillJig.form.saddle" : "drillJig.form.sleeve")}</span> : null}
        {ready && problem && !blocked ? <span role="alert">{t(`drillJig.problem.${problem}`, { limit: length(MAX_JIG_SIZE) })}</span> : null}
        {ready && jig?.noLabel ? <span role="alert">{t("drillJig.noLabel")}</span> : null}
        {ready && jig?.noScrews ? <span role="alert">{t("drillJig.noScrews")}</span> : null}
      </div>

      <label className="edge-modifier-field">
        <span {...settingHintProps(t("drillJig.use"), t("drillJig.useHint"))}>{t("drillJig.use")}</span>
        <select value={settings.use} disabled={busy} onChange={(event) => onSize(event.target.value as DrillUse)}>
          {DRILL_USES.map((use) => <option key={use} value={use}>{t(`drillJig.use.${use}`)}</option>)}
        </select>
      </label>
      {sizes.length ? (
        <label className="edge-modifier-field">
          <span {...settingHintProps(t("drillJig.size"), t("drillJig.sizeHint"))}>{t("drillJig.size")}</span>
          <select value={settings.size} disabled={busy} onChange={(event) => onSize(settings.use, event.target.value)}>
            {sizes.map((size) => <option key={size.name} value={size.name}>{t("drillJig.sizeOption", { size: size.name, drill: drillText(size.drill) })}</option>)}
          </select>
          {settings.use === "wood" ? <span className="shell-openings-summary">{t("drillJig.woodNote")}</span> : null}
        </label>
      ) : null}
      {slider("drill", t("drillJig.drill"), t("drillJig.drillHint"), settings.drill, 12, 0.1, drillDecimals)}
      <label className="edge-modifier-check" title={t("drillJig.bushingHint")}>
        <input type="checkbox" checked={settings.bushing} disabled={busy} onChange={(event) => onSettings({ bushing: event.currentTarget.checked })} />
        <span {...settingHintProps(t("drillJig.bushing"), t("drillJig.bushingHint"))}>{t("drillJig.bushing")}</span>
      </label>
      {settings.bushing ? (
        <>
          {slider("bushingDiameter", t("drillJig.bushingDiameter"), t("drillJig.bushingHint"), jigBushingDiameter(settings), 24, 0.5, drillDecimals)}
          {bushing ? <span className="shell-openings-summary">{t("drillJig.bushingNote", { outside: `${bushing.outside} mm`, lengths: `${bushing.lengths.join(" / ")} mm` })}</span> : null}
        </>
      ) : null}

      {ready ? (
        <>
          {holeSizes.length > 0 ? (
            <SpotChoice
              label={t("drillJig.source")}
              hint={t("drillJig.sourceHint")}
              options={[{ value: "spots", label: t("drillJig.source.spots") }, { value: "holes", label: t("drillJig.source.holes") }]}
              value={source}
              busy={busy}
              onChoose={onSource}
            />
          ) : null}
          {source === "holes" ? (
            holeSizes.length > 1 ? (
              <label className="edge-modifier-field">
                <span {...settingHintProps(t("drillJig.holeSize"), t("drillJig.holeSizeHint"))}>{t("drillJig.holeSize")}</span>
                <select value={holeSize ?? ""} disabled={busy} onChange={(event) => onHoleSize(Number(event.target.value))}>
                  {holeSizes.map((size) => <option key={size.diameter} value={size.diameter}>{t("drillJig.holeSizeOption", { count: size.count, diameter: drillText(size.diameter) })}</option>)}
                </select>
              </label>
            ) : null
          ) : (
            <>
              {coordinates ? (
                <>
                  <EdgeModifierSlider label={`${t("threadInsert.position")} X`} hint={t("threadInsert.positionHint")} value={coordinates.x} min={-1000} max={2000} step={0.1} coarse={{ step: 0.5, max: Math.max(1, extent.width) }} workspace={workspace} length disabled={busy} onChange={(x) => onCoordinates(x, coordinates.y)} />
                  <EdgeModifierSlider label={`${t("threadInsert.position")} Y`} hint={t("threadInsert.positionHint")} value={coordinates.y} min={-1000} max={2000} step={0.1} coarse={{ step: 0.5, max: Math.max(1, extent.height) }} workspace={workspace} length disabled={busy} onChange={(y) => onCoordinates(coordinates.x, y)} />
                  <SpotCornerFields corner={corner} busy={busy} onCorner={onCorner} />
                </>
              ) : null}
              <div className="edge-modifier-field shell-openings">
                <div className="shell-opening-options spot-single">
                  <button
                    type="button"
                    disabled={!centerAvailable || busy}
                    aria-describedby={!centerAvailable ? centerNoneId : undefined}
                    title={!centerAvailable ? t("threadInsert.centerNone") : undefined}
                    onClick={onCenter}
                  >
                    {t("threadInsert.center")}
                  </button>
                </div>
                {centerAvailable ? null : <span id={centerNoneId}>{t("threadInsert.centerNone")}</span>}
              </div>
              {several ? <SpotPatternFields {...several} busy={busy} /> : null}
            </>
          )}
        </>
      ) : null}

      {ready && jig ? (
        <>
          <SpotChoice
            label={t("drillJig.stop")}
            hint={t("drillJig.stopHint")}
            options={jig.offered.stops.map((value) => ({ value, label: t(wall && value === "one" ? "drillJig.stop.end" : `drillJig.stop.${value}`) }))}
            value={jig.stop}
            busy={busy}
            onChoose={(stop) => onSettings({ stop })}
          />
          {jig.stop === "one" ? (
            <SpotChoice<JigSide>
              label={t("drillJig.side")}
              hint={t("drillJig.sideHint")}
              options={jig.offered.sides.map((value) => ({ value, label: t(`drillJig.side.${value}`) }))}
              value={jig.sides[0] ?? null}
              busy={busy}
              onChoose={(oneSide) => onSettings({ oneSide })}
            />
          ) : null}
          {jig.stop === "two" ? (
            <label className="edge-modifier-field">
              <span {...settingHintProps(t("drillJig.side"), t("drillJig.sideHint"))}>{t("drillJig.side")}</span>
              <select value={cornerValue} disabled={busy} onChange={(event) => onSettings({ sideAcross: event.target.value.endsWith("Left") ? "left" : "right", sideUp: event.target.value.startsWith("top") ? "top" : "bottom" })}>
                {(["bottomLeft", "bottomRight", "topLeft", "topRight"] as const)
                  .filter((name) => jig.offered.sides.includes(name.endsWith("Left") ? "left" : "right") && jig.offered.sides.includes(name.startsWith("top") ? "top" : "bottom"))
                  .map((name) => <option key={name} value={name}>{t(`threadInsert.corner.${name}`)}</option>)}
              </select>
            </label>
          ) : null}
        </>
      ) : null}
      {ready && jig?.form === "plate" ? (
        <label className="edge-modifier-check" title={t("drillJig.mirrorHint")}>
          <input type="checkbox" checked={settings.mirror} disabled={busy} onChange={(event) => onSettings({ mirror: event.currentTarget.checked })} />
          <span {...settingHintProps(t("drillJig.mirror"), t("drillJig.mirrorHint"))}>{t("drillJig.mirror")}</span>
        </label>
      ) : null}
      {slider("thickness", t("drillJig.thickness"), t("drillJig.thicknessHint"), settings.thickness, 30)}
      <label className="edge-modifier-check" title={t("drillJig.labelHint")}>
        <input type="checkbox" checked={settings.label} disabled={busy} onChange={(event) => onSettings({ label: event.currentTarget.checked })} />
        <span {...settingHintProps(t("drillJig.label"), t("drillJig.labelHint"))}>{t("drillJig.label")}</span>
      </label>
      <label className="edge-modifier-check" title={t("drillJig.marksHint")}>
        <input type="checkbox" checked={settings.marks} disabled={busy} onChange={(event) => onSettings({ marks: event.currentTarget.checked })} />
        <span {...settingHintProps(t("drillJig.marks"), t("drillJig.marksHint"))}>{t("drillJig.marks")}</span>
      </label>
      {wall ? null : (
        <label className="edge-modifier-check" title={t("drillJig.screwsHint")}>
          <input type="checkbox" checked={settings.screws} disabled={busy} onChange={(event) => onSettings({ screws: event.currentTarget.checked })} />
          <span {...settingHintProps(t("drillJig.screws"), t("drillJig.screwsHint"))}>{t("drillJig.screws")}</span>
        </label>
      )}
      {settings.screws && !wall ? slider("screwDiameter", t("drillJig.screwDiameter"), t("drillJig.screwsHint"), settings.screwDiameter, 8, 0.1) : null}
      <details className="edge-modifier-field">
        <summary>{t("supportRib.more")}</summary>
        {jig && jig.stopDepth > 0 ? slider("stopDepth", t("drillJig.stopDepth"), t("drillJig.stopDepthHint"), Math.min(settings.stopDepth, Math.max(DRILL_JIG_LIMITS.stopDepth.min, jig.stopDepth)), 30) : null}
        {slider("border", t("drillJig.border"), t("drillJig.borderHint"), settings.border, 30)}
        {slider("play", t("drillJig.play"), t("drillJig.playHint"), settings.play, 0.5, 0.05, undefined, "clearance")}
      </details>
      <div className="edge-modifier-field"><span>{t("drillJig.printNote")}</span></div>

      <div className="edge-modifier-footer">
        <button type="button" className="secondary" disabled={ready && busy} onClick={ready ? onRepick : onCancel}>
          {ready ? t("threadInsert.repick") : t("common.cancel")}
        </button>
        <button type="button" className="primary" disabled={!ready || !jig || blocked || busy} onClick={onApply}>
          <Check size={17} />
          {t("drillJig.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
