import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Lock, RotateCcw, RotateCw } from "lucide-react";
import { shownNumber, t } from "@/lib/i18n";
import * as THREE from "three";
import {
  measureKeyForHandle,
  rotationNeedleAngle,
  rotationTicksReachable,
  rotationTickTargetPath,
  clockwiseTurnSign,
  rotationTickTurn,
  ROTATION_WHEEL_SHIFT_SNAP_DEGREES,
  ROTATION_WHEEL_SNAP_DEGREES,
  sizeNumberClearOfArrows,
  type TransformOverlayProps,
  type TransformOverlayState,
} from "@/components/workplane/transformOverlayTypes";

export {
  continuousSnappedWheelRotation,
  dimensionMarkNeedsScreenLayout,
  dimensionMarkScreenPush,
  getElevationMeasureKey,
  isPointInsideTransformBounds,
  measureKeyForHandle,
  normalizedRotationPlaneBasis,
  rotateHandleArrow,
  rotationNeedleAngle,
  rotationPlaneDirectionSign,
  screenSpaceDimensionMark,
  transformBoundsIntersectClipVolume,
  transformOverlayScreenPoint,
  snappedRotationDelta,
  snappedWheelRotation,
  DIMENSION_LABEL_MAX_SCREEN_OFFSET,
  DIMENSION_LABEL_MIN_SCREEN_OFFSET,
  ROTATION_WHEEL_SHIFT_SNAP_DEGREES,
  ROTATION_WHEEL_SNAP_DEGREES,
  type DimensionMark,
  type EditingCorner,
  type EditingDimension,
  type EditingRotation,
  type PinnedRotationWheelView,
  type RotationAxis,
  type RotationPlaneBasis,
  type RotationPlaneView,
  type RotationReadout,
  type RotationWheelView,
  type TransformHandleKind,
  type TransformOverlayState,
} from "@/components/workplane/transformOverlayTypes";
import { sizeDimensionAxis } from "@/lib/dimensionAxisColors";
import { PositionAxisLetter } from "@/components/workplane/PositionAxisLetter";
import { pinShiftPx, type PinnedSizeAxis } from "@/lib/pinnedSizes";
import { selectWholeValue } from "@/lib/numberField";
import { keepTypingOnPress } from "@/lib/blurActiveTextField";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { dragButtonBit, dragButtonReleased } from "@/lib/cameraMouseButtons";
import { editorKeysHeld, editorWindowHome, isTypingTarget } from "@/lib/editorKeyTargets";
import { focusLinkedField, isHandleClick, linkedFieldsForHandle, linkedFieldsForMeasure, linkedFieldsForRotateHandle, setLinkedFields, type LinkedFieldId } from "@/lib/linkedInspectorFields";
import { turnReadout } from "@/lib/geometryRotation";
import { angleBadgePoint, letterSizeTagPoint, ROTATE_ARROW_REACH } from "@/lib/rotateArrowSpacing";
import { LETTER_SIZE_TAG_HALF_HEIGHT, LetterSizeTag, letterSizeTagHalfWidth } from "@/components/workplane/LetterSizeTag";
import { touchModeShowsHandle } from "@/lib/touchHandleMode";
import { useTouchSecondTap } from "@/lib/touchSecondTap";
import { freeWorkAreas, pointInFreeArea, visibleWorkArea, type VisibleWorkArea } from "@/lib/visibleWorkArea";

/**
 * Whether a pointer may move or end a drag: the one that began it, or any while nothing is dragged. A second finger or
 * the pen put down or lifted mid-drag must not take the drag over nor end it (Antigravity, round 28). `held` says
 * whether a pointer is still down: a drag whose pointer was lifted where its end never arrived is anyone's to end.
 */
/**
 * Chrome reports a lost pointer capture in the middle of a drag too, when the element holding it is drawn anew; the
 * button is still down then and the drag goes on. Only a capture lost with no button held is the end of a drag whose
 * pointerup never came (#2825: a quick drag in Chrome was taken back as if Esc had been pressed).
 */
export function captureLostMidDrag(event: { type: string; buttons?: number; pointerId?: number; pointerType?: string }) {
  if (event.type !== "lostpointercapture") return false;
  // Bit 0 is the primary button, finger or pen tip: the one that holds a drag. A right button held on its own is not it.
  if (((event.buttons ?? 0) & 1) !== 0) return true;
  // A Mac trackpad (tap and drag, three-finger drag) can report no button on this event while the pointer is still down
  // (#2838): the pointer is held as long as its pointerup has not come. Not a finger: it reports the button while it
  // is down, and a finger whose capture is lost without an end would keep the drag for good.
  return event.pointerType !== "touch" && event.pointerId !== undefined && heldPointerIds.has(event.pointerId);
}

/** The pointers down anywhere on the page now, kept by `useHeldPointers` for `captureLostMidDrag`. */
const heldPointerIds = new Set<number>();
let heldPointerUsers = 0;

export function pointerOwnsDrag(drag: { pointerId: number } | null | undefined, pointerId: number, held: (pointerId: number) => boolean = () => true) {
  return !drag || drag.pointerId === pointerId || !held(drag.pointerId);
}

