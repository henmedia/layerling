"use client";

import { ArrowLeftRight, Check, LoaderCircle, MousePointerClick, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StepButton } from "@/components/workplane/StepButton";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { STEP_LIMIT_EPS, useStepHold } from "@/lib/useStepHold";
import { useWheelField } from "@/lib/useWheelField";
import { lengthFieldWheelStep, stepButtonBaseStep, wheelBaseStep, wheelNextValue } from "@/lib/wheelValueStep";
import { displayStepFromMillimeters, displayToMillimeters, formatLengthWithUnit, formatMeasurementNumber, lengthDisplayUnit, millimetersToDisplay, parseLengthInput, parseMeasurementInput, showsInchFractions } from "@/lib/measurementUnits";
import { MAX_SPLIT_PIECES, SPLIT_AXIS_DISPLAY_ORDER, clampSplitPieces, splitAxisLabel, splitPositionFromShown, splitRotationAxes, splitShownPosition, type SplitRotation } from "@/lib/modelSplit";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { numberLocale, shownNumber, t, tPlural } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { fromPrinterPlay } from "@/lib/printerPlay";
import { SNAP_FIT_STRAIN_PLA, SNAP_FIT_STRAIN_TOUGH } from "@/lib/snapFit";
import { CUSTOM_MAGNET_SIZE, MAGNET_POCKET_SIZES, magnetPocketSummary, magnetSizeFromId, magnetSizeId, magnetSizeName, MAX_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_HEIGHT, MIN_MAGNET_POCKET_DIAMETER, MIN_MAGNET_POCKET_HEIGHT } from "@/lib/magnetPocket";
import {
  MAX_CONNECTOR_CLEARANCE,
  MAX_CONNECTOR_COUNT,
  MAX_CONNECTOR_DEPTH,
  MAX_CONNECTOR_DIAMETER,
  MAX_DOVETAIL_ANGLE,
  MAX_DOVETAIL_DEPTH,
  MAX_DOVETAIL_TURN,
  MAX_DOVETAIL_STOP,
  MAX_DOVETAIL_WIDTH,
  MAX_LIP_WIDTH,
  MAX_TEETH_DEPTH,
  MAX_TEETH_EDGE,
  MIN_CONNECTOR_DEPTH,
  MIN_CONNECTOR_DIAMETER,
  MIN_DOVETAIL_ANGLE,
  MIN_DOVETAIL_DEPTH,
  MIN_DOVETAIL_STOP,
  MIN_DOVETAIL_WIDTH,
  MIN_LIP_WIDTH,
  MIN_TEETH_DEPTH,
  MAX_SNAP_DEPTH,
  MAX_SNAP_HOLD,
  MAX_SNAP_THICKNESS,
  MIN_SNAP_DEPTH,
  MIN_SNAP_HOLD,
  MIN_SNAP_THICKNESS,
  snapFinMeasures,
  SPLIT_CONNECTOR_KINDS,
  connectorKindTakesSpots,
  connectorSpotsWithout,
  filamentDowelLength,
  filamentDowels,
  splitMagnetPocket,
  type SplitConnectorKind,
  type SplitConnectorOptions,
  type SplitConnectorTally,
  type SplitTeethRibbon,
  type SplitTeethShape,
  type SplitTongueOutline,
} from "@/lib/splitConnectors";
import { useLanguage } from "@/lib/useLanguage";
import { SPLIT_FIT_BED_MAX, SPLIT_FIT_BED_MIN, SPLIT_FIT_MARGIN_MAX, splitFitConnectorNeedsOneDirection, splitFitDirections, type SplitFitBed, type SplitFitPlan } from "@/lib/splitFit";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import { selectWholeValue } from "@/lib/numberField";
import { markEscapeHandled } from "@/lib/escapeHandled";
import type { AlignAxis, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { PATTERN_PERIOD_MAX, PATTERN_PERIOD_MIN, type StretchFill } from "@/lib/stretchPattern";
import { COLOR_SPLIT_DEPTH_MAX, MAX_COLOR_SPLIT_COLORS } from "@/lib/colorSplit";

export type SplitWorkplaneDirection = "parallel" | "acrossX" | "acrossY";

/**
 * Cut in two, make the selection longer or shorter at the plane (Discussions #506, #1569), cut it into as few pieces
 * as fit the printer (splitFit.ts), or into a piece per colour (colorSplit.ts), for a printer without a filament changer.
 */
export type SplitMode = "split" | "stretch" | "fit" | "colors";

const SPLIT_MODES = [
  { mode: "split", label: "split.modeSplit", hint: "split.modeSplitHint" },
  { mode: "stretch", label: "split.modeStretch", hint: "split.modeStretchHint" },
  { mode: "fit", label: "split.modeFit", hint: "split.modeFitHint" },
  { mode: "colors", label: "split.modeColors", hint: "split.modeColorsHint" },
] as const satisfies ReadonlyArray<{ mode: SplitMode; label: string; hint: string }>;

/** What fills a stretch's length (Discussions #2493, #2494), with the button's label and hint. */
const STRETCH_FILLS = [
  { fill: "cut", label: "split.fillCut", hint: "split.fillCutHint" },
  { fill: "pattern", label: "split.fillPattern", hint: "split.fillPatternHint" },
  { fill: "replace", label: "split.fillReplace", hint: "split.fillReplaceHint" },
] as const satisfies ReadonlyArray<{ fill: StretchFill; label: string; hint: string }>;

/** How far the Stretch slider reaches either way, in mm; the field takes the same. */
const STRETCH_SLIDER_LIMIT = 200;

const SPLIT_WORKPLANE_DIRECTIONS = [
  { direction: "parallel", label: "split.workplaneParallel", hint: "split.workplaneParallelHint" },
  { direction: "acrossX", label: "split.workplaneAcrossX", hint: "split.workplaneAcrossXHint" },
  { direction: "acrossY", label: "split.workplaneAcrossY", hint: "split.workplaneAcrossYHint" },
] as const satisfies ReadonlyArray<{ direction: SplitWorkplaneDirection; label: string; hint: string }>;

/**
 * Where the connectors would go, as the editor last worked it out for the plane and settings shown (Discussion #832):
 * nothing yet, being worked out, or what fits, with the middles the view marks on the plane - or a dovetail's tongues.
 */
export type SplitConnectorPreviewState =
  | { state: "idle" }
  | { state: "working" }
  | {
    state: "done";
    tally: SplitConnectorTally;
    holes: number;
    points: Array<[number, number, number]>;
    tongues?: SplitTongueOutline[];
    lips?: Array<Array<[number, number, number]>>;
    teeth?: SplitTeethRibbon[];
    /** The size a dovetail's tongues were given and whether they turned across, where the face had no room as set. */
    dovetail?: { dovetailWidth: number; dovetailDepth: number; turned: boolean; upright?: boolean };
    /** Grip fins: whether they run up a standing face. */
    snaps?: { upright: boolean };
    /** The normal of the plane each point lies on, where the planes face different ways (mergeSplitConnectorPreviews). */
    normals?: Array<[number, number, number]>;
  };

/**
 * What the panel says under the connectors' settings: how many fit and on how many cut faces, and why some got none - in
 * a dovetail's own words where the dowels' would not fit it. With `filamentTip`, printed dowels that found no room on any
 * cut face point to the filament dowels, which fit a thinner plate (Discussion #1986).
 */
export function splitConnectorSummary(
  preview: SplitConnectorPreviewState,
  kind: SplitConnectorKind = "dowels",
  filamentTip = false,
  asSet?: { dovetailWidth: number; dovetailDepth: number; spots?: readonly unknown[] },
  workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] } = { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 },
): string[] {
  if (preview.state === "working") return [t("split.connectorsFinding")];
  if (preview.state !== "done") return [];
  const { tally, holes } = preview;
  const dovetail = kind === "dovetail";
  const teeth = kind === "teeth";
  const snaps = kind === "snaps";
  const lipNoDepth = kind === "lip" && tally.faces > 0 && tally.placed === 0 && tally.tooSmall === 0 && tally.tooThin > 0;
  const lines: string[] = [];
  if (tally.faces > 0 && tally.placed === 0) {
    lines.push(t(dovetail ? "split.dovetailNoRoom" : lipNoDepth ? "split.lipNoDepth" : kind === "lip" ? "split.lipNoRoom" : teeth ? "split.teethNoRoom" : snaps ? "split.snapsNoRoom" : "split.connectorsNoRoom"));
    if (filamentTip && kind === "dowels") lines.push(t("split.dowelFilamentTip", { label: t("split.dowelFilament") }));
  } else if (tally.placed > 0) {
    lines.push(tally.faces === 1 ? t("split.connectorsFitOne", { count: tally.placed }) : tPlural(tally.faces, "split.connectorsFitOne", "split.connectorsFitMany", { count: tally.placed, faces: tally.faces }));
    // Where the face had no room for the tongues as set, what they were made instead (Discussion #2129).
    const chosen = dovetail ? preview.dovetail : undefined;
    if (chosen?.upright) lines.push(t("split.dovetailUpright"));
    else if (chosen?.turned) lines.push(t("split.dovetailTurnedAcross"));
    if (chosen && asSet && (chosen.dovetailWidth < asSet.dovetailWidth - 1e-6 || chosen.dovetailDepth < asSet.dovetailDepth - 1e-6)) {
      lines.push(t("split.dovetailMadeSmaller", { width: formatLengthWithUnit(chosen.dovetailWidth, workspace), depth: formatLengthWithUnit(chosen.dovetailDepth, workspace) }));
    }
    // Grip fins on a face that lies or leans: they print standing and break along the layers.
    if (snaps && preview.snaps && !preview.snaps.upright) lines.push(t("split.snapsLying"));
    if (kind === "lip" && tally.lipDepth !== undefined) {
      lines.push(t("split.lipMadeShallower", { depth: formatLengthWithUnit(tally.lipDepth, workspace) }));
    }
    if (tally.tooSmall > 0) {
      lines.push(dovetail
        ? tPlural(tally.tooSmall, "split.dovetailTooSmallOne", "split.dovetailTooSmallMany")
        : kind === "lip"
          ? tPlural(tally.tooSmall, "split.lipTooSmallOne", "split.lipTooSmallMany")
          : teeth
            ? tPlural(tally.tooSmall, "split.teethTooSmallOne", "split.teethTooSmallMany")
          : snaps
            ? tPlural(tally.tooSmall, "split.snapsTooSmallOne", "split.snapsTooSmallMany")
            : tPlural(tally.tooSmall, "split.connectorsTooSmallOne", "split.connectorsTooSmallMany"));
    }
  }
  if (tally.tooThin > 0 && !lipNoDepth) {
    lines.push(teeth
      ? tPlural(tally.tooThin, "split.teethTooThinOne", "split.teethTooThinMany")
      : t(kind === "lip" ? "split.lipTooThin" : "split.connectorsTooThin", { count: tally.tooThin }));
  }
  // Spots set by hand that got nothing (Discussion #2695): they are not moved, so the panel says so.
  const spotsWithout = connectorSpotsWithout(tally, asSet?.spots?.length ?? 0);
  if (spotsWithout > 0) lines.push(t("split.spotsOff", { count: spotsWithout }));
  if (holes > 0) lines.push(t("split.connectorsHoles"));
  return lines;
}

