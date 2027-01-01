"use client";

import { useEffect, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent, type RefObject, type SetStateAction } from "react";
import { movedPart, zoomedPart, type PicturePart } from "@/lib/pictureZoom";
import { capturePointer } from "@/lib/pointerCapture";
import { SKETCH_WHEEL_ZOOM_BOOST, sketchPinchZoomFactor, sketchWheelZoomFactor } from "@/lib/sketchPointerControls";
import { DEFAULT_WORKPLANE_WORKSPACE, orbitControlsZoomSpeed } from "@/lib/workplaneSettings";

type Spot = { x: number; y: number };
/** The wheel zooms a picture twice as fast as a sketch: from the whole sheet to one small tool in about ten steps. */
const PICTURE_WHEEL_ZOOM_BOOST = 2 * SKETCH_WHEEL_ZOOM_BOOST;
type Finger = { startX: number; startY: number; x: number; y: number };

/** Where a pointer is in a drawing's own measures. */
export function pointerIn(svg: SVGSVGElement | null, event: { clientX: number; clientY: number }): Spot | null {
  const matrix = svg?.getScreenCTM();
  if (!svg || !matrix) return null;
  try {
    const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return Number.isFinite(spot.x) && Number.isFinite(spot.y) ? { x: spot.x, y: spot.y } : null;
  } catch {
    return null;
  }
}

/** How far some pixels of the screen reach in a drawing's own measures. */
export function reachIn(svg: SVGSVGElement | null, pixels: number) {
  const matrix = svg?.getScreenCTM();
  const scale = matrix ? Math.hypot(matrix.a, matrix.b) : 0;
  return scale > 0 ? pixels / scale : pixels;
}

/**
 * Keeps the browser's menu from opening where the right button is let go after it moved the picture: on Windows and Linux
 * the menu comes with the release, and to what is under the pointer then, which may be beside the picture.
 */
function withoutNextContextMenu() {
  const stop = () => {
    window.removeEventListener("contextmenu", onMenu, true);
    window.removeEventListener("pointerdown", stop, true);
  };
  const onMenu = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    stop();
  };
  window.addEventListener("contextmenu", onMenu, true);
  window.addEventListener("pointerdown", stop, true);
}

/**
 * The wheel, the fingers and the mouse buttons that zoom and move a picture drawn as an SVG (Discussion #3084). The wheel
 * and two fingers zoom at the spot they are over; the middle or right mouse button, the left one with Ctrl or Cmd, and two
 * fingers move the picture. The window adds `startPan` where its own press finds nothing to take hold of.
 *
 * A pinch begins with one finger, whose press the window has already answered: `onPinch` tells it to take that back. A
 * drag of the window's own that is under way (`dragging`) is left alone by a second finger.
 */
