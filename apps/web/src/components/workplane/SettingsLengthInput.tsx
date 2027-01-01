"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { getLanguage, numberLocale, shownNumber } from "@/lib/i18n";
import {
  displayToMillimeters,
  formatFractionalInches,
  formatLengthWithUnit,
  formatMeasurementNumber,
  lengthDisplayUnit,
  millimetersToDisplay,
  parseLengthInput,
  showsInchFractions,
} from "@/lib/measurementUnits";
import { selectWholeValue } from "@/lib/numberField";
import { steppedFieldText } from "@/lib/wheelAnyField";
import { lengthFieldWheelStep } from "@/lib/wheelValueStep";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

export type SettingsLengthWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & {
  inchFormat?: WorkplaneWorkspaceSettings["inchFormat"];
};

/** Cleans floating-point conversion dust such as (10 / 304.8) * 304.8 = 10.000000000000002 back to 10. */
export function cleanConvertedMm(mm: number): number {
  if (!Number.isFinite(mm)) return mm;
  if (mm === 0) return 0;
  return Number(mm.toPrecision(12));
}

function trimDecimalZeros(text: string): string {
  if (!text.includes(".")) return text;
  return text.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}

function isExactSixtyFourthInch(inches: number): boolean {
  return Number.isFinite(inches) && Math.abs(inches * 64 - Math.round(inches * 64)) < 1e-4;
}

function formatExactDecimal(shown: number): string {
  if (!Number.isFinite(shown) || shown === 0) return "0";
  const abs = Math.abs(shown);
  let decimals = 6;
  if (abs < 0.5e-6) {
    while (decimals < 10 && abs < 0.5 * 10 ** -decimals) decimals += 1;
  } else if (Math.abs(shown * 1e6 - Math.round(shown * 1e6)) > 1e-4 && Math.abs(shown * 1e7 - Math.round(shown * 1e7)) < 1e-4) {
    decimals = 7;
  }
  const text = trimDecimalZeros(shown.toFixed(decimals));
  return text === "-0" ? "0" : text;
}

/**
 * Formats a stored millimetre length for a settings text field in the chosen workspace unit.
 * In fractional inches, non-zero values that would round to "0" (< 1/128 in ≈ 0.198 mm) fall back
 * to decimal inches so fine steps and clearances (e.g. 0.01 mm wheel drag or 0.1 mm play) never
 * display as "0". When `trimTrailingZeros` is set (exact-kept fields such as snap steps, printer
 * play and wheel steps), fractional inches are only used for exact 1/64-inch multiples so values
 * like 0.20..0.40 mm or 2.54 mm (0.1 in) are shown accurately instead of rounded to 1/64 or 3/32.
 */
export function formatSettingsLength(
  valueMm: number,
  workspace: SettingsLengthWorkspace,
  options: { trimTrailingZeros?: boolean } = {},
): string {
  const unit = lengthDisplayUnit(workspace);
  const shown = millimetersToDisplay(valueMm, workspace);
  if (unit.label === "in" && showsInchFractions(workspace)) {
    const fraction = formatFractionalInches(shown);
    if (options.trimTrailingZeros) {
      if (isExactSixtyFourthInch(shown)) return fraction;
    } else if (fraction !== "0" || Math.abs(shown) < 0.5e-6) {
      return fraction;
    }
  }
  // Without trailing zeros it is shown as it is kept: a snap of 19.0625 mm or a play of 0.125 mm is not rounded.
  return options.trimTrailingZeros ? formatExactDecimal(shown) : formatMeasurementNumber(shown, workspace.accuracy);
}

/**
 * Formats a length in millimetres as a compact number without unit for lists like custom snap grid
 * divisions ("19.05 · 9.525 · 4.7625" in mm, "¾ · ⅜ · 3/16" in fractional inches).
 */
export function formatCompactSettingsLength(valueMm: number, workspace: SettingsLengthWorkspace): string {
  const unit = lengthDisplayUnit(workspace);
  const shown = millimetersToDisplay(valueMm, workspace);
  if (unit.label === "in" && showsInchFractions(workspace)) {
    if (isExactSixtyFourthInch(shown)) return formatFractionalInches(shown);
  }
  if (unit.label === "mm") {
    return shownNumber(Number(shown.toFixed(4)));
  }
  let decimals = Math.max(4, workspace.accuracy);
  if (Math.abs(shown) >= 0.5e-6) {
    while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
  }
  const rounded = Number(shown.toFixed(decimals));
  return (Object.is(rounded, -0) ? 0 : rounded).toLocaleString(numberLocale(), { maximumFractionDigits: decimals });
}

/**
 * Formats a pair of millimetre lengths with one trailing unit, e.g. "20 × 20 cm" or "7⅞ × 7⅞ in",
 * using the same style as the printer build-volume summary.
 */
