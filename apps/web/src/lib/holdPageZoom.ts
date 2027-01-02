import { wheelableField } from "@/lib/wheelAnyField";

/**
 * Ctrl or Cmd and the wheel (including a trackpad pinch, which arrives as a wheel event with ctrlKey) zoom the whole
 * page in a browser, ribbon and panels with it. While the editor is open, that browser zoom is refused everywhere —
 * over the working area, the ribbon, the panels and any window or dialog mounted as a portal on document.body
 * (Discussion #2837, BantamMaker).
 *
 * Everything that reads Ctrl+wheel itself keeps working:
 * - focused number fields (wheelAnyField, useWheelField, ShapeInspector) step in tenths: capture leaves them alone so
 *   wheelAnyField still sees !event.defaultPrevented, and the bubble listener catches any focused number field that did
 *   not handle the turn itself (e.g. data-wheel-step="off", non-numeric text, or a zero-turn pinch).
 * - 3D view, sketch, previews and brush resize do not check event.defaultPrevented, so preventing browser zoom in
 *   capture leaves them untouched.
 * - Normal scrolling without Ctrl/Cmd and keyboard zoom (Ctrl +, Ctrl -, Ctrl 0) are untouched.
 */
const SAFARI_GESTURES = ["gesturestart", "gesturechange", "gestureend"] as const;

export function holdPageZoom(win: Window = window): () => void {
  const onWheelCapture = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    if (wheelableField(event.target)) return;
    event.preventDefault();
  };
  const onWheelBubble = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    if (!event.defaultPrevented) event.preventDefault();
  };
  // Safari on macOS/iPadOS emits gesture* events instead of ctrl+wheel for trackpad/touch pinch.
  const onGesture = (event: Event) => {
    if (event.cancelable) event.preventDefault();
  };
  // On the window and in the capture phase: a handler in between may stop propagation before the event bubbles back.
  win.addEventListener("wheel", onWheelCapture, { capture: true, passive: false });
  // Bubble fallback for focused number fields that did not step on their own.
  win.addEventListener("wheel", onWheelBubble, { passive: false });
  for (const name of SAFARI_GESTURES) win.addEventListener(name, onGesture, { capture: true, passive: false });
  return () => {
    win.removeEventListener("wheel", onWheelCapture, { capture: true });
    win.removeEventListener("wheel", onWheelBubble);
    for (const name of SAFARI_GESTURES) win.removeEventListener(name, onGesture, { capture: true });
  };
}
