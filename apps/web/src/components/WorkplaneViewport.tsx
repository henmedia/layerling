"use client";
import { noteSpaceMouseViewCamera, spaceMouseReportRecording } from "@/lib/spaceMouseReport";
import { readViewHabits, VIEW_HABITS_CHANGED_EVENT, VIEW_HABITS_STORAGE_KEY, viewHabitPatch } from "@/lib/viewHabits";
import { emptySpaceSelectionAction, readPropertiesPinned, writePropertiesPinned, type EmptySpaceGesture } from "@/lib/propertiesPin";
import { onTextFontPreview } from "@/lib/fontPreviewEvents";
import { onShapeColorPreview, previewShapeColor } from "@/lib/colorPreviewEvents";
import { shapeFlare } from "@/lib/shapeFlare";
import { useViewBarHidden, VIEW_BAR_COMMAND_EVENT } from "@/lib/viewBarHidden";
import { useViewBarTwoColumns } from "@/lib/viewBarLayout";
import { isLetterPressed, pressedKey } from "@/lib/keyPressed";
import { axisDistanceNearestRay, axisLockDirection, axisLockForKey, distanceAlongAxis, pointOnAxis, snapAxisDistance, toggleAxisLock, type AxisLock } from "@/lib/axisLock";
import { showAxisLockLine } from "@/components/workplane/axisLockLine";
import { polygonCornerDragPatch } from "@/lib/roundedPolygonGeometry";
import { holdsShapeLock } from "@/lib/shapeLock";
import { isRepeatedClick } from "@/lib/repeatedClick";
import type { ProfileBarFillControls } from "@/components/workplane/ShapeInspector";
import { linearCarriageOf, linearRailOf, linearSlideAxis, linearSlideRange, railUnder } from "@/lib/editorLinearRail";
import { selectionHoldsFollowingPart } from "@/lib/followingParts";
import type { TextBlockOptions } from "@/lib/textBlock";
import type { SurfaceTextureFace, SurfaceTextureRegion, SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { applyOnPressOutside, blurActiveTextField, keepFocusFromPress, releaseControlForView } from "@/lib/blurActiveTextField";
import { useNewNoteInView } from "@/lib/useNewNoteInView";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { shouldOpenRightClickMenu, startRightPress, trackRightPressMove, type RightPress } from "@/lib/rightClick";
import { ArrowDownToLine, Axis3d, Check, SquareDashedMousePointer, ChevronLeft, Crosshair, Cuboid, Cylinder, Download, Eye, EyeOff, FlipHorizontal, FoldHorizontal, GripVertical, Home, Layers, Lock, Minus, Move, MousePointer2, PanelsTopLeft, Pointer, ScanEye, PencilLine, PictureInPicture2, Plus, PointerOff, Rotate3d, RotateCcw, RotateCw, Ruler, RulerDimensionLine, Scaling, Scan, Slice, Spline, Trash2, X } from "lucide-react";
import { loadTouchHandleMode, nextTouchHandleMode, saveTouchHandleMode, touchModeMovesBody, type TouchHandleMode, type TransformHandleMode } from "@/lib/touchHandleMode";
import { gridfinitySizeLabelArrows } from "@/lib/gridfinitySizeLabel";
import type { ThreadMatchPlan } from "@/lib/threadMatch";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch, type DragEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode, type SetStateAction, type WheelEvent as ReactWheelEvent } from "react";
import { boxEdgeTargets, heightSnapOffset, objectSnapOffset, shiftSnapBox, wallLines, type EdgeSnapTarget, type HeightSnapBox, type HeightSnapGuide, type MoveWallSnap, type ObjectSnapGuide, type SnapBox } from "@/lib/objectSnap";
import { dragReach } from "@/lib/dragReach";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import { useModalDialog } from "@/lib/useModalDialog";
import { useViewBars } from "@/lib/viewBars";
import { computeSectionPlaneVector, DEFAULT_SECTION_SETTINGS, sectionBoundsFor, sectionDesignMiddle, SECTION_AXES_SHOWN, sectionAxisLetter, sectionAxisVector, sectionFineWindow, sectionFrameFromView, sectionFrameFromWorkplane, sectionFrameOfCamera, sectionOffsetAtEnd, sectionOffsetInFrame, sectionOffsetStepped, SECTION_DEPTH_STEP_MM, sectionPlacementWorkplane, sectionPointFromFrame, sectionPointToFrame, type SectionFrame, type SectionOrientation, type SectionPlaneAxis, type SectionPlaneSettings } from "@/lib/sectionView";
import { projectSectionPoint, type SectionBody, type SectionLoop, type SectionPoint } from "@/lib/sectionSvg";
import { normalizeSectionCutFace, SECTION_CUT_FACES, sectionCapMaterial, sectionCapMesh, sectionHatchSpacing, sectionHatchTexture, sectionHatchTurned, sectionHatchUvs, type SectionCutFace } from "@/lib/sectionCaps";
import { sectionMeasurement, sectionMeasureShapesChanged, sectionPointToWorld, snapSectionPoint, type SectionSnap } from "@/lib/sectionMeasure";
import * as THREE from "three";
import { triangleTouchesRect, type ScreenRect } from "@/lib/screenRectHit";
import { FramingSquareIcon } from "@/components/FramingSquareIcon";
import { ProtractorIcon } from "@/components/ProtractorIcon";
import { GridEyeIcon } from "@/components/GridEyeIcon";
import { ToolbarNoteIcon } from "@/components/toolbarIcons";
import { CAMERA_BAR_PANEL, CameraBarHandle, useCameraBarPeek } from "@/components/workplane/CameraBarHandle";
import { MovableSectionPanel } from "@/components/workplane/MovableSectionPanel";
import { DetailLevelControl } from "@/components/workplane/DetailLevelControl";
import { detailShows, setDetail, type DetailFlags, type EditorDetail } from "@/lib/detailLevel";
import { useDetailLevel, useDetailPeekKey } from "@/lib/useDetailLevel";
import { AlignOverlay, MirrorOverlay, type AlignOverlayState, type MirrorOverlayState } from "@/components/workplane/ActionOverlays";
import { ALIGN_PLATE_ID } from "@/lib/alignDistribute";
import { MoveDimensionOverlay } from "@/components/workplane/MoveDimensionOverlay";
import { OriginDimensionOverlay } from "@/components/workplane/OriginDimensionOverlay";
import { PinnedSizeOverlay } from "@/components/workplane/PinnedSizeOverlay";
import { groupedShapesWithPartPin, pinnedSizesOf, selectionPinKey, selectionPinnedAxes, toggleSelectionPinChanges, togglePinnedSizePatch, type PinnedSizeAxis } from "@/lib/pinnedSizes";
import { SnapGridControl, SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";
import { shouldShowStudUnit } from "@/components/workplane/UnitsSwitch";
import { CompactMeasureField, SelectionInspector, ShapeInspector, TagSideViewContext, type BentTubeSegmentPick, type GridfinityLabelTextControls, type IconTagControls, type QrCodeControls, type ReferenceImageControls, type SbcBoardControls, type FanControls, type LinearCarriageControls, type LinearRailControls, type StepperMotorControls, type FoldingHandleControls, type FrenchCleatControls, type EnergyChainControls, type LightLettersControls, type ToolInsertControls, type ShapeInspectorUpdateOptions, type TextLayerPatch } from "@/components/workplane/ShapeInspector";
import { textLetterSize, textLetterSizePatch, type NameTagStack } from "@/lib/nameTag";
import { sizesKeepingBaseline } from "@/lib/textBaselineAlign";
import { lazyPanel } from "@/lib/lazyPanel";
import { SecondViewWindowFailed } from "@/components/workplane/SecondViewWindowFailed";
import { appThemePalette, type AppThemePreference, type ResolvedAppTheme } from "@/lib/appTheme";
import { shownNumber, t } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { splitShownDistance, type ModelSplitPlane } from "@/lib/modelSplit";
import { useLanguage } from "@/lib/useLanguage";
import { viewDirectionFromName, viewFaceForKey, type ViewCubeFace } from "@/lib/viewCubeDrag";
import { ViewCube } from "@/components/workplane/ViewCube";
import { ViewScrollbars } from "@/components/workplane/ViewScrollbars";
import { ViewScrollbarsIcon } from "@/components/ViewScrollbarsIcon";
import { readViewScrollbars, storeViewScrollbars } from "@/lib/viewScroll";
import { openSecondViewWindow, useSecondViewSupported } from "@/components/workplane/secondViewWindowSupport";
import { starSettingsForSize } from "@/lib/starGeometry";
import { carriedOntoFace } from "@/lib/carryOntoFace";
import { centerKeptOnce, keepsProportionsForUpdate, keepsProportionsOnAxis, proportionsKeptOnce } from "@/lib/keepProportions";
import type { GroupHoleChange } from "@/lib/groupHoles";
import { useWheelField } from "@/lib/useWheelField";
import { currentWheelSettings, lengthFieldWheelStep, stepButtonBaseStep, wheelBaseStep, wheelNextValue, wheelNudgeAfterTurn, wheelTurn } from "@/lib/wheelValueStep";
import { StepButton } from "@/components/workplane/StepButton";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { STEP_LIMIT_EPS, useStepHold } from "@/lib/useStepHold";
import { createLatestRunner, type LatestRunner } from "@/lib/latestRunner";
import { onManifoldReady } from "@/lib/manifoldHandle";
import { PAINT_DEFAULT_ANGLE, paintMirrorAxes, pressureDiameter, type PaintToolMode } from "@/lib/paint";
import { smoothOutline } from "@/lib/outlineSmooth";
import { forgetPaintFillAreas, preparePaintFillAreas, type PaintBrushSample, type PaintLassoView } from "@/lib/paintMesh";
import { clearPaintFillDrag, followPaintFillDrag, lightPaintFillArea, movePaintFillDrag, startPaintFillDrag, type PaintFillDrag } from "@/components/workplane/paintFillDrag";
import { syncPaintFillPreview } from "@/components/workplane/paintFillPreview";
import { syncPaintGuides, syncPaintMirrorPointers } from "@/components/workplane/paintGuides";
import { addMagnetAnchor, closeMagnet, dropMagnetAnchor, magnetLine, paintMagnetPicture, type PaintMagnetDraft } from "@/components/workplane/paintMagnet";
import { onCustomFontsChanged, textFontsLoaded } from "@/lib/textFonts";
import { EDITOR_VIEW_PREFERENCE_EVENT, MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, readMoveDimensionsEnabled, readOriginDimensionsEnabled, readStartInPerspective, START_IN_PERSPECTIVE_STORAGE_KEY, writeEditorViewPreference } from "@/lib/editorViewPreferences";
import { readSavedViews, readStartView, SAVED_VIEW_KEYS, savedViewForKey, START_VIEW_CHANGED_EVENT, START_VIEW_STORAGE_KEY, writeStartView } from "@/lib/designView";
import { readCornerRulers, writeCornerRulers } from "@/lib/cornerRulerStore";
import { DESIGN_SIDES_EVENT } from "@/lib/serverDesignParts";
import { highestTapeIdNumber, readTape, readTapeElements, readTapeWholeEdges, savedTape, writeTape, writeTapeElements, writeTapeWholeEdges } from "@/lib/tapeStore";
import { distanceBetweenElements, type TapeElement } from "@/lib/tapeElements";
import { BAR_DIAMETER, BAR_MAX, readBarDiameter, straightEnds, writeBarDiameter, type ScenePoint } from "@/lib/barBetweenPoints";
import { tapeAddAfterClick, tapeMenuOpensMeasuring } from "@/lib/tapeMenu";
import { rememberCameraView, useDesignViews } from "@/components/workplane/cameraViews";
import { timedCameraDamping } from "@/lib/cameraInertia";
import { applyCameraReach, boxInSceneReach, CAMERA_FOV, cameraMaxDistanceOf, cameraSceneSpanOf, fitCameraDepthRange, frameBounds, frameBoundsToView, frameObjects, keepCameraSound, panCameraTo, pictureBounds, presentationCameraOf, resetCamera, restorePresentationCamera, SCENE_REACH_LIMIT, sceneReachSpan, selectionBounds, startViewOf, setCameraOntoPlane, setCameraToViewDirection, setCameraToViewFace, setViewCubeKeepsTurn, stepCameraTurn, stopCameraTurn, syncViewCube, toggleCameraProjection, viewDistanceOf, withinSceneReach, zoomCameraBy, type PresentationCameraSnapshot } from "@/components/workplane/cameraRig";
import { goBackFromHeldView, holdView, letGoOfView, type HeldView } from "@/components/workplane/viewLock";
import { captureCleanImage, openTurnPictures, showWholeDesign } from "@/components/workplane/turnPictures";
import { partsTogether, pullPartsApart, withPartsApart } from "@/components/workplane/partsApart";
import type { TurnPictures } from "@/lib/turnRecording";
import { applyViewCentre, glideInset, lensMayGlide, MAX_COVERED_SHARE, watchViewCover, withLensCentred, cameraRightInset } from "@/components/workplane/viewCentre";
import { disposeCutPreviewResources, renderFrame } from "@/components/workplane/renderFrame";
import { DIMENSION_FORMULA_FIELDS, formulaMatchesMillimeters, formulaToRemember, withFieldFormula } from "@/lib/fieldFormulas";
import { currentZeroThresholdMm, displayStepFromMillimeters, displayToMillimeters, formatLengthMm, lengthDisplayUnit, measurementOptionLabel, millimetersToDisplay, parseLengthMm, parseMeasurementInput, resolveLengthMm, setLengthUnit, parseLengthInput } from "@/lib/measurementUnits";
import { computeCornerRulerRelativeCoordinates, cornerRulerArmLength, cornerRulerElevationArmLength, toggledCornerRulerArms, cornerRulerAxisModes, cornerRulerPlateArms, cornerRulerFrameForWorkplane, cornerRulerShiftVector, pointAlongRuler, rotateCornerRulerFrame, rulerDimensionMatch, toggledCornerRulerAxis, toggledCornerRulerMode, type CornerRulerAxis, type RulerDimensionField } from "@/lib/rulerDimensions";
import { createMoveDimensionOverlay, type MoveDimensionAxis, type MoveDimensionOverlayData, moveDimensionHolds, typedMoveDelta } from "@/lib/moveDimensionLines";
import { computeOriginAxisDistance, createOriginDimensionOverlay, type OriginDimensionOverlayData } from "@/lib/originDimensionLines";
import type { PasteSpot } from "@/lib/pasteCentering";
import { EDGE_ON_WORKPLANE_SINE, edgeOnWorkplanePoint, horizontalPlacementWorkplane, placementPatchForNewShape, placementWorkplaneCoordinates, placementWorkplaneFromSurface, placementWorkplaneIsBase, placementWorkplanePoint, snapPlacementWorkplaneOrigin, type PlacementPoint, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import { useMiddleClick } from "@/lib/middleClick";
import { printerPresetById } from "@/lib/printBed";
import { clampToPlates, hiddenPlateSurfaces, isPointOnAnyPlate, plateCount, plateName, platesBounds, platesExtentX, platesExtentZ, type PlateWorkspace } from "@/lib/buildPlates";
import { originDimensionOrigin, workplaneSnapCenters } from "@/lib/plateOrigins";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { cameraLooksUp, heightWithFaceOnGrid, liftDeltaOnGrid, liftGeometryForFrame, type SelectionFrame } from "@/lib/liftGeometry";
import { slideAxisForHandle, slideAxisVector } from "@/lib/slideArrows";
import { pictureIsBlack, projectThumbnailDimensions, viewCanBePictured } from "@/lib/projectThumbnail";
import { displayShapeName, libraryAssetCustomization, libraryAssetTurnX, makeShapeFromAsset, parseDroppedShapeAsset } from "@/lib/shapeCatalog";
import { normalizeBrailleGrade } from "@/lib/braille";
import { isLiblouisLoaded, loadLiblouis, onLiblouisReady } from "@/lib/brailleLiblouis";
import { withArchPartScale } from "@/lib/archPartScaleMemory";
import { getPrinterPlay, withPrinterPlay } from "@/lib/printerPlay";
import { planarFaceCentre } from "@/lib/faceCentre";
import { eggFromSize, eggScaledPatch, eggSize, isParametricEgg } from "@/lib/eggPlan";
import { footprintFollowerPatch, keptProportionsPatch, pipeClampScaledPatch, scaledHorizontalShapePatch } from "@/lib/scaleByPercent";
import { normalizeSkadisPart, skadisDepthForHolder, skadisHolderDepth } from "@/lib/skadisGeometry";
import { boxFrameEvenFootprintPatch, boxFrameHeightFollowerPatch } from "@/lib/boxFrame";
import { displayYTurn, insideZ, insideZTurn } from "@/lib/displayAxes";
import { groupDraggedByFrame, rayLeavesFrame } from "@/lib/frameGrab";
import { boundsInsideRect, marqueeMode } from "@/lib/marqueeSelection";
import { dragButtonBit, dragButtonReleased, slicerLeftTurn } from "@/lib/cameraMouseButtons";
import { noteForwardedWheel } from "@/lib/wheelZoom";
import { useSpaceMouse } from "@/components/workplane/useSpaceMouse";
import { createNavlibCameraModel } from "@/lib/navlibCamera";
import { closeSpaceMouseTooFast, noteSpaceMouseTooFast } from "@/lib/spaceMouseTooFast";
import { isNavlibViewCommand, navlibCommandFace } from "@/lib/navlibCommands";
import { onSpaceMouseDriverCommand, registerSpaceMouseDriverView, spaceMouseDriverMotion, startSpaceMouseDriver } from "@/lib/spaceMouseConnection";
import { canBeginShapeDrag, handleDimensionLimit, heightHandleLimit, typedDimensionLimit, DEFAULT_SNAP_GRID, effectiveViewSettings, normalizeSnapGrid, normalizeWorkspaceSettings, readWorkspaceDefault, saveShapeDefaultsForNewDesigns, saveWorkspaceDefault, customSnapGridLabel, snapGridForShortcut, snapGridForUnits, snapGridOptions, snapGridStep as snapStep, WORKSPACE_DEFAULT_STORAGE_KEY, workplaneSettingsFingerprint, workspaceForUnits, workspaceHydrationSyncDecision, zoomDistanceScale, ZOOM_STEP_IN, ZOOM_STEP_OUT } from "@/lib/workplaneSettings";
import { brickMeasures, brickSettings, type BrickFixedScale } from "@/lib/brick";
import { brickFitChanges, brickFitMessage, saveBrickFitForNewDesigns, withBrickFit } from "@/lib/brickFit";
import { brickResizesFreely } from "@/lib/brickResize";
import { withShapeDefaults } from "@/lib/shapeDefaults";
import { WORKPLANE_LINE_ELEVATION } from "@/lib/workplaneGrid";
import { hasFixedSize, cleanNearZero, cleanRotationDegrees, isNonSolidShape, isOvalFootprint, resizedImportedCoordinates, resizedShapeSize, shapeDepth, shapeHasTaper, shapeWidth, shapeWithParametricSource, staysRoundWhenSized } from "@/lib/workplaneShapes";
import type { LayerlingMcpViewFace } from "@/lib/layerlingMcpProtocol";
import { ownHeightSidePressed, ownSideForMark } from "@/lib/dimensionSides";
import { SelectionCounter } from "@/components/workplane/SelectionCounter";
import { TouchMultiSelectButton } from "@/components/workplane/TouchMultiSelectButton";
import { showsTouchMultiSelect } from "@/lib/touchMultiSelect";
import { cornerRadiusDragPatch, endRadiusDragPatch } from "@/lib/roundedBoxGeometry";
import { narrowCrossWidth, narrowEndWidth, normalizeSlopeSide, SLOPE_MIN_END, slopeAlongWidth, slopeEndHeight } from "@/lib/slopeAlong";
import { TransformOverlay, captureLostMidDrag, pointerOwnsDrag, useHeldPointers, continuousSnappedWheelRotation, rotationNeedleAngle, getElevationMeasureKey, measureKeyForHandle, ROTATION_WHEEL_SHIFT_SNAP_DEGREES, ROTATION_WHEEL_SNAP_DEGREES, snappedRotationDelta, snappedWheelRotation, type DimensionMark, type EditingCorner, type EditingDimension, type EditingRotation, type PinnedRotationWheelView, type RotationAxis, type RotationPlaneView, type RotationReadout, type TransformHandleKind, type TransformOverlayState } from "@/components/workplane/TransformOverlay";
import { type AlignAxes, type FrameCuboid } from "@/lib/alignFrame";
import type { LithophaneCompanionKind } from "@/lib/lithophane/edit";
import type { AlignAxis, AlignHandleStatus, AlignSpread, AlignTarget, BlendDetail, GridSize, MeasurementAccuracy, ShapeAsset, WorkplaneNote, WorkplaneNoteAnchor, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { guideLines, referencePoints } from "@/lib/workplaneNotes";
import { guideLineAxisTargets, guideLineIntersections, noteToGuideLine, type GuideLineSegment } from "@/lib/guideLines";
import { pivotHeightRange, pivotPlateReach } from "@/lib/zoomPivot";
import { pointerReach } from "@/lib/pointerReach";
import { isSecondPress, whenPointerLifts, type Press } from "@/lib/pressFollowUp";
import type { PointPick } from "@/lib/mateFaces";
import { syncPointMarks, type PointMark } from "@/components/workplane/viewportPointMarks";
import { litFaceVertices, syncFaceMarks, type FaceMark } from "@/components/workplane/viewportFaceMarks";
import { creaseEdgePositions, meshFeatureNear } from "@/components/workplane/viewportPointPick";
import { boxSnapSpots, measurementMiddle, nearestReferenceOnScreen, pivotReference, type ReferencePosition } from "@/lib/referencePoints";
import { type PivotPoint } from "@/lib/rotationPivot";
import { pivotSnapCentre } from "@/lib/pivotSnap";
import { overhangDownwardLimit } from "@/lib/overhangLimits";
import { rotatedGeometryShapePatch, rotationPatchFromQuaternion as sharedRotationPatchFromQuaternion, signedDegrees, turnArrowVector, turnReadout, typedTurnBase, typedTurnChange } from "@/lib/geometryRotation";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { type CadFacePick } from "@/lib/cadFacePick";
import { disposeCadFacePickMesh } from "@/lib/cadFacePickMesh";
import { latchedDragAxis, type DragAxis } from "@/lib/dragAxisLatch";
import { moveFrame, movesAlongShapeAxes, shapeGivingAxes, shapeMoveWorkplane } from "@/lib/keyboardNudge";
import { dragAxisLock, frameBox, frameCoordinates, framePointInWorld, shapeDragFrame, shapeWorkplanePreview, showsShapeWorkplane, snappedFrameMove, turnedAlike, type FrameBox } from "@/lib/shapeAxisDrag";
import { shapeAxisKeyHeld, useShapeAxisKey, useShapeAxisKeyHeld } from "@/lib/shapeAxisKey";
import { bentTubeEndPatch, bentTubeEnds, bentTubeEndSegment, isBentTubeEndKey } from "@/lib/bentTubeEnds";
import { lidFollows } from "@/lib/bentTubeLid";
import { dragHasStarted } from "@/lib/dragStart";
import { axisLockedPoint, circleOfEdgePoints, perpendicularFootOnSegment, pointAcrossCircle, pointOnCircle, resizedRoundEdge, tapeAxisLengthShift, tapeLengthShift } from "@/lib/tapeCircle";
import { TAPE_SCENE_AXIS, tapeLengthMcpRefusal, type TapeAxis, type TapeLengthTypedRefusal, type TapeMeasurementsAnswer, type TapeMeasurementsRequest } from "@/lib/tapeLengthEdit";
import { tapeAxisSpans, tapeDeltaAxes } from "@/lib/tapeLabels";
import { TapeLengthField, type TapeLengthFieldValue } from "@/components/workplane/TapeLengthField";
import { syncHistoryPickHighlight, syncPickHighlight } from "@/components/workplane/historyPickHighlight";
import { orbitViewBy, panViewBy } from "@/lib/viewArrowKeys";
import { useViewportKeyboardHooks } from "@/components/workplane/viewportKeyboard";
import { pasteWorkplaneAt, useViewportDoubleClick, viewCentreAt } from "@/components/workplane/useViewportDoubleClick";
import { aimPickRay, firstShapeHit, intersectShapeLayer, liftedDragWorkplane, moveSnapWalls, paintLassoInView, pickImagePoint, pickLayFlatFace, pickMateFace, pickPaintFace, pickFaceCentre, pickRotationPivot, pickShapeAt, pickShownColor, pointerRayFor, pressedSpotOf, shapesUnderPointer, rayPointOnRotationPlane, RENDER_LAYER_SHAPES, splitAxisParameter, splitPlanePointUnder, usePickOnlyPointer, WALL_RAYS_ACROSS, WALL_RAYS_UP, wallRaySkip, wallSnapForSelection, worldTrianglePositions, type LayFlatPick, type PickOnlySelection } from "@/components/workplane/viewportPicking";
import { RENDER_LAYER_HELPERS, setObjectRenderLayer, activeClippingPlanes, hasActiveClipping, pointCutAway, type PointCardOffset, type ThreeState, type MoveDimensionSession, type NoteOverlayState, type TapePoint, type TapeAttachment, type TapeEdgeAttachment, type TapeModel, type TapeOverlayState, type TapeCandidate, type DragItem, quaternionForShape, projectPolylineToScreenRuns, projectSegmentToScreen, projectToScreen, projectToScreenInFront, viewScreenSize, syncMoveDimensionWorldLines, tapeShapeDimensions, tapePointWorld, tapeEdgeWorldPoints, tapeSegmentWorldPoints, tapeLengthMoverOf, tapeLengthRefusalText, syncTapeOverlay, tapeSegmentLengths, syncNoteOverlay, NoteOverlay, syncUnselectedPivotsOverlay, UnselectedPivotsOverlay, type UnselectedPivotsOverlayState, TapeOverlay, type RulerDimensionOverlayItem, type RulerDimensionOverlayState, syncRulerDimensionOverlay, RulerDimensionOverlay, type CornerRulerInstance, type CornerRulerOverlayState, syncCornerRulerToolOverlay, CornerRulerToolOverlay, syncOriginDimensionWorldLines, shapeCenter, shapeLocalExtents, projectShapeExtent, measuredRulerMatch, measuredShapesExtent, type OriginDimensionFrame, formatMeasure, findShapeObject, releaseSharedShapeMaterials, trimSharedShapeMaterialCache, disposeChildren, disposeObject } from "@/components/workplane/ViewportOverlays";
import { bentTubeSegmentUnder, MIN_SHAPE_SIZE, partColorsDrawn, RENDER_LAYER_PREVIEWS, overhangUniforms, setEdgeLineStyle, setStrongHoles, setHoleColor, setFlushFaces, syncFlushHatchOverlay, setTextureLookShape, setRulerInchScale, MODIFIER_EDGE_DEPTH_PULL, clamp, selectionFrameForShapes, turnCentreForFrame, refreshFrozenObjectMatrix, updateShapeObjectTransform, applySectionClipping, rebuildShapes, setShapeColorPreview, syncSectionCapColorPreview, withColorPreviewSuspended, rebuildModifierEdges, setModifierEdgeHover, rebuildSelectionHelpers, cadFacePickLayerMesh, syncCadFaceLayer, syncBentTubeSegment, TRANSPARENT_SOLID_OPACITY, createShapeObject, onGroupDisplayReady, tagsShownTurnedNow, suspendTagTurn, turnTagsShown, shownShapes, rulerMarkSizePatch, firstShapeById, tapeShapeTopologyKey } from "./workplane/viewportShapeObjects";
import { getPresentationBackground, subscribeToPresentationBackground } from "@/lib/presentationBackground";
import { subscribeToCornerRulerColor } from "@/lib/cornerRulerColor";
import { getExplodedView, setExplodedView, subscribeToExplodedView } from "@/lib/explodedView";
import type { PresentationText } from "@/lib/presentationText";
import { movePivotToDepthUnder, WorkspaceSettings, createThreeScene, rebuildWorkplane, setHiddenWorkplanePlates, setOwnBackground, showWorkplanePlates, syncWorkplaneHoverPreview, syncShapeWorkplanePreview, updateSectionPlaneHelper, syncSplitPlane, updateSplitPlaneArrowScale, type SplitConnectorMarks, disposeOrbitControls, disposeViewportScene } from "./workplane/viewportScene";
import { pointInsideOutline } from "@/lib/screenHull";
import { editorEditKeysHeld, editorKeysHeld, isNonTextControl, isTypingTarget, spaceMouseHeld } from "@/lib/editorKeyTargets";
import { liftHandleOffset, screenAngle, framePoint, selectionFrameCorners, workplaneFootprintY, syncTransformOverlay, syncAlignOverlay, syncMirrorOverlay, syncLayFlatHover, computePinnedSizeOverlay, transformOverlayForDetail, type PinnedSizeOverlayState } from "./workplane/viewportTransformOverlays";
import { ShellWallsOverlay, syncShellWallsOverlay, type ShellWallsOverlayState, type ShellWallsSource } from "./workplane/ShellWallsOverlay";
import type { ShellWallsPick } from "./workplane/ShellWallsPlan";
import { endGridfinityDividerDrag, GridfinityDividersOverlay, syncGridfinityDividersOverlay, type GridfinityDividerDrag, type GridfinityDividersOverlayState } from "./workplane/GridfinityDividersOverlay";
import { ClearanceMarkOverlay, clearanceFocusBox, syncClearanceMarkOverlay, type ClearanceMark, type ClearanceMarkOverlayState } from "./workplane/ClearanceMarkOverlay";
import { clipThinWallOverlay, syncThinWallOverlay, type PrintCheckView } from "./workplane/ThinWallOverlay";
import { restoreLayerViewCamera, saveLayerViewCamera, syncLayerViewOverlay, useLayerViewFocus, type LayerView } from "./workplane/LayerViewOverlay";
import { followCurvedTextCircleObject, followCurvedTextCircleOverlay, showsCurvedTextCircle, syncCurvedTextCircleOverlay } from "./workplane/CurvedTextCircleOverlay";
import { syncCylinderWrapPreviewOverlay, type CylinderWrapPreview } from "./workplane/CylinderWrapPreviewOverlay";
import { moldHandleDirection, pickMoldHandle, pickMoldOpening, syncMoldPreviewOverlay, type MoldOpeningPick, type MoldPreview } from "./workplane/MoldPreviewOverlay";
import { syncJigsawPreviewOverlay, type JigsawPreviewLines } from "./workplane/JigsawPreviewOverlay";
import { lidPreviewBounds, syncLidPreviewOverlay, syncStretchPreviewOverlay, type LidPreviewPart } from "./workplane/LidPreviewOverlay";
import { EMPTY_PROTRACTOR, pickProtractorFace, protractorPointCount, protractorFaceFromWorld, protractorReading, protractorStraightView, ProtractorOverlay, pruneProtractorModel, syncProtractorOverlay, type ProtractorKind, type ProtractorModel, type ProtractorOverlayState } from "./workplane/viewportProtractor";
import { tapeAttachmentFromWorld, withTapeTopologyKeys, followTapeEdges, tapeEdgesOfShape, tapeWorldPaths, TAPE_PERPENDICULAR_SNAP_PIXELS, pickModelTapeCandidate, pickTapeSelectionFirst, tapeArcCentres, tapeCentresNear, sameTapeCentres, distanceToScreenSegment, tapeElementOf, SectionMeasureModel, SectionMeasureOverlayState, syncSectionMeasureOverlay } from "./workplane/viewportTape";
export type { LayFlatPick } from "@/components/workplane/viewportPicking";
import { companionItems, liftedPatches, movingItems, slidPatches, transformDragItem, turnedPatches, typedTurnCompanions } from "@/components/workplane/transformPatches";
import { hiddenCompanions, measuredOf } from "@/lib/hiddenSelection";
import { MIN_ELEVATION, MAX_ELEVATION, bulgeHandlePatch, ResizeSigns, ResizeAnchorMemory, TransformDragState, TransformDragItem, ResizeSnapSide, cornerKeepsBothSides, hasOwnParametricSetting, heightDragHasNewHeight, heightPatchesKeepingCenter, heightResizeLandedFaceY, patchKeepingFaceAcrossHeight, patchWithPreservedWorldYEdge, patchesFromDragStart, snapResizeSides, snapValue, selectionHeightAnchor, selectionWorldYBounds, resizeSignsForHandle, resizeAnchorPointForFrame, resizeCenterFromAnchor, resizeSignsForDimension, patchKeepingWorldCenter, patchKeepingWorldCenterWhenResized, diameterKeepsAxis, turnedLengthKeepingBottom, patchWithResizeAnchor, patchWithUniformHeightScale, builtDraft, resizeShapeFromFrameHandle, resizeShapeAlongFrameNormal, resizeSelectionFromHandle, scaleCompanions, companionHeights, companionsOfLoneResize, companionsOfTypedSize, scaleSelectionItems, resizeKeepingProportionsFromHeight } from "./workplane/viewportResize";
import { pulleySizedPatch } from "@/lib/pulleyGeometry";
import { reconcileTubeBellPatch, tubeBellSizedPatch, tubeHasActiveBell } from "@/lib/tubeBell";
import { hingeScaledPatch } from "@/lib/hingeGeometry";
import { setPickRayFromCamera } from "@/lib/cameraRay";

// Shown only when opened, so their code loads then and not with the 3D view (Antigravity round 22).
const WorkspaceSettingsModal = lazyPanel(() => import("@/components/workplane/WorkspaceSettingsModal").then((module) => module.WorkspaceSettingsModal));
const SecondViewWindow = lazyPanel(() => import("@/components/workplane/SecondViewWindow").then((module) => module.SecondViewWindow), SecondViewWindowFailed);

const WORKSPACE_DEFAULTS_STORAGE_PREFIX = "layerling.workspaceDefault.";
const CORNER_RULER_DEFAULT_ARM_X = 100;
const CORNER_RULER_DEFAULT_ARM_Z = 80;
// A height is no longer held to the 220 mm of the old plate: the plate sets how far the sliders reach, the guard is for a typo (#425).
/** A finger held this long (ms) without moving more than this (px) opens the context menu (#337). */
const LONG_PRESS_MS = 550;
/** The pace of the presentation's turntable: one turn in 24 seconds (Discussion #2858). */
const TURNTABLE_DEGREES_PER_SECOND = 15;
/** How far outside the drawn selection frame a right-click still opens the menu of the selection (#1282). */
const SELECTION_FRAME_MENU_MARGIN_PX = 8;
const LONG_PRESS_SLOP_PX = 8;
const CAMERA_MIN_TARGET_Y = -70;
const CAMERA_MAX_TARGET_Y = 120;
const ROTATION_PROTRACTOR_OUTER_RADIUS = 94;
const MODIFIER_EDGE_PICK_RADIUS_PX = 14;

type WorkplaneViewportProps = {
  shapes: WorkplaneShape[];
  selectedIds: string[];
  alignMode: boolean;
  /** Select multiple (touch has no Shift): a tap on a body adds it to the selection or takes it out (#337). */
  multiSelect?: boolean;
  /** A tap on empty space ends the mode and keeps the selection. */
  onMultiSelectEnd?: () => void;
  /** The round Select multiple button of a touch screen was locked or let go, so the object list can follow it. */
  onTouchMultiSelectChange?: (active: boolean) => void;
  alignAnchorId: string | null;
  alignHandles: AlignHandleStatus[];
  /** The axes the align tool measures along when a workplane is set on a face (#232); null on the plate. */
  alignAxes?: AlignAxes | null;
  /** The box the handles stand on along those axes, from the shapes before any preview. */
  alignFrameBounds?: FrameCuboid | null;
  alignReferenceShapes: WorkplaneShape[];
  mirrorMode: boolean;
  mirrorAnchorId?: string | null;
  mirrorReferenceShapes: WorkplaneShape[];
  splitActive?: boolean;
  /** True while the History view previews an older state without changing the live design. */
  historyViewActive?: boolean;
  /** With `splitActive`: objects can still be picked and show the selection outline, but nothing can be edited (History view). */
  pickOnly?: PickOnlySelection | null;
  /** The empty design's hint when it is not the shape one: the Sketch tab points at Extrude, Revolve and Sweep sketch (#2913). */
  emptyHintKey?: "editor.emptyHint" | "sketch.emptyHint";
  splitPlane?: ModelSplitPlane | null;
  /** Where the split's connectors would go, as rings of the holes' size on the plane, or a dovetail's tongues as their outlines (Discussion #832). */
  splitConnectorMarks?: SplitConnectorMarks | null;
  /** Stretch's length while the Split panel is in Stretch, for the dashed end plane (Discussion #2235); null otherwise. */
  splitStretchLength?: number | null;
  /** Stretch moves the part behind the plane (Discussion #2428): the arrow and the dashed end plane point the other way. */
  splitStretchFlipped?: boolean;
  /** The stretched parts, see-through, once the worker has them (Discussion #2235). */
  splitStretchPreview?: readonly WorkplaneShape[] | null;
  /** Dragging the plane's arrow head moves the plane along its normal. */
  onSplitPositionChange?: (position: number) => void;
  /** The next click on a face sets the split plane there; a blue plane follows the faces under the pointer. */
  splitSurfacePick?: boolean;
  onSplitSurfacePick?: (point: [number, number, number], normal: [number, number, number]) => void;
  /** A click on the split plane sets a connector spot there, or takes away the one it lands on (Discussion #2695). */
  splitSpotPick?: boolean;
  onSplitSpotPick?: (point: [number, number, number]) => void;
  placementWorkplane: PlacementWorkplane;
  /** Die gesetzte Arbeitsebene gilt weiter, wird aber nicht gezeichnet. */
  workplaneHidden?: boolean;
  /** True while the presentation view (Ctrl+Alt+F) hides everything but the model. */
  presentationMode?: boolean;
  /** What stands on each build plate where there are several, for the presentation's exploded view. */
  presentationPlates?: () => readonly (readonly string[])[] | undefined;
  onToggleWorkplaneHidden?: () => void;
  workplaneMode: boolean;
  /** The workplane tool's click starts "Sketch from face" instead (#2127). */
  faceSketchPick?: boolean;
  onToggleFaceSketchTool?: () => void;
  /**
   * Filled with what Escape does in the view (puts down the workplane, the tape measure, the protractor, the corner
   * ruler or the section view; true when it did). The editor calls it at the end of its own Escape keys, after its tool
   * windows and modes and before the selection goes, so a tool window in front is closed first (Antigravity, round 20).
   */
  viewEscapeRef?: MutableRefObject<(() => boolean) | null>;
  /** "Sketch from outline" (Discussion #2127): the selected objects' outline seen straight onto the workplane as a new sketch. */
  onSketchFromOutline?: () => void;
  onSketchFromFace?: (workplane: PlacementWorkplane, shapeId: string | null, point: [number, number, number] | null) => void;
  initialSnap?: GridSize;
  initialWorkspace?: WorkplaneWorkspaceSettings;
  workspaceSettingsKey?: string | null;
  /** A new shape at `point`; `workplane` is the face it was dropped on, when not the current workplane (#195). */
  onAddShape: (shape: ShapeAsset, point?: PlacementPoint, workplane?: PlacementWorkplane, sunk?: boolean) => void;
  /** Parts picked up with C, following the pointer over faces until a click sets them down (#195). */
  carryIds?: string[] | null;
  onCarryDrop?: (target: { point: PlacementPoint; normal: PlacementPoint; workplane: PlacementWorkplane; sunk?: boolean }) => void;
  /** A custom shape dropped on the workplane, by its id. */
  onDropMyShape?: (id: string, point: PlacementPoint) => void;
  /** Files dragged from the computer and let go over the view: imported as in the import window's drop zone. */
  onDropFiles?: (files: File[]) => void;
  /** Places the fit test that measures the printer's play (fitTest.ts), from the button in the settings window. */
  onMakeFitTest?: () => void;
  /** Places the fit test for building bricks of this scale (brickFitTest.ts), from the button in a brick's settings. */
  onMakeBrickFitTest?: (scale: BrickFixedScale) => void;
  /** Places the test rings of this pipe fitting (pipeTestRings.ts), from the button in its settings. */
  onMakePipeTestRings?: (fitting: WorkplaneShape) => void;
  /** Places the part that screws together with this thread (threadCounterpart.ts), from the button in its settings. */
  onMakeThreadCounterpart?: (thread: WorkplaneShape) => void;
  /** Shape following the cursor until a click drops it. Null places immediately. */
  cruiseAsset?: ShapeAsset | null;
  /** Puts down the shape on the pointer when a tool here takes over the click. */
  onCancelCruise?: () => void;
  onAlignAnchorChange: (id: string) => void;
  /** `size`: Alt is held, and the dot stretches the parts instead of moving them (#998). `middleOnSide`: Ctrl on a side dot (#2659). */
  onAlignPreview: (axis: AlignAxis, target: AlignTarget, size: boolean, spread?: AlignSpread, middleOnSide?: boolean) => void;
  onAlignPreviewClear: () => void;
  onAlignSelection: (axis: AlignAxis, target: AlignTarget, size: boolean, spread?: AlignSpread, middleOnSide?: boolean) => void;
  onMirrorAnchorChange?: (id: string) => void;
  onMirrorPreview: (axis: AlignAxis) => void;
  onMirrorPreviewClear: () => void;
  onMirrorSelection: (axis: AlignAxis) => void;
  onSelectShape: (id: string | string[] | null, mode?: "replace" | "toggle") => void;
  /** A right click that did not turn the view: on a body (now selected) or on empty space. */
  /** `stackIds`: every body under the pointer, front to back, for "Select other" (#804). */
  /** `facePoint`: the middle of the flat face under the pointer, when there is one (#881). `centreView` slides the view to the spot under the pointer (Discussion #2198). */
  onShapeContextMenu?: (request: { shapeId: string | null; clientX: number; clientY: number; stackIds: string[]; inSelection?: boolean; facePoint?: { x: number; y: number; z: number }; centreView?: () => void; pasteAt?: PasteSpot }) => void;
  /** Bodies marked with an outline that shows through what stands in front: the one a row of "Select other" points at (#804). */
  highlightIds?: readonly string[];
  /** The place a row of the clearance check stands for: a line with the gap, or the middle of an overlap; the camera goes there. */
  clearanceMark?: ClearanceMark | null;
  /** The print check's thin walls, painted red on the bodies, and the place its Show brings the camera to. */
  printCheckView?: PrintCheckView | null;
  /** The layer view of the layer check: the bodies cut at a layer, its cross-section and the places found painted. */
  layerView?: LayerView | null;
  /** The mold tool's preview: the parting face, the sprue, the vents and the air traps. */
  moldPreview?: MoldPreview | null;
  /** The lid tool's live preview while its panel is open (Discussion #2130): the lid and its parts, drawn flat and grey. */
  lidPreview?: readonly LidPreviewPart[] | null;
  /** Where the jigsaw tool would cut while its panel is open. */
  jigsawPreview?: JigsawPreviewLines | null;
  /** Counts up when the lid panel asks to look at its preview: the view takes in the selected body and the preview. */
  lidPreviewFocus?: number;
  /** The knob of the free mold direction dragged: the new direction (scene frame, unit). */
  onMoldDirectionDrag?: (direction: [number, number, number]) => void;
  /** While the mold tool's openings are set by the user (the preview's `openingPick`): a click on the master, or on an opening's post. */
  onMoldOpeningPick?: (pick: MoldOpeningPick) => void;
  onSetPlacementWorkplane: (workplane: PlacementWorkplane, source: "shape" | "base") => void;
  onToggleWorkplaneTool: () => void;
  onInteractionActiveChange?: (active: boolean) => void;
  /** Esc during a drag: the editor puts the shapes back as they were when the drag began (#440). */
  onCancelInteraction?: () => void;
  /** The selected shape as the design has it, where `shapes` shows it at a step in between: the panel works on this one. */
  shapeInDesign?: WorkplaneShape;
  /** A press in the view had a field or slider beside it hand its value on: a vase built from it is finished first. */
  onFieldLeft?: () => void;
  onEditSketch?: () => void;
  onOpenGroup?: (id: string) => void;
  /** A double click on empty space centred the view at this spot on the plate level (#2849). */
  onViewCentredAt?: (x: number, z: number) => void;
  /** Opens a closed group and selects one of its parts: a click on a size pinned on a part inside it (Discussion #2464). */
  onOpenGroupPart?: (groupId: string, partId: string) => void;
  /** Pins or lets go sizes of several bodies, or of a part inside a closed group, as one step (Discussion #2464). */
  onUpdatePins?: (changes: readonly { id: string; patch: Pick<WorkplaneShape, "pinnedSizes" | "pinnedSelections" | "groupedShapes"> }[]) => void;
  /** For a hollowed box, its lid or its insert: the box's name and what opens Hollow and the Lid tool on it (ShapeInspector). */
  boxActions?: { part: "box" | "lid" | "insert"; bodyName: string; hasLid: boolean; onHollow?: () => void; onLid?: () => void } | null;
  /** Curved text (#2196): moves its circle's centre onto the middle of the body it lies on. */
  onCentreTextOnCircle?: () => void;
  /** A hull built again with its parts' holes kept open or filled (Discussion #1440). */
  onHullKeepHolesChange?: (id: string, keepHoles: boolean) => void;
  onLoftSmoothChange?: (id: string, smooth: boolean) => void;
  /** A blend built again over another width or more or less finely (Discussion #2166). */
  onBlendChange?: (id: string, options: { radius?: number; detail?: BlendDetail }) => Promise<unknown> | void;
  onGroupHoleDiameters?: (id: string, change: GroupHoleChange) => void;
  canSeparateParts?: boolean;
  onSeparateParts?: () => void;
  /** Several parts selected (#183): solid or hole, a colour and locking for all of them. */
  onSelectionHole?: (hole: boolean) => void;
  onSelectionColor?: (color: string) => void;
  /** Changes to several selected shapes in one step - "Fit module" for two gears (#645). */
  onSelectionUpdateShapes?: (changes: readonly { id: string; patch: Partial<WorkplaneShape> }[], message?: string) => void;
  /** Puts the selected texts on one baseline. */
  onSelectionAlignBaseline?: () => void;
  onSelectionMatchThreads?: () => void;
  selectionThreadMatchPlan?: ThreadMatchPlan | null;
  selectionMatchThreadsBusy?: boolean;
  /** Fits the selected baseplate into the outline of the other selected shape (#1061). */
  onSelectionFitGridfinityOutline?: (plateId: string, sourceId: string) => Promise<void> | void;
  onSelectionLock?: () => void;
  onSelectionHide?: () => void;
  /** Puts the selected mesh's turn into its points, so its angles read 0 (Discussion #2067). */
  onTakeRotationAsZero?: () => void;
  onAlignFrameToFace?: () => void;
  alignFrameActive?: boolean;
  /** Wraps the selected body around a cylinder of this diameter (#106). */
  onWrapAroundCylinder?: (diameter: number, inward: boolean) => void;
  /** How many keep-shape zones reach into the body, and applying its taper, twist and lean around them (keepShapeZone.ts). */
  deformZones?: number;
  onDeformKeepingZones?: () => void;
  /** Makes the texture: the first layer and the further ones (see WorkplaneShape.surfaceTextureLayers). */
  onSurfaceTexture?: (settings: SurfaceTextureSettings, layers?: SurfaceTextureSettings[]) => Promise<void> | void;
  /** Takes the selected body's texture off; only while the body keeps what was under it. */
  onRemoveSurfaceTexture?: () => void;
  /** Whether the surface texture card is open; the toolbar opens and closes it too. */
  surfaceTextureOpen?: boolean;
  onSurfaceTextureOpenChange?: (open: boolean) => void;
  surfaceFacePicking?: boolean;
  surfacePickedFaces?: SurfaceTextureFace[] | null;
  surfaceFacesShown?: boolean;
  onSurfaceFacePick?: (faces: SurfaceTextureFace[] | null, edgeAngle: number, review?: boolean) => void;
  /** The region drawn last for the texture (see surfaceRegionDrawing), and starting or stopping the drawing. */
  surfaceDrawnRegion?: { region: SurfaceTextureRegion } | null;
  onSurfaceRegionDraw?: (drawing: boolean) => void;
  /** Lays the selected vase's accessories out beside it. */
  onVaseAccessories?: () => void;
  /** Puts the selected vase's accessories together round it, to look at how they fit. */
  onVaseAssembled?: () => void;
  /** What the check found when the selected vase's accessories were put together: a line per collision (none: they fit). */
  vaseAssemblyReport?: string[];
  /** Lays the selected Swallowtail baseplate's keys out in front of it (#1061). */
  onGridfinityKeys?: () => void;
  /**
   * Hollow, while its panel is open on the one body selected: the dividers and scoops it is set to, so their grips show
   * and the sizes of the compartments show on the body in the view, and what the grips change.
   */
  shellWalls?: { source: ShellWallsSource; onWallsChange: (walls: ShellWallsSource["walls"]) => void; onScoopsChange: (scoops: ShellWallsSource["scoops"]) => void } | null;
  onPattiesSvg?: () => void;
  /** Splits the selected baseplate into plates that fit the printer (#1388), the seams staggered or not (Discussion #2242), the padding as separate strips or not (Discussion #2236), each piece on a build plate of its own or not (Discussion #2242). */
  onGridfinitySplit?: (staggered: boolean, strips: boolean, ownPlates: boolean) => void;
  /** How many build plates the split can still give pieces of their own; null where it cannot (Discussion #2242). */
  gridfinityFreePlates?: number | null;
  onBoltSplit?: (pins: boolean, filament: boolean) => void;
  /** A picture frame: how many pieces Split's Fit printer would make of it, and opening Split in that mode. */
  pictureFrameSplit?: { pieces: number | null } | null;
  onPictureFrameSplit?: () => void;
  /** Lays so many clips out in front of the selected baseplate, for its clip notches; 0 takes them away. */
  onGridfinityClips?: (count: number) => void;
  /** Lays the selected bin's swappable labels out in front of it (Discussion #2509). */
  onGridfinityLabels?: () => void;
  onLayerText?: (patch: TextLayerPatch) => void;
  onTextTags?: (names: string[], gap: number) => void;
  /** Several lines of text under one another, one text each (#1207). */
  onTextBlock?: (lines: string[], options: TextBlockOptions) => void;
  /** Fixes the selected key ring tab to the nearest tag, where it was put (#598). */
  onFixKeyringTab?: () => void;
  /** Lays the selected building part's cutout beside it (archPartWall.ts). */
  onArchPartCutout?: () => void;
  /** Adds an ordinary cylinder shaft hole (dial) or capsule slider slot (linear) centered on a panel scale. */
  onPanelScaleHole?: (measure?: number) => void;
  /** Lays the rim into the selected tyre, or the tyre onto the selected rim (Discussion #2875). */
  onWheelCompanion?: () => void;
  /** Adds what a lithophane stands on, or a picture frame it goes into, beside it. */
  onLithophaneCompanion?: (kind: LithophaneCompanionKind) => void;
  /** Puts the selected D-Sub opening's screw holes beside it. */
  onPortPresetWithScrewHoles?: (patch: Partial<WorkplaneShape>) => void;
  uChannelHasLid?: boolean;
  onUChannelLid?: (on: boolean) => void;
  uChannelLidFollows?: boolean;
  onUChannelLidFollows?: (follow: boolean) => void;
  profileBarFill?: ProfileBarFillControls;
  profileBarSnap?: ProfileBarFillControls;
  /** The selected name tag as its card shows it (#215). */
  textLayerStack?: NameTagStack | null;
  /** The icon tag card's wiring for the selected sketch body or icon tag. */
  iconTag?: IconTagControls | null;
  qrCode?: QrCodeControls | null;
  gridfinityLabelText?: GridfinityLabelTextControls | null;
  /** The SBC board card's wiring (#1098). */
  sbcBoard?: SbcBoardControls | null;
  /** The fan card's wiring (Discussion #1962). */
  fan?: FanControls | null;
  /** The stepper motor card's wiring. */
  stepperMotor?: StepperMotorControls | null;
  linearRail?: LinearRailControls | null;
  linearCarriage?: LinearCarriageControls | null;
  /** The folding handle card's wiring (Discussion #1897). */
  foldingHandle?: FoldingHandleControls | null;
  frenchCleat?: FrenchCleatControls | null;
  /** The energy chain card's wiring. */
  energyChain?: EnergyChainControls | null;
  /** The tool insert card's wiring (Discussion #2427). */
  toolInsert?: ToolInsertControls | null;
  lightLetters?: LightLettersControls | null;
  /** The reference image card's wiring (#680). */
  referenceImage?: ReferenceImageControls | null;
  /**
   * Where the tape measure and the corner ruler are kept while the 3D view is gone - it is taken
   * down for the sketch and built again after it, and the rulers stay standing (forum, #618183).
   * They are not saved and not in the history.
   */
  toolMemory?: MutableRefObject<ViewportToolMemory>;
  /**
   * Filled by the view (Discussion #2203): where Ctrl+Shift+V pastes - the workplane moved to the spot under the
   * pointer while it is over the view, else null.
   */
  pasteAtPointer?: MutableRefObject<(() => PasteSpot | null) | null>;
  /** Turns a shape fresh from the library into what it places - a name tag's layers (#215) - for the ghost that follows the pointer too. */
  prepareNewShape?: (asset: ShapeAsset, shape: WorkplaneShape) => WorkplaneShape;
  onUpdateShape: (id: string, patch: ShapeUpdatePatch) => void;
  /** Several shapes from one move of a handle, the same as onUpdateShape for each in turn; without it, it is that. */
  onUpdateShapeBatch?: (changes: readonly { id: string; patch: ShapeUpdatePatch }[]) => void;
  onDuplicateShapeAt?: (id: string, position: { x: number; z: number }) => void;
  /** A drag begun with Alt held: copies of these shapes land this far from them, the shapes themselves stay. */
  /**
   * Copies of these shapes, moved by `delta`. `origins`: the shapes were moved along while dragging and go back
   * there in the same step (#2302).
   */
  onDuplicateShapesMoved?: (
    ids: string[],
    delta: { dx: number; dz: number; delevation: number },
    origins?: Record<string, { x: number; z: number; elevation: number }>,
  ) => void;
  /**
   * A rotate handle dragged with Alt (#2403): the shapes stood in for the copies, so they go back to `starts` and
   * the copies are made from them with the turn in `rotated`.
   */
  onDuplicateShapesRotated?: (starts: WorkplaneShape[], rotated: Record<string, Partial<WorkplaneShape>>) => void;
  notes?: WorkplaneNote[];
  notesVisible?: boolean;
  /** The note buttons of the camera bar: put a note, show or hide them all (Stefan, 31.10.2026: they moved here from Manage). */
  onNoteTool?: () => void;
  onToggleNotes?: () => void;
  noteCount?: number;
  /** Tint faces red that overhang more steeply than workspace.overhangAngle. */
  showOverhangs?: boolean;
  noteMode?: boolean;
  /** A point the selection turns around instead of its own centre. */
  rotationPivot?: PivotPoint | null;
  /** The next click on a body sets the rotation pivot. */
  pivotPickMode?: boolean;
  /** The pivot clicked or dragged to; a click also gives the face it hit, so a group's face can be read from its parts joined. */
  onPivotPick?: (point: PivotPoint | null, face?: LayFlatPick | null) => void;
  /** The numbers of the pivot several bodies turn about, typed in their panel, and its button that removes it. */
  onSelectionPivotChange?: (change: Partial<PivotPoint>) => void;
  onSelectionPivotRemove?: () => void;
  /** A reference image being calibrated (#680): a click on it gives a point, through anything in front of it. */
  imageCalibrationId?: string | null;
  onImageCalibrationPoint?: (point: { x: number; y: number; z: number }) => void;
  /** Waiting for a click on a face of the selection to lay it flat. */
  layFlatPickMode?: boolean;
  onLayFlatPick?: (pick: LayFlatPick | null) => void;
  /** "Align faces" waiting for a click on a face of one of these bodies; `round` lights up whole round faces, `joined` the group's parts joined, whose face is lit in place of the part's. */
  /** A tool that works on a face or point of the tag, in its own step (hole pattern, support rib, align faces ...): the tags are drawn as they are. */
  viewAsIs?: boolean;
  mateFacePick?: { shapeIds: string[]; round?: boolean | "either"; joined?: ArrayLike<number> | null } | null;
  onMateFacePick?: (pick: LayFlatPick | null) => void;
  /** The faces "Align faces" picked so far; they stay lit until it applies or closes (Discussion #2136). */
  mateFaceMarks?: { pick: LayFlatPick; role: FaceMark["role"] }[];
  /** Thread insert placement: a true world-space ring on the selected surface. */
  threadInsertPreview?: { origin: {x:number;y:number;z:number}; normal: {x:number;y:number;z:number}; diameter:number; allowed:boolean; partner?: { origin: {x:number;y:number;z:number}; normal: {x:number;y:number;z:number}; allowed:boolean };
    /** Several spots at once, each with its ring instead of the one above; a blocked one has the number it goes by in the window. */
    spots?: { origin: {x:number;y:number;z:number}; normal: {x:number;y:number;z:number}; allowed:boolean; number?:number }[];
    /** The middle of a circle of spots: a cross, no ring. */
    middle?: { origin: {x:number;y:number;z:number}; normal: {x:number;y:number;z:number} } } | null;
  threadInsertCenter?: {point:{x:number;y:number;z:number};normal:{x:number;y:number;z:number}} | null;
  onThreadInsertDragPick?: (pick: LayFlatPick | null) => void;
  /**
   * "Point to point" (Discussion #1491): while `picking`, a click takes a corner, a spot on an edge, the centre of a
   * round edge of one of these bodies, or a reference point; `marks` are the points already picked.
   */
  matePointPick?: { shapeIds: string[]; picking: boolean; marks: PointMark[] } | null;
  onMatePointPick?: (pick: PointPick | null) => void;
  /**
   * The paint tool (paint.ts) on this body: a click paints where it lands; in lasso mode a shape drawn with the button held
   * does; in brush mode a line drawn on the body with the button held, `diameter` wide (with a pen as hard as it is pressed,
   * when `pressure`), in `color` (null for the eraser); in magnet mode clicks lay a lasso along the body's edges. A lasso's
   * outline is smoothed by `smooth` (0 to 100) before it is laid. In fill mode the area a click would fill up to edges
   * sharper than `angle` is lit up under the pointer. With `mode` "pick" a click takes the colour a body shows there.
   * In smooth mode a line drawn on the body says where the borders between the colours are smoothed, and the lines they
   * would take with `smoothStrength` and `smoothAngle` are drawn over the bodies. With `mirrorX`, `mirrorY` or `mirrorZ`
   * the mirrors through the bodies' middles are drawn, and a second pointer on the other side (paintGuides.ts).
   */
  paintPick?: { shapeIds: readonly string[]; mode: PaintToolMode | "pick"; color?: string | null; angle?: number; diameter?: number; pressure?: boolean; smooth?: number; band?: number; bandFrom?: number; bandFloor?: number; smoothStrength?: number; smoothAngle?: number; mirrorX?: boolean; mirrorY?: boolean; mirrorZ?: boolean } | null;
  onPaintPick?: (pick: LayFlatPick | null) => void;
  /** The colour a body shows where the paint tool's colour picker was clicked, as "#rrggbb"; null beside every body. */
  onPaintColorPick?: (color: string | null) => void;
  /** Ctrl and the mouse wheel over the view with the fill: its angle a notch larger (1) or smaller (-1). */
  onPaintAngleStep?: (direction: 1 | -1) => void;
  /** A brush line drawn for the paint tool: the points it took over the body, in the world. Of a fill dragged over several areas, one point in each. */
  onPaintBrush?: (samples: PaintBrushSample[]) => void;
  /** Ctrl and the mouse wheel, or [ and ], over the view with the brush or the circle: its diameter times `factor`. */
  onPaintResize?: (factor: number) => void;
  /** A lasso drawn for the paint tool: the view it was drawn in, and the shape in that view (see PaintStroke.outline). */
  onPaintLasso?: (view: PaintLassoView, outline: Array<[number, number]>) => void;
  /**
   * Drawing a region for the surface texture (Discussion #1579): pressed on a face, a lasso drawn with the button held,
   * as the paint tool's; it comes back with where the press landed (the face's point and normal) and the view.
   */
  surfaceRegionDrawing?: boolean;
  onSurfaceRegionLasso?: (start: LayFlatPick, view: PaintLassoView, outline: Array<[number, number]>) => void;
  /** "Delete face" or edge-tool face pick waiting for clicks on faces of the prepared body (#451, #1797, #2554). */
  cadFacePick?: CadFacePick | null;
  onCadFacePick?: (faceId: number, wall: boolean, ctrl?: boolean) => void;
  onNoteAdd?: (note: { x: number; y: number; z: number; anchor?: WorkplaneNoteAnchor }) => string | null;
  /** Puts reference points in the scene; answers with the ids it made (none if they are there already). */
  onAddReferencePoints?: (positions: ReferencePosition[]) => string[];
  /** Makes a cylinder between two points (scene millimetres, y up) that runs on by `past` at both ends, or says why not. */
  onBarBetweenPoints?: (from: ScenePoint, to: ScenePoint, diameter: number, past: number) => "made" | "there" | "noLine" | "refused";
  /** Deletes every reference point at once. */
  onRemoveAllReferencePoints?: () => void;
  /** Deletes every guide line at once. */
  onRemoveAllGuideLines?: () => void;
  onNoteUpdate?: (id: string, patch: Partial<WorkplaneNote>, transient?: boolean) => void;
  onNoteRemove?: (id: string) => void;
  onNoteModeChange?: (active: boolean) => void;
  onWorkspaceSettingsChange?: (settings: { workspace: WorkplaneWorkspaceSettings; snap: GridSize }) => void;
  /** The bar of build plates (Discussion #456), drawn at the foot of the view. */
  plateBar?: ReactNode;
  /** The memory bar at the foot of the view, where the footer has no room for it (PR #2817). */
  memoryMeter?: ReactNode;
  projectName?: string;
  /** The design on screen, null behind the overview. The viewport outlives a design, so its tools reset when this changes. */
  projectId?: string | null;
  onWorkplaneModeChange: (active: boolean) => void;
  /** A short message for the editor's notice line, such as a view saved under 7. */
  onNotice?: (message: string) => void;
  /** True while a selection-bound tool or pick mode (other than Align/Mirror) is open and relies on empty-space deselection to close (Discussion #3114). */
  selectionToolOpen?: boolean;
  /** Ends Align or Mirror without clearing the selection when the properties panel is pinned (Discussion #3114). */
  onExitAlignOrMirror?: () => void;
  /** Runs on every plain click/tap on empty space, even when the properties pin keeps the selection (breaks smart duplicate chain, #1691 / #3114). */
  onEmptySpaceClick?: () => void;
  modifierActive?: boolean;
  modifierPreviewActive?: boolean;
  modifierEdges?: CadModifierEdge[];
  modifierHighlightedEdgeIds?: number[];
  selectedModifierEdgeIds?: number[];
  /** Selected edges the kernel could not treat: drawn red instead of the selection colour. */
  failedModifierEdgeIds?: number[];
  /** Draw and pick only the edges the body does not hide from this view. */
  modifierOnlyVisibleEdges?: boolean;
  onModifierEdgeToggle?: (id: number, singleEdge: boolean) => void;
  themePreference?: AppThemePreference;
  resolvedTheme?: ResolvedAppTheme;
  onThemePreferenceChange?: (preference: AppThemePreference) => void;
  /** Der aktuelle Schnitt als SVG: rechnet der Editor, aus denselben Koerpern wie der Export. */
  onExportSectionSvg?: (axis: SectionPlaneAxis, offset: number, frame: SectionFrame | null) => void;
  /** A new sketch from the cut's outlines, on the cut (#1022). */
  onSketchFromSection?: (settings: SectionPlaneSettings) => void;
  /** The cut's outlines, from the same bodies as the SVG - what section measuring snaps to. */
  onSectionContours?: (axis: SectionPlaneAxis, offset: number, frame: SectionFrame | null) => Promise<SectionLoop[]>;
  /** The bodies of the cut with their colours, to fill the cut face of the section view (#516). */
  onSectionBodies?: (axis: SectionPlaneAxis, offset: number, frame: SectionFrame | null) => Promise<SectionBody[]>;
  onSectionCancel?: () => void;
};
/** How long a captured picture waits for the cut face of the section view, in ms. */
const SECTION_FACE_WAIT_MS = 10_000;
/** Keys a focused slider moves itself with; every other key may still reach the view. */
const SLIDER_KEYS: ReadonlySet<string> = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);

function readSavedWorkspaceDefault(key: string | null) {
  if (!key || typeof window === "undefined") {
    return null;
  }
  const globalDefault = readWorkspaceDefault();
  if (globalDefault) {
    return globalDefault;
  }
  // Defaults saved before they became global were filed under this key.
  try {
    const parsed = JSON.parse(window.localStorage.getItem(`${WORKSPACE_DEFAULTS_STORAGE_PREFIX}${key}`) ?? "null") as {
      workspace?: unknown;
      snap?: unknown;
    } | null;
    if (!parsed) {
      return null;
    }
    return {
      workspace: normalizeWorkspaceSettings(parsed.workspace),
      snap: normalizeSnapGrid(parsed.snap, DEFAULT_SNAP_GRID),
    };
  } catch {
    return null;
  }
}

const PROPORTION_LOCK_STORAGE_KEY = "layerling.editor.keepProportions";
const GROW_FROM_CENTER_STORAGE_KEY = "layerling.editor.growFromCenter";
const POINT_CARD_OFFSET_STORAGE_KEY = "layerling.editor.pointCardOffset";
const SECTION_CUT_FACE_STORAGE_KEY = "layerling.editor.sectionCutFace";
const POINT_CARD_OFFSETS_STORAGE_KEY = "layerling.editor.pointCardOffsets";

/** The card of a reference point, as far as the person has moved it from its pin. */
function readPointCardOffset(): PointCardOffset {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(POINT_CARD_OFFSET_STORAGE_KEY) ?? "null") as Partial<PointCardOffset> | null;
    if (parsed && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) return { x: Number(parsed.x), y: Number(parsed.y) };
  } catch {
    // Without storage the card simply opens beside its pin.
  }
  return { x: 0, y: 0 };
}

/** Where each reference point's card stands off its pin, by point (#329); a point not moved yet uses the old shared offset. */
function readPointCardOffsets(): Record<string, PointCardOffset> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(POINT_CARD_OFFSETS_STORAGE_KEY) ?? "null") as Record<string, Partial<PointCardOffset>> | null;
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(Object.entries(parsed)
      .filter(([, offset]) => offset && Number.isFinite(offset.x) && Number.isFinite(offset.y))
      .map(([id, offset]) => [id, { x: Number(offset.x), y: Number(offset.y) }]));
  } catch {
    return {};
  }
}

function readSectionCutFace(): SectionCutFace {
  try {
    return normalizeSectionCutFace(window.localStorage.getItem(SECTION_CUT_FACE_STORAGE_KEY));
  } catch {
    return "hatch";
  }
}

/** The switch "Grow from the middle" (Discussion #2671): every size change keeps the middle in place, as Alt does for one. */
function readGrowFromCenter() {
  try {
    return window.localStorage.getItem(GROW_FROM_CENTER_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function readProportionLock() {
  try {
    return window.localStorage.getItem(PROPORTION_LOCK_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * Typing one measure with the proportion lock on: the other two follow by the
 * same factor. `patch` is what the inspector decided for the typed measure -
 * with all its shape-specific rules - and the remaining axes are scaled on top
 * of that, the bottom of the shape staying where it is.
 */
/** What a size typed in the properties does to a body: with the proportions kept or not, and from which side it grows. */
export function patchFromInspector(
  shape: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  options: ShapeInspectorUpdateOptions | undefined,
  proportionLock: boolean,
  anchor: Parameters<typeof patchWithResizeAnchor>[3],
  workplane?: PlacementWorkplane,
  growFromCenter = false,
) {
  // Der Inspektor rechnet in der Urform; ein gedrehter Koerper wird
  // daraus neu gebaut, also muss auch der Anker daher kommen.
  const inspected = shapeWithParametricSource(shape);
  const reconciled = reconcileTubeBellPatch(inspected, patch);
  // Shift+Enter in a size field keeps the proportions for that one change, as on the body (#1872).
  const resized = (proportionLock || proportionsKeptOnce()) && keepsProportionsForUpdate(inspected, options) ? patchWithKeptProportions(inspected, reconciled, options?.resizeAxis, anchor) : reconciled;
  // Alt+Enter in a size field: the body grows round its middle in all three directions (Discussion #2000).
  if ((growFromCenter || centerKeptOnce()) && options?.resizeAxis) return patchKeepingWorldCenter(inspected, resized);
  // With the switch on, a size of a body whose window names no axis (a thread, a pulley, a taper, a vase ...) keeps the middle too;
  // a change that leaves the body's extent alone (a colour, a turn) is passed on as it is (Antigravity, round 1).
  if (growFromCenter && !options?.resizeAxis && !options?.angle) {
    const kept = patchKeepingWorldCenterWhenResized(inspected, resized);
    if (kept) return kept;
  }
  // A round body turned on its side grows round its axis when its diameter changes: keeping its bottom made the axis
  // climb (Discussions #2616, #2000). Standing up, the diameter only goes sideways and the bottom stays as before.
  if (diameterKeepsAxis(inspected, resized, options?.resizeAxis, restHeightsOf(workplane))) return patchKeepingWorldCenter(inspected, resized);
  return patchWithResizeAnchor(inspected, resized, options?.resizeAxis, anchor, restHeightsOf(workplane));
}

/** The heights a body can rest at: the plate, and a level workplane placed higher up. */
function restHeightsOf(workplane: PlacementWorkplane | undefined) {
  return workplane && Math.abs(workplane.normal.y) > 1 - 1e-6 ? [0, workplane.origin.y] : [0];
}

function patchWithKeptProportions(
  shape: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  axis: ShapeInspectorUpdateOptions["resizeAxis"],
  anchor?: Parameters<typeof patchWithResizeAnchor>[3],
): Partial<WorkplaneShape> {
  return hingeScaledPatch(shape, scaledWithKeptProportions(shape, patch, axis, anchor));
}

function scaledWithKeptProportions(
  shape: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  axis: ShapeInspectorUpdateOptions["resizeAxis"],
  anchor?: Parameters<typeof patchWithResizeAnchor>[3],
): Partial<WorkplaneShape> {
  if (!keepsProportionsOnAxis(shape, axis) || "x" in patch || "z" in patch || "elevation" in patch) return patch;
  // A free-scale brick already scales all three axes proportionally from the typed axis inside brickSizedPatch;
  // synthesizing equal-ratio targets on the other axes lets width win ties when brickPlay offsets the ratios.
  // When lying on its side and typed in height, keep its lowest point on the plate as turnedLengthKeepingBottom did.
  if (shape.kind === "brick" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length && brickResizesFreely(shape)) {
    return axis === "height" ? turnedLengthKeepingBottom(shape, patch, anchor?.shapeId === shape.id && anchor.pressedY === "bottom" ? "top" : "base") : patch;
  }
  const draft = { ...shape, ...patch } as WorkplaneShape;
  // A SKADIS cup or bin's depth carries fixed hooks behind the holder (skadisHookDepth), and an openGrid board's depth
  // encodes its fixed Full (6.8 mm) or Lite (4.0 mm) thickness: scale only the holder depth and never flip openGrid (GP35-66).
  const plainSkadis = shape.kind === "skadis" && !shape.importedMesh && !shape.groupedShapes?.length && (!shape.cadBrep || Boolean(shape.parametricSource));
  const skadisPart = plainSkadis ? normalizeSkadisPart(shape.skadisPart) : null;
  const isSkadisHolder = skadisPart === "cup" || skadisPart === "bin";
  const isOpenGrid = skadisPart === "openGrid";
  const before = axis === "width" ? shapeWidth(shape) : axis === "depth" ? (isSkadisHolder ? skadisHolderDepth(shapeDepth(shape), shape.skadisClearance) : shapeDepth(shape)) : shape.height;
  const after = axis === "width" ? shapeWidth(draft) : axis === "depth" ? (isSkadisHolder ? skadisHolderDepth(shapeDepth(draft), shape.skadisClearance) : shapeDepth(draft)) : draft.height;
  if (!(before > 0) || !(after > 0)) return patch;
  const factor = after / before;
  if (Math.abs(factor - 1) < 1e-6) return patch;
  // A height typed at the lower handle keeps the top where it is.
  const kept = axis === "height" && anchor?.shapeId === shape.id && anchor.pressedY === "bottom" ? "top" : "bottom";
  // A parametric egg scales its own width and height equally (preserving ratio across halves gap/neck and stopping at limits),
  // matching handle drags, inspector eggWidth/eggHeight fields, and scale_objects.
  if (isParametricEgg(shape) && axis) {
    const now = eggSize(shape);
    const asked = eggFromSize(shape, { [axis]: after });
    const ownScale = axis === "height" ? asked.eggHeight / Math.max(MIN_SHAPE_SIZE, now.height) : asked.eggWidth / Math.max(MIN_SHAPE_SIZE, now.width);
    return patchWithPreservedWorldYEdge(shape, eggScaledPatch(shape, ownScale), kept);
  }
  // A parametric pipe clamp scales pipe diameter and wall along with height when proportions are kept, matching scale_objects and groups.
  if (shape.kind === "pipeClamp" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length) {
    return patchWithPreservedWorldYEdge(shape, pipeClampScaledPatch(shape, factor, shape.height * factor), kept);
  }
  const widthStep = factor * shapeWidth(shape) / Math.max(MIN_SHAPE_SIZE, shapeWidth(draft));
  const targetDepth = isOpenGrid
    ? shapeDepth(shape)
    : isSkadisHolder
      ? ("depth" in patch ? shapeDepth(draft) : skadisDepthForHolder(skadisHolderDepth(shapeDepth(shape), shape.skadisClearance) * factor, shape.skadisClearance))
      : factor * shapeDepth(shape);
  const depthStep = targetDepth / Math.max(MIN_SHAPE_SIZE, shapeDepth(draft));
  const heightStep = factor * shape.height / Math.max(MIN_SHAPE_SIZE, draft.height);
  // A cone's top radius, a pyramid's top face, a slope/narrowing, the walls and waves inside a body (keptProportionsPatch), and a lean the typed measure left as they were follow by the same factor.
  const inner = keptProportionsPatch(shape, factor);
  // A tube with an even wall: the typed side alone kept the wall as it was; with the proportions the wall grows too.
  const evenOpenings = boxFrameEvenFootprintPatch(shape, factor, factor) ?? {};
  const followers = Object.fromEntries(Object.entries({
    ...footprintFollowerPatch(shape, factor, factor),
    ...boxFrameHeightFollowerPatch(shape, draft.height),
    ...inner,
  }).filter(([key]) => !(key in patch) || key in evenOpenings));
  // A pipeFitting, turningKnob or shelfConnector's keptProportionsPatch already clamps its full box (width, depth, height):
  // keeping the raw unclamped typed axis over it left a lying body's vertical extent wrong before canonicalizeShape ran.
  const clampedBox = (shape.kind === "pipeFitting" || shape.kind === "turningKnob" || shape.kind === "shelfConnector")
    && Object.keys(inner).length > 0
    ? {
        ...(inner.width !== undefined ? { width: inner.width } : {}),
        ...(inner.depth !== undefined ? { depth: inner.depth } : {}),
        ...(inner.height !== undefined ? { height: inner.height } : {}),
        ...(inner.size !== undefined ? { size: inner.size } : {}),
      }
    : {};
  const rawHorizontal = Math.abs(widthStep - 1) > 1e-6 || Math.abs(depthStep - 1) > 1e-6
    ? { ...patch, ...scaledHorizontalShapePatch(draft, widthStep, depthStep), ...followers, ...clampedBox }
    : Object.keys(followers).length || Object.keys(clampedBox).length ? { ...patch, ...followers, ...clampedBox } : patch;
  const horizontal = (shape.kind === "tube" || shape.kind === "ring") && tubeHasActiveBell(shape)
    ? tubeBellSizedPatch(shape, rawHorizontal)
    : rawHorizontal;
  const frame = selectionFrameForShapes([shape], [shape.id]);
  if (!frame) return horizontal;
  const bottom = selectionWorldYBounds(frame).min;
  // The length of a turned body keeps scale 1 in the world's vertical, so no elevation came out of the scale below; its
  // diameter did change, which moved the lowest point (Discussion #2624).
  if (axis === "height" && Math.abs(heightStep - 1) < 1e-6) return turnedLengthKeepingBottom(shape, horizontal, anchor?.shapeId === shape.id && anchor.pressedY === "bottom" ? "top" : "base");
  return patchWithUniformHeightScale(shape, horizontal, heightStep, bottom, bottom);
}

type ViewportPerfStats = {
  fps: number;
  frameMs: number;
  maxFrameMs: number;
  drawCalls: number;
  triangles: number;
  points: number;
  lines: number;
  shapeCount: number;
};

declare global {
  interface Window {
    layerlingPerf?: {
      get: () => ViewportPerfStats;
    };
    layerlingCaptureCanvas?: () => string;
    layerlingCaptureCanvasAsync?: (onlyIds?: readonly string[]) => Promise<string>;
    layerlingCaptureView?: (face?: LayerlingMcpViewFace) => Promise<string> | string;
    /** Waits until every group is drawn in its parts' colours, some of which come later: for layerlingCaptureImage and layerlingTurnPictures. */
    layerlingColorsDrawn?: () => Promise<void>;
    layerlingCaptureImage?: (options?: { plate?: boolean; transparent?: boolean; scale?: number }) => string;
    /** The section view for MCP: applies what is given, returns the settings it ends on and the plane's range. */
    layerlingSectionView?: (patch: Partial<SectionPlaneSettings> & { center?: boolean; cutFace?: SectionCutFace }) => { settings: SectionPlaneSettings; bounds: { min: number; max: number; center: number }; cutFace: SectionCutFace };
    /** "Hide workplane" in the camera bar for MCP: sets it when given, returns whether the plate is shown. */
    layerlingWorkplaneDisplay?: (visible?: boolean) => { visible: boolean };
    /** The turntable of the presentation (Discussion #2858): the view turns slowly round the middle of the model. Returns whether it turns. */
    layerlingTurntable?: (on?: boolean, onlyIds?: readonly string[]) => { on: boolean };
    /** The pictures of one turn round the model for a video or a GIF (Discussion #3031), the longer side `side` pixels; null while there is nothing to show. */
    layerlingTurnPictures?: (side: number, onlyIds?: readonly string[], text?: PresentationText) => TurnPictures | null;
    /** The measurements of the tape measure for MCP: shows or hides them when asked, returns what is there (#881). */
    layerlingMeasurements?: (request?: TapeMeasurementsRequest) => TapeMeasurementsAnswer;
    /** The protractor for MCP (#1228): shows an angle from three world points (the corner first) or two faces, or puts the protractor away. */
    layerlingProtractor?: (request: {
      points?: Array<{ x: number; y: number; z: number }>;
      faces?: Array<{ shapeId: string; point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } }>;
      /** The two points are a line, measured against the axes (Discussion #2623). */
      axes?: boolean;
      clear?: boolean;
    }) => { shown: boolean; angle?: number; other?: number; text?: string };
    /** The four saved views (keys 7, 8, 9, 0) for MCP: saves or shows one when asked, returns which keys hold a view. */
    layerlingSavedViews?: (request?: { save?: number; show?: number; startView?: "save" | "reset"; ontoWorkplane?: boolean; frame?: readonly string[] }) => { keys: { key: string; saved: boolean }[]; shown?: boolean; startView: boolean; framed?: boolean };
    /** Looks at the build plates `from` to `to` (Discussion #456), from the plate bar; false while the view is not ready. */
    layerlingFramePlates?: (from: number, to: number) => boolean;
  }
}

type DragState = {
  primaryId: string;
  offsetX: number;
  offsetZ: number;
  planeY: number;
  /** The workplane lifted to where the pointer took hold of the body (dragWorkplaneAtGrab). */
  workplane: PlacementWorkplane;
  /** Height of the workplane itself, where the snap guides are drawn. */
  guideY: number;
  startPoint: PlacementPoint;
  pointerId: number;
  primaryStartX: number;
  primaryStartZ: number;
  items: DragItem[];
  /** Shift was held on a selected shape: if nothing moves, this was a click that takes it out of the selection. */
  toggleOnClick?: boolean;
  /** Held between the parts of a selected group (Discussion #3027): if nothing moves, this was a click on empty space. */
  onEmptySpace?: boolean;
  /** Where the pointer went down, in screen pixels: the shape stays put until it has really travelled (#150). */
  startClient: { x: number; y: number };
  started?: boolean;
  /** The axis a Shift drag settled on; kept until Shift is let go (#909). */
  axisLatch?: DragAxis | null;
  /** X or Y tapped during the drag: the move stays on that axis of the workplane (x, or z for Y) until the drop. */
  axisKey?: DragAxis;
  /**
   * Alt was held when the drag began: what moves is a copy. Until the drop
   * creates it, the dragged shapes stand for the copy and these stand-ins
   * hold the place the shapes never leave.
   */
  duplicate?: { standIns: THREE.Object3D[] };
  /** World footprint of the dragged shapes at the start, when snapping to other shapes is on. */
  snapMoving?: SnapBox | null;
  snapTargets?: SnapBox[];
  /** The walls the dragged shapes run into, found on the way (`moveSnapWalls`). */
  wallSnap?: MoveWallSnap;
  /**
   * The drag goes along the shape's own axes (J held, or the setting): `workplane` is then the plane across its own
   * up, through where the drag began. Fixed when the drag starts, so letting go of J does not make the shape jump.
   */
  alongShape?: boolean;
  /** The pink guides of such a drag, in the shape's frame: the selection's box, those of shapes turned alike and the reference points. */
  shapeSnap?: { moving: FrameBox; targets: SnapBox[] };
  /**
   * A linear carriage held on its rail: it slides along `axis` only, from `min` to `max` mm of free rail before it, `from`
   * where the drag began; `grab` is the pointer's place along the axis then.
   */
  slide?: { axis: THREE.Vector3; origin: THREE.Vector3; grab: number; from: number; min: number; max: number };
  /** What the mouse wheel has added to the move, in millimetres; kept until the drag lets go. */
  wheelNudge?: number;
  /** The last move of the pointer, so a turn of the wheel can work the drag out again without a move. */
  lastMove?: ReactPointerEvent<HTMLDivElement>;
};

type MoveDimensionOverlayState = MoveDimensionOverlayData & {
  active: boolean;
};

type SplitPlaneDragState = {
  /** The position told last, so the same tenth of a millimetre is not told again. */
  lastPosition?: number;
  pointerId: number;
  axisOrigin: THREE.Vector3;
  axisNormal: THREE.Vector3;
  startParameter: number;
  startPosition: number;
};

type MarqueeState = {
  pointerId: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  additive: boolean;
  hasMoved: boolean;
  /** Alt is held: the frame works the other way round for this moment (#572). */
  reverse: boolean;
};

/** Eine gleichbleibende leere Liste, damit die Eigenschaft nicht jedes Bild neu wird. */
const EMPTY_NOTES: WorkplaneNote[] = [];

type NoteDragState = {
  noteId: string;
  pointerId: number;
  heldBy: Element | null;
  moved: boolean;
  startX: number;
  startY: number;
  startZ: number;
  startAnchor?: WorkplaneNote["anchor"];
};

/** What the viewport hands back to the editor to keep across the sketch (see `toolMemory`). */
export type ViewportToolMemory = {
  tape?: TapeModel;
  cornerRulers?: CornerRulerInstance[];
  cornerRulerId?: number;
};

type TapePointDragState = {
  pointId: string;
  pointerId: number;
  heldBy: Element | null;
  /** Where the dragged end stood when the drag began: an axis lock runs through it. */
  origin: { x: number; y: number; z: number };
  startPoints: TapePoint[];
  startSegments: TapeModel["segments"];
};

type ShapeUpdatePatch = Partial<WorkplaneShape> & { bakeTransform?: boolean; textBoxDone?: boolean };

/** The frame without what turns, lifts or pushes the selection, where those would do nothing. */
function withoutPushing<Box extends { handles: { kind: string }[]; rotateHandles: unknown[]; slideHandles: unknown[] }>(box: Box, off: boolean): Box {
  return off ? { ...box, handles: box.handles.filter((handle) => handle.kind !== "lift"), rotateHandles: [], slideHandles: [] } : box;
}

function previewShapesForDrag(shapes: WorkplaneShape[], drag: DragState | null) {
  if (!drag) {
    return shapes;
  }
  const previewById = new Map(drag.items.map((item) => [item.id, item]));
  return shapes.map((shape) => {
    const preview = previewById.get(shape.id);
    return preview ? { ...shape, x: preview.nextX, z: preview.nextZ, elevation: preview.nextElevation } : shape;
  });
}

function rotationPlanePointerLocal(
  plane: RotationPlaneView | undefined,
  screenX: number,
  screenY: number,
) {
  if (!plane) {
    return null;
  }
  const planeX = screenX - plane.x;
  const planeY = screenY - plane.y;
  const determinant = plane.a * plane.d - plane.b * plane.c;
  if (Math.abs(determinant) < 0.000001) {
    return null;
  }
  return {
    x: (plane.d * planeX - plane.c * planeY) / determinant,
    y: (-plane.b * planeX + plane.a * planeY) / determinant,
  };
}

function rotationPlanePointerAngle(
  plane: RotationPlaneView | undefined,
  screenX: number,
  screenY: number,
  fallbackCenter: { x: number; y: number },
) {
  const local = rotationPlanePointerLocal(plane, screenX, screenY);
  return THREE.MathUtils.radToDeg(
    local
      ? Math.atan2(local.y, local.x)
      : Math.atan2(screenY - fallbackCenter.y, screenX - fallbackCenter.x),
  );
}

function unwrapRadians(value: number) {
  if (value > Math.PI) {
    return value - Math.PI * 2;
  }
  if (value < -Math.PI) {
    return value + Math.PI * 2;
  }
  return value;
}

function rotationAxisForHandle(handleKey: string): RotationAxis {
  if (handleKey.endsWith("-x") || handleKey === "rotate-left") {
    return "x";
  }
  if (handleKey.endsWith("-z") || handleKey === "rotate-right") {
    return "z";
  }
  return "y";
}

function rotationPatchForAxis(axis: RotationAxis, value: number): Partial<WorkplaneShape> {
  const normalized = cleanRotationDegrees(value);
  if (axis === "x") {
    return { rotationX: normalized };
  }
  if (axis === "z") {
    return { rotationZ: cleanRotationDegrees(insideZTurn(value)) };
  }
  return { rotation: normalized };
}

function rotationPatchFromQuaternion(quaternion: THREE.Quaternion): Partial<WorkplaneShape> {
  return sharedRotationPatchFromQuaternion(quaternion);
}

function canvasPngDataUrl(canvas: HTMLCanvasElement) {
  return new Promise<string>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve("");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    }, "image/png");
  });
}

/** The small picture of the view, or nothing when the graphics card left it black (Discussion #2622). */
function thumbnailPngDataUrl(source: HTMLCanvasElement, blackBackground = false) {
  const dimensions = projectThumbnailDimensions(source.width, source.height);
  const thumbnail = document.createElement("canvas");
  thumbnail.width = dimensions.width;
  thumbnail.height = dimensions.height;
  const context = thumbnail.getContext("2d", { alpha: false });
  if (!context) return Promise.resolve("");
  context.drawImage(source, 0, 0, dimensions.width, dimensions.height);
  if (!blackBackground && pictureIsBlack(context.getImageData(0, 0, dimensions.width, dimensions.height).data)) return Promise.resolve("");
  return canvasPngDataUrl(thumbnail);
}

function rotationScreenSign(axisVector: THREE.Vector3, camera: THREE.Camera) {
  const cameraForward = camera.getWorldDirection(new THREE.Vector3());
  return axisVector.dot(cameraForward) >= 0 ? 1 : -1;
}

function syncMoveDimensionOverlay(
  state: ThreeState,
  session: MoveDimensionSession | null,
  overlayRef: MutableRefObject<MoveDimensionOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<MoveDimensionOverlayState | null>>,
  accuracy: MeasurementAccuracy,
  theme: ResolvedAppTheme,
) {
  syncMoveDimensionWorldLines(state, session, theme);
  const rect = state.renderer.domElement.getBoundingClientRect();
  const projected = session
    ? createMoveDimensionOverlay({
        originX: session.originX,
        originZ: session.originZ,
        planeY: session.planeY,
        deltaX: session.deltaX,
        deltaZ: session.deltaZ,
        lift: session.lift,
        accuracy,
        width: rect.width,
        height: rect.height,
        project: ({ x, y, z }) => projectToScreen(new THREE.Vector3(x, y, z), state),
      })
    : null;
  const next = projected && session ? { ...projected, active: session.active } : null;
  if (JSON.stringify(overlayRef.current) === JSON.stringify(next)) {
    return;
  }
  overlayRef.current = next;
  setOverlay(next);
}

/** How close, in pixels, the pointer has to come to the point across a circle for it to catch. */
const TAPE_DIAMETER_SNAP_PIXELS = 16;

/**
 * With the first point of a measurement on a circular edge, the point across the circle catches the
 * pointer when it comes near, so the distance is the exact diameter (#308).
 */
function diameterSnapCandidate(state: ThreeState, start: TapePoint, edge: TapeEdgeAttachment, localX: number, localY: number): TapeCandidate | null {
  const circle = circleOfEdgePoints(tapeEdgeWorldPoints(state, edge));
  if (!circle) return null;
  const across = pointAcrossCircle(circle, tapePointWorld(state, start));
  if (!across) return null;
  if (pointCutAway(state, across)) return null;
  const screen = projectToScreenInFront(across, state);
  if (!screen || Math.hypot(screen.x - localX, screen.y - localY) > TAPE_DIAMETER_SNAP_PIXELS) return null;
  const attachment = tapeAttachmentFromWorld(state, edge.shapeId, across, "edge");
  return attachment ? { x: across.x, y: across.y, z: across.z, attachment } : null;
}

function tapeNormalizedLineSegments(state: ThreeState, shapeId: string) {
  const object = findShapeObject(state, shapeId);
  if (!object) return [];
  object.updateWorldMatrix(true, true);
  const dimensions = tapeShapeDimensions(object);
  const normalizedFromWorld = (world: THREE.Vector3) => {
    const local = object.worldToLocal(world.clone());
    return new THREE.Vector3(
      local.x / Math.max(0.001, dimensions[0]),
      local.y / Math.max(0.001, dimensions[1]),
      local.z / Math.max(0.001, dimensions[2]),
    );
  };
  const segments: Array<[THREE.Vector3, THREE.Vector3]> = [];
  object.traverse((child) => {
    if (!(child instanceof THREE.Line) || !child.visible) return;
    const position = child.geometry.getAttribute("position");
    if (!position || position.count < 2) return;
    const points: THREE.Vector3[] = [];
    for (let index = 0; index < position.count; index += 1) {
      points.push(normalizedFromWorld(new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(child.matrixWorld)));
    }
    if ((child as THREE.LineSegments).isLineSegments) {
      for (let index = 0; index + 1 < points.length; index += 2) segments.push([points[index], points[index + 1]]);
    } else {
      for (let index = 0; index + 1 < points.length; index += 1) segments.push([points[index], points[index + 1]]);
      if ((child as THREE.LineLoop).isLineLoop && points.length > 2) segments.push([points[points.length - 1], points[0]]);
    }
  });
  return segments;
}

function tapePointToSegmentDistance(point: THREE.Vector3, start: THREE.Vector3, end: THREE.Vector3) {
  const delta = end.clone().sub(start);
  const lengthSq = delta.lengthSq();
  const amount = lengthSq > 1e-12 ? clamp(point.clone().sub(start).dot(delta) / lengthSq, 0, 1) : 0;
  return point.distanceTo(start.clone().addScaledVector(delta, amount));
}

/** A body whose drawing is not built yet (a design just opened) cannot say whether a measurement still fits it (#881). */
function tapeObjectBuilt(state: ThreeState, shapeId: string) {
  return findShapeObject(state, shapeId) !== null;
}

function tapeAttachmentMatchesTopology(state: ThreeState, attachment: TapeAttachment) {
  const object = findShapeObject(state, attachment.shapeId);
  if (!object) return false;
  const currentTopologyKey = object.userData.tapeTopologyKey as string | undefined;
  if (!attachment.topologyKey || attachment.topologyKey === currentTopologyKey || attachment.kind === "surface") return true;
  const target = new THREE.Vector3(...attachment.normalized);
  const segments = tapeNormalizedLineSegments(state, attachment.shapeId);
  if (attachment.kind === "vertex") {
    return segments.some(([start, end]) => start.distanceTo(target) <= 0.002 || end.distanceTo(target) <= 0.002);
  }
  return segments.some(([start, end]) => tapePointToSegmentDistance(target, start, end) <= 0.002);
}

export function tapeEdgeMatchesTopology(state: ThreeState, edge: TapeEdgeAttachment) {
  const object = findShapeObject(state, edge.shapeId);
  if (!object) return false;
  const currentTopologyKey = object.userData.tapeTopologyKey as string | undefined;
  if (!edge.topologyKey || edge.topologyKey === currentTopologyKey) return true;
  const segments = tapeNormalizedLineSegments(state, edge.shapeId);
  if (segments.length === 0) return false;
  const samples = edge.normalizedPoints.filter((_, index) => (
    index === 0
    || index === edge.normalizedPoints.length - 1
    || index % Math.max(1, Math.floor(edge.normalizedPoints.length / 8)) === 0
  ));
  return samples.every((point) => {
    const target = new THREE.Vector3(...point);
    return segments.some(([start, end]) => tapePointToSegmentDistance(target, start, end) <= 0.002);
  });
}

/**
 * A measured round edge that a change to the body made wider or narrower: the edge as it is now, and where the
 * measurement's points on the old one go - straight out or in from the middle, onto a corner of the drawn edge.
 * Null when there is no such circle any more.
 */
export function tapeResizedRoundEdge(state: ThreeState, edge: TapeEdgeAttachment, beforeShape?: WorkplaneShape) {
  const object = findShapeObject(state, edge.shapeId);
  if (!object) return null;
  object.updateWorldMatrix(true, true);
  const dimensions = tapeShapeDimensions(object);
  const worldOf = (normalized: [number, number, number]) => object.localToWorld(new THREE.Vector3(
    normalized[0] * dimensions[0],
    normalized[1] * dimensions[1],
    normalized[2] * dimensions[2],
  ));
  const paths: THREE.Vector3[][] = [];
  object.traverse((child) => {
    if (!(child instanceof THREE.Line) || !child.visible) return;
    const position = child.geometry.getAttribute("position");
    if (position && position.count >= 2) paths.push(...tapeWorldPaths(child, position));
  });
  const beforePaths = beforeShape
    ? (() => {
        const w = Math.max(0.001, shapeWidth(beforeShape));
        const h = Math.max(0.001, beforeShape.height);
        const d = Math.max(0.001, shapeDepth(beforeShape));
        if (beforeShape.importedMesh && beforeShape.cadDisplayEdgesVersion === 2 && beforeShape.cadDisplayEdges?.length) {
          return beforeShape.cadDisplayEdges
            .filter((entry) => entry.points.length >= 6)
            .map((entry) => {
              const positions = resizedImportedCoordinates(beforeShape, entry.points);
              const pts: THREE.Vector3[] = [];
              for (let i = 0; i + 2 < positions.length; i += 3) {
                pts.push(worldOf([positions[i] / w, (positions[i + 1] - h / 2) / h, positions[i + 2] / d]));
              }
              return pts;
            });
        }
        return tapeEdgesOfShape(beforeShape).map((path) => path.map((point) => worldOf([point.x / w, point.y / h, point.z / d])));
      })()
    : undefined;
  const found = resizedRoundEdge(edge.normalizedPoints.map(worldOf), paths, beforePaths);
  if (!found) return null;
  const corners = found.points.map((point) => tapeAttachmentFromWorld(state, edge.shapeId, point, "vertex"));
  if (corners.some((corner) => !corner)) return null;
  const topologyKey = object.userData.tapeTopologyKey as string | undefined;
  return {
    edge: { ...edge, topologyKey, normalizedPoints: corners.map((corner) => corner!.normalized) },
    movePoint(point: TapePoint): TapePoint | null {
      if (!point.attachment) return null;
      const target = pointOnCircle(found.circle, worldOf(point.attachment.normalized));
      let nearest = 0;
      found.points.forEach((candidate, index) => {
        if (candidate.distanceToSquared(target) < found.points[nearest].distanceToSquared(target)) nearest = index;
      });
      const at = found.points[nearest];
      return { ...point, x: at.x, y: at.y, z: at.z, attachment: { ...point.attachment, topologyKey, normalized: corners[nearest]!.normalized } };
    },
  };
}

function projectCadPointToCanvas(point: THREE.Vector3, state: ThreeState, rect: DOMRect) {
  const projected = point.clone().project(state.camera);
  if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) {
    return null;
  }
  return {
    x: ((projected.x + 1) / 2) * rect.width,
    y: ((1 - projected.y) / 2) * rect.height,
  };
}

function meshWritesDepth(material: THREE.Material | THREE.Material[] | null | undefined) {
  if (!material) return false;
  return Array.isArray(material)
    ? material.some((entry) => Boolean(entry && entry.depthWrite !== false))
    : material.depthWrite !== false;
}

/**
 * Whether the body covers this point from the camera. The slack matches the
 * pull toward the camera the drawn edges get, so what can be picked is what
 * is drawn.
 */
export function modifierEdgePointHidden(state: ThreeState, point: THREE.Vector3) {
  const ndc = point.clone().project(state.camera);
  state.pointer.set(ndc.x, ndc.y);
  setPickRayFromCamera(state.raycaster, state.pointer, state.camera);
  state.raycaster.layers.set(RENDER_LAYER_SHAPES);
  const ray = state.raycaster.ray;
  const pointDistance = point.clone().sub(ray.origin).dot(ray.direction);
  const slack = Math.max(0.01, state.camera.position.distanceTo(point) * (1 - MODIFIER_EDGE_DEPTH_PULL));
  const shapes = shownShapes(state);
  const hit = intersectShapeLayer(state).find((entry) => {
    if (!(entry.object instanceof THREE.Mesh)) return false;
    if (!meshWritesDepth(entry.object.material)) return false;
    if (pointCutAway(state, entry.point)) return false;
    const shapeId = entry.object.userData.shapeId;
    if (typeof shapeId === "string") {
      const shape = shapes.find((candidate) => candidate.id === shapeId);
      if (shape && (shape.previewOnly || (shape.imagePlate && shape.locked))) return false;
    }
    let object: THREE.Object3D | null = entry.object;
    while (object) {
      if (!object.visible) return false;
      object = object.parent;
    }
    return true;
  });
  return hit !== undefined && hit.distance < pointDistance - slack;
}

/** `visibleOnly`: skip edges the body hides, except the ids in the set. */
function pickModifierEdgeFromScreen(state: ThreeState, edges: CadModifierEdge[], clientX: number, clientY: number, visibleOnly: ReadonlySet<number> | null = null) {
  const rect = state.renderer.domElement.getBoundingClientRect();
  const pointerX = clientX - rect.left;
  const pointerY = clientY - rect.top;
  const pointA = new THREE.Vector3();
  const pointB = new THREE.Vector3();
  const candidates: Array<{ id: number; distance: number; point: THREE.Vector3 }> = [];
  const pickReach = pointerReach(MODIFIER_EDGE_PICK_RADIUS_PX);
  state.camera.updateMatrixWorld();
  edges.forEach((edge) => {
    let best: { id: number; distance: number; point: THREE.Vector3 } | null = null;
    for (let index = 0; index + 5 < edge.points.length; index += 3) {
      pointA.set(edge.points[index], edge.points[index + 1], edge.points[index + 2]);
      pointB.set(edge.points[index + 3], edge.points[index + 4], edge.points[index + 5]);
      const a = projectCadPointToCanvas(pointA, state, rect);
      const b = projectCadPointToCanvas(pointB, state, rect);
      if (!a || !b) continue;
      const distance = distanceToScreenSegment(pointerX, pointerY, a.x, a.y, b.x, b.y);
      if (distance < pickReach && (!best || distance < best.distance)) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lengthSq = dx * dx + dy * dy;
        const amount = lengthSq > 0.0001 ? clamp(((pointerX - a.x) * dx + (pointerY - a.y) * dy) / lengthSq, 0, 1) : 0;
        best = { id: edge.id, distance, point: pointA.clone().lerp(pointB, amount) };
      }
    }
    if (best) candidates.push(best);
  });
  candidates.sort((a, b) => a.distance - b.distance);
  const picked = visibleOnly
    ? candidates.find((candidate) => visibleOnly.has(candidate.id) || !modifierEdgePointHidden(state, candidate.point))
    : candidates[0];
  return picked?.id ?? null;
}

/** A second press this soon and this near (px) after the last one on the cut is the rest of a double click (#2123). */
const SECTION_MEASURE_DOUBLE_PRESS_MS = 450;
const SECTION_MEASURE_DOUBLE_PRESS_PX = 6;

const EMPTY_SECTION_MEASURE: SectionMeasureModel = { axis: "x", offset: 0, frame: null, loops: [], a: null, b: null, hover: null };

/** The parts of a measurement that lie in the cutting plane, named like the position fields. */
export function sectionMeasureDeltas(
  result: ReturnType<typeof sectionMeasurement>,
  axis: SectionPlaneAxis,
  accuracy: MeasurementAccuracy,
  hasFrame = false,
  workspace?: Pick<WorkplaneWorkspaceSettings, "units" | "scale"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] },
) {
  let parts: Array<[string, number]>;
  if (hasFrame) {
    const all: Array<[string, number]> = [["X", result.deltaX], ["Y", result.deltaDepth], ["Z", result.deltaHeight]];
    const zero = currentZeroThresholdMm(accuracy, workspace);
    const active = all.filter(([, value]) => Math.abs(value) >= zero);
    parts = active.length >= 2
      ? active
      : [...all].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2);
  } else {
    parts = axis === "x"
      ? [["Y", result.deltaDepth], ["Z", result.deltaHeight]]
      : axis === "y"
        ? [["X", result.deltaX], ["Y", result.deltaDepth]]
        : [["X", result.deltaX], ["Z", result.deltaHeight]];
  }
  return parts.map(([name, value]) => `Δ${name} ${shownNumber(formatLengthMm(Math.abs(value), accuracy, workspace))}`).join(" · ");
}

function SectionMeasureOverlay({ overlay }: { overlay: SectionMeasureOverlayState }) {
  return (
    <div className="section-measure-overlay" aria-hidden="true">
      <svg className="tape-guides" width="100%" height="100%">
        {overlay.outlines.map((points, index) => (
          <polyline key={index} className="section-measure-outline" points={points} fill="none" />
        ))}
        {overlay.centers.map((center, index) => (
          <g key={`center-${index}`}>
            <path className="section-measure-center-halo" d={`M${center.x - 5},${center.y} h10 M${center.x},${center.y - 5} v10`} />
            <path className="section-measure-center" d={`M${center.x - 5},${center.y} h10 M${center.x},${center.y - 5} v10`} />
          </g>
        ))}
        {overlay.across.map((point, index) => (
          <g key={`across-${index}`}>
            {point.line ? <line className="section-measure-across-line" x1={point.line.x1} y1={point.line.y1} x2={point.line.x2} y2={point.line.y2} /> : null}
            {point.pointShown ? <circle className="section-measure-across" cx={point.x} cy={point.y} r="6" /> : null}
          </g>
        ))}
        {overlay.line ? <line className="section-measure-line" x1={overlay.line.x1} y1={overlay.line.y1} x2={overlay.line.x2} y2={overlay.line.y2} /> : null}
        {overlay.a ? <circle className="section-measure-point" cx={overlay.a.x} cy={overlay.a.y} r="4.5" /> : null}
        {overlay.b ? <circle className="section-measure-point" cx={overlay.b.x} cy={overlay.b.y} r="4.5" /> : null}
        {overlay.hover ? (
          overlay.hover.kind === "perpendicular"
            ? <rect className="section-measure-hover square" x={overlay.hover.x - 5} y={overlay.hover.y - 5} width="10" height="10" />
            : <circle className={`section-measure-hover ${overlay.hover.kind}`} cx={overlay.hover.x} cy={overlay.hover.y} r="5" />
        ) : null}
      </svg>
      {overlay.label ? <span className="tape-label section-measure-label" style={{ left: overlay.label.x, top: overlay.label.y }}>{shownNumber(overlay.label.text)}</span> : null}
    </div>
  );
}

/** So nah (in Bildpunkten) muss der Zeiger an einer Koerperecke sein, damit die Ecke des Winkellineals dort einrastet. */
const CORNER_RULER_SNAP_PX = 12;

function syncOriginDimensionOverlay(
  state: ThreeState | null,
  shapes: WorkplaneShape[] | null,
  workplane: PlacementWorkplane,
  workspace: PlateWorkspace,
  accuracy: MeasurementAccuracy,
  theme: ResolvedAppTheme,
  overlayRef: MutableRefObject<OriginDimensionOverlayData | null>,
  setOverlay: Dispatch<SetStateAction<OriginDimensionOverlayData | null>>,
) {
  if (!state) {
    return;
  }
  // On the plain plate a body measures to the middle of its own build plate, not across the gap to the first (round 27).
  const frame = shapes?.length ? originFrameForShapes(shapes, { ...workplane, origin: originDimensionOrigin(workspace, workplane, shapes) }, accuracy) : null;
  syncOriginDimensionWorldLines(state, frame, theme);
  const rect = state.renderer.domElement.getBoundingClientRect();
  const next = frame && (frame.distanceX !== null || frame.distanceZ !== null || (frame.distanceHeight ?? null) !== null)
    ? createOriginDimensionOverlay({
        originWorld: { x: frame.origin.x, y: frame.origin.y, z: frame.origin.z },
        xEndpointWorld: frame.xEndpoint ? { x: frame.xEndpoint.x, y: frame.xEndpoint.y, z: frame.xEndpoint.z } : null,
        zEndpointWorld: frame.zEndpoint ? { x: frame.zEndpoint.x, y: frame.zEndpoint.y, z: frame.zEndpoint.z } : null,
        distanceX: frame.distanceX,
        distanceZ: frame.distanceZ,
        heightFootWorld: frame.heightFoot ? { x: frame.heightFoot.x, y: frame.heightFoot.y, z: frame.heightFoot.z } : null,
        heightEndWorld: frame.heightEnd ? { x: frame.heightEnd.x, y: frame.heightEnd.y, z: frame.heightEnd.z } : null,
        distanceHeight: frame.distanceHeight ?? null,
        accuracy,
        width: rect.width,
        height: rect.height,
        project: ({ x, y, z }) => projectToScreen(new THREE.Vector3(x, y, z), state),
      })
    : null;
  if (JSON.stringify(overlayRef.current) === JSON.stringify(next)) {
    return;
  }
  overlayRef.current = next;
  setOverlay(next);
}

/** The pinned sizes of bodies that are not selected (Discussion #2458), kept in step with the camera and the bodies. */
function syncPinnedSizeOverlay(
  state: ThreeState | null,
  shapes: WorkplaneShape[],
  workplane: PlacementWorkplane,
  accuracy: MeasurementAccuracy,
  overlayRef: MutableRefObject<PinnedSizeOverlayState | null>,
  setOverlay: Dispatch<SetStateAction<PinnedSizeOverlayState | null>>,
) {
  if (!state) return;
  const next = computePinnedSizeOverlay(state, shapes, accuracy, workplane);
  if (JSON.stringify(overlayRef.current) === JSON.stringify(next)) return;
  overlayRef.current = next;
  setOverlay(next);
}

const WORLD_X_AXIS = new THREE.Vector3(1, 0, 0);
const WORLD_Y_AXIS = new THREE.Vector3(0, 1, 0);
const WORLD_Z_AXIS = new THREE.Vector3(0, 0, 1);
/** How close (in screen pixels) an edge has to come before it snaps to another shape. */
const OBJECT_SNAP_PIXELS = 8;

/** The footprint on the base plane of the box round a shape, turned with it: enough for how far a drag may go. */
function worldBoxFootprint(shape: WorkplaneShape) {
  const { min, max } = projectShapeExtent(shape, WORLD_X_AXIS, WORLD_Y_AXIS, WORLD_Z_AXIS, new THREE.Vector3());
  return { minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z };
}

/**
 * What a shape snaps by along `xAxis` and `zAxis`: its sides where it really ends, as Align and the corner ruler measure
 * them - by the box round it, a post of 20 mm turned 45 degrees about its own axis stopped 4 mm beside its neighbour -
 * and as its middle the box's, so that a turned star or slice still snaps by its axis.
 */
export function shapeSnapBox(shape: WorkplaneShape, xAxis = WORLD_X_AXIS, up = WORLD_Y_AXIS, zAxis = WORLD_Z_AXIS, origin = new THREE.Vector3()): FrameBox {
  const { min, max } = measuredShapesExtent([shape], xAxis, up, zAxis, origin);
  const box = projectShapeExtent(shape, xAxis, up, zAxis, origin);
  const [midX, midZ] = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
  return {
    minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z, minUp: min.y, maxUp: max.y,
    ...(Math.abs(midX - (min.x + max.x) / 2) > 1e-3 ? { midX } : {}),
    ...(Math.abs(midZ - (min.z + max.z) / 2) > 1e-3 ? { midZ } : {}),
  };
}

/** shapeSnapBox on the base plane, for lists. */
const worldSnapBox = (shape: WorkplaneShape): SnapBox => shapeSnapBox(shape);

/**
 * The plane a body is dragged on: the workplane, lifted along its normal to the
 * point where the pointer took hold of the body, so that point stays under the
 * pointer. On the workplane itself, a press high up on a tall or tilted body
 * met the plate far behind it, and the move ran into the drag limit (#673).
 * `heldAt` is that point where the pointer holds a group between its parts, with no body under it (Discussion #3027).
 */
function dragWorkplaneAtGrab(state: ThreeState, shapes: readonly WorkplaneShape[], clientX: number, clientY: number, pointerType: string, shapeId: string, workplane: PlacementWorkplane, heldAt: THREE.Vector3 | null = null): PlacementWorkplane {
  const point = heldAt ?? pressedSpotOf(state, shapes, clientX, clientY, pointerType, shapeId);
  return point ? liftedDragWorkplane(workplane, point) : workplane;
}

/**
 * The plane a shape is dragged on along its own axes: across its own up, through the point where the pointer took
 * hold of it, so that point stays under the pointer as on the workplane. Null when that plane is seen nearly edge-on
 * or the pointer misses it: the drag then goes along the grid.
 */
function shapeDragFrameAtGrab(
  state: ThreeState,
  shapes: readonly WorkplaneShape[],
  clientX: number,
  clientY: number,
  pointerType: string,
  grabbedId: string,
  axisShape: WorkplaneShape,
  workplane: PlacementWorkplane,
  toRawPlanePoint: (clientX: number, clientY: number, plane: THREE.Plane) => THREE.Vector3 | null,
  heldAt: THREE.Vector3 | null = null,
): PlacementWorkplane | null {
  const center = shapeCenter(axisShape);
  const through = dragWorkplaneAtGrab(state, shapes, clientX, clientY, pointerType, grabbedId, shapeMoveWorkplane(axisShape, workplane, { x: center.x, y: center.y, z: center.z }), heldAt);
  const normal = new THREE.Vector3(through.normal.x, through.normal.y, through.normal.z);
  const origin = new THREE.Vector3(through.origin.x, through.origin.y, through.origin.z);
  const start = toRawPlanePoint(clientX, clientY, new THREE.Plane(normal, -normal.dot(origin)));
  if (!start) return null;
  const view = state.camera.getWorldDirection(new THREE.Vector3());
  return shapeDragFrame(axisShape, workplane, { x: start.x, y: start.y, z: start.z }, { x: view.x, y: view.y, z: view.z });
}

/**
 * The pink guides of a drag along a shape's own axes, measured in its frame: the dragged selection's box, and as
 * targets the shapes turned alike and the reference points. Shapes turned
 * otherwise and the walls are left out. Null when there is nothing to line up with.
 */
export function shapeFrameSnap(
  frame: PlacementWorkplane,
  axisShape: WorkplaneShape,
  shapes: readonly WorkplaneShape[],
  dragged: ReadonlySet<string>,
  points: readonly { x: number; y: number; z: number }[],
): { moving: FrameBox; targets: SnapBox[] } | null {
  const xAxis = new THREE.Vector3(frame.xAxis.x, frame.xAxis.y, frame.xAxis.z);
  const up = new THREE.Vector3(frame.normal.x, frame.normal.y, frame.normal.z);
  const zAxis = new THREE.Vector3(frame.zAxis.x, frame.zAxis.y, frame.zAxis.z);
  const origin = new THREE.Vector3(frame.origin.x, frame.origin.y, frame.origin.z);
  const boxOf = (entry: WorkplaneShape) => shapeSnapBox(entry, xAxis, up, zAxis, origin);
  const movingBoxes = shapes.filter((entry) => dragged.has(entry.id)).map(boxOf);
  if (movingBoxes.length === 0) return null;
  const moving = movingBoxes.reduce((all, box): FrameBox => ({
    minX: Math.min(all.minX, box.minX),
    maxX: Math.max(all.maxX, box.maxX),
    minZ: Math.min(all.minZ, box.minZ),
    maxZ: Math.max(all.maxZ, box.maxZ),
    minUp: Math.min(all.minUp, box.minUp),
    maxUp: Math.max(all.maxUp, box.maxUp),
  }));
  const targets: SnapBox[] = [
    ...shapes.filter((entry) => !dragged.has(entry.id) && !entry.hidden && turnedAlike(entry, axisShape)).map(boxOf),
    ...points.flatMap((point) => {
      const box = frameBox(frame, [point]);
      return box ? [box] : [];
    }),
  ];
  return targets.length ? { moving, targets } : null;
}

/**
 * The frame the red and green slide arrows and the up/down arrow follow: the selected shape's own axes while moves go
 * along them (J held, or the setting), else none - the workplane's. Read when the handles are drawn and when one is
 * taken hold of, so J pressed or let go turns them before anything moves.
 */
function handleMoveWorkplane(
  workspace: { moveAlongShapeAxes?: boolean },
  workplane: PlacementWorkplane,
  selectedIds: readonly string[],
  shapes: readonly WorkplaneShape[],
  /** The mode a running drag settled on as it began, instead of the one J sets now. */
  along: boolean = movesAlongShapeAxes(Boolean(workspace.moveAlongShapeAxes), shapeAxisKeyHeld()),
): PlacementWorkplane | undefined {
  if (!along) return undefined;
  const frame = moveFrame(workplane, true, selectedIds, shapes);
  return frame === workplane ? undefined : frame;
}

/**
 * The mode a running drag or lift or slide arrow settled on as it began, so the handles do not turn when J is let go
 * meanwhile; none while nothing moves - J decides then.
 */
function runningMoveAlongShape(drag: { alongShape?: boolean } | null, transform: { kind: string; alongShape?: boolean } | null): boolean | undefined {
  if (drag) return Boolean(drag.alongShape);
  if (transform && (transform.kind === "lift" || transform.kind === "slide")) return Boolean(transform.alongShape);
  return undefined;
}

/** A workplane that lies flat with its axes along X and Y: the only one snapping and the move dimensions work on. */
function isWorldHorizontalWorkplane(workplane: PlacementWorkplane) {
  return Math.abs(workplane.normal.y - 1) < 1e-6
    && Math.abs(workplane.xAxis.x - 1) < 1e-6
    && Math.abs(workplane.zAxis.z - 1) < 1e-6;
}

function visibleGuideLines(notes: readonly WorkplaneNote[], visible: boolean): GuideLineSegment[] {
  if (!visible) return [];
  return guideLines(notes).flatMap((note) => {
    const seg = noteToGuideLine(note);
    return seg ? [seg] : [];
  });
}

function snapReferencePoints(notes: readonly WorkplaneNote[], visible: boolean): ReferencePosition[] {
  if (!visible) return [];
  const lines = visibleGuideLines(notes, true);
  return [...referencePoints(notes), ...guideLineIntersections(lines)];
}

function guideLineSnapBoxes(lines: readonly GuideLineSegment[]): SnapBox[] {
  if (lines.length === 0) return [];
  const { x, z, diagonal } = guideLineAxisTargets(lines);
  return [
    ...x.map((target): SnapBox => ({ minX: target.value, maxX: target.value, minZ: target.from, maxZ: target.to, onlyAxis: "x" })),
    ...z.map((target): SnapBox => ({ minX: target.from, maxX: target.to, minZ: target.value, maxZ: target.value, onlyAxis: "z" })),
    ...diagonal.map((line): SnapBox => ({
      minX: Math.min(line.x, line.x2),
      maxX: Math.max(line.x, line.x2),
      minZ: Math.min(line.z, line.z2),
      maxZ: Math.max(line.z, line.z2),
      segment: { x: line.x, z: line.z, x2: line.x2, z2: line.z2 },
    })),
  ];
}

/**
 * What a moved selection snaps to: every other body that shows, the reference points and guide lines
 * while the notes show, and the middle of the workplane, so a part can be put in its centre along X, Y or both (Discussion #1266).
 * On the plain plate that is the middle of every build plate, not only the first (Antigravity, round 27).
 */
export function moveSnapTargets(
  shapes: WorkplaneShape[],
  moved: Set<string>,
  points: Array<{ x: number; z: number }>,
  workplane: PlacementWorkplane,
  workspace: PlateWorkspace,
  lines: readonly GuideLineSegment[] = [],
): SnapBox[] {
  return [
    ...shapes.filter((entry) => !moved.has(entry.id) && !entry.hidden && !entry.previewOnly).map(worldSnapBox),
    // A reference point is a box with no size: its edges and centre are one line.
    ...[...points, ...workplaneSnapCenters(workspace, workplane)].map((point) => ({ minX: point.x, maxX: point.x, minZ: point.z, maxZ: point.z })),
    ...guideLineSnapBoxes(lines),
  ];
}

export function unionSnapBox(boxes: SnapBox[]): SnapBox | null {
  if (boxes.length === 0) return null;
  return boxes.reduce((all, box) => ({
    minX: Math.min(all.minX, box.minX),
    maxX: Math.max(all.maxX, box.maxX),
    minZ: Math.min(all.minZ, box.minZ),
    maxZ: Math.max(all.maxZ, box.maxZ),
  }));
}

/**
 * What a side or corner handle snaps to on the flat workplane (Discussion #1647): for each dragged side the edges and
 * middles of other bodies, as a drag has them, and the walls that side runs into as the body grows, found with rays
 * from it - so the inside of a box, a hollowed body or an imported case counts too, not only its outline. Only for a
 * selection standing upright with its sides along X and Y; otherwise undefined. A corner on a single body that cannot
 * keep both sizes (cornerKeepsBothSides) gets none.
 */
function resizeSnapForHandle(
  state: ThreeState,
  frame: SelectionFrame,
  signs: ResizeSigns,
  shapes: WorkplaneShape[],
  moved: Set<string>,
  points: Array<{ x: number; z: number }>,
  workplane: PlacementWorkplane,
  workspace: PlateWorkspace,
  lines: readonly GuideLineSegment[] = [],
): TransformDragState["resizeSnap"] {
  if (!isWorldHorizontalWorkplane(workplane) || (!signs.x && !signs.z)) return undefined;
  if (Math.abs(frame.yAxis.y) < 1 - 1e-6) return undefined;
  const single = signs.x && signs.z && moved.size === 1 ? shapes.find((entry) => moved.has(entry.id)) : undefined;
  if (single && !cornerKeepsBothSides(single)) return undefined;
  const boxes = moveSnapTargets(shapes, moved, points, workplane, workspace, lines);
  const skip = wallRaySkip(shapes, moved);
  const sides = (["x", "z"] as const).filter((frameAxis) => signs[frameAxis]).map((frameAxis) => resizeSnapForSide(state, frame, signs, frameAxis, boxes, skip));
  if (!sides.every((side) => side !== undefined)) return undefined;
  // The guide lies under the body, so it shows on the floor of a case too, not hidden in it on the workplane.
  return { sides, guideY: framePoint(frame, 0, frame.min.y, 0).y };
}

/** One dragged side of a resize: its targets, found as `resizeSnapForHandle` describes. */
function resizeSnapForSide(
  state: ThreeState,
  frame: SelectionFrame,
  signs: ResizeSigns,
  frameAxis: "x" | "z",
  boxes: SnapBox[],
  skip: ReadonlySet<string>,
): ResizeSnapSide | undefined {
  const axisVector = frameAxis === "x" ? frame.xAxis : frame.zAxis;
  const worldAxis = Math.abs(axisVector.x) > 1 - 1e-6 ? "x" : Math.abs(axisVector.z) > 1 - 1e-6 ? "z" : null;
  if (!worldAxis) return undefined;
  const sign = frameAxis === "x" ? signs.x : signs.z;
  const worldDirection: 1 | -1 = Math.sign(axisVector[worldAxis]) * sign > 0 ? 1 : -1;
  const otherAxis = worldAxis === "x" ? "z" : "x";
  const size = frameAxis === "x" ? frame.width : frame.depth;
  const crossSize = frameAxis === "x" ? frame.depth : frame.width;
  const crossVector = frameAxis === "x" ? frame.zAxis : frame.xAxis;
  const movingFrom = frame.center[otherAxis] - crossSize / 2;
  const movingTo = frame.center[otherAxis] + crossSize / 2;
  const targets: EdgeSnapTarget[] = boxEdgeTargets(boxes, worldAxis);
  // Rays from the dragged side, a little inside it so a wall it already touches is met, spread over its face.
  const direction = new THREE.Vector3();
  direction[worldAxis] = worldDirection;
  const side = framePoint(frame, frameAxis === "x" ? (sign * size) / 2 : 0, 0, frameAxis === "z" ? (sign * size) / 2 : 0);
  const height = frame.max.y - frame.min.y;
  const middleY = (frame.max.y + frame.min.y) / 2;
  const hits: THREE.Vector3[] = [];
  state.raycaster.layers.set(RENDER_LAYER_SHAPES);
  for (const across of WALL_RAYS_ACROSS) {
    for (const up of WALL_RAYS_UP) {
      const origin = side.clone()
        .addScaledVector(crossVector, across * crossSize)
        .addScaledVector(frame.yAxis, middleY + up * height)
        .addScaledVector(direction, -0.01);
      state.raycaster.set(origin, direction);
      const hit = firstShapeHit(state, { needsFace: true, skip });
      if (hit) hits.push(hit.point);
    }
  }
  targets.push(...wallLines(hits, worldAxis));
  return { frameAxis, worldAxis, worldDirection, targets, movingFrom, movingTo };
}

/** Converts OBJECT_SNAP_PIXELS into millimetres at `at`, so the pull feels the same at every zoom. */
function objectSnapThreshold(state: ThreeState, at: THREE.Vector3) {
  const rect = state.renderer.domElement.getBoundingClientRect();
  const origin = at.clone().project(state.camera);
  const pixels = (axis: THREE.Vector3) => {
    const moved = at.clone().add(axis).project(state.camera);
    return Math.hypot((moved.x - origin.x) * rect.width / 2, (moved.y - origin.y) * rect.height / 2);
  };
  const pixelsPerMm = Math.max(pixels(WORLD_X_AXIS), pixels(WORLD_Z_AXIS), 1e-6);
  return clamp(OBJECT_SNAP_PIXELS / pixelsPerMm, 0.05, 10);
}

const OBJECT_SNAP_GUIDE_OVERHANG = 6;

/** A body's height range and footprint in the world, by the box round it, as the height handle resizes it. */
function worldHeightBox(shape: WorkplaneShape): HeightSnapBox {
  const { min, max } = projectShapeExtent(shape, WORLD_X_AXIS, WORLD_Y_AXIS, WORLD_Z_AXIS, new THREE.Vector3());
  return { minY: min.y, maxY: max.y, minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z };
}

/** The same by the body itself, for the lift arrow, whose height is the body's own (liftGeometryForFrame). */
export function measuredHeightBox(shape: WorkplaneShape): HeightSnapBox {
  const { min, max } = measuredShapesExtent([shape], WORLD_X_AXIS, WORLD_Y_AXIS, WORLD_Z_AXIS, new THREE.Vector3());
  return { minY: min.y, maxY: max.y, minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z };
}

/**
 * The heights the lift arrow snaps to (forum, Kanal-Nautiker): the bottom, middle and top of the other visible bodies
 * against those of the lifted selection, as the arrows on the plate snap to edges and middles. Null with no body to snap to.
 * The others count where they really end. The moved ones too, but for a single body at the height handle, which resizes the
 * box round it (`boxOf` left out).
 */
export function liftHeightSnapFor(
  shapes: WorkplaneShape[],
  ids: readonly string[],
  movingShapes?: readonly WorkplaneShape[],
  boxOf?: (shape: WorkplaneShape) => HeightSnapBox,
): { moving: HeightSnapBox; targets: HeightSnapBox[] } | null {
  const moved = new Set(ids);
  const lifted = movingShapes ?? shapes.filter((entry) => moved.has(entry.id));
  const boxes = lifted.map(boxOf ?? (lifted.length === 1 ? worldHeightBox : measuredHeightBox));
  const targets = shapes.filter((entry) => !moved.has(entry.id) && !entry.hidden && !entry.previewOnly).map(measuredHeightBox);
  if (boxes.length === 0 || targets.length === 0) return null;
  const moving = boxes.reduce((all, box) => ({
    minY: Math.min(all.minY, box.minY), maxY: Math.max(all.maxY, box.maxY),
    minX: Math.min(all.minX, box.minX), maxX: Math.max(all.maxX, box.maxX),
    minZ: Math.min(all.minZ, box.minZ), maxZ: Math.max(all.maxZ, box.maxZ),
  }));
  return { moving, targets };
}

/**
 * Draws (or clears, with an empty list) the horizontal alignments of a lift: an outline at each height where the lifted
 * body lines up with another, and with the highlight on a see-through pane over it, stronger where a top or bottom meets one.
 */
function syncHeightSnapGuides(state: ThreeState, guides: HeightSnapGuide[], highlight: boolean) {
  const name = "HeightSnapGuides";
  let group = state.scene.getObjectByName(name) as THREE.Group | undefined;
  if (guides.length === 0) {
    if (group?.visible) {
      group.visible = false;
      state.needsRender = true;
    }
    return;
  }
  const signature = `${highlight ? "h" : "l"}|${guides.map((guide) => `${guide.value.toFixed(4)}:${guide.face ? 1 : 0}:${guide.minX.toFixed(2)}:${guide.maxX.toFixed(2)}:${guide.minZ.toFixed(2)}:${guide.maxZ.toFixed(2)}`).join(",")}`;
  if (group?.visible && group.userData.signature === signature) return;
  if (!group) {
    group = new THREE.Group();
    group.name = name;
    group.renderOrder = 999;
    state.scene.add(group);
  }
  group.userData.signature = signature;
  group.children.forEach((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
  group.clear();
  const outline: number[] = [];
  const panes = { face: [] as number[], middle: [] as number[] };
  guides.forEach((guide) => {
    const x0 = guide.minX - OBJECT_SNAP_GUIDE_OVERHANG;
    const x1 = guide.maxX + OBJECT_SNAP_GUIDE_OVERHANG;
    const z0 = guide.minZ - OBJECT_SNAP_GUIDE_OVERHANG;
    const z1 = guide.maxZ + OBJECT_SNAP_GUIDE_OVERHANG;
    const y = guide.value;
    outline.push(x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0);
    const into = guide.face ? panes.face : panes.middle;
    into.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1);
  });
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(outline, 3));
  const lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ color: "#e0347c", depthTest: false, transparent: true, opacity: 0.95 }));
  lines.renderOrder = 1000;
  lines.frustumCulled = false;
  group.add(lines);
  if (highlight) {
    ([[panes.face, 0.3], [panes.middle, 0.12]] as const).forEach(([positions, opacity]) => {
      if (positions.length === 0) return;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: "#e0347c", transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, depthTest: false }));
      mesh.renderOrder = 998;
      mesh.frustumCulled = false;
      group!.add(mesh);
    });
  }
  group.visible = true;
  state.needsRender = true;
}

/** The settings as the plate is drawn: what the detail level puts away is left out, and the settings stay as they are. */
function workspaceAtDetail(workspace: WorkspaceSettings, detail: DetailFlags<EditorDetail>): WorkspaceSettings {
  return {
    ...workspace,
    showGrid: workspace.showGrid && detail.grid,
    showAxes: workspace.showAxes && detail.axes,
    showPlateLabels: workspace.showPlateLabels !== false && detail.plateLabels,
  };
}

/**
 * Draws (or clears, with an empty list) the guide lines of a snap on the plane at height `y`. With `frame` (a drag
 * along a shape's own axes) the guides' X and Z are the frame's and `y` is the height along its up.
 */
function syncObjectSnapGuides(state: ThreeState, guides: ObjectSnapGuide[], y: number, frame?: PlacementWorkplane, highlight = false) {
  let lines = state.scene.getObjectByName("ObjectSnapGuides") as THREE.LineSegments | undefined;
  if (guides.length === 0) {
    if (lines?.visible) {
      lines.visible = false;
      state.needsRender = true;
    }
    syncObjectSnapPanes(state, [], y, frame);
    syncHeightSnapGuides(state, [], false);
    return;
  }
  syncObjectSnapPanes(state, highlight ? guides : [], y, frame);
  if (!lines) {
    lines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: "#e0347c", depthTest: false, transparent: true, opacity: 0.95 }),
    );
    lines.name = "ObjectSnapGuides";
    lines.renderOrder = 1000;
    lines.frustumCulled = false;
    state.scene.add(lines);
  }
  const positions: number[] = [];
  guides.forEach((guide) => {
    const from = guide.from - OBJECT_SNAP_GUIDE_OVERHANG;
    const to = guide.to + OBJECT_SNAP_GUIDE_OVERHANG;
    const ends = guide.axis === "x"
      ? [[guide.value, from], [guide.value, to]]
      : [[from, guide.value], [to, guide.value]];
    ends.forEach(([x, z]) => {
      if (!frame) {
        positions.push(x, y, z);
        return;
      }
      const point = framePointInWorld(frame, x, y, z);
      positions.push(point.x, point.y, point.z);
    });
  });
  lines.geometry.dispose();
  lines.geometry = new THREE.BufferGeometry();
  lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  lines.visible = true;
  state.needsRender = true;
}

/** Draws (or clears) the dashed construction guide lines (#128) in the reference point colour. */
function syncGuideLinesOverlay(state: ThreeState, notes: readonly WorkplaneNote[], visible: boolean) {
  let lines = state.scene.getObjectByName("GuideLinesOverlay") as THREE.LineSegments | undefined;
  const segments = visibleGuideLines(notes, visible);
  if (segments.length === 0) {
    if (lines?.visible) {
      lines.visible = false;
      state.needsRender = true;
    }
    return;
  }
  const key = segments.map((seg) => `${seg.x},${seg.y},${seg.z},${seg.x2},${seg.y2},${seg.z2}`).join("|");
  if (!lines) {
    lines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({ color: "#ff9a2e", dashSize: 4, gapSize: 3, depthTest: false, transparent: true, opacity: 0.95 }),
    );
    lines.name = "GuideLinesOverlay";
    lines.renderOrder = 998;
    lines.frustumCulled = false;
    setObjectRenderLayer(lines, RENDER_LAYER_HELPERS);
    state.scene.add(lines);
  }
  if (lines.userData.guideLinesKey !== key) {
    const positions: number[] = [];
    segments.forEach((seg) => {
      positions.push(seg.x, seg.y, seg.z, seg.x2, seg.y2, seg.z2);
    });
    lines.geometry.dispose();
    lines.geometry = new THREE.BufferGeometry();
    lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    lines.computeLineDistances();
    lines.userData.guideLinesKey = key;
    lines.visible = true;
    state.needsRender = true;
  } else if (!lines.visible) {
    lines.visible = true;
    state.needsRender = true;
  }
}

function disposeGuideLinesOverlay(state: ThreeState) {
  const lines = state.scene.getObjectByName("GuideLinesOverlay");
  if (!lines) return;
  state.scene.remove(lines);
  disposeObject(lines);
}

/**
 * The panes of the snap highlight (forum, 3D-Novize): on each aligned line a thin see-through pane stands up to the
 * top of the tallest shape, stronger where a whole face lines up (the side of a body with a side or wall), softer
 * for a middle. An empty list takes them away. They are rebuilt only when the alignment changes.
 */
function syncObjectSnapPanes(state: ThreeState, guides: ObjectSnapGuide[], y: number, frame?: PlacementWorkplane) {
  const name = "ObjectSnapPanes";
  let group = state.scene.getObjectByName(name) as THREE.Group | undefined;
  if (guides.length === 0) {
    if (group?.visible) {
      group.visible = false;
      state.needsRender = true;
    }
    return;
  }
  const signature = `${y.toFixed(3)}|${frame ? "f" : "w"}|${guides.map((guide) => `${guide.axis}${guide.value.toFixed(4)}:${guide.from.toFixed(2)}:${guide.to.toFixed(2)}:${guide.face ? 1 : 0}`).join(",")}`;
  if (group?.visible && group.userData.signature === signature) return;
  if (!group) {
    group = new THREE.Group();
    group.name = name;
    group.renderOrder = 999;
    state.scene.add(group);
  }
  group.userData.signature = signature;
  group.children.forEach((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  });
  group.clear();
  let top = y + 10;
  state.scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || child.userData.cutPreview || typeof child.userData.shapeId !== "string") return;
    const box = new THREE.Box3().setFromObject(child);
    if (!Number.isFinite(box.max.y)) return;
    if (!frame) {
      top = Math.max(top, box.max.y);
      return;
    }
    // Along a shape's own axes `y` is the height along the frame's up: measure the box's corners there, not in the world.
    for (const x of [box.min.x, box.max.x]) {
      for (const worldY of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) top = Math.max(top, frameCoordinates(frame, { x, y: worldY, z }).y);
      }
    }
  });
  const height = Math.max(top - y, 5);
  const build = (face: boolean) => {
    const positions: number[] = [];
    guides.filter((guide) => Boolean(guide.face) === face).forEach((guide) => {
      // The pane reaches past the face it marks, by a good part of its length, so it also shows beside and behind the bodies.
      const overhang = Math.max(OBJECT_SNAP_GUIDE_OVERHANG, (guide.to - guide.from) * 0.5);
      const from = guide.from - overhang;
      const to = guide.to + overhang;
      const corner = (along: number, up: number) => {
        const x = guide.axis === "x" ? guide.value : along;
        const z = guide.axis === "x" ? along : guide.value;
        if (!frame) return [x, y + up, z];
        const point = framePointInWorld(frame, x, y + up, z);
        return [point.x, point.y, point.z];
      };
      const a = corner(from, 0);
      const b = corner(to, 0);
      const c = corner(to, height);
      const d = corner(from, height);
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    });
    if (positions.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: "#e0347c", transparent: true, opacity: face ? 0.3 : 0.12, side: THREE.DoubleSide, depthWrite: false, depthTest: false }));
    mesh.renderOrder = 998;
    mesh.frustumCulled = false;
    group!.add(mesh);
  };
  build(true);
  build(false);
  group.visible = true;
  state.needsRender = true;
}

/** Bounding-Box einer Form auf drei vorgegebene Achsen projiziert, relativ zu `origin` - Kern sowohl fuer die Zieh-Griff-Rahmen als auch fuer die Abstands-zum-Ursprung-Anzeige. */
/** Die acht Ecken der Box einer Form in Weltkoordinaten, mit ihrer Drehung - Ankerpunkte fuer das Winkellineal (#105). */
const PLACEMENT_VERTEX_SNAP_PX = 10;
const PLACEMENT_EDGE_SNAP_PX = 8;

/**
 * A corner or an edge of the clicked face near the pointer (#189): a workplane laid on a
 * face starts there instead of on the snap grid, and on an edge it also lines up with it.
 * The edges come from the mesh itself (25° crease), so they are there even with the edge
 * lines switched off; only those lying in the face's plane count.
 */
function placementFeatureSnap(
  state: ThreeState,
  surface: THREE.Mesh<THREE.BufferGeometry>,
  facePoint: THREE.Vector3,
  normal: THREE.Vector3,
  pointerX: number,
  pointerY: number,
): { kind: "vertex"; point: THREE.Vector3 } | { kind: "edge"; point: THREE.Vector3; start: THREE.Vector3; end: THREE.Vector3; direction: THREE.Vector3 } | null {
  // The same 25° crease edges the point pick reads, worked out once per geometry; none on a big imported mesh.
  const positions = creaseEdgePositions(surface.geometry);
  if (!positions) return null;
  const size = new THREE.Box3().setFromObject(surface).getSize(new THREE.Vector3()).length();
  const planeTolerance = Math.max(0.01, size * 1e-4);
  let vertex: { point: THREE.Vector3; distance: number } | null = null;
  let edge: { point: THREE.Vector3; start: THREE.Vector3; end: THREE.Vector3; direction: THREE.Vector3; distance: number } | null = null;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let index = 0; index + 5 < positions.length; index += 6) {
    a.set(positions[index], positions[index + 1], positions[index + 2]).applyMatrix4(surface.matrixWorld);
    b.set(positions[index + 3], positions[index + 4], positions[index + 5]).applyMatrix4(surface.matrixWorld);
    // (a - facePoint) . normal, worked out in place: the same sums as clone().sub().dot(), without two new vectors per edge.
    if (Math.abs((a.x - facePoint.x) * normal.x + (a.y - facePoint.y) * normal.y + (a.z - facePoint.z) * normal.z) > planeTolerance) continue;
    if (Math.abs((b.x - facePoint.x) * normal.x + (b.y - facePoint.y) * normal.y + (b.z - facePoint.z) * normal.z) > planeTolerance) continue;
    const aScreen = projectToScreen(a, state);
    const bScreen = projectToScreen(b, state);
    const aDistance = Math.hypot(aScreen.x - pointerX, aScreen.y - pointerY);
    if (aDistance <= PLACEMENT_VERTEX_SNAP_PX && (!vertex || aDistance < (vertex as { distance: number }).distance)) vertex = { point: a.clone(), distance: aDistance };
    const bDistance = Math.hypot(bScreen.x - pointerX, bScreen.y - pointerY);
    if (bDistance <= PLACEMENT_VERTEX_SNAP_PX && (!vertex || bDistance < (vertex as { distance: number }).distance)) vertex = { point: b.clone(), distance: bDistance };
    const dx = bScreen.x - aScreen.x;
    const dy = bScreen.y - aScreen.y;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq < 1) continue;
    const amount = clamp(((pointerX - aScreen.x) * dx + (pointerY - aScreen.y) * dy) / lengthSq, 0, 1);
    const distance = Math.hypot(pointerX - (aScreen.x + dx * amount), pointerY - (aScreen.y + dy * amount));
    if (distance <= PLACEMENT_EDGE_SNAP_PX && (!edge || distance < edge.distance)) {
      edge = { point: a.clone().lerp(b, amount), start: a.clone(), end: b.clone(), direction: b.clone().sub(a).normalize(), distance };
    }
  }
  const foundVertex = vertex as { point: THREE.Vector3; distance: number } | null;
  if (foundVertex) return { kind: "vertex", point: foundVertex.point };
  const foundEdge = edge as { point: THREE.Vector3; start: THREE.Vector3; end: THREE.Vector3; direction: THREE.Vector3; distance: number } | null;
  return foundEdge ? { kind: "edge", point: foundEdge.point, start: foundEdge.start, end: foundEdge.end, direction: foundEdge.direction } : null;
}

function shapeBoxCornersWorld(shape: WorkplaneShape): THREE.Vector3[] {
  const center = shapeCenter(shape);
  const extents = shapeLocalExtents(shape);
  const shapeQuaternion = quaternionForShape(shape);
  const corners: THREE.Vector3[] = [];
  [-1, 1].forEach((xSign) => {
    [-1, 1].forEach((ySign) => {
      [-1, 1].forEach((zSign) => {
        corners.push(new THREE.Vector3(xSign * extents.x, ySign * extents.y, zSign * extents.z).applyQuaternion(shapeQuaternion).add(center));
      });
    });
  });
  return corners;
}

/**
 * Abstand einer einzelnen Form zum Ursprung der Werkflaeche, immer entlang
 * deren eigener Achsen - anders als `selectionFrameForShapes` weicht das nie
 * auf die Drehung der Form selbst aus, weil der Abstand zum Nullpunkt am
 * Raster gemessen wird, nicht an der Neigung des Objekts.
 */
export function originFrameForShapes(shapes: WorkplaneShape[], workplane: PlacementWorkplane, accuracy: MeasurementAccuracy): OriginDimensionFrame {
  const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  const xAxis = new THREE.Vector3(workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z).normalize();
  const yAxis = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z).normalize();
  const zAxis = new THREE.Vector3(workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z).normalize();
  // Several shapes measure as one: the box around all of them.
  const { min, max } = measuredShapesExtent(shapes, xAxis, yAxis, zAxis, origin);
  const eps = 0.5 * 10 ** -accuracy;
  const distanceX = computeOriginAxisDistance((min.x + max.x) / 2, (max.x - min.x) / 2, eps);
  const distanceZ = computeOriginAxisDistance((min.z + max.z) / 2, (max.z - min.z) / 2, eps);
  // The height over the plate or workplane, below it negative (Discussion #2623), to the near side as X and Y and the
  // lift box measure: over it the bottom, wholly below it the top. A body reaching through it, or hanging from it with
  // its top on it, shows how deep its bottom goes (the lift box says 0 there), and one standing on it, nearly every one,
  // shows none. It is shown even where the lift box shows the same: whether that box is on screen depends on the
  // detail level and every picking mode, and hidden by mistake there was no height at all (Antigravity round 2). It rises where the X and Y distances meet; across an axis, from its middle.
  const through = min.y < -eps && max.y >= -eps;
  const near = min.y >= -eps ? min.y : through ? min.y : max.y;
  const distanceHeight = Math.abs(near) >= eps ? near : null;
  const heightFoot = distanceHeight !== null
    ? origin.clone().addScaledVector(xAxis, distanceX ?? (min.x + max.x) / 2).addScaledVector(zAxis, distanceZ ?? (min.z + max.z) / 2)
    : null;
  return {
    origin,
    distanceX,
    distanceZ,
    xEndpoint: distanceX !== null ? origin.clone().addScaledVector(xAxis, distanceX) : null,
    zEndpoint: distanceZ !== null ? origin.clone().addScaledVector(zAxis, distanceZ) : null,
    distanceHeight,
    heightFoot,
    heightEnd: heightFoot && distanceHeight !== null ? heightFoot.clone().addScaledVector(yAxis, distanceHeight) : null,
  };
}

function moveDimensionAnchorForCamera(state: ThreeState, frame: SelectionFrame) {
  const planeY = WORKPLANE_LINE_ELEVATION + 0.04;
  const footprint = [
    framePoint(frame, frame.min.x, frame.min.y, frame.max.z),
    framePoint(frame, frame.max.x, frame.min.y, frame.max.z),
    framePoint(frame, frame.max.x, frame.min.y, frame.min.z),
    framePoint(frame, frame.min.x, frame.min.y, frame.min.z),
  ].map((corner) => {
    const groundCorner = new THREE.Vector3(corner.x, planeY, corner.z);
    return { world: groundCorner, screen: projectToScreen(groundCorner, state) };
  });

  const leftVisibleCorner = footprint.reduce((leftmost, candidate) => {
    const horizontalDifference = candidate.screen.x - leftmost.screen.x;
    if (horizontalDifference < -0.75) {
      return candidate;
    }
    if (Math.abs(horizontalDifference) <= 0.75 && candidate.screen.y > leftmost.screen.y) {
      return candidate;
    }
    return leftmost;
  });
  return leftVisibleCorner.world;
}

/**
 * The way the lift arrow moves a selection is measured up the corner the X and Y moves start from,
 * from the height of its bottom (#979).
 */
function liftMoveDimensionSession(
  state: ThreeState,
  transform: Pick<TransformDragState, "selectionFrame" | "items" | "companions">,
  axis: THREE.Vector3,
): MoveDimensionSession {
  const frame = transform.selectionFrame;
  const corner = moveDimensionAnchorForCamera(state, frame);
  const bottom = framePoint(frame, 0, frame.min.y, 0);
  const start = corner.clone().addScaledVector(axis, bottom.clone().sub(corner).dot(axis));
  return {
    active: true,
    originX: start.x,
    originZ: start.z,
    planeY: start.y,
    deltaX: 0,
    deltaZ: 0,
    items: [],
    lift: {
      start: { x: start.x, y: start.y, z: start.z },
      axis: { x: axis.x, y: axis.y, z: axis.z },
      delta: 0,
      side: { x: frame.center.x, y: start.y, z: frame.center.z },
      items: movingItems(transform).map((item) => ({
        id: item.id,
        centerX: item.startCenter.x,
        centerY: item.startCenter.y,
        centerZ: item.startCenter.z,
        height: item.startShape.height,
      })),
    },
  };
}

function localResizePlaneForFrame(frame: SelectionFrame, localY = frame.min.y) {
  return new THREE.Plane().setFromNormalAndCoplanarPoint(
    frame.yAxis.clone().normalize(),
    framePoint(frame, 0, localY, 0),
  );
}

/** A view within about 10 degrees of level with the footprint. */
const LEVEL_VIEW_SINE = Math.sin((10 * Math.PI) / 180);

/**
 * Where a resize handle is dragged (#2301). Usually on the footprint's plane; a camera that looks along that plane, as in
 * a straight front or side view, hits it far off or not at all, so the drag then runs on an upright plane facing the
 * camera, and `foot` is the footprint's plane its points are laid back onto.
 */
function resizeDragPlaneForFrame(state: ThreeState | null | undefined, frame: SelectionFrame, localY: number): { plane: THREE.Plane; foot?: THREE.Plane } {
  const foot = localResizePlaneForFrame(frame, localY);
  if (!state) return { plane: foot };
  const sight = state.camera instanceof THREE.OrthographicCamera
    ? state.camera.getWorldDirection(new THREE.Vector3())
    : frame.center.clone().sub(state.camera.position).normalize();
  if (Math.abs(sight.dot(foot.normal)) >= LEVEL_VIEW_SINE) return { plane: foot };
  return { plane: axisDragPlaneForCamera(state, foot.normal, framePoint(frame, 0, localY, 0)), foot };
}

function boxCorners(box: THREE.Box3) {
  return [box.min.x, box.max.x].flatMap((x) => [box.min.y, box.max.y].flatMap((y) => [box.min.z, box.max.z].map((z) => new THREE.Vector3(x, y, z))));
}

function shapeScreenBounds(state: ThreeState, shape: WorkplaneShape) {
  const frame = selectionFrameForShapes([shape], [shape.id]);
  if (!frame) {
    return null;
  }
  const projected = new THREE.Vector3();
  // The cached view size, as projectToScreen reads it: a marquee asks for every body on every pointer move.
  const rect = viewScreenSize(state);
  state.camera.updateMatrixWorld();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let inFrontCount = 0;
  // A flare reaches outside the body's frame: a marquee then goes by the box of the body as drawn.
  const drawn = shapeFlare(shape) ? state.shapeRecords.get(shape.id)?.object : undefined;
  const corners = drawn ? boxCorners(new THREE.Box3().setFromObject(drawn)) : selectionFrameCorners(frame);
  for (const corner of corners) {
    projected.copy(corner).project(state.camera);
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) {
      continue;
    }
    inFrontCount += 1;
    const x = ((projected.x + 1) / 2) * rect.width;
    const y = ((1 - projected.y) / 2) * rect.height;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (inFrontCount === 0) return null;
  return { minX, maxX, minY, maxY, allInFront: inFrontCount === corners.length };
}

function boundsIntersectRect(bounds: NonNullable<ReturnType<typeof shapeScreenBounds>>, rect: { left: number; top: number; right: number; bottom: number }) {
  return bounds.maxX >= rect.left && bounds.minX <= rect.right && bounds.maxY >= rect.top && bounds.minY <= rect.bottom;
}

/**
 * Whether any triangle of the body, as drawn, touches the rectangle (canvas
 * pixels). Null when the body has no surface to test - a measuring tool made
 * of lines - so the caller can fall back on its frame.
 */
export function shapeGeometryTouchesScreenRect(state: ThreeState, shapeId: string, rect: ScreenRect): boolean | null {
  const object = state.shapeRecords.get(shapeId)?.object ?? findShapeObject(state, shapeId);
  if (!object || !object.visible) return null;
  const canvas = viewScreenSize(state);
  state.camera.updateMatrixWorld();
  const viewProjection = new THREE.Matrix4().multiplyMatrices(state.camera.projectionMatrix, state.camera.matrixWorldInverse);
  const matrix = new THREE.Matrix4();
  const clipPlanes = activeClippingPlanes(state);
  const perspective = state.camera instanceof THREE.PerspectiveCamera;
  const camInv = perspective ? state.camera.matrixWorldInverse.elements : null;
  let tested = false;
  let touches = false;
  object.updateWorldMatrix(true, true);
  object.traverseVisible((child) => {
    if (touches || !(child instanceof THREE.Mesh) || child.userData.cutPreview || typeof child.userData.shapeId !== "string") return;
    const geometry = child.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute("position");
    if (!position || position.count < 3) return;
    tested = true;
    const mw = child.matrixWorld.elements;
    const e = matrix.multiplyMatrices(viewProjection, child.matrixWorld).elements;
    // Every vertex once: screen x and y, whether it is behind the camera, and world coordinates when clipped.
    const screen = new Float32Array(position.count * 2);
    const behind = new Uint8Array(position.count);
    const worldPos = clipPlanes.length > 0 ? new Float32Array(position.count * 3) : null;
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const y = position.getY(index);
      const z = position.getZ(index);
      const wx = mw[0] * x + mw[4] * y + mw[8] * z + mw[12];
      const wy = mw[1] * x + mw[5] * y + mw[9] * z + mw[13];
      const wz = mw[2] * x + mw[6] * y + mw[10] * z + mw[14];
      if (worldPos) {
        worldPos[index * 3] = wx;
        worldPos[index * 3 + 1] = wy;
        worldPos[index * 3 + 2] = wz;
      }
      if (camInv) {
        const viewZ = -(camInv[2] * wx + camInv[6] * wy + camInv[10] * wz + camInv[14]);
        if (!(viewZ > 1e-6)) {
          behind[index] = 1;
          continue;
        }
      }
      const w = e[3] * x + e[7] * y + e[11] * z + e[15];
      if (w <= 1e-9) {
        behind[index] = 1;
        continue;
      }
      screen[index * 2] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w + 1) / 2 * canvas.width;
      screen[index * 2 + 1] = (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w) / 2 * canvas.height;
    }
    const projectWorld = (wx: number, wy: number, wz: number): [number, number] | null => {
      if (camInv && -(camInv[2] * wx + camInv[6] * wy + camInv[10] * wz + camInv[14]) <= 1e-6) return null;
      const vp = viewProjection.elements;
      const w = vp[3] * wx + vp[7] * wy + vp[11] * wz + vp[15];
      if (w <= 1e-9) return null;
      return [
        ((vp[0] * wx + vp[4] * wy + vp[8] * wz + vp[12]) / w + 1) / 2 * canvas.width,
        (1 - (vp[1] * wx + vp[5] * wy + vp[9] * wz + vp[13]) / w) / 2 * canvas.height,
      ];
    };
    const index = geometry.index;
    const total = index ? index.count : position.count;
    const start = Math.max(0, Math.floor(geometry.drawRange.start || 0));
    const end = Math.min(total, Number.isFinite(geometry.drawRange.count) ? start + Math.floor(geometry.drawRange.count) : total);
    for (let corner = start; corner + 2 < end; corner += 3) {
      const a = index ? index.getX(corner) : corner;
      const b = index ? index.getX(corner + 1) : corner + 1;
      const c = index ? index.getX(corner + 2) : corner + 2;
      if (worldPos) {
        let culled = false;
        let straddles = false;
        for (let p = 0; p < clipPlanes.length; p += 1) {
          const plane = clipPlanes[p];
          const nx = plane.normal.x;
          const ny = plane.normal.y;
          const nz = plane.normal.z;
          const pc = plane.constant + 0.001;
          const da = nx * worldPos[a * 3] + ny * worldPos[a * 3 + 1] + nz * worldPos[a * 3 + 2] + pc;
          const db = nx * worldPos[b * 3] + ny * worldPos[b * 3 + 1] + nz * worldPos[b * 3 + 2] + pc;
          const dc = nx * worldPos[c * 3] + ny * worldPos[c * 3 + 1] + nz * worldPos[c * 3 + 2] + pc;
          if (da < 0 && db < 0 && dc < 0) {
            culled = true;
            break;
          }
          if (da < 0 || db < 0 || dc < 0) straddles = true;
        }
        if (culled) continue;
        if (straddles) {
          // Clip straddling triangle against all active clipping planes so cut-away air does not select the body.
          let poly: Array<[number, number, number]> = [
            [worldPos[a * 3], worldPos[a * 3 + 1], worldPos[a * 3 + 2]],
            [worldPos[b * 3], worldPos[b * 3 + 1], worldPos[b * 3 + 2]],
            [worldPos[c * 3], worldPos[c * 3 + 1], worldPos[c * 3 + 2]],
          ];
          for (let p = 0; p < clipPlanes.length && poly.length >= 3; p += 1) {
            const plane = clipPlanes[p];
            const nx = plane.normal.x;
            const ny = plane.normal.y;
            const nz = plane.normal.z;
            const pc = plane.constant + 0.001;
            const nextPoly: Array<[number, number, number]> = [];
            for (let i = 0; i < poly.length; i += 1) {
              const curr = poly[i];
              const next = poly[(i + 1) % poly.length];
              const dCurr = nx * curr[0] + ny * curr[1] + nz * curr[2] + pc;
              const dNext = nx * next[0] + ny * next[1] + nz * next[2] + pc;
              if (dCurr >= 0) nextPoly.push(curr);
              if ((dCurr >= 0) !== (dNext >= 0)) {
                const t = dCurr / (dCurr - dNext);
                nextPoly.push([
                  curr[0] + (next[0] - curr[0]) * t,
                  curr[1] + (next[1] - curr[1]) * t,
                  curr[2] + (next[2] - curr[2]) * t,
                ]);
              }
            }
            poly = nextPoly;
          }
          if (poly.length < 3) continue;
          const clippedPts: Array<[number, number]> = [];
          let valid = true;
          for (let i = 0; i < poly.length; i += 1) {
            const proj = projectWorld(poly[i][0], poly[i][1], poly[i][2]);
            if (!proj) { valid = false; break; }
            clippedPts.push(proj);
          }
          if (!valid || clippedPts.length < 3) continue;
          for (let i = 1; i + 1 < clippedPts.length; i += 1) {
            if (triangleTouchesRect(clippedPts[0][0], clippedPts[0][1], clippedPts[i][0], clippedPts[i][1], clippedPts[i + 1][0], clippedPts[i + 1][1], rect)) {
              touches = true;
              return;
            }
          }
          continue;
        }
      }
      if (behind[a] || behind[b] || behind[c]) continue;
      if (triangleTouchesRect(screen[a * 2], screen[a * 2 + 1], screen[b * 2], screen[b * 2 + 1], screen[c * 2], screen[c * 2 + 1], rect)) {
        touches = true;
        return;
      }
    }
  });
  return tested ? touches : null;
}

function rotationAxisVectorForFrame(handleKey: string, frame: SelectionFrame) {
  return turnArrowVector(rotationAxisForHandle(handleKey), frame);
}

function axisDragPlaneForCamera(state: ThreeState, axis: THREE.Vector3, point: THREE.Vector3) {
  const normalizedAxis = axis.clone().normalize();
  let normal = state.camera.getWorldDirection(new THREE.Vector3()).projectOnPlane(normalizedAxis);
  if (normal.lengthSq() < 0.000001) {
    normal = new THREE.Vector3(0, 1, 0).applyQuaternion(state.camera.quaternion).projectOnPlane(normalizedAxis);
  }
  if (normal.lengthSq() < 0.000001) {
    const fallback = Math.abs(normalizedAxis.y) < 0.9
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(1, 0, 0);
    normal = fallback.projectOnPlane(normalizedAxis);
  }
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal.normalize(), point);
}

function signedAngleAroundAxis(start: THREE.Vector3, current: THREE.Vector3, axis: THREE.Vector3) {
  const a = start.clone().normalize();
  const b = current.clone().normalize();
  return Math.atan2(axis.clone().normalize().dot(a.clone().cross(b)), clamp(a.dot(b), -1, 1));
}

/**
 * A width and/or depth typed for a whole selection (#259): the selection's frame becomes that size,
 * as when its handle is dragged, from the corner opposite the one that was pressed.
 */
export function resizeSelectionToSizes(
  frame: SelectionFrame,
  items: TransformDragItem[],
  sizes: { width?: number; depth?: number },
  signs: ResizeSigns,
  maxSize: number,
  uniformScale = 1,
  heightAnchor = selectionHeightAnchor(frame),
  companions: TransformDragItem[] = [],
) {
  const axisSize = (current: number, size: number | undefined) => (
    size === undefined ? { size: current, scale: 1 } : { size, scale: size / Math.max(MIN_SHAPE_SIZE, current) }
  );
  const nextX = axisSize(frame.width, sizes.width);
  const nextZ = axisSize(frame.depth, sizes.depth);
  const activeSigns = { x: sizes.width === undefined ? 0 : signs.x, z: sizes.depth === undefined ? 0 : signs.z };
  const nextCenter = resizeCenterFromAnchor(frame, resizeAnchorPointForFrame(frame, activeSigns), activeSigns, nextX.size, nextZ.size);
  return [
    ...scaleSelectionItems(frame, items, nextX, nextZ, uniformScale, nextCenter, heightAnchor, 0, maxSize),
    ...scaleCompanions(frame, companions, nextX, nextZ, uniformScale, nextCenter, heightAnchor),
  ];
}

/**
 * Die Massband-Werkzeuge: eine schmale Knopfleiste ohne Titelleiste, also
 * mit einem Griff links. Er zieht sie frei ueber die Arbeitsflaeche, ein
 * Doppelklick darauf oder das Ablegen am Knopf bringt sie zurueck.
 */
const TAPE_PANEL: MovablePanelOptions = {
  floatingStyle: { animation: "none" },
  area: (panel) => panel.closest<HTMLElement>(".workplane-stage"),
  // It hangs in the view bar, whose buttons stand in two columns once the view gets lower.
  watchSize: true,
};

function MovableTapePanel({ children }: { children: ReactNode }) {
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.tapePanelPosition", TAPE_PANEL);
  return (
    <div
      id="tape-tool-popover"
      ref={movable.panelRef}
      className={`tape-tool-popover ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={t("camera.tapeActions")}
    >
      <span className="panel-grip" title={t("panel.moveHint")} aria-hidden="true" {...movable.handleProps}>
        <GripVertical size={16} strokeWidth={2.2} />
      </span>
      {children}
    </div>
  );
}

/** The measuring tools as a bar of their own, moved and folded like the view bar (Discussion #2073). */
function MeasureBar({ collapsed, onToggle, children }: { collapsed: boolean; onToggle: () => void; children: ReactNode }) {
  const move = useMovablePanel<HTMLDivElement>("layerling.editor.measureBarPosition", CAMERA_BAR_PANEL);
  return (
    <div
      ref={move.panelRef}
      className={`camera-controls measure-bar ${collapsed ? "collapsed" : ""} ${move.dragging ? "moving" : ""}`}
      style={move.style}
      aria-label={t("measureBar.name")}
      data-help-section="tapeMeasure"
    >
      <CameraBarHandle move={move} collapsed={collapsed} onToggle={onToggle} name={t("measureBar.name")} showLabel={`${t("measureBar.name")}: ${t("camera.showShort")}`} hideLabel={`${t("measureBar.name")}: ${t("camera.hideShort")}`} />
      {collapsed ? null : children}
    </div>
  );
}

/** The protractor's buttons, a strip like the tape measure's, moved on its own grip (#1228). */
function MovableProtractorPanel({ children }: { children: ReactNode }) {
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.protractorPanelPosition", TAPE_PANEL);
  return (
    <div
      id="protractor-tool-popover"
      ref={movable.panelRef}
      className={`tape-tool-popover protractor-tool-popover ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={t("camera.protractor")}
    >
      <span className="panel-grip" title={t("panel.moveHint")} aria-hidden="true" {...movable.handleProps}>
        <GripVertical size={16} strokeWidth={2.2} />
      </span>
      {children}
    </div>
  );
}

/** What the protractor asks for next, said when it opens and when its kind changes. */
function protractorHint(kind: ProtractorKind) {
  return t(kind === "faces" ? "status.protractorFaces" : kind === "axes" ? "status.protractorAxes" : "status.protractorPoints");
}

/** How wide a brush line is in the view, in pixels, where it lies at `point`: its width there in mm, as many pixels as the view shows it. */
/** Whether the bodies `ids` in `list` are the very ones in `taken`: none changed, gone or new. */
function samePaintedShapes(list: readonly WorkplaneShape[], ids: readonly string[], taken: ReadonlySet<WorkplaneShape>) {
  const wanted = new Set(ids);
  const now = list.filter((shape) => wanted.has(shape.id));
  return now.length === taken.size && now.every((shape) => taken.has(shape));
}

function brushWidthInView(state: ThreeState, point: THREE.Vector3Like, paint: { diameter?: number; pressure?: boolean }, pressure: number | null) {
  const diameter = paint.pressure !== false && pressure !== null ? pressureDiameter(paint.diameter ?? 1, pressure) : paint.diameter ?? 1;
  const rect = state.renderer.domElement.getBoundingClientRect();
  const camera = state.camera;
  camera.updateMatrixWorld();
  const at = new THREE.Vector3(point.x, point.y, point.z);
  const aside = at.clone().add(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize().multiplyScalar(diameter));
  const [a, b] = [at.project(camera), aside.project(camera)];
  return Math.max(1, Math.hypot(((b.x - a.x) * rect.width) / 2, ((b.y - a.y) * rect.height) / 2));
}

/** One picked face of "Align faces", as the key its lit triangles are kept under. */
function mateFacePickKey(pick: LayFlatPick) {
  return `${pick.shapeId}:${pick.point.x},${pick.point.y},${pick.point.z}:${pick.normal.x},${pick.normal.y},${pick.normal.z}`;
}

/** Where the camera stands for a cut that moves with it: the flat view zooms in place, so its zoom counts as the way. */
function sectionCameraPosition(state: { camera: THREE.Camera; controls: { target: THREE.Vector3 } }): THREE.Vector3 {
  const camera = state.camera;
  if (!(camera instanceof THREE.OrthographicCamera)) return camera.position;
  const distance = (camera.top - camera.bottom) / 2 / Math.max(camera.zoom, 1e-6) / Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
  return state.controls.target.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()), -distance);
}

export function finishPaintDragPointer(args: {
  event: { pointerId: number; pointerType: string; currentTarget: { hasPointerCapture(id: number): boolean; releasePointerCapture(id: number): void } };
  cancelled: boolean;
  paintBrushRef: { current: { mode?: PaintToolMode | "pick"; pointerId: number; samples: PaintBrushSample[]; marks: Array<{ x: number; y: number; width: number }>; press?: LayFlatPick; fill?: PaintFillDrag } | null };
  paintLassoRef: { current: { pointerId: number; points: Array<[number, number]>; region?: LayFlatPick } | null };
  touchPointersRef: { current: Map<number, { x: number; y: number }> };
  cameraTouchRef: { current: boolean };
  setPaintBrushMarks: (marks: null) => void;
  setPaintLassoPoints: (points: null) => void;
  enableControls: () => void;
  commitBrush: (brush: { samples: PaintBrushSample[]; marks: Array<{ x: number; y: number; width: number }>; press?: LayFlatPick; fill?: PaintFillDrag }) => void;
  commitLasso: (lasso: { points: Array<[number, number]>; region?: LayFlatPick }) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}): boolean {
  const { event, cancelled, paintBrushRef, paintLassoRef, touchPointersRef, cameraTouchRef, setPaintBrushMarks, setPaintLassoPoints, enableControls, commitBrush, commitLasso, onInteractionActiveChange } = args;
  const brush = paintBrushRef.current;
  if (brush && brush.pointerId === event.pointerId) {
    paintBrushRef.current = null;
    setPaintBrushMarks(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    enableControls();
    // A cancelled press (the browser took the pen for a gesture) paints nothing; a circle that was not dragged is one patch.
    if (!cancelled) commitBrush(brush);
    if (event.pointerType === "touch") {
      touchPointersRef.current.delete(event.pointerId);
      if (touchPointersRef.current.size === 0) cameraTouchRef.current = false;
    }
    onInteractionActiveChange?.(false);
    return true;
  }
  const lasso = paintLassoRef.current;
  if (lasso && lasso.pointerId === event.pointerId) {
    paintLassoRef.current = null;
    setPaintLassoPoints(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    enableControls();
    // Three points that span a few pixels make a shape; a click without a drag paints nothing.
    // Spans by a loop, not by spreading every point into Math.max (that throws past some 125,000 points; round 35).
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of lasso.points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    // A cancelled press paints nothing, as for the brush (Antigravity, round 28).
    if (!cancelled && lasso.points.length >= 3 && maxX - minX + maxY - minY > 6) commitLasso(lasso);
    if (event.pointerType === "touch") {
      touchPointersRef.current.delete(event.pointerId);
      if (touchPointersRef.current.size === 0) cameraTouchRef.current = false;
    }
    onInteractionActiveChange?.(false);
    return true;
  }
  return false;
}

export function finishMoldOrSplitDragPointer(args: {
  event: { pointerId: number; clientX: number; clientY: number; currentTarget: { hasPointerCapture(id: number): boolean; releasePointerCapture(id: number): void } };
  cancelled: boolean;
  moldDragRef: { current: { pointerId: number; startDirection: [number, number, number]; moved?: boolean } | null };
  splitDragRef: { current: SplitPlaneDragState | null };
  isPointerHeld: (id: number) => boolean;
  cancelActiveDrag: () => void;
  finishSplitHover: (clientX: number, clientY: number) => void;
  enableControls: () => void;
  onInteractionActiveChange?: (active: boolean) => void;
}): boolean {
  const { event, cancelled, moldDragRef, splitDragRef, isPointerHeld, cancelActiveDrag, finishSplitHover, enableControls, onInteractionActiveChange } = args;
  const moldDrag = moldDragRef.current;
  if (moldDrag) {
    if (!pointerOwnsDrag(moldDrag, event.pointerId, isPointerHeld)) return true;
    if (event.currentTarget.hasPointerCapture(moldDrag.pointerId)) event.currentTarget.releasePointerCapture(moldDrag.pointerId);
    if (cancelled) {
      cancelActiveDrag();
      return true;
    }
    moldDragRef.current = null;
    enableControls();
    onInteractionActiveChange?.(false);
    return true;
  }
  const splitDrag = splitDragRef.current;
  if (splitDrag) {
    if (!pointerOwnsDrag(splitDrag, event.pointerId, isPointerHeld)) return true;
    if (event.currentTarget.hasPointerCapture(splitDrag.pointerId)) event.currentTarget.releasePointerCapture(splitDrag.pointerId);
    if (cancelled) {
      cancelActiveDrag();
      return true;
    }
    splitDragRef.current = null;
    finishSplitHover(event.clientX, event.clientY);
    enableControls();
    onInteractionActiveChange?.(false);
    return true;
  }
  return false;
}

export function WorkplaneViewport({
  shapes,
  selectedIds,
  alignMode,
  multiSelect = false,
  onMultiSelectEnd,
  onTouchMultiSelectChange,
  alignAnchorId,
  alignHandles,
  alignAxes = null,
  alignFrameBounds = null,
  alignReferenceShapes,
  mirrorMode,
  mirrorAnchorId = null,
  mirrorReferenceShapes,
  splitActive = false,
  historyViewActive = false,
  pickOnly = null,
  emptyHintKey = "editor.emptyHint",
  splitPlane = null,
  splitConnectorMarks = null,
  splitStretchLength = null,
  splitStretchFlipped = false,
  splitStretchPreview = null,
  onSplitPositionChange,
  splitSurfacePick = false,
  onSplitSurfacePick,
  splitSpotPick = false,
  onSplitSpotPick,
  placementWorkplane,
  workplaneHidden = false,
  presentationMode = false,
  presentationPlates,
  onToggleWorkplaneHidden,
  workplaneMode,
  faceSketchPick = false,
  onToggleFaceSketchTool,
  viewEscapeRef,
  onSketchFromOutline,
  onSketchFromFace,
  initialSnap,
  initialWorkspace,
  workspaceSettingsKey,
  onAddShape,
  onDropMyShape,
  onDropFiles,
  onMakeFitTest,
  onMakeBrickFitTest,
  onMakePipeTestRings,
  onMakeThreadCounterpart,
  cruiseAsset = null,
  carryIds = null,
  onCarryDrop,
  onCancelCruise,
  onAlignAnchorChange,
  onAlignPreview,
  onAlignPreviewClear,
  onAlignSelection,
  onMirrorAnchorChange,
  onMirrorPreview,
  onMirrorPreviewClear,
  onMirrorSelection,
  onSelectShape,
  onShapeContextMenu,
  highlightIds,
  clearanceMark = null,
  printCheckView = null,
  layerView = null,
  moldPreview = null,
  lidPreview = null,
  lidPreviewFocus = 0,
  jigsawPreview = null,
  onMoldDirectionDrag,
  onMoldOpeningPick,
  onSetPlacementWorkplane,
  onToggleWorkplaneTool,
  onInteractionActiveChange,
  onCancelInteraction,
  onFieldLeft,
  shapeInDesign,
  onEditSketch,
  onOpenGroup,
  onViewCentredAt,
  onOpenGroupPart,
  onUpdatePins,
  boxActions,
  onCentreTextOnCircle,
  onHullKeepHolesChange,
  onLoftSmoothChange,
  onBlendChange,
  onGroupHoleDiameters,
  canSeparateParts = false,
  onSeparateParts,
  onSelectionHole,
  onSelectionColor,
  onSelectionUpdateShapes,
  onSelectionAlignBaseline,
  onSelectionMatchThreads,
  selectionThreadMatchPlan,
  selectionMatchThreadsBusy = false,
  onSelectionFitGridfinityOutline,
  onSelectionLock,
  onSelectionHide,
  onTakeRotationAsZero,
  onAlignFrameToFace,
  alignFrameActive = false,
  onWrapAroundCylinder,
  deformZones,
  onDeformKeepingZones,
  onSurfaceTexture,
  onRemoveSurfaceTexture,
  surfaceTextureOpen,
  onSurfaceTextureOpenChange,
  surfaceFacePicking,
  surfacePickedFaces,
  surfaceFacesShown,
  onSurfaceFacePick,
  surfaceDrawnRegion,
  onSurfaceRegionDraw,
  onVaseAccessories,
  onVaseAssembled,
  vaseAssemblyReport,
  onGridfinityKeys,
  shellWalls = null,
  onPattiesSvg,
  onGridfinitySplit,
  gridfinityFreePlates = null,
  onBoltSplit,
  pictureFrameSplit = null,
  onPictureFrameSplit,
  onGridfinityClips,
  onGridfinityLabels,
  onLayerText,
  onTextTags,
  onTextBlock,
  onFixKeyringTab,
  onArchPartCutout,
  onPanelScaleHole,
  onWheelCompanion,
  onLithophaneCompanion,
  onPortPresetWithScrewHoles,
  uChannelHasLid,
  onUChannelLid,
  uChannelLidFollows,
  onUChannelLidFollows,
  profileBarFill,
  profileBarSnap,
  textLayerStack,
  iconTag,
  qrCode,
  gridfinityLabelText,
  sbcBoard,
  fan,
  stepperMotor,
  linearRail,
  linearCarriage,
  foldingHandle,
  frenchCleat,
  energyChain,
  toolInsert,
  lightLetters,
  referenceImage,
  toolMemory,
  pasteAtPointer,
  prepareNewShape,
  onUpdateShape,
  onUpdateShapeBatch,
  onDuplicateShapeAt,
  onDuplicateShapesMoved,
  onDuplicateShapesRotated,
  notes = EMPTY_NOTES,
  notesVisible = true,
  onNoteTool,
  onToggleNotes,
  noteCount = 0,
  showOverhangs = false,
  noteMode = false,
  rotationPivot = null,
  pivotPickMode = false,
  onPivotPick,
  onSelectionPivotChange,
  onSelectionPivotRemove,
  imageCalibrationId = null,
  onImageCalibrationPoint,
  layFlatPickMode = false,
  onLayFlatPick,
  viewAsIs = false,
  mateFacePick = null,
  onMateFacePick,
  mateFaceMarks,
  threadInsertPreview = null,
  threadInsertCenter = null,
  onThreadInsertDragPick,
  matePointPick = null,
  onMatePointPick,
  paintPick = null,
  onPaintPick,
  onPaintLasso,
  onPaintBrush,
  onPaintResize,
  onPaintColorPick,
  onPaintAngleStep,
  surfaceRegionDrawing = false,
  onSurfaceRegionLasso,
  cadFacePick = null,
  onCadFacePick,
  onNoteAdd,
  onAddReferencePoints,
  onBarBetweenPoints,
  onRemoveAllReferencePoints,
  onRemoveAllGuideLines,
  onNoteUpdate,
  onNoteRemove,
  onNoteModeChange,
  onWorkspaceSettingsChange,
  plateBar,
  memoryMeter,
  projectName = "",
  projectId = null,
  onWorkplaneModeChange,
  onNotice,
  selectionToolOpen = false,
  onExitAlignOrMirror,
  onEmptySpaceClick,
  modifierActive = false,
  modifierPreviewActive = false,
  modifierEdges = [],
  modifierHighlightedEdgeIds = [],
  selectedModifierEdgeIds = [],
  failedModifierEdgeIds = [],
  modifierOnlyVisibleEdges = false,
  onModifierEdgeToggle,
  themePreference = "system",
  resolvedTheme = "light",
  onThemePreferenceChange,
  onExportSectionSvg,
  onSketchFromSection,
  onSectionContours,
  onSectionBodies,
  onSectionCancel,
}: WorkplaneViewportProps) {
  const simpleMode = useSimpleMode();
  // The cylinder the wrap card shows while it is open (Discussion #2580).
  const [cylinderWrapPreview, setCylinderWrapPreview] = useState<CylinderWrapPreview | null>(null);
  // The font the list under Font points at, shown on the selected text without changing the design (Discussion #2835).
  const [fontPreview, setFontPreview] = useState<{ id: string; font: string } | null>(null);
  useEffect(() => onTextFontPreview((font) => {
    const id = selectedIdsRef.current.length === 1 ? selectedIdsRef.current[0] : null;
    setFontPreview((current) => (font && id ? (current?.id === id && current.font === font ? current : { id, font }) : null));
  }), []);
  // Hovering a colour swatch in the inspector previews that colour directly on the Three.js materials without
  // re-rendering React or rebuilding geometry (Discussion #2917).
  const prevShapesForColorPreviewRef = useRef(shapes);
  useEffect(() => {
    const off = onShapeColorPreview((preview) => {
      const state = threeRef.current;
      if (!state) return;
      if (!preview) {
        setShapeColorPreview(state, null, shapesRef.current);
        return;
      }
      const selected = new Set(selectedIdsRef.current);
      const ids = preview.ids.filter((id) => selected.has(id));
      setShapeColorPreview(state, ids.length ? { ids, color: preview.color } : null, shapesRef.current);
    });
    return () => {
      off();
      setShapeColorPreview(threeRef.current, null);
    };
  }, []);
  useEffect(() => {
    previewShapeColor(null);
    setShapeColorPreview(threeRef.current, null);
  }, [workspaceSettingsKey]);
  const [snapOpen, setSnapOpen] = useState(false);
  // The snap menu a short middle click opens at the pointer (Discussion #1439).
  const [snapMenuAt, setSnapMenuAt] = useState<{ x: number; y: number } | null>(null);
  const closeSnapMenuAt = useCallback(() => setSnapMenuAt(null), []);
  // The inspector hands the snap grid control back to the workplane while collapsed or floating.
  const [inspectorSnapGridAway, setInspectorSnapGridAway] = useState(false);
  // The panel for several selected parts carries the snap grid at its foot (#601).
  const [selectionSnapDocked, setSelectionSnapDocked] = useState(false);
  const [snap, setSnap] = useState<GridSize>(() => normalizeSnapGrid(initialSnap, DEFAULT_SNAP_GRID));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceSettings>(() => normalizeWorkspaceSettings(initialWorkspace));
  // The scrollbars of the 3D view (Discussion #1241), switched in the view bar: a design opens with them as its settings
  // ask, or as this browser remembers the switch (read after mounting, as the page is built without storage).
  const [viewScrollbarsOn, setViewScrollbarsOn] = useState(false);
  useEffect(() => setViewScrollbarsOn(workspace.startWithScrollbars || readViewScrollbars()), [workspaceSettingsKey, workspace.startWithScrollbars]);
  const toggleViewScrollbars = useCallback(() => {
    setViewScrollbarsOn((on) => {
      storeViewScrollbars(!on);
      return !on;
    });
  }, []);
  const [transformOverlay, setTransformOverlay] = useState<TransformOverlayState | null>(null);
  const [alignOverlay, setAlignOverlay] = useState<AlignOverlayState | null>(null);
  const [mirrorOverlay, setMirrorOverlay] = useState<MirrorOverlayState | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  /** The frame is dashed where it takes whatever it touches, and the direction decides (#430). */
  const [marqueeTouching, setMarqueeTouching] = useState(false);
  const [hoverMeasureKey, setHoverMeasureKey] = useState<string | null>(null);
  const [pinnedMeasureKey, setPinnedMeasureKey] = useState<string | null>(null);
  const [rotationReadout, setRotationReadout] = useState<RotationReadout>(null);
  // A turned body's angles under it, named like its position: Y across the
  // plate, Z up.
  const angleBadge = useMemo(() => {
    if (!workspace.showRotationAngles || selectedIds.length !== 1) return null;
    const shape = shapes.find((candidate) => candidate.id === selectedIds[0]);
    if (!shape) return null;
    // Right-handed like the position (#182): the turn about Y is minus the inside turn about z.
    const angles = [shape.rotationX ?? 0, displayYTurn(shape.rotationZ ?? 0), shape.rotation ?? 0].map((angle) => Number(signedDegrees(angle).toFixed(2)));
    if (angles.every((angle) => angle === 0)) return null;
    return ["X", "Y", "Z"].map((axis, index) => `${axis} ${angles[index]}°`).join(" · ");
  }, [selectedIds, shapes, workspace.showRotationAngles]);
  // One locked shape holds the whole selection still, as beginTransform refuses it.
  const shapesById = useMemo(() => firstShapeById(shapes), [shapes]);
  const selectionLocked = useMemo(
    () => selectedIds.some((id) => shapesById.get(id)?.locked),
    [selectedIds, shapesById],
  );
  // Lock shape (#1277): the selection moves and turns, but its size handles stay away. So do those of a U channel's lid,
  // which goes back to its channel's size (Discussion #2929).
  const selectionSizeLocked = useMemo(
    () => selectionHoldsFollowingPart(shapesById, selectedIds) || selectedIds.some((id) => {
      const shape = shapesById.get(id);
      return holdsShapeLock(shape) || hasFixedSize(shape);
    }),
    [selectedIds, shapesById],
  );
  // The lone selected body is the one whose sizes can be pinned from the labels beside it (Discussion #2458).
  const selectedPinTarget = useMemo(
    () => (selectedIds.length === 1 ? shapes.find((shape) => shape.id === selectedIds[0]) ?? null : null),
    [selectedIds, shapes],
  );
  // A carriage on its rail is only slid along it: nothing to turn, lift or push it sideways by.
  const selectionOnRail = useMemo(
    () => selectedIds.length > 0 && selectedIds.every((id) => {
      const rail = railUnder(shapesById.get(id), shapes);
      return rail !== null && !selectedIds.includes(rail.id);
    }),
    [selectedIds, shapes, shapesById],
  );
  const suppressNextRotationEditRef = useRef(false);
  const [activeRotationWheel, setActiveRotationWheel] = useState(false);
  const [activeTransformKind, setActiveTransformKind] = useState<TransformHandleKind | null>(null);
  const [rotationWheelAxis, setRotationWheelAxis] = useState<RotationAxis>("y");
  const [pinnedRotationWheelView, setPinnedRotationWheelView] = useState<PinnedRotationWheelView | null>(null);
  const [editingDimension, setEditingDimension] = useState<EditingDimension>(null);
  const [editingCorner, setEditingCorner] = useState<EditingCorner>(null);
  const [editingRotation, setEditingRotation] = useState<EditingRotation>(null);
  const dimensionEditedRef = useRef(false);
  const cornerEditedRef = useRef<Set<"width" | "depth">>(new Set());
  const rotationEditedRef = useRef(false);
  const [tapeMode, setTapeMode] = useState(false);
  // A click on an edge measures the whole edge (the length of a circle, say); off, it sets a point on the edge (#308).
  const [tapeWholeEdges, setTapeWholeEdges] = useState(true);
  const [tapeElements, setTapeElements] = useState(false);
  const [tapeDeleteMode, setTapeDeleteMode] = useState(false);
  const [tapeQuickDelete, setTapeQuickDelete] = useState(false);
  const lastTapePointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const [tapeMoveMode, setTapeMoveMode] = useState(false);
  // A click on a measurement makes a bar along it (Discussion #3131). The refs hold what a field has just handed over.
  const [tapeBarMode, setTapeBarMode] = useState(false);
  const [tapeBarDiameter, setTapeBarDiameter] = useState(BAR_DIAMETER);
  const [tapeBarPast, setTapeBarPast] = useState(0);
  const tapeBarRef = useRef({ diameter: BAR_DIAMETER, past: 0 });
  const [tapeToolsOpen, setTapeToolsOpen] = useState(false);
  const [tapeClearPending, setTapeClearPending] = useState(false);
  const [cameraControlsCollapsed, setCameraControlsCollapsed] = useState(false);
  const viewBars = useViewBars();
  const [measureBarCollapsed, setMeasureBarCollapsed] = useState(false);
  const cameraBarMove = useMovablePanel<HTMLDivElement>("layerling.editor.cameraBarPosition", CAMERA_BAR_PANEL);
  const language = useLanguage();
  const [orthographicView, setOrthographicView] = useState(false);
  /** The window of the second view, while it is open. */
  const [secondViewWindow, setSecondViewWindow] = useState<Window | null>(null);
  const secondViewSupported = useSecondViewSupported();
  // Hides the whole plate - grid, labels and any face workplane - for a clear
  // look at the underside. Only the view changes: shapes still land on it.
  const [workplaneLayerHidden, setWorkplaneLayerHidden] = useState(false);
  // Q hides the sizes and distances around the selection for a while, so a part being moved is easy to see (#981).
  const [dimensionsOff, setDimensionsOff] = useState(false);
  const dimensionsHiddenRef = useRef(dimensionsOff);
  const showDimensions = useCallback((visible: boolean) => {
    dimensionsHiddenRef.current = !visible;
    setDimensionsOff(!visible);
  }, []);
  // Shift+Q puts away the handles around the selection - the squares for the size, the arrows for lifting, sliding and
  // turning - so they do not cover a very small part (Discussion #1893). The part can still be dragged, and its sizes typed.
  const [handlesOff, setHandlesOff] = useState(false);
  const handlesHiddenRef = useRef(false);
  // The view bar's detail level: which aids are drawn at all. Nothing but drawing asks it - snapping and measuring go on.
  const { flags: detail, peeking, state: detailState } = useDetailLevel("editor");
  // V held shows what Q and Shift+Q put away as well (Discussion #2008).
  const dimensionsHidden = dimensionsOff && !peeking;
  const handlesShown = peeking || (!handlesOff && detail.handles);
  handlesHiddenRef.current = handlesOff || !detailShows("editor", detailState, "handles");
  const detailRef = useRef(detail);
  detailRef.current = detail;
  useDetailPeekKey("editor");
  // J held: moves go along the selected shape's own axes, or along the grid with the setting on.
  useShapeAxisKey();
  const shapeAxisKeyDown = useShapeAxisKeyHeld();
  const notesShown = notesVisible && (detail.notes || detail.referencePoints);
  const workplaneLayerHiddenRef = useRef(workplaneLayerHidden);
  workplaneLayerHiddenRef.current = workplaneLayerHidden;
  // With a workplane on a face showing, the switch puts away only the build plate (Discussion #1714) and says so.
  const faceWorkplaneShown = !placementWorkplaneIsBase(placementWorkplane) && !workplaneHidden;
  // Buttons of the view bar the person took out in the settings (Discussion #2645).
  const viewBarHidden = useViewBarHidden();
  const barShows = (...ids: string[]) => ids.some((id) => !viewBarHidden.has(id));
  // The group of the workplane buttons has something to show only if one of its buttons is both ticked and there to be drawn.
  const workplaneButtonsShown =
    barShows("workplane", "lookOntoWorkplane") ||
    (Boolean(onToggleFaceSketchTool) && barShows("faceSketch")) ||
    (Boolean(onSketchFromOutline) && barShows("outlineSketch")) ||
    (!placementWorkplaneIsBase(placementWorkplane) && ((Boolean(onToggleWorkplaneHidden) && barShows("workplaneVisible")) || barShows("workplaneReset")));
  const platesSwitchLabel = faceWorkplaneShown
    ? t(workplaneLayerHidden ? "camera.showBuildPlate" : "camera.hideBuildPlate")
    : t(workplaneLayerHidden ? "camera.showWorkplane" : "camera.hideWorkplane");
  // Back from the sketch the measurements come from the editor's memory; on opening the design, from what the design keeps (#881).
  const [tapeModel, setTapeModel] = useState<TapeModel>(() => toolMemory?.current.tape ?? {
    ...(readTape(projectId) ?? { points: [], segments: [] }),
    startPointId: null,
    hover: null,
  });
  const savedTapeKeyRef = useRef<string | null>(null);
  const [tapeOverlay, setTapeOverlay] = useState<TapeOverlayState | null>(null);
  const [rulerDimensionOverlay, setRulerDimensionOverlay] = useState<RulerDimensionOverlayState | null>(null);
  const [cornerRulerMode, setCornerRulerMode] = useState(false);
  const [cornerRulerOverlay, setCornerRulerOverlay] = useState<CornerRulerOverlayState | null>(null);
  // The protractor (#1228): open while its buttons show; then a click measures with it.
  const [protractorOpen, setProtractorOpen] = useState(false);
  const [protractorKind, setProtractorKind] = useState<ProtractorKind>("points");
  const [protractorOverlay, setProtractorOverlay] = useState<ProtractorOverlayState | null>(null);
  const [rulerDimensionEditing, setRulerDimensionEditing] = useState<{ rulerId: string; shapeId: string; field: RulerDimensionField; x: number; y: number; value: string; base: number } | null>(null);
  const rulerDimensionEditedRef = useRef(false);
  const [rulerDuplicatePreview, setRulerDuplicatePreview] = useState<{ x: number; y: number; label: string } | null>(null);
  const [rulerDuplicateEditing, setRulerDuplicateEditing] = useState<{ rulerId: string; shapeId: string; baseAlong: number; x: number; y: number; value: string } | null>(null);
  const [rulerCoordinateEditing, setRulerCoordinateEditing] = useState<{ rulerId: string; shapeIds: string[]; alongIds: string[]; axis: "x" | "z" | "elevation"; x: number; y: number; value: string } | null>(null);
  const rulerCoordinateEditedRef = useRef(false);
  const [tapeLengthEditing, setTapeLengthEditing] = useState<{ segmentId: string; x: number; y: number; length: string; axes: Array<{ axis: TapeAxis; text: string }> } | null>(null);
  const [noteOverlay, setNoteOverlay] = useState<NoteOverlayState | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  useEffect(() => {
    if (editingNoteId && !notes.some((note) => note.id === editingNoteId)) setEditingNoteId(null);
  }, [editingNoteId, notes]);
  // The note being written and, with the note tool, all of them show at any detail level.
  const shownNotes = useMemo(() => noteOverlay && {
    notes: noteOverlay.notes.filter((note) => noteMode || note.id === editingNoteId || (note.point || note.line ? detail.referencePoints : detail.notes)),
  }, [detail.notes, detail.referencePoints, editingNoteId, noteMode, noteOverlay]);
  const [moveDimensionOverlay, setMoveDimensionOverlay] = useState<MoveDimensionOverlayState | null>(null);
  const [moveDimensionsEnabled, setMoveDimensionsEnabled] = useState(true);
  const [originDimensionOverlay, setOriginDimensionOverlay] = useState<OriginDimensionOverlayData | null>(null);
  const [pinnedSizeOverlay, setPinnedSizeOverlay] = useState<PinnedSizeOverlayState | null>(null);
  const [unselectedPivotsOverlay, setUnselectedPivotsOverlay] = useState<UnselectedPivotsOverlayState | null>(null);
  const [originDimensionsEnabled, setOriginDimensionsEnabled] = useState(true);
  const [startInPerspective, setStartInPerspective] = useState(true);
  const [hasStartView, setHasStartView] = useState(() => readStartView() !== null);
  const [sectionViewOpen, setSectionViewOpen] = useState(false);
  const [sectionSettings, setSectionSettings] = useState<SectionPlaneSettings>(DEFAULT_SECTION_SETTINGS);
  const sectionSettingsRef = useRef(sectionSettings);
  sectionSettingsRef.current = sectionSettings;
  /** Turns the cut on the view with a view just turned; a promise while its cut face is still to come. */
  const syncViewSectionNowRef = useRef<() => Promise<void> | null>(() => null);
  // How the cut face looks (#446) is the person's choice, kept in this browser for every design;
  // read after mounting, so the page drawn on the server and the first one in the browser agree.
  const [sectionCutFace, setSectionCutFace] = useState<SectionCutFace>("hatch");
  const sectionCutFaceRef = useRef(sectionCutFace);
  sectionCutFaceRef.current = sectionCutFace;
  useEffect(() => {
    const stored = readSectionCutFace();
    sectionCutFaceRef.current = stored;
    setSectionCutFace(stored);
  }, []);
  const changeSectionCutFace = useCallback((cutFace: SectionCutFace) => {
    sectionCutFaceRef.current = cutFace;
    setSectionCutFace(cutFace);
    try {
      window.localStorage.setItem(SECTION_CUT_FACE_STORAGE_KEY, cutFace);
    } catch {
      // The choice still holds in this editor session when storage is unavailable.
    }
  }, []);
  const sectionViewOpenRef = useRef(sectionViewOpen);
  sectionViewOpenRef.current = sectionViewOpen;
  // Messen auf der Schnittebene: zwei Punkte, an den Umriss des Schnitts gerastet.
  const [sectionMeasureMode, setSectionMeasureMode] = useState(false);
  const sectionMeasureModeRef = useRef(false);
  /** The turntable: when it turned last, or null when it stands. */
  const turntableRef = useRef<{ at: number; held: boolean } | null>(null);
  /** The view as the presentation found it, given back when it ends (#2974). */
  const presentationViewRef = useRef<PresentationCameraSnapshot | null>(null);
  sectionMeasureModeRef.current = sectionMeasureMode;
  const sectionMeasureRef = useRef<SectionMeasureModel>(EMPTY_SECTION_MEASURE);
  const sectionMeasureLastPressRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const [sectionMeasureResult, setSectionMeasureResult] = useState<ReturnType<typeof sectionMeasurement> | null>(null);
  const [sectionMeasureOverlay, setSectionMeasureOverlay] = useState<SectionMeasureOverlayState | null>(null);
  const sectionMeasureOverlayRef = useRef<SectionMeasureOverlayState | null>(null);
  const [clearanceMarkOverlay, setClearanceMarkOverlay] = useState<ClearanceMarkOverlayState | null>(null);
  const clearanceMarkOverlayRef = useRef<ClearanceMarkOverlayState | null>(null);
  // Hollow, dividers and finger scoops: the grips on the body itself while the panel is open, and the wall picked there.
  const [shellWallsOverlay, setShellWallsOverlay] = useState<ShellWallsOverlayState | null>(null);
  const shellWallsOverlayRef = useRef<ShellWallsOverlayState | null>(null);
  const [shellWallsPick, setShellWallsPick] = useState<ShellWallsPick>(null);
  const shellWallsSourceRef = useRef<ShellWallsSource | null>(shellWalls?.source ?? null);
  shellWallsSourceRef.current = shellWalls?.source ?? null;
  const [gridfinityDividersOverlay, setGridfinityDividersOverlay] = useState<GridfinityDividersOverlayState | null>(null);
  const gridfinityDividersOverlayRef = useRef<GridfinityDividersOverlayState | null>(null);
  const gridfinityDividerDragRef = useRef<GridfinityDividerDrag | null>(null);
  const clearanceMarkRef = useRef<ClearanceMark | null>(clearanceMark);
  clearanceMarkRef.current = clearanceMark;
  // Mitte des Feinreglers: folgt jeder Aenderung, die nicht vom Feinregler selbst kommt.
  const [sectionFineAnchor, setSectionFineAnchor] = useState(DEFAULT_SECTION_SETTINGS.offset);
  // The section position as typed, until Enter or leaving the field takes it (#210); Escape drops it.
  const [sectionOffsetDraft, setSectionOffsetDraft] = useState<string | null>(null);
  const sectionOffsetCancelRef = useRef(false);
  // The mouse wheel in the clicked field (#536): a step a notch, as in the number fields of the properties.
  const sectionOffsetInputRef = useRef<HTMLInputElement>(null);
  const sectionOffsetDraftRef = useRef<string | null>(null);
  sectionOffsetDraftRef.current = sectionOffsetDraft;
  const sectionWheelShownRef = useRef<string | null>(null);
  const sectionOffsetEditedRef = useRef(false);
  useWheelField(sectionOffsetInputRef, sectionOffsetDraft !== null, ({ direction, keys }) => {
    const settings = sectionSettingsRef.current;
    const bounds = sectionBoundsFor(shapesRef.current, settings, workspaceRef.current.width, workspaceRef.current.depth);
    const sign = settings.axis === "z" ? -1 : 1;
    const display = workspaceRef.current;
    const parsed = parseLengthInput(sectionOffsetDraftRef.current ?? "", display);
    const current = Number.isFinite(parsed) ? parsed : millimetersToDisplay(sign * settings.offset, display);
    const base = lengthFieldWheelStep(wheelBaseStep(millimetersToDisplay(bounds.min, display), millimetersToDisplay(bounds.max, display), 0, lengthDisplayUnit(display).label === "in"));
    const next = wheelNextValue(current, direction, base, keys);
    const shown = String(Math.round(next * 1000) / 1000 || 0);
    sectionOffsetDraftRef.current = shown;
    setSectionOffsetDraft(shown);
    sectionWheelShownRef.current = shown;
    sectionOffsetEditedRef.current = false;
    handleSectionOffsetChange(sign * displayToMillimeters(next, display));
  });
  const sectionUnitKey = `${workspace.units}|${workspace.scale}|${workspace.inchFormat ?? ""}`;
  const prevSectionUnitRef = useRef({ key: sectionUnitKey, workspace });
  useEffect(() => {
    const prevUnit = prevSectionUnitRef.current;
    const unitChanged = prevUnit.key !== sectionUnitKey;
    prevSectionUnitRef.current = { key: sectionUnitKey, workspace };
    if (!unitChanged || sectionOffsetDraftRef.current === null) return;
    const sign = sectionSettingsRef.current.axis === "z" ? -1 : 1;
    const wheelShown = sectionWheelShownRef.current;
    if (!sectionOffsetEditedRef.current || (wheelShown !== null && sectionOffsetDraftRef.current === wheelShown)) {
      const nextShown = String(Math.round(millimetersToDisplay(sign * sectionSettingsRef.current.offset, workspace) * 1000) / 1000 || 0);
      sectionWheelShownRef.current = null;
      sectionOffsetDraftRef.current = nextShown;
      setSectionOffsetDraft(nextShown);
    } else {
      const parsed = parseLengthInput(sectionOffsetDraftRef.current, prevUnit.workspace);
      if (Number.isFinite(parsed)) {
        const mm = displayToMillimeters(parsed, prevUnit.workspace);
        const nextShown = String(Math.round(millimetersToDisplay(mm, workspace) * 1000) / 1000 || 0);
        sectionWheelShownRef.current = null;
        sectionOffsetDraftRef.current = nextShown;
        setSectionOffsetDraft(nextShown);
      }
    }
  }, [sectionUnitKey, workspace]);
  const sectionFineDraggingRef = useRef(false);
  const sectionFineCleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => { sectionFineCleanupRef.current?.(); sectionFineCleanupRef.current = null; }, []);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const workplaneWrapRef = useRef<HTMLElement | null>(null);
  // Ctrl+Shift+V pastes where the pointer stands over the view (Discussion #2203).
  useEffect(() => {
    const host = hostRef.current;
    if (!pasteAtPointer || !host) return;
    let pointer: { x: number; y: number } | null = null;
    const move = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
    const leave = () => { pointer = null; };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    pasteAtPointer.current = () => {
      const state = threeRef.current;
      return state && pointer ? pasteWorkplaneAt(state, pointer.x, pointer.y, drawnWorkplane(), snapStep(snapRef.current)) : null;
    };
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      pasteAtPointer.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasteAtPointer]);
  // A middle drag moves the view; a short middle click opens the snap menu where it happened (Discussion #1439).
  // The History view edits nothing, so it has no use for it.
  useMiddleClick(hostRef, (x, y) => {
    setSnapOpen(false);
    setSnapMenuAt({ x, y });
  }, !pickOnly);
  const threeRef = useRef<ThreeState | null>(null);
  // Thread insert marker is a temporary helper, never a document shape. The magnet pocket tool shows a second ring
  // where the part that meets the spot gets the same pocket.
  useEffect(() => {
    const state = threeRef.current;
    if (!state || !threadInsertPreview || !Number.isFinite(threadInsertPreview.diameter) || threadInsertPreview.diameter <= 0) return;
    const radius = threadInsertPreview.diameter/2;
    const marker=(origin:{x:number;y:number;z:number},normal:{x:number;y:number;z:number},allowed:boolean,among=false)=>{
      const n = new THREE.Vector3(normal.x,normal.y,normal.z).normalize();
      const center = new THREE.Vector3(origin.x,origin.y,origin.z).addScaledVector(n,0.025);
      const u = new THREE.Vector3(0,1,0);
      if (Math.abs(n.dot(u)) > 0.95) u.set(1,0,0);
      u.addScaledVector(n,-u.dot(n)).normalize();
      const w = new THREE.Vector3().crossVectors(n,u).normalize();
      const color = allowed ? 0x18d66b : 0xff3333;
      // WebGL ignores LineBasicMaterial.linewidth on most Windows drivers.
      // Instead use annulus meshes, with a thick white halo and colour ring.
      const annulus=(thickness:number,ringColor:number,order:number)=>{
        const half=Math.min(thickness/2,radius*.45);
        const geometry=new THREE.RingGeometry(Math.max(.01,radius-half),radius+half,96);
        const material=new THREE.MeshBasicMaterial({color:ringColor,side:THREE.DoubleSide,depthTest:false,depthWrite:false});
        const mesh=new THREE.Mesh(geometry,material);
        mesh.position.copy(center);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);
        mesh.renderOrder=order;
        return mesh;
      };
      // The hole itself, tinted: on a part of the ring's own colour, or seen from far off, the ring alone is easily missed.
      const fill=new THREE.Mesh(new THREE.CircleGeometry(radius,64),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.5,depthTest:false,depthWrite:false}));
      fill.position.copy(center);
      fill.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);
      fill.renderOrder=9997;
      const halo=annulus(0.62,0xffffff,9998);
      const ring=annulus(0.34,color,9999);
      const bars = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
        center.clone().addScaledVector(u,-radius*.35),center.clone().addScaledVector(u,radius*.35),
        center.clone().addScaledVector(w,-radius*.35),center.clone().addScaledVector(w,radius*.35)
      ]),new THREE.LineBasicMaterial({color,depthTest:false,depthWrite:false}));
      bars.renderOrder=10000;
      const marks:(THREE.Mesh|THREE.LineSegments)[]=[fill,halo,ring,bars];
      // Seen from behind, through the part, a ring is only hinted at: the holes on the far side are told from the near ones.
      marks.forEach((mark)=>{
        const material=mark.material as THREE.Material;
        const full=material.opacity;
        material.transparent=true;
        mark.onBeforeRender=(_renderer,_scene,camera)=>{
          const facing=(camera as THREE.OrthographicCamera).isOrthographicCamera
            ? -camera.getWorldDirection(new THREE.Vector3()).dot(n)
            : camera.position.clone().sub(center).dot(n);
          material.opacity=facing>=0 && !among ? full : full*.22;
        };
      });
      if (!among) return marks;
      // Among several, one behind a part of the body is no more than hinted at too: what is drawn in full goes by the depth.
      return [...marks,...marks.map((mark)=>{
        const shown=mark.clone() as typeof mark;
        const material=(mark.material as THREE.MeshBasicMaterial).clone();
        material.depthTest=true;
        material.polygonOffset=true;
        material.polygonOffsetFactor=-4;
        material.polygonOffsetUnits=-8;
        shown.material=material;
        return shown;
      })];
    };
    // The number of a spot that does not fit, beside its ring, as the window names it.
    const numbered=(spot:{origin:{x:number;y:number;z:number};normal:{x:number;y:number;z:number}},number:number)=>{
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=64;
      const context=canvas.getContext("2d");
      if (!context) return [];
      context.fillStyle="#d92c2c";
      context.beginPath();context.arc(32,32,30,0,Math.PI*2);context.fill();
      context.fillStyle="#ffffff";
      context.font="bold 34px sans-serif";
      context.textAlign="center";context.textBaseline="middle";
      context.fillText(String(number),32,34);
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),depthTest:false,depthWrite:false}));
      const size=Math.max(2.4,radius*.9);
      sprite.scale.set(size,size,1);
      const n=new THREE.Vector3(spot.normal.x,spot.normal.y,spot.normal.z).normalize();
      sprite.position.set(spot.origin.x,spot.origin.y,spot.origin.z).addScaledVector(n,radius+size*.7);
      sprite.renderOrder=10001;
      return [sprite];
    };
    const cross=({origin,normal}:{origin:{x:number;y:number;z:number};normal:{x:number;y:number;z:number}})=>{
      const n=new THREE.Vector3(normal.x,normal.y,normal.z).normalize();
      const center=new THREE.Vector3(origin.x,origin.y,origin.z).addScaledVector(n,0.05);
      const u=new THREE.Vector3(Math.abs(n.x)>0.9?0:1,Math.abs(n.x)>0.9?1:0,0);
      u.addScaledVector(n,-u.dot(n)).normalize();
      const w=new THREE.Vector3().crossVectors(n,u);
      const reach=Math.max(1.5,radius*.7);
      const lines=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
        center.clone().addScaledVector(u,-reach),center.clone().addScaledVector(u,reach),
        center.clone().addScaledVector(w,-reach),center.clone().addScaledVector(w,reach)
      ]),new THREE.LineBasicMaterial({color:0x2f7fd6,depthTest:false,depthWrite:false}));
      lines.renderOrder=10000;
      return [lines];
    };
    const { partner } = threadInsertPreview;
    const { spots, middle } = threadInsertPreview;
    const objects:(THREE.Mesh|THREE.LineSegments|THREE.Sprite)[]=[
      ...(spots
        ? spots.flatMap((spot)=>[...marker(spot.origin,spot.normal,spot.allowed,true),...(spot.number ? numbered(spot,spot.number) : [])])
        : marker(threadInsertPreview.origin,threadInsertPreview.normal,threadInsertPreview.allowed)),
      ...(partner ? marker(partner.origin,partner.normal,partner.allowed) : []),
      ...(middle ? cross(middle) : []),
    ];
    if (!objects.length) return;
    objects.forEach((object) => setObjectRenderLayer(object, RENDER_LAYER_HELPERS));
    state.scene.add(...objects);
    state.needsRender=true;
    return () => {
      state.scene.remove(...objects);
      objects.forEach((object)=>{
        // A sprite's square is one for all sprites; its picture is its own.
        if (object instanceof THREE.Sprite) object.material.map?.dispose();
        else object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      });
      state.needsRender=true;
    };
  },[threadInsertPreview]);

  // Purple face-center crosshair: a display-only helper, never included in STL.
  useEffect(() => {
    const state=threeRef.current;
    if(!state || !threadInsertCenter) return;
    const {point,normal}=threadInsertCenter;
    const n=new THREE.Vector3(normal.x,normal.y,normal.z).normalize();
    if(n.lengthSq()<0.5) return;
    const pos=new THREE.Vector3(point.x,point.y,point.z).addScaledVector(n,0.06);
    const across=new THREE.Vector3(0,1,0);
    if(Math.abs(n.dot(across))>.95) across.set(1,0,0);
    across.addScaledVector(n,-across.dot(n)).normalize();
    const up=new THREE.Vector3().crossVectors(n,across).normalize();
    const r=0.65;
    const material=new THREE.LineBasicMaterial({color:0xaf55ff,depthTest:false,depthWrite:false});
    const lines=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
      pos.clone().addScaledVector(across,-r),pos.clone().addScaledVector(across,r),
      pos.clone().addScaledVector(up,-r),pos.clone().addScaledVector(up,r)
    ]),material);
    lines.renderOrder=10002;
    const dot=new THREE.Mesh(new THREE.SphereGeometry(0.13,12,8),new THREE.MeshBasicMaterial({color:0xc18aff,depthTest:false,depthWrite:false}));
    dot.position.copy(pos);dot.renderOrder=10003;
    setObjectRenderLayer(lines, RENDER_LAYER_HELPERS);
    setObjectRenderLayer(dot, RENDER_LAYER_HELPERS);
    state.scene.add(lines,dot);state.needsRender=true;
    return () => {
      state.scene.remove(lines,dot);
      lines.geometry.dispose();material.dispose();dot.geometry.dispose();(dot.material as THREE.Material).dispose();
      state.needsRender=true;
    };
  },[threadInsertCenter]);

  // A 3D mouse the site may use steers this view (#1013).
  useSpaceMouse(threeRef);
  const shapesRef = useRef(shapes);
  const alignReferenceShapesRef = useRef(alignReferenceShapes);
  const mirrorReferenceShapesRef = useRef(mirrorReferenceShapes);
  const selectedIdsRef = useRef(selectedIds);
  const dragRef = useRef<DragState | null>(null);
  /**
   * Die Finger, die gerade auf der Arbeitsflaeche liegen.
   *
   * Ein Finger meldet sich dem Browser als **linke Maustaste**, und die
   * gehoert hier dem Auswaehlen und Ziehen. Drehen liegt auf der rechten,
   * Schieben auf der mittleren Taste - die es auf einem Tablet beide nicht
   * gibt. Deshalb zaehlen wir die Finger selbst: Beim zweiten geht die
   * Arbeitsflaeche an die Kamera, und dort heisst spreizen zoomen und
   * gemeinsam schieben verschieben.
   */
  const touchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  // Every pointer down anywhere on the page, mouse, pen and finger: a drag whose pointer is no longer down (its end
  // went elsewhere) does not keep a second finger or the pen from the view (pointerOwnsDrag, Antigravity round 28).
  const pointersHeldRef = useRef<Set<number>>(new Set());
  useHeldPointers(pointersHeldRef);
  const rightPressRef = useRef<RightPress | null>(null);
  /** Solange wahr, gehoert jeder Finger der Kamera und nichts wird ausgewaehlt. */
  const cameraTouchRef = useRef(false);
  const touchRotateRef = useRef(false);
  const touchEmptyTapRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  /** A left press on empty space that turns the view in the slicer scheme (#1013): let go where it began, it clears the selection. */
  // onClick: in a tool that picks with the left button, what a click that took nothing does instead of clearing the selection.
  const slicerEmptyPressRef = useRef<{ pointerId: number; x: number; y: number; onClick?: () => void } | null>(null);
  // A finger held still on a body or on empty space opens the menu a right click opens (#337).
  const longPressRef = useRef<{ pointerId: number; timer: number; stop: () => void } | null>(null);
  const longPressFiredRef = useRef<number | null>(null);
  const longPressLiftCleanupRef = useRef<(() => void) | null>(null);
  const moveDimensionSessionRef = useRef<MoveDimensionSession | null>(null);
  const moveDimensionOverlayRef = useRef<MoveDimensionOverlayState | null>(null);
  const moveDimensionsEnabledRef = useRef(true);
  const originDimensionOverlayRef = useRef<OriginDimensionOverlayData | null>(null);
  const pinnedSizeOverlayRef = useRef<PinnedSizeOverlayState | null>(null);
  const unselectedPivotsOverlayRef = useRef<UnselectedPivotsOverlayState | null>(null);
  const originDimensionsEnabledRef = useRef(true);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const transformRef = useRef<TransformDragState | null>(null);
  const lastResizeAnchorRef = useRef<ResizeAnchorMemory | null>(null);
  const [bentTubeSegment, setBentTubeSegment] = useState<{ shapeId: string; index: number } | null>(null);
  const changeBentTubeSegment = useCallback((shapeId: string, index: number | null) => {
    setBentTubeSegment((current) => {
      if (index === null) return current && current.shapeId === shapeId ? null : current;
      return current && current.shapeId === shapeId && current.index === index ? current : { shapeId, index };
    });
  }, []);
  /** A bent tube's segment clicked on the tube itself: the panel picks it. Counted, so the same one can be clicked again. */
  const [bentTubePick, setBentTubePick] = useState<BentTubeSegmentPick | null>(null);
  const bentTubePressRef = useRef<{ pointerId: number; shapeId: string; index: number; x: number; y: number; selected: boolean } | null>(null);
  const [pointCardOffset, setPointCardOffset] = useState<PointCardOffset>({ x: 0, y: 0 });
  const [pointCardOffsets, setPointCardOffsets] = useState<Record<string, PointCardOffset>>({});
  const changePointCardOffset = useCallback((noteId: string, offset: PointCardOffset, final: boolean) => {
    setPointCardOffsets((current) => {
      const next = { ...current };
      // Back at its pin, a card needs no entry of its own and uses the default again.
      if (offset.x === 0 && offset.y === 0 && final) delete next[noteId];
      else next[noteId] = offset;
      if (final) {
        try {
          window.localStorage.setItem(POINT_CARD_OFFSETS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // The card keeps its place for this session when storage is unavailable.
        }
      }
      return next;
    });
  }, []);
  const [proportionLock, setProportionLock] = useState(false);
  const proportionLockRef = useRef(false);
  useEffect(() => {
    setPointCardOffset(readPointCardOffset());
    setPointCardOffsets(readPointCardOffsets());
  }, []);
  useEffect(() => {
    const stored = readProportionLock();
    proportionLockRef.current = stored;
    setProportionLock(stored);
  }, []);
  const [growFromCenter, setGrowFromCenter] = useState(false);
  const growFromCenterRef = useRef(false);
  useEffect(() => {
    const stored = readGrowFromCenter();
    growFromCenterRef.current = stored;
    setGrowFromCenter(stored);
  }, []);
  const changeGrowFromCenter = useCallback((on: boolean) => {
    growFromCenterRef.current = on;
    setGrowFromCenter(on);
    try {
      window.localStorage.setItem(GROW_FROM_CENTER_STORAGE_KEY, String(on));
    } catch {
      // The switch still applies to this editor session when storage is unavailable.
    }
  }, []);
  const changeProportionLock = useCallback((locked: boolean) => {
    proportionLockRef.current = locked;
    setProportionLock(locked);
    try {
      window.localStorage.setItem(PROPORTION_LOCK_STORAGE_KEY, String(locked));
    } catch {
      // The lock still applies to this editor session when storage is unavailable.
    }
  }, []);
  const suppressNextLiftEditRef = useRef(false);
  const suppressNextCornerEditRef = useRef(false);
  const snapRef = useRef(snap);
  const workspaceRef = useRef(workspace);
  const workspaceSettingsKeyRef = useRef(workspaceSettingsKey ?? null);
  const lastWorkspaceSettingsSyncRef = useRef("");
  const pendingWorkspaceHydrationFingerprintRef = useRef<string | null>(null);
  const viewCubeRef = useRef<HTMLDivElement | null>(null);
  const getViewCubeRig = useCallback(() => threeRef.current, []);
  // A view button holds the view to its side, flat, for lining parts up (viewLock.ts): the view does not turn until it
  // is let go, panning and zooming still work. A badge on the view cube shows it.
  const heldViewRef = useRef<HeldView | null>(null);
  const [viewHeld, setViewHeld] = useState(false);
  /** Lets a held view go where it is now: the house button, a corner, edge or drag of the cube, the arrow keys, a saved view. */
  const letGoOfHeldView = useCallback(() => {
    const held = heldViewRef.current;
    if (!held) return;
    heldViewRef.current = null;
    setViewHeld(false);
    const state = threeRef.current;
    if (!state) return;
    letGoOfView(state, held);
    setOrthographicView(state.camera instanceof THREE.OrthographicCamera);
  }, []);
  /** Lets a held view go and turns back to the view from before it: Esc, the badge, the same view button again. */
  const goBackFromHold = useCallback(() => {
    const held = heldViewRef.current;
    if (!held) return false;
    heldViewRef.current = null;
    setViewHeld(false);
    const state = threeRef.current;
    if (!state) return true;
    goBackFromHeldView(state, held);
    syncViewCube(state, viewCubeRef.current);
    setOrthographicView(state.camera instanceof THREE.OrthographicCamera);
    return true;
  }, []);
  // Der Umschalter fuer das Drehen mit einem Finger steht nur dort, wo er
  // gebraucht wird. Anfangs falsch, damit das ausgelieferte HTML passt.
  const [touchDevice, setTouchDevice] = useState(false);
  const [touchRotate, setTouchRotate] = useState(false);
  // Which handles a finger can reach (Discussion #1747); kept in this browser.
  const [touchHandleMode, setTouchHandleMode] = useState<TouchHandleMode>("all");
  const touchHandleModeRef = useRef<TouchHandleMode>("all");
  // Which handles TransformOverlay draws; the compartments' sizes keep clear of the move arrows it draws (Discussion #1799).
  const transformHandleMode: TransformHandleMode = !handlesShown ? "none" : touchDevice ? touchHandleMode : "all";
  const transformHandleModeRef = useRef(transformHandleMode);
  transformHandleModeRef.current = transformHandleMode;
  // The round Select multiple button of a touch screen (#337): it stands while a body is picked
  // with a finger. A tap on it locks Select multiple, so every further tap adds a body to the
  // selection or takes it out; a second tap ends the mode and lets the selection go. A mouse never
  // needs it.
  const [touchMultiSelectVisible, setTouchMultiSelectVisible] = useState(false);
  const [touchMultiSelectActive, setTouchMultiSelectActive] = useState(false);
  const touchMultiSelectActiveRef = useRef(false);
  const setTouchMultiSelectActiveState = useCallback((active: boolean) => {
    touchMultiSelectActiveRef.current = active;
    setTouchMultiSelectActive((current) => (current === active ? current : active));
  }, []);
  const updateTouchMultiSelectVisible = useCallback((visible: boolean) => {
    setTouchMultiSelectVisible((current) => (current === visible ? current : visible));
  }, []);
  const endTouchMultiSelect = useCallback(() => {
    setTouchMultiSelectActiveState(false);
    updateTouchMultiSelectVisible(false);
  }, [setTouchMultiSelectActiveState, updateTouchMultiSelectVisible]);
  // A tap on the button locks Select multiple; a second tap ends it, takes the selection with it
  // and puts the button away.
  const toggleTouchMultiSelect = useCallback(() => {
    if (touchMultiSelectActiveRef.current) {
      endTouchMultiSelect();
      onSelectShape(null);
    } else {
      setTouchMultiSelectActiveState(true);
      updateTouchMultiSelectVisible(true);
    }
  }, [endTouchMultiSelect, onSelectShape]);
  useEffect(() => {
    // Locked Select multiple keeps the button, even with nothing selected yet.
    if (selectedIds.length === 0 && !touchMultiSelectActiveRef.current) updateTouchMultiSelectVisible(false);
  }, [selectedIds.length, updateTouchMultiSelectVisible]);
  // A new body takes the selection, so the locked mode has nothing left to add to.
  const shapeCountRef = useRef(shapes.length);
  useEffect(() => {
    const count = shapes.length;
    const grew = count > shapeCountRef.current;
    shapeCountRef.current = count;
    if (grew && touchMultiSelectActiveRef.current) endTouchMultiSelect();
  }, [shapes.length, endTouchMultiSelect]);
  // The button belongs to plain picking; a tool that takes the taps itself takes it away with it.
  const touchMultiSelectAvailable = touchMultiSelectVisible
    && !workplaneMode && !splitActive && !pickOnly
    && !alignMode && !mirrorMode
    && !tapeMode && !tapeDeleteMode && !tapeMoveMode && !tapeBarMode && !cornerRulerMode && !protractorOpen
    && !modifierActive && !pivotPickMode && !layFlatPickMode && !mateFacePick && !matePointPick?.picking && !cadFacePick;
  useEffect(() => {
    onTouchMultiSelectChange?.(touchMultiSelectActive);
    return () => onTouchMultiSelectChange?.(false);
  }, [touchMultiSelectActive, onTouchMultiSelectChange]);
  useEffect(() => {
    // A button that is not on the screen cannot be locked any more.
    if (!touchMultiSelectAvailable && touchMultiSelectActiveRef.current) endTouchMultiSelect();
  }, [touchMultiSelectAvailable, endTouchMultiSelect]);
  const transformOverlayRef = useRef<TransformOverlayState | null>(null);
  const alignOverlayRef = useRef<AlignOverlayState | null>(null);
  const mirrorOverlayRef = useRef<MirrorOverlayState | null>(null);
  const tapeModeRef = useRef(false);
  const tapeWholeEdgesRef = useRef(true);
  const tapeElementsRef = useRef(false);
  /** The body the first element of a distance between two elements belongs to. */
  const tapeElementStartRef = useRef<{ owner: string | null; shape: WorkplaneShape | null } | null>(null);
  // The switch is kept in the browser, so it is not on again after the sketch or a reload (#1805).
  useEffect(() => {
    tapeElementsRef.current = readTapeElements();
    setTapeElements(tapeElementsRef.current);
    const stored = readTapeWholeEdges();
    tapeWholeEdgesRef.current = stored;
    setTapeWholeEdges(stored);
  }, []);
  const tapeDeleteModeRef = useRef(false);
  const tapeMoveModeRef = useRef(false);
  const tapeBarModeRef = useRef(false);
  // Only refs and state setters, so it is the same on every render.
  const leaveTapeSubModes = () => {
    tapeDeleteModeRef.current = false;
    setTapeDeleteMode(false);
    tapeMoveModeRef.current = false;
    setTapeMoveMode(false);
    tapeBarModeRef.current = false;
    setTapeBarMode(false);
  };
  const tapePointDragRef = useRef<TapePointDragState | null>(null);
  const tapeModelRef = useRef(tapeModel);
  /** Every body as it was before the change, to find their corners again on the changed one (Discussion #3165). */
  const tapeFittedShapesRef = useRef<ReadonlyMap<string, WorkplaneShape>>(new Map());
  // X, Y or Z tapped while a measurement is drawn or an end is dragged holds the point to that axis through
  // where it started, as in Blender; the next point starts free.
  const [tapeAxisLock, setTapeAxisLockState] = useState<{ axis: AxisLock; origin: { x: number; y: number; z: number } } | null>(null);
  const tapeAxisLockRef = useRef(tapeAxisLock);
  const setTapeAxisLock = useCallback((next: { axis: AxisLock; origin: { x: number; y: number; z: number } } | null) => {
    tapeAxisLockRef.current = next;
    setTapeAxisLockState(next);
  }, []);
  const tapePointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const [bodyDragAxisLock, setBodyDragAxisLock] = useState<AxisLock | null>(null);
  const notesRef = useRef(notes);
  const noteModeRef = useRef(noteMode);
  const rotationPivotRef = useRef<PivotPoint | null>(rotationPivot);
  const pivotPickModeRef = useRef(pivotPickMode);
  const imageCalibrationIdRef = useRef(imageCalibrationId);
  const onImageCalibrationPointRef = useRef(onImageCalibrationPoint);
  imageCalibrationIdRef.current = imageCalibrationId;
  onImageCalibrationPointRef.current = onImageCalibrationPoint;
  const layFlatPickModeRef = useRef(layFlatPickMode);
  layFlatPickModeRef.current = layFlatPickMode;
  const mateFacePickRef = useRef(mateFacePick);
  mateFacePickRef.current = mateFacePick;
  const mateFaceHoverRef = useRef<{ x: number; y: number } | null>(null);
  const mateFaceVerticesRef = useRef(new Map<string, Float32Array>());
  const matePointPickRef = useRef(matePointPick);
  matePointPickRef.current = matePointPick;
  const onMatePointPickRef = useRef(onMatePointPick);
  onMatePointPickRef.current = onMatePointPick;
  const matePointHoverRef = useRef<PointMark | null>(null);
  const paintPickRef = useRef(paintPick);
  paintPickRef.current = paintPick;
  const onPaintPickRef = useRef(onPaintPick);
  onPaintPickRef.current = onPaintPick;
  const onPaintColorPickRef = useRef(onPaintColorPick);
  onPaintColorPickRef.current = onPaintColorPick;
  const onPaintAngleStepRef = useRef(onPaintAngleStep);
  onPaintAngleStepRef.current = onPaintAngleStep;
  const onPaintLassoRef = useRef(onPaintLasso);
  onPaintLassoRef.current = onPaintLasso;
  const onPaintBrushRef = useRef(onPaintBrush);
  onPaintBrushRef.current = onPaintBrush;
  const onPaintResizeRef = useRef(onPaintResize);
  onPaintResizeRef.current = onPaintResize;
  // The brush and the circle show where they paint: a see-through ball in the paint's colour, as large as the patch,
  // on the body under the pointer (Discussion #1778). Where it cuts into the body is what a click or a line paints.
  const paintCursorRef = useRef<THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | null>(null);
  const paintCursorAtRef = useRef<{ x: number; y: number; pressure: number | null } | null>(null);
  const paintCursorFrameRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      // A frame still asked for when the view goes would place the cursor in a scene already let go.
      if (paintCursorFrameRef.current !== null) cancelAnimationFrame(paintCursorFrameRef.current);
      paintCursorFrameRef.current = null;
    },
    [],
  );
  // The height band shows as a see-through ring round the body at the pointer's height, as tall as the band.
  // Beside the pointer stands from where to where it reaches; with the pointer off the bodies, it shows at the height set in the panel.
  const paintBandRef = useRef<THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial> | null>(null);
  const paintBandReadoutRef = useRef<HTMLDivElement>(null);
  const placePaintCursor = useCallback((at: { x: number; y: number; pressure: number | null } | null) => {
    paintCursorAtRef.current = at;
    const state = threeRef.current;
    const paint = paintPickRef.current;
    if (!state) return;
    // While a fill is dragged, the areas it came over are lit on their own (paintFillDrag.ts).
    syncPaintFillPreview(state, paintBrushRef.current?.fill ? null : at, paint?.mode === "fill"
      ? { shapeIds: paint.shapeIds, color: paint.color ?? null, angle: paint.angle ?? PAINT_DEFAULT_ANGLE, shapes: shapesRef.current }
      : null);
    const cursor = paintCursorRef.current;
    const band = paintBandRef.current;
    const bandPick = at && paint?.mode === "height" ? pickPaintFace(state, paint.shapeIds, at.x, at.y) : null;
    const bandSet = paint?.mode === "height" && paint.bandFloor !== undefined ? paint.bandFloor + (paint.bandFrom ?? 0) + (paint.band ?? 1) / 2 : null;
    const bandLevel = bandPick ? bandPick.point.y : bandSet;
    const readout = paintBandReadoutRef.current;
    if (readout) {
      readout.hidden = !(bandPick && paint?.bandFloor !== undefined);
      if (at && bandPick && paint?.bandFloor !== undefined) {
        const view = state.renderer.domElement.getBoundingClientRect();
        const from = bandPick.point.y - (paint.band ?? 1) / 2 - paint.bandFloor;
        const shown = (level: number) => shownNumber(formatLengthMm(level, workspaceRef.current.accuracy, workspaceRef.current));
        readout.textContent = `${shown(from)} – ${shown(from + (paint.band ?? 1))} ${lengthDisplayUnit(workspaceRef.current).label}`;
        readout.style.left = `${at.x - view.left}px`;
        readout.style.top = `${at.y - view.top}px`;
      }
    }
    const box = new THREE.Box3();
    if (bandLevel !== null && paint) {
      // Round all the bodies the band would meet at that height.
      const half = (paint.band ?? 1) / 2;
      for (const id of paint.shapeIds) {
        const body = findShapeObject(state, id);
        if (!body) continue;
        const reach = new THREE.Box3().setFromObject(body);
        if (reach.min.y <= bandLevel + half && reach.max.y >= bandLevel - half) box.union(reach);
      }
    }
    if (bandLevel !== null && paint && !box.isEmpty()) {
      let ring = band;
      if (!ring) {
        ring = new THREE.Mesh(
          new THREE.CylinderGeometry(1, 1, 1, 96, 1, true),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
        );
        ring.name = "PaintBand";
        ring.renderOrder = 10;
        setObjectRenderLayer(ring, RENDER_LAYER_HELPERS);
        paintBandRef.current = ring;
      }
      if (ring.parent !== state.scene) state.scene.add(ring);
      const centre = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      ring.position.set(centre.x, bandLevel, centre.z);
      ring.scale.set((Math.hypot(size.x, size.z) / 2) * 1.04, Math.max(0.05, paint.band ?? 1), (Math.hypot(size.x, size.z) / 2) * 1.04);
      ring.material.color.set(paint.color ?? "#ffffff");
      ring.visible = true;
      state.needsRender = true;
    } else if (band?.visible) {
      band.visible = false;
      state.needsRender = true;
    }
    const balled = paint?.mode === "brush" || paint?.mode === "circle" || paint?.mode === "smooth";
    const axes = paint && paint.mode !== "pick" ? paintMirrorAxes({ mirrorX: paint.mirrorX === true, mirrorY: paint.mirrorY === true, mirrorZ: paint.mirrorZ === true }) : [];
    // With the mirror on, every tool that is clicked or drawn on the body shows where the other side is painted.
    const pointed = at && paint && (balled || (axes.length > 0 && (paint.mode === "fill" || paint.mode === "height"))) ? pickPaintFace(state, paint.shapeIds, at.x, at.y) : null;
    const pick = balled ? pointed : null;
    {
      const width = paint && balled
        ? (paint.mode === "brush" && paint.pressure !== false && at?.pressure != null ? pressureDiameter(paint.diameter ?? 1, at.pressure) : paint.diameter ?? 1)
        // A fill and a band have no size of their own: a small ball marks the place.
        : Math.max(0.6, state.camera instanceof THREE.OrthographicCamera ? (state.camera.top - state.camera.bottom) / state.camera.zoom / 60 : state.camera.position.distanceTo(new THREE.Vector3(pointed?.point.x ?? 0, pointed?.point.y ?? 0, pointed?.point.z ?? 0)) / 60);
      syncPaintMirrorPointers(state, pointed, paint && axes.length ? { shapes: shapesRef.current.filter((shape) => paint.shapeIds.includes(shape.id)), axes } : null, width / 2, paint?.mode === "smooth" ? "#ffffff" : paint?.color ?? "#ffffff");
    }
    if (!pick || !paint) {
      if (cursor?.visible) {
        cursor.visible = false;
        state.needsRender = true;
      }
      return;
    }
    let ball = cursor;
    if (!ball) {
      ball = new THREE.Mesh(
        new THREE.SphereGeometry(1, 32, 16),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false }),
      );
      ball.name = "PaintCursor";
      ball.renderOrder = 10;
      setObjectRenderLayer(ball, RENDER_LAYER_HELPERS);
      paintCursorRef.current = ball;
    }
    if (ball.parent !== state.scene) state.scene.add(ball);
    const diameter = paint.mode === "brush" && paint.pressure !== false && at?.pressure != null ? pressureDiameter(paint.diameter ?? 1, at.pressure) : paint.diameter ?? 1;
    ball.position.set(pick.point.x, pick.point.y, pick.point.z);
    ball.scale.setScalar(Math.max(0.05, diameter / 2));
    // The brush that smooths has no colour of its own.
    ball.material.color.set(paint.mode === "smooth" ? "#ffffff" : paint.color ?? "#ffffff");
    ball.visible = true;
    state.needsRender = true;
  }, []);
  // A height set in the panel shows at once, though a finger's last tap is still where the pointer was.
  useEffect(() => {
    if (paintPickRef.current?.mode === "height") paintCursorAtRef.current = null;
  }, [paintPick?.bandFrom]);
  // A new size, colour or mode shows on the ball at once; another tool or none takes it away.
  useEffect(() => {
    placePaintCursor(paintCursorAtRef.current);
  }, [paintPick?.angle, paintPick?.band, paintPick?.bandFloor, paintPick?.bandFrom, paintPick?.color, paintPick?.diameter, paintPick?.mode, paintPick?.shapeIds, paintPick?.mirrorX, paintPick?.mirrorY, paintPick?.mirrorZ, placePaintCursor]);
  // The mirrors through the painted bodies and the lines "Smooth borders" would lay belong to the tool as it is set and
  // to the bodies as they are: drawn again when either changes, a moment later, so a slider that is dragged stays quick.
  const paintGuideAxes = paintPick && paintPick.mode !== "pick" ? paintMirrorAxes({ mirrorX: paintPick.mirrorX === true, mirrorY: paintPick.mirrorY === true, mirrorZ: paintPick.mirrorZ === true }).join("") : "";
  const paintGuideSmooth = paintPick?.mode === "smooth" ? `${paintPick.smoothStrength}|${paintPick.smoothAngle}` : "";
  useEffect(() => {
    const paint = paintPickRef.current;
    if (!paint || (!paintGuideAxes && !paintGuideSmooth)) {
      syncPaintGuides(threeRef.current, null);
      return;
    }
    const draw = () => {
      const now = paintPickRef.current;
      if (!now) return;
      syncPaintGuides(threeRef.current, {
        shapes: shapesRef.current.filter((shape) => now.shapeIds.includes(shape.id)),
        axes: now.mode !== "pick" ? paintMirrorAxes({ mirrorX: now.mirrorX === true, mirrorY: now.mirrorY === true, mirrorZ: now.mirrorZ === true }) : [],
        smooth: now.mode === "smooth" ? { smoothStrength: now.smoothStrength ?? 0, smoothAngle: now.smoothAngle ?? 0 } : null,
      });
    };
    const timer = window.setTimeout(draw, paintGuideSmooth ? 60 : 0);
    return () => window.clearTimeout(timer);
  }, [paintGuideAxes, paintGuideSmooth, paintPick?.shapeIds, shapes]);
  useEffect(() => () => {
    syncPaintGuides(threeRef.current, null);
    syncPaintMirrorPointers(threeRef.current, null, null, 0, "#ffffff");
  }, []);
  // The fill's area belongs to the bodies as they are: painted, undone or changed otherwise, they are measured again
  // once the view has taken them over. The first time that is done as the tool opens, not under a moving pointer.
  useEffect(() => {
    if (paintPick?.mode !== "fill") return;
    const ids = paintPick.shapeIds;
    const timer = window.setTimeout(() => {
      preparePaintFillAreas(shapesRef.current.filter((shape) => ids.includes(shape.id)));
      if (paintCursorFrameRef.current === null) placePaintCursor(paintCursorAtRef.current);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [paintPick?.mode, paintPick?.shapeIds, placePaintCursor, shapes]);
  const paintToolOut = Boolean(paintPick);
  useEffect(() => {
    if (paintToolOut) return;
    forgetPaintFillAreas();
    // Opened again by a key, the tool waits for the pointer to move: it is not told where it went meanwhile.
    paintCursorAtRef.current = null;
  }, [paintToolOut]);
  useEffect(() => () => forgetPaintFillAreas(), []);
  // Under a pointer at rest the view can move too (the wheel, the view cube, keys): the fill's area is that of the place
  // a click would land on now.
  const paintFillViewRef = useRef({ world: new THREE.Matrix4(), projection: new THREE.Matrix4() });
  const followPaintFill = useCallback((state: ThreeState) => {
    if (paintPickRef.current?.mode !== "fill" || !paintCursorAtRef.current || paintCursorFrameRef.current !== null) return;
    const { world, projection } = paintFillViewRef.current;
    if (world.equals(state.camera.matrixWorld) && projection.equals(state.camera.projectionMatrix)) return;
    world.copy(state.camera.matrixWorld);
    projection.copy(state.camera.projectionMatrix);
    placePaintCursor(paintCursorAtRef.current);
  }, [placePaintCursor]);
  useEffect(() => () => {
    for (const ref of [paintCursorRef, paintBandRef] as const) {
      const mesh = ref.current;
      if (!mesh) continue;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      ref.current = null;
    }
  }, []);
  // Ctrl (or Cmd) and the wheel make the brush or the circle larger or smaller instead of zooming; [ and ] do it a step at a time.
  // With the fill they change its angle (Discussion #3232). A pinch on a trackpad comes as a wheel with Ctrl too, without
  // the key: it goes on zooming there, as the fill is what the tool opens with.
  useEffect(() => {
    let ctrlDown = false;
    const noteCtrl = (event: KeyboardEvent) => {
      if (event.key === "Control") ctrlDown = event.type === "keydown";
    };
    const forgetCtrl = () => {
      ctrlDown = false;
    };
    // A notch of a mouse is one step; the small steps of a trackpad or a smooth wheel are added up to one.
    let turned = 0;
    const stepAngle = (event: WheelEvent) => {
      const delta = (event.deltaY || event.deltaX) * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 400 : 1);
      if (Math.abs(delta) >= 40) turned = 0;
      else {
        turned += delta;
        if (Math.abs(turned) < 40) return;
        turned = 0;
      }
      onPaintAngleStepRef.current?.(delta < 0 ? 1 : -1);
    };
    const sized = () => {
      const paint = paintPickRef.current;
      return Boolean(paint && (paint.mode === "brush" || paint.mode === "circle" || paint.mode === "smooth") && onPaintResizeRef.current);
    };
    const onWheel = (event: WheelEvent) => {
      const state = threeRef.current;
      const fill = paintPickRef.current?.mode === "fill" && Boolean(onPaintAngleStepRef.current);
      if (!state || !(event.ctrlKey || event.metaKey) || !(sized() || (fill && (ctrlDown || event.metaKey)))) return;
      if (!(event.target instanceof Node) || !state.renderer.domElement.parentElement?.contains(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (fill) {
        // What is lit while the fill is dragged was found with the angle it began with.
        if (!paintBrushRef.current) stepAngle(event);
        return;
      }
      const factor = Math.min(1.25, Math.max(0.8, Math.exp(-event.deltaY * 0.0015)));
      onPaintResizeRef.current?.(factor);
    };
    const onKey = (event: KeyboardEvent) => {
      // AltGr, which writes [ and ] on German and many other keyboards, comes to the page as Ctrl+Alt on Windows: only a
      // Ctrl without Alt is the browser's (Antigravity, round 20).
      if ((event.key !== "[" && event.key !== "]") || (event.ctrlKey && !event.altKey) || event.metaKey || !sized() || (isTypingTarget(event.target) && !isNonTextControl(event.target))) return;
      if (editorEditKeysHeld()) return;
      event.preventDefault();
      onPaintResizeRef.current?.(event.key === "]" ? 1.15 : 1 / 1.15);
    };
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("keydown", noteCtrl, true);
    window.addEventListener("keyup", noteCtrl, true);
    window.addEventListener("blur", forgetCtrl);
    return () => {
      window.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", noteCtrl, true);
      window.removeEventListener("keyup", noteCtrl, true);
      window.removeEventListener("blur", forgetCtrl);
    };
  }, []);
  // A brush line being drawn (Discussion #1778): the points it took over the body, and where they show in the view, each
  // with its width in pixels, for the line drawn over the view until it is laid.
  // With the circle, a press that is not dragged lays one round patch where it landed (`press`). So it does with the fill,
  // whose samples are one for every area the pointer came over (`fill`, paintFillDrag.ts).
  const paintBrushRef = useRef<{ mode: PaintToolMode | "pick"; pointerId: number; samples: PaintBrushSample[]; marks: Array<{ x: number; y: number; width: number }>; press?: LayFlatPick; fill?: PaintFillDrag } | null>(null);
  const [paintBrushMarks, setPaintBrushMarks] = useState<Array<{ x: number; y: number; width: number }> | null>(null);
  // The magnetic lasso being laid: its clicks and the line along the edges between them (paintMagnet.ts), and the line
  // ahead to the pointer. The view stays where it is meanwhile, as the clicks are places in it.
  const paintMagnetRef = useRef<PaintMagnetDraft | null>(null);
  const paintMagnetPressRef = useRef<Press | null>(null);
  // The view and the body the lasso's picture was taken of. Its clicks are pixels of that picture: once the camera
  // moved (view cube, keys, scroll bars, resize) or the body changed (undo, clear paint), they would land on another
  // place of the model, so the lasso is thrown away instead (Antigravity round 32).
  const paintMagnetViewRef = useRef<{ camera: THREE.Camera; world: THREE.Matrix4; projection: THREE.Matrix4; width: number; height: number; shapes: ReadonlySet<WorkplaneShape> } | null>(null);
  const [paintMagnetDraw, setPaintMagnetDraw] = useState<{ laid: string; ahead: string; anchors: Array<{ x: number; y: number }> } | null>(null);
  const showPaintMagnet = useCallback((draft: PaintMagnetDraft | null, pointer?: { x: number; y: number } | null) => {
    if (!draft || !draft.anchors.length) {
      setPaintMagnetDraw(null);
      return;
    }
    const line = magnetLine(draft, pointer, paintPickRef.current?.smooth ?? 0);
    const text = (points: Array<{ x: number; y: number }>) => points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
    setPaintMagnetDraw({ laid: text(line.laid), ahead: text(line.ahead), anchors: draft.anchors });
  }, []);
  /** Whether the lasso's picture no longer matches the view or the body (see paintMagnetViewRef). */
  const paintMagnetStale = useCallback((list: readonly WorkplaneShape[] = shapesRef.current) => {
    const taken = paintMagnetViewRef.current;
    const state = threeRef.current;
    if (!taken || !state) return true;
    const camera = state.camera;
    camera.updateMatrixWorld();
    const rect = state.renderer.domElement.getBoundingClientRect();
    return camera !== taken.camera
      || !camera.matrixWorld.equals(taken.world)
      || !camera.projectionMatrix.equals(taken.projection)
      || Math.abs(rect.width - taken.width) > 0.5
      || Math.abs(rect.height - taken.height) > 0.5
      || !samePaintedShapes(list, paintPickRef.current?.shapeIds ?? [], taken.shapes);
  }, []);
  const endPaintMagnet = useCallback((close: boolean) => {
    const draft = paintMagnetRef.current;
    const stale = draft !== null && paintMagnetStale();
    paintMagnetRef.current = null;
    paintMagnetViewRef.current = null;
    setPaintMagnetDraw(null);
    const state = threeRef.current;
    if (state) state.controls.enabled = true;
    if (!close || !draft || !state || stale) return;
    const outline = closeMagnet(draft, paintPickRef.current?.smooth ?? 0);
    const drawn = outline ? paintLassoInView(state, outline) : null;
    if (drawn) onPaintLassoRef.current?.({ ...drawn.view, cutAway: hasActiveClipping(state) }, drawn.outline);
  }, [paintMagnetStale]);
  const surfaceRegionDrawingRef = useRef(surfaceRegionDrawing);
  surfaceRegionDrawingRef.current = surfaceRegionDrawing;
  const onSurfaceRegionLassoRef = useRef(onSurfaceRegionLasso);
  onSurfaceRegionLassoRef.current = onSurfaceRegionLasso;
  // A lasso being drawn for the paint tool: its points in the view, from the press to where the pointer is. One drawn for
  // a surface texture's region keeps where the press landed on the face (`region`).
  const paintLassoRef = useRef<{ pointerId: number; points: Array<[number, number]>; region?: LayFlatPick } | null>(null);
  const [paintLassoPoints, setPaintLassoPoints] = useState<string | null>(null);
  const onInteractionActiveChangeRef = useRef(onInteractionActiveChange);
  onInteractionActiveChangeRef.current = onInteractionActiveChange;
  /**
   * Throws away a brush line or a lasso being drawn with the button held, painting nothing (Antigravity, round 27): the
   * press said the editor was busy, so this says it is free again, or undo, Escape and saving stayed blocked.
   */
  const dropPaintStroke = useCallback((which: "brush" | "lasso") => {
    const active = which === "brush" ? paintBrushRef.current : paintLassoRef.current;
    if (!active) return false;
    if (which === "brush") {
      if (paintBrushRef.current?.fill) {
        clearPaintFillDrag(threeRef.current);
        paintCursorAtRef.current = null;
      }
      paintBrushRef.current = null;
      setPaintBrushMarks(null);
    } else {
      paintLassoRef.current = null;
      setPaintLassoPoints(null);
    }
    const host = hostRef.current;
    if (host?.hasPointerCapture?.(active.pointerId)) host.releasePointerCapture(active.pointerId);
    const state = threeRef.current;
    if (state) state.controls.enabled = true;
    onInteractionActiveChangeRef.current?.(false);
    return true;
  }, []);
  // The tool closed or turned to another mode: a brush line or a magnetic lasso half drawn goes with it.
  useEffect(() => {
    if (paintBrushRef.current && paintBrushRef.current.mode !== paintPick?.mode) dropPaintStroke("brush");
    if (paintPick?.mode !== "magnet" && paintMagnetRef.current) endPaintMagnet(false);
  }, [dropPaintStroke, endPaintMagnet, paintPick?.mode]);
  // What a drag with the fill has lit shows the colour, the angle and the bodies it began with: with others it is thrown away.
  useEffect(() => {
    if (paintBrushRef.current?.fill) dropPaintStroke("brush");
  }, [dropPaintStroke, paintPick?.angle, paintPick?.color, paintPick?.shapeIds]);
  /** Lights up the areas a drag with the fill came over since the last time, in the frames that follow or (`all`) now. */
  const paintFillFrameRef = useRef<number | null>(null);
  const followPaintFillWay = useCallback((all = false) => {
    const [state, brush, paint] = [threeRef.current, paintBrushRef.current, paintPickRef.current];
    if (!state || !brush?.fill || paint?.mode !== "fill") return;
    const given = { shapeIds: paint.shapeIds, color: paint.color ?? null, angle: paint.angle ?? PAINT_DEFAULT_ANGLE, shapes: shapesRef.current };
    const done = followPaintFillDrag(state, brush.fill, given, brush.samples, all ? Number.POSITIVE_INFINITY : 10);
    if (done || paintFillFrameRef.current !== null) return;
    paintFillFrameRef.current = requestAnimationFrame(() => {
      paintFillFrameRef.current = null;
      followPaintFillWay();
    });
  }, []);
  useEffect(() => () => {
    if (paintFillFrameRef.current !== null) cancelAnimationFrame(paintFillFrameRef.current);
    paintFillFrameRef.current = null;
  }, []);
  // Another body to paint, or this one changed under the lasso (undo, clear paint): its clicks belong to the old picture.
  useEffect(() => {
    // `shapes` itself: shapesRef is brought up to date by an effect further down, after this one.
    if (paintMagnetRef.current && paintMagnetStale(shapes)) {
      // endPaintMagnet asks again with shapesRef; nothing is closed here, so only the clean-up counts.
      endPaintMagnet(false);
    }
  }, [endPaintMagnet, paintMagnetStale, paintPick?.shapeIds, shapes]);
  // The magnetic lasso's keys, ahead of the editor's: Enter closes it, Backspace takes the last click back, Escape throws it away.
  const magnetDrafting = paintMagnetDraw !== null;
  useEffect(() => {
    if (!magnetDrafting) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      const draft = paintMagnetRef.current;
      if (!draft || isTypingTarget(event.target) || editorKeysHeld()) return;
      if (event.key === "Enter" && draft.anchors.length >= 3) {
        event.preventDefault();
        event.stopPropagation();
        endPaintMagnet(true);
      } else if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        event.stopPropagation();
        const next = dropMagnetAnchor(draft);
        if (next.anchors.length) {
          paintMagnetRef.current = next;
          showPaintMagnet(next);
        } else {
          endPaintMagnet(false);
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        markEscapeHandled(event);
        endPaintMagnet(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [endPaintMagnet, magnetDrafting, showPaintMagnet]);
  // The tool closed or turned to another mode: a lasso half drawn goes with it.
  useEffect(() => {
    if (paintPick?.mode === "lasso" || surfaceRegionDrawing) return;
    dropPaintStroke("lasso");
  }, [dropPaintStroke, paintPick?.mode, surfaceRegionDrawing]);
  const cadFacePickRef = useRef(cadFacePick);
  cadFacePickRef.current = cadFacePick;
  const cadFaceHoverRef = useRef<number | null>(null);
  const notesVisibleRef = useRef(notesVisible);
  const noteOverlayRef = useRef<NoteOverlayState | null>(null);
  const noteDragRef = useRef<NoteDragState | null>(null);
  const noteClickSuppressedRef = useRef<string | null>(null);
  const tapeOverlayRef = useRef<TapeOverlayState | null>(null);
  const tapeIdRef = useRef(-1);
  const tapeShiftHintShownRef = useRef(false);
  if (tapeIdRef.current < 0) tapeIdRef.current = highestTapeIdNumber(tapeModel); // New ids count on from the kept measurements' (#881).
  const rulerDimensionOverlayRef = useRef<RulerDimensionOverlayState | null>(null);
  const cornerRulerModeRef = useRef(false);
  // Back from the sketch the square comes from the editor's memory; on opening the design, from what the design keeps (#829).
  const storedCornerRulers = useRef<CornerRulerInstance[] | null>(null);
  if (storedCornerRulers.current === null) {
    storedCornerRulers.current = toolMemory?.current.cornerRulers
      ?? readCornerRulers(projectId).map((ruler, index) => ({ ...ruler, id: `corner-ruler-${index + 1}` }));
  }
  const cornerRulerModelRef = useRef<CornerRulerInstance[]>(storedCornerRulers.current);
  const cornerRulerOverlayRef = useRef<CornerRulerOverlayState | null>(null);
  const cornerRulerIdRef = useRef(toolMemory?.current.cornerRulerId ?? storedCornerRulers.current.length);
  const cornerRulerDragRef = useRef<{ id: string; pointerId: number; heldBy: Element | null; moved: boolean; startCorner?: { x: number; y: number; z: number } } | null>(null);
  const cornerRulerArmDragRef = useRef<{ id: string; arm: CornerRulerAxis; pointerId: number; heldBy: Element | null; startLength?: number } | null>(null);
  const protractorOpenRef = useRef(false);
  const protractorModelRef = useRef<ProtractorModel>(EMPTY_PROTRACTOR);
  const protractorOverlayRef = useRef<ProtractorOverlayState | null>(null);
  const protractorIdRef = useRef(0);
  const rulerDuplicateDragRef = useRef<{ pointerId: number; heldBy: Element | null; rulerId: string; shapeId: string; baseAlong: number; planeY: number; sourceX: number; sourceZ: number } | null>(null);
  const alignModeRef = useRef(alignMode);
  const multiSelectRef = useRef(multiSelect);
  multiSelectRef.current = multiSelect;
  const onMultiSelectEndRef = useRef(onMultiSelectEnd);
  onMultiSelectEndRef.current = onMultiSelectEnd;
  const alignAnchorIdRef = useRef(alignAnchorId);
  const alignHandlesRef = useRef(alignHandles);
  const mirrorModeRef = useRef(mirrorMode);
  const mirrorAnchorIdRef = useRef(mirrorAnchorId);
  const modifierActiveRef = useRef(modifierActive);
  const modifierPreviewActiveRef = useRef(modifierPreviewActive);
  const modifierEdgesRef = useRef(modifierEdges);
  const modifierEdgePickOptionsRef = useRef({ onlyVisible: modifierOnlyVisibleEdges, alwaysIds: failedModifierEdgeIds });
  modifierEdgePickOptionsRef.current = { onlyVisible: modifierOnlyVisibleEdges, alwaysIds: failedModifierEdgeIds };
  const [hoverModifierEdgeId, setHoverModifierEdgeId] = useState<number | null>(null);
  const selectedIdsKeyRef = useRef(selectedIds.join("|"));
  const placementWorkplaneRef = useRef(placementWorkplane);
  const prepareNewShapeRef = useRef(prepareNewShape);
  prepareNewShapeRef.current = prepareNewShape;
  const cruiseAssetRef = useRef<ShapeAsset | null>(cruiseAsset);
  const carryIdsRef = useRef<string[] | null>(carryIds);
  carryIdsRef.current = carryIds;
  const onCarryDropRef = useRef(onCarryDrop);
  onCarryDropRef.current = onCarryDrop;
  // The parts as they stood when C picked them up: the preview turns and moves these.
  const carryStartRef = useRef<WorkplaneShape[]>([]);
  const pickPlacementSurfaceRef = useRef<((clientX: number, clientY: number, reverse: boolean, skip?: ReadonlySet<string>, faceCentre?: "always" | "near" | false) => {
    point: THREE.Vector3; normal: THREE.Vector3; workplane: PlacementWorkplane; shapeId: string;
  } | null) | null>(null);
  /** Alt held while a shape is placed by click: it goes where the pointer is, not to a face's middle (#823). */
  const cruiseFreeRef = useRef(false);
  /** Shift held while a shape is placed or carried onto a face: it goes into the face, its top flush with it (#940). */
  const cruiseSinkRef = useRef(false);
  const carryPointerRef = useRef<{ x: number; y: number } | null>(null);
  const cruisePreviewRef = useRef<{ object: THREE.Group; shape: WorkplaneShape } | null>(null);
  const cruisePointerRef = useRef<{ x: number; y: number } | null>(null);
  // A text is drawn with what is there when it is built: a font that arrives later - the Japanese
  // face a Japanese text fetches, after a reload too - would leave it with question marks, and
  // the 2D kernel arriving later would leave a name tag's wider layers as plain letters (#215).
  // The shapes on the plate and the ghost of a shape being placed are built again then.
  const [drawRound, setDrawRound] = useState(0);
  useEffect(() => onCustomFontsChanged(() => setDrawRound((round) => round + 1)), []);
  useEffect(() => onManifoldReady(() => setDrawRound((round) => round + 1)), []);
  useEffect(() => onLiblouisReady(() => setDrawRound((round) => round + 1)), []);
  // A plain group is merged into one body a moment after it last changed, and drawn again then (#1029).
  useEffect(() => onGroupDisplayReady(() => setDrawRound((round) => round + 1)), []);
  cruiseAssetRef.current = cruiseAsset;
  const projectNameRef = useRef(projectName);
  const projectIdRef = useRef(projectId);
  projectIdRef.current = projectId;
  const designViewRestoredRef = useRef(false);
  const workplaneModeRef = useRef(workplaneMode);
  const splitActiveRef = useRef(splitActive);
  const splitPlaneRef = useRef(splitPlane);
  placementWorkplaneRef.current = placementWorkplane;
  const workplaneHiddenRef = useRef(workplaneHidden);
  workplaneHiddenRef.current = workplaneHidden;
  const presentationPlatesRef = useRef(presentationPlates);
  presentationPlatesRef.current = presentationPlates;
  const presentationModeRef = useRef(presentationMode);
  presentationModeRef.current = presentationMode;
  // Ausgeblendet zeichnet die Szene nur die Grundplatte; Platzieren, Drehen
  // und Verschieben richten sich weiter nach der gesetzten Ebene.
  const drawnWorkplane = () => (workplaneHiddenRef.current ? horizontalPlacementWorkplane() : placementWorkplaneRef.current);
  workplaneModeRef.current = workplaneMode;
  const faceSketchPickRef = useRef(faceSketchPick);
  faceSketchPickRef.current = faceSketchPick;
  const onSketchFromFaceRef = useRef(onSketchFromFace);
  onSketchFromFaceRef.current = onSketchFromFace;
  const onToggleFaceSketchToolRef = useRef(onToggleFaceSketchTool);
  onToggleFaceSketchToolRef.current = onToggleFaceSketchTool;
  splitActiveRef.current = splitActive;
  const pickOnlyRef = useRef(pickOnly);
  pickOnlyRef.current = pickOnly;
  splitPlaneRef.current = splitPlane;
  const splitConnectorMarksRef = useRef(splitConnectorMarks);
  splitConnectorMarksRef.current = splitConnectorMarks;
  const splitStretchLengthRef = useRef(splitStretchLength);
  splitStretchLengthRef.current = splitStretchLength;
  const splitStretchFlippedRef = useRef(splitStretchFlipped);
  splitStretchFlippedRef.current = splitStretchFlipped;
  const onSplitPositionChangeRef = useRef(onSplitPositionChange);
  onSplitPositionChangeRef.current = onSplitPositionChange;
  const splitSurfacePickRef = useRef(splitSurfacePick);
  splitSurfacePickRef.current = splitSurfacePick;
  const onSplitSurfacePickRef = useRef(onSplitSurfacePick);
  onSplitSurfacePickRef.current = onSplitSurfacePick;
  const splitSpotPickRef = useRef(splitSpotPick);
  splitSpotPickRef.current = splitSpotPick;
  const onSplitSpotPickRef = useRef(onSplitSpotPick);
  onSplitSpotPickRef.current = onSplitSpotPick;
  const [splitPickOverFace, setSplitPickOverFace] = useState(false);
  const splitDragRef = useRef<SplitPlaneDragState | null>(null);
  // The knob of the free mold direction while it is dragged, and the newest preview and callback for the pointer handlers.
  const moldDragRef = useRef<{ pointerId: number; startDirection: [number, number, number]; moved?: boolean } | null>(null);
  // The `buttons` bit each pointer's drag began with (dragButtonBit): a drag whose pointerdown reported no button (a Mac
  // trackpad, Discussion #2838) is not ended by a move with buttons 0, one that did is (#1540).
  const dragButtonBitsRef = useRef<Map<number, number>>(new Map());
  const moldPreviewRef = useRef(moldPreview);
  moldPreviewRef.current = moldPreview;
  const onMoldDirectionDragRef = useRef(onMoldDirectionDrag);
  onMoldDirectionDragRef.current = onMoldDirectionDrag;
  const onMoldOpeningPickRef = useRef(onMoldOpeningPick);
  onMoldOpeningPickRef.current = onMoldOpeningPick;
  const [splitHandleState, setSplitHandleState] = useState<"hover" | "drag" | null>(null);
  // While the plane's arrow is dragged: where the pointer is and where the plane started, for the label that says how
  // far it has moved (Discussion #2282).
  const [splitDragReadout, setSplitDragReadout] = useState<{ x: number; y: number; startPosition: number } | null>(null);
  const perfRef = useRef({
    fps: 0,
    frameMs: 0,
    maxFrameMs: 0,
    frames: 0,
    lastSample: 0,
  });

  const selectedShape = useMemo(() => (selectedIds.length === 1 ? shapes.find((shape) => shape.id === selectedIds[0]) ?? null : null), [selectedIds, shapes]);
  // Pin for keeping the properties panel open on empty-space clicks (Discussion #3114).
  const [propertiesPinned, setPropertiesPinned] = useState(false);
  const propertiesPinnedRef = useRef(false);
  propertiesPinnedRef.current = propertiesPinned;
  useEffect(() => {
    setPropertiesPinned(readPropertiesPinned());
  }, []);
  const togglePropertiesPinned = useCallback(() => {
    const next = !propertiesPinnedRef.current;
    propertiesPinnedRef.current = next;
    setPropertiesPinned(next);
    writePropertiesPinned(next);
  }, []);
  const inspectorShown = Boolean(
    (selectedShape || (selectedIds.length > 1 && onSelectionHole && onSelectionColor && onSelectionLock))
    && !splitActive && !modifierActive && !tapeMode && !tapeDeleteMode && !tapeMoveMode && !tapeBarMode,
  );
  const inspectorShownRef = useRef(inspectorShown);
  inspectorShownRef.current = inspectorShown;
  const selectionToolOpenRef = useRef(selectionToolOpen);
  selectionToolOpenRef.current = selectionToolOpen;
  const onExitAlignOrMirrorRef = useRef(onExitAlignOrMirror);
  onExitAlignOrMirrorRef.current = onExitAlignOrMirror;
  const onEmptySpaceClickRef = useRef(onEmptySpaceClick);
  onEmptySpaceClickRef.current = onEmptySpaceClick;
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;
  const handleEmptySpaceClickRef = useRef<(gesture: EmptySpaceGesture) => void>(() => {});
  handleEmptySpaceClickRef.current = (gesture) => {
    onEmptySpaceClickRef.current?.();
    if (alignModeRef.current || mirrorModeRef.current) {
      onExitAlignOrMirrorRef.current?.();
    }
    const action = emptySpaceSelectionAction({
      pinned: propertiesPinnedRef.current,
      inspectorShown: inspectorShownRef.current,
      toolOpen: selectionToolOpenRef.current,
      gesture,
    });
    if (action === "clear") {
      onSelectShape(null);
      return;
    }
    onNoticeRef.current?.(t("status.propertiesPinnedKept"));
  };
  // Parts hanging on the pointer (C, or a custom shape from the library, #463) move on the screen only; their
  // measures and handles are worked out from where the parts stand in the design, so they would show at the old
  // place until the click sets the parts down. They stay out while the parts are carried.
  const carryActive = Boolean(carryIds?.length);
  // While a body or a handle is dragged, or parts are carried, the sleeve over a bent tube's segment is not drawn: it
  // is placed where the tube is saved, so it stood at the old place until the drop while the tube moved on screen
  // (#2434).
  const [segmentPaused, setSegmentPaused] = useState(false);
  useEffect(() => {
    syncBentTubeSegment(threeRef.current, selectedShape, segmentPaused || carryActive ? null : bentTubeSegment);
  }, [bentTubeSegment, carryActive, segmentPaused, selectedShape]);
  // Every drag ends with the pointer let go, wherever that is: a drag whose own end is never reached (the handles
  // unmounted mid-drag, the capture lost and the button let go outside the viewport) would keep the sleeve off.
  // Only the pointer doing the drag counts: a second finger or pen let go elsewhere must not bring it back mid-drag.
  useEffect(() => {
    if (!segmentPaused) return;
    const resume = (event: PointerEvent) => {
      const activeId = dragRef.current?.pointerId ?? transformRef.current?.pointerId;
      if (activeId !== undefined && event.pointerId !== activeId) return;
      setSegmentPaused(false);
    };
    window.addEventListener("pointerup", resume, true);
    window.addEventListener("pointercancel", resume, true);
    return () => {
      window.removeEventListener("pointerup", resume, true);
      window.removeEventListener("pointercancel", resume, true);
    };
  }, [segmentPaused]);
  const outlineSelectionIds = useCallback(
    (ids = selectedIdsRef.current) => (
      workplaneModeRef.current || splitActiveRef.current || (modifierActiveRef.current && !modifierPreviewActiveRef.current) ? [] : ids
    ),
    [],
  );
  // Read from the ref: handlers made earlier keep this function, and must see the parts being carried too.
  const renderSelectionIds = useCallback(
    (ids = selectedIdsRef.current) => (carryIdsRef.current?.length ? [] : outlineSelectionIds(ids)),
    [outlineSelectionIds],
  );
  /** The bodies drawn with the selection outline: the selection, or what is picked in pick-only mode. */
  const shapeOutlineIds = useCallback(
    (ids = selectedIdsRef.current) => pickOnlyRef.current?.ids ?? outlineSelectionIds(ids),
    [outlineSelectionIds],
  );
  /**
   * Die ausgewaehlten Formen, solange gerade nichts anderes den Bildschirm
   * belegt - siehe layerling-lineal.md. Mehrere zaehlen zusammen wie ein
   * Koerper: gemessen wird ihre gemeinsame Umrissbox, wie in similar tools.
   */
  const originDimensionShapeFor = useCallback(
    (shapesList: WorkplaneShape[], ids = selectedIdsRef.current) => {
      if (!originDimensionsEnabledRef.current) return null;
      const rendered = renderSelectionIds(ids);
      if (rendered.length === 0) return null;
      if (alignModeRef.current || mirrorModeRef.current) return null;
      if (tapeModeRef.current || tapeDeleteModeRef.current || tapeMoveModeRef.current || tapeBarModeRef.current) return null;
      if (transformRef.current || dragRef.current) return null;
      const wanted = new Set(rendered);
      const selected = shapesList.filter((shape) => wanted.has(shape.id) && !shape.hidden);
      return selected.length ? selected : null;
    },
    [renderSelectionIds],
  );

  // The edge lines are built when the edges or their states change; the pointer moving onto
  // another edge only swaps the hover lines (thousands of edges on a mesh body).
  const hoverModifierEdgeIdRef = useRef(hoverModifierEdgeId);
  hoverModifierEdgeIdRef.current = hoverModifierEdgeId;
  useEffect(() => {
    modifierEdgesRef.current = modifierEdges;
    rebuildModifierEdges(threeRef.current, modifierEdges, selectedModifierEdgeIds, modifierPreviewActive, hoverModifierEdgeIdRef.current, modifierHighlightedEdgeIds, failedModifierEdgeIds, modifierOnlyVisibleEdges);
  }, [failedModifierEdgeIds, modifierEdges, modifierHighlightedEdgeIds, modifierOnlyVisibleEdges, modifierPreviewActive, selectedModifierEdgeIds]);
  useEffect(() => {
    setModifierEdgeHover(threeRef.current, modifierEdgesRef.current, hoverModifierEdgeId, selectedModifierEdgeIds, modifierPreviewActive, failedModifierEdgeIds);
    // Only the pointer: everything else rebuilds the lines (and the hover with them) above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoverModifierEdgeId]);

  const resolvedThemeRef = useRef(resolvedTheme);
  resolvedThemeRef.current = resolvedTheme;
  const themePaletteRef = useRef(appThemePalette(themePreference));
  themePaletteRef.current = appThemePalette(themePreference);

  const clearMoveDimensions = useCallback(() => {
    moveDimensionSessionRef.current = null;
    moveDimensionOverlayRef.current = null;
    setMoveDimensionOverlay(null);
    if (threeRef.current) {
      syncMoveDimensionWorldLines(threeRef.current, null, resolvedThemeRef.current);
    }
  }, []);

  useEffect(() => {
    const applyStoredPreference = () => {
      const enabled = readMoveDimensionsEnabled();
      moveDimensionsEnabledRef.current = enabled;
      setMoveDimensionsEnabled(enabled);
      if (!enabled) {
        clearMoveDimensions();
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === MOVE_DIMENSIONS_ENABLED_STORAGE_KEY) {
        applyStoredPreference();
      }
    };
    const handlePreference = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string }>).detail;
      if (!detail?.key || detail.key === MOVE_DIMENSIONS_ENABLED_STORAGE_KEY) {
        applyStoredPreference();
      }
    };
    applyStoredPreference();
    window.addEventListener("storage", handleStorage);
    window.addEventListener(EDITOR_VIEW_PREFERENCE_EVENT, handlePreference);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(EDITOR_VIEW_PREFERENCE_EVENT, handlePreference);
    };
  }, [clearMoveDimensions]);

  const changeMoveDimensionsEnabled = useCallback((enabled: boolean) => {
    moveDimensionsEnabledRef.current = enabled;
    setMoveDimensionsEnabled(enabled);
    writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
    if (!enabled) {
      clearMoveDimensions();
    }
  }, [clearMoveDimensions]);

  const clearOriginDimensions = useCallback(() => {
    originDimensionOverlayRef.current = null;
    setOriginDimensionOverlay(null);
    if (threeRef.current) {
      syncOriginDimensionWorldLines(threeRef.current, null, resolvedThemeRef.current);
    }
  }, []);

  /** Beim Wiedereinschalten soll eine bereits ausgewaehlte Form sofort wieder ihre Bemassung zeigen, nicht erst bei der naechsten Auswahl. */
  const refreshOriginDimensions = useCallback(() => {
    if (!threeRef.current) return;
    syncOriginDimensionOverlay(
      threeRef.current,
      originDimensionShapeFor(shapesRef.current),
      placementWorkplaneRef.current,
      workspaceRef.current,
      workspaceRef.current.accuracy,
      resolvedThemeRef.current,
      originDimensionOverlayRef,
      setOriginDimensionOverlay,
    );
    threeRef.current.needsRender = true;
  }, [originDimensionShapeFor]);

  useEffect(() => {
    const applyStoredPreference = () => {
      const enabled = readOriginDimensionsEnabled();
      originDimensionsEnabledRef.current = enabled;
      setOriginDimensionsEnabled(enabled);
      if (!enabled) {
        clearOriginDimensions();
      } else {
        refreshOriginDimensions();
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY) {
        applyStoredPreference();
      }
    };
    const handlePreference = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string }>).detail;
      if (!detail?.key || detail.key === ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY) {
        applyStoredPreference();
      }
    };
    applyStoredPreference();
    window.addEventListener("storage", handleStorage);
    window.addEventListener(EDITOR_VIEW_PREFERENCE_EVENT, handlePreference);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(EDITOR_VIEW_PREFERENCE_EVENT, handlePreference);
    };
  }, [clearOriginDimensions, refreshOriginDimensions]);

  useEffect(() => {
    const syncStartPerspective = () => setStartInPerspective(readStartInPerspective());
    const syncStartView = () => setHasStartView(readStartView() !== null);
    const handlePreference = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string }>).detail;
      if (!detail?.key || detail.key === START_IN_PERSPECTIVE_STORAGE_KEY) syncStartPerspective();
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === START_IN_PERSPECTIVE_STORAGE_KEY) syncStartPerspective();
      if (event.key === null || event.key === START_VIEW_STORAGE_KEY) syncStartView();
    };
    window.addEventListener(EDITOR_VIEW_PREFERENCE_EVENT, handlePreference);
    window.addEventListener(START_VIEW_CHANGED_EVENT, syncStartView);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(EDITOR_VIEW_PREFERENCE_EVENT, handlePreference);
      window.removeEventListener(START_VIEW_CHANGED_EVENT, syncStartView);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const changeStartInPerspective = useCallback((perspective: boolean) => {
    setStartInPerspective(perspective);
    writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, perspective);
  }, []);

  const changeOriginDimensionsEnabled = useCallback((enabled: boolean) => {
    originDimensionsEnabledRef.current = enabled;
    setOriginDimensionsEnabled(enabled);
    writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
    if (!enabled) {
      clearOriginDimensions();
    } else {
      refreshOriginDimensions();
    }
  }, [clearOriginDimensions, refreshOriginDimensions]);

  /** A typed way up or down for what the lift arrow just moved (#979); minus goes down. */
  const commitLiftDimension = useCallback(
    (rawValue: string) => {
      const session = moveDimensionSessionRef.current;
      const lift = session?.lift;
      const typed = parseMeasureMm(rawValue);
      if (!session || !lift || !Number.isFinite(typed) || lift.items.some((item) => shapesRef.current.find((entry) => entry.id === item.id)?.locked)) {
        return;
      }
      // No body goes below the lowest or above the highest elevation the lift arrow allows.
      let minimum = -Infinity;
      let maximum = Infinity;
      if (Math.abs(lift.axis.y) > 1e-6) {
        lift.items.forEach((item) => {
          const bottom = item.centerY - item.height / 2;
          const low = (MIN_ELEVATION - bottom) / lift.axis.y;
          const high = (MAX_ELEVATION - bottom) / lift.axis.y;
          minimum = Math.max(minimum, Math.min(low, high));
          maximum = Math.min(maximum, Math.max(low, high));
        });
      }
      lift.delta = clamp(typed, minimum, maximum);

      onInteractionActiveChange?.(true);
      lift.items.forEach((item) => {
        const centerY = item.centerY + lift.axis.y * lift.delta;
        onUpdateShape(item.id, {
          x: cleanNearZero(item.centerX + lift.axis.x * lift.delta, 0.0005),
          z: cleanNearZero(item.centerZ + lift.axis.z * lift.delta, 0.0005),
          elevation: cleanNearZero(clamp(centerY - item.height / 2, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
        });
      });
      onInteractionActiveChange?.(false);
      if (threeRef.current) {
        syncMoveDimensionOverlay(
          threeRef.current,
          session,
          moveDimensionOverlayRef,
          setMoveDimensionOverlay,
          workspaceRef.current.accuracy,
          resolvedThemeRef.current,
        );
        threeRef.current.needsRender = true;
      }
    },
    [onInteractionActiveChange, onUpdateShape],
  );

  const commitMoveDimension = useCallback(
    (axis: MoveDimensionAxis, rawValue: string) => {
      if (axis === "lift") {
        commitLiftDimension(rawValue);
        return;
      }
      const session = moveDimensionSessionRef.current;
      // A typed Y move counts towards the back (#182); inside it moves along minus z.
      const typed = parseMeasureMm(rawValue);
      const value = axis === "z" ? insideZ(typed) : typed;
      if (!session || !Number.isFinite(value) || session.items.some((item) => shapesRef.current.find((entry) => entry.id === item.id)?.locked)) {
        return;
      }

      const workspaceNow = workspaceRef.current;
      const starts = session.items.map((item) => axis === "x" ? item.startX : item.startZ);
      const nextValue = typedMoveDelta(value, starts);
      if (axis === "x") {
        session.deltaX = nextValue;
      } else {
        session.deltaZ = nextValue;
      }

      onInteractionActiveChange?.(true);
      session.items.forEach((item) => {
        onUpdateShape(item.id, {
          x: item.startX + session.deltaX,
          z: item.startZ + session.deltaZ,
        });
      });
      onInteractionActiveChange?.(false);
      if (threeRef.current) {
        syncMoveDimensionOverlay(
          threeRef.current,
          session,
          moveDimensionOverlayRef,
          setMoveDimensionOverlay,
          workspaceNow.accuracy,
          resolvedThemeRef.current,
        );
        threeRef.current.needsRender = true;
      }
    },
    [commitLiftDimension, onInteractionActiveChange, onUpdateShape],
  );

  // The arrow keys show their way in the movement dimensions as a drag does, added up over the
  // steps until something else is picked or dragged; the numbers can then be typed (Discussion #1289).
  // Called before the move, while shapesRef still holds where the bodies start.
  useEffect(() => {
    window.layerlingKeyboardMove = (ids, translation, rise, up) => {
      const state = threeRef.current;
      if (!state || !ids.length || !moveDimensionsEnabledRef.current || workplaneModeRef.current || splitActiveRef.current) return;
      const shapes = shapesRef.current;
      const workplane = placementWorkplaneRef.current;
      // Along a tilted shape's own axes the steps leave the workplane: its dimensions would not tell the way.
      if (up && Math.abs(up.x * workplane.normal.x + up.y * workplane.normal.y + up.z * workplane.normal.z) < 1 - 1e-6) {
        clearMoveDimensions();
        return;
      }
      const current = moveDimensionSessionRef.current;
      const continues = (itemIds: string[]) => Boolean(current?.keyboard)
        && itemIds.length === ids.length
        && itemIds.every((id, index) => id === ids[index]);
      const starts = ids.flatMap((id) => {
        const entry = shapes.find((shape) => shape.id === id);
        return entry ? [entry] : [];
      });
      if (rise) {
        const axis = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z).normalize();
        const amount = axis.dot(new THREE.Vector3(translation.x, translation.y, translation.z));
        if (current?.lift && continues(current.lift.items.map((item) => item.id))) {
          current.lift.delta += amount;
        } else {
          const frame = selectionFrameForShapes(shapes, ids, workplane);
          if (!frame) return;
          const session = liftMoveDimensionSession(
            state,
            { selectionFrame: frame, items: starts.map(transformDragItem) },
            axis,
          );
          session.active = false;
          session.keyboard = true;
          if (session.lift) session.lift.delta = amount;
          moveDimensionSessionRef.current = session;
        }
      } else {
        // As with a drag, only on a workplane that lies flat with its axes along X and Y.
        const flat = Math.abs(workplane.normal.y - 1) < 1e-6
          && Math.abs(workplane.xAxis.x - 1) < 1e-6
          && Math.abs(workplane.zAxis.z - 1) < 1e-6;
        if (!flat) {
          clearMoveDimensions();
          return;
        }
        if (current && !current.lift && continues(current.items.map((item) => item.id))) {
          current.deltaX += translation.x;
          current.deltaZ += translation.z;
        } else {
          const frame = selectionFrameForShapes(shapes, ids, workplane);
          if (!frame) return;
          const anchor = moveDimensionAnchorForCamera(state, frame);
          moveDimensionSessionRef.current = {
            active: false,
            keyboard: true,
            originX: anchor.x,
            originZ: anchor.z,
            planeY: anchor.y,
            deltaX: translation.x,
            deltaZ: translation.z,
            items: starts.map((entry) => ({ id: entry.id, startX: entry.x, startZ: entry.z })),
          };
        }
      }
      syncMoveDimensionOverlay(
        state,
        moveDimensionSessionRef.current,
        moveDimensionOverlayRef,
        setMoveDimensionOverlay,
        workspaceRef.current.accuracy,
        resolvedThemeRef.current,
      );
      state.needsRender = true;
    };
    return () => {
      delete window.layerlingKeyboardMove;
    };
  }, [clearMoveDimensions]);

  // The way shown is true only while the bodies stand where it ends: once it is undone, or they were moved otherwise,
  // it goes. Before the page is drawn and before the next key, so a running arrow key never meets an older state.
  useLayoutEffect(() => {
    const session = moveDimensionSessionRef.current;
    if (session && !session.active && !moveDimensionHolds(session, shapes)) clearMoveDimensions();
  }, [clearMoveDimensions, shapes]);

  const rememberResizeAnchor = useCallback((shapeId: string, kind: TransformHandleKind, handleKey: string) => {
    if (kind === "scale") {
      const signs = resizeSignsForHandle(handleKey);
      if (signs.x || signs.z) {
        lastResizeAnchorRef.current = { shapeId, handleKey, signs, pressedY: null };
      }
      return;
    }
    // The slope's dot changes no size: it leaves the anchor of the last resize as it was.
    if (handleKey === "slope-end" || handleKey === "narrow-end" || handleKey.startsWith("corner-radius") || handleKey === "end-radius" || handleKey.startsWith("bulge-") || isBentTubeEndKey(handleKey)) return;
    if (kind === "height") {
      lastResizeAnchorRef.current = {
        shapeId,
        handleKey,
        signs: { x: 0, z: 0 },
        pressedY: handleKey === "bottom-height" ? "bottom" : "top",
      };
    }
  }, []);

  useLayoutEffect(() => {
    const nextKey = workspaceSettingsKey ?? null;
    if (workspaceSettingsKeyRef.current !== nextKey) {
      workspaceSettingsKeyRef.current = nextKey;
      lastWorkspaceSettingsSyncRef.current = "";
    }
    const shouldUseSavedDefault = nextKey === "local-workplane" || (initialSnap === undefined && initialWorkspace === undefined);
    const savedDefault = shouldUseSavedDefault ? readSavedWorkspaceDefault(nextKey) : null;
    const nextWorkspace = savedDefault?.workspace ?? normalizeWorkspaceSettings(initialWorkspace);
    // Settings saved before the inch steps existed pair Imperial with a
    // millimetre step, which the unit's own list does not offer.
    const nextSnap = snapGridForUnits(nextWorkspace.units, savedDefault?.snap ?? normalizeSnapGrid(initialSnap, DEFAULT_SNAP_GRID));
    const nextFingerprint = workplaneSettingsFingerprint(nextWorkspace, nextSnap);
    // Prop hydration must not echo back to the parent. Parent persistence creates
    // new object references even when the values are unchanged, which previously
    // caused this effect and its callback effect to update each other indefinitely.
    lastWorkspaceSettingsSyncRef.current = nextFingerprint;
    pendingWorkspaceHydrationFingerprintRef.current = nextFingerprint;
    snapRef.current = nextSnap;
    workspaceRef.current = nextWorkspace;
    setMeasureUnit(nextWorkspace);
    if (threeRef.current) {
      rebuildWorkplane(threeRef.current, workspaceAtDetail(nextWorkspace, detailRef.current), resolvedThemeRef.current, drawnWorkplane(), projectNameRef.current, (index) => plateLabel(nextWorkspace, index));
      constrainCamera(threeRef.current, nextWorkspace);
      threeRef.current.needsRender = true;
    }
    setSnap((current) => (current === nextSnap ? current : nextSnap));
    setWorkspace((current) => (
      workplaneSettingsFingerprint(current, nextSnap) === nextFingerprint ? current : nextWorkspace
    ));
  }, [initialSnap, initialWorkspace, workspaceSettingsKey]);

  useEffect(() => {
    const normalizedWorkspace = normalizeWorkspaceSettings(workspace);
    const normalizedSnap = normalizeSnapGrid(snap, DEFAULT_SNAP_GRID);
    const fingerprint = workplaneSettingsFingerprint(normalizedWorkspace, normalizedSnap);
    const hydrationDecision = workspaceHydrationSyncDecision(pendingWorkspaceHydrationFingerprintRef.current, fingerprint);
    pendingWorkspaceHydrationFingerprintRef.current = hydrationDecision.pendingFingerprint;
    if (!hydrationDecision.shouldSync) {
      return;
    }
    if (lastWorkspaceSettingsSyncRef.current === fingerprint) {
      return;
    }
    lastWorkspaceSettingsSyncRef.current = fingerprint;
    onWorkspaceSettingsChange?.({ workspace: normalizedWorkspace, snap: normalizedSnap });
  }, [onWorkspaceSettingsChange, snap, workspace]);

  /**
   * Snap grid picked from a control, as opposed to hydrated from the project.
   *
   * The effect above suppresses one sync after hydration so the freshly loaded
   * settings are not echoed straight back. On mount that suppression is armed
   * but never spent, because `snap` is already seeded from `initialSnap` and
   * hydration therefore changes no state and never triggers the effect. The
   * first choice a user made was swallowed with it, leaving the editor — and
   * the project file — on the previous grid until some unrelated change
   * happened to clear the guard. A choice is never a hydration echo, so
   * disarm the guard before recording it.
   */
  const chooseSnapGrid = useCallback<Dispatch<SetStateAction<GridSize>>>((value) => {
    pendingWorkspaceHydrationFingerprintRef.current = null;
    setSnap(value);
  }, []);
  /** The unit switch beside the snap grid: as the settings change the unit, the grid and the snap step follow (#422). */
  const changeUnits = useCallback((units: string) => {
    pendingWorkspaceHydrationFingerprintRef.current = null;
    setWorkspace((current) => workspaceForUnits(current, units));
    setSnap((current) => snapGridForUnits(units, current));
  }, []);
  /**
   * What the settings window and the "Save as default" button change: a choice, so never a hydration
   * echo either. Without disarming the guard the first change after the parent had handed the settings
   * back was swallowed, and the editor kept the old ones: a second "Save as default", or "Reset defaults",
   * did not reach the next new shape (#483).
   */
  const changeWorkspace = useCallback<Dispatch<SetStateAction<WorkspaceSettings>>>((value) => {
    pendingWorkspaceHydrationFingerprintRef.current = null;
    setWorkspace((current) => {
      const next = typeof value === "function" ? value(current) : value;
      // A saved default or a profile read a while ago does not put back what the browser has since chosen (#2902).
      return next === current ? current : { ...next, ...readViewHabits() };
    });
  }, []);
  // This tab (StartPageSettings, backup restore, server default) or another tab changed how flush faces are drawn or whether the view cube locks (#2902).
  useEffect(() => {
    let previousHabits = readViewHabits();
    const syncViewHabits = () => {
      const habits = readViewHabits();
      const patch = viewHabitPatch(previousHabits, habits);
      previousHabits = habits;
      changeWorkspace((current) => (
        Object.entries(patch).every(([name, value]) => current[name as keyof typeof patch] === value) ? current : { ...current, ...patch }
      ));
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== VIEW_HABITS_STORAGE_KEY && event.key !== WORKSPACE_DEFAULT_STORAGE_KEY) return;
      syncViewHabits();
    };
    window.addEventListener(VIEW_HABITS_CHANGED_EVENT, syncViewHabits);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(VIEW_HABITS_CHANGED_EVENT, syncViewHabits);
      window.removeEventListener("storage", handleStorage);
    };
  }, [changeWorkspace]);
  /** Something switched on in the settings window is wanted: the detail level does not keep it away. */
  const changeWorkspaceInSettings = useCallback<Dispatch<SetStateAction<WorkspaceSettings>>>((value) => {
    const before = workspaceRef.current;
    const after = typeof value === "function" ? value(before) : value;
    if (after.showAxes && !before.showAxes) setDetail("editor", "axes", true);
    if (after.showGrid && !before.showGrid) {
      setDetail("editor", "grid", true);
      setDetail("sketch", "grid", true);
    }
    if (after.showPlateLabels && !before.showPlateLabels) setDetail("editor", "plateLabels", true);
    if (after.dimensionsAlwaysVisible && !before.dimensionsAlwaysVisible) setDetail("editor", "dimensions", true);
    changeWorkspace(value);
  }, [changeWorkspace]);
  /** Same as the grid: switched from the snap menu, so never a hydration echo. */
  const changeObjectSnap = useCallback((objectSnap: boolean) => {
    pendingWorkspaceHydrationFingerprintRef.current = null;
    setWorkspace((current) => ({ ...current, objectSnap }));
  }, []);
  const changeSnapHighlight = useCallback((snapHighlight: boolean) => {
    pendingWorkspaceHydrationFingerprintRef.current = null;
    setWorkspace((current) => ({ ...current, snapHighlight }));
  }, []);

  const makeWorkspaceDefault = useCallback(() => {
    const normalizedWorkspace = normalizeWorkspaceSettings(workspace);
    const normalizedSnap = normalizeSnapGrid(snap, DEFAULT_SNAP_GRID);
    // Project persistence below is still attempted if browser storage is unavailable.
    saveWorkspaceDefault(normalizedWorkspace, normalizedSnap);
    onWorkspaceSettingsChange?.({ workspace: normalizedWorkspace, snap: normalizedSnap });
  }, [onWorkspaceSettingsChange, snap, workspace]);

  useEffect(() => {
    const openWorkspaceSettings = () => setSettingsOpen(true);
    window.addEventListener("layerling:open-workspace-settings", openWorkspaceSettings);
    return () => window.removeEventListener("layerling:open-workspace-settings", openWorkspaceSettings);
  }, []);

  // A ruler's scale follows the unit (#500): it is read when the ruler is built, so it is set before the build and
  // the rulers are built again when the unit changes.
  const inchScale = workspace.units === "Imperial";
  setRulerInchScale(inchScale);
  useEffect(() => {
    if (!threeRef.current) return;
    rebuildShapes(threeRef.current, shapesRef.current, shapeOutlineIds(), modifierActiveRef.current, placementWorkplaneRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inchScale]);

  // "Show texture clearly" (Discussion #1972): while the texture card is open, the one selected, textured body is drawn in
  // a plain grey. The switch is the view's own and changes nothing in the project; it ends with the card or the selection.
  const [surfaceTextureLook, setSurfaceTextureLook] = useState(false);
  const textureLookShapeId = surfaceTextureLook && surfaceTextureOpen && selectedShape?.surfaceTexture ? selectedShape.id : null;
  useEffect(() => {
    if (!textureLookShapeId) setSurfaceTextureLook(false);
  }, [textureLookShapeId]);
  useEffect(() => {
    if (setTextureLookShape(textureLookShapeId) && threeRef.current) {
      rebuildShapes(threeRef.current, shapesRef.current, shapeOutlineIds(), modifierActiveRef.current, placementWorkplaneRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textureLookShapeId]);
  // The view that goes away takes the look with it.
  useEffect(() => () => void setTextureLookShape(null), []);

  useEffect(() => {
    shapesRef.current = shapes;
    if (prevShapesForColorPreviewRef.current !== shapes) {
      prevShapesForColorPreviewRef.current = shapes;
      previewShapeColor(null);
      setShapeColorPreview(threeRef.current, null, shapes);
    }
    const shownShapes = fontPreview ? shapes.map((shape) => (shape.id === fontPreview.id && shape.kind === "text" ? { ...shape, font: fontPreview.font } : shape)) : shapes;
    rebuildShapes(
      threeRef.current,
      shownShapes,
      shapeOutlineIds(),
      modifierActiveRef.current,
      placementWorkplaneRef.current,
    );
    refreshDragPreviewObjects(threeRef.current, dragRef.current);
    if (threeRef.current) {
      syncTransformOverlay(
        threeRef.current,
        previewShapesForDrag(shapes, dragRef.current),
        renderSelectionIds(),
        transformOverlayRef,
        setTransformOverlay,
        workspaceRef.current.accuracy,
        Boolean(transformRef.current || dragRef.current),
        false,
        placementWorkplaneRef.current,
        resolvedThemeRef.current,
        workspaceRef.current.dimensionsAlwaysVisible,
        handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
      );
      syncAlignOverlay(threeRef.current, alignReferenceShapesRef.current, selectedIdsRef.current, alignModeRef.current, alignAnchorIdRef.current, alignHandlesRef.current, alignOverlayRef, setAlignOverlay);
      syncMirrorOverlay(threeRef.current, mirrorReferenceShapesRef.current, selectedIdsRef.current, mirrorModeRef.current, mirrorAnchorIdRef.current, mirrorOverlayRef, setMirrorOverlay);
      syncRulerDimensionOverlay(threeRef.current, shapes, rulerDimensionOverlayRef, setRulerDimensionOverlay, workspaceRef.current.accuracy);
      syncCornerRulerToolOverlay(threeRef.current, cornerRulerModelRef.current, shapes, selectedIdsRef.current, cornerRulerOverlayRef, setCornerRulerOverlay, workspaceRef.current.accuracy, resolvedThemeRef.current);
      syncOriginDimensionOverlay(
        threeRef.current,
        originDimensionShapeFor(shapes),
        placementWorkplaneRef.current,
        workspaceRef.current,
        workspaceRef.current.accuracy,
        resolvedThemeRef.current,
        originDimensionOverlayRef,
        setOriginDimensionOverlay,
      );
      syncPinnedSizeOverlay(threeRef.current, shapes, placementWorkplaneRef.current, workspaceRef.current.accuracy, pinnedSizeOverlayRef, setPinnedSizeOverlay);
      syncUnselectedPivotsOverlay(threeRef.current, shapes, selectedIdsRef.current, !presentationModeRef.current && notesVisibleRef.current && detailRef.current.referencePoints, unselectedPivotsOverlayRef, setUnselectedPivotsOverlay);
      syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current, Boolean(dragRef.current || transformRef.current));
      threeRef.current.needsRender = true;
    }
  }, [shapes, drawRound, fontPreview]);

  useEffect(() => {
    alignReferenceShapesRef.current = alignReferenceShapes;
    if (threeRef.current) {
      syncAlignOverlay(threeRef.current, alignReferenceShapes, selectedIdsRef.current, alignModeRef.current, alignAnchorIdRef.current, alignHandlesRef.current, alignOverlayRef, setAlignOverlay);
      syncMirrorOverlay(threeRef.current, mirrorReferenceShapesRef.current, selectedIdsRef.current, mirrorModeRef.current, mirrorAnchorIdRef.current, mirrorOverlayRef, setMirrorOverlay);
      threeRef.current.needsRender = true;
    }
  }, [alignReferenceShapes]);

  // Without this the mirror arrows keep measuring the shapes the viewport
  // was mounted with - anything added later has no frame and no arrows.
  useEffect(() => {
    mirrorReferenceShapesRef.current = mirrorReferenceShapes;
    if (threeRef.current) {
      syncMirrorOverlay(threeRef.current, mirrorReferenceShapes, selectedIdsRef.current, mirrorModeRef.current, mirrorAnchorIdRef.current, mirrorOverlayRef, setMirrorOverlay);
      threeRef.current.needsRender = true;
    }
  }, [mirrorReferenceShapes]);

  // A tag shown from its Back is only drawn turned over; the model stays as it is. A tool that picks a face or a point
  // reads the click against the model, so on the turned drawing it read the front face, mirrored (Discussion #2335: the
  // magnet pocket measured the 1.2 mm top layer on the back). While such a tool is open the tags are drawn as they are;
  // what the tag card chose is kept and shows again when the tool closes (suspendTagTurn).
  const faceToolOpen = Boolean(
    viewAsIs || mateFacePick || layFlatPickMode || pivotPickMode || noteMode || workplaneMode || faceSketchPick || cornerRulerMode || matePointPick?.picking
    || paintPick || surfaceRegionDrawing || cadFacePick || moldPreview?.openingPick,
  );
  useEffect(() => {
    suspendTagTurn(threeRef.current, faceToolOpen);
  }, [faceToolOpen]);
  useEffect(() => () => {
    suspendTagTurn(null, false);
    turnTagsShown(null, []);
  }, []);

  useEffect(() => {
    alignModeRef.current = alignMode;
    mirrorModeRef.current = mirrorMode;
    tapeModeRef.current = tapeMode;
    tapeDeleteModeRef.current = tapeDeleteMode;
    tapeMoveModeRef.current = tapeMoveMode;
    tapeBarModeRef.current = tapeBarMode;
    const nextSelectedIdsKey = selectedIds.join("|");
    if (nextSelectedIdsKey !== selectedIdsKeyRef.current) {
      selectedIdsKeyRef.current = nextSelectedIdsKey;
      // A tag card left on its Back for another tag shows that one turned over instead (a card that closes has
      // already turned its tag back).
      if (tagsShownTurnedNow().length) turnTagsShown(threeRef.current, selectedIds);
      if (!dragRef.current) {
        clearMoveDimensions();
      }
      lastResizeAnchorRef.current = null;
      setHoverMeasureKey(null);
      setPinnedMeasureKey(null);
      setEditingDimension(null);
      setEditingRotation(null);
      setEditingCorner(null);
      setRulerDimensionEditing(null);
      setRulerDuplicateEditing(null);
      setRulerCoordinateEditing(null);
      setTapeLengthEditing(null);
      setRulerDuplicatePreview(null);
      if (tabDimensionTimerRef.current !== null) {
        window.clearTimeout(tabDimensionTimerRef.current);
        tabDimensionTimerRef.current = null;
      }
      setRotationReadout(null);
      setActiveRotationWheel(false);
      setActiveTransformKind(null);
      // Grabbing a body that was not selected selects it as its drag starts: the sleeve stays off until the drop.
      if (!dragRef.current) setSegmentPaused(false);
    }
    selectedIdsRef.current = selectedIds;
    setFontPreview(null);
    previewShapeColor(null);
    setShapeColorPreview(threeRef.current, null, shapesRef.current);
    rebuildShapes(
      threeRef.current,
      shapesRef.current,
      shapeOutlineIds(selectedIds),
      modifierActiveRef.current,
      placementWorkplaneRef.current,
    );
    refreshDragPreviewObjects(threeRef.current, dragRef.current);
    if (threeRef.current) {
      syncTransformOverlay(
        threeRef.current,
        previewShapesForDrag(shapesRef.current, dragRef.current),
        renderSelectionIds(selectedIds),
        transformOverlayRef,
        setTransformOverlay,
        workspaceRef.current.accuracy,
        Boolean(transformRef.current || dragRef.current),
        false,
        placementWorkplaneRef.current,
        resolvedThemeRef.current,
        workspaceRef.current.dimensionsAlwaysVisible,
        handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
      );
      syncAlignOverlay(threeRef.current, alignReferenceShapesRef.current, selectedIds, alignModeRef.current, alignAnchorIdRef.current, alignHandlesRef.current, alignOverlayRef, setAlignOverlay);
      syncMirrorOverlay(threeRef.current, mirrorReferenceShapesRef.current, selectedIds, mirrorModeRef.current, mirrorAnchorIdRef.current, mirrorOverlayRef, setMirrorOverlay);
      syncCornerRulerToolOverlay(threeRef.current, cornerRulerModelRef.current, shapesRef.current, selectedIds, cornerRulerOverlayRef, setCornerRulerOverlay, workspaceRef.current.accuracy, resolvedThemeRef.current);
      syncOriginDimensionOverlay(
        threeRef.current,
        originDimensionShapeFor(shapesRef.current, selectedIds),
        placementWorkplaneRef.current,
        workspaceRef.current,
        workspaceRef.current.accuracy,
        resolvedThemeRef.current,
        originDimensionOverlayRef,
        setOriginDimensionOverlay,
      );
      syncPinnedSizeOverlay(threeRef.current, shapesRef.current, placementWorkplaneRef.current, workspaceRef.current.accuracy, pinnedSizeOverlayRef, setPinnedSizeOverlay);
      syncUnselectedPivotsOverlay(threeRef.current, shapesRef.current, selectedIds, !presentationModeRef.current && notesVisibleRef.current && detailRef.current.referencePoints, unselectedPivotsOverlayRef, setUnselectedPivotsOverlay);
      syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIds);
      threeRef.current.needsRender = true;
    }
  }, [clearMoveDimensions, selectedIds]);

  useEffect(() => {
    if (modifierActive) previewShapeColor(null);
    modifierActiveRef.current = modifierActive;
    if (!modifierActive) setHoverModifierEdgeId(null);
    rebuildShapes(
      threeRef.current,
      shapesRef.current,
      shapeOutlineIds(),
      modifierActive,
      placementWorkplaneRef.current,
    );
    if (threeRef.current) {
      syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current);
      threeRef.current.needsRender = true;
    }
  }, [modifierActive, renderSelectionIds, shapeOutlineIds]);

  useEffect(() => {
    modifierPreviewActiveRef.current = modifierPreviewActive;
    rebuildShapes(
      threeRef.current,
      shapesRef.current,
      shapeOutlineIds(),
      modifierActiveRef.current,
      placementWorkplaneRef.current,
    );
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [modifierPreviewActive, renderSelectionIds, shapeOutlineIds]);

  useEffect(() => {
    if (hoverModifierEdgeId !== null && !modifierEdges.some((edge) => edge.id === hoverModifierEdgeId)) {
      setHoverModifierEdgeId(null);
    }
  }, [hoverModifierEdgeId, modifierEdges]);

  useEffect(() => {
    alignModeRef.current = alignMode;
    alignAnchorIdRef.current = alignAnchorId;
    alignHandlesRef.current = alignHandles;
    if (threeRef.current) {
      threeRef.current.alignFrameInfo = alignAxes && alignFrameBounds ? { axes: alignAxes, bounds: alignFrameBounds } : null;
      syncAlignOverlay(threeRef.current, alignReferenceShapesRef.current, selectedIdsRef.current, alignMode, alignAnchorId, alignHandles, alignOverlayRef, setAlignOverlay);
      threeRef.current.needsRender = true;
    }
  }, [alignAnchorId, alignAxes, alignFrameBounds, alignHandles, alignMode]);

  useEffect(() => {
    mirrorModeRef.current = mirrorMode;
    mirrorAnchorIdRef.current = mirrorAnchorId;
    if (threeRef.current) {
      syncMirrorOverlay(threeRef.current, mirrorReferenceShapesRef.current, selectedIdsRef.current, mirrorMode, mirrorAnchorId, mirrorOverlayRef, setMirrorOverlay);
      threeRef.current.needsRender = true;
    }
  }, [mirrorAnchorId, mirrorMode]);

  useEffect(() => {
    snapRef.current = snap;
  }, [snap]);

  useEffect(() => {
    tapeModeRef.current = tapeMode;
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [tapeMode]);

  useEffect(() => {
    tapeDeleteModeRef.current = tapeDeleteMode;
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [tapeDeleteMode]);

  useEffect(() => {
    tapeMoveModeRef.current = tapeMoveMode;
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [tapeMoveMode]);

  useEffect(() => {
    tapeBarModeRef.current = tapeBarMode;
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [tapeBarMode]);

  useEffect(() => {
    tapeModelRef.current = tapeModel;
    if (toolMemory) toolMemory.current.tape = tapeModel;
    // The design keeps its measurements (#881), beside it in the browser and in its .lyl file; a point or hover
    // moving under the pointer is not a change worth writing.
    const kept = savedTape(tapeModel);
    const key = kept ? JSON.stringify(kept) : "";
    if (key !== savedTapeKeyRef.current) {
      if (savedTapeKeyRef.current !== null || kept) writeTape(projectIdRef.current, kept);
      savedTapeKeyRef.current = key;
    }
    if (threeRef.current) {
      syncTapeOverlay(threeRef.current, tapeModel, tapeOverlayRef, setTapeOverlay, workspaceRef.current.accuracy, { shapes: shapesRef.current, selectedIds: selectedIdsRef.current });
      threeRef.current.needsRender = true;
    }
  }, [tapeModel]);

  useEffect(() => {
    overhangUniforms.uOverhangOn.value = showOverhangs ? 1 : 0;
    overhangUniforms.uOverhangLimit.value = overhangDownwardLimit(workspace.overhangAngle);
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [showOverhangs, workspace.overhangAngle]);

  useEffect(() => {
    if (!sectionSettings.enabled) setSectionMeasureMode(false);
  }, [sectionSettings.enabled]);

  const sectionMeasureShapesRef = useRef(shapes);
  useEffect(() => {
    const { axis, offset } = sectionSettings;
    const frame = sectionSettings.frame ?? null;
    const current = sectionMeasureRef.current;
    const shapesChanged = sectionMeasureShapesChanged(sectionMeasureShapesRef.current, shapes);
    sectionMeasureShapesRef.current = shapes;
    if (current.axis !== axis || current.offset !== offset || current.frame !== frame || shapesChanged) {
      // A measurement belongs to its plane and the bodies cut by it.
      sectionMeasureRef.current = { ...EMPTY_SECTION_MEASURE, axis, offset, frame, loops: [] };
      setSectionMeasureResult(null);
    }
    if (!sectionMeasureMode || !sectionSettings.enabled || !onSectionContours) {
      if (threeRef.current) threeRef.current.needsRender = true;
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      onSectionContours(axis, offset, frame)
        .then((loops) => {
          if (cancelled) return;
          const model = sectionMeasureRef.current;
          if (model.axis !== axis || model.offset !== offset || model.frame !== frame) return;
          sectionMeasureRef.current = { ...model, loops };
          if (threeRef.current) threeRef.current.needsRender = true;
        })
        .catch(() => undefined);
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sectionMeasureMode, sectionSettings, shapes, onSectionContours]);

  // The cut face (#516): where the plane goes through a solid it is filled, with the colour of the body a
  // little darker, so a solid and a hole no longer look the same inside. It is made from the same bodies as
  // the section SVG; the slow part is made once per state of the design, so the face follows the plane while it moves.
  // A changed design leaves the old face wrong at once; a moved plane keeps it until the new one is cut, a moment later.
  useEffect(() => {
    if (threeRef.current) clearSectionCaps(threeRef.current);
  }, [shapes]);

  // The face is cut for the newest plane, one round at a time, and a round is never thrown away because the plane
  // moved on: with a delay that every move restarts, a plane that moves faster than the delay never let the face
  // be cut, and it only came back when the hand rested (#516, rondlh: "lags behind, sometimes a second").
  type SectionCapWish = { axis: SectionPlaneAxis; offset: number; frame: SectionFrame | null; shapes: typeof shapes; cutFace: SectionCutFace };
  const sectionBodiesRef = useRef(onSectionBodies);
  sectionBodiesRef.current = onSectionBodies;
  const sectionCapRunnerRef = useRef<LatestRunner<SectionCapWish> | null>(null);
  if (sectionCapRunnerRef.current === null) {
    const runner: LatestRunner<SectionCapWish> = createLatestRunner<SectionCapWish>(
      async (wish) => {
        const makeBodies = sectionBodiesRef.current;
        if (!makeBodies) return;
        const bodies = await makeBodies(wish.axis, wish.offset, wish.frame).catch((error) => {
          // No face is better than the one of an older plane left standing in the air.
          if (threeRef.current) clearSectionCaps(threeRef.current);
          throw error;
        });
        const current = threeRef.current;
        const now = runner.wanted();
        // The face of a design that has changed since, or of a section that is off, is not shown.
        if (current && now && now.shapes === wish.shapes && now.cutFace === wish.cutFace) {
          buildSectionCaps(current, bodies, wish.axis, wish.offset, wish.frame, wish.cutFace);
          syncSectionCapColorPreview(current);
          // The layer view cuts with a plane of its own: the section view's face would stand in the room where no cut is.
          if (current.sectionCapGroup && layerViewRef.current) current.sectionCapGroup.visible = false;
        }
      },
      (a, b) => a.axis === b.axis && a.offset === b.offset && a.frame === b.frame && a.shapes === b.shapes && a.cutFace === b.cutFace,
    );
    sectionCapRunnerRef.current = runner;
  }

  useEffect(() => {
    const runner = sectionCapRunnerRef.current;
    if (!runner) return;
    // "Open" leaves the cut as the clipping makes it (#446): nothing is cut, nothing is drawn.
    if (!sectionSettings.enabled || !onSectionBodies || sectionCutFace === "open") {
      runner.clear();
      onSectionCancel?.();
      if (threeRef.current) clearSectionCaps(threeRef.current);
      return;
    }
    runner.request({ axis: sectionSettings.axis, offset: sectionSettings.offset, frame: sectionSettings.frame ?? null, shapes, cutFace: sectionCutFace });
  }, [sectionSettings.enabled, sectionSettings.axis, sectionSettings.offset, sectionSettings.frame, shapes, onSectionBodies, onSectionCancel, sectionCutFace]);

  useEffect(() => () => sectionCapRunnerRef.current?.clear(), []);

  useNewNoteInView(threeRef, notes, notesVisible, editingNoteId, noteOverlayRef, setNoteOverlay);
  useEffect(() => {
    notesRef.current = notes;
    notesVisibleRef.current = notesVisible;
    presentationModeRef.current = presentationMode;
    if (threeRef.current) {
      syncNoteOverlay(threeRef.current, notes, notesVisible, noteOverlayRef, setNoteOverlay);
      syncGuideLinesOverlay(threeRef.current, notes, !presentationMode && notesVisible && (noteMode || detail.referencePoints));
      syncUnselectedPivotsOverlay(threeRef.current, shapesRef.current, selectedIdsRef.current, !presentationMode && notesVisible && detail.referencePoints, unselectedPivotsOverlayRef, setUnselectedPivotsOverlay);
      threeRef.current.needsRender = true;
    }
  }, [detail.referencePoints, noteMode, notes, notesVisible, presentationMode]);

  // The presentation's own background (Discussion #3092), straight from its store: a drag in the colour field draws the
  // view again and nothing else. The editor's comes back with the editor.
  useEffect(() => {
    if (!presentationMode) return;
    const show = () => setOwnBackground(threeRef.current, getPresentationBackground());
    show();
    const stop = subscribeToPresentationBackground(show);
    return () => {
      stop();
      setOwnBackground(threeRef.current, "");
    };
  }, [presentationMode]);

  // The framing square's own colour, straight from its store: its lines are drawn again in it at once.
  useEffect(() => subscribeToCornerRulerColor(() => {
    syncCornerRulerToolOverlay(threeRef.current, cornerRulerModelRef.current, shapesRef.current, selectedIdsRef.current, cornerRulerOverlayRef, setCornerRulerOverlay, workspaceRef.current.accuracy, resolvedThemeRef.current);
  }), []);

  // Leaving the presentation puts the view and zoom back as they were found, whether the turntable or a hand moved it (#2974).
  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    if (presentationMode) {
      presentationViewRef.current = presentationCameraOf(state);
      return;
    }
    const found = presentationViewRef.current;
    presentationViewRef.current = null;
    // The turntable stops before the view goes back, or it would take one more step from there.
    turntableRef.current = null;
    if (!found) return;
    // A view held or a flat view switched in the presentation (O, a saved view) goes back too.
    letGoOfHeldView();
    restorePresentationCamera(state, found);
    setOrthographicView(found.halfHeight !== null);
    syncViewCube(state, viewCubeRef.current);
  }, [letGoOfHeldView, presentationMode]);

  // The presentation's exploded view (Discussion #3129), straight from its store as the background. After the view was
  // noted above, as the view goes along with the parts; its end comes before the view goes back.
  useEffect(() => {
    if (!presentationMode) return;
    const show = () => {
      const state = threeRef.current;
      if (!state) return;
      const { percent, direction } = getExplodedView();
      setExplodedView({ still: !pullPartsApart(state, percent, direction, () => presentationPlatesRef.current?.()) });
    };
    show();
    const stop = subscribeToExplodedView(show);
    return () => {
      stop();
      if (threeRef.current) partsTogether(threeRef.current);
    };
  }, [presentationMode]);

  useEffect(() => {
    noteModeRef.current = noteMode;
  }, [noteMode]);

  useEffect(() => {
    pivotPickModeRef.current = pivotPickMode;
  }, [pivotPickMode]);

  useEffect(() => {
    if (!layFlatPickMode && !mateFacePick) syncLayFlatHover(threeRef.current, [], resolvedThemeRef.current, null, null);
    if (!mateFacePick) mateFaceHoverRef.current = null;
  }, [layFlatPickMode, mateFacePick]);

  // The points "Point to point" picked stay marked; the one under the pointer only while it picks.
  const matePointMarksKey = matePointPick ? `${matePointPick.picking}:${matePointPick.marks.map((mark) => `${mark.role}${mark.x},${mark.y},${mark.z}`).join("|")}` : "";
  useEffect(() => {
    const pick = matePointPickRef.current;
    if (!pick?.picking) matePointHoverRef.current = null;
    const hover = matePointHoverRef.current;
    syncPointMarks(threeRef.current, pick ? [...pick.marks, ...(hover ? [hover] : [])] : []);
  }, [matePointMarksKey]);

  // The faces "Align faces" picked stay lit, as they were lit when clicked (Discussion #2136).
  const mateFaceMarksKey = (mateFaceMarks ?? []).map((mark) => `${mark.role}:${mateFacePickKey(mark.pick)}`).join("|");
  useEffect(() => {
    const faces = mateFaceVerticesRef.current;
    const listed = new Set<string>();
    const marks: FaceMark[] = [];
    (mateFaceMarks ?? []).forEach((mark) => {
      const key = mateFacePickKey(mark.pick);
      const vertices = faces.get(key);
      listed.add(key);
      if (vertices) marks.push({ vertices, role: mark.role });
    });
    [...faces.keys()].forEach((key) => {
      if (!listed.has(key)) faces.delete(key);
    });
    syncFaceMarks(threeRef.current, marks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mateFaceMarksKey]);

  // A group's parts joined, or let go, after the pointer stopped on it: its face is lit again without another move.
  const mateFaceJoined = mateFacePick?.joined ?? null;
  useEffect(() => {
    const pick = mateFacePickRef.current;
    const pointer = mateFaceHoverRef.current;
    if (!pick || !pointer) return;
    syncLayFlatHover(threeRef.current, pick.shapeIds, resolvedThemeRef.current, pointer.x, pointer.y, pick.round, mateFaceJoined);
  }, [mateFaceJoined]);

  useEffect(() => {
    if (!cadFacePick) cadFaceHoverRef.current = null;
    else setHoverModifierEdgeId(null);
    syncCadFaceLayer(threeRef.current, cadFacePick, resolvedTheme, cadFaceHoverRef.current);
  }, [cadFacePick, resolvedTheme]);

  useLayoutEffect(() => {
    rotationPivotRef.current = rotationPivot;
    const state = threeRef.current;
    if (!state) return;
    state.rotationPivot = pivotVector(rotationPivot);
    state.rotationArrowsOnPlate = workspace.rotationArrowsOnPlate;
    syncTransformOverlay(
      state,
      shapesRef.current,
      renderSelectionIds(),
      transformOverlayRef,
      setTransformOverlay,
      workspaceRef.current.accuracy,
      Boolean(transformRef.current || dragRef.current),
      false,
      placementWorkplaneRef.current,
      resolvedThemeRef.current,
      workspaceRef.current.dimensionsAlwaysVisible,
      handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
    );
    state.needsRender = true;
  }, [renderSelectionIds, rotationPivot, carryActive, workspace.rotationArrowsOnPlate]);

  // J pressed or let go: the slide and up/down arrows turn to the axes the next move will take, before anything moves.
  useEffect(() => {
    const state = threeRef.current;
    if (!state || transformRef.current) return;
    syncTransformOverlay(
      state,
      shapesRef.current,
      renderSelectionIds(),
      transformOverlayRef,
      setTransformOverlay,
      workspaceRef.current.accuracy,
      Boolean(dragRef.current),
      false,
      placementWorkplaneRef.current,
      resolvedThemeRef.current,
      workspaceRef.current.dimensionsAlwaysVisible,
      handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
    );
    state.needsRender = true;
  }, [renderSelectionIds, shapeAxisKeyDown]);

  // The shape's workplane (setting "Show the shape's workplane while moving"): shown while a move along the shape's
  // own axes goes on, fixed where it began, and gone when it ends. A guide only; the real workplane stays.
  const arrowKeysHeldRef = useRef(new Set<string>());
  const shapeWorkplanePreviewRef = useRef<ReturnType<typeof shapeWorkplanePreview> | null>(null);
  const refreshShapeWorkplanePreview = useCallback(() => {
    const workspace = workspaceRef.current;
    const shows = showsShapeWorkplane({
      setting: Boolean(workspace.showShapeWorkplaneWhileMoving),
      alongShapeNormally: Boolean(workspace.moveAlongShapeAxes),
      keyHeld: shapeAxisKeyHeld(),
      arrowHeld: arrowKeysHeldRef.current.size > 0,
      dragAlongShape: Boolean(dragRef.current?.alongShape || transformRef.current?.alongShape),
    });
    if (!shows) {
      shapeWorkplanePreviewRef.current = null;
      syncShapeWorkplanePreview(threeRef.current, null, resolvedThemeRef.current);
      return;
    }
    if (shapeWorkplanePreviewRef.current) return;
    const shapes = shapesRef.current;
    const ids = selectedIdsRef.current;
    const axisShape = shapeGivingAxes(ids, shapes);
    if (!axisShape) return;
    const frame = shapeMoveWorkplane(axisShape, placementWorkplaneRef.current, { x: 0, y: 0, z: 0 });
    const xAxis = new THREE.Vector3(frame.xAxis.x, frame.xAxis.y, frame.xAxis.z);
    const up = new THREE.Vector3(frame.normal.x, frame.normal.y, frame.normal.z);
    const zAxis = new THREE.Vector3(frame.zAxis.x, frame.zAxis.y, frame.zAxis.z);
    const selected = new Set(ids);
    let box: FrameBox | null = null;
    shapes.filter((entry) => selected.has(entry.id) && !entry.locked).forEach((entry) => {
      const { min, max } = measuredShapesExtent([entry], xAxis, up, zAxis, new THREE.Vector3());
      box = box
        ? { minX: Math.min(box.minX, min.x), maxX: Math.max(box.maxX, max.x), minZ: Math.min(box.minZ, min.z), maxZ: Math.max(box.maxZ, max.z), minUp: Math.min(box.minUp, min.y), maxUp: Math.max(box.maxUp, max.y) }
        : { minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z, minUp: min.y, maxUp: max.y };
    });
    if (!box) return;
    const preview = shapeWorkplanePreview(frame, box, workspace.gridBlockSize, snapStep(snapRef.current));
    shapeWorkplanePreviewRef.current = preview;
    syncShapeWorkplanePreview(threeRef.current, preview, resolvedThemeRef.current);
  }, []);
  useEffect(() => {
    refreshShapeWorkplanePreview();
  }, [refreshShapeWorkplanePreview, shapeAxisKeyDown, workspace.moveAlongShapeAxes, workspace.showShapeWorkplaneWhileMoving]);
  useEffect(() => {
    // Looked at once the editor and the viewport have had the event: a drag or a handle has started or ended by then.
    let frame: number | null = null;
    const later = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = null;
        refreshShapeWorkplanePreview();
      });
    };
    const isArrow = (key: string) => key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isArrow(event.key) || (isTypingTarget(event.target) && !isNonTextControl(event.target))) return;
      if (arrowKeysHeldRef.current.has(event.key)) return;
      arrowKeysHeldRef.current.add(event.key);
      later();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!arrowKeysHeldRef.current.delete(event.key)) return;
      later();
    };
    const onBlur = () => {
      arrowKeysHeldRef.current.clear();
      later();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointerdown", later);
    window.addEventListener("pointerup", later);
    window.addEventListener("pointercancel", later);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointerdown", later);
      window.removeEventListener("pointerup", later);
      window.removeEventListener("pointercancel", later);
      syncShapeWorkplanePreview(threeRef.current, null, resolvedThemeRef.current);
    };
  }, [refreshShapeWorkplanePreview]);

  useLayoutEffect(() => {
    const state = threeRef.current;
    rebuildShapes(
      state,
      shapesRef.current,
      shapeOutlineIds(),
      modifierActiveRef.current,
      placementWorkplaneRef.current,
    );
    if (state) {
      syncTransformOverlay(
        state,
        shapesRef.current,
        renderSelectionIds(),
        transformOverlayRef,
        setTransformOverlay,
        workspaceRef.current.accuracy,
        Boolean(transformRef.current || dragRef.current),
        false,
        placementWorkplaneRef.current,
        resolvedThemeRef.current,
        workspaceRef.current.dimensionsAlwaysVisible,
        handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
      );
    }
    setSelectionHelpersVisible(state, !splitActive && !workplaneMode && transformRef.current?.kind !== "rotate");
    if (state) {
      state.modifierLayer.visible = !workplaneMode && !splitActive;
      state.moveDimensionLayer.visible = !workplaneMode && !splitActive && !dimensionsHiddenRef.current;
      state.originDimensionLayer.visible = !workplaneMode && !splitActive && !dimensionsHiddenRef.current;
      state.needsRender = true;
    }
    if (splitActive || workplaneMode) {
      previewShapeColor(null);
      setShapeColorPreview(threeRef.current, null, shapesRef.current);
      clearMoveDimensions();
      setMarqueeRect(null);
      setHoverMeasureKey(null);
      setPinnedMeasureKey(null);
      setEditingDimension(null);
      setEditingRotation(null);
      setEditingCorner(null);
      setRulerDimensionEditing(null);
      setRulerDuplicateEditing(null);
      setRulerCoordinateEditing(null);
      setTapeLengthEditing(null);
      setRulerDuplicatePreview(null);
      if (tabDimensionTimerRef.current !== null) {
        window.clearTimeout(tabDimensionTimerRef.current);
        tabDimensionTimerRef.current = null;
      }
      setRotationReadout(null);
      setActiveRotationWheel(false);
      setActiveTransformKind(null);
      setSegmentPaused(false);
      setPinnedRotationWheelView(null);
    }
    if (!workplaneMode) {
      syncWorkplaneHoverPreview(threeRef.current, null, workspaceRef.current, resolvedThemeRef.current);
    }
  }, [clearMoveDimensions, renderSelectionIds, shapeOutlineIds, splitActive, workplaneMode]);

  useEffect(() => {
    if (splitActive) return;
    setSplitHandleState(null);
    setSplitDragReadout(null);
    if (!splitDragRef.current) return;
    splitDragRef.current = null;
    if (threeRef.current) threeRef.current.controls.enabled = true;
    onInteractionActiveChange?.(false);
  }, [onInteractionActiveChange, splitActive]);

  useEffect(() => {
    if (splitSurfacePick) {
      setSplitHandleState(null);
      return;
    }
    setSplitPickOverFace(false);
    if (!workplaneModeRef.current) {
      syncWorkplaneHoverPreview(threeRef.current, null, workspaceRef.current, resolvedThemeRef.current);
    }
  }, [splitSurfacePick]);

  useEffect(() => {
    syncSplitPlane(threeRef.current, splitPlane, splitHandleState !== null, selectedIds, splitConnectorMarks, splitStretchLength, splitStretchFlipped);
  }, [splitHandleState, splitPlane, selectedIds, splitConnectorMarks, splitStretchLength, splitStretchFlipped]);

  useLayoutEffect(() => {
    // The plane label carries the project name, so a rename has to redraw it.
    projectNameRef.current = projectName;
    workspaceRef.current = workspace;
    setMeasureUnit(workspace);
    setViewCubeKeepsTurn(workspace.viewCubeKeepsTurn);
    if (!workspace.viewCubeSideLock && heldViewRef.current) {
      letGoOfHeldView();
    }
    if (threeRef.current) threeRef.current.palette = appThemePalette(themePreference);
    // Edge lines on all bodies: shapes already built have to take the setting up.
    const holesChanged = setStrongHoles(workspace.strongHoles, workspace.holeOpacity);
    const holeColorChanged = setHoleColor(workspace.holeColorMode, workspace.holeColor);
    const flushBiasChanged = setFlushFaces(workspace.flushFaces);
    if (setEdgeLineStyle(effectiveViewSettings(workspace).edgeLines, workspace.edgeColor) || holesChanged || holeColorChanged || flushBiasChanged) {
      rebuildShapes(threeRef.current, shapesRef.current, shapeOutlineIds(), modifierActiveRef.current, placementWorkplaneRef.current);
    }
    rebuildWorkplane(threeRef.current, workspaceAtDetail(workspace, detailRef.current), resolvedTheme, workplaneHidden ? horizontalPlacementWorkplane() : placementWorkplane, projectName, (index) => plateLabel(workspace, index));
    rebuildSelectionHelpers(threeRef.current, shapesRef.current, renderSelectionIds(), placementWorkplane);
    if (threeRef.current) {
      syncTransformOverlay(
        threeRef.current,
        shapesRef.current,
        renderSelectionIds(),
        transformOverlayRef,
        setTransformOverlay,
        workspace.accuracy,
        Boolean(transformRef.current || dragRef.current),
        false,
        placementWorkplaneRef.current,
        resolvedThemeRef.current,
        workspace.dimensionsAlwaysVisible,
        handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
      );
      syncTapeOverlay(threeRef.current, tapeModelRef.current, tapeOverlayRef, setTapeOverlay, workspace.accuracy, { shapes: shapesRef.current, selectedIds: selectedIdsRef.current });
      syncProtractorOverlay(threeRef.current, protractorOpenRef.current, protractorModelRef.current, protractorOverlayRef, setProtractorOverlay);
      syncRulerDimensionOverlay(threeRef.current, shapesRef.current, rulerDimensionOverlayRef, setRulerDimensionOverlay, workspace.accuracy);
      syncCornerRulerToolOverlay(threeRef.current, cornerRulerModelRef.current, shapesRef.current, selectedIdsRef.current, cornerRulerOverlayRef, setCornerRulerOverlay, workspace.accuracy, resolvedTheme);
      syncFlushHatchOverlay(threeRef.current, workspace.flushFaces === "hatch", selectedIdsRef.current);
      syncNoteOverlay(threeRef.current, notesRef.current, notesVisibleRef.current, noteOverlayRef, setNoteOverlay);
      syncGuideLinesOverlay(threeRef.current, notesRef.current, !presentationModeRef.current && notesVisibleRef.current && (noteModeRef.current || detailRef.current.referencePoints));
      syncUnselectedPivotsOverlay(threeRef.current, shapesRef.current, selectedIdsRef.current, !presentationModeRef.current && notesVisibleRef.current && detailRef.current.referencePoints, unselectedPivotsOverlayRef, setUnselectedPivotsOverlay);
      syncMoveDimensionWorldLines(threeRef.current, moveDimensionSessionRef.current, resolvedTheme);
      threeRef.current.needsRender = true;
    }
  }, [language, placementWorkplane, projectName, resolvedTheme, themePreference, workplaneHidden, workspace]);

  // The detail level moved: only the plate is drawn anew.
  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    const current = workspaceRef.current;
    rebuildWorkplane(state, workspaceAtDetail(current, detailRef.current), resolvedThemeRef.current, drawnWorkplane(), projectNameRef.current, (index) => plateLabel(current, index));
    state.needsRender = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.axes, detail.grid, detail.plateLabels]);

  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    showWorkplanePlates(state.workplaneLayer, !workplaneLayerHidden);
    state.needsRender = true;
  }, [workplaneLayerHidden]);

  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    if (setHiddenWorkplanePlates(state.workplaneLayer, hiddenPlateSurfaces(workspace, shapes))) {
      state.needsRender = true;
    }
  }, [shapes, workspace]);

  useEffect(() => {
    // Move arrows that come or go while the view stands still (Shift+Q, a touch mode) place the sizes again (Discussion #1799).
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [transformHandleMode]);

  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    state.moveDimensionLayer.visible = !workplaneMode && !splitActive && !dimensionsHidden && detail.distances;
    state.originDimensionLayer.visible = !workplaneMode && !splitActive && !dimensionsHidden && detail.distances;
    state.needsRender = true;
  }, [detail.distances, dimensionsHidden, splitActive, workplaneMode]);

  // MCP: the same switch as the eye in the camera bar.
  useEffect(() => {
    window.layerlingWorkplaneDisplay = (visible) => {
      if (typeof visible === "boolean") {
        workplaneLayerHiddenRef.current = !visible;
        setWorkplaneLayerHidden(!visible);
      }
      return { visible: !workplaneLayerHiddenRef.current };
    };
    return () => {
      delete window.layerlingWorkplaneDisplay;
    };
  }, []);
  useEffect(() => {
    setSelectionHelpersVisible(threeRef.current, !splitActive && !workplaneMode && activeTransformKind !== "rotate");
  }, [activeTransformKind, splitActive, workplaneMode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }

    const state = createThreeScene(host);
    state.palette = themePaletteRef.current;
    state.ownBackground = presentationModeRef.current ? getPresentationBackground() : "";
    state.rotationArrowsOnPlate = workspaceRef.current.rotationArrowsOnPlate;
    threeRef.current = state;
    rebuildWorkplane(state, workspaceAtDetail(workspaceRef.current, detailRef.current), resolvedThemeRef.current, drawnWorkplane(), projectNameRef.current, (index) => plateLabel(workspaceRef.current, index));
    showWorkplanePlates(state.workplaneLayer, !workplaneLayerHiddenRef.current);
    setHiddenWorkplanePlates(state.workplaneLayer, hiddenPlateSurfaces(workspaceRef.current, shapesRef.current));
    // A picture has no panel over it, so it is drawn with the lens in the middle (viewCentre.ts); the screen is drawn
    // again with its shift on the next frame.
    const centredPicture = <T,>(work: () => T): T => {
      const canvas = state.renderer.domElement;
      state.needsRender = true;
      return withLensCentred(state.camera, canvas.clientWidth, canvas.clientHeight, work);
    };
    window.layerlingCaptureCanvas = () => centredPicture(() => withColorPreviewSuspended(state, () => {
      state.camera.updateMatrixWorld();
      renderFrame(state);
      return state.renderer.domElement.toDataURL("image/png");
    }));
    // The preview of a design (the cards of the overview, the server copy) shows all its bodies, framed, from the side
    // the view looks from: not the screen as it stands, which is a close-up or a speck on the plate, depending on how far
    // in or out the work was done. The camera is put back at once; the screen is not shown in between.
    // With ids (a .lyl of only the selected objects) the picture shows just those: the others are left out for it.
    // Null while there is no view to picture, empty when the picture came out as nothing.
    const takeDesignPicture = async (onlyIds?: readonly string[]): Promise<string | null> => {
      // Behind the start page the editor stays mounted with display: none, and the view shrinks to one pixel. A picture
      // taken then (the idle one, or the one on the way out after the start page was already shown) was that one pixel
      // of background, and the card showed a plain grey area instead of the design (Discussion #2264). No picture is
      // taken while the view is not on screen; the card keeps the one it had.
      const canvas = state.renderer.domElement;
      if (!viewCanBePictured(canvas.clientWidth, canvas.clientHeight, canvas.width, canvas.height) || state.renderer.getContext().isContextLost()) return null;
      const only = onlyIds?.length ? new Set(onlyIds) : null;
      // A tag shown from its Back is in the picture as it is.
      const turned = tagsShownTurnedNow();
      const leftOut: THREE.Object3D[] = [];
      const saved = {
        position: state.camera.position.clone(),
        target: state.controls.target.clone(),
        up: state.camera.up.clone(),
        zoom: state.camera.zoom,
        reach: state.focusReach,
        turn: state.cameraTurn,
        maxDistance: state.controls.maxDistance,
        minZoom: state.controls.minZoom,
        maxZoom: state.controls.maxZoom,
        sceneSpan: state.sceneSpan,
      };
      let framed = false;
      const ownBackground = state.ownBackground ?? "";
      let showViewAgain: (() => void) | null = null;
      // Whatever fails while the graphics card is in trouble, the view goes back to how it was. Nothing is waited for in
      // here: the view is put back before the browser draws again.
      return centredPicture(() => withColorPreviewSuspended(state, () => {
        try {
          if (turned.length) turnTagsShown(state, []);
          if (state.flushHatchLayer.visible) {
            state.flushHatchLayer.visible = false;
            leftOut.push(state.flushHatchLayer);
          }
          // The card in the overview keeps the editor's background, whatever the presentation shows (Discussion #3092).
          setOwnBackground(state, "");
          showViewAgain = showWholeDesign(state);
          if (only) {
            state.shapeRecords.forEach((record, id) => {
              if (only.has(id) || !record.object.visible) return;
              record.object.visible = false;
              leftOut.push(record.object);
            });
          }
          // A part far off on its own does not shrink the design to a speck; chosen objects are all shown.
          const bounds = only
            ? selectionBounds(state, [...state.shapeRecords.keys()].filter((id) => state.shapeRecords.get(id)?.object.visible))
            : pictureBounds(state);
          if (bounds) {
            framed = true;
            frameBounds(state, bounds);
            fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
          }
          state.camera.updateMatrixWorld();
          renderFrame(state);
          const background = state.scene.background;
          return thumbnailPngDataUrl(state.renderer.domElement, background instanceof THREE.Color && background.getHex() === 0);
        } finally {
          leftOut.forEach((object) => { object.visible = true; });
          if (leftOut.length) state.needsRender = true;
          setOwnBackground(state, ownBackground);
          try {
            showViewAgain?.();
          } finally {
            if (framed) {
              state.camera.position.copy(saved.position);
              state.controls.target.copy(saved.target);
              state.camera.up.copy(saved.up);
              state.camera.zoom = saved.zoom;
              state.focusReach = saved.reach;
              state.cameraTurn = saved.turn;
              state.controls.maxDistance = saved.maxDistance;
              state.controls.minZoom = saved.minZoom;
              state.controls.maxZoom = saved.maxZoom;
              state.sceneSpan = saved.sceneSpan;
              state.camera.lookAt(saved.target);
              state.camera.updateProjectionMatrix();
              fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
              state.camera.updateMatrixWorld();
              state.needsRender = true;
            }
            if (turned.length) turnTagsShown(state, turned);
          }
        }
      }));
    };
    // A picture that came out black or failed is taken once more a moment later; without one the card keeps what it had.
    window.layerlingColorsDrawn = async () => { await partColorsDrawn(state); };
    window.layerlingCaptureCanvasAsync = async (onlyIds) => {
      // With none to come the picture is taken at once: leaving the editor, the view is gone a moment later.
      const colorsToCome = partColorsDrawn(state);
      if (colorsToCome) await colorsToCome;
      if (threeRef.current !== state) return "";
      const first = await takeDesignPicture(onlyIds).catch(() => "");
      if (first || first === null) return first ?? "";
      await new Promise((resolve) => window.setTimeout(resolve, 80));
      return (await takeDesignPicture(onlyIds).catch(() => "")) ?? "";
    };
    /** How many films of the turn are being drawn right now. */
    let turnPicturesOpen = 0;
    // A hand on the view holds the turntable; it goes on from where the hand left the view.
    const holdTurntable = () => { if (turntableRef.current) turntableRef.current.held = true; };
    const releaseTurntable = () => { if (turntableRef.current) turntableRef.current.held = false; };
    state.controls.addEventListener("start", holdTurntable);
    state.controls.addEventListener("end", releaseTurntable);
    window.layerlingTurntable = (on, onlyIds) => {
      if (on === true) {
        // The turntable turns the view, so it lets a view held to one side go where it is (viewLock.ts).
        if (!turntableRef.current) {
          letGoOfHeldView();
          turntableRef.current = { at: performance.now(), held: false };
        }
        // It turns round the middle of what is drawn: the view slides there first, then the turn begins. With several
        // build plates that is what stands on the current one (#2974); an empty plate leaves it to everything drawn.
        // Asked again while it turns (another plate), it slides over to the new middle and goes on.
        const bounds = withPartsApart(state, () => (onlyIds?.length ? pictureBounds(state, new Set(onlyIds)) : null) ?? pictureBounds(state));
        if (bounds) panCameraTo(state, bounds.getCenter(new THREE.Vector3()));
        state.needsRender = true;
      } else if (on === false) {
        turntableRef.current = null;
      }
      return { on: Boolean(turntableRef.current) };
    };
    window.layerlingOrbitView = (azimuthDegrees, polarDegrees) => { letGoOfHeldView(); state.cameraTurn = null; orbitViewBy(state, azimuthDegrees, polarDegrees); state.needsRender = true; };
    window.layerlingPanView = (rightFraction, upFraction) => { stopCameraTurn(state); panViewBy(state, rightFraction, upFraction); state.needsRender = true; };
    window.layerlingCaptureView = (face = "current") => {
      if (face !== "current") letGoOfHeldView();
      if (face === "home") {
        resetCamera(state);
      } else if (face !== "current") {
        const direction = viewDirectionFromName(face);
        if (!direction) throw new Error(`Unknown view "${face}": use a face, or two or three neighbouring faces joined with "-", like "front-right-top"`);
        setCameraToViewDirection(state, direction, false);
      }
      syncViewCube(state, viewCubeRef.current);
      fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
      state.camera.updateMatrixWorld();
      const draw = () => {
        // The wait below ends as soon as another cut is wanted, whose face is still to come: then no face is in the
        // picture, rather than the one of the old cut standing beside the new.
        const face = state.sectionCapGroup;
        const stray = Boolean(face?.visible) && (sectionCutFaceRef.current === "open" || !cutFaceLiesOnCut(face?.userData.cutPlane, state.sectionPlane));
        if (face && stray) face.visible = false;
        try {
          return centredPicture(() => withColorPreviewSuspended(state, () => {
            state.camera.updateMatrixWorld();
            withPartsApart(state, () => renderFrame(state));
            return state.renderer.domElement.toDataURL("image/png");
          }));
        } finally {
          if (face && stray) face.visible = true;
        }
      };
      const faceToCome = syncViewSectionNowRef.current();
      const colorsToCome = partColorsDrawn(state);
      if (colorsToCome) {
        return colorsToCome.then(async () => {
          // The cut face of the bodies as they are drawn now.
          if (threeRef.current === state) await syncViewSectionNowRef.current();
          return threeRef.current === state ? draw() : "";
        });
      }
      // The view may have been closed while the picture waited: there is nothing to draw then.
      return faceToCome ? faceToCome.then(() => (threeRef.current === state ? draw() : "")) : draw();
    };
    /*
     * Ein sauberes Bild der Ansicht, wie man es in einen Forenbeitrag stellt:
     * nur die Koerper, wahlweise mit Druckplatte, ohne Griffe, Auswahlrahmen und
     * Hilfslinien, auf Wunsch ohne Hintergrund. Gezeichnet wird in ein eigenes
     * Bild mit doppelter Aufloesung; der Bildschirm bleibt, wie er ist.
     */
    window.layerlingCaptureImage = (options) => captureCleanImage(state, options);
    // The turntable's turn as pictures for a video or a GIF (Discussion #3031). The one on the screen waits meanwhile.
    window.layerlingTurnPictures = (side, onlyIds, text) => {
      const pictures = openTurnPictures(state, side, onlyIds, text);
      if (!pictures) return null;
      turnPicturesOpen += 1;
      let open = true;
      return {
        ...pictures,
        draw: (degrees) => {
          if (threeRef.current !== state) throw new Error("The view was closed");
          return pictures.draw(degrees);
        },
        close: () => {
          if (!open) return;
          open = false;
          turnPicturesOpen -= 1;
          pictures.close();
        },
      };
    };
    perfRef.current.lastSample = performance.now();
    resetCamera(state);
    rebuildShapes(state, shapesRef.current, shapeOutlineIds(), false, placementWorkplaneRef.current);
    syncSplitPlane(state, splitPlaneRef.current, false, selectedIdsRef.current, splitConnectorMarksRef.current, splitStretchLengthRef.current, splitStretchFlippedRef.current);

    // The view centred on its open part (viewCentre.ts): the width the properties panel covers on the right, which the
    // frame loop glides the lens to.
    let coverTarget = 0;
    let coverShown = 0;
    let pointerReleasedAt = -Infinity;
    const notePointerRelease = () => { pointerReleasedAt = performance.now(); };
    window.addEventListener("pointerup", notePointerRelease, true);
    window.addEventListener("pointercancel", notePointerRelease, true);
    const stage = host.closest("main.workplane-stage");
    const stopWatchingCover = stage instanceof HTMLElement
      ? watchViewCover(host, stage, (inset) => { coverTarget = inset; state.coveredRight = inset; state.needsRender = true; })
      : () => {};
    // The view opens centred already: only what changes later glides.
    if (workspaceRef.current.viewCentredOnOpenArea !== false && coverTarget > 0 && host.clientWidth > 0 && host.clientHeight > 0) {
      coverShown = Math.min(coverTarget, Math.max(1, Math.round(host.clientWidth)) * MAX_COVERED_SHARE);
      applyViewCentre(state.camera, host.clientWidth, host.clientHeight, coverShown);
    }

    // A 3D mouse through 3DxWare moves this view (spaceMouseConnection.ts): 3DxWare reads the camera and hands back the
    // next one. It follows the same rules as the other ways of the 3D mouse (useSpaceMouse): not while a drag of the
    // mouse holds the view, a dialog is in front or the tab is hidden, and it takes over from a turn of the view cube.
    startSpaceMouseDriver();
    const spaceMousePivot = createSpaceMousePivot();
    state.scene.add(spaceMousePivot);
    let spaceMousePointer: { x: number; y: number } | null = null;
    const trackSpaceMousePointer = (event: PointerEvent) => {
      const rect = state.renderer.domElement.getBoundingClientRect();
      spaceMousePointer = { x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, y: 1 - ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 };
    };
    const forgetSpaceMousePointer = () => { spaceMousePointer = null; };
    state.renderer.domElement.addEventListener("pointermove", trackSpaceMousePointer);
    state.renderer.domElement.addEventListener("pointerleave", forgetSpaceMousePointer);
    const recordsBox = (ids: Iterable<string> | null) => {
      const box = new THREE.Box3();
      const records = ids ? Array.from(ids, (id) => state.shapeRecords.get(id)) : Array.from(state.shapeRecords.values());
      records.forEach((record) => {
        if (!record?.object.visible) return;
        const own = new THREE.Box3().expandByObject(record.object);
        if (boxInSceneReach(own)) box.union(own);
      });
      return box.isEmpty() ? null : box;
    };
    let showedSpaceMouseTooFast = false;
    const unregisterSpaceMouse = registerSpaceMouseDriverView(createNavlibCameraModel({
      camera: () => state.camera,
      target: () => state.controls.target,
      // 3DxWare's own Top, Front, Right... buttons do what the view buttons of those sides do.
      squareView: (face) => setViewCubeFace(face),
      // A view held to one side (view lock): 3DxWare may pan and zoom it, not turn it.
      locked: () => heldViewRef.current !== null,
      held: () => document.visibilityState !== "visible" || state.controls.enabled === false || spaceMouseHeld(),
      motion: spaceMouseDriverMotion,
      tooFast: () => {
        showedSpaceMouseTooFast = true;
        noteSpaceMouseTooFast();
      },
      zoomRange: () => ({ min: state.controls.minZoom, max: state.controls.maxZoom }),
      minDistance: () => state.controls.minDistance,
      // The box constrainCamera holds the pivot to: a target carried out of it would be pulled back, the camera with it.
      targetLimits: () => {
        const limits = state.pivotLimits;
        return limits ? new THREE.Box3(new THREE.Vector3(-limits.halfWidth, limits.minY, -limits.halfDepth), new THREE.Vector3(limits.halfWidth, limits.maxY, limits.halfDepth)) : null;
      },
      modelBox: () => {
        const plates = workspaceRef.current;
        const box = recordsBox(null) ?? new THREE.Box3();
        // The plates count too, so an empty design or a small part still frames to something sensible.
        const { minX, maxX } = platesExtentX(plates);
        const { minZ, maxZ } = platesExtentZ(plates);
        return box.union(new THREE.Box3(new THREE.Vector3(minX, 0, minZ), new THREE.Vector3(maxX, 0, maxZ)));
      },
      selectionBox: () => recordsBox(selectedIdsRef.current),
      hitTest: (origin, direction, selectionOnly) => {
        const layers = state.raycaster.layers.mask;
        state.raycaster.set(origin, direction);
        state.raycaster.layers.set(RENDER_LAYER_SHAPES);
        let found: THREE.Intersection | undefined;
        try {
          const hits = selectionOnly
            ? state.raycaster.intersectObjects(selectedIdsRef.current.flatMap((id) => { const object = state.shapeRecords.get(id)?.object; return object ? [object] : []; }), true)
            : intersectShapeLayer(state);
          found = hits.find((entry) => entry.object instanceof THREE.Mesh && entry.object.visible && !pointCutAway(state, entry.point));
        } finally {
          state.raycaster.layers.mask = layers;
        }
        if (found || selectionOnly) return found?.point ?? null;
        // Nothing of the model on the ray: a build plate, if the ray meets one.
        const onPlate = state.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        return onPlate && isPointOnAnyPlate(workspaceRef.current, onPlate.x, onPlate.z) ? onPlate : null;
      },
      pointer: () => spaceMousePointer,
      changed: () => {
        stopCameraTurn(state);
        state.needsRender = true;
      },
      showPivot: (position) => {
        spaceMousePivot.visible = Boolean(position);
        if (position) spaceMousePivot.position.copy(position);
        state.needsRender = true;
      },
      moving: (active) => {
        if (active) stopCameraTurn(state);
        // Like a hand on the view, the 3D mouse holds the presentation's turntable while it moves the view.
        if (turntableRef.current) turntableRef.current.held = active;
        state.needsRender = true;
      },
    }));

    // The camera's glide brakes by the time since the last frame, not per frame (Discussion #1143).
    let lastFrameAt = performance.now();
    let drawnPixelRatio = window.devicePixelRatio;
    const animate = () => {
      state.animationId = window.requestAnimationFrame(animate);
      // Dragged to a monitor with another scaling, the window keeps its size in the page's pixels: no resize comes, and
      // the view stayed blurred, or drew four times the pixels.
      if (window.devicePixelRatio !== drawnPixelRatio) {
        drawnPixelRatio = window.devicePixelRatio;
        state.resize();
      }
      if (spaceMousePivot.visible) {
        // 3DxWare's pivot marker keeps one size on the screen, whatever the distance.
        const size = state.camera instanceof THREE.OrthographicCamera
          ? (state.camera.top - state.camera.bottom) / state.camera.zoom * 0.008
          : state.camera.position.distanceTo(spaceMousePivot.position) * 0.006;
        spaceMousePivot.scale.setScalar(Math.max(1e-4, size));
      }
      const now = performance.now();
      // The lens glides to the open part's middle as the panel comes, goes or changes width ("Centre the view on the
      // open area", viewCentre.ts); switched off, it glides back to the middle of the whole view.
      const wantedCover = workspaceRef.current.viewCentredOnOpenArea === false ? 0 : coverTarget;
      // It waits while a pointer is down and a moment after: a drag measures from the lens it began with.
      if (pointersHeldRef.current.size > 0) pointerReleasedAt = now;
      if (coverShown !== wantedCover || Math.abs(cameraRightInset(state.camera) - wantedCover) >= 0.5) {
        const steppedCover = stepViewCentreCover(
          state.camera,
          host.clientWidth,
          host.clientHeight,
          coverShown,
          wantedCover,
          pointersHeldRef.current.size,
          pointerReleasedAt,
          now,
          Math.min(0.1, (now - lastFrameAt) / 1000),
        );
        if (steppedCover.changed) {
          coverShown = steppedCover.coverShown;
          state.needsRender = true;
        }
      }
      const turning = stepCameraTurn(state, now);
      // The turntable goes by the time since the last frame, so it keeps its pace on a slow screen; it waits while the
      // view still slides to the middle, and while a hand turns the view itself.
      const turntable = turntableRef.current;
      if (turntable) {
        const elapsed = Math.min(now - turntable.at, 100);
        turntable.at = now;
        if (!turning && !state.cameraTurn && !turntable.held && !turnPicturesOpen) {
          orbitViewBy(state, -TURNTABLE_DEGREES_PER_SECOND * elapsed / 1000, 0);
          state.needsRender = true;
        }
      }
      state.controls.dampingFactor = timedCameraDamping(now - lastFrameAt);
      lastFrameAt = now;
      const controlsChanged = state.controls.update();
      if (!keepCameraSound(state)) state.needsRender = true;
      fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
      const cameraSettled = state.wasCameraMoving && !controlsChanged;
      const idle = !turning && !controlsChanged && !state.needsRender && !cameraSettled;
      if (!idle) constrainCamera(state, workspaceRef.current);
      // The 3D mouse report (#2257) measures how fast the camera really moved, every frame, whichever way the mouse is
      // read; after the limits have had their say, so a push against one does not count as movement.
      if (spaceMouseReportRecording()) noteSpaceMouseViewCamera(state.camera.quaternion, state.camera.position, state.camera.zoom, state.camera instanceof THREE.OrthographicCamera ? "flat" : "3d");
      if (idle) {
        return;
      }
      // Future edits: keep this before any view cube or transform-overlay projection.
      // OrbitControls changes camera position/quaternion, but manual Vector3.project()
      // can read the previous matrix unless we force the matrix world current here.
      // Removing this brings back the one-frame-late handle/line lag during camera motion.
      state.camera.updateMatrixWorld();
      followPaintFill(state);
      if (turning || now - state.lastViewCubeSync > 48 || cameraSettled || state.needsRender) {
        syncViewCube(state, viewCubeRef.current);
        state.lastViewCubeSync = now;
      }
      if (controlsChanged || cameraSettled || state.needsRender || now - state.lastOverlaySync > 96) {
        const previewShapes = previewShapesForDrag(shapesRef.current, dragRef.current);
        syncTransformOverlay(
          state,
          previewShapes,
          renderSelectionIds(),
          transformOverlayRef,
          setTransformOverlay,
          workspaceRef.current.accuracy,
          Boolean(transformRef.current || dragRef.current),
          false,
          placementWorkplaneRef.current,
          resolvedThemeRef.current,
          workspaceRef.current.dimensionsAlwaysVisible,
          handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
        );
        syncAlignOverlay(state, alignReferenceShapesRef.current, selectedIdsRef.current, alignModeRef.current, alignAnchorIdRef.current, alignHandlesRef.current, alignOverlayRef, setAlignOverlay);
        syncMirrorOverlay(state, mirrorReferenceShapesRef.current, selectedIdsRef.current, mirrorModeRef.current, mirrorAnchorIdRef.current, mirrorOverlayRef, setMirrorOverlay);
        syncTapeOverlay(state, tapeModelRef.current, tapeOverlayRef, setTapeOverlay, workspaceRef.current.accuracy, { shapes: shapesRef.current, selectedIds: selectedIdsRef.current });
        syncSectionMeasureOverlay(state, sectionMeasureModeRef.current && sectionSettingsRef.current.enabled, sectionMeasureRef.current, sectionMeasureOverlayRef, setSectionMeasureOverlay, workspaceRef.current.accuracy);
        syncProtractorOverlay(state, protractorOpenRef.current, protractorModelRef.current, protractorOverlayRef, setProtractorOverlay);
        syncClearanceMarkOverlay(state, clearanceMarkRef.current, clearanceMarkOverlayRef, setClearanceMarkOverlay);
        syncShellWallsOverlay(state, selectedIdsRef.current.length === 1 && !transformRef.current && !dragRef.current ? shapesRef.current.find((shape) => shape.id === selectedIdsRef.current[0]) ?? null : null, shellWallsOverlayRef, setShellWallsOverlay, shellWallsSourceRef.current);
        const moveArrows = gridfinitySizeLabelArrows(transformOverlayRef.current, workspaceRef.current.showSlideArrows, transformHandleModeRef.current);
        syncGridfinityDividersOverlay(state, selectedIdsRef.current.length === 1 && !transformRef.current && !dragRef.current ? shapesRef.current.find((shape) => shape.id === selectedIdsRef.current[0]) ?? null : null, gridfinityDividersOverlayRef, setGridfinityDividersOverlay, gridfinityDividerDragRef.current, moveArrows);
        clipThinWallOverlay(state);
        syncRulerDimensionOverlay(state, previewShapes, rulerDimensionOverlayRef, setRulerDimensionOverlay, workspaceRef.current.accuracy);
        syncCornerRulerToolOverlay(state, cornerRulerModelRef.current, previewShapes, selectedIdsRef.current, cornerRulerOverlayRef, setCornerRulerOverlay, workspaceRef.current.accuracy, resolvedThemeRef.current);
        syncNoteOverlay(state, notesRef.current, notesVisibleRef.current, noteOverlayRef, setNoteOverlay);
        syncGuideLinesOverlay(state, notesRef.current, !presentationModeRef.current && notesVisibleRef.current && (noteModeRef.current || detailRef.current.referencePoints));
        syncUnselectedPivotsOverlay(state, previewShapes, selectedIdsRef.current, !presentationModeRef.current && notesVisibleRef.current && detailRef.current.referencePoints, unselectedPivotsOverlayRef, setUnselectedPivotsOverlay);
        syncMoveDimensionOverlay(
          state,
          moveDimensionSessionRef.current,
          moveDimensionOverlayRef,
          setMoveDimensionOverlay,
          workspaceRef.current.accuracy,
          resolvedThemeRef.current,
        );
        syncOriginDimensionOverlay(
          state,
          originDimensionShapeFor(previewShapes),
          placementWorkplaneRef.current,
          workspaceRef.current,
          workspaceRef.current.accuracy,
          resolvedThemeRef.current,
          originDimensionOverlayRef,
          setOriginDimensionOverlay,
        );
        syncPinnedSizeOverlay(state, previewShapes, placementWorkplaneRef.current, workspaceRef.current.accuracy, pinnedSizeOverlayRef, setPinnedSizeOverlay);
        state.lastOverlaySync = now;
      }
      const renderStart = performance.now();
      fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
      withPartsApart(state, () => renderFrame(state));
      const frameMs = performance.now() - renderStart;
      const perf = perfRef.current;
      perf.frameMs = frameMs;
      perf.maxFrameMs = Math.max(perf.maxFrameMs, frameMs);
      perf.frames += 1;
      if (now - perf.lastSample >= 1000) {
        perf.fps = (perf.frames * 1000) / Math.max(1, now - perf.lastSample);
        perf.frames = 0;
        perf.lastSample = now;
        perf.maxFrameMs = frameMs;
      }
      state.wasCameraMoving = controlsChanged;
      state.needsRender = false;
    };

    animate();
    window.addEventListener("resize", state.resize);
    // The view also changes size without the window doing so: focus mode takes the title row and the footer away
    // after the browser's resize has passed (F11), or by its button with no resize at all, and the canvas kept its
    // old height, leaving an empty band at the bottom with the snap grid in it (#1554).
    const hostObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => state.resize()) : null;
    hostObserver?.observe(host);

    return () => {
      rememberCameraView(projectIdRef.current, state);
      unregisterSpaceMouse();
      if (showedSpaceMouseTooFast) closeSpaceMouseTooFast();
      stopWatchingCover();
      window.removeEventListener("pointerup", notePointerRelease, true);
      window.removeEventListener("pointercancel", notePointerRelease, true);
      state.renderer.domElement.removeEventListener("pointermove", trackSpaceMousePointer);
      state.renderer.domElement.removeEventListener("pointerleave", forgetSpaceMousePointer);
      state.scene.remove(spaceMousePivot);
      disposeObject(spaceMousePivot);
      window.cancelAnimationFrame(state.animationId);
      window.removeEventListener("resize", state.resize);
      hostObserver?.disconnect();
      state.disposeInteractionListeners();
      disposeOrbitControls(state.controls);
      disposeChildren(state.workplaneLayer);
      if (state.workplanePreviewLayer) {
        disposeChildren(state.workplanePreviewLayer);
      }
      if (state.layFlatHoverLayer) {
        disposeChildren(state.layFlatHoverLayer);
      }
      if (state.paintFillLayer) {
        disposeChildren(state.paintFillLayer);
      }
      if (state.paintFillDragLayer) disposeChildren(state.paintFillDragLayer);
      if (state.paintGuideLayer) disposeChildren(state.paintGuideLayer);
      if (state.paintMirrorPointerLayer) disposeChildren(state.paintMirrorPointerLayer);
      if (state.bentTubeSegmentLayer) {
        disposeChildren(state.bentTubeSegmentLayer);
      }
      if (state.cadFaceLayer) disposeChildren(state.cadFaceLayer);
      if (state.cadFacePickMesh) disposeCadFacePickMesh(state.cadFacePickMesh);
      disposeChildren(state.shapeLayer);
      state.shapeRecords.clear();
      disposeChildren(state.helperLayer);
      disposeChildren(state.splitLayer);
      disposeChildren(state.transformGuideLayer);
      disposeChildren(state.moveDimensionLayer);
      disposeChildren(state.originDimensionLayer);
      disposeChildren(state.cornerRulerLayer);
      disposeChildren(state.modifierLayer);
      // Also ends the wait of a hatching put off.
      syncFlushHatchOverlay(state, false, []);
      if (state.sectionPlaneHelper) {
        state.scene.remove(state.sectionPlaneHelper);
        disposeObject(state.sectionPlaneHelper);
        state.sectionPlaneHelper = null;
      }
      applySectionClipping(state, null);
      clearSectionCaps(state);
      // The previews of the print check, the mold, the lid and Stretch. They had clean-ups of their own further down,
      // which React runs after this one: by then threeRef was empty and they did nothing.
      syncThinWallOverlay(state, null);
      syncMoldPreviewOverlay(state, null);
      syncCylinderWrapPreviewOverlay(state, null);
      syncCurvedTextCircleOverlay(state, null);
      syncLidPreviewOverlay(state, null);
      syncJigsawPreviewOverlay(state, null);
      syncStretchPreviewOverlay(state, null);
      syncLayerViewOverlay(state, null);
      disposeGuideLinesOverlay(state);
      disposeCutPreviewResources(state.renderer);
      disposeViewportScene(state.scene, state.renderer);
      host.replaceChildren();
      if (window.layerlingCaptureCanvas) {
        delete window.layerlingCaptureCanvas;
      }
      if (window.layerlingCaptureImage) {
        delete window.layerlingCaptureImage;
      }
      if (window.layerlingCaptureCanvasAsync) {
        delete window.layerlingCaptureCanvasAsync;
      }
      if (window.layerlingCaptureView) {
        delete window.layerlingCaptureView;
      }
      delete window.layerlingOrbitView;
      delete window.layerlingTurntable;
      delete window.layerlingTurnPictures;
      delete window.layerlingColorsDrawn;
      state.controls.removeEventListener("start", holdTurntable);
      state.controls.removeEventListener("end", releaseTurntable);
      turntableRef.current = null;
      delete window.layerlingPanView;
      threeRef.current = null;
    };
  }, []);

  // While a tool takes clicks on bodies, its double click (closing the magnet lasso) is its own.
  const toolBlocksDoubleClick = () => Boolean(
    paintPickRef.current || surfaceRegionDrawingRef.current || modifierActiveRef.current || cadFacePickRef.current
    || layFlatPickModeRef.current || mateFacePickRef.current || matePointPickRef.current || splitActiveRef.current
    || tapeModeRef.current || protractorOpenRef.current || cornerRulerModeRef.current || noteModeRef.current || imageCalibrationIdRef.current
    // Deleting or moving tape points, measuring in the section, picking mould openings, placing a workplane or the
    // face for a sketch, and carrying a new shape: their clicks are theirs too (round 35).
    || tapeDeleteModeRef.current || tapeMoveModeRef.current || tapeBarModeRef.current || sectionMeasureModeRef.current || moldPreviewRef.current?.openingPick
    || workplaneModeRef.current || faceSketchPickRef.current || cruiseAssetRef.current || carryIdsRef.current?.length,
  );
  const emptyPressRef = useViewportDoubleClick({ threeRef, hostRef, shapesRef, selectedIdsRef, workspaceRef, pivotPickModeRef, toolBlocksDoubleClick, drawnWorkplane, onEditSketch, onOpenGroup, onViewCentredAt });

  useEffect(() => {
    // Each design opens in the projection the app preference asks for. The
    // editor stays mounted between designs, so this follows the settings key
    // rather than the mount; later toggles within the design are left alone.
    const state = threeRef.current;
    if (!state) {
      return;
    }
    const perspective = readStartInPerspective();
    setStartInPerspective(perspective);
    const wantsOrthographic = !perspective;
    if (!designViewRestoredRef.current && (state.camera instanceof THREE.OrthographicCamera) !== wantsOrthographic) {
      toggleCameraProjection(state);
      syncViewCube(state, viewCubeRef.current);
    }
    setOrthographicView(state.camera instanceof THREE.OrthographicCamera);
  }, [workspaceSettingsKey]);

  // Straight onto the workplane, its origin in the middle (#1128): P, the button beside the workplane's, the command search and MCP.
  const lookOntoWorkplane = useCallback(() => {
    const state = threeRef.current;
    if (!state) return false;
    letGoOfHeldView();
    const { origin, normal } = placementWorkplaneRef.current;
    setCameraOntoPlane(state, new THREE.Vector3(origin.x, origin.y, origin.z), new THREE.Vector3(normal.x, normal.y, normal.z));
    syncViewCube(state, viewCubeRef.current);
    return true;
  }, [letGoOfHeldView]);

  useEffect(() => {
    const look = () => lookOntoWorkplane();
    window.addEventListener("layerling:look-onto-workplane", look);
    return () => window.removeEventListener("layerling:look-onto-workplane", look);
  }, [lookOntoWorkplane]);

  // The view bar's buttons without a key of their own, run from the command search (Antigravity round 39, point 29), so
  // one taken out of the bar is still at hand. The actions are filled in further down, where they are made.
  const viewBarActionsRef = useRef<Partial<Record<string, () => void>>>({});
  useEffect(() => {
    const run = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id;
      if (typeof id === "string") viewBarActionsRef.current[id]?.();
    };
    window.addEventListener(VIEW_BAR_COMMAND_EVENT, run);
    return () => window.removeEventListener(VIEW_BAR_COMMAND_EVENT, run);
  }, []);

  // The command "Hide workplane" of the command search and of keys of one's own (Discussion #2545): the same switch as the eye over the grid.
  useEffect(() => {
    const toggle = () => setWorkplaneLayerHidden((current) => !current);
    window.addEventListener("layerling:toggle-workplane", toggle);
    return () => window.removeEventListener("layerling:toggle-workplane", toggle);
  }, []);

  const { saveView, showSavedView } = useDesignViews({
    threeRef, projectIdRef, viewCubeRef, designViewRestoredRef, orthographicView, setOrthographicView, onNotice, onShowView: letGoOfHeldView,
  });

  // The view new designs open in and Home goes back to (#853), for every design of this browser.
  const saveStartView = useCallback(() => {
    const state = threeRef.current;
    if (!state) return false;
    writeStartView(startViewOf(state));
    setHasStartView(readStartView() !== null);
    onNotice?.(t("workspace.startViewSaved"));
    return true;
  }, [onNotice]);

  const resetStartView = useCallback(() => {
    writeStartView(null);
    setHasStartView(false);
  }, []);

  // The plate bar looks at one build plate or at all of them (Discussion #456), keeping the camera's direction.
  useEffect(() => {
    window.layerlingFramePlates = (from, to) => {
      const state = threeRef.current;
      if (!state) return false;
      const workspace = workspaceRef.current;
      const first = Math.max(0, Math.min(from, to));
      const last = Math.min(plateCount(workspace) - 1, Math.max(from, to));
      const reach = platesBounds(workspace, Math.min(first, last), last);
      const bounds = new THREE.Box3(
        new THREE.Vector3(reach.minX, 0, reach.minZ),
        new THREE.Vector3(reach.maxX, 0, reach.maxZ),
      );
      constrainCamera(state, workspace);
      frameBoundsToView(state, bounds);
      constrainCamera(state, workspace);
      fitCameraDepthRange(state.camera, state.controls.target, cameraSceneSpanOf(state));
      syncViewCube(state, viewCubeRef.current);
      state.needsRender = true;
      return true;
    };
    return () => {
      delete window.layerlingFramePlates;
    };
  }, []);

  // The same keys for MCP (layerling_saved_view), through the functions the keys use. frame is F on the
  // objects given, or on every visible one when the list is empty, and comes last.
  useEffect(() => {
    window.layerlingSavedViews = (request = {}) => {
      // Check every condition before saving or changing the view so a refused call leaves saved views and camera untouched.
      const needsCamera = request.save !== undefined || request.show !== undefined || request.startView === "save" || request.ontoWorkplane || Boolean(request.frame);
      if (needsCamera && !threeRef.current) throw new Error("The view is not ready yet");
      if (request.show !== undefined && request.show !== request.save && !readSavedViews(projectIdRef.current)[request.show]) {
        throw new Error(`No view is saved under ${SAVED_VIEW_KEYS[request.show]}; save one first with save: "${SAVED_VIEW_KEYS[request.show]}"`);
      }
      if (request.frame) {
        const state = threeRef.current!;
        const chosen = request.frame.length ? request.frame : [...state.shapeRecords.keys()].filter((id) => state.shapeRecords.get(id)?.object.visible);
        if (!withPartsApart(state, () => selectionBounds(state, chosen))) throw new Error(request.frame.length ? "None of these objects is drawn in the view" : "There is no visible object to frame");
      }
      if (request.save !== undefined && !saveView(request.save)) throw new Error("The view is not ready yet");
      const shown = request.show !== undefined ? showSavedView(request.show) : undefined;
      if (request.startView === "save" && !saveStartView()) throw new Error("The view is not ready yet");
      if (request.startView === "reset") resetStartView();
      if (request.ontoWorkplane && !lookOntoWorkplane()) throw new Error("The view is not ready yet");
      if (request.frame) {
        const state = threeRef.current!;
        if (!withPartsApart(state, () => frameObjects(state, request.frame!))) throw new Error(request.frame.length ? "None of these objects is drawn in the view" : "There is no visible object to frame");
        syncViewCube(state, viewCubeRef.current);
      }
      const views = readSavedViews(projectIdRef.current);
      return {
        keys: SAVED_VIEW_KEYS.map((key, slot) => ({ key, saved: Boolean(views[slot]) })),
        ...(shown !== undefined ? { shown } : {}),
        startView: readStartView() !== null,
        ...(request.frame ? { framed: true } : {}),
      };
    };
    return () => {
      delete window.layerlingSavedViews;
    };
  }, [saveView, showSavedView, saveStartView, resetStartView, lookOntoWorkplane]);

  useEffect(() => {
    const state = threeRef.current;
    if (!state) {
      return;
    }
    const visible = !workplaneMode
      && !splitActive
      && !alignMode
      && !mirrorMode
      && !tapeMode
      && !tapeDeleteMode
      && !tapeMoveMode
      && !tapeBarMode
      && !modifierActive
      && activeTransformKind !== "rotate";
    if (state.transformGuideLayer.visible !== visible) {
      state.transformGuideLayer.visible = visible;
      state.needsRender = true;
    }
  }, [activeTransformKind, alignMode, mirrorMode, modifierActive, splitActive, tapeBarMode, tapeDeleteMode, tapeMode, tapeMoveMode, workplaneMode]);

  useEffect(() => {
    window.layerlingPerf = {
      get: () => {
        const state = threeRef.current;
        const info = state?.renderer.info.render;
        return {
          fps: Number(perfRef.current.fps.toFixed(1)),
          frameMs: Number(perfRef.current.frameMs.toFixed(2)),
          maxFrameMs: Number(perfRef.current.maxFrameMs.toFixed(2)),
          drawCalls: info?.calls ?? 0,
          triangles: info?.triangles ?? 0,
          points: info?.points ?? 0,
          lines: info?.lines ?? 0,
          shapeCount: shapesRef.current.filter((shape) => !shape.hidden).length,
        };
      },
    };
    return () => {
      delete window.layerlingPerf;
    };
  }, []);

  const toRawPlanePoint = useCallback((clientX: number, clientY: number, plane: THREE.Plane) => {
    const state = threeRef.current;
    if (!state) {
      return null;
    }

    aimPickRay(state, clientX, clientY);

    const hit = new THREE.Vector3();
    if (!state.raycaster.ray.intersectPlane(plane, hit)) {
      return null;
    }

    return hit;
  }, []);

  /** The point a resize handle is dragged to: on its drag plane, laid onto the footprint when that differs (#2301). */
  const resizePlanePoint = useCallback((clientX: number, clientY: number, plane: THREE.Plane, foot?: THREE.Plane) => {
    const hit = toRawPlanePoint(clientX, clientY, plane);
    return hit && foot ? foot.projectPoint(hit, new THREE.Vector3()) : hit;
  }, [toRawPlanePoint]);

  /** A point under the cursor on the cutting plane, snapped to the cut's outline (12 px around it). */
  const pickSectionMeasurePoint = useCallback((clientX: number, clientY: number): SectionSnap | null => {
    const state = threeRef.current;
    const settings = sectionSettingsRef.current;
    if (!state || !settings.enabled) return null;
    const frame = settings.frame ?? null;
    const direction = sectionAxisVector(settings.axis, frame);
    const normal = new THREE.Vector3(direction.x, direction.y, direction.z);
    const base = frame ? normal.dot(new THREE.Vector3(frame.origin.x, frame.origin.y, frame.origin.z)) : 0;
    const hit = toRawPlanePoint(clientX, clientY, new THREE.Plane(normal, -(base + settings.offset)));
    // A cut seen edge-on is met far outside the view, or nowhere.
    if (!hit || hit.distanceTo(state.controls.target) > cameraMaxDistanceOf(state)) return null;
    const target = projectSectionPoint(sectionPointToFrame([hit.x, hit.y, hit.z], frame), settings.axis);
    const here = projectToScreen(hit, state);
    // How long a millimetre on the plane is on screen, along both of its directions: seen at a slant, one of
    // them is foreshortened, and a reach worked out along the other alone shrank to a few pixels there (#2123).
    const pixelsAlong = (du: number, dv: number) => {
      const [nx, ny, nz] = sectionPointFromFrame(sectionPointToWorld({ u: target.u + du, v: target.v + dv }, settings.axis, settings.offset), frame);
      const there = projectToScreen(new THREE.Vector3(nx, ny, nz), state);
      return Math.hypot(there.x - here.x, there.y - here.y);
    };
    const pixelsPerMm = Math.max(1e-6, Math.min(pixelsAlong(1, 0), pixelsAlong(0, 1)));
    const model = sectionMeasureRef.current;
    return snapSectionPoint(target, model.loops, pointerReach(12) / pixelsPerMm, model.a && !model.b ? model.a : null);
  }, [toRawPlanePoint]);

  /** Takes the points of the measurement on the cut away; the cut's outlines stay (#2123). */
  const clearSectionMeasure = useCallback(() => {
    sectionMeasureRef.current = { ...sectionMeasureRef.current, a: null, b: null, hover: null };
    setSectionMeasureResult(null);
    if (threeRef.current) threeRef.current.needsRender = true;
  }, []);

  // Leaving Measure, by its button, Esc or closing the section view, ends the measurement too: it no longer
  // comes back the next time Measure is switched on (#2123).
  useEffect(() => {
    if (!sectionMeasureMode) clearSectionMeasure();
  }, [sectionMeasureMode, clearSectionMeasure]);

  const placeSectionMeasurePoint = useCallback((point: SectionPoint) => {
    const model = sectionMeasureRef.current;
    // Third click starts the next measurement.
    const next = !model.a || model.b ? { ...model, a: point, b: null } : { ...model, b: point };
    sectionMeasureRef.current = { ...next, hover: null };
    setSectionMeasureResult(next.a && next.b ? sectionMeasurement(next.a, next.b, next.axis, next.offset, next.loops, next.frame) : null);
    if (threeRef.current) threeRef.current.needsRender = true;
  }, []);

  const toPlanePointAtY = useCallback((clientX: number, clientY: number, planeY = 0) => {
    const state = threeRef.current;
    const hit = toRawPlanePoint(clientX, clientY, planeY === 0 ? state?.dragPlane ?? new THREE.Plane(new THREE.Vector3(0, 1, 0), 0) : new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY));
    if (!state || !hit) {
      return null;
    }

    const step = snapStep(snapRef.current);
    // Within reach of every plate, not only the first: on plate 2 the point stuck to plate 1's right edge.
    const { minX, maxX } = platesExtentX(workspaceRef.current);
    const { minZ, maxZ } = platesExtentZ(workspaceRef.current);
    return {
      x: clamp(snapValue(hit.x, step), minX + 6, maxX - 6),
      z: clamp(snapValue(hit.z, step), minZ + 6, maxZ - 6),
    };
  }, [toRawPlanePoint]);
  const toPlanePoint = useCallback((clientX: number, clientY: number) => toPlanePointAtY(clientX, clientY, 0), [toPlanePointAtY]);

  const dragReachCacheRef = useRef<{ shapes: readonly WorkplaneShape[]; width: number; depth: number; plates: readonly string[] | undefined; platesPerRow: number | undefined; x: number; z: number } | null>(null);
  /**
   * Where the pointer meets a workplane while a part is dragged on it. Seen edge-on, as from the front
   * with the plate level, the ray misses the workplane or meets it far behind, and a dragged part stuck
   * or jumped in depth (#1744): there the point follows the pointer sideways and keeps the depth.
   */
  const toWorkplaneDragPoint = useCallback((clientX: number, clientY: number, workplane: PlacementWorkplane) => {
    const state = threeRef.current;
    if (state) {
      aimPickRay(state, clientX, clientY);
      const edgeOn = edgeOnWorkplanePoint(workplane, state.raycaster.ray, state.camera.getWorldDirection(new THREE.Vector3()));
      if (edgeOn) return edgeOn;
    }
    const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
    const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
    return toRawPlanePoint(clientX, clientY, new THREE.Plane(normal, -normal.dot(origin)));
  }, [toRawPlanePoint]);

  const toPlacementWorkplanePoint = useCallback((clientX: number, clientY: number, workplane = placementWorkplaneRef.current) => {
    const raw = toWorkplaneDragPoint(clientX, clientY, workplane);
    if (!raw) return null;
    const local = placementWorkplaneCoordinates(workplane, raw);
    const step = snapStep(snapRef.current);
    const bounds = workspaceRef.current;
    // Wie bei andere Programme darf ein Teil neben der Platte geparkt werden (Discussion #80);
    // die Grenze faengt nur den flachen Blick ab, bei dem der Strahl die Ebene weit draussen trifft.
    // Sie reicht auch um einen Entwurf, der groesser ist als die Platte (#673).
    let cached = dragReachCacheRef.current;
    // With several plates it reaches past the last one too (Antigravity, round 27).
    if (!cached || cached.shapes !== shapesRef.current || cached.width !== bounds.width || cached.depth !== bounds.depth || cached.plates !== bounds.plates || cached.platesPerRow !== bounds.platesPerRow) {
      // A body past every sensible place does not carry the limit off with it.
      const reach = dragReach(bounds, shapesRef.current.map(worldBoxFootprint).filter((box) => withinSceneReach(box.minX, box.maxX, box.minZ, box.maxZ)));
      cached = { shapes: shapesRef.current, width: bounds.width, depth: bounds.depth, plates: bounds.plates, platesPerRow: bounds.platesPerRow, x: reach.x, z: reach.z };
      dragReachCacheRef.current = cached;
    }
    return placementWorkplanePoint(
      workplane,
      clamp(snapValue(local.x, step), -cached.x, cached.x),
      clamp(snapValue(local.z, step), -cached.z, cached.z),
    );
  }, [toWorkplaneDragPoint]);

  /** The same for what is set down where the pointer shows: a new shape, the parts carried with C, a point of the protractor. */
  const toFreePlacementWorkplanePoint = useCallback((clientX: number, clientY: number, workplane = placementWorkplaneRef.current) => {
    const state = threeRef.current;
    if (!state) return null;
    aimPickRay(state, clientX, clientY);
    return freePlacementPoint(state, workplane, snapStep(snapRef.current));
  }, []);

  /**
   * Where a shape on the pointer lands, as in the usual Cruise (#195): over a body on the face
   * under the pointer, lined up with it (a sloped one too); elsewhere on the current workplane.
   */
  const cruiseTarget = useCallback((clientX: number, clientY: number, skip?: ReadonlySet<string>) => {
    // pickPlacementSurface is declared further down; it is reached through its ref.
    // A new shape snaps to the middle of a face near it, unless Alt is held; carried parts never do (#823).
    const surface = pickPlacementSurfaceRef.current?.(clientX, clientY, false, skip, skip || cruiseFreeRef.current ? false : "near") ?? null;
    if (surface) return { point: surface.workplane.origin, workplane: surface.workplane, normal: surface.workplane.normal, sunk: cruiseSinkRef.current };
    const point = toFreePlacementWorkplanePoint(clientX, clientY);
    if (!point) return null;
    const workplane = placementWorkplaneRef.current;
    return { point, workplane, normal: workplane.normal, sunk: false };
  }, [toFreePlacementWorkplanePoint]);

  const moveCruiseGhost = useCallback((clientX: number, clientY: number) => {
    const preview = cruisePreviewRef.current;
    const state = threeRef.current;
    if (!preview || !state) return;
    cruisePointerRef.current = { x: clientX, y: clientY };
    const target = cruiseTarget(clientX, clientY);
    if (!target) return;
    const asset = cruiseAssetRef.current;
    const next = {
      ...preview.shape,
      // The roof (#1931) lies on one flat side all the way, not only once it is put down (#1956).
      ...placementPatchForNewShape(preview.shape, target.workplane, target.point, target.sunk, asset ? libraryAssetTurnX(asset) : 0),
    };
    preview.shape = next;
    updateShapeObjectTransform(preview.object, next);
    preview.object.visible = true;
    state.needsRender = true;
  }, [cruiseTarget]);

  // C: the picked-up parts follow the pointer over the faces, the parts themselves out of the way
  // of the pick, until a click sets them down there or Esc puts them back (#195).
  const moveCarry = useCallback((clientX: number, clientY: number) => {
    const ids = carryIdsRef.current;
    const state = threeRef.current;
    if (!ids?.length || !state) return;
    const target = cruiseTarget(clientX, clientY, new Set(ids));
    if (!target) return;
    const start = carryStartRef.current;
    carriedOntoFace(start, ids, target, ids[0], target.sunk).forEach((patch, id) => {
      const shape = start.find((entry) => entry.id === id);
      const object = findShapeObject(state, id);
      if (shape && object) {
        updateShapeObjectTransform(object, { ...shape, ...patch });
        followCurvedTextCircleObject(state, id, object);
      }
    });
    syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current, true);
    state.needsRender = true;
  }, [cruiseTarget]);

  // Shift or Alt pressed or let go with the pointer still: the ghost sinks/rises (#940) or frees/resnaps at once.
  useEffect(() => {
    if (!cruiseAsset && !carryIds?.length) return;
    const follow = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        if (cruiseSinkRef.current === event.shiftKey) return;
        cruiseSinkRef.current = event.shiftKey;
        if (cruiseAssetRef.current && cruisePointerRef.current) moveCruiseGhost(cruisePointerRef.current.x, cruisePointerRef.current.y);
        if (carryIdsRef.current && carryPointerRef.current) moveCarry(carryPointerRef.current.x, carryPointerRef.current.y);
      } else if (event.key === "Alt") {
        if (cruiseFreeRef.current === event.altKey) return;
        cruiseFreeRef.current = event.altKey;
        if (cruiseAssetRef.current && cruisePointerRef.current) moveCruiseGhost(cruisePointerRef.current.x, cruisePointerRef.current.y);
      }
    };
    window.addEventListener("keydown", follow);
    window.addEventListener("keyup", follow);
    return () => {
      window.removeEventListener("keydown", follow);
      window.removeEventListener("keyup", follow);
    };
  }, [carryIds, cruiseAsset, moveCarry, moveCruiseGhost]);

  useEffect(() => {
    if (!carryIds?.length) return;
    carryStartRef.current = shapesRef.current.filter((shape) => carryIds.includes(shape.id));
    return () => {
      // Back to what the parts are now: unchanged after Esc, set down after a click.
      const state = threeRef.current;
      if (!state) return;
      carryIds.forEach((id) => {
        const shape = shapesRef.current.find((entry) => entry.id === id);
        const object = findShapeObject(state, id);
        if (shape && object) {
          updateShapeObjectTransform(object, shape);
          followCurvedTextCircleObject(state, id, object);
        }
      });
      syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current);
      state.needsRender = true;
    };
  }, [carryIds]);

  useEffect(() => {
    if (!cruiseAsset) {
      cruisePointerRef.current = null;
      return;
    }
    const state = threeRef.current;
    if (!state) return;
    // As the shape will be made when it is put down: the saved defaults, and the printer's play where they say nothing.
    const customization = withArchPartScale(cruiseAsset.kind, libraryAssetCustomization(cruiseAsset, withPrinterPlay(cruiseAsset.kind, workspaceRef.current.shapeCustomizations[cruiseAsset.kind], getPrinterPlay())));
    // For Grade 2 Braille, wait for liblouis instead of flashing a Grade 1 ghost preview; onLiblouisReady triggers a redraw via drawRound.
    if (cruiseAsset.kind === "braille" && normalizeBrailleGrade(customization?.brailleGrade) === "grade2" && !isLiblouisLoaded()) {
      void loadLiblouis().catch(() => {
        // Error is surfaced by LayerlingEditor when placing the shape.
      });
      return;
    }
    const base = makeShapeFromAsset(cruiseAsset, undefined, customization);
    const workplane = placementWorkplaneRef.current;
    const placed = {
      ...base,
      // The roof (#1931) lies on one flat side, as it will when it is put down.
      ...placementPatchForNewShape(base, workplane, workplane.origin, false, libraryAssetTurnX(cruiseAsset)),
    };
    const shape = prepareNewShapeRef.current ? prepareNewShapeRef.current(cruiseAsset, placed) : placed;
    const object = createShapeObject(shape, false, () => {
      if (threeRef.current) threeRef.current.needsRender = true;
    }, false);
    prepareCruiseGhost(object);
    object.visible = false;
    state.scene.add(object);
    cruisePreviewRef.current = { object, shape };
    state.needsRender = true;
    return () => {
      const latest = threeRef.current;
      latest?.scene.remove(object);
      disposeObject(object);
      if (cruisePreviewRef.current?.object === object) cruisePreviewRef.current = null;
      if (latest) latest.needsRender = true;
    };
  }, [cruiseAsset, cruiseAsset ? workspace.shapeCustomizations[cruiseAsset.kind] : undefined, drawRound]);

  useEffect(() => {
    const pointer = cruisePointerRef.current;
    if (!cruiseAsset || !pointer) return;
    moveCruiseGhost(pointer.x, pointer.y);
  }, [cruiseAsset, moveCruiseGhost, placementWorkplane, drawRound]);

  const storeTapeModel = useCallback((next: TapeModel) => {
    // A new first point, or none, ends an axis lock: it held the point after the old one.
    if (next.startPointId !== tapeModelRef.current.startPointId && !tapePointDragRef.current) setTapeAxisLock(null);
    // Whether the measurements are shown is kept unless the change says otherwise (an explicit true or false).
    const kept = "hidden" in next ? next : { ...next, hidden: tapeModelRef.current.hidden };
    tapeModelRef.current = kept;
    setTapeModel(kept);
  }, [setTapeAxisLock]);

  // Hidden measurements stay in the design and come back with the button (#881).
  const setTapeHidden = useCallback((hidden: boolean) => {
    const current = tapeModelRef.current;
    if (Boolean(current.hidden) === hidden) return;
    storeTapeModel({ ...current, hidden });
  }, [storeTapeModel]);

  useEffect(() => {
    // History view shows an earlier snapshot temporarily; keep the live design's tape measurements intact until it closes or restores.
    if (historyViewActive) return;
    const shapeById = new Map(shapes.map((shape) => [shape.id, shape]));
    // The body as it was when the measurement fitted it, not as it is now.
    const current = withTapeTopologyKeys(tapeModelRef.current, (id) => tapeFittedShapesRef.current.get(id) ?? shapeById.get(id));
    const shapeIds = new Set(shapeById.keys());
    const state = threeRef.current;
    const removedPointIds = new Set<string>();
    let metadataChanged = current !== tapeModelRef.current;
    // A measured round edge whose body made it wider or narrower keeps its measurement (Discussion #2213).
    const resizedEdges = new Map<string, TapeEdgeAttachment>();
    const movedPoints = new Map<string, TapePoint>();
    // A corner or an edge that lies elsewhere on the changed body, such as that of a slot or a wall, takes its
    // measurement along (Discussion #3165). Worked out from the bodies themselves, so a hidden one is no exception.
    if (current.points.length > 0) {
      const { places, edges } = followTapeEdges(current, tapeFittedShapesRef.current, shapeById);
      const keyOf = (id: string) => tapeShapeTopologyKey(shapeById.get(id)!);
      current.points.forEach((point) => {
        const normalized = places.get(point.id);
        if (!normalized || !point.attachment) return;
        const next = { ...point, attachment: { ...point.attachment, normalized, topologyKey: keyOf(point.attachment.shapeId) } };
        const at = state ? tapePointWorld(state, next) : point;
        movedPoints.set(point.id, { ...next, x: at.x, y: at.y, z: at.z });
      });
      current.segments.forEach(({ id, edge }) => {
        const normalizedPoints = edges.get(id);
        if (edge && normalizedPoints) resizedEdges.set(id, { ...edge, normalizedPoints, topologyKey: keyOf(edge.shapeId) });
      });
      if (movedPoints.size > 0) metadataChanged = true;
    }
    const previousShapes = tapeFittedShapesRef.current;
    tapeFittedShapesRef.current = shapeById;
    current.segments.forEach((segment) => {
      const edge = segment.edge;
      if (!edge || !state || resizedEdges.has(segment.id)) return;
      const attachedShape = shapeById.get(edge.shapeId);
      if (!attachedShape || attachedShape.hidden || !tapeObjectBuilt(state, edge.shapeId) || tapeEdgeMatchesTopology(state, edge)) return;
      const resized = tapeResizedRoundEdge(state, edge, previousShapes.get(edge.shapeId));
      if (!resized) return;
      resizedEdges.set(segment.id, resized.edge);
      [segment.startId, segment.endId].forEach((pointId) => {
        const point = current.points.find((entry) => entry.id === pointId);
        // Only the points that sat on this body's edge; the other end of a measurement stays where it is.
        if (!point || point.attachment?.shapeId !== edge.shapeId || tapeAttachmentMatchesTopology(state, point.attachment)) return;
        const moved = resized.movePoint(point);
        if (moved) movedPoints.set(pointId, moved);
      });
    });
    if (resizedEdges.size > 0) metadataChanged = true;
    const updatedPoints = current.points.map((point) => {
      const moved = movedPoints.get(point.id);
      if (moved) return moved;
      if (!point.attachment) return point;
      const attachedShape = shapeById.get(point.attachment.shapeId);
      if (!attachedShape || (state && !attachedShape.hidden && tapeObjectBuilt(state, point.attachment.shapeId) && !tapeAttachmentMatchesTopology(state, point.attachment))) {
        removedPointIds.add(point.id);
        return point;
      }
      const object = state ? findShapeObject(state, point.attachment.shapeId) : null;
      const topologyKey = object?.userData.tapeTopologyKey as string | undefined;
      if (topologyKey && topologyKey !== point.attachment.topologyKey) {
        metadataChanged = true;
        return { ...point, attachment: { ...point.attachment, topologyKey } };
      }
      return point;
    });
    const invalidEdgeSegments = new Set<string>();
    const updatedSegments = current.segments.map((segment) => {
      const resized = resizedEdges.get(segment.id);
      if (resized) return { ...segment, edge: resized };
      if (!segment.edge) return segment;
      const attachedShape = shapeById.get(segment.edge.shapeId);
      if (!attachedShape || (state && !attachedShape.hidden && tapeObjectBuilt(state, segment.edge.shapeId) && !tapeEdgeMatchesTopology(state, segment.edge))) {
        invalidEdgeSegments.add(segment.id);
        return segment;
      }
      const object = state ? findShapeObject(state, segment.edge.shapeId) : null;
      const topologyKey = object?.userData.tapeTopologyKey as string | undefined;
      if (topologyKey && topologyKey !== segment.edge.topologyKey) {
        metadataChanged = true;
        return { ...segment, edge: { ...segment.edge, topologyKey } };
      }
      return segment;
    });
    const provisionalSegments = updatedSegments.filter((segment) => (
      !removedPointIds.has(segment.startId)
      && !removedPointIds.has(segment.endId)
      && !invalidEdgeSegments.has(segment.id)
    ));
    current.segments.filter((segment) => invalidEdgeSegments.has(segment.id)).forEach((segment) => {
      [segment.startId, segment.endId].forEach((pointId) => {
        if (!provisionalSegments.some((candidate) => candidate.startId === pointId || candidate.endId === pointId)) removedPointIds.add(pointId);
      });
    });
    const segments = provisionalSegments.filter((segment) => !removedPointIds.has(segment.startId) && !removedPointIds.has(segment.endId));
    const points = updatedPoints.filter((point) => !removedPointIds.has(point.id));
    const hoverShapeId = current.hover?.attachment?.shapeId ?? current.hover?.circleEdge?.shapeId ?? current.hover?.edge?.shapeId;
    const hoverRemoved = Boolean(hoverShapeId && (
      !shapeIds.has(hoverShapeId)
      || shapeById.get(hoverShapeId)?.hidden
      || (current.hover?.attachment && state && !tapeAttachmentMatchesTopology(state, current.hover.attachment))
    ));
    // The element a measurement under way started on is highlighted where it lay: gone with any change to its body.
    const picked = tapeElementStartRef.current;
    const startBodyChanged = Boolean(picked?.owner
      && (shapeById.get(picked.owner) !== picked.shape || shapeById.get(picked.owner)?.hidden));
    const elementStale = Boolean(current.startElement) && startBodyChanged;
    const startSnapStale = startBodyChanged && Boolean(current.startEdge || current.startNormal);
    const startRemoved = Boolean(current.startPointId && removedPointIds.has(current.startPointId));
    // The hovered element holds world-space coordinates from before this shape update: drop it so no highlight stays behind.
    const hoverElementStale = Boolean(current.hoverElement);
    if (removedPointIds.size === 0 && invalidEdgeSegments.size === 0 && !hoverRemoved && !metadataChanged && !elementStale && !startSnapStale && !hoverElementStale) return;
    if (tapePointDragRef.current && removedPointIds.has(tapePointDragRef.current.pointId)) tapePointDragRef.current = null;
    storeTapeModel({
      points,
      segments,
      startPointId: startRemoved ? null : current.startPointId,
      // What the second point snaps to (across a round edge, square to a face) stays while the first one's body does.
      startEdge: startRemoved || startBodyChanged ? null : current.startEdge,
      startNormal: startRemoved || startBodyChanged ? null : current.startNormal,
      hover: hoverRemoved ? null : current.hover,
      elements: current.elements,
      startElement: startRemoved || elementStale ? null : current.startElement,
      hoverElement: null,
    });
  }, [historyViewActive, shapes, storeTapeModel]);

  const setTapeActive = useCallback((active: boolean) => {
    tapeModeRef.current = active;
    setTapeMode(active);
    if (!active) {
      setTapeQuickDelete(false);
      lastTapePointerRef.current = null;
      const current = tapeModelRef.current;
      storeTapeModel({ ...current, startPointId: null, startEdge: null, startNormal: null, hover: null, startElement: null, hoverElement: null });
    }
  }, [storeTapeModel]);

  /** The protractor's measurement, on screen at once; the render loop follows it while the view turns. */
  const storeProtractorModel = useCallback((next: ProtractorModel) => {
    protractorModelRef.current = next;
    const state = threeRef.current;
    if (!state) return;
    syncProtractorOverlay(state, protractorOpenRef.current, next, protractorOverlayRef, setProtractorOverlay);
    state.needsRender = true;
  }, []);

  useEffect(() => {
    if (historyViewActive) return;
    const current = protractorModelRef.current;
    const next = pruneProtractorModel(current, shapes);
    if (next !== current) storeProtractorModel(next);
  }, [historyViewActive, shapes, storeProtractorModel]);

  /** Opens or puts away the protractor; put away, its measurement goes with it, as nothing of it is saved. */
  const setProtractorActive = useCallback((active: boolean) => {
    protractorOpenRef.current = active;
    setProtractorOpen(active);
    if (!active) storeProtractorModel({ ...EMPTY_PROTRACTOR, kind: protractorModelRef.current.kind });
  }, [storeProtractorModel]);

  // A shape taken up for placing puts down the measuring tools that would
  // otherwise catch its click (the editor does the same for its own tools).
  // So does an editor tool that waits for a click on the model (pivot, lay flat, align faces, paint, a face to pick,
  // a note, carrying): the measuring tools come first in the press and took its clicks (Antigravity round 32).
  const editorPickActive = Boolean(
    pivotPickMode || layFlatPickMode || mateFacePick || matePointPick?.picking || paintPick || cadFacePick || noteMode
    || carryIds?.length || imageCalibrationId || surfaceRegionDrawing,
  );
  useEffect(() => {
    if (!cruiseAsset && !editorPickActive) return;
    setTapeActive(false);
    leaveTapeSubModes();
    tapePointDragRef.current = null;
    cornerRulerModeRef.current = false;
    setCornerRulerMode(false);
    setSectionMeasureMode(false);
    setProtractorActive(false);
  }, [cruiseAsset, editorPickActive, setProtractorActive, setTapeActive]);

  const resolveFreeTapeCandidate = useCallback(
    (
      clientX: number,
      clientY: number,
      ignoredPointId?: string,
      wholeEdges: boolean = tapeWholeEdgesRef.current,
      shiftKey = false,
      quickDeleteModifier = false,
    ): TapeCandidate | null => {
      const state = threeRef.current;
      if (!state) return null;

      const model = tapeModelRef.current;
      const rect = state.renderer.domElement.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      // A finger covers more than a mouse pointer does, so it reaches further (#337).
      const pointReach = pointerReach(12);
      const lineReach = pointerReach(10);
      const referenceReach = pointerReach(14);
      const perpReach = pointerReach(TAPE_PERPENDICULAR_SNAP_PIXELS);
      const activeStartPoint = model.startPointId && model.startPointId !== ignoredPointId
        ? model.points.find((point) => point.id === model.startPointId) ?? null
        : null;
      const moveStartPoint = !activeStartPoint && ignoredPointId
        ? (() => {
            const attachedSegments = model.segments.filter(
              (segment) => !segment.edge && (segment.startId === ignoredPointId || segment.endId === ignoredPointId),
            );
            if (attachedSegments.length !== 1) return null;
            const otherId = attachedSegments[0].startId === ignoredPointId ? attachedSegments[0].endId : attachedSegments[0].startId;
            return model.points.find((point) => point.id === otherId) ?? null;
          })()
        : null;
      const referenceStartPoint = activeStartPoint ?? moveStartPoint;
      const startWorld = referenceStartPoint ? tapePointWorld(state, referenceStartPoint) : null;
      const startNormal = activeStartPoint && model.startNormal
        ? new THREE.Vector3(model.startNormal[0], model.startNormal[1], model.startNormal[2])
        : null;

      // The first point is on a circle: the point across it, which makes the diameter, catches the pointer first.
      if (activeStartPoint && model.startEdge) {
        const across = diameterSnapCandidate(state, activeStartPoint, model.startEdge, localX, localY);
        if (across) return across;
      }
      const closestPoint = model.points.reduce<{ point: TapePoint; distance: number } | null>((closest, point) => {
        if (point.id === ignoredPointId) return closest;
        const screen = projectToScreenInFront(tapePointWorld(state, point), state);
        if (!screen) return closest;
        const distance = Math.hypot(screen.x - localX, screen.y - localY);
        if (distance <= pointReach && (!closest || distance < closest.distance)) {
          return { point, distance };
        }
        return closest;
      }, null);
      if (closestPoint) {
        if (quickDeleteModifier) return null;
        const world = tapePointWorld(state, closestPoint.point);
        return { x: world.x, y: world.y, z: world.z, pointId: closestPoint.point.id, attachment: closestPoint.point.attachment };
      }

      // A reference point catches the pointer like a measuring point does (#334): mark the middle of a circle
      // or of a line, then measure from there.
      if (notesVisibleRef.current) {
        const closestReference = nearestReferenceOnScreen(
          snapReferencePoints(notesRef.current, true),
          (point) => projectToScreenInFront(new THREE.Vector3(point.x, point.y, point.z), state),
          { x: localX, y: localY },
          referenceReach,
        );
        if (closestReference) {
          const { x, y, z } = closestReference;
          const existing = model.points.find((point) => !point.attachment && Math.hypot(point.x - x, point.y - y, point.z - z) < 0.001);
          return { x, y, z, pointId: existing?.id };
        }
      }

      const closestSegment = model.segments.reduce<{ world: THREE.Vector3; distance: number } | null>((closest, segment) => {
        if (segment.startId === ignoredPointId || segment.endId === ignoredPointId) return closest;
        const start = model.points.find((point) => point.id === segment.startId);
        const end = model.points.find((point) => point.id === segment.endId);
        if (!start || !end) return closest;
        const edgePoints = segment.edge ? tapeEdgeWorldPoints(state, segment.edge) : [];
        const worldPoints = edgePoints.length >= 2 ? edgePoints : [tapePointWorld(state, start), tapePointWorld(state, end)];
        for (let index = 0; index + 1 < worldPoints.length; index += 1) {
          const clipped = projectSegmentToScreen(worldPoints[index], worldPoints[index + 1], state);
          if (!clipped) continue;
          const dx = clipped.x2 - clipped.x1;
          const dy = clipped.y2 - clipped.y1;
          const amount = dx * dx + dy * dy > 0.001 ? clamp(((localX - clipped.x1) * dx + (localY - clipped.y1) * dy) / (dx * dx + dy * dy), 0, 1) : 0;
          const distance = Math.hypot(localX - (clipped.x1 + dx * amount), localY - (clipped.y1 + dy * amount));
          if (distance <= lineReach && (!closest || distance < closest.distance)) {
            const fullA = projectToScreenInFront(worldPoints[index], state);
            const fullB = projectToScreenInFront(worldPoints[index + 1], state);
            const worldAmount = fullA && fullB
              ? amount
              : (() => {
                  // Perspective near-plane clip shifted one endpoint: interpolate along the visible world sub-segment.
                  const near = state.camera instanceof THREE.PerspectiveCamera ? Math.max(state.camera.near, 1) : 0;
                  state.camera.updateMatrixWorld();
                  const dA = -worldPoints[index].clone().applyMatrix4(state.camera.matrixWorldInverse).z;
                  const dB = -worldPoints[index + 1].clone().applyMatrix4(state.camera.matrixWorldInverse).z;
                  const t0 = dA < near ? (near - dA) / (dB - dA) : 0;
                  const t1 = dB < near ? 1 - (near - dB) / (dA - dB) : 1;
                  return t0 + (t1 - t0) * amount;
                })();
            let world = worldPoints[index].clone().lerp(worldPoints[index + 1], clamp(worldAmount, 0, 1));
            if (startWorld) {
              const foot = perpendicularFootOnSegment(startWorld, worldPoints[index], worldPoints[index + 1]);
              if (foot) {
                const footScreen = projectToScreenInFront(foot.point, state);
                if (footScreen && (Math.hypot(localX - footScreen.x, localY - footScreen.y) <= perpReach || shiftKey)) {
                  world = foot.point;
                }
              }
            }
            closest = { world, distance };
          }
        }
        return closest;
      }, null);

      if (closestSegment) {
        if (quickDeleteModifier) return null;
        const existing = model.points.find((point) => tapePointWorld(state, point).distanceTo(closestSegment.world) < 0.001);
        return { x: closestSegment.world.x, y: closestSegment.world.y, z: closestSegment.world.z, pointId: existing?.id };
      }

      const selectedShapeIds = selectedIdsRef.current.filter((id) => shapesRef.current.some((shape) => shape.id === id && !shape.hidden));
      const visibleShapeIds = shapesRef.current.filter((shape) => !shape.hidden).map((shape) => shape.id);
      // Between two elements a click takes a whole edge whatever "Measure whole edges" says.
      const measuresWholeEdge = (wholeEdges || tapeElementsRef.current) && !activeStartPoint && !ignoredPointId;
      // A corner or an edge a body hides is left out: on a part full of holes, the corners of the holes in a wall behind
      // took the click from the rim in front (Discussion #2464).
      // The middle of the face under the pointer and of a round edge near it (Discussion #610), each with its mark;
      // while Shift holds the second point square or straight, that wins and the centres stay out of the way.
      const pickOn = (shapeIds: string[]) => {
        let near = shiftKey && startWorld ? null : tapeCentresNear(state, shapeIds, clientX, clientY, tapeElementsRef.current);
        // Between two elements a face is taken as a whole: its middle does not catch the pointer, a hole's still does.
        if (near && tapeElementsRef.current) {
          near = { offers: near.offers.filter((offer) => offer.kind !== "face"), snap: near.snap?.candidate.centre === "face" ? null : near.snap };
        }
        return { centres: near, candidate: pickModelTapeCandidate(state, shapeIds, clientX, clientY, startWorld, startNormal, shiftKey, true, measuresWholeEdge, near?.snap ?? null, tapeElementsRef.current) };
      };
      // The selected bodies come first. Where the pointer finds nothing on them, the other bodies count too, so a
      // point over a body that is not selected lands on it, not on the plate under it (Discussion #2123).
      // The marks the selection offered stay, with those of the other bodies.
      const { centres, candidate: modelCandidate } = pickTapeSelectionFirst(selectedShapeIds, visibleShapeIds, pickOn, (onSelection, onOthers) => ({
        ...onOthers,
        centres: onSelection.centres?.offers.length && onOthers.centres
          ? {
            ...onOthers.centres,
            // A centre both offer, the hole of a selected plate over the face of the box under it, is marked once.
            offers: [
              ...onSelection.centres.offers,
              ...onOthers.centres.offers.filter((offer) => !onSelection.centres!.offers.some((own) => Math.hypot(own.x - offer.x, own.y - offer.y, own.z - offer.z) <= 1e-3)),
            ],
          }
          : onOthers.centres ?? onSelection.centres,
      }));
      const offered = (candidate: TapeCandidate): TapeCandidate => (centres?.offers.length ? { ...candidate, centres: centres.offers } : candidate);
      if (modelCandidate) {
        if (!modelCandidate.edge) return offered(modelCandidate);
        const onEdge = { ...modelCandidate, circleEdge: modelCandidate.edge, edge: measuresWholeEdge ? modelCandidate.edge : undefined };
        // With whole edges off (or when placing the second point of a measurement) the edge is only where a
        // point goes. On a circle it goes on the true circle, not on a side of the polygon the edge is drawn
        // as, so that a diameter or radial distance measures exactly.
        if (!measuresWholeEdge && modelCandidate.attachment?.kind === "edge") {
          const circle = circleOfEdgePoints(tapeEdgeWorldPoints(state, modelCandidate.edge));
          if (circle) {
            const placed = pointOnCircle(circle, new THREE.Vector3(modelCandidate.x, modelCandidate.y, modelCandidate.z));
            const attachment = tapeAttachmentFromWorld(state, modelCandidate.edge.shapeId, placed, "edge");
            if (attachment) return offered({ ...onEdge, x: placed.x, y: placed.y, z: placed.z, attachment });
          }
        }
        return offered(onEdge);
      }

      const raw = toRawPlanePoint(clientX, clientY, state.dragPlane);
      if (!raw) return null;
      const step = snapStep(snapRef.current);
      // A measuring point beside the bodies of any plate, not only the first (Discussion #2323).
      const onPlates = (x: number, z: number) => ({ ...clampToPlates(workspaceRef.current, x, z), y: 0 });
      let snapped = onPlates(snapValue(raw.x, step), snapValue(raw.z, step));
      if (shiftKey && startWorld) {
        const locked = axisLockedPoint(startWorld, new THREE.Vector3(snapped.x, 0, snapped.z), new THREE.Vector3(0, 1, 0));
        snapped = onPlates(locked.x, locked.z);
      }
      const existing = model.points.find((point) => Math.hypot(point.x - snapped.x, point.y, point.z - snapped.z) < 0.001 && !point.attachment);
      return offered({ ...snapped, pointId: existing?.id });
    },
    [toRawPlanePoint],
  );

  // With an axis lock the point stays on the line through where it started. A corner, an edge or a measuring
  // point under the pointer gives how far along it - point at the top corner of another part and the end
  // lands at that height. A face does not catch: it is what the lock is there to look past. Anywhere else the
  // pointer's ray picks the spot on the line, on the grid, so the plate's height is in reach from any corner.
  const resolveTapeCandidate = useCallback(
    (
      clientX: number,
      clientY: number,
      ignoredPointId?: string,
      wholeEdges: boolean = tapeWholeEdgesRef.current,
      shiftKey = false,
      quickDeleteModifier = false,
    ): TapeCandidate | null => {
      const free = resolveFreeTapeCandidate(clientX, clientY, ignoredPointId, wholeEdges, shiftKey, quickDeleteModifier);
      const lock = tapeAxisLockRef.current;
      const state = threeRef.current;
      if (!lock || !state || quickDeleteModifier) return free;
      const direction = axisLockDirection(lock.axis);
      const caught = free && (free.pointId || free.attachment?.kind === "vertex" || free.attachment?.kind === "edge") ? free : null;
      let distance: number | null;
      if (caught) {
        distance = distanceAlongAxis(lock.origin, direction, caught);
      } else {
        aimPickRay(state, clientX, clientY);
        const { origin: rayOrigin, direction: rayDirection } = state.raycaster.ray;
        const nearest = axisDistanceNearestRay(lock.origin, direction, rayOrigin, rayDirection);
        distance = nearest === null ? null : snapAxisDistance(lock.origin, direction, nearest, snapStep(snapRef.current));
      }
      if (distance === null) return null;
      const placed = pointOnAxis(lock.origin, direction, distance);
      const existing = tapeModelRef.current.points.find((point) => point.id !== ignoredPointId && !point.attachment && Math.hypot(point.x - placed.x, point.y - placed.y, point.z - placed.z) < 0.001);
      return { ...placed, pointId: existing?.id };
    },
    [resolveFreeTapeCandidate],
  );

  const selectTapeCandidate = useCallback(
    (candidate: TapeCandidate, pick?: { clientX: number; clientY: number }) => {
      const current = tapeModelRef.current;
      const sameAttachment = (point: TapePoint, attachment: TapeAttachment | undefined) => Boolean(
        attachment
        && point.attachment?.shapeId === attachment.shapeId
        && Math.hypot(
          point.attachment.normalized[0] - attachment.normalized[0],
          point.attachment.normalized[1] - attachment.normalized[1],
          point.attachment.normalized[2] - attachment.normalized[2],
        ) < 1e-5,
      );
      const findExisting = (value: Pick<TapeCandidate, "x" | "y" | "z" | "pointId" | "attachment">) => value.pointId
        ? current.points.find((point) => point.id === value.pointId)
        : current.points.find((point) => sameAttachment(point, value.attachment) || (!point.attachment && !value.attachment && Math.hypot(point.x - value.x, point.y - value.y, point.z - value.z) < 0.001));
      const makePoint = (value: Pick<TapeCandidate, "x" | "y" | "z" | "pointId" | "attachment">) => findExisting(value) ?? {
        id: `tape-point-${++tapeIdRef.current}`,
        x: value.x,
        y: value.y,
        z: value.z,
        attachment: value.attachment,
      };
      const state = threeRef.current;

      // Distance between two elements: the first click takes one, the second measures from it to the one clicked.
      if (tapeElementsRef.current) {
        if (!state) return;
        const element: TapeElement = pick
          ? tapeElementOf(state, candidate, pick.clientX, pick.clientY, true)
          : { kind: "point", at: [candidate.x, candidate.y, candidate.z] };
        // The body an end of the measurement stays on: a circle's centre keeps the attachment the click made.
        const owner = candidate.attachment?.shapeId ?? candidate.circleEdge?.shapeId ?? candidate.edge?.shapeId ?? null;
        const first = tapeElementStartRef.current;
        if (!current.startElement || !first) {
          tapeElementStartRef.current = { owner, shape: shapesRef.current.find((shape) => shape.id === owner) ?? null };
          storeTapeModel({ ...current, elements: true, startPointId: null, startElement: element, hoverElement: null, hover: candidate });
          return;
        }
        const between = distanceBetweenElements(current.startElement, element);
        if (between.distance < 1e-6) {
          onNotice?.(t("status.tapeElementsTouch"));
          return;
        }
        const end = ([x, y, z]: [number, number, number], shapeId: string | null) => {
          const world = new THREE.Vector3(x, y, z);
          const attachment = shapeId ? tapeAttachmentFromWorld(state, shapeId, world, "surface") ?? undefined : undefined;
          return makePoint({ x, y, z, attachment });
        };
        const start = end(between.from, first.owner);
        const finish = end(between.to, owner);
        const points = [...current.points];
        if (!points.some((point) => point.id === start.id)) points.push(start);
        if (!points.some((point) => point.id === finish.id)) points.push(finish);
        const segments = current.segments.some((segment) => !segment.edge && ((segment.startId === start.id && segment.endId === finish.id) || (segment.startId === finish.id && segment.endId === start.id)))
          ? current.segments
          : [...current.segments, { id: `tape-segment-${++tapeIdRef.current}`, startId: start.id, endId: finish.id }];
        storeTapeModel({ points, segments, startPointId: null, startEdge: null, startNormal: null, hover: null, startElement: null, hoverElement: null });
        return;
      }

      if (candidate.edge && !current.startPointId) {
        const worldPoints = state ? tapeEdgeWorldPoints(state, candidate.edge) : [];
        if (worldPoints.length >= 2) {
          const firstAttachment: TapeAttachment = {
            shapeId: candidate.edge.shapeId,
            normalized: candidate.edge.normalizedPoints[0],
            kind: "vertex",
            topologyKey: candidate.edge.topologyKey,
          };
          const lastAttachment: TapeAttachment = {
            shapeId: candidate.edge.shapeId,
            normalized: candidate.edge.normalizedPoints[candidate.edge.normalizedPoints.length - 1],
            kind: "vertex",
            topologyKey: candidate.edge.topologyKey,
          };
          const start = makePoint({ x: worldPoints[0].x, y: worldPoints[0].y, z: worldPoints[0].z, attachment: firstAttachment });
          const endWorld = worldPoints[worldPoints.length - 1];
          const end = makePoint({ x: endWorld.x, y: endWorld.y, z: endWorld.z, attachment: lastAttachment });
          const points = [...current.points];
          if (!points.some((point) => point.id === start.id)) points.push(start);
          if (!points.some((point) => point.id === end.id)) points.push(end);
          const duplicate = current.segments.some((segment) => segment.edge?.key === candidate.edge?.key);
          const segments = duplicate ? current.segments : [...current.segments, { id: `tape-segment-${++tapeIdRef.current}`, startId: start.id, endId: end.id, edge: candidate.edge }];
          storeTapeModel({ points, segments, startPointId: null, startEdge: null, startNormal: null, hover: null });
          return;
        }
      }

      const existing = findExisting(candidate);
      const point = existing ?? makePoint(candidate);
      const points = existing ? current.points : [...current.points, point];
      if (!current.startPointId) {
        const owner = candidate.attachment?.shapeId ?? candidate.circleEdge?.shapeId ?? candidate.edge?.shapeId ?? null;
        tapeElementStartRef.current = { owner, shape: shapesRef.current.find((shape) => shape.id === owner) ?? null };
        storeTapeModel({
          ...current,
          points,
          startPointId: point.id,
          startEdge: candidate.circleEdge ?? null,
          startNormal: candidate.surfaceNormal ?? null,
          hover: { x: point.x, y: point.y, z: point.z, attachment: point.attachment },
          startElement: state && pick ? tapeElementOf(state, candidate, pick.clientX, pick.clientY, false) : null,
          hoverElement: null,
        });
        // A first point a little off the middle gives a slanted line; Shift keeps it straight (#589),
        // which nobody finds by chance (#963). Said once per visit, at the moment it helps.
        if (!tapeShiftHintShownRef.current) {
          tapeShiftHintShownRef.current = true;
          onNotice?.(t("status.tapeShiftHint"));
        }
        return;
      }
      if (current.startPointId === point.id) {
        return;
      }

      const duplicate = current.segments.some(
        (segment) =>
          (segment.startId === current.startPointId && segment.endId === point.id) ||
          (segment.startId === point.id && segment.endId === current.startPointId),
      );
      const segments = duplicate
        ? current.segments
        : [...current.segments, { id: `tape-segment-${++tapeIdRef.current}`, startId: current.startPointId, endId: point.id }];
      storeTapeModel({ points, segments, startPointId: null, startEdge: null, startNormal: null, hover: null });
    },
    [onNotice, storeTapeModel],
  );

  const updateTapeHover = useCallback(
    (clientX: number, clientY: number, altKey = false, shiftKey = false, quickDeleteModifier = false) => {
      if (!tapeModeRef.current) {
        return;
      }
      tapePointerRef.current = { clientX, clientY };
      const candidate = resolveTapeCandidate(
        clientX,
        clientY,
        undefined,
        tapeWholeEdgesRef.current !== altKey,
        shiftKey,
        quickDeleteModifier,
      );
      const current = tapeModelRef.current;
      const hover = candidate;
      const state = threeRef.current;
      // What a click would take, highlighted: always between two elements, else once the first point is placed.
      const hoverElement = hover && state && !quickDeleteModifier && (tapeElementsRef.current || current.startPointId)
        ? tapeElementOf(state, hover, clientX, clientY, tapeElementsRef.current)
        : null;
      if ((!current.hover && !hover) || (current.hover && hover
        && current.hover.edge?.key === hover.edge?.key
        && current.hover.centre === hover.centre
        && sameTapeCentres(current.hover.centres, hover.centres)
        && current.hoverElement?.kind === hoverElement?.kind
        && Math.hypot(current.hover.x - hover.x, current.hover.y - hover.y, current.hover.z - hover.z) < 0.0001)) {
        return;
      }
      storeTapeModel({ ...current, hover, hoverElement, elements: tapeElementsRef.current });
    },
    [resolveTapeCandidate, storeTapeModel],
  );

  useEffect(() => {
    if (!tapeMode) return;
    const syncModifier = (event: KeyboardEvent) => {
      if (event.key !== "Shift" && event.key !== "Control" && event.key !== "Meta" && event.key !== "Alt") return;
      const quickDelete = event.shiftKey || event.ctrlKey || event.metaKey;
      setTapeQuickDelete((current) => (current === quickDelete ? current : quickDelete));
      const last = lastTapePointerRef.current;
      if (last) {
        updateTapeHover(last.clientX, last.clientY, event.altKey, event.shiftKey, quickDelete);
      }
    };
    const clearModifier = () => setTapeQuickDelete(false);
    window.addEventListener("keydown", syncModifier);
    window.addEventListener("keyup", syncModifier);
    window.addEventListener("blur", clearModifier);
    return () => {
      window.removeEventListener("keydown", syncModifier);
      window.removeEventListener("keyup", syncModifier);
      window.removeEventListener("blur", clearModifier);
    };
  }, [tapeMode, updateTapeHover]);

  const removeTapeSegment = useCallback(
    (segmentId: string) => {
      const current = tapeModelRef.current;
      const segments = current.segments.filter((segment) => segment.id !== segmentId);
      const usedPointIds = new Set(segments.flatMap((segment) => [segment.startId, segment.endId]));
      const points = current.points.filter((point) => usedPointIds.has(point.id) || point.id === current.startPointId);
      storeTapeModel({ ...current, points, segments });
    },
    [storeTapeModel],
  );

  const removeTapePoint = useCallback(
    (pointId: string) => {
      const current = tapeModelRef.current;
      const segments = current.segments.filter((segment) => segment.startId !== pointId && segment.endId !== pointId);
      const points = current.points.filter((point) => point.id !== pointId);
      const removedStart = current.startPointId === pointId;
      storeTapeModel({
        ...current,
        points,
        segments,
        startPointId: removedStart ? null : current.startPointId,
        startEdge: removedStart ? null : current.startEdge,
        startNormal: removedStart ? null : current.startNormal,
        startElement: removedStart ? null : current.startElement,
        hoverElement: removedStart ? null : current.hoverElement,
      });
    },
    [storeTapeModel],
  );

  // Clearing every measurement cannot be undone, so it asks first - but only
  // when there is a measurement to lose; a lone start point goes silently.
  const requestClearTape = useCallback(() => {
    const current = tapeModelRef.current;
    if (current.segments.length > 0) {
      setTapeClearPending(true);
    } else if (current.points.length > 0 || current.startElement) {
      storeTapeModel({ ...current, points: [], segments: [], startPointId: null, startElement: null, hoverElement: null });
    }
  }, [storeTapeModel]);

  const confirmClearTape = useCallback(() => {
    tapePointDragRef.current = null;
    storeTapeModel({ points: [], segments: [], startPointId: null, hover: null });
    setTapeClearPending(false);
  }, [storeTapeModel]);

  const setMarqueeFromState = useCallback((marquee: MarqueeState | null) => {
    if (!marquee) {
      setMarqueeRect(null);
      return;
    }
    // Dashed whenever the frame takes what it touches and the direction or Alt makes that a choice.
    setMarqueeTouching((workspaceRef.current.frameByDirection || marquee.reverse) && marqueeMode(workspaceRef.current.frameByDirection, marquee.startX, marquee.currentX, marquee.reverse) === "touch");
    const left = Math.min(marquee.startX, marquee.currentX);
    const top = Math.min(marquee.startY, marquee.currentY);
    setMarqueeRect({
      left,
      top,
      width: Math.abs(marquee.currentX - marquee.startX),
      height: Math.abs(marquee.currentY - marquee.startY),
    });
  }, []);

  const shapesInMarquee = useCallback((rect: { left: number; top: number; right: number; bottom: number }, enclose = false) => {
    const state = threeRef.current;
    if (!state) {
      return [];
    }
    return shapesRef.current
      .filter((shape) => !shape.hidden)
      .filter((shape) => !shape.imagePlate)
      .filter((shape) => !shape.previewOnly)
      .filter((shape) => {
        const bounds = shapeScreenBounds(state, shape);
        if (!bounds || !boundsIntersectRect(bounds, rect)) return false;
        if (enclose) return bounds.allInFront && boundsInsideRect(bounds, rect);
        // The frame only says where the body could be. A spool's bore or the
        // gap between the parts of a group is inside it and still empty.
        return shapeGeometryTouchesScreenRect(state, shape.id, rect) ?? true;
      })
      .map((shape) => shape.id);
  }, []);

  // Alt on the lift arrow: the shapes go up as the preview of a copy, these stand-ins hold the place
  // they never leave (as in a sideways Alt drag), and the copy is made where they are let go (#865).
  const beginLiftDuplicate = useCallback((state: ThreeState, ids: string[]): { standIns: THREE.Object3D[] } | undefined => {
    if (!onDuplicateShapesMoved) return undefined;
    return {
      standIns: ids.flatMap((id) => {
        const visual = findShapeObject(state, id);
        if (!visual?.parent) return [];
        const standIn = visual.clone();
        standIn.traverse((child) => {
          child.userData = {};
        });
        standIn.name = "DuplicateDragStandIn";
        visual.parent.add(standIn);
        return [standIn];
      }),
    };
  }, [onDuplicateShapesMoved]);

  const beginTransform = useCallback(
    (kind: TransformHandleKind, handleKey: string, event: ReactPointerEvent<Element>) => {
      if (event.button !== 0) {
        return;
      }
      // A second finger or the pen on another handle leaves the drag of the first alone (Antigravity, round 28).
      if (!pointerOwnsDrag(transformRef.current, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
      clearMoveDimensions();
      const ids = selectedIdsRef.current;
      const activeWorkplane = placementWorkplaneRef.current;
      const frame = selectionFrameForShapes(shapesRef.current, ids, activeWorkplane);
      const shape = frame?.singleShape ?? shapesRef.current.find((entry) => entry.id === ids[0]);
      if (!frame || !shape || ids.length === 0 || ids.some((id) => shapesRef.current.find((entry) => entry.id === id)?.locked)) {
        return;
      }
      if ((kind === "scale" || kind === "height") && ids.some((id) => holdsShapeLock(shapesRef.current.find((entry) => entry.id === id)))) {
        return;
      }

      const rotationAxis = rotationAxisForHandle(handleKey);
      const resizeHandleKey = handleKey;
      const state = threeRef.current;
      const yBounds = selectionWorldYBounds(frame);
      const handlesLowerSide = handleKey === "bottom-height" || handleKey === "lower-shape";
      // The lift and slide arrows go along the shape's own axes while moves do (J held, or the setting).
      const moveWorkplane = kind === "lift" || kind === "slide"
        ? handleMoveWorkplane(workspaceRef.current, activeWorkplane, ids, shapesRef.current)
        : undefined;
      const lift = liftGeometryForFrame(frame, moveWorkplane ?? activeWorkplane);
      const overlay = transformOverlayRef.current;
      // Close up the arrows stand where the view is, not at the middle of the top (Discussion #2978); their drag is measured there.
      const arrowPlace = kind === "lift" || kind === "slide" ? overlay?.arrowPlace : undefined;
      const arrowShift = new THREE.Vector3(arrowPlace?.shift.x ?? 0, arrowPlace?.shift.y ?? 0, arrowPlace?.shift.z ?? 0);
      const liftOffset = kind === "lift" ? (arrowPlace?.liftOffset ?? liftHandleOffset(lift.height)) * (handlesLowerSide ? -1 : 1) : 0;
      const wheel = kind === "rotate" ? (overlay?.rotationWheels[rotationAxis] ?? overlay?.rotationWheel ?? undefined) : undefined;
      const rotationPlane = kind === "rotate" ? overlay?.rotationPlanes[rotationAxis] : undefined;
      const rotationPlaneCenterData = kind === "rotate" ? overlay?.rotationPlaneCenters[rotationAxis] : undefined;
      const rotationPlaneCenter = rotationPlaneCenterData
        ? new THREE.Vector3(rotationPlaneCenterData.x, rotationPlaneCenterData.y, rotationPlaneCenterData.z)
        : frame.center.clone();
      const rect = state?.renderer.domElement.getBoundingClientRect();
      const localClientX = rect ? event.clientX - rect.left : event.clientX;
      const localClientY = rect ? event.clientY - rect.top : event.clientY;
      const turnFrame = (workspaceRef.current.rotationArrowsOnPlate ? selectionFrameForShapes(shapesRef.current, ids, activeWorkplane, true) : null) ?? frame;
      const axisVector = rotationAxisVectorForFrame(handleKey, turnFrame);
      const pivot = pivotVector(rotationPivotRef.current)
        ?? (kind === "rotate" ? turnCentreForFrame(frame, shapesRef.current, activeWorkplane) : frame.center.clone());
      const rotationCenter = kind === "rotate" ? wheel ?? (state ? projectToScreen(pivot, state) : { x: localClientX, y: localClientY }) : undefined;
      const rotationStartPoint = kind === "rotate" && state ? rayPointOnRotationPlane(state, event.clientX, event.clientY, rotationPlaneCenter, axisVector) : null;
      const rotationStartVector = rotationStartPoint ? rotationStartPoint.sub(rotationPlaneCenter) : undefined;
      const rotationStartPointerAngle = kind === "rotate"
        ? rotationPlanePointerAngle(rotationPlane, localClientX, localClientY, rotationCenter ?? { x: localClientX, y: localClientY })
        : undefined;
      const scaleDrag = kind === "scale"
        ? resizeDragPlaneForFrame(state, frame, workplaneFootprintY(frame, activeWorkplane))
        : undefined;
      const scalePlane = scaleDrag?.plane;
      const scaleFootPlane = scaleDrag?.foot;
      const scaleStartPoint = scalePlane ? resizePlanePoint(event.clientX, event.clientY, scalePlane, scaleFootPlane) ?? undefined : undefined;
      const scaleSigns = kind === "scale" ? resizeSignsForHandle(resizeHandleKey) : undefined;
      const scaleAnchorPoint = kind === "scale" && scaleSigns ? resizeAnchorPointForFrame(frame, scaleSigns) : undefined;
      // The narrowing's dot moves across the body, along the axis its end's width runs on.
      // The corner radius's dot runs along the top's back edge, the width's axis.
      // These dots, and the slope's, sit on the body itself: for one lying on its side (Discussion #1838), whose
      // handles stand upright on the workplane, they run along the body's own axes.
      const ownDot = handleKey === "slope-end" || handleKey === "narrow-end" || handleKey.startsWith("corner-radius") || handleKey === "end-radius" || handleKey.startsWith("bulge-");
      const dotFrame = (ownDot && frame.lying ? selectionFrameForShapes(shapesRef.current, ids) : null) ?? frame;
      const narrowAxis = handleKey === "narrow-end"
        ? (slopeAlongWidth(normalizeSlopeSide(shape.kind, shape.narrowSide)) ? dotFrame.zAxis : dotFrame.xAxis).clone().normalize()
        : handleKey.startsWith("corner-radius") ? dotFrame.xAxis.clone().normalize() : null;
      // A bent tube's end is pulled along the tube, out of its opening.
      const tubeEnd = isBentTubeEndKey(handleKey) ? bentTubeEnds(shape, shapesRef.current).find((entry) => entry.key === handleKey) : undefined;
      if (isBentTubeEndKey(handleKey) && !tubeEnd) return;
      // An X or Y arrow (Discussion #1434) moves the selection along that axis of the workplane. The way is
      // measured on a plane through the axis that faces the camera, as for the lift arrow, so it follows the
      // pointer along a line and does not run off into the distance in a low view as a drag on the plane does.
      const slideAxis = kind === "slide" ? slideAxisForHandle(handleKey) : null;
      const slideVector = slideAxis ? slideAxisVector(moveWorkplane ?? activeWorkplane, slideAxis) : null;
      if (kind === "slide" && !slideVector) {
        return;
      }
      // By the way the camera looks, for a flat camera too (renderFrame.ts, Antigravity round 31).
      const slideFromBelow = Boolean(state && cameraLooksUp(state.camera, lift.axis));
      const liftAxis = slideVector
        ? new THREE.Vector3(slideVector.x, slideVector.y, slideVector.z).normalize()
        : kind === "lift" ? lift.axis : tubeEnd?.way.clone() ?? narrowAxis ?? (kind === "height" ? dotFrame.yAxis.clone().normalize() : undefined);
      const liftHandlePoint = liftAxis
        ? (kind === "slide"
            ? lift.pointAt(slideFromBelow ? lift.low : lift.high).add(arrowShift)
            : kind === "lift"
              ? lift.pointAt(handlesLowerSide ? lift.low : lift.high).add(arrowShift).addScaledVector(liftAxis, liftOffset)
              : tubeEnd ? tubeEnd.point.clone() : framePoint(dotFrame, 0, handlesLowerSide ? dotFrame.min.y : dotFrame.max.y, 0).addScaledVector(liftAxis, liftOffset))
        : undefined;
      const liftPlane = state && liftAxis && liftHandlePoint
        ? axisDragPlaneForCamera(state, liftAxis, liftHandlePoint)
        : undefined;
      const liftStartPoint = liftPlane ? toRawPlanePoint(event.clientX, event.clientY, liftPlane) ?? undefined : undefined;
      // Along the shape's own up the readout counts the way moved, from 0.
      const liftStartValue = kind === "lift"
        ? (moveWorkplane ? 0 : lift.elevation)
        : undefined;
      if (kind === "scale" && !scaleStartPoint) {
        return;
      }
      if ((kind === "lift" || kind === "height" || kind === "slide") && !liftStartPoint) {
        return;
      }
      // On the flat workplane an arrow snaps to the edges and middles of other bodies and the walls it runs
      // into, as a drag does.
      const slideFlat = kind === "slide" && !moveWorkplane && isWorldHorizontalWorkplane(activeWorkplane);
      const slideMoving = slideFlat && workspaceRef.current.objectSnap
        ? unionSnapBox(frame.ids.flatMap((id) => {
            const entry = shapesRef.current.find((candidate) => candidate.id === id);
            return entry ? [worldSnapBox(entry)] : [];
          }))
        : null;
      const slideSnap = slideMoving
        ? {
            moving: slideMoving,
            targets: moveSnapTargets(
              shapesRef.current,
              new Set(frame.ids),
              snapReferencePoints(notesRef.current, notesVisibleRef.current),
              activeWorkplane,
              workspaceRef.current,
              visibleGuideLines(notesRef.current, notesVisibleRef.current),
            ),
            walls: wallSnapForSelection(shapesRef.current, new Set(frame.ids)),
            guideY: activeWorkplane.origin.y,
          }
        : undefined;
      const resizeSnap = kind === "scale" && scaleSigns && state && workspaceRef.current.objectSnap
        ? resizeSnapForHandle(
            state,
            frame,
            scaleSigns,
            shapesRef.current,
            new Set(frame.ids),
            snapReferencePoints(notesRef.current, notesVisibleRef.current),
            activeWorkplane,
            workspaceRef.current,
            visibleGuideLines(notesRef.current, notesVisibleRef.current),
          )
        : undefined;
      rememberResizeAnchor(shape.id, kind, resizeHandleKey);
      event.preventDefault();
      event.stopPropagation();
      capturePointer(event.currentTarget, event.pointerId);
      setEditingRotation(null);
      setEditingCorner(null);
      setPinnedMeasureKey(measureKeyForHandle(kind, handleKey, transformOverlayRef.current));
      if (kind === "height") {
        setHoverMeasureKey(null);
      }
      setActiveRotationWheel(kind === "rotate");
      setActiveTransformKind(kind);
      setSegmentPaused(true);
      setSelectionHelpersVisible(state ?? null, kind !== "rotate");
      if (kind === "rotate") {
        setRotationWheelAxis(rotationAxis);
        setPinnedRotationWheelView(wheel && rotationPlane ? { axis: rotationAxis, wheel: { ...wheel }, plane: { ...rotationPlane } } : null);
      } else {
        setPinnedRotationWheelView(null);
      }
      dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
      transformRef.current = {
        id: shape.id,
        ids: frame.ids,
        kind,
        alongShape: Boolean(moveWorkplane),
        handleKey: resizeHandleKey,
        rotationAxis,
        pointerId: event.pointerId,
        startShape: { ...shape },
        items: frame.ids
          .map((id) => shapesRef.current.find((entry) => entry.id === id))
          .filter((entry): entry is WorkplaneShape => Boolean(entry))
          .map(transformDragItem),
        companions: companionItems(shapesRef.current, ids),
        selectionFrame: frame,
        startScreenAngle: rotationCenter ? screenAngle(localClientX, localClientY, rotationCenter) : 0,
        startClientX: event.clientX,
        startClientY: event.clientY,
        scalePlaneY: kind === "scale" ? yBounds.min : 0,
        scalePlane,
        scaleFootPlane,
        scaleSigns,
        scaleAnchorPoint,
        scaleStartPoint,
        liftAxis,
        liftPlane,
        liftStartPoint,
        liftHandlePoint,
        liftStartValue,
        // Alt copies with the lift arrow (#865) and with the arrows that slide sideways (#2302), as a drag of the body does.
        duplicate: (kind === "lift" || kind === "slide" || kind === "rotate") && event.altKey && state ? beginLiftDuplicate(state, frame.ids) : undefined,
        slideSnap,
        resizeSnap,
        rotationAxisVector: kind === "rotate" ? axisVector : undefined,
        rotationPivot: kind === "rotate" ? pivot : undefined,
        customPivot: kind === "rotate" && Boolean(rotationPivotRef.current),
        rotationPlaneCenter: kind === "rotate" ? rotationPlaneCenter : undefined,
        rotationPlaneView: kind === "rotate" ? rotationPlane : undefined,
        rotationStartPointerAngle,
        rotationStartVector: kind === "rotate" ? rotationStartVector : undefined,
        rotationScreenCenter: rotationCenter,
        rotationScreenSign: kind === "rotate" && state ? rotationScreenSign(axisVector, state.camera) : 1,
        rotationStartQuaternion: kind === "rotate" ? quaternionForShape(shape) : undefined,
        wheelCenter: wheel,
      };
      if (kind === "rotate" && state) {
        const renderRect = state.renderer.domElement.getBoundingClientRect();
        setRotationReadout({
          x: event.clientX - renderRect.left + 18,
          y: event.clientY - renderRect.top - 18,
          text: turnReadout(0),
          angle: 0,
          // The number and the needle count the turn from here, not the angle the body already has (Discussion #2961); the needle starts on the zero wherever the arrow was grabbed (#1672).
          pointerAngle: rotationNeedleAngle(0),
        });
      } else if (kind === "lift" && state) {
        const renderRect = state.renderer.domElement.getBoundingClientRect();
        setRotationReadout({
          x: event.clientX - renderRect.left + 22,
          y: event.clientY - renderRect.top - 34,
          text: formatMeasure(liftStartValue ?? 0, workspaceRef.current.accuracy),
        });
      } else {
        setRotationReadout(null);
      }
      // The way an arrow moves shows in the move dimensions as for a drag, and can be typed after it.
      if (slideFlat && state && moveDimensionsEnabledRef.current) {
        const anchor = moveDimensionAnchorForCamera(state, frame);
        moveDimensionSessionRef.current = {
          active: true,
          originX: anchor.x,
          originZ: anchor.z,
          planeY: anchor.y,
          deltaX: 0,
          deltaZ: 0,
          items: movingItems(transformRef.current).map(({ id, startShape }) => ({ id, startX: startShape.x, startZ: startShape.z })),
        };
      }
      if (state) {
        state.needsRender = true;
        state.controls.enabled = false;
      }
      onInteractionActiveChange?.(true);
    },
    [beginLiftDuplicate, clearMoveDimensions, onInteractionActiveChange, rememberResizeAnchor, toRawPlanePoint],
  );

  /** The reference point a pivot takes under the pointer: a visible one within reach; none with Shift, which asks for a face's centre. */
  const pivotReferenceAt = useCallback((clientX: number, clientY: number, faceCentre = false): THREE.Vector3 | null => {
    const state = threeRef.current;
    if (!state) return null;
    const rect = state.renderer.domElement.getBoundingClientRect();
    const point = pivotReference(
      snapReferencePoints(notesRef.current, true),
      { visible: notesVisibleRef.current, faceCentre },
      (candidate) => projectToScreenInFront(new THREE.Vector3(candidate.x, candidate.y, candidate.z), state),
      { x: clientX - rect.left, y: clientY - rect.top },
      pointerReach(10),
    );
    return point ? new THREE.Vector3(point.x, point.y, point.z) : null;
  }, []);

  const pivotDragCleanupRef = useRef<(() => void) | null>(null);
  const pivotDragPointerRef = useRef<{ pointerId: number; heldBy: Element | null } | null>(null);
  useEffect(() => () => {
    pivotDragCleanupRef.current?.();
  }, []);

  // The pivot marker can be dragged to a new place (#140); it is set where it is let go.
  const beginPivotDrag = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const state = threeRef.current;
    const start = state?.rotationPivot?.clone();
    if (!state || !start) return;
    event.preventDefault();
    event.stopPropagation();
    if (pivotDragCleanupRef.current && dragHeldByAnotherPointer(pivotDragPointerRef.current, event.pointerId)) return;
    pivotDragCleanupRef.current?.();
    pivotDragPointerRef.current = { pointerId: event.pointerId, heldBy: event.currentTarget };
    const marker = event.currentTarget;
    const view = marker.ownerDocument.defaultView ?? window;
    const expectedButtonBit = dragButtonBit(event);
    capturePointer(marker, event.pointerId);
    marker.classList.add("dragging");
    let latest: THREE.Vector3 | null = null;
    let finished = false;
    const show = (point: THREE.Vector3) => {
      state.rotationPivot = point;
      syncTransformOverlay(
        state,
        shapesRef.current,
        renderSelectionIds(),
        transformOverlayRef,
        setTransformOverlay,
        workspaceRef.current.accuracy,
        false,
        false,
        placementWorkplaneRef.current,
        resolvedThemeRef.current,
        workspaceRef.current.dimensionsAlwaysVisible,
        handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, runningMoveAlongShape(dragRef.current, transformRef.current)),
      );
      state.needsRender = true;
    };
    const cleanup = (revert: boolean) => {
      if (finished) return;
      finished = true;
      if (pivotDragCleanupRef.current === cancel) pivotDragCleanupRef.current = null;
      view.removeEventListener("pointermove", move);
      view.removeEventListener("pointerup", finish);
      view.removeEventListener("pointercancel", finish);
      view.removeEventListener("blur", cancel);
      marker.removeEventListener("lostpointercapture", onLostCapture);
      if (marker.hasPointerCapture?.(event.pointerId)) {
        marker.releasePointerCapture(event.pointerId);
      }
      marker.classList.remove("dragging");
      if (revert) show(start);
    };
    const cancel = () => cleanup(true);
    const onLostCapture = (lostEvent: PointerEvent) => {
      if (lostEvent.pointerId !== event.pointerId) return;
      // Chrome may report this mid-drag while the button is down; the listeners on the view end the drag then (#2825).
      if (captureLostMidDrag(lostEvent)) return;
      cleanup(true);
    };
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return;
      // A mouse or pen moving with the started button no longer held cannot be dragging (when pointerdown reported the button, #2838).
      if (dragButtonReleased(moveEvent, expectedButtonBit)) { cleanup(true); return; }
      const point = pivotReferenceAt(moveEvent.clientX, moveEvent.clientY, moveEvent.shiftKey)
        ?? resolvePivotDragPoint(state, moveEvent.clientX, moveEvent.clientY, latest ?? start, moveEvent.shiftKey);
      if (!point) return;
      latest = point;
      show(point);
    };
    const finish = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== event.pointerId) return;
      const moved = latest as THREE.Vector3 | null;
      if (upEvent.type === "pointerup" && moved && moved.distanceTo(start) > 1e-6) {
        cleanup(false);
        onPivotPick?.({ x: moved.x, y: moved.y, z: moved.z });
      } else {
        cleanup(true);
      }
    };
    pivotDragCleanupRef.current = cancel;
    view.addEventListener("pointermove", move);
    view.addEventListener("pointerup", finish);
    view.addEventListener("pointercancel", finish);
    view.addEventListener("blur", cancel);
    marker.addEventListener("lostpointercapture", onLostCapture);
  }, [onPivotPick, pivotReferenceAt, renderSelectionIds]);

  const beginCameraDragFromOverlay = useCallback((event: ReactPointerEvent<Element>) => {
    if (event.button !== 1 && event.button !== 2) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const state = threeRef.current;
    const canvas = state?.renderer.domElement;
    const PointerEventConstructor = canvas?.ownerDocument.defaultView?.PointerEvent;
    if (!canvas || !PointerEventConstructor) {
      return;
    }

    const source = event.nativeEvent;
    canvas.dispatchEvent(
      new PointerEventConstructor("pointerdown", {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: source.pointerId,
        pointerType: source.pointerType,
        isPrimary: source.isPrimary,
        button: source.button,
        buttons: source.buttons,
        clientX: source.clientX,
        clientY: source.clientY,
        screenX: source.screenX,
        screenY: source.screenY,
        ctrlKey: source.ctrlKey,
        shiftKey: source.shiftKey,
        altKey: source.altKey,
        metaKey: source.metaKey,
      }),
    );
  }, []);

  const forwardCameraWheelFromOverlay = useCallback((event: ReactWheelEvent<Element>) => {
    const state = threeRef.current;
    const canvas = state?.renderer.domElement;
    const WheelEventConstructor = canvas?.ownerDocument.defaultView?.WheelEvent;
    if (!canvas || !WheelEventConstructor) {
      return;
    }
    // A size box that has been clicked into takes the wheel itself, as every number field does.
    const target = event.target;
    if (target instanceof HTMLInputElement && target.ownerDocument.activeElement === target) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const source = event.nativeEvent;
    const copy = new WheelEventConstructor("wheel", {
      bubbles: true,
      cancelable: true,
      composed: true,
      deltaX: source.deltaX,
      deltaY: source.deltaY,
      deltaZ: source.deltaZ,
      deltaMode: source.deltaMode,
      clientX: source.clientX,
      clientY: source.clientY,
      screenX: source.screenX,
      screenY: source.screenY,
      ctrlKey: source.ctrlKey,
      shiftKey: source.shiftKey,
      altKey: source.altKey,
      metaKey: source.metaKey,
    });
    noteForwardedWheel(copy, source);
    canvas.dispatchEvent(copy);
  }, []);

  /** The shapes one move of a handle changes, given in one go (Antigravity, round 22); in turn where the editor takes no batch. */
  const updateShapeBatch = useCallback((changes: readonly { id: string; patch: ShapeUpdatePatch }[]) => {
    if (onUpdateShapeBatch) onUpdateShapeBatch(changes);
    else changes.forEach(({ id, patch }) => onUpdateShape(id, patch));
  }, [onUpdateShape, onUpdateShapeBatch]);

  const updateTransform = useCallback(
    (clientX: number, clientY: number, shiftKey = false, altKeyPressed = false) => {
      // The switch "Grow from the middle" does what Alt does for a size handle, with or without the key (Discussion #2671).
      const altKey = altKeyPressed || (growFromCenterRef.current && transformRef.current?.kind === "scale");
      const transform = transformRef.current;
      if (!transform) {
        return false;
      }
      // A handle acts once the pointer has really travelled, as a dragged part does (#150): a click on a size,
      // height, lift, turn or arrow handle with a slightly shaky hand leaves the part as it was. Past that, the
      // handle follows the pointer from where it was pressed.
      if (!transform.hasMoved) {
        if (!dragHasStarted(transform.startClientX, transform.startClientY, clientX, clientY)) return false;
        transform.hasMoved = true;
      }
      transform.lastPointer = { clientX, clientY, shiftKey, altKey: altKeyPressed };
      // What the mouse wheel has added, after the grid: millimetres, or degrees for a turn.
      const nudge = transform.wheelNudge ?? 0;

      const step = snapStep(snapRef.current);
      if (transform.kind === "height") {
        const axis = (transform.liftAxis ?? transform.selectionFrame.yAxis).clone().normalize();
        const currentPoint = transform.liftPlane
          ? toRawPlanePoint(clientX, clientY, transform.liftPlane)
          : null;
        const rawDelta = currentPoint && transform.liftStartPoint
          ? currentPoint.clone().sub(transform.liftStartPoint).dot(axis)
          : 0;
        // Slope along: the dot on the lower end moves that end's height, between the floor's minimum and the body's height.
        // Narrow along: the dot on the narrow end's side moves that end's half-width.
        if (transform.handleKey === "narrow-end") {
          const start = transform.startShape;
          const startWidth = narrowEndWidth(start);
          const full = narrowCrossWidth(start);
          const nextWidth = clamp(startWidth + 2 * (snapValue(rawDelta, step) + nudge), 0, full);
          // The full width is no narrowing and stays unset, as in the panel: a number would narrow the body once it is made wider.
          onUpdateShape(start.id, { narrowEnd: nextWidth >= full - 1e-6 ? undefined : Math.round(nextWidth * 1e4) / 1e4, narrowSide: normalizeSlopeSide(start.kind, start.narrowSide) });
          return true;
        }
        // A bent tube's end: the straight piece at that end, its length on the grid, with the length beside it.
        if (isBentTubeEndKey(transform.handleKey)) {
          const key = transform.handleKey;
          const end = bentTubeEnds(transform.startShape, shapesRef.current).find((entry) => entry.key === key);
          const pulled = end ? bentTubeEndPatch(transform.startShape, key, snapValue(end.length + rawDelta / end.factor, step) + nudge) : null;
          const view = threeRef.current;
          if (!end || !pulled) return false;
          onUpdateShape(transform.id, pulled.patch);
          if (view) {
            const at = projectToScreen(end.point.clone().addScaledVector(end.way, (pulled.length - end.length) * end.factor), view);
            setRotationReadout({ x: at.x + 28, y: at.y - 30, text: formatMeasure(pulled.length, workspaceRef.current.accuracy) });
          }
          return true;
        }
        // The bulge's dot: one face of a shaped cylinder bulges out or dishes in, the wall stays as high as it is.
        if (transform.handleKey.startsWith("bulge-")) {
          const start = transform.startShape;
          onUpdateShape(start.id, bulgeHandlePatch(start, transform.handleKey === "bulge-bottom" ? "bottom" : "top", snapValue(rawDelta, step) + nudge));
          return true;
        }
        // Corner radius: "corner-radius" is the dot of the shared radius, on the top's back right corner; "corner-radius-N" the Nth own
        // radius's dot (back left, back right, front right, front left). Pulled towards its corner the radius shrinks, away from it it grows.
        // The edge dot: the rounding of the top edges, dragged up and down along the body's height.
        if (transform.handleKey === "end-radius") {
          const start = transform.startShape;
          onUpdateShape(start.id, endRadiusDragPatch(start, snapValue(rawDelta, step) + nudge));
          return true;
        }
        if (transform.handleKey.startsWith("corner-radius")) {
          const start = transform.startShape;
          const index = transform.handleKey === "corner-radius" ? undefined : Number(transform.handleKey.slice("corner-radius-".length));
          const moved = snapValue(rawDelta, step) + nudge;
          onUpdateShape(start.id, start.kind === "polygon" ? polygonCornerDragPatch(start, moved) : cornerRadiusDragPatch(start, moved, index));
          return true;
        }
        if (transform.handleKey === "slope-end") {
          const start = transform.startShape;
          const startEnd = slopeEndHeight(start);
          const nextEnd = clamp(startEnd + snapValue(rawDelta, step) + nudge, Math.min(SLOPE_MIN_END, start.height), start.height);
          onUpdateShape(start.id, { slopeEnd: nextEnd >= start.height - 1e-6 ? undefined : Math.round(nextEnd * 1e4) / 1e4, slopeSide: normalizeSlopeSide(start.kind, start.slopeSide) });
          return true;
        }
        const resizingFromBottom = transform.handleKey === "bottom-height";
        // On the flat workplane the face you drag is pulled onto the bottom, middle or top of another body, with its pane
        // (forum, Kanal-Nautiker), as the lift arrow does; Keep proportions lets it go free. A snapped height goes off the grid.
        let heightPull = 0;
        let heightSnapped = false;
        let heightGuides: HeightSnapGuide[] = [];
        const heightState = threeRef.current;
        if (heightState && workspaceRef.current.objectSnap && !proportionLockRef.current) {
          const frame = transform.selectionFrame;
          const standing = Math.abs(frame.yAxis.y) > 0.9999;
          if (transform.heightResizeSnap === undefined) {
            transform.heightResizeSnap = standing && isWorldHorizontalWorkplane(placementWorkplaneRef.current)
              ? liftHeightSnapFor(shapesRef.current, transform.ids, transform.items.map((item) => item.startShape))
              : null;
          }
          const snapBox = transform.heightResizeSnap;
          if (snapBox) {
            const upSign = Math.sign(frame.yAxis.y);
            const bounds = selectionWorldYBounds(frame);
            const face = (resizingFromBottom === (upSign > 0) ? bounds.min : bounds.max) + rawDelta * upSign;
            const pull = heightSnapOffset({ ...snapBox.moving, minY: face, maxY: face }, snapBox.targets, objectSnapThreshold(heightState, transform.liftHandlePoint ?? frame.center));
            if (pull.dy !== null) {
              heightPull = pull.dy * upSign;
              heightSnapped = true;
              heightGuides = pull.guides;
            }
          }
        }
        const rawFrameHeight = transform.selectionFrame.height + (resizingFromBottom ? -(rawDelta + heightPull) : rawDelta + heightPull);
        const printerHeight = printerPresetById(workspaceRef.current.printer)?.height;
        // Laid on its side, the height runs along the plate: the printer's height is then no limit (Discussion #1558).
        const heightUpright = Math.abs(transform.selectionFrame.yAxis.clone().normalize().y) > 0.9999;
        const maxHeight = Math.max(...transform.items.map((item) => heightHandleLimit(workspaceRef.current, item.startShape.kind, transform.selectionFrame.height, printerHeight, heightUpright)));
        // The face you drag lands on the grid of the workplane; a tilted selection keeps the step from where it started.
        // The height that is resized is the frame's own, so its bottom is the frame's too (a copy goes by its box).
        const startLift = liftGeometryForFrame({ ...transform.selectionFrame }, placementWorkplaneRef.current);
        const upright = transform.selectionFrame.yAxis.clone().normalize().dot(startLift.axis) > 0.9999;
        // Dragged past the other face the height goes negative: the body then stands on the other side of
        // that face, which stays where it is (resizeShapeAlongFrameNormal).
        const snappedHeight = heightSnapped
          ? rawFrameHeight
          : upright
          ? heightWithFaceOnGrid(startLift.low, transform.selectionFrame.height, rawFrameHeight, resizingFromBottom, step)
          : transform.selectionFrame.height + snapValue(rawFrameHeight - transform.selectionFrame.height, step);
        // Round the middle, with Alt or the switch, as at the other size handles: the face across goes as far the other way.
        const centred = altKeyPressed || growFromCenterRef.current;
        const gridHeight = centred ? Math.max(MIN_SHAPE_SIZE, 2 * snappedHeight - transform.selectionFrame.height) : snappedHeight;
        // The wheel makes it taller, or deeper past the other face.
        const askedHeight = gridHeight + (gridHeight < 0 ? -nudge : nudge);
        const nextFrameHeight = clamp(
          Math.abs(askedHeight) < MIN_SHAPE_SIZE ? MIN_SHAPE_SIZE : askedHeight,
          -maxHeight,
          maxHeight,
        );
        // The same height as at the last move, within one step of the grid: nothing to give the shapes again.
        if (heightDragHasNewHeight(transform, nextFrameHeight, centred)) {
          // With Keep proportions the other two sizes grow along with the height (Discussion #2758).
          const kept = proportionLockRef.current
            ? resizeKeepingProportionsFromHeight(
                transform.items, transform.selectionFrame, nextFrameHeight, resizingFromBottom, maxHeight,
                Math.max(...transform.items.map((item) => handleDimensionLimit(workspaceRef.current, item.startShape.kind, 260, "across", Math.max(transform.selectionFrame.width, transform.selectionFrame.depth, transform.selectionFrame.height)))),
                transform.companions,
                placementWorkplaneRef.current,
              )
            : null;
          const patches = kept ?? transform.items.map((item) => ({
            id: item.id,
            patch: resizeShapeAlongFrameNormal(item.startShape, transform.selectionFrame, nextFrameHeight, resizingFromBottom, transform.items.length === 1),
          })).concat(companionHeights(transform, nextFrameHeight, resizingFromBottom));
          const finalPatches = centred ? heightPatchesKeepingCenter(movingItems(transform), transform.selectionFrame, patches, placementWorkplaneRef.current) : patches;
          transform.lastHeightLandedFace = transform.heightResizeSnap && workspaceRef.current.objectSnap && !proportionLockRef.current
            ? heightResizeLandedFaceY(transform.items, finalPatches, nextFrameHeight, resizingFromBottom, Math.sign(transform.selectionFrame.yAxis.y))
            : null;
          updateShapeBatch(patchesFromDragStart(transform, finalPatches));
        }
        // The outline and pane show only where the face really landed: not when the size limits, parametric clamps, the least size or the wheel moved it off.
        if (heightState && transform.heightResizeSnap) {
          const snappedFace = heightGuides[0]?.value;
          const landedHeight = centred ? 2 * rawFrameHeight - transform.selectionFrame.height : rawFrameHeight;
          const faceLanded = snappedFace !== undefined
            && transform.lastHeightLandedFace !== null
            && transform.lastHeightLandedFace !== undefined
            && Math.abs(transform.lastHeightLandedFace - snappedFace) < 1e-3;
          const landed = workspaceRef.current.objectSnap && !proportionLockRef.current && heightSnapped && Math.abs(nextFrameHeight - landedHeight) < 1e-6 && faceLanded;
          syncHeightSnapGuides(heightState, landed && detailRef.current.snapGuides ? heightGuides : [], workspaceRef.current.snapHighlight);
        }
        return true;
      }

      if (transform.kind === "lift") {
        const state = threeRef.current;
        const axis = (transform.liftAxis ?? transform.selectionFrame.yAxis).clone().normalize();
        const currentPoint = transform.liftPlane
          ? toRawPlanePoint(clientX, clientY, transform.liftPlane)
          : null;
        const rawDelta = currentPoint && transform.liftStartPoint
          ? currentPoint.clone().sub(transform.liftStartPoint).dot(axis)
          : 0;
        // The bottom lands on the grid of the workplane, not a step from where it stood.
        // Along the shape's own up: whole grid steps from where it started.
        let delta = transform.alongShape
          ? snapValue(rawDelta, step)
          : liftDeltaOnGrid(liftGeometryForFrame(transform.selectionFrame, placementWorkplaneRef.current).low, rawDelta, step);
        // On the flat workplane the bottom, middle or top that comes near one of another body is pulled onto it (forum,
        // Kanal-Nautiker); Alt lets the selection go free.
        let liftGuides: HeightSnapGuide[] = [];
        let liftSnapped = false;
        if (state && !transform.alongShape && Math.abs(axis.y) > 0.999 && workspaceRef.current.objectSnap) {
          if (transform.liftHeightSnap === undefined) {
            transform.liftHeightSnap = isWorldHorizontalWorkplane(placementWorkplaneRef.current)
              ? liftHeightSnapFor(shapesRef.current, transform.ids, transform.items.map((item) => item.startShape), measuredHeightBox)
              : null;
          }
          const snapBox = transform.liftHeightSnap;
          if (snapBox && !altKey) {
            const rise = rawDelta * Math.sign(axis.y);
            const raised = { ...snapBox.moving, minY: snapBox.moving.minY + rise, maxY: snapBox.moving.maxY + rise };
            const pull = heightSnapOffset(raised, snapBox.targets, objectSnapThreshold(state, transform.liftHandlePoint ?? transform.selectionFrame.center));
            if (pull.dy !== null) {
              delta = (rise + pull.dy) * Math.sign(axis.y);
              liftGuides = pull.guides;
              liftSnapped = true;
            }
          }
        }
        // The wheel's fine steps go on top of the grid and the height snap.
        delta += nudge;
        const { changes, clamped: liftElevationClamped } = liftedPatches(transform, axis, delta);
        if (transform.duplicate) transform.duplicate.last = changes[0]?.patch;
        updateShapeBatch(changes);
        if (state && !transform.alongShape && Math.abs(axis.y) > 0.999 && (workspaceRef.current.objectSnap || transform.liftHeightSnap)) {
          const landed = workspaceRef.current.objectSnap && liftSnapped && Math.abs(nudge) < 1e-6 && !liftElevationClamped;
          syncHeightSnapGuides(state, landed && detailRef.current.snapGuides ? liftGuides : [], workspaceRef.current.snapHighlight);
        }
        if (state && !transform.duplicate && moveDimensionsEnabledRef.current) {
          const session = moveDimensionSessionRef.current?.lift
            ? moveDimensionSessionRef.current
            : (moveDimensionSessionRef.current = liftMoveDimensionSession(state, transform, axis));
          if (session.lift) session.lift.delta = delta;
          session.active = true;
          syncMoveDimensionOverlay(
            state,
            session,
            moveDimensionOverlayRef,
            setMoveDimensionOverlay,
            workspaceRef.current.accuracy,
            resolvedThemeRef.current,
          );
        }
        if (state) {
          const readoutWorld = (transform.liftHandlePoint ?? transform.selectionFrame.center).clone().addScaledVector(axis, delta);
          const readoutPoint = projectToScreen(readoutWorld, state);
          setRotationReadout({
            x: readoutPoint.x + 28,
            y: readoutPoint.y - 30,
            text: formatMeasure((transform.liftStartValue ?? 0) + delta, workspaceRef.current.accuracy),
          });
        }
        return true;
      }

      if (transform.kind === "slide") {
        const state = threeRef.current;
        const axis = (transform.liftAxis ?? transform.selectionFrame.xAxis).clone().normalize();
        const currentPoint = transform.liftPlane
          ? toRawPlanePoint(clientX, clientY, transform.liftPlane)
          : null;
        const rawDelta = currentPoint && transform.liftStartPoint
          ? currentPoint.clone().sub(transform.liftStartPoint).dot(axis)
          : 0;
        // Whole grid steps from where it started, as a drag moves.
        let delta = snapValue(rawDelta, step);
        const snap = transform.slideSnap;
        if (snap && state) {
          // As in a drag, an edge or the middle that comes near one of another body is pulled onto it, and a side onto
          // a wall; Alt lets the selection go free. On the flat workplane the axis is X or minus Z of the scene.
          const alongX = Math.abs(axis.x) >= Math.abs(axis.z);
          let guides: ObjectSnapGuide[] = [];
          if (!altKey) {
            const moved = shiftSnapBox(snap.moving, axis.x * rawDelta, axis.z * rawDelta);
            const walls = snap.walls ? moveSnapWalls(state, snap.walls, moved, [alongX ? "x" : "z"]) : undefined;
            const pull = objectSnapOffset(moved, snap.targets, objectSnapThreshold(state, currentPoint ?? transform.selectionFrame.center), walls);
            const extra = alongX ? pull.dx : pull.dz;
            if (extra !== null) {
              delta = rawDelta + extra / (alongX ? axis.x : axis.z);
              guides = objectSnapOffset(shiftSnapBox(snap.moving, axis.x * delta, axis.z * delta), snap.targets, 1e-4, walls)
                .guides.filter((guide) => guide.axis === (alongX ? "x" : "z"));
            }
          }
          syncObjectSnapGuides(state, detailRef.current.snapGuides ? guides : [], snap.guideY + 0.06, undefined, workspaceRef.current.snapHighlight);
        }
        delta += nudge;
        const changes = slidPatches(transform, axis, delta);
        if (transform.duplicate) {
          transform.duplicate.last = { ...changes[0].patch, elevation: changes[0].patch.elevation ?? transform.items[0].startShape.elevation ?? 0 };
        }
        updateShapeBatch(changes);
        const session = moveDimensionSessionRef.current;
        if (state && session && !session.lift && !session.keyboard) {
          session.deltaX = axis.x * delta;
          session.deltaZ = axis.z * delta;
          session.active = true;
          syncMoveDimensionOverlay(
            state,
            session,
            moveDimensionOverlayRef,
            setMoveDimensionOverlay,
            workspaceRef.current.accuracy,
            resolvedThemeRef.current,
          );
        } else if (state) {
          // Off the flat workplane there are no move dimensions: the way stands at the pointer.
          const readoutPoint = projectToScreen((transform.liftHandlePoint ?? transform.selectionFrame.center).clone().addScaledVector(axis, delta), state);
          setRotationReadout({
            x: readoutPoint.x + 28,
            y: readoutPoint.y - 30,
            text: formatMeasure(delta, workspaceRef.current.accuracy),
          });
        }
        return true;
      }

      if (transform.kind === "scale") {
        let worldPoint = transform.scalePlane ? resizePlanePoint(clientX, clientY, transform.scalePlane, transform.scaleFootPlane) : null;
        if (!worldPoint) {
          return true;
        }
        const maxSize = transform.items.length === 1
          ? handleDimensionLimit(workspaceRef.current, transform.startShape.kind, 220, "across", Math.max(transform.selectionFrame.width, transform.selectionFrame.depth, transform.selectionFrame.height))
          : Math.max(...transform.items.map((item) => handleDimensionLimit(workspaceRef.current, item.startShape.kind, 260, "across", Math.max(transform.selectionFrame.width, transform.selectionFrame.depth, transform.selectionFrame.height))));
        // A side handle stops at the edges of other bodies and the walls it runs into (Discussion #1647), a corner handle
        // each of its two sides; with Alt the body still grows from its middle and the dragged sides snap all the same.
        // A snapped size goes off the grid.
        const snap = transform.resizeSnap;
        const snapState = threeRef.current;
        let freeAxes: ("x" | "z")[] = [];
        if (snap && snapState) {
          let guides: ObjectSnapGuide[] = [];
          if (!(shiftKey || proportionLockRef.current)) {
            const frame = transform.selectionFrame;
            const signs = transform.scaleSigns ?? resizeSignsForHandle(transform.handleKey);
            const anchorPoint = altKey ? frame.center : transform.scaleAnchorPoint ?? resizeAnchorPointForFrame(frame, signs);
            const pull = transform.scaleStartPoint ? worldPoint.clone().sub(transform.scaleStartPoint) : null;
            const snapped = snapResizeSides(snap.sides, frame, signs, pull, anchorPoint, altKey, step, maxSize, objectSnapThreshold(snapState, worldPoint), transform.items.length === 1 ? transform.startShape : undefined);
            worldPoint = worldPoint.clone().add(snapped.shift);
            freeAxes = snapped.freeAxes;
            guides = snapped.guides;
          }
          syncObjectSnapGuides(snapState, detailRef.current.snapGuides ? guides : [], snap.guideY + 0.06, undefined, workspaceRef.current.snapHighlight);
        }
        if (transform.items.length === 1) {
          const next = resizeShapeFromFrameHandle(transform, worldPoint, transform.handleKey, shiftKey || proportionLockRef.current, altKey, step, maxSize, freeAxes, proportionLockRef.current, placementWorkplaneRef.current);
          onUpdateShape(transform.id, patchesFromDragStart(transform, [{ id: transform.id, patch: next }])[0].patch);
          // Shift keeps the proportions at a corner only.
          const signs = transform.scaleSigns ?? resizeSignsForHandle(transform.handleKey);
          const along = companionsOfLoneResize(transform, next, placementWorkplaneRef.current, proportionLockRef.current || (shiftKey && signs.x !== 0 && signs.z !== 0));
          if (along.length) updateShapeBatch(patchesFromDragStart(transform, along));
        } else {
          updateShapeBatch(patchesFromDragStart(transform, resizeSelectionFromHandle(transform, worldPoint, transform.handleKey, shiftKey || proportionLockRef.current, altKey, step, maxSize, freeAxes, proportionLockRef.current)));
        }
        return true;
      }

      const point = toPlanePoint(clientX, clientY);
      if (!point && transform.kind !== "rotate") {
        return true;
      }

      const state = threeRef.current;
      const rotationCenter = transform.rotationScreenCenter ?? transform.wheelCenter;
      if (!state || !rotationCenter) {
        return true;
      }
      const rect = state.renderer.domElement.getBoundingClientRect();
      const localClientX = clientX - rect.left;
      const localClientY = clientY - rect.top;
      const axisVector = (transform.rotationAxisVector ?? rotationAxisVectorForFrame(transform.handleKey, transform.selectionFrame)).clone().normalize();
      const pivot = transform.rotationPivot ?? transform.selectionFrame.center;
      const planeCenter = transform.rotationPlaneCenter ?? pivot;
      const currentPoint = rayPointOnRotationPlane(state, clientX, clientY, planeCenter, axisVector);
      const rawDelta =
        currentPoint && transform.rotationStartVector && transform.rotationStartVector.lengthSq() > 0.000001
          ? THREE.MathUtils.radToDeg(signedAngleAroundAxis(transform.rotationStartVector, currentPoint.sub(planeCenter), axisVector))
          : THREE.MathUtils.radToDeg(unwrapRadians(screenAngle(localClientX, localClientY, rotationCenter) - transform.startScreenAngle)) * (transform.rotationScreenSign ?? 1);
      const localRotationPointer = rotationPlanePointerLocal(transform.rotationPlaneView, localClientX, localClientY);
      const insideSnapWheel = localRotationPointer
        ? Math.hypot(localRotationPointer.x, localRotationPointer.y) <= ROTATION_PROTRACTOR_OUTER_RADIUS
        : Boolean(
          transform.wheelCenter
          && Math.hypot(localClientX - transform.wheelCenter.x, localClientY - transform.wheelCenter.y) <= transform.wheelCenter.radius
        );
      const rawPointerAngle = rotationPlanePointerAngle(transform.rotationPlaneView, localClientX, localClientY, rotationCenter);
      const wheelSnapDegrees = shiftKey ? ROTATION_WHEEL_SHIFT_SNAP_DEGREES : ROTATION_WHEEL_SNAP_DEGREES;
      const wheelDirectionSign = transform.rotationPlaneView?.directionSign ?? -1;
      const snappedWheel = insideSnapWheel
        ? snappedWheelRotation(
            rawPointerAngle,
            transform.rotationStartPointerAngle
              ?? rawPointerAngle - rawDelta * wheelDirectionSign,
            wheelDirectionSign,
            wheelSnapDegrees,
          )
        : null;
      const wheelRotation = snappedWheel
        ? continuousSnappedWheelRotation(
            snappedWheel,
            wheelSnapDegrees,
            transform.rotationWheelSnapDegrees,
            transform.rotationWheelAppliedDelta,
            transform.rotationWheelAppliedPointerAngle,
            transform.rotationWheelDeltaOffset,
            transform.rotationWheelPointerOffset,
          )
        : null;
      if (wheelRotation) {
        transform.rotationWheelSnapDegrees = wheelSnapDegrees;
        transform.rotationWheelDeltaOffset = wheelRotation.deltaOffset;
        transform.rotationWheelPointerOffset = wheelRotation.pointerOffset;
        transform.rotationWheelAppliedDelta = wheelRotation.delta;
        transform.rotationWheelAppliedPointerAngle = wheelRotation.pointerAngle;
      } else {
        transform.rotationWheelSnapDegrees = undefined;
        transform.rotationWheelDeltaOffset = undefined;
        transform.rotationWheelPointerOffset = undefined;
        transform.rotationWheelAppliedDelta = undefined;
        transform.rotationWheelAppliedPointerAngle = undefined;
      }
      const delta = (wheelRotation?.delta ?? snappedRotationDelta(rawDelta, false, shiftKey)) + nudge;

      const deltaQuaternion = new THREE.Quaternion().setFromAxisAngle(axisVector, THREE.MathUtils.degToRad(delta));
      const rotationDelta = deltaQuaternion.clone();
      if (state) {
        setRotationReadout({
          x: transform.wheelCenter ? transform.wheelCenter.x : localClientX + 18,
          y: transform.wheelCenter ? transform.wheelCenter.y - 92 : localClientY - 18,
          text: turnReadout(delta),
          angle: delta,
          // Zero plus the turn applied, so the needle sits on the tick the readout names (#1672).
          pointerAngle: rotationNeedleAngle(delta, wheelDirectionSign),
          fine: shiftKey && insideSnapWheel,
        });
      }
      if (transform.duplicate && Math.abs(delta) <= 0.0005) transform.duplicate.rotated = undefined;
      const changes = turnedPatches(transform, rotationDelta, pivot);
      // A turn that ends back at 0° makes no copy, as a body drag that ends where it began (#2403).
      if (transform.duplicate && Math.abs(delta) > 0.0005) transform.duplicate.rotated = Object.fromEntries(changes.map(({ id, patch }) => [id, patch]));
      updateShapeBatch(changes);
      return true;
    },
    [onUpdateShape, toPlanePoint, toRawPlanePoint, updateShapeBatch],
  );

  const suppressLiftEditAfterDrag = useCallback(() => {
    suppressNextLiftEditRef.current = true;
    window.setTimeout(() => {
      suppressNextLiftEditRef.current = false;
    }, 250);
  }, []);

  const suppressCornerEditAfterDrag = useCallback(() => {
    suppressNextCornerEditRef.current = true;
    window.setTimeout(() => {
      suppressNextCornerEditRef.current = false;
    }, 250);
  }, []);

  /** After a lift the way stays shown at the body and can be typed; a lift that went nowhere shows none. */
  const settleLiftMoveDimension = useCallback(() => {
    const session = moveDimensionSessionRef.current;
    if (session?.lift && Math.abs(session.lift.delta) > 1e-9) {
      session.active = false;
    } else {
      clearMoveDimensions();
    }
    if (threeRef.current) {
      syncMoveDimensionOverlay(
        threeRef.current,
        moveDimensionSessionRef.current,
        moveDimensionOverlayRef,
        setMoveDimensionOverlay,
        workspaceRef.current.accuracy,
        resolvedThemeRef.current,
      );
    }
  }, [clearMoveDimensions]);

  /**
   * After an X or Y arrow (Discussion #1434) the way stays shown at the body and can be typed, as after a
   * drag; an arrow that went nowhere shows none. The snap lines go.
   */
  const settleSlide = useCallback(() => {
    const session = moveDimensionSessionRef.current;
    if (session && !session.lift && (Math.abs(session.deltaX) > 1e-9 || Math.abs(session.deltaZ) > 1e-9)) {
      session.active = false;
    } else {
      clearMoveDimensions();
    }
    const state = threeRef.current;
    if (state) {
      syncObjectSnapGuides(state, [], 0);
      syncMoveDimensionOverlay(
        state,
        moveDimensionSessionRef.current,
        moveDimensionOverlayRef,
        setMoveDimensionOverlay,
        workspaceRef.current.accuracy,
        resolvedThemeRef.current,
      );
    }
  }, [clearMoveDimensions]);

  /**
   * An arrow dragged with Alt (#865): the shapes went along as the copies would, while a picture stood in for
   * them at the start. On letting go the picture goes and the editor, in one step, puts the shapes back where they
   * started and makes the copies where they went (#2302). Putting them back first through onUpdateShape only queued
   * that change, so the copies were often made from the moved shapes: the original stayed moved and the copy landed
   * twice as far.
   */
  const settleTransformDuplicate = useCallback((transform: TransformDragState) => {
    if (!transform.duplicate) return;
    transform.duplicate.standIns.forEach((standIn) => standIn.removeFromParent());
    if (transform.kind === "rotate") {
      // The turned shapes stood in for the copies (#2403): they go back, the copies keep the turn.
      const rotated = transform.duplicate.rotated;
      // Without a turn left the shapes already stand as they began, so nothing is written back: a full write
      // would rebuild a sketch body or be refused on a locked shape.
      if (rotated && Object.keys(rotated).length > 0 && onDuplicateShapesRotated) {
        onDuplicateShapesRotated(movingItems(transform).map((item) => item.startShape), rotated);
      }
      return;
    }
    // The way shown belongs to the shapes, which go back; typing it would move the original, so it goes, as
    // after a copy dragged by the body.
    clearMoveDimensions();
    const first = transform.items[0];
    const last = transform.duplicate.last;
    const delta = first && last
      ? { dx: last.x - first.startShape.x, dz: last.z - first.startShape.z, delevation: last.elevation - (first.startShape.elevation ?? 0) }
      : null;
    const origins = Object.fromEntries(movingItems(transform).map((item) => [
      item.id,
      { x: item.startShape.x, z: item.startShape.z, elevation: item.startShape.elevation ?? 0 },
    ]));
    if (delta && onDuplicateShapesMoved && (delta.dx !== 0 || delta.dz !== 0 || delta.delevation !== 0)) {
      onDuplicateShapesMoved(movingItems(transform).map((item) => item.id), delta, origins);
      return;
    }
    // Back where it started: no copy, and the shapes stand where they were.
    movingItems(transform).forEach((item) => onUpdateShape(item.id, origins[item.id]));
  }, [clearMoveDimensions, onDuplicateShapesMoved, onDuplicateShapesRotated, onUpdateShape]);

  const finishTransform = useCallback((event: ReactPointerEvent<Element>) => {
    const transform = transformRef.current;
    if (!transform) {
      return;
    }
    // A capture lost while the button is still down does not end the drag (#2825): the view takes the pointer over, so
    // its moves go on and its release is not lost on the inspector or a toolbar.
    if (captureLostMidDrag(event)) {
      if (pointerOwnsDrag(transform, event.pointerId, (id) => pointersHeldRef.current.has(id))) {
        try { hostRef.current?.setPointerCapture(event.pointerId); } catch { /* the pointer is gone already */ }
      }
      return;
    }
    // Only the pointer that took the handle lets it go: a second finger lifted mid-drag is not its end (Antigravity, round 28).
    if (!pointerOwnsDrag(transform, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
    if (event.currentTarget.hasPointerCapture(transform.pointerId)) {
      event.currentTarget.releasePointerCapture(transform.pointerId);
    }
    // A cancelled drag (the palm taken for a touch, a gesture of the system, or lost pointer capture) is taken back as Esc does:
    // the shapes go back where they were and an Alt drag makes no copy (#2403, Antigravity round 28).
    if (event.type === "pointercancel" || event.type === "lostpointercapture") {
      cancelActiveDragRef.current();
      return;
    }
    // A click on a bent tube's end picks its segment, as one on the tube does. Pulled, the panel stays at the segment it
    // showed, so its bend angle still turns the same bend.
    if (!transform.hasMoved && isBentTubeEndKey(transform.handleKey)) {
      const { id: shapeId } = transform.startShape;
      const index = bentTubeEndSegment(transform.startShape, transform.handleKey, shapesRef.current);
      if (index !== null) setBentTubePick((current) => ({ shapeId, index, selected: true, count: (current?.count ?? 0) + 1 }));
    }
    // A turn with Alt is made on the copies, which the editor bakes itself (#2403).
    const bakeRotatedShapes = transform.kind === "rotate" && transform.hasMoved && !transform.duplicate ? movingItems(transform).map((item) => item.id) : [];
    settleTransformDuplicate(transform);
    if (transform.kind === "lift") {
      setPinnedMeasureKey(getElevationMeasureKey(transformOverlayRef.current));
      settleLiftMoveDimension();
    }
    if (transform.kind === "slide") {
      setPinnedMeasureKey(null);
      settleSlide();
    }
    if (transform.kind === "lift" && transform.hasMoved) {
      suppressLiftEditAfterDrag();
    }
    if (transform.kind === "scale" && transform.hasMoved) {
      suppressCornerEditAfterDrag();
    }
    if ((transform.resizeSnap || transform.kind === "lift" || transform.kind === "height") && threeRef.current) {
      syncObjectSnapGuides(threeRef.current, [], 0);
    }
    if (transform.kind === "rotate" && transform.hasMoved) {
      suppressNextRotationEditRef.current = true;
      window.setTimeout(() => {
        suppressNextRotationEditRef.current = false;
      }, 250);
    }
    transformRef.current = null;
    setActiveRotationWheel(false);
    setActiveTransformKind(null);
    setSegmentPaused(false);
    setPinnedRotationWheelView(null);
    setRotationReadout(null);
    if (threeRef.current) {
      setSelectionHelpersVisible(threeRef.current, true);
      if (transform.hasMoved) {
        syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current);
      }
      threeRef.current.controls.enabled = true;
      threeRef.current.needsRender = true;
    }
    onInteractionActiveChange?.(false);
    bakeRotatedShapes.forEach((id) => onUpdateShape(id, { bakeTransform: true }));
  }, [onInteractionActiveChange, onUpdateShape, settleLiftMoveDimension, settleSlide, settleTransformDuplicate, suppressCornerEditAfterDrag, suppressLiftEditAfterDrag]);
  const finishTransformRef = useRef(finishTransform);
  finishTransformRef.current = finishTransform;

  // The body's own side a mark on the plate stands for (#419): on a body turned on its side or laid flat, the width
  // on screen can be its own depth or height. The same mapping as the size patch below.
  const ownAxisForMark = useCallback((shape: WorkplaneShape, markAxis: "width" | "depth" | "height"): "width" | "depth" | "height" => {
    const sizeFrame = selectionFrameForShapes([shape], [shape.id]);
    const markFrame = selectionFrameForShapes([shape], [shape.id], placementWorkplaneRef.current);
    return (markFrame && sizeFrame ? ownSideForMark(markFrame, sizeFrame, markAxis)?.axis : null) ?? markAxis;
  }, []);

  // The selected bodies the sizes on screen belong to: the visible ones, however many hidden ones are selected with them.
  const sizedBodies = useCallback(() => measuredOf(selectedIdsRef.current.flatMap((id) => shapesRef.current.find((entry) => entry.id === id) ?? [])), []);
  // The body whose held edge a size box remembers.
  const resizeAnchorId = useCallback(() => {
    const sized = sizedBodies();
    return sized.length === 1 ? sized[0].id : selectedIdsRef.current[0];
  }, [sizedBodies]);

  // The calculation a box was last set from (#180), while it still gives the body's size; the
  // box then opens on the formula instead of the number, as the Properties field does.
  const formulaForDimensionMark = useCallback((mark: DimensionMark): string | undefined => {
    if (mark.axis !== "width" && mark.axis !== "depth" && mark.axis !== "height") return undefined;
    const shape = sizedBodies()[0];
    if (!shape) return undefined;
    // The field the mark sets on a body turned on its side or laid flat is one of its own sides, as the size is.
    const axis = ownAxisForMark(shape, mark.axis);
    const formula = shape.formulas?.[DIMENSION_FORMULA_FIELDS[axis]];
    if (!formula) return undefined;
    const frame = selectionFrameForShapes([shape], [shape.id]);
    const extent = axis === "width" ? frame?.width ?? shapeWidth(shape) : axis === "depth" ? frame?.depth ?? shapeDepth(shape) : frame?.height ?? shape.height;
    return formulaMatchesMillimeters(formula, extent, parseMeasureMm) ? formula : undefined;
  }, [ownAxisForMark, sizedBodies]);

  // Whether the framing square counts this size to the middle of the body: typing it then grows the body to both sides.
  const rulerCountsToMiddle = useCallback((axis: string) => {
    const ruler = cornerRulerModelRef.current[0];
    const modes = cornerRulerAxisModes(ruler?.mode, ruler?.axisModes);
    return (axis === "width" ? modes.x : axis === "depth" ? modes.z : axis === "height" ? modes.elevation : "endpoint") === "midpoint";
  }, []);

  // The calculation the lone selected body's height above the plate was set from (#180), if it still holds.
  const elevationFormulaFor = useCallback((elevation: number): string | undefined => {
    const sized = sizedBodies();
    if (sized.length !== 1) return undefined;
    const formula = sized[0].formulas?.[DIMENSION_FORMULA_FIELDS.elevation];
    return formulaMatchesMillimeters(formula, elevation, parseMeasureMm) ? formula : undefined;
  }, [sizedBodies]);

  // The selection's height above the plate as the lift arrow measures it, unrounded; null with nothing selected.
  const currentLiftElevation = useCallback((): number | null => {
    const activeWorkplane = placementWorkplaneRef.current;
    const frame = selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, activeWorkplane);
    return frame ? liftGeometryForFrame(frame, activeWorkplane).elevation : null;
  }, []);

  const beginDimensionEdit = useCallback((mark: DimensionMark) => {
    const id = resizeAnchorId();
    const isCornerRulerMidpoint = rulerCountsToMiddle(mark.axis);
    if (id && (mark.axis === "width" || mark.axis === "depth" || mark.axis === "height") && !isCornerRulerMidpoint) {
      rememberResizeAnchor(id, mark.axis === "height" ? "height" : "scale", mark.handleKey);
    } else {
      lastResizeAnchorRef.current = null;
    }
    setPinnedMeasureKey(mark.handleKey);
    // The height above the plate, shown with the other sizes (#979), keeps its calculation as the arrow's box does. It is
    // matched against the body's real height, not the label, which is rounded (to 1/64 in in inches).
    const formula = mark.axis === "elevation" ? elevationFormulaFor(currentLiftElevation() ?? parseMeasureMm(mark.label)) : formulaForDimensionMark(mark);
    const value = formula ?? mark.label;
    dimensionEditedRef.current = false;
    setEditingDimension({ key: mark.key, axis: mark.axis, x: mark.labelX, y: mark.labelY, label: mark.label, value, original: value });
  }, [currentLiftElevation, elevationFormulaFor, formulaForDimensionMark, rememberResizeAnchor, resizeAnchorId]);

  const beginLiftEdit = useCallback((handleKey: string, x: number, y: number) => {
    if (suppressNextLiftEditRef.current) {
      suppressNextLiftEditRef.current = false;
      return;
    }
    const activeWorkplane = placementWorkplaneRef.current;
    const frame = selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, activeWorkplane);
    if (!frame) {
      return;
    }
    const elevation = liftGeometryForFrame(frame, activeWorkplane).elevation;
    const elevationMark = Object.values(transformOverlayRef.current?.dimensions ?? {})
      .flat()
      .find((entry) => entry.axis === "elevation");
    const editX = elevationMark?.labelX ?? x;
    const editY = elevationMark?.labelY ?? y;
    setPinnedMeasureKey(elevationMark?.handleKey ?? handleKey);
    setActiveRotationWheel(false);
    setRotationReadout(null);
    const value = elevationFormulaFor(elevation) ?? formatMeasure(elevation, workspaceRef.current.accuracy);
    dimensionEditedRef.current = false;
    setEditingDimension({
      key: "elevation",
      axis: "elevation",
      x: clamp(editX, 44, Math.max(44, (transformOverlayRef.current?.width ?? 900) - 44)),
      y: clamp(editY, 34, Math.max(34, (transformOverlayRef.current?.height ?? 600) - 34)),
      value,
      original: value,
    });
  }, [elevationFormulaFor]);

  // The patch a typed width, depth or height makes to a shape, or null when the
  // text is not a usable size. Shared by the single mark and the corner pair.
  const dimensionSizePatchFor = useCallback((shape: WorkplaneShape, markAxis: "width" | "depth" | "height", text: string, keepProportions = false): Partial<WorkplaneShape> | null => {
    // The other two measures follow before the held edge is applied, in the order the properties panel uses (#899).
    const kept = (patch: Partial<WorkplaneShape>, axis: "width" | "depth" | "height") => (keepProportions ? patchWithKeptProportions(shape, patch, axis, anchor) : patch);
    const sizeFrame = selectionFrameForShapes([shape], [shape.id]);
    // The mark counts along the workplane the box on screen was drawn in; the shape's fields along its own sides (#419).
    const markFrame = selectionFrameForShapes([shape], [shape.id], placementWorkplaneRef.current);
    const ownSide = markFrame && sizeFrame ? ownSideForMark(markFrame, sizeFrame, markAxis) : null;
    const axis: "width" | "depth" | "height" = ownSide?.axis ?? markAxis;
    const currentExtent = axis === "width"
      ? sizeFrame?.width ?? shapeWidth(shape)
      : axis === "depth"
        ? sizeFrame?.depth ?? shapeDepth(shape)
        : sizeFrame?.height ?? shape.height;
    const value = resolveMeasureMm(text, currentExtent);
    if (!(Number.isFinite(value) && value > 0)) return null;
    const isCornerRulerMidpoint = rulerCountsToMiddle(markAxis);
    const customLimit = workspaceRef.current.shapeCustomizations[shape.kind]?.maxDimension;
    const nextValue = Math.min(customLimit ?? Number.POSITIVE_INFINITY, Math.max(MIN_SHAPE_SIZE, value));
    // One diameter: width and depth both take the value. An oval one keeps its proportions where those are asked for.
    const round = staysRoundWhenSized(shape) && !(keepProportions && isOvalFootprint(shape));
    const rememberedAnchor = isCornerRulerMidpoint ? null : lastResizeAnchorRef.current;
    // The held edge was pressed in the workplane's frame; the patch below reads it in the shape's own.
    const convertedAnchor = rememberedAnchor && ownSide && rememberedAnchor.shapeId === shape.id
      ? { ...rememberedAnchor, signs: ownSide.convertSigns(rememberedAnchor.signs) }
      : rememberedAnchor;
    // A body lying on its side (Discussion #1838): a number on the plate that is the body's own height holds the
    // side across from the handle it was typed at, which is the body's own base or its top.
    const anchor = convertedAnchor && markFrame?.lying && sizeFrame && axis === "height" && markAxis !== "height" && convertedAnchor.shapeId === shape.id
      ? { ...convertedAnchor, pressedY: ownHeightSidePressed(markFrame, sizeFrame, markAxis, rememberedAnchor!.signs) }
      : convertedAnchor;
    if (axis === "width") {
      const frame = sizeFrame;
      if (shapeHasTaper(shape) && frame) {
        const scaleX = nextValue / Math.max(MIN_SHAPE_SIZE, frame.width);
        const signs = anchor?.shapeId === shape.id ? resizeSignsForDimension(anchor.signs, "width") : { x: 0, z: 0 };
        const nextCenter = signs.x
          ? resizeCenterFromAnchor(frame, resizeAnchorPointForFrame(frame, signs), signs, nextValue, frame.depth)
          : frame.center.clone();
        // A tapered round body stays round: its depth and its taper's depths follow the width.
        return {
          ...scaledHorizontalShapePatch(shape, scaleX, round ? (isOvalFootprint(shape) ? nextValue / Math.max(MIN_SHAPE_SIZE, frame.depth) : scaleX) : 1),
          x: cleanNearZero(nextCenter.x, 0.0005),
          z: cleanNearZero(nextCenter.z, 0.0005),
          elevation: cleanNearZero(nextCenter.y - shape.height / 2, 0.0005),
        };
      } else {
        // A cylinder is always circular - the diameter mark writes both
        // fields, the same as the inspector's diameter field does.
        const patch: Partial<WorkplaneShape> = round
          ? { width: nextValue, depth: nextValue, size: nextValue }
          : { width: nextValue, size: resizedShapeSize(nextValue, shapeDepth(shape)) };
        // A cone's top radius, a pyramid's top face and a lean stretch with the footprint, as with the handles.
        Object.assign(patch, footprintFollowerPatch(shape, nextValue / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape)), patch.depth === undefined ? 1 : nextValue / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape))));
        if (shape.kind === "cone") {
          patch.baseRadius = shape.baseRadius === 0 ? 0 : nextValue / 2;
        }
        if (shape.kind === "star") {
          Object.assign(patch, starSettingsForSize({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) }, nextValue, nextValue));
        }
        return patchWithResizeAnchor(shape, kept(patch, axis), axis, anchor, restHeightsOf(placementWorkplaneRef.current));
      }
    } else if (axis === "depth") {
      const frame = sizeFrame;
      if (shapeHasTaper(shape) && frame) {
        const scaleZ = nextValue / Math.max(MIN_SHAPE_SIZE, frame.depth);
        const signs = anchor?.shapeId === shape.id ? resizeSignsForDimension(anchor.signs, "depth") : { x: 0, z: 0 };
        const nextCenter = signs.z
          ? resizeCenterFromAnchor(frame, resizeAnchorPointForFrame(frame, signs), signs, frame.width, nextValue)
          : frame.center.clone();
        return {
          ...scaledHorizontalShapePatch(shape, round ? (isOvalFootprint(shape) ? nextValue / Math.max(MIN_SHAPE_SIZE, frame.width) : scaleZ) : 1, scaleZ),
          x: cleanNearZero(nextCenter.x, 0.0005),
          z: cleanNearZero(nextCenter.z, 0.0005),
          elevation: cleanNearZero(nextCenter.y - shape.height / 2, 0.0005),
        };
      } else {
        // Defense in depth: the cylinder's dimension mark never offers this
        // axis (see makeFootprintDimensionMark above), but keep it circular
        // regardless of how the patch got here.
        const patch: Partial<WorkplaneShape> = round
          ? { width: nextValue, depth: nextValue, size: nextValue }
          : { depth: nextValue, size: resizedShapeSize(shapeWidth(shape), nextValue) };
        Object.assign(patch, footprintFollowerPatch(shape, patch.width === undefined ? 1 : nextValue / Math.max(MIN_SHAPE_SIZE, shapeWidth(shape)), nextValue / Math.max(MIN_SHAPE_SIZE, shapeDepth(shape))));
        // A star's points grow with it, as on the width.
        if (shape.kind === "star") {
          Object.assign(patch, starSettingsForSize({ ...shape, width: shapeWidth(shape), depth: shapeDepth(shape) }, nextValue, nextValue));
        }
        return patchWithResizeAnchor(shape, kept(patch, axis), axis, anchor, restHeightsOf(placementWorkplaneRef.current));
      }
    } else {
      if (isCornerRulerMidpoint) {
        // The height it will be built at (a pipe clamp or joiner holds its least one), or it floated (Antigravity round 33).
        const deltaY = (shape.height - builtDraft(shape, { height: nextValue }).height) / 2;
        return {
          height: nextValue,
          ...boxFrameHeightFollowerPatch(shape, nextValue),
          elevation: cleanNearZero(clamp((shape.elevation ?? 0) + deltaY, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
        };
      } else {
        return patchWithResizeAnchor(shape, kept({ height: nextValue, ...boxFrameHeightFollowerPatch(shape, nextValue) }, axis), axis, anchor);
      }
    }
  }, []);

  const dimensionPatchFor = useCallback((shape: WorkplaneShape, axis: "width" | "depth" | "height", text: string, keepProportions = false): Partial<WorkplaneShape> | null => {
    const sized = dimensionSizePatchFor(shape, axis, text, keepProportions);
    if (!sized) return null;
    // A GT2 pulley (Discussion #1319) takes a typed size as teeth and belt width; skip if keptProportions already produced parametric settings.
    const pulleySized = hasOwnParametricSetting(shape, sized) ? sized : pulleySizedPatch(shape, sized);
    // The height on the screen of a body that lies, or on a tilted workplane, is its own width or depth.
    const pressedY = lastResizeAnchorRef.current?.shapeId === shape.id ? lastResizeAnchorRef.current.pressedY : null;
    const patch = axis === "height" && pressedY && !rulerCountsToMiddle("height") && ownAxisForMark(shape, axis) !== "height"
      ? patchKeepingFaceAcrossHeight(shape, pulleySized, pressedY, placementWorkplaneRef.current)
      : pulleySized;
    // The calculation rides along with the size it set, in the same change (#180); a plain number clears it.
    const formula = formulaToRemember(text);
    // On the body's own side the size went to (#419), so the Properties field and the box find it again.
    return shape.formulas || formula ? { ...patch, formulas: withFieldFormula(shape.formulas, DIMENSION_FORMULA_FIELDS[ownAxisForMark(shape, axis)], formula) } : patch;
  }, [dimensionSizePatchFor, ownAxisForMark]);

  // Width, depth or height typed for several bodies at once (#259). The box shows the size of the
  // whole selection, so the number sets that: every body is scaled with it, as when it is dragged.
  const applyTypedSelectionSize = useCallback((typed: { axis: "width" | "depth" | "height"; text: string; mm?: number }[], keepProportions = false, aroundCenter = false) => {
    const ids = selectedIdsRef.current;
    const frame = selectionFrameForShapes(shapesRef.current, ids, placementWorkplaneRef.current);
    if (ids.length < 2 || !frame) return;
    // One measure with its proportions kept (#899): the other two of the selection's frame by the same factor.
    const single = keepProportions && typed.length === 1 ? typed[0] : null;
    const singleValue = single ? resolveMeasureMm(single.text, single.axis === "width" ? frame.width : single.axis === "depth" ? frame.depth : frame.height) : NaN;
    const factor = single ? singleValue / (single.axis === "width" ? frame.width : single.axis === "depth" ? frame.depth : frame.height) : NaN;
    const edits = single && Number.isFinite(factor) && factor > 0
      // In millimetres already: as text they were read again in the workspace unit (2 in became 50.8 in).
      ? (["width", "depth", "height"] as const).map((axis) => ({ axis, text: "", mm: (axis === "width" ? frame.width : axis === "depth" ? frame.depth : frame.height) * factor }))
      : typed;
    const items: TransformDragItem[] = frame.ids
      .map((id) => shapesRef.current.find((entry) => entry.id === id))
      .filter((entry): entry is WorkplaneShape => Boolean(entry))
      .map((entry) => ({ id: entry.id, startShape: { ...entry }, startCenter: shapeCenter(entry), startQuaternion: quaternionForShape(entry) }));
    // Hidden bodies of the selection grow by the same factors, but the limits go by the visible ones.
    const companions = companionItems(shapesRef.current, ids);
    const anchor = lastResizeAnchorRef.current?.shapeId === ids[0] ? lastResizeAnchorRef.current : null;
    const workspace = workspaceRef.current;
    const across = Math.max(frame.width, frame.depth, frame.height);
    // A typed size is taken as it is, past the plate too; only a custom size limit holds (Discussion #1444).
    const maxSize = Math.max(...items.map((item) => typedDimensionLimit(workspace, item.startShape.kind, across)));
    const sizes: { width?: number; depth?: number } = {};
    let height: number | undefined;
    edits.forEach((entry) => {
      const extent = entry.axis === "width" ? frame.width : entry.axis === "depth" ? frame.depth : frame.height;
      const value = entry.mm ?? resolveMeasureMm(entry.text, extent);
      if (!(Number.isFinite(value) && value > 0)) return;
      if (entry.axis === "height") {
        const maxHeight = Math.max(...items.map((item) => typedDimensionLimit(workspace, item.startShape.kind, frame.height)));
        height = clamp(value, MIN_SHAPE_SIZE, maxHeight);
      } else {
        sizes[entry.axis] = clamp(value, MIN_SHAPE_SIZE, maxSize);
      }
    });
    const patches: { id: string; patch: Partial<WorkplaneShape> }[] = [];
    if (sizes.width !== undefined || sizes.depth !== undefined) {
      // Width, depth and height in one pass: a second patch for the height started again from the bodies as they were
      // and put back where they had stood before the width moved them.
      const signs = anchor?.signs ?? { x: 0, z: 0 };
      const uniformScale = height !== undefined ? height / Math.max(MIN_SHAPE_SIZE, frame.height) : 1;
      const heightAnchor = selectionHeightAnchor(frame, aroundCenter ? "middle" : anchor?.pressedY === "bottom" ? "high" : "low");
      patches.push(...resizeSelectionToSizes(frame, items, sizes, signs, maxSize, uniformScale, heightAnchor, companions));
    } else if (height !== undefined) {
      const fromBottom = anchor?.pressedY === "bottom";
      const heightPatches = [...items, ...companions].map((item) => ({ id: item.id, patch: resizeShapeAlongFrameNormal(item.startShape, frame, height as number, fromBottom) }));
      patches.push(...(aroundCenter ? heightPatchesKeepingCenter([...items, ...companions], frame, heightPatches, placementWorkplaneRef.current) : heightPatches));
    }
    // One change for all of them: outside an interaction each update starts from the shapes as they
    // were, so the second body's patch would overwrite the first's.
    onInteractionActiveChange?.(true);
    patches.forEach(({ id, patch }) => onUpdateShape(id, patch));
    onInteractionActiveChange?.(false);
  }, [onInteractionActiveChange, onUpdateShape]);

  /** A size typed at the one visible body; hidden ones of the selection grow by what became of it, in the same step. */
  const applyLoneTypedSize = useCallback((shape: WorkplaneShape, patch: Partial<WorkplaneShape>, keepsProportions = false) => {
    const along = companionsOfTypedSize(shape, patch, companionItems(shapesRef.current, selectedIdsRef.current), placementWorkplaneRef.current, keepsProportions);
    if (along.length === 0) {
      onUpdateShape(shape.id, patch);
      return;
    }
    onInteractionActiveChange?.(true);
    onUpdateShape(shape.id, patch);
    along.forEach((entry) => onUpdateShape(entry.id, entry.patch));
    onInteractionActiveChange?.(false);
  }, [onInteractionActiveChange, onUpdateShape]);

  const commitDimensionEdit = useCallback((aroundCenterOnce = false, proportional = false) => {
    const aroundCenter = aroundCenterOnce || growFromCenterRef.current;
    // Alt+Enter (#327): no edge is held, so the shape grows round its middle.
    if (aroundCenter) lastResizeAnchorRef.current = null;
    // With Keep proportions ticked, or with Shift+Enter, the other two measures follow, as in the properties
    // panel and as Shift does when a corner is dragged; the box on the body passed the one measure alone (#899).
    const keepProportions = proportional || proportionLockRef.current;
    const edit = editingDimension;
    const edited = dimensionEditedRef.current;
    dimensionEditedRef.current = false;
    const sized = sizedBodies();
    const shape = sized[0];
    if (!edit || !shape) {
      setEditingDimension(null);
      return;
    }
    // Left as it opened (Tab on, or a click beside it): the label is rounded, to 1/64 in in inches, so reading it
    // back would change the size or the height a little and drop its calculation. Nothing changes, as in the corner boxes.
    if (!edited) {
      setEditingDimension(null);
      setPinnedMeasureKey(null);
      return;
    }
    if (edit.axis === "elevation") {
      const value = parseMeasureMm(edit.value);
      if (Number.isFinite(value)) {
        const activeWorkplane = placementWorkplaneRef.current;
        const frame = selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, activeWorkplane);
        const lift = frame ? liftGeometryForFrame(frame, activeWorkplane) : null;
        const currentElevation = lift
          ? lift.elevation
          : shape.elevation ?? 0;
        const targetElevation = cleanNearZero(clamp(value, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
        const delta = targetElevation - currentElevation;
        const axis = lift ? lift.axis : new THREE.Vector3(0, 1, 0);
        // One change for all bodies, or each update would start from the shapes as they were (#259).
        onInteractionActiveChange?.(true);
        selectedIdsRef.current.forEach((selectedId) => {
          const selectedShape = shapesRef.current.find((entry) => entry.id === selectedId);
          if (selectedShape) {
            const nextCenter = shapeCenter(selectedShape).addScaledVector(axis, delta);
            const formula = sized.length === 1 && selectedId === shape.id ? formulaToRemember(edit.value) : null;
            onUpdateShape(selectedId, {
              x: cleanNearZero(nextCenter.x, 0.0005),
              z: cleanNearZero(nextCenter.z, 0.0005),
              elevation: cleanNearZero(clamp(nextCenter.y - selectedShape.height / 2, MIN_ELEVATION, MAX_ELEVATION), 0.0005),
              ...(selectedShape.formulas || formula ? { formulas: withFieldFormula(selectedShape.formulas, DIMENSION_FORMULA_FIELDS.elevation, formula) } : {}),
            });
          }
        });
        onInteractionActiveChange?.(false);
      }
      setEditingDimension(null);
      setPinnedMeasureKey(null);
      return;
    }
    // One visible body keeps its own rules, also with hidden ones selected: a diameter stays one, whole units stay whole.
    if (sized.length > 1) {
      applyTypedSelectionSize([{ axis: edit.axis, text: edit.value }], keepProportions, aroundCenter);
    } else {
      const patch = dimensionPatchFor(shape, edit.axis, edit.value, keepProportions);
      // Alt+Enter keeps the middle up and down too, not only sideways (Discussion #2000).
      if (patch) applyLoneTypedSize(shape, aroundCenter ? patchKeepingWorldCenter(shape, patch) : patch, keepProportions);
    }
    setEditingDimension(null);
    setPinnedMeasureKey(null);
  }, [applyLoneTypedSize, applyTypedSelectionSize, dimensionPatchFor, editingDimension, onInteractionActiveChange, onUpdateShape, sizedBodies]);

  /**
   * Tab in a dimension box (#300): the value is kept and the next box opens - width, depth, height, and round
   * again; Shift goes back. The next one opens when the body has its new size and the marks stand in their new
   * places. A box of another kind (the height above the plate) just keeps its value.
   */
  const tabDimensionTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (tabDimensionTimerRef.current !== null) {
      window.clearTimeout(tabDimensionTimerRef.current);
      tabDimensionTimerRef.current = null;
    }
  }, []);

  const tabDimensionEdit = useCallback((backwards: boolean) => {
    const order = ["width", "depth", "height"] as const;
    const current = editingDimension?.axis;
    const index = order.findIndex((axis) => axis === current);
    commitDimensionEdit();
    if (index < 0) return;
    const next = order[(index + (backwards ? order.length - 1 : 1)) % order.length];
    if (tabDimensionTimerRef.current !== null) window.clearTimeout(tabDimensionTimerRef.current);
    tabDimensionTimerRef.current = window.setTimeout(() => {
      tabDimensionTimerRef.current = null;
      const marks = Object.values(transformOverlayRef.current?.dimensions ?? {}).flat();
      const mark = marks.find((entry) => entry.axis === next);
      if (mark) beginDimensionEdit(mark);
    }, 60);
  }, [beginDimensionEdit, commitDimensionEdit, editingDimension?.axis]);

  // A click on a corner opens its width and depth together; Tab moves between them.
  const beginCornerEdit = useCallback((handleKey: string) => {
    if (suppressNextCornerEditRef.current) {
      suppressNextCornerEditRef.current = false;
      return;
    }
    const id = resizeAnchorId();
    const marks = (transformOverlayRef.current?.dimensions[handleKey] ?? []).filter((mark) => mark.axis === "width" || mark.axis === "depth");
    if (!id || marks.length === 0) return;
    // A round shape only has its diameter mark.
    if (marks.length === 1) {
      beginDimensionEdit(marks[0]);
      return;
    }
    rememberResizeAnchor(id, "scale", handleKey);
    setPinnedMeasureKey(handleKey);
    setEditingDimension(null);
    cornerEditedRef.current.clear();
    setEditingCorner({
      entries: marks.slice(0, 2).map((mark) => ({
        key: mark.key,
        axis: mark.axis as "width" | "depth",
        x: mark.labelX,
        y: mark.labelY,
        label: mark.label,
        value: formulaForDimensionMark(mark) ?? mark.label,
        original: formulaForDimensionMark(mark) ?? mark.label,
      })),
    });
  }, [beginDimensionEdit, formulaForDimensionMark, rememberResizeAnchor, resizeAnchorId]);

  const commitCornerEdit = useCallback((aroundCenterOnce = false) => {
    const aroundCenter = aroundCenterOnce || growFromCenterRef.current;
    if (aroundCenter) lastResizeAnchorRef.current = null;
    const edit = editingCorner;
    const editedAxes = new Set(cornerEditedRef.current);
    cornerEditedRef.current.clear();
    const sized = sizedBodies();
    const shape = sized[0];
    setEditingCorner(null);
    setPinnedMeasureKey(null);
    if (!edit || !shape) return;
    if (sized.length > 1) {
      applyTypedSelectionSize(edit.entries.filter((entry) => editedAxes.has(entry.axis)).map((entry) => ({ axis: entry.axis, text: entry.value })), false, aroundCenter);
      return;
    }
    // Both sizes go out as one patch, the second worked out on the first's result.
    let working = shape;
    let merged: Partial<WorkplaneShape> = {};
    edit.entries.forEach((entry) => {
      if (!editedAxes.has(entry.axis)) return;
      // Both typed on an oval screw hole, sector or curved arrow standing up: it has one diameter from now on, and the width gives it.
      if (merged.width !== undefined && merged.depth !== undefined && staysRoundWhenSized(shape) && ownAxisForMark(shape, "width") !== "height" && ownAxisForMark(shape, "depth") !== "height") return;
      const patch = dimensionPatchFor(working, entry.axis, entry.value);
      if (!patch) return;
      working = { ...working, ...patch };
      merged = { ...merged, ...patch };
    });
    if (Object.keys(merged).length > 0) applyLoneTypedSize(shape, aroundCenter ? patchKeepingWorldCenter(shape, merged) : merged);
  }, [applyLoneTypedSize, applyTypedSelectionSize, dimensionPatchFor, editingCorner, ownAxisForMark, sizedBodies]);

  // The 3D view keeps focus on pointer down, so a click beside the boxes never
  // blurs them; any press outside the pair applies it, as leaving a field would.
  useEffect(() => {
    if (!editingCorner) return;
    return applyOnPressOutside("[data-corner-input]", () => commitCornerEdit());
  }, [commitCornerEdit, editingCorner]);

  // The same for a single dimension box (#486): a left click on the empty plate takes the selection away,
  // and with it the box, before it could ever lose its focus - the typed value was thrown away, while a
  // right click, which selects nothing, applied it. Any press outside the box applies it first.
  useEffect(() => {
    if (!editingDimension) return;
    return applyOnPressOutside(".dimension-input", () => commitDimensionEdit());
  }, [commitDimensionEdit, editingDimension]);

  const cancelCornerEdit = useCallback(() => {
    cornerEditedRef.current.clear();
    setEditingCorner(null);
    setPinnedMeasureKey(null);
  }, []);

  // The letter size of the lone selected text, beside it (forum, 633052): its box measures the word, not a letter.
  const letterSizeText = selectedPinTarget?.kind === "text" ? selectedPinTarget : null;
  const letterSizeMm = useMemo(
    () => (letterSizeText && textFontsLoaded() ? textLetterSize(letterSizeText) : null),
    // A font that arrives later measures its letters anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [letterSizeText, drawRound],
  );
  const commitLetterSize = useCallback((id: string, typed: string) => {
    const shape = shapesRef.current.find((entry) => entry.id === id);
    if (!shape || shape.kind !== "text" || !textFontsLoaded() || shape.locked || holdsShapeLock(shape) || hasFixedSize(shape) || selectionHoldsFollowingPart(firstShapeById(shapesRef.current), [shape.id])) return;
    const size = resolveMeasureMm(typed, textLetterSize(shape));
    if (!(Number.isFinite(size) && size > 0)) return;
    // The calculation rides along, as from the field on the right, which has the same name for it.
    const formula = formulaToRemember(typed);
    onUpdateShape(id, {
      ...textLetterSizePatch(shape, size),
      ...(shape.formulas || formula ? { formulas: withFieldFormula(shape.formulas, "letterSize", formula) } : {}),
    });
  }, [onUpdateShape]);
  const letterSizeFormula = letterSizeText?.formulas?.letterSize;
  const letterSizeTag = letterSizeText && letterSizeMm !== null
    ? {
        shapeId: letterSizeText.id,
        // With the units handed in: the shared ones are set only after this render.
        label: formatLengthMm(letterSizeMm, workspace.accuracy, workspace),
        formula: formulaMatchesMillimeters(letterSizeFormula, letterSizeMm, (text) => displayToMillimeters(parseLengthInput(text, workspace), workspace)) ? letterSizeFormula : undefined,
        onCommit: (typed: string) => commitLetterSize(letterSizeText.id, typed),
      }
    : null;

  const cancelDimensionEdit = useCallback(() => {
    dimensionEditedRef.current = false;
    setEditingDimension(null);
    setPinnedMeasureKey(null);
  }, []);

  const beginRulerDimensionEdit = useCallback((item: RulerDimensionOverlayItem) => {
    if (!item.field) return;
    // A locked body, or one whose size is locked or fixed, takes no size from the ruler either, as its handles
    // stay away (Antigravity, round 31).
    const shape = shapesRef.current.find((entry) => entry.id === item.shapeId);
    if (!shape || shape.locked || holdsShapeLock(shape) || hasFixedSize(shape) || selectionHoldsFollowingPart(firstShapeById(shapesRef.current), [shape.id])) return;
    const shown = formatMeasure(item.value, workspaceRef.current.accuracy);
    rulerDimensionEditedRef.current = false;
    setRulerDimensionEditing({ rulerId: item.rulerId, shapeId: item.shapeId, field: item.field, x: item.labelX, y: item.labelY, value: shown, base: item.value });
  }, []);

  const commitRulerDimensionEdit = useCallback(() => {
    const edit = rulerDimensionEditing;
    const edited = rulerDimensionEditedRef.current;
    rulerDimensionEditedRef.current = false;
    setRulerDimensionEditing(null);
    if (!edit || !edited) return;
    const shape = shapesRef.current.find((entry) => entry.id === edit.shapeId);
    const value = resolveMeasureMm(edit.value, edit.base);
    if (shape && !shape.locked && !holdsShapeLock(shape) && !hasFixedSize(shape) && !selectionHoldsFollowingPart(firstShapeById(shapesRef.current), [shape.id]) && Number.isFinite(value) && value > 0) {
      const customLimit = workspaceRef.current.shapeCustomizations[shape.kind]?.maxDimension;
      const nextValue = Math.min(customLimit ?? Number.POSITIVE_INFINITY, Math.max(MIN_SHAPE_SIZE, value));
      // As a size typed at the body's own marks: a round body stays round, what hangs on the footprint follows, and a
      // calculation rides along with the size it set while a plain number clears the old one (Antigravity, round 31).
      const patch = rulerMarkSizePatch(shape, edit.field, nextValue);
      const formula = formulaToRemember(edit.value);
      onUpdateShape(edit.shapeId, shape.formulas || formula ? { ...patch, formulas: withFieldFormula(shape.formulas, DIMENSION_FORMULA_FIELDS[edit.field], formula) } : patch);
    }
  }, [onUpdateShape, rulerDimensionEditing]);

  const cancelRulerDimensionEdit = useCallback(() => {
    rulerDimensionEditedRef.current = false;
    setRulerDimensionEditing(null);
  }, []);

  const rulerDuplicateMoveThreshold = 6;

  const handleRulerDuplicatePointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>, item: RulerDimensionOverlayItem) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    if (dragHeldByAnotherPointer(rulerDuplicateDragRef.current, event.pointerId)) return;
    const shape = shapesRef.current.find((entry) => entry.id === item.shapeId);
    const ruler = shapesRef.current.find((entry) => entry.id === item.rulerId);
    if (!shape || !ruler) return;
    const rulerPose = { x: ruler.x, z: ruler.z, rotation: ruler.rotation, length: shapeWidth(ruler), crossWidth: shapeDepth(ruler) };
    const match = measuredRulerMatch(rulerDimensionMatch(rulerPose, {
      x: shape.x,
      z: shape.z,
      rotation: shape.rotation,
      rotationX: shape.rotationX,
      rotationZ: shape.rotationZ,
      width: shapeWidth(shape),
      height: shape.height,
      depth: shapeDepth(shape),
    }), rulerPose, shape);
    if (!match) return;
    capturePointer(event.currentTarget, event.pointerId);
    // Der Ziehpunkt haengt ueber der Arbeitsflaeche - die Ruecknahme muss auf
    // dieselbe Hoehe zielen, sonst verschiebt die Kamera-Schraege den
    // zurueckgerechneten Punkt naeher an sich heran (Parallaxenfehler).
    const planeY = shapesRef.current.reduce((max, entry) => Math.max(max, (entry.elevation ?? 0) + entry.height), 0) + 6;
    rulerDuplicateDragRef.current = {
      pointerId: event.pointerId,
      heldBy: event.currentTarget,
      rulerId: ruler.id,
      shapeId: shape.id,
      baseAlong: match.alongOffset + match.extentAlong / 2,
      planeY,
      sourceX: shape.x,
      sourceZ: shape.z,
    };
    setRulerDuplicatePreview({ x: item.handleX, y: item.handleY, label: formatMeasure(match.extentAlong, workspaceRef.current.accuracy) });
  }, []);

  const handleRulerDuplicatePointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = rulerDuplicateDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const ruler = shapesRef.current.find((entry) => entry.id === drag.rulerId);
    const point = ruler ? toPlanePointAtY(event.clientX, event.clientY, drag.planeY) : null;
    if (!ruler || !point) return;
    const rulerPose = { x: ruler.x, z: ruler.z, rotation: ruler.rotation, length: shapeWidth(ruler), crossWidth: shapeDepth(ruler) };
    const axisAlong = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternionForShape(ruler));
    const pointerAlong = (point.x - rulerPose.x) * axisAlong.x + (point.z - rulerPose.z) * axisAlong.z;
    const distance = pointerAlong - drag.baseAlong;
    const state = threeRef.current;
    if (state && Math.abs(distance) >= 0.01) {
      const target = pointAlongRuler(rulerPose, drag.baseAlong + distance);
      const preview = projectToScreenInFront(new THREE.Vector3(target.x, drag.planeY, target.z), state);
      setRulerDuplicatePreview(preview ? { x: preview.x, y: preview.y, label: formatMeasure(Math.abs(distance), workspaceRef.current.accuracy) } : null);
    }
  }, [toPlanePointAtY]);

  const handleRulerDuplicatePointerUp = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = rulerDuplicateDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    rulerDuplicateDragRef.current = null;
    setRulerDuplicatePreview(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (event.type === "pointercancel" || event.type === "lostpointercapture") return;
    const ruler = shapesRef.current.find((entry) => entry.id === drag.rulerId);
    const point = ruler ? toPlanePointAtY(event.clientX, event.clientY, drag.planeY) : null;
    if (!ruler || !point) return;
    const rulerPose = { x: ruler.x, z: ruler.z, rotation: ruler.rotation, length: shapeWidth(ruler), crossWidth: shapeDepth(ruler) };
    const axisAlong = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternionForShape(ruler));
    const pointerAlong = (point.x - rulerPose.x) * axisAlong.x + (point.z - rulerPose.z) * axisAlong.z;
    const distance = pointerAlong - drag.baseAlong;
    if (Math.abs(distance) < rulerDuplicateMoveThreshold) {
      // Kaum Bewegung - das war ein Klick, keine Ziehbewegung. Statt eines
      // kaum lesbaren Kopiervorgangs im Millimeterbereich lieber eine
      // eintippbare Distanz anbieten, mit der eigenen Laenge als Vorschlag.
      const shape = shapesRef.current.find((entry) => entry.id === drag.shapeId);
      const own = shape ? measuredRulerMatch(rulerDimensionMatch(rulerPose, {
        x: shape.x, z: shape.z, rotation: shape.rotation, rotationX: shape.rotationX, rotationZ: shape.rotationZ,
        width: shapeWidth(shape), height: shape.height, depth: shapeDepth(shape),
      }), rulerPose, shape) : null;
      const suggested = own?.extentAlong ?? 10;
      setRulerDuplicateEditing({
        rulerId: drag.rulerId,
        shapeId: drag.shapeId,
        baseAlong: drag.baseAlong,
        x: event.clientX,
        y: event.clientY,
        value: formatMeasure(suggested, workspaceRef.current.accuracy),
      });
      return;
    }
    const targetAlong = drag.baseAlong + distance;
    const target = pointAlongRuler(rulerPose, targetAlong);
    onDuplicateShapeAt?.(drag.shapeId, target);
  }, [onDuplicateShapeAt, toPlanePointAtY]);

  const commitRulerDuplicateEdit = useCallback(() => {
    const edit = rulerDuplicateEditing;
    setRulerDuplicateEditing(null);
    if (!edit) return;
    const ruler = shapesRef.current.find((entry) => entry.id === edit.rulerId);
    const value = parseMeasureMm(edit.value);
    if (ruler && Number.isFinite(value)) {
      const rulerPose = { x: ruler.x, z: ruler.z, rotation: ruler.rotation, length: shapeWidth(ruler), crossWidth: shapeDepth(ruler) };
      const target = pointAlongRuler(rulerPose, edit.baseAlong + value);
      onDuplicateShapeAt?.(edit.shapeId, target);
    }
  }, [onDuplicateShapeAt, rulerDuplicateEditing]);

  const cancelRulerDuplicateEdit = useCallback(() => {
    setRulerDuplicateEditing(null);
  }, []);

  // The angle the field at a rotation arrow opens with; a tick of the wheel counts on from it.
  const rotationEditBase = useCallback((axis: RotationAxis) => {
    // The angle is that of what is seen; hidden bodies of the selection only go along (see commitRotationEdit).
    const visible = selectedIdsRef.current
      .map((id) => shapesRef.current.find((entry) => entry.id === id))
      .filter((entry): entry is WorkplaneShape => Boolean(entry && !entry.hidden));
    const shape = visible.length === 1 ? visible[0] : null;
    // About an axis of the plate a body has no angle of its own: the field starts at 0 and turns it by what is typed.
    return shape && !workspaceRef.current.rotationArrowsOnPlate ? typedTurnBase(shape, axis, placementWorkplaneIsBase(placementWorkplaneRef.current)) : 0;
  }, []);

  const beginRotationEdit = useCallback((handleKey: string, x: number, y: number) => {
    if (suppressNextRotationEditRef.current) {
      suppressNextRotationEditRef.current = false;
      return;
    }
    const axis = rotationAxisForHandle(handleKey);
    const value = String(Number(rotationEditBase(axis).toFixed(2)));
    setPinnedMeasureKey(handleKey);
    setActiveRotationWheel(true);
    setRotationWheelAxis(axis);
    setRotationReadout(null);
    rotationEditedRef.current = false;
    setEditingRotation({
      axis,
      handleKey,
      // Half the box's width with its two direction buttons, and its half-height (matching pointInFreeArea).
      x: clamp(x, 64, Math.max(64, (transformOverlayRef.current?.width ?? 900) - 64)),
      y: clamp(y, 20, Math.max(20, (transformOverlayRef.current?.height ?? 600) - 20)),
      value,
      original: value,
    });
  }, [rotationEditBase]);

  // A number typed already stays and turns that way; the angle the field opened with makes room for the turn to type.
  const pickTurnDirection = useCallback((turnSign: 1 | -1) => {
    const edited = rotationEditedRef.current;
    setEditingRotation((current) => {
      if (!current) return current;
      const given = current.turnSign === turnSign ? undefined : turnSign;
      return { ...current, turnSign: given, value: edited ? current.value : given ? "" : current.original ?? "" };
    });
  }, []);

  // Applies what stands in the field, or the turn of a clicked tick (Discussion #3070) on from the angle the field opened with.
  const commitRotationEdit = useCallback((tickTurn?: number) => {
    const edit = editingRotation;
    const edited = rotationEditedRef.current;
    rotationEditedRef.current = false;
    if (!edit) {
      return;
    }
    // With a direction picked, the number turns on from there as a tick does (forum 633980).
    const typed = tickTurn === undefined ? parseMeasurementInput(edit.value) : 0;
    const change = tickTurn ?? (edit.turnSign ? typed * edit.turnSign : undefined);
    const value = change === undefined ? typed : rotationEditBase(edit.axis) + change;
    // Left untouched as it opened, the field turns nothing, even if an assistant or another tab has turned the body meanwhile;
    // an explicitly typed angle (even equal to the opening text) always writes.
    const untouched = tickTurn === undefined && !edited;
    // Closed first: where the middle cannot be measured, nothing turns and the kernel's error is told.
    setEditingRotation(null);
    setEditingCorner(null);
    setPinnedMeasureKey(null);
    setActiveRotationWheel(false);
    if (Number.isFinite(value) && !untouched) {
      const pivot = pivotVector(rotationPivotRef.current);
      // One change for all bodies, as for a typed size (#259), or each update would start from the shapes as they were.
      const plate = workspaceRef.current.rotationArrowsOnPlate
        ? selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, placementWorkplaneRef.current, true)
        : null;
      // The bodies the angle belongs to; a hidden one of the selection goes along, as at a drag of the arrow.
      const turned = selectedIdsRef.current.filter((id) => !shapesRef.current.find((entry) => entry.id === id)?.hidden);
      // The frame the arrows stand in: computed once, before the first body turns, so every body turns the same way.
      const frame = plate ? null : selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, placementWorkplaneRef.current);
      const drawn = plate ?? frame;
      const middle = !pivot && drawn && turned.length > 1 && typedTurnChange(value, 0) !== 0
        ? turnCentreForFrame(drawn, shapesRef.current, placementWorkplaneRef.current, Boolean(plate))
        : null;
      const turn = (id: string) => {
        const shape = shapesRef.current.find((entry) => entry.id === id);
        const rotationPatch = rotationPatchForAxis(edit.axis, value);
        if (plate && shape) {
          const delta = new THREE.Quaternion().setFromAxisAngle(rotationAxisVectorForFrame(edit.handleKey, plate), THREE.MathUtils.degToRad(value));
          // Several bodies turn as one, round the middle of their box, as at a drag of the arrow.
          const centre = pivot ?? (turned.length > 1 ? middle ?? plate.center : null);
          if (value !== 0) onUpdateShape(id, { ...rotatedGeometryShapePatch(shape, delta, centre), bakeTransform: true });
          return;
        }
        if (shape && frame && turned.length > 1) {
          // Several bodies: the field starts at 0 and turns them together by what is typed, about the frame's axis and
          // round the pivot or the middle of their box, as a drag of the arrow does. An unedited 0 turns nothing; it used
          // to set every body's angle to the typed value one by one.
          const change = typedTurnChange(value, 0);
          if (change !== 0) {
            const delta = new THREE.Quaternion().setFromAxisAngle(rotationAxisVectorForFrame(edit.handleKey, frame), THREE.MathUtils.degToRad(change));
            onUpdateShape(id, { ...rotatedGeometryShapePatch(shape, delta, pivot ?? middle ?? frame.center), bakeTransform: true });
          }
          return;
        }
        if (shape && turned.length === 1) {
          // A typed angle turns about the same axis as a drag of the arrow (the frame's own axis, #2579): the
          // Euler field alone turns about the world axis, which differs for a body already turned about another one.
          if (frame) {
            const change = typedTurnChange(value, typedTurnBase(shape, edit.axis, placementWorkplaneIsBase(placementWorkplaneRef.current)));
            if (change !== 0) {
              const delta = new THREE.Quaternion().setFromAxisAngle(rotationAxisVectorForFrame(edit.handleKey, frame), THREE.MathUtils.degToRad(change));
              onUpdateShape(id, { ...(pivot ? rotatedGeometryShapePatch(shape, delta, pivot) : rotationPatchFromQuaternion(delta.multiply(quaternionForShape(shape)))), bakeTransform: true });
            }
            return;
          }
        }
        if (!pivot || !shape) {
          onUpdateShape(id, { ...rotationPatch, bakeTransform: true });
          return;
        }
        const startQuaternion = quaternionForShape(shape);
        const delta = quaternionForShape({ ...shape, ...rotationPatch }).multiply(startQuaternion.clone().invert());
        onUpdateShape(id, { ...rotatedGeometryShapePatch(shape, delta, pivot), bakeTransform: true });
      };
      const lone = turned.length === 1 ? shapesRef.current.find((entry) => entry.id === turned[0]) : undefined;
      const change = plate ? value : typedTurnChange(value, lone ? typedTurnBase(lone, edit.axis, placementWorkplaneIsBase(placementWorkplaneRef.current)) : 0);
      const alongTurn = drawn && change !== 0
        ? typedTurnCompanions(
            shapesRef.current,
            selectedIdsRef.current,
            turned,
            new THREE.Quaternion().setFromAxisAngle(rotationAxisVectorForFrame(edit.handleKey, drawn), THREE.MathUtils.degToRad(change)),
            pivot ?? (turned.length > 1 ? middle ?? drawn.center : null),
          )
        : [];
      onInteractionActiveChange?.(true);
      try {
        turned.forEach(turn);
        alongTurn.forEach(({ id, patch }) => onUpdateShape(id, { ...patch, bakeTransform: true }));
      } finally {
        // Also where a turn fails, or the editor goes on as if something were still being dragged.
        onInteractionActiveChange?.(false);
      }
    }
  }, [editingRotation, onInteractionActiveChange, onUpdateShape, rotationEditBase]);

  // The angle box too (#486): a press outside applies the typed value before the selection can go.
  useEffect(() => {
    if (!editingRotation) return;
    return applyOnPressOutside(".rotation-edit, .rotation-tick-target", () => commitRotationEdit());
  }, [commitRotationEdit, editingRotation]);

  const cancelRotationEdit = useCallback(() => {
    rotationEditedRef.current = false;
    setEditingRotation(null);
    setEditingCorner(null);
    setPinnedMeasureKey(null);
    setActiveRotationWheel(false);
  }, []);

  const pickShape = useCallback((clientX: number, clientY: number, pointerType = "mouse") => {
    const state = threeRef.current;
    return state ? pickShapeAt(state, shapesRef.current, clientX, clientY, pointerType, selectedIdsRef.current) : null;
  }, []);
  const shapeStackAt = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    return state ? shapesUnderPointer(state, shapesRef.current, clientX, clientY) : [];
  }, []);
  // A right-click on empty space inside the frame of the selection still means the selection (#1282).
  const insideSelectionFrame = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    if (!state || selectedIdsRef.current.length === 0) return false;
    const frame = selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, placementWorkplaneRef.current);
    if (!frame) return false;
    const rect = state.renderer.domElement.getBoundingClientRect();
    const worldCorners = selectionFrameCorners(frame);
    if (worldCorners.length < 3) return false;
    const runs = projectPolylineToScreenRuns([...worldCorners, worldCorners[0]], state);
    const corners = runs.flat();
    return corners.length >= 3 && pointInsideOutline({ x: clientX - rect.left, y: clientY - rect.top }, corners, SELECTION_FRAME_MENU_MARGIN_PX);
  }, []);
  // A drag on empty space between the parts of the selected group moves the group (Discussion #3027).
  const groupHeldBetweenParts = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    // Align and Mirror give a press on empty space a meaning of their own, or a body its role there.
    if (!state || alignModeRef.current || mirrorModeRef.current || !touchModeMovesBody(touchHandleModeRef.current)) return null;
    const group = groupDraggedByFrame(shapesRef.current, selectedIdsRef.current);
    const frame = group ? selectionFrameForShapes(shapesRef.current, [group.id], placementWorkplaneRef.current) : null;
    if (!group || !frame) return null;
    aimPickRay(state, clientX, clientY);
    const at = rayLeavesFrame(frame, state.raycaster.ray, activeClippingPlanes(state));
    return at ? { id: group.id, at } : null;
  }, []);
  // The right-click menu offers a reference point in the middle of the flat face it lands on (#881), and
  // "Centre the view here" on the spot under the pointer, a body's surface or the workplane (Discussion #2198).
  const onViewCentredAtRef = useRef(onViewCentredAt);
  onViewCentredAtRef.current = onViewCentredAt;
  const menuPointsAt = useCallback((clientX: number, clientY: number, shapeId: string | null) => {
    const state = threeRef.current;
    if (!state) return {};
    const facePoint = shapeId ? pickFaceCentre(state, clientX, clientY) : null;
    const settings = workspaceRef.current;
    const centre = viewCentreAt(state, clientX, clientY, drawnWorkplane(), settings.width, settings.depth);
    const pasteAt = pasteWorkplaneAt(state, clientX, clientY, drawnWorkplane(), snapStep(snapRef.current));
    return {
      ...(facePoint ? { facePoint } : {}),
      ...(pasteAt ? { pasteAt } : {}),
      ...(centre ? { centreView: () => {
        if (threeRef.current !== state) return;
        panCameraTo(state, centre);
        // The plate bar follows, as after a double click (Antigravity, #2849).
        onViewCentredAtRef.current?.(centre.x, centre.z);
      } } : {}),
    };
  }, []);
  const highlightKey = highlightIds?.join("\0") ?? "";
  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    syncPickHighlight(state, highlightKey ? highlightKey.split("\0") : [], "menu-pick-highlight");
  }, [highlightKey, shapes]);
  // A row of the clearance check clicked: the camera goes to its place, from the side the view looks from.
  const clearanceRequest = clearanceMark?.request ?? 0;
  useEffect(() => {
    const state = threeRef.current;
    const mark = clearanceMarkRef.current;
    if (!state) return;
    state.needsRender = true;
    if (!mark || !clearanceRequest) return;
    frameBounds(state, clearanceFocusBox(mark));
    syncViewCube(state, viewCubeRef.current);
  }, [clearanceRequest]);
  useEffect(() => {
    if (threeRef.current) threeRef.current.needsRender = true;
  }, [clearanceMark]);
  // The print check: its thin walls painted while its result is fresh, and the camera to a line's place on Show.
  const printCheckThin = printCheckView?.thin ?? null;
  useEffect(() => {
    const state = threeRef.current;
    if (state) syncThinWallOverlay(state, printCheckThin);
  }, [printCheckThin]);
  // The mold tool's preview while its panel is open.
  useEffect(() => {
    const state = threeRef.current;
    if (state) syncMoldPreviewOverlay(state, moldPreview);
  }, [moldPreview]);
  // The circle of a selected curved text (Discussion #2585).
  useEffect(() => {
    const state = threeRef.current;
    if (state) syncCurvedTextCircleOverlay(state, showsCurvedTextCircle(selectedShape) ? selectedShape : null);
  }, [selectedShape, drawRound]);
  // The wrap card's cylinder while the card is open.
  useEffect(() => {
    const state = threeRef.current;
    if (state) syncCylinderWrapPreviewOverlay(state, cylinderWrapPreview);
  }, [cylinderWrapPreview]);
  // The lid tool's live preview while its panel is open.
  useEffect(() => {
    const state = threeRef.current;
    if (state) syncLidPreviewOverlay(state, lidPreview, resolvedTheme === "dark");
  }, [lidPreview, resolvedTheme]);
  // The cuts of the jigsaw tool while its panel is open.
  useEffect(() => {
    const state = threeRef.current;
    if (state) syncJigsawPreviewOverlay(state, jigsawPreview);
  }, [jigsawPreview]);
  // Stretch's see-through result while the Split panel is in Stretch (Discussion #2235).
  useEffect(() => {
    const state = threeRef.current;
    if (state) syncStretchPreviewOverlay(state, splitStretchPreview, resolvedTheme === "dark");
  }, [splitStretchPreview, resolvedTheme]);
  useEffect(() => {
    const state = threeRef.current;
    if (!state || !lidPreviewFocus) return;
    const preview = lidPreviewBounds(state);
    if (!preview) return;
    const bodies = selectionBounds(state, selectedIdsRef.current);
    frameBounds(state, bodies ? preview.union(bodies) : preview);
    syncViewCube(state, viewCubeRef.current);
    state.needsRender = true;
  }, [lidPreviewFocus]);
  const printCheckRequest = printCheckView?.request ?? 0;
  const printCheckFocusRef = useRef<PrintCheckView["focus"]>(null);
  printCheckFocusRef.current = printCheckView?.focus ?? null;
  useEffect(() => {
    const state = threeRef.current;
    const focus = printCheckFocusRef.current;
    if (!state || !focus || !printCheckRequest) return;
    frameBounds(state, clearanceFocusBox({ box: focus }));
    syncViewCube(state, viewCubeRef.current);
    state.needsRender = true;
  }, [printCheckRequest]);
  const pickOnlyPointerBase = usePickOnlyPointer(pickOnly, pickShape);
  // In the presentation and the History view a plain left drag turns the view, in every mouse scheme: the camera has
  // its left button switched off for the editor's own drags, so the turn is started here by hand (#2876: with Bambu
  // Studio steering, a left drag did nothing in the presentation).
  const pickOnlyPointer = useMemo(() => ({
    ...pickOnlyPointerBase,
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      pickOnlyPointerBase.onPointerDown(event);
      const state = threeRef.current;
      if (!state?.turnWithLeftButton) return;
      if (event.button !== 0 || event.pointerType === "touch" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      state.turnWithLeftButton(event.nativeEvent);
    },
  }), [pickOnlyPointerBase]);
  useViewportKeyboardHooks(threeRef);
  const pickOnlyKey = pickOnly ? pickOnly.ids.join("\0") : null;
  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    rebuildShapes(state, shapesRef.current, shapeOutlineIds(), modifierActiveRef.current, placementWorkplaneRef.current);
    // After the bodies: moving to another state rebuilds them, and the marking follows.
    syncHistoryPickHighlight(state, pickOnlyRef.current?.ids ?? []);
  }, [pickOnlyKey, shapeOutlineIds, shapes]);

  /** `faceCentre`: "always" puts the point in the middle of the face hit, "near" only when the pointer is close to it (#823). */
  const pickPlacementSurface = useCallback((clientX: number, clientY: number, reverse: boolean, skip?: ReadonlySet<string>, faceCentre: "always" | "near" | false = false) => {
    const state = threeRef.current;
    if (!state) return null;
    const rect = aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);

    // A reference image (#680) is a guide lying on the plate or a face: shapes and the workplane land on what is under it.
    const images = shapesRef.current.filter((shape) => shape.imagePlate).map((shape) => shape.id);
    const passed = images.length ? new Set([...(skip ?? []), ...images]) : skip;
    // A new shape snaps to the middle of a hole too (Discussion #2926). The pointer is inside the hole there, on its
    // wall or looking through it, so this comes before the face under the pointer.
    if (faceCentre) {
      const ids = shapesRef.current.filter((shape) => !shape.hidden && !shape.previewOnly && !passed?.has(shape.id)).map((shape) => shape.id);
      const previews = shapesRef.current.filter((shape) => shape.previewOnly).map((shape) => shape.id);
      const ignoreOcclusion = previews.length ? new Set([...(passed ?? []), ...previews]) : passed;
      // true: a body that shows no edge lines offers the rims of its holes all the same.
      const spot = tapeCentresNear(state, ids, clientX, clientY, true, true, {
        holesOnly: true,
        insideOpening: faceCentre === "always",
        snapOnly: faceCentre === "near",
        ignoreOcclusion,
      }).snap?.candidate;
      // The search looks at the rims to see whether a body hides them; the ray goes back under the pointer.
      aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
      // Only open rims (holes or a tube's bore) snap here; flat faces and solid caps have their own snap below.
      if (spot && spot.centre === "hole" && spot.surfaceNormal) {
        const axis = new THREE.Vector3(...spot.surfaceNormal).normalize();
        // A rim does not say which way it faces: towards the one looking at it. In perspective that is the line from
        // the camera to the rim, not the direction the camera points.
        const sight = state.camera instanceof THREE.PerspectiveCamera
          ? new THREE.Vector3(spot.x, spot.y, spot.z).sub(state.camera.getWorldPosition(new THREE.Vector3()))
          : state.camera.getWorldDirection(new THREE.Vector3());
        if (axis.dot(sight) > 0) axis.negate();
        const along = new THREE.Vector3(1, 0, 0).projectOnPlane(axis);
        if (along.lengthSq() < 1e-8) along.set(0, 0, 1).projectOnPlane(axis);
        const middle = { x: spot.x, y: spot.y, z: spot.z };
        return {
          shapeId: spot.attachment?.shapeId ?? "",
          point: new THREE.Vector3(spot.x, spot.y, spot.z),
          normal: axis,
          workplane: placementWorkplaneFromSurface(middle, { x: axis.x, y: axis.y, z: axis.z }, { x: along.x, y: along.y, z: along.z }, reverse, true),
        };
      }
    }
    const hit = firstShapeHit(state, { needsFace: true, skip: passed });
    if (!hit?.face) return null;

    const surface = hit.object as THREE.Mesh<THREE.BufferGeometry>;
    surface.updateWorldMatrix(true, false);
    const normal = hit.face.normal.clone().applyNormalMatrix(
      new THREE.Matrix3().getNormalMatrix(surface.matrixWorld),
    ).normalize();
    const shapeId = hit.object.userData.shapeId as string;
    const shapeObject = findShapeObject(state, shapeId);
    const shapeQuaternion = shapeObject?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion();
    const position = surface.geometry.getAttribute("position");
    const triangle = [hit.face.a, hit.face.b, hit.face.c]
      .filter((index) => index >= 0 && index < position.count)
      .map((index) => new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(surface.matrixWorld));
    const faceEdges = triangle.length === 3
      ? [
          triangle[1].clone().sub(triangle[0]),
          triangle[2].clone().sub(triangle[1]),
          triangle[0].clone().sub(triangle[2]),
        ]
          .map((edge) => edge.projectOnPlane(normal))
          .filter((edge) => edge.lengthSq() > 1e-8)
          .sort((a, b) => b.lengthSq() - a.lengthSq())
      : [];
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    const feature = placementFeatureSnap(state, surface, hit.point, normal, pointerX, pointerY);
    // On a lying face the grid runs along the body (for a plain or baked body: along the plate),
    // not along whichever triangle edge was hit - that tilted it at random (#189). On an
    // edge it runs along that edge, which is the way to choose another angle on purpose.
    const lying = Math.abs(normal.y) > 0.999;
    let tangent = feature?.kind === "edge"
      ? feature.direction.clone().projectOnPlane(normal)
      : lying
        ? new THREE.Vector3(1, 0, 0).applyQuaternion(shapeQuaternion).projectOnPlane(normal)
        : faceEdges[Math.min(1, faceEdges.length - 1)]?.clone()
          ?? new THREE.Vector3(1, 0, 0).applyQuaternion(shapeQuaternion).projectOnPlane(normal);
    if (tangent.lengthSq() < 1e-8) {
      tangent = new THREE.Vector3(0, 0, 1).applyQuaternion(shapeQuaternion).projectOnPlane(normal);
    }
    const stableDirection = new THREE.Vector3(1, 0, 0).projectOnPlane(normal);
    if (stableDirection.lengthSq() < 1e-8) {
      stableDirection.set(0, 0, 1).projectOnPlane(normal);
    }
    if (tangent.dot(stableDirection) < 0) {
      tangent.negate();
    }

    // A corner is taken as it is; on an edge the point moves along it in grid steps from its end.
    const step = snapStep(snapRef.current);
    // A shape dropped from the shape list goes to the middle of the face it was dropped on; one
    // placed by click snaps there within the inner third of the face, a corner or edge winning (#823).
    let centre: THREE.Vector3 | null = null;
    if (faceCentre && hit.faceIndex !== undefined && hit.faceIndex !== null && (faceCentre === "always" || !feature)) {
      let cache = surface.userData.faceCentres as { geometry: THREE.BufferGeometry; byTriangle: Map<number, ReturnType<typeof planarFaceCentre>> } | undefined;
      if (!cache || cache.geometry !== surface.geometry) {
        cache = { geometry: surface.geometry, byTriangle: new Map() };
        surface.userData.faceCentres = cache;
      }
      if (!cache.byTriangle.has(hit.faceIndex)) {
        // While a shape follows the pointer, a big mesh is not searched on every move.
        cache.byTriangle.set(hit.faceIndex, planarFaceCentre(position.array, surface.geometry.index?.array ?? null, hit.faceIndex, faceCentre === "always" ? 200_000 : 50_000));
      }
      const face = cache.byTriangle.get(hit.faceIndex);
      if (face) {
        const world = new THREE.Vector3(...face.centre).applyMatrix4(surface.matrixWorld);
        const reach = world.distanceTo(new THREE.Vector3(...face.farthest).applyMatrix4(surface.matrixWorld));
        if (faceCentre === "always" || world.distanceTo(hit.point) <= reach / 3) centre = world;
      }
    }
    const featurePoint = centre
      ? centre
      : feature?.kind === "vertex"
      ? feature.point
      : feature?.kind === "edge" && step > 0
        ? feature.start.clone().addScaledVector(feature.direction, Math.round(feature.point.clone().sub(feature.start).dot(feature.direction) / step) * step)
        : feature?.point ?? null;
    const origin = featurePoint ?? hit.point;
    const workplane = placementWorkplaneFromSurface(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: normal.x, y: normal.y, z: normal.z },
      { x: tangent.x, y: tangent.y, z: tangent.z },
      reverse,
      // A standing face keeps "up" pointing up - unless an edge was picked to set the angle.
      feature?.kind !== "edge",
    );

    return {
      shapeId,
      point: hit.point.clone(),
      normal,
      workplane: featurePoint ? workplane : snapPlacementWorkplaneOrigin(workplane, step),
    };
  }, []);
  pickPlacementSurfaceRef.current = pickPlacementSurface;

  /**
   * Wohin eine Notiz gehoert, die hier gesetzt oder hingezogen wird: auf den
   * Koerper unter dem Zeiger - dann haengt sie an ihm -, sonst auf die
   * Arbeitsebene. Anders als das Massband sucht sie keine Ecke und keine Kante;
   * eine Notiz will dort stehen, wo hingezeigt wurde.
   */
  const resolveNoteAnchor = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    if (!state) return null;
    aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
    const hit = intersectShapeLayer(state).find((entry) => {
      // A note sits on a surface; an edge line near the pointer is not one (#193).
      if (!(entry.object instanceof THREE.Mesh)) return false;
      if (pointCutAway(state, entry.point)) return false;
      const shapeId = entry.object.userData.shapeId;
      if (typeof shapeId !== "string") return false;
      const shape = shapesRef.current.find((candidate) => candidate.id === shapeId);
      return shape ? !shape.hidden && !shape.previewOnly && !(shape.imagePlate && shape.locked) : false;
    });
    if (hit) {
      const shapeId = hit.object.userData.shapeId as string;
      const attachment = tapeAttachmentFromWorld(state, shapeId, hit.point.clone());
      if (attachment) {
        return {
          x: hit.point.x,
          y: hit.point.y,
          z: hit.point.z,
          anchor: { shapeId, normalized: attachment.normalized } satisfies WorkplaneNoteAnchor,
        };
      }
    }
    const raw = toRawPlanePoint(clientX, clientY, state.dragPlane);
    if (!raw) return null;
    // On every plate, not only the first (Discussion #2323).
    const onPlates = clampToPlates(workspaceRef.current, raw.x, raw.z);
    return {
      x: onPlates.x,
      y: 0,
      z: onPlates.z,
      anchor: undefined,
    };
  }, [toRawPlanePoint]);

  const handleNotePinPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>, noteId: string) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    // The tape measure takes a reference point as a measuring point; the pin sits right on the point and would catch the click (#334).
    const pinned = notesRef.current.find((candidate) => candidate.id === noteId);
    if (tapeModeRef.current && !tapeMoveModeRef.current && !tapeDeleteModeRef.current && pinned?.kind === "point" && event.button === 0) {
      event.preventDefault();
      // The click that follows must not fold the point's card open.
      noteClickSuppressedRef.current = noteId;
      selectTapeCandidate({ x: pinned.x, y: pinned.y, z: pinned.z });
      return;
    }
    // So does the rotation pivot: the click sets it on the point.
    if (pivotPickModeRef.current && pinned?.kind === "point" && event.button === 0) {
      event.preventDefault();
      noteClickSuppressedRef.current = noteId;
      onPivotPick?.({ x: pinned.x, y: pinned.y, z: pinned.z });
      return;
    }
    // "Point to point" takes it too (Discussion #1491).
    if (matePointPickRef.current?.picking && pinned?.kind === "point" && event.button === 0) {
      event.preventDefault();
      noteClickSuppressedRef.current = noteId;
      onMatePointPickRef.current?.({ shapeId: null, point: { x: pinned.x, y: pinned.y, z: pinned.z } });
      return;
    }
    if (dragHeldByAnotherPointer(noteDragRef.current, event.pointerId)) return;
    noteDragRef.current = {
      noteId,
      pointerId: event.pointerId,
      heldBy: event.currentTarget,
      moved: false,
      startX: pinned?.x ?? 0,
      startY: pinned?.y ?? 0,
      startZ: pinned?.z ?? 0,
      startAnchor: pinned?.anchor,
    };
    capturePointer(event.currentTarget, event.pointerId);
  }, [onPivotPick, selectTapeCandidate]);

  /**
   * Where a dragged reference point snaps (#799): to a corner of a body's box, the middle of one of its edges
   * or faces, a real corner of its mesh or another point - the nearest within reach on the screen - and
   * otherwise onto an edge line near the pointer. Null when nothing is that close: the point then stays
   * under the pointer.
   */
  const snapDraggedPoint = useCallback((clientX: number, clientY: number, noteId: string): ReferencePosition | null => {
    const state = threeRef.current;
    if (!state) return null;
    const rect = state.renderer.domElement.getBoundingClientRect();
    const visible = shapesRef.current.filter((shape) => !shape.hidden && !isNonSolidShape(shape));
    const spots = visible.flatMap((shape) => boxSnapSpots(shapeBoxCornersWorld(shape)));
    const tape = visible.length ? pickModelTapeCandidate(state, visible.map((shape) => shape.id), clientX, clientY) : null;
    if (tape?.attachment?.kind === "vertex") spots.push({ x: tape.x, y: tape.y, z: tape.z });
    referencePoints(notesRef.current).forEach((point) => {
      if (point.id !== noteId) spots.push({ x: point.x, y: point.y, z: point.z });
    });
    guideLineIntersections(visibleGuideLines(notesRef.current, true)).forEach((point) => {
      spots.push(point);
    });
    const nearest = nearestReferenceOnScreen(
      spots,
      (point) => projectToScreenInFront(new THREE.Vector3(point.x, point.y, point.z), state),
      { x: clientX - rect.left, y: clientY - rect.top },
      pointerReach(10),
    );
    if (nearest) return nearest;
    return tape?.attachment?.kind === "edge" ? { x: tape.x, y: tape.y, z: tape.z } : null;
  }, []);

  /**
   * The point "Point to point" takes under the pointer (Discussion #1491): the nearest corner, centre of a round
   * edge or reference point within reach - corners and edges a body hides left out - and otherwise a spot on an
   * edge near the pointer. A face alone is no point: null.
   */
  const resolveMatePoint = useCallback((clientX: number, clientY: number): PointPick | null => {
    const state = threeRef.current;
    const pick = matePointPickRef.current;
    if (!state || !pick) return null;
    const rect = state.renderer.domElement.getBoundingClientRect();
    const ids = pick.shapeIds.filter((id) => shapesRef.current.some((shape) => shape.id === id && !shape.hidden));
    const feature = ids.length ? meshFeatureNear(state, ids, clientX, clientY) : null;
    const centre = ids.length ? tapeCentresNear(state, ids, clientX, clientY).snap?.candidate ?? null : null;
    // A part inside a group reports itself; the pick belongs to the body asked for.
    const ownerOf = (shapeId: string | undefined) => (shapeId && ids.includes(shapeId) ? shapeId : ids.length === 1 ? ids[0] : shapeId ?? null);
    const spots: Array<ReferencePosition & { shapeId: string | null }> = [];
    if (feature?.kind === "vertex") spots.push({ x: feature.point.x, y: feature.point.y, z: feature.point.z, shapeId: feature.shapeId });
    if (centre) spots.push({ x: centre.x, y: centre.y, z: centre.z, shapeId: ownerOf(centre.attachment?.shapeId) });
    // The middle of a round stretch of an edge, such as the end of a capsule (Discussion #2497).
    if (ids.length) tapeArcCentres(state, ids, clientX, clientY, pointerReach(10)).forEach((arc) => spots.push({ x: arc.point.x, y: arc.point.y, z: arc.point.z, shapeId: ownerOf(arc.shapeId) }));
    if (notesVisibleRef.current) snapReferencePoints(notesRef.current, true).forEach((point) => spots.push({ x: point.x, y: point.y, z: point.z, shapeId: null }));
    const nearest = nearestReferenceOnScreen(
      spots,
      (point) => projectToScreenInFront(new THREE.Vector3(point.x, point.y, point.z), state),
      { x: clientX - rect.left, y: clientY - rect.top },
      pointerReach(10),
    );
    if (nearest) return { shapeId: nearest.shapeId, point: { x: nearest.x, y: nearest.y, z: nearest.z } };
    return feature?.kind === "edge" ? { shapeId: feature.shapeId, point: { x: feature.point.x, y: feature.point.y, z: feature.point.z } } : null;
  }, []);

  const handleNotePinPointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>, noteId: string) => {
    const drag = noteDragRef.current;
    if (!drag || drag.noteId !== noteId || drag.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const anchor = resolveNoteAnchor(event.clientX, event.clientY);
    if (!anchor) return;
    drag.moved = true;
    // A reference point goes where it is dropped and never sticks to a body; on the way it snaps, Alt held lets it go free.
    const isPoint = notesRef.current.find((candidate) => candidate.id === noteId)?.kind === "point";
    if (isPoint) {
      const snapped = event.altKey ? null : snapDraggedPoint(event.clientX, event.clientY, noteId);
      onNoteUpdate?.(noteId, snapped ?? { x: anchor.x, y: anchor.y, z: anchor.z }, true);
      return;
    }
    onNoteUpdate?.(noteId, { x: anchor.x, y: anchor.y, z: anchor.z, anchor: anchor.anchor }, true);
  }, [onNoteUpdate, resolveNoteAnchor, snapDraggedPoint]);

  const handleNotePinPointerUp = useCallback((event: ReactPointerEvent<HTMLButtonElement>, noteId: string) => {
    const drag = noteDragRef.current;
    if (!drag || drag.noteId !== noteId || drag.pointerId !== event.pointerId) return;
    noteDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (event.type === "pointercancel") {
      if (drag.moved) onNoteUpdate?.(noteId, { x: drag.startX, y: drag.startY, z: drag.startZ, anchor: drag.startAnchor }, true);
      return;
    }
    if (!drag.moved) return;
    // Nach einem Zug darf der Klick die Notiz nicht auch noch auf- oder
    // zuklappen - er kommt trotzdem, also wird er hier entwertet.
    noteClickSuppressedRef.current = noteId;
    const note = notesRef.current.find((candidate) => candidate.id === noteId);
    if (note) onNoteUpdate?.(noteId, { x: note.x, y: note.y, z: note.z, anchor: note.anchor });
  }, [onNoteUpdate]);

  /**
   * Nur der Ref traegt das Modell - keine eigene React-Zustandsvariable dafuer,
   * weil `setCornerRulerOverlay` gleich danach ohnehin den Neuaufbau ausloest.
   * Sofortiger Sync direkt hier, nicht erst beim naechsten Kamera-Bildtakt -
   * dieselbe Falle wie beim Ursprungs-Overlay, siehe layerling-lineal.md.
   */
  const storeCornerRulerModel = useCallback((next: CornerRulerInstance[]) => {
    cornerRulerModelRef.current = next;
    // The design keeps where the square stands (#829), beside it in the browser and in its .lyl file.
    writeCornerRulers(projectIdRef.current, next);
    if (toolMemory) {
      toolMemory.current.cornerRulers = next;
      toolMemory.current.cornerRulerId = cornerRulerIdRef.current;
    }
    if (threeRef.current) {
      syncCornerRulerToolOverlay(threeRef.current, next, shapesRef.current, selectedIdsRef.current, cornerRulerOverlayRef, setCornerRulerOverlay, workspaceRef.current.accuracy, resolvedThemeRef.current);
      threeRef.current.needsRender = true;
    }
  }, [toolMemory]);

  // The page put those of the server file to the measurements and framing squares of this design: shown as they are kept
  // now, or the next one placed would write the older ones back. A measurement just begun ends.
  useEffect(() => {
    const changed = (event: Event) => {
      if ((event as CustomEvent).detail !== projectId) return;
      const tape = readTape(projectId);
      storeTapeModel({ points: tape?.points ?? [], segments: tape?.segments ?? [], hidden: tape?.hidden, startPointId: null, hover: null });
      if (tape) tapeIdRef.current = Math.max(tapeIdRef.current, highestTapeIdNumber(tape));
      const rulers = readCornerRulers(projectId).map((ruler, index) => ({ ...ruler, id: `corner-ruler-${index + 1}` }));
      cornerRulerIdRef.current = Math.max(cornerRulerIdRef.current, rulers.length);
      storeCornerRulerModel(rulers);
    };
    window.addEventListener(DESIGN_SIDES_EVENT, changed);
    return () => window.removeEventListener(DESIGN_SIDES_EVENT, changed);
  }, [projectId, storeCornerRulerModel, storeTapeModel]);

  /**
   * Wohin die Ecke kommt: an eine Koerperecke in der Naehe, sonst ins Raster
   * der Ebene - immer in der Ebene selbst, auch wenn die Ecke davor oder
   * dahinter liegt (#105).
   */
  const resolveCornerRulerPoint = useCallback((clientX: number, clientY: number, workplane: PlacementWorkplane): PlacementPoint | null => {
    const state = threeRef.current;
    if (state) {
      const rect = state.renderer.domElement.getBoundingClientRect();
      const pointerX = clientX - rect.left;
      const pointerY = clientY - rect.top;
      const visible = shapesRef.current.filter((shape) => !shape.hidden && !isNonSolidShape(shape));
      // Die Ecken der Koerperboxen - die Kantenlinien, an denen das Massband
      // einrastet, sind nicht in jeder Ansicht da. Dazu deren echte Eckpunkte.
      const corners = visible.flatMap((shape) => shapeBoxCornersWorld(shape));
      const modelVertex = visible.length ? pickModelTapeCandidate(state, visible.map((shape) => shape.id), clientX, clientY) : null;
      if (modelVertex?.attachment?.kind === "vertex") corners.push(new THREE.Vector3(modelVertex.x, modelVertex.y, modelVertex.z));
      if (notesVisibleRef.current) snapReferencePoints(notesRef.current, true).forEach((point) => corners.push(new THREE.Vector3(point.x, point.y, point.z)));
      let nearest: { point: THREE.Vector3; distance: number } | null = null;
      corners.forEach((corner) => {
        const screen = projectToScreenInFront(corner, state);
        if (!screen) return;
        const distance = Math.hypot(screen.x - pointerX, screen.y - pointerY);
        if (distance <= CORNER_RULER_SNAP_PX && (!nearest || distance < nearest.distance)) nearest = { point: corner, distance };
      });
      const snapped = nearest as { point: THREE.Vector3; distance: number } | null;
      if (snapped) {
        const local = placementWorkplaneCoordinates(workplane, snapped.point);
        return placementWorkplanePoint(workplane, local.x, local.z);
      }
    }
    return toPlacementWorkplanePoint(clientX, clientY, workplane);
  }, [toPlacementWorkplanePoint]);

  const placeCornerRuler = useCallback((point: PlacementPoint, workplane: PlacementWorkplane) => {
    const existingMode = cornerRulerModelRef.current[0]?.mode ?? "endpoint";
    const existingAxisModes = cornerRulerModelRef.current[0]?.axisModes;
    const stayInView = cornerRulerModelRef.current[0]?.occlude === false;
    const measuresOfSelection = cornerRulerModelRef.current[0]?.selectedOnly === true;
    // A square set again keeps the arms it had, made longer or shorter (Discussion #1469).
    const previous = cornerRulerModelRef.current[0];
    const instance: CornerRulerInstance = {
      id: `corner-ruler-${++cornerRulerIdRef.current}`,
      corner: point,
      workplane,
      frame: cornerRulerFrameForWorkplane(workplane),
      armLengthX: previous?.armLengthX ?? CORNER_RULER_DEFAULT_ARM_X,
      armLengthZ: previous?.armLengthZ ?? CORNER_RULER_DEFAULT_ARM_Z,
      // The third arm and the arms switched off come along too (Discussion #1649).
      ...(previous?.armLengthElevation !== undefined ? { armLengthElevation: previous.armLengthElevation } : {}),
      ...(previous?.arms ? { arms: previous.arms } : {}),
      mode: existingMode,
      ...(existingAxisModes ? { axisModes: existingAxisModes } : {}),
      ...(stayInView ? { occlude: false } : {}),
      ...(measuresOfSelection ? { selectedOnly: true } : {}),
    };
    storeCornerRulerModel([instance]);
  }, [storeCornerRulerModel]);

  const toggleCornerRulerMode = useCallback((id: string) => {
    storeCornerRulerModel(
      cornerRulerModelRef.current.map((ruler) => {
        if (ruler.id !== id) return ruler;
        const { axisModes: _single, ...rest } = ruler;
        return { ...rest, ...toggledCornerRulerMode(ruler.mode, ruler.axisModes) };
      })
    );
  }, [storeCornerRulerModel]);

  // Whether a body in front hides the ruler's lines, or the ruler stays in view over everything.
  const toggleCornerRulerOcclude = useCallback((id: string) => {
    storeCornerRulerModel(
      cornerRulerModelRef.current.map((ruler) => {
        if (ruler.id !== id) return ruler;
        const { occlude: _was, ...rest } = ruler;
        return ruler.occlude === false ? rest : { ...rest, occlude: false };
      })
    );
  }, [storeCornerRulerModel]);

  // Whether the bodies at the arms show their measures without being selected (#831).
  const toggleCornerRulerSelectedOnly = useCallback((id: string) => {
    storeCornerRulerModel(
      cornerRulerModelRef.current.map((ruler) => {
        if (ruler.id !== id) return ruler;
        const { selectedOnly: _was, ...rest } = ruler;
        return ruler.selectedOnly === true ? rest : { ...rest, selectedOnly: true };
      })
    );
  }, [storeCornerRulerModel]);

  // One of the three green numbers counts to the edge or the middle on its own.
  const toggleCornerRulerAxisMode = useCallback((id: string, axis: CornerRulerAxis) => {
    storeCornerRulerModel(
      cornerRulerModelRef.current.map((ruler) => {
        if (ruler.id !== id) return ruler;
        const { axisModes: _single, ...rest } = ruler;
        const toggled = toggledCornerRulerAxis(ruler.mode, ruler.axisModes, axis);
        return { ...rest, mode: toggled.mode, ...(toggled.axisModes ? { axisModes: toggled.axisModes } : {}) };
      })
    );
  }, [storeCornerRulerModel]);

  const beginRulerCoordinateEdit = useCallback((
    rulerId: string,
    shapeIds: string[],
    axis: "x" | "z" | "elevation",
    value: number,
    x: number,
    y: number,
  ) => {
    if (shapeIds.some((id) => shapesRef.current.find((entry) => entry.id === id)?.locked)) return;
    const shown = formatMeasure(value, workspaceRef.current.accuracy);
    rulerCoordinateEditedRef.current = false;
    setRulerCoordinateEditing({
      rulerId,
      shapeIds,
      alongIds: selectedIdsRef.current,
      axis,
      x,
      y,
      value: shown,
    });
  }, []);

  const commitRulerCoordinateEdit = useCallback(() => {
    const edit = rulerCoordinateEditing;
    const edited = rulerCoordinateEditedRef.current;
    rulerCoordinateEditedRef.current = false;
    setRulerCoordinateEditing(null);
    if (!edit || !edited) return;
    const wanted = new Set(edit.shapeIds);
    const moved = shapesRef.current.filter((entry) => wanted.has(entry.id));
    const ruler = cornerRulerModelRef.current.find((entry) => entry.id === edit.rulerId);
    const value = parseMeasureMm(edit.value);
    if (!moved.length || moved.some((entry) => entry.locked) || !ruler || !Number.isFinite(value)) return;

    const { frame } = ruler;
    const xAxis = new THREE.Vector3(frame.xAxis.x, frame.xAxis.y, frame.xAxis.z).normalize();
    const zAxis = new THREE.Vector3(frame.zAxis.x, frame.zAxis.y, frame.zAxis.z).normalize();
    const yAxis = new THREE.Vector3(frame.normal.x, frame.normal.y, frame.normal.z).normalize();
    const corner = new THREE.Vector3(ruler.corner.x, ruler.corner.y, ruler.corner.z);
    const bounds = measuredShapesExtent(moved, xAxis, yAxis, zAxis, corner, true);
    const coords = computeCornerRulerRelativeCoordinates({
      rulerCorner: ruler.corner,
      rulerRotation: 0,
      frame,
      mode: ruler.mode,
      axisModes: ruler.axisModes,
      bounds,
    });
    const currentVal = edit.axis === "elevation" ? coords.elevation : edit.axis === "x" ? coords.x : coords.z;
    const delta = value - currentVal;

    // Alle markierten Koerper wandern um denselben Betrag - ihre Lage
    // zueinander bleibt, wie beim gemeinsamen Verschieben mit der Maus. Die
    // Klammer macht daraus einen einzigen Rueckgaengig-Schritt.
    // Entlang der eigenen Richtungen des Lineals - auf einer senkrechten
    // Flaeche geht "entlang des Arms" auch nach oben oder unten (#105).
    const shift = cornerRulerShiftVector(frame, edit.axis, delta);
    onInteractionActiveChange?.(true);
    // Hidden bodies of the selection go along; the number counts to the visible ones only.
    const along = hiddenCompanions(shapesRef.current, edit.alongIds).filter((entry) => !wanted.has(entry.id) && !isNonSolidShape(entry));
    [...moved, ...along].forEach((shape) => {
      onUpdateShape(shape.id, {
        ...(Math.abs(shift.x) > 1e-9 ? { x: cleanNearZero(shape.x + shift.x, 0.0005) } : {}),
        ...(Math.abs(shift.z) > 1e-9 ? { z: cleanNearZero(shape.z + shift.z, 0.0005) } : {}),
        ...(Math.abs(shift.y) > 1e-9 ? { elevation: cleanNearZero(clamp((shape.elevation ?? 0) + shift.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005) } : {}),
      });
    });
    onInteractionActiveChange?.(false);
  }, [onInteractionActiveChange, onUpdateShape, rulerCoordinateEditing]);

  const cancelRulerCoordinateEdit = useCallback(() => {
    rulerCoordinateEditedRef.current = false;
    setRulerCoordinateEditing(null);
  }, []);

  // A typed length moves the body at one end of a measurement along the measured line, until the
  // distance is the typed one; the points stay on the body, so the measurement follows (#823). A
  // negative length takes it that far past the other point, from the edge of a box to inside it (#963).
  // When the label's tip lists the reach along each axis, the field has one for each of those too, and
  // a number typed there moves the body along that axis only (Discussion #610).
  const beginTapeLengthEdit = useCallback((segmentId: string) => {
    const state = threeRef.current;
    const segment = tapeOverlayRef.current?.segments.find((entry) => entry.id === segmentId);
    if (!state || !segment) return;
    const [start, end] = tapeSegmentWorldPoints(state, tapeModelRef.current, segmentId);
    if (!start || !end) return;
    const accuracy = workspaceRef.current.accuracy;
    const spans = tapeAxisSpans([start, end]);
    const zero = currentZeroThresholdMm(accuracy);
    setTapeLengthEditing({
      segmentId,
      x: segment.labelX,
      y: segment.labelY,
      length: formatMeasure(start.distanceTo(end), accuracy),
      axes: tapeDeltaAxes(spans, accuracy, zero).map((axis) => ({ axis, text: formatMeasure(spans[axis], accuracy) })),
    });
  }, []);

  /**
   * Moves the body a typed length moves (tapeLengthMoverOf), in one step of the history: along the
   * measured line until its two points are `length` millimetres apart or, with `axis` (inside the
   * scene, y up), along that axis only until they are that far apart on it. The answer is the body
   * and how far it really went - the height stops at the editor's limits -, or why nothing moved.
   * The field and MCP both type a length through here.
   */
  const typeTapeLength = useCallback((segmentId: string, length: number, axis?: "x" | "y" | "z"): { shapeId: string; name: string; shift: THREE.Vector3 } | { refusal: TapeLengthTypedRefusal; name: string } => {
    const state = threeRef.current;
    const model = tapeModelRef.current;
    const mover = tapeLengthMoverOf(model, segmentId, { shapes: shapesRef.current, selectedIds: selectedIdsRef.current });
    const [start, end] = state ? tapeSegmentWorldPoints(state, model, segmentId) : [];
    if (!mover || !start || !end) return { refusal: "missing", name: "" };
    const shape = mover.shapeId ? shapesRef.current.find((entry) => entry.id === mover.shapeId) : undefined;
    const name = shape ? displayShapeName(shape) : "";
    if ("refusal" in mover) return { refusal: mover.refusal, name };
    if (!shape) return { refusal: "noBody", name };
    const shift = axis ? tapeAxisLengthShift(start, end, axis, length, mover.movesEnd) : tapeLengthShift(start, end, length, mover.movesEnd);
    if (!shift) return { refusal: "noDirection", name };
    const x = cleanNearZero(shape.x + shift.x, 0.0005);
    const z = cleanNearZero(shape.z + shift.z, 0.0005);
    const elevation = cleanNearZero(clamp((shape.elevation ?? 0) + shift.y, MIN_ELEVATION, MAX_ELEVATION), 0.0005);
    const moved = new THREE.Vector3(
      Math.abs(shift.x) > 1e-9 ? x - shape.x : 0,
      Math.abs(shift.y) > 1e-9 ? elevation - (shape.elevation ?? 0) : 0,
      Math.abs(shift.z) > 1e-9 ? z - shape.z : 0,
    );
    if (moved.lengthSq() > 0) {
      onInteractionActiveChange?.(true);
      onUpdateShape(shape.id, {
        ...(moved.x !== 0 ? { x } : {}),
        ...(moved.z !== 0 ? { z } : {}),
        ...(moved.y !== 0 ? { elevation } : {}),
      });
      onInteractionActiveChange?.(false);
    }
    return { shapeId: shape.id, name, shift: moved };
  }, [onInteractionActiveChange, onUpdateShape]);

  // MCP: the eye among the tape measure's buttons, what is measured (#881), and a length typed for a measurement
  // (Discussion #610). It stands after typeTapeLength, which it calls.
  useEffect(() => {
    window.layerlingMeasurements = (request) => {
      if (typeof request?.visible === "boolean") {
        setTapeHidden(!request.visible);
      }
      if (typeof request?.dimensions === "boolean") {
        showDimensions(request.dimensions);
      }
      let moved: { shapeId: string; name: string; shift: THREE.Vector3 } | undefined;
      if (request?.typeLength) {
        const { id, length, axis } = request.typeLength;
        const result = typeTapeLength(id, length, axis);
        if ("refusal" in result) throw new Error(tapeLengthMcpRefusal(result.refusal, result.name, axis));
        moved = result;
      }
      const model = tapeModelRef.current;
      const state = threeRef.current;
      const bodies = { shapes: shapesRef.current, selectedIds: selectedIdsRef.current };
      return {
        visible: !model.hidden,
        dimensions: !dimensionsHiddenRef.current,
        measurements: state ? tapeSegmentLengths(state, model, bodies, moved) : [],
        ...(moved ? { moved: { id: moved.shapeId, name: moved.name, distance: Math.round(moved.shift.length() * 1000) / 1000 } } : {}),
      };
    };
    return () => {
      delete window.layerlingMeasurements;
    };
  }, [setTapeHidden, showDimensions, typeTapeLength]);

  const commitTapeLengthEdit = useCallback((value: TapeLengthFieldValue) => {
    const edit = tapeLengthEditing;
    setTapeLengthEditing(null);
    if (!edit) return;
    const length = parseMeasureMm(value.text);
    if (!Number.isFinite(length)) return;
    const result = typeTapeLength(edit.segmentId, length, value.field === "length" ? undefined : TAPE_SCENE_AXIS[value.field]);
    if ("refusal" in result) {
      // Taken from under the field: the body was locked or went while it was open, or the points met.
      if (result.refusal === "noDirection") onNotice?.(t("status.tapeLengthNoDirection"));
      else if (result.refusal !== "missing") onNotice?.(tapeLengthRefusalText(result.refusal, result.name));
      return;
    }
    // Says what moved and how far, as the arrow keys do; a number that was right already moves nothing and says nothing.
    if (result.shift.lengthSq() === 0) return;
    const distance = `${shownNumber(formatMeasure(result.shift.length(), workspaceRef.current.accuracy))} ${lengthDisplayUnit(workspaceRef.current).label}`;
    const message = value.field === "length"
      ? t("status.tapeLengthMoved", { name: result.name, distance })
      : t("status.tapeAxisMoved", { name: result.name, distance, axis: value.field });
    // The history takes the step when the interaction has ended, on the next turn; the notice comes after it, so it
    // carries the Undo button like any other move.
    window.setTimeout(() => onNotice?.(message), 0);
  }, [onNotice, tapeLengthEditing, typeTapeLength]);

  // The number belongs to the selected bodies: when they are no longer all selected (a click on empty space that
  // leaves the field its focus), the open field goes with them instead of staying in the view (#614).
  useEffect(() => {
    if (!rulerCoordinateEditing) return;
    const selected = new Set(selectedIds);
    if (!rulerCoordinateEditing.shapeIds.every((id) => selected.has(id)) || !cornerRulerModelRef.current.some((ruler) => ruler.id === rulerCoordinateEditing.rulerId)) {
      setRulerCoordinateEditing(null);
    }
  }, [cornerRulerOverlay, rulerCoordinateEditing, selectedIds]);

  useEffect(() => {
    if (
      rulerDimensionEditing
      && (!shapes.some((shape) => shape.id === rulerDimensionEditing.shapeId && !shape.hidden)
        || !shapes.some((shape) => shape.id === rulerDimensionEditing.rulerId && !shape.hidden))
    ) {
      setRulerDimensionEditing(null);
    }
    if (
      rulerDuplicateEditing
      && (!shapes.some((shape) => shape.id === rulerDuplicateEditing.shapeId && !shape.hidden)
        || !shapes.some((shape) => shape.id === rulerDuplicateEditing.rulerId && !shape.hidden))
    ) {
      setRulerDuplicateEditing(null);
    }
  }, [rulerDimensionEditing, rulerDuplicateEditing, shapes]);

  useEffect(() => {
    if (tapeLengthEditing && !tapeModel.segments.some((segment) => segment.id === tapeLengthEditing.segmentId)) {
      setTapeLengthEditing(null);
    }
  }, [tapeLengthEditing, tapeModel.segments]);

  const removeCornerRuler = useCallback((id: string) => {
    setRulerCoordinateEditing((edit) => (edit?.rulerId === id ? null : edit));
    storeCornerRulerModel(cornerRulerModelRef.current.filter((ruler) => ruler.id !== id));
  }, [storeCornerRulerModel]);

  const toggleCornerRulerTool = useCallback(() => {
    if (splitActiveRef.current) return;
    const next = !cornerRulerModeRef.current;
    if (next) {
      onCancelCruise?.();
      setProtractorActive(false);
    }
    cornerRulerModeRef.current = next;
    setCornerRulerMode(next);
  }, [onCancelCruise, setProtractorActive]);

  /** A point for the protractor: a corner or an edge of a body, a spot on it, or a place on the plate. */
  const resolveProtractorPoint = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    if (!state) return null;
    const visibleIds = shapesRef.current.filter((shape) => !shape.hidden).map((shape) => shape.id);
    const candidate = visibleIds.length > 0 ? pickModelTapeCandidate(state, visibleIds, clientX, clientY, null, null, false, true) : null;
    const id = `protractor-point-${++protractorIdRef.current}`;
    if (candidate) return { id, x: candidate.x, y: candidate.y, z: candidate.z, ...(candidate.attachment ? { attachment: candidate.attachment } : {}) };
    const point = toFreePlacementWorkplanePoint(clientX, clientY, horizontalPlacementWorkplane());
    return point ? { id, x: point.x, y: 0, z: point.z } : null;
  }, [toFreePlacementWorkplanePoint]);

  /** Opens the protractor; one measuring tool takes the clicks at a time, so the others are put down. */
  const openProtractor = useCallback(() => {
    setTapeActive(false);
    leaveTapeSubModes();
    setTapeToolsOpen(false);
    cornerRulerModeRef.current = false;
    setCornerRulerMode(false);
    setSectionMeasureMode(false);
    onWorkplaneModeChange(false);
    onCancelCruise?.();
    setProtractorActive(true);
  }, [onCancelCruise, onWorkplaneModeChange, setProtractorActive, setTapeActive]);

  const toggleProtractor = useCallback(() => {
    if (splitActiveRef.current) return;
    if (protractorOpenRef.current) {
      setProtractorActive(false);
      return;
    }
    openProtractor();
    onNotice?.(protractorHint(protractorModelRef.current.kind));
  }, [onNotice, openProtractor, setProtractorActive]);

  // MCP: an angle shown with the protractor, from three points, two faces or a line against the axes, given in the world (#1228).
  useEffect(() => {
    window.layerlingProtractor = (request) => {
      const state = threeRef.current;
      if (request.clear || !state) {
        setProtractorActive(false);
        return { shown: false };
      }
      const vector = ({ x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z);
      const model: ProtractorModel = request.faces
        ? {
            ...EMPTY_PROTRACTOR,
            kind: "faces",
            faces: request.faces.map((face) => protractorFaceFromWorld(state, face.shapeId, vector(face.point), vector(face.normal), `protractor-face-${++protractorIdRef.current}`)),
          }
        : {
            ...EMPTY_PROTRACTOR,
            kind: request.axes ? "axes" : "points",
            points: (request.points ?? []).map((point) => ({ id: `protractor-point-${++protractorIdRef.current}`, x: point.x, y: point.y, z: point.z })),
          };
      if (!protractorOpenRef.current) openProtractor();
      setProtractorKind(model.kind);
      storeProtractorModel(model);
      return { shown: true, ...(protractorReading(state, model) ?? {}) };
    };
    return () => {
      delete window.layerlingProtractor;
    };
  }, [openProtractor, setProtractorActive, storeProtractorModel]);

  const chooseProtractorKind = useCallback((kind: ProtractorKind) => {
    setProtractorKind(kind);
    storeProtractorModel({ ...EMPTY_PROTRACTOR, kind });
    onNotice?.(protractorHint(kind));
  }, [onNotice, storeProtractorModel]);

  const clearProtractor = useCallback(() => {
    storeProtractorModel({ ...EMPTY_PROTRACTOR, kind: protractorModelRef.current.kind });
  }, [storeProtractorModel]);

  /** What the next click would measure, while the pointer moves; a finished angle waits for the click that starts the next. */
  const updateProtractorHover = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    if (!state) return;
    const model = protractorModelRef.current;
    if (model.kind !== "faces") {
      const hoverPoint = model.points.length < protractorPointCount(model.kind) ? resolveProtractorPoint(clientX, clientY) : null;
      // Nothing under the pointer before and now: the model stays as it is, with no overlay to work out and no frame to draw.
      if (hoverPoint || model.hoverPoint) storeProtractorModel({ ...model, hoverPoint });
      return;
    }
    const face = model.faces.length < 2 ? pickProtractorFace(state, clientX, clientY) : null;
    const hoverFace = face && face !== "curved" ? protractorFaceFromWorld(state, face.shapeId, face.point, face.normal, "protractor-hover") : null;
    if (hoverFace || model.hoverFace) storeProtractorModel({ ...model, hoverFace });
  }, [resolveProtractorPoint, storeProtractorModel]);

  /** A click with the protractor: the next point or face; after a finished angle, the first of a new one. */
  const placeProtractorAt = useCallback((clientX: number, clientY: number): boolean => {
    const state = threeRef.current;
    if (!state) return false;
    const model = protractorModelRef.current;
    if (model.kind !== "faces") {
      const point = resolveProtractorPoint(clientX, clientY);
      if (!point) return false;
      // A new angle begun in a straight view is measured as seen there (#1650); one against the axes, in the room.
      const starting = model.points.length === 0 || model.points.length >= protractorPointCount(model.kind);
      storeProtractorModel({
        ...model,
        points: starting ? [point] : [...model.points, point],
        hoverPoint: null,
        view: model.kind === "axes" ? null : starting ? protractorStraightView(state) : model.view,
      });
      return true;
    }
    const face = pickProtractorFace(state, clientX, clientY);
    if (face === "curved") {
      onNotice?.(t("status.protractorFlatFace"));
      return true;
    }
    if (!face) return false;
    const picked = protractorFaceFromWorld(state, face.shapeId, face.point, face.normal, `protractor-face-${++protractorIdRef.current}`);
    storeProtractorModel({ ...model, faces: model.faces.length >= 2 ? [picked] : [...model.faces, picked], hoverFace: null });
    return true;
  }, [onNotice, resolveProtractorPoint, storeProtractorModel]);

  /** Der Griff ist immer direkt ziehbar, ohne eigenen Verschieben-Modus - wie bei einer Notiz-Nadel, nicht wie beim Massband (das mehrere Punkte je Strecke verwaltet und deshalb einen Modus braucht). Ein Klick ohne Zug dreht die Instanz um 90 Grad - wie in similar tools. */
  const handleCornerRulerHandlePointerDown = useCallback((event: ReactPointerEvent<SVGCircleElement>, id: string) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (dragHeldByAnotherPointer(cornerRulerDragRef.current, event.pointerId)) return;
    const current = cornerRulerModelRef.current.find((ruler) => ruler.id === id);
    cornerRulerDragRef.current = { id, pointerId: event.pointerId, heldBy: event.currentTarget, moved: false, startCorner: current ? { ...current.corner } : undefined };
    capturePointer(event.currentTarget, event.pointerId);
  }, []);

  const handleCornerRulerHandlePointerMove = useCallback((event: ReactPointerEvent<SVGCircleElement>, id: string) => {
    const drag = cornerRulerDragRef.current;
    if (!drag || drag.id !== id || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const current = cornerRulerModelRef.current.find((ruler) => ruler.id === id);
    if (!current) return;
    const point = resolveCornerRulerPoint(event.clientX, event.clientY, current.workplane);
    if (!point) return;
    drag.moved = true;
    storeCornerRulerModel(cornerRulerModelRef.current.map((ruler) => ruler.id === id ? { ...ruler, corner: point } : ruler));
  }, [resolveCornerRulerPoint, storeCornerRulerModel]);

  const handleCornerRulerHandlePointerUp = useCallback((event: ReactPointerEvent<SVGCircleElement>, id: string) => {
    const drag = cornerRulerDragRef.current;
    if (!drag || drag.id !== id || drag.pointerId !== event.pointerId) return;
    cornerRulerDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (event.type === "pointercancel" && drag.moved && drag.startCorner) {
      const startCorner = drag.startCorner;
      storeCornerRulerModel(cornerRulerModelRef.current.map((ruler) => ruler.id === id ? { ...ruler, corner: startCorner } : ruler));
    }
    if (event.type === "pointercancel" || event.type === "lostpointercapture" || drag.moved) return;
    storeCornerRulerModel(cornerRulerModelRef.current.map((ruler) => ruler.id === id ? { ...ruler, frame: rotateCornerRulerFrame(ruler.frame) } : ruler));
  }, [storeCornerRulerModel]);

  /** Dragging an arm's end makes the arm as long as the pointer is far from the corner along it, in whole millimetres (Discussion #1469). */
  const handleCornerRulerArmPointerDown = useCallback((event: ReactPointerEvent<SVGCircleElement>, id: string, arm: CornerRulerAxis) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (dragHeldByAnotherPointer(cornerRulerArmDragRef.current, event.pointerId)) return;
    const current = cornerRulerModelRef.current.find((ruler) => ruler.id === id);
    const key = arm === "elevation" ? "armLengthElevation" : arm === "x" ? "armLengthX" : "armLengthZ";
    cornerRulerArmDragRef.current = { id, arm, pointerId: event.pointerId, heldBy: event.currentTarget, startLength: current?.[key] };
    capturePointer(event.currentTarget, event.pointerId);
  }, []);

  const handleCornerRulerArmPointerMove = useCallback((event: ReactPointerEvent<SVGCircleElement>, id: string, arm: CornerRulerAxis) => {
    const drag = cornerRulerArmDragRef.current;
    if (!drag || drag.id !== id || drag.arm !== arm || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const current = cornerRulerModelRef.current.find((ruler) => ruler.id === id);
    if (!current) return;
    if (arm === "elevation") {
      // The third arm stands out of the workplane: its length comes from the pointer's ray, not from a point in the
      // plane (Discussion #1649).
      const state = threeRef.current;
      if (!state) return;
      const rect = state.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      state.camera.updateMatrixWorld();
      const ndc = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      setPickRayFromCamera(ray, ndc, state.camera);
      const length = cornerRulerElevationArmLength(current, { origin: ray.ray.origin, direction: ray.ray.direction });
      if (length === null || current.armLengthElevation === length) return;
      storeCornerRulerModel(cornerRulerModelRef.current.map((ruler) => ruler.id === id ? { ...ruler, armLengthElevation: length } : ruler));
      return;
    }
    const point = resolveCornerRulerPoint(event.clientX, event.clientY, current.workplane);
    if (!point) return;
    const length = cornerRulerArmLength(current, arm, point);
    const key = arm === "x" ? "armLengthX" : "armLengthZ";
    if (current[key] === length) return;
    storeCornerRulerModel(cornerRulerModelRef.current.map((ruler) => ruler.id === id ? { ...ruler, [key]: length } : ruler));
  }, [resolveCornerRulerPoint, storeCornerRulerModel]);

  /** One of the three arms shown or hidden; the last one shown stays (Discussion #1649). */
  const toggleCornerRulerArm = useCallback((id: string, arm: CornerRulerAxis) => {
    storeCornerRulerModel(
      cornerRulerModelRef.current.map((ruler) => {
        if (ruler.id !== id) return ruler;
        const { arms: _was, ...rest } = ruler;
        const arms = toggledCornerRulerArms(ruler.arms, arm);
        return arms ? { ...rest, arms } : rest;
      })
    );
  }, [storeCornerRulerModel]);

  const handleCornerRulerArmPointerUp = useCallback((event: ReactPointerEvent<SVGCircleElement>, id: string, arm: CornerRulerAxis) => {
    const drag = cornerRulerArmDragRef.current;
    if (!drag || drag.id !== id || drag.arm !== arm || drag.pointerId !== event.pointerId) return;
    cornerRulerArmDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (event.type === "pointercancel") {
      const key = arm === "elevation" ? "armLengthElevation" : arm === "x" ? "armLengthX" : "armLengthZ";
      storeCornerRulerModel(cornerRulerModelRef.current.map((ruler) => ruler.id === id ? { ...ruler, [key]: drag.startLength } : ruler));
    }
  }, [storeCornerRulerModel]);

  /** Both arms as long as the build plate: the arm that runs along its width gets the width, the other its depth (Discussion #1469). */
  const cornerRulerArmsToPlate = useCallback((id: string) => {
    const { width, depth } = workspaceRef.current;
    storeCornerRulerModel(cornerRulerModelRef.current.map((ruler) => ruler.id === id ? { ...ruler, ...cornerRulerPlateArms(ruler.frame, width, depth) } : ruler));
  }, [storeCornerRulerModel]);

  const toggleNoteCard = useCallback((noteId: string) => {
    if (noteClickSuppressedRef.current === noteId) {
      noteClickSuppressedRef.current = null;
      return;
    }
    const note = notesRef.current.find((candidate) => candidate.id === noteId);
    if (!note) return;
    onNoteUpdate?.(noteId, { collapsed: !note.collapsed });
  }, [onNoteUpdate]);

  const pickModifierEdge = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    if (!state) return null;
    const options = modifierEdgePickOptionsRef.current;
    return pickModifierEdgeFromScreen(state, modifierEdgesRef.current, clientX, clientY, options.onlyVisible ? new Set(options.alwaysIds) : null);
  }, []);

  const updateModifierEdgeHover = useCallback((clientX: number, clientY: number) => {
    const edgeId = pickModifierEdge(clientX, clientY);
    setHoverModifierEdgeId((current) => (current === edgeId ? current : edgeId));
  }, [pickModifierEdge]);

  const clearModifierEdgeHover = useCallback(() => {
    setHoverModifierEdgeId((current) => (current === null ? current : null));
  }, []);

  const pickTransformHandle = useCallback((clientX: number, clientY: number) => {
    const state = threeRef.current;
    if (!state || selectedIdsRef.current.length !== 1) {
      return null;
    }

    aimPickRay(state, clientX, clientY, RENDER_LAYER_HELPERS);

    const intersections = state.raycaster.intersectObjects(state.helperLayer.children, true);
    const hit = intersections.find((entry) => typeof entry.object.userData.transformHandle === "string");
    if (!hit) {
      return null;
    }

    return {
      id: hit.object.userData.shapeId as string,
      kind: hit.object.userData.transformHandle as TransformHandleKind,
      handleKey: (hit.object.userData.transformHandleKey as string | undefined) ?? (hit.object.userData.transformHandle as string),
      planeY: typeof hit.object.userData.transformPlaneY === "number" ? (hit.object.userData.transformPlaneY as number) : 0,
    };
  }, []);

  const cancelLongPress = useCallback(() => {
    const press = longPressRef.current;
    if (!press) return;
    window.clearTimeout(press.timer);
    press.stop();
    longPressRef.current = null;
  }, []);

  const beginLongPress = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    cancelLongPress();
    if (!onShapeContextMenu || event.pointerType !== "touch") return;
    const { pointerId, clientX: x, clientY: y } = event;
    const onMove = (move: PointerEvent) => {
      if (move.pointerId === pointerId && Math.hypot(move.clientX - x, move.clientY - y) >= LONG_PRESS_SLOP_PX) cancelLongPress();
    };
    const onEnd = (end: PointerEvent) => {
      if (end.pointerId === pointerId) cancelLongPress();
    };
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onEnd, true);
    window.addEventListener("pointercancel", onEnd, true);
    const stop = () => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onEnd, true);
      window.removeEventListener("pointercancel", onEnd, true);
    };
    const timer = window.setTimeout(() => {
      if (longPressRef.current?.pointerId !== pointerId) return;
      cancelLongPress();
      // A second finger belongs to the camera.
      if (touchPointersRef.current.size !== 1) return;
      longPressFiredRef.current = pointerId;
      const heldCamera = Boolean(dragRef.current || marqueeRef.current);
      // The press also began moving the body it landed on. The finger lifts on the menu, so that move never
      // ends here: drop it now, or the next tap ends it and puts the body back where it was (#619).
      cancelGestureForCameraRef.current();
      // The move had switched the camera off, for a mouse beside the finger too. On again when the finger lifts: before
      // that the finger would turn the view under the menu.
      if (heldCamera) {
        longPressLiftCleanupRef.current?.();
        longPressLiftCleanupRef.current = whenPointerLifts(pointerId, () => {
          longPressLiftCleanupRef.current = null;
          const state = threeRef.current;
          if (state && !dragRef.current && !transformRef.current && !marqueeRef.current) state.controls.enabled = true;
        });
      }
      const shapeId = pickShape(x, y, "touch");
      if (shapeId && !selectedIdsRef.current.includes(shapeId)) onSelectShape(shapeId);
      onShapeContextMenu({ shapeId, clientX: x, clientY: y, stackIds: shapeStackAt(x, y), inSelection: !shapeId && insideSelectionFrame(x, y), ...menuPointsAt(x, y, shapeId) });
    }, LONG_PRESS_MS);
    longPressRef.current = { pointerId, timer, stop };
  }, [cancelLongPress, menuPointsAt, insideSelectionFrame, onSelectShape, onShapeContextMenu, pickShape, shapeStackAt]);

  useEffect(() => () => {
    cancelLongPress();
    longPressLiftCleanupRef.current?.();
    longPressLiftCleanupRef.current = null;
  }, [cancelLongPress]);

  // A finger that lifts on an element that has gone from the page (a handle or a number that
  // vanished when the selection changed) never reports its end to the viewport. Without this the
  // list of fingers keeps it, every later touch counts as a second finger, and the camera takes
  // them all (#524). When the app leaves the foreground nothing is down any more.
  useEffect(() => {
    const clearTouches = () => {
      cancelLongPress();
      touchPointersRef.current.clear();
      cameraTouchRef.current = false;
      if (turntableRef.current) turntableRef.current.held = false;
      touchEmptyTapRef.current = null;
      slicerEmptyPressRef.current = null;
      rightPressRef.current = null;
      bentTubePressRef.current = null;
      tapePointDragRef.current = null;
      pivotDragCleanupRef.current?.();
      cancelActiveDragRef.current();
      if (rulerDuplicateDragRef.current) {
        rulerDuplicateDragRef.current = null;
        setRulerDuplicatePreview(null);
      }
      noteDragRef.current = null;
      cornerRulerDragRef.current = null;
      cornerRulerArmDragRef.current = null;
      if (sectionFineDraggingRef.current) {
        sectionFineCleanupRef.current?.();
        sectionFineCleanupRef.current = null;
        sectionFineDraggingRef.current = false;
        setSectionFineAnchor(sectionSettingsRef.current.offset);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState !== "visible") clearTouches();
    };
    window.addEventListener("blur", clearTouches);
    window.addEventListener("pagehide", clearTouches);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", clearTouches);
      window.removeEventListener("pagehide", clearTouches);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      // A mouse or a pen never shows the button of a touch screen - Shift is there for them.
      // Locked Select multiple keeps it until its own button ends it.
      if (event.pointerType !== "touch" && !touchMultiSelectActiveRef.current) updateTouchMultiSelectVisible(false);
      // Wer auf die Arbeitsflaeche klickt, ist mit dem Schreiben fertig. Von
      // allein passiert das hier nicht: Mehrere Werkzeuge fangen den
      // Zeigerdruck ab, und damit nimmt der Browser auch den Fokuswechsel
      // zurueck - der Schreibzeiger blinkte in der Notiz weiter, und
      // Inspektor-Felder verloren ihren Entwurf, wenn ein anderer Koerper
      // vor dem Blur ausgewaehlt wurde (#823, Audit gp7-02).
      blurActiveTextField();
      const state = threeRef.current;
      if (!state) {
        return;
      }
      emptyPressRef.current = null;
      bentTubePressRef.current = null;
      // A body or a selection box dragged by another pointer that is still down (the mouse or the pen, while a palm
      // touches the view) is not ended or taken over by this one. A second finger on a drag a finger makes still hands
      // the view to the camera (Antigravity, round 30).
      const heldPointer = (id: number) => pointersHeldRef.current.has(id);
      // A brush line, a lasso or the mold's direction being drawn by a held pen or mouse counts the same: a palm on the
      // view took the press over and began a new line, and the pen's was lost (Antigravity, round 31).
      const foreignDragHeld = [dragRef.current, marqueeRef.current, paintBrushRef.current, paintLassoRef.current, moldDragRef.current].some((drag) => drag
        && !pointerOwnsDrag(drag, event.pointerId, heldPointer)
        && !(event.pointerType === "touch" && touchPointersRef.current.has(drag.pointerId)));
      // Ein Finger ist fuer den Browser die linke Taste. Ab dem zweiten gehoert
      // die Flaeche der Kamera - und solange das so ist, wird nichts
      // ausgewaehlt, auch nicht vom nachgereichten Zeigerdruck, der hier
      // wieder ankommt.
      if (event.pointerType === "touch") {
        // The first finger of a touch sequence is the primary pointer: no other finger is down
        // then, so whatever the list still holds is a finger whose end never arrived.
        if (event.isPrimary) {
          touchPointersRef.current.clear();
          cameraTouchRef.current = false;
        }
        touchPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touchPointersRef.current.size >= 2) {
          touchEmptyTapRef.current = null;
          cancelLongPress();
          // Two fingers belong to the camera, not to a selection.
          if (!touchMultiSelectActiveRef.current) updateTouchMultiSelectVisible(false);
        }
        if (cameraTouchRef.current) {
          if (!touchMultiSelectActiveRef.current) updateTouchMultiSelectVisible(false);
          return;
        }
        const wantsCamera = touchPointersRef.current.size >= 2 || touchRotateRef.current;
        // Wer gerade an einem Anfasser zieht, meint auch das - dann bleibt
        // alles, wie es ist.
        if (wantsCamera && !transformRef.current && !splitDragRef.current && !foreignDragHeld) {
          // A brush line or lasso a finger began is no line once a second finger turns the view: lifting the first finger
          // painted what it had drawn so far (Antigravity, round 31). The mold's direction stays where it was dragged.
          dropPaintStroke("brush");
          dropPaintStroke("lasso");
          // A magnetic lasso's clicks are places in the view as it was; turning it would leave them on other parts of the
          // model, and the lasso held the camera still (controls off) besides (Antigravity round 32).
          if (paintMagnetRef.current) endPaintMagnet(false);
          moldDragRef.current = null;
          cancelGestureForCamera();
          cameraTouchRef.current = true;
          if (!touchMultiSelectActiveRef.current) updateTouchMultiSelectVisible(false);
          handOverTouchToCamera();
          return;
        }
      }
      // While a handle or the split plane is dragged, another finger or the pen on the view does nothing: it neither
      // turns the view nor clears the selection under the drag (Antigravity, round 28).
      if (!pointerOwnsDrag(transformRef.current, event.pointerId, heldPointer) || !pointerOwnsDrag(splitDragRef.current, event.pointerId, heldPointer) || foreignDragHeld) return;
      // The right button turns the view; only a press that stayed within a few
      // pixels and was not ended by the hanging-drag guard opens the menu
      // (finishDrag, #2507). A pen's barrel button reports as button 2 of a
      // "pen" pointer and counts the same (#213).
      const startedRightPress = startRightPress(event);
      if (startedRightPress) {
        rightPressRef.current = startedRightPress;
      }
      if (event.button !== 0 || event.ctrlKey || event.metaKey) {
        return;
      }
      /*
       * In a tool that picks with the left button (Split, the edge tools, a face to pick ...), a press where the tool
       * finds nothing to take turns the view in the slicer scheme, as on empty space outside a tool (Facebook, Shawn
       * Lamble). A click that does not turn the view does what the tool always did there (onClick).
       */
      const turnInTool = (onClick: () => void = () => undefined) => {
        if (!slicerLeftTurn(workspaceRef.current.mouseScheme, event) || !state.turnWithLeftButton) return false;
        event.preventDefault();
        slicerEmptyPressRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, onClick };
        state.turnWithLeftButton(event.nativeEvent);
        return true;
      };
      if (moldPreviewRef.current?.handle && onMoldDirectionDragRef.current && pickMoldHandle(state, event.clientX, event.clientY)) {
        event.preventDefault();
        capturePointer(event.currentTarget, event.pointerId);
        const moldUp = moldPreviewRef.current.up;
        dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
        moldDragRef.current = { pointerId: event.pointerId, startDirection: [moldUp[0], moldUp[1], moldUp[2]] };
        state.controls.enabled = false;
        onInteractionActiveChange?.(true);
        return;
      }
      // The mold tool's openings set by the user (Discussion #1806): a press on the master sets one there, a press on an
      // opening's post takes it away; beside both the press does what it always does.
      const moldOpenings = moldPreviewRef.current?.openingPick;
      // Not while splitting or treating edges: their clicks on the same body went to the mold first (Antigravity round 32);
      // nor while a face or a pivot is picked - Lay flat, Align frame to face (Antigravity round 33).
      if (moldOpenings && onMoldOpeningPickRef.current && !splitActiveRef.current && !modifierActiveRef.current && !cadFacePickRef.current && !layFlatPickModeRef.current && !pivotPickModeRef.current) {
        const pick = pickMoldOpening(state, event.clientX, event.clientY, moldOpenings.ids, shapesRef.current.map((shape) => shape.id));
        if (pick) {
          event.preventDefault();
          onMoldOpeningPickRef.current(pick);
          return;
        }
      }
      if (splitActiveRef.current) {
        // Connector spots set by hand (Discussion #2695): a click on a plane sets one or takes one away; beside the
        // planes the press turns the view as anywhere else.
        if (splitSpotPickRef.current) {
          const plane = splitPlaneRef.current;
          const spot = plane ? splitPlanePointUnder(state, event.clientX, event.clientY, [plane, ...(plane.others ?? [])]) : null;
          if (!spot) {
            turnInTool();
            return;
          }
          event.preventDefault();
          onSplitSpotPickRef.current?.(spot);
          return;
        }
        if (splitSurfacePickRef.current) {
          const surface = pickPlacementSurface(event.clientX, event.clientY, false);
          if (!surface) {
            turnInTool();
            return;
          }
          event.preventDefault();
          onSplitSurfacePickRef.current?.(
            [surface.point.x, surface.point.y, surface.point.z],
            [surface.normal.x, surface.normal.y, surface.normal.z],
          );
          return;
        }
        const plane = splitPlaneRef.current;
        if (!plane || !pickSplitPlaneHandle(state, event.clientX, event.clientY)) {
          turnInTool();
          return;
        }
        const axisOrigin = new THREE.Vector3(...plane.origin);
        const axisNormal = new THREE.Vector3(...plane.normal).normalize();
        const startParameter = splitAxisParameter(state, event.clientX, event.clientY, axisOrigin, axisNormal);
        if (startParameter === null) {
          // Looking along the plane's normal the arrow cannot be dragged; the click turns the view as anywhere else.
          turnInTool();
          return;
        }
        event.preventDefault();
        capturePointer(event.currentTarget, event.pointerId);
        dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
        splitDragRef.current = { pointerId: event.pointerId, axisOrigin, axisNormal, startParameter, startPosition: plane.position };
        setSplitHandleState("drag");
        state.controls.enabled = false;
        onInteractionActiveChange?.(true);
        return;
      }
      clearMoveDimensions();
      const rect = state.renderer.domElement.getBoundingClientRect();

      if (modifierActive) {
        event.preventDefault();
        if (cadFacePickRef.current) {
          const faceId = pickCadFace(state, cadFacePickRef.current, event.clientX, event.clientY);
          if (faceId !== null) onCadFacePick?.(faceId, event.shiftKey, event.ctrlKey || event.metaKey);
          else turnInTool();
          return;
        }
        const edgeId = pickModifierEdge(event.clientX, event.clientY);
        if (edgeId !== null) onModifierEdgeToggle?.(edgeId, event.shiftKey);
        else turnInTool();
        return;
      }

      if (sectionMeasureModeRef.current && sectionSettingsRef.current.enabled) {
        event.preventDefault();
        // A double click on the second point would start the next measurement at once and take the number away
        // (#2123): a press right after the last one, where it was, counts as that one.
        const last = sectionMeasureLastPressRef.current;
        const now = performance.now();
        sectionMeasureLastPressRef.current = { x: event.clientX, y: event.clientY, at: now };
        if (last && now - last.at < SECTION_MEASURE_DOUBLE_PRESS_MS && Math.hypot(event.clientX - last.x, event.clientY - last.y) <= pointerReach(SECTION_MEASURE_DOUBLE_PRESS_PX)) return;
        const snap = pickSectionMeasurePoint(event.clientX, event.clientY);
        if (snap) placeSectionMeasurePoint(snap.point);
        else turnInTool();
        return;
      }

      if (protractorOpenRef.current) {
        event.preventDefault();
        if (!placeProtractorAt(event.clientX, event.clientY)) turnInTool();
        return;
      }

      if (tapeDeleteModeRef.current) {
        event.preventDefault();
        return;
      }

      if (tapeBarModeRef.current) {
        event.preventDefault();
        return;
      }

      if (tapeMoveModeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (tapeModeRef.current) {
        event.preventDefault();
        // Alt turns whole edges the other way round for this click; Shift locks to the perpendicular or axis (#589).
        const candidate = resolveTapeCandidate(
          event.clientX,
          event.clientY,
          undefined,
          tapeWholeEdgesRef.current !== event.altKey,
          event.shiftKey,
        );
        if (candidate) {
          selectTapeCandidate(candidate, { clientX: event.clientX, clientY: event.clientY });
        } else {
          turnInTool();
        }
        return;
      }

      if (imageCalibrationIdRef.current) {
        event.preventDefault();
        const point = pickImagePoint(state, imageCalibrationIdRef.current, event.clientX, event.clientY);
        if (point) onImageCalibrationPointRef.current?.(point);
        return;
      }

      if (pivotPickModeRef.current) {
        event.preventDefault();
        // A reference point near the pointer comes before the face behind it.
        const reference = pivotReferenceAt(event.clientX, event.clientY);
        if (reference) {
          onPivotPick?.({ x: reference.x, y: reference.y, z: reference.z });
          return;
        }
        const pick = pickRotationPivot(state, event.clientX, event.clientY);
        if (!pick && turnInTool(() => onPivotPick?.(null, undefined))) return;
        onPivotPick?.(pick?.point ?? null, pick?.face);
        return;
      }

      if (layFlatPickModeRef.current) {
        event.preventDefault();
        const pick = pickLayFlatFace(state, event.clientX, event.clientY);
        if (!pick && turnInTool(() => onLayFlatPick?.(null))) return;
        onLayFlatPick?.(pick);
        return;
      }

      if (mateFacePickRef.current) {
        event.preventDefault();
        const pick = pickMateFace(state, event.clientX, event.clientY);
        if (!pick && turnInTool(() => onMateFacePick?.(null))) return;
        if (pick) {
          // Keep the face as the hover lights it, to mark it once it is picked.
          const facePick = mateFacePickRef.current;
          syncLayFlatHover(state, facePick.shapeIds, resolvedThemeRef.current, event.clientX, event.clientY, facePick.round, facePick.joined ?? null);
          const vertices = litFaceVertices(state);
          if (vertices) mateFaceVerticesRef.current.set(mateFacePickKey(pick), vertices);
        }
        onMateFacePick?.(pick);
        return;
      }

      if (matePointPickRef.current?.picking) {
        event.preventDefault();
        const point = resolveMatePoint(event.clientX, event.clientY);
        if (!point && turnInTool(() => onMatePointPickRef.current?.(null))) return;
        onMatePointPickRef.current?.(point);
        return;
      }

      if (surfaceRegionDrawingRef.current) {
        // Pressed on a body, the region is drawn round the place with the button held; beside it, the view turns.
        const start = pickLayFlatFace(state, event.clientX, event.clientY);
        if (!start) {
          turnInTool();
          return;
        }
        event.preventDefault();
        capturePointer(event.currentTarget, event.pointerId);
        dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
        paintLassoRef.current = { pointerId: event.pointerId, points: [[event.clientX - rect.left, event.clientY - rect.top]], region: start };
        setPaintLassoPoints(null);
        state.controls.enabled = false;
        onInteractionActiveChange?.(true);
        return;
      }

      if (paintPickRef.current) {
        event.preventDefault();
        // The brush that smooths is drawn the way the brush is: its line says where the borders are smoothed.
        const paint = paintPickRef.current.mode === "smooth" ? { ...paintPickRef.current, mode: "brush" as const } : paintPickRef.current;
        if (paint.mode === "brush" || paint.mode === "circle") {
          // Pressed on the body, the line is drawn while the button is held; beside it, the view turns as ever. A circle
          // clicked lays one round patch; dragged, it paints a line as wide as itself, as the brush does.
          const pick = pickPaintFace(state, paint.shapeIds, event.clientX, event.clientY);
          if (!pick) {
            const missed = () => {
              if (paint.mode === "circle") onPaintPickRef.current?.(null);
            };
            if (!turnInTool(missed)) missed();
            return;
          }
          capturePointer(event.currentTarget, event.pointerId);
          const pressure = event.pointerType === "pen" ? event.pressure : null;
          dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
          paintBrushRef.current = {
            mode: paintPickRef.current.mode,
            pointerId: event.pointerId,
            samples: [{ point: pick.point, normal: pick.normal, pressure, shapeId: pick.shapeId }],
            marks: [{ x: event.clientX - rect.left, y: event.clientY - rect.top, width: brushWidthInView(state, pick.point, paint, pressure) }],
            ...(paint.mode === "circle" ? { press: pick } : {}),
          };
          setPaintBrushMarks(paintBrushRef.current.marks.slice());
          state.controls.enabled = false;
          onInteractionActiveChange?.(true);
          return;
        }
        if (paint.mode === "magnet") {
          // Each click lays the line on to it along the edges; a double click, or one on the first point, closes it.
          const spot = { x: event.clientX - rect.left, y: event.clientY - rect.top };
          const press = { x: event.clientX, y: event.clientY, at: performance.now() };
          const secondPress = isSecondPress(paintMagnetPressRef.current, press, pointerReach(6));
          paintMagnetPressRef.current = press;
          let draft = paintMagnetRef.current;
          if (draft && paintMagnetStale()) {
            // The view moved since the first click: the clicks so far go, this one starts a new lasso.
            endPaintMagnet(false);
            draft = null;
          }
          if (draft && draft.anchors.length >= 3) {
            const first = draft.anchors[0];
            if (secondPress || Math.hypot(first.x - spot.x, first.y - spot.y) <= 8) {
              endPaintMagnet(true);
              return;
            }
          }
          if (secondPress) return;
          if (!draft) {
            const picture = paintMagnetPicture(state, paint.shapeIds);
            if (!picture) return;
            draft = { picture, anchors: [], segments: [] };
            state.camera.updateMatrixWorld();
            paintMagnetViewRef.current = {
              camera: state.camera,
              world: state.camera.matrixWorld.clone(),
              projection: state.camera.projectionMatrix.clone(),
              width: rect.width,
              height: rect.height,
              shapes: new Set(shapesRef.current.filter((shape) => paint.shapeIds.includes(shape.id))),
            };
            state.controls.enabled = false;
          }
          draft = addMagnetAnchor(draft, spot);
          paintMagnetRef.current = draft;
          showPaintMagnet(draft, spot);
          return;
        }
        if (paint.mode === "lasso") {
          // The shape is drawn while the button is held; the view stays where it is meanwhile.
          capturePointer(event.currentTarget, event.pointerId);
          dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
          paintLassoRef.current = { pointerId: event.pointerId, points: [[event.clientX - rect.left, event.clientY - rect.top]] };
          setPaintLassoPoints(null);
          state.controls.enabled = false;
          onInteractionActiveChange?.(true);
          return;
        }
        if (paint.mode === "pick") {
          const color = pickShownColor(state, event.clientX, event.clientY);
          if (!color && turnInTool(() => onPaintColorPickRef.current?.(null))) return;
          onPaintColorPickRef.current?.(color);
          return;
        }
        const pick = pickPaintFace(state, paint.shapeIds, event.clientX, event.clientY);
        if (!pick && turnInTool(() => onPaintPickRef.current?.(null))) return;
        if (pick && paint.mode === "fill") {
          // Held and dragged, the fill goes on over every area the pointer comes to (Discussion #3232); let go where it was
          // pressed, it is the click it always was.
          capturePointer(event.currentTarget, event.pointerId);
          const fill = startPaintFillDrag({ x: event.clientX, y: event.clientY });
          lightPaintFillArea(state, fill, { shapeIds: paint.shapeIds, color: paint.color ?? null, angle: paint.angle ?? PAINT_DEFAULT_ANGLE, shapes: shapesRef.current }, pick);
          dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
          paintBrushRef.current = {
            mode: "fill",
            pointerId: event.pointerId,
            samples: [{ point: pick.point, normal: pick.normal, shapeId: pick.shapeId }],
            marks: [],
            press: pick,
            fill,
          };
          placePaintCursor({ x: event.clientX, y: event.clientY, pressure: null });
          state.controls.enabled = false;
          onInteractionActiveChange?.(true);
          return;
        }
        onPaintPickRef.current?.(pick);
        return;
      }

      if (cadFacePickRef.current) {
        event.preventDefault();
        const faceId = pickCadFace(state, cadFacePickRef.current, event.clientX, event.clientY);
        if (faceId !== null) onCadFacePick?.(faceId, event.shiftKey, event.ctrlKey || event.metaKey);
        else turnInTool();
        return;
      }

      if (noteModeRef.current) {
        event.preventDefault();
        const anchor = resolveNoteAnchor(event.clientX, event.clientY);
        const placed = anchor ? onNoteAdd?.(anchor) : null;
        if (placed) {
          // The new note takes the cursor, as in the sketch: one can type at once.
          setEditingNoteId(placed);
          keepFocusFromPress();
        }
        onNoteModeChange?.(false);
        return;
      }

      if (cornerRulerModeRef.current) {
        event.preventDefault();
        // Auf der Flaeche, auf der gerade die Arbeitsebene liegt - ist sie ausgeblendet, auf der Platte.
        const workplane = drawnWorkplane();
        const point = resolveCornerRulerPoint(event.clientX, event.clientY, workplane);
        if (point) placeCornerRuler(point, workplane);
        cornerRulerModeRef.current = false;
        setCornerRulerMode(false);
        return;
      }

      if (workplaneModeRef.current) {
        event.preventDefault();
        syncWorkplaneHoverPreview(state, null, workspaceRef.current, resolvedThemeRef.current);
        // Shift turns a workplane over; a face's sketch always lies on its outside.
        const surface = pickPlacementSurface(event.clientX, event.clientY, event.shiftKey && !faceSketchPickRef.current);
        if (faceSketchPickRef.current) {
          // "Sketch from face" (#2127): the face clicked gets a sketch of its outline; beside every part nothing happens.
          if (!surface) {
            onNotice?.(t("status.faceSketchMissed"));
            return;
          }
          onWorkplaneModeChange(false);
          onSketchFromFaceRef.current?.(surface.workplane, surface.shapeId, [surface.point.x, surface.point.y, surface.point.z]);
          return;
        }
        if (surface) {
          onSetPlacementWorkplane(surface.workplane, "shape");
        } else {
          // On the plate, with Alt the workplane lies where it was clicked (on the snap grid): a sketch
          // finished on it, a revolved one too, lands there instead of in the middle (#178).
          // A click near the middle, or beside the plate, puts it back on the plate's own origin.
          const raw = toRawPlanePoint(event.clientX, event.clientY, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
          const plate = workspaceRef.current;
          const onPlate = Boolean(raw && isPointOnAnyPlate(plate, raw.x, raw.z));
          // Only with Alt (Option): a plain click on the plate is the normal workplane, whole plate, as in Tinkercad (#2631).
          const point = onPlate && event.altKey ? toPlanePoint(event.clientX, event.clientY) : null;
          onSetPlacementWorkplane(
            point ? { ...horizontalPlacementWorkplane(), origin: { x: point.x, y: 0, z: point.z } } : horizontalPlacementWorkplane(),
            "base",
          );
        }
        onWorkplaneModeChange(false);
        return;
      }

      if (carryIdsRef.current?.length) {
        event.preventDefault();
        cruiseSinkRef.current = event.shiftKey;
        const target = cruiseTarget(event.clientX, event.clientY, new Set(carryIdsRef.current));
        if (target) onCarryDropRef.current?.(target);
        return;
      }

      if (cruiseAssetRef.current) {
        event.preventDefault();
        cruiseFreeRef.current = event.altKey;
        cruiseSinkRef.current = event.shiftKey;
        const target = cruiseTarget(event.clientX, event.clientY);
        if (target) onAddShape(cruiseAssetRef.current, target.point, target.workplane, target.sunk);
        return;
      }

      const handle = pickTransformHandle(event.clientX, event.clientY);
      if (handle) {
        const shape = shapesRef.current.find((entry) => entry.id === handle.id);
        const activeWorkplane = placementWorkplaneRef.current;
        const frame = selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, activeWorkplane);
        const scaleDrag = handle.kind === "scale" && frame
          ? resizeDragPlaneForFrame(threeRef.current, frame, workplaneFootprintY(frame, activeWorkplane))
          : undefined;
        const scalePlane = scaleDrag?.plane;
        const scaleFootPlane = scaleDrag?.foot;
        const scaleStartPoint = scalePlane ? resizePlanePoint(event.clientX, event.clientY, scalePlane, scaleFootPlane) ?? undefined : undefined;
        const point = scalePlane ? scaleStartPoint : toPlanePoint(event.clientX, event.clientY);
        const selectionHeld = selectedIdsRef.current.some((id) => shapesRef.current.find((entry) => entry.id === id)?.locked);
        if (!shape || !frame || shape.locked || selectionHeld || (!point && handle.kind !== "height" && handle.kind !== "lift" && handle.kind !== "rotate")) {
          return;
        }
        if ((handle.kind === "scale" || handle.kind === "height") && selectedIdsRef.current.some((id) => holdsShapeLock(shapesRef.current.find((entry) => entry.id === id)))) {
          return;
        }
        const handlesLowerSide = handle.handleKey === "bottom-height" || handle.handleKey === "lower-shape";
        const moveWorkplane = handle.kind === "lift"
          ? handleMoveWorkplane(workspaceRef.current, activeWorkplane, selectedIdsRef.current, shapesRef.current)
          : undefined;
        const lift = liftGeometryForFrame(frame, moveWorkplane ?? activeWorkplane);
        const liftOffset = handle.kind === "lift" ? liftHandleOffset(lift.height) * (handlesLowerSide ? -1 : 1) : 0;
        const overlay = transformOverlayRef.current;
        const rotationAxis = rotationAxisForHandle(handle.handleKey);
        const resizeHandleKey = handle.handleKey;
        const scaleSigns = handle.kind === "scale" ? resizeSignsForHandle(resizeHandleKey) : undefined;
        const scaleAnchorPoint = handle.kind === "scale" && scaleSigns ? resizeAnchorPointForFrame(frame, scaleSigns) : undefined;
        const wheel = handle.kind === "rotate" ? (overlay?.rotationWheels[rotationAxis] ?? overlay?.rotationWheel ?? undefined) : undefined;
        const rotationPlane = handle.kind === "rotate" ? overlay?.rotationPlanes[rotationAxis] : undefined;
        const rotationPlaneCenterData = handle.kind === "rotate" ? overlay?.rotationPlaneCenters[rotationAxis] : undefined;
        const rotationPlaneCenter = rotationPlaneCenterData
          ? new THREE.Vector3(rotationPlaneCenterData.x, rotationPlaneCenterData.y, rotationPlaneCenterData.z)
          : frame.center.clone();
        const localClientX = event.clientX - rect.left;
        const localClientY = event.clientY - rect.top;
        const turnFrame = (workspaceRef.current.rotationArrowsOnPlate ? selectionFrameForShapes(shapesRef.current, selectedIdsRef.current, activeWorkplane, true) : null) ?? frame;
        const axisVector = rotationAxisVectorForFrame(handle.handleKey, turnFrame);
        const pivot = pivotVector(rotationPivotRef.current)
          ?? (handle.kind === "rotate" ? turnCentreForFrame(frame, shapesRef.current, activeWorkplane) : frame.center.clone());
        const rotationCenter = handle.kind === "rotate" ? wheel ?? projectToScreen(pivot, state) : undefined;
        const rotationStartPoint = handle.kind === "rotate" ? rayPointOnRotationPlane(state, event.clientX, event.clientY, rotationPlaneCenter, axisVector) : null;
        const rotationStartVector = rotationStartPoint ? rotationStartPoint.sub(rotationPlaneCenter) : undefined;
        const liftAxis = handle.kind === "lift" ? lift.axis : handle.kind === "height" ? frame.yAxis.clone().normalize() : undefined;
        const liftHandlePoint = liftAxis
          ? (handle.kind === "lift"
              ? lift.pointAt(handlesLowerSide ? lift.low : lift.high).addScaledVector(liftAxis, liftOffset)
              : framePoint(frame, 0, handlesLowerSide ? frame.min.y : frame.max.y, 0).addScaledVector(liftAxis, liftOffset))
          : undefined;
        const liftPlane = liftAxis && liftHandlePoint
          ? axisDragPlaneForCamera(state, liftAxis, liftHandlePoint)
          : undefined;
        const liftStartPoint = liftPlane ? toRawPlanePoint(event.clientX, event.clientY, liftPlane) ?? undefined : undefined;
        const liftStartValue = handle.kind === "lift"
          ? (moveWorkplane ? 0 : lift.elevation)
          : undefined;
        if ((handle.kind === "lift" || handle.kind === "height") && !liftStartPoint) {
          return;
        }
        rememberResizeAnchor(handle.id, handle.kind, resizeHandleKey);
        event.preventDefault();
        capturePointer(event.currentTarget, event.pointerId);
        setEditingRotation(null);
        setEditingCorner(null);
        setPinnedMeasureKey(measureKeyForHandle(handle.kind, handle.handleKey, transformOverlayRef.current));
        if (handle.kind === "height") {
          setHoverMeasureKey(null);
        }
        setActiveRotationWheel(handle.kind === "rotate");
        setActiveTransformKind(handle.kind);
        setSegmentPaused(true);
        setSelectionHelpersVisible(state, handle.kind !== "rotate");
        if (handle.kind === "rotate") {
          setRotationWheelAxis(rotationAxis);
          setPinnedRotationWheelView(wheel && rotationPlane ? { axis: rotationAxis, wheel: { ...wheel }, plane: { ...rotationPlane } } : null);
        } else {
          setPinnedRotationWheelView(null);
        }
        dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
        transformRef.current = {
          id: handle.id,
          ids: frame.ids,
          kind: handle.kind,
          alongShape: Boolean(moveWorkplane),
          handleKey: resizeHandleKey,
          rotationAxis,
          pointerId: event.pointerId,
          startShape: { ...shape },
          items: frame.ids
            .map((id) => shapesRef.current.find((entry) => entry.id === id))
            .filter((entry): entry is WorkplaneShape => Boolean(entry))
            .map(transformDragItem),
          companions: companionItems(shapesRef.current, selectedIdsRef.current),
          selectionFrame: frame,
          startScreenAngle: rotationCenter ? screenAngle(localClientX, localClientY, rotationCenter) : 0,
          startClientX: event.clientX,
          startClientY: event.clientY,
          scalePlaneY: handle.kind === "scale" ? handle.planeY : 0,
          scalePlane,
          scaleFootPlane,
          scaleSigns,
          scaleAnchorPoint,
          scaleStartPoint,
          liftAxis,
          liftPlane,
          liftStartPoint,
          liftHandlePoint,
          liftStartValue,
          duplicate: handle.kind === "lift" && event.altKey ? beginLiftDuplicate(state, frame.ids) : undefined,
          rotationAxisVector: handle.kind === "rotate" ? axisVector : undefined,
          rotationPivot: handle.kind === "rotate" ? pivot : undefined,
          customPivot: handle.kind === "rotate" && Boolean(rotationPivotRef.current),
        rotationPlaneCenter: handle.kind === "rotate" ? rotationPlaneCenter : undefined,
        rotationPlaneView: handle.kind === "rotate" ? rotationPlane : undefined,
        rotationStartPointerAngle: handle.kind === "rotate"
          ? rotationPlanePointerAngle(rotationPlane, localClientX, localClientY, rotationCenter ?? { x: localClientX, y: localClientY })
          : undefined,
        rotationStartVector: handle.kind === "rotate" ? rotationStartVector : undefined,
          rotationScreenCenter: rotationCenter,
          rotationScreenSign: handle.kind === "rotate" ? rotationScreenSign(axisVector, state.camera) : 1,
          rotationStartQuaternion: handle.kind === "rotate" ? quaternionForShape(shape) : undefined,
          wheelCenter: wheel,
        };
        if (handle.kind === "rotate") {
          setRotationReadout({
            x: event.clientX - rect.left + 18,
            y: event.clientY - rect.top - 18,
            text: turnReadout(0),
            angle: 0,
            // The number and the needle count the turn from here, not the angle the body already has (Discussion #2961); the needle starts on the zero wherever the arrow was grabbed (#1672).
          pointerAngle: rotationNeedleAngle(0),
          });
        } else if (handle.kind === "lift") {
          setRotationReadout({
            x: event.clientX - rect.left + 22,
            y: event.clientY - rect.top - 34,
            text: formatMeasure(liftStartValue ?? 0, workspaceRef.current.accuracy),
          });
        } else {
          setRotationReadout(null);
        }
        state.needsRender = true;
        state.controls.enabled = false;
        onInteractionActiveChange?.(true);
        return;
      }

      let id = pickShape(event.clientX, event.clientY, event.pointerType);
      // A finger on a body shows the round Select multiple button; empty space takes it away,
      // unless Select multiple is locked.
      updateTouchMultiSelectVisible(
        touchMultiSelectActiveRef.current || showsTouchMultiSelect(event.pointerType, id),
      );
      // Select multiple does what Shift does, for a tablet without the key; a finger on empty space
      // still turns the view and a long press still opens the menu.
      const additive = event.shiftKey || multiSelectRef.current || touchMultiSelectActiveRef.current;
      if (event.pointerType === "touch" && !event.shiftKey) beginLongPress(event);
      if (!id && event.pointerType === "touch" && !event.shiftKey) {
        // A finger on empty space turns the view, as in Tinkercad, so a tablet needs no switch for it;
        // the selection box stays with the mouse and Shift. A tap that does not move still clears the
        // selection (finishDrag).
        touchEmptyTapRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        cancelGestureForCamera();
        cameraTouchRef.current = true;
        handOverTouchToCamera();
        return;
      }
      if (!id && slicerLeftTurn(workspaceRef.current.mouseScheme, event) && state.turnWithLeftButton) {
        // As in Bambu Studio and OrcaSlicer, a left drag on empty space turns the view (#1013); Shift draws the box.
        event.preventDefault();
        emptyPressRef.current = { x: event.clientX, y: event.clientY };
        slicerEmptyPressRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        state.turnWithLeftButton(event.nativeEvent);
        return;
      }
      // With Shift the press draws the selection box as everywhere else. A finger never comes this far: it turns the view.
      const held = !id && !additive ? groupHeldBetweenParts(event.clientX, event.clientY) : null;
      if (held) {
        id = held.id;
        emptyPressRef.current = { x: event.clientX, y: event.clientY };
      }
      if (!id) {
        const startX = event.clientX - rect.left;
        const startY = event.clientY - rect.top;
        event.preventDefault();
        capturePointer(event.currentTarget, event.pointerId);
        emptyPressRef.current = { x: event.clientX, y: event.clientY };
        dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
        marqueeRef.current = {
          pointerId: event.pointerId,
          startX,
          startY,
          currentX: startX,
          currentY: startY,
          additive,
          hasMoved: false,
          reverse: event.altKey,
        };
        setMarqueeFromState(marqueeRef.current);
        state.controls.enabled = false;
        onInteractionActiveChange?.(true);
        return;
      }

      const shape = shapesRef.current.find((entry) => entry.id === id);
      const selectedIdsSnapshot = selectedIdsRef.current;
      if (alignModeRef.current && selectedIdsSnapshot.includes(id)) {
        event.preventDefault();
        onAlignAnchorChange(id);
        return;
      }
      if (mirrorModeRef.current && selectedIdsSnapshot.length >= 2 && selectedIdsSnapshot.includes(id) && onMirrorAnchorChange) {
        event.preventDefault();
        onMirrorAnchorChange(id);
        return;
      }
      // A click that stays a click picks the segment under it (finishDrag); a drag moves the tube as ever.
      // Part of a multi-selection stays selected together on click, so its single-shape panel does not open.
      const staysInMulti = selectedIdsSnapshot.length > 1 && selectedIdsSnapshot.includes(id);
      const tubeSpot = shape?.kind === "bentTube" && !lidFollows(shape, shapesRef.current) && !additive && !held && !event.altKey && !staysInMulti
        ? pressedSpotOf(state, shapesRef.current, event.clientX, event.clientY, event.pointerType, id)
        : null;
      bentTubePressRef.current = shape && tubeSpot
        ? {
            pointerId: event.pointerId, shapeId: id, index: bentTubeSegmentUnder(shape, tubeSpot), x: event.clientX, y: event.clientY,
            selected: selectedIdsSnapshot.length === 1 && selectedIdsSnapshot[0] === id,
          }
        : null;
      const dragPlaneY = shape ? shape.elevation ?? 0 : 0;
      const activeWorkplane = placementWorkplaneRef.current;
      const grabWorkplane = dragWorkplaneAtGrab(state, shapesRef.current, event.clientX, event.clientY, event.pointerType, id, activeWorkplane, held?.at);
      const aimed = toPlacementWorkplanePoint(event.clientX, event.clientY, grabWorkplane);
      if (!shape) {
        return;
      }
      // A carriage on an upright rail is slid by the rail, not by the workplane: above the horizon it starts from its middle.
      const slidesAlone = !aimed && !event.altKey && !selectedIdsSnapshot.some((entry) => entry !== id) && railUnder(shape, shapesRef.current) !== null;
      const point = aimed ?? (slidesAlone ? new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z) : null);
      if (!point) {
        // A ray that never reaches the workplane - seen flat from the side, above the horizon - still
        // picks the shape: it is selected, though there is no point to drag it from (#269).
        event.preventDefault();
        if (additive) onSelectShape(id, "toggle");
        else if (!selectedIdsSnapshot.includes(id)) onSelectShape(id);
        return;
      }

      event.preventDefault();
      const alreadySelected = selectedIdsSnapshot.includes(id);
      // Shift on a shape is "add to or take from the selection". On a shape that
      // is selected already it may also be the start of an axis-locked drag, so
      // there the toggle waits until the pointer comes up without having moved.
      const toggleOnClick = additive && alreadySelected && !shape.locked;
      if (additive && !toggleOnClick) {
        onSelectShape(id, "toggle");
        return;
      }
      if (!alreadySelected) {
        onSelectShape(id);
      }
      if (!canBeginShapeDrag(workspaceRef.current.selectBeforeMove, alreadySelected)) {
        return;
      }
      // Set to the size or to turning, a finger on the part only selects it (Discussion #1747).
      if (!touchModeMovesBody(touchHandleModeRef.current)) {
        return;
      }
      const dragIds = alreadySelected && selectedIdsSnapshot.length > 1 ? selectedIdsSnapshot : [id];
      // One locked shape holds the whole selection still, as the handles and the arrow keys do.
      if (dragIds.some((dragId) => shapesRef.current.find((entry) => entry.id === dragId)?.locked)) {
        return;
      }
      capturePointer(event.currentTarget, event.pointerId);
      const items = dragIds
        .map<DragItem | null>((dragId) => {
          const dragShape = shapesRef.current.find((entry) => entry.id === dragId);
          if (!dragShape || dragShape.locked) {
            return null;
          }
          const visual = findShapeObject(state, dragId);
          return {
            id: dragId,
            startX: dragShape.x,
            startZ: dragShape.z,
            startElevation: dragShape.elevation ?? 0,
            nextX: dragShape.x,
            nextZ: dragShape.z,
            nextElevation: dragShape.elevation ?? 0,
            startVisualY: visual?.position.y ?? (dragShape.elevation ?? 0) + dragShape.height / 2,
            visual,
            // No box helper is drawn for a selection any more (its frame is the ground footprint), so there is none to move.
            helper: null,
            helperBox: null,
            hadPreviewSimplified: false,
          };
        })
        .filter((item): item is DragItem => Boolean(item));
      if (items.length === 0) {
        return;
      }
      const copies = event.altKey && Boolean(onDuplicateShapesMoved);
      // The carriages of a rail are seen going along with it, locked ones too; where they land is the editor's to say.
      if (!copies) {
        const held = new Set(dragIds);
        const rails = new Set(shapesRef.current.filter((entry) => held.has(entry.id) && linearRailOf(entry)).map((entry) => entry.id));
        // One pass over the scene, however many rails are held.
        if (rails.size) {
          for (const carriage of shapesRef.current) {
            const of = carriage.linearCarriage?.rail?.of;
            if (!of || !rails.has(of) || held.has(carriage.id) || !linearCarriageOf(carriage)) continue;
            const visual = findShapeObject(state, carriage.id);
            items.push({
              id: carriage.id, startX: carriage.x, startZ: carriage.z, startElevation: carriage.elevation ?? 0,
              nextX: carriage.x, nextZ: carriage.z, nextElevation: carriage.elevation ?? 0,
              startVisualY: visual?.position.y ?? (carriage.elevation ?? 0) + carriage.height / 2,
              visual, helper: null, helperBox: null, hadPreviewSimplified: false, follows: true,
            });
          }
        }
      }
      // A carriage on its rail, held by itself, only slides along it.
      const slide = copies || items.length !== 1 ? undefined : (() => {
        const rail = railUnder(shape, shapesRef.current);
        const range = rail ? linearSlideRange(rail, shape, shapesRef.current) : null;
        if (!rail || !range) return undefined;
        const axis = linearSlideAxis(rail);
        const origin = new THREE.Vector3(point.x, point.y, point.z);
        const grab = splitAxisParameter(state, event.clientX, event.clientY, origin, axis);
        // Looking along the rail there is no telling where the pointer is on it: the carriage stays.
        return grab === null ? { axis, origin, grab: 0, from: range.at, min: range.at, max: range.at } : { axis, origin, grab, from: range.at, min: range.min, max: range.max };
      })();
      setEditingCorner(null);
      // Along the shape's own axes (J held, or the setting), decided now and kept for the whole drag. Seen nearly
      // edge-on, the shape's plane would throw the shape about: the drag then stays on the workplane.
      const axisShape = !slide && movesAlongShapeAxes(workspaceRef.current.moveAlongShapeAxes, shapeAxisKeyHeld())
        ? shapeGivingAxes(dragIds, shapesRef.current)
        : null;
      const shapeFrame = axisShape ? shapeDragFrameAtGrab(state, shapesRef.current, event.clientX, event.clientY, event.pointerType, id, axisShape, activeWorkplane, toRawPlanePoint, held?.at) : null;
      setSegmentPaused(true);
      dragButtonBitsRef.current.set(event.pointerId, dragButtonBit(event));
      dragRef.current = {
        primaryId: id,
        offsetX: shape.x - point.x,
        offsetZ: shape.z - point.z,
        planeY: dragPlaneY,
        workplane: shapeFrame ?? grabWorkplane,
        alongShape: Boolean(shapeFrame),
        guideY: activeWorkplane.origin.y,
        startPoint: shapeFrame ? shapeFrame.origin : point,
        pointerId: event.pointerId,
        primaryStartX: shape.x,
        primaryStartZ: shape.z,
        items,
        slide,
        toggleOnClick,
        onEmptySpace: Boolean(held),
        startClient: { x: event.clientX, y: event.clientY },
        duplicate: event.altKey && onDuplicateShapesMoved
          ? {
              standIns: items.flatMap((item) => {
                if (!item.visual?.parent) return [];
                // Shares geometry and materials with the shape; nothing here is the stand-in's to dispose.
                const standIn = item.visual.clone();
                standIn.traverse((child) => {
                  child.userData = {};
                });
                standIn.name = "DuplicateDragStandIn";
                item.visual.parent.add(standIn);
                return [standIn];
              }),
            }
          : undefined,
      };
      // Along a shape's own axes the move dimensions show only while the shape's plane is the flat workplane's.
      const usesWorldHorizontalAxes = isWorldHorizontalWorkplane(activeWorkplane)
        && (!shapeFrame || Math.abs(shapeFrame.normal.y - 1) < 1e-6);
      // What is seen snaps; hidden bodies of the selection go along.
      const moving = new Set(items.map((item) => item.id));
      const draggedAsSeen = new Set(measuredOf(shapesRef.current.filter((entry) => moving.has(entry.id))).map((entry) => entry.id));
      if (shapeFrame && axisShape && workspaceRef.current.objectSnap && dragRef.current) {
        dragRef.current.shapeSnap = shapeFrameSnap(
          shapeFrame,
          axisShape,
          shapesRef.current,
          draggedAsSeen,
          snapReferencePoints(notesRef.current, notesVisibleRef.current),
        ) ?? undefined;
      } else if (!shapeFrame && !slide && workspaceRef.current.objectSnap && usesWorldHorizontalAxes && dragRef.current) {
        dragRef.current.snapMoving = unionSnapBox(shapesRef.current.flatMap((entry) => (draggedAsSeen.has(entry.id) ? [worldSnapBox(entry)] : [])));
        dragRef.current.snapTargets = moveSnapTargets(
          shapesRef.current,
          draggedAsSeen,
          snapReferencePoints(notesRef.current, notesVisibleRef.current),
          activeWorkplane,
          workspaceRef.current,
          visibleGuideLines(notesRef.current, notesVisibleRef.current),
        );
        dragRef.current.wallSnap = wallSnapForSelection(shapesRef.current, draggedAsSeen);
      }
      if (moveDimensionsEnabledRef.current && usesWorldHorizontalAxes) {
        const dragFrame = selectionFrameForShapes(shapesRef.current, items.map((item) => item.id));
        const moveDimensionAnchor = dragFrame
          ? moveDimensionAnchorForCamera(state, dragFrame)
          : new THREE.Vector3(shape.x, WORKPLANE_LINE_ELEVATION + 0.04, shape.z);
        moveDimensionSessionRef.current = {
          active: true,
          originX: moveDimensionAnchor.x,
          originZ: moveDimensionAnchor.z,
          planeY: moveDimensionAnchor.y,
          deltaX: 0,
          deltaZ: 0,
          items: items.map(({ id: itemId, startX, startZ }) => ({ id: itemId, startX, startZ })),
        };
      }
      state.needsRender = true;
      state.controls.enabled = false;
      onInteractionActiveChange?.(true);
    },
    [
      beginLiftDuplicate,
      clearMoveDimensions,
      modifierActive,
      resolveMatePoint,
      placeProtractorAt,
      onAlignAnchorChange,
      onMirrorAnchorChange,
      onDuplicateShapesMoved,
      onInteractionActiveChange,
      onModifierEdgeToggle,
      onPivotPick,
      pivotReferenceAt,
      onLayFlatPick,
      onMateFacePick,
      placeCornerRuler,
      resolveCornerRulerPoint,
      onSelectShape,
      onSetPlacementWorkplane,
      onWorkplaneModeChange,
      pickPlacementSurface,
      groupHeldBetweenParts,
      pickModifierEdge,
      pickShape,
      pickTransformHandle,
      resolveTapeCandidate,
      selectTapeCandidate,
      setMarqueeFromState,
      toPlanePoint,
      toPlanePointAtY,
      toPlacementWorkplanePoint,
      toFreePlacementWorkplanePoint,
      toRawPlanePoint,
      onAddShape,
      beginLongPress,
      cancelLongPress,
      updateTouchMultiSelectVisible,
      dropPaintStroke,
    ],
  );

  const finishDragRef = useRef<((event: ReactPointerEvent<HTMLDivElement>) => void) | null>(null);
  const threadInsertMoveRef = useRef(onThreadInsertDragPick);
  threadInsertMoveRef.current = onThreadInsertDragPick;
  const threadInsertLastMoveRef = useRef(0);
  // The preview of the workplane tool under the pointer; also refreshed when Alt or Shift is pressed without a mouse move (#2631).
  const workplaneHoverPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const updateWorkplaneHover = useCallback((clientX: number, clientY: number, altKey: boolean, shiftKey: boolean) => {
    const picking = faceSketchPickRef.current;
    const surface = pickPlacementSurface(clientX, clientY, shiftKey && !picking);
    let preview = surface?.workplane ?? null;
    // "Sketch from face" takes a face only: beside every part nothing is placed, so nothing is previewed.
    if (!preview && !picking) {
      const basePoint = toRawPlanePoint(clientX, clientY, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
      if (basePoint && altKey && isPointOnAnyPlate(workspaceRef.current, basePoint.x, basePoint.z)) {
        // Alt on the plate: the workplane lies at the spot, as the click will put it.
        preview = snapPlacementWorkplaneOrigin(
          placementWorkplaneFromSurface(
            { x: basePoint.x, y: 0, z: basePoint.z },
            { x: 0, y: 1, z: 0 },
            { x: 1, y: 0, z: 0 },
            false,
          ),
          snapStep(snapRef.current),
        );
      } else if (basePoint) {
        preview = horizontalPlacementWorkplane();
      }
    }
    syncWorkplaneHoverPreview(threeRef.current, preview, workspaceRef.current, resolvedThemeRef.current);
  }, [pickPlacementSurface, toRawPlanePoint]);
  useEffect(() => {
    if (!workplaneMode) {
      workplaneHoverPointerRef.current = null;
      return;
    }
    const refresh = (event: KeyboardEvent) => {
      if (event.key !== "Shift" && event.key !== "Alt") return;
      const last = workplaneHoverPointerRef.current;
      if (last) updateWorkplaneHover(last.clientX, last.clientY, event.altKey, event.shiftKey);
    };
    window.addEventListener("keydown", refresh);
    window.addEventListener("keyup", refresh);
    return () => {
      window.removeEventListener("keydown", refresh);
      window.removeEventListener("keyup", refresh);
    };
  }, [updateWorkplaneHover, workplaneMode]);

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (rightPressRef.current) {
        trackRightPressMove(rightPressRef.current, event.nativeEvent);
      }
      // Gehoert die Flaeche gerade der Kamera, hat hier niemand etwas zu
      // schweben oder zu ziehen - die Finger bewegen die Ansicht.
      // Only touch pointers belong to the touch camera: a mouse or pen dragging/painting simultaneously still moves.
      if (cameraTouchRef.current && event.pointerType === "touch") return;
      // A mouse that moves without the button its drag began with cannot be dragging: its release never reached us (a Magic
      // Mouse does that now and then, #1540). End the move, handle drag, box or lasso where it is, as the release would.
      // Only the mouse's own drag: a pen or finger dragging is not ended by the mouse moving about (Antigravity, round 29).
      // A drag whose pointerdown reported no button (a Mac trackpad) goes on through moves with buttons 0 (Discussion #2838).
      const mouseOwns = (active: { pointerId: number } | null) => active !== null && active.pointerId === event.pointerId;
      if (
        dragButtonReleased(event, dragButtonBitsRef.current.get(event.pointerId) ?? 1) &&
        // The split plane and the mold's direction too: their lost release left the camera off (Antigravity, round 31).
        (mouseOwns(dragRef.current) || mouseOwns(transformRef.current) || mouseOwns(marqueeRef.current) || mouseOwns(paintLassoRef.current) || mouseOwns(paintBrushRef.current) || mouseOwns(splitDragRef.current) || mouseOwns(moldDragRef.current))
      ) {
        // A handle drag ends as its own release would: an Alt copy is made and the snap lines go (Antigravity, round 27).
        if (transformRef.current && !paintLassoRef.current && !paintBrushRef.current) finishTransformRef.current(event);
        else finishDragRef.current?.(event);
        return;
      }
      cruiseFreeRef.current = event.altKey;
      cruiseSinkRef.current = event.shiftKey;
      carryPointerRef.current = { x: event.clientX, y: event.clientY };
      if (cruiseAssetRef.current) moveCruiseGhost(event.clientX, event.clientY);
      if (carryIdsRef.current) moveCarry(event.clientX, event.clientY);
      const moldDrag = moldDragRef.current;
      const moldHandle = moldPreviewRef.current?.handle;
      if (moldDrag && moldHandle && threeRef.current) {
        if (moldDrag.pointerId !== event.pointerId) return;
        const direction = moldHandleDirection(threeRef.current, event.clientX, event.clientY, moldHandle);
        if (direction) {
          moldDrag.moved = true;
          onMoldDirectionDragRef.current?.([direction.x, direction.y, direction.z]);
        }
        return;
      }
      if (splitActiveRef.current) {
        const state = threeRef.current;
        if (!state) return;
        if (splitSurfacePickRef.current) {
          const surface = pickPlacementSurface(event.clientX, event.clientY, false);
          syncWorkplaneHoverPreview(state, surface?.workplane ?? null, workspaceRef.current, resolvedThemeRef.current);
          setSplitPickOverFace(Boolean(surface));
          return;
        }
        const drag = splitDragRef.current;
        if (drag) {
          if (drag.pointerId !== event.pointerId) return;
          const parameter = splitAxisParameter(state, event.clientX, event.clientY, drag.axisOrigin, drag.axisNormal);
          if (parameter === null) return;
          // The panel's slider steps in tenths of a millimetre; the drag keeps to them.
          const position = Math.round((drag.startPosition + parameter - drag.startParameter) * 10) / 10;
          // Only a new tenth is told: the pointer moves many times within one.
          if (position === drag.lastPosition) return;
          drag.lastPosition = position;
          onSplitPositionChangeRef.current?.(position);
          const bounds = state.renderer.domElement.getBoundingClientRect();
          setSplitDragReadout({ x: event.clientX - bounds.left, y: event.clientY - bounds.top, startPosition: drag.startPosition });
        } else if (event.buttons === 0) {
          const hovering = pickSplitPlaneHandle(state, event.clientX, event.clientY);
          setSplitHandleState(hovering ? "hover" : null);
        }
        return;
      }
      if (workplaneModeRef.current) {
        workplaneHoverPointerRef.current = { clientX: event.clientX, clientY: event.clientY };
        updateWorkplaneHover(event.clientX, event.clientY, event.altKey, event.shiftKey);
        return;
      }
      if (layFlatPickModeRef.current) {
        syncLayFlatHover(threeRef.current, selectedIdsRef.current, resolvedThemeRef.current, event.clientX, event.clientY);
        return;
      }
      if (paintPickRef.current && (paintPickRef.current.mode === "brush" || paintPickRef.current.mode === "circle" || paintPickRef.current.mode === "smooth" || paintPickRef.current.mode === "height" || paintPickRef.current.mode === "fill" || paintPickRef.current.mode === "pick")) {
        // Once a frame at most: a large body's pick each time the mouse reports would make the pointer lag.
        // With a button held the pointer turns or moves the view, and a finger only touches to paint: no area is lit up
        // then. The colour picker draws nothing, but the fill goes on from where it was clicked.
        // A fill being dragged keeps its pointer, for the mirror's on the other side.
        const nothingLit = !paintBrushRef.current?.fill && (paintPickRef.current.mode === "fill" || paintPickRef.current.mode === "pick") && (event.buttons !== 0 || event.pointerType === "touch");
        // While a pen hovers (buttons === 0), pressure is 0: show the configured diameter instead of the 20% floor.
        paintCursorAtRef.current = nothingLit ? null : { x: event.clientX, y: event.clientY, pressure: event.pointerType === "pen" && event.buttons !== 0 ? event.pressure : null };
        if (paintCursorFrameRef.current === null) {
          paintCursorFrameRef.current = requestAnimationFrame(() => {
            paintCursorFrameRef.current = null;
            placePaintCursor(paintCursorAtRef.current);
          });
        }
      }
      const brush = paintBrushRef.current;
      if (brush) {
        const state = threeRef.current;
        const paint = paintPickRef.current;
        if (brush.pointerId !== event.pointerId || !state || !paint) return;
        const rect = state.renderer.domElement.getBoundingClientRect();
        // A pen reports many more points than the screen draws; each counts, so a quick stroke stays round.
        const events = typeof event.nativeEvent.getCoalescedEvents === "function" ? event.nativeEvent.getCoalescedEvents() : [];
        if (brush.fill) {
          let moved = false;
          for (const entry of events.length ? events : [event.nativeEvent]) moved = movePaintFillDrag(brush.fill, { x: entry.clientX, y: entry.clientY }) || moved;
          if (moved && paintFillFrameRef.current === null) {
            paintFillFrameRef.current = requestAnimationFrame(() => {
              paintFillFrameRef.current = null;
              followPaintFillWay();
            });
          }
          return;
        }
        let added = false;
        for (const entry of events.length ? events : [event.nativeEvent]) {
          const x = entry.clientX - rect.left;
          const y = entry.clientY - rect.top;
          const last = brush.marks[brush.marks.length - 1];
          if (last && Math.hypot(x - last.x, y - last.y) < 2) continue;
          const pick = pickPaintFace(state, paint.shapeIds, entry.clientX, entry.clientY);
          if (!pick) continue;
          const pressure = entry.pointerType === "pen" ? entry.pressure : null;
          brush.samples.push({ point: pick.point, normal: pick.normal, pressure, shapeId: pick.shapeId });
          brush.marks.push({ x, y, width: brushWidthInView(state, pick.point, paint, pressure) });
          added = true;
        }
        if (added) setPaintBrushMarks(brush.marks.slice());
        return;
      }
      const magnet = paintMagnetRef.current;
      if (magnet && threeRef.current) {
        if (paintMagnetStale()) {
          endPaintMagnet(false);
          return;
        }
        const rect = threeRef.current.renderer.domElement.getBoundingClientRect();
        showPaintMagnet(magnet, { x: event.clientX - rect.left, y: event.clientY - rect.top });
        return;
      }
      const lasso = paintLassoRef.current;
      if (lasso) {
        if (lasso.pointerId !== event.pointerId || !threeRef.current) return;
        const rect = threeRef.current.renderer.domElement.getBoundingClientRect();
        const point: [number, number] = [event.clientX - rect.left, event.clientY - rect.top];
        const last = lasso.points[lasso.points.length - 1];
        // A point every 3 px is close enough to the hand and keeps the outline short.
        if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 3) return;
        lasso.points.push(point);
        setPaintLassoPoints(lasso.points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
        return;
      }
      if (matePointPickRef.current?.picking) {
        const found = resolveMatePoint(event.clientX, event.clientY);
        matePointHoverRef.current = found ? { ...found.point, role: matePointPickRef.current.marks.some((mark) => mark.role === "source") ? "target" : "source" } : null;
        syncPointMarks(threeRef.current, [...matePointPickRef.current.marks, ...(matePointHoverRef.current ? [matePointHoverRef.current] : [])]);
        return;
      }
      if (mateFacePickRef.current) {
        // With left mouse button held, drag the temporary insert circle to a new location.
        if ((event.buttons & 1) && threadInsertMoveRef.current && threeRef.current) {
          const now = performance.now();
          if (now-threadInsertLastMoveRef.current >= 90) {
            threadInsertLastMoveRef.current=now;
            threadInsertMoveRef.current(pickMateFace(threeRef.current,event.clientX,event.clientY));
          }
        }
        mateFaceHoverRef.current = { x: event.clientX, y: event.clientY };
        syncLayFlatHover(threeRef.current, mateFacePickRef.current.shapeIds, resolvedThemeRef.current, event.clientX, event.clientY, mateFacePickRef.current.round, mateFacePickRef.current.joined);
        return;
      }
      if (cadFacePickRef.current && threeRef.current) {
        const hovered = pickCadFace(threeRef.current, cadFacePickRef.current, event.clientX, event.clientY);
        if (hovered !== cadFaceHoverRef.current) {
          cadFaceHoverRef.current = hovered;
          syncCadFaceLayer(threeRef.current, cadFacePickRef.current, resolvedThemeRef.current, hovered);
        }
        return;
      }
      if (modifierActiveRef.current) {
        updateModifierEdgeHover(event.clientX, event.clientY);
        return;
      }
      if (sectionMeasureModeRef.current && sectionSettingsRef.current.enabled) {
        sectionMeasureRef.current = { ...sectionMeasureRef.current, hover: pickSectionMeasurePoint(event.clientX, event.clientY) };
        if (threeRef.current) threeRef.current.needsRender = true;
        return;
      }
      if (protractorOpenRef.current) {
        updateProtractorHover(event.clientX, event.clientY);
        return;
      }
      if (tapeModeRef.current) {
        lastTapePointerRef.current = { clientX: event.clientX, clientY: event.clientY };
        const quickDelete = event.shiftKey || event.ctrlKey || event.metaKey;
        setTapeQuickDelete((current) => (current === quickDelete ? current : quickDelete));
        updateTapeHover(event.clientX, event.clientY, event.altKey, event.shiftKey, quickDelete);
        return;
      }
      if (tapeMoveModeRef.current) return;
      const transform = transformRef.current;
      if (transform) {
        // Another finger or the pen on the view moves no handle the first one drags (Antigravity, round 29).
        if (!pointerOwnsDrag(transform, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
        updateTransform(event.clientX, event.clientY, event.shiftKey, event.altKey);
        if (threeRef.current) {
          threeRef.current.needsRender = true;
        }
        return;
      }

      const marquee = marqueeRef.current;
      if (marquee) {
        if (!pointerOwnsDrag(marquee, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
        const state = threeRef.current;
        if (!state) {
          return;
        }
        const rect = state.renderer.domElement.getBoundingClientRect();
        marquee.currentX = event.clientX - rect.left;
        marquee.currentY = event.clientY - rect.top;
        marquee.reverse = event.altKey;
        marquee.hasMoved = marquee.hasMoved || Math.hypot(marquee.currentX - marquee.startX, marquee.currentY - marquee.startY) > 5;
        setMarqueeFromState(marquee);
        return;
      }

      const drag = dragRef.current;
      if (!drag) {
        return;
      }
      if (!pointerOwnsDrag(drag, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
      // A shaky click or double click must not nudge the part: it moves once the pointer has
      // gone a few pixels, and then follows it from where the drag began (#150).
      if (!drag.started) {
        if (!dragHasStarted(drag.startClient.x, drag.startClient.y, event.clientX, event.clientY)) return;
        drag.started = true;
      }
      drag.lastMove = event;

      // Sliding on a rail needs no point on the workplane, which an upright rail leaves behind above the horizon.
      const point = toPlacementWorkplanePoint(event.clientX, event.clientY, drag.workplane) ?? (drag.slide ? drag.startPoint : null);
      if (!point) {
        return;
      }

      let deltaX = point.x - drag.startPoint.x;
      let deltaY = point.y - drag.startPoint.y;
      let deltaZ = point.z - drag.startPoint.z;
      // Shift keeps the move on one axis of the workplane: the one the pointer
      // has travelled further along once it has gone a few pixels. The axis is then
      // kept until Shift is let go, so crossing the diagonal does not switch it (#909).
      // X or Y tapped during the drag picks the axis itself, and wins over Shift.
      let axisLock: ReturnType<typeof dragAxisLock> | null = null;
      if (drag.axisKey) {
        axisLock = dragAxisLock(drag.workplane, deltaX, deltaY, deltaZ, drag.axisKey);
      } else if (event.shiftKey) {
        const dominant = dragAxisLock(drag.workplane, deltaX, deltaY, deltaZ);
        const choice = latchedDragAxis(drag.axisLatch ?? null, dominant.along, Math.hypot(event.clientX - drag.startClient.x, event.clientY - drag.startClient.y));
        drag.axisLatch = choice.latched;
        axisLock = choice.along ? dragAxisLock(drag.workplane, deltaX, deltaY, deltaZ, choice.along) : { ...dominant, delta: { x: 0, y: 0, z: 0 }, still: true };
      } else {
        drag.axisLatch = null;
      }
      if (axisLock) {
        deltaX = axisLock.delta.x;
        deltaY = axisLock.delta.y;
        deltaZ = axisLock.delta.z;
      }
      const state = threeRef.current;
      if (drag.slide && state) {
        // On its rail the pointer counts along the rail alone, in steps of the grid from the rail's end, and never past it.
        const { axis, origin, grab, from, min, max } = drag.slide;
        const held = splitAxisParameter(state, event.clientX, event.clientY, origin, axis);
        const wanted = held === null ? from : snapValue(from + held - grab, snapStep(snapRef.current)) + (drag.wheelNudge ?? 0);
        const travelled = clamp(wanted, min, max) - from;
        deltaX = axis.x * travelled;
        deltaY = axis.y * travelled;
        deltaZ = axis.z * travelled;
      }
      if (drag.shapeSnap && state && !axisLock?.still) {
        // Along the shape's own axes: edges and middles line up with those of shapes turned alike and with the
        // reference points, measured in the shape's frame from the unsnapped pointer. The height along up is not pulled.
        let guides: ObjectSnapGuide[] = [];
        const frame = drag.workplane;
        const normal = new THREE.Vector3(frame.normal.x, frame.normal.y, frame.normal.z);
        const raw = event.altKey
          ? null
          : toRawPlanePoint(event.clientX, event.clientY, new THREE.Plane(normal, -normal.dot(new THREE.Vector3(frame.origin.x, frame.origin.y, frame.origin.z))));
        if (raw) {
          const local = frameCoordinates(frame, raw);
          const rawMove = { x: axisLock?.along === "z" ? 0 : local.x, z: axisLock?.along === "x" ? 0 : local.z };
          const current = frameCoordinates(frame, { x: frame.origin.x + deltaX, y: frame.origin.y + deltaY, z: frame.origin.z + deltaZ });
          const pull = objectSnapOffset(shiftSnapBox(drag.shapeSnap.moving, rawMove.x, rawMove.z), drag.shapeSnap.targets, objectSnapThreshold(state, raw));
          const moved = snappedFrameMove(rawMove, current, pull, axisLock?.along ?? null);
          if (moved.snapped) {
            const to = framePointInWorld(frame, moved.x, 0, moved.z);
            deltaX = to.x - frame.origin.x;
            deltaY = to.y - frame.origin.y;
            deltaZ = to.z - frame.origin.z;
            guides = objectSnapOffset(shiftSnapBox(drag.shapeSnap.moving, moved.x, moved.z), drag.shapeSnap.targets, 1e-4).guides;
          }
        }
        syncObjectSnapGuides(state, detailRef.current.snapGuides ? guides : [], drag.shapeSnap.moving.minUp, frame, workspaceRef.current.snapHighlight);
      } else if (drag.snapMoving && drag.snapTargets?.length && state && !axisLock?.still) {
        let guides: ObjectSnapGuide[] = [];
        const raw = event.altKey ? null : toWorkplaneDragPoint(event.clientX, event.clientY, horizontalPlacementWorkplane(drag.workplane.origin.y));
        if (raw) {
          // Measured from the unsnapped pointer: the grid must not keep an edge
          // a step away from the neighbour it is being pulled to.
          // Snapping only runs on the flat workplane, where the lock is to X or Z;
          // the locked-out direction stays at zero and is not pulled anywhere.
          // Seen edge-on, the depth does not show and is not pulled either (#1744).
          const view = state.camera.getWorldDirection(new THREE.Vector3());
          const edgeOn = Math.abs(view.y) < EDGE_ON_WORKPLANE_SINE;
          const hiddenAxis = edgeOn ? (Math.abs(view.z) >= Math.abs(view.x) ? "z" : "x") : null;
          const rawDeltaX = axisLock?.along === "z" ? 0 : raw.x - drag.startPoint.x;
          const rawDeltaZ = axisLock?.along === "x" ? 0 : raw.z - drag.startPoint.z;
          const rawBox = shiftSnapBox(drag.snapMoving, rawDeltaX, rawDeltaZ);
          // Judged where the pointer is, so a wall's guide stays once the part is pulled along the other axis.
          const walls = drag.wallSnap ? moveSnapWalls(state, drag.wallSnap, rawBox, (["x", "z"] as const).filter((axis) => axis !== hiddenAxis && (!axisLock || axisLock.along === axis))) : undefined;
          const snap = objectSnapOffset(rawBox, drag.snapTargets, objectSnapThreshold(state, raw), walls);
          if (snap.dx !== null && axisLock?.along !== "z" && hiddenAxis !== "x") deltaX = rawDeltaX + snap.dx;
          if (snap.dz !== null && axisLock?.along !== "x" && hiddenAxis !== "z") deltaZ = rawDeltaZ + snap.dz;
          if (snap.dx !== null || snap.dz !== null) {
            guides = objectSnapOffset(shiftSnapBox(drag.snapMoving, deltaX, deltaZ), drag.snapTargets, 1e-4, walls).guides;
          }
        }
        syncObjectSnapGuides(state, detailRef.current.snapGuides ? guides : [], drag.guideY + 0.06, undefined, workspaceRef.current.snapHighlight);
      }
      // The mouse wheel's fine step goes on after the grid and the snapping, along the axis the move follows more.
      if (drag.wheelNudge && !drag.slide) {
        const along = dragAxisLock(drag.workplane, deltaX, deltaY, deltaZ, axisLock?.along);
        const axis = along.along === "x" ? drag.workplane.xAxis : drag.workplane.zAxis;
        const travelled = along.delta.x * axis.x + along.delta.y * axis.y + along.delta.z * axis.z;
        const nudge = (travelled < 0 ? -1 : 1) * drag.wheelNudge;
        deltaX += axis.x * nudge;
        deltaY += axis.y * nudge;
        deltaZ += axis.z * nudge;
      }
      const moveDimensionSession = moveDimensionSessionRef.current;
      if (moveDimensionSession) {
        moveDimensionSession.deltaX = deltaX;
        moveDimensionSession.deltaZ = deltaZ;
        moveDimensionSession.active = true;
      }

      drag.items.forEach((item) => {
        // Snapped onto the workplane centre, a part lands on 0, not on a rounding rest like -3e-16 (#1266).
        item.nextX = cleanNearZero(item.startX + deltaX, 1e-9);
        item.nextZ = cleanNearZero(item.startZ + deltaZ, 1e-9);
        item.nextElevation = item.startElevation + deltaY;
        if (threeRef.current) applyDragItemPreview(threeRef.current, item);
      });
      if (threeRef.current) {
        const previewShapes = previewShapesForDrag(shapesRef.current, drag);
        updateSelectedGroundFootprintPreviews(threeRef.current, drag);
        syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current, true);
        syncTransformOverlay(
          threeRef.current,
          previewShapes,
          renderSelectionIds(),
          transformOverlayRef,
          setTransformOverlay,
          workspaceRef.current.accuracy,
          true,
          true,
          placementWorkplaneRef.current,
          resolvedThemeRef.current,
          workspaceRef.current.dimensionsAlwaysVisible,
          handleMoveWorkplane(workspaceRef.current, placementWorkplaneRef.current, selectedIdsRef.current, shapesRef.current, Boolean(drag.alongShape)),
        );
        syncMoveDimensionOverlay(
          threeRef.current,
          moveDimensionSession,
          moveDimensionOverlayRef,
          setMoveDimensionOverlay,
          workspaceRef.current.accuracy,
          resolvedThemeRef.current,
        );
        threeRef.current.lastOverlaySync = performance.now();
        threeRef.current.needsRender = true;
      }
    },
    [pickPlacementSurface, updateWorkplaneHover, resolveMatePoint, setMarqueeFromState, toPlacementWorkplanePoint, toRawPlanePoint, toWorkplaneDragPoint, moveCruiseGhost, updateModifierEdgeHover, updateProtractorHover, updateTapeHover, updateTransform, placePaintCursor, showPaintMagnet],
  );

  // The mouse wheel while a handle or a body is held fine-tunes the drag instead of zooming: a step a notch
  // (0.01 mm or 0.1 degrees unless set otherwise), ten with Shift, a tenth with Ctrl, a hundredth with Alt.
  // Caught on the window before the camera or a panel sees it; the drag is then worked out again where the
  // pointer last was.
  const wheelDragMoveRef = useRef({ handlePointerMove, updateTransform });
  wheelDragMoveRef.current = { handlePointerMove, updateTransform };
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const transform = transformRef.current;
      const drag = transform ? null : dragRef.current;
      if (!transform && !drag?.started) return;
      event.preventDefault();
      event.stopPropagation();
      const turn = wheelTurn(event);
      if (turn === 0) return;
      const { dragStep, turnStep } = currentWheelSettings();
      const keys = { shift: event.shiftKey, ctrl: event.ctrlKey || event.metaKey, alt: event.altKey };
      if (transform) {
        const pointer = transform.lastPointer ?? { clientX: transform.startClientX, clientY: transform.startClientY, shiftKey: false, altKey: false };
        transform.wheelNudge = wheelNudgeAfterTurn(transform.wheelNudge ?? 0, turn, transform.kind === "rotate" ? turnStep : dragStep, keys);
        transform.hasMoved = true;
        wheelDragMoveRef.current.updateTransform(pointer.clientX, pointer.clientY, pointer.shiftKey, pointer.altKey);
        if (threeRef.current) threeRef.current.needsRender = true;
      } else if (drag?.lastMove) {
        drag.wheelNudge = wheelNudgeAfterTurn(drag.wheelNudge ?? 0, turn, dragStep, keys);
        wheelDragMoveRef.current.handlePointerMove(drag.lastMove);
      }
    };
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    return () => window.removeEventListener("wheel", onWheel, { capture: true });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    // An iPad in desktop-class Safari, or one shown on a remote screen, may not report a coarse
    // primary pointer; any coarse pointer or a touch screen at all is enough to show the switch.
    const media = window.matchMedia("(pointer: coarse), (any-pointer: coarse)");
    const apply = () => setTouchDevice(media.matches || (navigator.maxTouchPoints ?? 0) > 0);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    touchRotateRef.current = touchRotate;
  }, [touchRotate]);

  useEffect(() => {
    setTouchHandleMode(loadTouchHandleMode());
  }, []);

  useEffect(() => {
    // Only on a touch screen: with a mouse every handle is in reach, whatever was picked on a tablet.
    touchHandleModeRef.current = touchDevice ? touchHandleMode : "all";
  }, [touchDevice, touchHandleMode]);

  /**
   * Die liegenden Finger an die Kamera uebergeben.
   *
   * `OrbitControls` hoert auf der Leinwand und hat den ersten Finger schon
   * gesehen; ein nachgereichter Zeigerdruck bringt ihm die uebrigen bei, und
   * ab zwei Fingern faehrt es von sich aus Zoomen und Schieben.
   */
  const handOverTouchToCamera = useCallback(() => {
    const state = threeRef.current;
    const canvas = state?.renderer.domElement;
    const PointerEventConstructor = canvas?.ownerDocument.defaultView?.PointerEvent;
    if (!state || !canvas || !PointerEventConstructor) return;
    state.controls.enabled = true;
    touchPointersRef.current.forEach((position, pointerId) => {
      const handover = new PointerEventConstructor("pointerdown", {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId,
        pointerType: "touch",
        isPrimary: false,
        button: 0,
        buttons: 1,
        clientX: position.x,
        clientY: position.y,
      });
      // Der Beruehrungszweig von OrbitControls rechnet **nur** mit
      // pageX/pageY - der Mauszweig mit clientX/clientY. Mitgeben lassen die
      // sich nicht, sie werden vom Browser abgeleitet: Chrome rechnet sie aus
      // clientX aus, WebKit nicht. Auf einem iPad stuende dort 0, beide Finger
      // laegen fuer die Kamera im Nullpunkt, und das Spreizen ergaebe nichts.
      // Deshalb hier von Hand darueber gelegt.
      Object.defineProperty(handover, "pageX", { value: position.x + window.scrollX, configurable: true });
      Object.defineProperty(handover, "pageY", { value: position.y + window.scrollY, configurable: true });
      canvas.dispatchEvent(handover);
    });
  }, []);

  /**
   * Was ein Finger angefangen hat, zuruecknehmen, bevor die Kamera uebernimmt.
   *
   * Ein angefangener Zug wird dabei auf seinen Ausgangspunkt zurueckgesetzt:
   * Wer zwei Finger aufsetzt, will die Ansicht bewegen und nicht ein Teil,
   * das der erste Finger zufaellig getroffen hat.
   */
  const cancelGestureForCamera = useCallback(() => {
    const state = threeRef.current;
    // A press taken over by the camera, a long press or Esc is no click on a tube's segment any more.
    bentTubePressRef.current = null;
    if (marqueeRef.current) {
      marqueeRef.current = null;
      setMarqueeFromState(null);
    }
    const drag = dragRef.current;
    if (drag) {
      drag.duplicate?.standIns.forEach((standIn) => standIn.removeFromParent());
      drag.items.forEach((item) => {
        item.nextX = item.startX;
        item.nextZ = item.startZ;
        item.nextElevation = item.startElevation;
        if (item.visual && item.hadPreviewSimplified) setComplexEdgeVisibility(item.visual, true);
        if (state) {
          applyDragItemPreview(state, item);
          followCurvedTextCircleOverlay(state, item.id, { x: 0, y: 0, z: 0 });
        }
      });
      dragRef.current = null;
      setBodyDragAxisLock(null);
      setSegmentPaused(false);
      clearMoveDimensions();
      if (state) {
        syncObjectSnapGuides(state, [], 0);
        if (drag.started) {
          syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current);
        }
      }
    }
    if (state) state.needsRender = true;
    onInteractionActiveChange?.(false);
  }, [clearMoveDimensions, onInteractionActiveChange, setMarqueeFromState]);
  const cancelGestureForCameraRef = useRef(cancelGestureForCamera);
  cancelGestureForCameraRef.current = cancelGestureForCamera;

  /**
   * Esc while the mouse button is held (#440): a move drag only previews, so its preview goes back; a handle drag
   * has changed the shapes as it went, so the editor puts them back. Nothing is taken over when the button is let go.
   * Says whether there was something to cancel.
   */
  const cancelActiveDrag = useCallback(() => {
    // A brush line or lasso being drawn goes, painting nothing (Antigravity, round 27).
    if (dropPaintStroke("brush") || dropPaintStroke("lasso")) return true;
    const state = threeRef.current;
    const transform = transformRef.current;
    if (transform) {
      // The picture standing in for an Alt copy goes too; no copy is made (#2302).
      transform.duplicate?.standIns.forEach((standIn) => standIn.removeFromParent());
      onCancelInteraction?.();
      transformRef.current = null;
      setActiveRotationWheel(false);
      setActiveTransformKind(null);
      setSegmentPaused(false);
      setPinnedRotationWheelView(null);
      setRotationReadout(null);
      setPinnedMeasureKey(null);
      setHoverMeasureKey(null);
      // The way shown and the snap lines of the drag go with it (Antigravity, round 27).
      clearMoveDimensions();
      if (state) {
        syncObjectSnapGuides(state, [], 0);
        setSelectionHelpersVisible(state, true);
        if (transform.hasMoved) {
          syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current);
        }
        state.controls.enabled = true;
        state.needsRender = true;
      }
      onInteractionActiveChange?.(false);
      return true;
    }
    const moldDrag = moldDragRef.current;
    if (moldDrag) {
      moldDragRef.current = null;
      // The direction goes back to where it was before the drag, as a handle drag goes back (#440).
      if (moldDrag.moved) onMoldDirectionDragRef.current?.(moldDrag.startDirection);
      if (state) state.controls.enabled = true;
      onInteractionActiveChange?.(false);
      return true;
    }
    if (pivotDragCleanupRef.current) {
      pivotDragCleanupRef.current();
      return true;
    }
    const splitDrag = splitDragRef.current;
    if (splitDrag) {
      splitDragRef.current = null;
      // The plane goes back to where it was before the drag, as a handle drag goes back (#440).
      if (splitDrag.lastPosition !== undefined && splitDrag.lastPosition !== splitDrag.startPosition) onSplitPositionChangeRef.current?.(splitDrag.startPosition);
      setSplitDragReadout(null);
      setSplitHandleState(null);
      if (state) state.controls.enabled = true;
      onInteractionActiveChange?.(false);
      return true;
    }
    if (endGridfinityDividerDrag(gridfinityDividerDragRef, onInteractionActiveChange, onCancelInteraction)) return true;
    if (dragRef.current || marqueeRef.current) {
      if (dragRef.current) onCancelInteraction?.();
      cancelGestureForCamera();
      if (state) state.controls.enabled = true;
      return true;
    }
    return false;
  }, [cancelGestureForCamera, clearMoveDimensions, dropPaintStroke, onCancelInteraction, onInteractionActiveChange]);
  const cancelActiveDragRef = useRef(cancelActiveDrag);
  cancelActiveDragRef.current = cancelActiveDrag;

  const handlePointerLeave = useCallback(() => {
    placePaintCursor(null);
    if (workplaneModeRef.current) {
      workplaneHoverPointerRef.current = null;
      syncWorkplaneHoverPreview(threeRef.current, null, workspaceRef.current, resolvedThemeRef.current);
    }
    if (modifierActiveRef.current) clearModifierEdgeHover();
    if (splitSurfacePickRef.current) {
      syncWorkplaneHoverPreview(threeRef.current, null, workspaceRef.current, resolvedThemeRef.current);
      setSplitPickOverFace(false);
    }
    // Shift or Alt pressed while the pointer is elsewhere would bring the highlight back.
    lastTapePointerRef.current = null;
    if (tapeModeRef.current && (tapeModelRef.current.hover || tapeModelRef.current.hoverElement)) {
      storeTapeModel({ ...tapeModelRef.current, hover: null, hoverElement: null });
    }
    if (sectionMeasureRef.current.hover) {
      sectionMeasureRef.current = { ...sectionMeasureRef.current, hover: null };
      if (threeRef.current) threeRef.current.needsRender = true;
    }
    if (protractorModelRef.current.hoverPoint || protractorModelRef.current.hoverFace) {
      storeProtractorModel({ ...protractorModelRef.current, hoverPoint: null, hoverFace: null });
    }
    if (matePointHoverRef.current) {
      matePointHoverRef.current = null;
      syncPointMarks(threeRef.current, matePointPickRef.current?.marks ?? []);
    }
    if (mateFaceHoverRef.current || layFlatPickModeRef.current) {
      mateFaceHoverRef.current = null;
      syncLayFlatHover(threeRef.current, [], resolvedThemeRef.current, null, null);
    }
    if (cadFaceHoverRef.current !== null) {
      cadFaceHoverRef.current = null;
      syncCadFaceLayer(threeRef.current, cadFacePickRef.current, resolvedThemeRef.current, null);
    }
  }, [clearModifierEdgeHover, placePaintCursor, storeProtractorModel, storeTapeModel]);

  const finishDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      // A capture lost while the button is still down does not end the drag (#2825).
      if (captureLostMidDrag(event)) return;
      const cancelled = event.type === "pointercancel" || event.type === "lostpointercapture";
      const tubePress = bentTubePressRef.current;
      if (tubePress?.pointerId === event.pointerId) {
        bentTubePressRef.current = null;
        if (event.type === "pointerup" && event.button === 0 && !dragRef.current?.started && !dragHasStarted(tubePress.x, tubePress.y, event.clientX, event.clientY)) {
          setBentTubePick((current) => ({ shapeId: tubePress.shapeId, index: tubePress.index, selected: tubePress.selected, count: (current?.count ?? 0) + 1 }));
        }
      }
      const filling = paintBrushRef.current;
      if (filling?.fill && filling.pointerId === event.pointerId && !cancelled) {
        // The way to where the button was let go belongs to the drag. A release that never reached us is no such place.
        if (event.type === "pointerup") movePaintFillDrag(filling.fill, { x: event.clientX, y: event.clientY });
        followPaintFillWay(true);
      }
      if (finishPaintDragPointer({
        event,
        cancelled,
        paintBrushRef,
        paintLassoRef,
        touchPointersRef,
        cameraTouchRef,
        setPaintBrushMarks: () => {
          setPaintBrushMarks(null);
          clearPaintFillDrag(threeRef.current);
        },
        setPaintLassoPoints,
        enableControls: () => {
          const state = threeRef.current;
          if (state) state.controls.enabled = true;
        },
        commitBrush: (brush) => {
          if (brush.fill) {
            // A mouse or a pen is still there; a finger that was lifted points at nothing.
            placePaintCursor(event.pointerType === "touch" ? null : paintCursorAtRef.current);
            if (brush.samples.length > 1) onPaintBrushRef.current?.(brush.samples);
            else if (brush.press) onPaintPickRef.current?.(brush.press);
            return;
          }
          const first = brush.marks[0];
          const dragged = brush.marks.some((mark) => Math.hypot(mark.x - first.x, mark.y - first.y) > 4);
          if (brush.press && !dragged) onPaintPickRef.current?.(brush.press);
          else onPaintBrushRef.current?.(brush.samples);
        },
        commitLasso: (lasso) => {
          const state = threeRef.current;
          if (!state) return;
          // A lasso of the paint tool is smoothed as its panel says; a surface texture's region is laid as drawn.
          const smooth = !lasso.region ? paintPickRef.current?.smooth ?? 0 : 0;
          const drawn = paintLassoInView(state, smooth ? smoothOutline(lasso.points, smooth, true) : lasso.points);
          if (drawn && lasso.region) onSurfaceRegionLassoRef.current?.(lasso.region, drawn.view, drawn.outline);
          else if (drawn) onPaintLassoRef.current?.({ ...drawn.view, cutAway: hasActiveClipping(state) }, drawn.outline);
        },
        onInteractionActiveChange,
      })) return;
      const rightPress = rightPressRef.current;
      if (rightPress && (event.button === 2 || cancelled) && event.pointerId === rightPress.pointerId) {
        rightPressRef.current = null;
        if (!cancelled && onShapeContextMenu && shouldOpenRightClickMenu(rightPress, event, event.nativeEvent)) {
          const shapeId = pickShape(event.clientX, event.clientY, event.pointerType);
          if (shapeId && !selectedIdsRef.current.includes(shapeId)) onSelectShape(shapeId);
          onShapeContextMenu({ shapeId, clientX: event.clientX, clientY: event.clientY, stackIds: shapeStackAt(event.clientX, event.clientY), inSelection: !shapeId && insideSelectionFrame(event.clientX, event.clientY), ...menuPointsAt(event.clientX, event.clientY, shapeId) });
        }
        return;
      }
      if (event.pointerType === "touch") {
        if (longPressFiredRef.current === event.pointerId) {
          // The menu opened on this press: lifting the finger is no tap that clears the selection.
          longPressFiredRef.current = null;
          touchEmptyTapRef.current = null;
        }
        const emptyTap = touchEmptyTapRef.current;
        if (emptyTap && emptyTap.pointerId === event.pointerId) {
          touchEmptyTapRef.current = null;
          if (!cancelled && touchPointersRef.current.size === 1 && Math.hypot(event.clientX - emptyTap.x, event.clientY - emptyTap.y) < 8) {
            // Locked Select multiple keeps the selection and its button; the other Select
            // multiple ends here on empty space, and a plain tap clears the selection.
            if (!touchMultiSelectActiveRef.current) {
              if (multiSelectRef.current) onMultiSelectEndRef.current?.();
              else handleEmptySpaceClickRef.current("touchTap");
            }
          }
        }
        touchPointersRef.current.delete(event.pointerId);
        if (touchPointersRef.current.size === 0) cameraTouchRef.current = false;
      }
      const slicerEmptyPress = slicerEmptyPressRef.current;
      if (slicerEmptyPress && slicerEmptyPress.pointerId === event.pointerId) {
        slicerEmptyPressRef.current = null;
        // A click on empty space that did not turn the view clears the selection, as a click there always did;
        // in Align that ends it too (#1340). The plate becomes Align's reference with Shift, which draws the box here.
        if (!cancelled && Math.hypot(event.clientX - slicerEmptyPress.x, event.clientY - slicerEmptyPress.y) < 5) {
          if (slicerEmptyPress.onClick) slicerEmptyPress.onClick();
          else if (multiSelectRef.current) onMultiSelectEndRef.current?.();
          else handleEmptySpaceClickRef.current("slicerClick");
        }
        return;
      }
      const state = threeRef.current;
      if (finishMoldOrSplitDragPointer({
        event,
        cancelled,
        moldDragRef,
        splitDragRef,
        isPointerHeld: (id) => pointersHeldRef.current.has(id),
        cancelActiveDrag: () => { cancelActiveDragRef.current(); },
        finishSplitHover: (clientX, clientY) => {
          setSplitDragReadout(null);
          setSplitHandleState(state && pickSplitPlaneHandle(state, clientX, clientY) ? "hover" : null);
        },
        enableControls: () => {
          if (state) state.controls.enabled = true;
        },
        onInteractionActiveChange,
      })) return;
      const transform = transformRef.current;
      if (transform) {
        // Another finger let go is no end of the handle drag (Antigravity, round 28).
        if (!pointerOwnsDrag(transform, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
        if (event.currentTarget.hasPointerCapture(transform.pointerId)) {
          event.currentTarget.releasePointerCapture(transform.pointerId);
        }
        if (cancelled) {
          cancelActiveDragRef.current();
          return;
        }
        // A handle that was drawn anew mid-drag lost its capture, so the release lands here while the overlay is still
        // there: the drag ends as the handle's own release would, an Alt copy included (#2825).
        if (transformOverlayRef.current) {
          finishTransformRef.current(event);
          return;
        }
        // The overlay is gone (Delete, ungroup) and no copy is made: the stand-in pictures go (#2403).
        transform.duplicate?.standIns.forEach((standIn) => standIn.removeFromParent());
        if (transform.duplicate && transform.hasMoved) {
          // The shapes that are left stood in for the copies: back to where they began (#2403).
          clearMoveDimensions();
          movingItems(transform).forEach((item) => onUpdateShape(item.id, {
            x: item.startShape.x, z: item.startShape.z, elevation: item.startShape.elevation,
            rotation: item.startShape.rotation, rotationX: item.startShape.rotationX, rotationZ: item.startShape.rotationZ,
          }));
        }
        setPinnedRotationWheelView(null);
        if (transform.kind === "lift") {
          setPinnedMeasureKey(getElevationMeasureKey(transformOverlayRef.current));
          settleLiftMoveDimension();
        } else if (transform.kind === "slide") {
          setPinnedMeasureKey(null);
          settleSlide();
        } else if (transform.kind === "height") {
          setPinnedMeasureKey(null);
          setHoverMeasureKey(null);
        }
        if (transform.kind === "lift" && transform.hasMoved) {
          suppressLiftEditAfterDrag();
        }
        if (transform.kind === "scale" && transform.hasMoved) {
          suppressCornerEditAfterDrag();
        }
        if ((transform.resizeSnap || transform.kind === "lift" || transform.kind === "height") && state) syncObjectSnapGuides(state, [], 0);
        transformRef.current = null;
        setActiveRotationWheel(false);
        setActiveTransformKind(null);
        setSegmentPaused(false);
        setRotationReadout(null);
        if (state) {
          setSelectionHelpersVisible(state, true);
          syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current);
          state.controls.enabled = true;
          state.needsRender = true;
        }
        onInteractionActiveChange?.(false);
        return;
      }

      const marquee = marqueeRef.current;
      if (marquee) {
        if (!pointerOwnsDrag(marquee, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
        if (event.currentTarget.hasPointerCapture(marquee.pointerId)) {
          event.currentTarget.releasePointerCapture(marquee.pointerId);
        }
        if (cancelled) {
          // A cancelled box selects nothing and clears nothing.
          cancelGestureForCamera();
          if (state) state.controls.enabled = true;
          return;
        }
        marqueeRef.current = null;
        setMarqueeFromState(null);
        if (marquee.hasMoved) {
          const rect = {
            left: Math.min(marquee.startX, marquee.currentX),
            right: Math.max(marquee.startX, marquee.currentX),
            top: Math.min(marquee.startY, marquee.currentY),
            bottom: Math.max(marquee.startY, marquee.currentY),
          };
          marquee.reverse = event.altKey;
          const selected = shapesInMarquee(rect, marqueeMode(workspaceRef.current.frameByDirection, marquee.startX, marquee.currentX, marquee.reverse) === "enclose");
          if (marquee.additive) {
            // Shift turns each body in the box around, as a Shift click does
            // for one: what was selected leaves the selection, the rest joins.
            const boxed = new Set(selected);
            const current = selectedIdsRef.current;
            onSelectShape([
              ...current.filter((id) => !boxed.has(id)),
              ...selected.filter((id) => !current.includes(id)),
            ]);
          } else {
            onSelectShape(selected);
          }
        } else if (alignModeRef.current && marquee.additive) {
          // Shift-click on empty space in Align: the plate becomes the reference, a second one lets it go.
          // A plain click there clears the selection and so ends Align, as people expect (#1340).
          onAlignAnchorChange(ALIGN_PLATE_ID);
        } else if (!marquee.additive) {
          handleEmptySpaceClickRef.current("click");
        }
        if (state) {
          state.controls.enabled = true;
        }
        onInteractionActiveChange?.(false);
        return;
      }

      const drag = dragRef.current;
      if (!drag) {
        return;
      }
      // Another pointer let go while the one moving the bodies is still down: the move goes on (Antigravity, round 29).
      if (!pointerOwnsDrag(drag, event.pointerId, (id) => pointersHeldRef.current.has(id))) return;
      // A move begun by another finger that never came back up here is no move of this one: letting it end
      // would write its start places over whatever happened since, such as a body set down on a face (#619).
      if (drag.pointerId !== event.pointerId) {
        cancelGestureForCamera();
        if (state) state.controls.enabled = true;
        return;
      }

      if (event.currentTarget.hasPointerCapture(drag.pointerId)) {
        event.currentTarget.releasePointerCapture(drag.pointerId);
      }
      if (cancelled) {
        // A cancelled move puts the bodies back where they were, as Esc does (Antigravity, round 28).
        onCancelInteraction?.();
        cancelGestureForCamera();
        if (state) state.controls.enabled = true;
        return;
      }

      if (state) syncObjectSnapGuides(state, [], 0);
      let movedShape = false;
      if (drag.duplicate) {
        drag.duplicate.standIns.forEach((standIn) => standIn.removeFromParent());
        const first = drag.items[0];
        const delta = {
          dx: first.nextX - first.startX,
          dz: first.nextZ - first.startZ,
          delevation: first.nextElevation - first.startElevation,
        };
        // The shapes stood in for their copies; put them back where they belong.
        drag.items.forEach((item) => {
          if (item.visual && item.hadPreviewSimplified) {
            setComplexEdgeVisibility(item.visual, true);
          }
          item.nextX = item.startX;
          item.nextZ = item.startZ;
          item.nextElevation = item.startElevation;
          if (state) applyDragItemPreview(state, item);
        });
        if (delta.dx !== 0 || delta.dz !== 0 || delta.delevation !== 0) {
          movedShape = true;
          onDuplicateShapesMoved?.(drag.items.map((item) => item.id), delta);
        }
      }
      else drag.items.forEach((item) => {
        if (item.visual && item.hadPreviewSimplified) {
          setComplexEdgeVisibility(item.visual, true);
        }
        if (item.follows) return;
        const shape = shapesRef.current.find((entry) => entry.id === item.id);
        if (shape && (shape.x !== item.nextX || shape.z !== item.nextZ || (shape.elevation ?? 0) !== item.nextElevation)) {
          movedShape = true;
          onUpdateShape(item.id, { x: item.nextX, z: item.nextZ, elevation: item.nextElevation });
        }
      });

      if (!movedShape && drag.toggleOnClick) onSelectShape(drag.primaryId, "toggle");
      // A click between the parts of a group clears the selection, as on empty space anywhere.
      if (drag.onEmptySpace && !drag.started) handleEmptySpaceClickRef.current("groupGapClick");

      const moveDimensionSession = moveDimensionSessionRef.current;
      // The distance moved is shown at the shape that moved; after a copy there is none.
      if (movedShape && moveDimensionSession && !drag.duplicate) {
        moveDimensionSession.active = false;
      } else {
        clearMoveDimensions();
      }
      dragRef.current = null;
      setBodyDragAxisLock(null);
      setSegmentPaused(false);
      if (state) {
        if (drag.started) {
          syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current);
        }
        syncMoveDimensionOverlay(
          state,
          moveDimensionSessionRef.current,
          moveDimensionOverlayRef,
          setMoveDimensionOverlay,
          workspaceRef.current.accuracy,
          resolvedThemeRef.current,
        );
        state.controls.enabled = true;
        state.needsRender = true;
      }
      onInteractionActiveChange?.(false);
    },
    [cancelGestureForCamera, clearMoveDimensions, onAlignAnchorChange, onCancelInteraction, onDuplicateShapesMoved, onInteractionActiveChange, onSelectShape, onUpdateShape, rememberResizeAnchor, setMarqueeFromState, settleSlide, shapesInMarquee, suppressCornerEditAfterDrag, suppressLiftEditAfterDrag, onShapeContextMenu, pickShape, shapeStackAt, menuPointsAt, insideSelectionFrame],
  );
  finishDragRef.current = finishDrag;

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (splitActiveRef.current || tapeMoveModeRef.current) return;
      const myShapeId = event.dataTransfer.getData("application/x-layerling-my-shape");
      if (myShapeId) {
        const point = toPlacementWorkplanePoint(event.clientX, event.clientY);
        onDropMyShape?.(myShapeId, point ?? placementWorkplaneRef.current.origin);
        return;
      }
      const raw = event.dataTransfer.getData("application/x-layerling-shape");
      if (!raw) {
        // Files from the computer are imported as the import window's drop zone does (Antigravity, round 21).
        const files = Array.from(event.dataTransfer.files ?? []);
        if (files.length) onDropFiles?.(files);
        return;
      }

      const asset = parseDroppedShapeAsset(raw);
      if (!asset) {
        return;
      }
      // On a body the shape lies on the face under the pointer, in its middle; with Alt where it was let go (#823).
      const surface = pickPlacementSurface(event.clientX, event.clientY, false, undefined, event.altKey ? false : "always");
      if (surface) {
        onAddShape(asset, surface.workplane.origin, surface.workplane);
        return;
      }
      const point = toPlacementWorkplanePoint(event.clientX, event.clientY);
      onAddShape(asset, point ?? placementWorkplaneRef.current.origin);
    },
    [onAddShape, onDropFiles, onDropMyShape, pickPlacementSurface, toPlacementWorkplanePoint],
  );

  /** Zooms to the selection; false when there is none to look at. */
  const focusSelection = useCallback((): boolean => {
    const state = threeRef.current;
    if (!state) return false;
    // The real selection, not renderSelectionIds: the workplane and edge tools hide
    // the outline while they are open, but the objects are still what to look at.
    const bounds = selectionBounds(state, selectedIdsRef.current);
    if (!bounds) return false;
    frameBounds(state, bounds);
    syncViewCube(state, viewCubeRef.current);
    return true;
  }, []);

  const resetView = useCallback(() => {
    letGoOfHeldView();
    const state = threeRef.current;
    if (state) {
      resetCamera(state);
      state.needsRender = true;
    }
  }, [letGoOfHeldView]);

  // A tag card's Back (tagBack.ts) shows the selected tag turned over, as a page of a book is turned, about its own
  // middle; its Front shows it as it is again. Only the tag turns: the plate and the camera stay, and so does the tag.
  const showTagSide = useCallback((side: "front" | "back") => {
    turnTagsShown(threeRef.current, side === "back" ? selectedIdsRef.current : []);
  }, []);

  // A view button holds the view to its side (viewLock.ts); pressed again on the side it holds, it goes back.
  const setViewCubeFace = useCallback((face: ViewCubeFace) => {
    const state = threeRef.current;
    if (!state) {
      return;
    }
    if (!workspaceRef.current.viewCubeSideLock) {
      if (heldViewRef.current) letGoOfHeldView();
      setCameraToViewFace(state, face);
      syncViewCube(state, viewCubeRef.current);
      return;
    }
    if (heldViewRef.current?.face === face) {
      goBackFromHold();
      return;
    }
    heldViewRef.current = holdView(state, heldViewRef.current, face);
    setViewHeld(true);
    syncViewCube(state, viewCubeRef.current);
    setOrthographicView(state.camera instanceof THREE.OrthographicCamera);
  }, [goBackFromHold, letGoOfHeldView]);

  const zoomCamera = useCallback((scale: number) => {
    const state = threeRef.current;
    if (!state) {
      return;
    }
    stopCameraTurn(state);

    // The middle of the open part, which the lens shift puts left of the canvas's own middle (viewCentre.ts).
    if (zoomDistanceScale(scale) < 1) movePivotToDepthUnder(state, -cameraRightInset(state.camera) / Math.max(1, state.renderer.domElement.clientWidth), 0);
    zoomCameraBy(state, scale);
  }, []);

  const toggleSecondView = useCallback(() => {
    if (secondViewWindow) {
      setSecondViewWindow(null);
      return;
    }
    setSecondViewWindow(openSecondViewWindow());
  }, [secondViewWindow]);
  const closeSecondView = useCallback(() => setSecondViewWindow(null), []);
  // The window opens in the click, its code comes after (Antigravity round 22). Put away or left while that code is
  // still on its way, nothing in the window would close it, so it is closed here; once the code is there, the window
  // closes itself first and keeps its place (SecondViewWindow's own timer runs before the second turn of this one).
  // Set up again at once (React runs effects twice in development), the close that was on its way is called off.
  const secondViewCloseRef = useRef<{ popup: Window; timer: number } | null>(null);
  useEffect(() => {
    const pending = secondViewCloseRef.current;
    if (pending && pending.popup === secondViewWindow) {
      window.clearTimeout(pending.timer);
      secondViewCloseRef.current = null;
    }
    if (!secondViewWindow) return;
    const popup = secondViewWindow;
    return () => {
      const close = { popup, timer: 0 };
      secondViewCloseRef.current = close;
      close.timer = window.setTimeout(() => {
        close.timer = window.setTimeout(() => {
          if (secondViewCloseRef.current === close) secondViewCloseRef.current = null;
          if (!popup.closed) popup.close();
        });
      });
    };
  }, [secondViewWindow]);
  const getSelectedIds = useCallback(() => selectedIdsRef.current, []);

  const toggleProjection = useCallback(() => {
    const state = threeRef.current;
    if (!state) {
      return;
    }
    toggleCameraProjection(state);
    // Switched by hand while a view is held: letting go leaves the projection as it is then.
    if (heldViewRef.current) heldViewRef.current = { ...heldViewRef.current, flattened: false };
    // The button reads its state from the camera that is actually in the
    // scene, so the keyboard shortcut and the button can never disagree.
    setOrthographicView(state.camera instanceof THREE.OrthographicCamera);
  }, []);

  const togglePlacementWorkplane = useCallback(() => {
    if (splitActiveRef.current) return;
    setTapeToolsOpen(false);
    setTapeActive(false);
    leaveTapeSubModes();
    onToggleWorkplaneTool();
  }, [onToggleWorkplaneTool, setTapeActive]);

  const toggleFaceSketchTool = useCallback(() => {
    if (splitActiveRef.current) return;
    setTapeToolsOpen(false);
    setTapeActive(false);
    leaveTapeSubModes();
    onToggleFaceSketchTool?.();
  }, [onToggleFaceSketchTool, setTapeActive]);

  const resetPlacementWorkplane = useCallback(() => {
    // Not while splitting or in the History view (split active, pick only): the live workplane would change and,
    // in the History view, a new step would cut off the redo steps (Antigravity round 32).
    if (splitActiveRef.current) return;
    onSetPlacementWorkplane(horizontalPlacementWorkplane(), "base");
    if (workplaneModeRef.current) onWorkplaneModeChange(false);
  }, [onSetPlacementWorkplane, onWorkplaneModeChange]);
  const setPlacementWorkplaneAtSelection = useCallback(() => {
    if (splitActiveRef.current || selectedIdsRef.current.length !== 1) return false;
    const shape = shapesRef.current.find((entry) => entry.id === selectedIdsRef.current[0] && !entry.hidden);
    if (!shape) return false;
    const quaternion = quaternionForShape(shape);
    const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion).normalize();
    const tangent = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion).normalize();
    const origin = shapeCenter(shape).addScaledVector(normal, shape.height / 2);
    onSetPlacementWorkplane(snapPlacementWorkplaneOrigin(
      placementWorkplaneFromSurface(
        { x: origin.x, y: origin.y, z: origin.z },
        { x: normal.x, y: normal.y, z: normal.z },
        { x: tangent.x, y: tangent.y, z: tangent.z },
      ),
      snapStep(snapRef.current),
    ), "shape");
    onWorkplaneModeChange(false);
    return true;
  }, [onSetPlacementWorkplane, onWorkplaneModeChange]);

  const toggleTapeTools = useCallback(() => {
    if (splitActiveRef.current) return;
    const next = !tapeToolsOpen;
    setTapeToolsOpen(next);
    if (next) {
      setSectionViewOpen(false);
      setProtractorActive(false);
    }
    // Opening it measures at once, like the protractor: first point, second point, done (#1768).
    const measuring = next && tapeMenuOpensMeasuring(tapeModelRef.current);
    setTapeActive(measuring);
    leaveTapeSubModes();
    if (next) {
      onWorkplaneModeChange(false);
    }
    if (measuring) onCancelCruise?.();
  }, [onCancelCruise, onWorkplaneModeChange, tapeToolsOpen, setProtractorActive, setTapeActive]);

  const activateTapeAdd = useCallback(() => {
    if (splitActiveRef.current) return;
    // A second click puts the tool down and leaves the menu open, to select or move a body in between (#1768).
    if (!tapeAddAfterClick(tapeModeRef.current)) {
      setTapeActive(false);
      return;
    }
    setTapeHidden(false);
    leaveTapeSubModes();
    setTapeActive(true);
    onWorkplaneModeChange(false);
    onCancelCruise?.();
  }, [onCancelCruise, onWorkplaneModeChange, setTapeActive, setTapeHidden]);

  const toggleTapeHidden = useCallback(() => {
    // Leaving a tool that works on the measurements first, so nothing is left half-set on hidden ones.
    setTapeActive(false);
    leaveTapeSubModes();
    setTapeHidden(!tapeModelRef.current.hidden);
  }, [setTapeActive, setTapeHidden]);

  const toggleTapeElements = useCallback(() => {
    const next = !tapeElementsRef.current;
    tapeElementsRef.current = next;
    setTapeElements(next);
    writeTapeElements(next);
    tapeElementStartRef.current = null;
    storeTapeModel({ ...tapeModelRef.current, elements: next, startPointId: null, startEdge: null, startNormal: null, hover: null, startElement: null, hoverElement: null });
  }, [storeTapeModel]);

  const toggleTapeWholeEdges = useCallback(() => {
    const next = !tapeWholeEdgesRef.current;
    tapeWholeEdgesRef.current = next;
    setTapeWholeEdges(next);
    writeTapeWholeEdges(next);
  }, []);

  const activateTapeDelete = useCallback(() => {
    if (splitActiveRef.current) return;
    setTapeHidden(false);
    setTapeActive(false);
    leaveTapeSubModes();
    tapeDeleteModeRef.current = true;
    setTapeDeleteMode(true);
    onWorkplaneModeChange(false);
    onCancelCruise?.();
  }, [onCancelCruise, onWorkplaneModeChange, setTapeActive, setTapeHidden]);

  const activateTapeMove = useCallback(() => {
    if (splitActiveRef.current) return;
    setTapeHidden(false);
    setTapeActive(false);
    leaveTapeSubModes();
    tapeMoveModeRef.current = true;
    setTapeMoveMode(true);
    onWorkplaneModeChange(false);
    onCancelCruise?.();
    onSelectShape(null);
  }, [onCancelCruise, onSelectShape, onWorkplaneModeChange, setTapeActive, setTapeHidden]);

  const activateTapeBar = useCallback(() => {
    if (splitActiveRef.current) return;
    if (tapeBarModeRef.current) {
      leaveTapeSubModes();
      return;
    }
    // Nothing measured yet: measuring comes first, so the length is seen before the bar is made.
    if (tapeModelRef.current.segments.length === 0) {
      if (!tapeModeRef.current) activateTapeAdd();
      onNotice?.(t("camera.tapeBarMeasureFirst"));
      return;
    }
    setTapeHidden(false);
    setTapeActive(false);
    leaveTapeSubModes();
    const diameter = readBarDiameter();
    tapeBarRef.current.diameter = diameter;
    setTapeBarDiameter(diameter);
    tapeBarModeRef.current = true;
    setTapeBarMode(true);
    onWorkplaneModeChange(false);
    onCancelCruise?.();
  }, [activateTapeAdd, onCancelCruise, onNotice, onWorkplaneModeChange, setTapeActive, setTapeHidden]);

  /** The command search's way in: the tape measure opened with the button, where its fields are, and the button pressed. */
  const openTapeBar = useCallback(() => {
    if (splitActiveRef.current) return;
    setCameraControlsCollapsed(false);
    setMeasureBarCollapsed(false);
    setTapeToolsOpen(true);
    setSectionViewOpen(false);
    setProtractorActive(false);
    if (!tapeBarModeRef.current) activateTapeBar();
  }, [activateTapeBar, setProtractorActive]);

  /** Puts the measuring tools down, when the bar they stand in is folded or left out. */
  const closeMeasureTools = useCallback(() => {
    setTapeToolsOpen(false);
    setSectionViewOpen(false);
    setTapeActive(false);
    leaveTapeSubModes();
    tapePointDragRef.current = null;
    setProtractorActive(false);
  }, [setProtractorActive, setTapeActive]);

  const collapseCameraControls = useCallback(() => {
    setCameraControlsCollapsed(true);
    if (!viewBars.measureBar) closeMeasureTools();
  }, [closeMeasureTools, viewBars.measureBar]);

  const collapseMeasureBar = useCallback(() => {
    setMeasureBarCollapsed(true);
    closeMeasureTools();
  }, [closeMeasureTools]);

  // Neither bar there for the measuring tools: none of them stays in hand without a button to put it down.
  // A measuring tool or the section view taken out of the view bar in the settings goes the same way (Discussion #2645),
  // each one when its own button goes, without putting down the others.
  const tapeShown = viewBars.measureBar || (viewBars.viewBar && !viewBarHidden.has("tape"));
  const cornerRulerShown = viewBars.measureBar || (viewBars.viewBar && !viewBarHidden.has("cornerRuler"));
  const protractorShown = viewBars.measureBar || (viewBars.viewBar && !viewBarHidden.has("protractor"));
  const sectionShown = viewBars.viewBar ? !viewBarHidden.has("section") : viewBars.measureBar;
  useEffect(() => {
    if (tapeShown) return;
    setTapeToolsOpen(false);
    setTapeActive(false);
    leaveTapeSubModes();
    tapePointDragRef.current = null;
  }, [setTapeActive, tapeShown]);
  useEffect(() => {
    if (cornerRulerShown) return;
    cornerRulerModeRef.current = false;
    setCornerRulerMode(false);
  }, [cornerRulerShown]);
  useEffect(() => {
    if (protractorShown) return;
    setProtractorActive(false);
  }, [protractorShown, setProtractorActive]);
  useEffect(() => {
    if (sectionShown) return;
    setSectionMeasureMode(false);
    setSectionViewOpen(false);
    setSectionSettings((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
  }, [sectionShown]);

  // A folded view bar opened by the mouse over its arrow folds again when the mouse leaves it, unless a tool of it is in use (#1552).
  const cameraBarPeek = useCameraBarPeek({
    enabled: workspace.viewBarOpensOnHover,
    collapsed: cameraControlsCollapsed,
    onOpen: () => setCameraControlsCollapsed(false),
    onFold: () => setCameraControlsCollapsed(true),
    keepOpen: () => cameraBarMove.dragging || (!viewBars.measureBar && (tapeModeRef.current || protractorOpenRef.current || tapeToolsOpen || sectionViewOpen)),
  });

  // Switch the view bar to two columns only when its real one-column height does not fit in the work area (Discussion #2645).
  const viewBarLayoutKey = [
    viewBars.measureBar ? "m" : "",
    touchDevice ? "t" : "",
    secondViewSupported ? "2" : "",
    onNoteTool && onToggleNotes ? "n" : "",
    workplaneButtonsShown ? "w" : "",
    placementWorkplaneIsBase(placementWorkplane) ? "b" : "f",
    ...[...viewBarHidden].sort(),
  ].join(",");
  useViewBarTwoColumns(cameraBarMove.panelRef, viewBars.viewBar && !cameraControlsCollapsed, viewBarLayoutKey);

  const syncSectionClippingState = useCallback((settings: SectionPlaneSettings) => {
    const state = threeRef.current;
    if (!state) return;

    if (!settings.enabled) {
      if (state.sectionPlane) {
        applySectionClipping(state, null);
      }
      updateSectionPlaneHelper(state, settings, workspaceRef.current);
      return;
    }

    const { normal, constant } = computeSectionPlaneVector(settings);
    if (!state.sectionPlane) {
      const plane = new THREE.Plane(new THREE.Vector3(normal.x, normal.y, normal.z), constant);
      applySectionClipping(state, plane);
    } else {
      state.sectionPlane.normal.set(normal.x, normal.y, normal.z);
      state.sectionPlane.constant = constant;
      applySectionClipping(state, state.sectionPlane);
    }
    updateSectionPlaneHelper(state, settings, workspaceRef.current);
  }, []);

  useEffect(() => {
    if (layerViewRef.current) return;
    syncSectionClippingState(sectionSettings);
  }, [sectionSettings, syncSectionClippingState]);

  // The layer view of the layer check: the section view's plane cuts the bodies at the layer's top while it is open, and
  // the section view's own settings come back when it closes, as does the camera.
  const layerViewOpen = Boolean(layerView);
  const layerViewOpenRef = useRef(layerViewOpen);
  layerViewOpenRef.current = layerViewOpen;
  const layerViewRef = useRef(layerView);
  layerViewRef.current = layerView;
  useEffect(() => {
    const state = threeRef.current;
    if (!state) return;
    if (!layerView) return;
    const plane = state.sectionPlane ?? new THREE.Plane();
    plane.normal.set(0, -1, 0);
    plane.constant = layerView.top + 1e-4;
    applySectionClipping(state, plane);
    // The section view's cut face stays where its own plane was, uncut by the layer's (Antigravity, round 31): hidden
    // while the layer view is open, back when it closes and the section view's plane is back.
    if (state.sectionCapGroup) state.sectionCapGroup.visible = false;
    syncLayerViewOverlay(state, layerView);
  }, [layerView]);
  useEffect(() => {
    const state = threeRef.current;
    if (!state || !layerViewOpen) return;
    saveLayerViewCamera(state);
    const held = heldViewRef.current;
    return () => {
      syncLayerViewOverlay(state, null);
      if (state.sectionCapGroup) state.sectionCapGroup.visible = true;
      syncSectionClippingState(sectionSettingsRef.current);
      // Taken down with the whole view, there is no camera left to put back.
      if (threeRef.current !== state) return;
      // A view held to one side meanwhile is let go; the one held before is held again.
      const heldAnew = heldViewRef.current !== held;
      if (heldAnew) letGoOfHeldView();
      restoreLayerViewCamera(state);
      if (heldAnew && held) {
        heldViewRef.current = held;
        setViewHeld(true);
        state.controls.enableRotate = false;
      }
      setOrthographicView(state.camera instanceof THREE.OrthographicCamera);
      syncViewCube(state, viewCubeRef.current);
    };
  }, [layerViewOpen, letGoOfHeldView, syncSectionClippingState]);
  // After the effect above, which keeps the camera to go back to.
  useLayerViewFocus(threeRef, viewCubeRef, layerView);

  useEffect(() => {
    if (!sectionFineDraggingRef.current) setSectionFineAnchor(sectionSettings.offset);
  }, [sectionSettings.offset]);

  const toggleSectionView = useCallback(() => {
    setSectionViewOpen((current) => {
      const next = !current;
      if (next) {
        setTapeToolsOpen(false);
        if (!sectionSettingsRef.current.enabled) {
          const settings = sectionSettingsRef.current;
          const frame = settings.orientation === "view" && settings.followView !== false ? sectionFrameForOrientationRef.current("view") ?? settings.frame : settings.frame;
          const bounds = sectionBoundsFor(shapesRef.current, { ...settings, frame }, workspaceRef.current.width, workspaceRef.current.depth);
          setSectionSettings((prev) => ({
            ...prev,
            frame,
            enabled: true,
            offset: bounds.center,
          }));
        }
      } else {
        // The button closes its open panel and turns the cut off with it, as an off switch would; the X and Esc only
        // hide the panel and keep the cut (#1101).
        setSectionSettings((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
      }
      return next;
    });
  }, []);

  const handleToggleSectionEnabled = useCallback((enabled: boolean) => {
    setSectionSettings((prev) => {
      const liveFrame = enabled && prev.orientation === "view" && prev.followView !== false
        ? sectionFrameForOrientationRef.current("view", prev.moveWithCamera === true) ?? prev.frame
        : prev.frame;
      const next: SectionPlaneSettings = { ...prev, enabled, frame: liveFrame };
      if (enabled && prev.offset === 0) {
        const bounds = sectionBoundsFor(shapesRef.current, next, workspaceRef.current.width, workspaceRef.current.depth);
        next.offset = bounds.center;
      } else if (enabled && prev.orientation === "view" && prev.followView !== false && prev.moveWithCamera !== true && prev.frame && liveFrame && liveFrame !== prev.frame) {
        next.offset = sectionOffsetInFrame(prev.axis, prev.offset, prev.frame, liveFrame);
      }
      return next;
    });
  }, []);

  const handleSelectSectionAxis = useCallback((axis: SectionPlaneAxis) => {
    const bounds = sectionBoundsFor(shapesRef.current, { ...sectionSettingsRef.current, axis }, workspaceRef.current.width, workspaceRef.current.depth);
    setSectionSettings((prev) => ({
      ...prev,
      axis,
      offset: bounds.center,
    }));
  }, []);

  const handleToggleSectionFlip = useCallback(() => {
    setSectionSettings((prev) => ({
      ...prev,
      flipped: !prev.flipped,
    }));
  }, []);

  const handleSectionOffsetChange = useCallback((offset: number) => {
    setSectionSettings((prev) => ({
      ...prev,
      offset,
    }));
  }, []);

  const handleResetSectionToCenter = useCallback(() => {
    const bounds = sectionBoundsFor(shapesRef.current, sectionSettingsRef.current, workspaceRef.current.width, workspaceRef.current.depth);
    setSectionSettings((prev) => ({
      ...prev,
      offset: bounds.center,
    }));
  }, []);

  const handleToggleShowSectionPlane = useCallback((showPlane: boolean) => {
    setSectionSettings((prev) => ({
      ...prev,
      showPlane,
    }));
  }, []);

  // What the axes are measured along (#644): the workplane's frame as it is now, or the view at this moment;
  // null for the design's own axes, or when the view is not there yet.
  const sectionFrameForOrientation = (orientation: SectionOrientation, withCamera = sectionSettingsRef.current.moveWithCamera === true): SectionFrame | null => {
    if (orientation === "workplane") return sectionFrameFromWorkplane(placementWorkplaneRef.current);
    if (orientation !== "view") return null;
    const state = threeRef.current;
    if (!state) return null;
    const forward = state.camera.getWorldDirection(new THREE.Vector3());
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(state.camera.quaternion);
    // Measured from the middle of the design, not from the point the view turns about: zooming to the pointer moves
    // that point, and an orbit then swung the cut round it, out of the design. Moving with the
    // camera, from the camera itself: the offset is then the cut's distance in front of it, as in Blender.
    const { x, y, z } = withCamera ? sectionCameraPosition(state) : sectionDesignMiddle(shapesRef.current) ?? state.controls.target;
    const frame = sectionFrameFromView({ x, y, z }, { x: forward.x, y: forward.y, z: forward.z }, { x: right.x, y: right.y, z: right.z });
    return withCamera ? sectionFrameOfCamera(frame) : frame;
  };
  const sectionFrameForOrientationRef = useRef(sectionFrameForOrientation);
  sectionFrameForOrientationRef.current = sectionFrameForOrientation;
  /** The cut on the view as the view is now; null while it need not change. */
  const sectionTurnedWithView = (): SectionPlaneSettings | null => {
    const prev = sectionSettingsRef.current;
    if (!prev.enabled || prev.orientation !== "view" || prev.followView === false) return null;
    const frame = sectionFrameForOrientationRef.current("view");
    if (!frame) return null;
    const before = prev.frame;
    const apart = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.abs(a.x - b.x) > 1e-7 || Math.abs(a.y - b.y) > 1e-7 || Math.abs(a.z - b.z) > 1e-7;
    const turned = !before || apart(before.xAxis, frame.xAxis) || apart(before.yAxis, frame.yAxis) || apart(before.zAxis, frame.zAxis);
    // Moving with the camera the cut keeps its distance in front of it, through zooming and panning as well: only a
    // camera that has not moved at all leaves it alone.
    if (prev.moveWithCamera === true) return turned || apart(before!.origin, frame.origin) ? { ...prev, frame } : null;
    // The controls report every zoom and pan step too. Those leave the plane where it is: with the axes as they
    // were, the frame and offset kept already say the same plane, and the whole viewport need not draw again.
    if (!turned) return null;
    return { ...prev, frame, offset: before ? sectionOffsetInFrame(prev.axis, prev.offset, before, frame) : prev.offset };
  };
  const sectionTurnedWithViewRef = useRef(sectionTurnedWithView);
  sectionTurnedWithViewRef.current = sectionTurnedWithView;
  // For a picture taken in the same breath as the view was turned, before the next frame. The cut face is cut anew in
  // the background: the picture waits for it, also when the cut was turned or moved a moment before, or the face of
  // the old cut stood in the air. No longer than the cut is wanted: switched off, or turned on again, it goes on.
  syncViewSectionNowRef.current = () => {
    if (layerViewOpenRef.current) return null;
    if (!sectionSettingsRef.current.enabled) {
      // Switched off in the same breath: the picture shows the whole model, not the cut that was.
      syncSectionClippingState(sectionSettingsRef.current);
      return null;
    }
    const next = sectionTurnedWithViewRef.current();
    if (next) {
      sectionSettingsRef.current = next;
      setSectionSettings(next);
    }
    const now = sectionSettingsRef.current;
    syncSectionClippingState(now);
    if (!sectionBodiesRef.current || sectionCutFaceRef.current === "open") return null;
    const face = sectionCapRunnerRef.current?.settle({ axis: now.axis, offset: now.offset, frame: now.frame ?? null, shapes: shapesRef.current, cutFace: sectionCutFaceRef.current });
    if (!face) return null;
    let timer = 0;
    const longEnough = new Promise<void>((resolve) => { timer = window.setTimeout(resolve, SECTION_FACE_WAIT_MS); });
    return Promise.race([face, longEnough]).finally(() => window.clearTimeout(timer));
  };

  // Choosing the workplane or the view starts across its height - parallel to the workplane, or facing the
  // screen - in the middle of the design; choosing the view again takes the view as it is now.
  const handleSelectSectionOrientation = useCallback((wanted: SectionOrientation) => {
    const frame = sectionFrameForOrientationRef.current(wanted);
    const orientation: SectionOrientation = wanted !== "world" && !frame ? "world" : wanted;
    const prev = sectionSettingsRef.current;
    const axis: SectionPlaneAxis = orientation === "world" ? (prev.orientation ?? "world") === "world" ? prev.axis : "x" : "y";
    const bounds = sectionBoundsFor(shapesRef.current, { orientation, frame, axis, moveWithCamera: prev.moveWithCamera }, workspaceRef.current.width, workspaceRef.current.depth);
    const next: SectionPlaneSettings = { ...prev, enabled: true, orientation, frame, axis, offset: bounds.center };
    sectionSettingsRef.current = next;
    setSectionSettings(next);
  }, []);

  // On the workplane the plane moves with it: the offset still counts from the workplane.
  useEffect(() => {
    const prev = sectionSettingsRef.current;
    if (prev.orientation !== "workplane") return;
    const frame = sectionFrameFromWorkplane(placementWorkplane);
    if (!frame) return;
    const next = { ...prev, frame };
    sectionSettingsRef.current = next;
    setSectionSettings(next);
  }, [placementWorkplane]);

  // On the view the plane turns with the camera, once per frame, unless it is held. It stays where it is in the
  // design: zooming to the pointer or panning moves the point the view turns about, not the cut.
  const sectionFollowsView = !layerViewOpen && sectionSettings.enabled && sectionSettings.orientation === "view" && sectionSettings.followView !== false;
  useEffect(() => {
    const controls = threeRef.current?.controls;
    if (!sectionFollowsView || !controls) return;
    let raf = 0;
    const follow = () => {
      raf = 0;
      const next = sectionTurnedWithViewRef.current();
      if (!next) return;
      sectionSettingsRef.current = next;
      setSectionSettings(next);
    };
    // Switched back on after turning a held plane: it faces the screen again at once.
    follow();
    const onChange = () => {
      if (!raf) raf = requestAnimationFrame(follow);
    };
    controls.addEventListener("change", onChange);
    return () => {
      controls.removeEventListener("change", onChange);
      cancelAnimationFrame(raf);
    };
  }, [sectionFollowsView]);

  // Moving with the camera or staying in the design: the cut stays where it is at the switch, only
  // what its position counts from changes.
  const handleSectionMoveWithCamera = useCallback((moveWithCamera: boolean) => {
    const prev = sectionSettingsRef.current;
    const frame = sectionFrameForOrientationRef.current("view", moveWithCamera);
    const next: SectionPlaneSettings = frame && prev.frame
      ? { ...prev, moveWithCamera, frame, offset: sectionOffsetInFrame(prev.axis, prev.offset, prev.frame, frame) }
      : { ...prev, moveWithCamera };
    sectionSettingsRef.current = next;
    setSectionSettings(next);
  }, []);

  // [ and ] move the cut a step deeper or back while it is on, Shift ten steps; Alt and the wheel over the view do the
  // same, the wheel up deeper as zooming in is. The panel need not be open. The paint brush keeps
  // [ and ] while it is out.
  useEffect(() => {
    const active = () => {
      const paint = paintPickRef.current;
      return sectionSettingsRef.current.enabled && !layerViewOpenRef.current && !(paint && (paint.mode === "brush" || paint.mode === "circle" || paint.mode === "smooth"));
    };
    const step = (direction: 1 | -1, millimetres: number) => {
      const prev = sectionSettingsRef.current;
      const next = { ...prev, offset: sectionOffsetStepped(prev, direction, millimetres) };
      sectionSettingsRef.current = next;
      setSectionSettings(next);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      // Shift turns [ and ] into { and } on most keyboards. AltGr, which writes them on German keyboards, comes as Ctrl+Alt.
      const deeper = event.key === "]" || event.key === "}";
      if ((!deeper && event.key !== "[" && event.key !== "{") || (event.ctrlKey && !event.altKey) || event.metaKey) return;
      if (!active() || (isTypingTarget(event.target) && !isNonTextControl(event.target)) || editorEditKeysHeld()) return;
      event.preventDefault();
      step(deeper ? 1 : -1, SECTION_DEPTH_STEP_MM * (event.shiftKey || event.key === "{" || event.key === "}" ? 10 : 1));
    };
    // A mouse notch is one step; a trackpad's small steps are added up to one.
    let gathered = 0;
    const onWheel = (event: WheelEvent) => {
      const state = threeRef.current;
      // A held body or handle has taken the wheel for the drag already.
      if (!state || event.defaultPrevented || !event.altKey || event.ctrlKey || event.metaKey || !active() || editorEditKeysHeld()) return;
      // Interactive Help explains and changes nothing: it holds [ and ] back, and the wheel does no more there (audit gp33-125).
      if (document.body.classList.contains("help-mode")) return;
      if (!(event.target instanceof Node) || !state.renderer.domElement.parentElement?.contains(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // Shift turns the wheel sideways in some browsers.
      const delta = (event.deltaY || event.deltaX) * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 400 : 1);
      if (Math.abs(delta) >= 40) gathered = 0;
      else {
        gathered += delta;
        if (Math.abs(gathered) < 40) return;
        gathered = 0;
      }
      step(delta < 0 ? 1 : -1, SECTION_DEPTH_STEP_MM * (event.shiftKey ? 10 : 1));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel, { capture: true });
    };
  }, []);

  // MCP: the same rules as the buttons - a new axis, switching on from the
  // start position or `center` put the plane in the middle of the design,
  // unless an offset is given.
  useEffect(() => {
    window.layerlingSectionView = (patch) => {
      const current = sectionSettingsRef.current;
      const currentOrientation = current.orientation ?? "world";
      const orientation = patch.orientation ?? currentOrientation;
      // A new orientation takes its frame now; the view's is the view at this moment, as the button takes it.
      const moveWithCamera = (patch.moveWithCamera ?? current.moveWithCamera) === true;
      const nextEnabled = patch.enabled ?? current.enabled;
      const nextFollowView = patch.followView ?? current.followView;
      const sameView = orientation === "view" && patch.orientation === undefined;
      let frame = orientation === currentOrientation && orientation !== "view" || sameView
        ? current.frame ?? null
        : sectionFrameForOrientationRef.current(orientation, moveWithCamera);
      // Switched to or from moving with the camera on the same view: the cut is measured from a new place and stays
      // where it is. A held cut keeps the direction it was taken in.
      let measuredAnew = false;
      if (sameView && moveWithCamera !== (current.moveWithCamera === true) && current.frame) {
        const moved = sectionFrameForOrientationRef.current("view", moveWithCamera);
        if (moved) {
          frame = nextFollowView === false ? { ...current.frame, origin: moved.origin } : moved;
          measuredAnew = true;
        }
      } else if (sameView && nextEnabled && nextFollowView !== false) {
        // Re-enabling, following again, or reading back right after an orbit takes the live view frame synchronously.
        const live = sectionFrameForOrientationRef.current("view", moveWithCamera);
        if (live) {
          const at = current.frame;
          const vecDiff = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
            Math.abs(a.x - b.x) > 1e-7 || Math.abs(a.y - b.y) > 1e-7 || Math.abs(a.z - b.z) > 1e-7;
          const changed = !at
            || (moveWithCamera && vecDiff(at.origin, live.origin))
            || vecDiff(at.xAxis, live.xAxis) || vecDiff(at.yAxis, live.yAxis) || vecDiff(at.zAxis, live.zAxis);
          if (changed) {
            frame = live;
            if (!moveWithCamera && at) measuredAnew = true;
          }
        }
      }
      const axis = patch.axis ?? (orientation !== currentOrientation && orientation !== "world" ? "y" : current.axis);
      const bounds = sectionBoundsFor(shapesRef.current, { orientation, frame, axis, moveWithCamera }, workspaceRef.current.width, workspaceRef.current.depth);
      const switchingOn = patch.enabled === true && !current.enabled && current.offset === 0;
      const recenter = patch.center === true || axis !== current.axis || orientation !== currentOrientation || patch.orientation === "view" || switchingOn;
      if (patch.cutFace !== undefined) changeSectionCutFace(normalizeSectionCutFace(patch.cutFace));
      const next: SectionPlaneSettings = {
        enabled: patch.enabled ?? current.enabled,
        axis,
        offset: typeof patch.offset === "number" && Number.isFinite(patch.offset) ? patch.offset
          : recenter ? bounds.center
          : measuredAnew && current.frame && frame ? sectionOffsetInFrame(axis, current.offset, current.frame, frame)
          : current.offset,
        flipped: patch.flipped ?? current.flipped,
        showPlane: patch.showPlane ?? current.showPlane,
        orientation,
        frame,
        followView: patch.followView ?? current.followView,
        moveWithCamera: patch.moveWithCamera ?? current.moveWithCamera,
      };
      sectionSettingsRef.current = next;
      setSectionSettings(next);
      return { settings: next, bounds: { min: bounds.min, max: bounds.max, center: bounds.center }, cutFace: sectionCutFaceRef.current };
    };
    return () => {
      delete window.layerlingSectionView;
    };
  }, [changeSectionCutFace]);

  // The editor stays mounted when you go back to the overview, so a cut set in
  // one design used to carry over into the next one: shapes placed there
  // vanished behind a plane nobody remembered switching on. Leaving the
  // editor ends the cut; every design opens uncut.
  const sectionProjectIdRef = useRef(projectId);
  useEffect(() => {
    if (sectionProjectIdRef.current === projectId) return;
    sectionProjectIdRef.current = projectId;
    sectionSettingsRef.current = DEFAULT_SECTION_SETTINGS;
    setSectionSettings(DEFAULT_SECTION_SETTINGS);
    setSectionViewOpen(false);
  }, [projectId]);

  const handleTapePointPointerDown = useCallback(
    (event: ReactPointerEvent<SVGCircleElement>, pointId: string) => {
      if (event.button !== 0) {
        return;
      }
      // In Add measurement mode, holding Shift or Ctrl/Cmd deletes the clicked point right away (#589).
      if (tapeDeleteModeRef.current || (tapeModeRef.current && (event.shiftKey || event.ctrlKey || event.metaKey))) {
        event.preventDefault();
        event.stopPropagation();
        removeTapePoint(pointId);
        return;
      }
      if (tapeMoveModeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        if (dragHeldByAnotherPointer(tapePointDragRef.current, event.pointerId)) return;
        const dragged = tapeModelRef.current.points.find((candidate) => candidate.id === pointId);
        if (!dragged) return;
        const state = threeRef.current;
        const start = state ? tapePointWorld(state, dragged) : new THREE.Vector3(dragged.x, dragged.y, dragged.z);
        capturePointer(event.currentTarget, event.pointerId);
        tapePointDragRef.current = {
          pointId,
          pointerId: event.pointerId,
          heldBy: event.currentTarget,
          origin: { x: start.x, y: start.y, z: start.z },
          startPoints: tapeModelRef.current.points,
          startSegments: tapeModelRef.current.segments,
        };
        tapePointerRef.current = { clientX: event.clientX, clientY: event.clientY };
        return;
      }
      if (!tapeModeRef.current) {
        return;
      }
      const point = tapeModelRef.current.points.find((candidate) => candidate.id === pointId);
      if (!point) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      // An axis lock holds the second point to its line: a measuring point clicked off the line gives only its place along it.
      if (tapeAxisLockRef.current) {
        const locked = resolveTapeCandidate(event.clientX, event.clientY);
        if (locked) selectTapeCandidate(locked);
        return;
      }
      const state = threeRef.current;
      const world = state ? tapePointWorld(state, point) : new THREE.Vector3(point.x, point.y, point.z);
      selectTapeCandidate({ x: world.x, y: world.y, z: world.z, pointId, attachment: point.attachment });
    },
    [removeTapePoint, resolveTapeCandidate, selectTapeCandidate],
  );

  const moveTapePointTo = useCallback(
    (pointId: string, clientX: number, clientY: number, shiftKey: boolean) => {
      tapePointerRef.current = { clientX, clientY };
      const candidate = resolveTapeCandidate(clientX, clientY, pointId, undefined, shiftKey);
      if (!candidate) return;
      const current = tapeModelRef.current;
      storeTapeModel({
        ...current,
        points: current.points.map((point) => point.id === pointId ? {
          ...point,
          x: candidate.x,
          y: candidate.y,
          z: candidate.z,
          attachment: candidate.attachment,
        } : point),
        segments: current.segments.map((segment) => segment.startId === pointId || segment.endId === pointId ? { ...segment, edge: undefined } : segment),
        hover: candidate,
      });
    },
    [resolveTapeCandidate, storeTapeModel],
  );

  const handleTapePointPointerMove = useCallback(
    (event: ReactPointerEvent<SVGCircleElement>, pointId: string) => {
      const drag = tapePointDragRef.current;
      if (!tapeMoveModeRef.current || !drag || drag.pointId !== pointId || drag.pointerId !== event.pointerId) return;
      event.preventDefault();
      event.stopPropagation();
      moveTapePointTo(pointId, event.clientX, event.clientY, event.shiftKey);
    },
    [moveTapePointTo],
  );

  const handleTapePointPointerUp = useCallback(
    (event: ReactPointerEvent<SVGCircleElement>, pointId: string) => {
      const drag = tapePointDragRef.current;
      if (!drag || drag.pointId !== pointId || drag.pointerId !== event.pointerId) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      tapePointDragRef.current = null;
      setTapeAxisLock(null);
      const current = tapeModelRef.current;
      if (event.type === "pointercancel") {
        storeTapeModel({ ...current, points: drag.startPoints, segments: drag.startSegments, hover: null });
        return;
      }
      storeTapeModel({ ...current, hover: null });
    },
    [setTapeAxisLock, storeTapeModel],
  );

  /** A reference point in the middle of a measurement: the centre of a round edge or of a diameter (#323). */
  const markTapeMiddle = useCallback(
    (segmentId: string) => {
      const state = threeRef.current;
      if (!state || !onAddReferencePoints) return;
      const worldPoints = tapeSegmentWorldPoints(state, tapeModelRef.current, segmentId);
      const circle = worldPoints.length >= 4 ? circleOfEdgePoints(worldPoints) : null;
      const middle = circle
        ? { x: circle.center.x, y: circle.center.y, z: circle.center.z }
        : measurementMiddle(worldPoints.map((point) => ({ x: point.x, y: point.y, z: point.z })));
      if (middle) onAddReferencePoints([middle]);
    },
    [onAddReferencePoints],
  );

  /** A bar with its ends on the two points of a measurement; the measurement stays. */
  const barAlongTapeSegment = useCallback(
    (segmentId: string) => {
      const state = threeRef.current;
      if (!state || !onBarBetweenPoints) return;
      const { diameter, past } = tapeBarRef.current;
      const ends = straightEnds(tapeSegmentWorldPoints(state, tapeModelRef.current, segmentId));
      const made = ends ? onBarBetweenPoints(ends[0], ends[1], diameter, past) : "noLine";
      if (made === "made") writeBarDiameter(diameter);
      else if (made === "noLine") onNotice?.(t("camera.tapeBarStraightOnly"));
      else if (made === "there") onNotice?.(t("camera.tapeBarThere"));
    },
    [onBarBetweenPoints, onNotice],
  );

  const handleTapeSegmentPointerDown = useCallback(
    (event: ReactPointerEvent<Element>, segmentId: string) => {
      if (event.button !== 0) {
        return;
      }
      if (tapeBarModeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        barAlongTapeSegment(segmentId);
        return;
      }
      // In Add measurement mode, holding Shift or Ctrl/Cmd deletes the clicked measurement right away (#589).
      if (tapeDeleteModeRef.current || (tapeModeRef.current && (event.shiftKey || event.ctrlKey || event.metaKey))) {
        event.preventDefault();
        event.stopPropagation();
        removeTapeSegment(segmentId);
        return;
      }
      if (!tapeModeRef.current) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const candidate = resolveTapeCandidate(
        event.clientX,
        event.clientY,
        undefined,
        tapeWholeEdgesRef.current !== event.altKey,
        event.shiftKey,
      );
      if (candidate) {
        selectTapeCandidate(candidate, { clientX: event.clientX, clientY: event.clientY });
      }
    },
    [barAlongTapeSegment, removeTapeSegment, resolveTapeCandidate, selectTapeCandidate],
  );

  // Escape puts down the view's own tools: the workplane, the tape measure, the protractor, the corner ruler and the
  // section view. The editor asks for it at the end of its Escape keys (viewEscapeRef): run from here, in the window's
  // own order the editor often came first and took the selection away as well, and a tool window in front stayed open
  // while the view's tool behind it went (Antigravity, round 20).
  const escapeViewToolRef = useRef<() => boolean>(() => false);
  escapeViewToolRef.current = () => {
    if (workplaneModeRef.current && faceSketchPickRef.current) {
      onToggleFaceSketchToolRef.current?.();
    } else if (workplaneModeRef.current) {
      // Wie ein Klick ins Leere: zurueck auf die Grundplatte, so steht es in der Anleitung (#108).
      resetPlacementWorkplane();
    } else if (tapeToolsOpen || tapeModeRef.current || tapeDeleteModeRef.current || tapeMoveModeRef.current || tapeBarModeRef.current) {
      setTapeActive(false);
      leaveTapeSubModes();
      tapePointDragRef.current = null;
      setTapeToolsOpen(false);
    } else if (protractorOpenRef.current) {
      setProtractorActive(false);
    } else if (cornerRulerModeRef.current) {
      cornerRulerModeRef.current = false;
      setCornerRulerMode(false);
    } else if (sectionMeasureModeRef.current) {
      setSectionMeasureMode(false);
    } else if (sectionViewOpenRef.current) {
      setSectionViewOpen(false);
    } else if (heldViewRef.current) {
      // Last before the selection, which stays: a held view goes back to the view from before it.
      goBackFromHold();
    } else {
      return false;
    }
    return true;
  };
  useEffect(() => {
    if (!viewEscapeRef) return;
    viewEscapeRef.current = () => {
      // A drag in progress keeps the key for the handler below, which cancels the drag.
      if (transformRef.current || dragRef.current || marqueeRef.current || gridfinityDividerDragRef.current || paintBrushRef.current || paintLassoRef.current || moldDragRef.current || splitDragRef.current || pivotDragCleanupRef.current) return false;
      return escapeViewToolRef.current();
    };
    return () => {
      viewEscapeRef.current = null;
    };
  }, [viewEscapeRef]);

  useEffect(() => {
    // X, Y or Z while a measurement is drawn or one of its ends is dragged, X or Y while a body is moved:
    // the point or the body keeps to that axis. The same key again lets go.
    const tapAxisLock = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return false;
      const axis = axisLockForKey(pressedKey(event), true);
      if (!axis) return false;
      const drag = dragRef.current;
      if (drag?.started) {
        if (axis === "z") return false;
        if (!event.repeat) {
          const next = toggleAxisLock(drag.axisKey === "x" ? "x" : drag.axisKey === "z" ? "y" : null, axis);
          drag.axisKey = next === "x" ? "x" : next === "y" ? "z" : undefined;
          setBodyDragAxisLock(next);
          // The body moves to the axis now, not with the next pointer move (Antigravity, round 1).
          if (drag.lastMove) wheelDragMoveRef.current.handlePointerMove(drag.lastMove);
        }
        return true;
      }
      const state = threeRef.current;
      const pointDrag = tapeMoveModeRef.current ? tapePointDragRef.current : null;
      const model = tapeModelRef.current;
      const start = !pointDrag && tapeModeRef.current && model.startPointId ? model.points.find((point) => point.id === model.startPointId) : undefined;
      if (!state || (!pointDrag && !start)) return false;
      if (event.repeat) return true;
      const next = toggleAxisLock(tapeAxisLockRef.current?.axis ?? null, axis);
      const startWorld = start ? tapePointWorld(state, start) : null;
      const origin = pointDrag ? pointDrag.origin : { x: startWorld?.x ?? 0, y: startWorld?.y ?? 0, z: startWorld?.z ?? 0 };
      setTapeAxisLock(next ? { axis: next, origin } : null);
      const pointer = tapePointerRef.current;
      if (pointer && pointDrag) moveTapePointTo(pointDrag.pointId, pointer.clientX, pointer.clientY, event.shiftKey);
      else if (pointer) updateTapeHover(pointer.clientX, pointer.clientY, false, event.shiftKey);
      return true;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      // An open dialog holds the keys: the view behind it is not turned and nothing in it is moved. Nor behind the start
      // page, where the editor waits mounted (Antigravity, round 20).
      if (editorKeysHeld()) return;
      // Shift turns the digit into "!" and the like on most layouts, so the
      // view comes from the key's position then.
      const shortcutView = !event.ctrlKey && !event.metaKey && !event.altKey
        ? viewFaceForKey(event.key, event.code, event.shiftKey)
        : undefined;
      const savedView = !event.ctrlKey && !event.metaKey && !event.altKey ? savedViewForKey(event.key, event.code, event.shiftKey) : undefined;
      // A slider keeps the focus after it was dragged, as in the split panel,
      // but only needs its own keys - the view shortcuts still apply.
      const sliderTarget = event.target instanceof HTMLInputElement && event.target.type === "range";
      if (sliderTarget ? SLIDER_KEYS.has(event.key) : isTypingTarget(event.target)) {
        return;
      }

      const key = pressedKey(event);
      if (tapAxisLock(event)) {
        event.preventDefault();
        return;
      }
      // The presentation keeps the camera's keys but none that change the work: the workplane and the snap step stay
      // as they are (audit gp17-08).
      const editsHeld = editorEditKeysHeld();
      // W waits until what is being dragged is let go: the workplane tool would take the pointer from it halfway.
      const dragging = Boolean(
        transformRef.current || dragRef.current || marqueeRef.current || moldDragRef.current || splitDragRef.current
        || pivotDragCleanupRef.current || paintBrushRef.current || paintLassoRef.current || gridfinityDividerDragRef.current,
      );
      let nextSnap: GridSize | null;
      if (event.key === "Escape" && (transformRef.current || dragRef.current || marqueeRef.current || moldDragRef.current || splitDragRef.current || pivotDragCleanupRef.current || paintBrushRef.current || paintLassoRef.current || gridfinityDividerDragRef.current)) {
        event.preventDefault();
        markEscapeHandled(event);
        cancelActiveDragRef.current();
      } else if (shortcutView) {
        event.preventDefault();
        // With Shift on the side the view is held to already, it only frames the selection; the key alone goes back.
        if (!(event.shiftKey && heldViewRef.current?.face === shortcutView)) setViewCubeFace(shortcutView);
        // With Shift, frame the selection from the new side, as Shift+F does;
        // with nothing selected focusSelection does nothing.
        if (event.shiftKey) focusSelection();
      } else if (savedView) {
        event.preventDefault();
        if (savedView.save) saveView(savedView.slot);
        else showSavedView(savedView.slot);
      } else if (!editsHeld && (nextSnap = snapGridForShortcut(event, snapGridOptions(workspaceRef.current.units, workspaceRef.current.customSnapGrids), snapRef.current))) {
        // Alt+digit and comma/period pick the snap step without the menu (#748).
        event.preventDefault();
        chooseSnapGrid(nextSnap);
        onNotice?.(`${t("workspace.snapGrid")}: ${customSnapGridLabel(nextSnap, workspaceRef.current.customSnapGrids, workspaceRef.current) ?? measurementOptionLabel(nextSnap)}`);
      } else if (!editsHeld && !dragging && event.altKey && !event.ctrlKey && !event.metaKey && isLetterPressed(event, "w")) {
        // Ctrl+W would close the tab. Option+W types a sign on the Mac, so the key's position counts too.
        event.preventDefault();
        resetPlacementWorkplane();
      } else if (!editsHeld && !dragging && key === "w" && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        // Held, a key that switches something would switch it on and off again with every repeat; so too below.
        if (event.repeat) return;
        if (!event.shiftKey || !setPlacementWorkplaneAtSelection()) togglePlacementWorkplane();
      } else if (key === "f" && (event.ctrlKey || event.metaKey || event.altKey)) {
        // Ctrl+F is the browser's search and Alt+F its menu: not ours to take.
      } else if (key === "f" && event.shiftKey) {
        event.preventDefault();
        focusSelection();
      } else if (key === "f") {
        // As in Tinkercad: F looks at what is selected, and at everything when nothing is (#465).
        event.preventDefault();
        if (!focusSelection()) resetView();
      } else if (event.key === "Home" && !event.ctrlKey && !event.metaKey && !event.altKey && !document.querySelector(".history-view-bar")) {
        // In the history view Home is the oldest state, which the editor's own handler answers.
        event.preventDefault();
        resetView();
      } else if (key === "p" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        lookOntoWorkplane();
      } else if (key === "o" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        if (!event.repeat) toggleProjection();
      } else if (key === "q" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        if (event.repeat) return;
        const visible = dimensionsHiddenRef.current;
        showDimensions(visible);
        onNotice?.(t(visible ? "camera.dimensionsShown" : "camera.dimensionsHidden"));
      } else if (key === "q" && event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (event.repeat) return;
        const hidden = !handlesHiddenRef.current;
        setHandlesOff(hidden);
        if (!hidden) setDetail("editor", "handles", true);
        onNotice?.(t(hidden ? "camera.handlesHidden" : "camera.handlesShown"));
      } else if ((event.key === "+" || event.key === "=") && !event.ctrlKey && !event.metaKey && !event.altKey) {
        // With Ctrl or Cmd these are the browser's own page zoom, which the page must not swallow.
        event.preventDefault();
        zoomCamera(ZOOM_STEP_IN);
      } else if ((event.key === "-" || event.key === "_") && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        zoomCamera(ZOOM_STEP_OUT);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [chooseSnapGrid, focusSelection, lookOntoWorkplane, moveTapePointTo, onNotice, resetPlacementWorkplane, resetView, tapeToolsOpen, sectionViewOpen, setPlacementWorkplaneAtSelection, setProtractorActive, setTapeActive, setTapeAxisLock, setViewCubeFace, showDimensions, togglePlacementWorkplane, toggleProjection, updateTapeHover, zoomCamera]);

  // The locked axis, drawn through where the point started.
  useEffect(() => {
    const state = threeRef.current;
    if (!state || !tapeAxisLock) return;
    const reach = 4 * Math.max(workspaceRef.current.width, workspaceRef.current.depth, 100);
    return showAxisLockLine(state, tapeAxisLock.axis, tapeAxisLock.origin, reach);
  }, [tapeAxisLock]);

  // Leaving the tape measure lets go of a lock.
  useEffect(() => {
    if (!tapeMode && !tapeMoveMode) setTapeAxisLock(null);
  }, [setTapeAxisLock, tapeMode, tapeMoveMode]);

  const shownAxisLock = tapeAxisLock?.axis ?? bodyDragAxisLock;

  // The view commands set on the 3D mouse's buttons in 3DxWare do what F, Home, O and the view cube's sides do. Not
  // while a dialog holds the keys or the start page is in front, as with those keys.
  useEffect(() => onSpaceMouseDriverCommand((id) => {
    if (!isNavlibViewCommand(id) || editorKeysHeld()) return;
    const face = navlibCommandFace(id);
    if (face) setViewCubeFace(face);
    else if (id === "view-fit") { if (!focusSelection()) resetView(); }
    else if (id === "view-home") resetView();
    else if (id === "view-projection") toggleProjection();
  }), [focusSelection, resetView, setViewCubeFace, toggleProjection]);

  // What each of those buttons does, under the same conditions as in the bar.
  viewBarActionsRef.current = {
    secondView: secondViewSupported ? toggleSecondView : undefined,
    scrollbars: toggleViewScrollbars,
    faceSketch: onToggleFaceSketchTool && !splitActive ? toggleFaceSketchTool : undefined,
    outlineSketch: onSketchFromOutline && !splitActive && selectedIds.length > 0 ? onSketchFromOutline : undefined,
    workplaneVisible: !placementWorkplaneIsBase(placementWorkplane) && onToggleWorkplaneHidden ? onToggleWorkplaneHidden : undefined,
    section: toggleSectionView,
    tape: toggleTapeTools,
    tapeBar: onBarBetweenPoints ? openTapeBar : undefined,
    cornerRuler: toggleCornerRulerTool,
    protractor: toggleProtractor,
  };

  // The measuring tools, in the view bar or in a bar of their own (Discussion #2073).
  // The section view sits with the workplane (#2127): both are about where the design is cut or drawn on.
  const sectionGroup = (
    <div className="section-control-group">
      <button
        className={`section-trigger ${sectionViewOpen || sectionSettings.enabled ? "active" : ""}`}
        data-tool-card="view-section"
        aria-label={t("camera.sectionView")}
        title={t("camera.sectionView")}
        aria-expanded={sectionViewOpen}
        aria-controls="section-tool-popover"
        onClick={toggleSectionView}
      >
        <Slice size={23} strokeWidth={2.15} aria-hidden="true" />
      </button>
      {sectionViewOpen ? (
        <MovableSectionPanel>
          {(handleProps) => (<>
          <div className="section-popover-header movable" title={t("camera.sectionMoveHint")} {...handleProps}>
            <span className="section-popover-title">{t("camera.sectionView")}</span>
            <button
              type="button"
              className={`section-toggle-btn ${sectionSettings.enabled ? "active" : ""}`}
              onClick={() => handleToggleSectionEnabled(!sectionSettings.enabled)}
              aria-pressed={sectionSettings.enabled}
              title={sectionSettings.enabled ? t("camera.sectionActive") : t("camera.sectionInactive")}
            >
              {sectionSettings.enabled ? t("camera.sectionActive") : t("camera.sectionInactive")}
            </button>
            <GuideHelpLink section="sectionView" className="section-popover-help" iconSize={17} strokeWidth={2.2} />
            <button
              type="button"
              className="section-popover-close"
              aria-label={t("workspace.close")}
              title={t("workspace.close")}
              onClick={() => setSectionViewOpen(false)}
            >
              <X size={16} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          {sectionSettings.enabled ? (
            <>
              {/* What X, Y and Z mean (#644): the design's axes, the workplane's, or the view's - then Z runs into the screen. */}
              <div className="section-popover-axis-row">
                <div className="section-axis-buttons section-orientation-buttons" role="radiogroup" aria-label={t("camera.sectionOrientation")}>
                  {(["world", "workplane", "view"] as const).map((orientation) => {
                    const active = (sectionSettings.orientation ?? "world") === orientation;
                    const name = orientation === "world" ? "World" : orientation === "workplane" ? "Workplane" : "View";
                    return (
                      <button
                        key={orientation}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`section-axis-btn section-orientation-btn ${active ? "active" : ""}`}
                        onClick={() => handleSelectSectionOrientation(orientation)}
                        title={t(`camera.sectionOrientation${name}Hint`)}
                      >
                        {t(`camera.sectionOrientation${name}`)}
                      </button>
                    );
                  })}
                </div>
              </div>
              {sectionSettings.orientation === "view" ? (
                <div className="section-popover-axis-row section-view-options">
                  <label className="section-checkbox-label" title={t("camera.sectionFollowViewHint")}>
                    <input
                      type="checkbox"
                      checked={sectionSettings.followView !== false}
                      onChange={(e) => setSectionSettings((prev) => ({ ...prev, followView: e.target.checked }))}
                    />
                    <span>{t("camera.sectionFollowView")}</span>
                  </label>
                  <label className="section-checkbox-label" title={t("camera.sectionMoveWithCameraHint")}>
                    <input
                      type="checkbox"
                      checked={sectionSettings.moveWithCamera === true}
                      disabled={sectionSettings.followView === false}
                      onChange={(e) => handleSectionMoveWithCamera(e.target.checked)}
                    />
                    <span>{t("camera.sectionMoveWithCamera")}</span>
                  </label>
                </div>
              ) : null}
              <div className="section-popover-axis-row">
                <span className="section-label">{t("camera.sectionAxis")}</span>
                <div className="section-axis-buttons" role="radiogroup" aria-label={t("camera.sectionAxis")}>
                  {/* Named like the position fields: the depth (z inside) is Y, the height (y inside) is Z. */}
                  {SECTION_AXES_SHOWN.map((ax) => (
                    <button
                      key={ax}
                      type="button"
                      role="radio"
                      aria-checked={sectionSettings.axis === ax}
                      className={`section-axis-btn ${sectionSettings.axis === ax ? "active" : ""}`}
                      onClick={() => handleSelectSectionAxis(ax)}
                      title={t(`camera.sectionAxis${sectionAxisLetter(ax)}`)}
                    >
                      {sectionAxisLetter(ax)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={`section-flip-btn ${sectionSettings.flipped ? "active" : ""}`}
                  onClick={handleToggleSectionFlip}
                  aria-pressed={sectionSettings.flipped}
                  title={t("camera.sectionFlip")}
                  aria-label={t("camera.sectionFlip")}
                >
                  <FlipHorizontal size={17} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>

              {(() => {
                const bounds = sectionBoundsFor(shapes, sectionSettings, workspace.width, workspace.depth);
                const fine = sectionFineWindow(bounds);
                // The Y cut counts towards the back like the position fields (#182); inside it is z.
                const sign = sectionSettings.axis === "z" ? -1 : 1;
                const shown = Math.round(millimetersToDisplay(sign * sectionSettings.offset, workspace) * 1000) / 1000 || 0;
                const finishFine = () => {
                  sectionFineCleanupRef.current?.();
                  sectionFineCleanupRef.current = null;
                  sectionFineDraggingRef.current = false;
                  setSectionFineAnchor(sectionSettingsRef.current.offset);
                };
                const showSectionStepButtons = simpleMode || workspace.showFieldStepButtons;
                const sectionMinDisplay = millimetersToDisplay(sign > 0 ? bounds.min : -bounds.max, workspace);
                const sectionMaxDisplay = millimetersToDisplay(sign > 0 ? bounds.max : -bounds.min, workspace);
                const sectionNumberWrap = (
                  <div className="section-number-wrap">
                    {/* Text, not a number input: such a field reads the decimal mark by the
                        browser's language, and a German one refused "12.5" (#210). */}
                    <input
                      ref={sectionOffsetInputRef}
                      type="text"
                      inputMode={lengthDisplayUnit(workspace).label === "in" || sectionMinDisplay < 0 ? "text" : "decimal"}
                      className="section-number-input"
                      value={sectionOffsetDraft ?? String(shown)}
                      onFocus={(e) => {
                        sectionWheelShownRef.current = null;
                        sectionOffsetEditedRef.current = false;
                        sectionOffsetCancelRef.current = false;
                        setSectionOffsetDraft(String(shown));
                        e.currentTarget.select();
                      }}
                      onInput={() => {
                        sectionWheelShownRef.current = null;
                        sectionOffsetEditedRef.current = true;
                      }}
                      onChange={(e) => {
                        sectionWheelShownRef.current = null;
                        sectionOffsetEditedRef.current = true;
                        setSectionOffsetDraft(e.target.value);
                      }}
                      onBlur={() => {
                        const fromWheel = sectionWheelShownRef.current !== null && sectionOffsetDraft === sectionWheelShownRef.current;
                        const val = parseLengthInput(sectionOffsetDraft ?? "", workspace);
                        if (sectionOffsetEditedRef.current && !fromWheel && !sectionOffsetCancelRef.current && Number.isFinite(val)) handleSectionOffsetChange(sign * displayToMillimeters(val, workspace));
                        sectionOffsetEditedRef.current = false;
                        sectionWheelShownRef.current = null;
                        sectionOffsetCancelRef.current = false;
                        setSectionOffsetDraft(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        if (e.key === "Enter") e.currentTarget.blur();
                        if (e.key === "Escape") {
                          e.preventDefault();
                          e.stopPropagation();
                          markEscapeHandled(e.nativeEvent);
                          sectionOffsetEditedRef.current = false;
                          sectionOffsetCancelRef.current = true;
                          e.currentTarget.blur();
                        }
                      }}
                      aria-label={t("camera.sectionOffset")}
                    />
                    <span className="section-unit">{lengthDisplayUnit(workspace).label}</span>
                  </div>
                );
                return (
                  <div className="section-popover-slider-row">
                    <div className={showSectionStepButtons ? "section-slider-head has-step-buttons" : "section-slider-head"}>
                      <span className="section-label">{t("camera.sectionOffset")}</span>
                      {/* Top and Bottom (#2123): the cut just inside the end of the selection, or of the whole design. */}
                      <div className="section-end-buttons">
                        {(["high", "low"] as const).map((end) => {
                          const upright = sectionSettings.axis === "y" && sectionSettings.orientation !== "view";
                          const label = upright ? (end === "high" ? "camera.sectionTop" : "camera.sectionBottom") : end === "high" ? "camera.sectionMax" : "camera.sectionMin";
                          return (
                            <button
                              key={end}
                              type="button"
                              className="section-action-btn section-end-btn"
                              onClick={() => {
                                const chosen = shapes.filter((shape) => selectedIds.includes(shape.id) && !shape.hidden);
                                const offset = sectionOffsetAtEnd(chosen.length ? chosen : shapes, sectionSettings.axis, end, sectionSettings.frame ?? null);
                                if (offset !== null) handleSectionOffsetChange(offset);
                              }}
                              title={t(`${label}Hint` as "camera.sectionTopHint")}
                            >
                              {t(label)}
                            </button>
                          );
                        })}
                      </div>
                      {showSectionStepButtons ? (
                        <SectionOffsetStepper
                          label={t("camera.sectionOffset")}
                          valueDisplay={shown}
                          minDisplay={sectionMinDisplay}
                          maxDisplay={sectionMaxDisplay}
                          draft={sectionOffsetDraft}
                          edited={sectionOffsetEditedRef.current}
                          workspace={workspace}
                          inputRef={sectionOffsetInputRef}
                          onStep={(nextDisplay) => {
                            const shownNext = String(Math.round(nextDisplay * 1000) / 1000 || 0);
                            sectionWheelShownRef.current = shownNext;
                            sectionOffsetEditedRef.current = false;
                            if (sectionOffsetDraft !== null) setSectionOffsetDraft(shownNext);
                            handleSectionOffsetChange(sign * displayToMillimeters(nextDisplay, workspace));
                          }}
                        >
                          {sectionNumberWrap}
                        </SectionOffsetStepper>
                      ) : sectionNumberWrap}
                    </div>
                    <label className="section-slider-line">
                      <span className="section-slider-scale">{t("camera.sectionCoarse")}</span>
                      <input
                        type="range"
                        className="section-slider"
                        min={sign > 0 ? bounds.min : -bounds.max}
                        max={sign > 0 ? bounds.max : -bounds.min}
                        step={bounds.step}
                        value={sign * sectionSettings.offset}
                        onChange={(e) => handleSectionOffsetChange(sign * parseFloat(e.target.value))}
                        aria-label={`${t("camera.sectionOffset")} (${t("camera.sectionCoarse")})`}
                      />
                    </label>
                    {/* Fein: ein schmales Fenster um die Stelle, an der der Grobregler
                        stand; nach dem Loslassen rueckt es mit, der Knopf springt in die Mitte. */}
                    <label className="section-slider-line" title={t("camera.sectionFineHint", { span: `${shownNumber(formatLengthMm(fine.span, workspace.accuracy, workspace))} ${lengthDisplayUnit(workspace).label}` })}>
                      <span className="section-slider-scale">{t("camera.sectionFine")}</span>
                      <input
                        type="range"
                        className="section-slider"
                        min={-fine.span}
                        max={fine.span}
                        step={fine.step}
                        value={Math.max(-fine.span, Math.min(fine.span, sign * (sectionSettings.offset - sectionFineAnchor)))}
                        onPointerDown={() => {
                          sectionFineCleanupRef.current?.();
                          sectionFineDraggingRef.current = true;
                          const onEnd = () => {
                            if (sectionFineDraggingRef.current) finishFine();
                          };
                          window.addEventListener("pointerup", onEnd, true);
                          window.addEventListener("pointercancel", onEnd, true);
                          sectionFineCleanupRef.current = () => {
                            window.removeEventListener("pointerup", onEnd, true);
                            window.removeEventListener("pointercancel", onEnd, true);
                          };
                        }}
                        onPointerUp={finishFine}
                        onPointerCancel={finishFine}
                        onBlur={finishFine}
                        onKeyDown={(e) => { if (SLIDER_KEYS.has(e.key)) sectionFineDraggingRef.current = true; }}
                        onKeyUp={(e) => { if (SLIDER_KEYS.has(e.key)) finishFine(); }}
                        onChange={(e) => {
                          sectionFineDraggingRef.current = true;
                          handleSectionOffsetChange(sectionFineAnchor + sign * parseFloat(e.target.value));
                        }}
                        aria-label={`${t("camera.sectionOffset")} (${t("camera.sectionFine")})`}
                      />
                    </label>
                  </div>
                );
              })()}

              {/* The cut face (#446): hatched like a drawing, filled plain, or open to look into the skin of the body. */}
              <div className="section-popover-axis-row section-cut-face-row">
                <span className="section-label">{t("camera.sectionCutFace")}</span>
                <div className="section-axis-buttons section-orientation-buttons" role="radiogroup" aria-label={t("camera.sectionCutFace")}>
                  {SECTION_CUT_FACES.map((cutFace) => {
                    const active = sectionCutFace === cutFace;
                    const name = cutFace === "hatch" ? "Hatch" : cutFace === "fill" ? "Fill" : "Open";
                    return (
                      <button
                        key={cutFace}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`section-axis-btn section-orientation-btn ${active ? "active" : ""}`}
                        onClick={() => changeSectionCutFace(cutFace)}
                        title={t(`camera.sectionCutFace${name}Hint`)}
                      >
                        {t(`camera.sectionCutFace${name}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="section-measure-row">
                <button
                  type="button"
                  className={`section-action-btn section-measure-btn ${sectionMeasureMode ? "active" : ""}`}
                  aria-pressed={sectionMeasureMode}
                  onClick={() => {
                    if (!sectionMeasureModeRef.current) {
                      onCancelCruise?.();
                      setProtractorActive(false);
                    }
                    setSectionMeasureMode((current) => !current);
                  }}
                  title={t("camera.sectionMeasureHint")}
                >
                  <Ruler size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{t("camera.sectionMeasure")}</span>
                </button>
                {sectionMeasureMode ? (
                  sectionMeasureResult ? (
                    <div className="section-measure-readout" aria-live="polite">
                      <strong>{sectionMeasureResult.circle === "diameter" ? "Ø " : sectionMeasureResult.circle === "radius" ? "R " : ""}{shownNumber(formatLengthMm(sectionMeasureResult.distance, workspace.accuracy, workspace))} {lengthDisplayUnit(workspace).label}</strong>
                      <span>{sectionMeasureDeltas(sectionMeasureResult, sectionSettings.axis, workspace.accuracy, Boolean(sectionSettings.frame), workspace)}</span>
                    </div>
                  ) : (
                    <span className="section-measure-help">{t("camera.sectionMeasureHelp")}</span>
                  )
                ) : null}
                {sectionMeasureMode && sectionMeasureOverlay?.a ? (
                  <button
                    type="button"
                    className="section-action-btn section-measure-clear-btn"
                    onClick={clearSectionMeasure}
                    title={t("common.delete")}
                    aria-label={t("common.delete")}
                  >
                    <Trash2 size={14} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="section-measure-row">
                <button
                  type="button"
                  className="section-action-btn section-workplane-btn"
                  disabled={splitActive}
                  onClick={() => {
                    // The workplane lies on the cut (#154); the next sketch starts exactly there.
                    onSetPlacementWorkplane(sectionPlacementWorkplane(sectionSettings), "shape");
                    onWorkplaneModeChange(false);
                  }}
                  title={t("camera.sectionWorkplaneHint")}
                >
                  <Layers size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{t("camera.sectionWorkplane")}</span>
                </button>
                <button
                  type="button"
                  className="section-action-btn section-workplane-btn"
                  disabled={!onSketchFromSection}
                  onClick={() => {
                    if (sectionMeasureModeRef.current) setSectionMeasureMode(false);
                    onSketchFromSection?.(sectionSettings);
                  }}
                  title={t("camera.sectionSketchHint")}
                >
                  <PencilLine size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{t("camera.sectionSketch")}</span>
                </button>
              </div>

              <div className="section-popover-footer">
                <div className="section-footer-actions">
                  <button
                    type="button"
                    className="section-action-btn"
                    onClick={handleResetSectionToCenter}
                    title={t("camera.sectionResetHint")}
                    aria-label={t("camera.sectionReset")}
                  >
                    <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
                    <span>{t("camera.sectionReset")}</span>
                  </button>
                  <button
                    type="button"
                    className="section-action-btn"
                    onClick={(event) => { if (!isRepeatedClick(event)) onExportSectionSvg?.(sectionSettings.axis, sectionSettings.offset, sectionSettings.frame ?? null); }}
                    title={t("camera.sectionExportSvgHint")}
                    aria-label={t("camera.sectionExportSvg")}
                  >
                    <Download size={14} strokeWidth={2.2} aria-hidden="true" />
                    <span>{t("camera.sectionExportSvg")}</span>
                  </button>
                </div>
                <label className="section-checkbox-label">
                  <input
                    type="checkbox"
                    checked={sectionSettings.showPlane}
                    onChange={(e) => handleToggleShowSectionPlane(e.target.checked)}
                  />
                  <span>{t("camera.sectionShowPlane")}</span>
                </label>
              </div>

              {/* Esc closes the panel, which a tablet has no key for; a computer has the X and Esc, so it does not show these (#402). */}
              {touchDevice ? <div className="section-footer-actions section-close-actions">
                <button
                  type="button"
                  className="section-action-btn"
                  onClick={() => {
                    // As Esc does: the measuring first, then the panel.
                    if (sectionMeasureModeRef.current) setSectionMeasureMode(false);
                    else setSectionViewOpen(false);
                  }}
                  title={t("camera.sectionBackHint")}
                >
                  <ChevronLeft size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{t("camera.sectionBack")}</span>
                </button>
                <button
                  type="button"
                  className="section-action-btn section-confirm-btn"
                  onClick={() => {
                    // Ends the measuring and closes the panel; the cut stays.
                    setSectionMeasureMode(false);
                    setSectionViewOpen(false);
                  }}
                  title={t("camera.sectionConfirmHint")}
                >
                  <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{t("camera.sectionConfirm")}</span>
                </button>
              </div> : null}
            </>
          ) : null}
          </>)}
        </MovableSectionPanel>
      ) : null}
    </div>
  );
  // In the view bar each measuring tool has its own tick in the settings; in the bar of their own they are all there (Discussion #2645).
  const measureShows = (id: string) => viewBars.measureBar || !viewBarHidden.has(id);
  const measureGroup = (
    <div className="camera-group">
    {measureShows("tape") ? <div className="tape-control-group">
      <button
        className={`tape-trigger ${tapeToolsOpen ? "active" : ""}`}
        data-tool-card="view-tape"
        aria-label={t("camera.tapeTools")}
        title={t("camera.tapeTools")}
        aria-expanded={tapeToolsOpen}
        aria-controls="tape-tool-popover"
        disabled={splitActive}
        onClick={toggleTapeTools}
      >
        <RulerDimensionLine size={26} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {tapeToolsOpen ? (
        <MovableTapePanel>
          <button className={tapeMode ? "active" : ""} aria-label={t("camera.addMeasurement")} title={t("camera.addMeasurement")} aria-pressed={tapeMode} onClick={activateTapeAdd}>
            <Plus size={21} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <button className={tapeMoveMode ? "active" : ""} aria-label={t("camera.moveMeasurement")} title={t("camera.moveMeasurement")} aria-pressed={tapeMoveMode} onClick={activateTapeMove}>
            <MousePointer2 size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <button className={`tape-delete-button ${tapeDeleteMode ? "active" : ""}`} aria-label={t("camera.deleteMeasurement")} title={t("camera.deleteMeasurement")} aria-pressed={tapeDeleteMode} onClick={activateTapeDelete}>
            <X size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
          {onBarBetweenPoints ? (
            <button className={tapeBarMode ? "active" : ""} aria-label={t("camera.tapeBar")} title={t("camera.tapeBarHint")} aria-pressed={tapeBarMode} onClick={activateTapeBar}>
              <Cylinder size={20} strokeWidth={2.25} aria-hidden="true" />
            </button>
          ) : null}
          {tapeBarMode ? (
            <div className="tape-bar-fields">
              <span aria-hidden="true">Ø</span>
              <CompactMeasureField label={t("camera.tapeBarDiameter")} value={tapeBarDiameter} min={MIN_SHAPE_SIZE} max={BAR_MAX} workspace={workspace} onChange={(diameter) => { tapeBarRef.current.diameter = diameter; setTapeBarDiameter(diameter); }} />
              <span aria-hidden="true">+</span>
              <CompactMeasureField label={t("camera.tapeBarPast")} value={tapeBarPast} min={0} max={BAR_MAX} workspace={workspace} onChange={(past) => { tapeBarRef.current.past = past; setTapeBarPast(past); }} />
              <span aria-hidden="true">{lengthDisplayUnit(workspace).label}</span>
            </div>
          ) : null}
          <button className={tapeWholeEdges ? "active" : ""} aria-label={t("camera.tapeWholeEdges")} title={t("camera.tapeWholeEdgesHint")} aria-pressed={tapeWholeEdges} onClick={toggleTapeWholeEdges}>
            <Spline size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <button className={tapeElements ? "active" : ""} aria-label={t("camera.tapeElements")} title={t("camera.tapeElementsHint")} aria-pressed={tapeElements} onClick={toggleTapeElements}>
            <FoldHorizontal size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <button className={tapeModel.hidden ? "active" : ""} aria-label={tapeModel.hidden ? t("camera.showMeasurements") : t("camera.hideMeasurements")} title={tapeModel.hidden ? t("camera.showMeasurements") : t("camera.hideMeasurements")} aria-pressed={Boolean(tapeModel.hidden)} disabled={tapeModel.segments.length === 0} onClick={toggleTapeHidden}>
            {tapeModel.hidden ? <EyeOff size={20} strokeWidth={2.25} aria-hidden="true" /> : <Eye size={20} strokeWidth={2.25} aria-hidden="true" />}
          </button>
          <button className="tape-clear-button" aria-label={t("camera.deleteAllMeasurements")} title={t("camera.deleteAllMeasurements")} onClick={requestClearTape}>
            <Trash2 size={19} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <GuideHelpLink section="tapeMeasure" className="tape-popover-help" iconSize={20} strokeWidth={2.25} />
        </MovableTapePanel>
      ) : null}
    </div> : null}
    {measureShows("cornerRuler") ? <div className="corner-ruler-control-group">
      <button
        className={cornerRulerMode ? "active" : ""}
        data-tool-card="view-corner-ruler"
        aria-label={t("camera.cornerRulerTool")}
        title={t("camera.cornerRulerTool")}
        aria-pressed={cornerRulerMode}
        disabled={splitActive}
        onClick={toggleCornerRulerTool}
      >
        <FramingSquareIcon size={24} strokeWidth={2.15} aria-hidden="true" />
      </button>
    </div> : null}
    {measureShows("protractor") ? <div className="protractor-control-group">
      <button
        className={protractorOpen ? "active" : ""}
        data-tool-card="view-protractor"
        aria-label={t("camera.protractor")}
        title={t("camera.protractor")}
        aria-expanded={protractorOpen}
        aria-controls="protractor-tool-popover"
        disabled={splitActive}
        onClick={toggleProtractor}
      >
        <ProtractorIcon size={24} strokeWidth={2.15} aria-hidden="true" />
      </button>
      {protractorOpen ? (
        <MovableProtractorPanel>
          <button className={protractorKind === "points" ? "active" : ""} aria-label={t("camera.protractorPoints")} title={t("camera.protractorPointsHint")} aria-pressed={protractorKind === "points"} onClick={() => chooseProtractorKind("points")}>
            <ProtractorIcon size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <button className={protractorKind === "faces" ? "active" : ""} aria-label={t("camera.protractorFaces")} title={t("camera.protractorFacesHint")} aria-pressed={protractorKind === "faces"} onClick={() => chooseProtractorKind("faces")}>
            <Cuboid size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <button className={protractorKind === "axes" ? "active" : ""} aria-label={t("camera.protractorAxes")} title={t("camera.protractorAxesHint")} aria-pressed={protractorKind === "axes"} onClick={() => chooseProtractorKind("axes")}>
            <Axis3d size={20} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <button className="tape-clear-button" aria-label={t("camera.protractorClear")} title={t("camera.protractorClear")} onClick={clearProtractor}>
            <Trash2 size={19} strokeWidth={2.25} aria-hidden="true" />
          </button>
          <GuideHelpLink section="protractor" className="tape-popover-help" iconSize={20} strokeWidth={2.25} />
        </MovableProtractorPanel>
      ) : null}
    </div> : null}
    </div>
  );

  // The parts of a multiple selection for its inspector, found through a set instead of a search per part (Antigravity,
  // round 29), and kept while neither changes, so the inspector's size fields are not worked out again on every render.
  const selectedShapesForInspector = useMemo(() => {
    const ids = new Set(selectedIds);
    return shapes.filter((shape) => ids.has(shape.id));
  }, [shapes, selectedIds]);
  const followingLidIds = useMemo(() => {
    const ids = new Set<string>();
    for (const shape of selectedShapesForInspector) {
      if (lidFollows(shape, shapes)) ids.add(shape.id);
    }
    return ids;
  }, [selectedShapesForInspector, shapes]);
  const showStudUnits = useMemo(
    () => shouldShowStudUnit(workspace.units, shapes, selectedShape ? [selectedShape] : selectedShapesForInspector),
    [workspace.units, shapes, selectedShape, selectedShapesForInspector],
  );
  const transformOverlayShown = !workplaneMode && !splitActive && !pivotPickMode && !layFlatPickMode && !mateFacePick && !matePointPick?.picking && !cadFacePick && !paintPick && !surfaceRegionDrawing && Boolean(transformOverlay) && !alignMode && !mirrorMode && !tapeMode && !tapeDeleteMode && !tapeMoveMode && !tapeBarMode && !modifierActive;
  return (
    <main className="workplane-stage">
      {shownAxisLock ? <div className={`axis-lock-badge axis-${shownAxisLock}`} role="status">{t("axisLock.badge", { axis: shownAxisLock.toUpperCase() })}</div> : null}
      <ViewCube getRig={getViewCubeRig} cubeRef={viewCubeRef} onFace={setViewCubeFace} onTurn={letGoOfHeldView}>
        {viewHeld ? (
          <button
            type="button"
            className="view-lock-badge"
            aria-label={t("view.unlock")}
            aria-keyshortcuts="Escape"
            title={t("view.unlock")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={goBackFromHold}
          >
            <Lock size={13} strokeWidth={2.4} aria-hidden="true" />
          </button>
        ) : null}
      </ViewCube>
      {/* Scrollbars that slide the view, switched in the view bar (Discussion #1241). */}
      {viewScrollbarsOn && !pickOnly ? <ViewScrollbars threeRef={threeRef} /> : null}
      {/* An empty design says where to start, and that a tool can be found by its name (31.10.2026). */}
      {shapes.length === 0 && !pickOnly ? <p className="workplane-empty-hint">{t(emptyHintKey)}</p> : null}
      {secondViewWindow ? <SecondViewWindow popup={secondViewWindow} showHoverHints={workspace.showHoverHints} hoverHintsOffOnWorkplaneOnly={workspace.hoverHintsOffOnWorkplaneOnly} threeRef={threeRef} projectId={projectId} getSelectedIds={getSelectedIds} onClosed={closeSecondView} /> : null}

      {viewBars.viewBar ? (
      <div
        ref={cameraBarMove.panelRef}
        className={`camera-controls ${viewBars.measureBar ? "without-measure-tools" : ""} ${cameraControlsCollapsed ? "collapsed" : ""} ${cameraBarMove.dragging ? "moving" : ""}`}
        style={cameraBarMove.style}
        aria-label={t("camera.controls")}
        data-help-section="cameraBar"
        {...cameraBarPeek.barProps}
      >
        <CameraBarHandle move={cameraBarMove} collapsed={cameraControlsCollapsed || cameraBarPeek.peeking} showName={cameraControlsCollapsed} name={t("camera.controls")} showLabel={t("camera.show")} hideLabel={t("camera.hide")} onToggle={() => cameraBarPeek.toggle(() => (cameraControlsCollapsed ? setCameraControlsCollapsed(false) : collapseCameraControls()))} />
        {cameraControlsCollapsed ? null : (
          <>
            {barShows("home", "focus") ? <div className="camera-group">
            {barShows("home") ? <button data-tool-card="view-home" aria-label={t("camera.home")} aria-keyshortcuts="Home" title={t("camera.shortcut", { label: t("camera.home"), keys: comboLabel("Home") })} onClick={resetView}>
              <Home size={24} strokeWidth={2.25} />
            </button> : null}
            {barShows("focus") ? <button
              data-tool-card="view-focus"
              aria-label={t("camera.focusSelection")}
              aria-keyshortcuts="F Shift+F"
              title={t("camera.shortcut", { label: t("camera.focusSelection"), keys: "F" })}
              // As F does: with nothing selected the whole scene, never a greyed-out button (#1082).
              onClick={() => {
                if (!focusSelection()) resetView();
              }}
            >
              <Crosshair size={24} strokeWidth={2.25} />
            </button> : null}
            </div> : null}
            {barShows("zoomIn", "zoomOut") || touchDevice ? <div className="camera-group">
            {barShows("zoomIn") ? <button className="camera-zoom-button" data-tool-card="view-zoom-in" aria-label={t("camera.zoomIn")} aria-keyshortcuts="+" title={t("camera.shortcut", { label: t("camera.zoomIn"), keys: "+" })} onClick={() => zoomCamera(ZOOM_STEP_IN)}>
              <Plus size={28} strokeWidth={2.15} />
            </button> : null}
            {barShows("zoomOut") ? <button className="camera-zoom-button" data-tool-card="view-zoom-out" aria-label={t("camera.zoomOut")} aria-keyshortcuts="-" title={t("camera.shortcut", { label: t("camera.zoomOut"), keys: "−" })} onClick={() => zoomCamera(ZOOM_STEP_OUT)}>
              <Minus size={28} strokeWidth={2.15} />
            </button> : null}
            {/* Zwei Finger zoomen und schieben von selbst. Zum Drehen fehlt die
                Geste, also gibt es sie hier als Umschalter - und er steht nur
                da, wo mit dem Finger gearbeitet wird. */}
            {touchDevice ? (
              <button
                className={`camera-touch-rotate${touchRotate ? " active" : ""}`}
                data-tool-card="view-touch-rotate"
                aria-label={t("camera.touchRotate")}
                title={t("camera.touchRotateHint")}
                aria-pressed={touchRotate}
                onClick={() => setTouchRotate((current) => !current)}
              >
                <Rotate3d size={26} strokeWidth={2.15} />
              </button>
            ) : null}
            {/* Which handles a finger reaches (Discussion #1747): all, only moving, the size or turning, or none (#2019). */}
            {touchDevice ? (
              <button
                className={`camera-touch-handles${touchHandleMode !== "all" ? " active" : ""}`}
                data-tool-card="view-touch-handles"
                aria-label={t(`camera.touchHandles.${touchHandleMode}`)}
                title={`${t(`camera.touchHandles.${touchHandleMode}`)} - ${t("camera.touchHandlesHint")}`}
                aria-pressed={touchHandleMode !== "all"}
                onClick={() => {
                  const next = nextTouchHandleMode(touchHandleMode);
                  setTouchHandleMode(next);
                  saveTouchHandleMode(next);
                  onNotice?.(t(`camera.touchHandles.${next}`));
                }}
              >
                {touchHandleMode === "move" ? <Move size={24} strokeWidth={2.15} />
                  : touchHandleMode === "size" ? <Scaling size={24} strokeWidth={2.15} />
                  : touchHandleMode === "turn" ? <RotateCw size={24} strokeWidth={2.15} />
                  : touchHandleMode === "off" ? <PointerOff size={24} strokeWidth={2.15} />
                  : <Pointer size={24} strokeWidth={2.15} />}
              </button>
            ) : null}
            </div> : null}
            {barShows("projection", "scrollbars") || (secondViewSupported && barShows("secondView")) ? <div className="camera-group">
            {barShows("projection") ? <button
              className={orthographicView ? "active" : ""}
              data-tool-card="view-projection"
              aria-label={t("camera.orthographic")}
              aria-keyshortcuts="O"
              aria-pressed={orthographicView}
              title={t("camera.shortcut", {
                label: orthographicView ? t("camera.perspective") : t("camera.orthographic"),
                keys: "O",
              })}
              onClick={toggleProjection}
            >
              <Cuboid size={24} strokeWidth={2.15} aria-hidden="true" />
            </button> : null}
            {/* The second view in a window of its own. Not on a phone or a tablet. */}
            {secondViewSupported && barShows("secondView") ? (
              <button
                className={secondViewWindow ? "active" : ""}
                data-tool-card="view-second-view"
                aria-label={secondViewWindow ? t("camera.closeSecondView") : t("camera.secondView")}
                aria-pressed={Boolean(secondViewWindow)}
                title={secondViewWindow ? t("camera.closeSecondView") : t("camera.secondView")}
                onClick={toggleSecondView}
              >
                <PictureInPicture2 size={24} strokeWidth={2.15} aria-hidden="true" />
              </button>
            ) : null}
            {barShows("scrollbars") ? <button
              className={viewScrollbarsOn ? "active" : ""}
              data-tool-card="view-scrollbars"
              aria-label={viewScrollbarsOn ? t("camera.hideScrollbars") : t("camera.showScrollbars")}
              title={viewScrollbarsOn ? t("camera.hideScrollbars") : t("camera.showScrollbars")}
              aria-pressed={viewScrollbarsOn}
              onClick={toggleViewScrollbars}
            >
              <ViewScrollbarsIcon size={24} strokeWidth={2.15} aria-hidden="true" />
            </button> : null}
            </div> : null}
            {barShows("plates", "detail", "section") || workplaneButtonsShown ? <div className="camera-group">
            {barShows("plates") ? <div className="workplane-display-control-group">
              <button
                className={workplaneLayerHidden ? "active" : ""}
                data-tool-card="view-plates"
                aria-label={platesSwitchLabel}
                title={platesSwitchLabel}
                aria-pressed={workplaneLayerHidden}
                onClick={() => setWorkplaneLayerHidden((current) => !current)}
              >
                <GridEyeIcon size={25} strokeWidth={2.1} crossed={workplaneLayerHidden} aria-hidden="true" />
              </button>
            </div> : null}
            {barShows("detail") ? <DetailLevelControl
              view="editor"
              sources={{
                notes: { on: notesVisible, turnOn: () => onToggleNotes?.() },
                referencePoints: { on: notesVisible, turnOn: () => onToggleNotes?.() },
                plateLabels: { on: workspace.showPlateLabels !== false, turnOn: () => changeWorkspace((current) => ({ ...current, showPlateLabels: true })) },
                axes: { on: workspace.showAxes, turnOn: () => changeWorkspace((current) => ({ ...current, showAxes: true })) },
                grid: { on: workspace.showGrid && !workplaneLayerHidden, turnOn: () => {
                  setWorkplaneLayerHidden(false);
                  if (!workspace.showGrid) changeWorkspace((current) => ({ ...current, showGrid: true }));
                } },
                dimensions: { on: workspace.dimensionsAlwaysVisible && !dimensionsOff, turnOn: () => {
                  showDimensions(true);
                  if (!workspace.dimensionsAlwaysVisible) changeWorkspace((current) => ({ ...current, dimensionsAlwaysVisible: true }));
                } },
                handles: { on: !handlesOff, turnOn: () => setHandlesOff(false) },
                distances: { on: (moveDimensionsEnabled || originDimensionsEnabled) && !dimensionsOff, turnOn: () => {
                  showDimensions(true);
                  if (moveDimensionsEnabled || originDimensionsEnabled) return;
                  changeMoveDimensionsEnabled(true);
                  changeOriginDimensionsEnabled(true);
                } },
              }}
            /> : null}
            {workplaneButtonsShown ? <div className="workplane-control-group">
              {barShows("workplane") ? <button
                className={workplaneMode && !faceSketchPick ? "active" : ""}
                data-tool-card="view-workplane"
                aria-label={t("camera.placeWorkplane")}
                title={t("camera.shortcut", { label: t("camera.placeWorkplane"), keys: "W" })}
                aria-pressed={workplaneMode && !faceSketchPick}
                disabled={splitActive}
                onClick={togglePlacementWorkplane}
              >
                <PanelsTopLeft size={25} strokeWidth={2.1} aria-hidden="true" />
              </button> : null}
              {onToggleFaceSketchTool && barShows("faceSketch") ? (
                <button
                  className={faceSketchPick ? "active" : ""}
                  data-tool-card="view-face-sketch"
                  aria-label={t("camera.sketchFromFace")}
                  title={t("camera.sketchFromFaceHint")}
                  aria-pressed={faceSketchPick}
                  disabled={splitActive}
                  onClick={toggleFaceSketchTool}
                >
                  <SquareDashedMousePointer size={24} strokeWidth={2.1} aria-hidden="true" />
                </button>
              ) : null}
              {onSketchFromOutline && barShows("outlineSketch") ? (
                <button
                  data-tool-card="view-outline-sketch"
                  aria-label={t("camera.sketchFromOutline")}
                  title={selectedIds.length > 0 ? t("camera.sketchFromOutlineHint") : t("status.outlineSketchSelect")}
                  aria-disabled={splitActive || selectedIds.length === 0 ? true : undefined}
                  onClick={splitActive || selectedIds.length === 0 ? undefined : onSketchFromOutline}
                >
                  <Scan size={23} strokeWidth={2.1} aria-hidden="true" />
                </button>
              ) : null}
              {barShows("lookOntoWorkplane") ? <button
                data-tool-card="view-look-onto-workplane"
                aria-label={t("camera.lookOntoWorkplane")}
                aria-keyshortcuts="P"
                title={t("camera.shortcut", { label: t("camera.lookOntoWorkplane"), keys: "P" })}
                onClick={lookOntoWorkplane}
              >
                <ScanEye size={24} strokeWidth={2.1} aria-hidden="true" />
              </button> : null}
              {!placementWorkplaneIsBase(placementWorkplane) && onToggleWorkplaneHidden && barShows("workplaneVisible") ? (
                <button
                  className={`workplane-visibility-toggle ${workplaneHidden ? "active" : ""}`}
                  data-tool-card="view-workplane-visible"
                  aria-label={workplaneHidden ? t("camera.showFaceWorkplane") : t("camera.hideFaceWorkplane")}
                  title={workplaneHidden ? t("camera.showFaceWorkplane") : t("camera.hideFaceWorkplane")}
                  aria-pressed={workplaneHidden}
                  onClick={onToggleWorkplaneHidden}
                >
                  {workplaneHidden ? <EyeOff size={22} strokeWidth={2.1} aria-hidden="true" /> : <Eye size={22} strokeWidth={2.1} aria-hidden="true" />}
                </button>
              ) : null}
              {/* Wer die Ebene loswerden will, sucht neben dem Auge - das blendet nur aus (#108). */}
              {!placementWorkplaneIsBase(placementWorkplane) && barShows("workplaneReset") ? (
                <button
                  className="workplane-reset-button"
                  data-tool-card="view-workplane-reset"
                  aria-label={t("camera.resetWorkplane")}
                  title={t("camera.resetWorkplane")}
                  disabled={splitActive}
                  onClick={resetPlacementWorkplane}
                >
                  <ArrowDownToLine size={22} strokeWidth={2.1} aria-hidden="true" />
                </button>
              ) : null}
            </div> : null}
            {barShows("section") ? sectionGroup : null}
            </div> : null}
            {viewBars.measureBar || !barShows("tape", "cornerRuler", "protractor") ? null : measureGroup}
            {onNoteTool && onToggleNotes && barShows("note", "noteVisible") ? (
              <div className="camera-group note-control-group" role="group" aria-label={t("visibility.notes")}>
                {barShows("note") ? <button
                  className={noteMode ? "active" : ""}
                  data-tool-card="view-note"
                  aria-label={t("editor.tool.note")}
                  aria-pressed={noteMode}
                  title={t("editor.tool.note")}
                  onClick={onNoteTool}
                >
                  <ToolbarNoteIcon />
                </button> : null}
                {barShows("noteVisible") ? <button
                  className={`note-visibility-button ${notesShown ? "" : "active"}`}
                  data-tool-card="view-note-visible"
                  aria-label={t("visibility.notes")}
                  aria-pressed={!notesShown}
                  title={noteCount > 0 ? `${t("visibility.notes")} (${noteCount})` : t("visibility.notes")}
                  disabled={noteCount === 0 && !shapes.some((shape) => !shape.hidden && !shape.previewOnly && Boolean(shape.rotationPivot))}
                  onClick={onToggleNotes}
                >
                  {notesShown ? <Eye size={22} strokeWidth={2.1} aria-hidden="true" /> : <EyeOff size={22} strokeWidth={2.1} aria-hidden="true" />}
                  {/* Hidden notes still say they are there, so a project's notes are not missed (#2134). */}
                  {!notesShown && noteCount > 0 ? <span className="visibility-hidden-badge note-hidden-badge" aria-hidden="true">{noteCount}</span> : null}
                </button> : null}
              </div>
            ) : null}
          </>
        )}
      </div>
      ) : null}
      {viewBars.measureBar ? (
        <MeasureBar collapsed={measureBarCollapsed} onToggle={() => (measureBarCollapsed ? setMeasureBarCollapsed(false) : collapseMeasureBar())}>
          {measureGroup}
          {/* Without the view bar the section view keeps its place here, with the measuring tools. */}
          {viewBars.viewBar ? null : sectionGroup}
        </MeasureBar>
      ) : null}

      <section ref={workplaneWrapRef} className={`workplane-wrap ${noteMode ? "note-mode" : ""} ${workplaneMode ? "placing-workplane" : ""} ${splitActive ? "split-mode" : ""} ${splitHandleState ? `split-handle-${splitHandleState}` : ""} ${splitSurfacePick ? "split-picking" : ""} ${splitSurfacePick && splitPickOverFace ? "split-pick-over-face" : ""} ${cruiseAsset || carryIds?.length ? "cruising" : ""} ${tapeMode ? "tape-mode" : ""} ${tapeDeleteMode ? "tape-delete-mode" : ""} ${tapeMoveMode ? "tape-move-mode" : ""} ${cornerRulerMode ? "corner-ruler-mode" : ""} ${protractorOpen ? "protractor-mode" : ""} ${pivotPickMode || layFlatPickMode || mateFacePick || matePointPick?.picking || cadFacePick || paintPick || surfaceRegionDrawing || moldPreview?.openingPick ? "pivot-pick-mode" : ""} ${modifierActive ? "modifier-edge-pick" : ""} ${sectionMeasureMode && sectionSettings.enabled ? "section-measure-mode" : ""} ${workspace.dimensionAxisColors ? "dimension-axis-colors" : ""}`} aria-label={t("aria.workplane")}>
        <div className="workplane-plane" onPointerDownCapture={(event) => { if (releaseControlForView(event.currentTarget, event.target) && event.button === 0) onFieldLeft?.(); }}>
          <div
            className="three-workplane-host"
            ref={hostRef}
            onDragOver={(event) => {
              event.preventDefault();
              // Shapes from the library, the own shapes and files from the computer (imported) are taken here; without
              // an import to hand them to, a file shows that it cannot be dropped (Antigravity, round 21).
              const types = Array.from(event.dataTransfer.types);
              const ours = types.includes("application/x-layerling-shape") || types.includes("application/x-layerling-my-shape");
              event.dataTransfer.dropEffect = ours || !types.includes("Files") || onDropFiles ? "copy" : "none";
            }}
            onDrop={handleDrop}
            onPointerDown={pickOnly ? pickOnlyPointer.onPointerDown : handlePointerDown}
            onPointerMove={pickOnly ? (event) => { pickOnlyPointer.onPointerMove(event); handlePointerMove(event); } : handlePointerMove}
            onPointerUp={pickOnly ? pickOnlyPointer.onPointerUp : finishDrag}
            onPointerCancel={pickOnly ? pickOnlyPointer.onPointerCancel : finishDrag}
            onLostPointerCapture={pickOnly ? pickOnlyPointer.onPointerCancel : finishDrag}
            onPointerLeave={handlePointerLeave}
          />
          {!workplaneMode && !splitActive ? <SelectionCounter count={selectedIds.length} hostRef={hostRef} /> : null}
          {!workplaneMode && !splitActive && !pickOnly ? plateBar : null}
          {!workplaneMode && !splitActive && marqueeRect ? <div className={marqueeTouching ? "selection-marquee touching" : "selection-marquee"} style={marqueeRect} /> : null}
          {(paintPick || surfaceRegionDrawing) && paintLassoPoints ? (
            <svg className="paint-lasso-overlay" aria-hidden="true">
              <polygon points={paintLassoPoints} />
            </svg>
          ) : null}
          {(paintPick?.mode === "brush" || paintPick?.mode === "circle" || paintPick?.mode === "smooth") && paintBrushMarks?.length ? (
            <svg className="paint-lasso-overlay paint-brush-overlay" aria-hidden="true" style={{ color: paintPick.mode === "smooth" ? "#ffffff" : paintPick.color ?? "#ffffff" }}>
              {paintBrushMarks.length === 1 ? <circle cx={paintBrushMarks[0].x} cy={paintBrushMarks[0].y} r={paintBrushMarks[0].width / 2} /> : null}
              {paintBrushMarks.slice(1).map((mark, index) => (
                <line key={index} x1={paintBrushMarks[index].x} y1={paintBrushMarks[index].y} x2={mark.x} y2={mark.y} strokeWidth={(mark.width + paintBrushMarks[index].width) / 2} />
              ))}
            </svg>
          ) : null}
          {paintPick?.mode === "height" ? <div ref={paintBandReadoutRef} className="dimension-label split-drag-readout" hidden /> : null}
          {paintPick?.mode === "magnet" && paintMagnetDraw ? (
            <svg className="paint-lasso-overlay paint-magnet-overlay" aria-hidden="true">
              <polyline className="laid" points={paintMagnetDraw.laid} />
              {paintMagnetDraw.ahead ? <polyline className="ahead" points={paintMagnetDraw.ahead} /> : null}
              {paintMagnetDraw.anchors.map((anchor, index) => <circle key={index} className={index === 0 ? "first" : undefined} cx={anchor.x} cy={anchor.y} r={index === 0 ? 5 : 3.5} />)}
            </svg>
          ) : null}
          {!workplaneMode && !splitActive && moveDimensionsEnabled && !dimensionsHidden && detail.distances && moveDimensionOverlay ? (
            <MoveDimensionOverlay
              overlay={moveDimensionOverlay}
              active={moveDimensionOverlay.active}
              onCommit={commitMoveDimension}
            />
          ) : null}
          {splitActive && splitPlane && splitDragReadout ? (
            <div className="dimension-label split-drag-readout" style={{ left: splitDragReadout.x, top: splitDragReadout.y }}>
              {signedLengthText(splitShownDistance(splitPlane.axis, splitDragReadout.startPosition, splitPlane.position), workspace)}
            </div>
          ) : null}
          {!workplaneMode && !splitActive && originDimensionsEnabled && !dimensionsHidden && detail.distances && originDimensionOverlay ? (
            <OriginDimensionOverlay overlay={originDimensionOverlay} />
          ) : null}
          {!workplaneMode && !splitActive && !dimensionsHidden && detail.dimensions && pinnedSizeOverlay ? (
            <PinnedSizeOverlay
              // The lone selected body's own overlay shows its pinned sizes, as long as that overlay is up.
              // So does a selection of several bodies for its overall size (Discussion #2464).
              overlay={{ ...pinnedSizeOverlay, marks: pinnedSizeOverlay.marks.filter((mark) => !(transformOverlayShown && (mark.selectionIds
                ? selectionPinKey(mark.selectionIds) === selectionPinKey(selectedIds)
                : !mark.partPath && selectedIds.length === 1 && selectedIds[0] === mark.shapeId))) }}
              onSelect={(mark) => {
                if (mark.selectionIds) onSelectShape(mark.selectionIds);
                else if (mark.partPath && onOpenGroupPart) onOpenGroupPart(mark.shapeId, mark.partPath[0]);
                else onSelectShape(mark.shapeId);
              }}
              onUnpin={(mark) => {
                const shape = shapesRef.current.find((entry) => entry.id === mark.shapeId);
                if (!shape) return;
                if (mark.selectionIds) {
                  // The bodies still standing find the pin they were given, also one made for more of them.
                  if (onUpdatePins && mark.pinAxis !== "inner") onUpdatePins(toggleSelectionPinChanges(shapesRef.current, mark.selectionIds, mark.pinAxis, mark.selectionKey));
                } else if (mark.partPath) {
                  const groupedShapes = groupedShapesWithPartPin(shape, mark.partPath, mark.pinAxis);
                  if (groupedShapes && onUpdatePins) onUpdatePins([{ id: shape.id, patch: { groupedShapes } }]);
                } else {
                  onUpdateShape(mark.shapeId, togglePinnedSizePatch(shape, mark.pinAxis));
                }
              }}
            />
          ) : null}
          {!presentationMode && notesVisible && detail.referencePoints && unselectedPivotsOverlay && unselectedPivotsOverlay.markers.length > 0 ? (
            <UnselectedPivotsOverlay overlay={unselectedPivotsOverlay} />
          ) : null}
          {transformOverlayShown && transformOverlay ? (
            <TransformOverlay
              // Q leaves out what shows by itself; a handle pointed at still shows its size.
              // Height above the plate belongs to "Distances" in the Detail level (Discussion #2673).
              box={withoutPushing(transformOverlayForDetail(transformOverlay, !dimensionsHidden && detail.dimensions, !dimensionsHidden && detail.distances), selectionOnRail)}
              measureKey={pinnedMeasureKey ?? hoverMeasureKey}
              editingDimension={editingDimension}
              editingCorner={editingCorner}
              editingRotation={editingRotation}
              rotationReadout={rotationReadout}
              angleBadge={dimensionsHidden || !detail.dimensions ? null : angleBadge}
              letterSize={dimensionsHidden || !detail.dimensions ? null : letterSizeTag}
              locked={selectionLocked}
              showSlideArrows={workspace.showSlideArrows}
              sizeLocked={selectionSizeLocked}
              handleMode={transformHandleMode}
              showRotationWheel={activeRotationWheel}
              hideSelectionChrome={activeTransformKind === "rotate"}
              hideDimensionMarks={false}
              rotationWheelAxis={rotationWheelAxis}
              pinnedRotationWheelView={pinnedRotationWheelView}
              onBeginCameraDrag={beginCameraDragFromOverlay}
              onCameraWheel={forwardCameraWheelFromOverlay}
              onBeginPivotDrag={onPivotPick ? beginPivotDrag : undefined}
              onBeginTransform={beginTransform}
              onMoveTransform={updateTransform}
              onFinishTransform={finishTransform}
              onHoverMeasure={setHoverMeasureKey}
              onPinMeasure={setPinnedMeasureKey}
              onBeginDimensionEdit={beginDimensionEdit}
              pinnedAxes={selectedPinTarget ? pinnedSizesOf(selectedPinTarget) : selectedIds.length > 1 && onUpdatePins ? selectionPinnedAxes(shapes, selectedIds) : undefined}
              onTogglePin={selectedPinTarget
                ? (axis: PinnedSizeAxis) => onUpdateShape(selectedPinTarget.id, togglePinnedSizePatch(selectedPinTarget, axis))
                // The overall size of several bodies (Discussion #2464).
                : selectedIds.length > 1 && onUpdatePins
                  ? (axis: PinnedSizeAxis) => { if (axis !== "inner") onUpdatePins(toggleSelectionPinChanges(shapesRef.current, selectedIds, axis)); }
                  : undefined}
              onBeginLiftEdit={beginLiftEdit}
              onBeginCornerEdit={beginCornerEdit}
              onEditingCornerChange={(axis, value) => {
                cornerEditedRef.current.add(axis);
                setEditingCorner((current) => (current ? { entries: current.entries.map((entry) => (entry.axis === axis ? { ...entry, value } : entry)) } : current));
              }}
              onCommitCornerEdit={commitCornerEdit}
              onCancelCornerEdit={cancelCornerEdit}
              onEditingDimensionChange={(value) => {
                dimensionEditedRef.current = true;
                setEditingDimension((current) => (current ? { ...current, value } : current));
              }}
              onCommitDimensionEdit={commitDimensionEdit}
              onTabDimensionEdit={tabDimensionEdit}
              onCancelDimensionEdit={cancelDimensionEdit}
              onBeginRotationEdit={beginRotationEdit}
              onEditingRotationChange={(value) => {
                rotationEditedRef.current = true;
                setEditingRotation((current) => (current ? { ...current, value } : current));
              }}
              onCommitRotationEdit={() => commitRotationEdit()}
              onTurnToTick={commitRotationEdit}
              onPickTurnDirection={pickTurnDirection}
              onCancelRotationEdit={cancelRotationEdit}
            />
          ) : null}
          {shownNotes && shownNotes.notes.length > 0 ? (
            <NoteOverlay
              overlay={shownNotes}
              editingId={editingNoteId}
              onPinPointerDown={handleNotePinPointerDown}
              onPinPointerMove={handleNotePinPointerMove}
              onPinPointerUp={handleNotePinPointerUp}
              onToggle={toggleNoteCard}
              onTextChange={(id, text) => onNoteUpdate?.(id, { text }, true)}
              // Beim Verlassen des Feldes steht der Text im Verlauf, auch wenn
              // die Hand zwischendurch nie lange genug stillstand.
              onTextCommit={(id) => onNoteUpdate?.(id, {})}
              onDetach={(id) => onNoteUpdate?.(id, { anchor: undefined })}
              onForAiChange={(id, forAi) => onNoteUpdate?.(id, { forAi })}
              onRemove={(id) => onNoteRemove?.(id)}
              onEditingIdChange={setEditingNoteId}
              workspace={workspace}
              onPointChange={(id, patch) => onNoteUpdate?.(id, patch)}
              pointCardOffset={pointCardOffset}
              pointCardOffsets={pointCardOffsets}
              onPointCardOffsetChange={changePointCardOffset}
              onRemoveAllPoints={onRemoveAllReferencePoints}
              onRemoveAllGuideLines={onRemoveAllGuideLines}
              // Its pin would cover the red marker, which the pointer is to take there.
              coveredPivot={transformOverlayShown && onPivotPick && transformOverlay?.pivotMarker && rotationPivot ? rotationPivot : null}
            />
          ) : null}
          {!workplaneMode && !splitActive && alignOverlay ? (
            <AlignOverlay
              overlay={alignOverlay}
              onAlign={onAlignSelection}
              onPreview={(axis, target, size, spread, middleOnSide) => {
                if (threeRef.current) threeRef.current.alignPreviewActive = true;
                onAlignPreview(axis, target, size, spread, middleOnSide);
              }}
              onPreviewClear={() => {
                if (threeRef.current) threeRef.current.alignPreviewActive = false;
                onAlignPreviewClear();
              }}
            />
          ) : null}
          {!workplaneMode && !splitActive && mirrorOverlay ? <MirrorOverlay overlay={mirrorOverlay} onMirror={onMirrorSelection} onPreview={onMirrorPreview} onPreviewClear={onMirrorPreviewClear} /> : null}
          {!splitActive && sectionMeasureOverlay ? <SectionMeasureOverlay overlay={sectionMeasureOverlay} /> : null}
          {clearanceMarkOverlay ? <ClearanceMarkOverlay overlay={clearanceMarkOverlay} /> : null}
          {shellWallsOverlay && selectedShape && shellWalls && !workplaneMode && !splitActive ? (
            <ShellWallsOverlay
              overlay={shellWallsOverlay}
              shape={selectedShape}
              source={shellWalls.source}
              pick={shellWallsPick}
              threeRef={threeRef}
              onPick={setShellWallsPick}
              onWallsChange={shellWalls.onWallsChange}
              onScoopsChange={shellWalls.onScoopsChange}
            />
          ) : null}
          {gridfinityDividersOverlay && selectedShape && transformOverlayShown && !shellWalls ? (
            <GridfinityDividersOverlay
              key={selectedShape.id}
              overlay={gridfinityDividersOverlay}
              shape={selectedShape}
              threeRef={threeRef}
              dragRef={gridfinityDividerDragRef}
              onUpdateShape={onUpdateShape}
              onInteractionActiveChange={onInteractionActiveChange}
              onBeginCameraDrag={beginCameraDragFromOverlay}
              onCameraWheel={forwardCameraWheelFromOverlay}
            />
          ) : null}
          {!workplaneMode && !splitActive && tapeOverlay && (tapeOverlay.points.length > 0 || tapeOverlay.hover) ? (
            <TapeOverlay
              overlay={tapeOverlay}
              startPointId={tapeModel.startPointId}
              active={tapeMode || tapeMoveMode}
              deleteMode={tapeDeleteMode}
              barMode={tapeBarMode}
              quickDelete={tapeMode && tapeQuickDelete}
              moveMode={tapeMoveMode}
              onPointPointerDown={handleTapePointPointerDown}
              onPointPointerMove={handleTapePointPointerMove}
              onPointPointerUp={handleTapePointPointerUp}
              onSegmentPointerDown={handleTapeSegmentPointerDown}
              onMarkMiddle={onAddReferencePoints ? markTapeMiddle : undefined}
              onEditLength={beginTapeLengthEdit}
              editingLengthId={tapeLengthEditing?.segmentId ?? null}
            />
          ) : null}
          {!workplaneMode && !splitActive && rulerDimensionOverlay && rulerDimensionOverlay.items.length > 0 ? (
            <RulerDimensionOverlay
              overlay={rulerDimensionOverlay}
              onLabelClick={beginRulerDimensionEdit}
              onHandlePointerDown={handleRulerDuplicatePointerDown}
              onHandlePointerMove={handleRulerDuplicatePointerMove}
              onHandlePointerUp={handleRulerDuplicatePointerUp}
            />
          ) : null}
          {!workplaneMode && !splitActive && protractorOverlay ? <ProtractorOverlay overlay={protractorOverlay} /> : null}
          {!workplaneMode && !splitActive && cornerRulerOverlay && cornerRulerOverlay.items.length > 0 ? (
            <CornerRulerToolOverlay
              overlay={cornerRulerOverlay}
              onHandlePointerDown={handleCornerRulerHandlePointerDown}
              onHandlePointerMove={handleCornerRulerHandlePointerMove}
              onHandlePointerUp={handleCornerRulerHandlePointerUp}
              onDelete={removeCornerRuler}
              onToggleMode={toggleCornerRulerMode}
              onToggleAxisMode={toggleCornerRulerAxisMode}
              onToggleOcclude={toggleCornerRulerOcclude}
              onToggleSelectedOnly={toggleCornerRulerSelectedOnly}
              onArmEndPointerDown={handleCornerRulerArmPointerDown}
              onArmEndPointerMove={handleCornerRulerArmPointerMove}
              onArmEndPointerUp={handleCornerRulerArmPointerUp}
              onArmsToPlate={cornerRulerArmsToPlate}
              onToggleArm={toggleCornerRulerArm}
              onCoordinateClick={beginRulerCoordinateEdit}
            />
          ) : null}
          {!workplaneMode && !splitActive && rulerDimensionEditing ? (
            <input
              className="dimension-input" autoComplete="off"
              style={{ "--overlay-x": `${rulerDimensionEditing.x}px`, "--overlay-y": `${rulerDimensionEditing.y}px` } as CSSProperties}
              value={rulerDimensionEditing.value}
              autoFocus
              inputMode="text"
              data-wheel-step="length"
              onPointerDown={(event) => event.stopPropagation()}
              onFocus={(event) => event.currentTarget.select()}
              onInput={() => { rulerDimensionEditedRef.current = true; }}
              onChange={(event) => { rulerDimensionEditedRef.current = true; setRulerDimensionEditing((edit) => edit && { ...edit, value: event.target.value }); }}
              onBlur={commitRulerDimensionEdit}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitRulerDimensionEdit();
                if (event.key === "Escape") {
                  event.preventDefault();
                  markEscapeHandled(event.nativeEvent);
                  cancelRulerDimensionEdit();
                }
              }}
            />
          ) : null}
          {!workplaneMode && !splitActive && rulerDuplicateEditing ? (
            <input
              className="dimension-input" autoComplete="off"
              style={{ "--overlay-x": `${rulerDuplicateEditing.x}px`, "--overlay-y": `${rulerDuplicateEditing.y}px` } as CSSProperties}
              value={rulerDuplicateEditing.value}
              autoFocus
              inputMode="text"
              data-wheel-step="length"
              onPointerDown={(event) => event.stopPropagation()}
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => setRulerDuplicateEditing((edit) => edit && { ...edit, value: event.target.value })}
              onBlur={commitRulerDuplicateEdit}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitRulerDuplicateEdit();
                if (event.key === "Escape") {
                  event.preventDefault();
                  markEscapeHandled(event.nativeEvent);
                  cancelRulerDuplicateEdit();
                }
              }}
            />
          ) : null}
          {!workplaneMode && !splitActive && rulerCoordinateEditing ? (
            <input
              className="dimension-input ruler-coordinate-input" autoComplete="off"
              style={{ "--overlay-x": `${rulerCoordinateEditing.x}px`, "--overlay-y": `${rulerCoordinateEditing.y}px` } as CSSProperties}
              value={rulerCoordinateEditing.value}
              autoFocus
              inputMode="text"
              data-wheel-step="length"
              onPointerDown={(event) => event.stopPropagation()}
              onFocus={(event) => event.currentTarget.select()}
              onInput={() => { rulerCoordinateEditedRef.current = true; }}
              onChange={(event) => { rulerCoordinateEditedRef.current = true; setRulerCoordinateEditing((edit) => edit && { ...edit, value: event.target.value }); }}
              onBlur={commitRulerCoordinateEdit}
              onKeyDown={(event) => {
                if (event.key === "Enter") commitRulerCoordinateEdit();
                if (event.key === "Escape") {
                  event.preventDefault();
                  markEscapeHandled(event.nativeEvent);
                  cancelRulerCoordinateEdit();
                }
              }}
            />
          ) : null}
          {!workplaneMode && !splitActive && tapeLengthEditing ? (
            <TapeLengthField
              key={tapeLengthEditing.segmentId}
              x={tapeLengthEditing.x}
              y={tapeLengthEditing.y}
              length={tapeLengthEditing.length}
              axes={tapeLengthEditing.axes}
              onApply={commitTapeLengthEdit}
              onCancel={() => setTapeLengthEditing(null)}
            />
          ) : null}
          {!workplaneMode && !splitActive && rulerDuplicatePreview ? (
            <span className="ruler-duplicate-preview" style={{ left: rulerDuplicatePreview.x, top: rulerDuplicatePreview.y }}>
              {shownNumber(rulerDuplicatePreview.label)}
            </span>
          ) : null}
        </div>
      </section>

      {selectedShape && !splitActive && !modifierActive && !tapeMode && !tapeDeleteMode && !tapeMoveMode && !tapeBarMode ? (
        <TagSideViewContext.Provider value={showTagSide}>
        <ShapeInspector
          shape={shapeWithParametricSource(shapeInDesign ?? selectedShape)}
          snap={snap}
          snapOpen={snapOpen}
          onUnitsChange={changeUnits}
          workspace={workspace}
          onUpdate={(patch, options) => {
            clearMoveDimensions();
            onUpdateShape(selectedShape.id, patchFromInspector(shapeInDesign ?? selectedShape, patch, options, proportionLockRef.current, lastResizeAnchorRef.current, placementWorkplaneRef.current, growFromCenterRef.current));
          }}
          proportionLock={proportionLock}
          onProportionLockChange={changeProportionLock}
          growFromCenter={growFromCenter}
          onGrowFromCenterChange={changeGrowFromCenter}
          onBentTubeSegmentChange={changeBentTubeSegment}
          bentTubePick={bentTubePick}
          onShapeDefaultsChange={(kind, entry) => {
            changeWorkspace((current) => ({ ...current, shapeCustomizations: withShapeDefaults(current.shapeCustomizations, kind, entry) }));
            // A new design starts with them too, not only this one (#483).
            saveShapeDefaultsForNewDesigns(kind, entry);
          }}
          onBrickFitForAll={onSelectionUpdateShapes ? (fit) => {
            // One undo step for the bricks there are; new ones start with the fit, in new designs too (Discussion #2995).
            const message = brickFitMessage(fit, brickMeasures(brickSettings(shapeWithParametricSource(shapeInDesign ?? selectedShape))).scale);
            const changes = brickFitChanges(shapes, fit);
            if (changes.length > 0) {
              clearMoveDimensions();
              onSelectionUpdateShapes(changes, message);
            }
            changeWorkspace((current) => ({ ...current, shapeCustomizations: withBrickFit(current.shapeCustomizations, fit) }));
            saveBrickFitForNewDesigns(fit);
            onNotice?.(message);
          } : undefined}
          onMakeBrickFitTest={onMakeBrickFitTest}
          onMakePipeTestRings={onMakePipeTestRings}
          onMakeThreadCounterpart={onMakeThreadCounterpart}
          onSnapChange={chooseSnapGrid}
          onSnapOpenChange={setSnapOpen}
          onObjectSnapChange={changeObjectSnap}
          onSnapHighlightChange={changeSnapHighlight}
          onEditSketch={selectedShape.sketchProfile || selectedShape.textPath ? onEditSketch : undefined}
          onOpenGroup={selectedShape.groupedShapes?.length && onOpenGroup ? () => onOpenGroup(selectedShape.id) : undefined}
          boxActions={boxActions}
          onCentreTextOnCircle={onCentreTextOnCircle}
          onBlendChange={selectedShape.groupOperation === "blend" && onBlendChange ? (options) => onBlendChange(selectedShape.id, options) : undefined}
          onLoftSmoothChange={selectedShape.groupOperation === "loft" && onLoftSmoothChange ? (smooth) => onLoftSmoothChange(selectedShape.id, smooth) : undefined}
          onHullKeepHolesChange={selectedShape.groupOperation === "hull" && onHullKeepHolesChange ? (keepHoles) => onHullKeepHolesChange(selectedShape.id, keepHoles) : undefined}
          onGroupHoleDiameters={selectedShape.groupedShapes?.length && onGroupHoleDiameters ? (change) => onGroupHoleDiameters(selectedShape.id, change) : undefined}
          canSeparateParts={canSeparateParts}
          onSeparateParts={onSeparateParts}
          onTakeRotationAsZero={onTakeRotationAsZero}
          onAlignFrameToFace={onAlignFrameToFace}
          alignFrameActive={alignFrameActive}
          onWrapAroundCylinder={onWrapAroundCylinder}
          deformZones={deformZones}
          onDeformKeepingZones={onDeformKeepingZones}
          onWrapPreview={setCylinderWrapPreview}
          wrapBodyShape={shapeInDesign ?? selectedShape}
          onSurfaceTexture={onSurfaceTexture}
          onRemoveSurfaceTexture={onRemoveSurfaceTexture}
          surfaceTextureOpen={surfaceTextureOpen}
          onSurfaceTextureOpenChange={onSurfaceTextureOpenChange}
          surfaceFacePicking={surfaceFacePicking}
          surfacePickedFaces={surfacePickedFaces}
          surfaceFacesShown={surfaceFacesShown}
          surfaceTextureLook={Boolean(textureLookShapeId)}
          onSurfaceTextureLookChange={setSurfaceTextureLook}
          onSurfaceFacePick={onSurfaceFacePick}
          surfaceRegionDrawing={surfaceRegionDrawing}
          surfaceDrawnRegion={surfaceDrawnRegion}
          onSurfaceRegionDraw={onSurfaceRegionDraw}
          onVaseAccessories={onVaseAccessories}
          onVaseAssembled={onVaseAssembled}
          vaseAssemblyReport={vaseAssemblyReport}
          onGridfinityKeys={onGridfinityKeys}
          onPattiesSvg={onPattiesSvg}
          onGridfinitySplit={onGridfinitySplit}
          gridfinityFreePlates={gridfinityFreePlates}
          onBoltSplit={onBoltSplit}
          pictureFrameSplit={pictureFrameSplit}
          onPictureFrameSplit={onPictureFrameSplit}
          onGridfinityClips={onGridfinityClips}
          onGridfinityLabels={onGridfinityLabels}
          onLayerText={onLayerText}
          onTextTags={onTextTags}
          onTextBlock={onTextBlock}
          onFixKeyringTab={onFixKeyringTab}
          onArchPartCutout={onArchPartCutout}
          onPanelScaleHole={onPanelScaleHole}
          onWheelCompanion={onWheelCompanion}
          onLithophaneCompanion={onLithophaneCompanion}
          onPortPresetWithScrewHoles={onPortPresetWithScrewHoles}
          uChannelHasLid={uChannelHasLid}
          onUChannelLid={onUChannelLid}
          uChannelLidFollows={uChannelLidFollows}
          lidOfChannel={lidFollows(selectedShape, shapes)}
          onUChannelLidFollows={onUChannelLidFollows}
          profileBarFill={profileBarFill}
          profileBarSnap={profileBarSnap}
          textLayerStack={textLayerStack}
          iconTag={iconTag}
          qrCode={qrCode}
          gridfinityLabelText={gridfinityLabelText}
          sbcBoard={sbcBoard}
          fan={fan}
          stepperMotor={stepperMotor}
          linearRail={linearRail}
          linearCarriage={linearCarriage}
          foldingHandle={foldingHandle}
          frenchCleat={frenchCleat}
          energyChain={energyChain}
          toolInsert={toolInsert}
          lightLetters={lightLetters}
          referenceImage={referenceImage}
          onInteractionActiveChange={onInteractionActiveChange}
          onSnapGridAwayChange={setInspectorSnapGridAway}
          showStuds={showStudUnits}
          pinned={propertiesPinned}
          onTogglePinned={togglePropertiesPinned}
        />
        </TagSideViewContext.Provider>
      ) : null}

      {selectedIds.length > 1 && !splitActive && !modifierActive && !tapeMode && !tapeDeleteMode && !tapeMoveMode && !tapeBarMode && onSelectionHole && onSelectionColor && onSelectionLock ? (
        <SelectionInspector
          shapes={selectedShapesForInspector}
          followingLidIds={followingLidIds}
          onSetHole={onSelectionHole}
          onSetColor={onSelectionColor}
          onUpdateShapes={onSelectionUpdateShapes}
          onAlignBaseline={onSelectionAlignBaseline}
          onMatchThreads={onSelectionMatchThreads}
          threadMatchPlan={selectionThreadMatchPlan}
          matchThreadsBusy={selectionMatchThreadsBusy}
          onResizeParts={onSelectionUpdateShapes ? (parts) => {
            clearMoveDimensions();
            // No handle was used for these: every part keeps its own bottom, or the base it stands on when turned. The card has no
            // switches for keeping proportions or growing from the middle, so the ones a single part last had on stay out (#2893).
            const sized = parts.flatMap((part) => {
              const shape = shapes.find((entry) => entry.id === part.id);
              return shape ? [{ id: part.id, patch: patchFromInspector(shape, part.patch, part.options, false, null, placementWorkplaneRef.current, false) }] : [];
            });
            // Letters in a row on one baseline stay on it when their size changes.
            onSelectionUpdateShapes(sizesKeepingBaseline(selectedShapesForInspector, sized));
          } : undefined}
          onFitGridfinityOutline={onSelectionFitGridfinityOutline}
          onToggleLocked={onSelectionLock}
          onToggleHidden={onSelectionHide}
          onInteractionActiveChange={onInteractionActiveChange}
          workspace={workspace}
          snap={snap}
          snapOpen={snapOpen}
          onSnapChange={chooseSnapGrid}
          onSnapOpenChange={setSnapOpen}
          onUnitsChange={changeUnits}
          showStuds={showStudUnits}
          onObjectSnapChange={changeObjectSnap}
          onSnapHighlightChange={changeSnapHighlight}
          onSnapDockedChange={setSelectionSnapDocked}
          onWrapAroundCylinder={onWrapAroundCylinder}
          onWrapPreview={setCylinderWrapPreview}
          pivot={rotationPivot}
          onPivotChange={onSelectionPivotChange}
          onPivotRemove={onSelectionPivotRemove}
          pinned={propertiesPinned}
          onTogglePinned={togglePropertiesPinned}
        />
      ) : null}

      {(!selectedShape && !selectionSnapDocked) || inspectorSnapGridAway ? (
        <div className="grid-settings">
          <SnapGridControl
            units={workspace.units}
            scale={workspace.scale}
            showStuds={showStudUnits}
            onUnitsChange={changeUnits}
            customGrids={workspace.customSnapGrids}
            snap={snap}
            snapOpen={snapOpen}
            onSnapChange={chooseSnapGrid}
            onSnapOpenChange={setSnapOpen}
            objectSnap={workspace.objectSnap}
            onObjectSnapChange={changeObjectSnap}
          snapHighlight={workspace.snapHighlight}
          onSnapHighlightChange={changeSnapHighlight}
          />
        </div>
      ) : null}

      {memoryMeter}

      {snapMenuAt ? (
        <SnapGridPointerMenu
          x={snapMenuAt.x}
          y={snapMenuAt.y}
          units={workspace.units}
          scale={workspace.scale}
          customGrids={workspace.customSnapGrids}
          snap={snap}
          onSnapChange={chooseSnapGrid}
          objectSnap={workspace.objectSnap}
          onObjectSnapChange={changeObjectSnap}
          snapHighlight={workspace.snapHighlight}
          onSnapHighlightChange={changeSnapHighlight}
          onUnitsChange={changeUnits}
          showStuds={showStudUnits}
          onClose={closeSnapMenuAt}
        />
      ) : null}

      {settingsOpen ? (
        <WorkspaceSettingsModal
          workspace={workspace}
          snap={snap}
          themePreference={themePreference}
          moveDimensionsEnabled={moveDimensionsEnabled}
          originDimensionsEnabled={originDimensionsEnabled}
          startInPerspective={startInPerspective}
          onWorkspaceChange={changeWorkspaceInSettings}
          onSnapChange={chooseSnapGrid}
          onThemePreferenceChange={onThemePreferenceChange}
          onMoveDimensionsEnabledChange={(enabled) => {
            changeMoveDimensionsEnabled(enabled);
            if (enabled) setDetail("editor", "distances", true);
          }}
          onOriginDimensionsEnabledChange={(enabled) => {
            changeOriginDimensionsEnabled(enabled);
            if (enabled) setDetail("editor", "distances", true);
          }}
          onStartInPerspectiveChange={changeStartInPerspective}
          hasStartView={hasStartView}
          onSaveStartView={saveStartView}
          onResetStartView={resetStartView}
          onMakeDefault={makeWorkspaceDefault}
          onMakeFitTest={onMakeFitTest ? () => {
            // The window closes so the piece can be seen on the plate, selected.
            setSettingsOpen(false);
            onMakeFitTest();
          } : undefined}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}

      {tapeClearPending ? <ClearTapeQuestion onCancel={() => setTapeClearPending(false)} onConfirm={confirmClearTape} /> : null}
      {touchMultiSelectAvailable ? (
        <TouchMultiSelectButton active={touchMultiSelectActive} onToggle={toggleTouchMultiSelect} />
      ) : null}
    </main>
  );
}

/**
 * Asked before all tape measurements are cleared. Mounted only while asked: it moves by its title bar like the other
 * windows, keeps Tab inside, and Escape cancels also after a click on the dimmed page round it, without reaching the
 * tape measure or the selection behind it (round 35).
 */
function ClearTapeQuestion({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.clearTapePosition");
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, { onEscape: onCancel, ownEscapeInside: true });
  return (
    <section
      ref={dialogRef}
      className="dashboard-confirm-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-tape-title"
      onKeyDown={(event) => {
        // No key reaches the editor behind the question; Escape only closes the question, not the tape measure.
        event.stopPropagation();
        if (event.key !== "Escape") return;
        event.preventDefault();
        onCancel();
      }}
    >
      <div
        ref={movable.panelRef}
        className={`dashboard-confirm-dialog ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        style={movable.style}
        tabIndex={-1}
      >
        <header className="movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="clear-tape-title">{t("confirm.clearTapeTitle")}</strong>
          <button type="button" aria-label={t("confirm.clearTapeCancel")} onClick={onCancel}>
            <X size={18} />
          </button>
        </header>
        <p>{t("confirm.clearTapeBody")}</p>
        <div className="dashboard-confirm-actions">
          <button className="dashboard-confirm-cancel" type="button" autoFocus onClick={onCancel}>
            {t("confirm.cancel")}
          </button>
          <button className="dashboard-confirm-delete" type="button" onClick={onConfirm}>
            {t("confirm.delete")}
          </button>
        </div>
      </div>
    </section>
  );
}

/** What a further build plate says on its corner (Discussion #456): "Plate 2", or "Plate 2: Lid" when it has a name. */
function plateLabel(workspace: WorkspaceSettings, index: number) {
  const name = plateName(workspace, index);
  return name ? t("plates.named", { number: index + 1, name }) : t("plates.plate", { number: index + 1 });
}

/** 3DxWare's pivot: a small ball drawn over everything, shown while the 3D mouse turns the view around it. */
function createSpaceMousePivot() {
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({ color: "#ff7a1a", depthTest: false, depthWrite: false, transparent: true, opacity: 0.9 }),
  );
  marker.renderOrder = 10_000;
  setObjectRenderLayer(marker, RENDER_LAYER_HELPERS);
  marker.visible = false;
  return marker;
}

export function stepViewCentreCover(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  width: number,
  height: number,
  coverShown: number,
  wantedCover: number,
  pointersDown: number,
  pointerReleasedAt: number,
  now: number,
  deltaSeconds: number,
): { coverShown: number; changed: boolean } {
  if (!(width > 0) || !(height > 0)) return { coverShown, changed: false };
  const target = Math.min(wantedCover, Math.max(1, Math.round(width)) * MAX_COVERED_SHARE);
  const applied = cameraRightInset(camera);
  if ((coverShown === target && Math.abs(applied - target) < 0.5) || !lensMayGlide(pointersDown, pointerReleasedAt, now)) {
    return { coverShown, changed: false };
  }
  const next = glideInset(applied, target, deltaSeconds);
  applyViewCentre(camera, width, height, next);
  return { coverShown: next, changed: true };
}

/**
 * Where the pointer's ray (`state.raycaster`) sets something down on a workplane, on the snap grid: exactly under the
 * pointer, wherever on whichever workplane that is. Two views have no such place. Seen edge-on the ray misses the
 * workplane or meets it 10^17 mm behind (a tube set down in the flat front view stood there): there it goes where the
 * pointer is sideways, at the depth of what is being looked at. And a ray along the horizon meets it anywhere: it is held
 * back at a distance from what is being looked at that only a ray less than a degree from the workplane goes past.
 */
export function freePlacementPoint(state: Pick<ThreeState, "camera" | "controls" | "raycaster">, workplane: PlacementWorkplane, step: number) {
  const { ray } = state.raycaster;
  const { target } = state.controls;
  const normal = new THREE.Vector3(workplane.normal.x, workplane.normal.y, workplane.normal.z);
  const origin = new THREE.Vector3(workplane.origin.x, workplane.origin.y, workplane.origin.z);
  const raw = edgeOnWorkplanePoint(workplane, ray, state.camera.getWorldDirection(new THREE.Vector3()), target)
    ?? ray.intersectPlane(new THREE.Plane(normal, -normal.dot(origin)), new THREE.Vector3());
  if (!raw) return null;
  const local = placementWorkplaneCoordinates(workplane, raw);
  const looked = placementWorkplaneCoordinates(workplane, target);
  const away = Math.hypot(local.x - looked.x, local.z - looked.z);
  if (!Number.isFinite(away)) return null;
  // What is set down stays among the bodies the camera counts, however far off it stands itself.
  const reach = Math.min(cameraMaxDistanceOf(state) + 30 * (viewDistanceOf(state.camera, target) + Math.abs(looked.y)), SCENE_REACH_LIMIT / 2);
  if (away > reach) {
    local.x = looked.x + (local.x - looked.x) * (reach / away);
    local.z = looked.z + (local.z - looked.z) * (reach / away);
  }
  return placementWorkplanePoint(workplane, snapValue(local.x, step), snapValue(local.z, step));
}

export function constrainCamera(state: ThreeState, workspace: WorkspaceSettings) {
  // The pivot stays on the plate, but as far out as the part "Center view" went to, so that part can be centred (#352).
  const reach = state.focusReach && boxInSceneReach(state.focusReach) ? state.focusReach : null;
  // shownShapes, not shapeRecords alone: with the fillet or chamfer open the records are empty, and the pivot was held
  // to 120 mm, below the top of a tall body (#2234).
  const shapes = shownShapes(state);
  // A body past every sensible place (one set down in a flat side view stood at 10^17 mm) counts for nothing here: the
  // design with it opens on the others.
  const bodies = shapes
    .map((shape) => ({ x: shape.x, z: shape.z, elevation: shape.elevation ?? 0, extent: Math.max(shape.height, shapeWidth(shape), shapeDepth(shape)) }))
    .filter((body) => withinSceneReach(body.x, body.z, body.elevation, body.extent));
  // Sideways the pivot reaches the farthest body too, not only the part "Center view" last went to: parts
  // parked far beside the plate could not be panned to with the mouse (#502).
  const { halfWidth, halfDepth } = pivotPlateReach(bodies, {
    // With several build plates the pivot reaches the last one too (Discussion #456).
    halfWidth: Math.max(workspace.width / 2, platesExtentX(workspace).maxX, reach ? Math.max(Math.abs(reach.min.x), Math.abs(reach.max.x)) : 0),
    halfDepth: Math.max(workspace.depth / 2, platesExtentZ(workspace).maxZ, reach ? Math.max(Math.abs(reach.min.z), Math.abs(reach.max.z)) : 0),
  });
  // The pivot may rise to the top of the highest body (and sink to the foot of the lowest): a body
  // set high above the plate (#425) could not be centred or zoomed into with the pivot held to 120 mm.
  const { minY, maxY } = pivotHeightRange(
    bodies,
    { minY: CAMERA_MIN_TARGET_Y, maxY: CAMERA_MAX_TARGET_Y },
    reach ? { minY: reach.min.y, maxY: reach.max.y } : null,
  );
  state.pivotLimits = { halfWidth, halfDepth, minY, maxY };
  state.plateWorkspace = workspace;
  applyCameraReach(state, sceneReachSpan(workspace, shapes, reach));
  const target = state.controls.target;
  const previousTarget = target.clone();
  target.x = clamp(target.x, -halfWidth, halfWidth);
  target.y = clamp(target.y, minY, maxY);
  target.z = clamp(target.z, -halfDepth, halfDepth);

  const targetShift = target.clone().sub(previousTarget);
  if (targetShift.lengthSq() > 0) {
    state.camera.position.add(targetShift);
    state.camera.updateProjectionMatrix();
  }
}

function clearSectionCaps(state: ThreeState) {
  if (!state.sectionCapGroup) return;
  state.scene.remove(state.sectionCapGroup);
  disposeObject(state.sectionCapGroup);
  state.sectionCapGroup = null;
  state.needsRender = true;
}

/** Whether a cut face lies on the cut that is drawn, whichever side of it is kept. */
export function cutFaceLiesOnCut(face: THREE.Plane | undefined, cut: THREE.Plane | null | undefined) {
  if (!face || !cut) return false;
  const facing = face.normal.dot(cut.normal);
  return Math.abs(facing) > 1 - 1e-9 && Math.abs(face.constant - Math.sign(facing) * cut.constant) < 1e-3;
}

/**
 * The filled cut face of the section view: one flat mesh per body, on the plane, in its colour a little darker,
 * hatched unless the panel says "Filled" (#446). "Open" never gets here. A group in several colours has one mesh per
 * colour; the hatch runs through them as through one body.
 */
function buildSectionCaps(state: ThreeState, bodies: readonly SectionBody[], axis: SectionPlaneAxis, offset: number, frame: SectionFrame | null = null, cutFace: SectionCutFace = "hatch") {
  clearSectionCaps(state);
  if (cutFace === "open") return;
  const group = new THREE.Group();
  group.name = "SectionCaps";
  const caps = bodies.map((body) => ({ body, cap: sectionCapMesh(body.loops) })).filter(({ cap }) => cap.triangles.length > 0);
  const hatch = cutFace === "hatch" && caps.length > 0 ? sectionHatchTexture() : null;
  const spacing = hatch ? sectionHatchSpacing(caps.map(({ cap }) => cap)) : 1;
  const turned = hatch ? sectionHatchTurned(caps.map(({ body, cap }) => ({ cap, loops: body.loops }))) : [];
  const faces = caps.flatMap(({ body, cap }, index) => (body.pieces
    ? body.pieces.map(({ color, loops, cap: own }) => ({ body, color, cap: own ?? sectionCapMesh(loops), turned: turned[index] }))
    : [{ body, color: body.color, cap, turned: turned[index] }]));
  faces.forEach(({ body, color, cap, turned }) => {
    if (cap.triangles.length === 0) return;
    const positions: number[] = [];
    cap.points.forEach((point) => positions.push(...sectionPointFromFrame(sectionPointToWorld(point, axis, offset), frame)));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    if (hatch) geometry.setAttribute("uv", new THREE.Float32BufferAttribute(sectionHatchUvs(cap.points, spacing, turned), 2));
    geometry.setIndex(cap.triangles);
    const material = sectionCapMaterial(color, hatch, Boolean(body.seeThrough), TRANSPARENT_SOLID_OPACITY);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "SectionCap";
    mesh.userData.sectionCapColor = color;
    if (body.ownerIds?.length) mesh.userData.sectionCapOwnerIds = body.ownerIds;
    group.add(mesh);
  });
  if (group.children.length === 0) return;
  const { normal, constant } = computeSectionPlaneVector({ ...DEFAULT_SECTION_SETTINGS, axis, offset, frame });
  group.userData.cutPlane = new THREE.Plane(new THREE.Vector3(normal.x, normal.y, normal.z), constant);
  state.scene.add(group);
  state.sectionCapGroup = group;
  state.needsRender = true;
}

function setSelectionHelpersVisible(state: ThreeState | null, visible: boolean) {
  if (!state || state.helperLayer.visible === visible) {
    return;
  }
  state.helperLayer.visible = visible;
  state.needsRender = true;
}

const parseMeasureMm = parseLengthMm;
const resolveMeasureMm = resolveLengthMm;
const setMeasureUnit = setLengthUnit;

function pivotVector(point: PivotPoint | null | undefined) {
  return point ? new THREE.Vector3(point.x, point.y, point.z) : null;
}

/**
 * The rotation pivot under the pointer: the centre of the flat face that was
 * clicked (the axis of a pipe end), or the clicked point on a curved surface.
 * Any visible body counts, not only the selection, so the pivot can also sit
 * on the part the selection is meant to line up with.
 */
/** The id of the body under the pointer, the nearest one the section view leaves visible. */
/**
 * Where a dragged pivot marker lands (#140): on the body under the pointer - a corner or the
 * middle of an edge when the pointer is near one, a point along the edge, or else the point of
 * the surface. Beside every body it slides in the plane through `depth` facing the camera.
 * With `centre` (Shift, #1065) it takes the centre of the face instead - the axis of a round one,
 * the middle of a flat one, the tip of a cone - and looks through see-through bodies to reach it.
 */
function resolvePivotDragPoint(state: ThreeState, clientX: number, clientY: number, depth: THREE.Vector3, centre = false): THREE.Vector3 | null {
  const rect = aimPickRay(state, clientX, clientY, RENDER_LAYER_SHAPES);
  const hit = firstShapeHit(state, { needsFace: true, throughSeeThrough: centre });
  if (hit?.face) {
    const mesh = hit.object as THREE.Mesh<THREE.BufferGeometry>;
    if (centre && hit.faceIndex !== undefined && hit.faceIndex !== null) {
      const middle = pivotSnapCentre(worldTrianglePositions(mesh), hit.faceIndex);
      if (middle) return new THREE.Vector3(middle.x, middle.y, middle.z);
    }
    mesh.updateWorldMatrix(true, false);
    const normal = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    const feature = placementFeatureSnap(state, mesh, hit.point, normal, pointerX, pointerY);
    if (feature?.kind === "vertex") return feature.point;
    if (feature?.kind === "edge") {
      const middle = feature.start.clone().lerp(feature.end, 0.5);
      const screen = projectToScreenInFront(middle, state);
      return screen && Math.hypot(screen.x - pointerX, screen.y - pointerY) <= PLACEMENT_VERTEX_SNAP_PX ? middle : feature.point;
    }
    return hit.point.clone();
  }
  const facing = new THREE.Vector3();
  state.camera.getWorldDirection(facing);
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(facing, depth);
  return state.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
}

export function pickCadFace(state: ThreeState, pick: CadFacePick, clientX: number, clientY: number) {
  const mesh = cadFacePickLayerMesh(state, pick);
  const rect = state.renderer.domElement.getBoundingClientRect();
  state.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  state.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  setPickRayFromCamera(state.raycaster, state.pointer, state.camera);
  state.raycaster.layers.set(RENDER_LAYER_SHAPES);
  const cut = (point: THREE.Vector3) => pointCutAway(state, point);
  // The shared raycaster stops at the first hit of a bounds tree; with the section view or layer view's lower cut on,
  // that hit can lie in the part that is cut away, so every hit is needed to find the first one that is shown.
  const raycaster = state.raycaster as THREE.Raycaster & { firstHitOnly?: boolean };
  const firstHitOnly = raycaster.firstHitOnly;
  if (hasActiveClipping(state)) raycaster.firstHitOnly = false;
  const shapes = shownShapes(state);
  try {
    const hit = raycaster.intersectObject(mesh, false).find((entry) => !cut(entry.point));
    if (!hit || hit.faceIndex === undefined || hit.faceIndex === null) return null;
    // The body's own display mesh lies on the same surface and is left out of the test, which also spares a heavy body the brute-force pass.
    const blocker = raycaster
      .intersectObjects(state.shapeLayer.children.filter((child) => child.userData.shapeId !== pick.shapeId), true)
      .find((entry) => {
        if (cut(entry.point) || !(entry.object instanceof THREE.Mesh)) return false;
        if (!meshWritesDepth(entry.object.material)) return false;
        const shapeId = entry.object.userData.shapeId;
        if (typeof shapeId !== "string" || shapeId === pick.shapeId) return false;
        const shape = shapes.find((candidate) => candidate.id === shapeId);
        if (shape && (shape.previewOnly || (shape.imagePlate && shape.locked))) return false;
        let cur: THREE.Object3D | null = entry.object;
        while (cur) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
    if (blocker && blocker.distance < hit.distance - 1e-3) return null;
    const faceId = pick.triangleFaces[hit.faceIndex];
    return faceId === undefined || faceId < 0 ? null : faceId;
  } finally {
    raycaster.firstHitOnly = firstHitOnly;
  }
}

function applyDragItemPreview(state: ThreeState, item: DragItem) {
  if (!item.visual || !item.visual.parent) {
    item.visual = findShapeObject(state, item.id);
  }
  if (item.visual) {
    if (!item.hadPreviewSimplified) {
      setComplexEdgeVisibility(item.visual, false);
      item.hadPreviewSimplified = true;
    }
    item.visual.position.x = item.nextX;
    item.visual.position.y = item.startVisualY + item.nextElevation - item.startElevation;
    item.visual.position.z = item.nextZ;
    refreshFrozenObjectMatrix(item.visual);
  }
}

function refreshDragPreviewObjects(state: ThreeState | null, drag: DragState | null) {
  if (!state || !drag) return;
  drag.items.forEach((item) => applyDragItemPreview(state, item));
  updateSelectedGroundFootprintPreviews(state, drag);
  state.needsRender = true;
}

function updateSelectedGroundFootprintPreviews(state: ThreeState, drag: DragState) {
  // One pass over the helper layer for the whole drag, not one per dragged body and move (Antigravity, round 31).
  const footprints = new Map<string, THREE.Object3D>();
  state.helperLayer.children.forEach((child) => {
    const id = child.userData.shapeId;
    if (child.name === "SelectedGroundFootprint" && typeof id === "string" && !footprints.has(id)) footprints.set(id, child);
  });
  drag.items.forEach((item) => {
    // The circle of a selected curved text goes along (Discussion #2585).
    followCurvedTextCircleOverlay(state, item.id, { x: item.nextX - item.startX, y: item.nextElevation - item.startElevation, z: item.nextZ - item.startZ });
    const footprint = footprints.get(item.id);
    if (!footprint) {
      return;
    }
    footprint.position.x = item.nextX - item.startX;
    footprint.position.y = item.nextElevation - item.startElevation;
    footprint.position.z = item.nextZ - item.startZ;
    refreshFrozenObjectMatrix(footprint);
  });
}

function setComplexEdgeVisibility(object: THREE.Object3D, visible: boolean) {
  object.traverse((child) => {
    if (child.userData.complexEdge) {
      child.visible = visible;
    }
  });
}

/** A distance moved, with its sign and the workspace's unit: "+12.50 mm", "-0.30 mm", "0.00 mm". */
function signedLengthText(distanceMm: number, workspace: WorkspaceSettings) {
  const amount = formatLengthMm(Math.abs(distanceMm), workspace.accuracy, workspace);
  const sign = Number.parseFloat(amount) === 0 && !amount.includes("/") ? "" : distanceMm < 0 ? "-" : "+";
  return `${sign}${shownNumber(amount)} ${lengthDisplayUnit(workspace).label}`;
}

const splitPickViewport = new THREE.Vector2();

function pickSplitPlaneHandle(state: ThreeState, clientX: number, clientY: number) {
  if (!state.splitLayer.visible) return false;
  state.renderer.getSize(splitPickViewport);
  updateSplitPlaneArrowScale(state.splitLayer, state.camera, splitPickViewport.y);
  pointerRayFor(state, clientX, clientY);
  state.raycaster.layers.set(RENDER_LAYER_PREVIEWS);
  return state.raycaster.intersectObjects(state.splitLayer.children, true).some((hit) => hit.object.userData.splitPlaneHandle === true);
}

/** Where along the plane's normal line the pointer ray passes closest, or null when the view looks along that line. */
function prepareCruiseGhost(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.raycast = () => {};
    child.castShadow = false;
    child.receiveShadow = false;
    const sources = Array.isArray(child.material) ? child.material : [child.material];
    const clones = sources.map((material) => {
      const clone = material.clone();
      clone.userData = { ...material.userData, cached: false };
      delete clone.userData.sharedShapeMaterialKey;
      clone.transparent = true;
      clone.opacity = Math.min(clone.opacity, 0.65);
      return clone;
    });
    releaseSharedShapeMaterials(child);
    child.material = clones.length === 1 ? clones[0] : clones;
    child.userData.sharedShapeMaterialKeys = [];
  });
  // The shared looks the ghost let go of may leave the cache now, as when a body is taken away (Antigravity round 37).
  // Its own looks were never drawn, so they hold nothing on the graphics card.
  trimSharedShapeMaterialCache();
}

function SectionOffsetStepper({
  label,
  valueDisplay,
  minDisplay,
  maxDisplay,
  draft,
  edited,
  workspace,
  inputRef,
  onStep,
  children,
}: {
  label: string;
  valueDisplay: number;
  minDisplay: number;
  maxDisplay: number;
  draft: string | null;
  edited: boolean;
  workspace: WorkplaneWorkspaceSettings;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onStep: (nextDisplay: number) => void;
  children: React.ReactNode;
}) {
  const unit = lengthDisplayUnit(workspace).label;
  const readStart = () => {
    let current = valueDisplay;
    if (edited && draft !== null) {
      const parsed = parseLengthInput(draft, workspace);
      if (Number.isFinite(parsed)) current = parsed;
    }
    if (!Number.isFinite(current)) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    return {
      ok: true as const,
      value: current,
      canDecrease: current > minDisplay + STEP_LIMIT_EPS,
      canIncrease: current < maxDisplay - STEP_LIMIT_EPS,
    };
  };
  const state = readStart();
  const hold = useStepHold({
    enabled: true,
    value: valueDisplay,
    containerSelector: ".section-slider-head",
    inputRef,
    readStart,
    perform: (direction, modifiers, from) => {
      if (!Number.isFinite(from)) return null;
      const base = stepButtonBaseStep({
        isLength: true,
        min: minDisplay,
        max: maxDisplay,
        controlStep: displayStepFromMillimeters(0.1, workspace),
        explicitStep: 0.1,
        unit,
        inchFractions: false,
        accuracy: workspace.accuracy,
      });
      const nextDisplay = Math.min(maxDisplay, Math.max(minDisplay, wheelNextValue(from, direction, base, modifiers)));
      onStep(nextDisplay);
      const atLimit = direction < 0 ? nextDisplay <= minDisplay + STEP_LIMIT_EPS : nextDisplay >= maxDisplay - STEP_LIMIT_EPS;
      return { nextDisplay, nextModel: nextDisplay, atLimit };
    },
  });
  return (
    <span className="range-value-stepper">
      <StepButton direction={-1} label={label} disabled={!state.canDecrease} handlers={hold.buttonHandlers(-1)} />
      {children}
      <StepButton direction={1} label={label} disabled={!state.canIncrease} handlers={hold.buttonHandlers(1)} />
    </span>
  );
}