export function formatSettingsLengthPair(
  firstMm: number,
  secondMm: number,
  workspace: SettingsLengthWorkspace,
): string {
  const unit = lengthDisplayUnit(workspace);
  const firstText = formatLengthWithUnit(firstMm, workspace);
  const suffix = ` ${unit.label}`;
  const first = firstText.endsWith(suffix) ? firstText.slice(0, -suffix.length) : firstText;
  const text = `${first} × ${formatLengthWithUnit(secondMm, workspace)}`;
  return getLanguage() === "ar" || getLanguage() === "he" ? `\u2066${text}\u2069` : text;
}

/**
 * Formats a preset length (grid block or snap grid) in the chosen workspace unit with enough decimal
 * places (at least 3, trailing zeros stripped) that exact binary fractions like 1/8 in = 0.125 in
 * and 2.5 mm = 0.25 cm stay exact.
 */
export function formatPresetLengthWithUnit(
  valueMm: number,
  workspace: SettingsLengthWorkspace,
): string {
  const unit = lengthDisplayUnit(workspace);
  const precision = (unit.label === "ft" ? Math.max(workspace.accuracy, 4) : 6) as MeasurementAccuracy;
  return formatLengthWithUnit(valueMm, { ...workspace, accuracy: precision });
}

/**
 * Computes one keyboard/wheel step in display units for a SettingsLengthInput.
 * Short-range fields (span < 2 display units, e.g. printer play 0..1 mm in mm/cm/in/ft) step finely
 * instead of jumping to the maximum in a single notch.
 */
export function settingsLengthStep(
  workspace: SettingsLengthWorkspace,
  wheelStep: "length" | "off",
  minDisplay?: number,
  maxDisplay?: number,
  currentDisplay?: number,
): number {
  const unit = lengthDisplayUnit(workspace);
  const span = minDisplay !== undefined && maxDisplay !== undefined && Number.isFinite(minDisplay) && Number.isFinite(maxDisplay)
    ? Math.abs(maxDisplay - minDisplay)
    : Number.POSITIVE_INFINITY;
  if (span < 2) {
    if (span >= 0.2) return 0.01;
    if (span >= 0.02) return 0.001;
    return 0.0001;
  }
  if (wheelStep === "off" && currentDisplay !== undefined && Number.isFinite(currentDisplay)) {
    const abs = Math.abs(currentDisplay);
    if (abs > 0 && abs < 0.05) return 0.001;
    if (abs < 1) return 0.01;
    if (abs < 5) return 0.1;
  }
  const auto = unit.label === "in"
    ? (showsInchFractions(workspace) ? 1 / 16 : 0.1)
    : (unit.label === "ft" || unit.label === "m" ? 0.1 : 1);
  if (wheelStep === "length") {
    const configured = lengthFieldWheelStep(auto);
    if (Number.isFinite(configured) && configured > 0 && configured < span / 2) return configured;
  }
  return auto;
}

/**
 * Shared unit-aware length text input for the settings window and its twins.
 *
 * Guarantees:
 * - Stored values stay in mm; displayed and typed values follow `workspace` (units, scale, inchFormat, accuracy).
 * - Focusing and leaving the field without editing never calls `onCommitMm` (no rounding drift through inches).
 * - Switching the workspace unit/scale/inchFormat while the field is open converts any typed text from the
 *   previous unit to the new unit, and refreshes an untouched open field from the exact stored mm value.
 * - Explicit units typed (e.g. "10 mm" under inches) parse via `parseLengthInput` to exact mm.
 * - Escape cancels the edit without closing the settings modal; IME composition is respected.
 */
