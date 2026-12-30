import { useCallback, useEffect, useLayoutEffect, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { leaveFieldForDrag } from "@/lib/blurActiveTextField";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { capturePointer } from "@/lib/pointerCapture";

export const STEP_REPEAT_DELAY_MS = 400;
export const STEP_REPEAT_INTERVAL_MS = 110;
export const STEP_REPEAT_FAST_INTERVAL_MS = 50;
export const STEP_REPEAT_FAST_AFTER = 10;
export const STEP_LIMIT_EPS = 1e-6;

export type StepModifiers = {
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
};

export type StepStartState =
  | { ok: false; value: number; canDecrease: boolean; canIncrease: boolean }
  | { ok: true; value: number; canDecrease: boolean; canIncrease: boolean };

export type StepPerformResult = {
  nextDisplay: number;
  nextModel: number;
  atLimit: boolean;
} | null;

export type StepButtonHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onLostPointerCapture: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onMouseDown: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  onContextMenu: (event: ReactMouseEvent<HTMLButtonElement>) => void;
};

export type UseStepHoldOptions = {
  enabled: boolean;
  disabled?: boolean;
  /** Current model value; an external change opposite to the hold direction (e.g. Undo) stops the hold. */
  value: number;
  /** Optional identity of the active target (e.g. shape id in inspector); changing it stops the hold. */
  targetId?: string | null;
  /** True when values wrap around (e.g. full-turn angles), so wrap-around does not look like an external undo. */
  wrapAround?: boolean;
  /** Closest row container passed to leaveFieldForDrag so another focused field commits first while this field stays open. */
  containerSelector?: string;
  /** Ref to the paired number input so we abort if committing another field disabled this one. */
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Optional hold callback (e.g. inspector undo coalescing). */
  onHoldChange?: (active: boolean) => void;
  readStart: () => StepStartState;
  perform: (direction: 1 | -1, modifiers: StepModifiers, from: number, expectedTarget?: string | null) => StepPerformResult;
};

// Only one step-button hold runs at a time across inspector and tool windows, so a second finger
// on another row cannot release a shared interaction hold early or start competing repeats.
let activeStepHoldStop: (() => void) | null = null;
// A second finger that stopped a touch hold must not immediately start a new hold on another step button.
const stoppedBySecondTouchEvents = new WeakSet<Event>();

/**
 * Steps cleanly upward from a tiny positive floor below the step size (e.g. min = 0.001 mm with step = 0.1 mm):
 * stepping + from the floor lands on `step` (0.1) instead of leaving crooked values like 0.101, 0.201...
 */
export function snapStepFromTinyFloor(
  from: number,
  turned: number,
  direction: 1 | -1,
  min: number,
  effectiveStep: number,
): number {
  if (
    direction > 0 &&
    min > 0 &&
    effectiveStep > min + STEP_LIMIT_EPS &&
    Math.abs(from - min) <= STEP_LIMIT_EPS &&
    turned > effectiveStep
  ) {
    return Math.round(effectiveStep * 1e6) / 1e6;
  }
  return turned;
}

