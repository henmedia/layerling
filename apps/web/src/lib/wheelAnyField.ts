import { parseMeasurementInput } from "@/lib/measurementUnits";
import { selectWholeValue } from "@/lib/numberField";
import { arrowShiftStep, currentWheelSettings, lengthFieldWheelStep, wheelBaseStep, wheelLengthFieldStep, wheelNextValue, wheelTurn } from "@/lib/wheelValueStep";

type WheelKeys = { shift?: boolean; ctrl?: boolean; alt?: boolean };

/**
 * The step of one notch for a field without a wheel of its own. `data-wheel-step` says what it holds: "length"
 * takes the step from the settings (or a whole unit, a sixteenth for inches, on Auto), "mm" the same for a field that
 * is in millimetres whatever the unit, "mm:0.1" that with a tenth instead of a whole one on Auto, "off" keeps the wheel out, a number is the step. Without it, a number field with
 * a whole step takes that step, anything else a whole unit.
 */
export function anyFieldWheelStep(marker: string | undefined, stepAttribute: string | undefined, millimetersPerUnit: number): number | null {
  if (marker === "off") return null;
  if (marker === "mm") return wheelLengthFieldStep(1, currentWheelSettings().fieldStep);
  if (marker?.startsWith("mm:")) return wheelLengthFieldStep(Number(marker.slice(3)), currentWheelSettings().fieldStep);
  if (marker === "length") return lengthFieldWheelStep(Math.abs(millimetersPerUnit - 25.4) < 1e-9 ? 1 / 16 : 1);
  const marked = marker === undefined ? Number.NaN : Number(marker);
  if (Number.isFinite(marked) && marked > 0) return marked;
  const step = stepAttribute === undefined ? Number.NaN : Number(stepAttribute);
  return Number.isFinite(step) && step >= 1 ? step : 1;
}

/** The step and the limits of a field that is in millimetres whatever the unit: the shorter its range, the finer, as in the properties. */
export function mmFieldSteps(min: number, max: number) {
  const step = wheelBaseStep(min, max, 0);
  return { "data-wheel-step": step === 1 ? "mm" : `mm:${step}`, "data-wheel-min": min, "data-wheel-max": max };
}

/** The text of a field after a notch, or null when what is in it is not a number. A comma stays a comma. */
export function steppedFieldText(text: string, notches: number, step: number, keys: WheelKeys, min?: number, max?: number, shiftStep?: number): string | null {
  const current = parseMeasurementInput(text);
  if (!Number.isFinite(current)) return null;
  let next = wheelNextValue(current, notches, step, keys, shiftStep);
  if (min !== undefined && Number.isFinite(min)) next = Math.max(min, next);
  if (max !== undefined && Number.isFinite(max)) next = Math.min(max, next);
  const shown = String(next === 0 ? 0 : next);
  return text.includes(",") && !text.includes(".") ? shown.replace(".", ",") : shown;
}

/** The focused field a notch of the wheel steps, or null. */
export function wheelableField(target: EventTarget | null): HTMLInputElement | null {
  if (!(target instanceof HTMLInputElement) || target.disabled || target.readOnly) return null;
  if (target.ownerDocument.activeElement !== target) return null;
  if (target.dataset.wheelStep === "off") return null;
  if (target.dataset.wheelStep !== undefined) return target;
  if (target.type === "number") return target;
  return target.type === "text" && (target.inputMode === "decimal" || target.inputMode === "numeric") ? target : null;
}

// One listener a window, however many editors put it there.
const installed = new WeakMap<Window, { users: number; remove: () => void }>();

/**
 * The mouse wheel in every number field that has no wheel of its own: once clicked into, the number goes up or down
 * a step, ten with Shift, a tenth with Ctrl and a hundredth with Alt, as in the fields of the properties. Fields with
 * their own wheel handle it first and stop it; this listener is on the window, so it hears the turn last. The new
 * text goes in as if it were typed, so the field's own change handler takes it, and stays selected so typing replaces it.
 */
export function installWheelForNumberFields(win: Window): () => void {
  const existing = installed.get(win);
  const entry = existing ?? { users: 0, remove: listenForNumberFields(win) };
  entry.users += 1;
  installed.set(win, entry);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    entry.users -= 1;
    if (entry.users > 0) return;
    entry.remove();
    installed.delete(win);
  };
}

/** Puts the number in the field one step up or down, as if typed, and selects it; false where there is no number to step. */
function stepField(input: HTMLInputElement, direction: 1 | -1, keys: WheelKeys, shiftStep?: number): boolean {
  const step = anyFieldWheelStep(input.dataset.wheelStep, input.step || undefined, currentWheelSettings().millimetersPerUnit);
  if (step === null) return false;
  // A text field names its limits in data-wheel-min and data-wheel-max, a number field has its own.
  const numeric = input.type === "number";
  const lowest = numeric ? input.min : input.dataset.wheelMin ?? "";
  const highest = numeric ? input.max : input.dataset.wheelMax ?? "";
  const next = steppedFieldText(
    input.value,
    direction,
    step,
    keys,
    lowest !== "" ? Number(lowest) : undefined,
    highest !== "" ? Number(highest) : undefined,
    shiftStep,
  );
  if (next === null) return false;
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, next);
  else input.value = next;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  window.requestAnimationFrame(() => {
    if (input.ownerDocument.activeElement === input) selectWholeValue(input);
  });
  return true;
}

/**
 * Up and Down in a number field of a tool window that has no steps of its own: the same as the wheel, as in the fields of
 * the properties. There Shift goes by the snap grid in a length. Returns whether the key was taken.
 */
export function stepFieldByArrow(event: Pick<KeyboardEvent, "key" | "target" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey">): boolean {
  if ((event.key !== "ArrowUp" && event.key !== "ArrowDown") || event.metaKey) return false;
  const input = wheelableField(event.target);
  if (!input) return false;
  const marker = input.dataset.wheelStep;
  const shiftStep = marker === "length" ? arrowShiftStep(currentWheelSettings().millimetersPerUnit) : marker?.startsWith("mm") ? arrowShiftStep(1) : undefined;
  return stepField(input, event.key === "ArrowUp" ? 1 : -1, { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey }, shiftStep);
}

function listenForNumberFields(win: Window): () => void {
  const onWheel = (event: WheelEvent) => {
    if (event.defaultPrevented) return;
    const input = wheelableField(event.target);
    const turn = wheelTurn(event);
    if (!input || turn === 0) return;
    if (stepField(input, turn < 0 ? 1 : -1, { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey })) event.preventDefault();
  };
  win.addEventListener("wheel", onWheel, { passive: false });
  return () => win.removeEventListener("wheel", onWheel);
}
