/**
 * Sliders for a finger or a pen (Discussion #2019).
 *
 * A browser moves a slider to wherever a finger lands on it, so a swipe that starts on one
 * to scroll a panel changes a value instead. While a finger or a pen is in use (`data-pointer`
 * on <html>, see pointerReach.ts) the sliders take no pointer of their own (CSS), and this
 * module drives them: only a press on the knob, then a drag sideways, changes the value; a
 * press anywhere else on the bar leaves it alone and the panel scrolls. The slider still gets
 * its pointerdown, input, change and pointerup events, so its own handlers run as before.
 * A mouse keeps the browser's slider.
 */

/** The knob's width in pixels, as globals.css draws it for `.range-control`. */
export const RANGE_THUMB_PX = 17;
/** How far beside the knob a press still takes it. */
export const RANGE_THUMB_REACH_PX = 10;

export type RangeGeometry = {
  left: number;
  width: number;
  min: number;
  max: number;
  value: number;
  rtl?: boolean;
  thumb?: number;
};

/** The knob's middle on the screen. */
export function rangeThumbX({ left, width, min, max, value, rtl = false, thumb = RANGE_THUMB_PX }: RangeGeometry) {
  const span = max - min;
  const ratio = span > 0 ? Math.min(1, Math.max(0, (value - min) / span)) : 0;
  const travel = Math.max(0, width - thumb);
  const offset = thumb / 2 + (rtl ? 1 - ratio : ratio) * travel;
  return left + offset;
}

/** Whether a press at `clientX` takes the knob. */
export function pressTakesThumb(geometry: RangeGeometry, clientX: number, reach = RANGE_THUMB_REACH_PX) {
  const thumb = geometry.thumb ?? RANGE_THUMB_PX;
  return Math.abs(clientX - rangeThumbX(geometry)) <= thumb / 2 + reach;
}

/** The value for the knob's middle at `thumbX`, on the slider's steps. */
export function rangeValueAt(geometry: Omit<RangeGeometry, "value">, thumbX: number, step: number | "any") {
  const { left, width, min, max, rtl = false, thumb = RANGE_THUMB_PX } = geometry;
  const travel = Math.max(1, width - thumb);
  let ratio = Math.min(1, Math.max(0, (thumbX - left - thumb / 2) / travel));
  if (rtl) ratio = 1 - ratio;
  let value = min + ratio * (max - min);
  if (step !== "any" && step > 0) {
    value = min + Math.round((value - min) / step) * step;
    // Whole steps, without the float tail of 0.1 + 0.2.
    const decimals = (String(step).split(".")[1] ?? "").length;
    value = Number(value.toFixed(Math.min(10, decimals + 2)));
  }
  return Math.min(max, Math.max(min, value));
}

function numberAttribute(input: HTMLInputElement, name: "min" | "max", fallback: number) {
  const value = Number.parseFloat(input.getAttribute(name) ?? "");
  return Number.isFinite(value) ? value : fallback;
}

function stepOf(input: HTMLInputElement): number | "any" {
  const raw = input.getAttribute("step");
  if (raw === "any") return "any";
  const value = Number.parseFloat(raw ?? "");
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function geometryOf(input: HTMLInputElement): RangeGeometry {
  const rect = input.getBoundingClientRect();
  return {
    left: rect.left,
    width: rect.width,
    min: numberAttribute(input, "min", 0),
    max: numberAttribute(input, "max", 100),
    value: Number.parseFloat(input.value) || 0,
    rtl: getComputedStyle(input).direction === "rtl",
  };
}

/** A slider under the point that the browser does not drive itself right now. */
function sliderAt(target: EventTarget | null, clientX: number, clientY: number): HTMLInputElement | null {
  let element = target instanceof Element ? target : null;
  for (let depth = 0; element && depth < 4; depth += 1, element = element.parentElement) {
    const candidates = element.matches('input[type="range"]') ? [element as HTMLInputElement] : Array.from(element.querySelectorAll<HTMLInputElement>('input[type="range"]'));
    for (const input of candidates) {
      if (input.disabled) continue;
      const rect = input.getBoundingClientRect();
      if (clientX < rect.left - 4 || clientX > rect.right + 4 || clientY < rect.top - 8 || clientY > rect.bottom + 8) continue;
      if (getComputedStyle(input).pointerEvents !== "none") return null;
      return input;
    }
  }
  return null;
}

const valueSetter = typeof HTMLInputElement === "undefined" ? undefined : Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;

function setSliderValue(input: HTMLInputElement, value: number) {
  const text = String(value);
  if (input.value === text) return;
  valueSetter?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function pointerCopy(type: string, event: PointerEvent) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    isPrimary: event.isPrimary,
    clientX: event.clientX,
    clientY: event.clientY,
    button: event.button,
    buttons: event.buttons,
  });
}

let installed = false;

