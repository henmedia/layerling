"use client";

import { manifoldRevision, measuredForView } from "@/lib/manifoldHandle";
import { polygonCornerDot } from "@/lib/roundedPolygonGeometry";
import { type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import * as THREE from "three";
import { spreadAlignHandles } from "@/lib/alignHandleSpread";
import { equalGapsDot, placeAlignLines, type AlignLineSide, type AlignTriple, type ScreenArea } from "@/lib/alignHandlePlacement";
import { type AlignOverlayState, type MirrorOverlayState } from "@/components/workplane/ActionOverlays";
import { type ResolvedAppTheme } from "@/lib/appTheme";
import { t } from "@/lib/i18n";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { cameraLooksUp, liftGeometryForFrame, type SelectionFrame } from "@/lib/liftGeometry";
import { CORNER_DOT_MIN_SCREEN_DISTANCE, DIMENSION_LABEL_MAX_SCREEN_OFFSET, farHeightHandlePoint, getElevationMeasureKey, handleClearOfOthers, LIFT_HANDLE_MIN_SCREEN_DISTANCE, liftHandleScreenPoint, worldOffsetForScreenDistance } from "@/components/workplane/transformOverlayTypes";
import { SLIDE_ARROW_MIN_FORESHORTENING, SLIDE_AXES, SLIDE_HANDLE_KEYS, slideArrowLayout, slideAxisVector } from "@/lib/slideArrows";
import { arrowAnchorInView, insetArea, LIFT_ARROW_EDGE_MARGIN, LIFT_ARROW_NEAR_DISTANCE, reachWithinArea } from "@/lib/arrowAnchor";
import { freeWorkAreas } from "@/lib/visibleWorkArea";
import { dimensionMarkNeedsScreenLayout, dimensionMarkScreenPush, isPointInsideTransformBounds, screenSpaceDimensionMark, rotateHandleArrow, rotationPlaneDirectionSign, transformBoundsIntersectClipVolume, transformOverlayScreenPoint, type DimensionMark, type RotationAxis, type RotationPlaneView, type TransformOverlayState } from "@/components/workplane/TransformOverlay";
import { cuboidCorners, pointAlongAxes } from "@/lib/alignFrame";
import { sizeDimensionAxis } from "@/lib/dimensionAxisColors";
import { frameQuarterTurned, frameSizeFields } from "@/lib/frameDirections";
import type { AlignAxis, AlignHandleStatus, AlignTarget, MeasurementAccuracy, WorkplaneShape } from "@/types/layerling";
import { quaternionForShape, turnArrowVector } from "@/lib/geometryRotation";
import { outwardFaceNormal } from "@/lib/layFlat";
import { CORNER_SIGNS, DEFAULT_ROUNDED_BOX_CORNER_FILLET, DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, normalizeCornerFillets, normalizeEndFillets } from "@/lib/roundedBoxGeometry";
import { clearRotateArrowsOfSizeBoxes, spreadRotateArrows, withRotateArrowRooms } from "@/lib/rotateArrowSpacing";
import { bentTubeEnds } from "@/lib/bentTubeEnds";
import { bentTubeSettings } from "@/lib/bentTubeGeometry";
import { isParametricShapedCylinder, shapedBulgeDots } from "@/lib/shapedCylinder";
import { narrowEndWidth, normalizeSlopeSide, shapeSupportsNarrow, shapeSupportsSlope, slopeEndHeight } from "@/lib/slopeAlong";
import { JOINED_FACE_REACH, litFaceHolds, nearestFaceTriangle, planarFaceTriangles, type LitFace } from "@/lib/rotationPivot";
import { roundFaceTriangles } from "@/lib/roundFaceAxis";
import { flatOrRoundFaceTriangles } from "@/lib/holePatternShapes";
import { isReferenceImage, referenceImageFacingAxis } from "@/lib/referenceImage";
import { aimPickRay, firstShapeHit, RENDER_LAYER_SHAPES, worldTrianglePositions } from "@/components/workplane/viewportPicking";
import { type ThreeState, type RotationHandleSide, type RotationHandleSides, syncTransformGuideWorldLines, formatMeasure, findShapeObject, disposeChildren, viewScreenSize } from "@/components/workplane/ViewportOverlays";
import { MIN_SHAPE_SIZE, RENDER_LAYER_PREVIEWS, clamp, selectionFrameForShapes, shapeResourceId } from "./viewportShapeObjects";
import { boxTakesFirstRounding } from "@/lib/cornerRelief";
import { isOvalFootprint, staysRoundWhenSized } from "@/lib/workplaneShapes";
import { groupHasPinnedParts, livePinnedSelections, pinShiftPx, pinnableBoreDiameter, pinnedSizesOf, selectionPinnedAxes, type PinnedSizeAxis } from "@/lib/pinnedSizes";
import { tubeBoreMarkY } from "@/lib/tubeBell";
import { restoreGroupedChildren } from "@/lib/editorBooleans";

/** World-space offset from the height handle to the lift handle, as a fraction of selection height. */
export const LIFT_HANDLE_HEIGHT_OFFSET_FRACTION = 0.30;
/** The lift arrow stands this far over a tall body at most, so it does not fly away from it. */
export const LIFT_HANDLE_MAX_OFFSET = 12;
/** How far the line of alignment handles stands beside the selection, in mm. It used to grow with the
 *  selection (16 % of its largest side), which put it 15 mm and more away from a larger body; it stays
 *  close now, as in Tinkercad. Handles that land on one spot are still pushed apart on the screen. */
export const ALIGN_HANDLE_OFFSET = 3;
/** On the screen the line of alignment handles stands at most this far beside the selection: zoomed in on a part
 *  below a millimetre, the 3 mm put it far off the part or off the screen (Discussion #989). */
export const ALIGN_HANDLE_MAX_SCREEN_OFFSET = 40;

/**
 * Factor that pulls a line of alignment handles towards the selection when the projected offset between a handle and
 * the point of the box it stands beside is larger than `maxOffset` on the screen; 1 when it is close enough.
 */
export function alignHandleScreenShrink(handle: { x: number; y: number }, base: { x: number; y: number }, maxOffset = ALIGN_HANDLE_MAX_SCREEN_OFFSET) {
  const distance = Math.hypot(handle.x - base.x, handle.y - base.y);
  return Number.isFinite(distance) && distance > maxOffset ? maxOffset / distance : 1;
}

/** How far the lift arrow stands over the face it belongs to; the overlay and the drag plane both use this. */
/**
 * The marks a lone selection shows without a handle hovered, by the handles they belong to: width, depth (not for a
 * round footprint) and height, and the height above the workplane when the body does not stand on it, as Tinkercad
 * shows it (#979); on the workplane that would only be a 0.
 */
export function alwaysVisibleDimensionKeysFor(circular: boolean, elevation: number, keys: { width: string; depth: string; height: string; lift: string }) {
  return [
    ...(circular ? [keys.width, keys.height] : [keys.width, keys.depth, keys.height]),
    ...(Math.abs(elevation) > 0.005 ? [keys.lift] : []),
  ];
}

/**
 * Masks a transform overlay's always-visible marks for the Q toggle and Detail level:
 * "Dimensions" hides all automatic size marks, pinned sizes and bore; "Distances" hides the
 * height above the plate while keeping width, depth, height, pinned sizes and bore (Discussion #2673).
 * `dimensions` stays untouched so hovering or pinning a handle still shows its mark.
 */
export function transformOverlayForDetail(
  overlay: TransformOverlayState,
  showDimensions: boolean,
  showDistances: boolean,
): TransformOverlayState {
  if (!showDimensions) {
    return { ...overlay, alwaysVisibleDimensionKeys: [], pinnedDimensionKeys: [], boreMark: null };
  }
  if (!showDistances) {
    const elevationKey = getElevationMeasureKey(overlay);
    if (elevationKey && overlay.alwaysVisibleDimensionKeys.includes(elevationKey)) {
      return {
        ...overlay,
        alwaysVisibleDimensionKeys: overlay.alwaysVisibleDimensionKeys.filter((key) => key !== elevationKey),
      };
    }
  }
  return overlay;
}

export function liftHandleOffset(liftHeight: number) {
  return Math.max(2, Math.min(liftHeight * LIFT_HANDLE_HEIGHT_OFFSET_FRACTION, LIFT_HANDLE_MAX_OFFSET));
}

export function screenAngle(clientX: number, clientY: number, center: { x: number; y: number }) {
  return Math.atan2(clientY - center.y, clientX - center.x);
}

export function framePoint(frame: SelectionFrame, x: number, y: number, z: number) {
  return frame.center
    .clone()
    .add(frame.xAxis.clone().multiplyScalar(x))
    .add(frame.yAxis.clone().multiplyScalar(y))
    .add(frame.zAxis.clone().multiplyScalar(z));
}

export function frameLocalPoint(frame: SelectionFrame, point: THREE.Vector3) {
  const offset = point.clone().sub(frame.center);
  return new THREE.Vector3(offset.dot(frame.xAxis), offset.dot(frame.yAxis), offset.dot(frame.zAxis));
}

export function selectionFrameCorners(frame: SelectionFrame) {
  const corners: THREE.Vector3[] = [];
  [-1, 1].forEach((xSign) => {
    [-1, 1].forEach((ySign) => {
      [-1, 1].forEach((zSign) => {
        corners.push(framePoint(frame, (xSign * frame.width) / 2, (ySign * frame.height) / 2, (zSign * frame.depth) / 2));
      });
    });
  });
  return corners;
}

export function workplaneYForFrame(frame: SelectionFrame, workplane: PlacementWorkplane) {
  const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  return origin.sub(frame.center).dot(frame.yAxis);
}

export function workplaneFootprintY(frame: SelectionFrame, workplane: PlacementWorkplane) {
  return clamp(workplaneYForFrame(frame, workplane), frame.min.y, frame.max.y);
}

export const ROTATION_HANDLE_SIDE_HYSTERESIS = 0.22;
export const ROTATION_HANDLE_DOMINANCE_HYSTERESIS = 0.18;
export function signedRotationSide(value: number, previous: RotationHandleSide | undefined, positiveSide: RotationHandleSide, negativeSide: RotationHandleSide) {
  if (previous === positiveSide && value > -ROTATION_HANDLE_SIDE_HYSTERESIS) {
    return previous;
  }
  if (previous === negativeSide && value < ROTATION_HANDLE_SIDE_HYSTERESIS) {
    return previous;
  }
  return value >= 0 ? positiveSide : negativeSide;
}

export function rotationSideScore(side: RotationHandleSide, viewX: number, viewZ: number) {
  if (side === "right") {
    return viewX;
  }
  if (side === "left") {
    return -viewX;
  }
  if (side === "near") {
    return viewZ;
  }
  return -viewZ;
}

export function dominantRotationSide(viewX: number, viewZ: number, previous: RotationHandleSide | undefined) {
  const sides: RotationHandleSide[] = ["near", "right", "far", "left"];
  const best = sides.reduce(
    (current, side) => {
      const score = rotationSideScore(side, viewX, viewZ);
      return score > current.score ? { side, score } : current;
    },
    { side: "near" as RotationHandleSide, score: Number.NEGATIVE_INFINITY },
  );

  if (previous && rotationSideScore(previous, viewX, viewZ) >= best.score - ROTATION_HANDLE_DOMINANCE_HYSTERESIS) {
    return previous;
  }
  return best.side;
}

export function rotationHandleSidesForCamera(
  state: ThreeState,
  center: THREE.Vector3,
  xAxis = new THREE.Vector3(1, 0, 0),
  zAxis = new THREE.Vector3(0, 0, 1),
) {
  const view = state.camera.position.clone().sub(center);
  const viewXRaw = view.dot(xAxis);
  const viewZRaw = view.dot(zAxis);
  const length = Math.hypot(viewXRaw, viewZRaw);
  if (length < 0.0001) {
    return state.rotationHandleSides ?? { x: "right", y: "near", z: "near" };
  }

  const viewX = viewXRaw / length;
  const viewZ = viewZRaw / length;
  const previous = state.rotationHandleSides ?? undefined;
  const next: RotationHandleSides = {
    // Keep the two upper rotation handles on the faces opposite the camera.
    x: signedRotationSide(viewX, previous?.x, "left", "right"),
    y: dominantRotationSide(viewX, viewZ, previous?.y),
    z: signedRotationSide(viewZ, previous?.z, "far", "near"),
  };
  state.rotationHandleSides = next;
  return next;
}

export function makeDimensionMark(
  key: string,
  handleKey: string,
  axis: DimensionMark["axis"],
  label: string,
  fromWorld: THREE.Vector3,
  toWorld: THREE.Vector3,
  outwardWorld: THREE.Vector3,
  project: (point: THREE.Vector3) => { x: number; y: number; visible?: boolean },
): DimensionMark {
  const from = project(fromWorld);
  const to = project(toWorld);
  const outwardAxis = outwardWorld.clone();
  outwardAxis.normalize();

  const railOffset = 5.8;
  const extensionOverrun = 1.4;
  const labelOffset = 3.2;
  const midpointWorld = fromWorld.clone().lerp(toWorld, 0.5);
  const edgeMidpoint = project(midpointWorld);
  type ProjectedPoint = { x: number; y: number; visible?: boolean };
  const offsetPoint = (point: THREE.Vector3, distance: number): ProjectedPoint => project(point.clone().addScaledVector(outwardAxis, distance));
  const layoutAt = (factor: number) => ({
    railFrom: offsetPoint(fromWorld, railOffset * factor),
    railTo: offsetPoint(toWorld, railOffset * factor),
    extensionFrom: offsetPoint(fromWorld, (railOffset + extensionOverrun) * factor),
    extensionTo: offsetPoint(toWorld, (railOffset + extensionOverrun) * factor),
    labelPoint: offsetPoint(midpointWorld, (railOffset + labelOffset) * factor),
  });
  const allVisible = (points: Record<string, ProjectedPoint>) => Object.values(points).every((point) => point.visible !== false && Number.isFinite(point.x) && Number.isFinite(point.y));
  let layout = layoutAt(1);
  // Zoomed far in on a tiny part, the same world offset lands the mark off screen
  // or behind the camera, where it flips back across the body (#989). Then take a
  // shorter offset in space, so that the lines keep the perspective of the body: laid
  // out in pixels along one direction, they stood askew to it (PR #2758).
  if (dimensionMarkNeedsScreenLayout(edgeMidpoint, layout.labelPoint, allVisible(layout))) {
    let step = Math.min(Math.max(fromWorld.distanceTo(toWorld), 0.01) * 0.01, (railOffset + labelOffset) * 0.05);
    let probe = offsetPoint(midpointWorld, step);
    // A long edge right in front of the camera: a probe behind the camera would point the wrong way.
    for (let tries = 0; probe.visible === false && tries < 20; tries += 1) {
      step /= 2;
      probe = offsetPoint(midpointWorld, step);
    }
    const length = Math.hypot(probe.x - edgeMidpoint.x, probe.y - edgeMidpoint.y);
    if (Number.isFinite(length) && length > 1e-6) {
      const halfProbe = offsetPoint(midpointWorld, step / 2);
      const halfLength = Math.hypot(halfProbe.x - edgeMidpoint.x, halfProbe.y - edgeMidpoint.y);
      const distance = worldOffsetForScreenDistance(step / 2, halfLength, step, length, DIMENSION_LABEL_MAX_SCREEN_OFFSET);
      const shorter = distance === null ? null : layoutAt(Math.min(1, distance / (railOffset + labelOffset)));
      const reach = (start: ProjectedPoint, end: ProjectedPoint) => Math.hypot(end.x - start.x, end.y - start.y);
      const usable = shorter && allVisible({ from, to, ...shorter })
        && Math.abs(reach(edgeMidpoint, shorter.labelPoint) - DIMENSION_LABEL_MAX_SCREEN_OFFSET) < 1
        && Math.max(reach(from, shorter.extensionFrom), reach(to, shorter.extensionTo)) <= 2 * DIMENSION_LABEL_MAX_SCREEN_OFFSET;
      if (usable) {
        layout = shorter;
      } else {
        // An end of the edge lies right beside or behind the camera, where its lines would run far across the view, or
        // the outward direction runs straight at the camera: only that direction is of use, in pixels.
        const direction = { x: (probe.x - edgeMidpoint.x) / length, y: (probe.y - edgeMidpoint.y) / length };
        layout = screenSpaceDimensionMark(
          from, to, edgeMidpoint, direction, { rail: railOffset, overrun: extensionOverrun, label: labelOffset },
        );
      }
    }
  }
  const { railFrom, railTo, extensionFrom, extensionTo, labelPoint } = layout;
  // The world offset above shrinks to a few pixels when zoomed out, which puts
  // the label under a rotate handle. Lift the whole mark together so the label
  // keeps its distance without tearing away from its own rail.
  const push = dimensionMarkScreenPush(edgeMidpoint, labelPoint);

  return {
    key,
    handleKey,
    axis,
    label,
    x1: railFrom.x + push.x,
    y1: railFrom.y + push.y,
    x2: railTo.x + push.x,
    y2: railTo.y + push.y,
    e1x1: from.x,
    e1y1: from.y,
    e1x2: extensionFrom.x + push.x,
    e1y2: extensionFrom.y + push.y,
    e2x1: to.x,
    e2y1: to.y,
    e2x2: extensionTo.x + push.x,
    e2y2: extensionTo.y + push.y,
    labelX: labelPoint.x + push.x,
    labelY: labelPoint.y + push.y,
  };
}

/** Within about 10 degrees of looking straight along a side of the footprint. */
const END_ON_COSINE = Math.cos((10 * Math.PI) / 180);

/**
 * The resize handles that drag along a footprint axis the view looks straight along (#2301). In a front view the
 * corners stand on the side handles and the near and far handles on each other: a drag picked whichever lay on top
 * and moved the side towards the camera, which the view cannot show. Those handles are left out; the side handles
 * across the view and the height handle stay.
 */
export function resizeHandlesSeenEndOn(lineOfSight: THREE.Vector3, xAxis: THREE.Vector3, zAxis: THREE.Vector3): Set<string> {
  const keys = new Set<string>();
  const sight = lineOfSight.clone().normalize();
  const alongX = Math.abs(sight.dot(xAxis.clone().normalize())) >= END_ON_COSINE;
  const alongZ = Math.abs(sight.dot(zAxis.clone().normalize())) >= END_ON_COSINE;
  if (!alongX && !alongZ) return keys;
  ["near-left", "near-right", "far-right", "far-left"].forEach((key) => keys.add(key));
  if (alongX) ["left-mid", "right-mid"].forEach((key) => keys.add(key));
  if (alongZ) ["near-mid", "far-mid"].forEach((key) => keys.add(key));
  return keys;
}

export function updateTransformOverlayIfChanged(
  overlayRef: MutableRefObject<TransformOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<TransformOverlayState | null>>,
  next: TransformOverlayState,
) {
  if (overlayRef.current && JSON.stringify(overlayRef.current) === JSON.stringify(next)) {
    return;
  }
  overlayRef.current = next;
  setOverlay(next);
}

export function updateTransformOverlayDom(state: ThreeState, next: TransformOverlayState) {
  const root = state.renderer.domElement.closest(".workplane-plane");
  if (!root) {
    return;
  }
  const guideLines = root.querySelectorAll<SVGLineElement>(".transform-guides > line");
  next.guides.forEach((guide, index) => {
    const line = guideLines[index];
    if (!line) {
      return;
    }
    line.setAttribute("x1", String(guide.x1));
    line.setAttribute("y1", String(guide.y1));
    line.setAttribute("x2", String(guide.x2));
    line.setAttribute("y2", String(guide.y2));
  });
  // By key, not by place in the list: with the shape locked (#1277) or the touch camera bar showing only some handles
  // (Discussion #1747) fewer are drawn than computed, and the lift arrow took a corner's place.
  const handles = new Map<string, HTMLElement>();
  root.querySelectorAll<HTMLElement>(".transform-overlay .transform-handle").forEach((element) => {
    const key = element.dataset.handleKey;
    if (key) handles.set(key, element);
  });
  next.handles.forEach((handle) => {
    const element = handles.get(handle.key);
    if (!element) {
      return;
    }
    element.style.setProperty("--overlay-x", `${handle.x}px`);
    element.style.setProperty("--overlay-y", `${handle.y}px`);
    element.style.setProperty("--transform-handle-angle", `${handle.angle ?? 0}deg`);
  });
  const pivotMarker = root.querySelector<HTMLElement>(".transform-overlay .rotation-pivot-marker");
  if (pivotMarker && next.pivotMarker) {
    pivotMarker.style.setProperty("--overlay-x", `${next.pivotMarker.x}px`);
    pivotMarker.style.setProperty("--overlay-y", `${next.pivotMarker.y}px`);
  }
  // By key, not by index: if a rotate or slide arrow enters or leaves the view during a move drag (for example,
  // an axis becoming end-on or going behind the camera), index order would put the wrong axis's position on a button
  // until React commits.
  const rotateHandles = new Map<string, HTMLElement>();
  root.querySelectorAll<HTMLElement>(".transform-overlay .rotate-handle").forEach((element) => {
    const key = element.dataset.handleKey;
    if (key) rotateHandles.set(key, element);
  });
  next.rotateHandles.forEach((handle) => {
    const element = rotateHandles.get(handle.key);
    if (!element) {
      return;
    }
    element.style.setProperty("--overlay-x", `${handle.x}px`);
    element.style.setProperty("--overlay-y", `${handle.y}px`);
    element.style.setProperty("--rotate-room", `${handle.room}px`);
    element.querySelector(".rotate-arrow-arc")?.setAttribute("d", handle.arc);
    element.querySelector(".rotate-arrow-heads")?.setAttribute("d", handle.heads);
  });
  const slideHandles = new Map<string, HTMLElement>();
  root.querySelectorAll<HTMLElement>(".transform-overlay .slide-handle").forEach((element) => {
    const key = element.dataset.handleKey;
    if (key) slideHandles.set(key, element);
  });
  next.slideHandles.forEach((handle) => {
    const element = slideHandles.get(handle.key);
    if (!element) {
      return;
    }
    element.style.setProperty("--overlay-x", `${handle.x}px`);
    element.style.setProperty("--overlay-y", `${handle.y}px`);
    element.style.setProperty("--slide-handle-angle", `${handle.angle}deg`);
  });
}

export function syncTransformOverlay(
  state: ThreeState,
  shapes: WorkplaneShape[],
  selectedIds: string[],
  overlayRef: MutableRefObject<TransformOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<TransformOverlayState | null>>,
  accuracy: MeasurementAccuracy,
  keepVisibleDuringInteraction = false,
  updateDomImmediately = false,
  workplane: PlacementWorkplane = horizontalPlacementWorkplane(),
  theme: ResolvedAppTheme = "light",
  dimensionsAlwaysVisible = true,
  /** Moving along the shape's own axes (J held, or the setting): the slide and up/down arrows follow this frame. */
  moveWorkplane?: PlacementWorkplane,
) {
  if (selectedIds.length < 1) {
    syncTransformGuideWorldLines(state, null, theme);
    boreNumberOwner = "";
    if (overlayRef.current) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }

  const activeWorkplane = workplane;
  const frame = selectionFrameForShapes(shapes, selectedIds, activeWorkplane);
  if (!frame) {
    syncTransformGuideWorldLines(state, null, theme);
    boreNumberOwner = "";
    if (overlayRef.current) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }

  const rect = viewScreenSize(state);
  // Future edits: do not remove this. The transform overlay is projected with
  // Vector3.project(), outside Three's renderer. With OrbitControls damping, the
  // camera matrix can otherwise be one frame stale, making handles/lines trail.
  state.camera.updateMatrixWorld();
  const corners = selectionFrameCorners(frame);
  const viewProjection = new THREE.Matrix4().multiplyMatrices(state.camera.projectionMatrix, state.camera.matrixWorldInverse);
  const selectionIntersectsView = transformBoundsIntersectClipVolume(corners.map((corner) => {
    const clip = new THREE.Vector4(corner.x, corner.y, corner.z, 1).applyMatrix4(viewProjection);
    return { x: clip.x, y: clip.y, z: clip.z, w: clip.w };
  }));
  if (!selectionIntersectsView && !keepVisibleDuringInteraction) {
    syncTransformGuideWorldLines(state, null, theme);
    boreNumberOwner = "";
    if (overlayRef.current) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }
  const cameraDistance = state.camera.position.distanceTo(frame.center);
  const cameraInSelectionFrame = frameLocalPoint(frame, state.camera.position);
  // The flat view's camera stands anywhere on its line of sight and sees behind itself too.
  const flatView = state.camera instanceof THREE.OrthographicCamera;
  const cameraInsideSelection = !flatView && isPointInsideTransformBounds(cameraInSelectionFrame, frame.min, frame.max);
  const project = (point: THREE.Vector3) => {
    const cameraSpace = point.clone().applyMatrix4(state.camera.matrixWorldInverse);
    const projected = cameraSpace.clone().applyMatrix4(state.camera.projectionMatrix);
    return transformOverlayScreenPoint(projected, flatView ? -1 : cameraSpace.z, rect.width, rect.height);
  };

  const xFootAxis = frame.xAxis.clone().normalize();
  const yFootAxis = frame.yAxis.clone().normalize();
  const zFootAxis = frame.zAxis.clone().normalize();
  const showLowerHandles = cameraLooksUp(state.camera, yFootAxis);
  const lineOfSight = flatView
    ? new THREE.Vector3(0, 0, -1).applyQuaternion(state.camera.quaternion)
    : frame.center.clone().sub(state.camera.position).normalize();
  const endOnHandles = resizeHandlesSeenEndOn(lineOfSight, xFootAxis, zFootAxis);
  const footprintY = workplaneFootprintY(frame, activeWorkplane);
  const oppositeY = Math.abs(footprintY - frame.min.y) <= Math.abs(footprintY - frame.max.y)
    ? frame.max.y
    : frame.min.y;
  const footprintWorld = {
    nearLeft: framePoint(frame, frame.min.x, footprintY, frame.max.z),
    nearRight: framePoint(frame, frame.max.x, footprintY, frame.max.z),
    farRight: framePoint(frame, frame.max.x, footprintY, frame.min.z),
    farLeft: framePoint(frame, frame.min.x, footprintY, frame.min.z),
    near: framePoint(frame, 0, footprintY, frame.max.z),
    right: framePoint(frame, frame.max.x, footprintY, 0),
    far: framePoint(frame, 0, footprintY, frame.min.z),
    left: framePoint(frame, frame.min.x, footprintY, 0),
  };
  const bottomCenterWorld = framePoint(frame, 0, footprintY, 0);
  const topCenterWorld = framePoint(frame, 0, oppositeY, 0);
  syncTransformGuideWorldLines(state, [
    [topCenterWorld, bottomCenterWorld],
    [footprintWorld.nearLeft, footprintWorld.nearRight],
    [footprintWorld.nearRight, footprintWorld.farRight],
    [footprintWorld.farRight, footprintWorld.farLeft],
    [footprintWorld.farLeft, footprintWorld.nearLeft],
  ], theme);
  const lowerCenterWorld = framePoint(frame, 0, frame.min.y, 0);
  const upperCenterWorld = framePoint(frame, 0, frame.max.y, 0);
  const lift = liftGeometryForFrame(frame, activeWorkplane);
  // The up/down arrow points along the shape's own up while moves go along its axes; its height label stays the workplane's.
  const handleLift = moveWorkplane ? liftGeometryForFrame(frame, moveWorkplane) : lift;
  const showLowerLiftHandle = cameraLooksUp(state.camera, handleLift.axis);
  const liftOffset = liftHandleOffset(handleLift.height);
  const liftBaseWorld = handleLift.pointAt(showLowerLiftHandle ? handleLift.low : handleLift.high);
  const bottom = {
    nearLeft: project(footprintWorld.nearLeft),
    nearRight: project(footprintWorld.nearRight),
    farRight: project(footprintWorld.farRight),
    farLeft: project(footprintWorld.farLeft),
  };
  const mid = {
    near: project(footprintWorld.near),
    right: project(footprintWorld.right),
    far: project(footprintWorld.far),
    left: project(footprintWorld.left),
  };
  // The dots of a body's own settings (slope, narrowing, corner radius) sit on the body itself: for one lying on its
  // side (Discussion #1838), whose handles stand upright on the workplane, they keep the body's own frame.
  const dotFrame = (frame.lying ? selectionFrameForShapes(shapes, selectedIds) : null) ?? frame;
  // On a shaped cylinder the middle of a face is its bulge's: there stands that dot, on the face turned to the camera,
  // and the height is pulled at the wall's edge.
  const shapedDots = frame.singleShape && isParametricShapedCylinder(frame.singleShape) ? shapedBulgeDots(frame.singleShape) : null;
  const turnedOver = Boolean(frame.singleShape?.mirrorY);
  const shapedUpper = shapedDots && (turnedOver ? shapedDots.bottom : shapedDots.top);
  const shapedLower = shapedDots && (turnedOver ? shapedDots.top : shapedDots.bottom);
  const lowerFaceNear = frame.lying ? state.camera.position.clone().sub(dotFrame.center).dot(dotFrame.yAxis) < 0 : showLowerHandles;
  const shapedNear = lowerFaceNear ? shapedLower : shapedUpper;
  const bulgeKey = lowerFaceNear === turnedOver ? "bulge-top" : "bulge-bottom";
  const upperHeightWorld = shapedDots && shapedUpper && !frame.lying ? framePoint(frame, shapedDots.rim.x, frame.min.y + shapedUpper.edge, shapedDots.rim.z) : upperCenterWorld;
  const lowerHeightWorld = shapedDots && shapedLower && !frame.lying ? framePoint(frame, shapedDots.rim.x, frame.min.y + shapedLower.edge, shapedDots.rim.z) : lowerCenterWorld;
  const heightPoint = project(showLowerHandles ? lowerHeightWorld : upperHeightWorld);
  // The middle of the face turned away from the camera, for the second height handle (Discussion #2710).
  const farHeightPoint = project(showLowerHandles ? upperHeightWorld : lowerHeightWorld);
  const bulgePoint = shapedDots && shapedNear
    ? project(framePoint(dotFrame, shapedDots.x, dotFrame.min.y + shapedNear.y, shapedDots.z))
    : { x: 0, y: 0, visible: false };
  // Slope along (slopeAlong.ts): a dot on the top of the lower end, dragged up and down like the height.
  // With a side chosen it is there before the end is lowered.
  const slopeShape = frame.singleShape && shapeSupportsSlope(frame.singleShape) && (typeof frame.singleShape.slopeEnd === "number" || frame.singleShape.slopeSide !== undefined) ? frame.singleShape : null;
  const slopePoint = (() => {
    if (!slopeShape) return { x: 0, y: 0, visible: false };
    const side = normalizeSlopeSide(slopeShape.kind, slopeShape.slopeSide);
    const y = dotFrame.min.y + slopeEndHeight(slopeShape);
    const world = side === "back" ? framePoint(dotFrame, 0, y, dotFrame.min.z)
      : side === "front" ? framePoint(dotFrame, 0, y, dotFrame.max.z)
        : side === "left" ? framePoint(dotFrame, dotFrame.min.x, y, 0)
          : framePoint(dotFrame, dotFrame.max.x, y, 0);
    return project(world);
  })();
  // Narrow along: a dot on the narrow end's side, dragged across like a width.
  const narrowShape = frame.singleShape && shapeSupportsNarrow(frame.singleShape) && (typeof frame.singleShape.narrowEnd === "number" || frame.singleShape.narrowSide !== undefined) ? frame.singleShape : null;
  const narrowPoint = (() => {
    if (!narrowShape) return { x: 0, y: 0, visible: false };
    const side = normalizeSlopeSide(narrowShape.kind, narrowShape.narrowSide);
    const half = narrowEndWidth({ ...narrowShape, narrowSide: side }) / 2;
    // On a box halfway up its end; on a round roof at the foot, where its side meets the plate.
    const y = dotFrame.min.y + (narrowShape.kind === "roundRoof" ? 0 : (dotFrame.max.y - dotFrame.min.y) / 2);
    const world = side === "back" ? framePoint(dotFrame, half, y, dotFrame.min.z)
      : side === "front" ? framePoint(dotFrame, half, y, dotFrame.max.z)
        : side === "left" ? framePoint(dotFrame, dotFrame.min.x, y, half)
          : framePoint(dotFrame, dotFrame.max.x, y, half);
    return project(world);
  })();
  // The lift arrow and the X and Y arrows stand at the middle of the top, or, zoomed in past it, at the nearest point of the
  // box in view (Discussion #2978). While a drag runs they ride on the body from where they were taken: placed anew at every
  // step, they would stick to the edge of the view instead of following the pointer.
  const arrowsHeldBy = keepVisibleDuringInteraction && overlayRef.current?.id === frame.ids.join("|") ? overlayRef.current : null;
  const heldArrows = arrowsHeldBy?.arrowPlace;
  const canvas = state.renderer.domElement;
  const freeAreas = heldArrows ? [] : freeWorkAreas(canvas.ownerDocument ? canvas : null, rect.width, rect.height);
  const anchorInView = heldArrows ? null : arrowAnchorInView(liftBaseWorld, frame, { camera: state.camera, width: rect.width, height: rect.height, areas: freeAreas });
  const arrowShift = heldArrows
    ? new THREE.Vector3(heldArrows.shift.x, heldArrows.shift.y, heldArrows.shift.z)
    : (anchorInView ?? liftBaseWorld).clone().sub(liftBaseWorld);
  const arrowsMoved = arrowShift.lengthSq() > 1e-12;
  const arrowBaseWorld = liftBaseWorld.clone().add(arrowShift);
  const arrowBasePoint = project(arrowBaseWorld);
  // A step small enough for the arrows' directions at the distance the camera looks at them from.
  const arrowWorldStep = Math.max(0.001, (flatView ? cameraDistance : Math.min(cameraDistance, state.camera.position.distanceTo(arrowBaseWorld))) * 0.01);
  const liftPointAt = (offset: number) => project(arrowBaseWorld.clone().addScaledVector(handleLift.axis, showLowerLiftHandle ? -offset : offset));
  const liftArrowOffset = (() => {
    // A height being pulled or a turn changes how far over the top it belongs: only one brought near keeps its distance.
    if (heldArrows) return heldArrows.near ? Math.min(heldArrows.liftOffset, liftOffset) : liftOffset;
    if (!anchorInView) return liftOffset;
    // Close up, its few millimetres over the top reach out of the view: it comes as near as it must to stay in it.
    const step = liftPointAt(arrowWorldStep);
    const stepLength = Math.hypot(step.x - arrowBasePoint.x, step.y - arrowBasePoint.y);
    if (!step.visible || stepLength < 1e-6) return liftOffset;
    const direction = { x: (step.x - arrowBasePoint.x) / stepLength, y: (step.y - arrowBasePoint.y) / stepLength };
    const room = Math.max(LIFT_HANDLE_MIN_SCREEN_DISTANCE, ...freeAreas
      .filter((area) => arrowBasePoint.x >= area.left && arrowBasePoint.x <= area.right && arrowBasePoint.y >= area.top && arrowBasePoint.y <= area.bottom)
      .map((area) => reachWithinArea(arrowBasePoint, direction, Infinity, LIFT_HANDLE_MIN_SCREEN_DISTANCE, insetArea(area, LIFT_ARROW_EDGE_MARGIN))));
    // It comes near by as much as the arrows have left the middle of the top: all at once, it would jump by hundreds of px
    // the moment that leaves the view.
    const usualPoint = project(liftBaseWorld);
    const gone = !arrowsMoved ? 0 : usualPoint.visible ? Math.hypot(usualPoint.x - arrowBasePoint.x, usualPoint.y - arrowBasePoint.y) : Infinity;
    const usualLift = liftPointAt(liftOffset);
    const usualReach = Math.min(room, usualLift.visible ? Math.hypot(usualLift.x - arrowBasePoint.x, usualLift.y - arrowBasePoint.y) : Infinity);
    const reach = Math.max(Math.min(room, LIFT_ARROW_NEAR_DISTANCE), usualReach - gone);
    const fits = (offset: number) => {
      const point = liftPointAt(offset);
      return point.visible && Math.hypot(point.x - arrowBasePoint.x, point.y - arrowBasePoint.y) <= reach;
    };
    if (fits(liftOffset)) return liftOffset;
    let near = 0;
    let far = liftOffset;
    for (let round = 0; round < 24; round += 1) {
      const middle = (near + far) / 2;
      if (fits(middle)) near = middle;
      else far = middle;
    }
    return near;
  })();
  // A thin body puts the arrow a few pixels from the height handle; it keeps its distance on the screen.
  const freeLiftPoint = liftHandleScreenPoint(arrowBasePoint, liftPointAt(liftArrowOffset), showLowerLiftHandle);
  // Lifted past the camera it has no place on the screen: during a drag it waits where it was, or its button would be taken away.
  const liftBefore = freeLiftPoint.visible ? undefined : arrowsHeldBy?.handles.find((handle) => handle.kind === "lift");
  const liftPoint = liftBefore ? { x: liftBefore.x, y: liftBefore.y, visible: true } : freeLiftPoint;
  // Corner radius (like the corner dot in Inkscape): on the top's back edge, where the rounding of the back right corner starts;
  // dragged along the edge, the radius follows. A plain Box has it too, with no radius yet: the first pull turns it into
  // a Rounded box with flat top and bottom. The dot keeps clear of the other handles on the screen.
  // A box hole with corner relief (Discussion #2296) keeps it: rounding its corners would undo the relief.
  // An open frame keeps it: the Rounded box it turns into stays a frame, its corners rounded (boxFrame.ts).
  const plainBox = Boolean(frame.singleShape && boxTakesFirstRounding(frame.singleShape));
  const cornerShape = frame.singleShape?.kind === "roundedBox" || plainBox ? frame.singleShape : null;
  const polygonShape = frame.singleShape?.kind === "polygon" ? frame.singleShape : null;
  const cornerEntries = (() => {
    if (polygonShape) {
      // A polygon's dot: on the top, where the rounding of its front corner starts on the edge to the next corner.
      const { point: local } = polygonCornerDot(dotFrame.max.x - dotFrame.min.x, dotFrame.max.z - dotFrame.min.z, polygonShape.sides, polygonShape.cornerFillet ?? 0, Boolean(polygonShape.polygonFlat));
      const midX = (dotFrame.min.x + dotFrame.max.x) / 2;
      const midZ = (dotFrame.min.z + dotFrame.max.z) / 2;
      const point = project(framePoint(dotFrame, midX + local.x, dotFrame.max.y, midZ + local.y));
      const others = [bottom.nearLeft, bottom.nearRight, bottom.farRight, bottom.farLeft, mid.near, mid.right, mid.far, mid.left, heightPoint, bulgePoint, slopePoint, narrowPoint, liftPoint].filter((other) => other.visible);
      const inward = project(framePoint(dotFrame, midX, dotFrame.max.y, midZ));
      const clear = handleClearOfOthers(point, { x: inward.x - point.x, y: inward.y - point.y }, others);
      return [{ point: clear, handle: { key: "corner-radius", className: "height-top slope-end", kind: "height" as const, x: clear.x, y: clear.y, title: t("transform.cornerRadius") } }];
    }
    if (!cornerShape) return [];
    const largest = Math.min(dotFrame.max.x - dotFrame.min.x, dotFrame.max.z - dotFrame.min.z) / 2;
    // With flat top and bottom a Rounded box may give each corner its own radius: then every corner has a dot.
    // Flat at both ends, as the inspector asks (round 35): a round bottom with a flat top keeps the one corner radius.
    const [topEnd, bottomEnd] = normalizeEndFillets(cornerShape.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, cornerShape.bottomFillet, cornerShape.height);
    const flat = topEnd <= 1e-4 && bottomEnd <= 1e-4;
    const own = flat ? normalizeCornerFillets(cornerShape.cornerFillets, largest) : undefined;
    const corners = own
      ? own.map((radius, index) => ({ key: `corner-radius-${index}`, radius, sx: CORNER_SIGNS[index].sx, sz: CORNER_SIGNS[index].sz }))
      : [{ key: "corner-radius", radius: plainBox ? 0 : Math.min(Math.max(0, cornerShape.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET), largest), sx: 1, sz: -1 }];
    const others = [bottom.nearLeft, bottom.nearRight, bottom.farRight, bottom.farLeft, mid.near, mid.right, mid.far, mid.left, heightPoint, bulgePoint, slopePoint, narrowPoint, liftPoint].filter((other) => other.visible);
    return corners.map(({ key, radius, sx, sz }) => {
      const edgeX = sx > 0 ? dotFrame.max.x - radius : dotFrame.min.x + radius;
      const edgeZ = sz > 0 ? dotFrame.max.z : dotFrame.min.z;
      const point = project(framePoint(dotFrame, edgeX, dotFrame.max.y, edgeZ));
      // Along the edge, into the body: the way the dot may slide to leave room.
      const inward = project(framePoint(dotFrame, edgeX - sx * largest, dotFrame.max.y, edgeZ));
      const clear = handleClearOfOthers(point, { x: inward.x - point.x, y: inward.y - point.y }, others);
      // The next corner's dot keeps clear of this one too.
      if (clear.visible) others.push(clear);
      return { point: clear, handle: { key, className: "height-top slope-end", kind: "height" as const, x: clear.x, y: clear.y, title: t("transform.cornerRadius") } };
    });
  })();
  // The edge dot: the rounding of the top edges, on the front halfway across, where the rounding starts down the front;
  // dragged up and down, the rounding follows (pulled down it grows). A plain Box has it too: the first pull turns it
  // into a Rounded box with sharp corners. It keeps clear of the other handles, the corner dots too, sliding along the front.
  const endEntries = (() => {
    if (!cornerShape) return [];
    const height = dotFrame.max.y - dotFrame.min.y;
    const top = plainBox ? 0 : normalizeEndFillets(cornerShape.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, cornerShape.bottomFillet, height)[0];
    const midX = (dotFrame.min.x + dotFrame.max.x) / 2;
    const point = project(framePoint(dotFrame, midX, dotFrame.max.y - top, dotFrame.max.z));
    // To leave room it slides down the front, along it left or right as the corner dots slide along their edge, or in
    // over the top: the first way that clears every other handle (seen from above the front's handles crowd together).
    const others = [bottom.nearLeft, bottom.nearRight, bottom.farRight, bottom.farLeft, mid.near, mid.right, mid.far, mid.left, heightPoint, bulgePoint, slopePoint, narrowPoint, liftPoint, ...cornerEntries.map((entry) => entry.point)].filter((other) => other.visible);
    const ways = [
      project(framePoint(dotFrame, midX, dotFrame.min.y, dotFrame.max.z)),
      project(framePoint(dotFrame, dotFrame.min.x, dotFrame.max.y - top, dotFrame.max.z)),
      project(framePoint(dotFrame, dotFrame.max.x, dotFrame.max.y - top, dotFrame.max.z)),
      project(framePoint(dotFrame, midX, dotFrame.max.y, (dotFrame.min.z + dotFrame.max.z) / 2)),
    ];
    const isClear = (candidate: { x: number; y: number }) => others.every((other) => Math.hypot(other.x - candidate.x, other.y - candidate.y) >= CORNER_DOT_MIN_SCREEN_DISTANCE - 1e-6);
    const clear = ways.map((way) => handleClearOfOthers(point, { x: way.x - point.x, y: way.y - point.y }, others)).find(isClear) ?? point;
    return [{ point: clear, handle: { key: "end-radius", className: "height-top slope-end", kind: "height" as const, x: clear.x, y: clear.y, title: t("transform.endRadius") } }];
  })();
  // The open ends of a bent tube (bentTubeEnds.ts): a dot on each, pulled along the tube. It slides outwards to keep
  // clear of the size handles, which stretch the whole body.
  const tubeEntries = (() => {
    if (!frame.singleShape) return [];
    const others = [bottom.nearLeft, bottom.nearRight, bottom.farRight, bottom.farLeft, mid.near, mid.right, mid.far, mid.left, heightPoint, liftPoint].filter((other) => other.visible);
    const ends = bentTubeEnds(frame.singleShape, shapes);
    const segmentCount = ends.length ? bentTubeSettings(frame.singleShape).segments.length : 0;
    return ends.map(({ key, point: world, way, segment }) => {
      const point = project(world);
      const outward = project(world.clone().addScaledVector(way, 10));
      const clear = handleClearOfOthers(point, { x: outward.x - point.x, y: outward.y - point.y }, others);
      if (clear.visible) others.push(clear);
      const segmentClass = segment !== null && segment < segmentCount ? ` tube-segment-${segment}` : "";
      return { point: clear, handle: { key, className: `height-top slope-end tube-end${segmentClass}`, kind: "height" as const, x: clear.x, y: clear.y, title: t(segment === null ? "prop.channelBranchLength" : "transform.tubeEnd") } };
    });
  })();
  const liftTargetAngle = THREE.MathUtils.radToDeg(
    Math.atan2(liftPoint.y - arrowBasePoint.y, liftPoint.x - arrowBasePoint.x),
  );
  const liftHandleAngle = liftTargetAngle - (showLowerLiftHandle ? 90 : -90);
  const centerPoint = project(frame.center);
  const widthLabel = formatMeasure(frame.width, accuracy);
  const depthLabel = formatMeasure(frame.depth, accuracy);
  const heightLabel = formatMeasure(frame.height, accuracy);
  const nearOut = zFootAxis;
  const farOut = zFootAxis.clone().multiplyScalar(-1);
  const rightOut = xFootAxis;
  const leftOut = xFootAxis.clone().multiplyScalar(-1);
  const heightHandleKey = showLowerHandles ? "bottom-height" : "top-height";
  const farHeightHandleKey = showLowerHandles ? "top-height" : "bottom-height";
  const liftHandleKey = showLowerLiftHandle ? "lower-shape" : "lift-shape";
  const liftAnchor = lift.pointAt(0);
  const liftTarget = lift.pointAt(lift.elevation);
  const liftLabel = formatMeasure(lift.elevation, accuracy);
  const liftCameraView = state.camera.position.clone().sub(frame.center);
  const liftOutward = new THREE.Vector3().crossVectors(lift.axis, liftCameraView).normalize();
  const liftDimensionOutward = liftOutward.lengthSq() > 0.5 ? liftOutward : rightOut;
  const makeFootprintDimensionMark = (handleKey: string, axis: "width" | "depth") => {
    if (axis === "width") {
      const useFarSide = handleKey.includes("far") || handleKey.includes("left");
      return makeDimensionMark(
        `${handleKey}-width`,
        handleKey,
        "width",
        widthLabel,
        useFarSide ? footprintWorld.farLeft : footprintWorld.nearLeft,
        useFarSide ? footprintWorld.farRight : footprintWorld.nearRight,
        useFarSide ? farOut : nearOut,
        project,
      );
    }
    const useLeftSide = handleKey.includes("left") || handleKey.includes("far");
    return makeDimensionMark(
      `${handleKey}-depth`,
      handleKey,
      "depth",
      depthLabel,
      useLeftSide ? footprintWorld.nearLeft : footprintWorld.nearRight,
      useLeftSide ? footprintWorld.farLeft : footprintWorld.farRight,
      useLeftSide ? leftOut : rightOut,
      project,
    );
  };
  const footprintHandleKeys = ["near-left", "near-right", "far-right", "far-left", "near-mid", "right-mid", "far-mid", "left-mid"];
  // A cylinder only has one horizontal measurement - its diameter - so every
  // handle shows that single mark instead of a separate width and depth line
  // (which used to appear together at a corner handle, and independently
  // editable at all, letting the two drift apart).
  // Lying on its side (Discussion #1838) such a body shows its length and its diameter, two marks again.
  // A screw hole, a sector or a curved arrow stored as an oval shows both its measures.
  const isCircularFootprint = !frame.lying && Boolean(frame.singleShape && staysRoundWhenSized(frame.singleShape) && !isOvalFootprint(frame.singleShape));
  const footprintDimensionMarks = Object.fromEntries(
    footprintHandleKeys.map((handleKey) => {
      if (isCircularFootprint) {
        return [handleKey, [makeFootprintDimensionMark(handleKey, "width")]];
      }
      const axes = new Set<"width" | "depth">();
      if (handleKey.includes("left") || handleKey.includes("right")) {
        axes.add("width");
      }
      if (handleKey.includes("near") || handleKey.includes("far")) {
        axes.add("depth");
      }
      return [handleKey, Array.from(axes).map((axis) => makeFootprintDimensionMark(handleKey, axis))];
    }),
  );
  // The height runs along the vertical edge that stands furthest right on the screen, outside the
  // body, not through its middle, where its number sits on the shape (DrJones, forum).
  let heightEdge: { low: THREE.Vector3; high: THREE.Vector3; outward: THREE.Vector3; screenX: number } | null = null;
  for (const [cornerX, cornerZ] of [[frame.min.x, frame.min.z], [frame.max.x, frame.min.z], [frame.max.x, frame.max.z], [frame.min.x, frame.max.z]]) {
    const low = framePoint(frame, cornerX, frame.min.y, cornerZ);
    const high = framePoint(frame, cornerX, frame.max.y, cornerZ);
    const screenX = project(low.clone().lerp(high, 0.5)).x;
    if (heightEdge && screenX <= heightEdge.screenX) continue;
    const outward = xFootAxis.clone().multiplyScalar(Math.sign(cornerX)).addScaledVector(zFootAxis, Math.sign(cornerZ));
    heightEdge = { low, high, outward: outward.lengthSq() > 1e-9 ? outward.normalize() : rightOut, screenX };
  }
  const heightMarkFor = (handleKey: string) => makeDimensionMark("height", handleKey, "height", heightLabel, heightEdge?.low ?? lowerCenterWorld, heightEdge?.high ?? upperCenterWorld, heightEdge?.outward ?? rightOut, project);
  // The height value stands at the edge, off the body (DrJones). Pulling the handle far from that edge - or zoomed
  // in so that the edge is out of view - left the value somewhere else or nowhere (#488), so it stands at the
  // handle too, above it (below, for the lower handle), and can be clicked and typed there as well.
  // Each of the two handles has its own pair: a height typed there keeps the face opposite that handle.
  const heightMarksFor = (handleKey: string, point: { x: number; y: number }): DimensionMark[] => {
    const heightMark = heightMarkFor(handleKey);
    const other = handleKey === heightHandleKey ? farHeightPoint : heightPoint;
    const awayY = Math.abs(point.y - other.y) > 1
      ? (point.y > other.y ? 30 : -30)
      : (handleKey === "bottom-height" ? 30 : -30);
    return [heightMark, {
      ...heightMark,
      key: "height-at-handle",
      labelOnly: true,
      labelX: point.x,
      labelY: point.y + awayY,
    }];
  };
  const dimensionMarks = {
    ...footprintDimensionMarks,
    [heightHandleKey]: heightMarksFor(heightHandleKey, heightPoint),
    [farHeightHandleKey]: heightMarksFor(farHeightHandleKey, farHeightPoint),
    [liftHandleKey]: [makeDimensionMark("elevation", liftHandleKey, "elevation", liftLabel, liftAnchor, liftTarget, liftDimensionOutward, project)],
  };
  // The rotation arrows have a frame of their own when they are to stay with the plate; the size handles keep the body's.
  const turn = (state.rotationArrowsOnPlate ? selectionFrameForShapes(shapes, selectedIds, activeWorkplane, true) : null) ?? frame;
  const turnX = turn.xAxis.clone().normalize();
  const turnY = turn.yAxis.clone().normalize();
  const turnZ = turn.zAxis.clone().normalize();
  const turnFootprintY = turn === frame ? footprintY : workplaneFootprintY(turn, activeWorkplane);
  const rotationSides = rotationHandleSidesForCamera(state, turn.center, turnX, turnZ);
  const sidePoint = (side: RotationHandleSide, y: number) => {
    if (side === "right") {
      return framePoint(turn, turn.max.x, y, 0);
    }
    if (side === "left") {
      return framePoint(turn, turn.min.x, y, 0);
    }
    if (side === "near") {
      return framePoint(turn, 0, y, turn.max.z);
    }
    return framePoint(turn, 0, y, turn.min.z);
  };
  const rotateLeftSource = project(sidePoint(rotationSides.x, turn.max.y));
  const rotateRightSource = project(sidePoint(rotationSides.z, turn.max.y));
  const rotateBottomSource = project(sidePoint(rotationSides.y, turnFootprintY));
  // With a pivot set, each wheel slides along its face onto the axis through
  // the pivot, so the wheel shows where the selection really turns.
  const customPivot = state.rotationPivot ?? null;
  const onPivotAxis = (faceCenter: THREE.Vector3, axis: THREE.Vector3) => (
    customPivot ? customPivot.clone().addScaledVector(axis, faceCenter.clone().sub(customPivot).dot(axis)) : faceCenter
  );
  const xFaceCenter = onPivotAxis(sidePoint(rotationSides.x, 0), turnX);
  const zFaceCenter = onPivotAxis(sidePoint(rotationSides.z, 0), turnZ);
  const yFaceCenter = onPivotAxis(framePoint(turn, 0, turnFootprintY, 0), turnY);
  const pivotScreen = customPivot ? project(customPivot) : null;
  const planeRadius = 154;
  const planeWorldStep = Math.max(0.1, cameraDistance * 0.01);
  const makePlaneView = (centerWorld: THREE.Vector3, uAxis: THREE.Vector3, vAxis: THREE.Vector3, axisVector: THREE.Vector3): RotationPlaneView => {
    const directionSign = rotationPlaneDirectionSign(axisVector, uAxis, vAxis);
    const screenCenter = project(centerWorld);
    const uOffset = uAxis.clone().multiplyScalar(planeWorldStep);
    const vOffset = vAxis.clone().multiplyScalar(planeWorldStep);
    const uStart = project(centerWorld.clone().sub(uOffset));
    const uEnd = project(centerWorld.clone().add(uOffset));
    const vStart = project(centerWorld.clone().sub(vOffset));
    const vEnd = project(centerWorld.clone().add(vOffset));
    const du = { x: (uEnd.x - uStart.x) / 2, y: (uEnd.y - uStart.y) / 2 };
    const dv = { x: (vEnd.x - vStart.x) / 2, y: (vEnd.y - vStart.y) / 2 };
    const longest = Math.max(Math.hypot(du.x, du.y), Math.hypot(dv.x, dv.y));
    if (!Number.isFinite(longest) || longest < 0.000001) {
      return { x: screenCenter.x, y: screenCenter.y, a: 1, b: 0, c: 0, d: 1, directionSign };
    }
    const scale = planeRadius / longest / 100;
    return {
      x: screenCenter.x,
      y: screenCenter.y,
      a: du.x * scale,
      b: du.y * scale,
      c: dv.x * scale,
      d: dv.y * scale,
      directionSign,
    };
  };
  const makeWheel = (centerWorld: THREE.Vector3) => {
    const screenCenter = project(centerWorld);
    return { x: screenCenter.x, y: screenCenter.y, radius: planeRadius };
  };
  const makeWorldPoint = (point: THREE.Vector3) => ({ x: point.x, y: point.y, z: point.z });
  const rotationWheels: Record<RotationAxis, { x: number; y: number; radius: number }> = {
    x: makeWheel(xFaceCenter),
    y: makeWheel(yFaceCenter),
    z: makeWheel(zFaceCenter),
  };
  const rotationPlaneCenters: Record<RotationAxis, { x: number; y: number; z: number }> = {
    x: makeWorldPoint(xFaceCenter),
    y: makeWorldPoint(yFaceCenter),
    z: makeWorldPoint(zFaceCenter),
  };
  const rotationPlanes: Record<RotationAxis, RotationPlaneView> = {
    x: makePlaneView(xFaceCenter, turnZ, turnY, turnX),
    y: makePlaneView(yFaceCenter, turnX, turnZ, turnY),
    // Counted as the turn itself is, against the inside z (turnArrowVector).
    z: makePlaneView(zFaceCenter, turnX, turnY, turnArrowVector("z", turn)),
  };

  // The side handles carry the colour of the direction they pull in, as the arrows beside them have it (Discussion #3013).
  const quarterTurned = frameQuarterTurned(frame, moveWorkplane ?? activeWorkplane);
  const widthColour = sizeDimensionAxis("width", quarterTurned);
  const depthColour = sizeDimensionAxis("depth", quarterTurned);
  const handles = [
    { point: bottom.nearLeft, handle: { key: "near-left", className: "corner", kind: "scale" as const, x: bottom.nearLeft.x, y: bottom.nearLeft.y, title: t("transform.resize") } },
    { point: bottom.nearRight, handle: { key: "near-right", className: "corner", kind: "scale" as const, x: bottom.nearRight.x, y: bottom.nearRight.y, title: t("transform.resize") } },
    { point: bottom.farRight, handle: { key: "far-right", className: "corner", kind: "scale" as const, x: bottom.farRight.x, y: bottom.farRight.y, title: t("transform.resize") } },
    { point: bottom.farLeft, handle: { key: "far-left", className: "corner", kind: "scale" as const, x: bottom.farLeft.x, y: bottom.farLeft.y, title: t("transform.resize") } },
    { point: mid.near, handle: { key: "near-mid", className: `edge dark axis-${depthColour}`, kind: "scale" as const, x: mid.near.x, y: mid.near.y, title: t("transform.resize") } },
    { point: mid.right, handle: { key: "right-mid", className: `edge dark axis-${widthColour}`, kind: "scale" as const, x: mid.right.x, y: mid.right.y, title: t("transform.resize") } },
    { point: mid.far, handle: { key: "far-mid", className: `edge dark axis-${depthColour}`, kind: "scale" as const, x: mid.far.x, y: mid.far.y, title: t("transform.resize") } },
    { point: mid.left, handle: { key: "left-mid", className: `edge dark axis-${widthColour}`, kind: "scale" as const, x: mid.left.x, y: mid.left.y, title: t("transform.resize") } },
    { point: heightPoint, handle: { key: heightHandleKey, className: "height-top axis-z", kind: "height" as const, x: heightPoint.x, y: heightPoint.y, title: t("transform.height") } },
    { point: bulgePoint, handle: { key: bulgeKey, className: "height-top slope-end", kind: "height" as const, x: bulgePoint.x, y: bulgePoint.y, title: t(bulgeKey === "bulge-bottom" ? "transform.bulgeBottom" : "transform.bulgeTop") } },
    { point: slopePoint, handle: { key: "slope-end", className: "height-top slope-end", kind: "height" as const, x: slopePoint.x, y: slopePoint.y, title: t("transform.slope") } },
    { point: narrowPoint, handle: { key: "narrow-end", className: "height-top slope-end", kind: "height" as const, x: narrowPoint.x, y: narrowPoint.y, title: t("transform.narrow") } },
    ...cornerEntries,
    ...endEntries,
    ...tubeEntries,
    { point: liftPoint, handle: { key: liftHandleKey, className: showLowerLiftHandle ? "height-lift lower" : "height-lift", kind: "lift" as const, x: liftPoint.x, y: liftPoint.y, title: t("transform.lift"), angle: liftHandleAngle } },
  ].filter(({ point, handle }) => point.visible && !endOnHandles.has(handle.key)).map(({ handle }) => handle);
  const rotationChromeVisible = !cameraInsideSelection && centerPoint.visible;
  // Each arrow is a piece of the circle its axis turns on, built in space so it sits in perspective on the selection.
  const rotateArrowHandle = (
    key: string,
    className: string,
    axisVector: THREE.Vector3,
    faceCenter: THREE.Vector3,
    sideWorld: THREE.Vector3,
    fallbackRadial: THREE.Vector3,
  ) => {
    const offset = sideWorld.clone().sub(faceCenter);
    const radial = offset.clone().addScaledVector(axisVector, -offset.dot(axisVector));
    const radialLength = radial.length();
    const direction = radialLength > 1e-6 ? radial.clone().divideScalar(radialLength) : fallbackRadial.clone();
    const base = faceCenter.clone().addScaledVector(direction, radialLength);
    const tangent = new THREE.Vector3().crossVectors(axisVector, direction);
    const step = Math.max(0.1, cameraDistance * 0.01);
    const origin = project(base);
    const screenPerWorld = Math.max(
      0.0001,
      ...[direction, tangent, axisVector].map((vector) => {
        const moved = project(base.clone().addScaledVector(vector, step));
        return Math.hypot(moved.x - origin.x, moved.y - origin.y) / step;
      }),
    );
    // Far enough out to clear the dimension labels, and big enough to hit without touching one (#898).
    const mid = base.clone().addScaledVector(direction, 38 / screenPerWorld);
    const arrow = rotateHandleArrow(
      (point) => {
        const screen = project(new THREE.Vector3(point.x, point.y, point.z));
        return { x: screen.x, y: screen.y };
      },
      mid,
      direction,
      axisVector,
      (36 / screenPerWorld) * 0.6,
    );
    return { key, className, x: arrow.x, y: arrow.y, baseX: origin.x, baseY: origin.y, arc: arrow.arc, heads: arrow.heads };
  };
  // Which mid-edge handle sits on the side of the shape currently facing the
  // camera - same sign convention as showLowerHandles above, so always-visible
  // dimension labels land on a readable, visible face. A selection of several bodies shows its
  // box's marks too, as a group of them does (#1574).
  const cameraView = state.camera.position.clone().sub(frame.center);
  const widthMidHandleKey = cameraView.dot(xFootAxis) >= 0 ? "right-mid" : "left-mid";
  const depthMidHandleKey = cameraView.dot(zFootAxis) >= 0 ? "near-mid" : "far-mid";
  const alwaysVisibleDimensionKeys = dimensionsAlwaysVisible
    ? alwaysVisibleDimensionKeysFor(isCircularFootprint, lift.elevation, { width: widthMidHandleKey, depth: depthMidHandleKey, height: heightHandleKey, lift: liftHandleKey })
    : [];
  // The sizes pinned on the lone selected body (Discussion #2458), or on the box round several (Discussion #2464), stay
  // on screen, like the always-visible ones.
  const pinnedAxes: PinnedSizeAxis[] = frame.singleShape && selectedIds.length === 1
    ? pinnedSizesOf(frame.singleShape)
    : selectedIds.length > 1 ? selectionPinnedAxes(shapes, selectedIds) : [];
  const pinnedDimensionKeys = pinnedAxes
    .filter((axis) => axis !== "inner" && !(isCircularFootprint && axis === "depth"))
    .map((axis) => (axis === "width" ? widthMidHandleKey : axis === "depth" ? depthMidHandleKey : heightHandleKey));
  const visibleSizeBoxes = [...new Set([...alwaysVisibleDimensionKeys, ...pinnedDimensionKeys])]
    .flatMap((key) => (dimensionMarks[key] ?? []).filter((mark) => !mark.labelOnly))
    .map((mark) => {
      const leftHalf = Math.max(43, 15 + 7.4 * mark.label.length) / 2;
      const rightExtent = mark.axis === "width" || mark.axis === "depth" || mark.axis === "height" ? pinShiftPx(mark.label) + 11 : leftHalf;
      return { left: mark.labelX - leftHalf, right: mark.labelX + rightExtent, top: mark.labelY - 13, bottom: mark.labelY + 13 };
    });
  // On a thin body two of them would stand on each other: they keep apart (#2020), and clear covering size boxes.
  const rotateHandles = rotationChromeVisible ? withRotateArrowRooms(spreadRotateArrows(clearRotateArrowsOfSizeBoxes([
    rotateLeftSource.visible ? rotateArrowHandle("rotate-left", "screen-left axis-x", turnX, xFaceCenter, sidePoint(rotationSides.x, turn.max.y), turnY) : null,
    rotateRightSource.visible ? rotateArrowHandle("rotate-right", "screen-right axis-y", turnZ, zFaceCenter, sidePoint(rotationSides.z, turn.max.y), turnY) : null,
    rotateBottomSource.visible ? rotateArrowHandle("rotate-bottom", "screen-bottom axis-z", turnY, yFaceCenter, sidePoint(rotationSides.y, turnFootprintY), turnX) : null,
  ].filter((handle): handle is NonNullable<typeof handle> => Boolean(handle)), visibleSizeBoxes).map(({ key, className, x, y, arc, heads }) => ({ key, className, x, y, arc, heads })))) : [];
  // The X and Y arrows (Discussion #1434) stand round the point the lift arrow starts from. Each axis is measured against a
  // step across the view: one seen end on gets no arrow. Placed by what is in view (Discussion #2978) they need neither the
  // middle of the selection in front of the camera nor the camera outside its box, as the turn arrows do.
  const slideChromeVisible = rotationChromeVisible || Boolean(anchorInView) || Boolean(heldArrows);
  const cameraRight = new THREE.Vector3(1, 0, 0).applyQuaternion(state.camera.quaternion);
  const acrossScreen = project(arrowBaseWorld.clone().addScaledVector(cameraRight, arrowWorldStep));
  const acrossLength = Math.hypot(acrossScreen.x - arrowBasePoint.x, acrossScreen.y - arrowBasePoint.y);
  const slideHandles = slideChromeVisible && arrowBasePoint.visible && acrossLength > 1e-6
    ? slideArrowLayout(
        arrowBasePoint,
        SLIDE_AXES.map((axis) => {
          const vector = slideAxisVector(moveWorkplane ?? activeWorkplane, axis);
          const tip = project(arrowBaseWorld.clone().add(new THREE.Vector3(vector.x, vector.y, vector.z).multiplyScalar(arrowWorldStep)));
          const dx = tip.x - arrowBasePoint.x;
          const dy = tip.y - arrowBasePoint.y;
          const foreshortening = tip.visible ? Math.hypot(dx, dy) / acrossLength : 0;
          // One that is there stays while a drag runs: close up, a short way turns its axis towards the camera, and a button
          // taken out of the page under the pointer never hears it let go.
          const held = arrowsHeldBy?.slideHandles.some((handle) => handle.key === SLIDE_HANDLE_KEYS[axis]);
          return { axis, dx, dy, foreshortening: held ? Math.max(foreshortening, SLIDE_ARROW_MIN_FORESHORTENING) : foreshortening };
        }),
        liftPoint.visible ? { x: liftPoint.x - arrowBasePoint.x, y: liftPoint.y - arrowBasePoint.y } : null,
      ).map((placement) => ({
        key: SLIDE_HANDLE_KEYS[placement.axis],
        className: `axis-${placement.axis}`,
        x: placement.x,
        y: placement.y,
        angle: placement.angle,
        title: t(placement.axis === "x" ? "transform.slideX" : "transform.slideY"),
      }))
    : arrowsHeldBy?.slideHandles ?? [];

  // The height handle of the face turned away (Discussion #2710): from above the underside's, which pulls the bottom while the top
  // stays, from below the top's. Every other handle goes before it. One that is there stays there while a drag runs: taken
  // out of the page under the pointer, a body pulled thin would never hear the button let go.
  const farHeightSpot = farHeightPoint.visible
    ? farHeightHandlePoint(farHeightPoint, heightPoint, [
        ...handles,
        ...rotateHandles.map(({ x, y }) => ({ x, y, room: 30 })),
        ...slideHandles.map(({ x, y }) => ({ x, y, room: 30 })),
      ])
    : null;
  const previous = overlayRef.current;
  const farHeightHeld = keepVisibleDuringInteraction
    && previous?.id === frame.ids.join("|")
    && previous.handles.some((handle) => handle.key === farHeightHandleKey);
  const farHeightDrawn = farHeightSpot ?? (farHeightHeld ? farHeightPoint : null);
  if (farHeightDrawn) {
    dimensionMarks[farHeightHandleKey] = heightMarksFor(farHeightHandleKey, farHeightDrawn);
    // Beside the near one and always the top before the underside: a view tipped over the level during a drag makes the near one
    // the far one, and a button moved in the page loses the pointer it holds. The style sheet puts the far one below the others.
    // Their place is right after the size handles, also once the near one has left the view.
    const afterSizes = handles.findIndex((handle) => handle.kind !== "scale");
    const start = afterSizes < 0 ? handles.length : afterSizes;
    const place = handles[start]?.key === heightHandleKey && farHeightHandleKey === "bottom-height" ? start + 1 : start;
    handles.splice(place, 0, { key: farHeightHandleKey, className: "height-top axis-z height-far", kind: "height" as const, x: farHeightDrawn.x, y: farHeightDrawn.y, title: t("transform.height") });
  }

  const next = {
    id: frame.ids.join("|"),
    width: rect.width,
    height: rect.height,
    guides: [],
    handles,
    rotateHandles,
    slideHandles,
    arrowPlace: { shift: { x: arrowShift.x, y: arrowShift.y, z: arrowShift.z }, liftOffset: liftArrowOffset, near: heldArrows ? heldArrows.near : liftArrowOffset < liftOffset },
    dimensions: dimensionMarks,
    sizeFields: frameSizeFields(frame),
    quarterTurned,
    alwaysVisibleDimensionKeys,
    pinnedDimensionKeys,
    boreMark: boreMarkClearOfChrome(
      frame.singleShape?.id ?? "",
      frame.singleShape && selectedIds.length === 1 ? boreDimensionMark("inner-bore", frame.singleShape, frame, accuracy, state.camera.position, { x: rotationSides.x === "right" ? -1 : 1, z: rotationSides.z === "near" ? -1 : 1 }, project) : null,
      [
        ...handles.map((handle) => ({ x: handle.x, y: handle.y, halfWidth: 16, halfHeight: 16 })),
        ...rotateHandles.map((handle) => ({ x: handle.x, y: handle.y, halfWidth: 26, halfHeight: 26 })),
        ...slideHandles.map((handle) => ({ x: handle.x, y: handle.y, halfWidth: 20, halfHeight: 20 })),
        // The sizes that stand with it: the always-visible and pinned ones.
        ...[...new Set([...alwaysVisibleDimensionKeys, ...pinnedDimensionKeys])].flatMap((key) => dimensionMarks[key] ?? []).map((mark) => ({ x: mark.labelX, y: mark.labelY, halfWidth: 58, halfHeight: 16 })),
      ],
      rect.width,
      rect.height,
    ),
    rotationWheel: rotationWheels.y,
    rotationWheels,
    rotationPlaneCenters,
    rotationPlanes,
    pivotMarker: pivotScreen?.visible ? { x: pivotScreen.x, y: pivotScreen.y } : null,
  };

  if (updateDomImmediately) {
    updateTransformOverlayDom(state, next);
  }
  updateTransformOverlayIfChanged(overlayRef, setOverlay, next);
}

/**
 * The bore of a round tube or ring as a size across its top (Discussion #2458, BigToyBox): the line runs across the opening on a
 * diagonal, on the face the camera sees, its number off towards the corner named: the slide arrows and the lift arrow lie along the
 * axes and the rotate handles at the middle of the sides, so a diagonal keeps clear of them. Null for any other body, and for one lying on its side, whose top is not the opening.
 */
function boreDimensionMark(
  key: string,
  shape: WorkplaneShape,
  frame: NonNullable<ReturnType<typeof selectionFrameForShapes>>,
  accuracy: MeasurementAccuracy,
  cameraPosition: THREE.Vector3,
  corner: { x: 1 | -1; z: 1 | -1 },
  project: (point: THREE.Vector3) => { x: number; y: number; visible?: boolean },
): DimensionMark | null {
  const bore = frame.lying ? null : pinnableBoreDiameter(shape);
  if (bore === null) return null;
  const xAxis = frame.xAxis.clone().normalize();
  const zAxis = frame.zAxis.clone().normalize();
  const centreX = (frame.min.x + frame.max.x) / 2;
  const centreZ = (frame.min.z + frame.max.z) / 2;
  // The opening on the side the camera sees: from below, that is the bottom face.
  // Leave the pipe bore measure out at a bell rim (where the visible opening is the wider bell socket),
  // while keeping pinning bound to the pipe's bore.
  const seeingMin = cameraPosition.clone().sub(frame.center).dot(frame.yAxis) < 0;
  const localUp = new THREE.Vector3(0, shape.mirrorY ? -1 : 1, 0).applyQuaternion(quaternionForShape(shape));
  const boreY = tubeBoreMarkY(shape, frame.min.y, frame.max.y, seeingMin, localUp.dot(frame.yAxis) >= 0);
  if (boreY === null) return null;
  const mark = makeDimensionMark(
    key,
    "inner-bore",
    "width",
    formatMeasure(bore, accuracy),
    framePoint(frame, centreX - (bore / 2) * Math.SQRT1_2 * -corner.z, boreY, centreZ - (bore / 2) * Math.SQRT1_2 * corner.x),
    framePoint(frame, centreX + (bore / 2) * Math.SQRT1_2 * -corner.z, boreY, centreZ + (bore / 2) * Math.SQRT1_2 * corner.x),
    xAxis.multiplyScalar(corner.x).addScaledVector(zAxis, corner.z),
    project,
  );
  return [mark.labelX, mark.labelY].every(Number.isFinite) ? mark : null;
}

/** Where the number stood last, from its first place: it stays there while that is clear, so it does not jump on a small turn of the camera. */
let boreNumberOffset = { x: 0, y: 0 };
let boreNumberOwner = "";

/**
 * The bore's number and pin, moved off the handles and sizes of the selected body: its place is the same point the slide and lift arrows
 * start from, and which of them stand near depends on the view, so no fixed side stays clear. The rails stay on the bore; only the number moves,
 * to the nearest of a few places round it that touches none of them.
 */
function boreMarkClearOfChrome(
  ownerId: string,
  mark: DimensionMark | null,
  obstacles: Array<{ x: number; y: number; halfWidth: number; halfHeight: number }>,
  width: number,
  height: number,
): DimensionMark | null {
  // Another body, or none, starts from the first place again.
  if (!mark || ownerId !== boreNumberOwner) {
    boreNumberOffset = { x: 0, y: 0 };
    boreNumberOwner = mark ? ownerId : "";
  }
  if (!mark) return null;
  // The number and, to the right of it, its pin (see pinShiftPx).
  const left = Math.max(43, 15 + 7.4 * mark.label.length) / 2;
  const right = pinShiftPx(mark.label) + 11;
  const hits = (x: number, y: number) =>
    x - left < 0 || x + right > width || y - 16 < 0 || y + 16 > height
    || obstacles.some((box) => Math.abs(box.x - (x + (right - left) / 2)) < box.halfWidth + (left + right) / 2 && Math.abs(box.y - y) < box.halfHeight + 16);
  const at = (offset: { x: number; y: number }) => ({ x: mark.labelX + offset.x, y: mark.labelY + offset.y });
  const kept = at(boreNumberOffset);
  if (!hits(kept.x, kept.y)) return boreNumberOffset.x === 0 && boreNumberOffset.y === 0 ? mark : { ...mark, labelX: kept.x, labelY: kept.y };
  for (const distance of [0, 28, 46, 66, 90, 120]) {
    for (let step = 0; step < (distance === 0 ? 1 : 8); step += 1) {
      const angle = (step * Math.PI) / 4;
      const offset = { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
      const place = at(offset);
      if (hits(place.x, place.y)) continue;
      boreNumberOffset = offset;
      return distance === 0 ? mark : { ...mark, labelX: place.x, labelY: place.y };
    }
  }
  return mark;
}

/**
 * One pinned size of a body that is not selected (Discussion #2458): the rails and the number, with the body it belongs
 * to. A part inside a closed group carries the ids from the group down to it (Discussion #2464), and the overall size of
 * several bodies their ids.
 */
export type PinnedSizeMark = DimensionMark & { shapeId: string; pinAxis: PinnedSizeAxis; quarterTurned?: boolean; partPath?: string[]; selectionIds?: string[]; selectionKey?: string };

export type PinnedSizeOverlayState = { width: number; height: number; marks: PinnedSizeMark[] };

/** The parts of a closed group as they stand in the world, kept while the group stays as it is: drawn on every frame. */
const restoredPartsCache = new WeakMap<WorkplaneShape, { revision: number; parts: WorkplaneShape[] }>();

function restoredParts(group: WorkplaneShape) {
  const cached = restoredPartsCache.get(group);
  // With each kernel anew: the group's size may have been measured by a part's stand-in.
  const revision = manifoldRevision();
  if (cached?.revision === revision) return cached.parts;
  // A hidden group's own flag is not handed down: restoreGroupedChildren stamps it on every part.
  const parts = measuredForView(() => restoreGroupedChildren(group.hidden ? { ...group, hidden: false } : group));
  restoredPartsCache.set(group, { revision, parts });
  return parts;
}

/**
 * The parts with pinned sizes inside a closed group, however deep, as they stand in the world, with the ids from the
 * group down to each. The parts restored into the world get new ids, so the path takes those the group keeps.
 */
function pinnedGroupParts(group: WorkplaneShape, kept: WorkplaneShape = group, path: string[] = []): Array<{ part: WorkplaneShape; parts: WorkplaneShape[]; path: string[] }> {
  if (!groupHasPinnedParts(kept)) return [];
  const parts = restoredParts(group);
  return parts.flatMap((part, index) => {
    const original = kept.groupedShapes?.[index];
    // A part hidden in the group is no part of its body.
    if (!original || part.hidden) return [];
    const at = [...path, original.id];
    const own = pinnedSizesOf(original).length > 0 ? [{ part, parts, path: at }] : [];
    return [...own, ...(original.groupedShapes?.length ? pinnedGroupParts(part, original, at) : [])];
  });
}

/**
 * The pinned sizes of every body that has some, of the parts inside closed groups that have some (Discussion #2464),
 * and the overall sizes pinned on selections of several bodies. The selected body's or selection's own overlay shows
 * them too (see pinnedDimensionKeys), so the viewport leaves its marks out while that overlay is up. Each size stands
 * on the side facing the camera, as the always-visible ones do.
 */
export function computePinnedSizeOverlay(
  state: ThreeState,
  shapes: WorkplaneShape[],
  accuracy: MeasurementAccuracy,
  workplane: PlacementWorkplane,
): PinnedSizeOverlayState | null {
  const visible = shapes.filter((shape) => !shape.hidden);
  const pinned = visible.filter((shape) => pinnedSizesOf(shape).length > 0);
  const groups = visible.filter((shape) => shape.groupedShapes?.length && groupHasPinnedParts(shape));
  const selections = livePinnedSelections(shapes);
  if (pinned.length === 0 && groups.length === 0 && selections.length === 0) return null;
  const rect = viewScreenSize(state);
  state.camera.updateMatrixWorld();
  const flatView = state.camera instanceof THREE.OrthographicCamera;
  const project = (point: THREE.Vector3) => {
    const cameraSpace = point.clone().applyMatrix4(state.camera.matrixWorldInverse);
    const projected = cameraSpace.clone().applyMatrix4(state.camera.projectionMatrix);
    return transformOverlayScreenPoint(projected, flatView ? -1 : cameraSpace.z, rect.width, rect.height);
  };
  const viewProjection = new THREE.Matrix4().multiplyMatrices(state.camera.projectionMatrix, state.camera.matrixWorldInverse);
  const marks: PinnedSizeMark[] = [];
  const addFrame = (key: string, frame: SelectionFrame, axes: readonly PinnedSizeAxis[], owner: Pick<PinnedSizeMark, "shapeId" | "partPath" | "selectionIds" | "selectionKey">) => {
    // A body outside the view, or behind the camera, has no marks: they would land mirrored on the screen.
    const inView = transformBoundsIntersectClipVolume(selectionFrameCorners(frame).map((corner) => {
      const clip = new THREE.Vector4(corner.x, corner.y, corner.z, 1).applyMatrix4(viewProjection);
      return { x: clip.x, y: clip.y, z: clip.z, w: clip.w };
    }));
    if (!inView) return;
    const xAxis = frame.xAxis.clone().normalize();
    const zAxis = frame.zAxis.clone().normalize();
    const cameraView = state.camera.position.clone().sub(frame.center);
    const nearSide = cameraView.dot(zAxis) >= 0;
    const rightSide = cameraView.dot(xAxis) >= 0;
    // A part inside a group is mostly inside its body, a hole all the way: its width and depth stand on the face the
    // camera sees, top or bottom, where its outline shows, not on the plate deep down (Discussion #2464).
    const footprintY = owner.partPath ? (cameraView.dot(frame.yAxis.clone().normalize()) >= 0 ? frame.max.y : frame.min.y) : workplaneFootprintY(frame, workplane);
    const circular = !frame.lying && Boolean(frame.singleShape && staysRoundWhenSized(frame.singleShape) && !isOvalFootprint(frame.singleShape));
    const quarterTurned = frameQuarterTurned(frame, workplane);
    const add = (pinAxis: Exclude<PinnedSizeAxis, "inner">, label: number, from: THREE.Vector3, to: THREE.Vector3, outward: THREE.Vector3) => {
      const mark = makeDimensionMark(`${key}-${pinAxis}`, `pinned-${pinAxis}`, pinAxis, formatMeasure(label, accuracy), from, to, outward, project);
      if ([mark.labelX, mark.labelY].every(Number.isFinite)) marks.push({ ...mark, ...owner, pinAxis, quarterTurned });
    };
    for (const axis of axes) {
      if (axis === "inner") {
        const bore = frame.singleShape ? boreDimensionMark(`${key}-inner`, frame.singleShape, frame, accuracy, state.camera.position, { x: 1, z: nearSide ? -1 : 1 }, project) : null;
        if (bore) marks.push({ ...bore, ...owner, pinAxis: "inner", quarterTurned });
      } else if (axis === "width") {
        const z = nearSide ? frame.max.z : frame.min.z;
        add("width", frame.width, framePoint(frame, frame.min.x, footprintY, z), framePoint(frame, frame.max.x, footprintY, z), zAxis.clone().multiplyScalar(nearSide ? 1 : -1));
      } else if (axis === "depth" && !circular) {
        const x = rightSide ? frame.max.x : frame.min.x;
        add("depth", frame.depth, framePoint(frame, x, footprintY, frame.max.z), framePoint(frame, x, footprintY, frame.min.z), xAxis.clone().multiplyScalar(rightSide ? 1 : -1));
      } else if (axis === "height") {
        // The vertical edge standing furthest right on the screen, outside the body, as the selected body's height does.
        let edge: { low: THREE.Vector3; high: THREE.Vector3; outward: THREE.Vector3; screenX: number } | null = null;
        for (const [cornerX, cornerZ] of [[frame.min.x, frame.min.z], [frame.max.x, frame.min.z], [frame.max.x, frame.max.z], [frame.min.x, frame.max.z]]) {
          const low = framePoint(frame, cornerX, frame.min.y, cornerZ);
          const high = framePoint(frame, cornerX, frame.max.y, cornerZ);
          const screenX = project(low.clone().lerp(high, 0.5)).x;
          if (edge && screenX <= edge.screenX) continue;
          const outward = xAxis.clone().multiplyScalar(Math.sign(cornerX)).addScaledVector(zAxis, Math.sign(cornerZ));
          edge = { low, high, outward: outward.lengthSq() > 1e-9 ? outward.normalize() : xAxis.clone(), screenX };
        }
        if (edge) add("height", frame.height, edge.low, edge.high, edge.outward);
      }
    }
  };
  for (const shape of pinned) {
    const frame = selectionFrameForShapes(shapes, [shape.id], workplane);
    if (frame) addFrame(`pinned-${shape.id}`, frame, pinnedSizesOf(shape), { shapeId: shape.id });
  }
  // The parts of a closed group keep their pinned sizes, a hole's diameter among them (Discussion #2464).
  for (const group of groups) {
    for (const { part, parts, path } of pinnedGroupParts(group)) {
      const frame = selectionFrameForShapes(parts, [part.id], workplane);
      if (frame) addFrame(`pinned-${group.id}-${path.join("-")}`, frame, pinnedSizesOf(part), { shapeId: group.id, partPath: path });
    }
  }
  // The box round several bodies whose overall size was pinned while they were selected together (Discussion #2464).
  for (const selection of selections) {
    const frame = selectionFrameForShapes(shapes, selection.ids, workplane);
    if (frame) addFrame(`pinned-selection-${selection.key}`, frame, selection.axes, { shapeId: selection.ids[0], selectionIds: selection.ids, selectionKey: selection.key });
  }
  return marks.length > 0 ? { width: rect.width, height: rect.height, marks } : null;
}

// The exact box of a drawn surface, kept until it moves or changes: the align overlay asks for
// it on every frame, and walking every point of a large mesh each time would stall the view.
export const drawnSurfaceBoundsCache = new WeakMap<THREE.Mesh, { key: string; box: THREE.Box3 }>();

export function drawnSurfaceBounds(mesh: THREE.Mesh) {
  const key = `${mesh.geometry.uuid}:${mesh.matrixWorld.elements.join(",")}`;
  const cached = drawnSurfaceBoundsCache.get(mesh);
  if (cached?.key === key) return cached.box;
  const box = new THREE.Box3().expandByObject(mesh, true);
  drawnSurfaceBoundsCache.set(mesh, { key, box });
  return box;
}

/** The box round the surfaces drawn for these shapes, in the world; null when none is drawn. */
export function drawnShapesBounds(state: ThreeState, ids: string[]): THREE.Box3 | null {
  const bounds = new THREE.Box3();
  ids.forEach((id) => {
    const object = findShapeObject(state, id);
    if (!object) return;
    object.updateWorldMatrix(true, true);
    object.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.shapeSurface && child.visible) bounds.union(drawnSurfaceBounds(child));
    });
  });
  return bounds.isEmpty() ? null : bounds;
}

