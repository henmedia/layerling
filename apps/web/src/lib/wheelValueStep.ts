/**
 * What a turn of the mouse wheel adds to a number field that has the keyboard focus (#226): one step of the
 * field, ten times as much with Shift, a tenth with Ctrl and a hundredth with Alt - coarse with no key, finer
 * towards the keys that sit next to each other at the corner of the keyboard.
 */
export function wheelValueFactor(keys: { shift?: boolean; ctrl?: boolean; alt?: boolean }): number {
  if (keys.alt) return 0.01;
  if (keys.ctrl) return 0.1;
  if (keys.shift) return 10;
  return 1;
}

/**
 * How far the wheel turned, as the browser reports it. With Shift held, macOS turns a vertical wheel into a
 * sideways one and reports the turn as deltaX with deltaY at 0, so the notch has to be read from deltaX then
 * (#226: Shift did nothing on a Mac while Ctrl and Alt worked).
 */
export function wheelTurn(event: { deltaX: number; deltaY: number; shiftKey?: boolean }): number {
  if (event.deltaY !== 0) return event.deltaY;
  return event.shiftKey ? event.deltaX : 0;
}

/**
 * The step of one wheel notch for a field whose slider runs from `min` to `max` in steps of `sliderStep`, in the
 * units the field shows: a whole unit on a long range (millimetres, degrees), a tenth on a short one, never finer
 * than the field's own step. An inch field steps in sixteenths. A range of 8 or more is a long one: the wall of a
 * hollowed box of 40 mm runs to 19.6, and a notch of a tenth there was ten times less than anywhere else (#536, prmod3d).
 */
export function wheelBaseStep(min: number, max: number, sliderStep: number, inches = false): number {
  if (inches) return 1 / 16;
  const span = Math.abs(max - min);
  const natural = span >= 8 ? 1 : span >= 2 ? 0.1 : 0.01;
  return Math.max(Number.isFinite(sliderStep) && sliderStep > 0 ? sliderStep : 0, natural);
}

/**
 * Whether an inch field runs over less than 8 mm, as plays, walls and roundings do. A sixteenth is far too much there (0.2 mm
 * of play became 1.8), so the wheel and the arrow keys take the step of the field's - and + buttons, which always shows.
 */
export function isShortInchRange(min: number, max: number): boolean {
  return Math.abs(max - min) < 8 / 25.4;
}

export type StepButtonBaseStepOptions = {
  isLength: boolean;
  /** Minimum of the slider range, in display units. */
  min: number;
  /** Maximum of the slider range, in display units. */
  max: number;
  /** Slider step in display units (`controlStep`). */
  controlStep: number;
  /** Explicit step passed on the property (in mm for lengths), or undefined when it took the default 0.01. */
  explicitStep?: number;
  /** True when the model snaps this length to its `step` pitch (e.g. OpenGrid 28 mm, Skadis open board 40 mm, Energy Chain link pitch). */
  stepFixed?: boolean;
  /** Display unit label ("mm", "cm", "m", "in", "ft", "stud"), or null for non-length fields. */
  unit: string | null;
  /** Whether inches are formatted as fractions (rounded to 1/64 in). */
  inchFractions?: boolean;
  /** Decimal places shown in the field (e.g. 1, 2, 3), so a click always changes the shown figure when the range allows it. */
  accuracy?: number;
};

/**
 * The step of one click on a −/+ button beside a property's number field (Discussion #3209):
 * - Length in millimetres: 0.1 mm, or finer when the field states a finer explicit step (e.g. 0.05 mm) or has a short
 *   range (< 2 mm) with no stated step (0.01 mm). A field whose model snaps to a fixed pitch (`stepFixed`) keeps its pitch.
 * - Length in fractional inches: 1/64 in (~0.40 mm), the exact resolution of `formatFractionalInches`, so every click
 *   visibly changes the displayed fraction and never drifts in 6-decimal rounding (1/64 = 0.015625).
 * - Length in decimal inches, cm, m, ft, stud: 0.01 in display units (0.01 cm = 0.1 mm, 0.01 in ≈ 0.25 mm), matching
 *   the default 2-decimal display, or finer on a very short range (< 0.2) when the field's display accuracy shows it.
 * - Angles, percentages, counts and everything else: the field's own step.
 */
export function stepButtonBaseStep({
  isLength,
  min,
  max,
  controlStep,
  explicitStep,
  stepFixed = false,
  unit,
  inchFractions = true,
  accuracy,
}: StepButtonBaseStepOptions): number {
  const safeControl = Number.isFinite(controlStep) && controlStep > 0 ? controlStep : 0.01;
  if (!isLength) return safeControl;
  if (stepFixed) return safeControl;
  const hasExplicit = explicitStep !== undefined && Number.isFinite(explicitStep) && explicitStep > 0;
  const span = Math.abs(max - min);
  const displayFloor = accuracy !== undefined && Number.isFinite(accuracy) && accuracy >= 0 ? 10 ** -Math.round(accuracy) : 0;
  const visibleStep = (step: number) => (displayFloor > 0 && span >= displayFloor * 2 ? Math.max(step, displayFloor) : step);
  if (unit === "in") {
    if (inchFractions) return 1 / 64;
    if (hasExplicit && span < 0.2 && safeControl >= displayFloor) return visibleStep(Math.min(0.01, safeControl));
    return visibleStep(span < 0.2 ? 0.001 : 0.01);
  }
  if (unit === "mm" || !unit) {
    if (hasExplicit && (span < 2 || explicitStep > 0.01)) return visibleStep(Math.min(0.1, safeControl));
    return visibleStep(span < 2 ? 0.01 : 0.1);
  }
  if (hasExplicit && span < 0.2 && safeControl >= displayFloor) return visibleStep(Math.min(0.01, safeControl));
  return visibleStep(span < 0.2 ? 0.001 : 0.01);
}

