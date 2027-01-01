
import { Axis3d, Crosshair, Eye, EyeOff, Maximize2, MousePointer2, Plus, Rows3, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type Dispatch, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject, type SetStateAction } from "react";
import type { CameraTurn } from "@/lib/viewCubeTransition";
import type { PartsApart } from "@/components/workplane/partsApart";
import * as THREE from "three";
import { distanceBetweenElements, type TapeElement } from "@/lib/tapeElements";
import { disposeBoundsTree } from "three-mesh-bvh";
import { noteCachedGeometryReleased } from "@/lib/cachedGeometryRelease";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { type PlateWorkspace } from "@/lib/buildPlates";
import { type AppThemePalette, type ResolvedAppTheme } from "@/lib/appTheme";
import { CORNER_RULER_THEME_COLOR, getCornerRulerColor, subscribeToCornerRulerColor } from "@/lib/cornerRulerColor";
import { shownNumber, t, type MessageKey } from "@/lib/i18n";
import { currentLengthUnitLabel, currentZeroThresholdMm, displayToMillimeters, formatLengthMm, formatMeasurementNumber, lengthDisplayUnit, millimetersToDisplay, parseLengthInput } from "@/lib/measurementUnits";
import { cornerRulerArmCursor, CORNER_RULER_DEFAULT_ARM_ELEVATION, computeCornerRulerRelativeCoordinates, cornerRulerArmsShown, cornerRulerAxisModes, cornerRulerElevationFieldBesideBody, cornerRulerDimensionMatchesFromCorner, cornerRulerFlatRotation, cornerRulerTicks, pointAlongRuler, rulerDimensionMatch, rulerLiesFlat, spreadCornerRulerFields, thinCornerRulerLabels, worldAxisNameOfDirection, type CornerRulerAxis, type CornerRulerAxisModes, type CornerRulerFrame, type CornerRulerMode, type RulerDimensionField, type RulerDimensionMatch, type RulerPose } from "@/lib/rulerDimensions";
import { type PlacementPoint, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import { FLUSH_INPUT_DRAFTS_EVENT, keepTypingOnPress } from "@/lib/blurActiveTextField";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { displayY, insideZ } from "@/lib/displayAxes";
import { deformsAboutOrigin, extrudeTwistPivot, isNonSolidShape, mirrorSign, preservesEdgeTreatmentSize, resizedImportedMeshPositions, shapeDepth, shapeExtrudeDeformAt, shapeHasExtrudeDeform, shapeHasTaper, shapeOverallFootprintDimensions, shapeTaperScaleAt, shapeWidth } from "@/lib/workplaneShapes";
import { type RotationAxis } from "@/components/workplane/TransformOverlay";
import { type AlignAxes, type FrameCuboid } from "@/lib/alignFrame";
import type { AlignAxis, MeasurementAccuracy, MouseScheme, WorkplaneNote, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { NOTE_TEXT_LIMIT } from "@/lib/workplaneNotes";
import { measurementMiddle, sameReferencePoint, type ReferencePosition } from "@/lib/referencePoints";
import type { MoveDimensionLift } from "@/lib/moveDimensionLines";
import { placeTapeLabel, screenPolylineMiddle, tapeAxisSpans, tapeAxisTag, tapeDeltaAxes, tapeLabelSize } from "@/lib/tapeLabels";
import { roundEdgeMeasure } from "@/lib/tapeCircle";
import { tapeReadoutLeft, tapeReadoutPlacement, tapeReadoutStack } from "@/lib/tapeReadout";
import { tapeLengthMover, type TapeLengthMover, type TapeLengthRefusal } from "@/lib/tapeLengthEdit";
import { displayShapeName } from "@/lib/shapeCatalog";
import { setPickRayFromCamera } from "@/lib/cameraRay";
import { unselectedShapePivots } from "@/lib/rotationPivot";
import { framingMeshForShape, visitFramingShapeVertices } from "@/lib/editorMeshCore";
import { shapeHasAlongDeform } from "@/lib/slopeAlong";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { madeToKeep, manifoldFaults, manifoldRevision, measuredForView } from "@/lib/manifoldHandle";
import { isLiblouisLoaded } from "@/lib/brailleLiblouis";
import { shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { shapeDrillPointLength } from "@/lib/drillPoint";
import { shapeFlare } from "@/lib/shapeFlare";
import { fontChangeCount } from "@/lib/textFonts";
import { registerSessionCacheCleanup } from "@/lib/sessionCacheRelease";

/** Light-blue chrome for origin-distance lines, matching `.origin-dimension-value`. */
const ORIGIN_DIMENSION_LINE_COLOR = { light: "#6ec4e8", dark: "#8fd4f0" } as const;

/** Kreuzbreite und Vorgabe-Armlaengen des Winkellineal-Werkzeugs - kein Formen-Katalog-Eintrag mehr, siehe layerling-lineal.md. */
const CORNER_RULER_ARM_WIDTH = 12;
/** An arm's end this close to the corner on the screen gets no grip of its own: it would lie on the corner's handle. */
const CORNER_RULER_END_CLEARANCE_PX = 12;

export const RENDER_LAYER_HELPERS = 2;
const RENDER_LAYER_SHAPES = 1;

const MAX_SHARED_SHAPE_GEOMETRIES = 192;

/** Points the shared geometries no body draws may hold together (each about 35 MB at a million). */
const MAX_UNUSED_SHARED_GEOMETRY_VERTICES = 2_500_000;

const MAX_SHARED_SHAPE_MATERIALS = 128;

const MAX_SHARED_LINE_MATERIALS = 64;

export const sharedShapeGeometryCache = new Map<string, { geometry: THREE.BufferGeometry; users: number }>();

export const sharedEdgesGeometryCache = new WeakMap<THREE.BufferGeometry, Map<number, THREE.EdgesGeometry>>();

export const sharedShapeMaterialCache = new Map<string, { material: THREE.MeshStandardMaterial; users: number }>();

export const sharedLineMaterialCache = new Map<string, THREE.LineBasicMaterial>();

const sharedLineMaterialUsers = new Map<string, number>();

export type PointCardOffset = { x: number; y: number };

export type ShapeRenderRecord = {
  object: THREE.Group;
  shape: WorkplaneShape;
  transformSignature: string;
  materialSignature: string;
  geometrySignature: string;
  selected: boolean;
};

export type ThreeState = {
  /** How far the orbit pivot may travel (the plate), as the camera clamp last saw it; the wheel zoom stays within it. */
  pivotLimits?: { halfWidth: number; halfDepth: number; minY: number; maxY: number };
  /** Build-plate layout last synced to the viewport, read by ViewScrollbars to pack plate corners on demand. */
  plateWorkspace?: PlateWorkspace;
  /** Bumped by rebuildShapes whenever shown bodies change, so ViewScrollbars rebuilds its cached corners only then. */
  scrollContentRevision?: number;
  /** Real 3D diagonal of all build plates, shown bodies and focus reach, in mm; drives camera reach and depth range. */
  sceneSpan?: number;
  /** Where "Center view" last went: a part beyond the plate edge may be centred, so the pivot may reach as far as that part. */
  focusReach?: THREE.Box3 | null;
  /** Colour set on top of light/dark; only the canvas reads it. */
  palette?: AppThemePalette;
  /** The background the settings and the theme give the view. */
  editorBackground?: string;
  /** The presentation's own background instead (Discussion #3092), "" for the editor's. */
  ownBackground?: string;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  controls: OrbitControls;
  workplaneLayer: THREE.Group;
  workplanePreviewLayer: THREE.Group;
  /** The face "Lay flat" would turn down, drawn while the pointer is over it. */
  layFlatHoverLayer?: THREE.Group;
  /** The area a click with the paint tool's fill would paint, drawn while the pointer is over it (paintFillPreview.ts). */
  paintFillLayer?: THREE.Group;
  /** The areas a drag with the paint tool's fill has come over, lit until the button is let go (paintFillDrag.ts). */
  paintFillDragLayer?: THREE.Group;
  /** The paint tool's mirrors and the lines its "Smooth borders" would lay (paintGuides.ts). */
  paintGuideLayer?: THREE.Group;
  /** The second pointers of the paint tool's mirror, on the other side of the body (paintGuides.ts). */
  paintMirrorPointerLayer?: THREE.Group;
  /** The bent-tube segment the settings are about, drawn over the tube. */
  bentTubeSegmentLayer?: THREE.Group;
  /** Delete face: the faces picked and the one under the pointer. */
  cadFaceLayer?: THREE.Group;
  /** Delete face: the prepared body's tessellation it picks on, kept out of the scene. */
  cadFacePickMesh?: THREE.Mesh;
  shapeLayer: THREE.Group;
  helperLayer: THREE.Group;
  splitLayer: THREE.Group;
  transformGuideLayer: THREE.Group;
  moveDimensionLayer: THREE.Group;
  originDimensionLayer: THREE.Group;
  /** The arms, ticks and arrows of the corner ruler as lines in the room, so a body can hide them (forum). */
  cornerRulerLayer: THREE.Group;
  modifierLayer: THREE.Group;
  /** Quiet diagonal hatch marking overlapping coplanar faces against the current selection (#2902). */
  flushHatchLayer: THREE.Group;
  /** Throttling metadata for flush-hatch updates during interactive dragging. */
  flushHatchLastSyncMs?: number;
  flushHatchLastDurationMs?: number;
  /** Last real selection synced to FlushHatch (distinct from rebuildShapes' shapeOutlineIds). */
  flushHatchSelectedIds?: readonly string[];
  shapeRecords: Map<string, ShapeRenderRecord>;
  /** The pivot the user set for rotating; the rotation wheels sit on its axes. */
  rotationPivot?: THREE.Vector3 | null;
  /** The setting that keeps the rotation arrows with the plate. */
  rotationArrowsOnPlate?: boolean;
  officialShapeLayerActive: boolean;
  /**
   * The bodies drawn while the edge tools show them anew (officialShapeLayerActive): shapeRecords is empty then, and
   * the camera pivot took its reach from it, held to 120 mm above the plate (#2234).
   */
  officialShapes?: readonly WorkplaneShape[];
  /** The bodies with no record in shapeRecords, by id: the hidden ones, and all while officialShapeLayerActive. */
  undrawnShapes?: ReadonlyMap<string, WorkplaneShape>;
  raycaster: THREE.Raycaster;
  pointer: THREE.Vector2;
  dragPlane: THREE.Plane;
  animationId: number;
  needsRender: boolean;
  wasCameraMoving: boolean;
  /** Which mouse buttons steer the view, from the settings (#1013). */
  mouseScheme?: MouseScheme;
  /** Starts turning the view with the left button held, for a press on empty space in the slicer scheme (#1013). */
  turnWithLeftButton?: (event: PointerEvent) => void;
  /** The view cube turn under way: the camera eases to the clicked face instead of jumping. */
  cameraTurn?: CameraTurn | null;
  /** The presentation's exploded view, while its parts are apart (partsApart.ts). */
  partsApart?: PartsApart;
  lastOverlaySync: number;
  lastViewCubeSync: number;
  /** True while a handle of the align tool shows its preview: the drawn parts have moved then (#235). */
  alignPreviewActive?: boolean;
  /** The axes and box the align handles stand on along a set workplane (#232). */
  alignFrameInfo?: { axes: AlignAxes; bounds: FrameCuboid } | null;
  /** The box of the parts the align handles stand on, from before a preview moved them. */
  alignBoundsCache?: { key: string; shapes: WorkplaneShape[]; bounds: THREE.Box3 | null };
  /** The side each axis' line of align handles stands on, so a preview or a turn of the view does not make it jump (#3318). */
  alignSides?: { key: string; sides: Partial<Record<AlignAxis, number>> };
  /** The strip on the right of the view the properties panel covers, in CSS pixels (viewCentre.ts), whether the view is centred on the rest or not. */
  coveredRight?: number;
  rotationHandleSides: RotationHandleSides | null;
  sectionPlane: THREE.Plane | null;
  sectionPlaneHelper: THREE.Group | null;
  /** The filled cut face of the section view (#516). */
  sectionCapGroup: THREE.Group | null;
  /** The scene's lights, so the settings can change how punchy the shading is. */
  lights: { ambient: THREE.HemisphereLight; key: THREE.DirectionalLight; fill: THREE.DirectionalLight; head: THREE.DirectionalLight };
  disposeInteractionListeners: () => void;
  resize: () => void;
};

export type MoveDimensionSession = {
  active: boolean;
  originX: number;
  originZ: number;
  planeY: number;
  deltaX: number;
  deltaZ: number;
  items: Array<Pick<DragItem, "id" | "startX" | "startZ">>;
  /** Built by the arrow keys (Discussion #1289): the next key step adds to it instead of starting afresh. */
  keyboard?: boolean;
  /** Set while lifting with the arrow (#979): the way up or down, and where each body's centre started. */
  lift?: MoveDimensionLift & {
    items: Array<{ id: string; centerX: number; centerY: number; centerZ: number; height: number }>;
  };
};

/** Breite einer offenen Notizkarte samt Nadel und Abstand, in Bildpunkten. */
export const NOTE_CARD_REACH = 260;

/** Weiter waechst das Textfeld nicht mit; darueber hinaus wird darin gerollt. */
const NOTE_TEXT_MAX_HEIGHT = 168;

type NoteOverlayItem = {
  id: string;
  index: number;
  text: string;
  collapsed: boolean;
  attached: boolean;
  /** A reference point, not a note: shown as a mark with its coordinates. */
  point: boolean;
  /** A guide line (#128): shown as a dashed 3D line with a small handle pin to inspect or delete it. */
  line?: boolean;
  /** A request for the AI agent (#1191), and the answer it left. */
  forAi?: boolean;
  reply?: string;
  x: number;
  y: number;
  z: number;
  x2?: number;
  y2?: number;
  z2?: number;
  screenX: number;
  screenY: number;
  behind: boolean;
  /** Am rechten Rand oeffnet die Karte nach links, sonst stuende sie ausserhalb. */
  flipped: boolean;
};

export type NoteOverlayState = {
  notes: NoteOverlayItem[];
};

export type TapePoint = {
  id: string;
  x: number;
  y: number;
  z: number;
  attachment?: TapeAttachment;
};

export type TapeAttachment = {
  shapeId: string;
  normalized: [number, number, number];
  kind?: "vertex" | "edge" | "surface";
  topologyKey?: string;
};

export type TapeEdgeAttachment = {
  key: string;
  shapeId: string;
  normalizedPoints: Array<[number, number, number]>;
  topologyKey?: string;
};

type TapeSegment = {
  id: string;
  startId: string;
  endId: string;
  edge?: TapeEdgeAttachment;
};

export type TapeModel = {
  points: TapePoint[];
  segments: TapeSegment[];
  startPointId: string | null;
  /** The edge the first point lies on, while a measurement is under way: the diameter of a circle snaps from it (#308). */
  startEdge?: TapeEdgeAttachment | null;
  /** Unit normal of the surface the first point was placed on, while a measurement is under way (#589). */
  startNormal?: [number, number, number] | null;
  hover: TapeCandidate | null;
  /** The element the measurement under way started on, highlighted until it is finished. */
  startElement?: TapeElement | null;
  /** The element under the pointer, which a click would take. */
  hoverElement?: TapeElement | null;
  /** "Distance between two elements" is on: the preview runs between the nearest points of the two. */
  elements?: boolean;
  /** The measurements are kept but not drawn (#881). */
  hidden?: boolean;
};

export type TapeOverlayState = {
  /** `coordinates`: where the point is, as X, Y and Z read in the editor, for its hover tip. */
  points: Array<TapePoint & { screenX: number; screenY: number; coordinates: string; behind?: boolean }>;
  /**
   * `editable`: a straight measurement with a body at one end at least that typing a length can move (#823).
   * `lengthHint`: what pointing at the label says about that: which body a typed length moves, or why none does (Discussion #610).
   * `axes`: the axes it runs along ("X", "XZ", "3D"); `deltas`: its reach along each of them, when there are two or more.
   * `midX`/`midY`: where a reference point in its middle would go. `occluded`: mostly behind a body, so its label fades.
   */
  segments: Array<TapeSegment & {
    x1: number; y1: number; x2: number; y2: number; screenPath: string; labelX: number; labelY: number; label: string; editable: boolean;
    lengthHint: string; axes: string; deltas: string; midX: number; midY: number; occluded: boolean;
  }>;
  /**
   * `preview`: what the measurement would read while its second point is placed. `centre`: what the point sits in the
   * middle of (Discussion #610); `centres`: the other middles of a face or a round edge on offer near the pointer.
   */
  hover: {
    screenX: number;
    screenY: number;
    edgeScreenPath?: string;
    preview?: string;
    centre?: TapeCentreKind;
    centres?: Array<{ screenX: number; screenY: number }>;
    /** How thick the body is under the pointer, and where the line through it comes out (Discussion #1820). */
    thickness?: { x1: number; y1: number; screenX: number; screenY: number; endShown: boolean; text: string };
  } | null;
  /** The measurement under way, drawn in light blue: its line to the pointer and the two elements it runs between. */
  pending?: { line?: { x1: number; y1: number; x2: number; y2: number }; start?: TapeElementMark; target?: TapeElementMark } | null;
};

export type TapeElementMark = { path?: string; dot?: { x: number; y: number } };

/**
 * What a centre the tape measure snaps to is the middle of (Discussion #610): a flat face, a round hole, or a round
 * edge whose middle is filled, such as the rim of a cylinder or the foot of a boss.
 */
export type TapeCentreKind = "face" | "hole" | "circle";

/** A centre on offer near the pointer, in the room. */
export type TapeCentre = { x: number; y: number; z: number; kind: TapeCentreKind };

export type TapeCandidate = {
  x: number;
  y: number;
  z: number;
  pointId?: string;
  attachment?: TapeAttachment;
  /** Set when a click would measure this whole edge. */
  edge?: TapeEdgeAttachment;
  /** The edge the point lies on, whether or not a click measures all of it. */
  circleEdge?: TapeEdgeAttachment;
  /**
   * Unit normal of the surface face under the point, so the second point can snap perpendicular to it (#589); for the
   * centre of a round edge, the normal of the circle's plane, along the axis of the hole.
   */
  surfaceNormal?: [number, number, number];
  /** Set when the point sits on the centre of a face or a round edge (Discussion #610). */
  centre?: TapeCentreKind;
  /** The centres on offer near the pointer, the one the point sits on included, each shown with a mark. */
  centres?: TapeCentre[];
  /**
   * On a face, before the first point is placed: how thick the body is there, measured straight in to `exit`, where
   * the material ends (Discussion #1820).
   */
  thickness?: { exit: [number, number, number]; value: number };
};

export type RotationHandleSide = "near" | "right" | "far" | "left";

export type RotationHandleSides = Record<RotationAxis, RotationHandleSide>;

export type DragItem = {
  id: string;
  startX: number;
  startZ: number;
  startElevation: number;
  nextX: number;
  nextZ: number;
  nextElevation: number;
  startVisualY: number;
  visual: THREE.Object3D | null;
  helper: THREE.Box3Helper | null;
  helperBox: THREE.Box3 | null;
  hadPreviewSimplified: boolean;
  /** Only shown going along with a body that is dragged (a carriage on its rail); the drop itself does not move it. */
  follows?: true;
};

export function quaternionForShape(shape: WorkplaneShape) {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(shape.rotation),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
}

const viewScreenSizes = new WeakMap<THREE.WebGLRenderer, { setWidth: number; setHeight: number; width: number; height: number }>();
const rendererSizeScratch = new THREE.Vector2();

/**
 * The canvas's size on the page. It is read from the layout once per size the renderer was given, not for every
 * point: `projectToScreen` runs for hundreds of points a frame (section outlines, ruler ticks, snapping), and each
 * `getBoundingClientRect` right after the view cube's style write made the browser lay the page out (Antigravity
 * round 37). The canvas takes its CSS size from `renderer.setSize`, so its size only changes with that.
 */
export function viewScreenSize(state: ThreeState): { width: number; height: number } {
  const renderer = state.renderer;
  if (typeof renderer.getSize !== "function") return renderer.domElement.getBoundingClientRect();
  renderer.getSize(rendererSizeScratch);
  const cached = viewScreenSizes.get(renderer);
  if (cached && cached.setWidth === rendererSizeScratch.x && cached.setHeight === rendererSizeScratch.y) return cached;
  const rect = renderer.domElement.getBoundingClientRect();
  const size = { setWidth: rendererSizeScratch.x, setHeight: rendererSizeScratch.y, width: rect.width, height: rect.height };
  // A hidden view measures 0 x 0: that is not kept, or the view would project to nothing once shown again.
  if (rect.width > 0 && rect.height > 0) viewScreenSizes.set(renderer, size);
  return size;
}

export function projectToScreen(point: THREE.Vector3, state: ThreeState) {
  const rect = viewScreenSize(state);
  state.camera.updateMatrixWorld();
  const projected = point.clone().project(state.camera);
  return {
    x: ((projected.x + 1) / 2) * rect.width,
    y: ((1 - projected.y) / 2) * rect.height,
  };
}

/** How far in front of a perspective camera a point is (negative: behind it); an orthographic camera has no behind. */
export function depthInFrontOfCamera(point: THREE.Vector3, state: ThreeState) {
  if (!(state.camera instanceof THREE.PerspectiveCamera)) return Number.POSITIVE_INFINITY;
  state.camera.updateMatrixWorld();
  return -point.clone().applyMatrix4(state.camera.matrixWorldInverse).z;
}

/** Projects a world point onto the viewport only when it lies in front of the camera; behind a perspective camera returns null. */
export function projectToScreenInFront(point: THREE.Vector3, state: ThreeState): { x: number; y: number } | null {
  if (!(depthInFrontOfCamera(point, state) > 0)) return null;
  const screen = projectToScreen(point, state);
  return Number.isFinite(screen.x) && Number.isFinite(screen.y) ? screen : null;
}

/**
 * The screen line of the world segment a-b, cut off where it passes behind a perspective camera, or
 * null when all of it is behind. A point behind the camera projects to a mirrored place on the screen,
 * so drawing it as it is makes a fan of lines (a ruler arm that reaches past a camera hovering above it).
 * The cut is made 1 mm in front of the camera, so what is drawn stays within a few ten thousand pixels.
 */
export function projectSegmentToScreen(a: THREE.Vector3, b: THREE.Vector3, state: ThreeState) {
  const near = state.camera instanceof THREE.PerspectiveCamera ? Math.max(state.camera.near, 1) : 0;
  const depthA = depthInFrontOfCamera(a, state);
  const depthB = depthInFrontOfCamera(b, state);
  if (depthA < near && depthB < near) return null;
  let from = a;
  let to = b;
  if (depthA < near) from = a.clone().lerp(b, (near - depthA) / (depthB - depthA));
  else if (depthB < near) to = b.clone().lerp(a, (near - depthB) / (depthA - depthB));
  const start = projectToScreen(from, state);
  const end = projectToScreen(to, state);
  return { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
}

/**
 * The screen runs of a world polyline, each cut off where it passes behind a perspective camera (Discussion #2204): a
 * measured hole circle partly behind the camera drew long mirrored lines across the view. Empty when all of it is behind.
 */
export function projectPolylineToScreenRuns(points: readonly THREE.Vector3[], state: ThreeState) {
  const runs: Array<Array<{ x: number; y: number }>> = [];
  let run: Array<{ x: number; y: number }> = [];
  for (let index = 0; index + 1 < points.length; index += 1) {
    const piece = projectSegmentToScreen(points[index], points[index + 1], state);
    if (!piece) {
      if (run.length > 1) runs.push(run);
      run = [];
      continue;
    }
    const last = run[run.length - 1];
    if (!last || Math.abs(last.x - piece.x1) > 1e-6 || Math.abs(last.y - piece.y1) > 1e-6) {
      if (run.length > 1) runs.push(run);
      run = [{ x: piece.x1, y: piece.y1 }];
    }
    run.push({ x: piece.x2, y: piece.y2 });
  }
  if (run.length > 1) runs.push(run);
  // A closed circle begun in front comes out as two runs that meet where it began: one again.
  const first = runs[0];
  const final = runs[runs.length - 1];
  if (runs.length > 1 && Math.abs(final[final.length - 1].x - first[0].x) < 1e-6 && Math.abs(final[final.length - 1].y - first[0].y) < 1e-6) {
    runs[0] = [...final, ...first.slice(1)];
    runs.pop();
  }
  return runs;
}

/** SVG path data drawing each run on its own. */
export function screenRunsPath(runs: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>) {
  return runs.map((run) => `M${run.map((point) => `${point.x},${point.y}`).join(" L")}`).join(" ");
}

function screenRunLength(run: ReadonlyArray<{ x: number; y: number }>) {
  let length = 0;
  for (let index = 0; index + 1 < run.length; index += 1) length += Math.hypot(run[index + 1].x - run[index].x, run[index + 1].y - run[index].y);
  return length;
}

export function syncMoveDimensionWorldLines(
  state: ThreeState,
  session: MoveDimensionSession | null,
  theme: ResolvedAppTheme,
) {
  const layer = state.moveDimensionLayer;
  const lift = session?.lift;
  const camLook = lift ? state.camera.getWorldDirection(new THREE.Vector3()) : null;
  const signature = session
    ? [session.originX, session.originZ, session.planeY, session.deltaX, session.deltaZ, theme,
        lift
          ? [
              lift.start.x, lift.start.y, lift.start.z, lift.axis.x, lift.axis.y, lift.axis.z, lift.delta,
              camLook!.x.toFixed(3), camLook!.y.toFixed(3), camLook!.z.toFixed(3),
            ].join(",")
          : ""].join(":")
    : "";
  if (layer.userData.moveDimensionSignature === signature) {
    return;
  }
  layer.userData.moveDimensionSignature = signature;
  const hadChildren = layer.children.length > 0;
  disposeChildren(layer);
  if (!session || (Math.abs(session.deltaX) < 1e-9 && Math.abs(session.deltaZ) < 1e-9 && Math.abs(lift?.delta ?? 0) < 1e-9)) {
    if (hadChildren) state.needsRender = true;
    return;
  }

  const y = session.planeY;
  const origin = new THREE.Vector3(session.originX, y, session.originZ);
  const xEnd = new THREE.Vector3(session.originX + session.deltaX, y, session.originZ);
  const zEnd = new THREE.Vector3(session.originX, y, session.originZ + session.deltaZ);
  const current = new THREE.Vector3(session.originX + session.deltaX, y, session.originZ + session.deltaZ);
  const solidColor = theme === "dark" ? "#f1f8fc" : "#111a21";
  const guideColor = theme === "dark" ? "#b8c9d2" : "#65737c";
  const solidPoints: number[] = [];
  const guidePoints: number[] = [];

  const addSegment = (points: number[], start: THREE.Vector3, end: THREE.Vector3) => {
    points.push(start.x, start.y, start.z, end.x, end.y, end.z);
  };
  const addWideSegments = (points: number[], color: string, linewidth: number, opacity: number, renderOrder: number) => {
    if (points.length === 0) {
      return;
    }
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(points);
    const material = sharedOverlayLineMaterial(state, { color, linewidth, opacity, depthTest: false });
    const lines = new LineSegments2(geometry, material);
    lines.renderOrder = renderOrder;
    lines.frustumCulled = false;
    setObjectRenderLayer(lines, RENDER_LAYER_HELPERS);
    layer.add(lines);
  };
  const addArrow = (endpoint: THREE.Vector3, axisX: number, axisZ: number, movement: number, axisY = 0) => {
    const direction = new THREE.Vector3(axisX, axisY, axisZ).multiplyScalar(Math.sign(movement));
    const arrowLength = Math.min(1.1, Math.max(0.26, Math.abs(movement) * 0.5));
    const arrowWidth = arrowLength * 0.72;
    const base = endpoint.clone().addScaledVector(direction, -arrowLength);
    // Flat on the workplane, or for the lift facing the camera, so the head is seen full.
    const perpendicular = (() => {
      if (axisY === 0) return new THREE.Vector3(-direction.z, 0, direction.x);
      const across = direction.clone().cross(state.camera.getWorldDirection(new THREE.Vector3()));
      if (across.lengthSq() > 1e-6) return across.normalize();
      const fallback = Math.hypot(direction.x, direction.z) > 1e-6
        ? new THREE.Vector3(-direction.z, 0, direction.x)
        : new THREE.Vector3(1, 0, 0);
      return fallback.normalize();
    })().multiplyScalar(arrowWidth / 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([
        endpoint.x, endpoint.y, endpoint.z,
        base.x + perpendicular.x, base.y + perpendicular.y, base.z + perpendicular.z,
        base.x - perpendicular.x, base.y - perpendicular.y, base.z - perpendicular.z,
      ], 3),
    );
    const arrow = new THREE.Mesh(geometry, sharedOverlayArrowMaterial(solidColor));
    arrow.renderOrder = 1002;
    arrow.frustumCulled = false;
    setObjectRenderLayer(arrow, RENDER_LAYER_HELPERS);
    layer.add(arrow);
  };

  if (Math.abs(session.deltaX) >= 1e-9) {
    const overrun = Math.min(2, Math.max(0.5, Math.abs(session.deltaX) * 0.15));
    const start = origin.clone().add(new THREE.Vector3(-Math.sign(session.deltaX) * overrun, 0, 0));
    addSegment(solidPoints, start, xEnd);
    addSegment(guidePoints, xEnd, current);
    addArrow(xEnd, 1, 0, session.deltaX);
  }
  if (Math.abs(session.deltaZ) >= 1e-9) {
    const overrun = Math.min(2, Math.max(0.5, Math.abs(session.deltaZ) * 0.15));
    const start = origin.clone().add(new THREE.Vector3(0, 0, -Math.sign(session.deltaZ) * overrun));
    addSegment(solidPoints, start, zEnd);
    addSegment(guidePoints, zEnd, current);
    addArrow(zEnd, 0, 1, session.deltaZ);
  }
  if (lift && Math.abs(lift.delta) >= 1e-9) {
    const axis = new THREE.Vector3(lift.axis.x, lift.axis.y, lift.axis.z);
    const liftStart = new THREE.Vector3(lift.start.x, lift.start.y, lift.start.z);
    const liftEnd = liftStart.clone().addScaledVector(axis, lift.delta);
    const overrun = Math.min(2, Math.max(0.5, Math.abs(lift.delta) * 0.15));
    addSegment(solidPoints, liftStart.clone().addScaledVector(axis, -Math.sign(lift.delta) * overrun), liftEnd);
    addArrow(liftEnd, axis.x, axis.z, lift.delta, axis.y);
  }

  addWideSegments(solidPoints, solidColor, 1.45, 1, 1001);
  addWideSegments(guidePoints, guideColor, 1.05, 0.72, 1000);
  state.needsRender = true;
}

/**
 * Materials of the overlay lines and arrows, shared by everything drawn with the same look (marked
 * cached, so clearing a layer leaves them). The guides and the measures are drawn anew at every
 * step of a drag and at every change of the selection; a new material each time made three.js
 * throw away the compiled shaders with the old one and compile them again for the new one.
 */
const sharedOverlayMaterials = new Map<string, THREE.Material>();

type OverlayLineLook = { color: string; linewidth: number; opacity: number; depthTest: boolean; dashSize?: number };

export function sharedOverlayLineMaterial(state: ThreeState, look: OverlayLineLook) {
  const key = `line:${look.color}:${look.linewidth}:${look.opacity}:${look.depthTest}:${look.dashSize ?? ""}`;
  let material = sharedOverlayMaterials.get(key) as LineMaterial | undefined;
  if (!material) {
    material = new LineMaterial({
      color: look.color,
      linewidth: look.linewidth,
      worldUnits: false,
      ...(look.dashSize ? { dashed: true, dashSize: look.dashSize, gapSize: look.dashSize } : {}),
      transparent: true,
      opacity: look.opacity,
      depthTest: look.depthTest,
      depthWrite: false,
      alphaToCoverage: false,
    });
    material.toneMapped = false;
    material.userData.cached = true;
    sharedOverlayMaterials.set(key, material);
  }
  const rect = viewScreenSize(state);
  material.resolution.set(Math.max(1, rect.width), Math.max(1, rect.height));
  return material;
}

function sharedOverlayArrowMaterial(color: string) {
  const key = `arrow:${color}`;
  let material = sharedOverlayMaterials.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!material) {
    material = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1,
      depthTest: false,
      depthWrite: false,
    });
    material.toneMapped = false;
    material.userData.cached = true;
    sharedOverlayMaterials.set(key, material);
  }
  return material;
}

export function syncTransformGuideWorldLines(
  state: ThreeState,
  segments: Array<readonly [THREE.Vector3, THREE.Vector3]> | null,
  theme: ResolvedAppTheme,
) {
  const layer = state.transformGuideLayer;
  const signature = segments
    ? [
        theme,
        ...segments.flatMap(([start, end]) => [start.x, start.y, start.z, end.x, end.y, end.z]),
      ].join(":")
    : "";
  if (layer.userData.transformGuideSignature === signature) {
    return;
  }

  layer.userData.transformGuideSignature = signature;
  disposeChildren(layer);
  if (!segments || segments.length === 0) {
    state.needsRender = true;
    return;
  }

  const positions = segments.flatMap(([start, end]) => [start.x, start.y, start.z, end.x, end.y, end.z]);
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(positions);
  const material = sharedOverlayLineMaterial(state, {
    color: theme === "dark" ? "#cfe1ea" : "#1f272e",
    linewidth: 1.15,
    dashSize: 0.625,
    opacity: theme === "dark" ? 0.86 : 0.72,
    // Bodies hide the guides: the footprint lies under the selected body and must not shine
    // through it or through its neighbours (#219).
    depthTest: true,
  });
  const lines = new LineSegments2(geometry, material);
  lines.computeLineDistances();
  lines.renderOrder = 999;
  lines.frustumCulled = false;
  setObjectRenderLayer(lines, RENDER_LAYER_HELPERS);
  freezeStaticObjectMatrices(lines);
  layer.add(lines);
  state.needsRender = true;
}

export function tapeShapeDimensions(object: THREE.Object3D) {
  const dimensions = object.userData.tapeDimensions as [number, number, number] | undefined;
  return dimensions ?? [1, 1, 1];
}

const undrawnShapeFrames = new WeakMap<WorkplaneShape, THREE.Object3D>();

/**
 * What a measurement hangs on: the drawn body, or for one that is not drawn (hidden, or while the edge tools show the
 * bodies their own way) an empty object standing, turned and mirrored as the body is. Without it a measurement fell
 * back to where the body stood when it was measured, and read a wrong length once the body had been moved.
 */
export function measuredShapeObject(state: ThreeState, id: string): THREE.Object3D | null {
  const drawn = findShapeObject(state, id);
  if (drawn) return drawn;
  const shape = state.undrawnShapes?.get(id);
  if (!shape) return null;
  let frame = undrawnShapeFrames.get(shape);
  if (!frame) {
    frame = new THREE.Object3D();
    frame.userData.tapeDimensions = [shapeWidth(shape), shape.height, shapeDepth(shape)] satisfies [number, number, number];
    frame.position.copy(shapeCenter(shape));
    frame.quaternion.copy(quaternionForShape(shape));
    frame.scale.set(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
    frame.updateMatrixWorld(true);
    undrawnShapeFrames.set(shape, frame);
  }
  return frame;
}

function tapeAttachmentWorld(state: ThreeState, attachment: TapeAttachment) {
  const object = measuredShapeObject(state, attachment.shapeId);
  if (!object) return null;
  const dimensions = tapeShapeDimensions(object);
  return object.localToWorld(new THREE.Vector3(
    attachment.normalized[0] * dimensions[0],
    attachment.normalized[1] * dimensions[1],
    attachment.normalized[2] * dimensions[2],
  ));
}

export function tapePointWorld(state: ThreeState, point: Pick<TapePoint, "x" | "y" | "z" | "attachment">) {
  return point.attachment ? tapeAttachmentWorld(state, point.attachment) ?? new THREE.Vector3(point.x, point.y, point.z) : new THREE.Vector3(point.x, point.y, point.z);
}

export function tapeEdgeWorldPoints(state: ThreeState, edge: TapeEdgeAttachment) {
  return edge.normalizedPoints.flatMap((normalized) => {
    const world = tapeAttachmentWorld(state, { shapeId: edge.shapeId, normalized });
    return world ? [world] : [];
  });
}

/** The points a measurement runs along: its whole edge, or the straight line between its two points. */
export function tapeSegmentWorldPoints(state: ThreeState, model: TapeModel, segmentId: string) {
  const segment = model.segments.find((candidate) => candidate.id === segmentId);
  if (!segment) return [];
  const edgePoints = segment.edge ? tapeEdgeWorldPoints(state, segment.edge) : [];
  if (edgePoints.length >= 2) return edgePoints;
  const start = model.points.find((point) => point.id === segment.startId);
  const end = model.points.find((point) => point.id === segment.endId);
  return start && end ? [tapePointWorld(state, start), tapePointWorld(state, end)] : [];
}

/** The bodies on the workplane and the selection, which decide what a typed length moves (#823). */
export type TapeLengthBodies = { shapes: readonly WorkplaneShape[]; selectedIds: readonly string[] };

/**
 * The body a typed length moves: the one at the second point, as in Tinkercad, unless only the
 * body at the first point is selected. A whole edge, both ends on the same body or on none, a
 * locked or a hidden body moves nothing, and the answer says which (#823, Discussion #610). Null without the measurement.
 */
export function tapeLengthMoverOf(model: TapeModel, segmentId: string, bodies: TapeLengthBodies): TapeLengthMover | null {
  const segment = model.segments.find((candidate) => candidate.id === segmentId);
  if (!segment) return null;
  return tapeLengthMover(
    {
      startShapeId: model.points.find((point) => point.id === segment.startId)?.attachment?.shapeId ?? null,
      endShapeId: model.points.find((point) => point.id === segment.endId)?.attachment?.shapeId ?? null,
      wholeEdge: Boolean(segment.edge),
    },
    (id) => bodies.shapes.find((shape) => shape.id === id),
    bodies.selectedIds,
  );
}

/** Why a typed length moves nothing, as the label says it when pointed at and the notice when a typed one is refused. */
export function tapeLengthRefusalText(refusal: TapeLengthRefusal, name: string) {
  if (refusal === "locked") return t("camera.tapeLengthLocked", { name });
  if (refusal === "hidden") return t("camera.tapeLengthHidden", { name });
  if (refusal === "sameBody") return t("camera.tapeLengthSameBody");
  if (refusal === "noBody") return t("camera.tapeLengthNoBody");
  return t("camera.tapeLengthEdge");
}

/** What pointing at a measurement's label says: the body a typed length moves, or why it cannot be typed. */
function tapeLengthHint(mover: TapeLengthMover | null, bodies: TapeLengthBodies) {
  if (!mover) return "";
  const shape = mover.shapeId ? bodies.shapes.find((entry) => entry.id === mover.shapeId) : undefined;
  const name = shape ? displayShapeName(shape) : "";
  return "refusal" in mover ? tapeLengthRefusalText(mover.refusal, name) : t("camera.tapeLengthMoves", { name });
}

function tapePolylineLength(points: THREE.Vector3[]) {
  let length = 0;
  for (let index = 0; index + 1 < points.length; index += 1) length += points[index].distanceTo(points[index + 1]);
  return length;
}

/** The axes a measurement runs along and, when there are two or more, its reach along each; one axis needs no breakdown. */
function tapeAxesText(points: THREE.Vector3[], accuracy: MeasurementAccuracy) {
  const spans = tapeAxisSpans(points);
  const zero = currentZeroThresholdMm(accuracy);
  const axes = tapeAxisTag(spans, accuracy, zero);
  const deltas = tapeDeltaAxes(spans, accuracy, zero).map((axis) => `Δ${axis} ${formatMeasure(spans[axis], accuracy)}`).join("   ");
  return { axes, deltas };
}

/** Whether most of a measurement lies behind a body: three of five places along it. `ownShapeId`: the body both ends sit on, which never hides it. */
function tapeMostlyHidden(points: THREE.Vector3[], state: ThreeState, ownShapeId?: string, surfaces?: () => readonly THREE.Object3D[]) {
  const total = tapePolylineLength(points);
  if (total < 1e-9) return false;
  const at = (fraction: number) => {
    let left = total * fraction;
    for (let index = 0; index + 1 < points.length; index += 1) {
      const piece = points[index].distanceTo(points[index + 1]);
      if (piece >= left && piece > 1e-9) return points[index].clone().lerp(points[index + 1], left / piece);
      left -= piece;
    }
    return points[points.length - 1];
  };
  // Up to 5 rays, stopping once three are hidden or three are seen.
  let hidden = 0;
  let seen = 0;
  for (const fraction of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    if (worldPointHidden(at(fraction), state, ownShapeId, surfaces?.())) hidden += 1;
    else seen += 1;
    if (hidden >= 3) return true;
    if (seen >= 3) return false;
  }
  return false;
}

function tapeCoordinates(world: THREE.Vector3, accuracy: MeasurementAccuracy) {
  return `X ${formatMeasure(world.x, accuracy)}   Y ${formatMeasure(displayY(world.z), accuracy)}   Z ${formatMeasure(world.y, accuracy)}`;
}

/**
 * The length of every measurement in millimetres, for MCP: a measured edge counts along the edge. A whole round edge
 * also has its diameter and an arc its radius, which is what their labels say in the view.
 * `moves`: the body a typed length would move, when there is one (Discussion #610). `moved`: a body
 * MCP has just moved by a typed length, by `shift`; the scene shows it there only once it is drawn
 * again, so the points on it are counted where they are going.
 */
export function tapeSegmentLengths(state: ThreeState, model: TapeModel, bodies?: TapeLengthBodies, moved?: { shapeId: string; shift: THREE.Vector3 }): Array<{ id: string; length: number; diameter?: number; radius?: number; moves?: string }> {
  const world = (point: TapePoint) => {
    const position = tapePointWorld(state, point);
    return moved && point.attachment?.shapeId === moved.shapeId ? position.add(moved.shift) : position;
  };
  return model.segments.flatMap((segment) => {
    const start = model.points.find((point) => point.id === segment.startId);
    const end = model.points.find((point) => point.id === segment.endId);
    if (!start || !end) return [];
    const edgePoints = segment.edge ? tapeEdgeWorldPoints(state, segment.edge) : [];
    const worldPoints = edgePoints.length >= 2 ? edgePoints : [world(start), world(end)];
    const mover = bodies ? tapeLengthMoverOf(model, segment.id, bodies) : null;
    const round = edgePoints.length >= 4 ? roundEdgeMeasure(edgePoints) : null;
    const rounded = (value: number) => Math.round(value * 1000) / 1000;
    const across = round ? (round.full ? { diameter: rounded(round.diameter) } : { radius: rounded(round.radius) }) : {};
    return [{ id: segment.id, length: rounded(round?.length ?? tapePolylineLength(worldPoints)), ...across, ...(mover && !("refusal" in mover) ? { moves: mover.shapeId } : {}) }];
  });
}

export function syncTapeOverlay(
  state: ThreeState,
  model: TapeModel,
  overlayRef: MutableRefObject<TapeOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<TapeOverlayState | null>>,
  accuracy: MeasurementAccuracy,
  bodies: TapeLengthBodies,
) {
  // The surfaces that can hide a measurement, gathered once for all of them in this frame.
  let opaque: THREE.Mesh[] | undefined;
  const surfaces = () => (opaque ??= opaqueShapeSurfaces(state));
  const projectedPoints = new Map<string, { screenX: number; screenY: number }>();
  // Hidden measurements stay in the model; nothing of them is drawn or can be hit.
  const points = (model.hidden ? [] : model.points).map((point) => {
    const world = tapePointWorld(state, point);
    const screen = projectToScreen(world, state);
    const projected = { screenX: screen.x, screenY: screen.y };
    projectedPoints.set(point.id, projected);
    // Behind the camera a point would show at a mirrored place (Discussion #2204).
    const behind = depthInFrontOfCamera(world, state) <= 0;
    return { ...point, ...projected, coordinates: tapeCoordinates(world, accuracy), ...(behind ? { behind } : {}) };
  });
  const measured = (model.hidden ? [] : model.segments).flatMap((segment) => {
    const start = model.points.find((point) => point.id === segment.startId);
    const end = model.points.find((point) => point.id === segment.endId);
    const startScreen = projectedPoints.get(segment.startId);
    const endScreen = projectedPoints.get(segment.endId);
    if (!start || !end || !startScreen || !endScreen) {
      return [];
    }
    const startWorld = tapePointWorld(state, start);
    const endWorld = tapePointWorld(state, end);
    const attachedEdgePoints = segment.edge ? tapeEdgeWorldPoints(state, segment.edge) : [];
    const worldPoints = attachedEdgePoints.length >= 2 ? attachedEdgePoints : [startWorld, endWorld];
    // Cut off at the camera, so nothing behind it is drawn mirrored across the view (Discussion #2204).
    const runs = projectPolylineToScreenRuns(worldPoints, state);
    if (runs.length === 0) return [];
    const screenLine = runs.reduce((longest, run) => (screenRunLength(run) > screenRunLength(longest) ? run : longest));
    const middle = measurementMiddle(worldPoints);
    const middleWorld = middle ? new THREE.Vector3(middle.x, middle.y, middle.z) : null;
    const midScreen = middleWorld && depthInFrontOfCamera(middleWorld, state) > 0 ? projectToScreen(middleWorld, state) : screenPolylineMiddle(screenLine).point;
    // A measurement across one body (its thickness, one of its edges) runs inside or along it and is not hidden by it.
    const ownShapeId = segment.edge?.shapeId ?? (start.attachment && start.attachment.shapeId === end.attachment?.shapeId ? start.attachment.shapeId : undefined);
    // A whole round edge says its diameter, an arc its radius; the length along it shows over the label.
    const round = attachedEdgePoints.length >= 4 ? roundEdgeMeasure(attachedEdgePoints) : null;
    if (round) {
      const label = round.full ? `Ø ${formatMeasure(round.diameter, accuracy)}` : `R ${formatMeasure(round.radius, accuracy)}`;
      const deltas = `${round.full ? `${t("edge.radius")} ${formatMeasure(round.radius, accuracy)}   ` : ""}${t("prop.length")} ${formatMeasure(round.length, accuracy)}`;
      return [{ segment, startScreen, endScreen, worldPoints, runs, screenLine, midScreen, ownShapeId, label, axes: "", deltas }];
    }
    return [{ segment, startScreen, endScreen, worldPoints, runs, screenLine, midScreen, ownShapeId, label: formatMeasure(tapePolylineLength(worldPoints), accuracy), ...tapeAxesText(worldPoints, accuracy) }];
  });
  // Labels go beside their line, clear of the other lines, the points, the middle marks and the labels placed before.
  const lines = measured.flatMap((entry) => entry.runs);
  const taken = [
    ...points.map((point) => ({ x: point.screenX, y: point.screenY, w: 12, h: 12 })),
    ...measured.map((entry) => ({ x: entry.midScreen.x, y: entry.midScreen.y, w: 12, h: 12 })),
  ];
  const segments = measured.map(({ segment, startScreen, endScreen, worldPoints, runs, screenLine, axes, deltas, midScreen, ownShapeId, label }) => {
    const { point, direction } = screenPolylineMiddle(screenLine);
    const size = tapeLabelSize(label, axes);
    const labelScreen = placeTapeLabel(point, direction, size, lines, taken);
    taken.push({ ...labelScreen, ...size });
    const mover = tapeLengthMoverOf(model, segment.id, bodies);
    return {
      ...segment,
      x1: startScreen.screenX,
      y1: startScreen.screenY,
      x2: endScreen.screenX,
      y2: endScreen.screenY,
      screenPath: screenRunsPath(runs),
      labelX: labelScreen.x,
      labelY: labelScreen.y,
      label,
      editable: Boolean(mover && !("refusal" in mover)),
      lengthHint: tapeLengthHint(mover, bodies),
      axes,
      deltas,
      midX: midScreen.x,
      midY: midScreen.y,
      occluded: tapeMostlyHidden(worldPoints, state, ownShapeId, surfaces),
    };
  });
  const hoverWorld = model.hover && !model.hidden ? tapePointWorld(state, model.hover) : null;
  const hoverScreen = hoverWorld ? projectToScreenInFront(hoverWorld, state) : null;
  const hoverEdgePoints = model.hover?.edge && !model.hidden ? tapeEdgeWorldPoints(state, model.hover.edge) : [];
  // While the second point is being placed: what the measurement would read, axes and reach along each included.
  const startPoint = model.startPointId ? model.points.find((point) => point.id === model.startPointId) : undefined;
  let startWorld = startPoint && hoverWorld ? tapePointWorld(state, startPoint) : null;
  let endWorld = hoverWorld;
  const startElement = model.hidden ? null : model.startElement ?? null;
  const hoverElement = model.hidden ? null : model.hoverElement ?? null;
  if (model.elements && startElement && hoverElement) {
    const between = distanceBetweenElements(startElement, hoverElement);
    startWorld = new THREE.Vector3(...between.from);
    endWorld = new THREE.Vector3(...between.to);
  }
  let preview: string | undefined;
  if (startWorld && endWorld && startWorld.distanceTo(endWorld) > 1e-6) {
    const { axes, deltas } = tapeAxesText([startWorld, endWorld], accuracy);
    preview = `${axes} ${formatMeasure(startWorld.distanceTo(endWorld), accuracy)}${deltas ? `\n${deltas}` : ""}`;
  }
  const previewLine = startWorld && endWorld ? projectSegmentToScreen(startWorld, endWorld, state) : null;
  const elementMark = (element: TapeElement | null): TapeElementMark | undefined => {
    if (!element) return undefined;
    const world = (p: [number, number, number]) => new THREE.Vector3(...p);
    if (element.kind === "face") {
      const path = element.boundary.map(([a, b]) => screenRunsPath(projectPolylineToScreenRuns([world(a), world(b)], state))).join(" ").trim();
      return path ? { path } : undefined;
    }
    const outline = element.kind === "line" ? element.path : element.outline;
    const path = outline ? screenRunsPath(projectPolylineToScreenRuns(outline.map(world), state)) : "";
    const dot = element.kind === "point" ? projectToScreenInFront(world(element.at), state) : null;
    return path || dot ? { ...(path ? { path } : {}), ...(dot ? { dot: { x: dot.x, y: dot.y } } : {}) } : undefined;
  };
  const startMark = elementMark(startElement);
  // A free point under the pointer is marked by the pointer's own mark already.
  const targetMark = hoverElement && (hoverElement.kind !== "point" || hoverElement.outline) ? elementMark(hoverElement) : undefined;
  const pending: TapeOverlayState["pending"] = previewLine || startMark || targetMark
    ? {
        ...(previewLine ? { line: { x1: previewLine.x1, y1: previewLine.y1, x2: previewLine.x2, y2: previewLine.y2 } } : {}),
        ...(startMark ? { start: startMark } : {}),
        ...(targetMark ? { target: targetMark } : {}),
      }
    : null;
  // The centres on offer near the pointer besides the one the point sits on, each with its mark.
  const centres = hoverWorld && model.hover?.centres?.length
    ? model.hover.centres.flatMap((centre) => {
        const world = new THREE.Vector3(centre.x, centre.y, centre.z);
        if (model.hover?.centre && world.distanceTo(hoverWorld) < 1e-3) return [];
        const screen = projectToScreenInFront(world, state);
        return screen ? [{ screenX: screen.x, screenY: screen.y }] : [];
      })
    : [];
  // Before the first point is placed, on a face: how thick the body is there (Discussion #1820).
  const thicknessExitWorld = hoverWorld && !startPoint && !startElement && model.hover?.thickness
    ? new THREE.Vector3(...model.hover.thickness.exit)
    : null;
  const thicknessSegment = hoverWorld && thicknessExitWorld
    ? projectSegmentToScreen(hoverWorld, thicknessExitWorld, state)
    : null;
  const thicknessEndShown = thicknessExitWorld ? depthInFrontOfCamera(thicknessExitWorld, state) > 0 : false;
  const next: TapeOverlayState = {
    points,
    segments,
    hover: hoverScreen ? {
      screenX: hoverScreen.x,
      screenY: hoverScreen.y,
      edgeScreenPath: hoverEdgePoints.length >= 2 ? screenRunsPath(projectPolylineToScreenRuns(hoverEdgePoints, state)) || undefined : undefined,
      preview,
      ...(model.hover?.centre ? { centre: model.hover.centre } : {}),
      ...(centres.length ? { centres } : {}),
      ...(thicknessSegment && model.hover?.thickness
        ? {
            thickness: {
              x1: thicknessSegment.x1,
              y1: thicknessSegment.y1,
              screenX: thicknessSegment.x2,
              screenY: thicknessSegment.y2,
              endShown: thicknessEndShown,
              text: formatMeasure(model.hover.thickness.value, accuracy),
            },
          }
        : {}),
    } : null,
    pending,
  };
  const previous = overlayRef.current;
  const unchanged =
    previous &&
    JSON.stringify(previous.pending ?? null) === JSON.stringify(next.pending ?? null) &&
    previous.points.length === next.points.length &&
    previous.segments.length === next.segments.length &&
    previous.points.every((point, index) => {
      const candidate = next.points[index];
      return point.id === candidate.id
        && point.coordinates === candidate.coordinates
        && Boolean(point.behind) === Boolean(candidate.behind)
        && (point.behind || (Math.abs(point.screenX - candidate.screenX) < 0.2 && Math.abs(point.screenY - candidate.screenY) < 0.2));
    }) &&
    previous.segments.every((segment, index) => {
      const candidate = next.segments[index];
      return segment.id === candidate.id
        && segment.label === candidate.label
        && segment.deltas === candidate.deltas
        && segment.axes === candidate.axes
        && segment.editable === candidate.editable
        && segment.lengthHint === candidate.lengthHint
        && segment.occluded === candidate.occluded
        && Math.abs(segment.midX - candidate.midX) < 0.2
        && Math.abs(segment.midY - candidate.midY) < 0.2
        && segment.screenPath === candidate.screenPath
        && Math.abs(segment.x1 - candidate.x1) < 0.2
        && Math.abs(segment.y1 - candidate.y1) < 0.2
        && Math.abs(segment.x2 - candidate.x2) < 0.2
        && Math.abs(segment.y2 - candidate.y2) < 0.2
        && Math.abs(segment.labelX - candidate.labelX) < 0.2
        && Math.abs(segment.labelY - candidate.labelY) < 0.2;
    }) &&
    ((!previous.hover && !next.hover) ||
      (previous.hover && next.hover
        && previous.hover.edgeScreenPath === next.hover.edgeScreenPath
        && previous.hover.preview === next.hover.preview
        && previous.hover.thickness?.text === next.hover.thickness?.text
        && previous.hover.thickness?.endShown === next.hover.thickness?.endShown
        && Math.abs((previous.hover.thickness?.x1 ?? 0) - (next.hover.thickness?.x1 ?? 0)) < 0.2
        && Math.abs((previous.hover.thickness?.y1 ?? 0) - (next.hover.thickness?.y1 ?? 0)) < 0.2
        && Math.abs((previous.hover.thickness?.screenX ?? 0) - (next.hover.thickness?.screenX ?? 0)) < 0.2
        && Math.abs((previous.hover.thickness?.screenY ?? 0) - (next.hover.thickness?.screenY ?? 0)) < 0.2
        && previous.hover.centre === next.hover.centre
        && (previous.hover.centres?.length ?? 0) === (next.hover.centres?.length ?? 0)
        && (previous.hover.centres ?? []).every((centre, index) => {
          const candidate = (next.hover?.centres ?? [])[index];
          return Math.abs(centre.screenX - candidate.screenX) < 0.2 && Math.abs(centre.screenY - candidate.screenY) < 0.2;
        })
        && Math.abs(previous.hover.screenX - next.hover.screenX) < 0.2
        && Math.abs(previous.hover.screenY - next.hover.screenY) < 0.2));
  if (!unchanged) {
    overlayRef.current = next;
    setOverlay(next);
  }
}

/**
 * Wo eine Notiz gerade steht. Eine angeheftete rechnet sich aus dem Koerper,
 * an dem sie haengt - dieselbe Rechnung wie beim Massband, damit sie beim
 * Verschieben, Drehen und Groessenaendern mitfaehrt. Ist der Koerper nicht mehr
 * da, gilt die zuletzt bekannte Stelle.
 */
function noteWorldPosition(state: ThreeState, note: WorkplaneNote) {
  if (note.anchor) {
    const world = tapeAttachmentWorld(state, { shapeId: note.anchor.shapeId, normalized: note.anchor.normalized });
    if (world) return world;
  }
  return new THREE.Vector3(note.x, note.y, note.z);
}

/**
 * Die Nadeln auf den Bildschirm rechnen. Was hinter der Kamera liegt, bekommt
 * `behind` - dort ist die Projektion gespiegelt, und eine Nadel wuerde sonst auf
 * der falschen Seite auftauchen.
 */
export function syncNoteOverlay(
  state: ThreeState,
  notes: WorkplaneNote[],
  visible: boolean,
  overlayRef: MutableRefObject<NoteOverlayState | null>,
  setOverlay: (overlay: NoteOverlayState | null) => void,
) {
  if (!visible || notes.length === 0) {
    if (overlayRef.current !== null) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }
  const rect = viewScreenSize(state);
  state.camera.updateMatrixWorld();
  // Only notes are numbered; the reference points and guide lines among them are not.
  let noteNumber = 0;
  const next: NoteOverlayState = {
    notes: notes.map((note) => {
      const isLine = note.kind === "line" && typeof note.x2 === "number" && typeof note.y2 === "number" && typeof note.z2 === "number";
      let screenX = 0;
      let screenY = 0;
      let behind = false;
      if (isLine) {
        const start = new THREE.Vector3(note.x, note.y, note.z);
        const end = new THREE.Vector3(note.x2 as number, note.y2 as number, note.z2 as number);
        const clipped = projectSegmentToScreen(start, end, state);
        if (clipped) {
          screenX = (clipped.x1 + clipped.x2) / 2;
          screenY = (clipped.y1 + clipped.y2) / 2;
        } else {
          behind = true;
        }
      } else {
        const world = noteWorldPosition(state, note);
        behind = !(depthInFrontOfCamera(world, state) > 0);
        const projected = behind ? null : world.project(state.camera);
        screenX = projected && Number.isFinite(projected.x) ? ((projected.x + 1) / 2) * rect.width : 0;
        screenY = projected && Number.isFinite(projected.y) ? ((1 - projected.y) / 2) * rect.height : 0;
      }
      return {
        id: note.id,
        index: note.kind === "point" || isLine ? 0 : ++noteNumber,
        text: note.text,
        collapsed: Boolean(note.collapsed),
        attached: Boolean(note.anchor),
        point: note.kind === "point",
        line: isLine,
        forAi: Boolean(note.forAi),
        reply: note.reply ?? "",
        x: note.x,
        y: note.y,
        z: note.z,
        x2: isLine ? note.x2 : undefined,
        y2: isLine ? note.y2 : undefined,
        z2: isLine ? note.z2 : undefined,
        screenX,
        screenY,
        behind,
        flipped: screenX + NOTE_CARD_REACH > rect.width,
      };
    }),
  };
  const previous = overlayRef.current;
  const unchanged = previous
    && previous.notes.length === next.notes.length
    && previous.notes.every((note, index) => {
      const candidate = next.notes[index];
      return note.id === candidate.id
        && note.index === candidate.index
        && note.text === candidate.text
        && note.collapsed === candidate.collapsed
        && note.attached === candidate.attached
        && note.point === candidate.point
        && note.line === candidate.line
        && note.forAi === candidate.forAi
        && note.reply === candidate.reply
        && note.x === candidate.x
        && note.y === candidate.y
        && note.z === candidate.z
        && note.x2 === candidate.x2
        && note.y2 === candidate.y2
        && note.z2 === candidate.z2
        && note.behind === candidate.behind
        && note.flipped === candidate.flipped
        && Math.abs(note.screenX - candidate.screenX) < 0.2
        && Math.abs(note.screenY - candidate.screenY) < 0.2;
    });
  if (!unchanged) {
    overlayRef.current = next;
    setOverlay(next);
  }
}

export type UnselectedPivotMarker = {
  id: string;
  x: number;
  y: number;
};

export type UnselectedPivotsOverlayState = {
  markers: UnselectedPivotMarker[];
};

/**
 * Projects the own pivots of unselected bodies onto the viewport (Discussion #140).
 * Cheap per frame: skips everything when hidden or when no unselected body has a pivot,
 * and leaves React state alone when positions moved by less than 0.2 px.
 */
export function syncUnselectedPivotsOverlay(
  state: ThreeState,
  shapes: readonly WorkplaneShape[],
  selectedIds: readonly string[],
  visible: boolean,
  overlayRef: MutableRefObject<UnselectedPivotsOverlayState | null>,
  setOverlay: (overlay: UnselectedPivotsOverlayState | null) => void,
) {
  if (!visible) {
    if (overlayRef.current !== null) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }
  const pivots = unselectedShapePivots(shapes, selectedIds);
  if (pivots.length === 0) {
    if (overlayRef.current !== null) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }
  const markers: UnselectedPivotMarker[] = [];
  const scratch = new THREE.Vector3();
  for (const { id, point } of pivots) {
    scratch.set(point.x, point.y, point.z);
    const screen = projectToScreenInFront(scratch, state);
    if (screen) markers.push({ id, x: screen.x, y: screen.y });
  }
  if (markers.length === 0) {
    if (overlayRef.current !== null) {
      overlayRef.current = null;
      setOverlay(null);
    }
    return;
  }
  const previous = overlayRef.current;
  const unchanged = previous !== null
    && previous.markers.length === markers.length
    && previous.markers.every((entry, index) => {
      const candidate = markers[index];
      return entry.id === candidate.id
        && Math.abs(entry.x - candidate.x) < 0.2
        && Math.abs(entry.y - candidate.y) < 0.2;
    });
  if (!unchanged) {
    const next: UnselectedPivotsOverlayState = { markers };
    overlayRef.current = next;
    setOverlay(next);
  }
}

/** Faint, non-interactive markers showing where unselected bodies have their own rotation pivots (Discussion #140). */
export function UnselectedPivotsOverlay({ overlay }: { overlay: UnselectedPivotsOverlayState }) {
  return (
    <div className="unselected-pivots-overlay" aria-hidden="true">
      {overlay.markers.map((marker) => (
        <span
          key={marker.id}
          className="rotation-pivot-marker faint"
          data-shape-id={marker.id}
          style={{ "--overlay-x": `${marker.x}px`, "--overlay-y": `${marker.y}px` } as CSSProperties}
        />
      ))}
    </div>
  );
}

/**
 * Eine Notiz ist so hoch wie das, was darin steht - eine Zeile bleibt eine
 * Zeile. Ohne das stuende unter jedem kurzen Satz ein leeres Feld, und der
 * Anfasser zum Kleinerziehen half nicht: Die Mindesthoehe war hoeher als eine
 * Zeile.
 */
function fitNoteHeight(area: HTMLTextAreaElement | null) {
  if (!area) return;
  area.style.height = "auto";
  // `scrollHeight` zaehlt den Innenabstand mit, den Rahmen nicht - und die
  // Hoehe hier ist ein Aussenmass. Ohne den Rahmen fehlen zwei Pixel, das Feld
  // laeuft ueber, und neben dem Text stuende ein Rollbalken, der ihn noch enger
  // umbricht.
  const frame = area.offsetHeight - area.clientHeight;
  area.style.height = `${Math.min(NOTE_TEXT_MAX_HEIGHT, area.scrollHeight + frame)}px`;
}

/**
 * Typing at the lower edge scrolls the view, which only clips, so that the cursor is seen. Nobody could scroll it back:
 * it goes back when the field is left.
 */
function scrollClippedViewBack(field: HTMLElement) {
  for (let around = field.parentElement; around && around !== document.body; around = around.parentElement) {
    if (around.scrollTop && getComputedStyle(around).overflowY === "hidden") around.scrollTop = 0;
    if (around.scrollLeft && getComputedStyle(around).overflowX === "hidden") around.scrollLeft = 0;
  }
}

/** The same for a field that goes while one types in it (its note is removed or turns out of sight): no blur comes then. */
function useScrollBackWhenGone(fieldRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const field = fieldRef.current;
    return () => {
      if (field && document.activeElement === field) scrollClippedViewBack(field);
    };
  }, [fieldRef]);
}