export function usePictureZoom({ svgRef, pictureKey, whole, part, setPart, zoomSpeed, dragging, clickSlack, onZoom, onPinch }: {
  svgRef: RefObject<SVGSVGElement | null>;
  /** Another key means another drawing on the page: the wheel is listened to there, and fingers on the old one are forgotten. */
  pictureKey: string;
  whole: PicturePart | null;
  part: PicturePart | null;
  setPart: Dispatch<SetStateAction<PicturePart | null>>;
  zoomSpeed: number;
  dragging: boolean;
  clickSlack: number;
  /** The wheel or a trackpad zoomed: what was under the pointer may lie elsewhere now. */
  onZoom: () => void;
  onPinch: () => void;
}) {
  const fingersRef = useRef(new Map<number, Finger>());
  const pinchRef = useRef<{ ids: [number, number]; part: PicturePart | null; whole: PicturePart; at: Spot; x: number; y: number; distance: number; perPixel: number } | null>(null);
  const panRef = useRef<{ pointerId: number; part: PicturePart; whole: PicturePart; x: number; y: number; perPixel: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const endPan = () => {
    panRef.current = null;
    setPanning(false);
  };

  // The listeners below stay the same while the picture changes under them.
  const nowRef = useRef({ whole, part, setPart, zoomSpeed, onZoom });
  nowRef.current = { whole, part, setPart, zoomSpeed, onZoom };
  useEffect(() => {
    const svg = svgRef.current;
    const fingers = fingersRef.current;
    if (!svg) return;
    const zoomAt = (event: { clientX: number; clientY: number }, factor: number) => {
      const { whole: frame, setPart: set } = nowRef.current;
      const at = pointerIn(svg, event);
      if (!frame || !at) return;
      set((current) => zoomedPart(current, frame, at, factor));
      nowRef.current.onZoom();
    };
    // Not React's onWheel, which cannot keep the window from scrolling along.
    const onWheel = (event: WheelEvent) => {
      const factor = sketchWheelZoomFactor(event, orbitControlsZoomSpeed(nowRef.current.zoomSpeed) * (event.ctrlKey ? SKETCH_WHEEL_ZOOM_BOOST : PICTURE_WHEEL_ZOOM_BOOST));
      // With the whole picture shown there is nothing to zoom out of: the wheel scrolls the window on, past the picture.
      if (!event.ctrlKey && (factor === 1 || (factor < 1 && !nowRef.current.part))) return;
      event.preventDefault();
      zoomAt(event, factor);
    };
    // Safari on a Mac sends a trackpad's pinch as gestures, not as wheel steps, and on a touch screen beside the fingers.
    let gestureScale = 1;
    const onGesture = (event: Event) => {
      if (event.cancelable) event.preventDefault();
      if (event.type === "gesturestart") gestureScale = 1;
      if (event.type !== "gesturechange" || fingers.size) return;
      const { scale, clientX, clientY } = event as Event & { scale?: number; clientX?: number; clientY?: number };
      if (typeof scale !== "number" || !(scale > 0)) return;
      const bounds = svg.getBoundingClientRect();
      zoomAt(
        { clientX: clientX ?? bounds.left + bounds.width / 2, clientY: clientY ?? bounds.top + bounds.height / 2 },
        sketchPinchZoomFactor(scale / gestureScale, orbitControlsZoomSpeed(nowRef.current.zoomSpeed), orbitControlsZoomSpeed(DEFAULT_WORKPLANE_WORKSPACE.zoomSpeed)),
      );
      gestureScale = scale;
    };
    const gestures = ["gesturestart", "gesturechange", "gestureend"] as const;
    svg.addEventListener("wheel", onWheel, { passive: false });
    gestures.forEach((name) => svg.addEventListener(name, onGesture, { passive: false }));
    return () => {
      svg.removeEventListener("wheel", onWheel);
      gestures.forEach((name) => svg.removeEventListener(name, onGesture));
      fingers.clear();
      pinchRef.current = null;
      endPan();
    };
  }, [svgRef, pictureKey]);

  /** Moves the picture with this pointer until it is let go. The whole picture has nowhere to go. */
  const startPan = (event: ReactPointerEvent) => {
    if (!part || !whole || pinchRef.current) return;
    capturePointer(svgRef.current, event.pointerId);
    if (event.pointerType === "mouse" && event.button === 2) withoutNextContextMenu();
    panRef.current = { pointerId: event.pointerId, part, whole, x: event.clientX, y: event.clientY, perPixel: reachIn(svgRef.current, 1) };
    setPanning(true);
  };

  const startPinch = () => {
    const [[firstId, first], [secondId, second]] = fingersRef.current;
    if (!whole || (dragging && [first, second].some((finger) => Math.hypot(finger.x - finger.startX, finger.y - finger.startY) > clickSlack))) return;
    const x = (first.x + second.x) / 2;
    const y = (first.y + second.y) / 2;
    const at = pointerIn(svgRef.current, { clientX: x, clientY: y });
    if (!at) return;
    endPan();
    onPinch();
    pinchRef.current = { ids: [firstId, secondId], part, whole, at, x, y, distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)), perPixel: reachIn(svgRef.current, 1) };
    // What a finger pressed may be taken back and gone, as a recess the first one set under the second: the picture holds both.
    // After the pinch has begun, so that a press told that it lost its finger does not end as if it were let go.
    capturePointer(svgRef.current, firstId);
    capturePointer(svgRef.current, secondId);
  };

  return {
    panning,
    startPan,
    /** Whether a press just now went to the picture itself, not to what is drawn in it. */
    holds: () => panRef.current !== null || pinchRef.current !== null,
    /** For the capture phase of the picture's `pointerdown`, before anything drawn in it answers the press. */
    press: (event: ReactPointerEvent) => {
      if (event.pointerType === "touch") {
        // The first finger down: any other one still held here was lifted without a word.
        if (event.isPrimary) {
          fingersRef.current.clear();
          pinchRef.current = null;
          endPan();
        }
        fingersRef.current.set(event.pointerId, { startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY });
        if (fingersRef.current.size === 2 && !pinchRef.current) startPinch();
        return;
      }
      if (dragging) return;
      const mouse = event.pointerType === "mouse";
      if (mouse && (event.button === 1 || event.button === 2 || (event.button === 0 && (event.ctrlKey || event.metaKey)))) startPan(event);
    },
    /** A pointer's move; true when it moved or zoomed the picture. */
    move: (event: ReactPointerEvent) => {
      const finger = fingersRef.current.get(event.pointerId);
      if (finger) {
        finger.x = event.clientX;
        finger.y = event.clientY;
      }
      const pinch = pinchRef.current;
      if (pinch) {
        const [first, second] = pinch.ids.map((id) => fingersRef.current.get(id));
        if (!first || !second) return true;
        // From where the pinch began, not from the last move: the page may not have drawn that one yet.
        const factor = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)) / pinch.distance;
        const next = zoomedPart(pinch.part, pinch.whole, pinch.at, factor);
        const perPixel = pinch.perPixel * (next ? next.width / (pinch.part ?? pinch.whole).width : 1);
        setPart(movedPart(next, pinch.whole, (pinch.x - (first.x + second.x) / 2) * perPixel, (pinch.y - (first.y + second.y) / 2) * perPixel));
        return true;
      }
      const pan = panRef.current;
      if (!pan) return false;
      if (pan.pointerId === event.pointerId) setPart(movedPart(pan.part, pan.whole, (pan.x - event.clientX) * pan.perPixel, (pan.y - event.clientY) * pan.perPixel));
      return true;
    },
    /** A pointer let go, cancelled or lost. */
    release: (event: ReactPointerEvent) => {
      // A finger that begins to move the picture is taken from what it pressed: that is no end.
      if (event.type === "lostpointercapture" && event.target !== svgRef.current) return;
      fingersRef.current.delete(event.pointerId);
      if (pinchRef.current?.ids.includes(event.pointerId)) pinchRef.current = null;
      if (panRef.current?.pointerId === event.pointerId) endPan();
    },
  };
}