export function SettingsLengthInput({
  valueMm,
  workspace,
  minMm,
  maxMm,
  wheelStep = "length",
  allowEmpty = false,
  trimTrailingZeros = false,
  id,
  className,
  placeholder,
  ariaLabel,
  disabled,
  onCommitMm,
}: {
  valueMm: number | null | undefined;
  workspace: SettingsLengthWorkspace;
  minMm?: number;
  maxMm?: number;
  wheelStep?: "length" | "off";
  allowEmpty?: boolean;
  trimTrailingZeros?: boolean;
  id?: string;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  onCommitMm: (mm: number | null) => void;
}) {
  const unit = lengthDisplayUnit(workspace);
  const shown = valueMm === null || valueMm === undefined || !Number.isFinite(valueMm)
    ? ""
    : formatSettingsLength(valueMm, workspace, { trimTrailingZeros });

  const [draft, setDraftState] = useState<string | null>(null);
  const draftRef = useRef<string | null>(null);
  const setDraft = (next: string | null) => {
    draftRef.current = next;
    setDraftState(next);
  };

  const openedWithRef = useRef<string | null>(null);
  const editedRef = useRef(false);
  const cancelledRef = useRef(false);

  const unitKey = `${workspace.units}|${workspace.scale}|${workspace.inchFormat ?? ""}`;
  const prevUnitRef = useRef<{ key: string; workspace: SettingsLengthWorkspace }>({ key: unitKey, workspace });
  const prevValueRef = useRef(valueMm);

  useEffect(() => {
    const valueChanged = !Object.is(prevValueRef.current, valueMm);
    const prevUnit = prevUnitRef.current;
    const unitChanged = prevUnit.key !== unitKey;
    prevValueRef.current = valueMm;
    prevUnitRef.current = { key: unitKey, workspace };

    if (draftRef.current === null) return;
    if (!editedRef.current) {
      if (unitChanged || valueChanged || draftRef.current !== shown) {
        openedWithRef.current = shown;
        setDraft(shown);
      }
    } else if (unitChanged) {
      const currentText = draftRef.current;
      if (currentText.trim() !== "") {
        const parsed = parseLengthInput(currentText, prevUnit.workspace);
        if (Number.isFinite(parsed)) {
          const mm = cleanConvertedMm(displayToMillimeters(parsed, prevUnit.workspace));
          openedWithRef.current = shown;
          setDraft(formatSettingsLength(mm, workspace, { trimTrailingZeros }));
        }
      }
    }
  }, [valueMm, shown, unitKey, workspace, trimTrailingZeros]);

  const commit = (domValue: string) => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      editedRef.current = false;
      openedWithRef.current = null;
      setDraft(null);
      return;
    }
    // Filled in without an input event (e.g. autofill or direct .value assignment): the DOM value itself tells.
    const currentDraft = editedRef.current ? (draftRef.current ?? domValue) : domValue;
    const openedWith = openedWithRef.current;
    const unchanged = openedWith !== null && currentDraft === openedWith;
    const wasEdited = !unchanged && (editedRef.current || openedWith !== null);
    editedRef.current = false;
    openedWithRef.current = null;
    setDraft(null);
    if (!wasEdited) return;
    if (currentDraft.trim() === "") {
      if (allowEmpty) onCommitMm(null);
      return;
    }
    const parsed = parseLengthInput(currentDraft, workspace);
    if (!Number.isFinite(parsed)) return;
    const rawMm = displayToMillimeters(parsed, workspace);
    if (!Number.isFinite(rawMm)) return;
    onCommitMm(cleanConvertedMm(rawMm));
  };

  const displayMin = minMm !== undefined && Number.isFinite(minMm)
    ? millimetersToDisplay(minMm, workspace)
    : undefined;
  const displayMax = maxMm !== undefined && Number.isFinite(maxMm)
    ? millimetersToDisplay(maxMm, workspace)
    : undefined;
  const wheelMin = wheelStep === "length" ? displayMin : undefined;
  const wheelMax = wheelStep === "length" ? displayMax : undefined;
  const shortRangeSpan = wheelMin !== undefined && wheelMax !== undefined ? Math.abs(wheelMax - wheelMin) : Number.POSITIVE_INFINITY;
  const wheelStepAttr = wheelStep === "length" && shortRangeSpan < 2
    ? String(settingsLengthStep(workspace, "length", wheelMin, wheelMax))
    : wheelStep;

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape" && (draftRef.current !== null && editedRef.current)) {
      event.preventDefault();
      event.stopPropagation();
      markEscapeHandled(event.nativeEvent);
      cancelledRef.current = true;
      editedRef.current = false;
      openedWithRef.current = null;
      setDraft(null);
      event.currentTarget.blur();
    } else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && !disabled && !event.metaKey) {
      const currentText = draftRef.current ?? event.currentTarget.value;
      const currentNum = parseLengthInput(currentText, workspace);
      const step = settingsLengthStep(workspace, wheelStep, displayMin, displayMax, currentNum);
      const arrowMin = displayMin ?? (wheelStep === "off" ? 0 : undefined);
      const next = steppedFieldText(
        currentText,
        event.key === "ArrowUp" ? 1 : -1,
        step,
        { shift: event.shiftKey, ctrl: event.ctrlKey, alt: event.altKey },
        arrowMin,
        displayMax,
      );
      if (next !== null) {
        event.preventDefault();
        cancelledRef.current = false;
        editedRef.current = true;
        if (openedWithRef.current === null) openedWithRef.current = shown;
        setDraft(next);
        const input = event.currentTarget;
        window.requestAnimationFrame(() => {
          if (input.ownerDocument.activeElement === input) selectWholeValue(input);
        });
      }
    }
  };

  return (
    <input
      id={id}
      className={className}
      type="text"
      dir="ltr"
      inputMode={unit.label === "in" || (minMm !== undefined && minMm < 0) ? "text" : "decimal"}
      data-wheel-step={wheelStepAttr}
      data-wheel-min={wheelMin}
      data-wheel-max={wheelMax}
      placeholder={placeholder}
      aria-label={ariaLabel}
      disabled={disabled}
      value={draft ?? shown}
      onFocus={(event) => {
        cancelledRef.current = false;
        editedRef.current = false;
        openedWithRef.current = shown;
        setDraft(shown);
        selectWholeValue(event.currentTarget);
      }}
      onChange={(event) => {
        cancelledRef.current = false;
        editedRef.current = true;
        setDraft(event.currentTarget.value);
      }}
      onBlur={(event) => commit(event.currentTarget.value)}
      onKeyDown={onKeyDown}
    />
  );
}
