"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, Dices, X } from "lucide-react";
import { useRef } from "react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { t, tPlural } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { formatLengthWithUnit, lengthDisplayUnit } from "@/lib/measurementUnits";
import { useLanguage } from "@/lib/useLanguage";
import {
  HOLE_PATTERN_MANY_HOLES,
  HOLE_PATTERN_MAX_HOLES,
  HOLE_PATTERN_MAX_EDGE_BORDER,
  HOLE_PATTERN_MAX_MARGIN,
  HOLE_PATTERN_MAX_PER_ROW,
  HOLE_PATTERN_MAX_PERIMETER_COUNT,
  HOLE_PATTERN_MAX_SEED,
  HOLE_PATTERN_MAX_SIZE,
  HOLE_PATTERN_MAX_SIZE_SPREAD,
  HOLE_PATTERN_MAX_HOLE_ANGLE,
  HOLE_PATTERN_MAX_HOLE_TILT,
  HOLE_PATTERN_MAX_SPACING,
  HOLE_PATTERN_MAX_TURN_SPREAD,
  HOLE_PATTERN_MIN_SIZE,
  HOLE_PATTERN_MIN_PERIMETER_COUNT,
  HOLE_PATTERN_MIN_WALL,
  MAX_CORNER_COUNT,
  MIN_CORNER_COUNT,
  MIN_ROUND_COUNT,
  normalizeCornerCount,
  normalizeHoleSeed,
  normalizeRandomCount,
  normalizeRackUnits,
  RACK_HOLE_SPACING,
  RACK_PANEL_WIDTH,
  RACK_SLOT_LENGTH,
  RACK_SLOT_WIDTH,
  RACK_STANDARD_PANELS,
  holeHasHead,
  holeCenterApplies,
  holeCenterTakesOwnSize,
  holePatternCutsAtEdge,
  holePatternEdgeBorder,
  holePatternTopLayer,
  HOLE_PATTERN_TOP_LAYER_MIN,
  holeSizeSpreads,
  holeTiltApplies,
  holeTurnSpreads,
  holeHeadDepth,
  holeHeadSize,
  holePatternHasAngle,
  holePatternHasRowSpacing,
  holePatternMinRowSpacing,
  holePatternMinSpacing,
  holePatternRowSpacing,
  holePatternRowSpacingPatch,
  holePatternWall,
  withoutHoleTilt,
  type HoleArrangement,
  type HoleForm,
  type HolePatternRing,
  type HolePatternSettings,
  type HoleType,
  type RackFit,
} from "@/lib/holePattern";
import { holePatternScrewPatch, holePatternScrewSize, holePatternScrewSizes } from "@/lib/holePatternShapes";
import type { ScrewHoleSize } from "@/lib/screwHoleSizes";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

const HOLE_FORMS: readonly HoleForm[] = ["round", "square", "rectangle", "hexagon", "teardrop", "slot", "custom"];
const ARRANGEMENTS: readonly HoleArrangement[] = ["grid", "staggered", "perimeter", "random"];
const HOLE_TYPES: readonly HoleType[] = ["plain", "counterbore", "countersink"];

/**
 * "Hole pattern": once a flat face of the body is picked, the holes that fit it
 * show as ghosts while the numbers change, and "Create" groups them with the
 * body. The holes stay ordinary hole shapes.
 */
