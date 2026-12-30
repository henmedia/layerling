import * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { markSyntheticCameraDragRelease } from "@/lib/rightClick";
import type { MouseScheme } from "@/types/layerling";

/**
 * Whether this is a Mac (or an iPad with a trackpad, which reports itself as one). There a click with
 * Control held is the system's right click, so Control and drag is a right-button drag.
 */
export function isMacPointer() {
  return typeof navigator !== "undefined" && /Macintosh|Mac OS X/.test(navigator.userAgent);
}

/**
 * What the left button does in OrbitControls for a press with Ctrl or Cmd held. OrbitControls swaps rotate
 * and pan by itself while Ctrl, Cmd or Shift is down, so asking for ROTATE here is what makes it pan, and
 * asking for PAN makes it turn.
 *
 * - Ctrl or Cmd and drag moves the view (#654): a MacBook without a middle button had no other way to.
 * - On a Mac, Control alone turns it instead (#860): Control-click is the Mac's right click, and a right
 *   drag turns the view. Mac people turned the view that way until 1.95.0, and Cmd still moves it there.
 *
 * Any other left press belongs to the editor (null).
 */
/**
 * What the middle and right buttons do in the 3D view (#1013): in layerling's own scheme the right one turns the view
 * and the middle one shifts it; in the slicer scheme (Bambu Studio, OrcaSlicer) both shift it, and a left drag on empty
 * space turns it instead (handed over by the view, see `slicerLeftTurn`).
 *
 * The CAD programs steer with the middle button and keys (#469), read from the press. OrbitControls swaps turning and
 * shifting by itself while Ctrl, Cmd or Shift is down, so only the zoom needs its own case:
 * - Fusion: the middle button shifts, with Shift it turns, with Ctrl and Shift it zooms.
 * - SolidWorks: the middle button turns, with Ctrl it shifts, with Shift it zooms.
 * The right button turns the view in both, as in layerling's own scheme: that is free there, and a trackpad needs it.
 */