/**
 * Das Schreibfeld einer Notiz. Es misst sich nach jedem Wechsel des Textes neu -
 * auch wenn der von aussen kommt, etwa aus einem Rueckgaengig.
 *
 * While typing, the field shows its own draft: the text takes a detour through
 * the editor and the overlay before it comes back as `value`, and in between React
 * would put the old text back - which throws the cursor to the end.
 */
function NoteText({
  value,
  focused,
  onChange,
  onFocus,
  onBlur,
}: {
  value: string;
  focused: boolean;
  onChange: (text: string) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  // The text as it was when the field took focus, for Escape to go back to.
  const originalRef = useRef(value);
  const shown = draft ?? value;
  useLayoutEffect(() => {
    fitNoteHeight(areaRef.current);
  }, [shown]);
  useScrollBackWhenGone(areaRef);
  // A new note opens with the cursor in it. Not with autoFocus, which scrolls: at the lower edge the whole view would move.
  const focusedAtFirstRef = useRef(focused);
  useLayoutEffect(() => {
    if (focusedAtFirstRef.current) areaRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <textarea
      className="note-text"
      ref={areaRef}
      value={shown}
      maxLength={NOTE_TEXT_LIMIT}
      rows={1}
      placeholder={t("note.placeholder")}
      onFocus={() => {
        originalRef.current = value;
        onFocus();
      }}
      onBlur={(event) => {
        setDraft(null);
        scrollClippedViewBack(event.currentTarget);
        onBlur();
      }}
      onChange={(event) => {
        setDraft(event.target.value);
        onChange(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        // Enter keeps the text, Escape takes it back to how it was; Shift+Enter starts a new line.
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          markEscapeHandled(event.nativeEvent);
          if (shown !== originalRef.current) {
            setDraft(originalRef.current);
            onChange(originalRef.current);
          }
          event.currentTarget.blur();
        }
      }}
    />
  );
}

/** One coordinate of a reference point, typed in the workspace's unit; Enter or leaving the field applies it. */
export function PointCoordinateField({ label, value, workspace, onCommit }: {
  label: string;
  value: number;
  workspace: WorkplaneWorkspaceSettings;
  onCommit: (millimeters: number) => void;
}) {
  const shown = formatMeasurementNumber(millimetersToDisplay(value, workspace), workspace.accuracy);
  const [draft, setDraftState] = useState<string | null>(null);
  const draftRef = useRef<string | null>(null);
  const setDraft = (next: string | null) => {
    draftRef.current = next;
    setDraftState(next);
  };
  // Escape leaves the field: its blur runs at once, with the text typed still in this render's draft, and must not hand
  // it on (it set the value Escape was meant to cancel; Antigravity, round 21).
  const cancelledRef = useRef(false);
  const editedRef = useRef(false);
  const unitKey = `${workspace.units}|${workspace.scale}`;
  const prevUnitRef = useRef({ key: unitKey, workspace });
  useEffect(() => {
    const prevUnit = prevUnitRef.current;
    const unitChanged = prevUnit.key !== unitKey;
    prevUnitRef.current = { key: unitKey, workspace };
    if (!unitChanged || draftRef.current === null) return;
    if (!editedRef.current) {
      setDraft(shown);
    } else {
      const parsed = parseLengthInput(draftRef.current, prevUnit.workspace);
      if (Number.isFinite(parsed)) {
        const mm = displayToMillimeters(parsed, prevUnit.workspace);
        setDraft(formatMeasurementNumber(millimetersToDisplay(mm, workspace), workspace.accuracy));
      }
    }
  }, [shown, unitKey, workspace]);
  const fieldRef = useRef<HTMLInputElement | null>(null);
  useScrollBackWhenGone(fieldRef);
  const commit = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      editedRef.current = false;
      setDraft(null);
      return;
    }
    if (!editedRef.current) {
      setDraft(null);
      return;
    }
    editedRef.current = false;
    const parsed = parseLengthInput(draftRef.current ?? shown, workspace);
    if (Number.isFinite(parsed)) onCommit(displayToMillimeters(parsed, workspace));
    setDraft(null);
  };
  const flushCoordRef = useRef(() => {});
  flushCoordRef.current = () => {
    if (cancelledRef.current || !editedRef.current || draftRef.current === null) return;
    const parsed = parseLengthInput(draftRef.current, workspace);
    if (!Number.isFinite(parsed)) return;
    editedRef.current = false;
    onCommit(displayToMillimeters(parsed, workspace));
  };
  useEffect(() => {
    const onFlush = () => flushCoordRef.current();
    window.addEventListener(FLUSH_INPUT_DRAFTS_EVENT, onFlush);
    return () => window.removeEventListener(FLUSH_INPUT_DRAFTS_EVENT, onFlush);
  }, []);
  return (
    <label className="point-field">
      <span>{label}</span>
      <input
        ref={fieldRef}
        type="text"
        // A coordinate may be below zero: the decimal keypad of a phone has no minus sign.
        inputMode="text"
        data-wheel-step="length"
        value={draft ?? shown}
        onFocus={(event) => {
          cancelledRef.current = false;
          editedRef.current = false;
          setDraft(shown);
          event.currentTarget.select();
        }}
        onInput={() => { editedRef.current = true; }}
        onChange={(event) => {
          editedRef.current = true;
          setDraft(event.currentTarget.value);
        }}
        onBlur={(event) => {
          scrollClippedViewBack(event.currentTarget);
          commit();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            markEscapeHandled(event.nativeEvent);
            cancelledRef.current = true;
            editedRef.current = false;
            setDraft(null);
            event.currentTarget.blur();
          }
        }}
      />
      <small>{lengthDisplayUnit(workspace).label}</small>
    </label>
  );
}

