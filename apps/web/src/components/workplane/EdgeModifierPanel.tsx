"use client";

import { getEditorProfile } from "@/lib/editorProfile";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { StepButton } from "@/components/workplane/StepButton";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Check, LoaderCircle, Minus, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { displayStepFromMillimeters, displayToMillimeters, formatMeasurementNumber, gapDecimals, lengthDisplayUnit, millimetersToDisplay, parseMeasurementInput, parseLengthInput } from "@/lib/measurementUnits";
import type { CadModifierKind, CadModifierQuality } from "@/lib/cadModifierTypes";
import { activeFilletShape, CAD_MODIFIER_MAX_SHARP_ANGLE, cadModifierUserErrorMessage, edgeModifierSelectionStatus, type FilletShape } from "@/lib/cadModifierRuntime";
import { t, tPlural } from "@/lib/i18n";
import { settingHintProps, type SettingPictureId } from "@/lib/settingHelpCard";
import { markEscapeHandled } from "@/lib/escapeHandled";
import type { PlateEdgeOverhang } from "@/lib/overhangFigures";
import { useLanguage } from "@/lib/useLanguage";
import { useSimpleMode } from "@/lib/useSimpleMode";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";
import { selectWholeValue } from "@/lib/numberField";
import { STEP_LIMIT_EPS, snapStepFromTinyFloor, useStepHold } from "@/lib/useStepHold";
import { useWheelField } from "@/lib/useWheelField";
import { isShortInchRange, lengthFieldWheelStep, stepButtonBaseStep, wheelBaseStep, wheelNextValue, wheelValueFactor } from "@/lib/wheelValueStep";

const MIN_EDGE_MODIFIER_AMOUNT = 0.001;
const EDGE_MODIFIER_AMOUNT_STEP = 0.001;
/** The slider of the distance or radius moves in tenths of a millimetre and goes to 10 mm; larger values are typed. */
const EDGE_MODIFIER_SLIDER_STEP = 0.1;
const EDGE_MODIFIER_SLIDER_MAX = 10;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatSliderValue(value: number, accuracy: WorkplaneWorkspaceSettings["accuracy"], step: number, decimals?: number) {
  // A field that keeps decimals shows them only where the value has them: 102.5, but 120 (#817).
  if (decimals !== undefined) return String(Math.round(value * 10 ** decimals) / 10 ** decimals);
  if (step >= 1) return String(Math.round(value));
  return formatMeasurementNumber(value, accuracy, step);
}

export { edgeHistoryLabel, type EdgeHistoryOption } from "@/lib/edgeHistoryLabel";
import { edgeHistoryLabel, type EdgeHistoryOption } from "@/lib/edgeHistoryLabel";

/**
 * The treatments a body already has - fillets, chamfers, hollowing, deleted faces - with "Revert" for each and
 * "Edit" where the tool can be opened again with the same values (#227). The fillet and chamfer
 * tool, the hollow tool and Delete face show the same list (#237).
 */
/**
 * Whether the list was open when it was last left. Taking a feature back opens the tool again on the restored body, which
 * builds the panel anew, and a list that shut itself after every click made taking back several in a row a chore (#517).
 */
let historyListWasOpen = false;