export function cameraButtonsFor(scheme: MouseScheme | undefined, keys?: Pick<PointerEvent, "shiftKey" | "ctrlKey" | "metaKey">): { MIDDLE: THREE.MOUSE; RIGHT: THREE.MOUSE } {
  const ctrl = Boolean(keys?.ctrlKey || keys?.metaKey);
  const shift = Boolean(keys?.shiftKey);
  if (scheme === "fusion") return { MIDDLE: shift && ctrl ? THREE.MOUSE.DOLLY : THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  if (scheme === "solidworks") return { MIDDLE: shift && !ctrl ? THREE.MOUSE.DOLLY : THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.ROTATE };
  return scheme === "slicer" ? { MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN } : { MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
}

/**
 * Whether a press on empty space turns the view instead of drawing a selection box: in the slicer scheme a plain left
 * drag of a mouse or a pen does (#1013); Shift keeps the box, as in Bambu Studio, and Alt (a box that takes what it
 * touches) too. A finger has its own way.
 */
export function slicerLeftTurn(scheme: MouseScheme | undefined, event: Pick<PointerEvent, "button" | "pointerType" | "shiftKey" | "altKey" | "ctrlKey" | "metaKey">) {
  return scheme === "slicer" && event.pointerType !== "touch" && event.button === 0 && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
}

export function leftButtonCameraAction(event: Pick<PointerEvent, "button" | "ctrlKey" | "metaKey">, mac = isMacPointer()): THREE.MOUSE | null {
  if (event.button !== 0 || !(event.ctrlKey || event.metaKey)) return null;
  return mac && event.ctrlKey && !event.metaKey ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
}

/** A drag this many pixels long zooms as far as one notch of the wheel. */
const DRAG_ZOOM_NOTCH_PX = 20;

type OrbitDolly = {
  zoomSpeed: number;
  _dollyStart: THREE.Vector2;
  _updateZoomParameters: (x: number, y: number) => void;
  _dollyIn: (scale: number) => void;
  _dollyOut: (scale: number) => void;
  _handleMouseDownDolly: (event: MouseEvent) => void;
  _handleMouseMoveDolly: (event: MouseEvent) => void;
};

/**
 * Makes the zoom by dragging (#469) usable: up comes closer, towards what lay under the pointer at the press. three.js
 * takes the pointer's x for its y there, so it zoomed towards a place far off, and needs a drag of 100 px for a notch.
 */
export function installDragZoom(controls: OrbitControls) {
  const orbit = controls as unknown as OrbitDolly;
  const pressed = new THREE.Vector2();
  orbit._handleMouseDownDolly = (event) => {
    pressed.set(event.clientX, event.clientY);
    orbit._dollyStart.set(event.clientX, event.clientY);
  };
  orbit._handleMouseMoveDolly = (event) => {
    const down = event.clientY - orbit._dollyStart.y;
    if (down === 0) return;
    // Each update() forgets the place to zoom to (Antigravity), so every step names it again.
    orbit._updateZoomParameters(pressed.x, pressed.y);
    const scale = Math.pow(0.95, orbit.zoomSpeed * (Math.abs(down) / DRAG_ZOOM_NOTCH_PX));
    if (down > 0) orbit._dollyOut(scale);
    else orbit._dollyIn(scale);
    orbit._dollyStart.set(event.clientX, event.clientY);
    controls.update();
  };
}

/** Bit in `PointerEvent.buttons` corresponding to `PointerEvent.button`. */
export function pointerButtonBit(button: number): number {
  return button === 1 ? 4 : button === 2 ? 2 : button === 3 ? 8 : button === 4 ? 16 : 1;
}

/**
 * Returns the `buttons` bit to watch during a drag, or `0` if the pointerdown
 * did not report that button in `buttons` (e.g. a Mac trackpad tap-and-drag or
 * three-finger drag, Discussion #2838) so a later `buttons === 0` move never
 * aborts the drag.
 */
export function dragButtonBit(down: { button?: number; buttons?: number }): number {
  const bit = pointerButtonBit(down.button ?? 0);
  return ((down.buttons ?? 0) & bit) !== 0 ? bit : 0;
}

/**
 * True when a mouse or pen event reports that the drag's button is no longer
 * held, provided the pointerdown that began the drag actually reported that
 * button in `buttons` (`expectedBit !== 0`). On devices that report `buttons === 0`
 * at start (Mac trackpad, #2838), returns `false` so pointerup / pointercancel /
 * blur / pagehide / Escape end the drag instead.
 */
export function dragButtonReleased(
  event: { pointerType?: string; buttons?: number },
  expectedBit: number,
): boolean {
  if (expectedBit === 0) return false;
  if (event.pointerType !== "mouse" && event.pointerType !== "pen") return false;
  return ((event.buttons ?? 0) & expectedBit) === 0;
}

type OrbitPointerInternals = {
  _pointers?: number[];
  _pointerPositions?: Record<number, THREE.Vector2>;
  _onPointerDown?: (event: PointerEvent) => void;
  _onPointerUp?: (event: PointerEvent) => void;
  _onPointerMove?: (event: PointerEvent) => void;
  state?: number;
  dispatchEvent?: (event: { type: "end" }) => void;
};

/**
 * Ends stuck OrbitControls drags when a pointerup never arrives (button released outside the window,
 * window blur, pagehide, or lostpointercapture with the button no longer held), and keeps touch and
 * mouse/pen pointers from mixing inside OrbitControls._pointers (which otherwise crashes in
 * OrbitControls.onPointerUp when a remaining mouse/pen pointer has no _pointerPositions entry).
 */
export function guardOrbitCameraDrags(
  controls: Pick<OrbitControls, "mouseButtons">,
  domElement: HTMLElement,
  options?: { onReset?: (event?: PointerEvent) => void },
) {
  const orbit = controls as unknown as OrbitPointerInternals;
  /** Lets go of fingers whose end never came. By hand: the control's own way asks for the capture of a pointer that is gone, and throws. */
  const dropTouches = () => {
    const pointers = orbit._pointers;
    const positions = orbit._pointerPositions;
    if (!Array.isArray(pointers) || !positions) return;
    const touches = pointers.filter((id) => positions[id] !== undefined);
    if (!touches.length) return;
    touches.forEach((id) => {
      pointers.splice(pointers.indexOf(id), 1);
      delete positions[id];
    });
    if (pointers.length) return;
    if (orbit._onPointerMove) domElement.ownerDocument.removeEventListener("pointermove", orbit._onPointerMove);
    if (orbit._onPointerUp) domElement.ownerDocument.removeEventListener("pointerup", orbit._onPointerUp);
    orbit.state = -1;
    orbit.dispatchEvent?.({ type: "end" });
  };
  const rawPointerDown = typeof orbit._onPointerDown === "function" ? orbit._onPointerDown : null;
  const rawPointerUp = typeof orbit._onPointerUp === "function" ? orbit._onPointerUp : null;
  if (rawPointerDown && rawPointerUp && Array.isArray(orbit._pointers) && orbit._pointerPositions) {
    domElement.removeEventListener("pointerdown", rawPointerDown);
    domElement.removeEventListener("pointercancel", rawPointerUp);
    const guardedDown = (event: PointerEvent) => {
      const pointers = orbit._pointers!;
      const positions = orbit._pointerPositions!;
      // The first finger of a touch: any other still noted has gone without a word.
      if (event.pointerType === "touch" && event.isPrimary) dropTouches();
      if (pointers.length > 0) {
        const activeIsTouch = positions[pointers[0]] !== undefined;
        if (activeIsTouch !== (event.pointerType === "touch")) return;
      }
      rawPointerDown(event);
    };
    const guardedUp = (event: PointerEvent) => {
      const pointers = orbit._pointers!;
      const positions = orbit._pointerPositions!;
      if (!pointers.includes(event.pointerId)) return;
      if (pointers.length === 2) {
        const remaining = pointers.find((id) => id !== event.pointerId);
        if (remaining !== undefined && !positions[remaining]) {
          pointers.splice(pointers.indexOf(remaining), 1);
        }
      }
      rawPointerUp(event);
    };
    orbit._onPointerDown = guardedDown;
    orbit._onPointerUp = guardedUp;
    domElement.addEventListener("pointerdown", guardedDown);
    domElement.addEventListener("pointercancel", guardedUp);
  }
  const cameraPointers = new Map<number, PointerEvent>();
  const endCameraDrag = (pointerId: number) => {
    const started = cameraPointers.get(pointerId);
    cameraPointers.delete(pointerId);
    const PointerEventConstructor = domElement.ownerDocument.defaultView?.PointerEvent;
    if (!started || !PointerEventConstructor) return;
    domElement.dispatchEvent(markSyntheticCameraDragRelease(new PointerEventConstructor("pointerup", {
      bubbles: true,
      cancelable: true,
      pointerId,
      pointerType: started.pointerType,
      isPrimary: started.isPrimary,
      button: started.button,
      buttons: 0,
      clientX: started.clientX,
      clientY: started.clientY,
    })));
  };
  const track = (event: PointerEvent) => {
    if (event.pointerType !== "touch") cameraPointers.set(event.pointerId, event);
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const action = event.button === 0 ? controls.mouseButtons.LEFT : event.button === 1 ? controls.mouseButtons.MIDDLE : event.button === 2 ? controls.mouseButtons.RIGHT : null;
    if (action !== null && action !== undefined) cameraPointers.set(event.pointerId, event);
  };
  const onPointerEnd = (event: PointerEvent) => {
    cameraPointers.delete(event.pointerId);
    options?.onReset?.(event);
  };
  const releaseLostIfButtonUp = (event: PointerEvent) => {
    const started = cameraPointers.get(event.pointerId);
    if (started && dragButtonReleased(event, dragButtonBit(started))) endCameraDrag(event.pointerId);
  };
  const releaseAll = () => {
    [...cameraPointers.keys()].forEach(endCameraDrag);
    dropTouches();
  };
  const ownWindow = domElement.ownerDocument.defaultView;
  domElement.addEventListener("pointerdown", onPointerDown);
  domElement.addEventListener("pointerup", onPointerEnd);
  domElement.addEventListener("pointercancel", onPointerEnd);
  domElement.addEventListener("lostpointercapture", releaseLostIfButtonUp);
  ownWindow?.addEventListener("pointermove", releaseLostIfButtonUp, { capture: true });
  ownWindow?.addEventListener("blur", releaseAll);
  ownWindow?.addEventListener("pagehide", releaseAll);
  return {
    track,
    dispose() {
      cameraPointers.clear();
      if (rawPointerDown && rawPointerUp && orbit._onPointerDown && orbit._onPointerUp) {
        domElement.removeEventListener("pointerdown", orbit._onPointerDown);
        domElement.removeEventListener("pointercancel", orbit._onPointerUp);
        domElement.ownerDocument.removeEventListener("pointerup", orbit._onPointerUp);
        orbit._onPointerDown = rawPointerDown;
        orbit._onPointerUp = rawPointerUp;
        domElement.addEventListener("pointerdown", rawPointerDown);
        domElement.addEventListener("pointercancel", rawPointerUp);
      }
      domElement.removeEventListener("pointerdown", onPointerDown);
      domElement.removeEventListener("pointerup", onPointerEnd);
      domElement.removeEventListener("pointercancel", onPointerEnd);
      domElement.removeEventListener("lostpointercapture", releaseLostIfButtonUp);
      ownWindow?.removeEventListener("pointermove", releaseLostIfButtonUp, { capture: true });
      ownWindow?.removeEventListener("blur", releaseAll);
      ownWindow?.removeEventListener("pagehide", releaseAll);
    },
  };
}