/**
 * Die Notizen ueber der Leinwand. Sie sind bewusst HTML und keine Textur in der
 * Szene: So bleibt die Schrift bei jeder Zoomstufe scharf, laesst sich markieren
 * und kopieren, und das Ausblenden kostet nichts.
 */
export function NoteOverlay({
  overlay,
  editingId,
  onPinPointerDown,
  onPinPointerMove,
  onPinPointerUp,
  onToggle,
  onTextChange,
  onTextCommit,
  onDetach,
  onForAiChange,
  onRemove,
  onEditingIdChange,
  workspace,
  onPointChange,
  pointCardOffset,
  pointCardOffsets,
  onPointCardOffsetChange,
  onRemoveAllPoints,
  onRemoveAllGuideLines,
  coveredPivot,
}: {
  overlay: NoteOverlayState;
  /** The rotation pivot while its marker shows: a reference point on it steps back, so the marker can be dragged. */
  coveredPivot?: ReferencePosition | null;
  /** Where a card stands that was not moved on its own yet. */
  pointCardOffset: PointCardOffset;
  /** The cards that were moved, by point. */
  pointCardOffsets: Record<string, PointCardOffset>;
  onPointCardOffsetChange: (noteId: string, offset: PointCardOffset, final: boolean) => void;
  onRemoveAllPoints?: () => void;
  onRemoveAllGuideLines?: () => void;
  workspace: WorkplaneWorkspaceSettings;
  onPointChange: (noteId: string, patch: { x?: number; y?: number; z?: number }) => void;
  editingId: string | null;
  onPinPointerDown: (event: ReactPointerEvent<HTMLButtonElement>, noteId: string) => void;
  onPinPointerMove: (event: ReactPointerEvent<HTMLButtonElement>, noteId: string) => void;
  onPinPointerUp: (event: ReactPointerEvent<HTMLButtonElement>, noteId: string) => void;
  onToggle: (noteId: string) => void;
  onTextChange: (noteId: string, text: string) => void;
  onTextCommit: (noteId: string) => void;
  /** Left out where a note cannot be released from a body: in a sketch, every note is the sketch body's. */
  onDetach?: (noteId: string) => void;
  /** Left out where the AI agent has no notes to read: in a sketch. */
  onForAiChange?: (noteId: string, forAi: boolean) => void;
  onRemove: (noteId: string) => void;
  onEditingIdChange: (noteId: string | null) => void;
}) {
  const pointCardDrag = useRef<{ pointerId: number; heldBy: Element | null; startX: number; startY: number; origin: PointCardOffset } | null>(null);
  // The card or pin touched last stands in front of the others, whatever its place in the list (#329).
  const [frontId, setFrontId] = useState<string | null>(null);
  const pressedPinRef = useRef<string | null>(null);
  const pointCount = overlay.notes.filter((note) => note.point).length;
  const lineCount = overlay.notes.filter((note) => note.line).length;
  return (
    <div className="note-overlay" aria-label={t("editor.tool.note")}>
      {overlay.notes.map((note) => {
        if (note.behind) return null;
        const open = !note.collapsed;
        return (
          <div
            key={note.id}
            className={`note-pin-anchor ${open ? "open" : ""} ${note.flipped ? "flipped" : ""}`}
            style={{ left: note.screenX, top: note.screenY, ...(frontId === note.id ? { zIndex: 6 } : {}) }}
            onPointerDownCapture={() => setFrontId(note.id)}
          >
            <button
              type="button"
              className={`note-pin ${note.attached ? "attached" : ""} ${note.point || note.line ? "point-pin" : ""} ${note.line ? "guide-line-pin" : ""} ${note.point && coveredPivot && sameReferencePoint(note, coveredPivot) ? "under-pivot" : ""}`}
              title={note.line ? t("guideLine.pinHint") : note.point ? t("point.move") : t("note.move")}
              aria-label={note.line ? t("guideLine.cardTitle") : note.point ? t("point.title") : `${t("editor.tool.note")} ${note.index}`}
              onPointerDown={(event) => {
                pressedPinRef.current = note.id;
                if (note.line) {
                  event.stopPropagation();
                  return;
                }
                onPinPointerDown(event, note.id);
              }}
              onPointerMove={(event) => { if (!note.line) onPinPointerMove(event, note.id); }}
              onPointerUp={(event) => { if (!note.line) onPinPointerUp(event, note.id); }}
              // A drag the system calls off (a gesture, a palm, a pen out of range) ends as one let go: the move becomes one step.
              onPointerCancel={(event) => { if (!note.line) onPinPointerUp(event, note.id); }}
              onLostPointerCapture={(event) => { if (!note.line) onPinPointerUp(event, note.id); }}
              onClick={(event) => {
                // A finger's click goes to what lies under it by then: the tap that placed the note would fold its new
                // card shut. A click of the keyboard has no press (detail 0).
                const pressed = pressedPinRef.current === note.id;
                pressedPinRef.current = null;
                if (pressed || event.detail === 0) onToggle(note.id);
              }}
            >
              {note.line ? (
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <line x1="2" y1="12" x2="12" y2="2" stroke="currentColor" strokeWidth="2.4" strokeDasharray="3 2" strokeLinecap="round" />
                </svg>
              ) : note.point ? <Crosshair size={15} strokeWidth={2.6} aria-hidden="true" /> : note.index}
            </button>
            {open && note.line ? (() => {
              const offset = pointCardOffsets[note.id] ?? pointCardOffset;
              const alongX = typeof note.z2 === "number" && Math.abs(note.z2 - note.z) < 1e-4;
              const alongZ = typeof note.x2 === "number" && Math.abs(note.x2 - note.x) < 1e-4;
              const fmt = (value: number) => shownNumber(formatLengthMm(value, workspace.accuracy, workspace));
              return (
              <div
                className="note-card point-card guide-line-card"
                style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={keepTypingOnPress}
              >
                <strong
                  className="point-card-handle"
                  title={t("panel.moveHint")}
                  onPointerDown={(event) => {
                    if (event.button !== 0 || dragHeldByAnotherPointer(pointCardDrag.current, event.pointerId)) return;
                    capturePointer(event.currentTarget, event.pointerId);
                    pointCardDrag.current = { pointerId: event.pointerId, heldBy: event.currentTarget, startX: event.clientX, startY: event.clientY, origin: offset };
                  }}
                  onPointerMove={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, false);
                  }}
                  onPointerUp={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    pointCardDrag.current = null;
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, true);
                  }}
                  onPointerCancel={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    pointCardDrag.current = null;
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, true);
                  }}
                  onLostPointerCapture={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    pointCardDrag.current = null;
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, true);
                  }}
                  onDoubleClick={() => onPointCardOffsetChange(note.id, { x: 0, y: 0 }, true)}
                >
                  {t("guideLine.cardTitle")}
                </strong>
                <div className="guide-line-coords">
                  {alongZ ? <span>{t("prop.positionX")}: {fmt(note.x)}</span> : null}
                  {alongX ? <span>{t("prop.positionY")}: {fmt(displayY(note.z))}</span> : null}
                  <span>{t("prop.positionZ")}: {fmt(note.y)}</span>
                </div>
                <div className="note-card-actions">
                  <span className="note-hint">{t("point.hint")}</span>
                  <span className="note-card-end">
                    <GuideHelpLink section="referencePoints" className="note-help-link" iconSize={16} />
                    <button type="button" className="note-action danger" onClick={() => onRemove(note.id)}>{t("common.delete")}</button>
                  </span>
                </div>
                {lineCount > 1 && onRemoveAllGuideLines ? (
                  <button type="button" className="note-action danger point-delete-all" onClick={onRemoveAllGuideLines}>{t("guideLine.deleteAll", { count: lineCount })}</button>
                ) : null}
              </div>
              );
            })() : open && note.point ? (() => {
              const offset = pointCardOffsets[note.id] ?? pointCardOffset;
              return (
              <div
                className="note-card point-card"
                style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={keepTypingOnPress}
              >
                <strong
                  className="point-card-handle"
                  title={t("panel.moveHint")}
                  onPointerDown={(event) => {
                    if (event.button !== 0 || dragHeldByAnotherPointer(pointCardDrag.current, event.pointerId)) return;
                    capturePointer(event.currentTarget, event.pointerId);
                    pointCardDrag.current = { pointerId: event.pointerId, heldBy: event.currentTarget, startX: event.clientX, startY: event.clientY, origin: offset };
                  }}
                  onPointerMove={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, false);
                  }}
                  onPointerUp={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    pointCardDrag.current = null;
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, true);
                  }}
                  onPointerCancel={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    pointCardDrag.current = null;
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, true);
                  }}
                  onLostPointerCapture={(event) => {
                    const drag = pointCardDrag.current;
                    if (!drag || drag.pointerId !== event.pointerId) return;
                    pointCardDrag.current = null;
                    onPointCardOffsetChange(note.id, { x: drag.origin.x + event.clientX - drag.startX, y: drag.origin.y + event.clientY - drag.startY }, true);
                  }}
                  onDoubleClick={() => onPointCardOffsetChange(note.id, { x: 0, y: 0 }, true)}
                >
                  {t("point.title")}
                </strong>
                <PointCoordinateField label={t("prop.positionX")} value={note.x} workspace={workspace} onCommit={(x) => onPointChange(note.id, { x })} />
                <PointCoordinateField label={t("prop.positionY")} value={displayY(note.z)} workspace={workspace} onCommit={(y) => onPointChange(note.id, { z: insideZ(y) })} />
                <PointCoordinateField label={t("prop.positionZ")} value={note.y} workspace={workspace} onCommit={(y) => onPointChange(note.id, { y })} />
                <div className="note-card-actions">
                  <span className="note-hint">{t("point.hint")}</span>
                  <span className="note-card-end">
                    <GuideHelpLink section="referencePoints" className="note-help-link" iconSize={16} />
                    <button type="button" className="note-action danger" onClick={() => onRemove(note.id)}>{t("common.delete")}</button>
                  </span>
                </div>
                {pointCount > 1 && onRemoveAllPoints ? (
                  <button type="button" className="note-action danger point-delete-all" onClick={onRemoveAllPoints}>{t("point.deleteAll", { count: pointCount })}</button>
                ) : null}
              </div>
              );
            })() : open ? (
              <div className="note-card" onPointerDown={(event) => event.stopPropagation()} onMouseDown={keepTypingOnPress}>
                <NoteText
                  value={note.text}
                  focused={editingId === note.id}
                  onFocus={() => onEditingIdChange(note.id)}
                  onBlur={() => {
                    onEditingIdChange(null);
                    onTextCommit(note.id);
                  }}
                  onChange={(text) => onTextChange(note.id, text)}
                />
                {note.reply ? (
                  <div className="note-reply">
                    <span className="note-reply-label">{t("note.reply")}</span>
                    {note.reply}
                  </div>
                ) : null}
                {onForAiChange ? (
                  <label className="note-for-ai" title={t("note.forAiHint")}>
                    <input type="checkbox" checked={Boolean(note.forAi)} onChange={(event) => onForAiChange(note.id, event.target.checked)} />
                    {t("note.forAi")}
                  </label>
                ) : null}
                <div className="note-card-actions">
                  {!onDetach ? <span /> : note.attached ? (
                    <button type="button" className="note-action" onClick={() => onDetach(note.id)}>{t("note.detach")}</button>
                  ) : <span className="note-hint">{t("note.free")}</span>}
                  <span className="note-card-end">
                    <GuideHelpLink section="notes" className="note-help-link" iconSize={16} />
                    <button type="button" className="note-action danger" onClick={() => onRemove(note.id)}>{t("common.delete")}</button>
                  </span>
                </div>
                {/* Last in the card: when the field loses focus and the line goes, nothing above it moves out from under a click. */}
                {editingId === note.id ? <span className="note-hint">{t("note.enterHint")}</span> : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function TapeCentreMark({ x, y, snapped = false }: { x: number; y: number; snapped?: boolean }) {
  return (
    <g className={`tape-centre ${snapped ? "snapped" : ""}`}>
      <circle cx={x} cy={y} r="7" />
      <path d={`M${x - 4.5},${y} h9 M${x},${y - 4.5} v9`} />
    </g>
  );
}

/** What the hint beside a snapped centre says it is the middle of. */
const TAPE_CENTRE_HINTS: Record<TapeCentreKind, MessageKey> = {
  face: "camera.tapeCentreFace",
  hole: "camera.tapeCentreHole",
  circle: "camera.tapeCentreCircle",
};

/** A readout over the view, moved in from its left and right edge as far as its own width asks for. */
function TapeTip({ className, x, top, children }: { className: string; x: number; top: number; children: ReactNode }) {
  const tipRef = useRef<HTMLSpanElement>(null);
  // Measured once it is there, before it is painted: its width comes from its text.
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (tip) tip.style.left = `${tapeReadoutLeft(x, tip.offsetWidth, tip.parentElement?.clientWidth ?? 0)}px`;
  });
  return <span ref={tipRef} className={className} style={{ left: x, top }}>{children}</span>;
}