/** How far, in screen pixels, the equal-gaps dot of an axis stands out from the middle dot of its line. */
const ALIGN_SPREAD_OFFSET = 26;
/** A handle closer than this to the edge of the view counts as out of sight. */
const ALIGN_VIEW_MARGIN = 10;
/** The view cube and the camera buttons cover the view up to here on the left; handles there count as out of sight too. */
const ALIGN_LEFT_BAR = 118;
/** Handles slid into view keep clear of the status message with the tool's explanation (top, four lines in German) and
 *  of the switches of the align tool with the bar below them (bottom). */
const ALIGN_SLIDE_INSET = { top: 132, lowTop: 64, bottom: 124 };

export function syncAlignOverlay(
  state: ThreeState,
  shapes: WorkplaneShape[],
  selectedIds: string[],
  alignMode: boolean,
  alignAnchorId: string | null,
  statuses: AlignHandleStatus[],
  overlayRef: MutableRefObject<AlignOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<AlignOverlayState | null>>,
) {
  const clear = () => {
    if (overlayRef.current) {
      overlayRef.current = null;
      setOverlay(null);
    }
  };

  if (!alignMode || selectedIds.length < 2) {
    clear();
    return;
  }

  // With a workplane set on a face the handles stand on its axes, on the box the editor measured (#232).
  const info = state.alignFrameInfo ?? null;
  const selectedFrame = info ? null : selectionFrameForShapes(shapes, selectedIds);
  const anchorFrame = !info && alignAnchorId && selectedIds.includes(alignAnchorId) ? selectionFrameForShapes(shapes, [alignAnchorId]) : null;
  const frame = anchorFrame ?? selectedFrame;
  if (!info && !frame) {
    clear();
    return;
  }

  const rect = viewScreenSize(state);
  state.camera.updateMatrixWorld();
  const corners = info
    ? cuboidCorners(info.bounds, info.axes).map((corner) => new THREE.Vector3(corner.x, corner.y, corner.z))
    : selectionFrameCorners(frame!);
  // The flat view draws what is behind its camera too: nothing there is out of sight. Close up, in the
  // perspective view, one corner of the selection can come to lie at or behind the camera while the
  // handles are still in front of it; one such corner used to take all nine handles away (#486), so each
  // handle is judged by its own place.
  const nearPlane = state.camera instanceof THREE.PerspectiveCamera ? state.camera.near : -Infinity;
  const project = (point: THREE.Vector3) => {
    const cameraSpace = point.clone().applyMatrix4(state.camera.matrixWorldInverse);
    if (cameraSpace.z > -nearPlane * 1.5) return null;
    const projected = point.clone().project(state.camera);
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y)) return null;
    return {
      x: ((projected.x + 1) / 2) * rect.width,
      y: ((1 - projected.y) / 2) * rect.height,
    };
  };
  // The handles stand where the parts will line up: at the box round what is drawn, as the
  // alignment measures it. The corners of a turned part's own box stick out past a cylinder or
  // a star, so handles placed there promised an edge the parts then did not move to (#187).
  // While a handle shows its preview the parts are drawn where they would go; the handles must not
  // follow them there, or they jump from under the pointer, the preview ends, they jump back, and
  // so on (#235). So they keep the box the parts had before the preview.
  const boundsIds = anchorFrame && alignAnchorId ? [alignAnchorId] : selectedIds;
  const boundsKey = boundsIds.join(",");
  const cached = state.alignBoundsCache;
  const drawn = info ? null : state.alignPreviewActive && cached && cached.key === boundsKey && cached.shapes === shapes
    ? cached.bounds
    : drawnShapesBounds(state, boundsIds);
  if (!info && !state.alignPreviewActive) state.alignBoundsCache = { key: boundsKey, shapes, bounds: drawn };
  // The min and max of the box along each axis: the world's, or the workplane's.
  const worldMinY = info ? info.bounds.minY : drawn ? drawn.min.y : Math.min(...corners.map((corner) => corner.y));
  const worldMaxY = info ? info.bounds.maxY : drawn ? drawn.max.y : Math.max(...corners.map((corner) => corner.y));
  const worldMinX = info ? info.bounds.minX : drawn ? drawn.min.x : Math.min(...corners.map((corner) => corner.x));
  const worldMaxX = info ? info.bounds.maxX : drawn ? drawn.max.x : Math.max(...corners.map((corner) => corner.x));
  const worldMinZ = info ? info.bounds.minZ : drawn ? drawn.min.z : Math.min(...corners.map((corner) => corner.z));
  const worldMaxZ = info ? info.bounds.maxZ : drawn ? drawn.max.z : Math.max(...corners.map((corner) => corner.z));
  // A point at (x, y, z) measured along the axes in use.
  const at = (x: number, y: number, z: number) => {
    if (!info) return new THREE.Vector3(x, y, z);
    const point = pointAlongAxes(info.axes, x, y, z);
    return new THREE.Vector3(point.x, point.y, point.z);
  };
  const worldCenterX = (worldMinX + worldMaxX) / 2;
  const worldCenterY = (worldMinY + worldMaxY) / 2;
  const worldCenterZ = (worldMinZ + worldMaxZ) / 2;
  const offset = ALIGN_HANDLE_OFFSET;
  const statusByKey = new Map(statuses.map((status) => [`${status.axis}:${status.target}`, status]));

  // The three handles of an axis, minimum, middle and maximum, stand on one line. Where they land close
  // together on the screen they are pushed apart (alignHandleSpread.ts), so each can still be picked.
  // Each axis lists the sides of the box its line can stand on, the usual one first: where that one is out of
  // sight, another one takes over (alignHandlePlacement.ts, #3318). `shift` is how far the line stands beside the box.
  type Triple = AlignTriple<THREE.Vector3>;
  const minX = (shift: number) => worldMinX - shift;
  const maxX = (shift: number) => worldMaxX + shift;
  const minZ = (shift: number) => worldMinZ - shift;
  const maxZ = (shift: number) => worldMaxZ + shift;
  const alongX = (y: number, z: (shift: number) => number) => (shift: number): Triple => [at(worldMinX, y, z(shift)), at(worldCenterX, y, z(shift)), at(worldMaxX, y, z(shift))];
  const alongZ = (y: number, x: (shift: number) => number) => (shift: number): Triple => [at(x(shift), y, worldMinZ), at(x(shift), y, worldCenterZ), at(x(shift), y, worldMaxZ)];
  const alongY = (x: (shift: number) => number, z: (shift: number) => number) => (shift: number): Triple => [at(x(shift), worldMinY, z(shift)), at(x(shift), worldCenterY, z(shift)), at(x(shift), worldMaxY, z(shift))];
  const groups: Array<{ axis: AlignAxis; sides: Array<(shift: number) => Triple>; along: THREE.Vector3 }> = [
    { axis: "x", sides: [alongX(worldMinY, maxZ), alongX(worldMinY, minZ), alongX(worldMaxY, maxZ), alongX(worldMaxY, minZ)], along: at(1, 0, 0) },
    { axis: "z", sides: [alongZ(worldMinY, maxX), alongZ(worldMinY, minX), alongZ(worldMaxY, maxX), alongZ(worldMaxY, minX)], along: at(0, 0, 1) },
    { axis: "y", sides: [alongY(minX, maxZ), alongY(maxX, maxZ), alongY(minX, minZ), alongY(maxX, minZ)], along: at(0, 1, 0) },
  ];
  // The stretch of a line in front of the camera, on the screen: a line running past the camera has an end that
  // has no place there.
  // A hair in front of the limit `project` keeps, so the rounding of the cut does not put it behind again.
  const frontZ = -nearPlane * 1.5 * 1.001;
  const projectStretch = (start: THREE.Vector3, end: THREE.Vector3) => {
    const startZ = start.clone().applyMatrix4(state.camera.matrixWorldInverse).z;
    const endZ = end.clone().applyMatrix4(state.camera.matrixWorldInverse).z;
    if (startZ > frontZ && endZ > frontZ) return null;
    const cut = () => start.clone().lerp(end, (frontZ - startZ) / (endZ - startZ));
    const from = project(startZ > frontZ ? cut() : start);
    const to = project(endZ > frontZ ? cut() : end);
    return from && to ? { from, to } : null;
  };
  const sideOnScreen = (place: (shift: number) => Triple, along: THREE.Vector3): (AlignLineSide & { outward: { x: number; y: number } }) | null => {
    const points = place(offset);
    const bases = place(0);
    const projected = points.map(project);
    const baseScreen = bases.map(project);
    // Which way the axis runs on the screen, from a point a unit further along it.
    const start = projected[1] ?? baseScreen[1];
    const ahead = start ? project((projected[1] ? points : bases)[1].clone().add(along)) : null;
    const direction = ahead && start ? { x: ahead.x - start.x, y: ahead.y - start.y } : { x: 1, y: 0 };
    if (projected.every(Boolean) && baseScreen.every(Boolean)) {
      // Zoomed far in on a tiny part, pull the whole line towards the box by one factor (Discussion #989).
      const shrink = alignHandleScreenShrink(projected[1]!, baseScreen[1]!);
      const [lo, mid, hi] = projected.map((point, index) => {
        const base = baseScreen[index]!;
        return shrink === 1 ? point! : { x: base.x + (point!.x - base.x) * shrink, y: base.y + (point!.y - base.y) * shrink };
      });
      const dots = spreadAlignHandles(lo, mid, hi, direction);
      const base = baseScreen[1]!;
      const outward = { x: dots[1].x - base.x, y: dots[1].y - base.y };
      return { dots, line: { from: dots[0], to: dots[2] }, outward: Math.hypot(outward.x, outward.y) < 1 ? { x: -direction.y, y: direction.x } : outward };
    }
    // Part of the line lies behind the camera. It keeps the same distance from the box as above, measured at a
    // handle that is in front.
    const index = projected.findIndex((point, at) => point && baseScreen[at]);
    const shrink = index < 0 ? 1 : alignHandleScreenShrink(projected[index]!, baseScreen[index]!);
    if (shrink === 1) {
      if (projected.every(Boolean)) {
        // Only the box itself reaches behind the camera; its handles are all in front.
        const dots = spreadAlignHandles(projected[0]!, projected[1]!, projected[2]!, direction);
        return { dots, line: { from: dots[0], to: dots[2] }, outward: { x: -direction.y, y: direction.x } };
      }
      const line = projectStretch(points[0], points[2]);
      return line ? { dots: projected as AlignLineSide["dots"], line, outward: { x: 0, y: 0 } } : null;
    }
    const line = projectStretch(bases[0], bases[2]);
    if (!line) return null;
    const shift = { x: (projected[index]!.x - baseScreen[index]!.x) * shrink, y: (projected[index]!.y - baseScreen[index]!.y) * shrink };
    const beside = (point: { x: number; y: number }) => ({ x: point.x + shift.x, y: point.y + shift.y });
    if (baseScreen.every(Boolean)) {
      const dots = spreadAlignHandles(beside(baseScreen[0]!), beside(baseScreen[1]!), beside(baseScreen[2]!), direction);
      return { dots, line: { from: dots[0], to: dots[2] }, outward: shift };
    }
    return {
      dots: baseScreen.map((point) => (point ? beside(point) : null)) as AlignLineSide["dots"],
      line: { from: beside(line.from), to: beside(line.to) },
      outward: shift,
    };
  };
  const covered = Math.max(0, state.coveredRight ?? 0);
  // On a narrow screen the strip beside the camera buttons would be a good part of the view.
  const left = rect.width > 640 ? ALIGN_LEFT_BAR : ALIGN_VIEW_MARGIN;
  const view: ScreenArea = { left, top: ALIGN_VIEW_MARGIN, right: rect.width - covered - ALIGN_VIEW_MARGIN, bottom: rect.height - ALIGN_VIEW_MARGIN };
  const slideArea: ScreenArea = {
    left: left + ALIGN_VIEW_MARGIN,
    // A low view has no room to spare for a long status message.
    top: rect.height > 500 ? ALIGN_SLIDE_INSET.top : ALIGN_SLIDE_INSET.lowTop,
    right: view.right - ALIGN_VIEW_MARGIN,
    bottom: rect.height - ALIGN_SLIDE_INSET.bottom,
  };
  const shownSides = state.alignSides?.key === boundsKey ? state.alignSides.sides : {};
  const sidesOnScreen = groups.map(({ sides, along }) => sides.map((side) => sideOnScreen(side, along)));
  const places = placeAlignLines(
    groups.map(({ axis }, index) => ({ sides: sidesOnScreen[index], shown: shownSides[axis], locked: state.alignPreviewActive ? shownSides[axis] : undefined })),
    view,
    slideArea,
  );
  const targets: AlignTarget[] = ["min", "center", "max"];
  const handles: AlignOverlayState["handles"] = [];
  const guides: AlignOverlayState["guides"] = [];
  const spreads: AlignOverlayState["spreads"] = [];
  const sides: Partial<Record<AlignAxis, number>> = {};
  groups.forEach(({ axis }, group) => {
    const place = places[group];
    if (!place) return;
    sides[axis] = place.side;
    const { dots } = place;
    guides.push({ key: axis, x1: dots[0].x, y1: dots[0].y, x2: dots[2].x, y2: dots[2].y });
    targets.forEach((target, index) => {
      const status = statusByKey.get(`${axis}:${target}`);
      if (!status) return;
      handles.push({ ...status, key: `${axis}-${target}`, x: dots[index].x, y: dots[index].y });
    });
    // Equal gaps: a dot of its own beside the middle of the line, further out from the box, where it is clear
    // of the other two lines that meet this one at its ends.
    const even = statusByKey.get(`${axis}:center`)?.spread;
    if (even) {
      const angle = (Math.atan2(dots[2].y - dots[0].y, dots[2].x - dots[0].x) * 180) / Math.PI;
      spreads.push({ ...even, axis, key: `${axis}-spread`, ...equalGapsDot(place, sidesOnScreen[group][place.side]!.outward, ALIGN_SPREAD_OFFSET, view), angle });
    }
  });
  state.alignSides = { key: boundsKey, sides };
  if (handles.length === 0) {
    clear();
    return;
  }

  const next = { guides, handles, spreads };
  // The same handles at the same places are not set again with every frame the view renders.
  if (overlayRef.current && JSON.stringify(overlayRef.current) === JSON.stringify(next)) return;
  overlayRef.current = next;
  setOverlay(next);
}

