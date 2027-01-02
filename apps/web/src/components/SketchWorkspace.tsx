"use client";

import { measuredForView } from "@/lib/manifoldHandle";
import { referenceImageOpacity } from "@/lib/referenceImage";
import type { SketchReferencePicture } from "@/lib/editorSketchCad";
import { useViewBarHidden } from "@/lib/viewBarHidden";
import { pressedDigit, pressedKey } from "@/lib/keyPressed";
import { previewLabelSpot } from "@/lib/sketchPreviewLabel";
import { canPlaceKeyboardCursor, drawingOriginForKeyboard, stepDrawingCursor } from "@/lib/sketchKeyboardDraw";
import { pointCoordinateLabel, pointCoordinateLabelSpot, pointDragStarted } from "@/lib/sketchPointHover";
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, ArrowUpDown, CaretsToAxisDashedHorizontal, CaretsToAxisDashedVertical, Check, ChevronUp, CornerDownRight, Crop, Crosshair, Eye, EyeOff, Home, Layers, Link, Link2Off, LockKeyhole, LockKeyholeOpen, Magnet, Minus, Plus, Ruler, RulerDimensionLine, Scissors, Slash, Spline, Split, Trash2, WandSparkles, Waves, X } from "lucide-react";
import { bezierClickPreviewPath, displayedHandle, handleAtOffset, handleOffset, isDegenerateHandle } from "@/lib/sketchBezierHandles";
import { curveStretches } from "@/lib/sketchCurveThroughPoints";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { dragButtonBit, dragButtonReleased } from "@/lib/cameraMouseButtons";
import { keepFocusFromPress, releaseControlForView, releaseNonTextControl } from "@/lib/blurActiveTextField";
import { editorEditKeysHeld, editorKeysHeld, isTypingTarget, spaceMouseHeld } from "@/lib/editorKeyTargets";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type ReactNode, type SetStateAction, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import { SnapGridControl, SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { SketchRevolvePreview } from "@/components/SketchRevolvePreview";
import { SketchNotes } from "@/components/SketchNotes";
import { DetailLevelControl } from "@/components/workplane/DetailLevelControl";
import { StepButton } from "@/components/workplane/StepButton";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { STEP_LIMIT_EPS, snapStepFromTinyFloor, useStepHold } from "@/lib/useStepHold";
import { stepButtonBaseStep, wheelNextValue, wheelValueFactor } from "@/lib/wheelValueStep";
import { pointerOwnsDrag, useHeldPointers } from "@/components/workplane/TransformOverlay";
import { setDetail } from "@/lib/detailLevel";
import { useDetailLevel, useDetailPeekKey } from "@/lib/useDetailLevel";
import { SketchLockBadge, SketchRotateHandles, SketchTurnRing } from "@/components/SketchHandles";
import { SketchPointCircle, SketchSegmentPath, type SketchEntityEvents } from "@/components/SketchEntityShapes";
import { lockBadgeSpot, rotateHandleSpots } from "@/lib/sketchHandleSpots";
import { SKETCH_DOUBLE_CLICK_PIXELS, useSketchViewSlide } from "@/lib/useSketchViewSlide";
import { ToolbarConstructionLineIcon, ToolbarNoteIcon, ToolbarParallelLineIcon, ToolbarPerpendicularLineIcon } from "@/components/toolbarIcons";
import { isStraightSketchLine, type SketchLineRelation } from "@/lib/sketchLineRelation";
import { SketchScrollbars } from "@/components/SketchScrollbars";
import { ViewScrollbarsIcon } from "@/components/ViewScrollbarsIcon";
import { readViewScrollbars, storeViewScrollbars } from "@/lib/viewScroll";
import { CAMERA_BAR_PANEL, CameraBarHandle, useCameraBarPeek } from "@/components/workplane/CameraBarHandle";
import { constructionCrossings, sketchConstructionToggle } from "@/lib/sketchConstruction";
import { movingSelectionSnapOrigins, outlineSideMiddles, selectionSnapTargets, sketchSnapPoints, snappedSelectionMove, snappedSelectionTarget } from "@/lib/sketchSnapPoints";
import { movingPointSnap, movingPointSnapTargets } from "@/lib/sketchMovingPointSnap";
import { canApplySketchCornerTreatment } from "@/lib/sketchFilletChamfer";
import { readSketchCornerSize } from "@/lib/sketchCornerMemory";
import { appendedCopyChangesLockedOutline, appendSketchClipboard, copySketchSelection, type SketchClipboard } from "@/lib/sketchClipboard";
import { shownNumber, t, tPlural } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { useLanguage } from "@/lib/useLanguage";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import { currentLengthDisplayUnit, currentLengthUnitLabel, currentShowsInchFractions, formatLengthMm, formatLengthWithUnit, lengthDisplayUnit, parseLengthMm, parseMeasurementInput, resolveLengthMm, setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_SKETCH_EXTRUDE_HEIGHT, formatSketchExtrudeHeight, isSketchExtrudeHeight, MAX_SKETCH_EXTRUDE_HEIGHT, MIN_SKETCH_EXTRUDE_HEIGHT, parseSketchExtrudeHeightMm, type SketchExtrudeHeightWorkspace } from "@/lib/sketchExtrudeHeight";
import { applySegmentDimension, SEGMENT_DIMENSION_CENTER } from "@/lib/sketchDimensions";
import { applyCornerAngle, sketchCornerAt, type CornerTurn, type SketchCorner } from "@/lib/sketchAngles";
import { isSegmentCurved } from "@/lib/sketchSegmentCurve";
import { BEND_PICK_PX, BEND_POINT_PRIORITY_PX, bendPointOnSegment, bendSketchSegment, canBendSketchSegment, pickBendSegment } from "@/lib/sketchSegmentBend";
import { sketchSheetColors } from "@/lib/sketchSheetColors";
import { sketchZeroLineStyle, workplaneGridLayout } from "@/lib/workplaneGrid";
import { sketchPartsInFrame } from "@/lib/sketchFrameParts";
import { closestPointOnSketchSegment, type SketchSegmentPlacement } from "@/lib/sketchPointRefinement";
import { isChainDrawingTool, isSketchPanGesture, rightClickEndsChain, SKETCH_MANUAL_MAX_ZOOM, SKETCH_MAX_ZOOM, SKETCH_WHEEL_ZOOM_BOOST, SKETCH_MIN_ZOOM, sketchPinchZoomFactor, sketchWheelZoomFactor, zoomSketchViewAt, type SketchView } from "@/lib/sketchPointerControls";
import { pickTouchTarget, SKETCH_TOUCH_REACH_PX, type TouchCandidate } from "@/lib/sketchTouch";
import { isSketchPrimitive, sketchPrimitiveGeometry, sketchPrimitiveStartSize, type SketchPrimitive, type SketchPrimitiveOptions } from "@/lib/sketchPrimitives";
import { groupedContentRanges, meshForShape } from "@/lib/editorMeshCore";
import { isParametricShapedCylinder, shapedCylinderPlan, shapedOutlineIsRound } from "@/lib/shapedCylinder";
import { keepsRoundFootprint, mirrorSign, resizedImportedMeshPositions, shapeDepth, shapeLocalOffset, shapeWidth } from "@/lib/workplaneShapes";
import { tubeProfilesOf } from "@/lib/tubeProfile";
import { loadedManifoldRuntime, manifoldFaults, manifoldGaveUpOn, manifoldRevision, onManifoldReady, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { meshTopSilhouette, silhouettePath, type SilhouetteLoop } from "@/lib/meshSilhouette";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, keyboardNudgeCoarseFactor, keyboardNudgeStep, normalizeSnapGrid, normalizeWorkspaceSettings, snapGridForShortcut, snapGridForUnits, snapGridOptions, snapGridStep as snapStep, orbitControlsZoomSpeed, zoomDistanceScale, ZOOM_STEP_IN, ZOOM_STEP_OUT } from "@/lib/workplaneSettings";
import type { GridSize, SketchImage, SketchNote, SketchOperation, SketchPoint, SketchProfile, SketchSegment, SketchStroke, SketchStrokeAlign, SketchStrokeCap, SketchStrokeJoin, SweepAnchor, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { resizePointerOnGrid } from "@/lib/sketchFrameResize";
import { viewArrowStep } from "@/lib/viewArrowKeys";
import { flushSync } from "react-dom";
import { resizeSketchPoints, resizeSketchPointsToSize, type ResizeHandle, type SelectionBounds } from "@/lib/sketchSelectionResize";
import { alignSketchSelection, canAlignSketchSelection, sketchPointsBounds, type SketchAlignMode } from "@/lib/sketchAlign";
import { changesLockedOutline, lockedCornerTurn, lockedLengthAnchor, sketchLockState } from "@/lib/sketchLock";
import { turnReadout } from "@/lib/geometryRotation";
import { dragRotationDegrees, rotateSketchPointsAbout, sketchPointsPivot, sketchTurnRing, sketchTurnStep, SKETCH_TURN_RING_STEP } from "@/lib/sketchRotation";
import { calibrateImage, centreImage, cropImage, imageAngleTo, imageCorners, imageCropViewBox, imageHandlePositions, normalizeImageRotation, imageTone, imageToneCurve, resizeImage, rotateImage, sketchImageSizeLimits, uncropImage } from "@/lib/sketchImageTransform";
import { MAX_TRACE_CORNER_ANGLE, MIN_TRACE_CORNER_ANGLE, type PictureTrace, type TracePart } from "@/lib/pictureTrace";
import { planePointToTraced, tracedLinePath, tracedPixelSize, tracedPointOnPlane, tracePreviewPath, type TracedSize } from "@/lib/sketchImageTrace";
import { useSketchImageTrace, type SketchImageTraceState } from "@/lib/useSketchImageTrace";
import { DEFAULT_SKETCH_STROKE, SKETCH_STROKE_ALIGNS, SKETCH_STROKE_CAPS, SKETCH_STROKE_JOINS, sketchLineKinds, MAX_SKETCH_STROKE_WIDTH, MIN_SKETCH_STROKE_WIDTH } from "@/lib/sketchStroke";
import { selectWholeValue } from "@/lib/numberField";
import { currentWheelSettings, frameHandleOutward, pointCarriedAlong, wheelNudgeAfterTurn, wheelNudgesSketch, wheelTurn } from "@/lib/wheelValueStep";
import { isSweepEndSize, MAX_SWEEP_END_SIZE, MIN_SWEEP_END_SIZE } from "@/lib/sweepSketch";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { displayY, insideZ } from "@/lib/displayAxes";
import { axisLockForKey, lockSketchPoint, toggleAxisLock, type AxisLock } from "@/lib/axisLock";
import { addSketchSelectionGroup, clampNudge, constrainToAxis, sketchAltDragCopies, sketchSegmentDragPointIds, sketchSelectedPointIds, sketchSelectedSegmentIds, sketchSelectionMoveImages, sketchSelectionMovePointIds, toggleSketchSelectionGroup, withMovedSketchParts, type SketchImagePlace, type SketchSelectableEntity, type SketchSelection } from "@/lib/sketchSelection";
import { closedPathAt, closedPathRegions, cubicPoint, curveControls, isInsideEdges, orderedPaths, pathEdges, type DisplayPath, type PlaneEdge } from "@/lib/sketchPaths";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { capturePointer } from "@/lib/pointerCapture";
import { pointerReach } from "@/lib/pointerReach";
import { isSecondPress, type Press } from "@/lib/pressFollowUp";
import { createNavlibSketchModel } from "@/lib/navlibSketch";
import { onSpaceMouseDriverCommand, registerSpaceMouseDriverView, spaceMouseDriverMotion, startSpaceMouseDriver } from "@/lib/spaceMouseConnection";
import { noteSpaceMouseViewCamera, useSpaceMouseReportRecording } from "@/lib/spaceMouseReport";
import { useMiddleClick } from "@/lib/middleClick";
import { sketchBoardSize, sketchFarthestReach, sketchGridDisplayStep, sketchMinZoom, sketchPointerReach, sketchReferenceExtents } from "@/lib/sketchBoard";
import { arcPreviewPoints, arcThroughThreePoints, type SketchArcEnd } from "@/lib/sketchArc";
import { alignPointOnAxis, constrainToAngleWithAlignment, sketchLineAngle, sketchPolarPoint, splitTypedLine } from "@/lib/sketchPolar";
import { canSplitSketchPoint } from "@/lib/sketchSmoothHandles";
import { useViewBarTwoColumns } from "@/lib/viewBarLayout";

export type { SketchPrimitive } from "@/lib/sketchPrimitives";
export type SketchTool = "line" | "arc" | "bezier" | "smooth" | "freehand" | SketchPrimitive | "select" | "refine" | "erase" | "measure";
/**
 * The keys 1 to 5 and the drawing tool each picks, in the order of the Draw group (#347; the Arc between Line and Bezier
 * since Discussion #2679, which moved Bezier, Smooth Curve and Freehand one key on and left Add or Remove Points without).
 */
export const SKETCH_TOOL_KEYS: Readonly<Record<string, SketchTool>> = { "1": "line", "2": "arc", "3": "bezier", "4": "smooth", "5": "freehand" };
/** The switches after the tools in the Draw group, on the keys 6 to 8 that go on from there (Discussion #2679). */
export type SketchDrawSwitch = "construction" | "fromMiddle" | "bezierSplit";
export const SKETCH_SWITCH_KEYS: Readonly<Record<string, SketchDrawSwitch>> = { "6": "construction", "7": "fromMiddle", "8": "bezierSplit" };
/** With the Select tool and something selected, the same keys change it instead (#347): 1 straight / corner, 2 curve, 3 smooth. */
export const SKETCH_EDIT_KEYS: Readonly<Record<string, "straight" | "curve" | "smooth">> = { "1": "straight", "2": "curve", "3": "smooth" };
export type { SketchSelection } from "@/lib/sketchSelection";
export type SketchMeasurement = { start: SketchPoint; end: SketchPoint } | null;

type SketchWorkspaceProps = {
  /** The memory bar at the foot of the view, where the footer has no room for it (PR #2817). */
  memoryMeter?: ReactNode;
  /** The presentation (Discussion #2954): the drawing alone, to be moved and zoomed but not changed. */
  presentation?: boolean;
  profile: SketchProfile;
  operation?: SketchOperation;
  /** What the sketch becomes changed from the badge at the top (#655). */
  onOperationChange?: (operation: SketchOperation) => void;
  /** What the sketch is for, instead of the kind of body it makes: the curve of a text (Discussion #1853). */
  modeBadge?: string;
  /** Extrusion height (in mm) edited directly in the sketch badge (#3200). */
  extrudeHeight?: number;
  onExtrudeHeightChange?: (height: number) => void;
  /** Which edge of a swept section runs along the path, from the badge at the top (#732). */
  onSweepAnchorChange?: (anchor: SweepAnchor) => void;
  onSweepEndSizeChange?: (size: number) => void;
  revolvePreviewPositions?: number[] | null;
  referenceShapes: WorkplaneShape[];
  /** Where a workplane inside a body cuts it: the outline of the cut per body (id), as an SVG path of loops. */
  referenceSlices?: Record<string, string>;
  /** The reference images a sketch off the plate looks at, per image (id): where their picture lies on the sketch plane (Discussion #2993). */
  referencePictures?: Record<string, SketchReferencePicture>;
  /** All edges of the bodies seen through, projected onto the sketch plane, as one SVG path (#354). */
  referenceEdges?: string;
  showReferenceEdges?: boolean;
  onToggleReferenceEdges?: () => void;
  tool: SketchTool;
  activePointId: string | null;
  selected: SketchSelection;
  measurement: SketchMeasurement;
  pendingMeasurementStart: SketchPoint | null;
  initialSnap?: GridSize;
  /** The snap grid picked in the sketch; the editor keeps one grid for the sketch and the 3D view. */
  onSnapChange?: (snap: GridSize) => void;
  /** Switches the design's unit system, as in the 3D view (#3329). */
  onUnitsChange?: (units: string) => void;
  /** Whether to offer the "stud" button beside the snap grid, as in the 3D view (#3329). */
  showStuds?: boolean;
  initialWorkspace?: WorkplaneWorkspaceSettings;
  /** Turns the setting for the grid on, from the detail level's switch. */
  onShowGrid?: () => void;
  /** Lines run from their middle (#624): the preview shows the far half too. */
  fromMiddle?: boolean;
  onPlanePoint: (point: { x: number; z: number }, handles?: { handleIn: { x: number; z: number }; handleOut: { x: number; z: number } }) => void;
  onAddPrimitive: (primitive: SketchPrimitive, center: { x: number; z: number }) => void;
  /** Shape carried on the pointer when Cruise is on (#2526): preview follows pointer, click places it. */
  cruisePrimitive?: SketchPrimitive | null;
  /** Polygon/star options used to draw the cruised shape preview at the same size/sides as placement. */
  primitiveOptions?: SketchPrimitiveOptions;
  /** The three-point arc (#643): first the two ends, then a point the arc runs through. */
  onAddArc?: (start: SketchArcEnd, through: { x: number; z: number }, end: SketchArcEnd) => void;
  /** Freehand (#1280): the line drawn with the pen, a finger or the mouse, unsnapped, and the size of a screen pixel in mm. */
  onFreehandStroke?: (samples: Array<{ x: number; z: number }>, screenUnit: number) => void;
  onPointPress: (id: string) => void;
  /** Ends the chain of points being drawn, keeping the tool: a right click on the plane or a double click on the last point (#520). */
  onFinishLine?: () => void;
  onSelectSegment: (id: string) => void;
  onSelectMany: (pointIds: string[], segmentIds: string[], imageIds: string[]) => void;
  /** A window dragged with the Erase tool: takes away the points and lines inside it (#519). */
  onEraseMany?: (pointIds: string[], segmentIds: string[]) => void;
  /** Shift+click with Select: adds the point or line to the selection, or takes it out. */
  onToggleSelect: (entity: SketchSelectableEntity) => void;
  /** Replaces the selection directly (used by Shift+click on a closed shape and Shift+box, #2526). */
  onSetSelection?: (next: SketchSelection) => void;
  onSelectImage: (id: string) => void;
  onUpdateImage: (id: string, patch: Partial<SketchImage>, message?: string, keyRunKey?: string) => void;
  onDeleteImage: (id: string) => void;
  /** Trace (#1060): the reference image's outlines, traced in the pixels of the part it shows, become sketch points. */
  onTraceImage?: (imageId: string, trace: PictureTrace, size: TracedSize) => void;
  onDeletePoint: (id: string) => void;
  onDeleteSegment: (id: string) => void;
  onMovePoint: (id: string, point: { x: number; z: number }) => void;
  /** Locks the selected outline, or unlocks it when all of it is locked (#653). */
  onToggleOutlineLock?: () => void;
  /** `images` are the pictures that moved along with the points, for one step of the history. */
  onTransformPoints: (points: SketchPoint[], message?: string, keyRunKey?: string, images?: SketchImagePlace[]) => void;
  /** Places the copy made by Alt and a drag, moved by the offset (Discussion #2951). */
  onDropCopy?: (source: SketchClipboard, offset: { x: number; z: number }) => void;
  /** `split` (Alt held when the handle was grabbed) lets the two handles of a smooth point go their own ways (#2820). */
  onMoveHandle: (id: string, handle: "in" | "out", point: { x: number; z: number }, keyRunKey?: string, split?: boolean) => void;
  /** The keys 1 to 5 pick the drawing tools in the order of the Draw group (SKETCH_TOOL_KEYS, #347, #2679). */
  onSelectTool?: (tool: SketchTool) => void;
  /** The keys 6 to 8 turn the Draw group's switches on and off (SKETCH_SWITCH_KEYS, #2679). */
  onToggleDrawSwitch?: (option: SketchDrawSwitch) => void;
  onInsertPoint: (segmentId: string, point: { x: number; z: number }, amount: number) => void;
  onSetPointMode: (id: string, mode: "corner" | "smooth" | "split") => void;
  /** Several points at once, one undo step: the keys 1 and 3 (#347), and Split handles (#2530). */
  onSetPointsMode?: (ids: string[], mode: "corner" | "smooth" | "split") => void;
  /** One smooth curve from the first selected point to the last, through those between (3 or more points). */
  onCurveThroughPoints?: (ids: string[]) => void;
  /** Bends a straight side into a curve with handles, or makes a curved side straight again. */
  onCurveSegment?: (id: string) => void;
  /** Curve or straighten all the selected lines at once (#283). */
  onCurveSegments?: (ids: string[]) => void;
  /** Copies the selection to the other side of the vertical or the horizontal axis through the middle of the plate, or of a straight line (#512). */
  onMirror?: (across: "vertical" | "horizontal" | { segmentId: string }) => void;
  /** Turns the straight line `segmentId` parallel or square to the straight line `referenceId`, once (Discussion #1881). */
  onRelateLine?: (segmentId: string, referenceId: string, relation: SketchLineRelation) => void;
  onStraightenSegments?: (ids: string[]) => void;
  onStraightenSegment?: (id: string) => void;
  /** Lays a curved side's bow on the other side of the line between its ends (Discussion #2566). */
  onFlipSegment?: (id: string) => void;
  /** Alt + drag on a line bends it directly into a curve or reshapes an existing curve (Discussion #2885). */
  onBendSegment?: (id: string, target: { x: number; z: number }, amount: number) => void;
  /** Makes a line a construction line (#229), or a normal line again. */
  onSetSegmentConstruction?: (ids: string | string[], construction: boolean) => void;
  onApplyFillet?: (ids: string[], radius: number) => void;
  onApplyChamfer?: (ids: string[], distance: number) => void;
  onClearMeasurement: () => void;
  onMeasureTool: () => void;
  cornerDialog?: "fillet" | "chamfer" | null;
  onCornerDialogChange?: (dialog: "fillet" | "chamfer" | null) => void;
  /** The stroke panel (#154): open, its changes, and the stroked outline to show (an SVG path). */
  strokePanelOpen?: boolean;
  /** The open ends of an outline that Finish refused, ringed in the sketch until it changes. */
  openEndMarks?: { x: number; z: number }[];
  onCloseStrokePanel?: () => void;
  onStrokeChange?: (stroke: SketchStroke | undefined) => void;
  /** Leave the holes out (#197), set in the same panel. */
  onSilhouetteChange?: (silhouette: boolean) => void;
  strokePreview?: string | null;
  /** The sketch body's notes: pins and cards as in the 3D view; with `noteMode`, the next click puts one there. */
  notes?: readonly SketchNote[];
  noteNumbers?: ReadonlyMap<string, number>;
  noteMode?: boolean;
  /** The note buttons of the camera bar (Stefan, 31.10.2026: they moved here from Manage). */
  notesVisible?: boolean;
  noteCount?: number;
  onNoteTool?: () => void;
  onToggleNotes?: () => void;
  /** Puts a note on the spot and gives its id, or null when there is no room for another. */
  onAddNote?: (spot: { x: number; z: number }) => string | null;
  onUpdateNote?: (id: string, patch: Partial<SketchNote>) => void;
  onRemoveNote?: (id: string) => void;
};

type SketchReferenceFootprint = {
  fillD: string | null;
  outlineD: string | null;
  /** The outline is in the plate's own coordinates already: not to be turned about the body's middle (#596). */
  world?: boolean;
};
type PointerAction =
  | { kind: "bezier"; pointerId: number; origin: { x: number; z: number }; current: { x: number; z: number } }
  // `press` is where the pointer went down on the screen; the point only follows once the pointer has left the reach of a click (`dragging`, #1801).
  | { kind: "move-point"; pointerId: number; pointId: string; origin: { x: number; z: number }; current: { x: number; z: number }; press: { x: number; y: number }; dragging: boolean; toggle?: boolean }
  | { kind: "move-selection"; pointerId: number; origin: { x: number; z: number }; current: { x: number; z: number }; startPoints: SketchPoint[]; startImages?: SketchImage[]; fromBox?: boolean; snappedTarget?: { x: number; z: number } | null; copy?: SketchClipboard }
  | { kind: "resize-selection"; pointerId: number; handle: ResizeHandle; origin: { x: number; z: number }; current: { x: number; z: number }; press: { x: number; y: number }; dragging: boolean; startPoints: SketchPoint[]; bounds: SelectionBounds; proportional?: boolean; fromCenter?: boolean; grab?: { x: number; z: number } }
  | { kind: "move-handle"; pointerId: number; pointId: string; handle: "in" | "out"; current: { x: number; z: number }; press: { x: number; y: number }; dragging: boolean; split?: boolean }
  | { kind: "bend-segment"; pointerId: number; segmentId: string; amount: number; current: { x: number; z: number }; press: { x: number; y: number }; dragging: boolean }
  | { kind: "pan"; pointerId: number; clientX: number; clientY: number }
  | { kind: "marquee"; pointerId: number; origin: { x: number; z: number }; current: { x: number; z: number }; clientX: number; clientY: number }
  | { kind: "move-image"; pointerId: number; imageId: string; origin: { x: number; z: number }; current: { x: number; z: number }; start: SketchImage }
  | { kind: "resize-image"; pointerId: number; imageId: string; handle: ResizeHandle; origin: { x: number; z: number }; current: { x: number; z: number }; press: { x: number; y: number }; dragging: boolean; start: SketchImage; grab?: { x: number; z: number } }
  | { kind: "rotate-selection"; pointerId: number; pivot: { x: number; z: number }; start: { x: number; z: number }; current: { x: number; z: number }; startPoints: SketchPoint[]; snap: boolean; ring: number; corner: number; wheelDegrees?: number }
  | { kind: "rotate-image"; pointerId: number; imageId: string; startAngle: number; current: { x: number; z: number }; press: { x: number; y: number }; dragging: boolean; start: SketchImage; snap: boolean; ring: number; corner: number; wheelDegrees?: number }
  | { kind: "crop-image"; pointerId: number; imageId: string; handle: ResizeHandle; origin: { x: number; z: number }; current: { x: number; z: number }; press: { x: number; y: number }; dragging: boolean; start: SketchImage; grab?: { x: number; z: number } };

/**
 * A run of arrow presses (#1930): the sketch draws the move itself, as it does for a drag, and hands
 * it to the editor once, when the keys rest. Handing over every press made the editor draw everything
 * again each time, which a single press felt as a delay and a held key as jumps.
 */
type SketchKeyNudge =
  | { kind: "points"; startPoints: SketchPoint[]; startImages: SketchImage[]; dx: number; dz: number }
  | { kind: "handle"; pointId: string; handle: "in" | "out"; at: { x: number; z: number } }
  | { kind: "image"; imageId: string; at: { x: number; z: number } };

/** How long the keys rest before the moves of a run go to the editor; a quick tap after a tap still joins the run. */
const KEY_NUDGE_HANDOVER_MS = 300;
const ARROW_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);

/** The step a turn of a selection or a picture snaps to, by where the pointer is against the ring it shows. */
/**
 * A Bezier handle (#1008): lit up and with the hand under the pointer like a point, and catching a press a little around
 * it, so a near miss while tracing does not grab the reference image underneath.
 */
function CurveHandle({ at, radius, selected, onPointerDown }: { at: { x: number; z: number }; radius: number; selected: boolean; onPointerDown: (event: ReactPointerEvent<SVGElement>) => void }) {
  return (
    <g className="sketch-curve-handle" data-sketch-entity="handle" onPointerDown={onPointerDown}>
      <circle className="sketch-curve-handle-hit" cx={at.x} cy={at.z} r={radius * 2} />
      <circle className={selected ? "sketch-handle-selected" : undefined} cx={at.x} cy={at.z} r={radius} />
    </g>
  );
}

function turnStep(action: Extract<PointerAction, { kind: "rotate-selection" | "rotate-image" }>) {
  const pivot = action.kind === "rotate-selection" ? action.pivot : { x: action.start.x, z: action.start.z };
  return sketchTurnStep(pivot, action.ring, action.current, action.snap);
}

/** How far a selection is turned: snapped to the step of the pointer, plus what the mouse wheel added. */
function turnDegrees(action: Extract<PointerAction, { kind: "rotate-selection" }>) {
  return dragRotationDegrees(action.pivot, action.start, action.current, turnStep(action)) + (action.wheelDegrees ?? 0);
}

/** A picture's angle while it is turned: snapped to the step of the pointer, plus what the mouse wheel added. */
function turnedImage(action: Extract<PointerAction, { kind: "rotate-image" }>) {
  const turned = rotateImage(action.start, action.startAngle, action.current, turnStep(action));
  return action.wheelDegrees ? { rotation: normalizeImageRotation(turned.rotation + action.wheelDegrees) } : turned;
}

// The drags the mouse wheel fine-tunes: a step further along the drag, out from a frame, or turned.
const WHEEL_NUDGED_KINDS = ["move-point", "move-selection", "move-image", "bezier", "resize-selection", "resize-image", "rotate-selection", "rotate-image"] as const;
type WheelNudgedAction = Extract<PointerAction, { kind: (typeof WHEEL_NUDGED_KINDS)[number] }>;
const wheelNudgesDrag = (action: PointerAction): action is WheelNudgedAction => (WHEEL_NUDGED_KINDS as readonly string[]).includes(action.kind);


const SKETCH_MEASUREMENTS_STORAGE_KEY = "layerling.sketch.measurements";
/** Whether the parts seen through the workplane are left out of the sketch altogether (Discussion #1782). */
const SKETCH_PARTS_HIDDEN_STORAGE_KEY = "layerling.sketch.partsHidden";
const SKETCH_KEEP_PROPORTIONS_STORAGE_KEY = "layerling.sketch.keepProportions";

function snapValue(value: number, step: number) {
  return step > 0 ? Math.round(value / step) * step : value;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** The selection frame: the points and the curves between them, as far as a curve bows out (Runde 17). */
function boundsForSketchPoints(points: SketchPoint[], segments: readonly SketchSegment[]): SelectionBounds | null {
  if (points.length < 2) return null;
  const { minX, maxX, minZ, maxZ } = sketchPointsBounds(points, segments);
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    width: maxX - minX,
    depth: maxZ - minZ,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
  };
}

function translateSketchPoints(points: SketchPoint[], dx: number, dz: number) {
  return points.map((point) => ({
    ...point,
    x: point.x + dx,
    z: point.z + dz,
    handleIn: point.handleIn ? { x: point.handleIn.x + dx, z: point.handleIn.z + dz } : undefined,
    handleOut: point.handleOut ? { x: point.handleOut.x + dx, z: point.handleOut.z + dz } : undefined,
  }));
}

/** Undefined with no picture to move, so a move of lines alone is handed over as ever. */
function translateSketchImages(images: SketchImage[] | undefined, dx: number, dz: number): SketchImagePlace[] | undefined {
  return images?.length ? images.map((image) => ({ id: image.id, x: image.x + dx, z: image.z + dz })) : undefined;
}

// The edge follows the pointer minus the gap the handle stands off it.
/** The sketch as it would be with the copy of an Alt drag let go here (#2951); the ids last only as long as the preview. */
function copyPreview(profile: SketchProfile, action: { origin: { x: number; z: number }; current: { x: number; z: number }; copy?: SketchClipboard }): SketchProfile {
  const offset = { x: action.current.x - action.origin.x, z: action.current.z - action.origin.z };
  if (!action.copy || (offset.x === 0 && offset.z === 0)) return profile;
  let count = 0;
  // Crossing lines are only split once the copy is let go: splitting at every move stalls a large sketch. With a locked
  // outline around, only straight segments touching a locked line are checked to show whether the drop would be refused.
  const appended = appendSketchClipboard(profile, action.copy, offset, (prefix) => `copy-preview-${prefix}-${count++}`).profile;
  return appendedCopyChangesLockedOutline(profile, appended) ? profile : appended;
}

function resizeTarget(action: { current: { x: number; z: number }; grab?: { x: number; z: number } }) {
  return action.grab ? { x: action.current.x - action.grab.x, z: action.current.z - action.grab.z } : action.current;
}

function sketchSelectionBounds(selected: SketchSelection, profile: SketchProfile, images: SketchImage[], pointById: Map<string, SketchPoint>) {
  if (!selected) return null;
  const pointIds = selected.kind === "point" ? [selected.id] : selected.kind === "multiple" ? selected.pointIds : [];
  const segmentIds = selected.kind === "segment" ? [selected.id] : selected.kind === "multiple" ? selected.segmentIds : [];
  const imageIds = selected.kind === "image" ? [selected.id] : selected.kind === "multiple" ? selected.imageIds ?? [] : [];
  const segmentById = segmentIds.length > 1 ? new Map(profile.segments.map((entry) => [entry.id, entry])) : null;
  const imageById = imageIds.length > 1 ? new Map(images.map((entry) => [entry.id, entry])) : null;
  const extent: Array<{ x: number; z: number }> = [];
  pointIds.forEach((id) => {
    const point = pointById.get(id);
    if (point) extent.push(point);
  });
  segmentIds.forEach((id) => {
    const segment = segmentById ? segmentById.get(id) : profile.segments.find((entry) => entry.id === id);
    const start = segment && pointById.get(segment.startId);
    const end = segment && pointById.get(segment.endId);
    if (!segment || !start || !end) return;
    extent.push(start, end);
    if ((segment.kind ?? "line") !== "line" && start.handleOut && end.handleIn) {
      for (let index = 1; index < 16; index += 1) extent.push(cubicPoint(start, start.handleOut, end.handleIn, end, index / 16));
    }
  });
  imageIds.forEach((id) => {
    const image = imageById ? imageById.get(id) : images.find((entry) => entry.id === id);
    if (!image) return;
    // Its turned corners (round 35, 29.3): the box of the unturned picture cut off the corners of one turned by 45 degrees.
    extent.push(...imageCorners(image));
  });
  if (extent.length === 0) return null;
  // A loop, not Math.min(...list): selecting a large imported outline gives more samples than a call takes (round 31).
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  extent.forEach((point) => {
    if (point.x < bounds.minX) bounds.minX = point.x;
    if (point.x > bounds.maxX) bounds.maxX = point.x;
    if (point.z < bounds.minZ) bounds.minZ = point.z;
    if (point.z > bounds.maxZ) bounds.maxZ = point.z;
  });
  return bounds;
}

/** Am rechten Rand angedockt wie die Einstellungen im 3D-Editor; weggezogen schweben sie. */
const IMAGE_SETTINGS_PANEL: MovablePanelOptions = {
  floatingStyle: { right: "auto", bottom: "auto" },
  dockedAt: (area, panel) => ({ left: area.width - panel.width, top: 0 }),
};

// Lengths read and type in the workspace unit (#757); the sketch itself stays in millimetres.
function formatDimension(value: number, accuracy: 1 | 2 | 3) {
  return formatLengthMm(value, accuracy);
}

function formatPlainNumber(value: number, accuracy: 1 | 2 | 3) {
  const threshold = 0.5 * 10 ** -accuracy;
  return (Math.abs(value) < threshold ? 0 : value).toFixed(accuracy);
}

function formatWholeNumber(value: number) {
  return String(Math.round(value));
}

function dimensionPillSize(label: string, screenUnit: number, extra = 24) {
  return {
    width: Math.max(48, label.length * 7.5 + extra) * screenUnit,
    height: 26 * screenUnit,
    radius: 5 * screenUnit,
  };
}

function segmentDimension(segment: SketchSegment, pointById: Map<string, SketchPoint>) {
  const start = pointById.get(segment.startId);
  const end = pointById.get(segment.endId);
  if (!start || !end) return null;
  const first = start.handleOut;
  const second = end.handleIn;
  if ((segment.kind ?? "line") === "line" || !first || !second) {
    return {
      length: Math.hypot(end.x - start.x, end.z - start.z),
      midpoint: { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 },
      tangent: { x: end.x - start.x, z: end.z - start.z },
    };
  }
  let length = 0;
  let previous = start;
  for (let index = 1; index <= 32; index += 1) {
    const point = cubicPoint(start, first, second, end, index / 32);
    length += Math.hypot(point.x - previous.x, point.z - previous.z);
    previous = { ...point, id: "curve-sample" };
  }
  // Cubic derivative at t = 0.5.
  const tangent = {
    x: 0.75 * (first.x - start.x) + 1.5 * (second.x - first.x) + 0.75 * (end.x - second.x),
    z: 0.75 * (first.z - start.z) + 1.5 * (second.z - first.z) + 0.75 * (end.z - second.z),
  };
  return { length, midpoint: cubicPoint(start, first, second, end, 0.5), tangent };
}

function segmentsCross(a: { x: number; z: number }, b: { x: number; z: number }, c: { x: number; z: number }, d: { x: number; z: number }) {
  const side = (origin: { x: number; z: number }, to: { x: number; z: number }, point: { x: number; z: number }) =>
    (to.x - origin.x) * (point.z - origin.z) - (to.z - origin.z) * (point.x - origin.x);
  return (side(c, d, a) > 0) !== (side(c, d, b) > 0) && (side(a, b, c) > 0) !== (side(a, b, d) > 0);
}

// Unit normal at `midpoint` pointing away from the sketch body: out of a closed
// shape when one side is inside it, otherwise away from the sketch's centre.
function outwardNormal(
  midpoint: { x: number; z: number },
  tangent: { x: number; z: number },
  edges: PlaneEdge[],
  centroid: { x: number; z: number },
  probe: number,
) {
  const length = Math.hypot(tangent.x, tangent.z);
  if (length < 1e-9) return null;
  const normal = { x: -tangent.z / length, z: tangent.x / length };
  const plusInside = isInsideEdges({ x: midpoint.x + normal.x * probe, z: midpoint.z + normal.z * probe }, edges);
  const minusInside = isInsideEdges({ x: midpoint.x - normal.x * probe, z: midpoint.z - normal.z * probe }, edges);
  const flip = plusInside !== minusInside
    ? plusInside
    : (midpoint.x - centroid.x) * normal.x + (midpoint.z - centroid.z) * normal.z < 0;
  return flip ? { x: -normal.x, z: -normal.z } : normal;
}

function pathData(path: DisplayPath) {
  const first = path.points[0];
  if (!first) return "";
  const commands = [`M ${first.x} ${first.z}`];
  path.steps.forEach((step) => {
    const controls = curveControls(step);
    if ((step.segment.kind ?? "line") !== "line" && controls.first && controls.second) {
      commands.push(`C ${controls.first.x} ${controls.first.z} ${controls.second.x} ${controls.second.z} ${step.to.x} ${step.to.z}`);
    } else {
      commands.push(`L ${step.to.x} ${step.to.z}`);
    }
  });
  if (path.closed) commands.push("Z");
  return commands.join(" ");
}

function segmentData(segment: SketchSegment, pointById: Map<string, SketchPoint>) {
  const from = pointById.get(segment.startId);
  const to = pointById.get(segment.endId);
  if (!from || !to) return "";
  const step = { segment, from, to };
  const controls = curveControls(step);
  return (segment.kind ?? "line") !== "line" && controls.first && controls.second
    ? `M ${from.x} ${from.z} C ${controls.first.x} ${controls.first.z} ${controls.second.x} ${controls.second.z} ${to.x} ${to.z}`
    : `M ${from.x} ${from.z} L ${to.x} ${to.z}`;
}

const REFERENCE_SNAP_PX = 10;
/** How near, in pixels, a drawn or dragged point comes to the height or the side of another point to line up with it. */
const ALIGN_SNAP_PX = 6;

/** The corner points of an SVG path made of M, L and Z only - as the reference outlines are. */
function svgPathPoints(d: string) {
  const numbers = (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
  const points: Array<{ x: number; z: number }> = [];
  for (let index = 0; index + 1 < numbers.length; index += 2) points.push({ x: numbers[index], z: numbers[index + 1] });
  return points;
}

/** A point turned as SVG's rotate(degrees cx cz) turns it. */
function rotateAround(point: { x: number; z: number }, degrees: number, cx: number, cz: number) {
  if (!degrees) return point;
  const angle = (degrees * Math.PI) / 180;
  const dx = point.x - cx;
  const dz = point.z - cz;
  return { x: cx + dx * Math.cos(angle) - dz * Math.sin(angle), z: cz + dx * Math.sin(angle) + dz * Math.cos(angle) };
}

/**
 * The angle SVG's rotate() takes to turn a box or a round body drawn underneath as the body stands (#1734). A body turns about
 * the up axis as three.js turns it: seen from above, with z pointing down the screen, a positive turn goes against the clock,
 * and rotate() with y down turns with it. A Box at 45° was drawn at -45°, mirrored across its own middle.
 */
export function referenceShapeTurn(shape: Pick<WorkplaneShape, "rotation">) {
  return -(shape.rotation ?? 0);
}

/**
 * A shaped cylinder's outline, and its opening's if it has one, as they are seen from above where it stands; null for one that
 * lies tilted or is no longer built from its settings.
 */
function shapedOutlinesFromAbove(shape: WorkplaneShape) {
  if (!isParametricShapedCylinder(shape)) return null;
  if ([shape.rotationX ?? 0, shape.rotationZ ?? 0].some((degrees) => Math.abs(Math.sin((degrees * Math.PI) / 180)) > 1e-6)) return null;
  const { outer, opening } = shapedCylinderPlan({ width: shapeWidth(shape), depth: shapeDepth(shape), height: shape.height }, shape);
  return (opening ? [outer, [...opening].reverse()] : [outer]).map((loop) => loop.map((p) => {
    const { x, z } = shapeLocalOffset(shape, p.x, p.z);
    return { x: shape.x + x, z: shape.z + z };
  }));
}

function isRoundReference(shape: WorkplaneShape) {
  // A straight tube or ring with a square, hexagonal or octagonal outside (#2556) is not round: its outline comes from its mesh,
  // with its corners to snap to (Antigravity, round 34).
  if (shape.kind === "tube" || shape.kind === "ring") return tubeProfilesOf(shape).profile === "round";
  if (shape.kind === "egg") return keepsRoundFootprint(shape);
  if (shape.kind === "shapedCylinder") {
    return shapedOutlineIsRound(shape)
      && (Math.abs(shapeWidth(shape) - shapeDepth(shape)) < 1e-6 || Math.cos(((shape.rotationX ?? 0) * Math.PI) / 180) > 0)
      && shapedOutlinesFromAbove(shape)?.length === 1;
  }
  return ["cylinder", "sphere", "cone", "torus", "halfSphere", "head"].includes(shape.kind);
}

/** The middle, the four corners and the middles of the four sides of a rectangular body shown underneath (#624). */
function rectangleReferencePoints(x: number, z: number, halfWidth: number, halfDepth: number) {
  const corners = [
    { x: x - halfWidth, z: z - halfDepth },
    { x: x + halfWidth, z: z - halfDepth },
    { x: x + halfWidth, z: z + halfDepth },
    { x: x - halfWidth, z: z + halfDepth },
  ];
  return [{ x, z }, ...corners, ...outlineSideMiddles(corners)];
}

function sketchReferencePoint(shape: WorkplaneShape, x: number, z: number) {
  return {
    x: shape.x + x * mirrorSign(shape.mirrorX),
    z: shape.z + z * mirrorSign(shape.mirrorZ),
  };
}

function pointKey(point: { x: number; z: number }, tolerance: number) {
  return `${Math.round(point.x / tolerance)},${Math.round(point.z / tolerance)}`;
}

function triangleArea2d(a: { x: number; z: number }, b: { x: number; z: number }, c: { x: number; z: number }) {
  return Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
}

/** One triangle of a fill, always wound the same way: under the nonzero rule triangles wound against each other cancel where they overlap, as the parts of a group do (#778). */
function trianglePath(points: Array<{ x: number; z: number }>) {
  const [a, b, c] = (points[1].x - points[0].x) * (points[2].z - points[0].z) - (points[2].x - points[0].x) * (points[1].z - points[0].z) < 0
    ? [points[0], points[2], points[1]]
    : points;
  return `M ${a.x} ${a.z} L ${b.x} ${b.z} L ${c.x} ${c.z} Z`;
}

function convexHull(points: Array<{ x: number; z: number }>) {
  const unique = new Map<string, { x: number; z: number }>();
  points.forEach((point) => unique.set(pointKey(point, 0.001), point));
  const sorted = [...unique.values()].sort((a, b) => a.x === b.x ? a.z - b.z : a.x - b.x);
  if (sorted.length <= 2) return sorted;
  const cross = (origin: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) =>
    (a.x - origin.x) * (b.z - origin.z) - (a.z - origin.z) * (b.x - origin.x);
  const lower: Array<{ x: number; z: number }> = [];
  sorted.forEach((point) => {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  });
  const upper: Array<{ x: number; z: number }> = [];
  [...sorted].reverse().forEach((point) => {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  });
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

function boundaryPath(points: Array<{ x: number; z: number }>, triangles: number[][], tolerance: number) {
  const pointByKey = new Map<string, { x: number; z: number }>();
  const edgeCounts = new Map<string, { count: number; a: string; b: string }>();
  const addEdge = (aIndex: number, bIndex: number) => {
    const a = points[aIndex];
    const b = points[bIndex];
    const aKey = pointKey(a, tolerance);
    const bKey = pointKey(b, tolerance);
    pointByKey.set(aKey, a);
    pointByKey.set(bKey, b);
    const key = aKey < bKey ? `${aKey}|${bKey}` : `${bKey}|${aKey}`;
    const current = edgeCounts.get(key);
    edgeCounts.set(key, current ? { ...current, count: current.count + 1 } : { count: 1, a: aKey, b: bKey });
  };
  triangles.forEach(([a, b, c]) => {
    addEdge(a, b);
    addEdge(b, c);
    addEdge(c, a);
  });

  const boundaryEdges = [...edgeCounts.values()].filter((edge) => edge.count === 1);
  if (boundaryEdges.length === 0) return null;
  const adjacency = new Map<string, string[]>();
  boundaryEdges.forEach(({ a, b }) => {
    adjacency.set(a, [...(adjacency.get(a) ?? []), b]);
    adjacency.set(b, [...(adjacency.get(b) ?? []), a]);
  });
  const unused = new Set(boundaryEdges.map(({ a, b }) => (a < b ? `${a}|${b}` : `${b}|${a}`)));
  const takeEdge = (a: string, b: string) => unused.delete(a < b ? `${a}|${b}` : `${b}|${a}`);
  const hasEdge = (a: string, b: string) => unused.has(a < b ? `${a}|${b}` : `${b}|${a}`);
  const commands: string[] = [];

  while (unused.size > 0) {
    const firstKey = unused.values().next().value as string;
    const [start, firstNext] = firstKey.split("|");
    const chain = [start, firstNext];
    takeEdge(start, firstNext);
    while (chain.length <= boundaryEdges.length + 1) {
      const current = chain[chain.length - 1];
      const previous = chain[chain.length - 2];
      const next = (adjacency.get(current) ?? []).find((candidate) => candidate !== previous && hasEdge(current, candidate))
        ?? (adjacency.get(current) ?? []).find((candidate) => hasEdge(current, candidate));
      if (!next) break;
      takeEdge(current, next);
      chain.push(next);
      if (next === start) break;
    }
    const startPoint = pointByKey.get(chain[0]);
    if (!startPoint) continue;
    const pointsD = chain
      .slice(1)
      .map((key) => pointByKey.get(key))
      .filter((point): point is { x: number; z: number } => Boolean(point))
      .map((point) => `L ${point.x} ${point.z}`);
    commands.push(`M ${startPoint.x} ${startPoint.z} ${pointsD.join(" ")}${chain[chain.length - 1] === chain[0] ? " Z" : ""}`);
  }

  return commands.join(" ");
}

/** Each imported mesh's outline from above, kept until the mesh or its size changes: the kernel works it out once. */
const silhouetteCache = new WeakMap<object, { key: string; edges: unknown; history: unknown; loops: SilhouetteLoop[] | null }>();

/** The outline of an imported mesh seen from above, in its own frame (Discussion #1366); null before the kernel is there or when it refuses the mesh. */
function importedMeshSilhouette(shape: WorkplaneShape): SilhouetteLoop[] | null {
  const mesh = shape.importedMesh;
  if (!mesh) return null;
  const key = `${shape.width}|${shape.depth}|${shape.height}|${shape.size}|${shape.edgeResizeMode ?? ""}`;
  const cached = silhouetteCache.get(mesh);
  if (cached && cached.key === key && cached.edges === shape.edgeTreatments && cached.history === shape.edgeTreatmentHistory) return cached.loops;
  // Two kernels broke on it: each new one draws the sketch again, and would break on it for ever.
  if (manifoldFaults() > 0 && manifoldGaveUpOn(mesh)) return null;
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    requestManifoldRuntime();
    return null;
  }
  const faults = manifoldFaults();
  const loops = meshTopSilhouette(runtime, resizedImportedMeshPositions(shape), mesh);
  // A kernel that broke says nothing about the mesh: the next one is asked again.
  if (manifoldFaults() !== faults) return null;
  silhouetteCache.set(mesh, { key, edges: shape.edgeTreatments, history: shape.edgeTreatmentHistory, loops });
  return loops;
}

/**
 * How a reference image of the 3D editor (#680, #2085), a thin box with its picture on top, is laid in the sketch: the SVG
 * transform that sets its picture at its place as the 3D view shows it from above, turned and mirrored as it is there
 * (#2090). Null for a tilted picture or one seen from a face's plane: it comes projected as a mesh (its picture would be
 * stretched into the box around it, its turn lost), and sketchReferencePictureOnWorkplane says whether and where its picture
 * shows. Null too for one mirrored up/down: its picture is underneath, out of sight from above.
 */
export function sketchReferenceImageTransform(shape: WorkplaneShape, footprint?: SketchReferenceFootprint | null): string | null {
  if (!shape.imagePlate?.dataUrl || shape.kind !== "box" || shape.importedMesh || shape.mirrorY || footprint?.world) return null;
  const turn = `rotate(${referenceShapeTurn(shape)} ${shape.x} ${shape.z})`;
  if (!shape.mirrorX && !shape.mirrorZ) return turn;
  return `${turn} translate(${shape.x} ${shape.z}) scale(${shape.mirrorX ? -1 : 1} ${shape.mirrorZ ? -1 : 1}) translate(${-shape.x} ${-shape.z})`;
}

export function importedMeshFootprint(shape: WorkplaneShape): SketchReferenceFootprint | null {
  if (!shape.importedMesh) return null;
  const project = (x: number, z: number) => sketchReferencePoint(shape, x, z);
  const counts = shape.importedMesh.partTriangleCounts;
  if (!counts?.length) {
    // The mesh as it is seen from above, not only the part it stands on (#1366): an imported Benchy showed the strip of its keel.
    const silhouette = importedMeshSilhouette(shape);
    if (silhouette) {
      const d = silhouettePath(silhouette.map((loop) => loop.map((point) => project(point.x, point.z))));
      return { fillD: d, outlineD: d };
    }
  }
  const positions = resizedImportedMeshPositions(shape);
  const size = Math.max(shape.width, shape.depth, shape.height);
  if (!counts?.length) return footprintOfPositions(positions, project, size, shape.height);
  // On a workplane set on a face (#778) each part shows as it is seen from the plane: the face on the plane alone was a thin
  // strip when the plane stood a little askew, and a group left out its parts behind the plane.
  const fills: string[] = [];
  const outlines: string[] = [];
  let start = 0;
  for (const count of counts) {
    const part = footprintOfPositions(positions.slice(start * 9, (start + count) * 9), project, size, shape.height, true);
    if (part?.fillD) fills.push(part.fillD);
    if (part?.outlineD) outlines.push(part.outlineD);
    start += count;
  }
  if (!outlines.length) return null;
  return { fillD: fills.length === outlines.length ? fills.join(" ") : null, outlineD: outlines.join(" ") };
}

/** More triangles than this and a body is shown by its box, not by an outline made of its triangles. */
const REFERENCE_OUTLINE_TRIANGLE_LIMIT = 20000;

/**
 * The outline of a body that is neither an imported mesh nor a round or box shape, from its own mesh (#596): a polygon, a star,
 * a heart or a wedge was drawn as the rectangle of its width and depth, the same square for all of them.
 */
export function shapeMeshFootprint(shape: WorkplaneShape): SketchReferenceFootprint | null {
  return measuredForView(() => meshFootprint(shape));
}

function meshFootprint(shape: WorkplaneShape): SketchReferenceFootprint | null {
  if (shape.importedMesh || shape.kind === "box" || (isRoundReference(shape) && !shape.groupedShapes?.length)) return null;
  // From its settings: of its own mesh the sketch would take the bottom face, which a rim takes in and a bulge leaves a dot of
  // (4 mm of a 40 mm body), and a large one has more triangles than an outline is worked out from.
  const shaped = shapedOutlinesFromAbove(shape);
  if (shaped) {
    const d = silhouettePath(shaped);
    return { fillD: d, outlineD: d, world: true };
  }
  let mesh: ReturnType<typeof meshForShape>;
  try {
    mesh = meshForShape(shape);
  } catch {
    return null;
  }
  if (!mesh.faces.length) return null;
  // A group's limit counts per part (#834): a knurl and a bolt, each under it, were over it together, and the group fell
  // back to its box, one square for both.
  if (shape.groupedShapes?.length) return groupMeshFootprint(shape, mesh);
  if (mesh.faces.length > REFERENCE_OUTLINE_TRIANGLE_LIMIT) return null;
  const positions: number[] = [];
  mesh.faces.forEach((face) => face.forEach((index) => positions.push(...mesh.vertices[index])));
  // An edge treatment on the bottom takes the bottom face in from the body's wall: the outline is the body as seen from above,
  // or a 10 mm square with its bottom edges chamfered showed as 9 mm (#1006).
  const treated = Boolean(shape.edgeTreatments?.length || shape.edgeTreatmentHistory?.length) || shape.kind === "shapedCylinder";
  const footprint = footprintOfPositions(positions, (x, z) => ({ x, z }), Math.max(shape.width, shape.depth, shape.height), shape.height, treated);
  return footprint ? { ...footprint, world: true } : null;
}

/**
 * The outline of a group (#778): each visible member's own outline, in one path. A group's mesh holds its members one after
 * the other, so a member's triangles are the ones whose vertices lie in its range. Taken as one body, the group would show only
 * the bottom of its lowest member, and a group with a plate on top of a gear showed the gear, not the plate; without the mesh
 * it fell back to a box, the same square for every group.
 */
function groupMeshFootprint(shape: WorkplaneShape, mesh: ReturnType<typeof meshForShape>): SketchReferenceFootprint | null {
  const fills: string[] = [];
  const outlines: string[] = [];
  // In the order the group's mesh holds them: a bundle leaves its holes out, and a thread comes last.
  let ranges: ReturnType<typeof groupedContentRanges>;
  try {
    ranges = groupedContentRanges(shape);
  } catch {
    return null;
  }
  // A twisted or sloped group's mesh is cut into bands anew: its vertices are no longer the parts' in a row.
  if (!ranges.length || ranges[ranges.length - 1].end !== mesh.vertices.length) return null;
  // Each face goes to the part whose range holds its first corner, in one pass over the faces: going over all of them once per
  // part took a group of 200 parts a third of a second (Antigravity, round 34). Ranges out of order or overlapping are asked
  // part by part, as before.
  const inOrder = ranges.every((range, index) => range.start <= range.end && (index === 0 || ranges[index - 1].end <= range.start));
  const facesOfPart: number[][][] = ranges.map(() => []);
  if (inOrder) {
    for (const face of mesh.faces) {
      const first = face[0];
      let low = 0;
      let high = ranges.length - 1;
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (ranges[middle].start <= first) low = middle;
        else high = middle - 1;
      }
      if (first >= ranges[low].start && first < ranges[low].end) facesOfPart[low].push(face);
    }
  }
  for (const [partIndex, { child, start, end }] of ranges.entries()) {
    const positions: number[] = [];
    let faces = 0;
    const partFaces = inOrder ? facesOfPart[partIndex] : mesh.faces.filter((face) => face[0] >= start && face[0] < end);
    partFaces.forEach((face) => {
      face.forEach((index) => positions.push(...mesh.vertices[index]));
      faces += 1;
    });
    // A part with more triangles than an outline is worked out from shows as its own box, the others keep their outline.
    const treated = Boolean(child.edgeTreatments?.length || child.edgeTreatmentHistory?.length);
    const part = faces > REFERENCE_OUTLINE_TRIANGLE_LIMIT
      ? boxOfPositions(positions)
      : footprintOfPositions(positions, (x, z) => ({ x, z }), Math.max(child.width, child.depth, child.height), child.height, treated || child.kind === "shapedCylinder");
    if (part?.fillD) fills.push(part.fillD);
    if (part?.outlineD) outlines.push(part.outlineD);
  }
  if (!outlines.length) return null;
  return { fillD: fills.length === outlines.length ? fills.join(" ") : null, outlineD: outlines.join(" "), world: true };
}

/** The rectangle round a part's points seen from above, for a part too fine to work its outline out from. */
function boxOfPositions(positions: ArrayLike<number>): SketchReferenceFootprint | null {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let index = 0; index + 2 < positions.length; index += 3) {
    minX = Math.min(minX, positions[index]);
    maxX = Math.max(maxX, positions[index]);
    minZ = Math.min(minZ, positions[index + 2]);
    maxZ = Math.max(maxZ, positions[index + 2]);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minZ)) return null;
  const d = `M ${minX} ${minZ} L ${maxX} ${minZ} L ${maxX} ${maxZ} L ${minX} ${maxZ} Z`;
  return { fillD: d, outlineD: d };
}

/**
 * The outline of a mesh seen from above: its bottom triangles, as a fill and as the boundary round them; as it is seen from
 * above when it has no flat bottom or `asSeen` asks for that (#778).
 */
export function footprintOfPositions(
  positions: ArrayLike<number>,
  project: (x: number, z: number) => { x: number; z: number },
  size: number,
  height: number,
  asSeen = false,
): SketchReferenceFootprint | null {
  if (positions.length < 9) return null;
  let minY = Number.POSITIVE_INFINITY;
  for (let index = 1; index < positions.length; index += 3) {
    minY = Math.min(minY, positions[index]);
  }
  if (!Number.isFinite(minY)) return null;

  const tolerance = Math.max(0.001, size / 100000);
  const bottomTolerance = Math.max(0.025, height * 0.003);
  const points: Array<{ x: number; z: number }> = [];
  const triangles: number[][] = [];
  const bottom = minY + bottomTolerance;

  // Only the bottom triangles are projected here: the other corners are needed only when there is no flat bottom (below), and
  // projecting all of a large mesh's corners first took most of the time (Antigravity, round 34).
  if (!asSeen) {
    for (let index = 0; index + 8 < positions.length; index += 9) {
      if (!(positions[index + 1] <= bottom && positions[index + 4] <= bottom && positions[index + 7] <= bottom)) continue;
      const projected = [
        project(positions[index], positions[index + 2]),
        project(positions[index + 3], positions[index + 5]),
        project(positions[index + 6], positions[index + 8]),
      ];
      if (triangleArea2d(projected[0], projected[1], projected[2]) <= tolerance) continue;
      const offset = points.length;
      points.push(...projected);
      triangles.push([offset, offset + 1, offset + 2]);
    }
  }

  if (triangles.length > 0 && !asSeen) {
    return {
      fillD: triangles.length <= 5000 ? triangles.map((triangle) => trianglePath(triangle.map((index) => points[index]))).join(" ") : null,
      outlineD: boundaryPath(points, triangles, tolerance),
    };
  }

  const allProjected: Array<{ x: number; z: number }> = [];
  for (let index = 0; index + 8 < positions.length; index += 9) {
    allProjected.push(
      project(positions[index], positions[index + 2]),
      project(positions[index + 3], positions[index + 5]),
      project(positions[index + 6], positions[index + 8]),
    );
  }

  // No face lies on the plane: the body as it is seen from the plane. The triangles turned towards it cover that outline once,
  // edge to edge, on a closed body; the hull round all points was drawn here before and showed a tower of a box, a cylinder, a
  // sphere and a cone as one rough polygon (#778). A body turned the other way round has the larger side the other way.
  const facing: number[][][] = [[], []];
  const facingArea = [0, 0];
  for (let index = 0; index + 2 < allProjected.length; index += 3) {
    const [a, b, c] = allProjected.slice(index, index + 3);
    const signed = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(signed) / 2 <= tolerance) continue;
    const side = signed > 0 ? 0 : 1;
    facing[side].push([index, index + 1, index + 2]);
    facingArea[side] += Math.abs(signed) / 2;
  }
  const seen = facingArea[0] >= facingArea[1] ? facing[0] : facing[1];
  if (seen.length > 0 && seen.length <= REFERENCE_OUTLINE_TRIANGLE_LIMIT) {
    const outlineD = boundaryPath(allProjected, seen, tolerance);
    if (outlineD) return { fillD: seen.length <= 5000 ? seen.map((triangle) => trianglePath(triangle.map((index) => allProjected[index]))).join(" ") : null, outlineD };
  }

  const hull = convexHull(allProjected);
  if (hull.length < 3) return null;
  const d = `M ${hull[0].x} ${hull[0].z} ${hull.slice(1).map((point) => `L ${point.x} ${point.z}`).join(" ")} Z`;
  return { fillD: d, outlineD: d };
}

/** Two presses on a line no further apart than this (ms) are a double click. */
const SKETCH_DOUBLE_CLICK_MS = 400;

/** The place Z has on this keyboard, once it was pressed on its own: kept for the next sketch as well. */
let zKeyPlace = "";

export function SketchWorkspace({
  profile,
  operation = "extrude",
  onOperationChange,
  modeBadge,
  extrudeHeight = DEFAULT_SKETCH_EXTRUDE_HEIGHT,
  onExtrudeHeightChange,
  onSweepAnchorChange,
  onSweepEndSizeChange,
  revolvePreviewPositions = null,
  referenceShapes,
  referenceSlices,
  referencePictures,
  referenceEdges,
  showReferenceEdges,
  onToggleReferenceEdges,
  tool,
  activePointId,
  selected,
  measurement,
  pendingMeasurementStart,
  initialSnap,
  onSnapChange,
  onUnitsChange,
  showStuds,
  initialWorkspace,
  onShowGrid,
  onPlanePoint,
  fromMiddle,
  onAddPrimitive,
  cruisePrimitive = null,
  primitiveOptions,
  onAddArc,
  onFreehandStroke,
  onPointPress,
  onFinishLine,
  onSelectSegment,
  onSelectMany,
  onEraseMany,
  onToggleSelect,
  onSetSelection,
  onSelectImage,
  onUpdateImage,
  onDeleteImage,
  onTraceImage,
  onDeletePoint,
  onDeleteSegment,
  onMovePoint,
  onToggleOutlineLock,
  onTransformPoints,
  onDropCopy,
  onMoveHandle,
  onSelectTool,
  onToggleDrawSwitch,
  onInsertPoint,
  onSetPointMode,
  onSetPointsMode,
  onCurveThroughPoints,
  onCurveSegment,
  onCurveSegments,
  onMirror,
  onRelateLine,
  onStraightenSegment,
  onFlipSegment,
  onBendSegment,
  onStraightenSegments,
  onSetSegmentConstruction,
  onApplyFillet,
  onApplyChamfer,
  onClearMeasurement,
  onMeasureTool,
  cornerDialog: propCornerDialog,
  onCornerDialogChange,
  strokePanelOpen = false,
  openEndMarks,
  onCloseStrokePanel,
  onStrokeChange,
  onSilhouetteChange,
  strokePreview = null,
  notes,
  noteNumbers,
  noteMode = false,
  notesVisible = true,
  noteCount = 0,
  onNoteTool,
  onToggleNotes,
  onAddNote,
  onUpdateNote,
  onRemoveNote,
  memoryMeter,
  presentation = false,
}: SketchWorkspaceProps) {
  useLanguage();
  const toneFilterPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const cameraBarMove = useMovablePanel<HTMLDivElement>("layerling.sketch.cameraBarPosition", CAMERA_BAR_PANEL);
  const [cameraBarCollapsed, setCameraBarCollapsed] = useState(false);
  // How far down the switch at the top reaches, for what stands below it (--sketch-badge-bottom on the stage).
  const badgeRef = useRef<HTMLDivElement>(null);
  const switchable = Boolean(onOperationChange);
  useEffect(() => {
    const badge = badgeRef.current;
    const stage = badge?.parentElement;
    if (!badge || !stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => stage.style.setProperty("--sketch-badge-bottom", `${badge.offsetTop + badge.offsetHeight}px`));
    observer.observe(badge);
    return () => {
      observer.disconnect();
      stage.style.removeProperty("--sketch-badge-bottom");
    };
  }, [switchable]);
  // The buttons taken out of the view bar in the settings (Discussion #2645) stay out of the sketch's view bar as well,
  // those it shares with the 3D one (Antigravity round 39, point 29); its own two, measurements and part edges, stay.
  const viewBarHidden = useViewBarHidden();
  const barShows = (id: string) => !viewBarHidden.has(id);
  // Switch the sketch view bar to two columns when its real one-column height does not fit in the stage, matching the 3D view bar.
  const viewBarLayoutKey = [
    onToggleReferenceEdges ? "r" : "",
    onNoteTool && onToggleNotes ? "n" : "",
    ...[...viewBarHidden].sort(),
  ].join(",");
  useViewBarTwoColumns(cameraBarMove.panelRef, !cameraBarCollapsed, viewBarLayoutKey);
  const workspace = useMemo(() => normalizeWorkspaceSettings(initialWorkspace, DEFAULT_WORKPLANE_WORKSPACE), [initialWorkspace]);
  // The same "Open the view bar on hover" as in the 3D view (Discussion #1552).
  const cameraBarPeek = useCameraBarPeek({
    enabled: workspace.viewBarOpensOnHover,
    collapsed: cameraBarCollapsed,
    onOpen: () => setCameraBarCollapsed(false),
    onFold: () => setCameraBarCollapsed(true),
    keepOpen: () => cameraBarMove.dragging,
  });
  setLengthUnit(workspace);
  const unitLabel = lengthDisplayUnit(workspace).label;
  const [snap, setSnap] = useState<GridSize>(() => normalizeSnapGrid(initialSnap, DEFAULT_SNAP_GRID));
  // One grid for the sketch and the 3D view: what the editor holds wins, and a pick here goes back to it.
  useEffect(() => {
    setSnap(normalizeSnapGrid(initialSnap, DEFAULT_SNAP_GRID));
  }, [initialSnap]);
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const chooseSnap = useCallback<Dispatch<SetStateAction<GridSize>>>((value) => {
    const next = typeof value === "function" ? value(snapRef.current) : value;
    setSnap(next);
    onSnapChange?.(next);
  }, [onSnapChange]);
  const changeUnits = useCallback((units: string) => {
    if (!onUnitsChange) return;
    setSnap((current) => snapGridForUnits(units, current));
    onUnitsChange(units);
  }, [onUnitsChange]);
  const [snapOpen, setSnapOpen] = useState(false);
  const [view, setView] = useState<SketchView>({ zoom: 1, pan: { x: 0, z: 0 } });
  // The 3D mouse through 3DxWare writes several times between two drawings and reads back what it wrote.
  const viewRef = useRef(view);
  viewRef.current = view;
  const { zoom, pan } = view;
  const viewSlide = useSketchViewSlide(setView);
  // Where the last left press on the empty plate began a selection frame; any other press clears it, so only a
  // double click there centres the view, as in the 3D view.
  const emptyPressRef = useRef<{ x: number; y: number } | null>(null);
  const [hover, setHoverPoint] = useState<{ x: number; z: number } | null>(null);
  // The pointer moves within one grid step far more often than past one: the same point keeps the state, and the
  // sketch is not drawn again for it (Antigravity, 04.12.2026).
  const setHover = useCallback((next: { x: number; z: number } | null) => {
    setHoverPoint((current) => (current && next && current.x === next.x && current.z === next.z ? current : next));
  }, []);
  // The point the pointer rests on: a small label beside it says where it lies (Discussion #1801).
  const [hoveredPointId, setHoveredPointId] = useState<string | null>(null);
  // Where a shape dragged in from the Shapes menu would land on a snap point (#1236).
  const [dropSnap, setDropSnap] = useState<{ x: number; z: number } | null>(null);
  // The three-point arc (#643): the two ends clicked so far; the third click sets the bend.
  const [arcPicks, setArcPicks] = useState<SketchArcEnd[]>([]);
  useEffect(() => {
    setArcPicks([]);
  }, [tool]);
  // An Undo in between can move or take away a point the arc was to join: that end goes, and what was clicked after it.
  // The arc was laid through the old place and joined to the point at its new one (audit gp34-71).
  useLayoutEffect(() => {
    setArcPicks((picks) => {
      const gone = picks.findIndex((pick) => pick.pointId !== undefined && !profile.points.some((point) => point.id === pick.pointId && point.x === pick.x && point.z === pick.z));
      return gone < 0 ? picks : picks.slice(0, gone);
    });
  }, [profile.points]);
  useEffect(() => {
    if (arcPicks.length === 0) return;
    // Only the ends clicked so far go, ahead of the editor, which would otherwise put the tool down too (#664,
    // Antigravity, round 20).
    const cancel = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      // The interactive help takes the keys while it is open (Antigravity, round 28).
      if (document.body.classList.contains("help-mode")) return;
      if (event.key !== "Escape" || editorKeysHeld()) return;
      markEscapeHandled(event);
      setArcPicks([]);
    };
    window.addEventListener("keydown", cancel, true);
    return () => window.removeEventListener("keydown", cancel, true);
  }, [arcPicks.length]);
  const pickArcPoint = (spot: SketchArcEnd) => {
    if (arcPicks.length < 2) {
      const previous = arcPicks[0];
      if (previous && Math.hypot(previous.x - spot.x, previous.z - spot.z) < 1e-6) return;
      setArcPicks([...arcPicks, spot]);
      return;
    }
    onAddArc?.(arcPicks[0], { x: spot.x, z: spot.z }, arcPicks[1]);
    setArcPicks([]);
  };
  // A handle that was clicked (#347): the arrow keys then move it by one grid step, for a precise shape.
  const [selectedHandle, setSelectedHandle] = useState<{ pointId: string; handle: "in" | "out" } | null>(null);
  useEffect(() => {
    setSelectedHandle(null);
  }, [selected, tool]);
  const lastPointerRef = useRef<{ clientX: number; clientY: number; altKey?: boolean; shiftKey?: boolean } | null>(null);
  // True while arrow keys are steering the next drawing point (#2526); moving the pointer hands control back.
  const keyboardCursorRef = useRef(false);
  /** The last press on a line with Select; a second one on the same spot is a double click (#593). */
  const linePressRef = useRef<{ id: string; x: number; y: number; at: number } | null>(null);
  const [refinePreview, setRefinePreview] = useState<{ segmentId: string; placement: SketchSegmentPlacement } | null>(null);
  const [altHeld, setAltHeld] = useState(false);
  const [bendHover, setBendHover] = useState<{ segmentId: string; point: { x: number; z: number }; amount: number } | null>(null);
  const [pointerAction, setPointerActionState] = useState<PointerAction | null>(null);
  const [axisLock, setAxisLock] = useState<AxisLock | null>(null);
  // The drag as the last event left it. A move is drawn a moment later, and a release right behind it still saw the
  // drag without that move: what was dragged stayed where it had been one step before (audit gp34-71).
  const pointerActionRef = useRef<PointerAction | null>(null);
  const setPointerAction = (next: SetStateAction<PointerAction | null>) => {
    pointerActionRef.current = typeof next === "function" ? next(pointerActionRef.current) : next;
    setPointerActionState(pointerActionRef.current);
  };
  const pointerActionButtonBitRef = useRef<number>(0);
  const startPointerAction = (event: { button?: number; buttons?: number }, action: PointerAction) => {
    pointerActionButtonBitRef.current = dragButtonBit(event);
    setPointerAction(action);
  };
  // A freehand stroke (#1280) in progress: its samples in a ref, not in state, so no move of a fast pen is lost
  // between two renders, and its preview drawn straight into the polyline, without rendering the workspace.
  const freehandRef = useRef<{ pointerId: number; pointerType: string; buttonBit: number; samples: Array<{ x: number; z: number }> } | null>(null);
  // The pointers down now: a drag whose pointer went up where its end never arrived does not hold the plate (round 28).
  const pointersHeldRef = useRef<Set<number>>(new Set());
  useHeldPointers(pointersHeldRef);
  const freehandLineRef = useRef<SVGPolylineElement>(null);
  // The reference image's crop mode and calibration (#216): both belong to the selected image.
  const [cropMode, setCropMode] = useState(false);
  const [calibration, setCalibration] = useState<{ imageId: string; points: Array<{ x: number; z: number }> } | null>(null);
  const [measurementsOn, setMeasurementsOn] = useState(true);
  // The view bar's detail level; the measuring tool always has its measurements.
  const detail = useDetailLevel("sketch").flags;
  useDetailPeekKey("sketch");
  const showMeasurements = measurementsOn && (detail.measurements || tool === "measure");
  useEffect(() => {
    try {
      if (window.localStorage.getItem(SKETCH_MEASUREMENTS_STORAGE_KEY) === "off") setMeasurementsOn(false);
    } catch {
      // Without storage the switch simply starts on.
    }
  }, []);
  const toggleMeasurements = () => {
    // Put away by the detail level, the button brings them back.
    const next = !showMeasurements;
    setMeasurementsOn(next);
    if (next) setDetail("sketch", "measurements", true);
    try {
      window.localStorage.setItem(SKETCH_MEASUREMENTS_STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Not remembered, but it applies now.
    }
  };
  // The parts under the sketch have three states (Discussion #1782): with their edges, as pale outlines only, or
  // left out altogether, when they only get in the way of the drawing.
  const [partsHidden, setPartsHidden] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(SKETCH_PARTS_HIDDEN_STORAGE_KEY) === "true") setPartsHidden(true);
    } catch {
      // Without storage the parts simply show.
    }
  }, []);
  const storePartsHidden = (next: boolean) => {
    setPartsHidden(next);
    try {
      window.localStorage.setItem(SKETCH_PARTS_HIDDEN_STORAGE_KEY, String(next));
    } catch {
      // Not remembered, but it applies now.
    }
  };
  const partEdgesShown = Boolean(showReferenceEdges) && detail.partEdges && !partsHidden;
  const togglePartEdges = () => {
    if (partsHidden) {
      storePartsHidden(false);
      if (!showReferenceEdges) onToggleReferenceEdges?.();
      setDetail("sketch", "partEdges", true);
    } else if (partEdgesShown) onToggleReferenceEdges?.();
    else storePartsHidden(true);
  };
  const notesShown = Boolean(notesVisible) && detail.notes;
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  useEffect(() => {
    if (editingNoteId && !(notes ?? []).some((note) => note.id === editingNoteId)) setEditingNoteId(null);
  }, [editingNoteId, notes]);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const wrapRef = useRef<HTMLElement | null>(null);
  // A middle drag moves the plate; a short middle click opens the snap menu where it happened (Discussion #1439).
  const [snapMenuAt, setSnapMenuAt] = useState<{ x: number; y: number } | null>(null);
  const closeSnapMenuAt = useCallback(() => setSnapMenuAt(null), []);
  useMiddleClick(wrapRef, (x, y) => {
    setSnapOpen(false);
    setSnapMenuAt({ x, y });
  }, !presentation);
  // Width or height of the selected shape, while its value is typed (#168).
  const [editingBoxSize, setEditingBoxSize] = useState<{ axis: "x" | "z"; value: string; sketchPos: { x: number; z: number } } | null>(null);
  const boxSizeEditDoneRef = useRef(false);
  const boxSizeEditedRef = useRef(false);
  const [editingDimension, setEditingDimension] = useState<{
    segmentId: string;
    value: string;
    sketchPos: { x: number; z: number };
  } | null>(null);
  // The angle at the selected corner, while its value is typed: which line turns is shown and can be switched.
  const [editingAngle, setEditingAngle] = useState<{
    pointId: string;
    value: string;
    turn: CornerTurn;
    sketchPos: { x: number; z: number };
  } | null>(null);
  // Length and angle typed while a line is drawn (#194): a digit opens the two fields at the
  // line, "<" or Tab moves between them, Enter sets the next point there.
  const [typedLine, setTypedLine] = useState<{
    length: string;
    angle: string;
    field: "length" | "angle";
    sketchPos: { x: number; z: number };
  } | null>(null);
  const typedLineLengthRef = useRef<HTMLInputElement>(null);
  const typedLineAngleRef = useRef<HTMLInputElement>(null);
  const hoverRef = useRef(hover);
  const width = workspace.width / zoom;
  const depth = workspace.depth / zoom;
  const screenUnit = useMemo(() => {
    const fittedScale = Math.min(
      svgSize.width > 0 ? svgSize.width / width : 0,
      svgSize.height > 0 ? svgSize.height / depth : 0,
    );
    return fittedScale > 0 ? 1 / fittedScale : Math.max(width, depth) / 720;
  }, [depth, svgSize.height, svgSize.width, width]);
  // "Keep proportions" (#653): the frame's handles and typed sizes stretch both ways alike, as Shift does on a corner.
  const [keepProportions, setKeepProportions] = useState(false);
  const [coarsePointer, setCoarsePointer] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(pointer: coarse)");
    const sync = () => setCoarsePointer(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);
  const keepProportionsRef = useRef(false);
  keepProportionsRef.current = keepProportions;
  useEffect(() => {
    try {
      if (window.localStorage.getItem(SKETCH_KEEP_PROPORTIONS_STORAGE_KEY) === "true") setKeepProportions(true);
    } catch {
      // Without storage the switch simply starts off.
    }
  }, []);
  const toggleKeepProportions = () => {
    const next = !keepProportionsRef.current;
    keepProportionsRef.current = next;
    setKeepProportions(next);
    try {
      window.localStorage.setItem(SKETCH_KEEP_PROPORTIONS_STORAGE_KEY, String(next));
    } catch {
      // The switch still holds for this session.
    }
  };
  // The arrow keys' run, drawn here until it goes to the editor (#1930). The ref is what the key
  // handler reads, so presses between two drawings add up.
  const [keyNudge, setKeyNudgeState] = useState<SketchKeyNudge | null>(null);
  const keyNudgeRef = useRef<SketchKeyNudge | null>(null);
  const setKeyNudge = (next: SketchKeyNudge | null) => {
    keyNudgeRef.current = next;
    setKeyNudgeState(next);
  };
  const previewProfile = useMemo(() => {
    if (keyNudge?.kind === "points") {
      return withMovedSketchParts(profile, translateSketchPoints(keyNudge.startPoints, keyNudge.dx, keyNudge.dz), translateSketchImages(keyNudge.startImages, keyNudge.dx, keyNudge.dz));
    }
    if (keyNudge?.kind === "handle") {
      return {
        ...profile,
        points: profile.points.map((point) => {
          if (point.id !== keyNudge.pointId) return point;
          const next = { ...point, handleIn: point.handleIn ? { ...point.handleIn } : undefined, handleOut: point.handleOut ? { ...point.handleOut } : undefined };
          if (keyNudge.handle === "in") next.handleIn = { ...keyNudge.at };
          else next.handleOut = { ...keyNudge.at };
          if (point.mode === "smooth") {
            const opposite = { x: point.x * 2 - keyNudge.at.x, z: point.z * 2 - keyNudge.at.z };
            if (keyNudge.handle === "in") next.handleOut = opposite;
            else next.handleIn = opposite;
          }
          return next;
        }),
      };
    }
    if (pointerAction?.kind === "move-selection" && pointerAction.copy) {
      return copyPreview(profile, pointerAction);
    }
    if (pointerAction?.kind === "move-selection") {
      const dx = pointerAction.current.x - pointerAction.origin.x;
      const dz = pointerAction.current.z - pointerAction.origin.z;
      return withMovedSketchParts(profile, translateSketchPoints(pointerAction.startPoints, dx, dz), translateSketchImages(pointerAction.startImages, dx, dz));
    }
    if (pointerAction?.kind === "resize-selection") {
      if (!pointerAction.dragging || (pointerAction.current.x === pointerAction.origin.x && pointerAction.current.z === pointerAction.origin.z)) return profile;
      const resized = resizeSketchPoints(pointerAction.startPoints, pointerAction.bounds, pointerAction.handle, resizeTarget(pointerAction), pointerAction.proportional || keepProportions, Boolean(pointerAction.fromCenter));
      const resizedById = new Map(resized.map((point) => [point.id, point]));
      return { ...profile, points: profile.points.map((point) => resizedById.get(point.id) ?? point) };
    }
    if (pointerAction?.kind === "rotate-selection") {
      const turned = rotateSketchPointsAbout(pointerAction.startPoints, pointerAction.pivot, turnDegrees(pointerAction));
      const turnedById = new Map(turned.map((point) => [point.id, point]));
      return { ...profile, points: profile.points.map((point) => turnedById.get(point.id) ?? point) };
    }
    if (pointerAction?.kind === "move-point") {
      const source = profile.points.find((point) => point.id === pointerAction.pointId);
      if (!source) return profile;
      const deltaX = pointerAction.current.x - source.x;
      const deltaZ = pointerAction.current.z - source.z;
      return {
        ...profile,
        points: profile.points.map((point) => point.id === source.id ? {
          ...point,
          ...pointerAction.current,
          handleIn: point.handleIn ? { x: point.handleIn.x + deltaX, z: point.handleIn.z + deltaZ } : undefined,
          handleOut: point.handleOut ? { x: point.handleOut.x + deltaX, z: point.handleOut.z + deltaZ } : undefined,
        } : point),
      };
    }
    if (pointerAction?.kind === "move-handle") {
      return {
        ...profile,
        points: profile.points.map((point) => {
          if (point.id !== pointerAction.pointId) return point;
          const next = { ...point, handleIn: point.handleIn ? { ...point.handleIn } : undefined, handleOut: point.handleOut ? { ...point.handleOut } : undefined };
          if (pointerAction.handle === "in") next.handleIn = { ...pointerAction.current };
          else next.handleOut = { ...pointerAction.current };
          if (point.mode === "smooth" && !pointerAction.split) {
            const opposite = { x: point.x * 2 - pointerAction.current.x, z: point.z * 2 - pointerAction.current.z };
            if (pointerAction.handle === "in") next.handleOut = opposite;
            else next.handleIn = opposite;
          }
          return next;
        }),
      };
    }
    if (pointerAction?.kind === "bend-segment") {
      if (!pointerAction.dragging) return profile;
      return bendSketchSegment(profile, pointerAction.segmentId, pointerAction.current, pointerAction.amount) ?? profile;
    }
    return profile;
  }, [keyNudge, pointerAction, profile]);
  // A drag that would move a locked outline (#653) shows nothing moving: the editor refuses it on release.
  const displayProfile = useMemo(() => previewProfile !== profile && changesLockedOutline(profile, previewProfile) ? profile : previewProfile, [previewProfile, profile]);
  // What a dragged point snaps to on the sketch, worked out as the drag starts, not at every move (Antigravity, round 22).
  const movingPointId = pointerAction?.kind === "move-point" ? pointerAction.pointId : null;
  const movingSnap = useMemo(() => movingPointId ? movingPointSnap(profile, movingPointId) : null, [movingPointId, profile]);
  const displayImages = useMemo(() => {
    const images = profile.images ?? [];
    if (keyNudge?.kind === "image") {
      return images.map((image) => image.id === keyNudge.imageId ? { ...image, x: keyNudge.at.x, z: keyNudge.at.z } : image);
    }
    // Taken from the drawn sketch, where a locked outline in the selection holds the picture too.
    if ((pointerAction?.kind === "move-selection" && (pointerAction.copy ? pointerAction.copy.images.length : pointerAction.startImages?.length))
      || (keyNudge?.kind === "points" && keyNudge.startImages.length)) {
      return displayProfile.images ?? images;
    }
    if (pointerAction?.kind === "move-image") {
      const deltaX = pointerAction.current.x - pointerAction.origin.x;
      const deltaZ = pointerAction.current.z - pointerAction.origin.z;
      return images.map((image) => image.id === pointerAction.imageId ? { ...image, x: pointerAction.start.x + deltaX, z: pointerAction.start.z + deltaZ } : image);
    }
    if (pointerAction?.kind === "resize-image") {
      if (!pointerAction.dragging || (pointerAction.current.x === pointerAction.origin.x && pointerAction.current.z === pointerAction.origin.z)) return images;
      return images.map((image) => image.id === pointerAction.imageId ? { ...image, ...resizeImage(pointerAction.start, pointerAction.handle, resizeTarget(pointerAction)) } : image);
    }
    if (pointerAction?.kind === "rotate-image") {
      if (!pointerAction.dragging && !pointerAction.wheelDegrees) return images;
      return images.map((image) => image.id === pointerAction.imageId ? { ...image, ...turnedImage(pointerAction) } : image);
    }
    if (pointerAction?.kind === "crop-image") {
      if (!pointerAction.dragging || (pointerAction.current.x === pointerAction.origin.x && pointerAction.current.z === pointerAction.origin.z)) return images;
      return images.map((image) => image.id === pointerAction.imageId ? { ...image, ...cropImage(pointerAction.start, pointerAction.handle, resizeTarget(pointerAction)) } : image);
    }
    return images;
  }, [displayProfile.images, keyNudge, pointerAction, profile.images]);
  const pointById = useMemo(() => new Map(displayProfile.points.map((point) => [point.id, point])), [displayProfile.points]);
  const paths = useMemo(() => orderedCadSketchPaths(displayProfile), [displayProfile]);
  // Which outlines are bodies and which their holes changes with the lines only, not with the pointer.
  const fillRegions = useMemo(() => closedPathRegions(paths), [paths]);
  const closedEdges = useMemo(() => pathEdges(paths.filter((path) => path.closed)), [paths]);
  const allEdges = useMemo(() => pathEdges(paths), [paths]);
  const profileCentroid = useMemo(() => {
    const count = Math.max(1, displayProfile.points.length);
    return {
      x: displayProfile.points.reduce((sum, point) => sum + point.x, 0) / count,
      z: displayProfile.points.reduce((sum, point) => sum + point.z, 0) / count,
    };
  }, [displayProfile.points]);
  const activePoint = activePointId ? pointById.get(activePointId) ?? null : null;
  const selectedPoint = selected?.kind === "point"
    ? pointById.get(selected.id) ?? null
    : selected?.kind === "multiple" && selected.pointIds.length === 1 && selected.segmentIds.length === 0
      ? pointById.get(selected.pointIds[0]) ?? null
      : null;
  // A single side that is selected: it can be curved, and a curved one shows its two handles.
  const selectedSegment = selected?.kind === "segment" ? displayProfile.segments.find((segment) => segment.id === selected.id) ?? null : null;
  const selectedSegmentCurved = selectedSegment ? isSegmentCurved(displayProfile, selectedSegment) : false;
  const selectedImage = selected?.kind === "image" ? displayImages.find((image) => image.id === selected.id) ?? null : null;
  const selectedImageId = selectedImage?.id ?? null;
  // Trace (Nachzeichnen) belongs to the selected image too: its settings and the outlines it would give.
  const [traceImageId, setTraceImageId] = useState<string | null>(null);
  const tracing = traceImageId !== null && traceImageId === selectedImageId && tool === "select";
  const traceImage = tracing ? profile.images?.find((image) => image.id === traceImageId) ?? null : null;
  const imageTrace = useSketchImageTrace(traceImage, tracing);
  useEffect(() => {
    setCropMode(false);
    setCalibration(null);
    setTraceImageId(null);
  }, [selectedImageId]);
  // Calibration marks are kept in plate coordinates: drop them whenever the picture moves, resizes, turns or crops.
  const calibratedPose = selectedImage
    ? [selectedImage.x, selectedImage.z, selectedImage.width, selectedImage.depth, selectedImage.rotation ?? 0, JSON.stringify(selectedImage.crop ?? null)].join()
    : "";
  useEffect(() => {
    setCalibration((current) => (current?.points.length ? { ...current, points: [] } : current));
  }, [calibratedPose]);
  const traceDraftLength = tracing ? imageTrace.anchors.length : 0;
  const traceRef = useRef(imageTrace);
  traceRef.current = imageTrace;
  /** The last press that set a spot of the traced line, for the double click that closes it. */
  const tracePressRef = useRef<Press | null>(null);
  useEffect(() => {
    if (!cropMode && !calibration && !tracing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      // The interactive help takes the keys while it is open (Antigravity, round 28).
      if (document.body.classList.contains("help-mode")) return;
      if (editorEditKeysHeld()) return;
      // A field being typed in takes its own Enter and Escape (round 35, 29.1): Enter takes the number typed, it does not
      // close the lasso half drawn. Escape stays with the field too, and the editor is kept from putting the tool down.
      if (typingInField(event.target)) {
        if (event.key === "Escape") markEscapeHandled(event);
        return;
      }
      // Cut away and the magnetic lasso: Enter closes the line laid, Escape throws it away before it leaves Trace.
      if (event.key === "Enter" && traceDraftLength >= 3) {
        event.preventDefault();
        event.stopPropagation();
        traceRef.current.closeDraft();
        return;
      }
      if (event.key !== "Escape") return;
      // Ahead of the editor, which would otherwise also put the tool down (#664).
      markEscapeHandled(event);
      if (traceDraftLength) {
        traceRef.current.discardDraft();
        return;
      }
      setCalibration(null);
      setCropMode(false);
      setTraceImageId(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [calibration, cropMode, tracing, traceDraftLength]);
  const selectedGeometryPoints = selected?.kind === "multiple"
    ? selected.pointIds.map((id) => pointById.get(id)).filter((point): point is SketchPoint => Boolean(point))
    : [];
  const selectedGeometryBounds = boundsForSketchPoints(selectedGeometryPoints, displayProfile.segments);
  // A selection with a locked outline in it (#653) keeps its handles, grey and inert, as a locked body in 3D.
  const selectionLock = selected?.kind === "multiple" ? sketchLockState(profile, selected.pointIds) : "none";
  // Two outlines or more selected: they can be lined up on each other (#836).
  const canAlignOutlines = selected?.kind === "multiple" && canAlignSketchSelection(profile, selected.pointIds);
  const alignOutlines = (mode: SketchAlignMode) => {
    if (selected?.kind !== "multiple") return;
    const moved = alignSketchSelection(profile, selected.pointIds, mode);
    if (moved) onTransformPoints(moved, t("sketch.aligned"));
  };
  const selectionLocked = selectionLock !== "none";
  // A typed X or Y moves the selection so its middle lies there, in mm from the sketch's origin (#1064); Y counts up the
  // screen, as the Y of the 3D editor counts towards the back.
  const moveSelectionBy = (dx: number, dz: number) => {
    if (selected?.kind !== "multiple" || selectionLocked) return;
    const moving = new Set(sketchSelectionMovePointIds(profile, selected));
    const startPoints = profile.points.filter((point) => moving.has(point.id));
    if (!startPoints.length) return;
    const startImages = sketchSelectionMoveImages(profile, selected);
    const farthest = sketchFarthestReach(workspace);
    const allowed = clampNudge([...startPoints, ...startImages], dx, dz, farthest.halfWidth, farthest.halfDepth);
    if (Math.abs(allowed.dx) < 1e-9 && Math.abs(allowed.dz) < 1e-9) return;
    onTransformPoints(translateSketchPoints(startPoints, allowed.dx, allowed.dz), t("sketch.shapeMoved"), undefined, translateSketchImages(startImages, allowed.dx, allowed.dz));
  };
  // Asked once for every point and line drawn: with thousands of them selected a list would be gone through each time
  // (Antigravity, round 22).
  const selectedPointSet = useMemo(() => selected?.kind === "multiple" ? new Set(selected.pointIds) : null, [selected]);
  const selectedSegmentSet = useMemo(() => selected?.kind === "multiple" ? new Set(selected.segmentIds) : null, [selected]);
  const isPointSelected = (id: string) => selected?.kind === "point" ? selected.id === id : selectedPointSet ? selectedPointSet.has(id) : false;
  const isSegmentSelected = (id: string) => selected?.kind === "segment" ? selected.id === id : selectedSegmentSet ? selectedSegmentSet.has(id) : false;
  const entityEvents = useRef<SketchEntityEvents>(null!);
  const [localCornerDialog, setLocalCornerDialog] = useState<"fillet" | "chamfer" | null>(null);
  const activeCornerDialog = propCornerDialog !== undefined ? propCornerDialog : localCornerDialog;
  const setCornerDialog = useCallback((dialog: "fillet" | "chamfer" | null) => {
    setLocalCornerDialog(dialog);
    onCornerDialogChange?.(dialog);
  }, [onCornerDialogChange]);
  // What was typed into the corner field; null while it is untouched. Untouched it shows the remembered size in the
  // current unit and applies those millimetres as they are, not as the rounded text reads (#2505).
  const [cornerDraft, setCornerDraft] = useState<string | null>(null);
  // Mirror (#512): the bar with the choice of axis, and the step where a line is picked as the axis.
  const [mirrorOpen, setMirrorOpen] = useState(false);
  const [mirrorPicking, setMirrorPicking] = useState(false);
  useEffect(() => {
    if (selected) return;
    setMirrorOpen(false);
    setMirrorPicking(false);
  }, [selected]);
  useEffect(() => {
    if (!mirrorOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      // The interactive help takes the keys while it is open (Antigravity, round 28).
      if (document.body.classList.contains("help-mode")) return;
      if (event.key !== "Escape" || editorKeysHeld()) return;
      markEscapeHandled(event);
      if (mirrorPicking) setMirrorPicking(false);
      else setMirrorOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [mirrorOpen, mirrorPicking]);
  const closeMirror = () => {
    setMirrorOpen(false);
    setMirrorPicking(false);
  };
  // Parallel and square (Discussion #1881): after the button, the next click on a straight line picks the reference.
  const [relatePicking, setRelatePicking] = useState<SketchLineRelation | null>(null);
  const relateSegmentId = selected?.kind === "segment" ? selected.id : null;
  useEffect(() => {
    setRelatePicking(null);
  }, [relateSegmentId]);
  useEffect(() => {
    if (!relatePicking) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      // The interactive help takes the keys while it is open (Antigravity, round 28).
      if (document.body.classList.contains("help-mode")) return;
      if (event.key !== "Escape" || editorKeysHeld()) return;
      markEscapeHandled(event);
      setRelatePicking(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [relatePicking]);
  const mirrorButton = onMirror ? (
    <>
      <span className="sketch-point-divider" />
      <button type="button" data-tool-card="sketch-mirror" title={t("sketch.mirrorHint")} onClick={() => setMirrorOpen(true)}><CaretsToAxisDashedVertical /><span>{t("sketch.mirror")}</span></button>
    </>
  ) : null;

  useEffect(() => {
    setCornerDialog(null);
  }, [selectedPoint?.id, setCornerDialog]);
  useEffect(() => {
    if (!activeCornerDialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      // The interactive help takes the keys while it is open (Antigravity, round 28).
      if (document.body.classList.contains("help-mode")) return;
      if (event.key !== "Escape" || editorKeysHeld()) return;
      // A field elsewhere being typed in takes its own Escape, as with Trace open (audit gp34-71).
      if (typingInField(event.target) && !(event.target as Element).closest(".sketch-corner-dialog")) {
        markEscapeHandled(event);
        return;
      }
      event.preventDefault();
      markEscapeHandled(event);
      setCornerDialog(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [activeCornerDialog, setCornerDialog]);
  // Fresh each time the dialog opens or changes tool, whether from the bar at the point or from the toolbar - and when
  // the units change: a typed "4" meant 4 mm, and Enter after switching to inches applied 101.6 mm (Antigravity round 33).
  useLayoutEffect(() => {
    setCornerDraft(null);
  }, [activeCornerDialog, workspace.units, workspace.scale, workspace.inchFormat]);

  // One corner, or several selected ones that get the same radius or distance at once (#269).
  const selectedCornerIds = sketchSelectedPointIds(selected);
  // Points and lines selected together (a frame, a click inside a shape): one bar for both kinds of tool (#283).
  // What the selection allows, worked out once per sketch and selection and not on every hover, pan or drag frame,
  // with the points and lines looked up by id: a frame round a traced outline of 3,000 points took 352 ms a render
  // that way, 1.9 ms now (Antigravity, round 32, measured in Node).
  const hasCurveThroughPoints = Boolean(onCurveThroughPoints);
  const hasSetPointsMode = Boolean(onSetPointsMode);
  const { selectedLines, canCurveLines, canStraightenLines, manyCorners, canCurveThroughPoints, multiSplitPointIds, canSplitPoints } = useMemo(
    () => sketchSelectionAbilities(displayProfile, selected, hasCurveThroughPoints, hasSetPointsMode),
    [displayProfile, selected, hasCurveThroughPoints, hasSetPointsMode],
  );
  const manyLines = selected?.kind === "multiple" && selectedLines.length > 0 && Boolean(onCurveSegments && onStraightenSegments);
  const manyConstruction = selected?.kind === "multiple" && selectedLines.length > 0 && Boolean(onSetSegmentConstruction);
  const constructionToggle = sketchConstructionToggle(selectedLines);
  const handleApplyCorner = () => {
    if (selectedCornerIds.length === 0 || !activeCornerDialog) return;
    const val = cornerDraft === null ? readSketchCornerSize(activeCornerDialog) : parseLengthMm(cornerDraft);
    if (!Number.isFinite(val) || val <= 0) return;
    if (activeCornerDialog === "fillet") {
      onApplyFillet?.(selectedCornerIds, val);
    } else if (activeCornerDialog === "chamfer") {
      onApplyChamfer?.(selectedCornerIds, val);
    }
    setCornerDialog(null);
  };

  const cornerDialogContent = (
    <div className="sketch-corner-dialog">
      <span className="sketch-corner-label">
        {activeCornerDialog === "fillet" ? t("sketch.filletRadius") : t("sketch.chamferDistance")}
      </span>
      {/* Text, not a number input: such a field reads the decimal mark by the browser's
          language, and a German one refused "2.5" (#210). Comma, point and sums all work. */}
      <input
        type="text"
        inputMode="text"
        data-wheel-step="length"
        className="sketch-corner-input"
        value={cornerDraft ?? (activeCornerDialog ? formatLengthMm(readSketchCornerSize(activeCornerDialog), 2, workspace) : "")}
        onChange={(e) => setCornerDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "Enter") handleApplyCorner();
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            markEscapeHandled(e.nativeEvent);
            setCornerDialog(null);
          }
        }}
        autoFocus
      />
      <span className="sketch-corner-unit">{unitLabel}</span>
      <button
        type="button"
        className="sketch-corner-submit"
        title={t("sketch.apply")}
        aria-label={t("sketch.apply")}
        onClick={handleApplyCorner}
      >
        <Check />
      </button>
      <button
        type="button"
        className="sketch-corner-cancel"
        title={t("common.cancel")}
        aria-label={t("common.cancel")}
        onClick={() => setCornerDialog(null)}
      >
        <X />
      </button>
      <GuideHelpLink section="sketchCorners" className="sketch-corner-help" iconSize={17} />
    </div>
  );

  // Ein Enter, dem das Verschwinden des Felds noch ein blur hinterherschickt,
  // darf die Laenge nicht zweimal setzen - und Escape gar nicht.
  const dimensionEditDoneRef = useRef(false);
  const dimensionEditedRef = useRef(false);
  const startDimensionEdit = useCallback((segmentId: string, value: string, sketchPos: { x: number; z: number }) => {
    dimensionEditDoneRef.current = false;
    dimensionEditedRef.current = false;
    setEditingDimension({ segmentId, value, sketchPos });
  }, []);

  const cancelDimensionEdit = useCallback(() => {
    dimensionEditDoneRef.current = true;
    dimensionEditedRef.current = false;
    setEditingDimension(null);
  }, []);

  /**
   * Die Laenge steht in der Skizze immer in Millimetern, also wird sie auch so
   * gelesen - bei Zoll machte "40" sonst 40 Zoll daraus. Es bleibt der
   * Anfangspunkt stehen, oder - ist ein Endpunkt markiert - der andere Punkt,
   * so dass der markierte wandert. Mit Alt waechst die Linie zu beiden Seiten.
   */
  const commitDimensionEdit = useCallback((symmetric = false) => {
    if (!editingDimension || dimensionEditDoneRef.current) return;
    dimensionEditDoneRef.current = true;
    const edited = dimensionEditedRef.current;
    dimensionEditedRef.current = false;
    if (!edited) {
      setEditingDimension(null);
      return;
    }
    const length = parseLengthMm(editingDimension.value);
    const segment = profile.segments.find((entry) => entry.id === editingDimension.segmentId);
    if (segment && Number.isFinite(length) && length > 0.001) {
      // A locked end (#629) stays, whatever end the selection asks to keep.
      const anchor = lockedLengthAnchor(segment, profile.points, symmetric
        ? SEGMENT_DIMENSION_CENTER
        : selectedPoint?.id === segment.endId ? segment.startId
        : selectedPoint?.id === segment.startId ? segment.endId
        : segment.startId);
      const updatedPoints = applySegmentDimension(segment, profile.points, length, anchor);
      if (updatedPoints !== profile.points) onTransformPoints(updatedPoints, t("sketch.dimensionUpdated"));
    }
    setEditingDimension(null);
  }, [editingDimension, profile.segments, profile.points, selectedPoint, onTransformPoints]);

  // A typed width or height stretches the selection along that axis only, from its left or top edge.
  const commitBoxSizeEdit = useCallback(() => {
    if (!editingBoxSize || boxSizeEditDoneRef.current) return;
    boxSizeEditDoneRef.current = true;
    const edited = boxSizeEditedRef.current;
    boxSizeEditedRef.current = false;
    if (!edited) {
      setEditingBoxSize(null);
      return;
    }
    if (selected?.kind === "multiple") {
      const profilePointById = new Map(profile.points.map((entry) => [entry.id, entry]));
      const startPoints = selected.pointIds.map((id) => profilePointById.get(id)).filter((entry): entry is SketchPoint => Boolean(entry));
      const bounds = boundsForSketchPoints(startPoints, profile.segments);
      if (bounds) {
        const current = editingBoxSize.axis === "x" ? bounds.width : bounds.depth;
        const size = resolveLengthMm(editingBoxSize.value, current);
        if (Number.isFinite(size) && size > 0) {
          onTransformPoints(resizeSketchPointsToSize(startPoints, bounds, editingBoxSize.axis, size, keepProportionsRef.current), t("sketch.shapeResized"));
        }
      }
    }
    setEditingBoxSize(null);
  }, [editingBoxSize, onTransformPoints, profile.points, profile.segments, selected]);

  const angleEditDoneRef = useRef(false);
  const angleEditedRef = useRef(false);
  const startAngleEdit = useCallback((pointId: string, value: string, sketchPos: { x: number; z: number }) => {
    angleEditDoneRef.current = false;
    angleEditedRef.current = false;
    // The line that turns is the one whose far end is free (#629), and it is shown while typing.
    const corner = sketchCornerAt(profile, pointId);
    setEditingAngle({ pointId, value, turn: corner ? lockedCornerTurn(corner, "after") : "after", sketchPos });
  }, [profile]);
  const cancelAngleEdit = useCallback(() => {
    angleEditDoneRef.current = true;
    angleEditedRef.current = false;
    setEditingAngle(null);
  }, []);
  // The typed angle turns one of the corner's two lines about the corner; the other stays.
  const commitAngleEdit = useCallback((turnOverride?: CornerTurn) => {
    if (!editingAngle || angleEditDoneRef.current) return;
    angleEditDoneRef.current = true;
    const edited = angleEditedRef.current;
    angleEditedRef.current = false;
    if (!edited) {
      setEditingAngle(null);
      return;
    }
    const degrees = parseMeasurementInput(editingAngle.value);
    const corner = sketchCornerAt(profile, editingAngle.pointId);
    if (corner && Number.isFinite(degrees)) {
      const updatedPoints = applyCornerAngle(profile.points, corner, degrees, lockedCornerTurn(corner, turnOverride ?? editingAngle.turn));
      if (updatedPoints !== profile.points) onTransformPoints(updatedPoints, t("sketch.angleUpdated"));
    }
    setEditingAngle(null);
  }, [editingAngle, profile, onTransformPoints]);

  const getOverlayPos = useCallback((sketchPos: { x: number; z: number }) => {
    const svg = svgRef.current;
    const wrap = wrapRef.current;
    if (!svg || !wrap) return null;
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const pt = svg.createSVGPoint();
    pt.x = sketchPos.x;
    pt.y = sketchPos.z;
    const screenPt = pt.matrixTransform(matrix);
    const wrapRect = wrap.getBoundingClientRect();
    return {
      x: screenPt.x - wrapRect.left,
      y: screenPt.y - wrapRect.top,
    };
  }, []);

  useEffect(() => {
    setEditingDimension(null);
    setEditingAngle(null);
    setEditingBoxSize(null);
  }, [selected, tool]);
  useEffect(() => {
    setTypedLine(null);
  }, [activePointId, tool]);
  useEffect(() => {
    hoverRef.current = hover;
  }, [hover]);
  useEffect(() => {
    if (!typedLine) return;
    (typedLine.field === "angle" ? typedLineAngleRef : typedLineLengthRef).current?.focus();
  }, [typedLine?.field, typedLine !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const gridLayout = workplaneGridLayout(workspace);
  const gridStep = gridLayout.step;
  // Counted from the origin, like the plate's own grid: a stronger line every
  // fifth millimetre step, or on every whole inch.
  const gridLineClass = (value: number) => (Math.abs(value) < 0.0001 ? "axis" : Math.round(value / gridStep) % gridLayout.majorInterval === 0 ? "major" : "minor");
  // An imported mesh's outline from above needs the kernel: drawn again when it has loaded.
  const [kernelRevision, setKernelRevision] = useState(() => manifoldRevision());
  useEffect(() => onManifoldReady(() => setKernelRevision(manifoldRevision())), []);
  // Worked out when a body is first drawn, not for all of them on opening the sketch: hidden bodies and the ones shown by their
  // section are never drawn from it, and a large hidden mesh held the sketch up (Antigravity, round 34).
  const referenceFootprints = useMemo(() => {
    const found = new Map<string, SketchReferenceFootprint | null>();
    const byId = new Map(referenceShapes.map((shape) => [shape.id, shape]));
    return {
      get(id: string) {
        if (found.has(id)) return found.get(id) ?? null;
        const shape = byId.get(id);
        const footprint = shape ? importedMeshFootprint(shape) ?? shapeMeshFootprint(shape) : null;
        found.set(id, footprint);
        return footprint;
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kernelRevision only asks for the outlines again
  }, [referenceShapes, kernelRevision]);
  const referenceExtents = useMemo(
    () => sketchReferenceExtents(referenceShapes, {
      partsHidden,
      slices: referenceSlices,
      pictures: referencePictures,
      footprintOf: (shape) => referenceFootprints.get(shape.id),
      isRound: isRoundReference,
    }),
    [partsHidden, referenceFootprints, referencePictures, referenceShapes, referenceSlices],
  );
  // The plate grows with the sketch and visible reference bodies, in whole major grid steps (#1177, #3223): a
  // profile moved off the workplane or a large body behind the sketch stays on the grid, and the pointer reaches
  // a workplane further still.
  const board = useMemo(
    () => sketchBoardSize(workspace, profile, gridStep * gridLayout.majorInterval, referenceExtents),
    [gridLayout.majorInterval, gridStep, profile, referenceExtents, workspace],
  );
  const reach = sketchPointerReach(workspace, board);
  // Typed coordinates (#1250): a clicked handle shows where it lies from its own point, a single selected point where it
  // lies from the sketch's origin. Y counts up the screen, as in the fields of a selection (#1064).
  const handleFieldPoint = selectedHandle ? pointById.get(selectedHandle.pointId) ?? null : null;
  const handleFieldOffset = handleFieldPoint && selectedHandle ? handleOffset(displayProfile, handleFieldPoint, selectedHandle.handle) : undefined;
  const setHandleOffset = (dx: number, dz: number) => {
    if (!handleFieldPoint || !selectedHandle || handleFieldPoint.locked) return;
    if (handleFieldOffset && Math.abs(dx - handleFieldOffset.x) < 1e-9 && Math.abs(dz - handleFieldOffset.z) < 1e-9) return;
    onMoveHandle(selectedHandle.pointId, selectedHandle.handle, handleAtOffset(handleFieldPoint, { x: dx, z: dz }, reach));
  };
  const movePointTo = (point: SketchPoint, x: number, z: number) => {
    if (point.locked) return;
    const moved = { x: clamp(x, -reach.halfWidth, reach.halfWidth), z: clamp(z, -reach.halfDepth, reach.halfDepth) };
    if (Math.abs(moved.x - point.x) < 1e-9 && Math.abs(moved.z - point.z) < 1e-9) return;
    // A picture selected with the point goes along, as with the arrow keys.
    if (selected?.kind === "multiple" && sketchSelectionMoveImages(profile, selected).length) moveSelectionBy(moved.x - point.x, moved.z - point.z);
    else onMovePoint(point.id, moved);
  };
  const coordinateFields = (point: SketchPoint | null) => {
    if (handleFieldPoint && handleFieldOffset && selectedHandle) {
      const { x: dx, z: dz } = handleFieldOffset;
      const handleKey = `${handleFieldPoint.id}:${selectedHandle.handle}`;
      return (
        <>
          <span className="sketch-point-divider" />
          <SketchImagePositionField
            key={`handle-x:${handleKey}`}
            className="sketch-selection-position sketch-handle-position"
            label={t("sketch.handleX")}
            title={t("sketch.handlePositionHint")}
            value={dx}
            accuracy={workspace.accuracy}
            disabled={Boolean(handleFieldPoint.locked)}
            onChange={(x) => setHandleOffset(x, dz)}
          />
          <SketchImagePositionField
            key={`handle-y:${handleKey}`}
            className="sketch-selection-position sketch-handle-position"
            label={t("sketch.handleY")}
            title={t("sketch.handlePositionHint")}
            value={displayY(dz)}
            accuracy={workspace.accuracy}
            disabled={Boolean(handleFieldPoint.locked)}
            onChange={(y) => setHandleOffset(dx, insideZ(y))}
          />
        </>
      );
    }
    if (!point) return null;
    return (
      <>
        <span className="sketch-point-divider" />
        <SketchImagePositionField
          key={`point-x:${point.id}`}
          className="sketch-selection-position sketch-point-position"
          label={t("sketch.selectionX")}
          title={t("sketch.pointPositionHint")}
          value={point.x}
          accuracy={workspace.accuracy}
          disabled={Boolean(point.locked)}
          onChange={(x) => movePointTo(point, x, point.z)}
        />
        <SketchImagePositionField
          key={`point-y:${point.id}`}
          className="sketch-selection-position sketch-point-position"
          label={t("sketch.selectionY")}
          title={t("sketch.pointPositionHint")}
          value={displayY(point.z)}
          accuracy={workspace.accuracy}
          disabled={Boolean(point.locked)}
          onChange={(y) => movePointTo(point, point.x, insideZ(y))}
        />
      </>
    );
  };
  const minZoom = sketchMinZoom(workspace, board, SKETCH_MIN_ZOOM);
  const displayGridStep = sketchGridDisplayStep(gridStep, gridLayout.majorInterval, screenUnit, view.zoom, SKETCH_MIN_ZOOM);
  const verticalLines = useMemo(() => {
    const lines: number[] = [];
    const start = Math.ceil((-board.width / 2) / displayGridStep) * displayGridStep;
    for (let x = start; x <= board.width / 2 + 0.0001; x += displayGridStep) lines.push(Number(x.toFixed(6)));
    return lines;
  }, [displayGridStep, board.width]);
  const horizontalLines = useMemo(() => {
    const lines: number[] = [];
    const start = Math.ceil((-board.depth / 2) / displayGridStep) * displayGridStep;
    for (let z = start; z <= board.depth / 2 + 0.0001; z += displayGridStep) lines.push(Number(z.toFixed(6)));
    return lines;
  }, [displayGridStep, board.depth]);
  // Kept between renders: a plate grown by a large body has thousands of lines, and every move of the pointer renders the sketch (#3223).
  const gridLines = useMemo(() => (
    <g className="sketch-grid" pointerEvents="none">
      {verticalLines.map((x) => <line className={gridLineClass(x)} style={sketchZeroLineStyle(x, "y", workspace.showAxes)} key={`x-${x}`} x1={x} y1={-board.depth / 2} x2={x} y2={board.depth / 2} />)}
      {horizontalLines.map((z) => <line className={gridLineClass(z)} style={sketchZeroLineStyle(z, "x", workspace.showAxes)} key={`z-${z}`} x1={-board.width / 2} y1={z} x2={board.width / 2} y2={z} />)}
    </g>
  ), [board.depth, board.width, gridLayout.majorInterval, gridStep, horizontalLines, verticalLines, workspace.showAxes]); // eslint-disable-line react-hooks/exhaustive-deps -- gridLineClass follows gridStep and majorInterval

  /** `toSketch`, the screen-to-sketch matrix, can be given when many points of one move are taken at once (a pen's coalesced events). */
  const unsnappedPointFromEvent = (event: { clientX: number; clientY: number }, toSketch?: DOMMatrix | null) => {
    const svg = svgRef.current;
    const matrix = toSketch ?? svg?.getScreenCTM()?.inverse();
    if (!svg || !matrix) return null;
    const screenPoint = svg.createSVGPoint();
    screenPoint.x = event.clientX;
    screenPoint.y = event.clientY;
    const local = screenPoint.matrixTransform(matrix);
    return { x: local.x, z: local.y };
  };

  // Shift while drawing turns the new line to the nearest 15°, horizontal and vertical among
  // them (#194), and still snaps to the crossing with another sketch point's x or z unless Alt is held (#2526).
  const constrainDrawing = (
    origin: { x: number; z: number },
    event: { clientX: number; clientY: number; altKey?: boolean },
    fallbackPoint: { x: number; z: number },
  ) => {
    const raw = unsnappedPointFromEvent(event) ?? fallbackPoint;
    const alignReach = event.altKey ? 0 : ALIGN_SNAP_PX * screenUnit;
    return constrainToAngleWithAlignment(origin, raw, displayProfile.points, alignReach, 15, snapStep(snap), reach);
  };

  // Shift while dragging a single point keeps it on one axis and snaps along the free axis to another
  // sketch point's x or z unless Alt is held (#2526).
  const constrainPointDrag = (
    origin: { x: number; z: number },
    event: { clientX: number; clientY: number; altKey?: boolean },
    point: { x: number; z: number },
    ownPointId: string,
  ) => {
    const raw = unsnappedPointFromEvent(event) ?? point;
    const alignReach = event.altKey ? 0 : ALIGN_SNAP_PX * screenUnit;
    const targets = alignReach > 0 ? displayProfile.points.filter((entry) => entry.id !== ownPointId) : [];
    return alignPointOnAxis(origin, point, raw, targets, alignReach, reach);
  };

  // X or Y tapped while drawing or dragging holds the move to that axis, as in Blender, until the point is
  // placed or the drag lets go; it wins over Shift.
  const drawTowards = (
    origin: { x: number; z: number },
    event: { clientX: number; clientY: number; altKey?: boolean },
    point: { x: number; z: number },
    shiftKey: boolean,
    lock = axisLock,
  ) => (lock ? lockSketchPoint(origin, point, lock) : shiftKey ? constrainDrawing(origin, event, point) : point);
  /** `pointId` is the single point being dragged, which Shift lines up with the others. */
  const dragTowards = (
    origin: { x: number; z: number },
    event: { clientX: number; clientY: number; altKey?: boolean },
    point: { x: number; z: number },
    shiftKey: boolean,
    pointId?: string,
    lock = axisLock,
  ) => lock
    ? lockSketchPoint(origin, point, lock)
    : !shiftKey
    ? point
    : pointId !== undefined
    ? constrainPointDrag(origin, event, point, pointId)
    : constrainToAxis(origin, point);

  const pointFromEvent = (event: { clientX: number; clientY: number; altKey?: boolean }) => {
    const local = unsnappedPointFromEvent(event);
    if (!local) return null;
    // Near a corner of another body shown underneath, a drawn or dragged point takes that
    // corner instead of the grid (#189). Not while a whole selection moves: its grip is
    // wherever it was taken, so the corner would only make it jump. Alt keeps the point on the
    // grid only, for tracing just beside a corner (Discussion #1659), as Alt does for a moved selection.
    if (!event.altKey && (!pointerAction || pointerAction.kind === "move-point")) {
      const reach = REFERENCE_SNAP_PX * screenUnit;
      let nearest: { x: number; z: number } | null = null;
      let nearestDistance = reach;
      // A dragged point leaves out the middle of its own lines, which would move away under it.
      const targets = pointerAction?.kind === "move-point"
        ? [...referenceSnapPoints, ...crossingSnapPoints, ...movingPointSnapTargets(movingSnap, displayProfile, pointerAction.pointId)]
        : snapTargets;
      targets.forEach((candidate) => {
        const distance = Math.hypot(candidate.x - local.x, candidate.z - local.z);
        if (distance <= nearestDistance) {
          nearest = candidate;
          nearestDistance = distance;
        }
      });
      if (nearest) return { ...(nearest as { x: number; z: number }) };
    }
    const step = snapStep(snap);
    const snapped = {
      x: clamp(snapValue(local.x, step), -reach.halfWidth, reach.halfWidth),
      z: clamp(snapValue(local.z, step), -reach.halfDepth, reach.halfDepth),
    };
    // Level with another point, or straight above or below one (Discussion #1782): close to that, the point takes
    // the other's height or side, also where that one lies off the grid. A helping line shows it (alignGuides).
    // Alt keeps to the grid alone, as it does beside a corner.
    if (!event.altKey && (!pointerAction || pointerAction.kind === "move-point")) {
      const own = pointerAction?.kind === "move-point" ? pointerAction.pointId : null;
      let nearX = ALIGN_SNAP_PX * screenUnit;
      let nearZ = nearX;
      displayProfile.points.forEach((point) => {
        if (point.id === own) return;
        const dx = Math.abs(point.x - local.x);
        const dz = Math.abs(point.z - local.z);
        if (dx <= nearX) {
          nearX = dx;
          snapped.x = point.x;
        }
        if (dz <= nearZ) {
          nearZ = dz;
          snapped.z = point.z;
        }
      });
    }
    return snapped;
  };

  useEffect(() => {
    if (tool !== "refine") setRefinePreview(null);
  }, [tool]);

  const canHoverBend = !presentation && tool === "select" && Boolean(onBendSegment) && !pointerAction && !mirrorPicking && !relatePicking && !noteMode && !cruisePrimitive && !tracing && !cropMode && !calibration;
  useEffect(() => {
    if (!canHoverBend || !altHeld) setBendHover(null);
  }, [altHeld, canHoverBend]);
  const setBendHoverIfChanged = useCallback((next: { segmentId: string; point: { x: number; z: number }; amount: number } | null) => {
    setBendHover((current) => {
      if (!current && !next) return current;
      if (current && next && current.segmentId === next.segmentId && current.point.x === next.point.x && current.point.z === next.point.z && current.amount === next.amount) return current;
      return next;
    });
  }, []);
  const updateBendHover = (pointer: { clientX: number; clientY: number; altKey?: boolean } | null, target?: EventTarget | null) => {
    if (!canHoverBend || !pointer?.altKey) {
      setBendHoverIfChanged(null);
      return;
    }
    const el = target instanceof Element
      ? target
      : (typeof document.elementFromPoint === "function" ? document.elementFromPoint(pointer.clientX, pointer.clientY) : null);
    if (el?.closest('[data-sketch-entity="point"], [data-sketch-entity="handle"], [data-sketch-entity="selection-handle"], [data-sketch-entity="selection-rotate-handle"], [data-sketch-entity="image-handle"]')) {
      setBendHoverIfChanged(null);
      return;
    }
    const raw = unsnappedPointFromEvent(pointer);
    if (!raw) {
      setBendHoverIfChanged(null);
      return;
    }
    const pointReach = BEND_POINT_PRIORITY_PX * screenUnit;
    if (displayProfile.points.some((entry) => Math.hypot(entry.x - raw.x, entry.z - raw.z) <= pointReach)) {
      setBendHoverIfChanged(null);
      return;
    }
    const segEl = el?.closest('[data-sketch-entity="segment"]');
    const segId = segEl?.getAttribute("data-segment-id");
    if (segId && sketchAltDragCopies(selected, segId)) {
      setBendHoverIfChanged(null);
      return;
    }
    if (segId) {
      const seg = displayProfile.segments.find((entry) => entry.id === segId);
      const start = seg && pointById.get(seg.startId);
      const end = seg && pointById.get(seg.endId);
      if (seg && start && end && canBendSketchSegment(displayProfile, segId)) {
        const hit = bendPointOnSegment(seg, start, end, raw);
        setBendHoverIfChanged({ segmentId: segId, point: hit.point, amount: hit.t });
        return;
      }
      setBendHoverIfChanged(null);
      return;
    }
    const picked = pickBendSegment(displayProfile, raw, BEND_PICK_PX * screenUnit, pointReach);
    setBendHoverIfChanged(picked && !sketchAltDragCopies(selected, picked.segmentId) ? { segmentId: picked.segmentId, point: picked.point, amount: picked.t } : null);
  };
  const updateBendHoverRef = useRef(updateBendHover);
  updateBendHoverRef.current = updateBendHover;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const updateSize = () => {
      const bounds = svg.getBoundingClientRect();
      setSvgSize({ width: bounds.width, height: bounds.height });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const beginPan = (event: ReactPointerEvent<SVGElement>) => {
    event.preventDefault();
    event.stopPropagation();
    capturePointer(svgRef.current, event.pointerId);
    startPointerAction(event, { kind: "pan", pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY });
  };

  // A finger lands beside the small point or the thin line it means. A press on the plate or on a line
  // that has a point, a handle or another line within reach goes to that part, as if it had been hit (#337).
  const touchRetargetingRef = useRef(false);
  const retargetTouchPress = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.pointerType !== "touch" || event.button !== 0 || touchRetargetingRef.current) return;
    const svg = svgRef.current;
    const at = unsnappedPointFromEvent(event);
    if (!svg || !at) return;
    const handleKinds = new Set(["handle", "selection-handle", "selection-rotate-handle", "image-handle"]);
    const hitElement = (event.target as Element).closest?.("[data-sketch-entity]");
    const hit = hitElement?.getAttribute("data-sketch-entity");
    // Right on a point or a handle: nothing to correct. With Alt held on a picture, the selection frame or one of its lines,
    // keep the Alt-drag copy target instead of retargeting to a nearby corner point.
    if (hit && (hit === "point" || handleKinds.has(hit))) return;
    if (event.altKey && (hit === "image" || hit === "selection-box" || (hit === "segment" && sketchAltDragCopies(selected, hitElement?.getAttribute("data-segment-id") ?? "")))) return;
    const candidates: Array<TouchCandidate<Element>> = [];
    const segmentElements = new Map<string, Element>();
    svg.querySelectorAll("[data-sketch-entity]").forEach((element) => {
      const kind = element.getAttribute("data-sketch-entity") ?? "";
      if (kind === "segment") {
        const segId = element.getAttribute("data-segment-id");
        if (segId) segmentElements.set(segId, element);
        return;
      }
      const tier = kind === "point" ? "point" : handleKinds.has(kind) ? "handle" : null;
      if (!tier) return;
      const box = element.getBoundingClientRect();
      candidates.push({ target: element, tier, distance: Math.hypot(box.x + box.width / 2 - event.clientX, box.y + box.height / 2 - event.clientY) });
    });
    displayProfile.segments.forEach((segment) => {
      const start = pointById.get(segment.startId);
      const end = pointById.get(segment.endId);
      const element = segmentElements.get(segment.id);
      if (!start || !end || !element) return;
      const nearest = closestPointOnSketchSegment(segment, start, end, at).point;
      candidates.push({ target: element, tier: "segment", distance: Math.hypot(nearest.x - at.x, nearest.z - at.z) / screenUnit });
    });
    const best = pickTouchTarget(candidates);
    if (!best || best === event.target) return;
    event.preventDefault();
    event.stopPropagation();
    touchRetargetingRef.current = true;
    try {
      best.dispatchEvent(new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        isPrimary: event.isPrimary,
        button: 0,
        buttons: 1,
        clientX: event.clientX,
        clientY: event.clientY,
        pressure: event.pressure,
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
      }));
    } finally {
      touchRetargetingRef.current = false;
    }
  };

  // Where the right button went down: a right click that did not move ends the chain, one that did is a pan.
  const rightPressRef = useRef<{ x: number; y: number } | null>(null);

  // A drag, a freehand stroke or a right click under way when the presentation starts is dropped, nothing written:
  // let go there, it would still change the sketch (Antigravity, review of #2954).
  useLayoutEffect(() => {
    if (!presentation) return;
    const svg = svgRef.current;
    const release = (pointerId: number | undefined) => {
      if (pointerId !== undefined && svg?.hasPointerCapture(pointerId)) svg.releasePointerCapture(pointerId);
    };
    const stroke = freehandRef.current;
    freehandRef.current = null;
    freehandLineRef.current?.setAttribute("points", "");
    rightPressRef.current = null;
    release(stroke?.pointerId);
    release(pointerActionRef.current?.pointerId);
    setPointerAction(null);
    setSnapMenuAt(null);
    setSnapOpen(false);
  }, [presentation]);

  // A value typed in a sketch field must be committed and drawn before React collects the press's handlers on the
  // plate: otherwise a prevented pointerdown keeps focus (dropping the draft or moving the next point) and drags or
  // callbacks in the same press would read the pre-commit profile. A press that only pans the view leaves text fields
  // (such as a typed line length) alone, while still releasing non-text controls like lists and sliders.
  const hasNotePlacement = Boolean(noteMode && onAddNote);
  const hasCruisePlacement = Boolean(cruisePrimitive);
  const isPanOnlyPress = (event: { button: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) =>
    presentation || (!(event.button === 0 && (hasNotePlacement || hasCruisePlacement)) && isSketchPanGesture(event, workspace.mouseScheme));
  useEffect(() => {
    const releaseBeforePlatePress = (event: PointerEvent) => {
      const svg = svgRef.current;
      if (!svg) return;
      const held = (id: number) => pointersHeldRef.current.has(id);
      if (!pointerOwnsDrag(pointerActionRef.current, event.pointerId, held) || !pointerOwnsDrag(freehandRef.current, event.pointerId, held)) return;
      const panOnly = presentation || (!(event.button === 0 && (hasNotePlacement || hasCruisePlacement)) && isSketchPanGesture(event, workspace.mouseScheme));
      if (panOnly) releaseNonTextControl(svg, event.target);
      else releaseControlForView(svg, event.target);
    };
    window.addEventListener("pointerdown", releaseBeforePlatePress, true);
    return () => window.removeEventListener("pointerdown", releaseBeforePlatePress, true);
  }, [hasCruisePlacement, hasNotePlacement, presentation, workspace.mouseScheme]);

  const handlePanPointerDownCapture = (event: ReactPointerEvent<SVGSVGElement>) => {
    // A second finger or the pen while another pointer drags, pans or draws does nothing: it neither takes the drag
    // over nor starts one of its own (Antigravity, round 28).
    const held = (id: number) => pointersHeldRef.current.has(id);
    const svg = svgRef.current;
    // A touch freehand stroke yields to a pen (palm-before-pen) and cancels when a second finger lands (two-finger gesture).
    const activeFreehand = freehandRef.current;
    if (activeFreehand && activeFreehand.pointerType === "touch" && activeFreehand.pointerId !== event.pointerId && held(activeFreehand.pointerId)) {
      if (svg?.hasPointerCapture(activeFreehand.pointerId)) svg.releasePointerCapture(activeFreehand.pointerId);
      freehandRef.current = null;
      freehandLineRef.current?.setAttribute("points", "");
      if (event.pointerType === "touch") {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    if (!pointerOwnsDrag(pointerActionRef.current, event.pointerId, held) || !pointerOwnsDrag(freehandRef.current, event.pointerId, held)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    // An earlier pointer whose up/cancel was lost is no longer in pointersHeldRef: drop its orphaned drag or stroke
    // so the fresh press can begin cleanly instead of being blocked by stale refs.
    if (freehandRef.current && freehandRef.current.pointerId !== event.pointerId) {
      if (svg?.hasPointerCapture(freehandRef.current.pointerId)) svg.releasePointerCapture(freehandRef.current.pointerId);
      freehandRef.current = null;
      freehandLineRef.current?.setAttribute("points", "");
    }
    if (pointerActionRef.current && pointerActionRef.current.pointerId !== event.pointerId) {
      if (svg?.hasPointerCapture(pointerActionRef.current.pointerId)) svg.releasePointerCapture(pointerActionRef.current.pointerId);
      setPointerAction(null);
    }
    // A number being typed is taken over, and drawn, before the press picks something else; panning the view leaves it.
    if (isPanOnlyPress(event)) releaseNonTextControl(event.currentTarget, event.target);
    else releaseControlForView(event.currentTarget, event.target);
    emptyPressRef.current = null;
    viewSlide.stop();
    // The presentation changes nothing: whatever button and tool, a drag moves the sheet.
    if (presentation) {
      beginPan(event);
      return;
    }
    // With the note tool, a click anywhere - on a line as well - puts the note there, and nothing else happens.
    const notePoint = noteMode && event.button === 0 && onAddNote ? unsnappedPointFromEvent(event) : null;
    if (notePoint) {
      event.preventDefault();
      event.stopPropagation();
      const placed = onAddNote!(notePoint);
      setEditingNoteId(placed);
      if (placed) keepFocusFromPress();
      return;
    }
    // With Cruise on, a left-click anywhere places the carried shape there (Discussion #2526).
    if (cruisePrimitive && event.button === 0) {
      const landing = dropPointFromEvent(event);
      if (landing) {
        event.preventDefault();
        event.stopPropagation();
        setCruiseSpot(null);
        onAddPrimitive(cruisePrimitive, landing.point);
        return;
      }
    }
    if (event.button === 2) rightPressRef.current = { x: event.clientX, y: event.clientY };
    if (isSketchPanGesture(event, workspace.mouseScheme)) beginPan(event);
    else if (tool === "freehand") beginFreehand(event);
    else retargetTouchPress(event);
  };

  // Freehand (#1280): the stroke starts wherever the pen goes down - on a line, a point or a picture
  // as well, so a template can be drawn over - and a finger is not moved onto the nearest point.
  const beginFreehand = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 || freehandRef.current || pointerActionRef.current) return;
    const at = unsnappedPointFromEvent(event);
    if (!at) return;
    event.preventDefault();
    event.stopPropagation();
    capturePointer(svgRef.current, event.pointerId);
    freehandRef.current = { pointerId: event.pointerId, pointerType: event.pointerType, buttonBit: dragButtonBit(event), samples: [at] };
    freehandLineRef.current?.setAttribute("points", `${at.x},${at.z}`);
  };

  const extendFreehand = (event: ReactPointerEvent<SVGSVGElement>) => {
    const stroke = freehandRef.current;
    if (!stroke || stroke.pointerId !== event.pointerId) return false;
    // A pen reports many more positions than there are frames; the browser gathers them into one move.
    const native = event.nativeEvent as PointerEvent;
    const moves = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
    // The matrix once per move, not per coalesced event; the preview line only gets the new points, so a long stroke
    // does not write all of its points out again at every move.
    const svg = svgRef.current;
    const toSketch = svg?.getScreenCTM()?.inverse();
    const preview = freehandLineRef.current;
    (moves.length ? moves : [native]).forEach((move) => {
      const at = unsnappedPointFromEvent(move, toSketch);
      if (!at) return;
      stroke.samples.push(at);
      if (svg && preview) {
        const point = svg.createSVGPoint();
        point.x = at.x;
        point.y = at.z;
        preview.points.appendItem(point);
      }
    });
    return true;
  };

  /** Ends the stroke: lifted, it becomes sketch points; cancelled, it is dropped. */
  const endFreehand = (event: ReactPointerEvent<SVGSVGElement>, keep: boolean) => {
    const stroke = freehandRef.current;
    if (!stroke || stroke.pointerId !== event.pointerId) return false;
    freehandRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    freehandLineRef.current?.setAttribute("points", "");
    if (keep) onFreehandStroke?.(stroke.samples, screenUnit);
    return true;
  };

  // The context menu event comes with the press on macOS and with the release on Windows, so it cannot tell a click from a pan.
  // The release of the right button can: only one that did not move ends the chain (#776).
  const endChainOnRightRelease = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 2) return;
    const press = rightPressRef.current;
    rightPressRef.current = null;
    if (onFinishLine && activePointId && isChainDrawingTool(tool) && rightClickEndsChain(press, { x: event.clientX, y: event.clientY })) onFinishLine();
  };

  // The mouse wheel fine-tunes a drag or the line being drawn: what it has added so far, kept until the drag
  // lets go or the point is placed, and the point it was added to (where the pointer put it).
  const wheelNudgeRef = useRef(0);
  const wheelBaseRef = useRef<{ x: number; z: number } | null>(null);
  // The view dragged along in the middle of a line is no drag of its own: the line and its step go on after it.
  const panning = pointerAction?.kind === "pan";
  const wheelDragKey = pointerAction && !panning ? `${pointerAction.kind}:${pointerAction.pointerId}` : null;
  const lineFrom = activePoint && ["line", "bezier", "smooth"].includes(tool)
    ? activePoint
    : pendingMeasurementStart && tool === "measure"
    ? pendingMeasurementStart
    : null;
  const drawingFrom = pointerAction ? null : lineFrom;
  useEffect(() => {
    wheelNudgeRef.current = 0;
    wheelBaseRef.current = null;
    // An undo in the middle of a line begins it elsewhere, without the step and the axis lock it had. A point just
    // placed is where the line ends already.
    if (lineFrom && hoverRef.current && Math.hypot(hoverRef.current.x - lineFrom.x, hoverRef.current.z - lineFrom.z) < 1e-9) return;
    hoverAtPointer(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only another start, tool or drag; the pointer and the keys have their own handlers
  }, [wheelDragKey, lineFrom?.x, lineFrom?.z, tool]);
  // Z held swaps what the wheel does (wheelNudgesSketch): a drag zooms with it, a line being drawn gets a fine step.
  const zHeldRef = useRef(false);
  const zCodeRef = useRef("");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.type === "keyup") {
        // With Option held a Mac names another sign when Z is let go, so the key's place counts as well. Let go under
        // Command it says nothing at all: Z ends with Command then, and held on it repeats.
        if (event.key === "Meta" || pressedKey(event) === "z" || (event.code && event.code === zCodeRef.current)) zHeldRef.current = false;
        return;
      }
      // Option held first, the Mac writes another sign for Z too ("Ω", which pressedKey takes for a Greek keyboard's): its
      // key's place counts, once pressed on its own the place it has on this keyboard. Before that "Ω" is Z in either
      // place it may have, and "¥" is a German keyboard's Y.
      const place = zKeyPlace || (event.key === "Ω" && event.code === "KeyY" ? "KeyY" : event.key === "¥" ? "" : "KeyZ");
      const alone = pressedKey(event) === "z";
      if (!alone && !(event.altKey && !/^[a-z]$/i.test(event.key) && event.code === place)) return;
      if (event.ctrlKey || event.metaKey || event.isComposing || event.keyCode === 229 || isTypingTarget(event.target)) return;
      zHeldRef.current = true;
      zCodeRef.current = event.code;
      if (alone && event.code) zKeyPlace = event.code;
    };
    const release = () => {
      zHeldRef.current = false;
    };
    const releaseOnHide = () => {
      if (document.visibilityState !== "visible") release();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", releaseOnHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", releaseOnHide);
    };
  }, []);

  /** Where a drag's point goes with what the wheel added: further along the drag, or out from a frame. */
  const wheelNudgedPoint = (action: PointerAction, point: { x: number; z: number }) => {
    const amount = wheelNudgeRef.current;
    if (!amount) return point;
    if (action.kind === "move-point" || action.kind === "move-selection" || action.kind === "move-image" || action.kind === "bezier") {
      return pointCarriedAlong(action.origin, point, amount);
    }
    if (action.kind === "resize-selection" || action.kind === "resize-image") {
      const outward = frameHandleOutward(action.handle);
      return { x: point.x + outward.x * amount, z: point.z + outward.z * amount };
    }
    return point;
  };

  /** One wheel notch for the drag or the line being drawn; false when the wheel is to zoom. */
  const turnWheelNudge = (event: ReactWheelEvent<SVGSVGElement>) => {
    if (presentation) return false;
    const dragged = pointerActionRef.current;
    const action = dragged && wheelNudgesDrag(dragged) ? dragged : null;
    if (!wheelNudgesSketch({ dragging: Boolean(action), drawing: Boolean(drawingFrom), zHeld: zHeldRef.current })) return false;
    const turn = wheelTurn(event);
    if (turn === 0) return true;
    const keys = { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey };
    const { dragStep, turnStep: turnStepSetting } = currentWheelSettings();
    if (action?.kind === "rotate-selection" || action?.kind === "rotate-image") {
      // The angle goes on after the pointer's own snapping, which would swallow so fine a step.
      setPointerAction({ ...action, wheelDegrees: wheelNudgeAfterTurn(action.wheelDegrees ?? 0, turn, turnStepSetting, keys) });
      return true;
    }
    const before = wheelNudgeRef.current;
    wheelNudgeRef.current = wheelNudgeAfterTurn(before, turn, dragStep, keys);
    if (action) {
      const base = wheelBaseRef.current ?? action.current;
      wheelBaseRef.current = base;
      setPointerAction({ ...action, current: wheelNudgedPoint(action, base), ...(action.kind === "move-point" || action.kind === "resize-selection" || action.kind === "resize-image" ? { dragging: true } : {}) } as PointerAction);
    } else if (drawingFrom && keyboardCursorRef.current) {
      // A cursor steered with the arrow keys goes on from where it is.
      const next = pointCarriedAlong(drawingFrom, hoverRef.current ?? drawingFrom, wheelNudgeRef.current - before);
      hoverRef.current = next;
      setHover(next);
    } else if (drawingFrom) {
      const base = wheelBaseRef.current ?? hover;
      wheelBaseRef.current = base;
      if (base) setHover(pointCarriedAlong(drawingFrom, base, wheelNudgeRef.current));
    }
    return true;
  };

  /** The end of the line being drawn, or the spot of the next click or shape, worked out again from where the pointer rests. */
  const hoverAtPointer = (lock = axisLock) => {
    const pointer = lastPointerRef.current;
    if (!pointer || pointerAction) return;
    if (cruisePrimitive) {
      setCruiseSpot(dropPointFromEvent({ ...pointer, altKey: Boolean(pointer.altKey) }));
      return;
    }
    if (keyboardCursorRef.current || !["line", "arc", "bezier", "smooth", "measure"].includes(tool)) return;
    const point = pointFromEvent(pointer);
    if (!point) return;
    if (!drawingFrom) {
      setHover(point);
      return;
    }
    const base = drawTowards(drawingFrom, pointer, point, Boolean(pointer.shiftKey), lock);
    wheelBaseRef.current = base;
    setHover(pointCarriedAlong(drawingFrom, base, wheelNudgeRef.current));
  };

  // The view zooms or slides under a still pointer while something is being drawn: its end is worked out again, so it
  // shows where a click would put it. At the sheet's edge the view does not follow the pointer exactly, and the reach
  // of the snapping changes with the zoom (#2975).
  const followedViewRef = useRef<typeof view | null>(view);
  const typingLine = typedLine !== null;
  useLayoutEffect(() => {
    // While a length is typed the line keeps the direction it had, and while the view is dragged the pointer holds it;
    // what the view did meanwhile is made up for after.
    // An undo can come while the view is held, too: made up for even when the view did not move.
    if (panning) followedViewRef.current = null;
    if (typingLine || panning || followedViewRef.current === view) return;
    followedViewRef.current = view;
    hoverAtPointer();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of the view; the pointer and the keys have their own handlers
  }, [view, typingLine, panning]);

  // Something is being drawn or measured from a point already set: a click on a line then sets the next point there, as
  // beside it. It selected the line instead and ended what was being drawn (audit gp34-71).
  const drawingOn = isChainDrawingTool(tool) ? Boolean(activePoint) : tool === "arc" ? arcPicks.length > 0 : tool === "measure" && Boolean(pendingMeasurementStart);
  const handlePlanePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    keyboardCursorRef.current = false;
    if (event.button === 1) {
      beginPan(event);
      return;
    }
    const entity = event.target === event.currentTarget ? null : (event.target as Element).closest("[data-sketch-entity]");
    if (event.button !== 0 || (entity && !(drawingOn && entity.getAttribute("data-sketch-entity") === "segment"))) return;
    const point = pointFromEvent(event);
    if (!point) return;
    event.preventDefault();
    // What the wheel added to the line being drawn goes with the click.
    const withDrawingNudge = (placed: { x: number; z: number }) => drawingFrom ? pointCarriedAlong(drawingFrom, placed, wheelNudgeRef.current) : placed;
    if (tool === "bezier") {
      capturePointer(event.currentTarget, event.pointerId);
      const startPoint = withDrawingNudge(activePoint ? drawTowards(activePoint, event, point, event.shiftKey) : point);
      startPointerAction(event, { kind: "bezier", pointerId: event.pointerId, origin: startPoint, current: startPoint });
      // The step belonged to the line; the handle dragged out next starts without it.
      wheelNudgeRef.current = 0;
      wheelBaseRef.current = null;
    } else if (tool === "select" || (tool === "erase" && onEraseMany)) {
      if (canHoverBend && event.altKey && !event.shiftKey) {
        const raw = unsnappedPointFromEvent(event);
        const hit = raw ? pickBendSegment(profile, raw, BEND_PICK_PX * screenUnit, BEND_POINT_PRIORITY_PX * screenUnit) : null;
        if (hit && sketchAltDragCopies(selected, hit.segmentId)) {
          const moving = new Set(sketchSegmentDragPointIds(profile, selected, hit.segmentId));
          const startPoints = profile.points.filter((entry) => moving.has(entry.id)).map((entry) => ({ ...entry, handleIn: entry.handleIn ? { ...entry.handleIn } : undefined, handleOut: entry.handleOut ? { ...entry.handleOut } : undefined }));
          capturePointer(event.currentTarget, event.pointerId);
          startPointerAction(event, { kind: "move-selection", pointerId: event.pointerId, origin: point, current: point, startPoints, copy: copySketchSelection(profile, selected) ?? undefined });
          return;
        }
        if (hit) {
          linePressRef.current = null;
          onSelectSegment(hit.segmentId);
          setBendHover(null);
          beginEntityDrag(event, {
            kind: "bend-segment",
            pointerId: event.pointerId,
            segmentId: hit.segmentId,
            amount: hit.t,
            current: point,
            press: { x: event.clientX, y: event.clientY },
            dragging: false,
          });
          return;
        }
      }
      capturePointer(event.currentTarget, event.pointerId);
      if (tool === "select") emptyPressRef.current = { x: event.clientX, y: event.clientY };
      startPointerAction(event, { kind: "marquee", pointerId: event.pointerId, origin: point, current: point, clientX: event.clientX, clientY: event.clientY });
    } else if (tool === "arc") {
      pickArcPoint(point);
    } else if (tool === "line" || tool === "smooth" || tool === "measure") {
      const clickPoint = activePoint && ["line", "smooth"].includes(tool)
        ? drawTowards(activePoint, event, point, event.shiftKey)
        : pendingMeasurementStart && tool === "measure"
        ? drawTowards(pendingMeasurementStart, event, point, event.shiftKey)
        : point;
      onPlanePoint(withDrawingNudge(clickPoint));
      wheelNudgeRef.current = 0;
      wheelBaseRef.current = null;
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const pointerAction = pointerActionRef.current;
    const prevPointer = lastPointerRef.current;
    const pointerMoved = !prevPointer || prevPointer.clientX !== event.clientX || prevPointer.clientY !== event.clientY;
    lastPointerRef.current = { clientX: event.clientX, clientY: event.clientY, altKey: event.altKey, shiftKey: event.shiftKey };
    if (altHeld !== event.altKey) setAltHeld(event.altKey);
    if (!pointerAction) updateBendHover(event, event.target);
    else if (bendHover) setBendHover(null);
    if (pointerMoved) keyboardCursorRef.current = false;
    // A mouse or pen moving with the started button no longer held cannot still be dragging (when pointerdown reported the button, #2838):
    // the release was lost (let go outside the window) or came as a chorded move, so the drag ends as that release would have ended it,
    // keeping the stroke or the move, as the 3D view does. Only blur, pagehide and Escape drop it.
    if (freehandRef.current?.pointerId === event.pointerId && dragButtonReleased(event, freehandRef.current.buttonBit)) {
      endFreehand(event, true);
      return;
    }
    if (pointerAction?.pointerId === event.pointerId && dragButtonReleased(event, pointerActionButtonBitRef.current)) {
      finishPointerAction(event);
      return;
    }
    if (extendFreehand(event)) return;
    // Only the pointer that began a drag moves it: a second finger made it jump between the two (Antigravity, round 28).
    if (pointerAction && pointerAction.pointerId !== event.pointerId) return;
    if (pointerAction?.kind === "pan") {
      const matrix = svgRef.current?.getScreenCTM();
      const scaleX = matrix ? Math.max(0.0001, Math.hypot(matrix.a, matrix.b)) : 1;
      const scaleY = matrix ? Math.max(0.0001, Math.hypot(matrix.c, matrix.d)) : 1;
      const deltaX = event.clientX - pointerAction.clientX;
      const deltaY = event.clientY - pointerAction.clientY;
      setView((current) => ({
        ...current,
        pan: {
          x: clamp(current.pan.x - deltaX / scaleX, -board.width / 2, board.width / 2),
          z: clamp(current.pan.z - deltaY / scaleY, -board.depth / 2, board.depth / 2),
        },
      }));
      setPointerAction({ ...pointerAction, clientX: event.clientX, clientY: event.clientY });
      return;
    }
    const point = pointFromEvent(event);
    const drawingOrigin =
      !pointerAction && activePoint && ["line", "bezier", "smooth"].includes(tool)
        ? activePoint
        : !pointerAction && pendingMeasurementStart && tool === "measure"
        ? pendingMeasurementStart
        : null;
    const hoverPoint = drawingOrigin && point ? drawTowards(drawingOrigin, event, point, event.shiftKey) : point;
    if (drawingOrigin && hoverPoint) {
      wheelBaseRef.current = hoverPoint;
      setHover(pointCarriedAlong(drawingOrigin, hoverPoint, wheelNudgeRef.current));
    } else {
      setHover(hoverPoint);
    }
    if (cruisePrimitive && !pointerAction) {
      setCruiseSpot(dropPointFromEvent(event));
    }
    // A click on a point or handle is never quite still: it stays where it is until the pointer has clearly moved (#1801),
    // so an odd/off-grid typed size or fractional picture angle is not snapped onto the grid by a 1 px click tremble.
    const startsPointDrag = (
      pointerAction?.kind === "move-point"
      || pointerAction?.kind === "move-handle"
      || pointerAction?.kind === "bend-segment"
      || pointerAction?.kind === "resize-selection"
      || pointerAction?.kind === "resize-image"
      || pointerAction?.kind === "crop-image"
      || pointerAction?.kind === "rotate-image"
    ) && !pointerAction.dragging;
    if (startsPointDrag && !pointDragStarted(pointerAction.press, { x: event.clientX, y: event.clientY })) return;
    if (point && pointerAction) {
      // Shift held while a point, a line or a selection is being dragged keeps the
      // move on one axis, as on the workplane. Pressing it only starts a drag
      // from selecting, so it is looked at here, while the pointer moves.
      const lockOrigin = pointerAction.kind === "move-point" || pointerAction.kind === "move-selection" || pointerAction.kind === "bezier"
        ? pointerAction.origin
        : null;
      // A frame handle stands off its edge (or moved when a typed value was taken over): the edge is what lands on the grid, not the pointer.
      const resizing = pointerAction.kind === "resize-selection" || pointerAction.kind === "resize-image" || pointerAction.kind === "crop-image";
      const unsnapped = resizing && pointerAction.grab ? unsnappedPointFromEvent(event) : null;
      // Turning measures an angle around the pivot: a pointer on the grid made it jump in uneven steps, so an
      // exact 90° was out of reach on a 1 mm grid (forum, 621358). The angle snaps by itself instead.
      const turning = pointerAction.kind === "rotate-selection" || pointerAction.kind === "rotate-image";
      let current = turning
        ? unsnappedPointFromEvent(event) ?? point
        : unsnapped && resizing && pointerAction.grab
        ? resizePointerOnGrid(
          unsnapped,
          pointerAction.grab,
          snapStep(snap),
          pointerAction.kind === "resize-selection" ? reach.halfWidth : Math.max(reach.halfWidth, Math.abs(pointerAction.origin.x - pointerAction.grab.x)),
          pointerAction.kind === "resize-selection" ? reach.halfDepth : Math.max(reach.halfDepth, Math.abs(pointerAction.origin.z - pointerAction.grab.z)),
        )
        : lockOrigin
        ? dragTowards(lockOrigin, event, point, event.shiftKey, pointerAction.kind === "move-point" ? pointerAction.pointId : undefined)
        : point;
      // The frame centre and moving points of a moved selection snap to the ends, middles, centres and
      // crossings of the rest of the sketch (#1236, #2526). Shift or an axis lock keeps to an axis instead, Alt moves on the grid only.
      let snappedTarget: { x: number; z: number } | null = null;
      if (pointerAction.kind === "move-selection" && moveSnap?.origins.length && !event.shiftKey && !axisLock && (!event.altKey || pointerAction.copy)) {
        const free = unsnappedPointFromEvent(event);
        const match = free
          ? snappedSelectionMove(moveSnap.origins, { x: free.x - pointerAction.origin.x, z: free.z - pointerAction.origin.z }, moveSnap.targets, REFERENCE_SNAP_PX * screenUnit)
          : null;
        if (match) {
          current = { x: pointerAction.origin.x + match.delta.x, z: pointerAction.origin.z + match.delta.z };
          snappedTarget = match.target;
        }
      }
      wheelBaseRef.current = current;
      setPointerAction({
        ...pointerAction,
        current: wheelNudgedPoint(pointerAction, current),
        ...(startsPointDrag ? { dragging: true } : {}),
        ...(pointerAction.kind === "move-selection" ? { snappedTarget } : {}),
        ...(pointerAction.kind === "resize-selection" ? { proportional: event.shiftKey, fromCenter: event.altKey } : {}),
        ...(pointerAction.kind === "rotate-image" || pointerAction.kind === "rotate-selection" ? { snap: event.shiftKey } : {}),
      } as PointerAction);
    }
  };

  const finishPointerAction = (event: ReactPointerEvent<SVGSVGElement>) => {
    const action = pointerActionRef.current;
    if (!action || action.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (action.kind === "pan") {
      setPointerAction(null);
      return;
    }
    if (action.kind === "marquee") {
      // A click without dragging inside a closed shape selects the whole shape.
      const clicked = Math.hypot(event.clientX - action.clientX, event.clientY - action.clientY) < 4;
      if (tool === "erase") {
        // The Erase tool takes away what its window holds; a click on the empty plane does nothing.
        setPointerAction(null);
        if (clicked || !onEraseMany) return;
        const erased = sketchPartsInFrame(profile, action.origin, action.current);
        onEraseMany(erased.pointIds, erased.segmentIds);
        return;
      }
      const clickPoint = clicked ? unsnappedPointFromEvent(event) : null;
      const shape = clickPoint ? closedPathAt(clickPoint, paths) : null;
      if (shape) {
        const shapePointIds = shape.points.map((point) => point.id);
        const shapeSegmentIds = shape.steps.map((step) => step.segment.id);
        if (event.shiftKey && onSetSelection) {
          onSetSelection(toggleSketchSelectionGroup(selected, shapePointIds, shapeSegmentIds));
        } else {
          onSelectMany(shapePointIds, shapeSegmentIds, []);
        }
        setPointerAction(null);
        return;
      }
      if (clicked && event.shiftKey) {
        setPointerAction(null);
        return;
      }
      const { pointIds, segmentIds } = sketchPartsInFrame(profile, action.origin, action.current);
      if (event.shiftKey && onSetSelection) {
        onSetSelection(addSketchSelectionGroup(selected, pointIds, segmentIds));
      } else {
        onSelectMany(pointIds, segmentIds, []);
      }
      setPointerAction(null);
      return;
    }
    if (action.kind === "bezier") {
      const dx = action.current.x - action.origin.x;
      const dz = action.current.z - action.origin.z;
      onPlanePoint(action.origin, {
        handleIn: { x: action.origin.x - dx, z: action.origin.z - dz },
        handleOut: { x: action.origin.x + dx, z: action.origin.z + dz },
      });
    } else if (action.kind === "move-selection") {
      // A click on a line, without dragging, only selects it.
      if (action.current.x === action.origin.x && action.current.z === action.origin.z) {
        // A click inside the selection's frame, on none of its lines, lets the selection go: zoomed in on a
        // selected outline there was no empty place left to click (Discussion #1782).
        if (action.fromBox) onSelectMany([], [], []);
        setPointerAction(null);
        return;
      }
      if (action.copy) onDropCopy?.(action.copy, { x: action.current.x - action.origin.x, z: action.current.z - action.origin.z });
      else onTransformPoints(
        translateSketchPoints(action.startPoints, action.current.x - action.origin.x, action.current.z - action.origin.z),
        t("sketch.shapeMoved"),
        undefined,
        translateSketchImages(action.startImages, action.current.x - action.origin.x, action.current.z - action.origin.z),
      );
    } else if (action.kind === "resize-selection") {
      if (action.dragging && (action.current.x !== action.origin.x || action.current.z !== action.origin.z)) {
        onTransformPoints(resizeSketchPoints(action.startPoints, action.bounds, action.handle, resizeTarget(action), action.proportional || keepProportionsRef.current, Boolean(action.fromCenter)), t("sketch.shapeResized"));
      }
    } else if (action.kind === "move-point") {
      // Alt and a click, without a drag, turns a corner into a smooth point and back (#2820). Held during a drag, Alt
      // still keeps the point on the grid alone (#1659).
      const clicked = action.toggle && !action.dragging ? pointById.get(action.pointId) : undefined;
      if (clicked) {
        if (!clicked.locked) onSetPointMode(clicked.id, clicked.mode === "smooth" || clicked.mode === "split" ? "corner" : "smooth");
      } else if (action.dragging) onMovePoint(action.pointId, action.current);
    } else if (action.kind === "move-handle") {
      if (action.dragging) onMoveHandle(action.pointId, action.handle, action.current, undefined, action.split);
    } else if (action.kind === "bend-segment") {
      if (action.dragging) onBendSegment?.(action.segmentId, action.current, action.amount);
    } else if (action.kind === "move-image") {
      if (action.current.x !== action.origin.x || action.current.z !== action.origin.z) {
        onUpdateImage(action.imageId, {
          x: action.start.x + action.current.x - action.origin.x,
          z: action.start.z + action.current.z - action.origin.z,
        }, t("sketch.imageMoved"));
      }
    } else if (action.kind === "resize-image") {
      if (action.dragging && (action.current.x !== action.origin.x || action.current.z !== action.origin.z)) {
        onUpdateImage(action.imageId, resizeImage(action.start, action.handle, resizeTarget(action)), t("sketch.imageResized"));
      }
    } else if (action.kind === "rotate-selection") {
      const degrees = turnDegrees(action);
      if (Math.abs(degrees) > 1e-6) onTransformPoints(rotateSketchPointsAbout(action.startPoints, action.pivot, degrees), t("sketch.shapeRotated"));
    } else if (action.kind === "rotate-image") {
      if (action.dragging || action.wheelDegrees) {
        onUpdateImage(action.imageId, turnedImage(action), t("sketch.imageRotated"));
      }
    } else if (action.kind === "crop-image") {
      if (action.dragging && (action.current.x !== action.origin.x || action.current.z !== action.origin.z)) {
        onUpdateImage(action.imageId, cropImage(action.start, action.handle, resizeTarget(action)), t("sketch.imageCropped"));
      }
    }
    setPointerAction(null);
  };

  const handleWheel = (event: ReactWheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    if (turnWheelNudge(event)) return;
    viewSlide.stop();
    const bounds = event.currentTarget.getBoundingClientRect();
    const offset = { x: event.clientX - (bounds.left + bounds.width / 2), y: event.clientY - (bounds.top + bounds.height / 2) };
    const pixelsPerUnit = Math.min(bounds.width / workspace.width, bounds.height / workspace.depth);
    const factor = sketchWheelZoomFactor(event, orbitControlsZoomSpeed(workspace.zoomSpeed) * SKETCH_WHEEL_ZOOM_BOOST);
    setView((current) => zoomSketchViewAt(current, factor, offset, pixelsPerUnit, board, minZoom));
  };

  // Safari on a Mac sends no wheel steps for a pinch on the trackpad, only gestures with a scale, and zooms the whole
  // page if they are not refused (#439 forum). Each change of the scale zooms the plate under the fingers.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let gestureScale = 1;
    const onGesture = (event: Event) => {
      if (event.cancelable) event.preventDefault();
      if (event.type === "gesturestart") {
        gestureScale = 1;
        return;
      }
      if (event.type !== "gesturechange") return;
      const gesture = event as Event & { scale?: number; clientX?: number; clientY?: number };
      if (typeof gesture.scale !== "number" || !(gesture.scale > 0)) return;
      const ratio = gesture.scale / gestureScale;
      gestureScale = gesture.scale;
      const bounds = wrap.getBoundingClientRect();
      const offset = {
        x: (gesture.clientX ?? bounds.left + bounds.width / 2) - (bounds.left + bounds.width / 2),
        y: (gesture.clientY ?? bounds.top + bounds.height / 2) - (bounds.top + bounds.height / 2),
      };
      const pixelsPerUnit = Math.min(bounds.width / workspace.width, bounds.height / workspace.depth);
      const factor = sketchPinchZoomFactor(ratio, orbitControlsZoomSpeed(workspace.zoomSpeed), orbitControlsZoomSpeed(DEFAULT_WORKPLANE_WORKSPACE.zoomSpeed));
      setView((current) => zoomSketchViewAt(current, factor, offset, pixelsPerUnit, board, minZoom));
    };
    const names = ["gesturestart", "gesturechange", "gestureend"] as const;
    names.forEach((name) => wrap.addEventListener(name, onGesture, { passive: false }));
    return () => names.forEach((name) => wrap.removeEventListener(name, onGesture));
  }, [board, minZoom, workspace]);

  // Matches the 3D editor's buttons: a fixed step at the slowest zoom speed, whatever the slider says.
  const zoomByButton = (distanceStep: number) => {
    const scaled = zoomDistanceScale(distanceStep);
    setView((current) => ({ ...current, zoom: clamp(current.zoom / scaled, minZoom, SKETCH_MANUAL_MAX_ZOOM) }));
  };

  const resetView = useCallback(() => setView({ zoom: 1, pan: { x: 0, z: 0 } }), []);
  // The 3D view's scrollbars, here too (Discussion #2135): one switch and one remembered choice for both views.
  const [scrollbarsOn, setScrollbarsOn] = useState(false);
  useEffect(() => setScrollbarsOn(workspace.startWithScrollbars || readViewScrollbars()), [workspace.startWithScrollbars]);
  const toggleScrollbars = () => setScrollbarsOn((on) => {
    storeViewScrollbars(!on);
    return !on;
  });
  const slideView = (dx: number, dz: number) => {
    viewSlide.stop();
    setView((current) => ({
      ...current,
      pan: { x: clamp(current.pan.x + dx, -board.width / 2, board.width / 2), z: clamp(current.pan.z + dz, -board.depth / 2, board.depth / 2) },
    }));
  };

  // Like the 3D editor's Shift+F: frame the selection with a little room around it (computed on demand so drags do not pay for it).
  const focusSelection = useCallback((): boolean => {
    const focusBounds = sketchSelectionBounds(selected, displayProfile, displayImages, pointById);
    if (!focusBounds) return false;
    const margin = 1.3;
    // A lone point or a tiny selection has next to no extent; a quarter of the
    // plate keeps it in context instead of diving straight to the maximum zoom.
    const minimumSpan = Math.max(workspace.width, workspace.depth) / 4;
    const spanX = Math.max((focusBounds.maxX - focusBounds.minX) * margin, minimumSpan);
    const spanZ = Math.max((focusBounds.maxZ - focusBounds.minZ) * margin, minimumSpan);
    setView({
      zoom: clamp(Math.min(workspace.width / spanX, workspace.depth / spanZ), minZoom, SKETCH_MAX_ZOOM),
      pan: {
        x: clamp((focusBounds.minX + focusBounds.maxX) / 2, -board.width / 2, board.width / 2),
        z: clamp((focusBounds.minZ + focusBounds.maxZ) / 2, -board.depth / 2, board.depth / 2),
      },
    });
    return true;
  }, [board.depth, board.width, displayImages, displayProfile, minZoom, pointById, selected, workspace.depth, workspace.width]);

  // While the sketch is open the 3D mouse through 3DxWare slides and zooms the plate; the 3D view waits behind.
  const sketchBoardRef = useRef({ board, minZoom });
  sketchBoardRef.current = { board, minZoom };
  const stopViewSlide = viewSlide.stop;
  useEffect(() => {
    startSpaceMouseDriver();
    const scaleOf = () => {
      const matrix = svgRef.current?.getScreenCTM();
      return matrix ? { x: Math.max(0.0001, Math.hypot(matrix.a, matrix.b)), y: Math.max(0.0001, Math.hypot(matrix.c, matrix.d)), matrix } : null;
    };
    return registerSpaceMouseDriverView(createNavlibSketchModel({
      view: () => viewRef.current,
      setView: (next) => {
        stopViewSlide();
        viewRef.current = next;
        setView(next);
      },
      visibleHalf: () => {
        const svg = svgRef.current;
        const scale = scaleOf();
        if (!svg || !scale) return null;
        const rect = svg.getBoundingClientRect();
        return { width: rect.width / 2 / scale.x, height: rect.height / 2 / scale.y };
      },
      plate: () => sketchBoardRef.current.board,
      minZoom: () => sketchBoardRef.current.minZoom,
      held: () => document.visibilityState !== "visible" || spaceMouseHeld(),
      motion: spaceMouseDriverMotion,
      pointer: () => {
        const svg = svgRef.current;
        const scale = scaleOf();
        const last = lastPointerRef.current;
        if (!svg || !scale || !last) return null;
        const point = svg.createSVGPoint();
        point.x = last.clientX;
        point.y = last.clientY;
        const local = point.matrixTransform(scale.matrix.inverse());
        return { x: local.x, z: local.y };
      },
    }));
  }, [stopViewSlide]);

  // The 3D mouse report (#2257) measures the sheet here, frame by frame, as the 3D view's camera there.
  const reportRecording = useSpaceMouseReportRecording();
  useEffect(() => {
    if (!reportRecording) return;
    let frame = 0;
    const sample = () => {
      const { pan: at, zoom: scale } = viewRef.current;
      noteSpaceMouseViewCamera({ x: 0, y: 0, z: 0, w: 1 }, { x: at.x, y: 0, z: at.z }, scale, "sketch");
      frame = window.requestAnimationFrame(sample);
    };
    frame = window.requestAnimationFrame(sample);
    return () => window.cancelAnimationFrame(frame);
  }, [reportRecording]);

  // On the plate the 3D mouse's Fit and Home view commands do what F and Home do.
  useEffect(() => onSpaceMouseDriverCommand((id) => {
    if (editorKeysHeld()) return;
    if (id === "view-fit" && (presentation || !focusSelection())) resetView();
    else if (id === "view-home") resetView();
  }), [focusSelection, presentation, resetView]);

  // The keys 1 to 3 on a selection with the Select tool (#347). False when the selection has nothing to
  // change this way, so the key goes on to pick the drawing tool.
  const editSelectionByKey = (action: "straight" | "curve" | "smooth"): boolean => {
    if (tool !== "select") return false;
    const lineIds = selectedLines.map((segment) => segment.id);
    if (action === "curve") {
      if (!lineIds.length || !(onCurveSegments || onCurveSegment)) return false;
      if (canCurveLines) (onCurveSegments ?? ((ids: string[]) => ids.forEach((id) => onCurveSegment?.(id))))(lineIds);
      return true;
    }
    if (action === "straight" && lineIds.length && (onStraightenSegments || onStraightenSegment)) {
      if (canStraightenLines) (onStraightenSegments ?? ((ids: string[]) => ids.forEach((id) => onStraightenSegment?.(id))))(lineIds);
      return true;
    }
    if (!selectedCornerIds.length) return false;
    if (onSetPointsMode) onSetPointsMode(selectedCornerIds, action === "smooth" ? "smooth" : "corner");
    else if (selectedCornerIds.length === 1) onSetPointMode(selectedCornerIds[0], action === "smooth" ? "smooth" : "corner");
    else return false;
    return true;
  };

  // The key 8 with smooth points selected splits their handles, as the Split button does, without changing the
  // shape (#2820). False with nothing to split, so the key goes on to switch Split Bezier handles.
  const splitSelectionByKey = (): boolean => {
    if (tool !== "select" || !onSetPointsMode) return false;
    const ids = (selected?.kind === "multiple" ? multiSplitPointIds : selectedCornerIds).filter((id) => {
      const point = pointById.get(id);
      return Boolean(point && canSplitSketchPoint(point));
    });
    if (!ids.length) return false;
    onSetPointsMode(ids, "split");
    return true;
  };

  /**
   * Moves what the arrow keys move by dx/dz: a clicked handle first (#347), else an image, else the
   * selected points and the pictures selected with them. Says whether there is anything to move; with
   * `apply` false it only says so. The move is drawn here and added to the run of presses (#1930);
   * `handOverKeyNudge` gives the run to the editor once the keys rest.
   */
  const nudgeSketchSelection = (dx: number, dz: number, apply = true): boolean => {
    const run = keyNudgeRef.current;
    // A clicked handle goes first (#347): it moves alone, a smooth point's other handle with it.
    const handlePoint = selectedHandle ? profile.points.find((point) => point.id === selectedHandle.pointId) : undefined;
    const handleAt = handlePoint && selectedHandle ? (selectedHandle.handle === "in" ? handlePoint.handleIn : handlePoint.handleOut) : undefined;
    if (selectedHandle && handleAt) {
      if (!apply) return true;
      const from = run?.kind === "handle" && run.pointId === selectedHandle.pointId && run.handle === selectedHandle.handle ? run.at : handleAt;
      const moved = { x: clamp(from.x + dx, -reach.halfWidth, reach.halfWidth), z: clamp(from.z + dz, -reach.halfDepth, reach.halfDepth) };
      if (moved.x === from.x && moved.z === from.z) return true;
      setKeyNudge({ kind: "handle", pointId: selectedHandle.pointId, handle: selectedHandle.handle, at: moved });
      return true;
    }
    if (selected?.kind === "image") {
      const image = (profile.images ?? []).find((entry) => entry.id === selected.id);
      if (!image || image.locked) return false;
      if (!apply) return true;
      const from = run?.kind === "image" && run.imageId === image.id ? run.at : { x: image.x, z: image.z };
      setKeyNudge({
        kind: "image",
        imageId: image.id,
        at: { x: clamp(from.x + dx, -reach.halfWidth, reach.halfWidth), z: clamp(from.z + dz, -reach.halfDepth, reach.halfDepth) },
      });
      return true;
    }
    const moving = new Set(sketchSelectionMovePointIds(profile, selected));
    const startPoints = profile.points.filter((point) => moving.has(point.id));
    const startImages = sketchSelectionMoveImages(profile, selected);
    if (!startPoints.length && !startImages.length) return false;
    if (!apply) return true;
    // The run keeps the points as they were when it began and adds the steps up, held at the edge of the plate.
    const sameRun = run?.kind === "points"
      && run.startPoints.length === startPoints.length
      && run.startPoints.every((point) => moving.has(point.id))
      && run.startImages.length === startImages.length
      && run.startImages.every((image, index) => image.id === startImages[index].id);
    const base = sameRun ? run : { kind: "points" as const, startPoints, startImages, dx: 0, dz: 0 };
    const allowed = clampNudge([...base.startPoints, ...base.startImages], base.dx + dx, base.dz + dz, reach.halfWidth, reach.halfDepth);
    if (allowed.dx === base.dx && allowed.dz === base.dz) return true;
    setKeyNudge({ ...base, dx: allowed.dx, dz: allowed.dz });
    return true;
  };

  /** Gives the arrow keys' run to the editor as one move; a run of runs is still one step of the history (#370). */
  const handOverKeyNudge = () => {
    const run = keyNudgeRef.current;
    if (!run) return;
    keyNudgeRef.current = null;
    if (run.kind === "points") {
      if (run.dx !== 0 || run.dz !== 0) {
        onTransformPoints(translateSketchPoints(run.startPoints, run.dx, run.dz), t("sketch.shapeMoved"), `points:${[...run.startPoints, ...run.startImages].map((part) => part.id).join(",")}`, translateSketchImages(run.startImages, run.dx, run.dz));
      }
    } else if (run.kind === "handle") {
      onMoveHandle(run.pointId, run.handle, run.at, `handle:${run.pointId}:${run.handle}`);
    } else {
      onUpdateImage(run.imageId, { x: run.at.x, z: run.at.z }, t("sketch.imageMoved"), `image:${run.imageId}`);
    }
    // In the same drawing as the editor's new sketch, so nothing jumps back for a moment.
    setKeyNudgeState(null);
  };
  const handOverKeyNudgeRef = useRef(handOverKeyNudge);
  handOverKeyNudgeRef.current = handOverKeyNudge;
  const keyNudgeTimerRef = useRef<number | null>(null);
  const arrowKeysDownRef = useRef(new Set<string>());
  useEffect(() => {
    const stopTimer = () => {
      if (keyNudgeTimerRef.current !== null) window.clearTimeout(keyNudgeTimerRef.current);
      keyNudgeTimerRef.current = null;
    };
    // At once and drawn before anything else reads the sketch: another key (Undo, Delete, Escape), a
    // click, or the window losing focus.
    const handOverNow = () => {
      stopTimer();
      if (!keyNudgeRef.current) return;
      flushSync(() => handOverKeyNudgeRef.current());
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // The interactive help takes the keys while it is open (Antigravity, round 28).
      if (document.body.classList.contains("help-mode")) return;
      if (ARROW_KEYS.has(event.key)) {
        arrowKeysDownRef.current.add(event.key);
        stopTimer();
        return;
      }
      // Shift and Alt only change the step of the next press.
      if (event.key === "Shift" || event.key === "Alt") return;
      if (!keyNudgeRef.current) return;
      handOverNow();
      // A key the editor has already taken (Ctrl+Alt+P) is done: sent again, it would switch the preview off at once.
      if (event.defaultPrevented) return;
      // The handover drew the editor again and its key handlers were set anew, and a key already on its
      // way does not reach those: Delete or Escape right after the arrows would be lost. It is sent once
      // more, where it was going. Typing into a field goes on as it is.
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      event.stopImmediatePropagation();
      const again = new KeyboardEvent("keydown", event);
      (target ?? window).dispatchEvent(again);
      if (again.defaultPrevented) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!ARROW_KEYS.has(event.key)) return;
      arrowKeysDownRef.current.delete(event.key);
      if (arrowKeysDownRef.current.size || !keyNudgeRef.current) return;
      stopTimer();
      keyNudgeTimerRef.current = window.setTimeout(handOverNow, KEY_NUDGE_HANDOVER_MS);
    };
    const cancelPointerDrags = () => {
      const svg = svgRef.current;
      const stroke = freehandRef.current;
      if (stroke) {
        freehandRef.current = null;
        if (svg?.hasPointerCapture?.(stroke.pointerId)) svg.releasePointerCapture(stroke.pointerId);
        freehandLineRef.current?.setAttribute("points", "");
      }
      const dragged = pointerActionRef.current;
      if (dragged && svg?.hasPointerCapture?.(dragged.pointerId)) svg.releasePointerCapture(dragged.pointerId);
      setPointerAction(null);
    };
    const onBlur = () => {
      arrowKeysDownRef.current.clear();
      if (lastPointerRef.current) lastPointerRef.current = { ...lastPointerRef.current, altKey: false, shiftKey: false };
      setAltHeld(false);
      setBendHover(null);
      handOverNow();
      cancelPointerDrags();
    };
    const onVisibility = () => {
      if (document.visibilityState !== "visible") onBlur();
    };
    const onEscapeDrag = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (document.body.classList.contains("help-mode")) return;
      if (editorKeysHeld()) return;
      if (event.key === "Escape") {
        if (!freehandRef.current && !pointerActionRef.current) return;
        event.preventDefault();
        markEscapeHandled(event);
        cancelPointerDrags();
        return;
      }
      // While a sketch edit drag (copy, move, resize, rotate, bend, freehand) is in progress, mutating editor keys
      // (Undo/Redo, Delete, Cut/Paste/Duplicate, Rotate, Note, Command Palette) wait for the drag, as in the 3D view.
      const editDrag = Boolean(freehandRef.current || (pointerActionRef.current && pointerActionRef.current.kind !== "pan"));
      if (!editDrag || isTypingTarget(event.target)) return;
      const key = pressedKey(event);
      const shortcut = event.ctrlKey || event.metaKey;
      const mutatesSketch = event.key === "Delete" || event.key === "Backspace"
        || (shortcut && !event.altKey && ["z", "y", "c", "x", "v", "d", "a", "l", "i", "h", "g", "e", "k"].includes(key))
        || (!shortcut && !event.altKey && (key === "r" || key === "n"));
      if (mutatesSketch) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keydown", onEscapeDrag, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("pointerdown", handOverNow, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", cancelPointerDrags);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keydown", onEscapeDrag, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("pointerdown", handOverNow, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", cancelPointerDrags);
      document.removeEventListener("visibilitychange", onVisibility);
      stopTimer();
      // Leaving the sketch with a run still drawn here keeps it.
      handOverKeyNudgeRef.current();
    };
  }, []);
  // An external profile change (Undo button, async SVG/image import, MCP) invalidates any in-flight edit drag
  // snapshot so releasing the pointer cannot paste a stale copy or overwrite with stale coordinates.
  const prevProfileRef = useRef(profile);
  useLayoutEffect(() => {
    if (prevProfileRef.current === profile) return;
    prevProfileRef.current = profile;
    const svg = svgRef.current;
    const stroke = freehandRef.current;
    if (stroke) {
      freehandRef.current = null;
      if (svg?.hasPointerCapture?.(stroke.pointerId)) svg.releasePointerCapture(stroke.pointerId);
      freehandLineRef.current?.setAttribute("points", "");
    }
    const active = pointerActionRef.current;
    if (active && active.kind !== "pan") {
      if (svg?.hasPointerCapture?.(active.pointerId)) svg.releasePointerCapture(active.pointerId);
      setPointerAction(null);
    }
  }, [profile]);

  // Another selection or tool ends the run first.
  useEffect(() => {
    handOverKeyNudgeRef.current();
  }, [selected, selectedHandle, tool]);

  const hasKeyboardDrawing = Boolean(
    drawingOriginForKeyboard({
      tool,
      activePoint,
      arcPicks,
      pendingMeasurementStart,
      hasPointerAction: Boolean(pointerAction),
      hasTypedLine: Boolean(typedLine),
      hasCruisePrimitive: Boolean(cruisePrimitive),
    }),
  );
  useEffect(() => {
    if (hasKeyboardDrawing || !keyboardCursorRef.current) return;
    keyboardCursorRef.current = false;
    // An undo took away the line the arrow keys aimed: the pointer names the next spot again. A length being typed keeps their aim.
    if (!typedLine) hoverAtPointer(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the drawing by keys ends
  }, [hasKeyboardDrawing]);

  // A lock holds for one point or one drag, also while the view is dragged in between: the next line starts free.
  const axisLockScope = `${tool}|${activePoint ? `${activePoint.x},${activePoint.z}` : ""}|${pendingMeasurementStart ? `${pendingMeasurementStart.x},${pendingMeasurementStart.z}` : ""}|${panning ? "" : pointerAction?.kind ?? ""}`;
  useEffect(() => setAxisLock(null), [axisLockScope]);

  // Latest selection-snap data for mid-drag modifier toggles (Shift/Alt) without moving the pointer.
  const moveSnapRef = useRef<{ origins: Array<{ x: number; z: number }>; targets: Array<{ x: number; z: number }> } | null>(null);

  useEffect(() => {
    const drawingOrigin =
      !pointerAction && activePoint && ["line", "bezier", "smooth"].includes(tool)
        ? activePoint
        : !pointerAction && pendingMeasurementStart && tool === "measure"
        ? pendingMeasurementStart
        : null;
    const lockOrigin = pointerAction?.kind === "move-point" || pointerAction?.kind === "move-selection" || pointerAction?.kind === "bezier"
      ? pointerAction.origin
      : null;
    const syncShiftConstrain = (shiftKey: boolean, lock = axisLock) => {
      const pointer = lastPointerRef.current;
      if (!pointer) return;
      pointer.shiftKey = shiftKey;
      const point = pointFromEvent(pointer);
      if (!point) return;
      if (!keyboardCursorRef.current) {
        const hoverPoint = drawingOrigin ? drawTowards(drawingOrigin, pointer, point, shiftKey, lock) : point;
        if (drawingOrigin) wheelBaseRef.current = hoverPoint;
        setHover(drawingOrigin ? pointCarriedAlong(drawingOrigin, hoverPoint, wheelNudgeRef.current) : hoverPoint);
      }
      if (pointerAction) {
        // A point pressed but not yet dragged stays where it is under Shift too (#1801).
        const pressedOnly = pointerAction.kind === "move-point" && !pointerAction.dragging;
        if (lockOrigin && !pressedOnly) {
          let nextCurrent = dragTowards(lockOrigin, pointer, point, shiftKey, pointerAction.kind === "move-point" ? pointerAction.pointId : undefined, lock);
          let snappedTarget: { x: number; z: number } | null = null;
          const snapInfo = pointerAction.kind === "move-selection" ? moveSnapRef.current : null;
          if (pointerAction.kind === "move-selection" && snapInfo?.origins.length && !shiftKey && !lock && (!pointer.altKey || pointerAction.copy)) {
            const free = unsnappedPointFromEvent(pointer);
            const match = free
              ? snappedSelectionMove(snapInfo.origins, { x: free.x - pointerAction.origin.x, z: free.z - pointerAction.origin.z }, snapInfo.targets, REFERENCE_SNAP_PX * screenUnit)
              : null;
            if (match) {
              nextCurrent = { x: pointerAction.origin.x + match.delta.x, z: pointerAction.origin.z + match.delta.z };
              snappedTarget = match.target;
            }
          }
          wheelBaseRef.current = nextCurrent;
          setPointerAction((prev) => prev ? { ...prev, current: wheelNudgedPoint(prev, nextCurrent), ...(prev.kind === "move-selection" ? { snappedTarget } : {}) } as PointerAction : null);
        } else if (pointerAction.kind === "resize-selection") {
          setPointerAction((prev) => prev?.kind === "resize-selection" ? { ...prev, proportional: shiftKey } : prev);
        }
      }
    };
    const syncAltModifier = (altKey: boolean, shiftKey: boolean) => {
      setAltHeld(altKey);
      if (pointerAction?.kind === "resize-selection") {
        setPointerAction((prev) => prev?.kind === "resize-selection" ? { ...prev, fromCenter: altKey } : prev);
      }
      if (lastPointerRef.current) {
        const nextPointer = { clientX: lastPointerRef.current.clientX, clientY: lastPointerRef.current.clientY, altKey, shiftKey };
        lastPointerRef.current = nextPointer;
        if (altKey) updateBendHoverRef.current(nextPointer);
        else setBendHover(null);
        if (cruisePrimitive) {
          setCruiseSpot(dropPointFromEvent(nextPointer));
        } else if (!pointerAction || pointerAction.kind === "move-point" || pointerAction.kind === "move-selection" || pointerAction.kind === "bezier") {
          syncShiftConstrain(shiftKey);
        }
      } else if (!altKey) {
        setBendHover(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Shift") {
        syncShiftConstrain(true);
      } else if (event.key === "Alt") {
        syncAltModifier(true, event.shiftKey);
      }
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      // A dialog holds the keys, and behind the start page the sketch is not worked on (Antigravity, round 20).
      if (editorKeysHeld()) return;
      // In the presentation only the view's keys, and F and Home take the whole drawing, as no selection shows.
      if (presentation) {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (pressedKey(event) === "f" || event.key === "Home") resetView();
        else if (event.key === "+" || event.key === "=") zoomByButton(ZOOM_STEP_IN);
        else if (event.key === "-" || event.key === "_") zoomByButton(ZOOM_STEP_OUT);
        else return;
        event.preventDefault();
        return;
      }
      const pressedAxis = event.ctrlKey || event.metaKey || event.altKey ? null : axisLockForKey(pressedKey(event), false);
      if (pressedAxis && (drawingOrigin || lockOrigin)) {
        event.preventDefault();
        if (event.repeat) return;
        const nextLock = toggleAxisLock(axisLock, pressedAxis);
        setAxisLock(nextLock);
        syncShiftConstrain(event.shiftKey, nextLock);
        return;
      }
      // As in the 3D view: with nothing selected, Ctrl+arrows slide the sketch that way, a tenth of the
      // view a press (Shift: half).
      const panStep = !selected && !selectedHandle && !pointerAction ? viewArrowStep(event)?.pan : undefined;
      if (panStep && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setView((current) => {
          const height = workspace.depth / current.zoom;
          return {
            ...current,
            pan: {
              x: clamp(current.pan.x - panStep[0] * height, -board.width / 2, board.width / 2),
              z: clamp(current.pan.z + panStep[1] * height, -board.depth / 2, board.depth / 2),
            },
          };
        });
        return;
      }
      // With Shift only a digit that is typed counts (the French keyboard writes it so), not the sign on its key.
      const toolDigit = (event.shiftKey ? event.key : pressedDigit(event)) ?? "";
      const typingLength = !event.altKey && activePoint && !pointerAction && (tool === "line" || tool === "smooth") && /^[0-9.,<]$/.test(event.key);
      // Alt+digit and comma/period pick the snap step as in the 3D view (#748); while a line is drawn,
      // comma and period start its typed length instead.
      const nextSnap = typingLength ? null : snapGridForShortcut(event, snapGridOptions(workspace.units, workspace.customSnapGrids), snapRef.current);
      if (nextSnap) {
        event.preventDefault();
        chooseSnap(nextSnap);
        return;
      }
      if (event.ctrlKey || event.metaKey) return;
      // Alt only makes an arrow's step finer (below); every other key with Alt is not the sketch's. The arrows returned
      // here with Alt before they got there, so the fine step never came (Antigravity, round 20).
      if (event.altKey && !ARROW_KEYS.has(event.key)) return;
      if (typingLength) {
        event.preventDefault();
        const pointer = hoverRef.current;
        setTypedLine({
          length: event.key === "<" ? "" : event.key,
          angle: "",
          field: event.key === "<" ? "angle" : "length",
          sketchPos: pointer ? { x: (activePoint.x + pointer.x) / 2, z: (activePoint.z + pointer.z) / 2 } : activePoint,
        });
        return;
      }
      const keyboardDrawingOrigin = drawingOriginForKeyboard({
        tool,
        activePoint,
        arcPicks,
        pendingMeasurementStart,
        hasPointerAction: Boolean(pointerAction),
        hasTypedLine: Boolean(typedLine),
        hasCruisePrimitive: Boolean(cruisePrimitive),
      });
      if (pressedKey(event) === "f" && event.shiftKey) {
        event.preventDefault();
        focusSelection();
      } else if (pressedKey(event) === "f") {
        // As in the 3D view: F looks at the selection, and at the whole sketch when nothing is selected (#465).
        event.preventDefault();
        if (!focusSelection()) resetView();
      } else if (event.key === "Home") {
        event.preventDefault();
        resetView();
      } else if (event.key === "+" || event.key === "=") {
        // The 3D view's key steps; with Ctrl or Cmd (returned above) they stay the browser's page zoom.
        event.preventDefault();
        zoomByButton(ZOOM_STEP_IN);
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        zoomByButton(ZOOM_STEP_OUT);
      } else if (!activePoint && !pointerAction && SKETCH_EDIT_KEYS[toolDigit] && editSelectionByKey(SKETCH_EDIT_KEYS[toolDigit])) {
        event.preventDefault();
      } else if (onSelectTool && !activePoint && !pointerAction && SKETCH_TOOL_KEYS[toolDigit]) {
        // 1 to 5 pick the drawing tools in the order of the Draw group (#347, #2679). While a line is being drawn
        // the digits are its length (above), so they only come here when no line is in progress.
        event.preventDefault();
        onSelectTool(SKETCH_TOOL_KEYS[toolDigit]);
      } else if (!activePoint && !pointerAction && toolDigit === "8" && splitSelectionByKey()) {
        event.preventDefault();
      } else if (onToggleDrawSwitch && !activePoint && !pointerAction && SKETCH_SWITCH_KEYS[toolDigit]) {
        // 6 to 8 go on along the Draw group to its switches: Construction, From the middle, Split handles (#2679).
        event.preventDefault();
        if (!event.repeat) onToggleDrawSwitch(SKETCH_SWITCH_KEYS[toolDigit]);
      } else if (keyboardDrawingOrigin && ARROW_KEYS.has(event.key)) {
        // While a drawing tool has a pending next point, arrow keys steer the drawing cursor by the grid step
        // (Shift = larger step, Alt = fine step), and Enter places the point there (#2526).
        const step = keyboardNudgeStep(snap, event.shiftKey, keyboardNudgeCoarseFactor(workspace), event.altKey);
        const next = stepDrawingCursor(hoverRef.current, keyboardDrawingOrigin, event.key, step, reach.halfWidth, reach.halfDepth);
        if (!next) return;
        event.preventDefault();
        keyboardCursorRef.current = true;
        hoverRef.current = next;
        setHover(next);
      } else if (event.key === "Enter" && keyboardDrawingOrigin && keyboardCursorRef.current && canPlaceKeyboardCursor(hoverRef.current, keyboardDrawingOrigin)) {
        event.preventDefault();
        const cursor = hoverRef.current;
        if (tool === "arc") {
          const existing = profile.points.find((entry) => Math.hypot(entry.x - cursor.x, entry.z - cursor.z) < 0.0001);
          pickArcPoint(existing ? { x: existing.x, z: existing.z, pointId: existing.id } : cursor);
        } else if (tool === "bezier") {
          onPlanePoint(cursor, { handleIn: cursor, handleOut: cursor });
        } else {
          onPlanePoint(cursor);
        }
      } else if (tool === "select" && !pointerAction && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
        // Fine moves, as on the workplane: one grid step, or a coarser one with
        // Shift. What moves is the selection - points, the ends of lines, an image.
        const step = keyboardNudgeStep(snap, event.shiftKey, keyboardNudgeCoarseFactor(workspace), event.altKey);
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dz = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        if (!nudgeSketchSelection(dx, dz, false)) return;
        event.preventDefault();
        // Drawn here at once; the editor gets the whole run when the keys rest (#1930).
        nudgeSketchSelection(dx, dz);
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        syncShiftConstrain(false);
      } else if (event.key === "Alt") {
        syncAltModifier(false, event.shiftKey);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- editSelectionByKey and pickArcPoint are rebuilt from sketch state, which is listed
  }, [activePoint, arcPicks, axisLock, cruisePrimitive, focusSelection, onAddArc, onMoveHandle, onPlanePoint, onSetPointMode, onSetPointsMode, onCurveSegment, onCurveSegments, onStraightenSegment, onStraightenSegments, selectedLines, selectedCornerIds, canCurveLines, canStraightenLines, onSelectTool, onToggleDrawSwitch, onTransformPoints, onUpdateImage, pendingMeasurementStart, pointerAction, presentation, profile, reach.halfDepth, reach.halfWidth, screenUnit, chooseSnap, resetView, selected, selectedHandle, snap, tool, typedLine, workspace.customSnapGrids, workspace.depth, workspace.gridMajorInterval, workspace.units, workspace.width, board.depth, board.width]);

  const beginEntityDrag = (event: ReactPointerEvent<SVGElement>, action: PointerAction) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    capturePointer(svgRef.current, event.pointerId);
    startPointerAction(event, action);
  };

  const pressHandle = (event: ReactPointerEvent<SVGElement>, pointId: string, handle: "in" | "out", current: { x: number; z: number }) => {
    if (event.button === 1) {
      beginPan(event);
      return;
    }
    if (event.button === 0) setSelectedHandle({ pointId, handle });
    beginEntityDrag(event, { kind: "move-handle", pointerId: event.pointerId, pointId, handle, current, press: { x: event.clientX, y: event.clientY }, dragging: false, split: event.altKey });
  };

  const measurementLength = measurement ? Math.hypot(measurement.end.x - measurement.start.x, measurement.end.z - measurement.start.z) : 0;
  const measurementLabel = formatDimension(measurementLength, workspace.accuracy);
  // What the typed fields make of the next line: the angle left empty follows the pointer.
  const pointerAngle = activePoint && hover ? sketchLineAngle(activePoint, hover) : 0;
  const typedLineTarget = (() => {
    if (!typedLine || !activePoint) return null;
    const length = parseLengthMm(typedLine.length);
    if (!Number.isFinite(length) || length <= 0.001) return null;
    const typedAngle = typedLine.angle.trim() ? parseMeasurementInput(typedLine.angle) : pointerAngle;
    return Number.isFinite(typedAngle) ? sketchPolarPoint(activePoint, length, typedAngle) : null;
  })();
  const typedLineOffPlate = Boolean(typedLineTarget && !(Math.abs(typedLineTarget.x) <= reach.halfWidth + 1e-6 && Math.abs(typedLineTarget.z) <= reach.halfDepth + 1e-6));
  const commitTypedLine = () => {
    if (!typedLineTarget || typedLineOffPlate) return;
    setTypedLine(null);
    onPlanePoint(typedLineTarget);
    wheelNudgeRef.current = 0;
    wheelBaseRef.current = null;
  };
  const previewEnd = typedLineTarget ?? hover;
  // Where the locked axis runs through: the point drawn from, or where the drag started.
  const axisLockOrigin = !axisLock
    ? null
    : pointerAction?.kind === "move-point" || pointerAction?.kind === "move-selection" || pointerAction?.kind === "bezier"
    ? pointerAction.origin
    : !pointerAction && activePoint && ["line", "bezier", "smooth"].includes(tool)
    ? activePoint
    : !pointerAction && tool === "measure"
    ? pendingMeasurementStart
    : null;
  const previewLength = activePoint && previewEnd ? Math.hypot(previewEnd.x - activePoint.x, previewEnd.z - activePoint.z) : 0;
  const previewAngle = activePoint && previewEnd ? sketchLineAngle(activePoint, previewEnd) : 0;
  const previewLabel = `${formatDimension(previewLength, workspace.accuracy)}  ${Math.round(previewAngle * 10) / 10}°`;
  const labelOffset = 22 * screenUnit;
  const pointRadius = 5 * screenUnit;
  const controlPointRadius = 6 * screenUnit;
  const hoverPointRadius = 5 * screenUnit;
  const handleSize = 12 * screenUnit;
  const handleRadius = 2 * screenUnit;
  // Where the point under the pointer lies, and where a dragged point is right now (Discussion #1801). Hidden with
  // the other measurements, and while anything else is being dragged.
  const coordinateLabelPointId = !showMeasurements
    ? null
    : pointerAction?.kind === "move-point"
    ? pointerAction.pointId
    : pointerAction ? null : hoveredPointId;
  const coordinateLabelPoint = coordinateLabelPointId ? displayProfile.points.find((point) => point.id === coordinateLabelPointId) ?? null : null;
  // A turned picture (#216): its frame is the turned rectangle, the box round it only places the labels.
  const selectedImageCorners = selectedImage ? imageCorners(selectedImage) : null;
  const selectedImageBounds = selectedImageCorners ? {
    minX: Math.min(...selectedImageCorners.map((corner) => corner.x)),
    maxX: Math.max(...selectedImageCorners.map((corner) => corner.x)),
    minZ: Math.min(...selectedImageCorners.map((corner) => corner.z)),
    maxZ: Math.max(...selectedImageCorners.map((corner) => corner.z)),
  } : null;
  // While it turns, the picture shows only the arrow being dragged: no resize handles.
  const imageResizeHandles: Array<{ id: ResizeHandle; x: number; z: number }> = selectedImage && !selectedImage.locked && pointerAction?.kind !== "rotate-image" ? imageHandlePositions(selectedImage) : [];
  // The part of the plate on screen: lock badges stay inside it, so a locked picture can be unlocked zoomed in.
  const visibleWidth = svgSize.width > 0 ? svgSize.width * screenUnit : width;
  const visibleDepth = svgSize.height > 0 ? svgSize.height * screenUnit : depth;
  const plateView = { minX: pan.x - visibleWidth / 2, maxX: pan.x + visibleWidth / 2, minZ: pan.z - visibleDepth / 2, maxZ: pan.z + visibleDepth / 2 };
  // As far out as the 3D editor's arrows stand from the frame; the one being dragged follows the pointer.
  const rotateHandleGap = 22 * screenUnit;
  const imageRotateSpots = selectedImage && selectedImageCorners && !selectedImage.locked && !cropMode
    ? rotateHandleSpots(selectedImageCorners, selectedImage, rotateHandleGap, pointerAction?.kind === "rotate-image" ? { corner: pointerAction.corner, at: pointerAction.current } : undefined)
    : [];
  const imageTurnLabel = pointerAction?.kind === "rotate-image" && selectedImage ? turnReadout(selectedImage.rotation ?? 0) : null;
  const imageCalibration = calibration && selectedImage && calibration.imageId === selectedImage.id ? calibration : null;
  // The frame stands a little off the shape, so a corner handle never sits on the
  // corner point of a rectangle and hides behind it (#168).
  const selectionFrameGap = handleSize;
  const selectionFrame = selectedGeometryBounds ? {
    minX: selectedGeometryBounds.minX - selectionFrameGap,
    maxX: selectedGeometryBounds.maxX + selectionFrameGap,
    minZ: selectedGeometryBounds.minZ - selectionFrameGap,
    maxZ: selectedGeometryBounds.maxZ + selectionFrameGap,
  } : null;
  const selectionResizeHandles: Array<{ id: ResizeHandle; x: number; z: number; grab: { x: number; z: number } }> = selectedGeometryBounds && selectionFrame && pointerAction?.kind !== "rotate-selection" ? ([
    // Corners stretch both ways (Shift keeps the proportions), the sides one way only (#168).
    { id: "nw", x: selectionFrame.minX, z: selectionFrame.minZ },
    { id: "n", x: selectedGeometryBounds.cx, z: selectionFrame.minZ },
    { id: "ne", x: selectionFrame.maxX, z: selectionFrame.minZ },
    { id: "e", x: selectionFrame.maxX, z: selectedGeometryBounds.cz },
    { id: "se", x: selectionFrame.maxX, z: selectionFrame.maxZ },
    { id: "s", x: selectedGeometryBounds.cx, z: selectionFrame.maxZ },
    { id: "sw", x: selectionFrame.minX, z: selectionFrame.maxZ },
    { id: "w", x: selectionFrame.minX, z: selectedGeometryBounds.cz },
  ] as Array<{ id: ResizeHandle; x: number; z: number }>).map((handle) => ({
    ...handle,
    // How far the handle stands off the edge it moves; taken off the pointer while dragging.
    grab: {
      x: handle.id.includes("w") ? -selectionFrameGap : handle.id.includes("e") ? selectionFrameGap : 0,
      z: handle.id.includes("n") ? -selectionFrameGap : handle.id.includes("s") ? selectionFrameGap : 0,
    },
  })) : [];
  // Dimensions of the selected line, or of the lines meeting at the selected point.
  // Each label starts just off its segment; one that would cover a label placed
  // before it moves further out along its extension lines until it is clear.
  const placedPills: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  const dimensionLayouts = displayProfile.segments.filter((segment) => !showMeasurements ? false : selected?.kind === "segment"
    ? segment.id === selected.id
    : selectedPoint ? segment.startId === selectedPoint.id || segment.endId === selectedPoint.id : false,
  ).flatMap((segment) => {
    const dimension = segmentDimension(segment, pointById);
    const start = pointById.get(segment.startId);
    const end = pointById.get(segment.endId);
    if (!dimension || !start || !end) return [];
    const preferred = outwardNormal(dimension.midpoint, dimension.tangent, closedEdges, profileCentroid, 2 * screenUnit);
    if (!preferred) return [];
    const curved = (segment.kind ?? "line") !== "line" && Boolean(start.handleOut && end.handleIn);
    const label = formatDimension(dimension.length, workspace.accuracy);
    const pill = dimensionPillSize(label, screenUnit, 18);
    const anchor = curved ? dimension.midpoint : { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
    // Far enough out that the level pill clears the segment it measures.
    const pillReach = Math.abs(preferred.x) * pill.width / 2 + Math.abs(preferred.z) * pill.height / 2;
    const baseOffset = Math.max(34 * screenUnit, pillReach + 14 * screenUnit);
    const gap = 4 * screenUnit;
    const overshoot = 10 * screenUnit;
    // Where the dimension runs: both ends of a line, or points along a curve, each
    // with the normal there on the chosen side, so a curve's dimension follows it.
    type Vector = { x: number; z: number };
    const curvePoints = curved && start.handleOut && end.handleIn
      ? Array.from({ length: 33 }, (_, index) => cubicPoint(start, start.handleOut!, end.handleIn!, end, index / 32))
      : null;
    const samplesFor = (normal: Vector): Array<{ point: Vector; normal: Vector }> => {
      if (!curvePoints) return [{ point: start, normal }, { point: end, normal }];
      const side = -dimension.tangent.z * normal.x + dimension.tangent.x * normal.z >= 0 ? 1 : -1;
      return curvePoints.map((point, index) => {
        const before = curvePoints[Math.max(0, index - 1)];
        const after = curvePoints[Math.min(curvePoints.length - 1, index + 1)];
        const length = Math.hypot(after.x - before.x, after.z - before.z);
        return {
          point,
          normal: length > 1e-9 ? { x: (-(after.z - before.z) / length) * side, z: ((after.x - before.x) / length) * side } : normal,
        };
      });
    };
    // How badly a side is obstructed: sketch lines crossed by the extension lines
    // (and the midpoint's), and a curve offset past its own centre, which turns the
    // dimension inside out - a small hole has no room for a dimension inside it.
    const obstruction = (normal: Vector) => {
      const samples = samplesFor(normal);
      const rays = [samples[0], { point: anchor, normal }, samples[samples.length - 1]].map(({ point, normal: direction }) => [
        { x: point.x + direction.x * gap, z: point.z + direction.z * gap },
        { x: point.x + direction.x * (baseOffset + overshoot), z: point.z + direction.z * (baseOffset + overshoot) },
      ]);
      let crossings = 0;
      rays.forEach(([from, to]) => allEdges.forEach((edge) => {
        if (segmentsCross(from, to, edge.from, edge.to)) crossings += 1;
      }));
      const inverted = samples.slice(1).some((sample, index) => {
        const previous = samples[index];
        const along = { x: sample.point.x - previous.point.x, z: sample.point.z - previous.point.z };
        const offsetAlong = {
          x: along.x + (sample.normal.x - previous.normal.x) * baseOffset,
          z: along.z + (sample.normal.z - previous.normal.z) * baseOffset,
        };
        return along.x * offsetAlong.x + along.z * offsetAlong.z < 0;
      });
      return crossings + (inverted ? 1000 : 0);
    };
    const opposite = { x: -preferred.x, z: -preferred.z };
    const preferredObstruction = obstruction(preferred);
    const normal = preferredObstruction > 0 && obstruction(opposite) < preferredObstruction ? opposite : preferred;
    const padding = 3 * screenUnit;
    const pillRect = (distance: number) => {
      const x = anchor.x + normal.x * distance;
      const z = anchor.z + normal.z * distance;
      return { minX: x - pill.width / 2 - padding, maxX: x + pill.width / 2 + padding, minZ: z - pill.height / 2 - padding, maxZ: z + pill.height / 2 + padding };
    };
    const overlaps = (rect: ReturnType<typeof pillRect>) =>
      placedPills.some((other) => rect.minX < other.maxX && rect.maxX > other.minX && rect.minZ < other.maxZ && rect.maxZ > other.minZ);
    let offset = baseOffset;
    for (let guard = 0; guard < 60 && overlaps(pillRect(offset)); guard += 1) offset += 4 * screenUnit;
    placedPills.push(pillRect(offset));
    const labelPosition = { x: anchor.x + normal.x * offset, z: anchor.z + normal.z * offset };
    const samples = samplesFor(normal);
    return [{ segment, label, pill, offset, labelPosition, samples, curved }];
  });
  // The angle at a corner, drawn as an arc between its two lines with the degrees beside it.
  const angleDisplay = (corner: SketchCorner) => {
    const lengths = [corner.before.far, corner.after.far].map((far) => Math.hypot(far.x - corner.point.x, far.z - corner.point.z));
    const radius = Math.max(8 * screenUnit, Math.min(34 * screenUnit, Math.min(...lengths) * 0.4));
    const steps = 28;
    const arc = Array.from({ length: steps + 1 }, (_, index) => {
      const angle = corner.startAngle + (corner.sweep * index) / steps;
      return { x: corner.point.x + Math.cos(angle) * radius, z: corner.point.z + Math.sin(angle) * radius };
    });
    const middle = corner.startAngle + corner.sweep / 2;
    const rounded = Math.round(corner.degrees * 10) / 10;
    const label = `${rounded}°`;
    const pill = dimensionPillSize(label, screenUnit, 18);
    const reach = radius + Math.max(pill.width, pill.height) / 2 + 6 * screenUnit;
    return {
      corner,
      arc,
      label,
      pill,
      labelPosition: { x: corner.point.x + Math.cos(middle) * reach, z: corner.point.z + Math.sin(middle) * reach },
    };
  };
  // The selected corner, and the corners at the far ends of its two lines: moving the point
  // changes all three angles, so all three are shown and can be typed (#149).
  const cornerAngles = (() => {
    if (!showMeasurements || !selectedPoint) return [];
    const corner = sketchCornerAt(displayProfile, selectedPoint.id);
    if (!corner) return [];
    const neighbours = [corner.before.far, corner.after.far]
      .map((far) => sketchCornerAt(displayProfile, far.id))
      .filter((entry): entry is SketchCorner => Boolean(entry));
    return [{ ...angleDisplay(corner), primary: true }, ...neighbours.map((entry) => ({ ...angleDisplay(entry), primary: false }))];
  })();
  // The corner whose angle is being typed, for the line that will turn.
  const editingCorner = editingAngle ? sketchCornerAt(displayProfile, editingAngle.pointId) : null;
  // The corners of the bodies shown underneath, in sketch coordinates: where a point snaps to them.
  const referenceSnapPoints = useMemo(() => {
    const points: Array<{ x: number; z: number }> = [];
    // Parts that are not shown are not snapped to either: a point would jump to something invisible.
    if (partsHidden) return points;
    referenceShapes.filter((shape) => !shape.hidden).forEach((shape) => {
      const slice = referenceSlices?.[shape.id];
      if (slice) {
        // A loop, not a spread: a section through a large mesh gives more points than a call takes (Antigravity, round 32).
        for (const point of svgPathPoints(slice)) points.push(point);
        return;
      }
      const footprint = referenceFootprints.get(shape.id);
      // An outline made from the body's own mesh stands in the plate's coordinates already.
      const turn = (point: { x: number; z: number }) => (footprint?.world ? point : rotateAround(point, referenceShapeTurn(shape), shape.x, shape.z));
      const halfWidth = shape.width / 2;
      const halfDepth = shape.depth / 2;
      const local = footprint?.outlineD
        ? svgPathPoints(footprint.outlineD)
        : isRoundReference(shape)
          ? [{ x: shape.x, z: shape.z }, { x: shape.x - halfWidth, z: shape.z }, { x: shape.x + halfWidth, z: shape.z }, { x: shape.x, z: shape.z - halfDepth }, { x: shape.x, z: shape.z + halfDepth }]
          : rectangleReferencePoints(shape.x, shape.z, halfWidth, halfDepth);
      for (const point of local) points.push(turn(point));
    });
    // Rounded, so a corner at 0 is 0 and not 7e-15.
    return points.map((point) => ({ x: Number(point.x.toFixed(4)) || 0, z: Number(point.z.toFixed(4)) || 0 }));
  }, [partsHidden, referenceFootprints, referenceShapes, referenceSlices]);
  // Where construction lines cross other lines (#229): a point snaps there like to a corner of a body underneath.
  // While a drag runs, ownSnapPoints is unused (move-selection uses moveSnap, move-point uses movingPointSnapTargets,
  // and resize/rotate/handle/bend drags snap to the grid only), so it stays on `profile` instead of being worked out
  // again at every pointer move. Only move-point can shift a construction-line crossing while snapping to crossings.
  const snapSourceProfile = pointerAction ? profile : displayProfile;
  const crossingSourceProfile = pointerAction?.kind === "move-point" ? displayProfile : snapSourceProfile;
  const crossingSnapPoints = useMemo(
    () => constructionCrossings(crossingSourceProfile).map((point) => ({ x: Number(point.x.toFixed(4)) || 0, z: Number(point.z.toFixed(4)) || 0 })),
    [crossingSourceProfile],
  );
  // The middles of the sketch's own lines and the centres of its circles (#624).
  const ownSnapPoints = useMemo(() => sketchSnapPoints(snapSourceProfile), [snapSourceProfile]);
  const snapTargets = useMemo(() => [...referenceSnapPoints, ...crossingSnapPoints, ...ownSnapPoints], [crossingSnapPoints, ownSnapPoints, referenceSnapPoints]);
  const hoverOnReference = !hover ? false
    : !pointerAction
      ? snapTargets.some((point) => point.x === hover.x && point.z === hover.z)
    : pointerAction.kind === "move-point"
      ? referenceSnapPoints.some((point) => point.x === hover.x && point.z === hover.z)
        || crossingSnapPoints.some((point) => point.x === hover.x && point.z === hover.z)
        || movingPointSnapTargets(movingSnap, displayProfile, pointerAction.pointId).some((point) => point.x === hover.x && point.z === hover.z)
    : false;
  // What the middle of a moved selection snaps to (#1236), worked out once as the move starts.
  // Helping lines to the points the drawn or dragged point is level with, or straight above or below (Discussion #1782).
  const alignSubject = pointerAction?.kind === "move-point"
    ? displayProfile.points.find((point) => point.id === pointerAction.pointId) ?? null
    : !pointerAction && ["line", "bezier", "smooth"].includes(tool) ? hover : null;
  const alignGuides: { from: { x: number; z: number }; to: { x: number; z: number } }[] = [];
  if (alignSubject) {
    const own = pointerAction?.kind === "move-point" ? pointerAction.pointId : null;
    let level: SketchPoint | null = null;
    let plumb: SketchPoint | null = null;
    displayProfile.points.forEach((point) => {
      if (point.id === own) return;
      const dx = Math.abs(point.x - alignSubject.x);
      const dz = Math.abs(point.z - alignSubject.z);
      if (dz < 1e-6 && dx > 1e-6 && (!level || dx < Math.abs(level.x - alignSubject.x))) level = point;
      if (dx < 1e-6 && dz > 1e-6 && (!plumb || dz < Math.abs(plumb.z - alignSubject.z))) plumb = point;
    });
    [level, plumb].forEach((point: SketchPoint | null) => {
      if (point) alignGuides.push({ from: { x: point.x, z: point.z }, to: { x: alignSubject.x, z: alignSubject.z } });
    });
  }
  const movingStartPoints = pointerAction?.kind === "move-selection" ? pointerAction.startPoints : null;
  const copyingSelection = pointerAction?.kind === "move-selection" && Boolean(pointerAction.copy);
  const moveSnap = useMemo(() => {
    if (!movingStartPoints) return null;
    return {
      origins: movingSelectionSnapOrigins(profile, movingStartPoints),
      targets: [...referenceSnapPoints, ...selectionSnapTargets(profile, new Set(copyingSelection ? [] : movingStartPoints.map((point) => point.id)))],
    };
  }, [copyingSelection, movingStartPoints, profile, referenceSnapPoints]);
  moveSnapRef.current = moveSnap;
  const moveSnapTarget = pointerAction?.kind === "move-selection" ? pointerAction.snappedTarget ?? null : null;
  const [cruiseSpot, setCruiseSpot] = useState<{ point: { x: number; z: number }; snapped: boolean } | null>(null);
  useEffect(() => {
    if (!cruisePrimitive) setCruiseSpot(null);
  }, [cruisePrimitive]);
  const cruisePreviewPaths = useMemo(() => {
    if (!cruisePrimitive || !cruiseSpot) return [];
    let count = 0;
    const start = sketchPrimitiveStartSize(cruisePrimitive, workspace.shapeCustomizations);
    const geom = sketchPrimitiveGeometry(
      cruisePrimitive,
      cruiseSpot.point,
      (prefix) => `cruise-${prefix}-${count++}`,
      start.size,
      { ...primitiveOptions, depth: start.depth },
    );
    return orderedPaths({ points: geom.points, segments: geom.segments }).map((path) => pathData(path));
  }, [cruisePrimitive, cruiseSpot, primitiveOptions, workspace.shapeCustomizations]);
  // A shape dragged in from the Shapes menu lands with its middle on a point of the sketch too, its ends and
  // corners among them (#1236), and the ring shows where while it is dragged. Alt drops it on the grid.
  const dropPointFromEvent = (event: { clientX: number; clientY: number; altKey: boolean }) => {
    const local = unsnappedPointFromEvent(event);
    if (!local) return null;
    if (!event.altKey) {
      const ends = profile.points.map((point) => ({ x: Number(point.x.toFixed(4)) || 0, z: Number(point.z.toFixed(4)) || 0 }));
      const target = snappedSelectionTarget(local, { x: 0, z: 0 }, [...snapTargets, ...ends], REFERENCE_SNAP_PX * screenUnit);
      if (target) return { point: target, snapped: true };
    }
    const point = pointFromEvent(event);
    return point ? { point, snapped: snapTargets.some((target) => target.x === point.x && target.z === point.z) } : null;
  };

  const sketchColorStyle = sketchSheetColors(workspace) as CSSProperties;

  // The lines' and points' own handlers, the latest of them each time the sketch is drawn (see SketchEntityShapes).
  entityEvents.current = {
    segmentPointerMove: (event, segment) => {
      if (tool !== "refine") return;
      const target = pointFromEvent(event);
      const start = pointById.get(segment.startId);
      const end = pointById.get(segment.endId);
      if (!target || !start || !end) return;
      setRefinePreview({ segmentId: segment.id, placement: closestPointOnSketchSegment(segment, start, end, target) });
    },
    segmentPointerLeave: (segment) => {
      if (tool === "refine") setRefinePreview((current) => current?.segmentId === segment.id ? null : current);
    },
    segmentPointerDown: (event, segment) => {
      // On to the plate (handlePlanePointerDown), which sets the next point of what is being drawn.
      if (event.button === 0 && drawingOn) return;
      const point = pointFromEvent(event);
      event.preventDefault();
      event.stopPropagation();
      if (event.button === 1) beginPan(event);
      else if (mirrorPicking && event.button === 0 && onMirror) {
        onMirror({ segmentId: segment.id });
        closeMirror();
      }
      else if (relatePicking && event.button === 0 && onRelateLine && relateSegmentId) {
        // The selected line itself only gets the hint, and the pick stays open for another line.
        onRelateLine(relateSegmentId, segment.id, relatePicking);
        if (segment.id !== relateSegmentId) setRelatePicking(null);
      }
      else if (event.button === 0 && tool === "erase") onDeleteSegment(segment.id);
      else if (event.button === 0 && tool === "refine" && point) {
        const start = pointById.get(segment.startId);
        const end = pointById.get(segment.endId);
        if (start && end) {
          const placement = closestPointOnSketchSegment(segment, start, end, point);
          onInsertPoint(segment.id, placement.point, placement.amount);
        }
      }
      else if (event.button === 0 && canHoverBend && event.altKey && !event.shiftKey && !sketchAltDragCopies(selected, segment.id)) {
        linePressRef.current = null;
        const start = pointById.get(segment.startId);
        const end = pointById.get(segment.endId);
        const raw = unsnappedPointFromEvent(event);
        if (start && end && raw) {
          const pointReach = BEND_POINT_PRIORITY_PX * screenUnit;
          const nearPoint = profile.points.some((entry) => Math.hypot(entry.x - raw.x, entry.z - raw.z) <= pointReach);
          if (!nearPoint && canBendSketchSegment(profile, segment.id)) {
            const hit = bendPointOnSegment(segment, start, end, raw);
            onSelectSegment(segment.id);
            setBendHover(null);
            beginEntityDrag(event, {
              kind: "bend-segment",
              pointerId: event.pointerId,
              segmentId: segment.id,
              amount: hit.t,
              current: point ?? raw,
              press: { x: event.clientX, y: event.clientY },
              dragging: false,
            });
          } else {
            onSelectSegment(segment.id);
          }
        }
      }
      else if (event.button === 0 && tool === "select" && point && !event.shiftKey && !event.altKey && linePressRef.current?.id === segment.id
        && event.timeStamp - linePressRef.current.at < SKETCH_DOUBLE_CLICK_MS
        && Math.hypot(event.clientX - linePressRef.current.x, event.clientY - linePressRef.current.y) <= SKETCH_DOUBLE_CLICK_PIXELS) {
        // A double click on a line adds a point there (#593), as a click with Add or Remove Points does.
        linePressRef.current = null;
        const start = pointById.get(segment.startId);
        const end = pointById.get(segment.endId);
        if (start && end) {
          const placement = closestPointOnSketchSegment(segment, start, end, point);
          onInsertPoint(segment.id, placement.point, placement.amount);
        }
      }
      else if (event.button === 0 && tool === "select" && event.shiftKey) {
        onToggleSelect({ kind: "segment", id: segment.id });
      }
      else if (event.button === 0 && tool === "select" && point) {
        linePressRef.current = event.altKey ? null : { id: segment.id, x: event.clientX, y: event.clientY, at: event.timeStamp };
        // A line is moved by its two ends; one that belongs to a larger
        // selection moves all of it. The line is selected as it is grabbed.
        const moving = new Set(sketchSegmentDragPointIds(profile, selected, segment.id));
        const inSelection = selected?.kind === "multiple" && selected.segmentIds.includes(segment.id);
        if (!inSelection) onSelectSegment(segment.id);
        const startPoints = profile.points
          .filter((entry) => moving.has(entry.id))
          .map((entry) => ({ ...entry, handleIn: entry.handleIn ? { ...entry.handleIn } : undefined, handleOut: entry.handleOut ? { ...entry.handleOut } : undefined }));
        const copy = event.altKey && sketchAltDragCopies(selected, segment.id) ? copySketchSelection(profile, selected) ?? undefined : undefined;
        beginEntityDrag(event, { kind: "move-selection", pointerId: event.pointerId, origin: point, current: point, startPoints, startImages: inSelection ? sketchSelectionMoveImages(profile, selected) : undefined, copy });
      } else if (event.button === 0) onSelectSegment(segment.id);
    },
    pointPointerEnter: (point) => setHoveredPointId(point.id),
    pointPointerLeave: (point) => setHoveredPointId((current) => current === point.id ? null : current),
    pointDoubleClick: (_event, point) => {
      // A double click on the last point ends the chain (#520).
      if (onFinishLine && activePointId === point.id && isChainDrawingTool(tool)) onFinishLine();
    },
    pointPointerDown: (event, point) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.button === 1) {
        beginPan(event);
      } else if (event.button === 0 && tool === "arc") {
        // An end on an existing point joins it; as the third click it only gives the bend.
        pickArcPoint({ x: point.x, z: point.z, pointId: point.id });
      } else if (event.button === 0 && (tool === "erase" || tool === "refine")) {
        onDeletePoint(point.id);
      } else if (event.button === 0 && tool === "select" && event.shiftKey) {
        // No drag here: Shift only changes what is selected.
        onToggleSelect({ kind: "point", id: point.id });
      } else if (event.button === 0 && tool === "select") {
        onPointPress(point.id);
        beginEntityDrag(event, { kind: "move-point", pointerId: event.pointerId, pointId: point.id, origin: { x: point.x, z: point.z }, current: { x: point.x, z: point.z }, press: { x: event.clientX, y: event.clientY }, dragging: false, toggle: event.altKey });
      } else if (event.button === 0 && tool === "bezier" && activePointId !== point.id) {
        // A Bezier side may start or end on a point that is already there, and pulling handles out of it works as on empty plane (#635).
        beginEntityDrag(event, { kind: "bezier", pointerId: event.pointerId, origin: { x: point.x, z: point.z }, current: { x: point.x, z: point.z } });
      } else if (event.button === 0) {
        onPointPress(point.id);
      }
    },
  };
  return (
    <main className="sketch-workspace-stage" style={sketchColorStyle}>
      {onOperationChange ? (
        <div ref={badgeRef} className="sketch-mode-badge switchable" title={t("sketch.operationHint")}>
          {/* All three in view, one click apart (Discussion #3091). */}
          <div className="sketch-operation-switch" role="group" aria-label={t("sketch.operationHint")}>
            {(["extrude", "revolve", "sweep"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={operation === kind}
                title={t(kind === "revolve" ? "sketch.modeBadgeRevolve" : kind === "sweep" ? "sketch.modeBadgeSweep" : "sketch.modeBadgeExtrude")}
                onClick={(event) => {
                  // A mouse or finger hands the keys back, so Enter finishes the line and does not press this again.
                  if (event.detail > 0) event.currentTarget.blur();
                  onOperationChange(kind);
                }}
              >
                {t(kind === "revolve" ? "sketch.switchRevolve" : kind === "sweep" ? "sketch.switchSweep" : "sketch.switchExtrude")}
              </button>
            ))}
          </div>
          {operation === "extrude" && onExtrudeHeightChange && !presentation ? (
            <ExtrudeHeightField height={extrudeHeight} workspace={workspace} onChange={onExtrudeHeightChange} />
          ) : null}
          {operation === "sweep" && onSweepAnchorChange ? (
            <select
              aria-label={t("sketch.sweepAnchorHint")}
              title={t("sketch.sweepAnchorHint")}
              value={profile.sweepAnchor ?? "center"}
              onChange={(event) => onSweepAnchorChange(event.target.value as SweepAnchor)}
            >
              <option value="center">{t("sketch.sweepAnchorCenter")}</option>
              <option value="left">{t("sketch.sweepAnchorLeft")}</option>
              <option value="right">{t("sketch.sweepAnchorRight")}</option>
            </select>
          ) : null}
          {operation === "sweep" && onSweepEndSizeChange ? (
            <SweepEndSizeField key={profile.sweepEndSize ?? 100} size={profile.sweepEndSize ?? 100} onChange={onSweepEndSizeChange} />
          ) : null}
        </div>
      ) : (
        <div className="sketch-mode-badge">{modeBadge ? modeBadge : operation === "revolve" ? t("sketch.modeBadgeRevolve") : operation === "sweep" ? t("sketch.modeBadgeSweep") : t("sketch.modeBadge")}</div>
      )}
      {axisLock && axisLockOrigin ? <div className={`axis-lock-badge axis-${axisLock}`} role="status">{t("axisLock.badge", { axis: axisLock.toUpperCase() })}</div> : null}
      {operation === "revolve" ? <SketchRevolvePreview positions={revolvePreviewPositions} mouseScheme={workspace.mouseScheme} /> : null}
      <div
        ref={cameraBarMove.panelRef}
        className={`camera-controls sketch-camera-controls ${cameraBarCollapsed ? "collapsed" : ""} ${cameraBarMove.dragging ? "moving" : ""}`}
        style={cameraBarMove.style}
        aria-label={t("sketch.viewControls")}
        data-help-section="cameraBar"
        {...cameraBarPeek.barProps}
      >
        <CameraBarHandle move={cameraBarMove} collapsed={cameraBarCollapsed || cameraBarPeek.peeking} showName={cameraBarCollapsed} name={t("camera.controls")} showLabel={t("camera.show")} hideLabel={t("camera.hide")} onToggle={() => cameraBarPeek.toggle(() => setCameraBarCollapsed((folded) => !folded))} />
        {cameraBarCollapsed ? null : (<>
        {barShows("home") || barShows("focus") || barShows("scrollbars") ? <div className="camera-group">
          {barShows("home") ? <button data-tool-card="view-home" aria-label={t("sketch.resetView")} aria-keyshortcuts="Home" title={t("camera.shortcut", { label: t("sketch.resetView"), keys: comboLabel("Home") })} onClick={resetView}><Home size={24} strokeWidth={2.25} /></button> : null}
          {barShows("focus") ? <button
            data-tool-card="view-focus"
            aria-label={t("camera.focusSelection")}
            aria-keyshortcuts="F Shift+F"
            title={t("camera.shortcut", { label: t("camera.focusSelection"), keys: "F" })}
            // As F does: with nothing selected the whole sketch, never a greyed-out button (#1082).
            onClick={() => {
              if (!focusSelection()) resetView();
            }}
          >
            <Crosshair size={24} strokeWidth={2.25} />
          </button> : null}
          {barShows("scrollbars") ? <button
            className={scrollbarsOn ? "active" : ""}
            data-tool-card="view-scrollbars"
            aria-label={scrollbarsOn ? t("camera.hideScrollbars") : t("camera.showScrollbars")}
            title={scrollbarsOn ? t("camera.hideScrollbars") : t("camera.showScrollbars")}
            aria-pressed={scrollbarsOn}
            onClick={toggleScrollbars}
          >
            <ViewScrollbarsIcon size={24} strokeWidth={2.15} aria-hidden="true" />
          </button> : null}
        </div> : null}
        {barShows("zoomIn") || barShows("zoomOut") ? <div className="camera-group">
          {barShows("zoomIn") ? <button data-tool-card="view-zoom-in" aria-label={t("sketch.zoomIn")} aria-keyshortcuts="+" title={t("camera.shortcut", { label: t("sketch.zoomIn"), keys: "+" })} onClick={() => zoomByButton(ZOOM_STEP_IN)}><Plus size={28} strokeWidth={2.15} /></button> : null}
          {barShows("zoomOut") ? <button data-tool-card="view-zoom-out" aria-label={t("sketch.zoomOut")} aria-keyshortcuts="-" title={t("camera.shortcut", { label: t("sketch.zoomOut"), keys: "−" })} onClick={() => zoomByButton(ZOOM_STEP_OUT)}><Minus size={28} strokeWidth={2.15} /></button> : null}
        </div> : null}
        <div className="camera-group">
          {barShows("tape") ? <button
            className={tool === "measure" ? "active" : ""}
            data-tool-card="view-tape"
            aria-label={t("camera.tapeTools")}
            title={t("camera.tapeTools")}
            aria-pressed={tool === "measure"}
            onClick={onMeasureTool}
          >
            <RulerDimensionLine size={26} strokeWidth={2.2} aria-hidden="true" />
          </button> : null}
          <button
            className={showMeasurements ? "active" : ""}
            data-tool-card="view-sketch-measurements"
            aria-label={t("sketch.showMeasurements")}
            title={t("sketch.showMeasurements")}
            aria-pressed={showMeasurements}
            onClick={toggleMeasurements}
          >
            <Ruler size={26} strokeWidth={2.2} aria-hidden="true" />
          </button>
          {onToggleReferenceEdges ? (
            <button
              className={partEdgesShown ? "active" : ""}
              data-tool-card="view-sketch-part-edges"
              aria-label={t(partsHidden ? "sketch.partsHidden" : partEdgesShown ? "sketch.showPartEdges" : "sketch.partsOutlinesOnly")}
              title={t(partsHidden ? "sketch.partsHidden" : partEdgesShown ? "sketch.showPartEdges" : "sketch.partsOutlinesOnly")}
              aria-pressed={partEdgesShown}
              data-parts={partsHidden ? "hidden" : partEdgesShown ? "edges" : "outlines"}
              onClick={togglePartEdges}
            >
              <Layers size={26} strokeWidth={2.2} aria-hidden="true" style={partsHidden ? { opacity: 0.35 } : undefined} />
            </button>
          ) : null}
          {barShows("detail") ? <DetailLevelControl
            view="sketch"
            sources={{
              notes: { on: Boolean(notesVisible), turnOn: () => onToggleNotes?.() },
              partEdges: { on: Boolean(showReferenceEdges), turnOn: () => onToggleReferenceEdges?.() },
              measurements: { on: measurementsOn, turnOn: toggleMeasurements },
              grid: { on: workspace.showGrid, turnOn: () => onShowGrid?.() },
            }}
          /> : null}
        </div>
        {onNoteTool && onToggleNotes && (barShows("note") || barShows("noteVisible")) ? (
          <div className="camera-group note-control-group" role="group" aria-label={t("visibility.notes")}>
            {barShows("note") ? <button className={noteMode ? "active" : ""} data-tool-card="view-note" aria-label={t("editor.tool.note")} aria-pressed={noteMode} title={t("editor.tool.note")} onClick={onNoteTool}>
              <ToolbarNoteIcon />
            </button> : null}
            {barShows("noteVisible") ? <button
              className={`note-visibility-button ${notesShown ? "" : "active"}`}
              data-tool-card="view-note-visible"
              aria-label={t("visibility.notes")}
              aria-pressed={!notesShown}
              title={noteCount > 0 ? `${t("visibility.notes")} (${noteCount})` : t("visibility.notes")}
              disabled={noteCount === 0}
              onClick={onToggleNotes}
            >
              {notesShown ? <Eye size={22} strokeWidth={2.1} aria-hidden="true" /> : <EyeOff size={22} strokeWidth={2.1} aria-hidden="true" />}
              {!notesShown && noteCount > 0 ? <span className="visibility-hidden-badge note-hidden-badge" aria-hidden="true">{noteCount}</span> : null}
            </button> : null}
          </div>
        ) : null}
        </>)}
      </div>
      <section ref={wrapRef} className="sketch-plate-wrap" aria-label={t("aria.sketchPlate")}>
        <svg
          ref={svgRef}
          className={`sketch-plate tool-${tool} ${pointerAction?.kind === "pan" ? "panning" : ""} ${noteMode ? "note-mode" : ""} ${canHoverBend && altHeld && bendHover ? "bend-ready" : ""} ${pointerAction?.kind === "bend-segment" ? "bending" : ""}`}
          viewBox={`${pan.x - width / 2} ${pan.z - depth / 2} ${width} ${depth}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDownCapture={handlePanPointerDownCapture}
          onPointerDown={handlePlanePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(event) => {
            if (endFreehand(event, true)) return;
            endChainOnRightRelease(event);
            finishPointerAction(event);
          }}
          onPointerCancel={(event) => {
            endFreehand(event, false);
            // A cancelled drag is dropped, nothing written; another pointer's cancel leaves it alone (Antigravity, round 28).
            if (pointerActionRef.current?.pointerId !== event.pointerId) return;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
            setPointerAction(null);
          }}
          onLostPointerCapture={(event) => {
            endFreehand(event, false);
            if (pointerActionRef.current?.pointerId !== event.pointerId) return;
            setPointerAction(null);
          }}
          onPointerLeave={() => {
            lastPointerRef.current = null;
            if (!pointerAction && !keyboardCursorRef.current) setHover(null);
            setRefinePreview(null);
            setBendHover(null);
            setCruiseSpot(null);
          }}
          onWheel={handleWheel}
          onDoubleClick={(event) => {
            // A double click on the empty plate, with nothing selected, slides the view so that the spot comes to the middle.
            const press = emptyPressRef.current;
            if (event.button !== 0 || !press || noteMode || workspace.doubleClickCentersView === false) return;
            if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > SKETCH_DOUBLE_CLICK_PIXELS) return;
            if (selected && (selected.kind !== "multiple" || selected.pointIds.length || selected.segmentIds.length || selected.imageIds?.length)) return;
            const spot = unsnappedPointFromEvent(event);
            if (!spot) return;
            viewSlide.slideTo(pan, {
              x: clamp(spot.x, -board.width / 2, board.width / 2),
              z: clamp(spot.z, -board.depth / 2, board.depth / 2),
            });
          }}
          onContextMenu={(event) => {
            event.preventDefault();
          }}
          onDragOver={(event) => {
            if (presentation || !event.dataTransfer.types.includes("application/x-layerling-sketch-primitive")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            const landing = dropPointFromEvent(event);
            const ring = landing?.snapped ? landing.point : null;
            if (ring?.x !== dropSnap?.x || ring?.z !== dropSnap?.z) setDropSnap(ring);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropSnap(null);
          }}
          onDrop={(event) => {
            setDropSnap(null);
            const primitive = event.dataTransfer.getData("application/x-layerling-sketch-primitive");
            if (!isSketchPrimitive(primitive)) return;
            event.preventDefault();
            if (presentation) return;
            const landing = dropPointFromEvent(event);
            if (landing) onAddPrimitive(primitive, landing.point);
          }}
        >
          <rect className="sketch-plate-background" x={-board.width / 2} y={-board.depth / 2} width={board.width} height={board.depth} />
          {workspace.showGrid && detail.grid ? gridLines : null}
          {operation === "revolve" ? (
            <g className="sketch-revolve-guide" pointerEvents="none">
              <rect x={0} y={-board.depth / 2} width={board.width / 2} height={board.depth} />
              <line x1={0} y1={-board.depth / 2} x2={0} y2={board.depth / 2} />
              <text x={-5 * screenUnit} y={-board.depth / 2 + 18 * screenUnit} fontSize={12 * screenUnit}>{t("sketch.revolveAxis")}</text>
            </g>
          ) : null}
          <g className="sketch-reference-images">
            {displayImages.map((image, index) => {
              const tone = imageToneCurve(image);
              const cropBox = imageCropViewBox(image);
              const toneFilterId = `sketch-image-tone-${toneFilterPrefix}-${index}`;
              return (
              // Turned about its centre and, when cropped, shown through a window onto the part that is left (#216).
              <g key={image.id} transform={image.rotation ? `rotate(${-image.rotation} ${image.x} ${image.z})` : undefined}>
              <svg
                x={image.x - image.width / 2}
                y={image.z - image.depth / 2}
                width={image.width}
                height={image.depth}
                viewBox={cropBox.join(" ")}
                preserveAspectRatio="none"
                overflow="hidden"
                pointerEvents="none"
              >
              {tone ? (
                <filter
                  id={toneFilterId}
                  filterUnits="userSpaceOnUse"
                  x={cropBox[0]}
                  y={cropBox[1]}
                  width={cropBox[2]}
                  height={cropBox[3]}
                  colorInterpolationFilters="sRGB"
                >
                  <feComponentTransfer>
                    <feFuncR type="linear" slope={tone.slope} intercept={tone.intercept} />
                    <feFuncG type="linear" slope={tone.slope} intercept={tone.intercept} />
                    <feFuncB type="linear" slope={tone.slope} intercept={tone.intercept} />
                  </feComponentTransfer>
                </filter>
              ) : null}
              <image
                filter={tone ? `url(#${toneFilterId})` : undefined}
                data-sketch-entity={image.locked ? undefined : "image"}
                className={tracing && (imageTrace.picking || imageTrace.drawing) && image.id === traceImageId ? "trace-picking" : image.locked ? "locked" : calibration?.imageId === image.id ? "calibrating" : undefined}
                aria-label={image.name}
                href={image.dataUrl}
                x={0}
                y={0}
                width={Math.max(1, image.pixelWidth)}
                height={Math.max(1, image.pixelHeight)}
                opacity={image.opacity ?? 0.55}
                preserveAspectRatio="none"
                pointerEvents={tool === "select" || (tracing && (imageTrace.picking || imageTrace.drawing)) ? "auto" : "none"}
                onPointerMove={(event) => {
                  // The line on to the pointer, as the next click would lay it.
                  if (tracing && imageTrace.drawing && imageTrace.anchors.length && image.id === traceImageId && imageTrace.size) {
                    const spot = unsnappedPointFromEvent(event);
                    imageTrace.hoverDraft(spot ? planePointToTraced(image, imageTrace.size, spot) : null);
                  }
                }}
                onPointerLeave={() => {
                  if (tracing && imageTrace.drawing && image.id === traceImageId) imageTrace.hoverDraft(null);
                }}
                onPointerDown={(event) => {
                  // Trace's Cut away and magnetic lasso: clicks set the line's spots; a double click, or one on the first spot, closes it.
                  if (tracing && imageTrace.drawing && image.id === traceImageId && imageTrace.size && event.button === 0) {
                    event.preventDefault();
                    event.stopPropagation();
                    const spot = unsnappedPointFromEvent(event);
                    if (!spot) return;
                    const press = { x: event.clientX, y: event.clientY, at: performance.now() };
                    const secondPress = isSecondPress(tracePressRef.current, press, pointerReach(6));
                    tracePressRef.current = press;
                    const first = imageTrace.anchors[0] ? tracedPointOnPlane(image, imageTrace.size, imageTrace.anchors[0]) : null;
                    const onFirst = first && Math.hypot(first.x - spot.x, first.z - spot.z) <= 6 * screenUnit;
                    if (imageTrace.anchors.length >= 3 && (secondPress || onFirst)) imageTrace.closeDraft();
                    else if (!secondPress) imageTrace.addDraftPoint(planePointToTraced(image, imageTrace.size, spot));
                    return;
                  }
                  // Trace's Pick areas: a click on the picture adds the area of like colour there.
                  if (tracing && imageTrace.picking && image.id === traceImageId && imageTrace.size && event.button === 0) {
                    event.preventDefault();
                    event.stopPropagation();
                    const spot = unsnappedPointFromEvent(event);
                    if (spot) imageTrace.addArea(planePointToTraced(image, imageTrace.size, spot));
                    return;
                  }
                  // Calibrating (#216): the next two clicks on the picture mark the distance to type.
                  if (calibration && calibration.imageId === image.id && event.button === 0 && tool === "select") {
                    event.preventDefault();
                    event.stopPropagation();
                    const mark = unsnappedPointFromEvent(event);
                    if (mark && calibration.points.length < 2) setCalibration({ ...calibration, points: [...calibration.points, mark] });
                    return;
                  }
                  // A locked image is out of the way: a click goes through to the plate
                  // below, so lines and points on it can be picked and a frame can be
                  // dragged. Alt+click still selects it, to unlock it again.
                  if (image.locked && event.button === 0 && !event.altKey) return;
                  event.preventDefault();
                  event.stopPropagation();
                  if (event.button === 1) {
                    beginPan(event);
                    return;
                  }
                  if (event.button !== 0 || tool !== "select") return;
                  onSelectImage(image.id);
                  if (image.locked) return;
                  const point = pointFromEvent(event);
                  if (!point) return;
                  // Alt drags off a copy, as from a selection of several parts (Discussion #2951).
                  const copy = event.altKey && onDropCopy ? copySketchSelection(profile, { kind: "image", id: image.id }) : null;
                  if (copy) {
                    beginEntityDrag(event, { kind: "move-selection", pointerId: event.pointerId, origin: point, current: point, startPoints: [], copy });
                    return;
                  }
                  beginEntityDrag(event, {
                    kind: "move-image",
                    pointerId: event.pointerId,
                    imageId: image.id,
                    origin: point,
                    current: point,
                    start: { ...image },
                  });
                }}
              />
              </svg>
              </g>
              );
            })}
          </g>
          {tracing && selectedImage && imageTrace.trace && imageTrace.size ? (
            // Trace: the outlines the settings give, over the picture, with their points - corners square, smooth points round.
            <g className="sketch-trace-preview" pointerEvents="none">
              {/* What falls away - outside the outlines, in the holes, what is cut away - is covered by the plate, so only what stays shows of the picture. */}
              <path
                className="background"
                fillRule="evenodd"
                d={`M${[{ x: 0, y: 0 }, { x: imageTrace.size.width, y: 0 }, { x: imageTrace.size.width, y: imageTrace.size.height }, { x: 0, y: imageTrace.size.height }].map((corner) => { const spot = tracedPointOnPlane(selectedImage, imageTrace.size!, corner); return `${spot.x} ${spot.z}`; }).join("L")}Z${tracePreviewPath({ rings: imageTrace.trace.rings.filter((ring) => !ring.line) }, selectedImage, imageTrace.size)}`}
              />
              <path d={tracePreviewPath({ rings: imageTrace.trace.rings.filter((ring) => !ring.line) }, selectedImage, imageTrace.size)} fillRule="evenodd" />
              {/* The regions drawn by hand - taken in or cut away - and the line being laid, on to the pointer. */}
              {(imageTrace.settings?.regions ?? []).map((region) => (
                <path
                  key={`region-${region.id}`}
                  className={`${region.add ? "taken" : "cut"}${`r:${region.id}` === imageTrace.highlight ? " highlight" : ""}`}
                  d={`${tracedLinePath(region.points, selectedImage, imageTrace.size!)}Z`}
                />
              ))}
              {imageTrace.draft.length > 1 ? (
                <path className={`${imageTrace.drawing === "lasso" ? "taken" : "cut"} draft`} d={tracedLinePath(imageTrace.draft, selectedImage, imageTrace.size)} />
              ) : null}
              {imageTrace.hover.length > 1 ? (
                <path className={`${imageTrace.drawing === "lasso" ? "taken" : "cut"} draft hover`} d={tracedLinePath(imageTrace.hover, selectedImage, imageTrace.size)} />
              ) : null}
              {imageTrace.anchors.map((point, index) => {
                const spot = tracedPointOnPlane(selectedImage, imageTrace.size!, point);
                return <circle key={`draft-${index}`} className={`draft${index === 0 ? " first" : ""}${imageTrace.drawing === "lasso" ? " lasso" : ""}`} cx={spot.x} cy={spot.z} r={(index === 0 ? 2.6 : 1.8) * screenUnit} />;
              })}
              {imageTrace.trace.rings.map((ring) => ring.source === "outline" || ring.source === "cut" ? null : (
                <path
                  key={ring.key}
                  className={`ring ${ring.source}${ring.line ? " line" : ""}${ring.key === imageTrace.highlight ? " highlight" : ""}`}
                  d={tracePreviewPath({ rings: [ring] }, selectedImage, imageTrace.size!)}
                />
              ))}
              {imageTrace.trace.rings.flatMap((ring, ringIndex) => ring.nodes.map((node, nodeIndex) => {
                const spot = tracedPointOnPlane(selectedImage, imageTrace.size!, node);
                const size = 1.7 * screenUnit;
                return node.corner
                  ? <rect key={`${ringIndex}-${nodeIndex}`} className="corner" x={spot.x - size} y={spot.z - size} width={2 * size} height={2 * size} />
                  : <circle key={`${ringIndex}-${nodeIndex}`} cx={spot.x} cy={spot.z} r={size} />;
              }))}
            </g>
          ) : null}
          <g className="sketch-reference-shapes" pointerEvents="none">
            {referenceShapes.filter((shape) => !partsHidden && !shape.hidden).map((shape) => {
              const picture = referencePictures?.[shape.id];
              if (picture && shape.imagePlate?.dataUrl) {
                const box = { x: -picture.width / 2, y: -picture.depth / 2, width: picture.width, height: picture.depth };
                return (
                  <g key={shape.id} transform={picture.transform}>
                    <image className="sketch-reference-image" href={shape.imagePlate.dataUrl} {...box} opacity={referenceImageOpacity(shape)} preserveAspectRatio="none" />
                    <rect className="sketch-reference-mesh-outline" {...box} fill="none" />
                  </g>
                );
              }
              const slice = referenceSlices?.[shape.id];
              if (slice) {
                return (
                  <g key={shape.id}>
                    <path className="sketch-reference-mesh-face" fillRule="evenodd" d={slice} />
                    <path className="sketch-reference-mesh-outline" d={slice} />
                  </g>
                );
              }
              const footprint = referenceFootprints.get(shape.id);
              // A reference image of the 3D editor (#680, #2085) shows its picture, to draw over.
              const imageTransform = sketchReferenceImageTransform(shape, footprint);
              if (imageTransform !== null && shape.imagePlate?.dataUrl) {
                return (
                  <g key={shape.id} transform={imageTransform}>
                    <image
                      className="sketch-reference-image"
                      href={shape.imagePlate.dataUrl}
                      x={shape.x - shape.width / 2}
                      y={shape.z - shape.depth / 2}
                      width={shape.width}
                      height={shape.depth}
                      opacity={referenceImageOpacity(shape)}
                      preserveAspectRatio="none"
                    />
                    <rect className="sketch-reference-mesh-outline" x={shape.x - shape.width / 2} y={shape.z - shape.depth / 2} width={shape.width} height={shape.depth} fill="none" />
                  </g>
                );
              }
              return (
                <g key={shape.id} transform={footprint?.world ? undefined : `rotate(${referenceShapeTurn(shape)} ${shape.x} ${shape.z})`}>
                  {footprint?.fillD || footprint?.outlineD ? (
                    <>
                      {footprint.fillD ? <path className="sketch-reference-mesh-face" d={footprint.fillD} /> : null}
                      {footprint.outlineD ? <path className="sketch-reference-mesh-outline" d={footprint.outlineD} /> : null}
                    </>
                  ) : isRoundReference(shape) ? (
                    <ellipse cx={shape.x} cy={shape.z} rx={shape.width / 2} ry={shape.depth / 2} />
                  ) : (
                    <rect x={shape.x - shape.width / 2} y={shape.z - shape.depth / 2} width={shape.width} height={shape.depth} />
                  )}
                </g>
              );
            })}
          </g>
          {partEdgesShown && referenceEdges ? <path className="sketch-reference-edges" d={referenceEdges} fill="none" vectorEffect="non-scaling-stroke" pointerEvents="none" /> : null}
          <rect className="sketch-plate-border" x={-board.width / 2} y={-board.depth / 2} width={board.width} height={board.depth} pointerEvents="none" />
          {pointerAction?.kind === "marquee" ? (
            <rect
              className="sketch-selection-marquee"
              x={Math.min(pointerAction.origin.x, pointerAction.current.x)}
              y={Math.min(pointerAction.origin.z, pointerAction.current.z)}
              width={Math.abs(pointerAction.current.x - pointerAction.origin.x)}
              height={Math.abs(pointerAction.current.z - pointerAction.origin.z)}
              pointerEvents="none"
            />
          ) : null}
          <g className={`sketch-profile-fills ${profile.stroke ? "stroked" : ""}`} pointerEvents="none">
            {/* One body at a time, with its holes: pushed over each other, two shapes show as one body, not as a hole (#239). */}
            {fillRegions.map((region) => (
              <path key={region.outer.id} d={[region.outer, ...region.holes].map(pathData).join(" ")} />
            ))}
          </g>
          {profile.stroke && strokePreview ? (
            // What the body will be: the drawn line with its width (#154).
            <path className="sketch-stroke-preview" d={strokePreview} fillRule="evenodd" pointerEvents="none" />
          ) : null}
          <g className="sketch-segments">
            {displayProfile.segments.map((segment) => (
              <SketchSegmentPath
                key={segment.id}
                segment={segment}
                className={[
                  !presentation && isSegmentSelected(segment.id) ? "selected" : "",
                  segment.construction ? "construction" : "",
                  pointById.get(segment.startId)?.locked && pointById.get(segment.endId)?.locked ? "locked" : "",
                  canHoverBend && altHeld && bendHover?.segmentId === segment.id ? "bendable" : "",
                  pointerAction?.kind === "bend-segment" && pointerAction.segmentId === segment.id ? "bending" : "",
                ].filter(Boolean).join(" ")}
                d={segmentData(segment, pointById)}
                events={entityEvents}
              />
            ))}
          </g>
          {tool === "refine" && refinePreview ? (
            <circle
              className="sketch-cursor-point"
              cx={refinePreview.placement.point.x}
              cy={refinePreview.placement.point.z}
              r={hoverPointRadius}
              opacity={0.72}
              pointerEvents="none"
            />
          ) : null}
          {canHoverBend && altHeld && bendHover ? (() => {
            const label = t("sketch.bendHint");
            const pill = dimensionPillSize(label, screenUnit, 18);
            const spot = pointCoordinateLabelSpot(bendHover.point, pill, 8 * screenUnit);
            return (
              <g pointerEvents="none">
                <circle
                  className="sketch-bend-point"
                  cx={bendHover.point.x}
                  cy={bendHover.point.z}
                  r={controlPointRadius}
                />
                <g className="sketch-segment-dimensions preview sketch-bend-hint" transform={`translate(${spot.x} ${spot.z})`}>
                  <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                  <text y={5 * screenUnit} fontSize={13 * screenUnit}>{label}</text>
                </g>
              </g>
            );
          })() : null}
          <g className="sketch-segment-dimensions" pointerEvents="none">
            {dimensionLayouts.map(({ segment, label, pill, offset, labelPosition, samples, curved }) => {
              const shift = ({ point, normal }: (typeof samples)[number], distance: number) => ({ x: point.x + normal.x * distance, z: point.z + normal.z * distance });
              const gap = 4 * screenUnit;
              const overshoot = 10 * screenUnit;
              const arrowLength = 9 * screenUnit;
              const arrowWidth = 3.5 * screenUnit;
              const arrowhead = (tip: { x: number; z: number }, from: { x: number; z: number }) => {
                const length = Math.max(1e-9, Math.hypot(tip.x - from.x, tip.z - from.z));
                const direction = { x: (tip.x - from.x) / length, z: (tip.z - from.z) / length };
                const base = { x: tip.x - direction.x * arrowLength, z: tip.z - direction.z * arrowLength };
                return `M ${tip.x} ${tip.z} L ${base.x - direction.z * arrowWidth} ${base.z + direction.x * arrowWidth} L ${base.x + direction.z * arrowWidth} ${base.z - direction.x * arrowWidth} Z`;
              };
              const dimensionLine = samples.map((sample) => shift(sample, offset));
              const first = samples[0];
              const last = samples[samples.length - 1];
              const extensions = [first, last].map((sample) => [shift(sample, gap), shift(sample, offset + overshoot)]);
              return (
                <g key={`dimension-${segment.id}`}>
                  {extensions.map(([from, to], index) => (
                    <line key={index} className="sketch-dimension-extension" x1={from.x} y1={from.z} x2={to.x} y2={to.z} />
                  ))}
                  <path className="sketch-dimension-line" d={`M ${dimensionLine.map((point) => `${point.x} ${point.z}`).join(" L ")}`} />
                  <path className="sketch-dimension-arrow" d={`${arrowhead(dimensionLine[0], dimensionLine[1])} ${arrowhead(dimensionLine[dimensionLine.length - 1], dimensionLine[dimensionLine.length - 2])}`} />
                  <g
                    className={curved ? "sketch-dimension-pill" : "sketch-dimension-pill clickable"}
                    {...(curved ? {} : {
                      role: "button",
                      tabIndex: 0,
                      "aria-label": `${t("sketch.clickToEditDimension")}: ${shownNumber(label)}`,
                      onPointerDown: (event: ReactPointerEvent<SVGGElement>) => event.stopPropagation(),
                      onClick: (event: ReactMouseEvent<SVGGElement>) => {
                        event.stopPropagation();
                        startDimensionEdit(segment.id, label, labelPosition);
                      },
                      onKeyDown: (event: ReactKeyboardEvent<SVGGElement>) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        startDimensionEdit(segment.id, label, labelPosition);
                      },
                    })}
                    transform={`translate(${labelPosition.x} ${labelPosition.z})`}
                  >
                    {curved ? null : <title>{t("sketch.clickToEditDimension")}</title>}
                    <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                    <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(label)}</text>
                  </g>
                </g>
              );
            })}
          </g>
          {cornerAngles.length > 0 ? (
            <g className="sketch-segment-dimensions sketch-corner-angle" pointerEvents="none">
              {editingAngle && editingCorner ? (() => {
                const turning = editingAngle.turn === "after" ? editingCorner.after.far : editingCorner.before.far;
                return <line className="sketch-angle-turn" x1={editingCorner.point.x} y1={editingCorner.point.z} x2={turning.x} y2={turning.z} />;
              })() : null}
              {cornerAngles.map((angle) => (
                <g key={angle.corner.point.id} className={angle.primary ? undefined : "sketch-neighbour-angle"}>
                  <path className="sketch-dimension-line" d={`M ${angle.arc.map((point) => `${point.x} ${point.z}`).join(" L ")}`} />
                  <g
                    className="sketch-dimension-pill clickable"
                    role="button"
                    tabIndex={0}
                    aria-label={`${t("sketch.clickToEditAngle")}: ${shownNumber(angle.label)}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      startAngleEdit(angle.corner.point.id, String(Math.round(angle.corner.degrees * 10) / 10), angle.labelPosition);
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      startAngleEdit(angle.corner.point.id, String(Math.round(angle.corner.degrees * 10) / 10), angle.labelPosition);
                    }}
                    transform={`translate(${angle.labelPosition.x} ${angle.labelPosition.z})`}
                  >
                    <title>{t("sketch.clickToEditAngle")}</title>
                    <rect x={-angle.pill.width / 2} y={-angle.pill.height / 2} width={angle.pill.width} height={angle.pill.height} rx={angle.pill.radius} />
                    <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(angle.label)}</text>
                  </g>
                </g>
              ))}
            </g>
          ) : null}
          {selectedGeometryBounds && tool === "select" ? (() => {
            const widthLabel = formatDimension(selectedGeometryBounds.width, workspace.accuracy);
            const depthLabel = formatDimension(selectedGeometryBounds.depth, workspace.accuracy);
            const widthPill = dimensionPillSize(widthLabel, screenUnit, 18);
            const depthPill = dimensionPillSize(depthLabel, screenUnit, 18);
            // On touch screens, keep the depth pill at least a finger's reach (24 px) clear of the right handle so
            // Chromium touch hit-test adjustment does not redirect drags on handle-e into the pill (GP35-66).
            const depthPillOffset = coarsePointer
              ? Math.max(34 * screenUnit, handleSize / 2 + SKETCH_TOUCH_REACH_PX.handle * screenUnit + depthPill.width / 2)
              : 34 * screenUnit;
            return (
              // While a line is picked as the mirror axis (#512) the frame lets the click through to the lines.
              <g className="sketch-geometry-selection" pointerEvents={mirrorPicking || relatePicking ? "none" : undefined}>
                <rect
                  data-sketch-entity="selection-box"
                  className="sketch-geometry-selection-box"
                  x={selectedGeometryBounds.minX - selectionFrameGap}
                  y={selectedGeometryBounds.minZ - selectionFrameGap}
                  width={selectedGeometryBounds.width + 2 * selectionFrameGap}
                  height={selectedGeometryBounds.depth + 2 * selectionFrameGap}
                  onPointerDown={(event) => {
                    if (event.button === 1) {
                      beginPan(event);
                      return;
                    }
                    if (event.button === 0 && event.shiftKey) {
                      // The box covers the lines and closed shapes inside it (points sit above it), so a
                      // Shift+click looks underneath for the line that was meant, or starts a marquee
                      // so Shift+click inside a closed shape toggles it and Shift+drag adds the box (#2526).
                      event.preventDefault();
                      event.stopPropagation();
                      const segmentId = document.elementsFromPoint(event.clientX, event.clientY)
                        .find((element) => element.getAttribute("data-sketch-entity") === "segment")
                        ?.getAttribute("data-segment-id");
                      if (segmentId) {
                        onToggleSelect({ kind: "segment", id: segmentId });
                        return;
                      }
                      const point = pointFromEvent(event);
                      if (!point || !svgRef.current) return;
                      capturePointer(svgRef.current, event.pointerId);
                      startPointerAction(event, { kind: "marquee", pointerId: event.pointerId, origin: point, current: point, clientX: event.clientX, clientY: event.clientY });
                      return;
                    }
                    if (event.button !== 0 || selected?.kind !== "multiple") return;
                    const point = pointFromEvent(event);
                    if (!point) return;
                    // The same points as the arrow keys and a typed position move (Issue #1800).
                    const moving = new Set(sketchSelectionMovePointIds(profile, selected));
                    const startPoints = profile.points.filter((entry) => moving.has(entry.id)).map((entry) => ({ ...entry, handleIn: entry.handleIn ? { ...entry.handleIn } : undefined, handleOut: entry.handleOut ? { ...entry.handleOut } : undefined }));
                    const copy = event.altKey ? copySketchSelection(profile, selected) ?? undefined : undefined;
                    beginEntityDrag(event, { kind: "move-selection", pointerId: event.pointerId, origin: point, current: point, startPoints, startImages: sketchSelectionMoveImages(profile, selected), fromBox: true, copy });
                  }}
                />
                {([
                  { axis: "x" as const, label: widthLabel, pill: widthPill, at: { x: selectedGeometryBounds.cx, z: selectedGeometryBounds.minZ - selectionFrameGap - labelOffset } },
                  { axis: "z" as const, label: depthLabel, pill: depthPill, at: { x: selectedGeometryBounds.maxX + selectionFrameGap + depthPillOffset, z: selectedGeometryBounds.cz } },
                ]).map(({ axis, label, pill, at }) => {
                  const editable = selected?.kind === "multiple" && !selectionLocked;
                  return (
                    <g
                      key={`box-size-${axis}`}
                      className={editable ? "sketch-geometry-dimension clickable" : "sketch-geometry-dimension"}
                      display={showMeasurements ? undefined : "none"}
                      pointerEvents={editable ? undefined : "none"}
                      role={editable ? "button" : undefined}
                      tabIndex={editable ? 0 : undefined}
                      aria-label={editable ? `${t("sketch.clickToEditDimension")}: ${shownNumber(label)}` : undefined}
                      onPointerDown={editable ? (event) => event.stopPropagation() : undefined}
                      onClick={editable ? (event) => {
                        event.stopPropagation();
                        boxSizeEditDoneRef.current = false;
                        boxSizeEditedRef.current = false;
                        setEditingBoxSize({ axis, value: label, sketchPos: at });
                      } : undefined}
                      transform={`translate(${at.x} ${at.z})`}
                    >
                      {editable ? <title>{t("sketch.clickToEditDimension")}</title> : null}
                      <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                      <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(label)}</text>
                    </g>
                  );
                })}
                {selectionResizeHandles.map((handle) => (
                  <rect
                    key={`selection-handle-${handle.id}`}
                    data-sketch-entity="selection-handle"
                    className={`sketch-geometry-resize-handle handle-${handle.id} ${selectionLocked ? "locked" : ""}`}
                    x={handle.x - handleSize / 2}
                    y={handle.z - handleSize / 2}
                    width={handleSize}
                    height={handleSize}
                    rx={handleRadius}
                    onPointerDown={(event) => {
                      if (event.button === 1) {
                        beginPan(event);
                        return;
                      }
                      if (event.button !== 0 || selected?.kind !== "multiple" || selectionLocked) return;
                      const profilePointById = new Map(profile.points.map((entry) => [entry.id, entry]));
                      const startPoints = selected.pointIds.map((id) => profilePointById.get(id)).filter((entry): entry is SketchPoint => Boolean(entry)).map((entry) => ({ ...entry, handleIn: entry.handleIn ? { ...entry.handleIn } : undefined, handleOut: entry.handleOut ? { ...entry.handleOut } : undefined }));
                      const bounds = boundsForSketchPoints(startPoints, profile.segments);
                      if (!bounds) return;
                      const press = unsnappedPointFromEvent(event);
                      const edge = {
                        x: handle.id.includes("w") ? bounds.minX : handle.id.includes("e") ? bounds.maxX : bounds.cx,
                        z: handle.id.includes("n") ? bounds.minZ : handle.id.includes("s") ? bounds.maxZ : bounds.cz,
                      };
                      const current = press ?? { x: handle.x, z: handle.z };
                      const grab = press ? { x: press.x - edge.x, z: press.z - edge.z } : handle.grab;
                      beginEntityDrag(event, { kind: "resize-selection", pointerId: event.pointerId, handle: handle.id, origin: current, current, press: { x: event.clientX, y: event.clientY }, dragging: false, grab, startPoints, bounds, proportional: event.shiftKey, fromCenter: event.altKey });
                    }}
                  >
                    {selectionLocked ? <title>{t("status.objectLocked")}</title> : null}
                  </rect>
                ))}
                {selectionFrame && selected?.kind === "multiple" && !selected.imageIds?.length ? (() => {
                  // A curved arrow beyond each corner turns the selection about its middle (#330), like a picture's.
                  const frameCorners = [
                    { x: selectionFrame.minX, z: selectionFrame.minZ }, { x: selectionFrame.maxX, z: selectionFrame.minZ },
                    { x: selectionFrame.maxX, z: selectionFrame.maxZ }, { x: selectionFrame.minX, z: selectionFrame.maxZ },
                  ];
                  const frameCentre = { x: (selectionFrame.minX + selectionFrame.maxX) / 2, z: (selectionFrame.minZ + selectionFrame.maxZ) / 2 };
                  const turning = pointerAction?.kind === "rotate-selection" ? pointerAction : null;
                  const turnLabel = turning ? turnReadout(turnDegrees(turning), 3) : null;
                  const pill = turnLabel ? dimensionPillSize(turnLabel, screenUnit, 18) : null;
                  return (
                    <>
                      <SketchRotateHandles
                        spots={rotateHandleSpots(frameCorners, frameCentre, rotateHandleGap, turning ? { corner: turning.corner, at: turning.current } : undefined)}
                        screenUnit={screenUnit}
                        entity="selection-rotate-handle"
                        locked={selectionLocked}
                        title={t(selectionLocked ? "status.objectLocked" : "sketch.rotateSelection")}
                        onPointerDown={(event, corner) => {
                          if (event.button === 1) {
                            beginPan(event);
                            return;
                          }
                          if (event.button !== 0 || selected?.kind !== "multiple" || selectionLocked) return;
                          const profilePointById = new Map(profile.points.map((entry) => [entry.id, entry]));
                          const startPoints = selected.pointIds.map((id) => profilePointById.get(id)).filter((entry): entry is SketchPoint => Boolean(entry)).map((entry) => ({ ...entry }));
                          const point = unsnappedPointFromEvent(event);
                          if (!point || startPoints.length < 1) return;
                          // The frame's middle, curves included, as the frame is drawn; without them a D shape turned about its straight side.
                          const pivot = sketchPointsPivot(startPoints, profile.segments);
                          beginEntityDrag(event, { kind: "rotate-selection", pointerId: event.pointerId, pivot, start: point, current: point, startPoints, snap: event.shiftKey, ring: sketchTurnRing(pivot, point), corner });
                        }}
                      />
                      {selectionLock === "all" && tool === "select" ? (() => {
                        // A locked outline wears the picture's padlock while selected: a click on it unlocks the outline.
                        const spot = lockBadgeSpot(frameCorners[0], frameCorners, plateView, 28 * screenUnit);
                        return spot ? (
                          <SketchLockBadge
                            spot={spot}
                            screenUnit={screenUnit}
                            title={t("sketch.unlockOutlineHint")}
                            onPointerDown={(event) => {
                              if (event.button !== 0) return;
                              event.preventDefault();
                              event.stopPropagation();
                              onToggleOutlineLock?.();
                            }}
                          />
                        ) : null;
                      })() : null}
                      {turning ? <SketchTurnRing pivot={turning.pivot} radius={turning.ring} active={turnStep(turning) === SKETCH_TURN_RING_STEP} screenUnit={screenUnit} /> : null}
                      {pill && turnLabel && turning ? (
                        // The angle rides above the pointer while turning.
                        <g className="sketch-geometry-dimension" pointerEvents="none" transform={`translate(${turning.current.x} ${turning.current.z - 40 * screenUnit})`}>
                          <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                          <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(turnLabel)}</text>
                        </g>
                      ) : null}
                    </>
                  );
                })() : null}
              </g>
            );
          })() : null}
          {alignGuides.map((guide, index) => <line key={`align-${index}`} className="sketch-align-guide" x1={guide.from.x} y1={guide.from.z} x2={guide.to.x} y2={guide.to.z} pointerEvents="none" />)}
          {openEndMarks?.map((mark, index) => <circle key={`open-${index}`} className="sketch-open-end" data-testid="sketch-open-end" cx={mark.x} cy={mark.z} r={9 * screenUnit} pointerEvents="none" />)}
          {axisLock && axisLockOrigin ? (
            axisLock === "x"
              ? <line className="sketch-axis-lock-line axis-x" x1={-reach.halfWidth} y1={axisLockOrigin.z} x2={reach.halfWidth} y2={axisLockOrigin.z} pointerEvents="none" />
              : <line className="sketch-axis-lock-line axis-y" x1={axisLockOrigin.x} y1={-reach.halfDepth} x2={axisLockOrigin.x} y2={reach.halfDepth} pointerEvents="none" />
          ) : null}
          {hover && hoverOnReference ? <circle className="sketch-reference-snap" cx={hover.x} cy={hover.z} r={7 * screenUnit} pointerEvents="none" /> : null}
          {moveSnapTarget ? <circle className="sketch-reference-snap" cx={moveSnapTarget.x} cy={moveSnapTarget.z} r={7 * screenUnit} pointerEvents="none" /> : null}
          {dropSnap ? <circle className="sketch-reference-snap" cx={dropSnap.x} cy={dropSnap.z} r={7 * screenUnit} pointerEvents="none" /> : null}
          {cruisePreviewPaths.length ? (
            <g className="sketch-cruise-preview" data-testid="sketch-cruise-preview" pointerEvents="none">
              {cruisePreviewPaths.map((d, index) => <path key={`cruise-${index}`} className="sketch-preview-line" d={d} fill="none" />)}
              {cruiseSpot?.snapped ? <circle className="sketch-reference-snap" cx={cruiseSpot.point.x} cy={cruiseSpot.point.z} r={7 * screenUnit} /> : null}
            </g>
          ) : null}
          {activePoint && previewEnd && pointerAction?.kind !== "bezier" && ["line", "bezier", "smooth"].includes(tool) ? (() => {
            // With the Bezier tool the next side is shown as a click would draw it: bent when the last point has a
            // handle, as in Tinkercad. Before, a straight line ran to the pointer and the curve only showed after
            // the click (mail from Making Layers after 1.189.0).
            const onPoint = tool === "bezier" ? profile.points.find((entry) => entry.id !== activePoint.id && Math.hypot(entry.x - previewEnd.x, entry.z - previewEnd.z) < 0.0001) : undefined;
            const bent = tool === "bezier" ? bezierClickPreviewPath(activePoint, previewEnd, onPoint?.handleIn) : null;
            return bent
              ? <path className="sketch-preview-line" d={bent} fill="none" pointerEvents="none" />
              : <line className="sketch-preview-line" x1={activePoint.x} y1={activePoint.z} x2={previewEnd.x} y2={previewEnd.z} pointerEvents="none" />;
          })() : null}
          {tool === "arc" && arcPicks.length === 1 && hover ? (
            <line className="sketch-preview-line" x1={arcPicks[0].x} y1={arcPicks[0].z} x2={hover.x} y2={hover.z} pointerEvents="none" />
          ) : null}
          {tool === "arc" && arcPicks.length === 2 && hover ? (() => {
            const arc = arcThroughThreePoints(arcPicks[0], hover, arcPicks[1]);
            if (!arc) return <line className="sketch-preview-line" x1={arcPicks[0].x} y1={arcPicks[0].z} x2={arcPicks[1].x} y2={arcPicks[1].z} pointerEvents="none" />;
            return <polyline className="sketch-preview-line" fill="none" points={arcPreviewPoints(arc).map((spot) => `${spot.x},${spot.z}`).join(" ")} pointerEvents="none" />;
          })() : null}
          {tool === "arc" ? arcPicks.map((pick, index) => (
            <circle key={`arc-pick-${index}`} className="sketch-cursor-point" cx={pick.x} cy={pick.z} r={hoverPointRadius} pointerEvents="none" />
          )) : null}
          {fromMiddle && tool === "line" && activePoint && previewEnd && pointerAction?.kind !== "bezier" ?<line className="sketch-preview-line" x1={activePoint.x} y1={activePoint.z} x2={2 * activePoint.x - previewEnd.x} y2={2 * activePoint.z - previewEnd.z} pointerEvents="none" /> : null}
          {activePoint && pointerAction?.kind === "bezier" ? (() => {
            // While a Bézier point is dragged out, the stretch to it bends live, exactly as it will
            // once let go: its handle on this side mirrors the drag (#196). Before, a straight line
            // ran to the pointer - not even to the point being placed.
            const end = pointerAction.origin;
            const handleIn = { x: 2 * end.x - pointerAction.current.x, z: 2 * end.z - pointerAction.current.z };
            // A point placed with a plain click has no handle of its own, and gets none that pulls when the next point
            // is dragged out (withBezierStartHandle): the side leaves it straight toward the dragged handle, as in
            // Tinkercad, and the preview shows the same (Discussion #2286, second video).
            const handleOut = activePoint.handleOut && !isDegenerateHandle(activePoint, activePoint.handleOut) ? activePoint.handleOut : activePoint;
            const d = `M ${activePoint.x} ${activePoint.z} C ${handleOut.x} ${handleOut.z} ${handleIn.x} ${handleIn.z} ${end.x} ${end.z}`;
            // Drawn as the finished line will be, not dashed: thin and dashed it went unseen on the grid, above all
            // zoomed out or along an axis, and the curve seemed to appear only on letting go (Discussion #2286).
            return <path className="sketch-preview-curve" d={d} fill="none" pointerEvents="none" />;
          })() : null}
          {activePoint && previewEnd && !typedLine && pointerAction?.kind !== "bezier" && ["line", "bezier", "smooth"].includes(tool) ? (
            <g className="sketch-segment-dimensions preview" pointerEvents="none">
              {(() => {
                const pill = dimensionPillSize(previewLabel, screenUnit, 18);
                const spot = previewLabelSpot(activePoint, previewEnd, pill, 8 * screenUnit);
                return (
                  <g transform={`translate(${spot.x} ${spot.z})`}>
                    <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                    <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(previewLabel)}</text>
                  </g>
                );
              })()}
            </g>
          ) : null}
          {pointerAction?.kind === "bezier" ? (
            <g className="sketch-drag-handles" pointerEvents="none">
              <line x1={pointerAction.origin.x * 2 - pointerAction.current.x} y1={pointerAction.origin.z * 2 - pointerAction.current.z} x2={pointerAction.current.x} y2={pointerAction.current.z} />
              <circle cx={pointerAction.origin.x} cy={pointerAction.origin.z} r={controlPointRadius} />
            </g>
          ) : null}
          {measurement ? (
            <g className="sketch-measurement">
              <line x1={measurement.start.x} y1={measurement.start.z} x2={measurement.end.x} y2={measurement.end.z} />
              <circle className="sketch-measurement-point" cx={measurement.start.x} cy={measurement.start.z} r={pointRadius} pointerEvents="none" />
              <circle className="sketch-measurement-point" cx={measurement.end.x} cy={measurement.end.z} r={pointRadius} pointerEvents="none" />
              <g
                className="sketch-measurement-pill"
                role="button"
                aria-label={t("sketch.removeMeasurement")}
                transform={`translate(${(measurement.start.x + measurement.end.x) / 2} ${(measurement.start.z + measurement.end.z) / 2 - labelOffset})`}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onClearMeasurement();
                }}
              >
                <rect x={-dimensionPillSize(measurementLabel, screenUnit, 30).width / 2} y={-dimensionPillSize(measurementLabel, screenUnit, 30).height / 2} width={dimensionPillSize(measurementLabel, screenUnit, 30).width} height={dimensionPillSize(measurementLabel, screenUnit, 30).height} rx={dimensionPillSize(measurementLabel, screenUnit, 30).radius} />
                <text x={-5 * screenUnit} y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(measurementLabel)}</text>
                <text className="remove" x={dimensionPillSize(measurementLabel, screenUnit, 30).width / 2 - 8 * screenUnit} y={5 * screenUnit} fontSize={14 * screenUnit}>x</text>
              </g>
            </g>
          ) : null}
          {pendingMeasurementStart ? (
            <g className="sketch-measurement pending" pointerEvents="none">
              {hover ? <line x1={pendingMeasurementStart.x} y1={pendingMeasurementStart.z} x2={hover.x} y2={hover.z} /> : null}
              <circle className="sketch-measurement-point pending" cx={pendingMeasurementStart.x} cy={pendingMeasurementStart.z} r={pointRadius} />
              {hover ? <circle className="sketch-measurement-point hover" cx={hover.x} cy={hover.z} r={pointRadius} /> : null}
            </g>
          ) : null}
          {selectedSegment && selectedSegmentCurved && tool === "select" ? (() => {
            const start = pointById.get(selectedSegment.startId);
            const end = pointById.get(selectedSegment.endId);
            if (!start?.handleOut || !end?.handleIn) return null;
            const outHandle = displayedHandle(displayProfile, start, "out") ?? start.handleOut;
            const inHandle = displayedHandle(displayProfile, end, "in") ?? end.handleIn;
            return (
              <g className="sketch-curve-handles">
                <line x1={start.x} y1={start.z} x2={outHandle.x} y2={outHandle.z} />
                <CurveHandle at={outHandle} radius={controlPointRadius} selected={selectedHandle?.pointId === start.id && selectedHandle.handle === "out"} onPointerDown={(event) => pressHandle(event, start.id, "out", outHandle)} />
                <line x1={end.x} y1={end.z} x2={inHandle.x} y2={inHandle.z} />
                <CurveHandle at={inHandle} radius={controlPointRadius} selected={selectedHandle?.pointId === end.id && selectedHandle.handle === "in"} onPointerDown={(event) => pressHandle(event, end.id, "in", inHandle)} />
              </g>
            );
          })() : null}
          {selectedPoint && tool === "select" && !mirrorOpen ? (() => {
            const inHandle = selectedPoint.handleIn ? displayedHandle(displayProfile, selectedPoint, "in") ?? selectedPoint.handleIn : null;
            const outHandle = selectedPoint.handleOut ? displayedHandle(displayProfile, selectedPoint, "out") ?? selectedPoint.handleOut : null;
            return (
              <g className="sketch-curve-handles">
                {inHandle ? <><line x1={selectedPoint.x} y1={selectedPoint.z} x2={inHandle.x} y2={inHandle.z} /><CurveHandle at={inHandle} radius={controlPointRadius} selected={selectedHandle?.pointId === selectedPoint.id && selectedHandle.handle === "in"} onPointerDown={(event) => pressHandle(event, selectedPoint.id, "in", inHandle)} /></> : null}
                {outHandle ? <><line x1={selectedPoint.x} y1={selectedPoint.z} x2={outHandle.x} y2={outHandle.z} /><CurveHandle at={outHandle} radius={controlPointRadius} selected={selectedHandle?.pointId === selectedPoint.id && selectedHandle.handle === "out"} onPointerDown={(event) => pressHandle(event, selectedPoint.id, "out", outHandle)} /></> : null}
              </g>
            );
          })() : null}
          <g className="sketch-points">
            {displayProfile.points.map((point) => (
              <SketchPointCircle
                key={point.id}
                point={point}
                className={`${isPointSelected(point.id) ? "selected" : ""} ${activePointId === point.id ? "active" : ""} ${point.locked ? "locked" : ""}`}
                radius={pointRadius}
                events={entityEvents}
              />
            ))}
          </g>
          {coordinateLabelPoint ? (() => {
            const label = pointCoordinateLabel(coordinateLabelPoint, { x: t("sketch.selectionX"), y: t("sketch.selectionY") }, (value) => formatDimension(value, workspace.accuracy));
            const pill = dimensionPillSize(label, screenUnit, 18);
            const spot = pointCoordinateLabelSpot(coordinateLabelPoint, pill, 8 * screenUnit);
            return (
              <g className="sketch-segment-dimensions preview sketch-point-coordinates" pointerEvents="none" transform={`translate(${spot.x} ${spot.z})`}>
                <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(label)}</text>
              </g>
            );
          })() : null}
          {selectedImage && selectedImageBounds && tool === "select" ? (
            <g className="sketch-image-selection">
              <polygon
                className={`sketch-image-selection-box ${cropMode ? "cropping" : ""}`}
                points={(selectedImageCorners ?? []).map((corner) => `${corner.x},${corner.z}`).join(" ")}
                pointerEvents="none"
              />
              <g className="sketch-image-dimension width" display={showMeasurements ? undefined : "none"} pointerEvents="none" transform={`translate(${selectedImage.x} ${selectedImageBounds.minZ - labelOffset})`}>
                {(() => {
                  const label = formatDimension(selectedImage.width, workspace.accuracy);
                  const pill = dimensionPillSize(label, screenUnit, 18);
                  return (
                    <>
                      <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                      <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(label)}</text>
                    </>
                  );
                })()}
              </g>
              <g className="sketch-image-dimension depth" display={showMeasurements ? undefined : "none"} pointerEvents="none" transform={`translate(${selectedImageBounds.maxX + 34 * screenUnit} ${selectedImage.z})`}>
                {(() => {
                  const label = formatDimension(selectedImage.depth, workspace.accuracy);
                  const pill = dimensionPillSize(label, screenUnit, 18);
                  return (
                    <>
                      <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                      <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(label)}</text>
                    </>
                  );
                })()}
              </g>
              {imageResizeHandles.map((handle) => (
                <rect
                  key={handle.id}
                  data-sketch-entity="image-handle"
                  className={`sketch-image-resize-handle handle-${handle.id} ${cropMode ? "crop" : ""}`}
                  // The handles sit on the turned frame; their cursors stay the plain ones, the picture shows the direction.
                  transform={selectedImage.rotation ? `rotate(${-selectedImage.rotation} ${handle.x} ${handle.z})` : undefined}
                  x={handle.x - handleSize / 2}
                  y={handle.z - handleSize / 2}
                  width={handleSize}
                  height={handleSize}
                  rx={cropMode ? 0 : handleRadius}
                  onPointerDown={(event) => {
                    if (event.button === 1) {
                      beginPan(event);
                      return;
                    }
                    if (event.button !== 0) return;
                    const press = unsnappedPointFromEvent(event);
                    if (!press) return;
                    beginEntityDrag(event, {
                      kind: cropMode ? "crop-image" : "resize-image",
                      pointerId: event.pointerId,
                      imageId: selectedImage.id,
                      handle: handle.id,
                      origin: press,
                      current: press,
                      press: { x: event.clientX, y: event.clientY },
                      dragging: false,
                      grab: { x: press.x - handle.x, z: press.z - handle.z },
                      start: { ...selectedImage },
                    });
                  }}
                />
              ))}
              {imageRotateSpots.length ? (
                // A curved arrow beyond each corner turns the picture about its middle, as in the 3D editor.
                <SketchRotateHandles
                  spots={imageRotateSpots}
                  screenUnit={screenUnit}
                  entity="image-handle"
                  title={t("sketch.rotateSelection")}
                  onPointerDown={(event, corner) => {
                    if (event.button === 1) {
                      beginPan(event);
                      return;
                    }
                    if (event.button !== 0) return;
                    const point = unsnappedPointFromEvent(event);
                    if (!point) return;
                    beginEntityDrag(event, {
                      kind: "rotate-image",
                      pointerId: event.pointerId,
                      imageId: selectedImage.id,
                      startAngle: imageAngleTo(selectedImage, point),
                      current: point,
                      press: { x: event.clientX, y: event.clientY },
                      dragging: false,
                      start: { ...selectedImage },
                      snap: event.shiftKey,
                      ring: sketchTurnRing(selectedImage, point),
                      corner,
                    });
                  }}
                />
              ) : null}
              {imageTurnLabel && pointerAction?.kind === "rotate-image" ? (() => {
                // The angle rides above the pointer while turning.
                const pill = dimensionPillSize(imageTurnLabel, screenUnit, 18);
                return (
                  <>
                    <SketchTurnRing pivot={{ x: pointerAction.start.x, z: pointerAction.start.z }} radius={pointerAction.ring} active={turnStep(pointerAction) === SKETCH_TURN_RING_STEP} screenUnit={screenUnit} />
                    <g className="sketch-geometry-dimension" pointerEvents="none" transform={`translate(${pointerAction.current.x} ${pointerAction.current.z - 40 * screenUnit})`}>
                      <rect x={-pill.width / 2} y={-pill.height / 2} width={pill.width} height={pill.height} rx={pill.radius} />
                      <text y={5 * screenUnit} fontSize={13 * screenUnit}>{shownNumber(imageTurnLabel)}</text>
                    </g>
                  </>
                );
              })() : null}
              {imageCalibration ? (
                <g className="sketch-image-calibration" pointerEvents="none">
                  {imageCalibration.points.length === 2 ? (
                    <line x1={imageCalibration.points[0].x} y1={imageCalibration.points[0].z} x2={imageCalibration.points[1].x} y2={imageCalibration.points[1].z} />
                  ) : null}
                  {imageCalibration.points.map((mark, index) => (
                    <g key={index} transform={`translate(${mark.x} ${mark.z})`}>
                      <circle r={6 * screenUnit} />
                      <line x1={-9 * screenUnit} x2={9 * screenUnit} y1={0} y2={0} />
                      <line y1={-9 * screenUnit} y2={9 * screenUnit} x1={0} x2={0} />
                    </g>
                  ))}
                </g>
              ) : null}
            </g>
          ) : null}
          {tool === "select" ? displayImages.filter((image) => image.locked).map((image) => {
            // A locked picture lets clicks through, so its padlock is the way back: a click unlocks and selects it.
            const corners = imageCorners(image);
            const spot = lockBadgeSpot(corners[0], corners, plateView, 16 * screenUnit);
            return spot ? (
              <SketchLockBadge
                key={image.id}
                spot={spot}
                screenUnit={screenUnit}
                title={t("sketch.unlockImage")}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  event.preventDefault();
                  event.stopPropagation();
                  onUpdateImage(image.id, { locked: false }, t("sketch.imageUnlocked"));
                  onSelectImage(image.id);
                }}
              />
            ) : null;
          }) : null}
          {hover && ["line", "arc", "bezier", "smooth", "measure"].includes(tool) ? <circle className="sketch-cursor-point" cx={hover.x} cy={hover.z} r={hoverPointRadius} pointerEvents="none" /> : null}
          {tool === "freehand" ? <polyline ref={freehandLineRef} className="sketch-freehand-preview" points="" pointerEvents="none" /> : null}
        </svg>
        {notes?.length && (detail.notes || noteMode || editingNoteId) && onUpdateNote && onRemoveNote ? (
          <SketchNotes
            notes={notes}
            numbers={noteNumbers ?? new Map()}
            toScreen={(spot) => {
              // Where the plate's viewBox puts the spot, centred and kept in proportion (xMidYMid meet).
              const scale = Math.min(svgSize.width / width, svgSize.height / depth) || 0;
              return {
                x: (svgSize.width - width * scale) / 2 + (spot.x - pan.x + width / 2) * scale,
                y: (svgSize.height - depth * scale) / 2 + (spot.z - pan.z + depth / 2) * scale,
              };
            }}
            toSketch={unsnappedPointFromEvent}
            viewWidth={svgSize.width}
            editingId={editingNoteId}
            onEditingIdChange={setEditingNoteId}
            onChange={onUpdateNote}
            onRemove={onRemoveNote}
            workspace={workspace}
          />
        ) : null}
        {typedLine && activePoint ? (() => {
          const overlayPos = getOverlayPos(typedLine.sketchPos);
          if (!overlayPos) return null;
          const fieldKeys = (event: ReactKeyboardEvent<HTMLInputElement>) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitTypedLine();
            } else if (event.key === "Tab") {
              event.preventDefault();
              setTypedLine((prev) => prev ? { ...prev, field: prev.field === "length" ? "angle" : "length" } : null);
            } else if (event.key === "Escape") {
              event.preventDefault();
              setTypedLine(null);
            }
          };
          // Leaving both fields, e.g. for a click on the sheet, puts them away.
          const leave = (event: ReactFocusEvent<HTMLInputElement>) => {
            if (event.relatedTarget !== typedLineLengthRef.current && event.relatedTarget !== typedLineAngleRef.current) setTypedLine(null);
          };
          const lengthInvalid = !typedLineTarget && typedLine.length.trim() !== "";
          return (
            <div
              className="sketch-typed-line"
              role="group"
              aria-label={t("sketch.typedLineHint")}
              title={t("sketch.typedLineHint")}
              style={{ "--overlay-x": `${overlayPos.x}px`, "--overlay-y": `${overlayPos.y}px` } as CSSProperties}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <label>
                <span>{t("sketch.typedLength")}</span>
                <input
                  ref={typedLineLengthRef}
                  value={typedLine.length}
                  inputMode="text"
                  data-wheel-step="length"
                  aria-invalid={lengthInvalid || typedLineOffPlate}
                  onFocus={(event) => event.currentTarget.setSelectionRange(event.currentTarget.value.length, event.currentTarget.value.length)}
                  onChange={(event) => {
                    const { length, angle } = splitTypedLine(event.target.value);
                    setTypedLine((prev) => prev ? angle === null
                      ? { ...prev, length }
                      : { ...prev, length, angle: angle || prev.angle, field: "angle" } : null);
                  }}
                  onKeyDown={fieldKeys}
                  onBlur={leave}
                />
                <span>{unitLabel}</span>
              </label>
              <label>
                <span>{t("sketch.typedAngle")}</span>
                <input
                  ref={typedLineAngleRef}
                  value={typedLine.angle}
                  placeholder={String(Math.round(pointerAngle * 10) / 10)}
                  inputMode="text"
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => setTypedLine((prev) => prev ? { ...prev, angle: event.target.value.replace("<", "") } : null)}
                  onKeyDown={fieldKeys}
                  onBlur={leave}
                />
                <span>°</span>
              </label>
              {typedLineOffPlate ? <p className="sketch-typed-line-warning" role="alert">{t("sketch.typedLineOffPlate")}</p> : null}
            </div>
          );
        })() : null}
        {editingAngle ? (() => {
          const overlayPos = getOverlayPos(editingAngle.sketchPos);
          if (!overlayPos) return null;
          return (
            <input
              className="dimension-input sketch-dimension-input" autoComplete="off"
              style={{
                "--overlay-x": `${overlayPos.x}px`,
                "--overlay-y": `${overlayPos.y}px`,
              } as CSSProperties}
              value={editingAngle.value}
              autoFocus
              inputMode="text"
              title={t("sketch.angleEditHint")}
              aria-label={t("sketch.angleEditHint")}
              onPointerDown={(event) => event.stopPropagation()}
              onFocus={(event) => event.currentTarget.select()}
              onInput={() => { angleEditedRef.current = true; }}
              onChange={(event) => {
                angleEditedRef.current = true;
                setEditingAngle((prev) => prev ? { ...prev, value: event.target.value } : null);
              }}
              onBlur={() => commitAngleEdit()}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitAngleEdit(event.altKey ? (editingAngle.turn === "after" ? "before" : "after") : undefined);
                }
                if (event.key === "Tab") {
                  event.preventDefault();
                  // A line whose far end is locked (#629) cannot turn, so Tab stays on the free one.
                  setEditingAngle((prev) => {
                    if (!prev) return null;
                    const toggled = prev.turn === "after" ? "before" : "after";
                    return { ...prev, turn: editingCorner ? lockedCornerTurn(editingCorner, toggled) : toggled };
                  });
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  markEscapeHandled(event.nativeEvent);
                  cancelAngleEdit();
                }
              }}
            />
          );
        })() : null}
        {editingBoxSize ? (() => {
          const overlayPos = getOverlayPos(editingBoxSize.sketchPos);
          if (!overlayPos) return null;
          return (
            <input
              className="dimension-input sketch-dimension-input" autoComplete="off"
              style={{ "--overlay-x": `${overlayPos.x}px`, "--overlay-y": `${overlayPos.y}px` } as CSSProperties}
              value={editingBoxSize.value}
              autoFocus
              inputMode="text"
              data-wheel-step="length"
              aria-label={t(editingBoxSize.axis === "x" ? "sketch.boxWidth" : "sketch.boxDepth")}
              onPointerDown={(event) => event.stopPropagation()}
              onFocus={(event) => event.currentTarget.select()}
              onInput={() => { boxSizeEditedRef.current = true; }}
              onChange={(event) => {
                boxSizeEditedRef.current = true;
                setEditingBoxSize((prev) => prev ? { ...prev, value: event.target.value } : null);
              }}
              onBlur={() => commitBoxSizeEdit()}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitBoxSizeEdit();
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  markEscapeHandled(event.nativeEvent);
                  boxSizeEditDoneRef.current = true;
                  boxSizeEditedRef.current = false;
                  setEditingBoxSize(null);
                }
              }}
            />
          );
        })() : null}
        {editingDimension ? (() => {
          const overlayPos = getOverlayPos(editingDimension.sketchPos);
          if (!overlayPos) return null;
          return (
            <input
              className="dimension-input sketch-dimension-input" autoComplete="off"
              style={{
                "--overlay-x": `${overlayPos.x}px`,
                "--overlay-y": `${overlayPos.y}px`,
              } as CSSProperties}
              value={editingDimension.value}
              autoFocus
              inputMode="text"
              data-wheel-step="length"
              onPointerDown={(event) => event.stopPropagation()}
              onFocus={(event) => event.currentTarget.select()}
              onInput={() => { dimensionEditedRef.current = true; }}
              onChange={(event) => {
                dimensionEditedRef.current = true;
                setEditingDimension((prev) => prev ? { ...prev, value: event.target.value } : null);
              }}
              onBlur={() => commitDimensionEdit()}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitDimensionEdit(event.altKey);
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  markEscapeHandled(event.nativeEvent);
                  cancelDimensionEdit();
                }
              }}
            />
          );
        })() : null}
      </section>
      {strokePanelOpen ? (
        <SketchStrokePanel
          stroke={profile.stroke}
          hasClosed={sketchLineKinds(displayProfile).closed}
          hasOpen={sketchLineKinds(displayProfile).open}
          accuracy={workspace.accuracy}
          showStepButtons={workspace.showFieldStepButtons}
          onChange={(stroke) => onStrokeChange?.(stroke)}
          silhouette={Boolean(profile.silhouette)}
          onSilhouetteChange={(silhouette) => onSilhouetteChange?.(silhouette)}
          onClose={() => onCloseStrokePanel?.()}
        />
      ) : null}
      {selectedImage && tool === "select" ? (
        <SketchImageInspector
          key={selectedImage.id}
          image={selectedImage}
          plate={{ width: workspace.width, depth: workspace.depth }}
          accuracy={workspace.accuracy}
          showStepButtons={workspace.showFieldStepButtons}
          revolve={operation === "revolve"}
          cropMode={cropMode}
          onCropMode={(on) => { setCropMode(on); if (on) setCalibration(null); }}
          calibration={imageCalibration}
          onCalibrate={(step) => {
            if (step.type === "start") {
              setCropMode(false);
              setCalibration({ imageId: selectedImage.id, points: [] });
            } else if (step.type === "cancel") {
              setCalibration(null);
            } else if (imageCalibration?.points.length === 2) {
              const patch = calibrateImage(selectedImage, imageCalibration.points[0], imageCalibration.points[1], step.length);
              if (patch) onUpdateImage(selectedImage.id, patch, t("sketch.imageCalibrated"));
              setCalibration(null);
            }
          }}
          onClose={() => onSelectMany([], [], [])}
          onUpdate={(patch, message, keyRunKey) => onUpdateImage(selectedImage.id, patch, message, keyRunKey)}
          onDelete={() => onDeleteImage(selectedImage.id)}
          trace={onTraceImage ? (tracing ? imageTrace : null) : undefined}
          onTrace={(on) => {
            setTraceImageId(on ? selectedImage.id : null);
            if (on) {
              setCropMode(false);
              setCalibration(null);
            }
          }}
          onApplyTrace={() => {
            // The trace for the settings as they are now, not the one still shown while a change waits for its pause.
            const trace = imageTrace.traceNow();
            if (!trace?.rings.length || !imageTrace.size) return;
            onTraceImage?.(selectedImage.id, trace, imageTrace.size);
            setTraceImageId(null);
          }}
        />
      ) : null}
      {selectedPoint && tool === "select" && !mirrorOpen ? (
        <div className="sketch-point-actions" aria-label={t("sketch.pointActions")}>
          {activeCornerDialog ? (
            cornerDialogContent
          ) : (
            <>
              <button type="button" title={`${t("sketch.makeCorner")} (1)`} aria-keyshortcuts="1" onClick={() => onSetPointMode(selectedPoint.id, "corner")}><CornerDownRight /><span>{t("sketch.corner")}</span></button>
              <button type="button" title={`${t("sketch.makeSmooth")} (3)`} aria-keyshortcuts="3" onClick={() => onSetPointMode(selectedPoint.id, "smooth")}><Waves /><span>{t("sketch.smooth")}</span></button>
              <button type="button" title={`${t("sketch.splitHandles")} (8)`} aria-keyshortcuts="8" onClick={() => onSetPointMode(selectedPoint.id, "split")}><Split /><span>{t("sketch.split")}</span></button>
              {canApplySketchCornerTreatment(displayProfile, selectedPoint.id) ? (
                <>
                  <span className="sketch-point-divider" />
                  <button
                    type="button"
                    title={t("sketch.filletCorner")}
                    onClick={() => setCornerDialog("fillet")}
                  >
                    <Spline />
                    <span>{t("sketch.fillet")}</span>
                  </button>
                  <button
                    type="button"
                    title={t("sketch.chamferCorner")}
                    onClick={() => setCornerDialog("chamfer")}
                  >
                    <Slash />
                    <span>{t("sketch.chamfer")}</span>
                  </button>
                </>
              ) : null}
              {mirrorButton}
              {coordinateFields(selectedPoint)}
              <GuideHelpLink section="sketchCurve" className="sketch-corner-help" iconSize={17} />
            </>
          )}
        </div>
      ) : null}
      {/* One point alone has the bar above, also when it is selected as a selection of several (audit gp34-71). */}
      {!selectedPoint && (manyCorners || manyLines || manyConstruction || canCurveThroughPoints || canSplitPoints || (selected?.kind === "multiple" && onMirror)) && tool === "select" && !mirrorOpen ? (
        <div className="sketch-point-actions" aria-label={t("sketch.pointActions")}>
          {activeCornerDialog && manyCorners ? (
            cornerDialogContent
          ) : (
            <>
              {manyCorners ? (
              <>
              <button
                type="button"
                title={tPlural(selectedCornerIds.length, "sketch.filletCorners", "sketch.filletCorners")}
                onClick={() => setCornerDialog("fillet")}
              >
                <Spline />
                <span>{t("sketch.fillet")}</span>
              </button>
              <button
                type="button"
                title={tPlural(selectedCornerIds.length, "sketch.chamferCorners", "sketch.chamferCorners")}
                onClick={() => setCornerDialog("chamfer")}
              >
                <Slash />
                <span>{t("sketch.chamfer")}</span>
              </button>
              </>
              ) : null}
              {manyCorners && manyLines ? <span className="sketch-point-divider" /> : null}
              {manyLines ? (
                <>
                  <button type="button" title={`${t("sketch.curveLineHint")} (2)`} aria-keyshortcuts="2" disabled={!canCurveLines} onClick={() => onCurveSegments?.(selectedLines.map((segment) => segment.id))}><Spline /><span>{t("sketch.curveLine")}</span></button>
                  <button type="button" title={`${t("sketch.straightenLineHint")} (1)`} aria-keyshortcuts="1" disabled={!canStraightenLines} onClick={() => onStraightenSegments?.(selectedLines.map((segment) => segment.id))}><Minus /><span>{t("sketch.straightenLine")}</span></button>
                </>
              ) : null}
              {manyConstruction ? (
                <button
                  type="button"
                  className={constructionToggle.allConstruction ? "active" : ""}
                  aria-pressed={constructionToggle.allConstruction}
                  title={t(constructionToggle.allConstruction ? "sketch.makeSolidHint" : "sketch.makeConstructionHint")}
                  onClick={() => onSetSegmentConstruction?.(selectedLines.map((segment) => segment.id), constructionToggle.nextConstruction)}
                >
                  <ToolbarConstructionLineIcon />
                  <span>{t(constructionToggle.allConstruction ? "sketch.makeSolid" : "sketch.makeConstruction")}</span>
                </button>
              ) : null}
              {canCurveThroughPoints ? (
                <>
                  {manyCorners || manyLines ? <span className="sketch-point-divider" /> : null}
                  <button type="button" title={t("sketch.curveThroughPointsHint")} onClick={() => onCurveThroughPoints?.(selectedCornerIds)}><Waves /><span>{t("sketch.curveThroughPoints")}</span></button>
                </>
              ) : null}
              {canSplitPoints ? (
                <>
                  {manyCorners || manyLines || canCurveThroughPoints ? <span className="sketch-point-divider" /> : null}
                  <button type="button" title={`${t("sketch.splitHandles")} (8)`} aria-keyshortcuts="8" onClick={() => onSetPointsMode?.(multiSplitPointIds, "split")}><Split /><span>{t("sketch.split")}</span></button>
                </>
              ) : null}
              {mirrorButton}
              {selected?.kind === "multiple" && selected.pointIds.length > 1 ? (
                <>
                  <span className="sketch-point-divider" />
                  <button
                    type="button"
                    className={keepProportions ? "active" : ""}
                    aria-pressed={keepProportions}
                    title={t("sketch.keepProportionsHint")}
                    onClick={toggleKeepProportions}
                  >
                    {keepProportions ? <Link /> : <Link2Off />}
                    <span>{t("sketch.keepProportions")}</span>
                  </button>
                  {onToggleOutlineLock ? (
                    <button
                      type="button"
                      className={selectionLock === "all" ? "active" : ""}
                      aria-pressed={selectionLock === "all"}
                      aria-keyshortcuts="L"
                      title={t(selectionLock === "all" ? "sketch.unlockOutlineHint" : "sketch.lockOutlineHint")}
                      onClick={onToggleOutlineLock}
                    >
                      {selectionLock === "all" ? <LockKeyhole /> : <LockKeyholeOpen />}
                      <span>{t(selectionLock === "all" ? "sketch.unlockOutline" : "sketch.lockOutline")}</span>
                    </button>
                  ) : null}
                  {selectedGeometryBounds ? (
                    <>
                      <span className="sketch-point-divider" />
                      <SketchImagePositionField
                        key={`selection-x:${selected.pointIds.join(",")}`}
                        className="sketch-selection-position"
                        label={t("sketch.selectionX")}
                        title={t("sketch.selectionPositionHint")}
                        value={selectedGeometryBounds.cx}
                        accuracy={workspace.accuracy}
                        disabled={selectionLocked}
                        onChange={(x) => moveSelectionBy(x - selectedGeometryBounds.cx, 0)}
                      />
                      <SketchImagePositionField
                        key={`selection-y:${selected.pointIds.join(",")}`}
                        className="sketch-selection-position"
                        label={t("sketch.selectionY")}
                        title={t("sketch.selectionPositionHint")}
                        value={displayY(selectedGeometryBounds.cz)}
                        accuracy={workspace.accuracy}
                        disabled={selectionLocked}
                        onChange={(y) => moveSelectionBy(0, insideZ(y) - selectedGeometryBounds.cz)}
                      />
                    </>
                  ) : null}
                  {canAlignOutlines ? (
                    <>
                      <span className="sketch-point-divider" />
                      {([
                        ["left", AlignStartVertical, "sketch.alignLeft"],
                        ["centerX", AlignCenterVertical, "sketch.alignCenterX"],
                        ["right", AlignEndVertical, "sketch.alignRight"],
                        ["top", AlignStartHorizontal, "sketch.alignTop"],
                        ["centerZ", AlignCenterHorizontal, "sketch.alignCenterZ"],
                        ["bottom", AlignEndHorizontal, "sketch.alignBottom"],
                      ] as const).map(([mode, Icon, label]) => (
                        <button key={mode} type="button" className="sketch-align-button" title={t(label)} aria-label={t(label)} onClick={() => alignOutlines(mode)}>
                          <Icon />
                        </button>
                      ))}
                    </>
                  ) : null}
                </>
              ) : null}
              <GuideHelpLink section={manyCorners ? "sketchCorners" : "sketchCurve"} className="sketch-corner-help" iconSize={17} />
            </>
          )}
        </div>
      ) : null}
      {selectedSegment && tool === "select" && relatePicking ? (
        <div className="sketch-point-actions" aria-label={t(relatePicking === "parallel" ? "sketch.makeParallel" : "sketch.makePerpendicular")}>
          <span className="sketch-corner-label">{t(relatePicking === "parallel" ? "sketch.relatePickParallel" : "sketch.relatePickPerpendicular")}</span>
          <button type="button" className="sketch-corner-cancel" title={t("common.cancel")} aria-label={t("common.cancel")} onClick={() => setRelatePicking(null)}><X /></button>
          <GuideHelpLink section="sketchCurve" className="sketch-corner-help" iconSize={17} />
        </div>
      ) : null}
      {selectedSegment && tool === "select" && onCurveSegment && onStraightenSegment && !mirrorOpen && !relatePicking ? (
        <div className="sketch-point-actions" aria-label={t("sketch.segmentActions")}>
          <button type="button" title={`${t("sketch.curveLineHint")} (2)`} aria-keyshortcuts="2" disabled={selectedSegmentCurved} onClick={() => onCurveSegment(selectedSegment.id)}><Spline /><span>{t("sketch.curveLine")}</span></button>
          <button type="button" title={`${t("sketch.straightenLineHint")} (1)`} aria-keyshortcuts="1" disabled={!selectedSegmentCurved && (selectedSegment.kind ?? "line") === "line"} onClick={() => onStraightenSegment(selectedSegment.id)}><Minus /><span>{t("sketch.straightenLine")}</span></button>
          {onFlipSegment && selectedSegmentCurved ? (
            <button type="button" title={t("sketch.flipCurveHint")} onClick={() => onFlipSegment(selectedSegment.id)}><ArrowUpDown /><span>{t("sketch.flipCurve")}</span></button>
          ) : null}
          {onSetSegmentConstruction ? (
            <button
              type="button"
              className={selectedSegment.construction ? "active" : ""}
              aria-pressed={Boolean(selectedSegment.construction)}
              title={t(selectedSegment.construction ? "sketch.makeSolidHint" : "sketch.makeConstructionHint")}
              onClick={() => onSetSegmentConstruction(selectedSegment.id, !selectedSegment.construction)}
            >
              <ToolbarConstructionLineIcon />
              <span>{t(selectedSegment.construction ? "sketch.makeSolid" : "sketch.makeConstruction")}</span>
            </button>
          ) : null}
          {onRelateLine && isStraightSketchLine(displayProfile, selectedSegment.id) ? (
            <>
              <span className="sketch-point-divider" />
              <button type="button" title={t("sketch.makeParallelHint")} onClick={() => setRelatePicking("parallel")}><ToolbarParallelLineIcon /><span>{t("sketch.makeParallel")}</span></button>
              <button type="button" title={t("sketch.makePerpendicularHint")} onClick={() => setRelatePicking("perpendicular")}><ToolbarPerpendicularLineIcon /><span>{t("sketch.makePerpendicular")}</span></button>
            </>
          ) : null}
          {mirrorButton}
          {coordinateFields(null)}
          <GuideHelpLink section="sketchCurve" className="sketch-corner-help" iconSize={17} />
        </div>
      ) : null}
      {mirrorOpen && selected && tool === "select" && onMirror ? (
        <div className="sketch-point-actions" aria-label={t("sketch.mirror")}>
          {mirrorPicking ? (
            <span className="sketch-corner-label">{t("sketch.mirrorPickLine")}</span>
          ) : (
            <>
              <button type="button" title={t("sketch.mirrorLeftRightHint")} onClick={() => { onMirror("vertical"); closeMirror(); }}><CaretsToAxisDashedVertical /><span>{t("sketch.mirrorLeftRight")}</span></button>
              <button type="button" title={t("sketch.mirrorTopBottomHint")} onClick={() => { onMirror("horizontal"); closeMirror(); }}><CaretsToAxisDashedHorizontal /><span>{t("sketch.mirrorTopBottom")}</span></button>
              <button type="button" title={t("sketch.mirrorAcrossLineHint")} onClick={() => setMirrorPicking(true)}><Slash /><span>{t("sketch.mirrorAcrossLine")}</span></button>
            </>
          )}
          <button type="button" className="sketch-corner-cancel" title={t("common.cancel")} aria-label={t("common.cancel")} onClick={closeMirror}><X /></button>
          <GuideHelpLink section="sketchMirror" className="sketch-corner-help" iconSize={17} />
        </div>
      ) : null}
      {scrollbarsOn && svgSize.width > 0 && svgSize.height > 0 ? (
        <SketchScrollbars
          pan={pan}
          board={board}
          shown={{ width: svgSize.width * screenUnit, depth: svgSize.height * screenUnit }}
          viewPx={svgSize}
          onSlide={slideView}
        />
      ) : null}
      <div className="grid-settings">
        <SnapGridControl units={workspace.units} scale={workspace.scale} showStuds={showStuds} onUnitsChange={onUnitsChange ? changeUnits : undefined} customGrids={workspace.customSnapGrids} snap={snap} snapOpen={snapOpen} onSnapChange={chooseSnap} onSnapOpenChange={setSnapOpen} />
      </div>
      {memoryMeter}
      {!presentation && snapMenuAt ? (
        <SnapGridPointerMenu x={snapMenuAt.x} y={snapMenuAt.y} units={workspace.units} scale={workspace.scale} showStuds={showStuds} onUnitsChange={onUnitsChange ? changeUnits : undefined} customGrids={workspace.customSnapGrids} snap={snap} onSnapChange={chooseSnap} onClose={closeSnapMenuAt} />
      ) : null}
    </main>
  );
}

type ImageCalibrationStep = { type: "start" } | { type: "cancel" } | { type: "apply"; length: number };

/** The extrusion height edited directly in the sketch badge (#3200): taken with Enter or on leaving the field, put back when it does not fit. */
export function ExtrudeHeightField({
  height,
  workspace = DEFAULT_WORKPLANE_WORKSPACE,
  onChange,
}: {
  height: number;
  workspace?: SketchExtrudeHeightWorkspace;
  onChange: (height: number) => void;
}) {
  const unit = lengthDisplayUnit(workspace);
  const formatted = formatSketchExtrudeHeight(height, workspace);
  const [draft, setDraftState] = useState(formatted);
  const draftRef = useRef(formatted);
  const setDraft = (next: string) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const [edited, setEdited] = useState(false);
  const editedRef = useRef(false);
  // Escape leaves the field at once, when this render still holds what was typed: it must not be taken.
  const cancelledRef = useRef(false);
  useEffect(() => {
    setDraft(formatted);
    editedRef.current = false;
    setEdited(false);
  }, [formatted]);
  const value = edited ? parseSketchExtrudeHeightMm(draft, height, workspace) : height;
  const valid = isSketchExtrudeHeight(value);
  const hint = t("sketch.extrudeHeightHint", {
    min: formatLengthWithUnit(MIN_SKETCH_EXTRUDE_HEIGHT, { ...workspace, inchFormat: "decimal" }),
    max: formatLengthWithUnit(MAX_SKETCH_EXTRUDE_HEIGHT, { ...workspace, inchFormat: "decimal" }),
  });
  const apply = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      editedRef.current = false;
      setEdited(false);
      setDraft(formatted);
      return;
    }
    if (!editedRef.current) {
      setDraft(formatted);
      return;
    }
    editedRef.current = false;
    setEdited(false);
    const parsed = parseSketchExtrudeHeightMm(draftRef.current, height, workspace);
    if (!isSketchExtrudeHeight(parsed)) {
      setDraft(formatted);
    } else if (Math.abs(parsed - height) >= 1e-9) {
      onChange(parsed);
      setDraft(formatSketchExtrudeHeight(parsed, workspace));
    } else {
      setDraft(formatted);
    }
  };
  return (
    <label className="sketch-extrude-height" title={hint}>
      {t("sketch.extrudeHeight")}
      <input
        type="text"
        inputMode="decimal"
        dir="ltr"
        data-sketch-extrude-height="true"
        aria-label={hint}
        aria-invalid={!valid}
        value={draft}
        onFocus={(event) => {
          cancelledRef.current = false;
          editedRef.current = false;
          setEdited(false);
          selectWholeValue(event.currentTarget);
        }}
        onInput={() => {
          editedRef.current = true;
          setEdited(true);
        }}
        onChange={(event) => {
          editedRef.current = true;
          setEdited(true);
          setDraft(event.currentTarget.value);
        }}
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            markEscapeHandled(event.nativeEvent);
            setDraft(formatted);
            cancelledRef.current = true;
            editedRef.current = false;
            setEdited(false);
            event.currentTarget.blur();
          }
          event.stopPropagation();
        }}
      />
      <span dir="ltr">{unit.label}</span>
    </label>
  );
}

/** The size of a swept section at the end of its path (#2263): taken with Enter or on leaving the field, put back when it does not fit. */
export function SweepEndSizeField({ size, onChange }: { size: number; onChange: (size: number) => void }) {
  const [draft, setDraft] = useState(String(size));
  const value = parseMeasurementInput(draft);
  // Escape leaves the field at once, when this render still holds what was typed: it must not be taken.
  const cancelledRef = useRef(false);
  const apply = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    if (!isSweepEndSize(value)) setDraft(String(size));
    else if (value !== size) onChange(value);
    else setDraft(String(size));
  };
  return (
    <label className="sketch-sweep-end-size" title={t("sketch.sweepEndSizeHint", { min: MIN_SWEEP_END_SIZE, max: MAX_SWEEP_END_SIZE })}>
      {t("sketch.sweepEndSize")}
      <input
        type="text"
        inputMode="decimal"
        aria-label={t("sketch.sweepEndSizeHint", { min: MIN_SWEEP_END_SIZE, max: MAX_SWEEP_END_SIZE })}
        aria-invalid={!isSweepEndSize(value)}
        value={draft}
        onFocus={(event) => selectWholeValue(event.currentTarget)}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            event.preventDefault();
            markEscapeHandled(event.nativeEvent);
            setDraft(String(size));
            cancelledRef.current = true;
            event.currentTarget.blur();
          }
          event.stopPropagation();
        }}
      />
      %
    </label>
  );
}

function SketchImageInspector({
  image,
  plate,
  accuracy,
  showStepButtons = false,
  revolve,
  cropMode,
  onCropMode,
  calibration,
  onCalibrate,
  onClose,
  onUpdate,
  onDelete,
  trace,
  onTrace,
  onApplyTrace,
}: {
  image: SketchImage;
  /** The printer's plate, which sets how far width and height go (#1727). */
  plate: { width: number; depth: number };
  accuracy: 1 | 2 | 3;
  showStepButtons?: boolean;
  /** Revolving: x = 0 is the axis, so centring on it is the point. */
  revolve: boolean;
  cropMode: boolean;
  onCropMode: (on: boolean) => void;
  calibration: { points: Array<{ x: number; z: number }> } | null;
  onCalibrate: (step: ImageCalibrationStep) => void;
  onClose: () => void;
  onUpdate: (patch: Partial<SketchImage>, message?: string, keyRunKey?: string) => void;
  onDelete: () => void;
  /** Trace: its state while it is on, null while it is off; left out where the sketch cannot take traced outlines. */
  trace?: SketchImageTraceState | null;
  onTrace: (on: boolean) => void;
  onApplyTrace: () => void;
}) {
  useLanguage();
  const measured = calibration?.points.length === 2 ? Math.hypot(calibration.points[1].x - calibration.points[0].x, calibration.points[1].z - calibration.points[0].z) : 0;
  const formattedMeasured = measured > 0 ? formatDimension(measured, accuracy) : "";
  const [calibrateDraft, setCalibrateDraft] = useState(formattedMeasured);
  useEffect(() => setCalibrateDraft(formattedMeasured), [formattedMeasured]);
  const applyCalibration = () => {
    const length = parseLengthMm(calibrateDraft);
    if (Number.isFinite(length) && length > 0) onCalibrate({ type: "apply", length });
  };
  const aspect = image.width / Math.max(0.5, image.depth);
  const sizeLimits = sketchImageSizeLimits(plate, image);
  const sliderKey = (field: string, run?: number) => (run !== undefined ? `image-slider:${image.id}:${field}:${run}` : undefined);
  const updateWidth = (width: number, run?: number) => onUpdate({
    width,
    ...(image.lockAspect !== false ? { depth: Math.max(0.5, width / aspect) } : {}),
  }, t("sketch.imageWidthUpdated"), sliderKey("width", run));
  const updateDepth = (depth: number, run?: number) => onUpdate({
    depth,
    ...(image.lockAspect !== false ? { width: Math.max(0.5, depth * aspect) } : {}),
  }, t("sketch.imageHeightUpdated"), sliderKey("depth", run));

  // Verdecken die Einstellungen das Bild, das man gerade nachzeichnet, zieht
  // man sie an der Titelleiste weg - wie die Einstellungen im 3D-Editor.
  const movable = useMovablePanel<HTMLElement>("layerling.sketch.imageSettingsPosition", IMAGE_SETTINGS_PANEL);

  return (
    <aside
      ref={movable.panelRef}
      className={`shape-inspector sketch-image-inspector ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={t("sketch.imageSettings", { name: image.name })}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="shape-inspector-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
        <button className="inspector-header-icon" type="button" aria-label={t("sketch.closeImageSettings")} onClick={onClose}>
          <ChevronUp size={16} />
        </button>
        <strong>{image.name}</strong>
        <div className="inspector-header-actions">
          <GuideHelpLink section="sketchImage" className="inspector-help-link" />
          <button
            className={image.locked ? "inspector-header-icon active" : "inspector-header-icon"}
            type="button"
            aria-label={image.locked ? t("sketch.unlockImage") : t("sketch.lockImage")}
            title={image.locked ? t("sketch.unlockImageHint") : t("sketch.lockImageHint")}
            onClick={() => onUpdate({ locked: !image.locked }, image.locked ? t("sketch.imageUnlocked") : t("sketch.imageLocked"))}
          >
            {image.locked ? <LockKeyhole size={16} /> : <LockKeyholeOpen size={16} />}
          </button>
          <button className="inspector-header-icon danger" type="button" aria-label={t("sketch.deleteImage")} title={image.locked ? t("sketch.unlockBeforeDelete") : t("sketch.deleteImageHint")} onClick={onDelete} disabled={image.locked}>
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      <div className="sketch-image-preview-card">
        <img src={image.dataUrl} alt="" />
        <span dir="ltr">{image.pixelWidth} × {image.pixelHeight} px</span>
      </div>
      <div className="property-card sketch-image-calibrate-card">
        <div className="property-list">
          <button className={`sketch-image-aspect-toggle ${calibration ? "active" : ""}`} type="button" disabled={image.locked} onClick={() => onCalibrate({ type: calibration ? "cancel" : "start" })}>
            <Ruler size={17} />
            <span>{calibration ? t("sketch.calibrateCancel") : t("sketch.calibrateImage")}</span>
          </button>
          {calibration && calibration.points.length < 2 ? (
            <p className="sketch-image-hint">{t(calibration.points.length === 0 ? "sketch.calibrateFirst" : "sketch.calibrateSecond")}</p>
          ) : null}
          {calibration && calibration.points.length === 2 ? (
            <label className="sketch-image-position-field sketch-image-calibrate-field">
              <span>{t("sketch.calibrateLength")}</span>
              <div className="sketch-image-range-row">
                <input
                  className="sketch-image-number-input"
                  type="text"
                  inputMode="decimal"
                  data-wheel-step="length"
                  autoFocus
                  value={calibrateDraft}
                  onFocus={(event) => selectWholeValue(event.currentTarget)}
                  onChange={(event) => setCalibrateDraft(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                    if (event.key === "Enter") {
                      event.preventDefault();
                      applyCalibration();
                    } else if (event.key === "Escape") {
                      event.preventDefault();
                      event.stopPropagation();
                      markEscapeHandled(event.nativeEvent);
                      onCalibrate({ type: "cancel" });
                    }
                  }}
                />
                <span>{currentLengthUnitLabel()}</span>
              </div>
              <button className="sketch-image-aspect-toggle active" type="button" onClick={applyCalibration}>
                <Check size={17} />
                <span>{t("sketch.calibrateApply")}</span>
              </button>
            </label>
          ) : null}
        </div>
      </div>
      {trace !== undefined ? (
        <SketchImageTraceCard image={image} trace={trace} showStepButtons={showStepButtons} onTrace={onTrace} onApply={onApplyTrace} />
      ) : null}
      <div className="property-card">
        <div className="property-card-header static"><span>{t("sketch.imageProperties")}</span></div>
        <div className="property-list">
          <SketchImageRange label={t("sketch.imageWidth")} value={image.width} min={0.5} max={sizeLimits.slider} typedMax={sizeLimits.typed} accuracy={accuracy} disabled={image.locked} showStepButtons={showStepButtons} onChange={updateWidth} />
          <SketchImageRange label={t("sketch.imageHeight")} value={image.depth} min={0.5} max={sizeLimits.slider} typedMax={sizeLimits.typed} accuracy={accuracy} disabled={image.locked} showStepButtons={showStepButtons} onChange={updateDepth} />
          <SketchImageRange label={t("sketch.imageOpacity")} value={(image.opacity ?? 0.55) * 100} min={5} max={100} accuracy={1} suffix="%" disabled={image.locked} allowStepButtons={false} onChange={(opacity, run) => onUpdate({ opacity: opacity / 100 }, t("sketch.imageOpacityUpdated"), sliderKey("opacity", run))} />
          <SketchImageRange label={t("sketch.imageBrightness")} value={imageTone(image).brightness * 100} min={-100} max={100} accuracy={1} whole suffix="%" disabled={image.locked} showStepButtons={showStepButtons} onChange={(brightness, run) => onUpdate({ brightness: brightness / 100 }, t("sketch.imageToneUpdated"), sliderKey("brightness", run))} />
          <SketchImageRange label={t("sketch.imageContrast")} value={imageTone(image).contrast * 100} min={10} max={400} accuracy={1} whole suffix="%" disabled={image.locked} showStepButtons={showStepButtons} onChange={(contrast, run) => onUpdate({ contrast: contrast / 100 }, t("sketch.imageToneUpdated"), sliderKey("contrast", run))} />
          <SketchImagePositionField label={t("sketch.imagePositionX")} value={image.x} accuracy={accuracy} disabled={image.locked} onChange={(x) => onUpdate({ x }, t("sketch.imageMoved"))} />
          <SketchImagePositionField label={t("sketch.imagePositionY")} value={displayY(image.z)} accuracy={accuracy} disabled={image.locked} onChange={(y) => onUpdate({ z: insideZ(y) }, t("sketch.imageMoved"))} />
          <button className={`sketch-image-aspect-toggle ${image.lockAspect !== false ? "active" : ""}`} type="button" disabled={image.locked} onClick={() => onUpdate({ lockAspect: image.lockAspect === false }, t("sketch.imageAspectUpdated"))}>
            {image.lockAspect !== false ? <Link size={17} /> : <Link2Off size={17} />}
            <span>{image.lockAspect !== false ? t("sketch.aspectLocked") : t("sketch.aspectUnlocked")}</span>
          </button>
        </div>
      </div>
      <div className="property-card">
        <div className="property-card-header static"><span>{t("sketch.imageAlign")}</span></div>
        <div className="property-list sketch-image-align">
          <SketchImageRange label={t("sketch.imageRotation")} value={image.rotation ?? 0} min={-180} max={180} accuracy={2} suffix="°" disabled={image.locked} showStepButtons={showStepButtons} onChange={(rotation, run) => onUpdate({ rotation: normalizeImageRotation(rotation) }, t("sketch.imageRotated"), sliderKey("rotation", run))} />
          <div className="sketch-image-action-row">
            <button className="sketch-image-aspect-toggle" type="button" disabled={image.locked} title={revolve ? t("sketch.centreImageAxisHint") : undefined} onClick={() => onUpdate(centreImage("x"), t("sketch.imageCentred"))}>
              <AlignCenterVertical size={17} />
              <span>{t("sketch.centreImageX")}</span>
            </button>
            <button className="sketch-image-aspect-toggle" type="button" disabled={image.locked} onClick={() => onUpdate(centreImage("z"), t("sketch.imageCentred"))}>
              <AlignCenterHorizontal size={17} />
              <span>{t("sketch.centreImageY")}</span>
            </button>
          </div>
          {revolve ? <p className="sketch-image-hint">{t("sketch.centreImageAxisHint")}</p> : null}
          <button className={`sketch-image-aspect-toggle ${cropMode ? "active" : ""}`} type="button" disabled={image.locked} onClick={() => onCropMode(!cropMode)}>
            <Crop size={17} />
            <span>{cropMode ? t("sketch.cropImageDone") : t("sketch.cropImage")}</span>
          </button>
          {cropMode ? <p className="sketch-image-hint">{t("sketch.cropImageHint")}</p> : null}
          {image.crop ? (
            <button className="sketch-image-aspect-toggle" type="button" disabled={image.locked} onClick={() => onUpdate(uncropImage(image), t("sketch.imageUncropped"))}>
              <span>{t("sketch.uncropImage")}</span>
            </button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

const TRACE_PARTS: readonly TracePart[] = ["dark", "light", "object", "lasso"];
const TRACE_PART_LABELS: Record<TracePart, "sketch.traceDark" | "sketch.traceLight" | "sketch.traceObject" | "sketch.traceLassoOnly"> = {
  dark: "sketch.traceDark",
  light: "sketch.traceLight",
  object: "sketch.traceObject",
  lasso: "sketch.traceLassoOnly",
};

/**
 * Trace (Nachzeichnen): the button that starts it and, while it is on, its settings - which part of the
 * picture is the shape (dark, light, or the object before its background), the threshold, how many
 * points, from what turn a point is a corner, how small a speck is left out, whether holes stay - and
 * Pick areas, with the list of holes and areas: each can be taken out (✕) or, with cut out off, drawn
 * as a construction line. The outlines show over the picture as the settings change; Apply makes them
 * sketch points.
 */
function SketchImageTraceCard({
  image,
  trace,
  showStepButtons = false,
  onTrace,
  onApply,
}: {
  image: SketchImage;
  trace: SketchImageTraceState | null;
  showStepButtons?: boolean;
  onTrace: (on: boolean) => void;
  onApply: () => void;
}) {
  if (!trace) {
    return (
      <div className="property-card sketch-image-trace-card">
        <div className="property-list">
          <button className="sketch-image-aspect-toggle" type="button" title={t("sketch.traceImageHint")} onClick={() => onTrace(true)}>
            <WandSparkles size={17} />
            <span>{t("sketch.traceImage")}</span>
          </button>
        </div>
      </div>
    );
  }
  const { settings, range, size } = trace;
  const pixel = size ? tracedPixelSize(image, size) : null;
  // A speck by the side of a square of its area, in mm on the plate.
  const speckSide = settings && pixel ? Math.sqrt(settings.speck * pixel.x * pixel.z) : 0;
  const maxSpeckSide = Math.max(0.5, Math.min(image.width, image.depth) / 10);
  const outlines = trace.trace?.rings.length ?? 0;
  // The list: the holes in the order they come, then the clicked areas in the order they were clicked.
  const rings = trace.trace?.rings ?? [];
  const holes = rings.filter((ring) => ring.source === "hole");
  const areaRings = new Map(rings.filter((ring) => ring.source === "area").map((ring) => [ring.key, ring]));
  const areas = (settings?.areas ?? []).map((area) => areaRings.get(`a:${area.id}`)).filter((ring): ring is NonNullable<typeof ring> => Boolean(ring));
  const listed = [
    ...holes.map((ring, index) => ({ ring, name: t("sketch.traceHoleItem", { number: index + 1 }) })),
    ...areas.map((ring, index) => ({ ring, name: t("sketch.traceAreaItem", { number: index + 1 }) })),
  ];
  const removedHoles = (settings?.removed ?? []).length;
  // The regions drawn by hand, each named by what drew it: the lasso's, and the corners clicked (Cut away).
  const regions = settings?.regions ?? [];
  const regionNames = new Map<string, string>();
  let lassoCount = 0;
  let cornerCount = 0;
  for (const region of regions) {
    regionNames.set(region.id, region.lasso
      ? t("sketch.traceLassoItem", { number: (lassoCount += 1) })
      : t("sketch.traceTrimItem", { number: (cornerCount += 1) }));
  }
  const lassoOnly = settings?.part === "lasso";
  return (
    <div className="property-card sketch-image-trace-card">
      <div className="property-card-header static"><span>{t("sketch.traceImage")}</span></div>
      <div className="property-list">
        {trace.failed ? <p className="sketch-image-hint">{t("sketch.traceUnreadable")}</p> : null}
        {!settings && !trace.failed ? <p className="sketch-image-hint">{t("sketch.traceLoading")}</p> : null}
        {settings && range && pixel ? (
          <>
            <div className="edge-modifier-field shell-openings sketch-trace-parts" role="radiogroup" aria-label={t("sketch.tracePart")}>
              <span>{t("sketch.tracePart")}</span>
              <div className="shell-opening-options">
                {TRACE_PARTS.map((part) => (
                  <button key={part} type="button" role="radio" aria-checked={settings.part === part} className={settings.part === part ? "active" : ""} onClick={() => trace.change({ part })}>
                    {t(TRACE_PART_LABELS[part])}
                  </button>
                ))}
              </div>
              {settings.part === "object" ? <small className="sketch-stroke-note">{t("sketch.traceObjectHint")}</small> : null}
              {lassoOnly ? <small className="sketch-stroke-note">{t("sketch.traceLassoOnlyHint")}</small> : null}
            </div>
            {/* Lasso only has nothing of the picture's own to set a threshold for, nor holes of its own. */}
            {lassoOnly ? null : (
              <SketchImageRange label={t("sketch.traceThreshold")} value={settings.threshold * 100} min={2} max={98} accuracy={1} whole suffix="%" showStepButtons={showStepButtons} onChange={(value) => trace.change({ threshold: value / 100 })} />
            )}
            <SketchImageRange label={t("sketch.tracePoints")} value={settings.points} min={range.fewest} max={Math.max(range.fewest, range.most)} accuracy={1} whole suffix="" disabled={range.most <= range.fewest} showStepButtons={showStepButtons} onChange={(points) => trace.change({ points })} />
            <p className="sketch-image-hint">
              {outlines ? t("sketch.traceCount", { points: trace.trace?.points ?? 0, corners: trace.trace?.corners ?? 0 }) : t("sketch.traceNothing")}
            </p>
            {trace.trace?.refined ? <p className="sketch-image-hint">{t("sketch.traceRefined")}</p> : null}
            <SketchImageRange label={t("sketch.traceCorners")} value={settings.cornerAngle} min={MIN_TRACE_CORNER_ANGLE} max={MAX_TRACE_CORNER_ANGLE} accuracy={1} whole suffix="°" showStepButtons={showStepButtons} onChange={(cornerAngle) => trace.change({ cornerAngle })} />
            {settings.cornerAngle >= MAX_TRACE_CORNER_ANGLE ? <p className="sketch-image-hint">{t("sketch.traceNoCorners")}</p> : null}
            <SketchImageRange label={t("sketch.traceSpeck")} value={speckSide} min={0} max={maxSpeckSide} accuracy={2} showStepButtons={showStepButtons} onChange={(side) => trace.change({ speck: (side * side) / Math.max(1e-12, pixel.x * pixel.z) })} />
            {lassoOnly ? null : (
              <button className={`sketch-image-aspect-toggle ${settings.holes ? "active" : ""}`} type="button" aria-pressed={settings.holes} onClick={() => trace.change({ holes: !settings.holes })}>
                {settings.holes ? <Check size={17} /> : <X size={17} />}
                <span>{t("sketch.traceHoles")}</span>
              </button>
            )}
            <button className={`sketch-image-aspect-toggle ${trace.picking ? "active" : ""}`} type="button" aria-pressed={trace.picking} title={t("sketch.tracePickAreasHint")} onClick={() => trace.setPicking(!trace.picking)}>
              <Crosshair size={17} />
              <span>{t("sketch.tracePickAreas")}</span>
            </button>
            {trace.picking ? <p className="sketch-image-hint">{t("sketch.tracePickAreasHint")}</p> : null}
            {trace.areaRejected ? <p className="sketch-image-hint">{t("sketch.traceAreaAtEdge")}</p> : null}
            {trace.picking || areas.length ? (
              <SketchImageRange label={t("sketch.traceAreaTolerance")} value={(settings.areaTolerance ?? 0.12) * 100} min={1} max={50} accuracy={1} whole suffix="%" showStepButtons={showStepButtons} onChange={(value) => trace.change({ areaTolerance: value / 100 })} />
            ) : null}
            <button className={`sketch-image-aspect-toggle ${trace.drawing === "lasso" ? "active" : ""}`} type="button" aria-pressed={trace.drawing === "lasso"} title={t("sketch.traceLassoHint")} onClick={() => trace.setDrawing(trace.drawing === "lasso" ? null : "lasso")}>
              <Magnet size={17} />
              <span>{t("sketch.traceLasso")}</span>
            </button>
            {trace.drawing === "lasso" ? <p className="sketch-image-hint">{t("sketch.traceLassoHint")}</p> : null}
            <button className={`sketch-image-aspect-toggle ${trace.drawing === "cut" ? "active" : ""}`} type="button" aria-pressed={trace.drawing === "cut"} title={t("sketch.traceTrimHint")} onClick={() => trace.setDrawing(trace.drawing === "cut" ? null : "cut")}>
              <Scissors size={17} />
              <span>{t("sketch.traceTrim")}</span>
            </button>
            {trace.drawing === "cut" ? <p className="sketch-image-hint">{t("sketch.traceTrimHint")}</p> : null}
            {trace.drawing && trace.anchors.length ? (
              <div className="sketch-image-action-row">
                <button className="sketch-image-aspect-toggle active" type="button" disabled={trace.anchors.length < 3} onClick={() => trace.closeDraft()}>
                  <Check size={17} />
                  <span>{t("sketch.traceTrimClose")}</span>
                </button>
                <button className="sketch-image-aspect-toggle" type="button" onClick={() => trace.discardDraft()}>
                  <X size={17} />
                  <span>{t("sketch.traceTrimDiscard")}</span>
                </button>
              </div>
            ) : null}
            {listed.length || removedHoles || regions.length ? (
              <div className="sketch-trace-list" role="group" aria-label={t("sketch.traceList")}>
                <span className="sketch-trace-list-title">{t("sketch.traceList")}</span>
                <ul>
                  {listed.map(({ ring, name }) => {
                    const cut = !ring.line;
                    return (
                      <li
                        key={ring.key}
                        className={ring.key === trace.highlight ? "highlight" : undefined}
                        onPointerEnter={() => trace.setHighlight(ring.key)}
                        onPointerLeave={() => trace.setHighlight(null)}
                      >
                        <span className="sketch-trace-item-name">{name}</span>
                        <label className="sketch-trace-item-cut" title={t("sketch.traceCutHint")}>
                          <input type="checkbox" checked={cut} onChange={(event) => trace.setCut(ring.key, event.currentTarget.checked)} />
                          <span>{t("sketch.traceCut")}</span>
                        </label>
                        <button className="inspector-header-icon" type="button" aria-label={t("sketch.traceRemove", { name })} title={t("sketch.traceRemove", { name })} onClick={() => trace.remove(ring.key)}>
                          <X size={15} />
                        </button>
                      </li>
                    );
                  })}
                  {regions.map((region) => {
                    const name = regionNames.get(region.id) ?? "";
                    const highlightKey = `r:${region.id}`;
                    return (
                      <li
                        key={highlightKey}
                        className={`region-item${highlightKey === trace.highlight ? " highlight" : ""}`}
                        onPointerEnter={() => trace.setHighlight(highlightKey)}
                        onPointerLeave={() => trace.setHighlight(null)}
                      >
                        <span className="sketch-trace-item-name">{name}</span>
                        <select
                          className="sketch-trace-item-action"
                          aria-label={t("sketch.traceRegionAction", { name })}
                          title={t("sketch.traceRegionAction", { name })}
                          value={region.add ? "add" : "cut"}
                          onChange={(event) => trace.setRegionAdd(region.id, event.currentTarget.value === "add")}
                        >
                          <option value="add">{t("sketch.traceRegionAdd")}</option>
                          <option value="cut">{t("sketch.traceTrim")}</option>
                        </select>
                        <button className="inspector-header-icon" type="button" aria-label={t("sketch.traceRemove", { name })} title={t("sketch.traceRemove", { name })} onClick={() => trace.removeRegion(region.id)}>
                          <X size={15} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {listed.length ? <p className="sketch-image-hint">{t("sketch.traceCutHint")}</p> : null}
                {removedHoles ? (
                  <button className="sketch-image-aspect-toggle" type="button" onClick={() => trace.restoreHoles()}>
                    <span>{t("sketch.traceRestoreHoles", { count: removedHoles })}</span>
                  </button>
                ) : null}
              </div>
            ) : null}
            <p className="sketch-image-hint">{t("sketch.traceHint")}</p>
          </>
        ) : null}
        <div className="sketch-image-action-row">
          <button className="sketch-image-aspect-toggle active" type="button" disabled={!outlines} onClick={onApply}>
            <Check size={17} />
            <span>{t("sketch.traceApply")}</span>
          </button>
          <button className="sketch-image-aspect-toggle" type="button" onClick={() => onTrace(false)}>
            <X size={17} />
            <span>{t("common.cancel")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

const STROKE_PANEL: MovablePanelOptions = {
  floatingStyle: { right: "auto", bottom: "auto" },
  dockedAt: (area, panel) => ({ left: area.width - panel.width, top: 0 }),
};

/**
 * Stroke (#154): the sketch becomes a line of a width instead of a filled area - a closed outline
 * a frame, an open line a stripe. Where the wall lies only matters for closed outlines, the ends
 * only for open lines; both are always shown, with a hint when nothing in the sketch uses them.
 */
function SketchStrokePanel({
  stroke,
  hasClosed,
  hasOpen,
  accuracy,
  showStepButtons = false,
  onChange,
  silhouette,
  onSilhouetteChange,
  onClose,
}: {
  stroke: SketchStroke | undefined;
  hasClosed: boolean;
  hasOpen: boolean;
  accuracy: 1 | 2 | 3;
  showStepButtons?: boolean;
  onChange: (stroke: SketchStroke | undefined) => void;
  silhouette: boolean;
  onSilhouetteChange: (silhouette: boolean) => void;
  onClose: () => void;
}) {
  const movable = useMovablePanel<HTMLElement>("layerling.sketch.strokePanelPosition", STROKE_PANEL);
  const lastStroke = useRef<SketchStroke>(stroke ?? DEFAULT_SKETCH_STROKE);
  if (stroke) lastStroke.current = stroke;
  const current = stroke ?? lastStroke.current;
  const set = (patch: Partial<SketchStroke>) => onChange({ ...current, ...patch });
  type StrokeSideChoice = "left" | "center" | "right";
  const sideChoices: readonly StrokeSideChoice[] = ["left", "center", "right"];
  const setSide = (choice: StrokeSideChoice) => {
    const { side: _side, ...rest } = current;
    onChange(choice === "center" ? rest : { ...rest, side: choice });
  };
  const sideValue: StrokeSideChoice = current.side ?? "center";
  const sideLabel = (choice: StrokeSideChoice) => (choice === "center" ? t("sketch.strokeAlign.center") : t(`sketch.strokeSide.${choice}`));
  // Open lines alone offer Left / Centred / Right; mixed sketches keep Position for closed outlines and add a row for open lines (#3115).
  const openOnly = hasOpen && !hasClosed;
  const options = <T extends string>(label: string, values: readonly T[], value: T, labelOf: (option: T) => string, apply: (next: T) => void, note?: string, tooltip?: string) => (
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={label} title={tooltip}>
      <span>{label}</span>
      <div className="shell-opening-options">
        {values.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            className={value === option ? "active" : ""}
            disabled={!stroke}
            title={tooltip}
            onClick={() => apply(option)}
          >
            {labelOf(option)}
          </button>
        ))}
      </div>
      {note ? <small className="sketch-stroke-note">{note}</small> : null}
    </div>
  );
  return (
    <aside
      ref={movable.panelRef}
      className={`shape-inspector sketch-stroke-panel ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={t("sketch.strokeTitle")}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="shape-inspector-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
        <button className="inspector-header-icon" type="button" aria-label={t("sketch.strokeClose")} onClick={onClose}>
          <ChevronUp size={16} />
        </button>
        <strong>{t("sketch.strokeTitle")}</strong>
        <div className="inspector-header-actions">
          <GuideHelpLink section="sketchStroke" className="inspector-help-link" />
        </div>
      </div>
      <div className="property-card">
        <div className="property-list">
          <label className="sketch-stroke-toggle">
            <input type="checkbox" checked={Boolean(stroke)} onChange={(event) => onChange(event.currentTarget.checked ? current : undefined)} />
            <span>{t("sketch.strokeOn")}</span>
          </label>
          <SketchImageRange label={t("sketch.strokeWidth")} value={current.width} min={MIN_SKETCH_STROKE_WIDTH} max={20} typedMax={MAX_SKETCH_STROKE_WIDTH} accuracy={accuracy} disabled={!stroke} showStepButtons={showStepButtons} onChange={(width) => set({ width })} />
          {openOnly
            ? options<StrokeSideChoice>(t("sketch.strokeAlign"), sideChoices, sideValue, sideLabel, setSide, t("sketch.strokeSideHint"), t("sketch.strokeSideHint"))
            : (
              <>
                {options<SketchStrokeAlign>(t("sketch.strokeAlign"), SKETCH_STROKE_ALIGNS, current.align, (option) => t(`sketch.strokeAlign.${option}`), (align) => set({ align }), hasClosed ? undefined : t("sketch.strokeAlignHint"))}
                {hasOpen ? options<StrokeSideChoice>(t("sketch.strokeSide"), sideChoices, sideValue, sideLabel, setSide, t("sketch.strokeSideHint"), t("sketch.strokeSideHint")) : null}
              </>
            )}
          {options<SketchStrokeJoin>(t("sketch.strokeJoin"), SKETCH_STROKE_JOINS, current.join, (option) => t(`sketch.strokeJoin.${option}`), (join) => set({ join }))}
          {options<SketchStrokeCap>(t("sketch.strokeCap"), SKETCH_STROKE_CAPS, current.cap, (option) => t(`sketch.strokeCap.${option}`), (cap) => set({ cap }), hasOpen ? undefined : t("sketch.strokeCapHint"))}
          <label className="sketch-stroke-toggle">
            <input type="checkbox" checked={silhouette} onChange={(event) => onSilhouetteChange(event.currentTarget.checked)} />
            <span>{t("prop.sketchSilhouette")}</span>
          </label>
          <small className="sketch-stroke-note">{t("sketch.silhouetteHint")}</small>
        </div>
      </div>
    </aside>
  );
}

export function SketchImageRange({
  label,
  value,
  min,
  max,
  typedMax = max,
  accuracy,
  suffix = "mm",
  disabled = false,
  whole = false,
  showStepButtons = false,
  allowStepButtons = true,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  /** The end of the slider. */
  max: number;
  /** How far a typed value may go, when that is further than the slider (#1727). */
  typedMax?: number;
  accuracy: 1 | 2 | 3;
  suffix?: string;
  disabled?: boolean;
  /** A count: whole numbers only, in steps of one. */
  whole?: boolean;
  showStepButtons?: boolean;
  allowStepButtons?: boolean;
  onChange: (value: number, sliderRun?: number) => void;
}) {
  const simple = useSimpleMode();
  const showButtons = allowStepButtons && (simple || showStepButtons);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const upperLimit = Math.max(max, typedMax);
  const shownValue = clamp(Number.isFinite(value) ? value : min, min, upperLimit);
  const safeValue = clamp(shownValue, min, max);
  const isLength = suffix === "mm";
  const formatValue = isLength ? formatDimension : whole ? formatWholeNumber : formatPlainNumber;
  const formatted = formatValue(shownValue, accuracy);
  const [draft, setDraftState] = useState(formatted);
  const draftRef = useRef(draft);
  const setDraft = (next: string) => {
    draftRef.current = next;
    setDraftState(next);
  };
  useEffect(() => setDraft(formatted), [formatted]);
  // Escape throws the typed text away: the blur that follows must not take it after all (round 35, 29.2).
  const cancelledRef = useRef(false);
  const editedRef = useRef(false);
  // Each slider drag gets its own run id so all steps of one drag coalesce into a single undo entry (#2914).
  const sliderRunRef = useRef(0);
  const activeLengthUnit = isLength ? currentLengthDisplayUnit() : null;
  const mmPerUnit = activeLengthUnit ? activeLengthUnit.millimetersPerUnit : 1;
  const displayUnit = activeLengthUnit ? activeLengthUnit.label : suffix;
  const displayValue = isLength ? shownValue / mmPerUnit : shownValue;
  const displayMin = isLength ? min / mmPerUnit : min;
  const displayMax = isLength ? upperLimit / mmPerUnit : upperLimit;
  const displaySliderStep = whole ? 1 : accuracy === 1 ? 0.1 : 0.01;
  const readStepStart = () => {
    if (disabled) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    let current = displayValue;
    if (editedRef.current) {
      const parsedModel = isLength ? parseLengthMm(draftRef.current) : parseMeasurementInput(draftRef.current);
      if (Number.isFinite(parsedModel)) current = isLength ? parsedModel / mmPerUnit : parsedModel;
    }
    if (!Number.isFinite(current)) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    return {
      ok: true as const,
      value: current,
      canDecrease: current > displayMin + STEP_LIMIT_EPS,
      canIncrease: current < displayMax - STEP_LIMIT_EPS,
    };
  };
  const stepState = showButtons ? readStepStart() : null;
  const stepHold = useStepHold({
    enabled: showButtons,
    disabled,
    value: shownValue,
    inputRef,
    onHoldChange: (active) => {
      if (active) sliderRunRef.current += 1;
    },
    readStart: readStepStart,
    perform: (direction, modifiers, from) => {
      if (disabled || !Number.isFinite(from)) return null;
      const base = stepButtonBaseStep({
        isLength,
        min: displayMin,
        max: displayMax,
        controlStep: whole ? 1 : isLength ? 0.1 / mmPerUnit : suffix === "°" ? 1 : displaySliderStep,
        explicitStep: whole ? 1 : suffix === "°" ? 1 : undefined,
        unit: isLength ? displayUnit : suffix || null,
        inchFractions: currentShowsInchFractions(),
        accuracy,
      });
      const effectiveModifiers = whole ? { shift: modifiers.shift, ctrl: false, alt: false } : modifiers;
      const effectiveStep = base * wheelValueFactor(effectiveModifiers);
      const raw = snapStepFromTinyFloor(from, wheelNextValue(from, direction, base, effectiveModifiers), direction, displayMin, effectiveStep);
      const nextDisplay = clamp(whole ? Math.round(raw) : raw, displayMin, displayMax);
      const snapMin = direction < 0 && nextDisplay <= displayMin + STEP_LIMIT_EPS;
      const snapMax = direction > 0 && nextDisplay >= displayMax - STEP_LIMIT_EPS;
      const nextModel = snapMin ? min : snapMax ? upperLimit : clamp(isLength ? nextDisplay * mmPerUnit : nextDisplay, min, upperLimit);
      const finalModel = whole ? Math.round(nextModel) : nextModel;
      editedRef.current = false;
      onChange(finalModel, sliderRunRef.current);
      setDraft(formatValue(finalModel, accuracy));
      const clampedDisplay = isLength ? finalModel / mmPerUnit : finalModel;
      const atLimit = direction < 0 ? clampedDisplay <= displayMin + STEP_LIMIT_EPS : clampedDisplay >= displayMax - STEP_LIMIT_EPS;
      return { nextDisplay: clampedDisplay, nextModel: finalModel, atLimit };
    },
  });
  const commit = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      editedRef.current = false;
      return;
    }
    if (!editedRef.current) {
      setDraft(formatted);
      return;
    }
    editedRef.current = false;
    const parsed = isLength ? parseLengthMm(draftRef.current) : parseMeasurementInput(draftRef.current);
    if (!Number.isFinite(parsed)) {
      // Something that is no number leaves the value as it was, and the field shows it again: the value not changing, the
      // effect above would leave the typed text standing (Antigravity, round 21).
      setDraft(formatted);
      return;
    }
    const clamped = clamp(parsed, min, upperLimit);
    const next = whole ? Math.round(clamped) : clamped;
    if (Math.abs(next - value) >= 1e-9) onChange(next);
    setDraft(formatValue(next, accuracy));
  };
  const position = ((safeValue - min) / Math.max(0.001, max - min)) * 100;
  const inputControl = (
    <input
      id={inputId}
      ref={inputRef}
      className="sketch-image-number-input"
      type="text"
      inputMode={min < 0 || (isLength && displayUnit === "in") ? "text" : "decimal"}
      onFocus={(event) => {
        cancelledRef.current = false;
        editedRef.current = false;
        selectWholeValue(event.currentTarget);
      }}
      value={draft}
      disabled={disabled}
      onInput={() => { editedRef.current = true; }}
      onChange={(event) => {
        editedRef.current = true;
        setDraft(event.currentTarget.value);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        if (event.key === "Enter") event.currentTarget.blur();
        else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          markEscapeHandled(event.nativeEvent);
          cancelledRef.current = true;
          editedRef.current = false;
          setDraft(formatted);
          event.currentTarget.blur();
        }
      }}
    />
  );
  return (
    <label className="range-property sketch-image-range" htmlFor={inputId} style={{ "--slider-pos": `${position}%` } as CSSProperties}>
      <span>{label}</span>
      <div className={showButtons ? "sketch-image-range-row has-step-buttons" : "sketch-image-range-row"}>
        {showButtons ? (
          <span className="range-value-stepper">
            <StepButton direction={-1} label={label} disabled={!stepState?.canDecrease} handlers={stepHold.buttonHandlers(-1)} />
            {inputControl}
            <StepButton direction={1} label={label} disabled={!stepState?.canIncrease} handlers={stepHold.buttonHandlers(1)} />
          </span>
        ) : inputControl}
        <span>{displayUnit}</span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={whole ? 1 : accuracy === 1 ? 0.1 : 0.01}
        value={safeValue}
        disabled={disabled}
        onPointerDown={() => { sliderRunRef.current += 1; }}
        onChange={(event) => onChange(Number(event.currentTarget.value), sliderRunRef.current)}
      />
    </label>
  );
}

function SketchImagePositionField({
  label,
  value,
  accuracy,
  disabled = false,
  className = "sketch-image-position-field",
  title,
  onChange,
}: {
  label: string;
  value: number;
  accuracy: 1 | 2 | 3;
  disabled?: boolean;
  className?: string;
  title?: string;
  onChange: (value: number) => void;
}) {
  const formatted = formatDimension(value, accuracy);
  const [draft, setDraft] = useState(formatted);
  useEffect(() => setDraft(formatted), [formatted]);
  // Escape throws the typed text away: the blur that follows must not take it after all (round 35, 29.2).
  const cancelledRef = useRef(false);
  const editedRef = useRef(false);
  const commit = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      editedRef.current = false;
      return;
    }
    if (!editedRef.current) {
      setDraft(formatted);
      return;
    }
    editedRef.current = false;
    const parsed = parseLengthMm(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(formatted);
      return;
    }
    if (Math.abs(parsed - value) >= 1e-9) onChange(parsed);
    setDraft(formatDimension(parsed, accuracy));
  };

  return (
    <label className={className} title={title}>
      <span>{label}</span>
      <input
        type="text"
        inputMode="text"
        data-wheel-step="length"
        onFocus={(event) => {
          cancelledRef.current = false;
          editedRef.current = false;
          selectWholeValue(event.currentTarget);
        }}
        value={draft}
        disabled={disabled}
        onInput={() => { editedRef.current = true; }}
        onChange={(event) => {
          editedRef.current = true;
          setDraft(event.currentTarget.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key === "Enter") event.currentTarget.blur();
          else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            markEscapeHandled(event.nativeEvent);
            cancelledRef.current = true;
            editedRef.current = false;
            setDraft(formatted);
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

/** Whether a key goes to a field the user types in (text, number, a list), which then handles Enter and Escape itself. */
function typingInField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && !["checkbox", "radio", "range", "button", "submit", "reset", "color", "file"].includes(target.type);
}

/**
 * What the sketch's selection bar may offer, as the bar read it before (Antigravity, round 32): the same helpers,
 * each given only the points and lines it looks at, found through maps instead of a search of the whole sketch per
 * selected point or line. The first point or line of an id wins, as `find` did.
 */
export function sketchSelectionAbilities(profile: SketchProfile, selected: SketchSelection, curveThroughPoints: boolean, setPointsMode: boolean) {
  const pointById = new Map<string, SketchPoint>();
  for (const point of profile.points) if (!pointById.has(point.id)) pointById.set(point.id, point);
  const segmentById = new Map<string, SketchSegment>();
  const segmentsAtPoint = new Map<string, SketchSegment[]>();
  for (const segment of profile.segments) {
    if (!segmentById.has(segment.id)) segmentById.set(segment.id, segment);
    for (const id of segment.startId === segment.endId ? [segment.startId] : [segment.startId, segment.endId]) {
      const list = segmentsAtPoint.get(id);
      if (list) list.push(segment);
      else segmentsAtPoint.set(id, [segment]);
    }
  }
  const pointsOf = (ids: readonly string[]) => {
    const points: SketchPoint[] = [];
    for (const id of ids) {
      const point = pointById.get(id);
      if (point && !points.includes(point)) points.push(point);
    }
    return points;
  };
  // The segment's two ends only: all `isSegmentCurved` reads.
  const curved = (segment: SketchSegment) => isSegmentCurved({ ...profile, points: pointsOf([segment.startId, segment.endId]) }, segment);
  // The point, its lines and their far ends: all the corner test reads.
  const cornerAllowed = (id: string) => {
    const segments = segmentsAtPoint.get(id) ?? [];
    const ends = segments.flatMap((segment) => [segment.startId, segment.endId]);
    return canApplySketchCornerTreatment({ ...profile, points: pointsOf([id, ...ends]), segments }, id);
  };
  const selectedCornerIds = sketchSelectedPointIds(selected);
  const selectedLines = sketchSelectedSegmentIds(selected)
    .map((id) => segmentById.get(id))
    .filter((segment): segment is SketchSegment => Boolean(segment));
  const canCurveLines = selectedLines.some((segment) => !curved(segment));
  const canStraightenLines = selectedLines.some((segment) => curved(segment) || (segment.kind ?? "line") !== "line");
  const manyCorners = selected?.kind === "multiple" && selectedCornerIds.some(cornerAllowed);
  const canCurveThroughPoints = selected?.kind === "multiple" && curveThroughPoints && selectedCornerIds.length >= 3 && curveStretches(profile, selectedCornerIds).length > 0;
  const multiSplitPointIds = selected?.kind === "multiple" && !selected.imageIds?.length ? sketchSelectionMovePointIds(profile, selected) : [];
  const canSplitPoints = selected?.kind === "multiple" && setPointsMode && multiSplitPointIds.some((id) => {
    const point = pointById.get(id);
    return Boolean(point && canSplitSketchPoint(point));
  });
  return { selectedLines, canCurveLines, canStraightenLines, manyCorners, canCurveThroughPoints, multiSplitPointIds, canSplitPoints };
}