/** The centre hint, the thickness and the length of the second point, stacked above the pointer. */
function TapeHoverReadouts({ hover }: { hover: NonNullable<TapeOverlayState["hover"]> }) {
  const readout = hover.preview !== undefined ? shownNumber(hover.preview) : (hover.thickness && !hover.centre
    ? t("camera.tapeThickness", { thickness: `${shownNumber(hover.thickness.text)} ${currentLengthUnitLabel()}` })
    : null);
  // On a centre the hint already sits there, so the length goes beyond it, on the same side.
  const { centre, readout: place } = tapeReadoutStack(hover.screenY, Boolean(hover.centre), readout ? readout.split("\n").length : 0);
  return (
    <>
      {hover.centre && centre ? (
        <TapeTip className={`tape-tip tape-centre-hint ${centre.above ? "above" : ""}`} x={hover.screenX} top={centre.top}>
          {t(TAPE_CENTRE_HINTS[hover.centre])}
        </TapeTip>
      ) : null}
      {readout && place ? (
        <TapeTip className={`tape-tip ${hover.preview ? "" : "tape-thickness-tip"} ${place.above ? "above" : ""}`} x={hover.screenX} top={place.top}>
          {readout}
        </TapeTip>
      ) : null}
    </>
  );
}

export function TapeOverlay({
  overlay,
  startPointId,
  active,
  deleteMode,
  barMode = false,
  quickDelete = false,
  moveMode,
  onPointPointerDown,
  onPointPointerMove,
  onPointPointerUp,
  onSegmentPointerDown,
  onMarkMiddle,
  onEditLength,
  editingLengthId = null,
}: {
  overlay: TapeOverlayState;
  startPointId: string | null;
  active: boolean;
  deleteMode: boolean;
  /** A click on a measurement makes a bar along it: its line and its label take the click, as while deleting. */
  barMode?: boolean;
  quickDelete?: boolean;
  moveMode: boolean;
  onPointPointerDown: (event: ReactPointerEvent<SVGCircleElement>, pointId: string) => void;
  onPointPointerMove: (event: ReactPointerEvent<SVGCircleElement>, pointId: string) => void;
  onPointPointerUp: (event: ReactPointerEvent<SVGCircleElement>, pointId: string) => void;
  /** The line, and while deleting the label too: on a hole the line is its small, often hidden rim (#1613). */
  onSegmentPointerDown: (event: ReactPointerEvent<Element>, segmentId: string) => void;
  /** Puts a reference point in the middle of a measurement (#323). */
  onMarkMiddle?: (segmentId: string) => void;
  /** Opens the field to type a length, which moves the body at one end (#823). */
  onEditLength?: (segmentId: string) => void;
  /** The measurement whose field is open: the field stands where its number was, so the number goes meanwhile. */
  editingLengthId?: string | null;
}) {
  // The line or the label under the pointer: either brings a faded measurement back; only the label shows the deltas.
  const [hovered, setHovered] = useState<{ segmentId: string; onLabel: boolean } | null>(null);
  const [hoveredPointId, setHoveredPointId] = useState<string | null>(null);
  const hoveredSegmentId = hovered?.segmentId ?? null;
  const hoverSegment = (segmentId: string, onLabel: boolean) => ({
    onPointerEnter: () => setHovered({ segmentId, onLabel }),
    onPointerLeave: () => setHovered((current) => (current?.segmentId === segmentId && current.onLabel === onLabel ? null : current)),
  });
  // The field that stands in for a label shows the reach along each axis itself.
  const hoveredSegment = hovered?.onLabel ? overlay.segments.find((segment) => segment.id === hovered.segmentId && segment.id !== editingLengthId && segment.deltas) : undefined;
  const hoverClass = (segment: { id: string; occluded: boolean }) => `${segment.id === hoveredSegmentId ? "hovered" : ""} ${segment.occluded ? "occluded" : ""}`;
  const hoveredPoint = overlay.points.find((point) => point.id === hoveredPointId && !point.behind);
  const picksSegment = deleteMode || barMode;
  return (
    <div className={`tape-overlay ${active ? "active" : ""} ${deleteMode ? "delete-mode" : ""} ${barMode ? "bar-mode" : ""} ${quickDelete ? "quick-delete" : ""} ${moveMode ? "move-mode" : ""}`} aria-label={t("aria.tapeMeasurements")}>
      <svg className="tape-guides" width="100%" height="100%" aria-hidden="true">
        {overlay.segments.map((segment) => (
          <g key={segment.id} className={`tape-segment-group ${hoverClass(segment)}`}>
            <path className="tape-segment-casing" d={segment.screenPath} fill="none" />
            <path className="tape-segment" d={segment.screenPath} fill="none" />
            <path className="tape-segment-hit" d={segment.screenPath} fill="none" onPointerDown={(event) => onSegmentPointerDown(event, segment.id)} {...hoverSegment(segment.id, false)} />
          </g>
        ))}
        {overlay.points.filter((point) => !point.behind).map((point) => (
          <circle
            key={point.id}
            className={`tape-point ${point.id === startPointId ? "pending" : ""}`}
            cx={point.screenX}
            cy={point.screenY}
            r="5"
            onPointerDown={(event) => onPointPointerDown(event, point.id)}
            onPointerMove={(event) => onPointPointerMove(event, point.id)}
            onPointerUp={(event) => onPointPointerUp(event, point.id)}
            onPointerCancel={(event) => onPointPointerUp(event, point.id)}
            onLostPointerCapture={(event) => onPointPointerUp(event, point.id)}
            onPointerEnter={() => setHoveredPointId(point.id)}
            onPointerLeave={() => setHoveredPointId((current) => (current === point.id ? null : current))}
          />
        ))}
        {active && overlay.hover?.edgeScreenPath ? <path className="tape-hover-edge" d={overlay.hover.edgeScreenPath} fill="none" /> : null}
        {active && overlay.pending ? (
          <g className="tape-pending">
            {[overlay.pending.start, overlay.pending.target].map((mark, index) => (mark ? (
              <g key={index} className={index === 0 ? "tape-element start" : "tape-element target"}>
                {mark.path ? <path d={mark.path} fill="none" /> : null}
                {mark.dot ? <circle cx={mark.dot.x} cy={mark.dot.y} r="6" /> : null}
              </g>
            ) : null))}
            {overlay.pending.line ? <line className="tape-pending-line" x1={overlay.pending.line.x1} y1={overlay.pending.line.y1} x2={overlay.pending.line.x2} y2={overlay.pending.line.y2} /> : null}
          </g>
        ) : null}
        {/* A centre on offer is a cross in a circle, unlike a corner; the one the point sits on is drawn in full (Discussion #610). */}
        {/* Through the body from the point under the pointer to where the material ends: the thickness read there (Discussion #1820). */}
        {active && overlay.hover?.thickness ? (
          <>
            <line className="tape-thickness-line" x1={overlay.hover.thickness.x1} y1={overlay.hover.thickness.y1} x2={overlay.hover.thickness.screenX} y2={overlay.hover.thickness.screenY} />
            {overlay.hover.thickness.endShown ? <circle className="tape-thickness-end" cx={overlay.hover.thickness.screenX} cy={overlay.hover.thickness.screenY} r="3" /> : null}
          </>
        ) : null}
        {active ? overlay.hover?.centres?.map((centre, index) => <TapeCentreMark key={`centre-${index}`} x={centre.screenX} y={centre.screenY} />) : null}
        {active && overlay.hover ? (
          overlay.hover.centre
            ? <TapeCentreMark x={overlay.hover.screenX} y={overlay.hover.screenY} snapped />
            : <circle className="tape-hover-point" cx={overlay.hover.screenX} cy={overlay.hover.screenY} r="5" />
        ) : null}
      </svg>
      {overlay.segments.map((segment) => {
        if (segment.id === editingLengthId) return null;
        const content = (
          <>
            {segment.axes ? <span className="tape-label-axes">{segment.axes}</span> : null}
            {shownNumber(segment.label)}
          </>
        );
        // What pointing at the label says: the body a typed length moves, or why it cannot be typed (Discussion #610).
        const hint = onEditLength && !picksSegment ? segment.lengthHint : "";
        // A button, so the keyboard reaches it too: Enter or Space opens the field. Its name is the distance with its
        // unit, the hint its description.
        return segment.editable && onEditLength && !picksSegment ? (
          <button
            key={`${segment.id}-label`}
            type="button"
            className={`tape-label editable ${hoverClass(segment)}`}
            style={{ left: segment.labelX, top: segment.labelY }}
            title={hint}
            aria-label={t("camera.tapeDistance", { length: `${shownNumber(segment.label)} ${currentLengthUnitLabel()}` })}
            onPointerDown={(event) => {
              // Shift or Ctrl/Cmd held in Add measurement deletes the measurement here as on its line (#1613).
              if (quickDelete) {
                onSegmentPointerDown(event, segment.id);
                return;
              }
              event.stopPropagation();
            }}
            onClick={() => onEditLength(segment.id)}
            {...hoverSegment(segment.id, true)}
          >
            {content}
          </button>
        ) : (
          // A label that cannot be typed says why when it is pointed at, so it catches the pointer like one with a tip.
          // While deleting or making bars, the label takes the click as its line does: on a hole the line is the rim, small and often
          // hidden in the hole, and the number is what one clicks (#1613).
          <span
            key={`${segment.id}-label`}
            className={`tape-label ${hoverClass(segment)} ${segment.deltas ? "has-deltas" : ""} ${hint ? "has-hint" : ""} ${deleteMode || quickDelete ? "deletable" : ""} ${barMode ? "bar-pick" : ""}`}
            style={{ left: segment.labelX, top: segment.labelY }}
            title={hint || undefined}
            onPointerDown={picksSegment || quickDelete ? (event) => onSegmentPointerDown(event, segment.id) : undefined}
            {...hoverSegment(segment.id, true)}
          >
            {content}
          </span>
        );
      })}
      {hoveredSegment ? (
        // On the far side of the label from its line, so the tip covers neither.
        <TapeTip
          className={`tape-tip ${hoveredSegment.labelY <= hoveredSegment.midY ? "above" : "below"}`}
          x={hoveredSegment.labelX}
          top={hoveredSegment.labelY + (hoveredSegment.labelY <= hoveredSegment.midY ? -16 : 16)}
        >
          {shownNumber(hoveredSegment.deltas)}
        </TapeTip>
      ) : null}
      {/* The readouts that follow the pointer. A dragged point shows its own coordinates there, so they keep quiet. */}
      {active && !hoveredPoint && overlay.hover ? <TapeHoverReadouts hover={overlay.hover} /> : null}
      {hoveredPoint ? (() => {
        const place = tapeReadoutPlacement(hoveredPoint.screenY, 1);
        return (
          <TapeTip className={`tape-tip ${place.above ? "above" : ""}`} x={hoveredPoint.screenX} top={place.above ? hoveredPoint.screenY - 10 : place.top}>
            {shownNumber(hoveredPoint.coordinates)}
          </TapeTip>
        );
      })() : null}
      {onMarkMiddle && !picksSegment && !quickDelete ? overlay.segments.map((segment) => (
        <button
          key={`${segment.id}-mark`}
          type="button"
          className={`tape-mark ${hoverClass(segment)}`}
          style={{ left: segment.midX, top: segment.midY }}
          title={t("camera.tapeMarkMiddle")}
          aria-label={t("camera.tapeMarkMiddle")}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onMarkMiddle(segment.id)}
          {...hoverSegment(segment.id, false)}
        />
      )) : null}
    </div>
  );
}