export function syncMirrorOverlay(
  state: ThreeState,
  shapes: WorkplaneShape[],
  selectedIds: string[],
  mirrorMode: boolean,
  mirrorAnchorId: string | null,
  overlayRef: MutableRefObject<MirrorOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<MirrorOverlayState | null>>,
) {
  const clear = () => {
    if (overlayRef.current) {
      overlayRef.current = null;
      setOverlay(null);
    }
  };

  if (!mirrorMode || selectedIds.length < 1) {
    clear();
    return;
  }

  const anchorFrame = mirrorAnchorId && selectedIds.length >= 2 && selectedIds.includes(mirrorAnchorId)
    ? selectionFrameForShapes(shapes, [mirrorAnchorId])
    : null;
  const frame = anchorFrame ?? selectionFrameForShapes(shapes, selectedIds);
  if (!frame) {
    clear();
    return;
  }

  const rect = viewScreenSize(state);
  state.camera.updateMatrixWorld();
  const corners = selectionFrameCorners(frame);
  const projectedCorners = corners.map((corner) => {
    const cameraSpace = corner.clone().applyMatrix4(state.camera.matrixWorldInverse);
    const projected = corner.clone().project(state.camera);
    return { cameraSpace, projected };
  });
  // The flat view draws what is behind its camera too: nothing there is out of sight.
  const nearPlane = state.camera instanceof THREE.PerspectiveCamera ? state.camera.near : -Infinity;
  if (projectedCorners.some(({ cameraSpace, projected }) => cameraSpace.z > -nearPlane * 1.5 || !Number.isFinite(projected.x) || !Number.isFinite(projected.y))) {
    clear();
    return;
  }

  const project = (point: THREE.Vector3) => {
    const projected = point.clone().project(state.camera);
    return {
      x: ((projected.x + 1) / 2) * rect.width,
      y: ((1 - projected.y) / 2) * rect.height,
    };
  };
  const screenAngle = (from: THREE.Vector3, to: THREE.Vector3) => {
    const a = project(from);
    const b = project(to);
    return THREE.MathUtils.radToDeg(Math.atan2(b.y - a.y, b.x - a.x));
  };
  const worldMinY = Math.min(...corners.map((corner) => corner.y));
  const worldMaxY = Math.max(...corners.map((corner) => corner.y));
  const worldMinX = Math.min(...corners.map((corner) => corner.x));
  const worldMaxX = Math.max(...corners.map((corner) => corner.x));
  const worldMinZ = Math.min(...corners.map((corner) => corner.z));
  const worldMaxZ = Math.max(...corners.map((corner) => corner.z));
  const worldCenterX = (worldMinX + worldMaxX) / 2;
  const worldCenterY = (worldMinY + worldMaxY) / 2;
  const worldCenterZ = (worldMinZ + worldMaxZ) / 2;
  const width = Math.max(MIN_SHAPE_SIZE, worldMaxX - worldMinX);
  const height = Math.max(MIN_SHAPE_SIZE, worldMaxY - worldMinY);
  const depth = Math.max(MIN_SHAPE_SIZE, worldMaxZ - worldMinZ);
  const offset = Math.max(10, Math.max(width, height, depth) * 0.2);
  const step = Math.max(10, Math.max(width, height, depth) * 0.28);

  const xWorld = new THREE.Vector3(worldCenterX, worldMinY, worldMaxZ + offset);
  const zWorld = new THREE.Vector3(worldMaxX + offset, worldMinY, worldCenterZ);
  const yWorld = new THREE.Vector3(worldMinX - offset, worldCenterY, worldMaxZ + offset);
  const xScreen = project(xWorld);
  const zScreen = project(zWorld);
  const yScreen = project(yWorld);
  const xGuideA = new THREE.Vector3(worldMinX, worldMinY, worldMaxZ + offset);
  const xGuideB = new THREE.Vector3(worldMaxX, worldMinY, worldMaxZ + offset);
  const zGuideA = new THREE.Vector3(worldMaxX + offset, worldMinY, worldMinZ);
  const zGuideB = new THREE.Vector3(worldMaxX + offset, worldMinY, worldMaxZ);
  const yGuideA = new THREE.Vector3(worldMinX - offset, worldMinY, worldMaxZ + offset);
  const yGuideB = new THREE.Vector3(worldMinX - offset, worldMaxY, worldMaxZ + offset);
  const xA = project(xGuideA);
  const xB = project(xGuideB);
  const zA = project(zGuideA);
  const zB = project(zGuideB);
  const yA = project(yGuideA);
  const yB = project(yGuideB);

  const next = {
    guides: [
      { key: "x", x1: xA.x, y1: xA.y, x2: xB.x, y2: xB.y },
      { key: "z", x1: zA.x, y1: zA.y, x2: zB.x, y2: zB.y },
      { key: "y", x1: yA.x, y1: yA.y, x2: yB.x, y2: yB.y },
    ],
    handles: [
      {
        axis: "x" as const,
        key: "mirror-x",
        x: xScreen.x,
        y: xScreen.y,
        angle: screenAngle(xWorld.clone().add(new THREE.Vector3(-step, 0, 0)), xWorld.clone().add(new THREE.Vector3(step, 0, 0))),
        title: `${t("editor.tool.mirror")}: ${t("mirror.leftRight")}`,
      },
      {
        axis: "z" as const,
        key: "mirror-z",
        x: zScreen.x,
        y: zScreen.y,
        angle: screenAngle(zWorld.clone().add(new THREE.Vector3(0, 0, -step)), zWorld.clone().add(new THREE.Vector3(0, 0, step))),
        title: `${t("editor.tool.mirror")}: ${t("mirror.frontBack")}`,
      },
      {
        axis: "y" as const,
        key: "mirror-y",
        x: yScreen.x,
        y: yScreen.y,
        angle: screenAngle(yWorld.clone().add(new THREE.Vector3(0, -step, 0)), yWorld.clone().add(new THREE.Vector3(0, step, 0))),
        title: `${t("editor.tool.mirror")}: ${t("mirror.topBottom")}`,
      },
    ],
  };
  // A reference image is not mirrored across the axis it faces along: that would turn its picture to the back.
  const selectedSet = new Set(selectedIds);
  const blocked = new Set<string>(shapes.filter((shape) => selectedSet.has(shape.id) && isReferenceImage(shape)).map((shape) => referenceImageFacingAxis(shape)));
  if (blocked.size > 0) {
    next.guides = next.guides.filter((guide) => !blocked.has(guide.key));
    next.handles = next.handles.filter((handle) => !blocked.has(handle.axis));
  }
  if (overlayRef.current && JSON.stringify(overlayRef.current) === JSON.stringify(next)) return;
  overlayRef.current = next;
  setOverlay(next);
}