export function EdgeFeatureHistory({
  appliedFeatureCount,
  reversibleFeatureCount,
  historyOptions,
  workspace,
  onRemoveFeature,
  onEditFeature,
}: {
  appliedFeatureCount: number;
  reversibleFeatureCount: number;
  historyOptions: EdgeHistoryOption[];
  workspace?: WorkplaneWorkspaceSettings;
  onRemoveFeature: (id: string) => void;
  onEditFeature?: (id: string) => void;
}) {
  const [historyOpen, setHistoryOpenState] = useState(historyListWasOpen);
  const setHistoryOpen = (update: (open: boolean) => boolean) => {
    setHistoryOpenState((open) => {
      const next = update(open);
      historyListWasOpen = next;
      return next;
    });
  };
  if (appliedFeatureCount === 0) return null;
  return (
    <div className="edge-modifier-history-actions">
      <button
        className="edge-modifier-history-toggle"
        type="button"
        aria-expanded={historyOpen}
        disabled={reversibleFeatureCount === 0}
        onClick={() => setHistoryOpen((open) => !open)}
      >
        {historyOpen ? <Minus size={15} /> : <Plus size={15} />}
        <span>{t("edge.featureHistory")}</span>
      </button>
      {reversibleFeatureCount === 0 ? <span>{t("edge.noStoredHistory")}</span> : null}
      {historyOpen && historyOptions.length > 0 ? (
        <div className="edge-modifier-history-list">
          <p className="edge-modifier-history-hint">{t("edge.revertHint")}</p>
          {historyOptions.map((option) => (
            <div className="edge-modifier-history-row" key={option.id}>
              <button className="edge-modifier-history-item" type="button" onClick={() => onRemoveFeature(option.id)}>
                <RotateCcw size={14} />
                <span>
                  <strong>{`${t("edge.revertAction")}: ${edgeHistoryLabel(option, workspace)}`}</strong>
                  <small>{option.targetName}</small>
                  {option.removesNewerCount > 0 ? (
                    <small className="edge-modifier-history-warning">{t("edge.alsoRemovesNewer", { count: option.removesNewerCount })}</small>
                  ) : null}
                  {option.removesNewerCount > 0 && option.editKeepsNewer && onEditFeature ? (
                    <small className="edge-modifier-history-keeps">{t("edge.editKeepsNewer")}</small>
                  ) : null}
                </span>
              </button>
              {option.editable && onEditFeature ? (
                <button className="edge-modifier-history-edit" type="button" title={t("edge.editHint")} onClick={() => onEditFeature(option.id)}>
                  <Pencil size={14} />
                  <span>{t("edge.editAction")}</span>
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function EdgeModifierSlider({
  label,
  hint,
  picture,
  value,
  min,
  max,
  step,
  unit,
  workspace,
  length = false,
  parseWorkspace,
  disabled = false,
  coarse,
  gap,
  buttonStep,
  autoFocus = false,
  decimals,
  narrow = picture === "clearance",
  onEnter,
  onChange,
}: {
  label: string;
  hint?: string;
  picture?: SettingPictureId;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  workspace: WorkplaneWorkspaceSettings;
  length?: boolean;
  parseWorkspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale">;
  disabled?: boolean;
  /**
   * The slider moves in these larger steps and goes only as far as `max`, in millimetres for a length, while the field
   * still takes the exact value and anything up to the full range: a slider of 3,000 steps gives crooked values (forum, DrJones).
   */
  coarse?: { step: number; max: number };
  /** Forbidden band (in model units) between `from` (e.g. 0 = auto/off) and the least real value `to`: steps jump cleanly across it. */
  gap?: { from: number; to: number };
  /** What the step buttons and the mouse wheel go by where that is more than the slider's `step`: a count that has to be odd goes in twos. */
  buttonStep?: number;
  /** The field takes the focus when it appears, so a tool opened from the keyboard can be typed into at once (#760). */
  autoFocus?: boolean;
  /** The field keeps and shows up to this many decimals while the slider moves in `step`; without it a step of 1 shows whole numbers. */
  decimals?: number;
  /** A play or a narrow gap, shown more finely in inches and other large units (gapDecimals). */
  narrow?: boolean;
  /** Enter takes the typed value and then calls this with it, for a window that applies on Enter (#760). */
  onEnter?: (value: number) => void;
  onChange: (value: number) => void;
}) {
  const simple = useSimpleMode();
  const showStepButtons = simple || workspace.showFieldStepButtons;
  const numberInputId = useId();
  const hintText = hint?.trim() || "";
  const lengthUnit = length ? lengthDisplayUnit(workspace) : null;
  const unitLabel = lengthUnit ? lengthUnit.label : unit;
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Math.max(safeMin, Number.isFinite(max) ? max : safeMin);
  const actualValue = Number.isFinite(value) ? value : safeMin;
  const controlValue = length ? millimetersToDisplay(actualValue, workspace) : actualValue;
  // Scale decimals with the workspace unit (e.g. +1 for cm/stud, +2 for in, +3 for ft/m) so small mm values never display as "0".
  const shownDecimals = decimals !== undefined && lengthUnit && lengthUnit.millimetersPerUnit > 1
    ? decimals + Math.ceil(Math.log10(lengthUnit.millimetersPerUnit))
    : decimals ?? (narrow && length ? gapDecimals(controlValue, workspace) : undefined);
  const controlMin = length ? millimetersToDisplay(safeMin, workspace) : safeMin;
  const controlMax = length ? millimetersToDisplay(safeMax, workspace) : safeMax;
  const controlStep = length ? displayStepFromMillimeters(step, workspace) : step;
  // The slider's own range: counted from 0 in coarse steps, so its values are whole steps (0.1, 0.2 ...), not 0.001 + n * 0.1.
  // A field that takes negative values (an outward fillet, Discussion #2775) runs as far below 0 as above it.
  const coarseMax = coarse ? (length ? millimetersToDisplay(coarse.max, workspace) : coarse.max) : 0;
  const rangeMin = coarse ? (controlMin < 0 ? Math.max(controlMin, -coarseMax) : 0) : controlMin;
  const rangeMax = coarse ? Math.max(controlMin, Math.min(controlMax, coarseMax)) : controlMax;
  const rangeStep = coarse ? (length ? displayStepFromMillimeters(coarse.step, workspace) : coarse.step) : controlStep;
  const sliderValue = clamp(controlValue, rangeMin, rangeMax);
  const position = ((sliderValue - rangeMin) / Math.max(Number.EPSILON, rangeMax - rangeMin)) * 100;
  const [editing, setEditing] = useState(false);
  const [draft, setDraftState] = useState(formatSliderValue(controlValue, workspace.accuracy, controlStep, shownDecimals));
  const draftRef = useRef(draft);
  const setDraft = (next: string) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const unitKey = length ? `${workspace.units}|${workspace.scale}|${workspace.inchFormat ?? ""}` : "";
  const prevValueRef = useRef(value);
  const prevUnitRef = useRef({ key: unitKey, workspace });

  useEffect(() => {
    const changed = !Object.is(prevValueRef.current, value);
    const prevUnit = prevUnitRef.current;
    const unitChanged = prevUnit.key !== unitKey;
    prevValueRef.current = value;
    prevUnitRef.current = { key: unitKey, workspace };
    const formatted = formatSliderValue(controlValue, workspace.accuracy, controlStep, shownDecimals);
    if (!editing) {
      setDraft(formatted);
    } else if ((changed || unitChanged) && (draftRef.current === openedWithRef.current || (wheelShownRef.current !== null && draftRef.current === wheelShownRef.current))) {
      openedWithRef.current = formatted;
      wheelShownRef.current = null;
      setDraft(formatted);
    } else if (unitChanged && length) {
      const parsed = parseLengthInput(draftRef.current, prevUnit.workspace);
      if (Number.isFinite(parsed)) {
        const mm = displayToMillimeters(parsed, prevUnit.workspace);
        openedWithRef.current = formatted;
        wheelShownRef.current = null;
        setDraft(formatSliderValue(millimetersToDisplay(mm, workspace), workspace.accuracy, controlStep, shownDecimals));
      }
    }
  }, [controlStep, controlValue, editing, length, shownDecimals, unitKey, value, workspace]);

  const readDraft = (text: string) =>
    length ? parseLengthInput(text, workspace)
    : parseWorkspace ? parseLengthInput(text, parseWorkspace)
    : parseMeasurementInput(text);
  const toModelValue = (nextValue: number) => length ? displayToMillimeters(nextValue, workspace) : nextValue;
  const controlGap = gap
    ? {
      from: length ? millimetersToDisplay(gap.from, workspace) : gap.from,
      to: length ? millimetersToDisplay(gap.to, workspace) : gap.to,
    }
    : null;
  const acrossGap = (next: number, from: number) => {
    if (!controlGap || !(next > controlGap.from + STEP_LIMIT_EPS && next < controlGap.to - STEP_LIMIT_EPS)) return next;
    return next < from ? controlGap.from : controlGap.to;
  };

  // The mouse wheel in the clicked field (#536). What the wheel wrote stays as it is when the field is left, so
  // the rounded reading does not replace the exact value.
  const numberInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) numberInputRef.current?.focus();
  }, [autoFocus]);
  const wheelShownRef = useRef<string | null>(null);
  // Escape leaves the field with its value as it was. It stayed in the field, still taking keys, and what was typed
  // after it - or the rounded reading - was handed on when the field was left later (Antigravity, round 31).
  const cancelledRef = useRef(false);
  // The text the field showed when it was entered: leaving it unchanged (Tab through it) keeps the exact value underneath
  // instead of taking the rounded reading (Antigravity round 33, as RangeProperty does).
  const openedWithRef = useRef<string | null>(null);
  const buttonBaseStep = () => stepButtonBaseStep({
    isLength: length,
    min: controlMin,
    max: controlMax,
    controlStep: buttonStep ?? rangeStep,
    explicitStep: buttonStep ?? (coarse ? coarse.step : step >= 0.01 ? step : undefined),
    unit: length ? (unitLabel ?? null) : null,
    inchFractions: false,
    accuracy: shownDecimals ?? (controlStep >= 1 ? 0 : workspace.accuracy),
  });
  useWheelField(numberInputRef, editing && !disabled, ({ direction, keys, shiftStep }) => {
    const parsed = readDraft(draftRef.current);
    const current = Number.isFinite(parsed) ? parsed : controlValue;
    const inches = length && unitLabel === "in";
    const autoStep = inches && isShortInchRange(controlMin, controlMax) ? buttonBaseStep() : wheelBaseStep(controlMin, controlMax, buttonStep ?? controlStep, inches);
    const next = clamp(acrossGap(wheelNextValue(current, direction, length ? lengthFieldWheelStep(autoStep) : autoStep, keys, lengthUnit ? shiftStep?.(lengthUnit.millimetersPerUnit) : undefined), current), controlMin, controlMax);
    const shown = formatSliderValue(next, workspace.accuracy, controlStep, shownDecimals);
    wheelShownRef.current = shown;
    // The value has changed under the field: typing back what it opened with is a change again.
    openedWithRef.current = null;
    setDraft(shown);
    onChange(clamp(toModelValue(next), safeMin, safeMax));
  }, true);

  const wholeOnly = !length && step >= 1 && (decimals === undefined || decimals === 0);
  const readStepStart = () => {
    if (disabled) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    let current = controlValue;
    if (editing && draftRef.current !== openedWithRef.current && (wheelShownRef.current === null || draftRef.current !== wheelShownRef.current)) {
      const parsed = readDraft(draftRef.current);
      if (Number.isFinite(parsed)) current = parsed;
    }
    if (!Number.isFinite(current)) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    return {
      ok: true as const,
      value: current,
      canDecrease: current > controlMin + STEP_LIMIT_EPS,
      canIncrease: current < controlMax - STEP_LIMIT_EPS,
    };
  };
  const stepButtonState = showStepButtons ? readStepStart() : null;
  const stepHold = useStepHold({
    enabled: showStepButtons,
    disabled,
    value: actualValue,
    inputRef: numberInputRef,
    readStart: readStepStart,
    perform: (direction, modifiers, from) => {
      if (disabled || !Number.isFinite(from)) return null;
      const base = buttonBaseStep();
      const effectiveModifiers = wholeOnly ? { shift: modifiers.shift, ctrl: false, alt: false } : modifiers;
      const effectiveStep = base * wheelValueFactor(effectiveModifiers);
      // Where a size runs out below 0, 0 itself is kept as 0.001 mm: the next step starts from 0, or it gave -0.099.
      // Only snap when the step itself exceeds 0.001 mm so Alt 0.001 mm steps still advance past 0.001 and return to 0.
      const stepMm = length ? displayToMillimeters(effectiveStep, workspace) : effectiveStep;
      const start = length && controlMin < 0 && stepMm > 0.001 + 1e-9 && Math.abs(toModelValue(from)) <= 0.001 + 1e-9 ? 0 : from;
      const raw = snapStepFromTinyFloor(start, wheelNextValue(start, direction, base, effectiveModifiers), direction, controlMin, effectiveStep);
      const crossed = acrossGap(raw, from);
      const nextDisplay = clamp(wholeOnly ? Math.round(crossed) : crossed, controlMin, controlMax);
      const snapMin = direction < 0 && nextDisplay <= controlMin + STEP_LIMIT_EPS;
      const snapMax = direction > 0 && nextDisplay >= controlMax - STEP_LIMIT_EPS;
      const nextModel = snapMin ? safeMin : snapMax ? safeMax : clamp(toModelValue(nextDisplay), safeMin, safeMax);
      const clampedDisplay = length ? millimetersToDisplay(nextModel, workspace) : nextModel;
      const shown = formatSliderValue(clampedDisplay, workspace.accuracy, controlStep, shownDecimals);
      onChange(nextModel);
      if (editing) {
        wheelShownRef.current = shown;
        openedWithRef.current = shown;
      }
      setDraft(shown);
      const atLimit = direction < 0 ? clampedDisplay <= controlMin + STEP_LIMIT_EPS : clampedDisplay >= controlMax - STEP_LIMIT_EPS;
      return { nextDisplay: clampedDisplay, nextModel, atLimit };
    },
  });

  const commitDraft = () => {
    const currentDraft = draftRef.current;
    if (wheelShownRef.current !== null && currentDraft === wheelShownRef.current) {
      wheelShownRef.current = null;
      setEditing(false);
      return;
    }
    wheelShownRef.current = null;
    if (openedWithRef.current !== null && currentDraft === openedWithRef.current) {
      setEditing(false);
      return;
    }
    const next = readDraft(currentDraft);
    const finiteNext = Number.isFinite(next) ? next : controlValue;
    const committed = clamp(toModelValue(finiteNext), safeMin, safeMax);
    // Leaving the field without a change is no change: reporting it threw the preview
    // away and nothing computed a new one, so Apply spun for good (#204).
    if (Math.abs(committed - actualValue) > 1e-9) onChange(committed);
    setEditing(false);
  };

  // Where a drag of the slider began: inside the gap it goes to the far end seen from there. Seen from the last value it
  // went back and forth between both ends at every movement of the mouse.
  const dragFromRef = useRef<number | null>(null);
  useEffect(() => {
    const end = () => { dragFromRef.current = null; };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, []);
  const handleSliderChange = (nextValue: number) => {
    const next = clamp(acrossGap(Number.isFinite(nextValue) ? nextValue : controlMin, dragFromRef.current ?? controlValue), controlMin, controlMax);
    onChange(clamp(toModelValue(next), safeMin, safeMax));
    openedWithRef.current = null;
    setDraft(formatSliderValue(next, workspace.accuracy, controlStep, shownDecimals));
  };

  const valueControl = (
    <span className="range-value-control">
      <input
        id={numberInputId}
        ref={numberInputRef}
        type="text"
        value={editing ? draft : formatSliderValue(controlValue, workspace.accuracy, controlStep, shownDecimals)}
        aria-description={hintText || undefined}
        inputMode={controlMin < 0 || (length && unitLabel === "in") ? "text" : "decimal"}
        disabled={disabled}
        onFocus={(event) => {
          wheelShownRef.current = null;
          cancelledRef.current = false;
          const opened = formatSliderValue(controlValue, workspace.accuracy, controlStep, shownDecimals);
          openedWithRef.current = opened;
          setDraft(opened);
          setEditing(true);
          selectWholeValue(event.currentTarget);
        }}
        onChange={(event) => {
          wheelShownRef.current = null;
          setDraft(event.currentTarget.value);
        }}
        onBlur={() => {
          if (cancelledRef.current) {
            cancelledRef.current = false;
            return;
          }
          commitDraft();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            // What the field holds now, as commitDraft will take it (a wheel step is already in the value).
            const currentDraft = draftRef.current;
            const typed = readDraft(currentDraft);
            const entered = wheelShownRef.current !== null && currentDraft === wheelShownRef.current || currentDraft === openedWithRef.current || !Number.isFinite(typed)
              ? actualValue
              : clamp(toModelValue(typed), safeMin, safeMax);
            event.currentTarget.blur();
            onEnter?.(entered);
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            markEscapeHandled(event.nativeEvent);
            wheelShownRef.current = null;
            cancelledRef.current = true;
            setDraft(formatSliderValue(controlValue, workspace.accuracy, controlStep, shownDecimals));
            setEditing(false);
            event.currentTarget.blur();
          }
        }}
      />
      {unitLabel ? <span className={`range-value-unit${unitLabel === "°" ? " degree" : ""}`}>{unitLabel}</span> : null}
    </span>
  );

  return (
    <label className="edge-modifier-field edge-modifier-slider range-property" htmlFor={numberInputId} style={{ "--slider-pos": `${position}%` } as CSSProperties}>
      <span className={showStepButtons ? "range-property-header has-step-buttons" : "range-property-header"}>
        <span className="range-property-name" {...settingHintProps(label, hint, picture)}>{label}</span>
        {showStepButtons ? (
          <span className="range-value-stepper">
            <StepButton direction={-1} label={label} disabled={!stepButtonState?.canDecrease} handlers={stepHold.buttonHandlers(-1)} />
            {valueControl}
            <StepButton direction={1} label={label} disabled={!stepButtonState?.canIncrease} handlers={stepHold.buttonHandlers(1)} />
          </span>
        ) : valueControl}
      </span>
      <div className="range-control">
        <input
          type="range"
          aria-label={label}
          aria-description={hintText || undefined}
          min={rangeMin}
          max={rangeMax}
          step={rangeStep}
          value={sliderValue}
          disabled={disabled}
          onPointerDown={() => { dragFromRef.current = controlValue; }}
          onChange={(event) => handleSliderChange(Number(event.currentTarget.value))}
        />
      </div>
    </label>
  );
}

export function EdgeModifierPanel({
  kind,
  amount,
  maxAmount,
  chamferAngle,
  quality,
  sharpAngle,
  workspace,
  tangentChain,
  onlyVisibleEdges,
  impliedEdgeCount = 0,
  plateOverhang = null,
  preserveEdgeSize,
  targetName,
  groupedCount,
  appliedFeatureCount,
  reversibleFeatureCount,
  historyOptions,
  selectedCount,
  availableCount,
  busy,
  prepared,
  error,
  sizeRefused = false,
  searchingLargest = false,
  onFindLargest,
  onAmountChange,
  endAmount = null,
  sideAmount = null,
  onSideAmountChange,
  onSwapSizes,
  concave = false,
  onConcaveChange,
  outward = false,
  onOutwardChange,
  onFilletShapeChange,
  onEndAmountChange,
  onSwapEnds,
  onChamferAngleChange,
  onKindChange,
  onQualityChange,
  onSharpAngleChange,
  onTangentChainChange,
  onOnlyVisibleEdgesChange,
  onPreserveEdgeSizeChange,
  onSelectAll,
  onSelectTop,
  onSelectBottom,
  onSelectVertical,
  onSelectHorizontal,
  activeQuickSelection = [],
  facePickMode = false,
  facePickAvailable = false,
  facePickDisabledReason = null,
  onFacePickModeChange,
  onClear,
  onRemoveFeature,
  onEditFeature,
  onApply,
  onCancel,
  mouldingFields,
}: {
  kind: CadModifierKind;
  /** A moulding's own settings (Discussion #3106), in the place of the size and what goes with cutting an edge. */
  mouldingFields?: ReactNode;
  amount: number;
  maxAmount: number;
  chamferAngle: number;
  quality: CadModifierQuality;
  sharpAngle: number;
  workspace: WorkplaneWorkspaceSettings;
  tangentChain: boolean;
  /** Hide the edges the body covers from this view instead of drawing them through it. */
  onlyVisibleEdges: boolean;
  /** Edges the kernel will treat as well, because they run on smoothly from a picked one (#161). */
  impliedEdgeCount?: number;
  /** The edge in preview hangs over where the body lies on the plate, more than prints without supports. */
  plateOverhang?: PlateEdgeOverhang | null;
  preserveEdgeSize: boolean;
  targetName: string;
  groupedCount: number;
  appliedFeatureCount: number;
  reversibleFeatureCount: number;
  historyOptions: EdgeHistoryOption[];
  selectedCount: number;
  availableCount: number;
  busy: boolean;
  prepared: boolean;
  error: string | null;
  /** The error stands because the size was refused: offer the search for the largest size that fits (#1635). */
  sizeRefused?: boolean;
  searchingLargest?: boolean;
  onFindLargest?: () => void;
  onAmountChange: (value: number) => void;
  /** A fillet whose radius changes along its one edge (#687): the radius at the edge's end, null for one radius. */
  endAmount?: number | null;
  /** null switches the variable radius off; NaN switches it on at a starting value. */
  onEndAmountChange?: (value: number | null) => void;
  /** An uneven fillet (Issue #198): its reach down the faces beside the flat one, null for a round one. */
  sideAmount?: number | null;
  /** null switches the uneven fillet off; NaN switches it on at a starting value. */
  onSideAmountChange?: (value: number | null) => void;
  onSwapSizes?: () => void;
  /** A fillet that scoops the edge out instead of rounding it (#1160). */
  concave?: boolean;
  onConcaveChange?: (value: boolean) => void;
  /**
   * A fillet or 45 degree chamfer that runs the edge out into a foot instead of cutting it back (Discussion #2775). The
   * size field then shows the size as a negative value, and typing a negative value switches it on.
   */
  outward?: boolean;
  onOutwardChange?: (value: boolean) => void;
  /** Switches the fillet shape in one state update; falls back to the individual handlers when omitted. */
  onFilletShapeChange?: (shape: FilletShape) => void;
  onSwapEnds?: () => void;
  onChamferAngleChange: (value: number) => void;
  onKindChange?: (kind: "chamfer" | "chamfillet") => void;
  onQualityChange: (value: CadModifierQuality) => void;
  onSharpAngleChange: (value: number) => void;
  onTangentChainChange: (value: boolean) => void;
  onOnlyVisibleEdgesChange: (value: boolean) => void;
  onPreserveEdgeSizeChange: (value: boolean) => void;
  onSelectAll: () => void;
  /** Picks only the edges along the very top, e.g. the rim of a cookie cutter (#154). */
  /** The quick buttons: a click picks their edges, Shift, Ctrl or Cmd with the click adds them to the ones picked (#538). */
  onSelectTop?: (add: boolean) => void;
  onSelectBottom?: (add: boolean) => void;
  onSelectVertical?: (add: boolean) => void;
  onSelectHorizontal?: (add: boolean) => void;
  /** Which of the quick buttons made the edges picked now, to light it up (#517). */
  activeQuickSelection?: ReadonlyArray<"all" | "top" | "bottom" | "vertical" | "horizontal">;
  /** Whether clicking a face in the viewport picks all of its sharp edges (#2554). */
  facePickMode?: boolean;
  /** False for mesh bodies without exact CAD faces: the toggle is disabled with a tooltip. */
  facePickAvailable?: boolean;
  facePickDisabledReason?: string | null;
  onFacePickModeChange?: (active: boolean) => void;
  onClear: () => void;
  onRemoveFeature: (id: string) => void;
  /** Takes a treatment back and opens the tool again with its value and edges (#227). */
  onEditFeature?: (id: string) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  const onlyVisibleEdgesOption = kind === "fillet" ? getEditorProfile()?.tools.fillet?.options?.onlyVisibleEdges : undefined;
  useLanguage();
  const moulding = kind === "moulding";
  const title = moulding ? t("moulding.title") : kind === "fillet" ? t("edge.filletTitle") : kind === "chamfillet" ? t("edge.chamfilletTitle") : t("edge.chamferTitle");
  const amountMin = Math.min(MIN_EDGE_MODIFIER_AMOUNT, Math.max(Number.EPSILON, maxAmount));
  const amountMax = Math.max(amountMin, maxAmount);
  const variable = kind === "fillet" && endAmount !== null;
  const uneven = kind === "fillet" && sideAmount !== null;
  // Negative sizes: a fillet that is neither scooped, variable nor uneven, and a plain chamfer.
  const outwardAvailable = Boolean(onOutwardChange) && ((kind === "fillet" && !concave && !variable && !uneven) || kind === "chamfer");
  const outwardOn = outwardAvailable && outward;
  const filletShapeOptions: Array<{ id: FilletShape; label: string; hint: string; picture?: SettingPictureId }> = kind === "fillet"
    ? [
        { id: "round", label: t("edge.shapeRound"), hint: t("edge.shapeRoundHint") },
        ...(onConcaveChange ? [{ id: "concave" as const, label: t("edge.concave"), hint: t("edge.concaveHint"), picture: "edge-concave" as SettingPictureId }] : []),
        ...(onOutwardChange ? [{ id: "outward" as const, label: t("edge.shapeOutward"), hint: t("edge.outwardHint") }] : []),
        ...(onEndAmountChange ? [{ id: "variable" as const, label: t("edge.variableRadius"), hint: t("edge.variableRadiusHint") }] : []),
        ...(onSideAmountChange ? [{ id: "uneven" as const, label: t("edge.uneven"), hint: t("edge.unevenHint") }] : []),
      ]
    : [];
  const currentFilletShape: FilletShape = activeFilletShape({ concave, outward: outwardOn, endAmount: variable ? endAmount : null, sideAmount: uneven ? sideAmount : null });
  const activeFilletOption = filletShapeOptions.find((option) => option.id === currentFilletShape) ?? filletShapeOptions[0];
  const shapeButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectFilletShape = (next: FilletShape) => {
    if (!prepared || next === currentFilletShape) return;
    if (onFilletShapeChange) {
      onFilletShapeChange(next);
      return;
    }
    if (next === "round") {
      if (concave) onConcaveChange?.(false);
      if (outwardOn) onOutwardChange?.(false);
      if (variable) onEndAmountChange?.(null);
      if (uneven) onSideAmountChange?.(null);
      return;
    }
    if (next === "concave") {
      onConcaveChange?.(true);
      if (outwardOn) onOutwardChange?.(false);
      if (variable) onEndAmountChange?.(null);
      if (uneven) onSideAmountChange?.(null);
    } else if (next === "outward") {
      if (concave) onConcaveChange?.(false);
      onOutwardChange?.(true);
      if (variable) onEndAmountChange?.(null);
      if (uneven) onSideAmountChange?.(null);
    } else if (next === "variable") {
      if (concave) onConcaveChange?.(false);
      if (outwardOn) onOutwardChange?.(false);
      onEndAmountChange?.(Number.NaN);
      if (uneven) onSideAmountChange?.(null);
    } else if (next === "uneven") {
      if (concave) onConcaveChange?.(false);
      if (outwardOn) onOutwardChange?.(false);
      if (variable) onEndAmountChange?.(null);
      onSideAmountChange?.(Number.NaN);
    }
  };
  const handleFilletShapeKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!prepared || filletShapeOptions.length <= 1) return;
    // With a modifier the arrows belong to the view and the browser.
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const rtl = typeof window !== "undefined" && window.getComputedStyle(event.currentTarget).direction === "rtl";
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (index + (rtl ? -1 : 1) + filletShapeOptions.length) % filletShapeOptions.length;
    else if (event.key === "ArrowLeft") nextIndex = (index + (rtl ? 1 : -1) + filletShapeOptions.length) % filletShapeOptions.length;
    else if (event.key === "ArrowDown") nextIndex = (index + 1) % filletShapeOptions.length;
    else if (event.key === "ArrowUp") nextIndex = (index - 1 + filletShapeOptions.length) % filletShapeOptions.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = filletShapeOptions.length - 1;
    if (nextIndex < 0) return;
    event.preventDefault();
    // The editor's own arrow keys listen on the window: they would move the object and close this tool.
    event.stopPropagation();
    selectFilletShape(filletShapeOptions[nextIndex].id);
    shapeButtonRefs.current[nextIndex]?.focus();
  };
  // On a short screen the panel scrolls, and the error sits at its foot under
  // the buttons: bring the whole bottom into view whenever a message appears.
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = errorRef.current?.closest<HTMLElement>(".edge-modifier-panel");
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [error]);
  return (
    <MovableToolPanel className="edge-modifier-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          {/* Failed to load: nothing is being prepared any more, the message below says what happened. */}
          <span>{!prepared && error && !busy ? null : edgeModifierSelectionStatus(prepared, selectedCount, availableCount)}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section={moulding ? "moulding" : "edgeTreatment"} />
          <button type="button" aria-label={moulding ? t("moulding.cancel") : kind === "fillet" ? t("edge.cancelFillet") : t("edge.cancelChamfer")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className={`edge-modifier-target ${groupedCount > 0 ? "grouped" : ""}`}>
        <strong>{targetName}</strong>
        <span>
          {groupedCount > 0 ? t("edge.groupedObjects", { count: groupedCount }) : t("edge.singleObject")}
          {appliedFeatureCount === 0
            ? ""
            : tPlural(appliedFeatureCount, "edge.existingFeatureOne", "edge.existingFeatureMany")}
        </span>
      </div>

      <div className="edge-modifier-selection-help">
        {!prepared ? (error && !busy ? null : t("edge.loading")) : busy ? t("edge.previewBusy") : facePickMode ? t("edge.pickFaceHelp") : t("edge.selectionHelp")}
      </div>

      <div className="edge-modifier-quick-actions" title={t("edge.quickAddHint")}>
        <button type="button" className={activeQuickSelection.includes("all") ? "active" : ""} aria-pressed={activeQuickSelection.includes("all")} disabled={!prepared || searchingLargest} onClick={onSelectAll}>{t("edge.allSharpEdges")}</button>
        {onSelectTop ? <button type="button" className={activeQuickSelection.includes("top") ? "active" : ""} aria-pressed={activeQuickSelection.includes("top")} disabled={!prepared || searchingLargest} title={t("edge.topEdgesHint")} onClick={(event) => onSelectTop(event.shiftKey || event.ctrlKey || event.metaKey)}>{t("edge.topEdges")}</button> : null}
        {onSelectBottom ? <button type="button" className={activeQuickSelection.includes("bottom") ? "active" : ""} aria-pressed={activeQuickSelection.includes("bottom")} disabled={!prepared || searchingLargest} title={t("edge.bottomEdgesHint")} onClick={(event) => onSelectBottom(event.shiftKey || event.ctrlKey || event.metaKey)}>{t("edge.bottomEdges")}</button> : null}
        {onSelectVertical ? <button type="button" className={activeQuickSelection.includes("vertical") ? "active" : ""} aria-pressed={activeQuickSelection.includes("vertical")} disabled={!prepared || searchingLargest} title={t("edge.verticalEdgesHint")} onClick={(event) => onSelectVertical(event.shiftKey || event.ctrlKey || event.metaKey)}>{t("edge.verticalEdges")}</button> : null}
        {onSelectHorizontal ? <button type="button" className={activeQuickSelection.includes("horizontal") ? "active" : ""} aria-pressed={activeQuickSelection.includes("horizontal")} disabled={!prepared || searchingLargest} title={t("edge.horizontalEdgesHint")} onClick={(event) => onSelectHorizontal(event.shiftKey || event.ctrlKey || event.metaKey)}>{t("edge.horizontalEdges")}</button> : null}
        {onFacePickModeChange ? (
          <button
            type="button"
            className={facePickMode ? "active" : ""}
            aria-pressed={facePickMode}
            disabled={!prepared || searchingLargest || !facePickAvailable}
            title={!prepared || facePickAvailable ? t("edge.pickFaceHint") : (facePickDisabledReason ?? t("edge.pickFaceDisabledMesh"))}
            onClick={() => onFacePickModeChange(!facePickMode)}
          >
            {t("edge.pickFace")}
          </button>
        ) : null}
        <button type="button" disabled={!prepared || searchingLargest} onClick={onClear}>{t("edge.clear")}</button>
      </div>

      <EdgeFeatureHistory
        appliedFeatureCount={appliedFeatureCount}
        reversibleFeatureCount={reversibleFeatureCount}
        historyOptions={historyOptions}
        workspace={workspace}
        onRemoveFeature={onRemoveFeature}
        onEditFeature={onEditFeature}
      />

      {(kind === "chamfer" || kind === "chamfillet") && onKindChange ? (
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("edge.chamferTitle")}>
          <div className="shell-opening-options">
            <button
              type="button"
              role="radio"
              aria-checked={kind === "chamfer"}
              className={kind === "chamfer" ? "active" : ""}
              disabled={!prepared || searchingLargest}
              onClick={() => onKindChange("chamfer")}
            >
              {t("editor.tool.chamfer")}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={kind === "chamfillet"}
              className={kind === "chamfillet" ? "active" : ""}
              disabled={!prepared || searchingLargest}
              title={t("edge.chamfilletHint")}
              {...settingHintProps(t("edge.chamfillet"), t("edge.chamfilletHint"), "chamfer-vs-fillet")}
              onClick={() => onKindChange("chamfillet")}
            >
              {t("edge.chamfillet")}
            </button>
          </div>
          {kind === "chamfillet" ? <span className="shell-openings-summary">{t("edge.chamfilletHint")}</span> : null}
        </div>
      ) : null}

      {kind === "fillet" && filletShapeOptions.length > 1 ? (
        <div className="edge-modifier-field shell-openings fillet-shape-group" role="radiogroup" aria-label={t("edge.shape")}>
          <span {...settingHintProps(t("edge.shape"), activeFilletOption?.hint, activeFilletOption?.picture)}>{t("edge.shape")}</span>
          <div className="shell-opening-options fillet-shape-options">
            {filletShapeOptions.map((option, index) => {
              const checked = option.id === currentFilletShape;
              return (
                <button
                  key={option.id}
                  ref={(node) => { shapeButtonRefs.current[index] = node; }}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  className={checked ? "active" : ""}
                  disabled={!prepared || searchingLargest}
                  title={option.hint}
                  {...settingHintProps(option.label, option.hint, option.picture)}
                  onClick={() => selectFilletShape(option.id)}
                  onKeyDown={(event) => handleFilletShapeKeyDown(event, index)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {activeFilletOption ? <span className="shell-openings-summary">{activeFilletOption.hint}</span> : null}
        </div>
      ) : null}

      {kind === "chamfer" && outwardAvailable && onOutwardChange ? (
        <label className="edge-modifier-check" title={t("edge.outwardHint")}>
          <input type="checkbox" checked={outwardOn} disabled={!prepared || searchingLargest} onChange={(event) => onOutwardChange(event.currentTarget.checked)} />
          <span {...settingHintProps(t("edge.outward"), t("edge.outwardHint"))}>{t("edge.outward")}</span>
        </label>
      ) : null}

      {mouldingFields}

      {moulding ? null : <EdgeModifierSlider
        label={kind === "fillet" ? t(variable ? "edge.radiusStart" : uneven ? "edge.unevenFace" : "edge.radius") : t("edge.distance")}
        hint={kind === "fillet" ? t(variable ? "edge.radiusStartHint" : uneven ? "edge.unevenFaceHint" : "edge.radiusHint") : t("edge.distanceHint")}
        value={outwardOn ? -amount : amount}
        min={outwardAvailable ? -amountMax : amountMin}
        max={amountMax}
        step={EDGE_MODIFIER_AMOUNT_STEP}
        coarse={{ step: lengthDisplayUnit(workspace).label === "in" ? 25.4 / 64 : EDGE_MODIFIER_SLIDER_STEP, max: EDGE_MODIFIER_SLIDER_MAX }}
        workspace={workspace}
        length
        disabled={!prepared || searchingLargest}
        onChange={(value) => {
          // Below 0 the edge runs out instead of being cut back: the sign is the switch, the size what is left.
          if (outwardAvailable && onOutwardChange && (value < 0) !== outwardOn) onOutwardChange(value < 0);
          onAmountChange(Math.max(amountMin, Math.abs(value)));
        }}
      />}

      {variable && onEndAmountChange ? (
        <>
          <EdgeModifierSlider
            label={t("edge.radiusEnd")}
            hint={t("edge.radiusEndHint")}
            value={endAmount ?? amount}
            min={amountMin}
            max={amountMax}
            step={EDGE_MODIFIER_AMOUNT_STEP}
            coarse={{ step: lengthDisplayUnit(workspace).label === "in" ? 25.4 / 64 : EDGE_MODIFIER_SLIDER_STEP, max: EDGE_MODIFIER_SLIDER_MAX }}
            workspace={workspace}
            length
            disabled={!prepared || searchingLargest}
            onChange={onEndAmountChange}
          />
          <div className="edge-modifier-quick-actions">
            <button type="button" disabled={!prepared || !onSwapEnds || searchingLargest} title={t("edge.swapEndsHint")} onClick={onSwapEnds}>{t("edge.swapEnds")}</button>
          </div>
          {selectedCount > 1 ? <p className="edge-modifier-note" role="note">{t("edge.variableOneEdge")}</p> : null}
        </>
      ) : null}

      {uneven && onSideAmountChange ? (
        <>
          <EdgeModifierSlider
            label={t("edge.unevenSides")}
            hint={t("edge.unevenSidesHint")}
            value={sideAmount ?? amount}
            min={amountMin}
            max={amountMax}
            step={EDGE_MODIFIER_AMOUNT_STEP}
            coarse={{ step: lengthDisplayUnit(workspace).label === "in" ? 25.4 / 64 : EDGE_MODIFIER_SLIDER_STEP, max: EDGE_MODIFIER_SLIDER_MAX }}
            workspace={workspace}
            length
            disabled={!prepared || searchingLargest}
            onChange={onSideAmountChange}
          />
          <div className="edge-modifier-quick-actions">
            <button type="button" disabled={!prepared || !onSwapSizes || searchingLargest} title={t("edge.unevenSwapHint")} onClick={onSwapSizes}>{t("edge.unevenSwap")}</button>
          </div>
        </>
      ) : null}

      {!moulding && onFindLargest ? (
        // Always there (Discussion #3261): below a refused size it searches down, from one that fits up. While a size is
        // previewed, or refused for another reason than its size, there is nothing to search from.
        <div className="edge-modifier-quick-actions">
          <button type="button" disabled={!prepared || busy || searchingLargest || selectedCount === 0 || Boolean(error && !sizeRefused)} title={t("edge.findLargestHint")} onClick={onFindLargest}>
            {searchingLargest ? <LoaderCircle className="edge-modifier-spinner" size={15} /> : null}
            {t(searchingLargest ? "edge.findLargestBusy" : "edge.findLargest")}
          </button>
        </div>
      ) : null}

      {kind === "chamfer" || kind === "chamfillet" ? <EdgeModifierSlider label={t("edge.angle")} hint={t("edge.angleHint")} value={chamferAngle} min={kind === "chamfillet" ? 15 : 5} max={kind === "chamfillet" ? 75 : 85} step={1} decimals={2} unit="°" workspace={workspace} disabled={!prepared || searchingLargest} onChange={onChamferAngleChange} /> : null}

      {plateOverhang && !outwardOn && !moulding ? (
        // A rounded edge on the plate begins level with it, so its first layers hang in the air: say it here, where
        // the size is set, and what prints instead. The angle is rounded down, as in the line under the view.
        <p className="edge-modifier-note" role="note" data-testid="edge-plate-overhang">
          {t(kind === "fillet" && !concave ? "edge.plateOverhangFillet" : "edge.plateOverhang", { angle: Math.floor(plateOverhang.degrees), limit: plateOverhang.angle })}
        </p>
      ) : null}

      <EdgeModifierSlider label={t("edge.sharpThreshold")} hint={t("edge.sharpThresholdHint")} value={sharpAngle} min={1} max={CAD_MODIFIER_MAX_SHARP_ANGLE} step={1} unit="°" workspace={workspace} disabled={!prepared} onChange={onSharpAngleChange} />

      {onlyVisibleEdgesOption?.visible !== false ? (
        <label className="edge-modifier-check" title={t("edge.onlyVisibleEdgesHint")}>
          <input type="checkbox" checked={onlyVisibleEdges} disabled={!prepared || onlyVisibleEdgesOption?.locked} onChange={(event) => onOnlyVisibleEdgesChange(event.currentTarget.checked)} />
          <span {...settingHintProps(t("edge.onlyVisibleEdges"), t("edge.onlyVisibleEdgesHint"))}>{t("edge.onlyVisibleEdges")}</span>
        </label>
      ) : null}

      <label className="edge-modifier-check" title={t("edge.tangentChainsHint")}>
        <input type="checkbox" checked={tangentChain} disabled={!prepared} onChange={(event) => onTangentChainChange(event.currentTarget.checked)} />
        <span {...settingHintProps(t("edge.tangentChains"), t("edge.tangentChainsHint"))}>{t("edge.tangentChains")}</span>
      </label>
      {impliedEdgeCount > 0 && !moulding ? (
        // The kernel always carries a chamfer or fillet on along edges that continue smoothly;
        // the switch above only decides what a click picks, so say what will happen (#161).
        <p className="edge-modifier-note" role="note">
          {tPlural(impliedEdgeCount, "edge.tangentImpliedOne", "edge.tangentImpliedMany")}
        </p>
      ) : null}

      {moulding ? null : <label className="edge-modifier-check">
        <input type="checkbox" checked={preserveEdgeSize} disabled={!prepared} onChange={(event) => onPreserveEdgeSizeChange(event.currentTarget.checked)} />
        <span {...settingHintProps(t("edge.keepSize"), t("edge.keepSizeHint"))}>{t("edge.keepSize")}</span>
      </label>}

      <label className="edge-modifier-field">
        <span {...settingHintProps(t("edge.previewQuality"), t("prop.qualityHint"))}>{t("edge.previewQuality")}</span>
        <select value={quality} disabled={!prepared} onChange={(event) => onQualityChange(event.currentTarget.value as CadModifierQuality)}>
          <option value="draft">{t("edge.draft")}</option>
          <option value="standard">{t("edge.standard")}</option>
          <option value="fine">{t("edge.fine")}</option>
        </select>
      </label>

      {error ? <div ref={errorRef} className="edge-modifier-error" role="alert">{cadModifierUserErrorMessage(error)} <NoticeHelpLink message={cadModifierUserErrorMessage(error)} /></div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t(selectedCount === 0 && !busy ? "edge.done" : "common.cancel")}</button>
        <button type="button" className="primary" disabled={!prepared || busy || searchingLargest || selectedCount === 0 || Boolean(error)} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {t("edge.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