export function installRangeTouch() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  /** A press on a bar away from its knob: the click it ends in must not reach the row's label. */
  let swallowClickUntil = 0;
  /** The sliders whose knob is held now: by which pointer, and what ends that drag when its own end never comes. */
  const holds = new Map<HTMLInputElement, { pointerId: number; pointerType: string; letGo: () => void }>();
  const letGoAll = (which: (pointerType: string) => boolean) => [...holds.values()].filter((hold) => which(hold.pointerType)).forEach((hold) => hold.letGo());
  // Once the window has lost focus or rotated/resized, the held knob geometry is stale and a release may never come.
  const letGoAllPointers = () => letGoAll(() => true);
  window.addEventListener("blur", letGoAllPointers);
  // Only another width is a turned device: the on-screen keyboard closing changes the height alone, often just as a slider is taken.
  let widthBefore = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === widthBefore) return;
    widthBefore = window.innerWidth;
    letGoAllPointers();
  });
  window.addEventListener("orientationchange", letGoAllPointers);

  /** Native range input hit-tested while data-pointer was "mouse": also block its paired touchstart jump. */
  let suppressTouchStartFor: HTMLInputElement | null = null;
  window.addEventListener(
    "touchstart",
    (event) => {
      if (!event.isTrusted) return;
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.type !== "range" || target.disabled) return;
      const touch = event.changedTouches[0] ?? event.touches[0];
      if (!touch) return;
      if (suppressTouchStartFor === target || !pressTakesThumb(geometryOf(target), touch.clientX)) {
        suppressTouchStartFor = null;
        if (event.cancelable) event.preventDefault();
        event.stopPropagation();
      }
    },
    { capture: true, passive: false },
  );

  window.addEventListener(
    "pointerdown",
    (event) => {
      // The events this module hands the slider itself go through untouched.
      if (!event.isTrusted) return;
      // A pen brings no touchstart: what its tap noted must not hold back the next finger.
      suppressTouchStartFor = null;
      // A finger is the first one only when no other is down, and there is one pen: any still noted here has gone without
      // a word. A finger beside a pen, or a pen beside a finger, ends nothing.
      if (event.isPrimary) letGoAll((pointerType) => pointerType === event.pointerType);
      const input = sliderAt(event.target, event.clientX, event.clientY);
      if (!input) return;
      const geometry = geometryOf(input);
      const mouse = event.pointerType === "mouse";
      if (!mouse && !pressTakesThumb(geometry, event.clientX)) {
        swallowClickUntil = Date.now() + 1500;
        // When the previous pointer was a mouse, the browser hit-tested the native <input type="range">
        // directly before data-pointer switched to touch/pen; preventing default stops the native range
        // control from jumping its value on that transition tap (pointerdown + paired touchstart).
        if (event.target === input) {
          suppressTouchStartFor = input;
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      swallowClickUntil = Date.now() + 1500;
      event.preventDefault();
      event.stopPropagation();
      // A second finger on a knob that is held: the first one goes on, and its end is the drag's end.
      const hold = holds.get(input);
      if (hold && hold.pointerId !== event.pointerId) return;
      hold?.letGo();
      const step = stepOf(input);
      // A finger or pen keeps the knob where it took it; a mouse that got here jumps it as the browser does.
      const grab = mouse ? 0 : event.clientX - rangeThumbX(geometry);
      const pointerId = event.pointerId;
      input.dispatchEvent(pointerCopy("pointerdown", event));
      if (mouse) setSliderValue(input, rangeValueAt(geometry, event.clientX, step));
      // The bar lets a finger scroll the panel up and down (touch-action: pan-y in globals.css), and the browser then
      // takes the touch away from a knob being dragged as soon as the finger strays a little up or down (pointercancel).
      // While a finger holds the knob its moves are kept from scrolling (Antigravity, round 21). The touch-action itself
      // cannot do that: the browser reads it once, as the finger lands.
      const holdScroll = (touchEvent: TouchEvent) => {
        if (touchEvent.cancelable) touchEvent.preventDefault();
      };
      const touch = event.pointerType === "touch";
      if (touch) window.addEventListener("touchmove", holdScroll, { capture: true, passive: false });
      let last = event;
      const move = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== pointerId) return;
        // Greyed out or gone from the page meanwhile: the drag is over.
        if (input.disabled || !input.isConnected) return finish("pointercancel", moveEvent);
        last = moveEvent;
        moveEvent.preventDefault();
        setSliderValue(input, rangeValueAt(geometryOf(input), moveEvent.clientX - grab, step));
      };
      const finish = (type: string, endEvent: PointerEvent) => {
        holds.delete(input);
        window.removeEventListener("pointermove", move, true);
        window.removeEventListener("pointerup", end, true);
        window.removeEventListener("pointercancel", end, true);
        if (touch) window.removeEventListener("touchmove", holdScroll, true);
        input.dispatchEvent(new Event("change", { bubbles: true }));
        input.dispatchEvent(pointerCopy(type, endEvent));
      };
      const end = (endEvent: PointerEvent) => {
        if (endEvent.pointerId === pointerId) finish(endEvent.type, endEvent);
      };
      holds.set(input, { pointerId, pointerType: event.pointerType, letGo: () => finish("pointercancel", last) });
      window.addEventListener("pointermove", move, true);
      window.addEventListener("pointerup", end, true);
      window.addEventListener("pointercancel", end, true);
    },
    true,
  );

  window.addEventListener(
    "click",
    (event) => {
      if (!event.isTrusted || Date.now() > swallowClickUntil) return;
      if (!sliderAt(event.target, event.clientX, event.clientY)) return;
      swallowClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );

  // A double tap on the bar sets the slider back, as a double click on it does.
  window.addEventListener(
    "dblclick",
    (event) => {
      if (!event.isTrusted) return;
      const input = sliderAt(event.target, event.clientX, event.clientY);
      if (!input) return;
      event.preventDefault();
      event.stopPropagation();
      input.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY }));
    },
    true,
  );
}