/** Formats a small non-zero clearance (such as the 0.1 mm grip-fin floor) in the workspace unit without rounding it to 0 in inches or feet. */
function formatSmallClearanceWithUnit(
  valueMm: number,
  workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] },
) {
  const unit = lengthDisplayUnit(workspace);
  const shown = valueMm / unit.millimetersPerUnit;
  if (valueMm !== 0) {
    const roundsToZeroFraction = unit.label === "in" && showsInchFractions(workspace) && Math.round(Math.abs(shown) * 64) === 0;
    const minDecimals = Math.max(unit.label === "mm" ? 1 : 2, workspace.accuracy);
    if (roundsToZeroFraction || Math.abs(shown) < 0.5 * 10 ** -minDecimals) {
      return `${Number(formatMeasurementNumber(shown, workspace.accuracy)).toLocaleString(numberLocale(), { maximumFractionDigits: 6 })} ${unit.label}`;
    }
  }
  return formatLengthWithUnit(valueMm, workspace);
}

/** A length for the panel's fields with the sums' last digits dropped: anything within a ten-thousandth of 0 is 0 (#2282). */
export function splitDisplayNumber(value: number): number {
  return Number.isFinite(value) && Math.abs(value) >= 1e-4 ? value : 0;
}

/**
 * How far the plane stands from the face Pick face laid it on (Discussion #2282). It starts at 0; type -25 and the plane
 * goes 25 below the face, while the position above it keeps saying where the plane really is.
 */
function SplitFaceOffsetField({ value, unit, workspace, step, disabled, onCommit }: {
  value: number;
  unit: string;
  workspace: WorkplaneWorkspaceSettings;
  step: number;
  disabled: boolean;
  onCommit: (value: number) => void;
}) {
  const formatted = formatMeasurementNumber(value, workspace.accuracy, step);
  const [editing, setEditing] = useState(false);
  const [draft, setDraftState] = useState(formatted);
  const draftRef = useRef(draft);
  const setDraft = (next: string) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const cancelledRef = useRef(false);
  const editedRef = useRef(false);
  const unitKey = `${workspace.units}|${workspace.scale}|${workspace.inchFormat ?? ""}`;
  const prevUnitRef = useRef({ key: unitKey, workspace });
  useEffect(() => {
    const prevUnit = prevUnitRef.current;
    const unitChanged = prevUnit.key !== unitKey;
    prevUnitRef.current = { key: unitKey, workspace };
    if (!editing || !editedRef.current) {
      setDraft(formatted);
    } else if (unitChanged) {
      const parsed = parseLengthInput(draftRef.current, prevUnit.workspace);
      if (Number.isFinite(parsed)) {
        const mm = displayToMillimeters(parsed, prevUnit.workspace);
        setDraft(formatMeasurementNumber(millimetersToDisplay(mm, workspace), workspace.accuracy, step));
      }
    }
  }, [formatted, editing, step, unitKey, workspace]);
  const commit = () => {
    const currentDraft = draftRef.current;
    if (cancelledRef.current) {
      cancelledRef.current = false;
      editedRef.current = false;
      setEditing(false);
      return;
    }
    if (!editedRef.current) {
      setEditing(false);
      return;
    }
    editedRef.current = false;
    const parsed = parseLengthInput(currentDraft, workspace);
    if (Number.isFinite(parsed)) onCommit(parsed);
    setEditing(false);
  };
  return (
    <span className="split-position-face">
      <strong title={t("split.fromFaceHint")} {...settingHintProps(t("split.fromFace"), t("split.fromFaceHint"))}>{t("split.fromFace")}</strong>
      <span className="split-position-value">
        <input
          type="text"
          inputMode="text"
          data-wheel-step="length"
          value={editing ? draft : formatted}
          aria-label={t("split.fromFaceAria")}
          title={t("split.fromFaceHint")}
          disabled={disabled}
          onFocus={(event) => {
            cancelledRef.current = false;
            editedRef.current = false;
            setDraft(formatted);
            setEditing(true);
            selectWholeValue(event.currentTarget);
          }}
          onInput={() => { editedRef.current = true; }}
          onChange={(event) => {
            editedRef.current = true;
            setDraft(event.currentTarget.value);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (event.key === "Enter") {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              markEscapeHandled(event.nativeEvent);
              editedRef.current = false;
              setDraft(formatted);
              setEditing(false);
              // Out of the field, so the arrow keys move the plane again and the next Escape closes the panel.
              cancelledRef.current = true;
              event.currentTarget.blur();
              cancelledRef.current = false;
            }
          }}
        />
        <small>{unit}</small>
      </span>
    </span>
  );
}