export function HolePatternPanel({
  targetName,
  step,
  settings,
  workspace,
  thickness,
  holeCount,
  tooMany,
  countShort,
  ring,
  roundFace,
  boltCircle,
  rack,
  edgeCut,
  centerHole,
  wall,
  customChoices,
  customIsHole,
  busy,
  onChange,
  onRepick,
  onApply,
  onCancel,
}: {
  targetName: string;
  step: "pick" | "ready";
  settings: HolePatternSettings;
  workspace: WorkplaneWorkspaceSettings;
  /** How thick the body is behind the picked face; the depth slider runs up to it. */
  thickness: number;
  holeCount: number;
  tooMany: boolean;
  countShort?: boolean;
  /** Holes round the edge (#1232): the length of the line they go round on, whether they sit on its corners, and how many the inner edge leaves no room for. */
  ring?: HolePatternRing;
  /** Mounting holes on a round face (a round box's lid): they go evenly round a circle, any number from three. */
  roundFace?: boolean;
  /** Mounting holes on a round face: the diameter of the circle through their middles, as a machinist sets it. */
  boltCircle?: number;
  /** 19" rack holes: how the slots came out on the picked face, or why there are none. */
  rack?: RackFit;
  /** The face's edge cuts the holes: how many holes inside leave a strip to it thinner than the walls between holes. */
  edgeCut?: { thin: number; wall: number; border: number };
  /** A hole in the middle was asked for (Discussion #1904): its place among the holes, or null where it does not fit. */
  centerHole?: { index: number | null };
  /** A round wall picked (#1393): its diameter, and round a closed one how many holes a row holds at what step. */
  wall?: { diameter: number; closed: boolean; columns?: number; spacing?: number; rowSpacing?: number; noTeardrop?: boolean };
  /** Own shape (#1235): the other objects of the scene that can be repeated, and whether the chosen one is a hole. */
  customChoices: { id: string; name: string }[];
  customIsHole: boolean;
  busy: boolean;
  onChange: (patch: Partial<HolePatternSettings>) => void;
  onRepick: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("holePattern.title");
  const ready = step === "ready";
  const twoSizes = settings.form === "rectangle" || settings.form === "slot";
  const head = holeHasHead(settings) ? settings.holeType as "counterbore" | "countersink" : null;
  const perimeter = settings.arrangement === "perimeter";
  const random = settings.arrangement === "random";
  const randomCount = normalizeRandomCount(settings.randomCount);
  const seed = normalizeHoleSeed(settings.randomSeed);
  // Mounting holes (four in the corners) are their own part of the tool, apart from the patterns for vents and grilles.
  const mounting = settings.arrangement === "corners" && !wall;
  // Mounting holes for a 19" rack: the standard slots, so the size, head and distance do not apply.
  const forRack = mounting && Boolean(settings.rack);
  const screws = mounting && !forRack;
  const lastPatternRef = useRef<HoleArrangement>(settings.arrangement === "corners" ? "staggered" : settings.arrangement);
  if (settings.arrangement !== "corners") lastPatternRef.current = settings.arrangement;
  const byCount = perimeter && settings.perimeterBy === "count";
  const screwSize = holePatternScrewSize(settings);
  const custom = settings.form === "custom";
  const customMissing = custom && customChoices.length === 0;
  const pieces = custom && !customIsHole;
  const sizeLabel = head
    ? t("prop.screwHoleShaft")
    : settings.form === "round" || settings.form === "teardrop"
    ? t("holePattern.size.diameter")
    : settings.form === "square"
      ? t("holePattern.size.side")
      : settings.form === "hexagon"
        ? t("holePattern.size.corners")
        : t("holePattern.size.width");
  const status = customMissing
    ? t("holePattern.customNone")
    : !ready
    ? t("holePattern.step.pick")
    : wall?.noTeardrop
      ? t("holePattern.teardropLyingWall")
    : tooMany
      ? t("holePattern.tooMany", { limit: settings.allowMany ? HOLE_PATTERN_MANY_HOLES : HOLE_PATTERN_MAX_HOLES })
      : perimeter && ring && ring.skipped > 0
        ? t("holePattern.perimeterSkipped", { count: ring.skipped, placed: holeCount - (centerHole?.index != null ? 1 : 0) })
      : holeCount === 0
        ? t("holePattern.none")
        : countShort
        ? t(wall?.closed && settings.perRow ? "holePattern.countShortRound" : "holePattern.countShort", { count: holeCount })
        : random && holeCount < randomCount
        ? t("holePattern.randomFewer", { count: holeCount, asked: randomCount })
        : pieces
          ? tPlural(holeCount, "holePattern.countPieces.one", "holePattern.countPieces.many")
          : tPlural(holeCount, "holePattern.count.one", "holePattern.count.many");
  const maxDepth = Math.max(1, Math.ceil(thickness * 2) / 2);
  // Round a wall the holes go in rows round it; a ring along the edge is a flat face's arrangement.
  // The wall between holes is measured square to them; round a wall they stand straight for now.
  const spaced = wall ? withoutHoleTilt(settings) : settings;
  const arrangements = wall ? ARRANGEMENTS.filter((option) => option !== "perimeter") : ARRANGEMENTS;
  const pattern = !mounting;
  // A number of holes round a closed wall (Discussion #2982) is shared out evenly: the spacing in the row follows from it,
  // so only the rows are left to set apart.
  const roundCount = Boolean(wall?.closed) && !perimeter && !random && (settings.perRow ?? 0) > 0;
  // A top layer in a second colour: a net over the solid body, for a pattern of plain holes in a flat face.
  const layerOffered = pattern && !wall && !custom && !head;
  const netLayer = layerOffered && Boolean(settings.topLayer);
  // One more hole in the middle of the face (Discussion #1904): with a ring along the edge and with mounting holes for screws.
  const middleOffered = !wall && holeCenterApplies(settings);
  const middleHole = middleOffered && Boolean(settings.centerHole);
  const middleOwnSize = middleHole && holeCenterTakesOwnSize(settings) && settings.centerHoleSize !== undefined;
  const millimetres = (value: number) => formatLengthWithUnit(value, workspace);
  const wallNote = wall
    ? wall.closed && wall.columns
      ? t("holePattern.roundWallClosed", { diameter: millimetres(wall.diameter), columns: wall.columns, spacing: millimetres(wall.spacing ?? settings.spacing) })
      : t(wall.closed ? "holePattern.roundWallRandom" : "holePattern.roundWallPart", { diameter: millimetres(wall.diameter) })
    : null;
  const rackWorkspace = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const millimetres2 = (value: number) => formatLengthWithUnit(value, rackWorkspace);
  const unitSuffix = ` ${lengthDisplayUnit(workspace).label}`;
  const rackNumber = (value: number) => {
    const text = millimetres2(value);
    return text.endsWith(unitSuffix) ? text.slice(0, -unitSuffix.length) : text;
  };
  // What the rack's slots came to on this face, or why there are none, in a line under the choice.
  const rackSlots = t("holePattern.rack.slots", { length: rackNumber(RACK_SLOT_LENGTH), width: millimetres2(RACK_SLOT_WIDTH), across: millimetres2(RACK_HOLE_SPACING) });
  // Why a rack's slots do not fit this face, said in the status line instead of the general "no hole fits".
  const rackMiss = forRack && ready && rack && !rack.ok
    ? rack.reason === "narrow"
          ? t("holePattern.rack.narrow", { width: millimetres2(rack.width), panel: millimetres2(RACK_PANEL_WIDTH) })
          : rack.units && rack.standardHeight !== undefined
            ? t("holePattern.rack.lowStandard", { units: rack.units, height: millimetres2(rack.standardHeight), own: millimetres2(rack.height) })
            : t("holePattern.rack.low", { height: millimetres2(rack.height) })
    : null;
  const rackNote = !forRack
    ? ""
    : !ready || !rack || !rack.ok
      ? rackSlots
      : [
            rackSlots,
            t("holePattern.rack.placed", { spacing: millimetres2(rack.spacing), edge: millimetres2(rack.edge) }),
            rack.units ? "" : t("holePattern.rack.space", { units: rack.space }),
            rack.units && rack.standardHeight !== undefined && Math.abs(rack.height - rack.standardHeight) > 0.05
              ? t("holePattern.rack.notStandard", { units: rack.units, height: millimetres2(rack.standardHeight), panel: rackNumber(RACK_PANEL_WIDTH), own: millimetres2(rack.height) })
              : "",
          ].filter(Boolean).join(" ");

  return (
    <MovableToolPanel className="edge-modifier-panel hole-pattern-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("holePattern.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="holePattern" />
          <button type="button" aria-label={t("holePattern.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span role="status">{rackMiss ?? status}</span>
        {ready && wallNote ? <span>{wallNote}</span> : null}
      </div>

      {/* Two jobs, kept apart: a pattern of holes (vents, grilles) or four mounting holes in the corners, for screws. */}
      {wall ? null : (
        <div className="edge-modifier-field shell-openings hole-pattern-modes" role="tablist" aria-label={t("holePattern.title")}>
          <div className="shell-opening-options">
            {([false, true] as const).map((forMounting) => (
              <button
                key={String(forMounting)}
                type="button"
                role="tab"
                aria-selected={mounting === forMounting}
                className={mounting === forMounting ? "active" : ""}
                onClick={() => {
                  if (mounting === forMounting) return;
                  onChange(forMounting ? { arrangement: "corners", form: "round" } : { arrangement: lastPatternRef.current });
                }}
              >
                {t(forMounting ? "holePattern.mode.mounting" : "holePattern.mode.pattern")}
              </button>
            ))}
          </div>
        </div>
      )}
      {mounting ? (
        <div className="hole-pattern-mounting-title">
          <strong>{t("holePattern.mode.mounting")}</strong>
          <span>{t("holePattern.mounting.hint")}</span>
        </div>
      ) : null}

      {/* What the holes are for: screws of a lid or board, or the rails of a 19" rack. */}
      {mounting ? (
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("holePattern.mounting.for")}>
          <span {...settingHintProps(t("holePattern.mounting.for"), t("holePattern.mounting.forHint"))}>{t("holePattern.mounting.for")}</span>
          <div className="shell-opening-options">
            {([false, true] as const).map((option) => (
              <button
                key={String(option)}
                type="button"
                role="radio"
                aria-checked={forRack === option}
                className={forRack === option ? "active" : ""}
                onClick={() => onChange({ rack: option })}
              >
                {t(option ? "holePattern.rack.option" : "holePattern.rack.screws")}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {forRack ? (
        <label className="edge-modifier-field">
          <span {...settingHintProps(t("holePattern.rack.size"), t("holePattern.rack.sizeHint"))}>{t("holePattern.rack.size")}</span>
          <select value={normalizeRackUnits(settings.rackUnits)} onChange={(event) => onChange({ rackUnits: Number(event.target.value) })}>
            <option value={0}>{t("holePattern.rack.fit")}</option>
            {RACK_STANDARD_PANELS.map((panel) => (
              <option key={panel.units} value={panel.units}>{t("holePattern.rack.standard", { units: panel.units, height: millimetres2(panel.height) })}</option>
            ))}
          </select>
        </label>
      ) : null}
      {forRack ? <p className="hole-pattern-mounting-note">{rackNote}</p> : null}

      {pattern ? <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("holePattern.form")}>
        <span {...settingHintProps(t("holePattern.form"), t("holePattern.formHint"))}>{t("holePattern.form")}</span>
        <div className="shell-opening-options hole-pattern-forms">
          {HOLE_FORMS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={settings.form === option}
              className={settings.form === option ? "active" : ""}
              onClick={() => onChange({ form: option })}
            >
              {t(`holePattern.form.${option}`)}
            </button>
          ))}
        </div>
      </div> : null}

      {/* Own shape (#1235): a shape of the scene repeated in place of a hole; its width and depth are its room. */}
      {custom && !customMissing ? (
        <label className="edge-modifier-field">
          <span {...settingHintProps(t("holePattern.customShape"), t("holePattern.customShapeHint"))}>{t("holePattern.customShape")}</span>
          <select value={settings.customId ?? ""} onChange={(event) => onChange({ customId: event.target.value })}>
            {customChoices.map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
          </select>
        </label>
      ) : null}

      {/* A rack's slots are the standard size: none of the hole's own numbers apply. */}
      {forRack ? null : (<>
      {/* A round hole can take a screw's head (#1232). */}
      {settings.form === "round" ? (
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("holePattern.holeType")}>
          <span {...settingHintProps(t("holePattern.holeType"), t("holePattern.holeTypeHint"))}>{t("holePattern.holeType")}</span>
          <div className="shell-opening-options">
            {HOLE_TYPES.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={(settings.holeType ?? "plain") === option}
                className={(settings.holeType ?? "plain") === option ? "active" : ""}
                onClick={() => onChange({ holeType: option })}
              >
                {t(option === "plain" ? "holePattern.holeType.plain" : `shape.${option}`)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {head ? (
        <label className="edge-modifier-field">
          <span {...settingHintProps(t("prop.screwHoleSize"), t(head === "counterbore" ? "prop.screwHoleSizeCounterboreHint" : "prop.screwHoleSizeCountersinkHint"))}>{t("prop.screwHoleSize")}</span>
          <select
            value={screwSize ?? ""}
            title={t(head === "counterbore" ? "prop.screwHoleSizeCounterboreHint" : "prop.screwHoleSizeCountersinkHint")}
            onChange={(event) => {
              if (event.target.value) onChange(holePatternScrewPatch(head, event.target.value as ScrewHoleSize));
            }}
          >
            <option value="">{t("holePattern.screwSize.own")}</option>
            {holePatternScrewSizes(head).map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      ) : null}

      {custom ? null : <EdgeModifierSlider
        label={sizeLabel}
        hint={!head && settings.form === "hexagon" ? t("holePattern.size.cornersHint") : undefined}
        value={settings.size}
        min={HOLE_PATTERN_MIN_SIZE}
        max={HOLE_PATTERN_MAX_SIZE / 2}
        step={0.5}
        workspace={workspace}
        length
        onChange={(value) => onChange({ size: value })}
      />}
      {head ? (
        <EdgeModifierSlider
          label={t("prop.screwHoleHead")}
          value={holeHeadSize(settings)}
          min={HOLE_PATTERN_MIN_SIZE}
          // Up to twice the shaft, which is what a head starts with: a wide hole's head would be cut back to the shaft.
          max={Math.min(HOLE_PATTERN_MAX_SIZE, Math.max(HOLE_PATTERN_MAX_SIZE / 2, settings.size * 2))}
          step={0.1}
          workspace={workspace}
          length
          onChange={(value) => onChange({ headSize: value })}
        />
      ) : null}
      {head === "counterbore" ? (
        <EdgeModifierSlider
          label={t("prop.screwHoleHeadDepth")}
          value={holeHeadDepth(settings)}
          min={0.2}
          max={Math.max(1, thickness)}
          step={0.1}
          workspace={workspace}
          length
          onChange={(value) => onChange({ headDepth: value })}
        />
      ) : null}
      {twoSizes ? (
        <EdgeModifierSlider
          label={t("holePattern.size.height")}
          value={settings.height}
          min={HOLE_PATTERN_MIN_SIZE}
          max={HOLE_PATTERN_MAX_SIZE / 2}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange({ height: value })}
        />
      ) : null}
      {/* Every form but the round hole can lie at any angle in the face, counter-clockwise as seen looking at it; 0 lays
          its width along x. A square at 45 is a diamond (Discussion 1795), a hexagon at 30 lies on a flat. */}
      {holePatternHasAngle(settings.form) ? (
        <EdgeModifierSlider
          label={t("holePattern.holeAngle")}
          hint={t("holePattern.holeAngleHint")}
          value={settings.holeAngle ?? 0}
          min={-HOLE_PATTERN_MAX_HOLE_ANGLE}
          max={HOLE_PATTERN_MAX_HOLE_ANGLE}
          step={1}
          decimals={1}
          unit="°"
          workspace={workspace}
          onChange={(value) => onChange({ holeAngle: value })}
        />
      ) : null}
      {/* Every hole sloping through the wall about the face's x, for vents that shed rain: positive puts the inner end
          higher on a standing face. Flat faces only for now; screws with a head go in straight, an own shape stands as it is. */}
      {!wall && holeTiltApplies(settings) ? (
        <EdgeModifierSlider
          label={t("holePattern.holeTilt")}
          hint={t("holePattern.holeTiltHint")}
          value={settings.holeTilt ?? 0}
          min={-HOLE_PATTERN_MAX_HOLE_TILT}
          max={HOLE_PATTERN_MAX_HOLE_TILT}
          step={1}
          decimals={1}
          unit="°"
          workspace={workspace}
          onChange={(value) => onChange({ holeTilt: value })}
        />
      ) : null}
      </>)}
      {byCount || mounting || roundCount ? null : (
        <EdgeModifierSlider
          label={t("holePattern.spacing")}
          hint={t("holePattern.spacingHint")}
          value={settings.spacing}
          min={HOLE_PATTERN_MIN_SIZE}
          max={HOLE_PATTERN_MAX_SPACING / 2}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange({ spacing: value })}
        />
      )}
      {/* A rectangle or slot spaces its rows on its own (#975): narrow holes close in the row, the rows clear of each other.
          With a number of holes round the wall every form does. */}
      {(holePatternHasRowSpacing(settings.form) || roundCount) && !perimeter && !random && pattern ? (
        <EdgeModifierSlider
          label={t("holePattern.rowSpacing")}
          hint={t("holePattern.rowSpacingHint")}
          // Round a wall the rows can stand further apart than set, so that they keep clear of each other: what is made is shown.
          value={roundCount ? wall?.rowSpacing ?? holePatternRowSpacing(settings) : holePatternRowSpacing(settings)}
          min={HOLE_PATTERN_MIN_SIZE}
          max={HOLE_PATTERN_MAX_SPACING / 2}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange(holePatternRowSpacingPatch(settings, value))}
        />
      ) : null}
      {/* The same as the spacing, said as the wall left between two holes (#239): set one and the other follows. */}
      {byCount || mounting || roundCount ? null : <EdgeModifierSlider
        label={t("holePattern.wall")}
        hint={t("holePattern.wallHint")}
        value={Math.max(HOLE_PATTERN_MIN_WALL, holePatternWall(spaced))}
        min={HOLE_PATTERN_MIN_WALL}
        max={HOLE_PATTERN_MAX_SPACING / 2}
        step={0.1}
        workspace={workspace}
        length
        onChange={(value) => {
          const spacing = holePatternMinSpacing(spaced, value);
          onChange(holePatternHasRowSpacing(settings.form)
            ? { spacing, rowSpacing: holePatternMinRowSpacing({ ...spaced, spacing }, value) }
            : { spacing });
        }}
      />}

      {pattern ? <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("holePattern.arrangement")}>
        <span {...settingHintProps(t("holePattern.arrangement"), t("holePattern.arrangementHint"))}>{t("holePattern.arrangement")}</span>
        <div className="shell-opening-options">
          {arrangements.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={settings.arrangement === option}
              className={settings.arrangement === option ? "active" : ""}
              onClick={() => onChange({ arrangement: option })}
            >
              {t(`holePattern.arrangement.${option}`)}
            </button>
          ))}
        </div>
      </div> : null}

      {/* By number: holes per row and rows of a grid or staggered pattern, on a flat face (Discussion #2803) and round a
          wall (Discussion #2982). The slider runs to 40, the field takes up to 100. */}
      {pattern && !perimeter && !random ? (
        <>
          {([["perRow", settings.perRow], ["rowCount", settings.rowCount]] as const).map(([key, value]) => (
            <EdgeModifierSlider
              key={key}
              label={t(key === "perRow" && wall?.closed ? "holePattern.perRowRound" : `holePattern.${key}`)}
              hint={t(!wall ? "holePattern.countNote" : wall.closed ? "holePattern.countNoteRound" : "holePattern.countNotePart")}
              value={value ?? 0}
              min={0}
              max={HOLE_PATTERN_MAX_PER_ROW}
              coarse={{ step: 1, max: 40 }}
              step={1}
              decimals={0}
              workspace={workspace}
              onChange={(next) => onChange({ [key]: Math.round(next) })}
            />
          ))}
          <p className="hole-pattern-mounting-note">{t(!wall ? "holePattern.countNote" : wall.closed ? "holePattern.countNoteRound" : "holePattern.countNotePart")}</p>
        </>
      ) : null}

      {/* Round the edge (#1232): by spacing or by number, a hole on every corner, or from a start point along the edge. */}
      {perimeter && !wall ? (
        <>
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("holePattern.perimeterBy")}>
            <span {...settingHintProps(t("holePattern.perimeterBy"), t("holePattern.perimeterByHint"))}>{t("holePattern.perimeterBy")}</span>
            <div className="shell-opening-options">
              {(["spacing", "count"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={(settings.perimeterBy ?? "spacing") === option}
                  className={(settings.perimeterBy ?? "spacing") === option ? "active" : ""}
                  onClick={() => onChange({ perimeterBy: option })}
                >
                  {t(`holePattern.perimeterBy.${option}`)}
                </button>
              ))}
            </div>
          </div>
          {byCount ? (
            <EdgeModifierSlider
              label={t("holePattern.perimeterCount")}
              hint={t("holePattern.perimeterCountHint")}
              value={settings.perimeterCount ?? 8}
              min={HOLE_PATTERN_MIN_PERIMETER_COUNT}
              max={Math.min(HOLE_PATTERN_MAX_PERIMETER_COUNT, 60)}
              step={1}
              workspace={workspace}
              onChange={(value) => onChange({ perimeterCount: Math.round(value) })}
            />
          ) : null}
          <label className="edge-modifier-check">
            <input
              type="checkbox"
              checked={settings.perimeterCorners !== false}
              onChange={(event) => onChange({ perimeterCorners: event.target.checked })}
            />
            <span {...settingHintProps(t("holePattern.perimeterCorners"), t("holePattern.perimeterCornersHint"))}>{t("holePattern.perimeterCorners")}</span>
          </label>
          {/* Holes on the corners stay there; a ring without them can be turned along the edge. */}
          {ring && !ring.onCorners ? (
            <EdgeModifierSlider
              label={t("holePattern.perimeterStart")}
              hint={t("holePattern.perimeterStartHint")}
              value={Math.min(settings.perimeterStart ?? 0, Math.max(1, ring.length))}
              min={0}
              max={Math.max(1, Math.round(ring.length * 10) / 10)}
              step={0.5}
              workspace={workspace}
              length
              onChange={(value) => onChange({ perimeterStart: value })}
            />
          ) : null}
        </>
      ) : null}

      {/* At random (Discussion #2262): how many holes, and the seed that says where; the dice draws another one. */}
      {random ? (
        <>
          <EdgeModifierSlider
            label={t("holePattern.perimeterCount")}
            hint={t("holePattern.perimeterCountHint")}
            value={randomCount}
            min={1}
            max={HOLE_PATTERN_MAX_HOLES}
            step={1}
            workspace={workspace}
            onChange={(value) => onChange({ randomCount: Math.round(value) })}
          />
          <div className="shell-opening-options hole-pattern-seed">
            <EdgeModifierSlider
              label={t("holePattern.randomSeed")}
              hint={t("holePattern.randomNote")}
              value={seed}
              min={1}
              max={HOLE_PATTERN_MAX_SEED}
              step={1}
              workspace={workspace}
              onChange={(value) => onChange({ randomSeed: Math.round(value) })}
            />
            <button
              type="button"
              aria-label={t("holePattern.randomSeedNew")}
              title={t("holePattern.randomSeedNew")}
              // Any seed but the one it is now.
              onClick={() => onChange({ randomSeed: ((seed + Math.floor(Math.random() * (HOLE_PATTERN_MAX_SEED - 1))) % HOLE_PATTERN_MAX_SEED) + 1 })}
            >
              <Dices size={17} />
            </button>
          </div>
          {/* Each hole in a size and a turn of its own; at 0 they are all alike. */}
          {holeSizeSpreads(settings) ? (
            <EdgeModifierSlider
              label={t("holePattern.randomSizeSpread")}
              hint={t("holePattern.randomSizeSpreadHint")}
              value={settings.randomSizeSpread ?? 0}
              min={0}
              max={HOLE_PATTERN_MAX_SIZE_SPREAD}
              step={1}
              unit="%"
              workspace={workspace}
              onChange={(value) => onChange({ randomSizeSpread: value })}
            />
          ) : null}
          {holeTurnSpreads(settings) ? (
            <EdgeModifierSlider
              label={t("holePattern.randomTurnSpread")}
              hint={t("holePattern.randomTurnSpreadHint")}
              value={settings.randomTurnSpread ?? 0}
              min={0}
              max={HOLE_PATTERN_MAX_TURN_SPREAD}
              step={1}
              unit="°"
              workspace={workspace}
              onChange={(value) => onChange({ randomTurnSpread: value })}
            />
          ) : null}
          <p className="hole-pattern-mounting-note">{t("holePattern.randomNote")}</p>
        </>
      ) : null}

      {forRack ? null : <EdgeModifierSlider
        label={t(mounting ? "holePattern.mounting.distance" : "holePattern.margin")}
        hint={t(mounting ? "holePattern.mounting.distanceHint" : perimeter ? "holePattern.perimeterMarginHint" : "holePattern.marginHint")}
        value={settings.margin}
        min={0}
        max={HOLE_PATTERN_MAX_MARGIN / 2}
        step={mounting ? 0.1 : 0.5}
        workspace={workspace}
        length
        onChange={(value) => onChange({ margin: value })}
      />}
      {/* Under the distance it follows from: at 0 the edge cuts the plain through holes off instead of leaving them out,
          or a thin frame along the edge does, as wide as set under it. */}
      {pattern && !wall && holePatternCutsAtEdge(settings) ? (
        <>
          <EdgeModifierSlider
            label={t("holePattern.edgeBorder")}
            hint={holePatternEdgeBorder(settings) > 0 ? t("holePattern.edgeCutBorder", { border: millimetres(holePatternEdgeBorder(settings)) }) : t("holePattern.edgeCut")}
            value={holePatternEdgeBorder(settings)}
            min={0}
            max={HOLE_PATTERN_MAX_EDGE_BORDER / 2}
            step={0.1}
            workspace={workspace}
            length
            onChange={(value) => onChange({ edgeBorder: value })}
          />
          <p className="hole-pattern-mounting-note">
            {[
              holePatternEdgeBorder(settings) > 0
                ? t("holePattern.edgeCutBorder", { border: millimetres(holePatternEdgeBorder(settings)) })
                : t("holePattern.edgeCut"),
              ready && edgeCut && edgeCut.thin > 0
                ? tPlural(edgeCut.thin, "holePattern.edgeCutThin.one", "holePattern.edgeCutThin.many", { wall: millimetres(edgeCut.wall) })
                : "",
            ].filter(Boolean).join(" ")}
          </p>
        </>
      ) : null}
      {/* Under the distance it belongs to: whether it counts to the holes' edge or to their middles. */}
      {screws ? (
        <label className="edge-modifier-check">
          <input type="checkbox" checked={Boolean(settings.cornerToCenter)} onChange={(event) => onChange({ cornerToCenter: event.target.checked })} />
          {/* On a round face the middles lie on a bolt circle: the word a turner or miller looks for (contact form). */}
          <span {...settingHintProps(t(roundFace ? "holePattern.mounting.toCenterRound" : "holePattern.mounting.toCenter"), t("holePattern.mounting.toCenterHint"))}>{t(roundFace ? "holePattern.mounting.toCenterRound" : "holePattern.mounting.toCenter")}</span>
        </label>
      ) : null}
      {/* More screws for a watertight lid: on a rectangle in pairs along the sides, round a circle any number. */}
      {screws ? (
        <EdgeModifierSlider
          label={t("holePattern.mounting.count")}
          hint={t(roundFace ? "holePattern.mounting.roundNote" : "holePattern.mounting.countNote")}
          value={normalizeCornerCount(settings.cornerCount, Boolean(roundFace))}
          min={roundFace ? MIN_ROUND_COUNT : MIN_CORNER_COUNT}
          max={MAX_CORNER_COUNT}
          step={roundFace ? 1 : 2}
          workspace={workspace}
          onChange={(value) => onChange({ cornerCount: normalizeCornerCount(value, Boolean(roundFace)) })}
        />
      ) : null}
      {screws ? (
        <p className="hole-pattern-mounting-note">
          {[
            t(roundFace ? "holePattern.mounting.roundNote" : "holePattern.mounting.countNote"),
            roundFace && ready && holeCount > 0 && boltCircle !== undefined ? t("holePattern.mounting.boltCircle", { diameter: millimetres(boltCircle) }) : "",
          ].filter(Boolean).join(" ")}
        </p>
      ) : null}

      {/* One more hole in the middle of the face (Discussion #1904), like the others: the drain holes in a plant pot's
          floor. A hole with a single size and no head can have its own size there. */}
      {middleOffered ? (
        <label className="edge-modifier-check">
          <input type="checkbox" checked={middleHole} onChange={(event) => onChange({ centerHole: event.target.checked })} />
          <span {...settingHintProps(t("holePattern.centerHole"), t("holePattern.centerHoleHint"))}>{t("holePattern.centerHole")}</span>
        </label>
      ) : null}
      {middleHole && holeCenterTakesOwnSize(settings) ? (
        <label className="edge-modifier-check">
          <input
            type="checkbox"
            checked={middleOwnSize}
            onChange={(event) => onChange({ centerHoleSize: event.target.checked ? settings.size : undefined })}
          />
          <span {...settingHintProps(t("holePattern.centerHoleOwnSize"), t("holePattern.centerHoleOwnSizeHint"))}>{t("holePattern.centerHoleOwnSize")}</span>
        </label>
      ) : null}
      {middleOwnSize ? (
        <EdgeModifierSlider
          label={t("holePattern.centerHoleSize")}
          hint={t("holePattern.centerHoleOwnSizeHint")}
          value={settings.centerHoleSize ?? settings.size}
          min={HOLE_PATTERN_MIN_SIZE}
          max={HOLE_PATTERN_MAX_SIZE / 2}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange({ centerHoleSize: value })}
        />
      ) : null}
      {middleHole && ready && holeCount > 0 && centerHole && centerHole.index === null ? (
        <p className="hole-pattern-mounting-note">{t("holePattern.centerHoleMissing")}</p>
      ) : null}

      {/* With a top layer in a second colour the holes go through that layer only: no depth to choose. */}
      {custom || netLayer ? null : <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("holePattern.depth")}>
        <span {...settingHintProps(t("holePattern.depth"), t("holePattern.depthHint"))}>{t("holePattern.depth")}</span>
        <div className="shell-opening-options">
          {[true, false].map((through) => (
            <button
              key={String(through)}
              type="button"
              role="radio"
              aria-checked={(settings.depth === null) === through}
              className={(settings.depth === null) === through ? "active" : ""}
              onClick={() => onChange({ depth: through ? null : Math.min(maxDepth, Math.max(1, Math.round(thickness / 2 * 2) / 2)) })}
            >
              {t(through ? (wall ? "holePattern.depth.throughWall" : "holePattern.depth.through") : "holePattern.depth.custom")}
            </button>
          ))}
        </div>
      </div>}
      {/* Through holes with a head can have it on the far side of the wall (Discussion #2256), as for a box screwed up from inside. */}
      {head && settings.depth === null && !wall && !custom && !netLayer ? (
        <label className="edge-modifier-check" title={t("holePattern.headOnFarSideHint")}>
          <input type="checkbox" checked={settings.headOnFarSide === true} onChange={(event) => onChange({ headOnFarSide: event.target.checked })} />
          <span {...settingHintProps(t(head === "counterbore" ? "holePattern.headOnFarSide.counterbore" : "holePattern.headOnFarSide.countersink"), t("holePattern.headOnFarSideHint"))}>{t(head === "counterbore" ? "holePattern.headOnFarSide.counterbore" : "holePattern.headOnFarSide.countersink")}</span>
        </label>
      ) : null}
      {settings.depth !== null && !custom && !netLayer ? (
        <EdgeModifierSlider
          label={t("holePattern.depthValue")}
          value={settings.depth}
          min={0.5}
          max={Math.max(maxDepth, settings.depth)}
          step={0.5}
          workspace={workspace}
          length
          onChange={(value) => onChange({ depth: value })}
        />
      ) : null}

      {/* A second colour on top (Discussion #1771): the top of the body under the face as a body of its own. */}
      {layerOffered ? (
        <label className="edge-modifier-check">
          <input type="checkbox" checked={Boolean(settings.topLayer)} onChange={(event) => onChange({ topLayer: event.target.checked })} />
          <span {...settingHintProps(t("holePattern.topLayer"), t("holePattern.topLayerHint"))}>{t("holePattern.topLayer")}</span>
        </label>
      ) : null}
      {netLayer ? (() => {
        const layer = holePatternTopLayer(settings, thickness > 0 ? thickness : undefined);
        return (
          <>
            <EdgeModifierSlider
              label={t("holePattern.topLayerThickness")}
              hint={layer ? t("holePattern.topLayerNote", { thickness: millimetres(layer.thickness) }) : t("holePattern.topLayerThin")}
              value={layer?.thickness ?? HOLE_PATTERN_TOP_LAYER_MIN}
              min={HOLE_PATTERN_TOP_LAYER_MIN}
              max={Math.max(HOLE_PATTERN_TOP_LAYER_MIN, Math.round((thickness - HOLE_PATTERN_TOP_LAYER_MIN) * 10) / 10)}
              step={0.1}
              workspace={workspace}
              length
              onChange={(value) => onChange({ topLayerThickness: value })}
            />
            <label className="edge-modifier-field hole-pattern-layer-color">
              <span>{t("holePattern.topLayerColor")}</span>
              <input type="color" value={layer?.color ?? "#ffffff"} onChange={(event) => onChange({ topLayerColor: event.target.value })} />
            </label>
            <p className="hole-pattern-mounting-note">
              {layer ? t("holePattern.topLayerNote", { thickness: millimetres(layer.thickness) }) : t("holePattern.topLayerThin")}
            </p>
          </>
        );
      })() : null}

      {ready && tooMany && !settings.allowMany ? (
        <div className="edge-modifier-field">
          <button
            type="button"
            className="secondary"
            onClick={() => {
              // A clear warning first: far more holes make the cuts slow and the page can freeze (#941).
              if (window.confirm(t("holePattern.allowManyAsk", { limit: HOLE_PATTERN_MAX_HOLES, many: HOLE_PATTERN_MANY_HOLES }))) onChange({ allowMany: true });
            }}
          >
            {t("holePattern.allowMany")}
          </button>
        </div>
      ) : null}

      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={(event) => {
          if (!ready || busy) onCancel();
          // The second click of a double-click on Cancel must not throw the picked face away.
          else if (event.detail < 2) onRepick();
        }}>
          {ready && !busy ? t("holePattern.repick") : t("common.cancel")}
        </button>
        <button type="button" className="primary" disabled={!ready || holeCount === 0 || tooMany || busy || customMissing} onClick={onApply}>
          <Check size={17} />
          {t("holePattern.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