export type RulerDimensionOverlayItem = {
  key: string;
  rulerId: string;
  shapeId: string;
  field: RulerDimensionField | null;
  value: number;
  label: string;
  labelX: number;
  labelY: number;
  handleX: number;
  handleY: number;
  /** The handle that places a copy along the ruler; only on a ruler lying flat, where the copy lands on the plate. */
  hasHandle: boolean;
};

export type RulerDimensionOverlayState = {
  items: RulerDimensionOverlayItem[];
};

/** Where a ruler body stands and which way it points, tipped or turned (#799). */
export function rulerPoseOfShape(ruler: WorkplaneShape): RulerPose {
  return {
    x: ruler.x,
    y: shapeCenter(ruler).y,
    z: ruler.z,
    rotation: ruler.rotation,
    rotationX: ruler.rotationX,
    rotationZ: ruler.rotationZ,
    length: shapeWidth(ruler),
    crossWidth: shapeDepth(ruler),
  };
}

/**
 * Wer neben einem Lineal steht, bekommt seine Ausdehnung entlang dessen Achse
 * eingeblendet - kein eigener Werkzeugmodus, das Lineal ist einfach ein
 * Koerper auf der Arbeitsflaeche. Rechnet ueber alle Lineale und alle anderen
 * Formen; bei der ueblichen Formenzahl ist das billig genug fuer jeden Sync.
 */
export function syncRulerDimensionOverlay(
  state: ThreeState | null,
  shapes: WorkplaneShape[],
  overlayRef: MutableRefObject<RulerDimensionOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<RulerDimensionOverlayState | null>>,
  accuracy: MeasurementAccuracy,
) {
  const items: RulerDimensionOverlayItem[] = [];
  if (state) {
    const rulers = shapes.filter((shape) => shape.kind === "ruler" && !shape.hidden);
    const topY = shapes.reduce((max, shape) => Math.max(max, (shape.elevation ?? 0) + shape.height), 0);
    rulers.forEach((ruler) => {
      const rulerPose = rulerPoseOfShape(ruler);
      const flat = rulerLiesFlat(ruler);
      const axisAcross = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternionForShape(ruler));
      shapes.forEach((candidate) => {
        if (candidate.id === ruler.id || isNonSolidShape(candidate) || candidate.hidden) return;
        const match = measuredRulerMatch(rulerDimensionMatch(rulerPose, {
          x: candidate.x,
          y: shapeCenter(candidate).y,
          z: candidate.z,
          rotation: candidate.rotation,
          rotationX: candidate.rotationX,
          rotationZ: candidate.rotationZ,
          width: shapeWidth(candidate),
          height: candidate.height,
          depth: shapeDepth(candidate),
        }), rulerPose, candidate);
        if (!match) return;
        const acrossSign = match.acrossOffset >= 0 ? 1 : -1;
        const labelAcross = acrossSign * (rulerPose.crossWidth / 2 + 16);
        const labelAlong = pointAlongRuler(rulerPose, match.alongOffset);
        // Flat, the numbers hover above everything so no body hides them; a tipped ruler shows them beside itself.
        const labelWorld = flat
          ? new THREE.Vector3(labelAlong.x + axisAcross.x * labelAcross, topY + 6, labelAlong.z + axisAcross.z * labelAcross)
          : new THREE.Vector3(labelAlong.x, labelAlong.y, labelAlong.z).addScaledVector(axisAcross, labelAcross);
        const handleAt = pointAlongRuler(rulerPose, match.alongOffset + match.extentAlong / 2);
        const handleWorld = new THREE.Vector3(handleAt.x, topY + 6, handleAt.z);
        const labelScreen = projectToScreenInFront(labelWorld, state);
        if (!labelScreen) return;
        const handleScreen = projectToScreenInFront(handleWorld, state);
        items.push({
          key: `${ruler.id}:${candidate.id}`,
          rulerId: ruler.id,
          shapeId: candidate.id,
          field: match.alignedField,
          value: match.extentAlong,
          label: formatMeasure(match.extentAlong, accuracy),
          labelX: labelScreen.x,
          labelY: labelScreen.y,
          handleX: handleScreen?.x ?? 0,
          handleY: handleScreen?.y ?? 0,
          hasHandle: flat && handleScreen !== null,
        });
      });
    });
  }
  const previous = overlayRef.current;
  if (previous && previous.items.length === 0 && items.length === 0) {
    return;
  }
  const next = { items };
  // Drawn again in every frame the view renders: the same labels at the same places are not set again, or the whole
  // view would be drawn anew by React with each frame.
  if (previous && JSON.stringify(previous) === JSON.stringify(next)) return;
  overlayRef.current = next;
  setOverlay(next);
}

export function RulerDimensionOverlay({
  overlay,
  onLabelClick,
  onHandlePointerDown,
  onHandlePointerMove,
  onHandlePointerUp,
}: {
  overlay: RulerDimensionOverlayState;
  onLabelClick: (item: RulerDimensionOverlayItem) => void;
  onHandlePointerDown: (event: ReactPointerEvent<HTMLButtonElement>, item: RulerDimensionOverlayItem) => void;
  onHandlePointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onHandlePointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  if (overlay.items.length === 0) {
    return null;
  }
  return (
    <div className="ruler-dimension-overlay" aria-label={t("aria.rulerDimensions")}>
      {overlay.items.map((item) => (
        <span key={item.key}>
          {item.field ? (
            <button
              type="button"
              className="ruler-dimension-label editable"
              style={{ left: item.labelX, top: item.labelY }}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => onLabelClick(item)}
            >
              {shownNumber(item.label)}
            </button>
          ) : (
            <span className="ruler-dimension-label" style={{ left: item.labelX, top: item.labelY }}>
              {shownNumber(item.label)}
            </span>
          )}
          {item.hasHandle ? (
            <button
              type="button"
              className="ruler-duplicate-handle"
              aria-label={t("camera.duplicateAlongRuler")}
              title={t("camera.duplicateAlongRuler")}
              style={{ left: item.handleX, top: item.handleY }}
              onPointerDown={(event) => onHandlePointerDown(event, item)}
              onPointerMove={onHandlePointerMove}
              onPointerUp={onHandlePointerUp}
              onPointerCancel={onHandlePointerUp}
              onLostPointerCapture={onHandlePointerUp}
            >
              <Plus size={12} strokeWidth={3} aria-hidden="true" />
            </button>
          ) : null}
        </span>
      ))}
    </div>
  );
}

/** Ein platziertes Winkellineal - reines Bildschirm-Werkzeug wie das Massband, kein Koerper, nicht gespeichert (siehe layerling-lineal.md). */
export type CornerRulerInstance = {
  id: string;
  /** Die Ecke in Weltkoordinaten, immer in der Ebene von `workplane`. */
  corner: PlacementPoint;
  /** Die Arbeitsebene beim Ablegen - auf der Platte die Platte, sonst die Flaeche (#105). Ziehen bleibt in ihr. */
  workplane: PlacementWorkplane;
  /** Richtung der beiden Arme und der Hoehe; ein Klick auf den Griff dreht sie um die Normale. */
  frame: CornerRulerFrame;
  armLengthX: number;
  armLengthZ: number;
  mode?: CornerRulerMode;
  /** Single numbers that count differently from `mode`, for instance a standing body: the middle in x and z, the bottom in height. */
  axisModes?: CornerRulerAxisModes;
  /** Whether a body in front of the ruler hides its lines (true when left out); false keeps them always in view. */
  occlude?: boolean;
  /** The measures of the bodies at the arms are shown only for the selected bodies (false when left out, #831). */
  selectedOnly?: boolean;
  /** How long the third arm, standing up from the corner along the normal, is (CORNER_RULER_DEFAULT_ARM_ELEVATION when left out, Discussion #1649). */
  armLengthElevation?: number;
  /** The arms switched away from the start: the two in the plane on, the third off (Discussion #1649). */
  arms?: Partial<Record<CornerRulerAxis, boolean>>;
};

/** A tick number or a neighbour's measure on the screen; `hidden` when a body stands in front of the place it belongs to. */
type CornerRulerLabelScreen = { x: number; y: number; text: string; hidden?: boolean };

export type CornerRulerNeighborLabel = { key: string; x: number; y: number; text: string; hidden?: boolean };

type CornerRulerOverlayItem = {
  id: string;
  mode: CornerRulerMode;
  modes: Record<CornerRulerAxis, CornerRulerMode>;
  handleX: number;
  handleY: number;
  handleBehind?: boolean;
  /**
   * Where the arms end on the screen, and how long they are: their ends are dragged to make them longer or shorter
   * (Discussion #1469). `grip` is false for an arm switched off, and for the third arm while it points almost at the
   * eye, where its end would lie on the corner's handle (Discussion #1649).
   */
  ends: Record<CornerRulerAxis, { x: number; y: number; text: string; grip: boolean }>;
  /** Which of the three arms are shown (Discussion #1649). */
  arms: Record<CornerRulerAxis, boolean>;
  /** The axis of the position fields (X, Y, Z) that each green number counts along: by where its arm points (#597). */
  axisNames: Record<CornerRulerAxis, "X" | "Y" | "Z">;
  /** True when a body in front hides the ruler's lines; false when they stay in view. */
  occlude: boolean;
  /** True when the bodies at the arms show no measures of their own. */
  selectedOnly: boolean;
  labels: CornerRulerLabelScreen[];
  neighborLabels: CornerRulerNeighborLabel[];
  selectedCoordinate?: {
    shapeIds: string[];
    xValue: number;
    zValue: number;
    elevationValue: number;
    xLabel: { x: number; y: number; text: string; behind?: boolean };
    zLabel: { x: number; y: number; text: string; behind?: boolean };
    elevationLabel: { x: number; y: number; text: string; behind?: boolean };
  } | null;
};

export type CornerRulerOverlayState = {
  items: CornerRulerOverlayItem[];
};

/** Bemassungslabel eines Nachbarn an einem Arm - reine Ablesung, kein Eintippen (siehe layerling-lineal.md). */
function cornerRulerNeighborLabel(
  key: string,
  armPose: { x: number; z: number; rotation: number; length: number; crossWidth: number },
  acrossAxis: THREE.Vector3,
  match: RulerDimensionMatch,
  topY: number,
  state: ThreeState,
  accuracy: MeasurementAccuracy,
  occlude: boolean,
  surfaces?: () => readonly THREE.Object3D[],
): CornerRulerNeighborLabel | null {
  const acrossSign = match.acrossOffset >= 0 ? 1 : -1;
  const labelAcross = acrossSign * (CORNER_RULER_ARM_WIDTH / 2 + 16);
  const labelAlong = pointAlongRuler(armPose, match.alongOffset);
  const labelWorld = new THREE.Vector3(labelAlong.x + acrossAxis.x * labelAcross, topY + 6, labelAlong.z + acrossAxis.z * labelAcross);
  const labelScreen = projectToScreenInFront(labelWorld, state);
  if (!labelScreen) return null;
  return { key, x: labelScreen.x, y: labelScreen.y, text: formatMeasure(match.extentAlong, accuracy), hidden: occlude && worldPointHidden(labelWorld, state, undefined, surfaces?.()) };
}

/**
 * Projiziert jede platzierte Winkellineal-Instanz auf den Bildschirm: die
 * Ecke, die beiden Arm-Endpunkte, jeden Teilstrich (`cornerRulerTicks`),
 * die relative Bemaßung des ausgewählten Körpers (wie in similar tools) sowie
 * die automatische Bemaßung weiterer Formen am Lineal.
 * Die Zahlen, der Griff und die Schalter sind Bildschirm-Darstellung; Arme, Teilstriche, Pfeile und Hilfslinien
 * sind Linien im Raum (`syncCornerRulerWorldLines`), damit ein Koerper davor sie verdecken kann (Forum).
 */
