import { useEffect, useRef, type RefObject } from "react";
import { selectWholeValue } from "@/lib/numberField";
import { arrowShiftStep, wheelTurn } from "@/lib/wheelValueStep";

export type WheelFieldTurn = {
  /** +1 for a turn that raises the value (wheel away from the user), -1 for one that lowers it. */
  direction: 1 | -1;
  keys: { shift: boolean; ctrl: boolean; alt: boolean };
  /** With an arrow key: what Shift adds to a length, in a unit of so many millimetres; undefined for ten steps, as for the wheel. */
  shiftStep?: (millimetersPerUnit: number) => number | undefined;
};

/**
 * The mouse wheel in a number field that has been clicked (#226, #536): the same for every field, so the panels
 * of the tools (chamfer, hollow, split, section view ...) turn the wheel like the properties of a shape do.
 * Only a field that has the keyboard focus *and* is being edited reacts, so a panel still scrolls under a pointer
 * that merely passes over one. The listener is a native one: React's wheel listeners are passive and could not stop
 * the scroll. `onTurn` returns the shown text of the new value; the whole value is selected again afterwards so
 * that typing replaces it, as after the click. With `arrows` Up and Down do the same, as in the properties.
 */
export function useWheelField(
  inputRef: RefObject<HTMLInputElement | null>,
  enabled: boolean,
  onTurn: (turn: WheelFieldTurn) => void,
  arrows = false,
): void {
  const latest = useRef({ enabled, onTurn });
  latest.current = { enabled, onTurn };
  useEffect(() => {
    // On the document, so that a field which is only drawn later (a popover) is found as well.
    const onWheel = (event: WheelEvent) => {
      const input = inputRef.current;
      const turn = wheelTurn(event);
      if (!input || event.target !== input || !latest.current.enabled || document.activeElement !== input || turn === 0) return;
      event.preventDefault();
      latest.current.onTurn({
        direction: turn < 0 ? 1 : -1,
        keys: { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey },
      });
      selectAfterRender(input);
    };
    // After the render that writes the new text into the field.
    const selectAfterRender = (input: HTMLInputElement) => window.requestAnimationFrame(() => {
      if (document.activeElement === input) selectWholeValue(input);
    });
    const onKeyDown = (event: KeyboardEvent) => {
      const input = inputRef.current;
      if ((event.key !== "ArrowUp" && event.key !== "ArrowDown") || event.metaKey || event.isComposing || event.keyCode === 229) return;
      if (!input || event.target !== input || !latest.current.enabled || document.activeElement !== input) return;
      event.preventDefault();
      latest.current.onTurn({
        direction: event.key === "ArrowUp" ? 1 : -1,
        keys: { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey },
        shiftStep: arrowShiftStep,
      });
      selectAfterRender(input);
    };
    document.addEventListener("wheel", onWheel, { passive: false });
    // Before the window around the field, which steps the fields that have no steps of their own.
    if (arrows) document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("wheel", onWheel);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [arrows, inputRef]);
}