/**
 * The value after `notches` wheel notches (positive up), without the float noise of repeated addition. A `shiftStep`
 * replaces the tenfold step of Shift: a size or position field passes the snap grid, as ten millimetres was too big a
 * jump for a fine grid (#749, MartinShake).
 */
export function wheelNextValue(current: number, notches: number, baseStep: number, keys: { shift?: boolean; ctrl?: boolean; alt?: boolean }, shiftStep?: number): number {
  const coarse = keys.shift && !keys.ctrl && !keys.alt && shiftStep !== undefined && Number.isFinite(shiftStep) && shiftStep > 0;
  const next = current + notches * (coarse ? shiftStep : baseStep * wheelValueFactor(keys));
  return Math.round(next * 1e6) / 1e6;
}

/** A wheel notch while dragging: 0.01 mm, so the exact measure is easy to hit; Shift makes it 0.1 mm. */
export const DEFAULT_WHEEL_DRAG_STEP = 0.01;
/** A wheel notch while turning, in degrees. */
export const DEFAULT_WHEEL_TURN_STEP = 0.1;
const MIN_WHEEL_STEP = 0.0001;
const MAX_WHEEL_STEP = 1000;

/** A saved wheel step: a positive number within reason, or 0 (Auto) where that is allowed. */
export function normalizeWheelStep(value: unknown, fallback: number, allowAuto = false): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  if (allowAuto && value <= 0) return 0;
  return Math.min(MAX_WHEEL_STEP, Math.max(MIN_WHEEL_STEP, value));
}

/**
 * The step of one notch in a length field: the step set in the workspace settings, in the field's unit
 * (`millimetersPerUnit` millimetres each), or the field's own when that setting is Auto (0).
 */
export function wheelLengthFieldStep(autoStep: number, settingMm: number, millimetersPerUnit = 1): number {
  if (!(settingMm > 0)) return autoStep;
  return settingMm / (millimetersPerUnit > 0 ? millimetersPerUnit : 1);
}

export type WheelSettings = {
  /** Length fields, in millimetres; 0 is Auto. */
  fieldStep: number;
  /** Dragging and drawing, in millimetres. */
  dragStep: number;
  /** Turning, in degrees. */
  turnStep: number;
  /** Millimetres in one unit the fields show. */
  millimetersPerUnit: number;
};

// The workspace's steps, kept here like the length unit is, so every field and drag reads the same ones.
let wheelSettings: WheelSettings = { fieldStep: 0, dragStep: DEFAULT_WHEEL_DRAG_STEP, turnStep: DEFAULT_WHEEL_TURN_STEP, millimetersPerUnit: 1 };

export function setWheelSettings(next: WheelSettings) {
  wheelSettings = next;
}

export function currentWheelSettings(): WheelSettings {
  return wheelSettings;
}

// The snap grid's step in millimetres (0 with the grid off), kept here for the same reason.
let fieldSnapStep = 0;

export function setFieldSnapStep(millimeters: number) {
  fieldSnapStep = Number.isFinite(millimeters) && millimeters > 0 ? millimeters : 0;
}

/** What Shift with an arrow key adds to a length, in a field whose unit is `millimetersPerUnit` long: the snap grid's step, or undefined for ten steps. */
export function arrowShiftStep(millimetersPerUnit: number): number | undefined {
  return fieldSnapStep > 0 ? fieldSnapStep / millimetersPerUnit : undefined;
}

/** The step of one notch in a length field shown in the workspace unit: the set step, or `autoStep` on Auto. */
export function lengthFieldWheelStep(autoStep: number): number {
  return wheelLengthFieldStep(autoStep, wheelSettings.fieldStep, wheelSettings.millimetersPerUnit);
}

/** What the wheel has added to a drag after one more notch (up adds, down takes away), scaled by the keys as in a field. */
export function wheelNudgeAfterTurn(nudge: number, turn: number, step: number, keys: { shift?: boolean; ctrl?: boolean; alt?: boolean }): number {
  if (turn === 0) return nudge;
  return wheelNextValue(nudge, turn < 0 ? 1 : -1, step, keys);
}

/**
 * Whether a wheel notch in the sketch makes a fine step instead of zooming. A drag held with the button gets the step,
 * and Z held zooms. While a line or measurement is being drawn no button is held and the view is moved all the time, as
 * when tracing a picture, so there it is the other way round: the wheel zooms and Z held gives the step (#2975).
 */
export function wheelNudgesSketch({ dragging, drawing, zHeld }: { dragging: boolean; drawing: boolean; zHeld: boolean }): boolean {
  if (dragging) return !zHeld;
  return drawing && zHeld;
}

type PlanePoint = { x: number; z: number };

/** `point` carried `amount` further along the way from `origin` to it; standing on `origin`, along X. */
export function pointCarriedAlong(origin: PlanePoint, point: PlanePoint, amount: number): PlanePoint {
  if (amount === 0) return point;
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const length = Math.hypot(dx, dz);
  const ux = length > 1e-9 ? dx / length : 1;
  const uz = length > 1e-9 ? dz / length : 0;
  return { x: point.x + ux * amount, z: point.z + uz * amount };
}

/** Which way a frame handle pushes its edges out: east and south are plus, west and north minus. */
export function frameHandleOutward(handle: string): PlanePoint {
  return {
    x: handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0,
    z: handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0,
  };
}