export function syncCornerRulerToolOverlay(
  state: ThreeState | null,
  rulers: CornerRulerInstance[],
  shapes: WorkplaneShape[],
  selectedIds: string[],
  overlayRef: MutableRefObject<CornerRulerOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<CornerRulerOverlayState | null>>,
  accuracy: MeasurementAccuracy,
  /** Dark and graphite draw the lines lighter; the dark brown vanished on the dark grid (Discussion #1686). */
  theme: ResolvedAppTheme = "light",
) {
  const items: CornerRulerOverlayItem[] = [];
  const worldRulers: CornerRulerWorldLines[] = [];
  if (state) {
    // The surfaces that can hide a number, gathered once for all the hiding tests of this frame, and only when one is asked.
    let opaque: THREE.Mesh[] | undefined;
    const surfaces = () => (opaque ??= opaqueShapeSurfaces(state));
    const topY = shapes.reduce((max, shape) => Math.max(max, (shape.elevation ?? 0) + shape.height), 0);
    // Mehrere markierte Koerper zaehlen zusammen wie einer: gemessen wird
    // ihre gemeinsame Umrissbox, wie beim Abstand zum Nullpunkt.
    const wanted = new Set(selectedIds);
    const selectedShapes = shapes.filter((s) => wanted.has(s.id) && !s.hidden && !isNonSolidShape(s));

    rulers.forEach((ruler) => {
      const armWidth = CORNER_RULER_ARM_WIDTH;
      const modes = cornerRulerAxisModes(ruler.mode, ruler.axisModes);
      // The one button shows the middle only when all three numbers count to it.
      const mode: CornerRulerMode = modes.x === "midpoint" && modes.z === "midpoint" && modes.elevation === "midpoint" ? "midpoint" : "endpoint";
      const xAxis = new THREE.Vector3(ruler.frame.xAxis.x, ruler.frame.xAxis.y, ruler.frame.xAxis.z).normalize();
      const zAxis = new THREE.Vector3(ruler.frame.zAxis.x, ruler.frame.zAxis.y, ruler.frame.zAxis.z).normalize();
      const yAxis = new THREE.Vector3(ruler.frame.normal.x, ruler.frame.normal.y, ruler.frame.normal.z).normalize();
      const corner = new THREE.Vector3(ruler.corner.x, ruler.corner.y, ruler.corner.z);

      const cornerInFront = projectToScreenInFront(corner, state);
      const handleBehind = cornerInFront === null;
      const handleScreen = cornerInFront ?? { x: 0, y: 0 };
      // A body in front of the ruler hides its lines, unless the ruler was told to stay in view.
      const occlude = ruler.occlude !== false;
      const lines: CornerRulerWorldLines = { id: ruler.id, occlude, lift: yAxis.toArray() as [number, number, number], arms: [], ticks: [], arrows: [], guides: [] };
      const pushSegment = (target: number[], a: THREE.Vector3, b: THREE.Vector3) => {
        target.push(a.x, a.y, a.z, b.x, b.y, b.z);
      };
      // The third arm stands up from the corner along the normal, switched on by hand; any arm can be switched off,
      // one stays (Discussion #1649).
      const shown = cornerRulerArmsShown(ruler.arms);
      const armLengthElevation = ruler.armLengthElevation ?? CORNER_RULER_DEFAULT_ARM_ELEVATION;
      const xArmEnd = corner.clone().addScaledVector(xAxis, ruler.armLengthX);
      const zArmEnd = corner.clone().addScaledVector(zAxis, ruler.armLengthZ);
      const elevationArmEnd = corner.clone().addScaledVector(yAxis, armLengthElevation);
      if (shown.x) pushSegment(lines.arms, corner, xArmEnd);
      if (shown.z) pushSegment(lines.arms, corner, zArmEnd);
      if (shown.elevation) pushSegment(lines.arms, corner, elevationArmEnd);
      const xEndInFront = projectToScreenInFront(xArmEnd, state);
      const zEndInFront = projectToScreenInFront(zArmEnd, state);
      const elevationEndInFront = projectToScreenInFront(elevationArmEnd, state);
      const xEndHandle = xEndInFront ?? { x: 0, y: 0 };
      const zEndHandle = zEndInFront ?? { x: 0, y: 0 };
      const elevationEndHandle = elevationEndInFront ?? { x: 0, y: 0 };
      // Looking along the third arm its end lies on the corner's handle and would take its clicks.
      const elevationEndClear = elevationEndInFront !== null && (handleBehind || Math.hypot(elevationEndHandle.x - handleScreen.x, elevationEndHandle.y - handleScreen.y) > CORNER_RULER_END_CLEARANCE_PX);

      const labels: CornerRulerLabelScreen[] = [];
      const buildTicks = (axisDir: THREE.Vector3, acrossDir: THREE.Vector3, length: number) => {
        const armLabels: Array<Omit<CornerRulerLabelScreen, "hidden"> & { world: THREE.Vector3 }> = [];
        cornerRulerTicks(length, currentLengthUnitLabel()).forEach((tick) => {
          const base = corner.clone().addScaledVector(axisDir, tick.offset);
          pushSegment(lines.ticks, base, base.clone().addScaledVector(acrossDir, armWidth * tick.height));
          if (tick.label) {
            const labelWorld = base.clone().addScaledVector(acrossDir, armWidth * 0.95);
            if (depthInFrontOfCamera(labelWorld, state) > 0) {
              const labelScreen = projectToScreen(labelWorld, state);
              armLabels.push({ x: labelScreen.x, y: labelScreen.y, text: tick.label, world: labelWorld });
            }
          }
        });
        // Zoomed out the numbers' plates would cover each other: every 2nd, 5th ... (Discussion #1704). Whether a
        // body hides a number is asked only for the numbers kept: the thinning looks at the places alone.
        labels.push(...thinCornerRulerLabels(armLabels).map(({ world, ...label }) => ({ ...label, hidden: occlude && worldPointHidden(world, state, undefined, surfaces()) })));
      };
      // Die Teilstriche zeigen nach aussen (weg vom jeweils anderen Arm),
      // wie bei vergleichbaren Programmen - nicht in die Ecke hinein, wo sonst platzierte
      // Formen sitzen wuerden.
      if (shown.x) buildTicks(xAxis, zAxis.clone().negate(), ruler.armLengthX);
      if (shown.z) buildTicks(zAxis, xAxis.clone().negate(), ruler.armLengthZ);
      // The third arm's ticks point away from the arm along x, out of the corner where bodies stand.
      if (shown.elevation) buildTicks(yAxis, xAxis.clone().negate(), armLengthElevation);

      let selectedCoordinate: CornerRulerOverlayItem["selectedCoordinate"] = null;
      if (selectedShapes.length) {
        const bounds = measuredShapesExtent(selectedShapes, xAxis, yAxis, zAxis, corner);
        const coords = computeCornerRulerRelativeCoordinates({
          rulerCorner: ruler.corner,
          rulerRotation: 0,
          frame: ruler.frame,
          mode: ruler.mode,
          axisModes: ruler.axisModes,
          bounds,
        });

        const world = (point: { x: number; y: number; z: number }) => new THREE.Vector3(point.x, point.y, point.z);
        const xEndWorld = world(coords.xEndpointOnAxis);
        const zEndWorld = world(coords.zEndpointOnAxis);
        const elevBaseWorld = world(coords.elevationBasePoint);
        const elevTargetWorld = world(coords.elevationTargetPoint);
        const xArrow = projectSegmentToScreen(corner, xEndWorld, state);
        const zArrow = projectSegmentToScreen(corner, zEndWorld, state);
        const elevArrow = projectSegmentToScreen(elevBaseWorld, elevTargetWorld, state);

        const dxX = xArrow ? xArrow.x2 - xArrow.x1 : 0;
        const dyX = xArrow ? xArrow.y2 - xArrow.y1 : 0;
        const lenX = Math.hypot(dxX, dyX) || 1;
        const normX = { x: -dyX / lenX, y: dxX / lenX };
        const sideX = normX.y >= 0 ? 1 : -1;
        const xLabelPos = xArrow ? {
          x: (xArrow.x1 + xArrow.x2) / 2 + normX.x * 22 * sideX,
          y: (xArrow.y1 + xArrow.y2) / 2 + normX.y * 22 * sideX,
        } : { x: 0, y: 0 };

        const dxZ = zArrow ? zArrow.x2 - zArrow.x1 : 0;
        const dyZ = zArrow ? zArrow.y2 - zArrow.y1 : 0;
        const lenZ = Math.hypot(dxZ, dyZ) || 1;
        const normZ = { x: -dyZ / lenZ, y: dxZ / lenZ };
        const sideZ = normZ.x <= 0 ? 1 : -1;
        const zLabelPos = zArrow ? {
          x: (zArrow.x1 + zArrow.x2) / 2 + normZ.x * 22 * sideZ,
          y: (zArrow.y1 + zArrow.y2) / 2 + normZ.y * 22 * sideZ,
        } : { x: 0, y: 0 };

        let elevationLabelPos = elevArrow ? {
          x: (elevArrow.x1 + elevArrow.x2) / 2 + 28,
          y: (elevArrow.y1 + elevArrow.y2) / 2,
        } : { x: 0, y: 0 };
        // At height 0 the middle of the height arrow is the body's corner, so the number lay on the body
        // (#1279). The body's outline on the screen moves it out beside the body and keeps it clear there.
        const bodyScreen = elevArrow ? cornerRulerBodyScreenBox(bounds, corner, xAxis, yAxis, zAxis, state) : null;
        if (bodyScreen && elevArrow) {
          elevationLabelPos = cornerRulerElevationFieldBesideBody(elevationLabelPos, (elevArrow.x1 + elevArrow.x2) / 2, bodyScreen);
        }

        // A body at the corner leaves no distance: the three fields would sit on each other and on the ruler's
        // buttons (#777), so they step aside. Where there is room they stay at the middle of their arrows.
        const [xFieldPos, zFieldPos, elevationFieldPos] = spreadCornerRulerFields(
          [xLabelPos, zLabelPos, elevationLabelPos],
          handleBehind ? [] : [{ x: handleScreen.x, y: handleScreen.y + 2, halfWidth: 34, halfHeight: 30 }],
          undefined,
          [undefined, undefined, bodyScreen ? [bodyScreen] : undefined],
        );
        selectedCoordinate = {
          shapeIds: selectedShapes.map((shape) => shape.id),
          xValue: coords.x,
          zValue: coords.z,
          elevationValue: coords.elevation,
          xLabel: { x: xFieldPos.x, y: xFieldPos.y, text: formatMeasure(coords.x, accuracy), ...(xArrow ? {} : { behind: true }) },
          zLabel: { x: zFieldPos.x, y: zFieldPos.y, text: formatMeasure(coords.z, accuracy), ...(zArrow ? {} : { behind: true }) },
          elevationLabel: { x: elevationFieldPos.x, y: elevationFieldPos.y, text: formatMeasure(coords.elevation, accuracy), ...(elevArrow ? {} : { behind: true }) },
        };
        // The numbers' arrows, and the guide lines along the floor to the body (not up in the air at its middle).
        pushSegment(lines.arrows, corner, xEndWorld);
        pushSegment(lines.arrows, corner, zEndWorld);
        pushSegment(lines.arrows, elevBaseWorld, elevTargetWorld);
        pushSegment(lines.guides, xEndWorld, world(coords.xTargetPoint));
        pushSegment(lines.guides, zEndWorld, world(coords.zTargetPoint));
      }

      const neighborLabels: CornerRulerNeighborLabel[] = [];
      // Die Masse der Formen an den Armen gibt es nur auf der Platte; auf einer
      // Flaeche zeigt das Winkellineal nur die Abstaende der Auswahl (#105).
      const flatRotation = cornerRulerFlatRotation(ruler.frame);
      shapes.forEach((candidate) => {
        if (flatRotation === null || ruler.selectedOnly) return;
        if (isNonSolidShape(candidate) || candidate.hidden) return;
        if (wanted.has(candidate.id)) return;
        const { armX, armZ } = cornerRulerDimensionMatchesFromCorner(
          { x: ruler.corner.x, z: ruler.corner.z },
          flatRotation,
          ruler.armLengthX,
          ruler.armLengthZ,
          armWidth,
          {
            x: candidate.x,
            z: candidate.z,
            rotation: candidate.rotation,
            rotationX: candidate.rotationX,
            rotationZ: candidate.rotationZ,
            width: shapeWidth(candidate),
            height: candidate.height,
            depth: shapeDepth(candidate),
          },
        );
        if (armX && shown.x) {
          const pose = { x: ruler.corner.x, z: ruler.corner.z, rotation: flatRotation, length: ruler.armLengthX, crossWidth: armWidth };
          const label = cornerRulerNeighborLabel(
            `${ruler.id}:${candidate.id}:x`,
            pose,
            zAxis, measuredRulerMatch(armX, pose, candidate), topY, state, accuracy, occlude, surfaces,
          );
          if (label) neighborLabels.push(label);
        }
        if (armZ && shown.z) {
          const pose = { x: ruler.corner.x, z: ruler.corner.z, rotation: flatRotation + 90, length: ruler.armLengthZ, crossWidth: armWidth };
          const label = cornerRulerNeighborLabel(
            `${ruler.id}:${candidate.id}:z`,
            pose,
            xAxis, measuredRulerMatch(armZ, pose, candidate), topY, state, accuracy, occlude, surfaces,
          );
          if (label) neighborLabels.push(label);
        }
      });

      items.push({
        id: ruler.id,
        mode,
        modes,
        handleX: handleScreen.x,
        handleY: handleScreen.y,
        ...(handleBehind ? { handleBehind } : {}),
        ends: {
          x: { x: xEndHandle.x, y: xEndHandle.y, text: `${formatMeasure(ruler.armLengthX, accuracy)} ${currentLengthUnitLabel()}`, grip: shown.x && xEndInFront !== null },
          z: { x: zEndHandle.x, y: zEndHandle.y, text: `${formatMeasure(ruler.armLengthZ, accuracy)} ${currentLengthUnitLabel()}`, grip: shown.z && zEndInFront !== null },
          elevation: { x: elevationEndHandle.x, y: elevationEndHandle.y, text: `${formatMeasure(armLengthElevation, accuracy)} ${currentLengthUnitLabel()}`, grip: shown.elevation && elevationEndClear },
        },
        arms: shown,
        axisNames: { x: worldAxisNameOfDirection(xAxis), z: worldAxisNameOfDirection(zAxis), elevation: worldAxisNameOfDirection(yAxis) },
        occlude,
        selectedOnly: ruler.selectedOnly === true,
        labels,
        neighborLabels,
        selectedCoordinate,
      });
      worldRulers.push(lines);
    });
    syncCornerRulerWorldLines(state, worldRulers, theme);
  }
  const previous = overlayRef.current;
  if (previous && previous.items.length === 0 && items.length === 0) {
    return;
  }
  const next = { items };
  // Drawn again in every frame the view renders: the same labels at the same places are not set again, or the whole
  // view would be drawn anew by React with each frame.
  if (previous && JSON.stringify(previous) === JSON.stringify(next)) return;
  overlayRef.current = next;
  setOverlay(next);
}

function sameNumbers(a: readonly number[], b: readonly number[]) {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return false;
  }
  return true;
}

function sameCornerRulerWorldLines(a: CornerRulerWorldLines[], b: CornerRulerWorldLines[]) {
  return a.length === b.length && a.every((ruler, index) => {
    const other = b[index];
    return ruler.id === other.id && ruler.occlude === other.occlude && sameNumbers(ruler.lift, other.lift)
      && sameNumbers(ruler.arms, other.arms) && sameNumbers(ruler.ticks, other.ticks)
      && sameNumbers(ruler.arrows, other.arrows) && sameNumbers(ruler.guides, other.guides);
  });
}

/** The lines of one ruler in the room: every list holds segments as x1 y1 z1 x2 y2 z2. `lift` is the ruler plane's normal. */
type CornerRulerWorldLines = {
  id: string;
  occlude: boolean;
  lift: [number, number, number];
  arms: number[];
  ticks: number[];
  arrows: number[];
  guides: number[];
};

/** How far the lines stand off the ruler's plane, so they do not flicker against a plate or a body lying on it. */
const CORNER_RULER_LINE_LIFT = 0.05;

/**
 * Whether a body stands between the camera and a point of the room: a ray through the point's place on the
 * screen, against the bodies, stopping a little short of the point itself.
 */
/**
 * Whether a body stands between the camera and the point. What the section view cuts away, see-through bodies
 * and holes hide nothing; neither does `ignoredShapeId`, the body a measurement runs across.
 */
function isTransparentMaterial(material: THREE.Material | THREE.Material[] | null | undefined) {
  if (!material) return false;
  return Array.isArray(material) ? material.length > 0 && material.every((entry) => entry.transparent) : Boolean(material.transparent);
}

/**
 * The bodies' surfaces that can hide a point: visible meshes of the shape layer that are not see-through. A caller
 * testing many points in one frame (the protractor, the corner snap) collects them once and hands them to
 * `worldPointHidden`, instead of each call walking the whole shape layer again.
 */
export function opaqueShapeSurfaces(state: ThreeState): THREE.Mesh[] {
  const surfaces: THREE.Mesh[] = [];
  state.shapeLayer.traverseVisible((object) => {
    if (object instanceof THREE.Mesh && !isTransparentMaterial(object.material)) surfaces.push(object);
  });
  return surfaces;
}

/** Active clipping planes cutting the scene: the section plane and any renderer-wide planes (e.g. layer view's lower cut). */
export function activeClippingPlanes(state: Pick<ThreeState, "sectionPlane" | "renderer">): THREE.Plane[] {
  const globalPlanes = state.renderer?.clippingPlanes;
  if (!state.sectionPlane && (!globalPlanes || globalPlanes.length === 0)) return [];
  const planes: THREE.Plane[] = [];
  if (state.sectionPlane) planes.push(state.sectionPlane);
  if (globalPlanes?.length) {
    for (let i = 0; i < globalPlanes.length; i += 1) {
      planes.push(globalPlanes[i]);
    }
  }
  return planes;
}

/** Whether any active clipping plane (section view or layer view's lower cut on renderer.clippingPlanes) cuts `point` away. */
export function pointCutAway(state: Pick<ThreeState, "sectionPlane" | "renderer">, point: THREE.Vector3): boolean {
  if (state.sectionPlane && state.sectionPlane.distanceToPoint(point) < -0.001) return true;
  const globalPlanes = state.renderer?.clippingPlanes;
  if (globalPlanes?.length) {
    for (let i = 0; i < globalPlanes.length; i += 1) {
      if (globalPlanes[i].distanceToPoint(point) < -0.001) return true;
    }
  }
  return false;
}

/** Whether any clipping plane is currently active on the scene or renderer. */
export function hasActiveClipping(state: Pick<ThreeState, "sectionPlane" | "renderer">): boolean {
  return Boolean(state.sectionPlane || state.renderer?.clippingPlanes?.length);
}

const hiddenTestHits: THREE.Intersection[] = [];

export function worldPointHidden(point: THREE.Vector3, state: ThreeState, ignoredShapeId?: string, surfaces?: readonly THREE.Object3D[]) {
  state.camera.updateMatrixWorld();
  const ndc = point.clone().project(state.camera);
  if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y) || Math.abs(ndc.x) > 1.2 || Math.abs(ndc.y) > 1.2) return false;
  const raycaster = state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean };
  const previousLayers = raycaster.layers.mask;
  const previousFirstHitOnly = raycaster.firstHitOnly;
  setPickRayFromCamera(raycaster, new THREE.Vector2(ndc.x, ndc.y), state.camera);
  raycaster.layers.set(RENDER_LAYER_SHAPES);
  if (hasActiveClipping(state) && previousFirstHitOnly) raycaster.firstHitOnly = false;
  const along = point.clone().sub(raycaster.ray.origin).dot(raycaster.ray.direction);
  const savedFar = raycaster.far;
  raycaster.far = Math.max(0, along - 0.5);
  // Only the bodies' surfaces can hide a point: their edge lines are left out of the ray, as testing a ray against
  // every point of a dense mesh's lines took most of the time (Discussion #2464). See-through ones, and the body a
  // measurement runs across, are left out before the ray. One surface at a time, stopping at the first that hides
  // the point (Antigravity round 37): each surface gives the same hits as when all were cast at once.
  let hit = false;
  try {
    for (const object of surfaces ?? opaqueShapeSurfaces(state)) {
      if (!(object instanceof THREE.Mesh) || !object.visible || isTransparentMaterial(object.material)) continue;
      if (ignoredShapeId && object.userData.shapeId === ignoredShapeId) continue;
      hiddenTestHits.length = 0;
      raycaster.intersectObject(object, false, hiddenTestHits);
      if (hiddenTestHits.some((entry) => !pointCutAway(state, entry.point))) {
        hit = true;
        break;
      }
    }
  } finally {
    hiddenTestHits.length = 0;
    raycaster.far = savedFar;
    raycaster.layers.mask = previousLayers;
    raycaster.firstHitOnly = previousFirstHitOnly;
  }
  return hit;
}

/**
 * The arms, ticks, arrows and guide lines of the corner rulers as wide lines in the room. A ruler that
 * hides behind bodies tests depth; one that stays in view draws over everything. The lines only depend
 * on the rulers and the selection, not on the camera, so they are rebuilt only when those change.
 */
export function syncCornerRulerWorldLines(state: ThreeState, rulers: CornerRulerWorldLines[], theme: ResolvedAppTheme = "light") {
  const layer = state.cornerRulerLayer;
  // Compared number by number: a JSON string of every tick's coordinates was built in each frame the view moved
  // (Antigravity round 37).
  // The square's own colour from the settings; "" leaves it to the theme.
  const own = getCornerRulerColor();
  const previous = layer.userData.cornerRulerLines as { theme: ResolvedAppTheme; own: string; rulers: CornerRulerWorldLines[] } | undefined;
  if (previous && previous.theme === theme && previous.own === own && sameCornerRulerWorldLines(previous.rulers, rulers)) return;
  layer.userData.cornerRulerLines = { theme, own, rulers };
  disposeChildren(layer);
  const rect = viewScreenSize(state);
  const addLines = (ruler: CornerRulerWorldLines, points: number[], style: { color: string; width: number; opacity: number; dashed?: boolean; order: number }) => {
    if (!points.length) return;
    const lifted = points.slice();
    for (let index = 0; index < lifted.length; index += 3) {
      lifted[index] += ruler.lift[0] * CORNER_RULER_LINE_LIFT;
      lifted[index + 1] += ruler.lift[1] * CORNER_RULER_LINE_LIFT;
      lifted[index + 2] += ruler.lift[2] * CORNER_RULER_LINE_LIFT;
    }
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(lifted);
    // One material per look, kept (marked cached, so disposeChildren leaves it): a new one at every step of a
    // drag let three.js drop the compiled shaders with the old one and compile them again (Antigravity round 31).
    // The colour is set on it instead of being part of the key, or every colour tried in the settings would stay.
    const key = `ruler:${style.width}:${style.opacity}:${style.dashed ? 1 : 0}:${ruler.occlude ? 1 : 0}`;
    let material = sharedOverlayMaterials.get(key) as LineMaterial | undefined;
    if (!material) {
      material = new LineMaterial({
        color: style.color,
        linewidth: style.width,
        worldUnits: false,
        transparent: true,
        opacity: style.opacity,
        depthTest: ruler.occlude,
        depthWrite: false,
        alphaToCoverage: false,
      });
      if (style.dashed) {
        material.dashed = true;
        material.dashSize = 2.5;
        material.gapSize = 2;
      }
      // Lines on a plane that a plate or a body also lies in: the lines win the tie.
      material.polygonOffset = true;
      material.polygonOffsetFactor = -2;
      material.polygonOffsetUnits = -4;
      material.toneMapped = false;
      material.userData.cached = true;
      sharedOverlayMaterials.set(key, material);
    }
    material.color.set(style.color);
    material.resolution.set(Math.max(1, rect.width), Math.max(1, rect.height));
    const object = new LineSegments2(geometry, material);
    if (style.dashed) object.computeLineDistances();
    object.renderOrder = style.order;
    object.frustumCulled = false;
    setObjectRenderLayer(object, RENDER_LAYER_HELPERS);
    layer.add(object);
  };
  // Dark and graphite: the orange of the tape measure for the arms, a light tan for the ticks (Discussion #1686).
  const dark = theme === "dark";
  rulers.forEach((ruler) => {
    addLines(ruler, ruler.arrows, { color: "#4caf50", width: 6, opacity: 0.35, order: 1000 });
    addLines(ruler, ruler.guides, { color: "#81c784", width: 1.2, opacity: 0.85, dashed: true, order: 1001 });
    addLines(ruler, ruler.ticks, { color: own || (dark ? "#d9b48a" : "#8a6a45"), width: 1.2, opacity: 1, order: 1002 });
    addLines(ruler, ruler.arms, { color: own || CORNER_RULER_THEME_COLOR[theme], width: 2.2, opacity: 1, order: 1003 });
  });
  state.needsRender = true;
}