export function SplitPanel({
  axis,
  rotation,
  position,
  facePosition = null,
  min,
  max,
  targetCount,
  workspace,
  busy,
  error,
  picking,
  connectors,
  connectorPreview,
  mode = "split",
  stretch = 10,
  stretchFlipped = false,
  onStretchFlip = () => undefined,
  stretchFill = "cut",
  onStretchFillChange = () => undefined,
  stretchPeriod = 0,
  onStretchPeriodChange = () => undefined,
  workplaneAlignable = true,
  pieces = 2,
  onPiecesChange = () => undefined,
  fitBed = null,
  fitBedSource = "",
  fitMargin = 0,
  fitPlan = null,
  fitOverhang = 0,
  fitRefusal = null,
  onFitBedChange = () => undefined,
  onFitMarginChange = () => undefined,
  colors = null,
  colorRefusal = null,
  colorDepth = 0,
  colorFit = true,
  onColorDepthChange = () => undefined,
  onColorFitChange = () => undefined,
  onModeChange = () => undefined,
  onStretchChange = () => undefined,
  onPickToggle,
  onAxisChange,
  onAlignToWorkplane,
  onRotationChange,
  onPositionChange,
  onSwapSides = () => undefined,
  seeThrough = false,
  onSeeThroughChange = () => undefined,
  onConnectorsChange,
  spotPicking = false,
  onSpotPickToggle = () => undefined,
  onSpotsClear = () => undefined,
  onApply,
  onCancel,
}: {
  axis: AlignAxis;
  rotation: SplitRotation;
  position: number;
  /** Where the face Pick face laid the plane on lies, in mm like `position`, while the plane keeps its turn (#2282). */
  facePosition?: number | null;
  min: number;
  max: number;
  targetCount: number;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  /** The next click on a face moves the plane there. */
  picking: boolean;
  /** Dowels, plugs or a dovetail that line the halves up again, or none (Discussion #832). */
  connectors: SplitConnectorOptions;
  connectorPreview: SplitConnectorPreviewState;
  /** A click on the plane sets a connector spot there or takes one away (Discussion #2695). */
  spotPicking?: boolean;
  onSpotPickToggle?: () => void;
  onSpotsClear?: () => void;
  mode?: SplitMode;
  /** How much longer the bodies get at the plane in Stretch, in mm; minus makes them shorter. */
  stretch?: number;
  /** Stretch moves the part behind the plane, against the arrow as it first stood (Discussion #2428). */
  stretchFlipped?: boolean;
  onStretchFlip?: () => void;
  /** What fills the length: the cut drawn out, the pattern repeated (Discussion #2493), or a stretch replaced (#2494). */
  stretchFill?: StretchFill;
  onStretchFillChange?: (fill: StretchFill) => void;
  /** The pattern's spacing set by hand, in mm; 0 finds it. */
  stretchPeriod?: number;
  onStretchPeriodChange?: (period: number) => void;
  /**
   * The workplane is moved or turned (Discussion #2428): only then does "Align to workplane" do something X, Y and Z do
   * not, so only then is it shown.
   */
  workplaneAlignable?: boolean;
  /** How many pieces Split cuts into (Discussion #2244): 2 is the one plane, more spreads the planes evenly. */
  pieces?: number;
  onPiecesChange?: (pieces: number) => void;
  /** Split to fit (splitFit.ts): the plate the pieces must fit, where it comes from, and the margin to its edges. */
  fitBed?: SplitFitBed | null;
  fitBedSource?: string;
  fitMargin?: number;
  /** Where the plate puts the planes, and why it cannot cut when it cannot (`fitRefusal`). */
  fitPlan?: SplitFitPlan | null;
  /** How far the connectors chosen stand out of a piece, in mm: taken off its room. */
  fitOverhang?: number;
  fitRefusal?: string | null;
  onFitBedChange?: (patch: Partial<SplitFitBed>) => void;
  onFitMarginChange?: (margin: number) => void;
  /** By colour (colorSplit.ts): the colours found, the most area first, or why the selection cannot be split so. */
  colors?: readonly string[] | null;
  colorRefusal?: string | null;
  /** How deep a colour goes into the body, in mm; 0 works it out from the size of each patch. */
  colorDepth?: number;
  /** Pieces too large for the plate are cut to fit it afterwards, as Fit printer cuts. */
  colorFit?: boolean;
  onColorDepthChange?: (depth: number) => void;
  onColorFitChange?: (fit: boolean) => void;
  onModeChange?: (mode: SplitMode) => void;
  onStretchChange?: (stretch: number) => void;
  onPickToggle: () => void;
  onAxisChange: (axis: AlignAxis) => void;
  /** Lays the plane on the workplane, or square to it along its X or Y (#644). */
  onAlignToWorkplane: (direction: SplitWorkplaneDirection) => void;
  onRotationChange: (index: 0 | 1, rotation: number) => void;
  onPositionChange: (position: number) => void;
  /** Turns the plane round by 180 degrees in place so the two halves swap roles (Discussion #2560). */
  onSwapSides?: () => void;
  /** The parts to cut shown see-through, for the view only (Discussion #2653). */
  seeThrough?: boolean;
  onSeeThroughChange?: (value: boolean) => void;
  onConnectorsChange: (patch: Partial<SplitConnectorOptions>) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const simple = useSimpleMode();
  const showStepButtons = simple || workspace.showFieldStepButtons;
  // The clearance says when it is still what the printer's play gave it (printerPlay.ts).
  const printerPlay = usePrinterPlay();
  // A cut across Y counts towards the back like the position fields (#182); inside it runs along z.
  const shown = (value: number) => splitShownPosition(axis, value);
  // A plane through a centred part stands at 0 give or take the sums' last digits: that reads 0.00, not -0.00002 (#2282).
  const displayPosition = splitDisplayNumber(millimetersToDisplay(shown(position), workspace));
  const displayFace = facePosition === null ? null : splitDisplayNumber(millimetersToDisplay(shown(facePosition), workspace));
  const displayMin = millimetersToDisplay(Math.min(shown(min), shown(max)), workspace);
  const displayMax = millimetersToDisplay(Math.max(shown(min), shown(max)), workspace);
  const displayStep = displayStepFromMillimeters(0.1, workspace);
  const unit = lengthDisplayUnit(workspace).label;
  const formattedPosition = formatMeasurementNumber(displayPosition, workspace.accuracy, displayStep);
  const rotationAxes = splitRotationAxes(axis);
  // Into more pieces the planes stand where the count puts them, so the position is not used (Discussion #2244).
  const evenly = mode === "split" && pieces > 2;
  const positionLocked = busy || evenly;
  const fit = mode === "fit";
  const byColor = mode === "colors";
  // A dovetail and a lip run across the whole cut face: to fit the printer only on a part cut in one direction.
  const fitCrossed = fit && splitFitDirections(fitPlan) > 1;
  const [positionEditing, setPositionEditing] = useState(false);
  const [positionDraft, setPositionDraftState] = useState(formattedPosition);
  const positionDraftRef = useRef(positionDraft);
  const setPositionDraft = (next: string) => {
    positionDraftRef.current = next;
    setPositionDraftState(next);
  };
  const applyDisplayPosition = (value: number) => {
    if (Number.isFinite(value)) onPositionChange(splitPositionFromShown(axis, displayToMillimeters(value, workspace)));
  };
  const positionInputRef = useRef<HTMLInputElement>(null);
  const positionWheelShownRef = useRef<string | null>(null);
  const positionEditedRef = useRef(false);
  const positionUnitKey = `${workspace.units}|${workspace.scale}|${workspace.inchFormat ?? ""}`;
  const prevPositionUnitRef = useRef({ key: positionUnitKey, workspace });
  useEffect(() => {
    const prevUnit = prevPositionUnitRef.current;
    const unitChanged = prevUnit.key !== positionUnitKey;
    prevPositionUnitRef.current = { key: positionUnitKey, workspace };
    if (!positionEditing || !positionEditedRef.current) {
      setPositionDraft(formattedPosition);
    } else if (unitChanged) {
      const parsed = parseLengthInput(positionDraftRef.current, prevUnit.workspace);
      if (Number.isFinite(parsed)) {
        const mm = displayToMillimeters(parsed, prevUnit.workspace);
        setPositionDraft(formatMeasurementNumber(millimetersToDisplay(mm, workspace), workspace.accuracy, displayStep));
      }
    }
  }, [displayStep, formattedPosition, positionEditing, positionUnitKey, workspace]);
  useWheelField(positionInputRef, positionEditing && !busy, ({ direction, keys, shiftStep }) => {
    const parsed = parseLengthInput(positionDraftRef.current, workspace);
    const current = Number.isFinite(parsed) ? parsed : displayPosition;
    const next = Math.min(displayMax, Math.max(displayMin, wheelNextValue(current, direction, lengthFieldWheelStep(wheelBaseStep(displayMin, displayMax, displayStep, unit === "in")), keys, shiftStep?.(lengthDisplayUnit(workspace).millimetersPerUnit))));
    const shown = formatMeasurementNumber(next, workspace.accuracy, displayStep);
    positionWheelShownRef.current = shown;
    positionEditedRef.current = false;
    setPositionDraft(shown);
    applyDisplayPosition(next);
  }, true);
  const readPositionStepStart = () => {
    if (positionLocked) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    let current = displayPosition;
    if (positionEditing && positionEditedRef.current) {
      const parsed = parseLengthInput(positionDraftRef.current, workspace);
      if (Number.isFinite(parsed)) current = parsed;
    }
    if (!Number.isFinite(current)) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    return {
      ok: true as const,
      value: current,
      canDecrease: current > displayMin + STEP_LIMIT_EPS,
      canIncrease: current < displayMax - STEP_LIMIT_EPS,
    };
  };
  const positionStepState = showStepButtons ? readPositionStepStart() : null;
  const positionStepHold = useStepHold({
    enabled: showStepButtons,
    disabled: positionLocked,
    value: displayPosition,
    containerSelector: ".split-position-control",
    inputRef: positionInputRef,
    readStart: readPositionStepStart,
    perform: (direction, modifiers, from) => {
      if (positionLocked || !Number.isFinite(from)) return null;
      const base = stepButtonBaseStep({
        isLength: true,
        min: displayMin,
        max: displayMax,
        controlStep: displayStep,
        explicitStep: 0.1,
        unit,
        inchFractions: false,
        accuracy: workspace.accuracy,
      });
      const rawDisplay = Math.min(displayMax, Math.max(displayMin, wheelNextValue(from, direction, base, modifiers)));
      const nextDisplay = direction < 0 && rawDisplay <= displayMin + STEP_LIMIT_EPS ? displayMin : direction > 0 && rawDisplay >= displayMax - STEP_LIMIT_EPS ? displayMax : rawDisplay;
      const shown = formatMeasurementNumber(nextDisplay, workspace.accuracy, displayStep);
      positionWheelShownRef.current = shown;
      positionEditedRef.current = false;
      setPositionDraft(shown);
      applyDisplayPosition(nextDisplay);
      const atLimit = direction < 0 ? nextDisplay <= displayMin + STEP_LIMIT_EPS : nextDisplay >= displayMax - STEP_LIMIT_EPS;
      return { nextDisplay, nextModel: nextDisplay, atLimit };
    },
  });
  const positionCancelledRef = useRef(false);
  const commitPositionDraft = () => {
    const currentDraft = positionDraftRef.current;
    if (positionCancelledRef.current) {
      positionCancelledRef.current = false;
      positionWheelShownRef.current = null;
      positionEditedRef.current = false;
      setPositionEditing(false);
      return;
    }
    if (!positionEditedRef.current || (positionWheelShownRef.current !== null && currentDraft === positionWheelShownRef.current)) {
      positionWheelShownRef.current = null;
      positionEditedRef.current = false;
      setPositionEditing(false);
      return;
    }
    positionWheelShownRef.current = null;
    positionEditedRef.current = false;
    const value = parseLengthInput(currentDraft, workspace);
    if (Number.isFinite(value)) applyDisplayPosition(value);
    setPositionEditing(false);
  };

  return (
    <MovableToolPanel className="split-panel" ariaLabel={t("split.title")} focusOnOpen>
      {(handleProps) => (<>
      <div className="split-panel-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong id="split-panel-title">{t("split.title")}</strong>
          <span>{byColor ? t("split.colorsSubtitle") : fit ? t("split.fitSubtitle") : evenly ? t("split.piecesSubtitle", { count: pieces }) : t(mode === "stretch" ? "split.stretchSubtitle" : "split.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="splitting" />
          <button type="button" aria-label={t("split.cancelAria")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="split-panel-target">
        <strong>{tPlural(targetCount, "split.targetOne", "split.targetMany")}</strong>
        <span>{byColor ? t("split.colorsTargetHint") : fit ? t("split.fitTargetHint") : evenly ? t("split.piecesTargetHint", { count: pieces }) : t(mode === "stretch" ? "split.stretchTargetHint" : "split.targetHint")}</span>
      </div>

      <fieldset className="split-axis-control split-mode-control" disabled={busy}>
        <legend {...settingHintProps(t("split.mode"), t((SPLIT_MODES.find((entry) => entry.mode === mode) ?? SPLIT_MODES[0]).hint))}>{t("split.mode")}</legend>
        <div>
          {SPLIT_MODES.map((entry) => (
            <button
              type="button"
              className={mode === entry.mode ? "active" : ""}
              aria-pressed={mode === entry.mode}
              key={entry.mode}
              title={t(entry.hint)}
              {...settingHintProps(t(entry.label), t(entry.hint))}
              onClick={() => onModeChange(entry.mode)}
            >
              {t(entry.label)}
            </button>
          ))}
        </div>
      </fieldset>

      {byColor ? (
        <SplitColorSection
          colors={colors}
          refusal={colorRefusal}
          depth={colorDepth}
          workspace={workspace}
          busy={busy}
          onDepthChange={onColorDepthChange}
        />
      ) : fit && fitBed ? (
        <SplitFitSection
          bed={fitBed}
          source={fitBedSource}
          margin={fitMargin}
          plan={fitPlan}
          overhang={fitOverhang}
          refusal={fitRefusal}
          workspace={workspace}
          busy={busy}
          onBedChange={onFitBedChange}
          onMarginChange={onFitMarginChange}
        />
      ) : (<>
      <fieldset className="split-axis-control" disabled={busy}>
        <legend {...settingHintProps(t("split.orientation"), t("split.orientationHint"))}>{t("split.orientation")}</legend>
        <div>
          {SPLIT_AXIS_DISPLAY_ORDER.map((candidate) => (
            <button
              type="button"
              className={axis === candidate ? "active" : ""}
              aria-pressed={axis === candidate}
              key={candidate}
              onClick={() => onAxisChange(candidate)}
            >
              {splitAxisLabel(candidate)}
            </button>
          ))}
        </div>
      </fieldset>

      {/* On the plate's own workplane the row did what X, Y and Z do (Discussion #2428): shown only for a workplane of one's own. */}
      {workplaneAlignable ? (
        <fieldset className="split-axis-control split-workplane-control" disabled={busy}>
          <legend {...settingHintProps(t("split.workplane"), t("split.workplaneHint"))}>{t("split.workplane")}</legend>
          <div>
            {SPLIT_WORKPLANE_DIRECTIONS.map(({ direction, label, hint }) => (
              <button type="button" key={direction} title={t(hint)} {...settingHintProps(t(label), t(hint))} onClick={() => onAlignToWorkplane(direction)}>
                {t(label)}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="split-position-control">
        <span className={showStepButtons ? "has-step-buttons" : undefined}>
          <strong {...settingHintProps(t("split.position"), t("split.positionHint"))}>{t("split.position")}</strong>
          {(() => {
            const valueBox = (
              <span className="split-position-value">
                <input
                  ref={positionInputRef}
                  type="text"
                  inputMode={unit === "in" || displayMin < 0 ? "text" : "decimal"}
                  value={positionEditing ? positionDraft : formattedPosition}
                  aria-label={t("split.positionAria")}
                  aria-describedby="split-position-unit"
                  aria-description={t("split.positionHint")}
                  disabled={positionLocked}
                  onFocus={(event) => {
                    positionCancelledRef.current = false;
                    positionWheelShownRef.current = null;
                    positionEditedRef.current = false;
                    setPositionDraft(formattedPosition);
                    setPositionEditing(true);
                    selectWholeValue(event.currentTarget);
                  }}
                  onInput={() => {
                    positionWheelShownRef.current = null;
                    positionEditedRef.current = true;
                  }}
                  onChange={(event) => {
                    positionWheelShownRef.current = null;
                    positionEditedRef.current = true;
                    setPositionDraft(event.currentTarget.value);
                  }}
                  onBlur={commitPositionDraft}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.stopPropagation();
                      event.currentTarget.blur();
                    } else if (event.key === "Escape") {
                      event.preventDefault();
                      event.stopPropagation();
                      markEscapeHandled(event.nativeEvent);
                      positionWheelShownRef.current = null;
                      positionEditedRef.current = false;
                      setPositionDraft(formattedPosition);
                      setPositionEditing(false);
                      positionCancelledRef.current = true;
                      event.currentTarget.blur();
                      positionCancelledRef.current = false;
                    }
                  }}
                />
                <small id="split-position-unit">{unit}</small>
              </span>
            );
            return showStepButtons ? (
              <span className="range-value-stepper">
                <StepButton direction={-1} label={t("split.position")} disabled={!positionStepState?.canDecrease} handlers={positionStepHold.buttonHandlers(-1)} />
                {valueBox}
                <StepButton direction={1} label={t("split.position")} disabled={!positionStepState?.canIncrease} handlers={positionStepHold.buttonHandlers(1)} />
              </span>
            ) : valueBox;
          })()}
        </span>
        {/* With its name beside the symbol (Discussion #2082): the symbol alone did not say what it does. */}
        <button
          type="button"
          className={`split-position-pick ${picking ? "active" : ""}`}
          aria-pressed={picking}
          title={t("split.pickFaceHint")}
          disabled={busy}
          onClick={onPickToggle}
        >
          <MousePointerClick size={17} aria-hidden="true" />
          <span>{t("split.pickFace")}</span>
        </button>
        {displayFace !== null && !evenly ? (
          <SplitFaceOffsetField
            value={splitDisplayNumber(displayPosition - displayFace)}
            unit={unit}
            workspace={workspace}
            step={displayStep}
            disabled={positionLocked}
            onCommit={(offset) => applyDisplayPosition(displayFace + offset)}
          />
        ) : null}
        <input
          type="range"
          min={displayMin}
          max={displayMax}
          step={displayStep}
          value={displayPosition}
          aria-label={t("split.positionSliderAria")}
          aria-valuetext={t("split.positionValue", { value: formattedPosition, unit })}
          disabled={positionLocked}
          onChange={(event) => applyDisplayPosition(event.currentTarget.valueAsNumber)}
        />
      </div>

      {rotationAxes.map((rotationAxis, index) => (
        <SplitRotationControl
          key={rotationAxis}
          axisLabel={splitAxisLabel(rotationAxis)}
          // A tilt about Y turns the right-handed way (#182): minus the inside turn about z.
          rotation={rotationAxis === "z" ? -rotation[index] || 0 : rotation[index]}
          busy={busy}
          showStepButtons={showStepButtons}
          onChange={(value) => onRotationChange(index as 0 | 1, rotationAxis === "z" ? -value || 0 : value)}
        />
      ))}
      </>)}

      {/* By colour: pieces too large for the plate go on through Fit printer, with its plate and connectors. */}
      {byColor ? (<>
        <label className="edge-modifier-check" title={t("split.colorFitHint")}>
          <input type="checkbox" checked={colorFit} disabled={busy} onChange={(event) => onColorFitChange(event.currentTarget.checked)} />
          <span {...settingHintProps(t("split.colorFit"), t("split.colorFitHint"))}>{t("split.colorFit")}</span>
        </label>
        {colorFit && fitBed ? (
          <SplitFitSection
            bed={fitBed}
            source={fitBedSource}
            margin={fitMargin}
            plan={null}
            overhang={fitOverhang}
            refusal={null}
            workspace={workspace}
            busy={busy}
            onBedChange={onFitBedChange}
            onMarginChange={onFitMarginChange}
          />
        ) : null}
      </>) : null}

      {mode === "split" ? (<>
        <EdgeModifierSlider
          label={t("split.pieces")}
          hint={t("split.piecesHint")}
          value={pieces}
          min={2}
          max={MAX_SPLIT_PIECES}
          step={1}
          decimals={0}
          workspace={workspace}
          disabled={busy}
          onChange={(value) => onPiecesChange(clampSplitPieces(value))}
        />
        {evenly ? <p className="split-panel-help">{t("split.piecesHelp", { count: pieces })}</p> : null}
        {/* Which half gets the pegs, lip or dovetail tongue (Discussion #2560): turns the plane round in place. */}
        <button
          type="button"
          className="split-position-pick split-swap-sides"
          title={t(connectors.kind === "none" ? "split.swapSidesPlainHint" : "split.swapSidesHint")}
          disabled={busy}
          onClick={onSwapSides}
        >
          <ArrowLeftRight size={17} aria-hidden="true" />
          <span>{t("split.swapSides")}</span>
        </button>
      </>) : null}

      {mode === "stretch" ? (<>
        {/* Which side moves (Discussion #2428): the arrow turns round and the other side moves, the other way. */}
        <button
          type="button"
          className={`split-position-pick split-stretch-flip ${stretchFlipped ? "active" : ""}`}
          aria-pressed={stretchFlipped}
          title={t("split.stretchFlipHint")}
          disabled={busy}
          onClick={onStretchFlip}
        >
          <ArrowLeftRight size={17} aria-hidden="true" />
          <span>{t("split.stretchFlip")}</span>
        </button>
        {/* What fills the length (Discussions #2493, #2494): the cut drawn out, the pattern repeated, or a stretch replaced. */}
        <fieldset className="split-axis-control split-stretch-fill" disabled={busy}>
          <legend {...settingHintProps(t("split.fill"), t((STRETCH_FILLS.find((entry) => entry.fill === stretchFill) ?? STRETCH_FILLS[0]).hint))}>{t("split.fill")}</legend>
          <div>
            {STRETCH_FILLS.map((entry) => (
              <button
                type="button"
                className={stretchFill === entry.fill ? "active" : ""}
                aria-pressed={stretchFill === entry.fill}
                key={entry.fill}
                title={t(entry.hint)}
                {...settingHintProps(t(entry.label), t(entry.hint))}
                onClick={() => onStretchFillChange(entry.fill)}
              >
                {t(entry.label)}
              </button>
            ))}
          </div>
        </fieldset>
        <EdgeModifierSlider
          label={t(stretchFill === "replace" ? "split.replaceLength" : "split.stretchLength")}
          hint={t(stretchFill === "pattern" ? "split.fillPatternHelp" : stretchFill === "replace" ? "split.fillReplaceHelp" : "split.stretchHelp")}
          value={stretch}
          min={stretchFill === "cut" ? -STRETCH_SLIDER_LIMIT : 0}
          max={STRETCH_SLIDER_LIMIT}
          step={0.5}
          decimals={2}
          workspace={workspace}
          length
          disabled={busy}
          onChange={onStretchChange}
        />
        {stretchFill === "pattern" ? (
          <EdgeModifierSlider
            label={t("split.patternPeriod")}
            hint={t("split.fillPatternHelp")}
            value={stretchPeriod}
            min={0}
            max={PATTERN_PERIOD_MAX}
            step={0.01}
            coarse={{ step: 0.1, max: 50 }}
            gap={{ from: 0, to: PATTERN_PERIOD_MIN }}
            decimals={2}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onStretchPeriodChange(value > 0 && value < PATTERN_PERIOD_MIN ? (stretchPeriod === PATTERN_PERIOD_MIN ? 0 : PATTERN_PERIOD_MIN) : value)}
          />
        ) : null}
        <p className="split-panel-help">{t(stretchFill === "pattern" ? "split.fillPatternHelp" : stretchFill === "replace" ? "split.fillReplaceHelp" : "split.stretchHelp")}</p>
      </>) : byColor && !colorFit ? null : (<>
      <fieldset className="split-axis-control split-connector-control" disabled={busy}>
        <legend {...settingHintProps(t("split.connectors"), t(`split.connectors.${connectors.kind}Hint`))}>{t("split.connectors")}</legend>
        <div>
          {SPLIT_CONNECTOR_KINDS.map((kind) => {
            const connectorHint = t(fitCrossed && splitFitConnectorNeedsOneDirection(kind) ? (kind === "teeth" ? "split.fitOneDirectionTeeth" : "split.fitOneDirection") : `split.connectors.${kind}Hint`);
            return (
              <button
                type="button"
                className={connectors.kind === kind ? "active" : ""}
                aria-pressed={connectors.kind === kind}
                key={kind}
                title={connectorHint}
                {...settingHintProps(t(`split.connectors.${kind}`), connectorHint)}
                disabled={fitCrossed && splitFitConnectorNeedsOneDirection(kind)}
                onClick={() => onConnectorsChange({ kind })}
              >
                {t(`split.connectors.${kind}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      {connectors.kind === "none" ? null : (<>
        <p className="split-panel-help">{t(`split.connectors.${connectors.kind}Hint`)}</p>
        {/* A lip is one ring on each hollow cut face: nothing to count. */}
        {connectors.kind === "lip" ? null : (
          <EdgeModifierSlider
            label={t("split.connectorCount")}
            hint={t("split.connectorCountHint")}
            value={connectors.count}
            min={0}
            max={MAX_CONNECTOR_COUNT}
            step={1}
            decimals={0}
            workspace={workspace}
            disabled={busy}
            onChange={(value) => onConnectorsChange({ count: value })}
          />
        )}
        {/* Where the connectors go, set by hand (Discussion #2695): only when Split puts its own planes. */}
        {!connectorKindTakesSpots(connectors.kind) || fit || byColor ? null : (<>
          <div className="split-spot-control">
            <button
              type="button"
              className={`split-position-pick ${spotPicking ? "active" : ""}`}
              aria-pressed={spotPicking}
              title={t("split.spotsHint")}
              disabled={busy}
              onClick={onSpotPickToggle}
            >
              <MousePointerClick size={17} aria-hidden="true" />
              <span>{t("split.spotsPlace")}</span>
            </button>
            {connectors.spots.length ? (
              <button type="button" className="split-position-pick split-spot-clear" disabled={busy} onClick={onSpotsClear}>
                <X size={15} aria-hidden="true" />
                <span>{t("split.spotsClear")}</span>
              </button>
            ) : null}
          </div>
          <span className="shell-openings-summary">{connectors.spots.length ? t("split.spotsCount", { count: connectors.spots.length }) : t("split.spotsHint")}</span>
        </>)}
        {connectors.kind === "lip" ? (<>
          <EdgeModifierSlider
            label={t("split.lipDepth")}
            hint={t("split.lipDepthHint")}
            value={connectors.depth}
            min={MIN_CONNECTOR_DEPTH}
            max={MAX_CONNECTOR_DEPTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ depth: value })}
          />
          <EdgeModifierSlider
            label={t("split.lipWidth")}
            hint={t("split.lipWidthAuto")}
            value={connectors.lipWidth}
            min={0}
            max={MAX_LIP_WIDTH}
            step={0.2}
            gap={{ from: 0, to: MIN_LIP_WIDTH }}
            workspace={workspace}
            length
            disabled={busy}
            // One step below the least width is automatic (0); a width typed too small is the least one.
            onChange={(value) => onConnectorsChange({ lipWidth: value > 0 && value < MIN_LIP_WIDTH ? (connectors.lipWidth === MIN_LIP_WIDTH ? 0 : MIN_LIP_WIDTH) : value })}
          />
          {connectors.lipWidth === 0 ? <span className="shell-openings-summary">{t("split.lipWidthAuto")}</span> : null}
        </>) : connectors.kind === "dovetail" ? (<>
          <EdgeModifierSlider
            label={t("split.dovetailWidth")}
            hint={t("split.dovetailWidthHint")}
            value={connectors.dovetailWidth}
            min={MIN_DOVETAIL_WIDTH}
            max={MAX_DOVETAIL_WIDTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ dovetailWidth: value })}
          />
          <EdgeModifierSlider
            label={t("split.dovetailDepth")}
            hint={t("split.dovetailDepthHint")}
            value={connectors.dovetailDepth}
            min={MIN_DOVETAIL_DEPTH}
            max={MAX_DOVETAIL_DEPTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ dovetailDepth: value })}
          />
          <EdgeModifierSlider
            label={t("split.dovetailAngle")}
            hint={t("split.dovetailAngleHint")}
            value={connectors.dovetailAngle}
            min={MIN_DOVETAIL_ANGLE}
            max={MAX_DOVETAIL_ANGLE}
            step={1}
            unit="°"
            workspace={workspace}
            disabled={busy}
            onChange={(value) => onConnectorsChange({ dovetailAngle: value })}
          />
          {/* The chamfers help the halves find each other; off, the joint ends flush, as one in wood (Discussion #2258). */}
          <label className="edge-modifier-check" title={t("split.dovetailChamfersHint")}>
            <input type="checkbox" checked={connectors.dovetailChamfers} disabled={busy} onChange={(event) => onConnectorsChange({ dovetailChamfers: event.currentTarget.checked })} />
            <span {...settingHintProps(t("split.dovetailChamfers"), t("split.dovetailChamfersHint"))}>{t("split.dovetailChamfers")}</span>
          </label>
          {/* One end closed, so the joint cannot be seen from that side: a stopped dovetail (Discussion #2695). 0 leaves both ends open. */}
          <EdgeModifierSlider
            label={t("split.dovetailStop")}
            hint={t(connectors.dovetailStop > 0 ? "split.dovetailStopHint" : "split.dovetailStopOpen")}
            value={connectors.dovetailStop}
            min={0}
            max={MAX_DOVETAIL_STOP}
            step={0.5}
            gap={{ from: 0, to: MIN_DOVETAIL_STOP }}
            workspace={workspace}
            length
            disabled={busy}
            // Below the smallest stop it snaps: stepping down from it opens the end again, anything else goes up to it.
            onChange={(value) => onConnectorsChange({ dovetailStop: value > 0 && value < MIN_DOVETAIL_STOP ? (connectors.dovetailStop === MIN_DOVETAIL_STOP ? 0 : MIN_DOVETAIL_STOP) : value })}
          />
          {connectors.dovetailStop > 0 ? (
            <label className="edge-modifier-field">
              <span {...settingHintProps(t("split.dovetailStopEnd"), t("split.dovetailStopEndHint"))}>{t("split.dovetailStopEnd")}</span>
              <select
                aria-label={t("split.dovetailStopEnd")}
                value={connectors.dovetailStopEnd}
                disabled={busy}
                onChange={(event) => onConnectorsChange({ dovetailStopEnd: event.currentTarget.value === "minus" ? "minus" : "plus" })}
              >
                <option value="plus">{t("split.dovetailStopEndPlus")}</option>
                <option value="minus">{t("split.dovetailStopEndMinus")}</option>
              </select>
            </label>
          ) : null}
          <span className="shell-openings-summary">{t(connectors.dovetailStop > 0 ? "split.dovetailStopHint" : "split.dovetailStopOpen")}</span>
          {/* A switch of its own, so that 0 can be asked for: lengthwise, whatever the face has room for (Discussion #2201). */}
          <label className="edge-modifier-check" title={t("split.dovetailAutoTurnHint")}>
            <input type="checkbox" checked={connectors.dovetailAutoTurn} disabled={busy} onChange={(event) => onConnectorsChange({ dovetailAutoTurn: event.currentTarget.checked })} />
            <span {...settingHintProps(t("split.dovetailAutoTurn"), t("split.dovetailAutoTurnHint"))}>{t("split.dovetailAutoTurn")}</span>
          </label>
          {connectors.dovetailAutoTurn ? null : (
            <EdgeModifierSlider
              label={t("split.dovetailTurn")}
              hint={t("split.dovetailTurnHint")}
              value={connectors.dovetailTurn}
              min={-MAX_DOVETAIL_TURN}
              max={MAX_DOVETAIL_TURN}
              step={1}
              unit="°"
              workspace={workspace}
              disabled={busy}
              onChange={(value) => onConnectorsChange({ dovetailTurn: value })}
            />
          )}
        </>) : connectors.kind === "teeth" ? (<>
          <label className="edge-modifier-field">
            <span {...settingHintProps(t("split.teethShape"), t("split.teethShapeHint"))}>{t("split.teethShape")}</span>
            <select
              aria-label={t("split.teethShape")}
              value={connectors.teethShape}
              disabled={busy}
              onChange={(event) => onConnectorsChange({ teethShape: (event.currentTarget.value === "square" ? "square" : "triangle") as SplitTeethShape })}
            >
              <option value="triangle">{t("split.teethShapeTriangle")}</option>
              <option value="square">{t("split.teethShapeSquare")}</option>
            </select>
          </label>
          <EdgeModifierSlider
            label={t("split.teethDepth")}
            hint={t("split.teethDepthHint")}
            value={connectors.teethDepth}
            min={MIN_TEETH_DEPTH}
            max={MAX_TEETH_DEPTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ teethDepth: value })}
          />
          <EdgeModifierSlider
            label={t("split.teethTurn")}
            hint={t("split.teethTurnHint")}
            value={connectors.teethTurn}
            min={-MAX_DOVETAIL_TURN}
            max={MAX_DOVETAIL_TURN}
            step={1}
            unit="°"
            workspace={workspace}
            disabled={busy}
            onChange={(value) => onConnectorsChange({ teethTurn: value })}
          />
          <EdgeModifierSlider
            label={t("split.teethEdge")}
            hint={t("split.teethEdgeHint")}
            value={connectors.teethEdge}
            min={0}
            max={MAX_TEETH_EDGE}
            step={0.5}
            gap={{ from: 0, to: 0.5 }}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ teethEdge: value })}
          />
        </>) : connectors.kind === "magnets" ? (<>
          <label className="edge-modifier-field">
            <span {...settingHintProps(t("magnetPocket.size"), t("magnetPocket.sizeHint"))}>{t("magnetPocket.size")}</span>
            <select
              aria-label={t("magnetPocket.size")}
              value={magnetSizeId({ diameter: connectors.magnetDiameter, height: connectors.magnetHeight })}
              disabled={busy}
              onChange={(event) => {
                const size = magnetSizeFromId(event.currentTarget.value);
                if (size) onConnectorsChange({ magnetDiameter: size.diameter, magnetHeight: size.height });
              }}
            >
              {MAGNET_POCKET_SIZES.map((size) => <option key={`${size.diameter}x${size.height}`} value={`${size.diameter}x${size.height}`}>{t("magnetPocket.sizeOption", { size: shownNumber(magnetSizeName(size)) })}</option>)}
              <option value={CUSTOM_MAGNET_SIZE}>{t("magnetPocket.custom")}</option>
            </select>
          </label>
          <EdgeModifierSlider
            label={t("magnetPocket.diameter")}
            value={connectors.magnetDiameter}
            min={MIN_MAGNET_POCKET_DIAMETER}
            max={MAX_MAGNET_POCKET_DIAMETER}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ magnetDiameter: value })}
          />
          <EdgeModifierSlider
            label={t("magnetPocket.height")}
            value={connectors.magnetHeight}
            min={MIN_MAGNET_POCKET_HEIGHT}
            max={MAX_MAGNET_POCKET_HEIGHT}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ magnetHeight: value })}
          />
          <label className="edge-modifier-check" title={t("magnetPocket.wellHint")}>
            <input type="checkbox" checked={connectors.magnetWell} disabled={busy} onChange={(event) => onConnectorsChange({ magnetWell: event.currentTarget.checked })} />
            <span {...settingHintProps(t("magnetPocket.well"), t("magnetPocket.wellHint"))}>{t("magnetPocket.well")}</span>
          </label>
          <span className="shell-openings-summary">{magnetPocketSummary(splitMagnetPocket(connectors), workspace)}</span>
        </>) : connectors.kind === "snaps" ? (<>
          <EdgeModifierSlider
            label={t("split.snapDepth")}
            hint={t("split.snapDepthHint")}
            value={connectors.snapDepth}
            min={MIN_SNAP_DEPTH}
            max={MAX_SNAP_DEPTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ snapDepth: value })}
          />
          <EdgeModifierSlider
            label={t("split.snapThickness")}
            hint={t("split.snapThicknessHint")}
            value={connectors.snapThickness}
            min={MIN_SNAP_THICKNESS}
            max={MAX_SNAP_THICKNESS}
            step={0.1}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ snapThickness: value })}
          />
          <EdgeModifierSlider
            label={t("split.snapHold")}
            hint={t("split.snapHoldHint")}
            value={connectors.snapHold}
            min={MIN_SNAP_HOLD}
            max={MAX_SNAP_HOLD}
            step={0.05}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ snapHold: value })}
          />
          <span className="shell-openings-summary">{t("split.snapHoldHint")}</span>
          {/* How far the fins bend on the way in, where that is more than PLA takes (snapFit.ts has the same limits). */}
          {(() => {
            const strain = snapFinMeasures(connectors).strain;
            if (strain <= SNAP_FIT_STRAIN_PLA) return null;
            return <span className="shell-openings-summary">{t(strain > SNAP_FIT_STRAIN_TOUGH ? "split.snapStrainHigh" : "split.snapStrainTough", { strain: (Math.round(strain * 1000) / 10).toLocaleString(numberLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</span>;
          })()}
        </>) : (<>
          {connectors.kind === "dowels" ? (
            // Pieces of filament as the dowels, for a plate too thin for a printed one (Discussion #1986).
            <label className="edge-modifier-check" title={t("split.dowelFilamentHint")}>
              <input type="checkbox" checked={connectors.dowelFilament} disabled={busy} onChange={(event) => onConnectorsChange({ dowelFilament: event.currentTarget.checked })} />
              <span {...settingHintProps(t("split.dowelFilament"), t("split.dowelFilamentHint"))}>{t("split.dowelFilament")}</span>
            </label>
          ) : null}
          {filamentDowels(connectors) ? null : (
            <EdgeModifierSlider
              label={t("split.connectorDiameter")}
              value={connectors.diameter}
              min={MIN_CONNECTOR_DIAMETER}
              max={MAX_CONNECTOR_DIAMETER}
              step={0.5}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onConnectorsChange({ diameter: value })}
            />
          )}
          <EdgeModifierSlider
            label={t("split.connectorDepth")}
            hint={t("split.connectorDepthHint")}
            value={connectors.depth}
            min={MIN_CONNECTOR_DEPTH}
            max={MAX_CONNECTOR_DEPTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onConnectorsChange({ depth: value })}
          />
          {filamentDowels(connectors) ? (
            <span className="shell-openings-summary">{t("split.dowelFilamentCut", { length: formatLengthWithUnit(filamentDowelLength(connectors), workspace) })}</span>
          ) : connectors.kind === "dowels" ? (
            // For a printer whose bed moves, where the standing dowels wobble loose (breakawayBase.ts).
            <label className="edge-modifier-check" title={t("split.dowelBaseHint")}>
              <input type="checkbox" checked={connectors.dowelBase} disabled={busy} onChange={(event) => onConnectorsChange({ dowelBase: event.currentTarget.checked })} />
              <span {...settingHintProps(t("split.dowelBase"), t("split.dowelBaseHint"))}>{t("split.dowelBase")}</span>
            </label>
          ) : null}
        </>)}
        <EdgeModifierSlider
          label={t("split.connectorClearance")}
          hint={t("split.connectorClearanceHint")}
          picture="clearance"
          value={connectors.clearance}
          min={0}
          max={MAX_CONNECTOR_CLEARANCE}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onConnectorsChange({ clearance: value })}
        />
        {fromPrinterPlay("split.connectorClearance", connectors.clearance, printerPlay) ? <span className="shell-openings-summary">{t("printerPlay.fromFitTest")}</span> : null}
        {/* Grip fins keep a least clearance (MIN_SNAP_CLEARANCE): with less set, the one they are made with. */}
        {connectors.kind === "snaps" && snapFinMeasures(connectors).clearance > connectors.clearance + 1e-9 ? (
          <span className="shell-openings-summary">{t("split.snapsClearanceRaised", { clearance: formatSmallClearanceWithUnit(snapFinMeasures(connectors).clearance, workspace) })}</span>
        ) : null}
        <div className="split-connector-summary" role="status">
          {splitConnectorSummary(connectorPreview, connectors.kind, connectors.kind === "dowels" && !connectors.dowelFilament, fit || byColor || !connectorKindTakesSpots(connectors.kind) ? { ...connectors, spots: [] } : connectors, workspace).map((line) => <span key={line}>{line}</span>)}
        </div>
      </>)}
      </>)}

      {/* The plane's arrow, Pick face and the tilts: none of them is there when the plate puts the planes. */}
      {fit || byColor ? null : <p className="split-panel-help">{t("split.help")}</p>}
      {fit || byColor || evenly ? null : <p className="split-panel-help">{t("split.arrowKeysHint")}</p>}
      {/* A div round the label: the connector ticks above are found as label.edge-modifier-check. */}
      <div className="edge-modifier-check" title={t("split.seeThroughHint")}>
        <label className="split-see-through">
          <input type="checkbox" checked={seeThrough} onChange={(event) => onSeeThroughChange(event.currentTarget.checked)} />
          <span {...settingHintProps(t("split.seeThrough"), t("split.seeThroughHint"))}>{t("split.seeThrough")}</span>
        </label>
      </div>
      {error ? <div className="split-panel-error" role="alert">{error}</div> : null}

      <div className="split-panel-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy || max - min <= 0.0001 || (fit && fitRefusal !== null) || (byColor && (colorRefusal !== null || !colors?.length)) || (mode === "stretch" && (Math.abs(stretch) < 0.001 || (stretchFill !== "cut" && stretch < 0)))} onClick={onApply}>
          {busy ? <LoaderCircle className="split-panel-spinner" size={17} /> : <Check size={17} />}
          {mode === "stretch" ? (stretchFill === "replace" ? busy ? t("split.replaceApplying") : t("split.replaceApply") : busy ? t("split.stretchApplying") : t("split.stretchApply")) : byColor ? busy ? t("split.colorsApplying") : t("split.colorsApply") : busy ? t("split.applying") : t("split.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}

/**
 * By colour's settings (colorSplit.ts): the colours that become pieces, each with its number as the pieces are named (the
 * first, with the most area, is what is left of the body), or why there is nothing to split; and how deep a colour goes.
 */
function SplitColorSection({ colors, refusal, depth, workspace, busy, onDepthChange }: {
  colors: readonly string[] | null;
  refusal: string | null;
  depth: number;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  onDepthChange: (depth: number) => void;
}) {
  return (
    <div className="split-color-control">
      <div className="split-connector-summary split-color-summary" role="status">
        {refusal ? <span>{refusal}</span> : colors?.length ? (<>
          <span>{t("split.colorsFound", { count: Math.min(colors.length, MAX_COLOR_SPLIT_COLORS) })}</span>
          <ul className="split-color-list">
            {colors.slice(0, MAX_COLOR_SPLIT_COLORS).map((color, index) => (
              <li key={color}>
                <span className="split-color-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                <span>{t(index === 0 ? "split.colorRest" : "split.colorNumber", { number: index + 1 })}</span>
              </li>
            ))}
          </ul>
          {colors.length > MAX_COLOR_SPLIT_COLORS ? <span>{t("split.colorsTooMany", { max: MAX_COLOR_SPLIT_COLORS })}</span> : null}
        </>) : null}
      </div>
      <EdgeModifierSlider label={t("split.colorDepth")} hint={t(depth > 0 ? "split.colorDepthHelp" : "split.colorDepthAutoHelp")} value={depth} min={0} max={COLOR_SPLIT_DEPTH_MAX} step={0.5} coarse={{ step: 1, max: 50 }} workspace={workspace} length disabled={busy} onChange={(value) => onDepthChange(Math.max(0, Math.min(COLOR_SPLIT_DEPTH_MAX, value)))} />
      <p className="split-panel-help">{t(depth > 0 ? "split.colorDepthHelp" : "split.colorDepthAutoHelp")}</p>
    </div>
  );
}

/**
 * Split to fit's settings (splitFit.ts): the plate the pieces must fit, taken from the printer chosen or the workplane
 * and changed here, the margin each piece keeps from its edges, and what the plate makes of the selection - the grid, the
 * longest a piece is, and the room the connectors take - or why it cannot cut.
 */
function SplitFitSection({ bed, source, margin, plan, overhang, refusal, workspace, busy, onBedChange, onMarginChange }: {
  bed: SplitFitBed;
  source: string;
  margin: number;
  plan: SplitFitPlan | null;
  overhang: number;
  refusal: string | null;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  onBedChange: (patch: Partial<SplitFitBed>) => void;
  onMarginChange: (margin: number) => void;
}) {
  const unit = lengthDisplayUnit(workspace).label;
  const shown = (value: number) => shownNumber(formatMeasurementNumber(millimetersToDisplay(value, workspace), workspace.accuracy, displayStepFromMillimeters(0.1, workspace)));
  const ready = plan && plan.status === "ready" ? plan : null;
  const count = (axis: AlignAxis) => ready?.axes.find((entry) => entry.axis === axis)?.count ?? 1;
  return (
    <div className="split-fit-control">
      <p className="split-panel-help">{source}</p>
      <EdgeModifierSlider label={t(bed.round ? "split.fitDiameter" : "split.fitWidth")} value={bed.width} min={SPLIT_FIT_BED_MIN} max={SPLIT_FIT_BED_MAX} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onBedChange(bed.round ? { width: value, depth: value } : { width: value })} />
      {bed.round ? null : (
        <EdgeModifierSlider label={t("split.fitDepth")} value={bed.depth} min={SPLIT_FIT_BED_MIN} max={SPLIT_FIT_BED_MAX} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onBedChange({ depth: value })} />
      )}
      <EdgeModifierSlider label={t("split.fitHeight")} hint={t("split.fitHeightHint")} value={bed.height} min={0} max={SPLIT_FIT_BED_MAX} step={1} gap={{ from: 0, to: SPLIT_FIT_BED_MIN }} workspace={workspace} length disabled={busy} onChange={(value) => onBedChange({ height: value })} />
      <EdgeModifierSlider label={t("split.fitMargin")} hint={t("split.fitHelp")} value={margin} min={0} max={SPLIT_FIT_MARGIN_MAX} step={0.5} workspace={workspace} length disabled={busy} onChange={onMarginChange} />
      <div className="split-connector-summary split-fit-summary" role="status">
        {ready ? (
          <span>{t("split.fitPlan", {
            x: count("x"),
            y: count("z"),
            z: count("y"),
            count: ready.total,
            width: shown(ready.pieceSize.x),
            depth: shown(ready.pieceSize.y),
            height: shown(ready.pieceSize.z),
            unit,
          })}</span>
        ) : null}
        {ready?.turned ? <span>{t("split.fitTurned")}</span> : null}
        {ready && overhang > 0 ? <span>{t("split.fitOverhang", { length: shown(overhang), unit })}</span> : null}
        {refusal ? <span>{refusal}</span> : null}
      </div>
      <p className="split-panel-help">{t("split.fitHelp")}</p>
    </div>
  );
}

function SplitRotationControl({
  axisLabel,
  rotation,
  busy,
  showStepButtons,
  onChange,
}: {
  axisLabel: "X" | "Y" | "Z";
  rotation: number;
  busy: boolean;
  showStepButtons: boolean;
  onChange: (rotation: number) => void;
}) {
  const formatted = String(Number(rotation.toFixed(2)));
  const unitId = `split-rotation-${axisLabel.toLowerCase()}-unit`;
  const [editing, setEditing] = useState(false);
  const [draft, setDraftState] = useState(formatted);
  const draftRef = useRef(draft);
  const setDraft = (next: string) => {
    draftRef.current = next;
    setDraftState(next);
  };
  useEffect(() => {
    if (!editing) setDraft(formatted);
  }, [formatted, editing]);
  // The mouse wheel in the clicked field (#536): a degree a notch, ten with Shift, a tenth with Ctrl.
  const inputRef = useRef<HTMLInputElement>(null);
  const wheelShownRef = useRef<string | null>(null);
  useWheelField(inputRef, editing && !busy, ({ direction, keys }) => {
    const parsed = parseMeasurementInput(draftRef.current);
    const next = Math.min(180, Math.max(-180, wheelNextValue(Number.isFinite(parsed) ? parsed : rotation, direction, 1, keys)));
    const shown = String(Number(next.toFixed(2)));
    wheelShownRef.current = shown;
    setDraft(shown);
    onChange(next);
  }, true);
  const readStepStart = () => {
    if (busy) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    let current = rotation;
    if (editing && (wheelShownRef.current === null || draftRef.current !== wheelShownRef.current)) {
      const parsed = parseMeasurementInput(draftRef.current);
      if (Number.isFinite(parsed)) current = parsed;
    }
    if (!Number.isFinite(current)) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    return {
      ok: true as const,
      value: current,
      canDecrease: current > -180 + STEP_LIMIT_EPS,
      canIncrease: current < 180 - STEP_LIMIT_EPS,
    };
  };
  const stepState = showStepButtons ? readStepStart() : null;
  const stepHold = useStepHold({
    enabled: showStepButtons,
    disabled: busy,
    value: rotation,
    containerSelector: ".split-rotation-control",
    inputRef,
    readStart: readStepStart,
    perform: (direction, modifiers, from) => {
      if (busy || !Number.isFinite(from)) return null;
      const base = stepButtonBaseStep({
        isLength: false,
        min: -180,
        max: 180,
        controlStep: 1,
        explicitStep: 1,
        unit: "°",
      });
      const next = Math.min(180, Math.max(-180, wheelNextValue(from, direction, base, modifiers)));
      const shown = String(Number(next.toFixed(2)));
      wheelShownRef.current = shown;
      setDraft(shown);
      onChange(next);
      const atLimit = direction < 0 ? next <= -180 + STEP_LIMIT_EPS : next >= 180 - STEP_LIMIT_EPS;
      return { nextDisplay: next, nextModel: next, atLimit };
    },
  });
  const cancelledRef = useRef(false);
  const commitDraft = () => {
    const currentDraft = draftRef.current;
    if (cancelledRef.current) {
      cancelledRef.current = false;
      wheelShownRef.current = null;
      setEditing(false);
      return;
    }
    if (wheelShownRef.current !== null && currentDraft === wheelShownRef.current) {
      wheelShownRef.current = null;
      setEditing(false);
      return;
    }
    wheelShownRef.current = null;
    const value = parseMeasurementInput(currentDraft);
    if (Number.isFinite(value)) onChange(value);
    setEditing(false);
  };

  const label = t("split.rotation", { axis: axisLabel });
  const valueBox = (
    <span className="split-position-value">
      <input
        ref={inputRef}
        type="text"
        inputMode="text"
        value={editing ? draft : formatted}
        aria-label={t("split.rotationAria", { axis: axisLabel })}
        aria-describedby={unitId}
        aria-description={t("split.rotationHint")}
        disabled={busy}
        onFocus={(event) => {
          wheelShownRef.current = formatted;
          setDraft(formatted);
          setEditing(true);
          selectWholeValue(event.currentTarget);
        }}
        onChange={(event) => {
          wheelShownRef.current = null;
          setDraft(event.currentTarget.value);
        }}
        onBlur={commitDraft}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            markEscapeHandled(event.nativeEvent);
            setDraft(formatted);
            setEditing(false);
            cancelledRef.current = true;
            event.currentTarget.blur();
            cancelledRef.current = false;
          }
        }}
      />
      <small id={unitId}>{t("split.degrees")}</small>
    </span>
  );

  return (
    <div className="split-position-control split-rotation-control">
      <span className={showStepButtons ? "has-step-buttons" : undefined}>
        <strong {...settingHintProps(label, t("split.rotationHint"))}>{label}</strong>
        {showStepButtons ? (
          <span className="range-value-stepper">
            <StepButton direction={-1} label={label} disabled={!stepState?.canDecrease} handlers={stepHold.buttonHandlers(-1)} />
            {valueBox}
            <StepButton direction={1} label={label} disabled={!stepState?.canIncrease} handlers={stepHold.buttonHandlers(1)} />
          </span>
        ) : valueBox}
      </span>
      <input
        type="range"
        min={-180}
        max={180}
        step={1}
        value={rotation}
        aria-label={t("split.rotationSliderAria", { axis: axisLabel })}
        aria-valuetext={t("split.rotationValue", { value: formatted, axis: axisLabel })}
        disabled={busy}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}