/** Keeps `held` to the pointers down anywhere on the page now, mouse, pen and finger (for pointerOwnsDrag). */
export function useHeldPointers(held: { current: Set<number> }) {
  useEffect(() => {
    const pointers = held.current;
    // Pointers that named a button when they went down: a Mac trackpad's tap-and-drag names none all along (#2838).
    const namedButton = new Set<number>();
    const touchPointers = new Set<number>();
    const drop = (pointerId: number) => {
      pointers.delete(pointerId);
      heldPointerIds.delete(pointerId);
      namedButton.delete(pointerId);
      touchPointers.delete(pointerId);
    };
    const down = (event: PointerEvent) => {
      // A primary touch pointerdown guarantees no earlier touch pointer is still down: drop any whose pointerup was lost.
      if (event.pointerType === "touch" && event.isPrimary) {
        touchPointers.forEach((id) => {
          pointers.delete(id);
          heldPointerIds.delete(id);
          namedButton.delete(id);
        });
        touchPointers.clear();
      }
      pointers.add(event.pointerId);
      heldPointerIds.add(event.pointerId);
      if (event.buttons) namedButton.add(event.pointerId);
      else namedButton.delete(event.pointerId);
      if (event.pointerType === "touch") touchPointers.add(event.pointerId);
      else touchPointers.delete(event.pointerId);
    };
    const up = (event: PointerEvent) => drop(event.pointerId);
    const clear = () => {
      pointers.clear();
      heldPointerIds.clear();
      namedButton.clear();
      touchPointers.clear();
    };
    // A release outside the window or under a context menu never arrives: a mouse or pen that moves with no button is let go.
    const moved = (event: PointerEvent) => {
      if ((event.pointerType === "mouse" || event.pointerType === "pen") && event.buttons === 0 && namedButton.has(event.pointerId)) {
        drop(event.pointerId);
      }
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    window.addEventListener("pointermove", moved, true);
    window.addEventListener("blur", clear);
    const hide = () => { if (document.visibilityState !== "visible") clear(); };
    heldPointerUsers += 1;
    window.addEventListener("pagehide", clear);
    document.addEventListener("visibilitychange", hide);
    return () => {
      // The last view to go lets every pointer go: a release after that would never reach the set.
      heldPointerUsers -= 1;
      if (heldPointerUsers <= 0) { heldPointerUsers = 0; heldPointerIds.clear(); }
      pointers.clear();
      namedButton.clear();
      touchPointers.clear();
      window.removeEventListener("pagehide", clear);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      window.removeEventListener("pointermove", moved, true);
      window.removeEventListener("blur", clear);
    };
  }, [held]);
}

/** Below this many screen pixels across, the handles of a touch screen lose their wide catch zone (#574). */
const SMALL_BODY_SCREEN_PX = 80;

/** A figure's screen coordinates, pulled in so the whole box of it stays inside the visible area. */
function overlayCoords(area: VisibleWorkArea, x: number, y: number, label = "", arrows: ReadonlyArray<{ x: number; y: number }> = []) {
  const halfWidth = 40;
  const halfHeight = 16;
  const range = { left: area.left + halfWidth, right: area.right - halfWidth, top: area.top + halfHeight, bottom: area.bottom - halfHeight };
  return sizeNumberClearOfArrows({ x, y }, range, pinShiftPx(label), arrows);
}

/** A figure's place, pulled in so the whole box of it stays inside the visible area. */
function overlayPoint(area: VisibleWorkArea, x: number, y: number, label = "", arrows: ReadonlyArray<{ x: number; y: number }> = []): CSSProperties {
  const at = overlayCoords(area, x, y, label, arrows);
  return { "--overlay-x": `${at.x}px`, "--overlay-y": `${at.y}px` } as CSSProperties;
}

/** What the box of a size mark reads, for its width: the height above the plate carries its axis in front (Discussion #3042). */
function drawnLabel(axis: string | undefined, label: string) {
  return axis === "elevation" ? `Z ${label}` : label;
}

/** The arrow of the X, Y and lift handles, drawn pointing right; the handle turns it. */
function MoveArrowIcon() {
  return (
    <svg className="slide-handle-icon" viewBox="-16 -8 32 16" aria-hidden="true" focusable="false">
      {/* A light rim under the arrow: the red one has to show on a red body too. */}
      <path className="slide-arrow-rim" d="M-14 0 H4 M2 -5.5 L14 0 L2 5.5 Z" />
      <path className="slide-arrow-shaft" d="M-14 0 H4" />
      <path className="slide-arrow-head" d="M2 -5.5 L14 0 L2 5.5 Z" />
    </svg>
  );
}

export function TransformOverlay({
  box,
  measureKey,
  editingDimension,
  editingCorner,
  editingRotation,
  rotationReadout,
  angleBadge = null,
  letterSize = null,
  locked = false,
  sizeLocked = false,
  showSlideArrows = true,
  handleMode = "all",
  showRotationWheel,
  hideSelectionChrome,
  hideDimensionMarks,
  rotationWheelAxis,
  pinnedRotationWheelView,
  onBeginCameraDrag,
  onCameraWheel,
  onBeginPivotDrag,
  onBeginTransform,
  onMoveTransform,
  onFinishTransform,
  onHoverMeasure,
  onPinMeasure,
  onBeginDimensionEdit,
  pinnedAxes,
  onTogglePin,
  onBeginLiftEdit,
  onBeginCornerEdit,
  onEditingCornerChange,
  onCommitCornerEdit,
  onCancelCornerEdit,
  onEditingDimensionChange,
  onCommitDimensionEdit,
  onTabDimensionEdit,
  onCancelDimensionEdit,
  onBeginRotationEdit,
  onEditingRotationChange,
  onCommitRotationEdit,
  onCancelRotationEdit,
  onTurnToTick,
  onPickTurnDirection,
}: TransformOverlayProps) {
  // With no handle hovered or pinned, the selection shows the marks listed
  // in alwaysVisibleDimensionKeys. That list is filled when "Dimensions always
  // visible" is on, so the marks appear as soon as the shape is selected.
  const rootRef = useRef<HTMLDivElement>(null);
  // Where the view begins on the page, while the angle field stands over everything: on a phone an open panel leaves no free place for it.
  const [fieldOverAll, setFieldOverAll] = useState<{ left: number; top: number } | null>(null);
  const fieldIsOverAll = Boolean(fieldOverAll && editingRotation);
  useEffect(() => {
    if (!fieldIsOverAll) return;
    const sync = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      setFieldOverAll((current) => (current && (current.left !== rect.left || current.top !== rect.top) ? { left: rect.left, top: rect.top } : current));
    };
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", sync, true);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync, true);
    };
  }, [fieldIsOverAll]);
  const { armed, accept } = useTouchSecondTap();
  const keepVisible = visibleWorkArea(rootRef.current, box.width, box.height);
  // Close up, away from their usual place, the lift, X and Y arrows come to the edge the size numbers are held at.
  const shift = box.arrowPlace?.shift;
  const movedArrows = shift && Math.hypot(shift.x, shift.y, shift.z) > 1e-6 ? [...box.handles.filter((handle) => handle.kind === "lift"), ...box.slideHandles] : [];
  // The field a size number opens stands where the number did; the one the lift arrow opens stays at the arrow.
  const fieldPoint = (field: { axis: string; x: number; y: number; label?: string }) => overlayPoint(keepVisible, field.x, field.y, field.label === undefined ? undefined : drawnLabel(field.axis, field.label), field.label === undefined ? [] : movedArrows);
  const marks = measureKey
    ? (box.dimensions[measureKey] ?? [])
    : [...new Set([...box.alwaysVisibleDimensionKeys, ...box.pinnedDimensionKeys])].flatMap((key) => (box.dimensions[key] ?? []).filter((mark) => !mark.labelOnly));
  const sizeMarks = (hideDimensionMarks ? [] : marks).filter((mark) => mark.key !== editingDimension?.key && !editingCorner?.entries.some((entry) => entry.key === mark.key));
  // The bore of a round tube or ring stands with the other sizes, and stays when it is pinned (Discussion #2458).
  const boreShown = Boolean(box.boreMark && !hideDimensionMarks && ((pinnedAxes?.includes("inner") && !measureKey) || sizeMarks.some((mark) => mark.axis === "width" || mark.axis === "depth")));
  const visibleMarks = boreShown && box.boreMark ? [...sizeMarks, box.boreMark] : sizeMarks;
  const handleMeasureKey = (handle: TransformOverlayState["handles"][number]) => measureKeyForHandle(handle.kind, handle.key, box);
  // The field on the right that belongs to the number being typed beside the body (Discussion #2219).
  const editedFields = editingDimension
    ? linkedFieldsForMeasure(editingDimension.axis, box.sizeFields)
    : editingCorner
      ? [...new Set(editingCorner.entries.flatMap((entry) => linkedFieldsForMeasure(entry.axis, box.sizeFields)))]
      : editingRotation
        ? linkedFieldsForRotateHandle(editingRotation.handleKey)
        : [];
  const editedFieldsKey = editedFields.join(" ");
  useEffect(() => {
    // The number that was hovered goes away when it opens, without telling the pointer it left.
    if (editedFieldsKey) setLinkedFields("hover", []);
    setLinkedFields("edit", editedFieldsKey ? (editedFieldsKey.split(" ") as typeof editedFields) : [], true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editedFieldsKey]);
  // Nothing stays framed once the handles are gone.
  useEffect(() => () => {
    setLinkedFields("hover", []);
    setLinkedFields("drag", []);
    setLinkedFields("edit", []);
  }, []);
  // A press on a handle whose click opens nothing beside the body (an edge, the top, an X or Y arrow): let go where it
  // was taken, it puts the cursor into the matching field on the right (Discussion #2231).
  const handlePressRef = useRef<{ x: number; y: number; time: number; fields: LinkedFieldId[] } | null>(null);
  const rememberHandlePress = (event: { clientX: number; clientY: number; timeStamp: number }, fields: LinkedFieldId[]) => {
    handlePressRef.current = fields.length ? { x: event.clientX, y: event.clientY, time: event.timeStamp, fields } : null;
  };
  // The pointer dragging a handle: another finger or the pen on a handle moves and ends nothing meanwhile. It is let go
  // wherever that pointer is lifted, so a handle drawn anew under it mid-drag does not keep it.
  const dragPointerRef = useRef<{ pointerId: number; buttonBit: number } | null>(null);
  // A drag taken back with the button still down (Escape, the window left): letting go of the button then is a click for
  // the browser, and must not open the number field of the handle. Until the next press, or Enter or Space on a handle.
  const pressTakenBackRef = useRef(false);
  useEffect(() => {
    const ended = (event: PointerEvent) => {
      if (event.pointerId !== dragPointerRef.current?.pointerId) return;
      dragPointerRef.current = null;
      // A drag that lost its handle mid-way ends here, with no handle left to say so: the framed field goes too.
      setLinkedFields("drag", []);
      setLinkedFields("hover", []);
    };
    const clear = () => {
      if (dragPointerRef.current !== null) {
        setLinkedFields("drag", []);
        setLinkedFields("hover", []);
        pressTakenBackRef.current = true;
        handlePressRef.current = null;
      }
      dragPointerRef.current = null;
    };
    const onPress = (event: PointerEvent) => {
      if (event.button === 0 && event.isPrimary !== false) pressTakenBackRef.current = false;
    };
    const onMove = (event: PointerEvent) => {
      const active = dragPointerRef.current;
      if (!active || event.pointerId !== active.pointerId) return;
      // After captureLostMidDrag (#2825), if the button was released outside the window, a mouse/pen move with the button up ends the overlay's pointer lock too (unless pointerdown reported buttons 0, #2838).
      if (dragButtonReleased(event, active.buttonBit)) clear();
    };
    const onVisibility = () => {
      if (document.visibilityState !== "visible") clear();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Enter" || event.key === " ") pressTakenBackRef.current = false;
      if (event.key !== "Escape" || dragPointerRef.current === null) return;
      // Only an Escape the view takes to cancel the drag lets the lock go: behind a dialog, on the start page, in help
      // mode (whose Escape leaves the mode, InteractiveHelp) or in a typed field the drag goes on, and so must the lock
      // (the view's own guards, WorkplaneViewport handleKeyDown).
      if (editorKeysHeld() || document.body.classList.contains("help-mode")) return;
      const target = event.target;
      if (!(target instanceof HTMLInputElement && target.type === "range") && isTypingTarget(target)) return;
      clear();
    };
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("pointerup", ended, true);
    window.addEventListener("pointercancel", ended, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("blur", clear);
    window.addEventListener("pagehide", clear);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("pointerup", ended, true);
      window.removeEventListener("pointercancel", ended, true);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("blur", clear);
      window.removeEventListener("pagehide", clear);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);
  const foreignPointer = (event: { pointerId: number }) => !pointerOwnsDrag(
    dragPointerRef.current,
    event.pointerId,
    heldPointerUsers > 0 ? (id) => heldPointerIds.has(id) : undefined,
  );
  const beginTransform = (...[kind, key, event]: Parameters<typeof onBeginTransform>) => {
    try {
      onBeginTransform(kind, key, event);
    } catch (error) {
      // No drag begins where the kernel breaks on the middle to turn about: let go beside the handle, nothing would take the frame off its field.
      setLinkedFields("drag", []);
      throw error;
    }
    // The viewport takes the press (and prevents its default) only when a drag begins.
    if (event.defaultPrevented) dragPointerRef.current = { pointerId: event.pointerId, buttonBit: dragButtonBit(event) };
  };
  const moveTransform = (event: { pointerId: number; clientX: number; clientY: number; shiftKey: boolean; altKey: boolean }) => {
    if (!foreignPointer(event)) onMoveTransform(event.clientX, event.clientY, event.shiftKey, event.altKey);
  };
  const finishTransform = (event: Parameters<typeof onFinishTransform>[0]) => {
    if (foreignPointer(event)) return;
    // The drag goes on: the view is told, to take the pointer over (#2825). Nothing of the drag is let go here.
    if (captureLostMidDrag(event)) {
      onFinishTransform(event);
      return;
    }
    if (event.type === "lostpointercapture") {
      if (dragPointerRef.current !== null) pressTakenBackRef.current = true;
      dragPointerRef.current = null;
    }
    // A handle can be drawn anew under the pointer while it is dragged, so its hover is let go too.
    setLinkedFields("hover", []);
    setLinkedFields("drag", []);
    const press = handlePressRef.current;
    handlePressRef.current = null;
    onFinishTransform(event);
    if (press && event.type === "pointerup" && isHandleClick(press, { x: event.clientX, y: event.clientY, time: event.timeStamp })) {
      // After the click that follows, so nothing gives the focus back to the button or the view.
      window.setTimeout(() => focusLinkedField(press.fields), 0);
    }
  };
  // While the angle field is open the wheel's ticks can be clicked (Discussion #3070); Shift shows the finer ones, as at a drag.
  const pinnedWheel = pinnedRotationWheelView?.axis === rotationWheelAxis ? pinnedRotationWheelView : null;
  const plane = pinnedWheel?.plane ?? box.rotationPlanes[rotationWheelAxis];
  const ticksClickable = Boolean(editingRotation && !rotationReadout && !locked && onTurnToTick && plane && rotationTicksReachable(plane));
  const [fineTicks, setFineTicks] = useState(false);
  const [hoveredTick, setHoveredTick] = useState<number | null>(null);
  const rotationInputRef = useRef<HTMLInputElement>(null);
  const rotationInputId = useId();
  // A tick pressed and not clicked yet: until then Shift changes no ticks under the pointer, and the field, which a finger
  // may take the cursor from before the click, applies nothing.
  const tickPressRef = useRef<{ target: Element; pointerId: number; timer?: number } | null>(null);
  const shiftHeldRef = useRef(false);
  const commitRotationRef = useRef(onCommitRotationEdit);
  useEffect(() => { commitRotationRef.current = onCommitRotationEdit; });
  const showShift = (held: boolean) => {
    shiftHeldRef.current = held;
    if (!tickPressRef.current) setFineTicks(held);
  };
  const endTickPress = () => {
    window.clearTimeout(tickPressRef.current?.timer);
    tickPressRef.current = null;
  };
  useEffect(() => {
    if (!ticksClickable) return;
    const onKey = (event: KeyboardEvent) => showShift(event.shiftKey);
    // The window left mid-press may never hear of the pointer let go.
    const onLeave = () => {
      endTickPress();
      showShift(false);
    };
    // Let go beside the tick, or no click came of it: the field goes on as it was, unless the cursor stands elsewhere by now.
    const giveUp = () => {
      endTickPress();
      setFineTicks(shiftHeldRef.current);
      const active = document.activeElement;
      if (!active || active === document.body) rotationInputRef.current?.focus();
      else if (active !== rotationInputRef.current) commitRotationRef.current();
    };
    const onRelease = (event: PointerEvent) => {
      const press = tickPressRef.current;
      if (!press || event.pointerId !== press.pointerId) return;
      window.clearTimeout(press.timer);
      if (event.type === "pointercancel" || event.target !== press.target) giveUp();
      else press.timer = window.setTimeout(giveUp, 500);
    };
    window.addEventListener("pointerup", onRelease, true);
    window.addEventListener("pointercancel", onRelease, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("blur", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("pointerup", onRelease, true);
      window.removeEventListener("pointercancel", onRelease, true);
      endTickPress();
      shiftHeldRef.current = false;
      setFineTicks(false);
      setHoveredTick(null);
    };
  }, [ticksClickable]);
  // A tick for every step the turn snaps to: 22.5°, and 11.25° while Shift is held inside the wheel.
  const tickStep = rotationReadout?.fine || (ticksClickable && fineTicks) ? ROTATION_WHEEL_SHIFT_SNAP_DEGREES : ROTATION_WHEEL_SNAP_DEGREES;
  const protractorTicks = Array.from({ length: Math.round(360 / tickStep) }, (_, index) => {
    const tickDegrees = index * tickStep;
    const degrees = tickDegrees - 90;
    const radians = THREE.MathUtils.degToRad(degrees);
    const major = tickDegrees % 45 === 0;
    const fine = tickDegrees % ROTATION_WHEEL_SNAP_DEGREES !== 0;
    const outer = 94;
    const inner = major ? 80 : fine ? 90 : 86;
    return {
      key: `tick-${tickDegrees}`,
      degrees: tickDegrees,
      major,
      fine,
      x1: Math.cos(radians) * inner,
      y1: Math.sin(radians) * inner,
      x2: Math.cos(radians) * outer,
      y2: Math.sin(radians) * outer,
    };
  });
  const badgePoint = angleBadgePoint(box.handles, touchModeShowsHandle(handleMode, "rotate") ? box.rotateHandles : []);
  const letterSizePoint = letterSize && box.handles.length > 0
    ? letterSizeTagPoint({ x: badgePoint.x, y: badgePoint.y + (angleBadge ? 28 : 0) }, letterSizeTagHalfWidth(letterSize.label), LETTER_SIZE_TAG_HALF_HEIGHT, [
        ...visibleMarks.map((mark) => {
          const at = overlayCoords(keepVisible, mark.labelX, mark.labelY, drawnLabel(mark.axis, mark.label), movedArrows);
          return { x: at.x, y: at.y, halfWidth: 48, halfHeight: 16 };
        }),
        ...(angleBadge ? [{ x: badgePoint.x, y: badgePoint.y, halfWidth: 85, halfHeight: 12 }] : []),
        ...(touchModeShowsHandle(handleMode, "rotate") ? box.rotateHandles.map((handle) => ({ x: handle.x, y: handle.y, halfWidth: ROTATE_ARROW_REACH, halfHeight: ROTATE_ARROW_REACH })) : []),
      ], keepVisible)
    : null;
  const wheel = pinnedWheel?.wheel ?? box.rotationWheels[rotationWheelAxis] ?? box.rotationWheel;
  // The tick under the pointer: the needle already points there, and its turn stands beside it.
  const tickAimed = ticksClickable && plane && hoveredTick !== null && protractorTicks.some((tick) => tick.degrees === hoveredTick)
    ? { degrees: hoveredTick, turn: rotationTickTurn(hoveredTick, plane.directionSign) }
    : null;
  const activeAngle = rotationReadout?.angle ?? 0;
  const activeRadians = THREE.MathUtils.degToRad(
    tickAimed ? rotationNeedleAngle(tickAimed.turn, plane?.directionSign) : rotationReadout?.pointerAngle ?? activeAngle - 90,
  );
  const activeLine = {
    x: Math.cos(activeRadians) * 92,
    y: Math.sin(activeRadians) * 92,
  };
  const tickLabel = tickAimed && plane
    ? {
        x: plane.x + (plane.a * activeLine.x + plane.c * activeLine.y) * 1.36,
        y: plane.y + (plane.b * activeLine.x + plane.d * activeLine.y) * 1.36,
        text: turnReadout(tickAimed.turn),
      }
    : null;
  // A locked selection wears a lock beside the arrow that lifts it.
  const liftHandle = locked ? box.handles.find((handle) => handle.kind === "lift") : undefined;
  // A body that is small on the screen: the wide catch zone the handles have for a finger would cover all of it (#574).
  const scaleHandles = box.handles.filter((handle) => handle.kind === "scale");
  const smallOnScreen = scaleHandles.length > 0
    && Math.max(
      Math.max(...scaleHandles.map((handle) => handle.x)) - Math.min(...scaleHandles.map((handle) => handle.x)),
      Math.max(...scaleHandles.map((handle) => handle.y)) - Math.min(...scaleHandles.map((handle) => handle.y)),
    ) < SMALL_BODY_SCREEN_PX;
  const turnDirectionButton = (clockwise: boolean) => {
    if (!editingRotation || !onPickTurnDirection || !plane) return null;
    const sign = clockwise ? clockwiseTurnSign(plane) : clockwiseTurnSign(plane) === 1 ? -1 : 1;
    const label = t(clockwise ? "transform.turnClockwise" : "transform.turnCounterclockwise");
    const Icon = clockwise ? RotateCw : RotateCcw;
    return (
      <button
        type="button"
        className="rotation-direction"
        data-turn={clockwise ? "clockwise" : "counterclockwise"}
        data-tool-card="view-turn-direction"
        // Tab leaves the field and applies it, as before.
        tabIndex={-1}
        aria-label={label}
        title={label}
        aria-pressed={editingRotation.turnSign === sign}
        // The field keeps the cursor, or leaving it would apply it before the click arrives.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          onPickTurnDirection(sign);
          window.requestAnimationFrame(() => {
            const input = rotationInputRef.current;
            if (!input) return;
            input.focus();
            selectWholeValue(input);
          });
        }}
      >
        <Icon size={15} strokeWidth={2.4} aria-hidden="true" />
      </button>
    );
  };
  const fieldX = editingRotation ? Math.min(Math.max(editingRotation.x, 64), Math.max(64, box.width - 64)) + (fieldOverAll?.left ?? 0) : 0;
  const fieldY = editingRotation ? Math.min(Math.max(editingRotation.y, 20), Math.max(20, box.height - 20)) + (fieldOverAll?.top ?? 0) : 0;
  const rotationField = editingRotation ? (
    <label
      className={`rotation-edit ${fieldOverAll ? "over-all" : ""}`.trim()}
      // Its field by name: the first control in it is a direction button, which a click on the degree sign would press.
      htmlFor={rotationInputId}
      style={{ "--overlay-x": `${fieldX}px`, "--overlay-y": `${fieldY}px` } as CSSProperties}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={keepTypingOnPress}
    >
      {turnDirectionButton(false)}
      <input
        ref={rotationInputRef}
        id={rotationInputId}
        aria-label={t("inspector.rotation")}
        value={editingRotation.value}
        placeholder={editingRotation.turnSign ? "0" : undefined}
        autoFocus
        inputMode="text"
        onFocus={(event) => selectWholeValue(event.currentTarget)}
        onInput={(event) => onEditingRotationChange(event.currentTarget.value)}
        onChange={(event) => onEditingRotationChange(event.target.value)}
        onBlur={() => {
          if (!tickPressRef.current) onCommitRotationEdit();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            onCommitRotationEdit();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            markEscapeHandled(event.nativeEvent);
            onCancelRotationEdit();
          }
        }}
      />
      <span>&deg;</span>
      {turnDirectionButton(true)}
    </label>
  ) : null;
  return (
    <div
      ref={rootRef}
      className={`transform-overlay ${hideSelectionChrome ? "hide-selection-chrome" : ""} ${locked ? "locked" : ""} ${smallOnScreen ? "small-body" : ""}`}
      onPointerDownCapture={(event) => {
        if (event.button === 1 || event.button === 2) {
          onHoverMeasure(null);
          onPinMeasure(null);
          onBeginCameraDrag(event);
        }
      }}
      onWheelCapture={onCameraWheel}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {showRotationWheel && wheel && plane ? (
        <svg
          className={`rotation-protractor-plane axis-${rotationWheelAxis}`}
          aria-hidden="true"
          viewBox={`0 0 ${box.width} ${box.height}`}
          preserveAspectRatio="none"
          style={{ touchAction: "none" }}
          onPointerDown={(event) => {
            if (event.button === 0 && !foreignPointer(event)) {
              beginTransform("rotate", `rotate-wheel-${rotationWheelAxis}`, event);
            }
          }}
          onPointerMove={moveTransform}
          onPointerUp={finishTransform}
          onPointerCancel={finishTransform}
          onLostPointerCapture={finishTransform}
        >
          <g transform={`matrix(${plane.a} ${plane.b} ${plane.c} ${plane.d} ${plane.x} ${plane.y})`}>
            <circle className="rotation-protractor-outer" cx="0" cy="0" r="94" />
            <circle className="rotation-protractor-inner" cx="0" cy="0" r="68" />
            {protractorTicks.map((tick) => (
              <line
                key={tick.key}
                className={`${tick.major ? "rotation-tick major" : tick.fine ? "rotation-tick fine" : "rotation-tick"}${tickAimed?.degrees === tick.degrees ? " aimed" : ""}`}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
              />
            ))}
            <line className="rotation-zero-line" x1="0" y1="0" x2="0" y2="-92" />
            <line className="rotation-current-line" x1="0" y1="0" x2={activeLine.x} y2={activeLine.y} />
            <text className="rotation-zero-label" x="0" y="-75">
              0&deg;
            </text>
            {ticksClickable ? protractorTicks.map((tick) => (
              <path
                key={`target-${tick.key}`}
                className="rotation-tick-target"
                data-tick={tick.degrees}
                d={rotationTickTargetPath(tick.degrees, tickStep)}
                onPointerEnter={() => setHoveredTick(tick.degrees)}
                onPointerMove={(event) => {
                  setHoveredTick(tick.degrees);
                  showShift(event.shiftKey);
                }}
                onPointerLeave={() => setHoveredTick(null)}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  // The other buttons turn or slide the view: the field closes and applies as at any press beside it.
                  if (event.button !== 0) onCommitRotationEdit();
                  else if (event.isPrimary !== false && !tickPressRef.current) tickPressRef.current = { target: event.currentTarget, pointerId: event.pointerId };
                }}
                // The field keeps the cursor, or leaving it would apply it before the click arrives.
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  event.stopPropagation();
                  endTickPress();
                  onTurnToTick?.(rotationTickTurn(tick.degrees, plane.directionSign));
                }}
              />
            )) : null}
          </g>
        </svg>
      ) : null}
      <svg className="transform-guides" viewBox={`0 0 ${box.width} ${box.height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <marker id="dimension-arrow" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto-start-reverse" markerUnits="strokeWidth">
            <path d="M8 4 L0 0 L2.8 4 L0 8 Z" />
          </marker>
        </defs>
        {box.guides.map((line, index) => (
          <line key={`guide-${index}`} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
        ))}
        {visibleMarks.filter((mark) => !mark.labelOnly).map((mark) => (
          <g key={mark.key} className="dimension-mark">
            <line className="dimension-extension" x1={mark.e1x1} y1={mark.e1y1} x2={mark.e1x2} y2={mark.e1y2} />
            <line className="dimension-extension" x1={mark.e2x1} y1={mark.e2y1} x2={mark.e2x2} y2={mark.e2y2} />
            <line className="dimension-line" x1={mark.x1} y1={mark.y1} x2={mark.x2} y2={mark.y2} />
          </g>
        ))}
      </svg>
      {visibleMarks.map((mark) => (
        <button
          key={`${mark.key}-label`}
          className={`${armed === mark.key ? "dimension-label armed" : "dimension-label"}${mark.handleKey === "inner-bore" ? " bore" : ""}${mark.axis === "elevation" ? " position-dimension" : ""}`}
          data-axis={sizeDimensionAxis(mark.axis, box.quarterTurned)}
          type="button"
          style={overlayPoint(keepVisible, mark.labelX, mark.labelY, drawnLabel(mark.axis, mark.label), movedArrows)}
          disabled={(locked || sizeLocked) && mark.handleKey !== "inner-bore"}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerEnter={() => setLinkedFields("hover", mark.handleKey === "inner-bore" ? [] : linkedFieldsForMeasure(mark.axis, box.sizeFields))}
          onPointerLeave={() => setLinkedFields("hover", [])}
          onClick={() => { if (mark.handleKey !== "inner-bore" && accept(mark.key)) onBeginDimensionEdit(mark); }}
        >
          {mark.axis === "elevation" ? <PositionAxisLetter axis="z" /> : null}
          {shownNumber(mark.label)}
        </button>
      ))}
      {onTogglePin ? visibleMarks.filter((mark) => mark.axis === "width" || mark.axis === "depth" || mark.axis === "height").map((mark) => {
        const pinAxis = (mark.handleKey === "inner-bore" ? "inner" : mark.axis) as PinnedSizeAxis;
        const pinned = pinnedAxes?.includes(pinAxis) ?? false;
        return (
          <button
            key={`${mark.key}-pin`}
            className={pinned ? "dimension-pin pinned" : "dimension-pin"}
            data-axis={sizeDimensionAxis(mark.axis, box.quarterTurned)}
            type="button"
            aria-pressed={pinned}
            title={pinned ? t("transform.unpinSize") : t("transform.pinSize")}
            aria-label={pinned ? t("transform.unpinSize") : t("transform.pinSize")}
            style={{ ...overlayPoint(keepVisible, mark.labelX, mark.labelY, mark.label, movedArrows), "--pin-shift": `${pinShiftPx(mark.label)}px` } as CSSProperties}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerEnter={() => setLinkedFields("hover", mark.handleKey === "inner-bore" ? [] : linkedFieldsForMeasure(mark.axis, box.sizeFields))}
            onPointerLeave={() => setLinkedFields("hover", [])}
            onClick={() => onTogglePin(pinAxis)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 1.5l5 5-1.6.6-2.3 2.3.3 3.1-1 1-3-3-4 4-.9-.9 4-4-3-3 1-1 3.1.3 2.3-2.3z" /></svg>
          </button>
        );
      }) : null}
      {editingDimension ? (
        <input
          className="dimension-input" autoComplete="off"
          data-axis={sizeDimensionAxis(editingDimension.axis, box.quarterTurned)}
          style={fieldPoint(editingDimension)}
          value={editingDimension.value}
          autoFocus
          inputMode="text"
          data-wheel-step="length"
          onPointerDown={(event) => event.stopPropagation()}
          onFocus={(event) => selectWholeValue(event.currentTarget)}
          onInput={(event) => onEditingDimensionChange(event.currentTarget.value)}
          onChange={(event) => onEditingDimensionChange(event.target.value)}
          onBlur={() => onCommitDimensionEdit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              onCommitDimensionEdit(event.altKey, event.shiftKey);
            }
            if (event.key === "Escape") {
              event.preventDefault();
              markEscapeHandled(event.nativeEvent);
              onCancelDimensionEdit();
            }
            if (event.key === "Tab") {
              event.preventDefault();
              onTabDimensionEdit(event.shiftKey);
            }
          }}
        />
      ) : null}
      {editingCorner?.entries.map((entry, index) => (
        <input
          key={entry.key}
          className="dimension-input" autoComplete="off"
          data-corner-input="true"
          data-axis={sizeDimensionAxis(entry.axis, box.quarterTurned)}
          style={fieldPoint(entry)}
          value={entry.value}
          autoFocus={index === 0}
          inputMode="text"
          data-wheel-step="length"
          aria-label={entry.axis === "width" ? t("transform.cornerWidth") : t("transform.cornerDepth")}
          onPointerDown={(event) => event.stopPropagation()}
          onFocus={(event) => selectWholeValue(event.currentTarget)}
          onInput={(event) => onEditingCornerChange(entry.axis, event.currentTarget.value)}
          onChange={(event) => onEditingCornerChange(entry.axis, event.target.value)}
          onBlur={(event) => {
            // Tab or a click into the other box keeps the pair open.
            if ((event.relatedTarget as HTMLElement | null)?.dataset?.cornerInput) return;
            onCommitCornerEdit();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") onCommitCornerEdit(event.altKey);
            if (event.key === "Escape") {
              event.preventDefault();
              markEscapeHandled(event.nativeEvent);
              onCancelCornerEdit();
            }
          }}
        />
      ))}
      {fieldOverAll && rotationField ? createPortal(rotationField, editorWindowHome()) : rotationField}
      {/* Lock shape (#1277): no handle that changes the size; the lift arrow and the turns stay. */}
      {/* On a touch screen the camera bar can leave only moving, the size or turning to the finger (Discussion #1747). */}
      {box.handles.filter((handle) => (!sizeLocked || (handle.kind !== "scale" && handle.kind !== "height")) && touchModeShowsHandle(handleMode, handle.kind)).map((handle) => (
        <button
          key={handle.key}
          // A move drag places the handles straight in the page by this key (updateTransformOverlayDom).
          data-handle-key={handle.key}
          type="button"
          className={`transform-handle ${handle.className}`}
          style={{
            "--overlay-x": `${handle.x}px`,
            "--overlay-y": `${handle.y}px`,
            "--transform-handle-angle": `${handle.angle ?? 0}deg`,
          } as CSSProperties}
          aria-label={locked ? t("status.objectLocked") : handle.title}
          title={locked ? t("status.objectLocked") : handle.title}
          onPointerEnter={(event) => {
            if ((event.buttons & 4) !== 0) {
              onHoverMeasure(null);
              return;
            }
            onHoverMeasure(handle.kind === "lift" ? null : handleMeasureKey(handle));
            setLinkedFields("hover", linkedFieldsForHandle(handle.kind, handle.key, handle.className, box.sizeFields));
          }}
          onPointerLeave={() => {
            onHoverMeasure(null);
            setLinkedFields("hover", []);
          }}
          onPointerDown={(event) => {
            if (event.button !== 0 || locked || foreignPointer(event)) {
              return;
            }
            onPinMeasure(handleMeasureKey(handle));
            const fields = linkedFieldsForHandle(handle.kind, handle.key, handle.className, box.sizeFields);
            setLinkedFields("drag", fields, true);
            // The lift arrow and a corner open their numbers beside the body on a click; the others hand it to the field.
            rememberHandlePress(event, handle.kind === "lift" || handle.className.split(/\s+/).includes("corner") ? [] : fields);
            beginTransform(handle.kind, handle.key, event);
          }}
          onPointerMove={moveTransform}
          onPointerUp={finishTransform}
          onPointerCancel={finishTransform}
          onLostPointerCapture={finishTransform}
          onClick={(event) => {
            if (pressTakenBackRef.current) {
              pressTakenBackRef.current = false;
              event.stopPropagation();
            } else if (locked) {
              event.stopPropagation();
            } else if (handle.kind === "lift") {
              event.stopPropagation();
              onBeginLiftEdit(handle.key, handle.x + 42, handle.y - 32);
            } else if (handle.kind === "scale" && handle.className.startsWith("corner")) {
              event.stopPropagation();
              onBeginCornerEdit(handle.key);
            }
          }}
        >
          {handle.kind === "lift" ? <MoveArrowIcon /> : null}
        </button>
      ))}
      {touchModeShowsHandle(handleMode, "rotate") ? box.rotateHandles.map((handle) => (
        <button
          key={handle.key}
          // A move drag places the rotate arrows straight in the page by this key (updateTransformOverlayDom).
          data-handle-key={handle.key}
          type="button"
          className={`rotate-handle ${handle.className}`}
          style={{
            "--overlay-x": `${handle.x}px`,
            "--overlay-y": `${handle.y}px`,
            "--rotate-room": `${handle.room}px`,
          } as CSSProperties}
          aria-label={locked ? t("status.objectLocked") : t("transform.rotateHandle")}
          title={locked ? t("status.objectLocked") : t("transform.rotateHandle")}
          onPointerEnter={() => setLinkedFields("hover", linkedFieldsForHandle("rotate", handle.key, handle.className))}
          onPointerLeave={() => setLinkedFields("hover", [])}
          onPointerDown={(event) => {
            if (event.button === 0 && !locked && !foreignPointer(event)) {
              setLinkedFields("drag", linkedFieldsForHandle("rotate", handle.key, handle.className), true);
              beginTransform("rotate", handle.key, event);
            }
          }}
          onPointerMove={moveTransform}
          onPointerUp={finishTransform}
          onPointerCancel={finishTransform}
          onLostPointerCapture={finishTransform}
          onClick={(event) => {
            event.stopPropagation();
            if (pressTakenBackRef.current) {
              pressTakenBackRef.current = false;
            } else if (!locked) {
              // Beside the arrow, clear of what lies over the view there, with its two direction buttons.
              const place = pointInFreeArea({ x: handle.x + 34, y: handle.y - 28 }, 64, 20, freeWorkAreas(rootRef.current, box.width, box.height, ".editor-status"));
              const view = place ? null : rootRef.current?.getBoundingClientRect();
              setFieldOverAll(view ? { left: view.left, top: view.top } : null);
              onBeginRotationEdit(handle.key, place?.x ?? handle.x + 34, place?.y ?? handle.y - 28);
            }
          }}
        >
          <span className="rotate-handle-icon" aria-hidden="true">
            <svg viewBox="-20 -20 40 40" focusable="false">
              <path className="rotate-arrow-arc" d={handle.arc} />
              <path className="rotate-arrow-heads" d={handle.heads} />
            </svg>
          </span>
        </button>
      )) : null}
      {/* The X and Y arrows (Discussion #1434) only move the selection; a locked one keeps still and shows none, and the settings can leave them out. */}
      {locked || !showSlideArrows || !touchModeShowsHandle(handleMode, "slide") ? null : box.slideHandles.map((handle) => (
        <button
          key={handle.key}
          // A move drag places the slide arrows straight in the page by this key (updateTransformOverlayDom).
          data-handle-key={handle.key}
          className={`slide-handle ${handle.className}`}
          style={{
            "--overlay-x": `${handle.x}px`,
            "--overlay-y": `${handle.y}px`,
            "--slide-handle-angle": `${handle.angle}deg`,
          } as CSSProperties}
          title={handle.title}
          aria-label={handle.title}
          onPointerEnter={() => {
            onHoverMeasure(null);
            setLinkedFields("hover", linkedFieldsForHandle("slide", handle.key, handle.className));
          }}
          onPointerLeave={() => setLinkedFields("hover", [])}
          onPointerDown={(event) => {
            if (event.button === 0 && !foreignPointer(event)) {
              const fields = linkedFieldsForHandle("slide", handle.key, handle.className);
              setLinkedFields("drag", fields, true);
              rememberHandlePress(event, fields);
              beginTransform("slide", handle.key, event);
            }
          }}
          onPointerMove={moveTransform}
          onPointerUp={finishTransform}
          onPointerCancel={finishTransform}
          onLostPointerCapture={finishTransform}
          onClick={(event) => event.stopPropagation()}
        >
          <MoveArrowIcon />
        </button>
      ))}
      {liftHandle ? (
        <span
          className="transform-lock-badge"
          title={t("status.objectLocked")}
          style={{ "--overlay-x": `${liftHandle.x + 18}px`, "--overlay-y": `${liftHandle.y}px` } as CSSProperties}
        >
          <Lock size={12} strokeWidth={2.4} aria-hidden="true" />
        </span>
      ) : null}
      {box.pivotMarker ? (
        <span
          className={`rotation-pivot-marker ${onBeginPivotDrag ? "draggable" : ""}`}
          aria-hidden="true"
          title={onBeginPivotDrag ? t("pivot.dragHint") : undefined}
          style={{ "--overlay-x": `${box.pivotMarker.x}px`, "--overlay-y": `${box.pivotMarker.y}px` } as CSSProperties}
          onPointerDown={onBeginPivotDrag}
        />
      ) : null}
      {!hideDimensionMarks && !rotationReadout && angleBadge && box.handles.length > 0 ? (
        // Below the lowest handle, centred under the selection, clear of the rotate arrows (#2020).
        <div
          className="rotation-angle-badge"
          style={{ "--overlay-x": `${badgePoint.x}px`, "--overlay-y": `${badgePoint.y}px` } as CSSProperties}
        >
          {shownNumber(angleBadge)}
        </div>
      ) : null}
      {!hideDimensionMarks && !rotationReadout && letterSize && letterSizePoint ? (
        <LetterSizeTag
          key={letterSize.shapeId}
          x={letterSizePoint.x}
          y={letterSizePoint.y}
          label={letterSize.label}
          formula={letterSize.formula}
          disabled={locked || sizeLocked}
          armed={armed === "letter-size"}
          accept={() => accept("letter-size")}
          onCommit={letterSize.onCommit}
        />
      ) : null}
      {tickLabel ? (
        <div className="rotation-readout tick" style={{ "--overlay-x": `${tickLabel.x}px`, "--overlay-y": `${tickLabel.y}px` } as CSSProperties}>
          {shownNumber(tickLabel.text)}
        </div>
      ) : null}
      {!hideDimensionMarks && rotationReadout ? (
        <div className="rotation-readout" style={{ "--overlay-x": `${rotationReadout.x}px`, "--overlay-y": `${rotationReadout.y}px` } as CSSProperties}>
          {shownNumber(rotationReadout.text)}
        </div>
      ) : null}
    </div>
  );
}
