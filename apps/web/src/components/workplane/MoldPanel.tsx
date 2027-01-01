"use client";

import { Fragment } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, LoaderCircle, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { t } from "@/lib/i18n";
import { settingHintProps, type SettingPictureId } from "@/lib/settingHelpCard";
import { formatClearanceLength } from "@/components/workplane/checkResultPlaces";
import { findingKindName, findingRemedy, findingValueText, formatSharePercent } from "@/components/workplane/findingText";
import { formatPrintCheckArea } from "@/components/workplane/checkResultPlaces";
import { formatEstimateNumber } from "@/lib/editorBooleans";
import { formatLengthWithUnit, lengthDisplayUnit, millimetersToDisplay } from "@/lib/measurementUnits";
import {
  MOLD_BOX_SHAPES, MOLD_CAST_MATERIAL_DATA, MOLD_CAST_MATERIALS, MOLD_DIE_DETAILS, MOLD_DIE_MODES, MOLD_DIRECTIONS, MOLD_KINDS, MOLD_LIMITS, MOLD_MATERIALS, MOLD_MIN_STRONG_WALL, MOLD_ML_PER_US_FL_OZ,
  MOLD_OPENING_KINDS, MOLD_OUTERS, MOLD_OUTPUTS, MOLD_PIECES, MOLD_POURS, moldDieClearance, moldFigureDigits, moldMixNames, moldWarningText,
  type MoldAnalysis, type MoldDirection, type MoldFigures, type MoldOpeningKind, type MoldOptions,
} from "@/lib/moldTool";
import { useLanguage } from "@/lib/useLanguage";
import { SLIP_CLIPS, SLIP_MAKES, type SlipPanelSize } from "@/lib/slipMold";
import { PRINTER_PRESETS } from "@/lib/printerPresets.generated";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

type Limited = keyof typeof MOLD_LIMITS;

/** The directions a mold of two cases or a core mold's sleeve can part in: no free one. */
const STRAIGHT_DIRECTIONS: readonly MoldDirection[] = ["auto", "z", "x", "y"];
const SIDEWAYS_DIRECTIONS: readonly MoldDirection[] = ["auto", "x", "y"];

/**
 * The mold and die tool: a two-part mold to cast in, a pour box for silicone, a silicone skin mold with its shell, a
 * core mold for a vessel, two cases to pour a mold's halves in, an open tray mold, or a punch and die for sheet, made
 * from the selected master and laid out beside it as they print. What each kind needs is shown for it.
 */