export function CornerRulerToolOverlay({
  overlay,
  onHandlePointerDown,
  onHandlePointerMove,
  onHandlePointerUp,
  onDelete,
  onToggleMode,
  onToggleAxisMode,
  onToggleOcclude,
  onToggleSelectedOnly,
  onArmEndPointerDown,
  onArmEndPointerMove,
  onArmEndPointerUp,
  onArmsToPlate,
  onToggleArm,
  onCoordinateClick,
}: {
  overlay: CornerRulerOverlayState;
  onHandlePointerDown: (event: ReactPointerEvent<SVGCircleElement>, id: string) => void;
  onHandlePointerMove: (event: ReactPointerEvent<SVGCircleElement>, id: string) => void;
  onHandlePointerUp: (event: ReactPointerEvent<SVGCircleElement>, id: string) => void;
  onDelete: (id: string) => void;
  onToggleMode: (id: string) => void;
  onToggleAxisMode: (id: string, axis: CornerRulerAxis) => void;
  /** Switches whether a body in front hides the ruler's lines. */
  onToggleOcclude: (id: string) => void;
  /** Switches whether the bodies at the arms show their measures without being selected (#831). */
  onToggleSelectedOnly: (id: string) => void;
  /** Dragging an arm's end makes that arm longer or shorter (Discussion #1469), the third one too (Discussion #1649). */
  onArmEndPointerDown: (event: ReactPointerEvent<SVGCircleElement>, id: string, arm: CornerRulerAxis) => void;
  onArmEndPointerMove: (event: ReactPointerEvent<SVGCircleElement>, id: string, arm: CornerRulerAxis) => void;
  onArmEndPointerUp: (event: ReactPointerEvent<SVGCircleElement>, id: string, arm: CornerRulerAxis) => void;
  /** Makes both arms as long as the build plate is wide and deep (Discussion #1469). */
  onArmsToPlate: (id: string) => void;
  /** Shows or hides one of the three arms; the last one shown stays (Discussion #1649). */
  onToggleArm: (id: string, arm: CornerRulerAxis) => void;
  onCoordinateClick: (rulerId: string, shapeIds: string[], axis: "x" | "z" | "elevation", value: number, x: number, y: number) => void;
}) {
  // The square whose three arm switches are open beside its arms button.
  const [armsOpenFor, setArmsOpenFor] = useState<string | null>(null);
  const ownColor = useSyncExternalStore(subscribeToCornerRulerColor, getCornerRulerColor, () => "");
  if (overlay.items.length === 0) {
    return null;
  }
  return (
    <div
      className="corner-ruler-overlay"
      aria-label={t("aria.cornerRulerTool")}
      style={ownColor ? { "--corner-ruler-color": ownColor } as CSSProperties : undefined}
    >
      <svg className="corner-ruler-guides" width="100%" height="100%" aria-hidden="true">
        {overlay.items.map((item) => (
          <g key={item.id} className="corner-ruler-group">
            {!item.handleBehind ? (
              <circle
                className="corner-ruler-handle"
                cx={item.handleX}
                cy={item.handleY}
                r="6"
                onPointerDown={(event) => onHandlePointerDown(event, item.id)}
                onPointerMove={(event) => onHandlePointerMove(event, item.id)}
                onPointerUp={(event) => onHandlePointerUp(event, item.id)}
                onPointerCancel={(event) => onHandlePointerUp(event, item.id)}
                onLostPointerCapture={(event) => onHandlePointerUp(event, item.id)}
              />
            ) : null}
            {(["x", "z", "elevation"] as const).filter((arm) => item.ends[arm].grip).map((arm) => (
              <circle
                key={arm}
                className="corner-ruler-end-handle"
                cx={item.ends[arm].x}
                cy={item.ends[arm].y}
                r="5"
                data-arm={arm}
                style={{ cursor: cornerRulerArmCursor({ x: item.handleX, y: item.handleY }, item.ends[arm]) }}
                onPointerDown={(event) => onArmEndPointerDown(event, item.id, arm)}
                onPointerMove={(event) => onArmEndPointerMove(event, item.id, arm)}
                onPointerUp={(event) => onArmEndPointerUp(event, item.id, arm)}
                onPointerCancel={(event) => onArmEndPointerUp(event, item.id, arm)}
                onLostPointerCapture={(event) => onArmEndPointerUp(event, item.id, arm)}
              >
                <title>{t("ruler.armEnd", { length: shownNumber(item.ends[arm].text) })}</title>
              </circle>
            ))}
          </g>
        ))}
      </svg>
      {overlay.items.map((item) => (
        <span key={`${item.id}-labels`}>
          {item.labels.map((label, index) => (
            <span key={index} className={`corner-ruler-tick-label${label.hidden ? " hidden" : ""}`} style={{ left: label.x, top: label.y }}>
              {shownNumber(label.text)}
            </span>
          ))}
          {item.neighborLabels.map((label) => (
            <span key={label.key} className={`ruler-dimension-label${label.hidden ? " hidden" : ""}`} style={{ left: label.x, top: label.y }}>
              {shownNumber(label.text)}
            </span>
          ))}
          {item.selectedCoordinate ? (
            <>
              {/* Each green number with the switch that makes it count to the edge or the middle, in one frame (forum). */}
              {(["x", "z", "elevation"] as const).map((axis) => {
                const selected = item.selectedCoordinate!;
                const label = axis === "x" ? selected.xLabel : axis === "z" ? selected.zLabel : selected.elevationLabel;
                if (label.behind) return null;
                const value = axis === "x" ? selected.xValue : axis === "z" ? selected.zValue : selected.elevationValue;
                const middle = item.modes[axis] === "midpoint";
                const axisName = item.axisNames[axis];
                return (
                  <span key={axis} className="ruler-coordinate-field" style={{ left: label.x, top: label.y }}>
                    <button
                      type="button"
                      className="corner-ruler-mode-toggle ruler-axis-mode-toggle"
                      aria-label={`${t("aria.toggleCornerRulerMode")} (${axisName})`}
                      title={middle ? t("ruler.mode.midpoint") : t("ruler.mode.endpoint")}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => onToggleAxisMode(item.id, axis)}
                    >
                      {middle ? <Crosshair size={10} strokeWidth={2.5} aria-hidden="true" /> : <Rows3 size={10} strokeWidth={2.5} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      className="ruler-coordinate-badge"
                      aria-label={t(axisName === "X" ? "aria.rulerCoordinateX" : axisName === "Y" ? "aria.rulerCoordinateZ" : "aria.rulerCoordinateElevation")}
                      title={t(axisName === "X" ? "ruler.coordinate.x" : axisName === "Y" ? "ruler.coordinate.z" : "ruler.coordinate.elevation")}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => onCoordinateClick(item.id, selected.shapeIds, axis, value, label.x, label.y)}
                    >
                      <span className="ruler-coordinate-axis" aria-hidden="true">{axisName.toLowerCase()}</span>
                      {shownNumber(label.text)}
                    </button>
                  </span>
                );
              })}
            </>
          ) : null}
          {!item.handleBehind ? (
            <>
              <button
                type="button"
                className="corner-ruler-mode-toggle"
                style={{ left: item.handleX - 16, top: item.handleY - 14 }}
            aria-label={t("aria.toggleCornerRulerMode")}
            title={item.mode === "midpoint" ? t("ruler.mode.midpoint") : t("ruler.mode.endpoint")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onToggleMode(item.id)}
          >
            {item.mode === "midpoint" ? (
              <Crosshair size={11} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Rows3 size={11} strokeWidth={2.5} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className={`corner-ruler-mode-toggle corner-ruler-occlude-toggle${item.occlude ? " active" : ""}`}
            style={{ left: item.handleX, top: item.handleY + 18 }}
            aria-label={t("aria.toggleCornerRulerOcclude")}
            aria-pressed={item.occlude}
            title={item.occlude ? t("ruler.occlude.on") : t("ruler.occlude.off")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onToggleOcclude(item.id)}
          >
            {item.occlude ? <EyeOff size={11} strokeWidth={2.5} aria-hidden="true" /> : <Eye size={11} strokeWidth={2.5} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className={`corner-ruler-mode-toggle corner-ruler-selected-toggle${item.selectedOnly ? " active" : ""}`}
            style={{ left: item.handleX, top: item.handleY + 36 }}
            aria-label={t("aria.toggleCornerRulerSelectedOnly")}
            aria-pressed={item.selectedOnly}
            title={item.selectedOnly ? t("ruler.selectedOnly.on") : t("ruler.selectedOnly.off")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onToggleSelectedOnly(item.id)}
          >
            <MousePointer2 size={11} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="corner-ruler-mode-toggle corner-ruler-plate-toggle"
            style={{ left: item.handleX, top: item.handleY + 72 }}
            aria-label={t("aria.cornerRulerArmsToPlate")}
            title={t("ruler.armsToPlate")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onArmsToPlate(item.id)}
          >
            <Maximize2 size={11} strokeWidth={2.5} aria-hidden="true" />
          </button>
          {/* The arms: the two in the plane and the third standing up, each shown or hidden (Discussion #1649). Above
              the plate button, which stays the lowest. */}
          <button
            type="button"
            className={`corner-ruler-mode-toggle corner-ruler-arms-toggle${armsOpenFor === item.id ? " active" : ""}`}
            style={{ left: item.handleX, top: item.handleY + 54 }}
            aria-label={t("aria.cornerRulerArms")}
            aria-expanded={armsOpenFor === item.id}
            title={t("ruler.arms")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setArmsOpenFor((open) => open === item.id ? null : item.id)}
          >
            <Axis3d size={11} strokeWidth={2.5} aria-hidden="true" />
          </button>
          {armsOpenFor === item.id ? (["x", "z", "elevation"] as const).map((arm, index) => {
            const axisName = item.axisNames[arm];
            const on = item.arms[arm];
            const last = on && (["x", "z", "elevation"] as const).filter((entry) => item.arms[entry]).length === 1;
            return (
              <button
                key={arm}
                type="button"
                className={`corner-ruler-mode-toggle corner-ruler-arm-toggle axis-${axisName.toLowerCase()}${on ? " active" : ""}`}
                style={{ left: item.handleX + 20 + index * 19, top: item.handleY + 54 }}
                aria-label={t("aria.cornerRulerArm", { axis: axisName })}
                aria-pressed={on}
                disabled={last}
                title={last ? t("ruler.arm.last", { axis: axisName }) : on ? t("ruler.arm.hide", { axis: axisName }) : t("ruler.arm.show", { axis: axisName })}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onToggleArm(item.id, arm)}
              >
                {axisName}
              </button>
            );
          }) : null}
              <button
                type="button"
                className="corner-ruler-delete"
                style={{ left: item.handleX + 16, top: item.handleY - 14 }}
                aria-label={t("aria.deleteCornerRuler")}
                title={t("aria.deleteCornerRuler")}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onDelete(item.id)}
              >
                <X size={10} strokeWidth={3} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </span>
      ))}
    </div>
  );
}

export function syncOriginDimensionWorldLines(state: ThreeState, frame: OriginDimensionFrame | null, theme: ResolvedAppTheme) {
  const layer = state.originDimensionLayer;
  const signature = frame
    ? [frame.origin.x, frame.origin.y, frame.origin.z, frame.distanceX, frame.distanceZ, frame.distanceHeight ?? null, frame.heightFoot?.toArray().join(",") ?? "", theme].join(":")
    : "";
  if (layer.userData.originDimensionSignature === signature) {
    return;
  }
  layer.userData.originDimensionSignature = signature;
  disposeChildren(layer);
  if (!frame || (frame.distanceX === null && frame.distanceZ === null && (frame.distanceHeight ?? null) === null)) {
    state.needsRender = true;
    return;
  }

  const origin = frame.origin;
  const solidColor = ORIGIN_DIMENSION_LINE_COLOR[theme];
  const solidPoints: number[] = [];

  const addSegment = (points: number[], start: THREE.Vector3, end: THREE.Vector3) => {
    points.push(start.x, start.y, start.z, end.x, end.y, end.z);
  };
  const addWideSegments = (points: number[], color: string, linewidth: number, opacity: number, renderOrder: number) => {
    if (points.length === 0) {
      return;
    }
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(points);
    const material = sharedOverlayLineMaterial(state, { color, linewidth, opacity, depthTest: false });
    const lines = new LineSegments2(geometry, material);
    lines.renderOrder = renderOrder;
    lines.frustumCulled = false;
    setObjectRenderLayer(lines, RENDER_LAYER_HELPERS);
    layer.add(lines);
  };
  const addArrow = (endpoint: THREE.Vector3, direction: THREE.Vector3, magnitude: number) => {
    const arrowLength = Math.min(1.1, Math.max(0.26, magnitude * 0.5));
    const arrowWidth = arrowLength * 0.72;
    const base = endpoint.clone().addScaledVector(direction, -arrowLength);
    // Across the line and level; a line straight up or down (the height) takes X across.
    const level = Math.hypot(direction.x, direction.z) > 1e-6;
    const perpendicular = (level ? new THREE.Vector3(-direction.z, 0, direction.x).normalize() : new THREE.Vector3(1, 0, 0)).multiplyScalar(arrowWidth / 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([
        endpoint.x, endpoint.y, endpoint.z,
        base.x + perpendicular.x, base.y + perpendicular.y, base.z + perpendicular.z,
        base.x - perpendicular.x, base.y - perpendicular.y, base.z - perpendicular.z,
      ], 3),
    );
    const arrow = new THREE.Mesh(geometry, sharedOverlayArrowMaterial(solidColor));
    arrow.renderOrder = 1002;
    arrow.frustumCulled = false;
    setObjectRenderLayer(arrow, RENDER_LAYER_HELPERS);
    layer.add(arrow);
  };

  const addLeg = (endpoint: THREE.Vector3 | null, from: THREE.Vector3 = origin) => {
    if (!endpoint) return;
    const delta = endpoint.clone().sub(from);
    const length = delta.length();
    if (length < 1e-9) return;
    const direction = delta.multiplyScalar(1 / length);
    const overrun = Math.min(2, Math.max(0.5, length * 0.15));
    const start = from.clone().addScaledVector(direction, -overrun);
    addSegment(solidPoints, start, endpoint);
    addArrow(endpoint, direction, length);
  };

  addLeg(frame.xEndpoint);
  addLeg(frame.zEndpoint);
  if (frame.heightFoot && frame.heightEnd) addLeg(frame.heightEnd, frame.heightFoot);

  addWideSegments(solidPoints, solidColor, 1.45, 1, 1001);
  state.needsRender = true;
}

export function shapeCenter(shape: WorkplaneShape) {
  return new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
}

export function shapeLocalExtents(shape: WorkplaneShape) {
  const footprint = shapeOverallFootprintDimensions(shape);
  return {
    x: footprint.width / 2,
    y: shape.height / 2,
    z: footprint.depth / 2,
  };
}

type AxisProjectionBounds = {
  min: THREE.Vector3;
  max: THREE.Vector3;
};

// Walking every vertex of an imported mesh is too slow to do on each pointer
// move, and a drag hands in a fresh copy of the shape for every move. Moving a
// shape only shifts its bounds, so they are kept per mesh, measured from the
// shape's centre, for as long as nothing but the position changes.
// Copies of a shape share one mesh, hence a short list per mesh.
const importedShapeProjectionBoundsCache = new WeakMap<object, Array<{ shape: WorkplaneShape; byAxis: Map<string, AxisProjectionBounds> }>>();

const MAX_PROJECTION_BOUNDS_PER_MESH = 16;

/**
 * Fields the measured bounds do not read: where the body stands, and its name, colour, marks and switches. With
 * the id among the compared fields every copy of a mesh had an entry of its own, and twenty copies measured in
 * one pass pushed each other out of the sixteen places, measuring all their points again every time
 * (Antigravity round 31).
 */
const PROJECTION_BOUNDS_SKIP = new Set(["x", "z", "elevation", "id", "name", "nameTyped", "defaultNameOf", "color", "gridfinityLabelColor", "paint", "locked", "shapeLocked",
  "hidden", "transparent", "multicolor", "multicolorFromPaint", "finish", "listFolder", "formulas", "pinnedSizes", "pinnedSelections"]);

function sameShapeApartFromPosition(a: WorkplaneShape, b: WorkplaneShape) {
  if (a === b) return true;
  const left = a as unknown as Record<string, unknown>;
  const right = b as unknown as Record<string, unknown>;
  for (const key in left) {
    if (!PROJECTION_BOUNDS_SKIP.has(key) && left[key] !== right[key]) return false;
  }
  for (const key in right) {
    if (!PROJECTION_BOUNDS_SKIP.has(key) && !(key in left) && right[key] !== undefined) return false;
  }
  return true;
}

function shapeForProjectionBoundsCache(shape: WorkplaneShape): WorkplaneShape {
  if (shape.paint === undefined) return shape;
  const copy: WorkplaneShape = { ...shape };
  delete copy.paint;
  return copy;
}

function importedShapeProjectionBounds(
  shape: WorkplaneShape,
  xAxis: THREE.Vector3,
  yAxis: THREE.Vector3,
  zAxis: THREE.Vector3,
) {
  // A body wrapped round a cylinder keeps the cylinder as its box, the same one the properties show and the
  // alignment centres; its points cover only an arc and an engraving reaches a hair past it, so measuring
  // them showed 92.30 by 91.72 for a 92.2 mm wrap, and typing 92.2 changed nothing (#987).
  if (!shape.importedMesh?.positions.length || shape.cylinderWrap) {
    return null;
  }

  const axisKey = [...xAxis.toArray(), ...yAxis.toArray(), ...zAxis.toArray()].map((value) => value.toFixed(6)).join(":");
  let meshCache = importedShapeProjectionBoundsCache.get(shape.importedMesh);
  if (!meshCache) {
    meshCache = [];
    importedShapeProjectionBoundsCache.set(shape.importedMesh, meshCache);
  }
  let entry = meshCache.find((candidate) => sameShapeApartFromPosition(candidate.shape, shape));
  if (!entry) {
    entry = { shape: shapeForProjectionBoundsCache(shape), byAxis: new Map() };
    meshCache.push(entry);
    if (meshCache.length > MAX_PROJECTION_BOUNDS_PER_MESH) meshCache.shift();
  }
  const shapeCache = entry.byAxis;
  const center = shapeCenter(shape);
  const centerOffset = new THREE.Vector3(center.dot(xAxis), center.dot(yAxis), center.dot(zAxis));
  const cached = shapeCache.get(axisKey);
  if (cached) {
    return {
      min: cached.min.clone().add(centerOffset),
      max: cached.max.clone().add(centerOffset),
    };
  }

  const preserveSize = preservesEdgeTreatmentSize(shape);
  const positions = preserveSize ? resizedImportedMeshPositions(shape) : shape.importedMesh.positions;
  const scaleX = preserveSize ? 1 : shapeWidth(shape) / Math.max(0.001, shape.importedMesh.baseWidth);
  const scaleY = preserveSize ? 1 : shape.height / Math.max(0.001, shape.importedMesh.baseHeight);
  const scaleZ = preserveSize ? 1 : shapeDepth(shape) / Math.max(0.001, shape.importedMesh.baseDepth);
  const quaternion = quaternionForShape(shape);
  const min = new THREE.Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const max = new THREE.Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
  const point = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const tapered = shapeHasTaper(shape);
  const deformed = shapeHasExtrudeDeform(shape);
  // A body with a rotation pivot of its own twists about the vertical through it, not about its origin.
  const twistPivot = deformed ? extrudeTwistPivot(shape) : undefined;
  const pivotX = twistPivot?.x ?? 0;
  const pivotZ = twistPivot?.z ?? 0;
  let taperMinY = Number.POSITIVE_INFINITY;
  let taperMaxY = Number.NEGATIVE_INFINITY;
  if (tapered || deformed) {
    for (let index = 1; index < positions.length; index += 3) {
      const localY = positions[index] * scaleY;
      taperMinY = Math.min(taperMinY, localY);
      taperMaxY = Math.max(taperMaxY, localY);
    }
  }
  const taperHeight = Math.max(1e-6, taperMaxY - taperMinY);

  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  for (let index = 0; index + 2 < positions.length; index += 3) {
    const localY = positions[index + 1] * scaleY;
    const normalizedHeight = (tapered || deformed) ? (localY - taperMinY) / taperHeight : 0;
    const widthScale = tapered ? shapeTaperScaleAt(shape, normalizedHeight, "width") : 1;
    const depthScale = tapered ? shapeTaperScaleAt(shape, normalizedHeight, "depth") : 1;
    let localX = positions[index] * scaleX * widthScale;
    let localZ = positions[index + 2] * scaleZ * depthScale;
    if (deformed) {
      const deform = shapeExtrudeDeformAt(shape, normalizedHeight);
      const cos = Math.cos(deform.twistRadians);
      const sin = Math.sin(deform.twistRadians);
      const aboutX = localX - pivotX;
      const aboutZ = localZ - pivotZ;
      const twistedX = pivotX + aboutX * cos - aboutZ * sin;
      const twistedZ = pivotZ + aboutX * sin + aboutZ * cos;
      localX = twistedX + deform.offsetX;
      localZ = twistedZ + deform.offsetZ;
    }
    point
      .set(localX * mirrorX, (localY - shape.height / 2) * mirrorY, localZ * mirrorZ)
      .applyQuaternion(quaternion);
    projected.set(point.dot(xAxis), point.dot(yAxis), point.dot(zAxis));
    min.min(projected);
    max.max(projected);
  }

  if (![min.x, min.y, min.z, max.x, max.y, max.z].every(Number.isFinite)) {
    return null;
  }
  if (shapeCache.size >= 32) shapeCache.clear();
  shapeCache.set(axisKey, { min: min.clone(), max: max.clone() });
  return { min: min.add(centerOffset), max: max.add(centerOffset) };
}

export function projectShapeExtent(
  shape: WorkplaneShape,
  xAxis: THREE.Vector3,
  yAxis: THREE.Vector3,
  zAxis: THREE.Vector3,
  origin: THREE.Vector3,
): { min: THREE.Vector3; max: THREE.Vector3 } {
  const importedBounds = importedShapeProjectionBounds(shape, xAxis, yAxis, zAxis);
  if (importedBounds) {
    const originProjection = new THREE.Vector3(origin.dot(xAxis), origin.dot(yAxis), origin.dot(zAxis));
    return { min: importedBounds.min.sub(originProjection), max: importedBounds.max.sub(originProjection) };
  }
  const center = shapeCenter(shape);
  const extents = shapeLocalExtents(shape);
  const shapeQuaternion = quaternionForShape(shape);
  const min = new THREE.Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const max = new THREE.Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
  [-1, 1].forEach((xSign) => {
    [-1, 1].forEach((ySign) => {
      [-1, 1].forEach((zSign) => {
        const point = new THREE.Vector3(xSign * extents.x, ySign * extents.y, zSign * extents.z).applyQuaternion(shapeQuaternion).add(center);
        const local = point.sub(origin);
        local.set(local.dot(xAxis), local.dot(yAxis), local.dot(zAxis));
        min.min(local);
        max.max(local);
      });
    });
  });
  return { min, max };
}

/** Gemeinsame Umrissbox mehrerer Formen in denselben Achsen - mehrere markierte Koerper zaehlen am Lineal wie einer. */
/**
 * The frame round the measured bodies on the screen: the eight corners of their box in the ruler's
 * frame, projected. Null when a corner is behind the camera, where the projection means nothing.
 */
function cornerRulerBodyScreenBox(
  bounds: { min: THREE.Vector3; max: THREE.Vector3 },
  corner: THREE.Vector3,
  xAxis: THREE.Vector3,
  yAxis: THREE.Vector3,
  zAxis: THREE.Vector3,
  state: ThreeState,
) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const u of [bounds.min.x, bounds.max.x]) {
    for (const v of [bounds.min.y, bounds.max.y]) {
      for (const w of [bounds.min.z, bounds.max.z]) {
        const point = corner.clone().addScaledVector(xAxis, u).addScaledVector(yAxis, v).addScaledVector(zAxis, w);
        if (!Number.isFinite(point.x + point.y + point.z) || depthInFrontOfCamera(point, state) <= 0) return null;
        const screen = projectToScreen(point, state);
        minX = Math.min(minX, screen.x);
        maxX = Math.max(maxX, screen.x);
        minY = Math.min(minY, screen.y);
        maxY = Math.max(maxY, screen.y);
      }
    }
  }
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, halfWidth: (maxX - minX) / 2, halfHeight: (maxY - minY) / 2 };
}

export function projectShapesExtent(
  shapes: WorkplaneShape[],
  xAxis: THREE.Vector3,
  yAxis: THREE.Vector3,
  zAxis: THREE.Vector3,
  origin: THREE.Vector3,
): { min: THREE.Vector3; max: THREE.Vector3 } {
  const min = new THREE.Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  const max = new THREE.Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
  shapes.forEach((shape) => {
    const extent = projectShapeExtent(shape, xAxis, yAxis, zAxis, origin);
    min.min(extent.min);
    max.max(extent.max);
  });
  return { min, max };
}

type MeasuredReach = { shape: WorkplaneShape; key: string; bucketKey: string; min: THREE.Vector3; max: THREE.Vector3 };
/** The mesh's reach from the body's middle, kept with the body as long as it does not change: the overlays ask in every frame. */
const measuredReachOf = new WeakMap<WorkplaneShape, Map<string, MeasuredReach>>();
const MAX_REACHES_PER_BODY = 16;
/** Bucketed O(1) LRU of recently measured reaches: a moved body is a new object and reuses its reach without O(N) scans or thrashing above 256 bodies. */
const measuredReachBuckets = new Map<string, MeasuredReach[]>();
const measuredReachLru = new Set<MeasuredReach>();
const MAX_MEASURED_REACHES = 1024;

function clearMeasuredReaches() {
  measuredReachBuckets.clear();
  measuredReachLru.clear();
}

function measuredReachBucketKey(key: string, shape: WorkplaneShape) {
  return `${key}|${shape.kind}|${shape.width ?? ""}|${shape.depth ?? ""}|${shape.height}|${shape.size}|${shape.rotation ?? 0}|${shape.rotationX ?? 0}|${shape.rotationZ ?? 0}|${shape.mirrorX ? 1 : 0}${shape.mirrorY ? 1 : 0}${shape.mirrorZ ? 1 : 0}`;
}