export function useStepHold({
  enabled,
  disabled = false,
  value,
  targetId = null,
  wrapAround = false,
  containerSelector = ".range-property",
  inputRef,
  onHoldChange,
  readStart,
  perform,
}: UseStepHoldOptions) {
  const holdRef = useRef<{
    pointerId: number;
    button: HTMLButtonElement;
    targetId: string | null;
    direction: 1 | -1;
    modifiers: StepModifiers;
    value: number;
    prevPropValue: number;
    expectedModel: number;
    steps: number;
    startX: number;
    startY: number;
    timerId: number | null;
    frameId: number | null;
    cleanup: () => void;
  } | null>(null);

  const onHoldChangeRef = useRef(onHoldChange);
  onHoldChangeRef.current = onHoldChange;

  const stop = useCallback(() => {
    const hold = holdRef.current;
    if (!hold) return;
    holdRef.current = null;
    if (activeStepHoldStop === stop) activeStepHoldStop = null;
    if (hold.timerId !== null) window.clearTimeout(hold.timerId);
    if (hold.frameId !== null && typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(hold.frameId);
    hold.cleanup();
    if (hold.button.hasPointerCapture?.(hold.pointerId)) {
      try { hold.button.releasePointerCapture(hold.pointerId); } catch {}
    }
    onHoldChangeRef.current?.(false);
  }, []);

  const actionRef = useRef({
    readStart,
    readValue: () => value,
    perform,
  });
  actionRef.current = {
    readStart,
    readValue: () => value,
    perform,
  };

  useEffect(() => () => {
    stop();
  }, [stop]);

  useLayoutEffect(() => {
    if (disabled || !enabled) stop();
  }, [disabled, enabled, stop]);

  useLayoutEffect(() => {
    if (holdRef.current && holdRef.current.targetId !== targetId) stop();
  }, [targetId, stop]);

  useLayoutEffect(() => {
    const hold = holdRef.current;
    if (!hold || Object.is(hold.prevPropValue, value)) return;
    const prev = hold.prevPropValue;
    hold.prevPropValue = value;
    // External undo or jump away from what the hold sent: stop immediately so the next repeat never overwrites it.
    if (!wrapAround && (value - prev) * hold.direction < -1e-5) {
      stop();
    }
  }, [value, wrapAround, stop]);

  const startHold = (direction: 1 | -1, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (stoppedBySecondTouchEvents.has(event.nativeEvent)) return;
    if (holdRef.current || activeStepHoldStop) return;
    event.preventDefault();
    event.stopPropagation();
    const button = event.currentTarget;
    // Commit any other row's focused field first; leave this row's own field focused if it is.
    leaveFieldForDrag(button.closest(containerSelector));
    if (!button.isConnected || inputRef?.current?.disabled) return;
    const start = actionRef.current.readStart();
    if (!start.ok || (direction < 0 ? !start.canDecrease : !start.canIncrease)) return;
    const modifiers: StepModifiers = { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey };
    const holdTargetId = targetId;
    const initialPropValue = actionRef.current.readValue();
    onHoldChangeRef.current?.(true);
    const first = actionRef.current.perform(direction, modifiers, start.value, holdTargetId);
    if (!first || first.atLimit) {
      onHoldChangeRef.current?.(false);
      return;
    }
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const isTouch = event.pointerType === "touch";
    const hadPrimaryButton = !isTouch && (event.buttons & 1) !== 0;
    if (!isTouch) capturePointer(button, pointerId);
    const onPointerDown = (down: PointerEvent) => {
      if (isTouch && down.pointerType === "touch" && down.pointerId !== pointerId) {
        stoppedBySecondTouchEvents.add(down);
        stop();
      }
    };
    const onPointerEnd = (released: PointerEvent) => {
      if (released.pointerId === pointerId) stop();
    };
    const onPointerMove = (moved: PointerEvent) => {
      if (moved.pointerId !== pointerId) return;
      if (isTouch) {
        if (Math.hypot(moved.clientX - startX, moved.clientY - startY) > 10) stop();
      } else if (hadPrimaryButton && (moved.buttons & 1) === 0) {
        stop();
      }
    };
    const onScroll = (scrollEvent: Event) => {
      const scrollTarget = scrollEvent.target;
      if (scrollTarget === document || (scrollTarget instanceof Node && scrollTarget.contains(button))) stop();
    };
    const onKeyDown = (keyEvent: KeyboardEvent) => {
      const key = keyEvent.key.toLowerCase();
      if (keyEvent.key === "Escape") {
        // Escape during a hold only cancels the hold and must not close the tool window or clear selection.
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        markEscapeHandled(keyEvent);
        stop();
      } else if ((keyEvent.ctrlKey || keyEvent.metaKey) && (key === "z" || key === "y")) {
        stop();
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    // Another width is a turned device; the on-screen keyboard closing changes the height alone and ends nothing.
    const startWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== startWidth) stop();
    };
    const cleanup = () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointerup", onPointerEnd, true);
      window.removeEventListener("pointercancel", onPointerEnd, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", stop);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", stop);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointerup", onPointerEnd, true);
    window.addEventListener("pointercancel", onPointerEnd, true);
    window.addEventListener("pointermove", onPointerMove, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", stop);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", stop);
    document.addEventListener("visibilitychange", onVisibility);
    activeStepHoldStop = stop;
    holdRef.current = {
      pointerId,
      button,
      targetId: holdTargetId,
      direction,
      modifiers,
      value: first.nextDisplay,
      prevPropValue: initialPropValue,
      expectedModel: first.nextModel,
      steps: 0,
      startX,
      startY,
      timerId: null,
      frameId: null,
      cleanup,
    };
    const scheduleNext = (delay: number) => {
      const current = holdRef.current;
      if (!current) return;
      current.timerId = window.setTimeout(() => {
        const active = holdRef.current;
        if (!active) return;
        active.timerId = null;
        const tick = () => {
          const h = holdRef.current;
          if (!h) return;
          h.frameId = null;
          if (!h.button.isConnected || h.button.disabled || h.button.matches?.(":disabled")) {
            stop();
            return;
          }
          const result = actionRef.current.perform(h.direction, h.modifiers, h.value, h.targetId);
          if (!result) {
            stop();
            return;
          }
          h.value = result.nextDisplay;
          h.expectedModel = result.nextModel;
          h.steps += 1;
          if (result.atLimit) {
            stop();
            return;
          }
          scheduleNext(h.steps >= STEP_REPEAT_FAST_AFTER ? STEP_REPEAT_FAST_INTERVAL_MS : STEP_REPEAT_INTERVAL_MS);
        };
        if (typeof window.requestAnimationFrame === "function") {
          active.frameId = window.requestAnimationFrame(tick);
        } else {
          tick();
        }
      }, delay);
    };
    scheduleNext(STEP_REPEAT_DELAY_MS);
  };

  const handleClick = (direction: 1 | -1, event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    // Pointer presses already stepped in pointerdown (their browser click has detail >= 1); only detail === 0
    // (assistive technology, keyboard activation, or programmatic button.click()) steps here.
    if (event.detail !== 0) return;
    if (holdRef.current || activeStepHoldStop) return;
    const button = event.currentTarget;
    leaveFieldForDrag(button.closest(containerSelector));
    if (!button.isConnected || inputRef?.current?.disabled) return;
    const start = actionRef.current.readStart();
    if (!start.ok || (direction < 0 ? !start.canDecrease : !start.canIncrease)) return;
    const modifiers: StepModifiers = { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey };
    onHoldChangeRef.current?.(true);
    actionRef.current.perform(direction, modifiers, start.value);
    onHoldChangeRef.current?.(false);
  };

  const buttonHandlers = (direction: 1 | -1): StepButtonHandlers => ({
    onPointerDown: (event) => startHold(direction, event),
    onPointerMove: (event) => {
      const hold = holdRef.current;
      if (!hold || hold.pointerId !== event.pointerId || event.pointerType !== "touch") return;
      if (Math.hypot(event.clientX - hold.startX, event.clientY - hold.startY) > 10) stop();
    },
    onPointerUp: (event) => {
      if (holdRef.current?.pointerId === event.pointerId) stop();
    },
    onPointerCancel: (event) => {
      if (holdRef.current?.pointerId === event.pointerId) stop();
    },
    onLostPointerCapture: (event) => {
      if (holdRef.current?.pointerId === event.pointerId) stop();
    },
    onMouseDown: (event) => event.preventDefault(),
    onClick: (event) => handleClick(direction, event),
    onContextMenu: (event) => event.preventDefault(),
  });

  return { buttonHandlers, stop };
}