export function MoldPanel({
  targetName,
  settings: given,
  workspace,
  busy,
  error,
  analysis = null,
  figures = null,
  analysing = false,
  regenerateOf = null,
  openingKind = "sprue",
  onOpeningKind,
  onChange: onSettings,
  onApply,
  onCancel,
}: {
  targetName: string;
  settings: MoldOptions;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  /** The live check of a two-part mold, while its settings change; null before the first. */
  analysis?: MoldAnalysis | null;
  /** What the pour comes to, for every kind but the die: the volume, the mix and what there is to warn of. */
  figures?: MoldFigures | null;
  analysing?: boolean;
  /** The master's name when the panel was opened from a part of an earlier mold, to make it again. */
  regenerateOf?: string | null;
  /** With "Set the openings myself": what a click on the master in the view sets, a sprue or a vent. */
  openingKind?: MoldOpeningKind;
  onOpeningKind?: (kind: MoldOpeningKind) => void;
  onChange: (patch: Partial<MoldOptions>) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("editor.tool.mold");
  // With a slip mold's seams placed automatically the controls show the pieces found, and changing one goes on from those by hand.
  const placed = given.kind === "slip" && given.slipAuto ? figures?.slip?.used ?? null : null;
  const found: Partial<MoldOptions> = placed ? { slipSides: placed.sides, slipBase: placed.base, slipBaseSeam: placed.baseSeam, slipTurn: placed.turn } : {};
  const settings = { ...given, ...found };
  const onChange = (patch: Partial<MoldOptions>) => onSettings(
    given.slipAuto && ("slipSides" in patch || "slipBase" in patch || "slipBaseSeam" in patch || "slipTurn" in patch || patch.slipAuto === false) ? { ...found, slipAuto: false, ...patch } : patch);
  const kind = settings.kind;
  const slider = (key: Limited, step: number, label = t(`mold.${key}`), unit?: string, plain?: { max: number }, decimals?: number, hintText?: string, picture?: SettingPictureId) => (
    <EdgeModifierSlider
      label={label}
      hint={hintText}
      picture={picture}
      narrow={key === "slipPlay" || picture === "clearance"}
      value={settings[key]}
      min={MOLD_LIMITS[key][0]}
      max={MOLD_LIMITS[key][1]}
      step={step}
      decimals={decimals}
      workspace={workspace}
      length={!unit && !plain}
      unit={unit}
      coarse={plain ? { step, max: plain.max } : undefined}
      disabled={busy}
      onChange={(value) => onChange({ [key]: value } as Partial<MoldOptions>)}
    />
  );
  const radio = <K extends "kind" | "dieMode" | "dieDetail" | "direction" | "castMaterial" | "outer" | "output" | "pieces" | "pour" | "boxShape" | "moldMaterial" | "slipMake" | "slipClips">(key: K, options: readonly MoldOptions[K][], label: (option: MoldOptions[K]) => string, extra?: (option: MoldOptions[K]) => string | null, hintText?: string) => (
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t(`mold.${key}`)}>
      <span {...settingHintProps(t(`mold.${key}`), hintText)}>{t(`mold.${key}`)}</span>
      <div className="shell-opening-options">
        {options.map((option) => {
          const more = extra?.(option);
          return (
            <button
              key={String(option)}
              type="button"
              role="radio"
              aria-checked={settings[key] === option}
              className={settings[key] === option ? "active" : ""}
              disabled={busy}
              onClick={() => onChange({ [key]: option } as Partial<MoldOptions>)}
            >
              {label(option)}{more ? <small className="mold-option-figure"> {more}</small> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
  const ratingOf = (axis: string) => analysis?.ratings.find((rating) => rating.axis === axis);
  const percent = (value: number) => formatSharePercent(value);
  const best = analysis ? analysis.ratings.filter((rating) => rating.axis !== "free").sort((a, b) => a.undercutMm2 - b.undercutMm2 || b.partingArea - a.partingArea)[0] : null;
  const length = (mm: number) => formatClearanceLength(mm, workspace);
  const outerAxis = (mm: number) => formatEstimateNumber(millimetersToDisplay(mm, workspace), lengthDisplayUnit(workspace).label === "mm" ? 1 : 2);
  const vents = analysis?.highPoints.filter((point) => !point.sprue) ?? [];
  const check = (key: "keys" | "sprue" | "vents" | "ears" | "prySlots" | "pins" | "screws" | "bands" | "wick" | "seal" | "shellSplit" | "drain", disabled = false, label = t(`mold.${key}`), hintText?: string) => (
    <label className="edge-modifier-field offset-copy">
      <input type="checkbox" checked={settings[key] && !disabled} disabled={busy || disabled} onChange={(event) => onChange({ [key]: event.target.checked } as Partial<MoldOptions>)} />
      <span {...settingHintProps(label, hintText)}>{label}</span>
    </label>
  );
  const hint = (text: string) => <span className="shell-openings-summary">{text}</span>;
  const four = settings.pieces === "four";
  // Poured through the seam the openings lie in it, and in four parts too: the user's own run the way the mold opens.
  const seam = !four && settings.pour === "seam";
  const own = settings.ownOpenings && !four && !seam;
  const directionRadio = (options: readonly MoldDirection[]) => (<>
    {radio("direction", options, (option) => t(option === "auto" ? "mold.direction.auto" : `mold.direction.${option}`), (option) => {
      const rating = option === "auto" ? best : ratingOf(option);
      return rating ? t("mold.directionValue", { percent: percent(rating.undercutPercent) }) : null;
    }, best ? t("mold.directionHint", { direction: t(`mold.direction.${best.axis}`) }) : t("mold.directionOptionHint"))}
  </>);
  const mix = figures?.mix ?? null;
  // What the check above already lists as a finding, or the panel says beside its setting, is not said twice.
  const listed = kind === "twoPart" || kind === "halves" ? ["undercut", "airTrap", "thinWall", "noSprue", "openingMissed"] : kind === "slip" ? ["undercut"] : ["thinWall"];
  const slip = kind === "slip" ? figures?.slip ?? null : null;
  const unitSuffix = ` ${lengthDisplayUnit(workspace).label}`;
  const lenText = (value: number, minDecimals: MeasurementAccuracy = 1) => {
    const ws = minDecimals > workspace.accuracy ? { ...workspace, accuracy: minDecimals } : workspace;
    return formatLengthWithUnit(value, ws);
  };
  const lenNum = (value: number, minDecimals: MeasurementAccuracy = 1) => {
    const text = lenText(value, minDecimals);
    return text.endsWith(unitSuffix) ? text.slice(0, -unitSuffix.length) : text;
  };
  const degreesText = (value: number) => formatEstimateNumber(value, Number.isInteger(value) ? 0 : 1);
  const setupText = (setup: { sides: number; base: boolean; baseSeam: number; turn: number }) => {
    let text = setup.sides === 1 ? t("mold.slipSetupOne") : t("mold.slipSetup", { sides: setup.sides });
    if (setup.base) text = t("mold.slipSetupBase", { setup: text, mm: lenText(setup.baseSeam) });
    if (setup.sides > 1 && setup.turn) text = t("mold.slipSetupTurn", { setup: text, degrees: degreesText(setup.turn) });
    return text;
  };
  const shownWarnings = (figures?.warnings ?? []).filter((warning) => !listed.includes(warning));
  const moldFigure = (value: number, baseDigits: number) => formatEstimateNumber(value, moldFigureDigits(value, baseDigits));
  const grams = (value: number) => moldFigure(value, 0);
  // A slip mold's cases, each poured on its own: the mix shared out by each piece's plaster, and the panels larger than
  // the plate (turned either way on it) or taller than the printer prints.
  const slipDry = slip ? slip.pieces.reduce((sum, piece) => sum + piece.dryKg, 0) : 0;
  const printer = PRINTER_PRESETS.find((preset) => preset.id === workspace.printer) ?? null;
  const tooBig = (size: SlipPanelSize) => {
    const fits = (size.x <= workspace.width && size.y <= workspace.depth) || (size.x <= workspace.depth && size.y <= workspace.width);
    return !fits || (printer !== null && size.z > printer.height);
  };
  const slipPanelName = (size: SlipPanelSize) => {
    const role = `mold.part.slip${size.name[0].toUpperCase()}${size.name.slice(1)}` as Parameters<typeof t>[0];
    const named = t(role, { name: "", number: size.number }).trim();
    return size.piece ? t("mold.part.piece", { part: named, piece: size.piece }) : named;
  };
  const clearance = lenText(moldDieClearance(settings.dieMode, settings.material), 2);
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel mold-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("mold.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="mold" />
          <button type="button" aria-label={t("mold.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span>{t("mold.help")}</span>
      </div>

      <>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("mold.kind")}>
          <span {...settingHintProps(t("mold.kind"), t(`mold.kindHint.${kind}`))}>{t("mold.kind")}</span>
          <div className="shell-opening-options">
            {MOLD_KINDS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={kind === option}
                className={kind === option ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ kind: option })}
              >
                {t(`mold.kind.${option}`)}
              </button>
            ))}
          </div>
          <span className="shell-openings-summary">{t(`mold.kindHint.${kind}`)}</span>
        </div>

        {kind === "twoPart" ? (<>
          {radio("castMaterial", MOLD_CAST_MATERIALS, (option) => t(`mold.castMaterial.${option}`), undefined, t("mold.castMaterialHint"))}
          <span className="shell-openings-summary">{t("mold.castMaterialHint")}</span>
          {radio("pieces", MOLD_PIECES, (option) => t(`mold.pieces.${option}`), undefined, t(`mold.piecesHint.${settings.pieces}`))}
          {four ? hint(t("mold.piecesHint.four")) : null}
          {directionRadio(MOLD_DIRECTIONS)}
          {best ? <span className="shell-openings-summary">{t("mold.directionHint", { direction: t(`mold.direction.${best.axis}`) })}</span> : null}
          {settings.direction === "free" ? (<>
            {slider("openTilt", 1, t("mold.openTilt"), "°", undefined, undefined, t("mold.openHint"))}
            {slider("openTurn", 1, t("mold.openTurn"), "°", undefined, undefined, t("mold.openHint"))}
            <span className="shell-openings-summary">{t("mold.openHint")}</span>
          </>) : null}
          {four ? null : (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.autoParting} disabled={busy} onChange={(event) => onChange({ autoParting: event.target.checked })} />
            <span {...settingHintProps(t("mold.autoParting"), t("mold.autoPartingHint"))}>{t("mold.autoParting")}</span>
          </label>
          {settings.autoParting ? <span className="shell-openings-summary">{t("mold.autoPartingHint")}</span> : (<>
            {slider("parting", 1, t("mold.parting"), "%", undefined, undefined, t("mold.partingHint"))}
            <span className="shell-openings-summary">{t("mold.partingHint")}</span>
          </>)}
          {radio("pour", MOLD_POURS, (option) => t(`mold.pour.${option}`), undefined, t(`mold.pourHint.${settings.pour}`))}
          {hint(t(`mold.pourHint.${settings.pour}`))}
          {radio("outer", MOLD_OUTERS, (option) => t(`mold.outer.${option}`), undefined, t(`mold.outerHint.${settings.outer}`))}
          <span className="shell-openings-summary">{t(`mold.outerHint.${settings.outer}`)}</span>
          </>)}
          {slider("wall", 0.5, undefined, undefined, undefined, undefined, t("mold.wallHint"))}
          {settings.wall < MOLD_MIN_STRONG_WALL ? <span className="shell-openings-summary">{t("mold.warning.thinWall")}</span> : null}
          {check("keys", false, undefined, t("mold.keysHint"))}
          {four ? null : check("seal", false, undefined, t("mold.sealHint"))}
          {four || seam ? null : (
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.ownOpenings} disabled={busy} onChange={(event) => onChange({ ownOpenings: event.target.checked })} />
            <span {...settingHintProps(t("mold.ownOpenings"), t("mold.ownOpeningsHint"))}>{t("mold.ownOpenings")}</span>
          </label>
          )}
          {own ? (<>
            {/* The user sets the openings (Discussion #1806): the kind a click in the view sets, and the list of those set. */}
            <span className="shell-openings-summary">{t("mold.ownOpeningsHint")}</span>
            <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("mold.openings.kind")}>
              <span {...settingHintProps(t("mold.openings.kind"), t("mold.ownOpeningsHint"))}>{t("mold.openings.kind")}</span>
              <div className="shell-opening-options">
                {MOLD_OPENING_KINDS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={openingKind === option}
                    className={openingKind === option ? "active" : ""}
                    disabled={busy}
                    onClick={() => onOpeningKind?.(option)}
                  >
                    {t(`mold.openings.${option}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="edge-modifier-field mold-vents mold-openings" role="group" aria-label={t("mold.openings.title")}>
              <span>{t("mold.openings.title")}</span>
              {settings.openings.length ? (
                <ul>
                  {settings.openings.map((opening, index) => (
                    <li key={index} data-kind={opening.kind}>
                      <span>
                        {t(`mold.openings.${opening.kind}`)} · {outerAxis(opening.x)} / {outerAxis(opening.y)} {lengthDisplayUnit(workspace).label}
                        {analysis?.missedOpenings?.includes(index) ? <small> ({t("mold.openings.missed")})</small> : null}
                      </span>
                      <button type="button" aria-label={t("mold.openings.remove")} title={t("mold.openings.remove")} disabled={busy} onClick={() => onChange({ openings: settings.openings.filter((_, other) => other !== index) })}>
                        <X size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <small>{t("mold.openings.none")}</small>}
              <div className="shell-opening-options">
                <button type="button" disabled={busy || !analysis?.suggested.length} onClick={() => onChange({ openings: (analysis?.suggested ?? []).map((opening) => ({ ...opening })) })}>{t("mold.openings.suggested")}</button>
                <button type="button" disabled={busy || !settings.openings.length} onClick={() => onChange({ openings: [] })}>{t("mold.openings.removeAll")}</button>
              </div>
            </div>
            {settings.openings.some((opening) => opening.kind === "sprue") ? null : <span className="shell-openings-summary">{t("mold.warning.noSprue")}</span>}
          </>) : (<>
          {check("sprue", false, undefined, t("mold.sprueHint"))}
          {check("vents", !settings.sprue, undefined, t("mold.ventsHint"))}
          </>)}
          {!own && settings.sprue && settings.vents && analysis ? (
            <div className="edge-modifier-field mold-vents" role="group" aria-label={t("mold.vents.title")}>
              <span>{t("mold.vents.title")}</span>
              {vents.length ? vents.map((point, index) => (
                <label key={index} className="offset-copy">
                  <input
                    type="checkbox"
                    checked={!settings.ventsOff.includes(index)}
                    disabled={busy}
                    onChange={(event) => onChange({ ventsOff: event.target.checked ? settings.ventsOff.filter((value) => value !== index) : [...settings.ventsOff, index] })}
                  />
                  <span>{t("mold.vents.item", { number: index + 1 })}</span>
                </label>
              )) : <small>{t("mold.vents.none")}</small>}
            </div>
          ) : null}
          {check("wick", !own && !settings.sprue, undefined, t("mold.wickHint"))}
          {settings.wick ? hint(t("mold.wickHint")) : null}
          {four ? null : (<>
          {check("prySlots", false, undefined, t("mold.prySlotsHint"))}
          {check("ears", false, undefined, t("mold.earsHint"))}
          {check("screws", false, undefined, t("mold.screwsHint"))}
          </>)}
          {settings.outer === "block" || four ? check("bands", false, undefined, t("mold.bandsHint")) : null}
          {slider("shrinkage", 0.05, t("mold.shrinkage"), "%", undefined, undefined, t("mold.shrinkageHint"))}
          <span className="shell-openings-summary">{t("mold.shrinkageHint")}</span>
          {radio("output", MOLD_OUTPUTS, (option) => t(`mold.output.${option}`), undefined, t(`mold.outputHint.${settings.output}`))}
          <span className="shell-openings-summary">{t(`mold.outputHint.${settings.output}`)}</span>
        </>) : null}

        {kind === "box" ? (<>
          {radio("boxShape", MOLD_BOX_SHAPES, (option) => t(`mold.boxShape.${option}`), undefined, t(`mold.boxShapeHint.${settings.boxShape}`))}
          {settings.boxShape === "contour" ? hint(t("mold.boxShapeHint.contour")) : null}
          {slider("gap", 0.5, undefined, undefined, undefined, undefined, t("mold.gapHint"))}
          <span className="shell-openings-summary">{t("mold.gapHint")}</span>
          {slider("above", 0.5, undefined, undefined, undefined, undefined, t("mold.aboveHint"))}
          {slider("wall", 0.5, t("mold.frameWall"), undefined, undefined, undefined, t("mold.wallHint"))}
          {slider("floor", 0.5, t("mold.basePlate"), undefined, undefined, undefined, t("mold.floorHint"))}
        </>) : null}

        {kind === "skin" ? (<>
          {slider("gap", 0.5, t("mold.skinGap"), undefined, undefined, undefined, t("mold.skinGapHint"))}
          {slider("wall", 0.5, t("mold.shellWall"), undefined, undefined, undefined, t("mold.wallHint"))}
          {settings.wall < MOLD_MIN_STRONG_WALL ? hint(t("mold.warning.thinWall")) : null}
          {slider("floor", 0.5, t("mold.basePlate"), undefined, undefined, undefined, t("mold.floorHint"))}
          {check("shellSplit", false, undefined, t("mold.shellSplitHint.skin"))}
          {hint(t("mold.shellSplitHint.skin"))}
          {check("vents", false, undefined, t("mold.ventsHint"))}
        </>) : null}

        {kind === "core" ? (<>
          {radio("castMaterial", MOLD_CAST_MATERIALS, (option) => t(`mold.castMaterial.${option}`), undefined, t("mold.castMaterialHint"))}
          {check("shellSplit", false, undefined, t("mold.shellSplitHint.core"))}
          {hint(t("mold.shellSplitHint.core"))}
          {settings.shellSplit ? radio("direction", SIDEWAYS_DIRECTIONS, (option) => t(option === "auto" ? "mold.direction.auto" : `mold.direction.${option}`), undefined, t("mold.directionOptionHint")) : null}
          {slider("wall", 0.5, undefined, undefined, undefined, undefined, t("mold.wallHint"))}
          {settings.wall < MOLD_MIN_STRONG_WALL ? hint(t("mold.warning.thinWall")) : null}
          {slider("floor", 0.5, t("mold.basePlate"), undefined, undefined, undefined, t("mold.floorHint"))}
          {check("keys", false, undefined, t("mold.keysHint"))}
          {check("bands", false, undefined, t("mold.bandsHint"))}
          {check("drain", false, undefined, t("mold.drainHint"))}
          {settings.drain ? slider("drainDiameter", 0.5, undefined, undefined, undefined, undefined, t("mold.drainHint")) : null}
          {slider("shrinkage", 0.05, t("mold.shrinkage"), "%", undefined, undefined, t("mold.shrinkageHint"))}
          <span className="shell-openings-summary">{t("mold.shrinkageHint")}</span>
        </>) : null}

        {kind === "halves" ? (<>
          {radio("moldMaterial", MOLD_MATERIALS, (option) => t(`mold.moldMaterial.${option}`), undefined, t(`mold.moldMaterialHint.${settings.moldMaterial}`))}
          {hint(t(`mold.moldMaterialHint.${settings.moldMaterial}`))}
          {directionRadio(STRAIGHT_DIRECTIONS)}
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.autoParting} disabled={busy} onChange={(event) => onChange({ autoParting: event.target.checked })} />
            <span {...settingHintProps(t("mold.autoParting"), t("mold.autoPartingHint"))}>{t("mold.autoParting")}</span>
          </label>
          {settings.autoParting ? hint(t("mold.autoPartingHint")) : (<>
            {slider("parting", 1, t("mold.parting"), "%", undefined, undefined, t("mold.partingHint"))}
            {hint(t("mold.partingHint"))}
          </>)}
          {slider("gap", 0.5, t("mold.around"), undefined, undefined, undefined, t(`mold.moldMaterialHint.${settings.moldMaterial}`))}
          {slider("wall", 0.5, t("mold.frameWall"), undefined, undefined, undefined, t("mold.wallHint"))}
          {slider("floor", 0.5, t("mold.casePlate"), undefined, undefined, undefined, t("mold.floorHint"))}
          {check("keys", false, t("mold.natches"), t("mold.keysHint"))}
          {check("sprue", false, t("mold.spare"), t("mold.sprueHint"))}
          {settings.sprue ? slider("sprueDiameter", 0.5, undefined, undefined, undefined, undefined, t("mold.sprueDiameterHint")) : null}
          {radio("castMaterial", MOLD_CAST_MATERIALS, (option) => t(`mold.castMaterial.${option}`), undefined, t("mold.castMaterialHint"))}
          {slider("shrinkage", 0.05, t("mold.shrinkage"), "%", undefined, undefined, t("mold.shrinkageHint"))}
          <span className="shell-openings-summary">{t("mold.shrinkageHint")}</span>
        </>) : null}

        {kind === "slip" ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.slipAuto} disabled={busy} onChange={(event) => onChange({ slipAuto: event.target.checked })} />
            <span {...settingHintProps(t("mold.slipAuto"), t("mold.slipAutoHint"))}>{t("mold.slipAuto")}</span>
          </label>
          {placed ? hint(t("mold.slipAutoIs", { setup: setupText(placed) })) : null}
          {slip && !slip.ok ? <div className="edge-modifier-error" role="alert">{t("mold.slipStuck")}</div> : null}
          {slip?.guide ? hint(t("mold.slipGuides")) : null}
          <div className="edge-modifier-field shell-openings">
            <div className="shell-opening-options">
              <button
                type="button"
                className="active"
                disabled={busy || !slip?.optimal}
                onClick={() => slip?.optimal && onChange({ slipSides: slip.optimal.sides, slipBase: slip.optimal.base, slipBaseSeam: slip.optimal.baseSeam, slipTurn: slip.optimal.turn })}
              >
                {t("mold.slipOptimal")}
              </button>
            </div>
            {slip ? hint(slip.optimal ? `${t("mold.slipOptimalIs", { setup: setupText(slip.optimal) })}${slip.optimalOnRidges ? ` ${t("mold.slipOptimalRidges")}` : ""}` : t("mold.slipOptimalNone")) : null}
          </div>
          {radio("slipMake", SLIP_MAKES, (option) => t(`mold.slipMake.${option}`), undefined, t("mold.kindHint.slip"))}
          {settings.slipMake === "cases" ? (<>
            {radio("slipClips", SLIP_CLIPS, (option) => t(`mold.slipClips.${option}`), undefined, t("mold.slipClipsHint"))}
            {slider("wall", 0.2, t("mold.slipCaseWall"), undefined, undefined, undefined, t("mold.wallHint"))}
            <label className="edge-modifier-field offset-copy">
              <input type="checkbox" checked={settings.slipFitTest} disabled={busy} onChange={(event) => onChange({ slipFitTest: event.target.checked })} />
              <span {...settingHintProps(t("mold.slipFitTest"), t("mold.slipFitTestHint"))}>{t("mold.slipFitTest")}</span>
            </label>
            {settings.slipFitTest ? hint(t("mold.slipFitTestHint")) : null}
            {slider("slipPlay", 0.05, t("mold.slipPlay"), undefined, undefined, undefined, t("mold.slipPlayHint"))}
            {hint(t("mold.slipPlayHint"))}
            {hint(t("mold.slipCasesHint"))}
            {hint(t("mold.slipTips"))}
            {slip?.cases ? hint(t(`mold.slipClipsCount.${slip.cases.clipKind}`, { count: slip.cases.clips, most: slip.cases.perCase, mm: lenText(slip.cases.pair) })) : null}
          </>) : null}
          {slider("slipSides", 1, t("mold.slipSides"), undefined, { max: 6 }, undefined, t("mold.slipSidesHint"))}
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.slipBase} disabled={busy} onChange={(event) => onChange({ slipBase: event.target.checked })} />
            <span {...settingHintProps(t("mold.slipBase"), t("mold.slipBaseHint"))}>{t("mold.slipBase")}</span>
          </label>
          {settings.slipBase ? slider("slipBaseSeam", 0.5, t("mold.slipBaseSeam"), undefined, undefined, undefined, t("mold.slipBaseSeamHint")) : null}
          {settings.slipSides > 1 ? slider("slipTurn", 1, t("mold.slipTurn"), "°", undefined, 1, t("mold.slipGuides")) : null}
          {slider("gap", 1, t("mold.slipPlaster"), undefined, undefined, undefined, t("mold.slipPlasterHint"))}
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.slipSpout} disabled={busy} onChange={(event) => onChange({ slipSpout: event.target.checked })} />
            <span {...settingHintProps(t("mold.slipSpout"), t("mold.slipSpoutHint"))}>{t("mold.slipSpout")}</span>
          </label>
          {slider("spare", 1, t(settings.slipSpout ? "mold.spoutHeight" : "mold.spareHeight"), undefined, undefined, undefined, t(settings.slipSpout ? "mold.slipSpoutHint" : "mold.spareHeightHint"))}
          {settings.slipSpout ? hint(t("mold.slipSpoutHint")) : null}
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.slipStraps} disabled={busy} onChange={(event) => onChange({ slipStraps: event.target.checked })} />
            <span {...settingHintProps(t("mold.slipStraps"), slip?.straps ? t("mold.slipStrapsHint", { count: slip.straps }) : t("mold.slipStrapsOptionHint"))}>{t("mold.slipStraps")}</span>
          </label>
          {settings.slipStraps && slip ? hint(slip.straps ? t("mold.slipStrapsHint", { count: slip.straps }) : t("mold.slipStrapsNone")) : null}
          {check("keys", false, t("mold.slipSeamKeys"), t("mold.keysHint"))}
          {settings.keys ? (<>
            {slider("keySize", 0.5, undefined, undefined, undefined, undefined, t("mold.keySizeHint"))}
            {slider("keyFit", 0.05, undefined, undefined, undefined, undefined, t("mold.keyFitHint"), "clearance")}
            {settings.slipBase && settings.slipMake === "cases" ? (<>
              <label className="edge-modifier-field offset-copy">
                <input type="checkbox" checked={settings.slipThickBase} disabled={busy} onChange={(event) => onChange({ slipThickBase: event.target.checked })} />
                <span {...settingHintProps(t("mold.slipThickBase"), t("mold.slipThickBaseHint"))}>{t("mold.slipThickBase")}</span>
              </label>
              {settings.slipThickBase ? hint(t("mold.slipThickBaseHint")) : null}
            </>) : null}
          </>) : null}
          {(() => {
            const slipShrinkHint = t("mold.slipShrinkageHint", { percent: formatEstimateNumber((1 / ((1 - settings.shrinkage / 100) * (1 + settings.plasterExpansion / 100)) - 1) * 100, 2) });
            return (<>
              {slider("shrinkage", 0.1, t("mold.clayShrinkage"), "%", undefined, undefined, slipShrinkHint)}
              {slider("plasterExpansion", 0.01, t("mold.plasterExpansion"), "%", undefined, undefined, slipShrinkHint)}
              {hint(slipShrinkHint)}
            </>);
          })()}
          <div className="edge-modifier-field tool-plain-section">
            <strong>{t("mold.slipPieces")}</strong>
            {analysing && !slip ? <span className="shell-openings-summary" role="status"><LoaderCircle className="edge-modifier-spinner" size={15} />{t("mold.analysis.running")}</span> : null}
            {slip ? (
              <div className={`mold-analysis${analysing ? " stale" : ""}`} aria-live="polite">
                <p>{slip.ok ? t("mold.slipAllOk") : null}{slip.keys ? ` ${t("mold.slipKeys", { count: slip.keys })}` : ""}</p>
                <ul className="layer-check-list" aria-label={t("mold.slipPieces")}>
                  {slip.pieces.map((piece) => {
                    const name = piece.name === "base" ? t("mold.slipPieceBase") : t("mold.slipPieceSide", { number: piece.number });
                    const stuck = piece.stuckMm2 >= 5;
                    return (<Fragment key={`${piece.name}${piece.number}`}>
                      <li className={`layer-check-row ${stuck ? "problem" : "hint"}`}>
                        <span className="layer-check-row-text"><span className="layer-check-remedy">{stuck
                          ? t("mold.slipPieceStuck", { piece: name, area: formatPrintCheckArea(piece.stuckMm2), from: lenNum(piece.from), to: lenText(piece.to), kg: formatEstimateNumber(piece.dryKg, 2) })
                          : t("mold.slipPieceOk", { piece: name, kg: formatEstimateNumber(piece.dryKg, 2) })}
                          {settings.slipMake === "cases" && mix && mix.bG > 0.5 && slipDry > 0
                            ? ` · ${t("mold.slipPieceMix", { a: grams((mix.aG * piece.dryKg) / slipDry), b: grams((mix.bG * piece.dryKg) / slipDry), nameA: moldMixNames(mix.material)[0], nameB: moldMixNames(mix.material)[1] })}`
                            : null}</span></span>
                      </li>
                      {piece.drags ? (
                        <li className="layer-check-row warning">
                          <span className="layer-check-row-text"><span className="layer-check-remedy">{t("mold.slipPieceDrags", { piece: name, area: formatPrintCheckArea(piece.dragMm2), from: lenNum(piece.dragFrom), to: lenText(piece.dragTo) })}</span></span>
                        </li>
                      ) : null}
                    </Fragment>);
                  })}
                  {settings.slipMake === "cases" ? (slip.cases?.sizes ?? []).filter(tooBig).map((size) => (
                    <li key={`size-${size.name}${size.number}-${size.piece ?? 0}`} className="layer-check-row warning">
                      <span className="layer-check-row-text"><span className="layer-check-remedy">{printer
                        ? t("mold.slipTooBig", { part: slipPanelName(size), x: lenNum(size.x), y: lenNum(size.y), z: lenText(size.z), w: lenNum(workspace.width), d: lenNum(workspace.depth), h: lenText(printer.height) })
                        : t("mold.slipTooBigPlate", { part: slipPanelName(size), x: lenNum(size.x), y: lenText(size.y), w: lenNum(workspace.width), d: lenText(workspace.depth) })}</span></span>
                    </li>
                  )) : null}
                  {slip.flags.filter((flag) => flag.kind !== "locks").map((flag) => (
                    <li key={flag.kind === "offSeam" ? `${flag.kind}${flag.angle}` : flag.kind} className="layer-check-row warning">
                      <span className="layer-check-row-text"><span className="layer-check-remedy">{flag.kind === "seamInFoot"
                        ? t("mold.slipFlag.seamInFoot", { seam: lenText(flag.seam), foot: lenText(flag.foot) })
                        : flag.kind === "keysThin" ? t("mold.slipFlag.keysThin", { plaster: lenText(flag.plaster), key: lenText(flag.key) })
                        : flag.kind === "narrow" ? t("mold.slipFlag.narrow", { degrees: formatEstimateNumber(flag.degrees, 0) })
                        : flag.kind === "offSeam" ? t("mold.slipFlag.offSeam", { angle: degreesText(flag.angle), turn: degreesText(flag.turn) })
                        : flag.kind === "clipsThick" ? t("mold.slipFlag.clipsThick", { mm: lenText(flag.mm) })
                        : t("mold.slipFlag.noHollow")}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </>) : null}

        {kind === "tray" ? (<>
          {slider("wall", 0.5, undefined, undefined, undefined, undefined, t("mold.wallHint"))}
          {settings.wall < MOLD_MIN_STRONG_WALL ? <span className="shell-openings-summary">{t("mold.warning.thinWall")}</span> : null}
          {slider("floor", 0.5, undefined, undefined, undefined, undefined, t("mold.floorHint"))}
        </>) : null}

        {kind === "die" ? (<>
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("mold.dieMode")}>
            <span {...settingHintProps(t("mold.dieMode"), t("mold.dieModeHint"))}>{t("mold.dieMode")}</span>
            <div className="shell-opening-options">
              {MOLD_DIE_MODES.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={settings.dieMode === option}
                  className={settings.dieMode === option ? "active" : ""}
                  disabled={busy}
                  onClick={() => onChange({ dieMode: option })}
                >
                  {t(`mold.dieMode.${option}`)}
                </button>
              ))}
            </div>
          </div>
          {slider("material", 0.1, undefined, undefined, undefined, undefined, t(settings.dieMode === "cut" ? "mold.clearanceCut" : "mold.clearanceForm", { mm: clearance }))}
          <span className="shell-openings-summary">{t(settings.dieMode === "cut" ? "mold.clearanceCut" : "mold.clearanceForm", { mm: clearance })}</span>
          {settings.dieMode === "relief" ? (<>
            <span className="shell-openings-summary">{t("mold.reliefHint")}</span>
            {radio("dieDetail", MOLD_DIE_DETAILS, (option) => t(`mold.dieDetail.${option}`), undefined, t("mold.dieDetailHint"))}
            <span className="shell-openings-summary">{t("mold.dieDetailHint")}</span>
          </>) : slider("depth", 0.5, undefined, undefined, undefined, undefined, t("mold.depthHint"))}
          {slider("base", 0.5, undefined, undefined, undefined, undefined, t("mold.baseHint"))}
          {check("pins", false, undefined, t("mold.pinsHint"))}
        </>) : null}

        {kind === "twoPart" || kind === "tray" || kind === "core" ? <span className="shell-openings-summary">{t("mold.heatHint")}</span> : null}
        {kind === "box" ? <span className="shell-openings-summary">{t("mold.siliconeHint")}</span> : null}
        {kind === "skin" ? hint(t("mold.skinHint")) : null}
        {kind === "core" ? hint(t("mold.coreHint")) : null}
        {kind === "halves" ? hint(t("mold.halvesHint")) : null}
      </>

      {kind === "twoPart" ? (
        <details className="edge-modifier-field">
          <summary>{t("mold.advancedTwoPart")}</summary>
          {settings.keys ? (<>{slider("keySize", 0.5, undefined, undefined, undefined, undefined, t("mold.keySizeHint"))}{slider("keyFit", 0.05, undefined, undefined, undefined, undefined, t("mold.keyFitHint"), "clearance")}</>) : null}
          {own || settings.sprue ? slider("sprueDiameter", 0.5, undefined, undefined, undefined, undefined, t("mold.sprueDiameterHint")) : null}
          {own || (settings.sprue && settings.vents) ? slider("ventDiameter", 0.5, undefined, undefined, undefined, undefined, t("mold.ventDiameterHint")) : null}
          {settings.wick ? slider("wickDiameter", 0.1, undefined, undefined, undefined, undefined, t("mold.wickHint")) : null}
          {settings.ears && !four ? slider("boltDiameter", 0.1, undefined, undefined, undefined, undefined, t("mold.boltDiameterHint")) : null}
          {settings.screws && !four ? slider("screwDiameter", 0.1, undefined, undefined, undefined, undefined, t("mold.boltDiameterHint")) : null}
          {settings.sprue && !own && !four && !seam ? (<>{slider("sprueShiftX", 0.5, undefined, undefined, undefined, undefined, t("mold.sprueShiftXHint"))}{slider("sprueShiftY", 0.5, undefined, undefined, undefined, undefined, t("mold.sprueShiftYHint"))}</>) : null}
          {MOLD_CAST_MATERIAL_DATA[settings.castMaterial].rigid ? slider("draftLimit", 0.5, t("mold.draftLimit"), "°", undefined, undefined, t("mold.draftLimitHint")) : null}
          {slider("density", 0.05, t("mold.density"), "g/cm³", undefined, undefined, t("mold.densityHint"))}
        </details>
      ) : null}
      {kind === "skin" ? (
        <details className="edge-modifier-field">
          <summary>{t("mold.advancedTwoPart")}</summary>
          {slider("sprueDiameter", 0.5, undefined, undefined, undefined, undefined, t("mold.sprueDiameterHint"))}
          {settings.vents ? slider("ventDiameter", 0.5, undefined, undefined, undefined, undefined, t("mold.ventDiameterHint")) : null}
          {settings.shellSplit ? slider("screwDiameter", 0.1, undefined, undefined, undefined, undefined, t("mold.boltDiameterHint")) : null}
        </details>
      ) : null}
      {kind === "core" || kind === "halves" ? (
        <details className="edge-modifier-field">
          <summary>{t("mold.advancedTwoPart")}</summary>
          {settings.keys ? (<>{slider("keySize", 0.5, undefined, undefined, undefined, undefined, t("mold.keySizeHint"))}{slider("keyFit", 0.05, undefined, undefined, undefined, undefined, t("mold.keyFitHint"), "clearance")}</>) : null}
          {kind === "core" ? slider("density", 0.05, t("mold.density"), "g/cm³", undefined, undefined, t("mold.densityHint")) : null}
        </details>
      ) : null}
      {kind === "die" ? (
        <details className="edge-modifier-field">
          <summary>{t("mold.advancedDie")}</summary>
          {settings.dieMode === "form" ? (<>{slider("rounding", 0.1, undefined, undefined, undefined, undefined, t("mold.roundingHint"))}<span className="shell-openings-summary">{t("mold.roundingHint")}</span></>) : null}
          {settings.pins ? (<>{slider("pinDiameter", 0.5, undefined, undefined, undefined, undefined, t("mold.pinDiameterHint"))}{slider("pinFit", 0.05, undefined, undefined, undefined, undefined, t("mold.pinFitHint"), "clearance")}</>) : null}
        </details>
      ) : null}

      {kind === "twoPart" || kind === "halves" ? (
        <div className="edge-modifier-field tool-plain-section">
          <strong>{t("mold.analysis")}</strong>
          {analysing && !analysis ? <span className="shell-openings-summary" role="status"><LoaderCircle className="edge-modifier-spinner" size={15} />{t("mold.analysis.running")}</span> : null}
          {analysis ? (
            <div className={`mold-analysis${analysing ? " stale" : ""}`} aria-live="polite">
              <p>{t("mold.analysis.outer", { x: outerAxis(analysis.outer[0]), y: outerAxis(analysis.outer[1]), z: length(analysis.outer[2]) })}</p>
              {kind === "twoPart" ? <p>{t("mold.analysis.volume", { ml: moldFigure(analysis.volume, 1), oz: moldFigure(analysis.volume / MOLD_ML_PER_US_FL_OZ, 2) })} · {t("mold.analysis.weight", { g: grams(analysis.weightG) })}</p> : null}
              <p>{analysis.rating.undercutMm2 >= 5
                ? t("mold.analysis.undercut", { area: formatPrintCheckArea(analysis.rating.undercutMm2), percent: percent(analysis.rating.undercutPercent) })
                : t("mold.analysis.noUndercut")}</p>
              {analysis.fourParts ? <p>{t("mold.analysis.fourParts", { percent: percent(analysis.fourParts.undercutPercent), direction: t(`mold.direction.${analysis.fourParts.axis}`) })}</p> : null}
              {kind === "twoPart" && !analysis.findings.some((finding) => finding.kind === "airTrap") && (own ? settings.openings.some((opening) => opening.kind === "sprue") : settings.sprue) ? <p>{t("mold.analysis.airOk")}</p> : null}
              {analysis.findings.length ? (
                <ul className="layer-check-list" aria-label={t("mold.analysis")}>
                  {analysis.findings.map((finding) => (
                    <li key={finding.id} className={`layer-check-row ${finding.level}`} data-kind={finding.kind}>
                      <span className="layer-check-row-text">
                        <strong>{[findingKindName(finding), findingValueText(finding, workspace)].filter(Boolean).join(" ")}{finding.areaMm2 > 0 ? `, ${formatPrintCheckArea(finding.areaMm2)}` : ""}</strong>
                        <span className="layer-check-row-level">{t(`finding.level.${finding.level}`)}</span>
                        <span className="layer-check-remedy">{findingRemedy(finding, workspace)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <span className="shell-openings-summary">{t("mold.analysis.preview")}</span>
            </div>
          ) : null}
        </div>
      ) : null}
      {kind !== "die" ? (
        <div className="edge-modifier-field tool-plain-section mold-mix">
          <strong>{t("mold.mix")}</strong>
          {analysing && !figures ? <span className="shell-openings-summary" role="status"><LoaderCircle className="edge-modifier-spinner" size={15} />{t("mold.analysis.running")}</span> : null}
          {figures ? (
            <div className={`mold-analysis${analysing ? " stale" : ""}`} aria-live="polite">
              {kind !== "twoPart" && kind !== "halves" && figures.outer ? <p>{t("mold.analysis.outer", { x: outerAxis(figures.outer[0]), y: outerAxis(figures.outer[1]), z: length(figures.outer[2]) })}</p> : null}
              <p>{t("mold.analysis.poured", { ml: moldFigure(figures.volume, 1), oz: moldFigure(figures.volume / MOLD_ML_PER_US_FL_OZ, 2) })}</p>
              {figures.saved !== undefined && figures.saved >= 1 ? <p>{t("mold.analysis.saved", { ml: formatEstimateNumber(figures.saved, 0), percent: formatEstimateNumber((figures.saved / (figures.saved + figures.volume)) * 100, 0) })}</p> : null}
              {mix ? (
                <p>{mix.bG > 0.5
                  ? t("mold.analysis.mix", { g: grams(mix.totalG), percent: formatEstimateNumber(mix.allowance, 0), a: grams(mix.aG), b: grams(mix.bG), nameA: moldMixNames(mix.material)[0], nameB: moldMixNames(mix.material)[1] })
                  : t("mold.analysis.mixOne", { g: grams(mix.totalG), percent: formatEstimateNumber(mix.allowance, 0) })}</p>
              ) : null}
              {mix && mix.cost !== null ? <p>{t("mold.analysis.cost", { cost: moldFigure(mix.cost, 2) })}</p> : null}
              {shownWarnings.length ? (
                <ul className="layer-check-list" aria-label={t("mold.mix")}>
                  {shownWarnings.map((warning) => (
                    <li key={warning} className="layer-check-row hint" data-kind={warning}>
                      <span className="layer-check-row-text"><span className="layer-check-remedy">{moldWarningText(warning, 0, figures.rimCut, workspace)}</span></span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <details>
            <summary>{t("mold.mixDetails")}</summary>
            {slider("allowance", 1, t("mold.allowance"), "%", undefined, undefined, t("mold.allowanceHint"))}
            {slider("mixA", 1, t("mold.mixA"), undefined, { max: 200 }, undefined, t("mold.mixHint"))}
            {slider("mixB", 1, t("mold.mixB"), undefined, { max: 200 }, undefined, t("mold.mixHint"))}
            {slider("price", 0.5, t("mold.price"), undefined, { max: 100 }, undefined, t("mold.mixHint"))}
            {kind === "tray" ? slider("density", 0.05, t("mold.density"), "g/cm³", undefined, undefined, t("mold.densityHint")) : null}
            {hint(t("mold.mixHint"))}
          </details>
        </div>
      ) : null}
      {regenerateOf ? <span className="shell-openings-summary">{t("mold.regenerateHint", { name: regenerateOf })}</span> : null}
      {error ? <div className="edge-modifier-error" role="alert">{error}</div> : busy ? <span className="shell-openings-summary" role="status"><LoaderCircle className="edge-modifier-spinner" size={15} />{t("mold.working")}</span> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("mold.working") : regenerateOf ? t("mold.regenerate") : t("mold.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