/** The clicked face of any body, as the body's id and the face's outward normal in world space. */
/**
 * While "Lay flat" waits for a click, shows the face the click would turn
 * down: the flat face under the pointer, if it belongs to the selection. The
 * face is looked up again only when the pointer moves onto another triangle,
 * or when `joined` comes: a group's parts joined, whose face is lit in place of the part's.
 */
export function syncLayFlatHover(
  state: ThreeState | null,
  selectedIds: readonly string[],
  theme: ResolvedAppTheme,
  clientX: number | null,
  clientY: number | null,
  /** A round face (a hole's wall) instead of a flat one; "either" lights a round wall or a flat face, as the hole pattern picks (#1393). */
  round: boolean | "either" = false,
  joined: ArrayLike<number> | null = null,
) {
  if (!state) return;
  let layer = state.layFlatHoverLayer;
  if (!layer) {
    layer = new THREE.Group();
    layer.name = "LayFlatHover";
    layer.layers.set(RENDER_LAYER_PREVIEWS);
    layer.visible = false;
    state.layFlatHoverLayer = layer;
    state.scene.add(layer);
  }
  const clear = () => {
    if (layer.userData.key === undefined) return;
    disposeChildren(layer);
    layer.userData.key = undefined;
    layer.userData.joinedLit = undefined;
    layer.userData.meshLit = undefined;
    layer.visible = false;
    state.needsRender = true;
  };
  if (clientX === null || clientY === null) {
    clear();
    return;
  }

  aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state, { needsFace: true });
  const mesh = hit?.object as THREE.Mesh<THREE.BufferGeometry> | undefined;
  if (!hit || !mesh || hit.faceIndex === undefined || hit.faceIndex === null || !selectedIds.includes(mesh.userData.shapeId as string)) {
    clear();
    return;
  }

  const key = `${mesh.uuid}:${hit.faceIndex}:${theme}:${round}:${shapeResourceId(joined)}`;
  if (layer.userData.key === key) return;

  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.getAttribute("position");
  const index = mesh.geometry.getIndex();
  const cornerCount = index ? index.count : position.count;
  const corner = new THREE.Vector3();
  const worldCorner = (offset: number) =>
    corner.fromBufferAttribute(position, index ? index.getX(offset) : offset).applyMatrix4(mesh.matrixWorld);
  let triangles: number[] = [hit.faceIndex];
  let positions: ArrayLike<number>;
  // With a group's parts joined, the face runs on across them; where the joined body has no face there, the part's is lit.
  let joinedTriangle = -1;
  if (joined && round !== true && joined.length / 3 <= 600000) {
    const faceIndex = hit.faceIndex;
    const [a, b, c] = [0, 1, 2].map((offset) => worldCorner(faceIndex * 3 + offset).clone());
    const normal = outwardFaceNormal(a, b, c, state.raycaster.ray.direction);
    // Still on the joined face already lit: the whole body need not be searched again.
    const lit = layer.userData.joinedLit as { joined: ArrayLike<number>; theme: string; vertices: Float32Array } | undefined;
    if (normal && lit?.joined === joined && lit.theme === theme && nearestFaceTriangle(lit.vertices, hit.point, normal, JOINED_FACE_REACH) >= 0) {
      layer.userData.key = key;
      return;
    }
    if (normal) joinedTriangle = nearestFaceTriangle(joined, hit.point, normal, JOINED_FACE_REACH);
  }
  // Still on the face of this mesh already lit, the mesh as it was and standing where it stood: crossing from one of
  // its triangles to the next, the face need not be searched again (a mesh of 200,000 triangles took tens of
  // milliseconds for each).
  const context = `${mesh.uuid}:${theme}:${round}:${shapeResourceId(joined)}`;
  const version = position instanceof THREE.InterleavedBufferAttribute ? position.data.version : position.version;
  if (!(joined && joinedTriangle >= 0) && litFaceHolds(layer.userData.meshLit as LitFace | undefined, context, position, version, index, mesh.matrixWorld.elements, hit.faceIndex)) {
    layer.userData.key = key;
    return;
  }
  let meshLit: LitFace | undefined;
  if (joined && joinedTriangle >= 0) {
    positions = joined;
    triangles = (round === "either" ? flatOrRoundFaceTriangles(joined, joinedTriangle) : planarFaceTriangles(joined, joinedTriangle))?.triangles ?? [joinedTriangle];
  } else if (cornerCount <= 600000) {
    // The mesh's world corners as the picking keeps them: the same numbers, built again only when the mesh or its place
    // changed, not for every triangle crossed (Antigravity round 33).
    const world = worldTrianglePositions(mesh as THREE.Mesh<THREE.BufferGeometry>);
    positions = world;
    triangles = (round === "either"
      ? flatOrRoundFaceTriangles(world, hit.faceIndex)
      : round ? roundFaceTriangles(world, hit.faceIndex) : planarFaceTriangles(world, hit.faceIndex))?.triangles ?? triangles;
    const inFace = new Uint8Array(Math.floor(cornerCount / 3));
    triangles.forEach((triangle) => {
      inFace[triangle] = 1;
    });
    meshLit = { context, position, version, index, matrix: mesh.matrixWorld.elements.slice(), inFace };
  } else {
    // A very dense mesh is too slow to search on every move: show the one facet.
    const world = new Float64Array(9);
    for (let offset = 0; offset < 3; offset += 1) {
      worldCorner(hit.faceIndex * 3 + offset);
      world[offset * 3] = corner.x;
      world[offset * 3 + 1] = corner.y;
      world[offset * 3 + 2] = corner.z;
    }
    positions = world;
    triangles = [0];
  }

  const vertices = new Float32Array(triangles.length * 9);
  triangles.forEach((triangle, slot) => {
    for (let offset = 0; offset < 9; offset += 1) vertices[slot * 9 + offset] = positions[triangle * 9 + offset];
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  const highlight = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: theme === "dark" ? "#69d9ff" : "#079bc6",
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -5,
      clippingPlanes: state.sectionPlane ? [state.sectionPlane] : null,
    }),
  );
  highlight.layers.set(RENDER_LAYER_PREVIEWS);
  highlight.renderOrder = 960;
  highlight.raycast = () => undefined;
  disposeChildren(layer);
  layer.add(highlight);
  layer.userData.key = key;
  layer.userData.joinedLit = joined && joinedTriangle >= 0 ? { joined, theme, vertices } : undefined;
  layer.userData.meshLit = meshLit;
  layer.visible = true;
  state.needsRender = true;
}