function findMeasuredReach(bucketKey: string, shape: WorkplaneShape): MeasuredReach | undefined {
  const bucket = measuredReachBuckets.get(bucketKey);
  if (!bucket) return undefined;
  for (let i = 0; i < bucket.length; i += 1) {
    const entry = bucket[i];
    if (sameShapeApartFromPosition(entry.shape, shape)) {
      measuredReachLru.delete(entry);
      measuredReachLru.add(entry);
      return entry;
    }
  }
  return undefined;
}

function rememberMeasuredReach(entry: MeasuredReach) {
  let bucket = measuredReachBuckets.get(entry.bucketKey);
  if (!bucket) {
    bucket = [];
    measuredReachBuckets.set(entry.bucketKey, bucket);
  }
  bucket.push(entry);
  measuredReachLru.add(entry);
  if (measuredReachLru.size > MAX_MEASURED_REACHES) {
    const oldest = measuredReachLru.values().next().value;
    if (oldest) {
      measuredReachLru.delete(oldest);
      const oldBucket = measuredReachBuckets.get(oldest.bucketKey);
      if (oldBucket) {
        const idx = oldBucket.indexOf(oldest);
        if (idx >= 0) oldBucket.splice(idx, 1);
        if (oldBucket.length === 0) measuredReachBuckets.delete(oldest.bucketKey);
      }
    }
  }
}

registerSessionCacheCleanup(clearMeasuredReaches);

/** Whether each of these axes runs along one of the body's own: turned by quarter turns against them, or not at all. */
function standsAlongAxes(shape: WorkplaneShape, axes: readonly THREE.Vector3[]) {
  const back = quaternionForShape(shape).invert();
  return axes.every((axis) => {
    const own = axis.clone().applyQuaternion(back);
    return Math.max(Math.abs(own.x), Math.abs(own.y), Math.abs(own.z)) > 1 - 1e-9;
  });
}

/**
 * Bodies that go by their box at every angle: a group or bundle without a mesh of its own would have to be built anew
 * for each step of a drag, and a flare, a drill point, a corner relief or a roof's overhang lies outside the box its
 * size names, so the figures would jump as soon as the body is turned.
 */
function measuresByBox(shape: WorkplaneShape) {
  return Boolean(shape.groupedShapes?.length) || shape.kind === "archPart" || Boolean(shapeFlare(shape)) || shapeDrillPointLength(shape) > 0 || shapeCornerReliefDiameter(shape) > 0;
}

/** The mesh a body is measured by, or null where it cannot be built yet (a text before its font is there): a drag asks for every body near it. */
function measuringMesh(shape: WorkplaneShape, toKeep: boolean) {
  try {
    return toKeep ? madeToKeep(() => framingMeshForShape(shape)) : measuredForView(() => framingMeshForShape(shape));
  } catch (error) {
    if (toKeep && isKernelMemoryFault(error)) throw error;
    return null;
  }
}

/** How far a mesh may end from the sides of its box and still count as filling it: facets do, a gear's teeth or a crescent do not. */
const FILLS_SIDES_MM = 0.1;
const FILLS_HEIGHT_MM = 0.001;

/**
 * How far a body reaches, for a distance that is read or typed: projectShapeExtent goes by the box round a body, turned
 * with it, and a post turned 45 degrees about its own axis, as in a ring of copies, read 4 mm too near at 20 mm across.
 * Turned off the axes measured along, a body is measured by its mesh, as Align and a group do. At quarter turns its size
 * is its reach unless its shape says otherwise, and an import (or a body round a cylinder) is measured by projectShapeExtent already.
 * A body whose mesh does not fill its box goes by the box turned as well, so that nothing jumps at the first tenth of a degree.
 * `toKeep`: for what is stored by it, which fails where the kernel breaks instead of going by a stand-in (measuredForView).
 */
const measuredBackMatrix = new THREE.Matrix4();

export function measuredShapeExtent(shape: WorkplaneShape, xAxis: THREE.Vector3, yAxis: THREE.Vector3, zAxis: THREE.Vector3, origin: THREE.Vector3, toKeep = false): { min: THREE.Vector3; max: THREE.Vector3 } {
  if (shape.importedMesh?.positions.length || shape.cylinderWrap || isNonSolidShape(shape) || measuresByBox(shape)) return projectShapeExtent(shape, xAxis, yAxis, zAxis, origin);
  // Leaning, twisted or sloped, and as a slice, a sector or a star, a body does not reach its box even standing straight.
  const fillsBox = !shapeHasExtrudeDeform(shape) && !shapeHasAlongDeform(shape) && !deformsAboutOrigin(shape);
  if (fillsBox && standsAlongAxes(shape, [xAxis, yAxis, zAxis])) return projectShapeExtent(shape, xAxis, yAxis, zAxis, origin);
  // A text's mesh changes when its font arrives, contracted Braille when its tables do, others when the kernel does, with no new shape.
  const key = `${xAxis.x}:${xAxis.y}:${xAxis.z}:${yAxis.x}:${yAxis.y}:${yAxis.z}:${zAxis.x}:${zAxis.y}:${zAxis.z}:${manifoldRevision()}:${fontChangeCount()}:${isLiblouisLoaded()}:${toKeep || manifoldFaults() === 0}`;
  const center = shapeCenter(shape);
  let own = measuredReachOf.get(shape);
  const bucketKey = measuredReachBucketKey(key, shape);
  let known = own?.get(key) ?? findMeasuredReach(bucketKey, shape);
  if (!known) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let ownMinX = Infinity, ownMinY = Infinity, ownMinZ = Infinity;
    let ownMaxX = -Infinity, ownMaxY = -Infinity, ownMaxZ = -Infinity;
    const cx = center.x, cy = center.y, cz = center.z;
    const xx = xAxis.x, xy = xAxis.y, xz = xAxis.z;
    const yx = yAxis.x, yy = yAxis.y, yz = yAxis.z;
    const zx = zAxis.x, zy = zAxis.y, zz = zAxis.z;
    const sameAxis = xAxis === yAxis && yAxis === zAxis;
    const back = quaternionForShape(shape).invert();
    measuredBackMatrix.makeRotationFromQuaternion(back);
    const b = measuredBackMatrix.elements;
    const b00 = b[0], b01 = b[4], b02 = b[8];
    const b10 = b[1], b11 = b[5], b12 = b[9];
    const b20 = b[2], b21 = b[6], b22 = b[10];
    // Math.min and Math.max keep a NaN, which sends the body to its box below; a comparison would skip it.
    const visitPoint = (x: number, y: number, z: number) => {
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      if (sameAxis) {
        const along = dx * xx + dy * xy + dz * xz;
        minX = Math.min(minX, along);
        maxX = Math.max(maxX, along);
      } else {
        const px = dx * xx + dy * xy + dz * xz;
        const py = dx * yx + dy * yy + dz * yz;
        const pz = dx * zx + dy * zy + dz * zz;
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
        minZ = Math.min(minZ, pz);
        maxZ = Math.max(maxZ, pz);
      }
      if (fillsBox) {
        const ox = b00 * dx + b01 * dy + b02 * dz;
        const oy = b10 * dx + b11 * dy + b12 * dz;
        const oz = b20 * dx + b21 * dy + b22 * dz;
        ownMinX = Math.min(ownMinX, ox);
        ownMaxX = Math.max(ownMaxX, ox);
        ownMinY = Math.min(ownMinY, oy);
        ownMaxY = Math.max(ownMaxY, oy);
        ownMinZ = Math.min(ownMinZ, oz);
        ownMaxZ = Math.max(ownMaxZ, oz);
      }
    };
    let visited = false;
    try {
      visited = toKeep
        ? madeToKeep(() => visitFramingShapeVertices(shape, visitPoint))
        : measuredForView(() => visitFramingShapeVertices(shape, visitPoint));
    } catch (error) {
      if (toKeep && isKernelMemoryFault(error)) throw error;
      return projectShapeExtent(shape, xAxis, yAxis, zAxis, origin);
    }
    if (!visited) {
      const mesh = measuringMesh(shape, toKeep);
      if (!mesh) return projectShapeExtent(shape, xAxis, yAxis, zAxis, origin);
      const verts = mesh.vertices;
      for (let i = 0; i < verts.length; i += 1) {
        const v = verts[i];
        visitPoint(v[0], v[1], v[2]);
      }
    }
    if (sameAxis) {
      minY = minZ = minX;
      maxY = maxZ = maxX;
    }
    const min = new THREE.Vector3(minX, minY, minZ);
    const max = new THREE.Vector3(maxX, maxY, maxZ);
    // The box with a taper's wider end, as projectShapeExtent takes it.
    const { x: halfWidth, y: halfHeight, z: halfDepth } = shapeLocalExtents(shape);
    const ends = (low: number, high: number, half: number, slack: number) => Math.abs(low + half) <= slack && Math.abs(high - half) <= slack;
    if (fillsBox && !(ends(ownMinX, ownMaxX, halfWidth, FILLS_SIDES_MM)
      && ends(ownMinY, ownMaxY, halfHeight, FILLS_HEIGHT_MM)
      && ends(ownMinZ, ownMaxZ, halfDepth, FILLS_SIDES_MM))) {
      const box = projectShapeExtent(shape, xAxis, yAxis, zAxis, center);
      min.copy(box.min);
      max.copy(box.max);
    } else if (fillsBox) {
      // Along a side of its own the body is as long as its size says, whichever way the other two axes run: the lift arrow
      // asks for one axis, the corner ruler for three, and a knurl's facets end up to a tenth short of its size.
      const sides = projectShapeExtent(shape, xAxis, yAxis, zAxis, center);
      ([["x", xAxis], ["y", yAxis], ["z", zAxis]] as const).forEach(([name, axis]) => {
        if (!standsAlongAxes(shape, [axis])) return;
        min[name] = sides.min[name];
        max[name] = sides.max[name];
      });
    }
    if (!(Number.isFinite(min.x) && Number.isFinite(min.y) && Number.isFinite(min.z) && Number.isFinite(max.x) && Number.isFinite(max.y) && Number.isFinite(max.z))) {
      return projectShapeExtent(shape, xAxis, yAxis, zAxis, origin);
    }
    known = { shape: shapeForProjectionBoundsCache(shape), key, bucketKey, min, max };
    rememberMeasuredReach(known);
  }
  if (!own) measuredReachOf.set(shape, (own = new Map()));
  if (!own.has(key)) {
    if (own.size >= MAX_REACHES_PER_BODY) own.clear();
    own.set(key, known);
  }
  const from = center.sub(origin);
  const middle = new THREE.Vector3(from.dot(xAxis), from.dot(yAxis), from.dot(zAxis));
  return { min: known.min.clone().add(middle), max: known.max.clone().add(middle) };
}

/** measuredShapeExtent of several bodies, which measure as one. */
export function measuredShapesExtent(shapes: readonly WorkplaneShape[], xAxis: THREE.Vector3, yAxis: THREE.Vector3, zAxis: THREE.Vector3, origin: THREE.Vector3, toKeep = false): { min: THREE.Vector3; max: THREE.Vector3 } {
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  shapes.forEach((shape) => {
    const extent = measuredShapeExtent(shape, xAxis, yAxis, zAxis, origin, toKeep);
    min.min(extent.min);
    max.max(extent.max);
  });
  return { min, max };
}

/**
 * A ruler's match with the length the body really has along it: rulerDimensionMatch adds up the sides of the turned box,
 * and beside a post of 20 mm turned 45 degrees about its own axis the ruler said 28.28.
 */
export function measuredRulerMatch<Match extends RulerDimensionMatch | null>(match: Match, ruler: Pick<RulerPose, "x" | "y" | "z" | "rotation" | "rotationX" | "rotationZ">, shape: WorkplaneShape): Match {
  // Where the figure opens the field of a side, it is that side's size, up to the two degrees the field allows.
  if (!match || match.alignedField) return match;
  const turn = quaternionForShape({ rotation: ruler.rotation, rotationX: ruler.rotationX, rotationZ: ruler.rotationZ } as WorkplaneShape);
  const [along, up, across] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)].map((axis) => axis.applyQuaternion(turn));
  if (standsAlongAxes(shape, [along, up, across])) return match;
  const { min, max } = measuredShapeExtent(shape, along, up, across, new THREE.Vector3(ruler.x, ruler.y ?? 0, ruler.z));
  return { ...match, alongOffset: (min.x + max.x) / 2, extentAlong: max.x - min.x };
}

export type OriginDimensionFrame = {
  origin: THREE.Vector3;
  distanceX: number | null;
  distanceZ: number | null;
  xEndpoint: THREE.Vector3 | null;
  zEndpoint: THREE.Vector3 | null;
  /**
   * The height of the bottom over the plate or workplane, below it negative (Discussion #2623); null when it stands
   * on it. Measured from `heightFoot`, on the plate where the X and Y distances meet, to `heightEnd`.
   */
  distanceHeight?: number | null;
  heightFoot?: THREE.Vector3 | null;
  heightEnd?: THREE.Vector3 | null;
};

export function setObjectRenderLayer(object: THREE.Object3D, layer: number) {
  object.traverse((child) => child.layers.set(layer));
}

export function freezeStaticObjectMatrices(object: THREE.Object3D) {
  object.traverse((child) => {
    child.updateMatrix();
    child.matrixAutoUpdate = false;
  });
  object.updateMatrixWorld(true);
}

export const formatMeasure = formatLengthMm;

export function findShapeObject(state: ThreeState, id: string) {
  return state.shapeRecords.get(id)?.object ?? null;
}

function disposeSharedShapeGeometry(geometry: THREE.BufferGeometry) {
  const edges = sharedEdgesGeometryCache.get(geometry);
  edges?.forEach((entry) => entry.dispose());
  if ((geometry as THREE.BufferGeometry & { boundsTree?: unknown }).boundsTree) {
    disposeBoundsTree.call(geometry);
  }
  geometry.dispose();
}

function sharedGeometryVertexCount(geometry: THREE.BufferGeometry) {
  let count = geometry.getAttribute("position")?.count ?? 0;
  const edges = sharedEdgesGeometryCache.get(geometry);
  if (edges && edges.size > 0) {
    // calmEdgesGeometry aliases CALM_EDGES_KEY (-1) to the same EdgesGeometry stored under its threshold; count each unique buffer once.
    const seen = new Set<THREE.BufferGeometry>();
    for (const entry of edges.values()) {
      if (seen.has(entry)) continue;
      seen.add(entry);
      count += entry.getAttribute("position")?.count ?? 0;
    }
  }
  return count;
}

/**
 * At least the points of the unused shared geometries: raised whenever one becomes unused (put in, or let go
 * by its last mesh), set to the true sum whenever it is counted. Only above the budget are they counted, so
 * letting go of the bodies of a large scene does not walk the whole cache for each of them.
 */
let unusedSharedVerticesBound = 0;

/**
 * Keeps the shared geometries no body draws (users 0) within MAX_SHARED_SHAPE_GEOMETRIES entries and within
 * MAX_UNUSED_SHARED_GEOMETRY_VERTICES points: a count alone let 192 states of a large mesh (each edit of a
 * 300k-triangle body is a new one) hold their arrays and search trees (Antigravity round 31). The oldest go
 * first (sharedShapeGeometry puts a geometry it hands out again at the end). `nowUnused`: the points of a
 * geometry that has just become unused.
 */
function trimSharedGeometries(keep: string | undefined, nowUnused: number) {
  unusedSharedVerticesBound += nowUnused;
  if (sharedShapeGeometryCache.size <= MAX_SHARED_SHAPE_GEOMETRIES && unusedSharedVerticesBound <= MAX_UNUSED_SHARED_GEOMETRY_VERTICES) return;
  let unusedVertices = 0;
  let keptVertices = 0;
  for (const [key, entry] of sharedShapeGeometryCache) {
    if (entry.users !== 0) continue;
    if (key === keep) keptVertices = sharedGeometryVertexCount(entry.geometry);
    else unusedVertices += sharedGeometryVertexCount(entry.geometry);
  }
  const over = () => sharedShapeGeometryCache.size > MAX_SHARED_SHAPE_GEOMETRIES || unusedVertices + keptVertices > MAX_UNUSED_SHARED_GEOMETRY_VERTICES;
  for (const [key, entry] of sharedShapeGeometryCache) {
    if (!over()) break;
    if (entry.users !== 0 || key === keep) continue;
    sharedShapeGeometryCache.delete(key);
    unusedVertices -= sharedGeometryVertexCount(entry.geometry);
    disposeSharedShapeGeometry(entry.geometry);
  }
  unusedSharedVerticesBound = unusedVertices + keptVertices;
}

/** `keep`: a geometry just put in and not yet taken by its mesh, which must not go first. */
export function trimSharedShapeGeometryCache(keep?: string) {
  const added = keep === undefined ? undefined : sharedShapeGeometryCache.get(keep);
  trimSharedGeometries(keep, added && added.users === 0 ? sharedGeometryVertexCount(added.geometry) : 0);
}

export function releaseSharedShapeGeometry(mesh: THREE.Mesh | THREE.LineSegments) {
  const key = mesh.userData.sharedShapeGeometryKey as string | undefined;
  if (!key) return;
  mesh.userData.sharedShapeGeometryKey = undefined;
  const entry = sharedShapeGeometryCache.get(key);
  if (entry && entry.geometry === mesh.geometry) {
    entry.users = Math.max(0, entry.users - 1);
  }
  trimSharedGeometries(undefined, entry && entry.users === 0 ? sharedGeometryVertexCount(entry.geometry) : 0);
}

export function retainSharedLineMaterial(object: THREE.Object3D, material: THREE.LineBasicMaterial) {
  const key = material.userData.sharedLineMaterialKey as string | undefined;
  if (!key || sharedLineMaterialCache.get(key) !== material) return;
  sharedLineMaterialUsers.set(key, (sharedLineMaterialUsers.get(key) ?? 0) + 1);
  object.userData.sharedLineMaterialKey = key;
}

export function releaseSharedLineMaterial(object: THREE.Object3D) {
  const key = object.userData.sharedLineMaterialKey as string | undefined;
  if (!key) return;
  object.userData.sharedLineMaterialKey = undefined;
  const next = Math.max(0, (sharedLineMaterialUsers.get(key) ?? 0) - 1);
  if (next === 0) sharedLineMaterialUsers.delete(key);
  else sharedLineMaterialUsers.set(key, next);
}

export function trimSharedLineMaterialCache(keep?: string) {
  if (sharedLineMaterialCache.size <= MAX_SHARED_LINE_MATERIALS) return;
  for (const [key, material] of sharedLineMaterialCache) {
    if (sharedLineMaterialCache.size <= MAX_SHARED_LINE_MATERIALS) return;
    if (key === keep || !material.userData.sharedLineMaterialKey || (sharedLineMaterialUsers.get(key) ?? 0) !== 0) continue;
    sharedLineMaterialCache.delete(key);
    sharedLineMaterialUsers.delete(key);
    material.dispose();
  }
}

export function trimSharedShapeMaterialCache() {
  if (sharedShapeMaterialCache.size <= MAX_SHARED_SHAPE_MATERIALS) return;
  for (const [key, entry] of sharedShapeMaterialCache) {
    if (sharedShapeMaterialCache.size <= MAX_SHARED_SHAPE_MATERIALS) return;
    if (entry.users !== 0) continue;
    sharedShapeMaterialCache.delete(key);
    entry.material.dispose();
  }
}

/**
 * Lets go of every shared geometry and material no body draws any more. The editor calls it once it has closed
 * (after its view has taken its bodies out): what the closed design drew no longer waits in these caches for the
 * next design or the start page (Antigravity round 31). Returns how many geometries and materials went.
 */
export function pruneUnusedSharedViewportResources() {
  let geometries = 0;
  let materials = 0;
  for (const [key, entry] of sharedShapeGeometryCache) {
    if (entry.users !== 0) continue;
    sharedShapeGeometryCache.delete(key);
    disposeSharedShapeGeometry(entry.geometry);
    geometries += 1;
  }
  for (const [key, entry] of sharedShapeMaterialCache) {
    if (entry.users !== 0) continue;
    sharedShapeMaterialCache.delete(key);
    entry.material.dispose();
    materials += 1;
  }
  for (const [key, material] of sharedLineMaterialCache) {
    if (!material.userData.sharedLineMaterialKey || (sharedLineMaterialUsers.get(key) ?? 0) !== 0) continue;
    sharedLineMaterialCache.delete(key);
    sharedLineMaterialUsers.delete(key);
    material.dispose();
    materials += 1;
  }
  unusedSharedVerticesBound = 0;
  clearMeasuredReaches();
  return { geometries, materials };
}

export function releaseSharedShapeMaterials(mesh: THREE.Mesh | THREE.LineSegments) {
  const keys = mesh.userData.sharedShapeMaterialKeys as string[] | undefined;
  if (!keys?.length) return;
  mesh.userData.sharedShapeMaterialKeys = [];
  keys.forEach((key) => {
    const entry = sharedShapeMaterialCache.get(key);
    if (entry) entry.users = Math.max(0, entry.users - 1);
  });
}

export function disposeMaterialResource(material: THREE.Material) {
  if (material.userData.cached) return;
  const map = "map" in material ? (material.map as THREE.Texture | null) : null;
  // A texture kept in a module cache (the point marks' dots) is drawn again by the next scene (Antigravity round 25).
  if (map && !map.userData.cached) map.dispose();
  material.dispose();
}

export function disposeChildren(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[group.children.length - 1];
    if (child) {
      group.remove(child);
      disposeObject(child);
    }
  }
}

export function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh | THREE.LineSegments;
    if ("geometry" in mesh && mesh.geometry) {
      releaseSharedShapeGeometry(mesh);
      if (!mesh.geometry.userData.cached) {
        if ((mesh.geometry as THREE.BufferGeometry & { boundsTree?: unknown }).boundsTree) {
          disposeBoundsTree.call(mesh.geometry);
        }
        mesh.geometry.dispose();
      } else {
        // Kept in a cache, perhaps drawn by another object: its buffers go once nothing draws it (cachedGeometryRelease.ts).
        noteCachedGeometryReleased(mesh.geometry);
      }
    }
    if ("material" in mesh && mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      releaseSharedShapeMaterials(mesh);
      releaseSharedLineMaterial(mesh);
      materials.forEach(disposeMaterialResource);
      trimSharedShapeMaterialCache();
      trimSharedLineMaterialCache();
    }
  });
}
