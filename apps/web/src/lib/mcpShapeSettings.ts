import { corrugatedTypePatch, heldCorrugatedMeasures, normalizeCorrugatedType } from "@/lib/corrugatedSheet";
import { gemstoneSizeForCut, normalizeGemCrown, normalizeGemCut, normalizeGemFlatBack, normalizeGemGirdle, normalizeGemTable } from "@/lib/gemstone";
import { MIN_PROFILE_BAR_WALL, normalizeProfileBarClearance, normalizeProfileBarType, PROFILE_BAR_SLOT_TYPES, profileBarClearancePatch, profileBarLayout, profileBarStartFields, profileBarStartSize, profileBarTypePatch } from "@/lib/profileBar";
import { profileBarFillPlayPatch } from "@/lib/profileBarFill";
import { arrowStylePatch } from "@/lib/arrowShape";
import type { ThreadProfile, WorkplaneShape } from "@/types/layerling";
import { boxFrameHeightFollowerPatch } from "@/lib/boxFrame";
import { isThreadProfile } from "@/lib/threadProfiles";
import { normalizeHexColor } from "@/lib/coloredImport";
import { holdsShapeLock } from "@/lib/shapeLock";
import { GRIDFINITY_LABEL_OUTSIDE_KEYS, GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS, GRIDFINITY_OPEN_WALL_KEYS, GRIDFINITY_OVERHANG_KEYS, GRIDFINITY_PADDING_KEYS, normalizeGridfinityLabelOutside, normalizeGridfinityLabelOutsideWidth, gridfinityLabelTextPatch, gridfinityLabelWedgePatch, normalizeGridfinityLabelWedgeAngle, gridfinityListPatch, normalizeGridfinityStrip, normalizeGridfinityPuzzleSides, gridfinityOverhangPatch, gridfinityOutlineFit, gridfinityOutlineLimit, gridfinityOutlineNeedsLargePlate, gridfinityOutlineRemovalPatch, gridfinityPaddingPatch, gridfinityPlateSplit, gridfinityPlateToWorld, gridfinityShapePatch, normalizeGridfinityOutline, normalizeGridfinityType, type GridfinityWall } from "@/lib/gridfinityGeometry";
import { loftFrameSize, loftMeasuresPatch, loftShapePatch, loftStoredMeasures, type LoftMeasures } from "@/lib/loftGeometry";
import { eggFootprint, eggFromSize, eggOpenWallPatch, eggPartsPatch, isParametricEgg, normalizeEggParts } from "@/lib/eggPlan";
import { getPrinterPlay } from "@/lib/printerPlay";
import { isParametricLatch, latchFromSize, normalizeLatchPart } from "@/lib/latchShape";
import { isToothedPulleyGroove } from "@/lib/pulleyBelts";
import { normalizePulleyGroove, pulleySizedPatch } from "@/lib/pulleyGeometry";
import { footprintFollowerPatch, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { heightPatchKeepingBase, shapeIsTurned } from "@/lib/rotationPivot";
import { cleanNearZero, isNonSolidShape, keepsRoundFootprint, resizedShapeSize, shapeDepth, shapeHasTaper, shapeLocalOffset, shapeTaperDimensions, shapeWidth, staysRoundWhenSized } from "@/lib/workplaneShapes";
import { polygonFlatAngle, regularPolygonAspect } from "@/lib/regularPolygonFootprint";
import { normalizePolygonCornerRadius } from "@/lib/roundedPolygonGeometry";
import { normalizeTrapezohedronFlat, normalizeTrapezohedronSides, trapezohedronSizeForSides } from "@/lib/trapezohedronShape";
import { snapFitCatchBox, snapFitPlan } from "@/lib/snapFit";
import { normalizeRibStyle, ribBoxWidth } from "@/lib/rib";
import { normalizePortClearance, normalizePortCorner } from "@/lib/portGeometry";
import { MAX_SCREW_BOSS_GUSSETS, normalizeScrewBossFastener, screwBossFootprint, screwBossPlan, screwBossSize } from "@/lib/screwBoss";
import { DEFAULT_SPRING_TURNS, DEFAULT_SPRING_WIRE } from "@/lib/springGeometry";
import { DEFAULT_FLAT_SPRING_TURNS, DEFAULT_FLAT_SPRING_WIRE, FLAT_SPRING_DIMENSIONS, normalizeFlatSpringEnds, normalizeSpringForm } from "@/lib/flatSpringGeometry";
import { DEFAULT_SPIRAL_SPRING_INNER, DEFAULT_SPIRAL_SPRING_TURNS, DEFAULT_SPIRAL_SPRING_WIRE, spiralSpringDimensions } from "@/lib/spiralSpringGeometry";
import { finishingWasherLimits, finishingWasherMeasures, finishingWasherSeatDepthFor } from "@/lib/finishingWasherGeometry";
import { normalizeScrewHoleAngle } from "@/lib/screwHoleGeometry";
import { DEFAULT_GEAR_RIM, DEFAULT_GEAR_TEETH, gearModuleOf, gearSizeForModule, gearToothProfile, gearTypeIsRingOrRack, gearTypeIsWorm, gearUsesModule, involuteGearModule, normalizeGearCenterHoleSize, normalizeGearRim, normalizeGearTeeth, normalizeGearType, normalizeWormDiameterFactor, normalizeWormStarts, normalizeWormThroated, rackToothHeight } from "@/lib/gearGeometry";
import { normalizeHirthTeeth, normalizeHirthToothHeight } from "@/lib/hirthGeometry";
import { normalizeThreadProfile, THREAD_SIZES, threadSettings, threadSizeById, threadSizeFor, threadSizeSettings, threadStandardSize } from "@/lib/threadGeometry";
import { normalizeKeyholeLip, normalizeKeyholeShank } from "@/lib/keyholeShape";
import { hingePlan } from "@/lib/hingeGeometry";
import { DEFAULT_SKADIS_SCREW_SIZE, DEFAULT_SKADIS_SPACER, skadisCompartmentWidthsPatch, skadisCompartmentWidthsSetting, normalizeSkadisBoard, normalizeSkadisDividers, normalizeSkadisHookCount, normalizeSkadisPart, normalizeSkadisScrewSize, normalizeSkadisScrewSpacing, normalizeSkadisSlotChamfer, normalizeSkadisSplitBed, skadisBoardHookedDepth, skadisHasSnapLock, skadisSnapLockBox, skadisTakesSnapLock, snapPegSize } from "@/lib/skadisGeometry";
import { DEFAULT_SKADIS_PATTERN_RIB, normalizeSkadisPatternRib } from "@/lib/skadisBoardPattern";

/**
 * Die formeigenen Werte, die eine Zusammenfassung sonst verschweigt: Ohne sie
 * liest ein Client zwar die Masse einer Schraube, sieht aber nicht, ob M4 oder
 * M5 darauf steht - und die rohe Form dafuer zu holen, laedt das halbe Projekt
 * mit. **Eine neue Form traegt ihre Felder hier nach**, sonst ist sie fuer eine
 * KI eine namenlose Kiste. Die Liste ist bewusst eine Erlaubnisliste: `cadBrep`
 * ist auch nur eine Zeichenkette, aber eine megabytegrosse.
 *
 * Sie steht in einer eigenen Datei, weil `tests/unit/layerlingMcpTools.test.ts`
 * sie gegen das Schema der Bruecke haelt: **Was hier herausgeht, muss dort
 * hineingehen duerfen.** Genau daran ist es schon zweimal auseinandergelaufen -
 * bei den Formvorgaben fuer Gewinde und Feder (behoben mit 1.2.1) und bei der
 * Verjuengung, die zu lesen war, aber nicht zu setzen.
 *
 * Nicht dabei ist `radius`, die Rundung eines Quaders: Sie steht zwar im
 * Format und wird auch gezeichnet, aber kein Regler und kein Befehl setzt sie,
 * also ist sie an jedem Koerper dieses Editors 0. Ein Wert, den niemand aendern
 * kann, gehoert in keine Auskunft.
 */
export const MCP_SHAPE_SETTING_KEYS = [
  "steps", "sides", "bevel", "segments",
  "topRadius", "baseRadius", "curvedConeTop", "curvedConeBend", "trapezohedronTopFlat", "trapezohedronBottomFlat", "shapedTop", "shapedBottom", "shapedBottomMode", "shapedTopRim", "shapedBottomRim", "shapedWall", "shapedSide", "shapedWidest", "shapedFullness",
  "turningKnobGrip", "turningKnobDiameter", "turningKnobLobes", "turningKnobNotchDepth", "turningKnobTipRadius", "turningKnobLength", "turningKnobHubDiameter", "turningKnobArmWidth", "turningKnobArmTipWidth", "turningKnobFlutes", "turningKnobFluteDepth", "turningKnobCollarHeight", "turningKnobCollarDiameter", "turningKnobChamfer", "turningKnobCenter", "turningKnobHexSize", "turningKnobHexAcrossFlats", "turningKnobHexHoleDiameter", "turningKnobPocketDepth", "turningKnobPocketSide", "turningKnobPocketRoom", "turningKnobInsertSize", "turningKnobInsertDiameter", "turningKnobInsertLength", "turningKnobHoleDepth",
  "shelfConnectorType", "shelfConnectorBoardThickness", "shelfConnectorPerArm", "shelfConnectorBoardRight", "shelfConnectorBoardLeft", "shelfConnectorBoardFront", "shelfConnectorBoardBack", "shelfConnectorBoardBottom", "shelfConnectorBoardSide", "shelfConnectorAlign", "shelfConnectorClearance", "shelfConnectorArmLength", "shelfConnectorGripDepth", "shelfConnectorWall", "shelfConnectorBase", "shelfConnectorBrace", "shelfConnectorBraceSize", "shelfConnectorBaseScrews", "shelfConnectorSideScrews", "shelfConnectorScrewHole", "shelfConnectorScrewHead", "shelfConnectorStandOnCorner", "shelfConnectorCountersinkInside",
  "pipeFittingType", "pipeFittingCurvedBranch", "pipeFittingAngle", "pipeFittingBendRadius", "pipeFittingMiddleLength", "pipeFittingWall", "pipeFittingClearance", "pipeFittingEndAConnection", "pipeFittingEndADiameter", "pipeFittingEndALength", "pipeFittingEndACentre", "pipeFittingEndBConnection", "pipeFittingEndBDiameter", "pipeFittingEndBLength", "pipeFittingEndBCentre", "pipeFittingEndCConnection", "pipeFittingEndCDiameter", "pipeFittingEndCLength", "pipeFittingEndDConnection", "pipeFittingEndDDiameter", "pipeFittingEndDLength",
  "keyholeShank", "keyholeLip", "arrowStyle", "arrowShaft", "arrowHead", "arrowHeadWidth", "arrowAngle", "arrowDouble", "arrowReverse", "headCrown", "headJaw", "headNeck", "headTop", "headNeckStraight", "eggParts", "eggWidth", "eggHeight", "eggWidest", "eggBase", "eggHole", "eggWall", "eggPointedCeiling", "eggGap", "eggNeck", "eggPitch", "eggBead", "eggOpenWall", "eggOpenWallCell", "eggOpenWallWeb", "eggOpenWallSeed", "eggOpenWallSupportFree", "eggTeeth", "eggToothHeight", "eggCrackAt", "eggCrackWidth", "eggCrackDepth", "topWidth", "topDepth",
  "screwBossFastener", "screwBossSize", "screwBossHole", "screwBossHoleDepth", "screwBossDiameter", "screwBossGussets", "screwBossGussetHeight", "screwBossGussetThickness", "snapFitPart", "latchPart", "latchWidth", "latchGrip", "latchSpacing", "snapFitThickness", "snapFitUndercut", "snapFitClearance", "snapFitLeadAngle", "snapFitRetainAngle", "snapFitFoot", "ribStyle", "ribTop", "ribFoot", "ribThickness", "ribFootThickness", "ribFootShape",
  "taperTopWidth", "taperTopDepth", "taperBottomWidth", "taperBottomDepth", "taperAngleWidth", "taperAngleDepth",
  "extrudeTwist", "extrudeTopOffsetX", "extrudeTopOffsetZ", "slopeEnd", "slopeSide", "slopeCurve", "slopeFrom", "sideDrop", "sideCurve", "narrowEnd", "narrowSide", "narrowCurve", "narrowStart", "narrowBoth",
  "teeth", "toothSize", "toothWidth", "centerHoleSize", "boreForm", "boreFlat", "boreTeeth", "boreKeyWidth", "boreClearance", "boreRotation", "hirthSteepFlank", "hirthReverse", "patties", "pulleyGroove", "pulleyDiameter", "pulleyGrooveAngle", "pulleyGrooveDepth", "pulleyGrooveWidth", "pulleyRopeDiameter", "pulleyThrustRing", "pulleyThrustRingHeight", "pulleyThrustRingDiameter", "pulleyBearing", "pulleyBearingCount", "pulleyBeltWidth", "pulleyFlange", "pulleyFlangeRise", "pulleyHubHeight", "pulleyHubDiameter", "bearingBore", "bearingOuterDiameter", "bearingWidth", "bearingClearance", "bearingRidgeDepth", "gearType", "helixAngle", "bevelHelixAngle", "ringRackHelixAngle", "ringRackHerringbone", "helixQuality", "gearProfile", "gearPressureAngle", "gearBacklash", "gearRim", "wormStarts", "wormDiameterFactor", "wormHand", "wormThroated", "ratchetToothDepth", "ratchetDirection",
  "threadRole", "threadHead", "threadHand", "threadProfile", "threadTaper", "threadDiameter", "threadPitch",
  "threadClearance", "threadBoltClearance", "threadAxialClearance", "threadStarts", "threadStartAngle", "threadDepth", "threadFlankAngle", "threadQuality", "threadHeadHeight", "threadChamfer", "threadChamferBottom",
  "threadHeadChamfer", "threadHeadDiameter", "threadNutSize", "threadWingWidth", "threadKnobLobes", "threadKnobNotch", "threadDrive", "threadDriveSize", "threadDriveDepth", "threadCollarHeight", "threadCollarDiameter",
  "springTurns", "springWire", "springQuality", "springHand", "springForm", "springPattern", "springEnds", "springInner",
  "starPoints", "starInnerSize", "starOuterFillet", "starInnerFillet", "starQuality",
  "heartTipFillet", "heartQuality",
  "crescentThickness", "crescentTipFillet", "crescentQuality", "sectorAngle", "sectorInnerDiameter", "sectorEndRadius",
  "tubeBoreHole", "bellEnd", "bellDepth", "bellClearance", "channelDovetail", "channelDovetailGap", "channelBranch", "channelBranchLength", "tClipSeatWall", "hingeKnuckles", "hingeKnuckleWidth", "hingeStyle", "hingeConeSize", "hingeSnapGrip", "hingeTeardrop", "hingePinTight", "hingePinDiameter", "hingeLeafThickness", "hingeClearance", "hingePinless", "hingeAngle", "hingeScrewHoles", "hingeScrewDiameter", "hingeScrewSpacing", "hingeScrewAcross", "hingeScrewCountersink", "hingeCornerRadius", "hingeLeafStyle", "hingeScrewHead", "hingeNutWidth",
  "gridfinityType", "gridfinityLip", "gridfinityMagnets", "gridfinityMagnetDiameter", "gridfinityMagnetHeight", "gridfinityMagnetGap", "gridfinityMagnetShape", "gridfinityHalfGrid", "gridfinityHalfAtEdge", "gridfinityHalfAtEdgeX", "gridfinityHalfAtEdgeZ", "gridfinityLargePlate", "gridfinitySwallowtail", "gridfinitySwallowtailClearance", "gridfinitySwallowtailCorners", "gridfinityTrayRim", "gridfinityClipNotches", "gridfinityClipCount", "gridfinityHalfCells", "gridfinityPuzzle", "gridfinityPuzzleSides", "gridfinityPuzzleFit", "gridfinityStrip",
  "gridfinityLabelBack", "gridfinityLabelFront", "gridfinityLabelLeft", "gridfinityLabelRight", "gridfinityLabelBackWidth", "gridfinityLabelBackLength", "gridfinityLabelBackOffset", "gridfinityLabelFrontWidth", "gridfinityLabelFrontLength", "gridfinityLabelFrontOffset", "gridfinityLabelLeftWidth", "gridfinityLabelLeftLength", "gridfinityLabelLeftOffset", "gridfinityLabelRightWidth", "gridfinityLabelRightLength", "gridfinityLabelRightOffset", "gridfinityLabelCorner", "gridfinityLabelCornerSize", "gridfinityLabelSwap", "gridfinityLabelCatch", "gridfinityLabelCatchShelf", "gridfinityLabelCatchWall", "gridfinityLabelOutsideBack", "gridfinityLabelOutsideFront", "gridfinityLabelOutsideLeft", "gridfinityLabelOutsideRight", "gridfinityLabelWedgeAngle", "gridfinityLabelWedgePullBack", "gridfinityLabelWedgePullFront", "gridfinityLabelWedgePullLeft", "gridfinityLabelWedgePullRight", "gridfinityLabelOutsideLengthBack", "gridfinityLabelOutsideLengthFront", "gridfinityLabelOutsideLengthLeft", "gridfinityLabelOutsideLengthRight", "gridfinityLabelOutsideWidthBack", "gridfinityLabelOutsideWidthFront", "gridfinityLabelOutsideWidthLeft", "gridfinityLabelOutsideWidthRight",
  "gridfinityLabelBackText", "gridfinityLabelFrontText", "gridfinityLabelLeftText", "gridfinityLabelRightText", "gridfinityLabelFont", "gridfinityLabelColor", "gridfinityLabelTextSize",
  "gridfinityScoopBack", "gridfinityScoopFront", "gridfinityScoopLeft", "gridfinityScoopRight", "gridfinityScoopRadius", "gridfinityFloorHeight", "gridfinityOpenBack", "gridfinityOpenFront", "gridfinityOpenLeft", "gridfinityOpenRight", "gridfinityLipChamfer", "gridfinityLipStoppers", "gridfinityWallThickness", "gridfinityPaddingBack", "gridfinityPaddingFront", "gridfinityPaddingLeft", "gridfinityPaddingRight", "gridfinityOverhangBack", "gridfinityOverhangFront", "gridfinityOverhangLeft", "gridfinityOverhangRight", "gridfinityOverhangChamfer", "gridfinityOverhangSolid", "gridfinityOverhangLipOnGrid", "gridfinityCornerRadius", "gridfinityBinCornerRadius",
  "gridfinityCompartmentsX", "gridfinityCompartmentsZ", "gridfinityDividerThickness", "gridfinityDividerHeight", "gridfinityDividerPositionsX", "gridfinityDividerPositionsZ", "gridfinityCompartmentLabels", "gridfinityCompartmentSplits", "gridfinityOpenings", "gridfinityOpeningCorner", "gridfinityOpeningCornerSize", "gridfinityOutline",
  "knurlPattern", "knurlCount", "knurlDepth", "knurlAngle", "knurlChamfer",
  "dovetailNeckWidth", "dovetailClearance",
  "skadisClearance", "skadisFillet", "skadisRound", "skadisPart", "skadisWall", "skadisFloor", "skadisCornerRadius", "skadisBoard", "skadisScrewHoles", "skadisScrewSpacing", "skadisScrewSize", "skadisPieceScrews", "skadisBoardHooks", "skadisBoardPattern", "skadisPatternRib", "skadisDividersX", "skadisDividersZ", "skadisDividerThickness", "skadisDividerHeight", "skadisDividerInsert", "skadisCompartmentWidths", "skadisLabel", "skadisLabelWidth", "skadisLabelHeight", "skadisLabelThickness", "skadisNotchLeft", "skadisNotchFront", "skadisNotchRight", "skadisHookEveryRow", "skadisHookMarks", "skadisHookCount", "skadisNotchWidth", "skadisNotchDepth", "skadisSlotChamfer", "skadisSplitBed", "skadisOpenEdges", "skadisRailSlot", "skadisHookStyle", "skadisArm", "skadisArmThickness", "skadisTip", "skadisOpening", "skadisForkGap", "skadisSnapLock",
  "loftBottomOutline", "loftTopOutline", "loftBottomWidth", "loftBottomDepth", "loftTopWidth", "loftTopDepth", "loftBottomCorner", "loftTopCorner", "loftBottomSides", "loftTopSides", "loftOffsetX", "loftOffsetZ", "loftWall", "loftTopWall", "loftBottomLip", "loftTopLip", "loftTwist", "loftTiltX", "loftTiltZ", "loftSmooth", "loftSegments", "loftSections", "loftThrough", "slotEndRatio", "coveRadius", "coveLand", "torusTubeRatio", "torusAngle", "torusRingAngle", "cylinderAngle", "boxFrame", "boxFrameX", "boxFrameY", "boxFrameZ", "boxFrameEven", "boxFrameInnerOwn", "boxFrameInnerRadius", "boxFrameInnerEach", "boxFrameInnerTop", "boxFrameInnerFront", "boxFrameInnerSide", "torusHollow", "torusWall",
  "screwHoleShaft", "screwHoleHeadDepth", "screwHoleAngle", "drillPointAngle", "cornerRelief", "flareBottom", "flareTop", "flareChamfer", "screwHoleSlot", "screwHoleRecess", "screwHoleChamfer", "screwHoleBridge", "portProfile", "portClearance",
  "cornerFillet", "polygonFlat", "polygonRoof", "topBottomFillet", "bottomFillet", "roundedBoxQuality",
  "bentTubeProfile", "bentTubeInnerProfile", "bentTubeSize", "bentTubeProfileWidth", "bentTubeWall", "bentTubeQuality", "bentTubeSegments",
  "vase",
  "pictureFrame",
  "lithophane",
  "lithophaneStand",
  "ladderWidth", "ladderRail", "ladderRung", "ladderRungSpacing", "ladderFirstRung", "ladderBrackets", "ladderBracketSetback", "ladderBracketThickness", "ladderBracketBottom", "ladderBracketTop", "ladderCage", "ladderCageStart", "ladderCageEnd", "ladderCageWidth", "ladderCageDepth", "ladderHoopSpacing", "ladderHoopThickness", "ladderCageBars", "ladderBarThickness",
  "houseRoofType", "houseRoofPitch", "houseRoofLowerPitch", "houseRoofBreak", "houseRoofHip", "houseRoofOverhang", "houseRoofEdge",
  "stairsRise", "stairsRisers", "stairsWidth", "stairsTread", "stairsLanding", "stairsStyle", "stairsPlank", "stairsStringer", "stairsRailing", "stairsRailHeight", "stairsRailThickness",
  "marbleTrackType", "marbleTrackFloor", "marbleTrackMarble", "marbleTrackPlay", "marbleTrackWall", "marbleTrackLength", "marbleTrackRadius", "marbleTrackAngle", "marbleTrackTurn", "marbleTrackSlope", "marbleTrackSolid", "marbleTrackPinHole",
  "towerPart", "towerPlan", "towerBracing", "towerFace", "towerFaceTop", "towerLeg", "towerBrace", "towerHeight", "towerBay", "towerEnd", "towerTaper", "towerPlate", "towerMargin", "towerBolt", "towerPipe", "towerPipeWall", "towerPipeLength", "towerPin", "towerPinLength", "towerPlay", "towerReach", "towerBracketHeight", "towerScale", "towerMinRod",
  "panelScaleType", "panelScaleDiameter", "panelScaleAngle", "panelScaleLength", "panelScaleFrom", "panelScaleTo", "panelScaleSteps", "panelScaleMinor", "panelScaleTickLength", "panelScaleTickWidth", "panelScaleTextSize", "panelScaleNumbers", "panelScaleArc", "panelScaleRotation", "panelScaleLabels",
  // Tyre and rim (Discussion #2875): the sizes both share, the tyre's settings and the rim's.
  "wheelPreset", "wheelDesignation", "wheelScale", "wheelDiameter", "wheelWidth", "wheelRim", "wheelRimWidth", "wheelFlange", "wheelPlay",
  "tyreTreadWidth", "tyreCrown", "tyreShoulder", "tyreSidewall", "tyreHollow", "tyreWall", "tyreTread", "tyreTreadCount", "tyreTreadDepth", "tyreGroove", "tyreTreadRows", "tyreTreadAngle", "tyreTreadWrap", "tyreTreadFlip", "tyreTreadChamfer", "tyreRings", "tyreRibs", "tyreText", "tyreTextSize", "tyreRelief", "tyreInnerSide",
  "rimStyle", "rimFlange", "rimWall", "rimFace", "rimDish", "rimCone", "rimSpokes", "rimSpokeWidth", "rimSpokeTaper", "rimSpokeTwist", "rimSpokeSplit", "rimHoles", "rimHoleSize", "rimHoleShape", "rimHub", "rimHubLength", "rimBore", "rimAxle", "rimAxleSize", "rimAxleDepth", "rimAxlePlay", "rimBolts", "rimBoltCircle", "rimBoltSize", "rimBoltStyle", "rimCap", "rimRing", "rimRingBolts",
  "platformLength", "platformWidth", "platformThickness", "platformFrame", "platformGrating", "platformBarsAlong", "platformBar", "platformGap", "platformCrossBar", "platformCrossSpacing", "platformReliefDepth", "platformMinimum", "platformRailFront", "platformRailBack", "platformRailLeft", "platformRailRight", "platformRailHeight", "platformRailThickness", "platformPostSpacing", "platformMidrail", "platformToePlate", "platformToeHeight", "platformOpening", "platformOpeningWidth", "platformOpeningOffset",
  "brickType", "brickLength", "brickWidth", "brickPlates", "brickStuds", "brickHollow", "brickScale", "brickPitch", "brickPlay", "brickPlayUnder", "brickPlayPins", "brickPlayBore", "brickWall", "brickArm",
  "brailleText", "brailleGrade", "brailleDotDiameter", "brailleDotHeight", "brailleDotSpacing", "brailleCellSpacing", "brailleLineSpacing", "braillePlate", "braillePlateThickness", "brailleMargin", "braillePlateWidth", "braillePlateDepth",
  "windowFrameColumns", "windowFrameRows", "windowFrameBorder", "windowFrameDivider",
  "vesaSpacing", "vesaHole", "vesaCorner",
  "profileBarType", "profileBarWeb", "profileBarFlange", "profileBarRadius", "profileBarSlot", "profileBarBore", "profileBarDouble", "profileBarClearance",
  "corrugatedType", "corrugatedThickness", "corrugatedPitch",
  "gemCut", "gemTable", "gemCrown", "gemGirdle", "gemFlatBack",
  "pipeClampDiameter", "pipeClampPlay", "pipeClampWall", "pipeClampGap", "pipeClampEarLength", "pipeClampScrewSize", "pipeClampSinkHead", "pipeClampNutPocket", "pipeClampParts", "pipeClampSingleEar", "pipeClampSpacer", "pipeClampSpacerThickness", "pipeClampSlots", "pipeClampSlotWidth", "pipeClampSlotPitch", "pipeClampSlotDepth", "pipeClampDiameter2", "pipeClampScrewRows",
  "archPartModel", "archPartWidth", "archPartHeight", "archPartRelief", "archPartScale", "archPartPanes", "archPartArch", "archPartOpenPanes", "archPartLightHole", "archPartHollow", "archPartSmokeDia", "archPartBarWidth", "archPartText", "archPartTextBothSides", "archPartRoofAngle", "archPartWall", "archPartClearance", "archPartBevel", "archPartPose", "archPartCutout", "archPartSmoothTexture",
  "text", "font",
  "textCurved", "textRadius", "textSize", "textInward", "textFlipped",
] as const satisfies readonly (keyof WorkplaneShape)[];

/**
 * `threadSize` aus der Bruecke: eine Normgroesse beim Namen, die hier in
 * Durchmesser, Steigung und Profil aufgeloest wird, bevor der Editor die Werte
 * wie jede andere Gewindeangabe prueft. Das Profil folgt derselben Regel wie
 * das Groessenmenue (`threadSizeSettings`); ein gueltiges `threadProfile` im
 * selben Aufruf geht vor.
 *
 * Durchmesser und Steigung daneben sind erlaubt, solange sie zur Groesse
 * passen - so schickt ein Client den `settings`-Block, den er gelesen hat,
 * unveraendert zurueck. Passen sie nicht, ist das ein Widerspruch, den
 * niemand still aufloesen sollte.
 */
export function mcpThreadSizeParams(params: Record<string, unknown>, currentProfile: ThreadProfile, currentTaper = false, currentSize: ReturnType<typeof threadStandardSize> = null): Record<string, unknown> {
  const requested = params.threadSize;
  if (requested === undefined) return params;
  if (typeof requested !== "string") throw new Error("threadSize must be the name of a standard size, for example \"M6\" or \"G1/2\"");
  const size = threadSizeById(requested.trim());
  if (!size) throw new Error(`Unknown threadSize "${requested}". Known sizes: ${THREAD_SIZES.map((entry) => entry.id).join(", ")}`);
  if (params.threadDiameter !== undefined || params.threadPitch !== undefined) {
    const diameter = params.threadDiameter ?? size.diameter;
    const pitch = params.threadPitch ?? size.pitch;
    const matches = typeof diameter === "number" && typeof pitch === "number" && threadSizeFor(diameter, pitch)?.id === size.id;
    if (!matches) {
      throw new Error(`threadSize "${size.id}" is ${size.diameter} mm with a pitch of ${size.pitch} mm, but threadDiameter or threadPitch in the same call say otherwise. Send threadSize alone, or threadDiameter and threadPitch without it.`);
    }
  }
  const chosen = threadSizeSettings(size, normalizeThreadProfile(currentProfile), currentSize);
  return {
    ...params,
    threadDiameter: size.diameter,
    threadPitch: size.pitch,
    threadProfile: isThreadProfile(params.threadProfile) ? params.threadProfile : chosen.profile,
    // A bottle neck brings its own profile's depth and flank angle along, unless the call sets them.
    ...(chosen.depth !== undefined && params.threadDepth === undefined ? { threadDepth: chosen.depth } : {}),
    ...(chosen.flankAngle !== undefined && params.threadFlankAngle === undefined ? { threadFlankAngle: chosen.flankAngle } : {}),
    // An NPT size is tapered (#1267), and a tapered thread set to another size goes straight, as in the size menu - unless
    // the call sets it.
    ...(params.threadTaper === undefined && size.taper ? { threadTaper: true } : {}),
    ...(params.threadTaper === undefined && !size.taper && currentTaper ? { threadTaper: false } : {}),
    // A standard size is one thread (#1348), as in the size menu - unless the call sets the starts.
    ...(params.threadStarts === undefined ? { threadStarts: undefined } : {}),
  };
}

/** Der Name der Normgroesse eines Gewindes, wie ihn das Menue zeigt - oder nichts bei freien Werten. */
export function mcpThreadSizeName(shape: Pick<WorkplaneShape, "kind" | "threadDiameter" | "threadPitch" | "threadTaper">): string | undefined {
  if (shape.kind !== "thread") return undefined;
  return threadStandardSize(threadSettings(shape))?.id;
}

export const MCP_GRIDFINITY_LIST_KEYS = ["gridfinityCompartmentsX", "gridfinityCompartmentsZ", "gridfinityDividerPositionsX", "gridfinityDividerPositionsZ", "gridfinityCompartmentLabels", "gridfinityCompartmentSplits", "gridfinityOpenings", "gridfinityOutline", "gridfinityPuzzleSides"] as const;

/**
 * What an update writes for a Gridfinity part given a padding, or changing type
 * with one stored (#455): the box of the same units on each axis whose size is not
 * given, as gridfinityPaddingPatch writes it. Read as a bin, a padded baseplate's
 * box could gain a unit, so only the box comes from a change of type; the height
 * and the lip stay as given. A padding that is no number is left as it was.
 */
export function mcpGridfinityPaddingPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "gridfinity") return {};
  const number = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  const given = (Object.keys(GRIDFINITY_PADDING_KEYS) as GridfinityWall[]).filter((wall) => number(params[GRIDFINITY_PADDING_KEYS[wall]]));
  const type = normalizeGridfinityType(patch.gridfinityType ?? target.gridfinityType);
  // Padding does not apply to a plate fitted into an outline (#1061), as its panel shows no padding.
  if (type === "baseplate" && normalizeGridfinityOutline(target.gridfinityOutline)) return {};
  // An overhang or a wedge (Discussion #2509) makes a bin's box larger than its units, so a change from or to such a
  // bin counts the units as the panel does; read as they stand, the box came out a unit off.
  // A wedge's label width changes its reach too.
  const reachKeys = [...Object.values(GRIDFINITY_OVERHANG_KEYS), ...Object.values(GRIDFINITY_LABEL_OUTSIDE_KEYS), ...Object.values(GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS), ...Object.values(GRIDFINITY_OPEN_WALL_KEYS), "gridfinityLabelWedgeAngle"] as const;
  // A key in the patch counts also when it is undefined: that is how "none" takes a wedge away.
  const after = { ...target, ...Object.fromEntries(reachKeys.flatMap((key) => (key in patch ? [[key, patch[key]]] : []))) };
  const reaches = [target, after].some((shape) => Object.values(GRIDFINITY_OVERHANG_KEYS).some((key) => (shape[key] ?? 0) > 0) || Object.values(GRIDFINITY_LABEL_OUTSIDE_KEYS).some((key) => shape[key] === "wedge"));
  const retype = type !== normalizeGridfinityType(target.gridfinityType) && (given.length > 0 || reaches || Object.values(GRIDFINITY_PADDING_KEYS).some((key) => target[key] !== undefined));
  if (!given.length && !retype) return {};
  // A bin's units are read with the reach its box has now; a plate that becomes a bin gets the reach it will have.
  const retyped = retype ? gridfinityShapePatch(type === "bin" ? after : target, { type }) : undefined;
  const box = retyped ? { width: retyped.width, depth: retyped.depth } : {};
  const sized: Partial<WorkplaneShape> = type === "baseplate" ? { ...box, ...gridfinityPaddingPatch({ ...target, ...box, gridfinityType: type }, Object.fromEntries(given.map((wall) => [wall, params[GRIDFINITY_PADDING_KEYS[wall]]]))) } : box;
  // A size given is the whole plate on its own axis.
  if (number(params.width)) delete sized.width;
  if (number(params.depth)) delete sized.depth;
  return sized;
}

/**
 * What an update writes for a bin given an overhang, as the settings panel writes it: the box of the same units with
 * the new overhang, and the bin moved by half the change in its own turned frame, so its feet stay where they are.
 * Nothing for anything but a bin, nor for an overhang that is no number; a size given is the whole bin on its axis.
 */
export function mcpGridfinityOverhangPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "gridfinity") return {};
  if (normalizeGridfinityType(patch.gridfinityType ?? target.gridfinityType) !== "bin" || normalizeGridfinityType(target.gridfinityType) !== "bin") return {};
  const number = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  const given = (Object.keys(GRIDFINITY_OVERHANG_KEYS) as GridfinityWall[]).filter((wall) => number(params[GRIDFINITY_OVERHANG_KEYS[wall]]));
  if (!given.length) return {};
  return mcpGrownBin(target, gridfinityOverhangPatch(target, Object.fromEntries(given.map((wall) => [wall, params[GRIDFINITY_OVERHANG_KEYS[wall]]]))), params);
}

/**
 * What an update writes for a bin or a tray given a wall label, a label's width, the wedges' angle or a side's open
 * switch (Discussion #2509), as the settings panel writes it: the box with the wedges' reach, after any overhang given
 * with it, and the part moved by half the change, so a bin's feet and a tray's body stay where they are. A pocket or a
 * wedge given turns its side's open switch off, unless the same update switches it on. Nothing for a baseplate or a
 * change of type, nor for a wall label other than "none", "wall" or "wedge" or an angle or width that is no number; a
 * size or place given is the whole box's.
 */
export function mcpGridfinityLabelWedgePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "gridfinity") return {};
  const type = normalizeGridfinityType(target.gridfinityType);
  if (type === "baseplate" || normalizeGridfinityType(patch.gridfinityType ?? target.gridfinityType) !== type) return {};
  const number = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  const widths = Object.values(GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS).filter((key) => number(params[key]));
  const walls = Object.keys(GRIDFINITY_LABEL_OUTSIDE_KEYS) as GridfinityWall[];
  const keys = Object.values(GRIDFINITY_LABEL_OUTSIDE_KEYS).filter((key) => params[key] === "none" || normalizeGridfinityLabelOutside(params[key]) !== undefined);
  // A side switched open whose wall is given a pocket or a wedge, and no switch, is switched off.
  const closed = walls.filter((wall) => normalizeGridfinityLabelOutside(params[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]]) !== undefined && target[GRIDFINITY_OPEN_WALL_KEYS[wall]] === true && typeof params[GRIDFINITY_OPEN_WALL_KEYS[wall]] !== "boolean");
  const opens = Object.values(GRIDFINITY_OPEN_WALL_KEYS).filter((key) => typeof params[key] === "boolean");
  const angle = number(params.gridfinityLabelWedgeAngle);
  if (!keys.length && !opens.length && !angle && !widths.length) return {};
  const change = { ...Object.fromEntries(keys.map((key) => [key, normalizeGridfinityLabelOutside(params[key])])), ...Object.fromEntries(opens.map((key) => [key, params[key] === true])), ...Object.fromEntries(closed.map((wall) => [GRIDFINITY_OPEN_WALL_KEYS[wall], false])), ...(angle ? { gridfinityLabelWedgeAngle: normalizeGridfinityLabelWedgeAngle(params.gridfinityLabelWedgeAngle) } : {}), ...Object.fromEntries(widths.map((key) => [key, normalizeGridfinityLabelOutsideWidth(params[key])])) };
  // The bin or tray as it was, after anything else this update sizes it by.
  const before = { ...target, ...patch, ...Object.fromEntries([...keys, ...opens, ...widths].map((key) => [key, target[key]])), gridfinityLabelWedgeAngle: target.gridfinityLabelWedgeAngle };
  return { ...change, ...mcpGrownBin(before, gridfinityLabelWedgePatch(before, change), params) };
}

/**
 * The box and place a bin grows or shrinks to, as the settings panel writes them: the bin moved by half the change in its
 * own turned frame, so its feet stay where they are. A size or place given in the same call is the whole bin's.
 */
function mcpGrownBin(bin: WorkplaneShape, grown: { width: number; depth: number; shift: { x: number; z: number } }, params: Record<string, unknown>): Partial<WorkplaneShape> {
  const number = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  const move = shapeLocalOffset(bin, grown.shift.x, grown.shift.z);
  const sized: Partial<WorkplaneShape> = { width: grown.width, depth: grown.depth, size: resizedShapeSize(grown.width, grown.depth), x: bin.x + move.x, z: bin.z + move.z };
  if (number(params.width)) delete sized.width;
  if (number(params.depth)) delete sized.depth;
  if (number(params.x)) delete sized.x;
  if (number(params.z)) delete sized.z;
  return sized;
}

/**
 * What an update writes for a loft whose measures change, as the settings panel writes it: the stored ends, the frame
 * they need, and the frame's middle moved so the bottom stays where it is. A place given in the same call is the
 * place: it is where the loft stands afterwards, and the move that keeps the bottom does not take it back.
 */
export function mcpLoftPatch(target: WorkplaneShape, change: Partial<LoftMeasures>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "loft" || !Object.keys(change).length) return {};
  const number = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  const placed = loftShapePatch(target, change);
  if (number(params.x)) delete placed.x;
  if (number(params.z)) delete placed.z;
  if (number(params.elevation)) delete placed.elevation;
  return placed;
}

/**
 * What create_shape writes for a newly created loft: recomputes the frame at the shape's actual height (so tilted lofts
 * do not inherit makeShapeFromAsset's height-less frame stretch), clamps lips against height, applies middle sections and
 * through mode, and keeps the requested x/z/elevation placement instead of shifting the new body away from its spawn point.
 */
export function mcpLoftCreatePatch(target: WorkplaneShape, change: Partial<LoftMeasures>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "loft") return {};
  const number = (value: unknown) => typeof value === "number" && Number.isFinite(value);
  const stored = loftStoredMeasures(target);
  const baseFrame = loftFrameSize(stored, target.height);
  const baseShape: WorkplaneShape = {
    ...target,
    width: baseFrame.width,
    depth: baseFrame.depth,
    size: resizedShapeSize(baseFrame.width, baseFrame.depth),
  };
  const { patch } = loftMeasuresPatch(baseShape, change);
  const width = number(params.width ?? params.size) ? Math.max(0.01, Number(params.width ?? params.size)) : patch.width;
  const depth = number(params.depth ?? params.size) ? Math.max(0.01, Number(params.depth ?? params.size)) : patch.depth;
  return {
    ...patch,
    width,
    depth,
    size: resizedShapeSize(width, depth),
  };
}

/**
 * What a create or update writes for a baseplate given an outline (#1061), its points in the plate's own frame as
 * points or as the text layerling_read_scene gives: the outline centred, its box, and the plate moved to its middle;
 * an empty list takes the outline away, and so does a change of type, as in the editor. Refused for anything but a
 * baseplate, for points that enclose no one area or more points than a plate keeps, for an outline larger than one
 * plate takes or smaller than one can be, and for the Large plate switch turned off while the outline needs it.
 */
export function mcpGridfinityOutlinePatch(shape: WorkplaneShape, params: Record<string, unknown>): Partial<WorkplaneShape> {
  // As in the editor, the Large plate switch stays on while the outline is wider than a plate without it.
  if (params.gridfinityLargePlate === false && params.gridfinityOutline === undefined && gridfinityOutlineNeedsLargePlate(shape)) {
    throw new Error(`gridfinityLargePlate can be switched off once the outline is at most ${gridfinityOutlineLimit({ ...shape, gridfinityLargePlate: false })} mm across and deep`);
  }
  if (params.gridfinityOutline === undefined) return shape.gridfinityOutline && normalizeGridfinityType(shape.gridfinityType) !== "baseplate" ? { gridfinityOutline: undefined } : {};
  if (shape.kind !== "gridfinity" || normalizeGridfinityType(shape.gridfinityType) !== "baseplate") throw new Error("gridfinityOutline is for a Gridfinity baseplate (gridfinityType \"baseplate\")");
  const points = mcpGridfinityListParams(params).gridfinityOutline;
  if (Array.isArray(points) && points.length === 0) return gridfinityOutlineRemovalPatch(shape);
  const fit = gridfinityOutlineFit(shape, Array.isArray(points) ? points : []);
  if (fit.error) {
    if (fit.error === "points") throw new Error("gridfinityOutline needs at least three points { x, z } in mm that enclose one area, its sides not crossing");
    if (fit.error === "size") throw new Error(`gridfinityOutline is larger than one baseplate takes: at most ${fit.limit} mm across and deep${fit.large ? `, or ${fit.large} mm with gridfinityLargePlate` : ""}`);
    throw new Error(fit.error === "small" ? `gridfinityOutline is smaller than a baseplate can be: at least ${fit.limit} mm across and deep` : `gridfinityOutline has too many points: at most ${fit.limit}`);
  }
  const place = gridfinityPlateToWorld(fit.centre, shape);
  return { ...fit.patch, x: place.x, z: place.z };
}

export const MCP_GRIDFINITY_SPLIT_NEEDS = "gridfinitySplit needs a Gridfinity baseplate (not a hole) of whole units (not fitted to an outline), lying flat, larger than the bed of the printer chosen in the design's workspace settings, whose single cells, with their padding, fit it";
export const MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS = "gridfinitySplitStaggered needs gridfinitySplit, a split in which four plates would meet at a point, a division of every other column into plates that fit the bed with no seam in line with those of the columns beside it, and a plate that does not have both gridfinitySwallowtail and gridfinitySwallowtailCorners on";
export const MCP_GRIDFINITY_SPLIT_STRIPS_NEEDS = "gridfinitySplitStrips needs gridfinitySplit and a plate with padding of at least 14.2 mm on a side, without gridfinityPuzzle or half cells in its padding, and not with gridfinitySwallowtail, gridfinitySwallowtailCorners and gridfinityClipNotches all on";
export const MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS = "gridfinitySplitOwnPlates needs gridfinitySplit, a split into two pieces or more, build plates at least as large as the bed of the chosen printer (the workspace's width and depth), no group open, and a free build plate for every piece within the 12 a design holds";
export const MCP_GRIDFINITY_SPLIT_ALONE = "gridfinitySplit goes without gridfinityKeys or gridfinityClips and without locking the plate: the split lays out its own keys and clips, and a locked plate is not split";

/**
 * Refuses update_object's gridfinitySplit (#1388) before anything changes, for the plate as the call leaves it: asked for
 * together with gridfinityKeys or gridfinityClips, on a locked or shape-locked plate, or when `bed`, the chosen printer's, gives the plate no
 * split; gridfinitySplitStaggered (Discussion #2242) without gridfinitySplit, or where the split cannot be staggered;
 * gridfinitySplitStrips (Discussion #2236) without gridfinitySplit, or where the padding cannot come as strips;
 * gridfinitySplitOwnPlates (Discussion #2242) without gridfinitySplit, or where the split leaves the plate whole or
 * `freePlates`, the build plates the design can still give pieces of their own (null for none), are too few.
 */
export function mcpGridfinitySplitCheck(shape: WorkplaneShape, params: Record<string, unknown>, bed: { width: number; depth: number; round?: boolean } | null, freePlates: number | null = null) {
  if (params.gridfinitySplitStaggered === true && params.gridfinitySplit !== true) throw new Error(MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS);
  if (params.gridfinitySplitOwnPlates === true && params.gridfinitySplit !== true) throw new Error(MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS);
  const strips = params.gridfinitySplitStrips === true;
  if (strips && params.gridfinitySplit !== true) throw new Error(MCP_GRIDFINITY_SPLIT_STRIPS_NEEDS);
  if (params.gridfinitySplit !== true) return;
  if (params.gridfinityKeys === true || params.gridfinityClips === true || shape.locked || holdsShapeLock(shape)) throw new Error(MCP_GRIDFINITY_SPLIT_ALONE);
  if (!gridfinityPlateSplit(shape, bed)) throw new Error(MCP_GRIDFINITY_SPLIT_NEEDS);
  if (strips && !gridfinityPlateSplit(shape, bed, false, true)) throw new Error(MCP_GRIDFINITY_SPLIT_STRIPS_NEEDS);
  if (params.gridfinitySplitStaggered === true && !gridfinityPlateSplit(shape, bed, true, strips)) throw new Error(MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS);
  if (params.gridfinitySplitOwnPlates === true) {
    const pieces = gridfinityPlateSplit(shape, bed, params.gridfinitySplitStaggered === true, strips)?.length ?? 0;
    if (freePlates === null || pieces < 2 || pieces > freePlates) throw new Error(MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS);
  }
}

/**
 * What create_shape and update_object write for a Gridfinity part's own lists and texts: the dividers, the compartment
 * labels and the openings as gridfinityListPatch keeps them, and the shelves' texts (#1308), which belong to
 * one bin and so do not come through the shape defaults. The letters' colour comes through the defaults too, which drop
 * a value that is no colour, so every value is checked and written here, an empty one as the bin's colour, and one that
 * is no colour refused rather than dropped without a word.
 */
export function mcpGridfinityPatch(params: Record<string, unknown>) {
  const lists = mcpGridfinityListParams(params);
  return { ...gridfinityListPatch(lists), ...gridfinityLabelTextPatch(params), ...mcpGridfinityLabelColorPatch(params.gridfinityLabelColor), ...mcpGridfinityPuzzleSidesPatch(lists.gridfinityPuzzleSides, "gridfinityPuzzleSides" in params), ...mcpGridfinityStripPatch(params.gridfinityStrip, "gridfinityStrip" in params) };
}

/** A padding strip's joins (Discussion #2236), as an object or its text: for each of back, front, left and right a list of places in mm. */
function mcpGridfinityStripPatch(value: unknown, given: boolean): Partial<Pick<WorkplaneShape, "gridfinityStrip">> {
  if (!given) return {};
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      // Text that is no object is refused below.
      parsed = undefined;
    }
  }
  // As the sides of the puzzle, nothing is dropped without a word: an unknown side or a place that is no number is refused.
  const entries = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? Object.entries(parsed) : null;
  const strip = normalizeGridfinityStrip(parsed);
  if (!entries || !strip || entries.some(([side, places]) => !["back", "front", "left", "right"].includes(side) || !Array.isArray(places) || places.some((place) => typeof place !== "number" || !Number.isFinite(place)))) {
    throw new Error("gridfinityStrip must give back, front, left or right each a list of places in mm from the strip's middle");
  }
  return { gridfinityStrip: strip };
}

/** The sides a plate's GridFlock puzzle is kept to: each of back, front, left and right at most once, anything else refused. */
function mcpGridfinityPuzzleSidesPatch(value: unknown, given: boolean): Partial<Pick<WorkplaneShape, "gridfinityPuzzleSides">> {
  if (!given) return {};
  const sides = Array.isArray(value) ? normalizeGridfinityPuzzleSides(value) : undefined;
  if (!Array.isArray(value) || !sides || sides.length !== value.length) throw new Error("gridfinityPuzzleSides must list back, front, left or right, each at most once");
  return { gridfinityPuzzleSides: sides };
}

function mcpGridfinityLabelColorPatch(value: unknown): Partial<Pick<WorkplaneShape, "gridfinityLabelColor">> {
  if (value === undefined) return {};
  if (value === "") return { gridfinityLabelColor: undefined };
  const color = typeof value === "string" ? normalizeHexColor(value) : undefined;
  if (!color) throw new Error("gridfinityLabelColor must be a hex colour, for example #d41721, or an empty string for none");
  return { gridfinityLabelColor: color };
}

/**
 * A Gridfinity bin's or baseplate's lists as lists, also when they come as the text layerling_read_scene gives them, read as
 * mcpBentTubeSegments in LayerlingEditor reads a bent tube's segments; text that is no list is unset, and the counts
 * are numbers and stay as they are.
 */
export function mcpGridfinityListParams(params: Record<string, unknown>) {
  const list = (value: unknown) => {
    if (Array.isArray(value)) return value;
    if (typeof value !== "string") return undefined;
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : undefined;
    } catch {
      // Text that is no list is a value of the wrong kind, which leaves the setting as it was.
      return undefined;
    }
  };
  const lists = { ...params };
  for (const key of MCP_GRIDFINITY_LIST_KEYS) {
    if (key in params && typeof params[key] !== "number") lists[key] = list(params[key]);
  }
  return lists;
}

/**
 * Maps explicit MCP box dimensions (`width`, `depth`, `height`, `size`) on a parametric latch onto
 * `latchWidth` / `latchSpacing` and the matching `latchBox`, matching typed fields, ruler and handles
 * (`latchSizedPatch`), while letting explicit `latchWidth` / `latchSpacing` parameters win.
 */
export function mcpLatchSizePatch(
  target: WorkplaneShape,
  patch: Partial<WorkplaneShape>,
  params: Record<string, unknown>,
): Partial<WorkplaneShape> {
  if (!isParametricLatch(target)) return {};
  const { width, depth, height, size: _size, ...rest } = patch;
  if (width === undefined && depth === undefined && height === undefined) return {};
  const partChanged = rest.latchPart !== undefined && normalizeLatchPart(rest.latchPart) !== normalizeLatchPart(target.latchPart);
  const asked = partChanged
    ? { ...target, ...rest, width: undefined, depth: undefined, height: undefined }
    : { ...target, ...rest };
  const isClip = normalizeLatchPart(asked.latchPart) === "clip";
  const widthAsked = params.latchWidth !== undefined;
  const spacingAsked = params.latchSpacing !== undefined;
  return latchFromSize(asked, {
    width: (isClip ? spacingAsked : widthAsked) ? undefined : width,
    depth,
    height: (isClip ? widthAsked : spacingAsked) ? undefined : height,
  });
}

/**
 * update_object's width, depth, size or height on a GT2 pulley: as a dragged handle does, they become the teeth that
 * come nearest that diameter and the belt width that gives that height (pulleySizedPatch). Before, they were dropped
 * without a word, because the pulley's box follows from its measures. Teeth or a belt width asked for in the same call
 * win over the size they would change.
 */
export function mcpPulleySizePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (target.kind === "egg") {
    if (!isParametricEgg(target)) return {};
    // The egg's own width and height win over a box asked for in the same call; its box follows from both.
    const { width, depth, height, size: _size, ...rest } = patch;
    if (width === undefined && depth === undefined && height === undefined && !Object.keys(rest).some((key) => key.startsWith("egg"))) return {};
    // Other parts take their own starting gap along, as in the inspector; a gap or a bead asked for in the same call wins.
    const { eggParts: _parts, ...started } = rest.eggParts === undefined ? {} as ReturnType<typeof eggPartsPatch> : eggPartsPatch(target, normalizeEggParts(rest.eggParts), getPrinterPlay());
    const openWallStart: Partial<ReturnType<typeof eggOpenWallPatch>> = rest.eggOpenWall === true && !target.eggOpenWall ? eggOpenWallPatch(true) : {};
    const settings = { ...started, ...openWallStart, ...Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith("egg"))) };
    const asked = { ...target, ...settings } as WorkplaneShape;
    const sized = eggFromSize(asked, {
      width: rest.eggWidth === undefined ? width : undefined,
      depth: rest.eggWidth === undefined ? depth : undefined,
      height: rest.eggHeight === undefined ? height : undefined,
    });
    const box = eggFootprint({ ...asked, ...sized });
    const { eggGap = started.eggGap, eggBead = started.eggBead, eggPointedCeiling = openWallStart.eggPointedCeiling } = rest;
    return { ...(eggGap === undefined ? {} : { eggGap }), ...(eggBead === undefined ? {} : { eggBead }), ...(eggPointedCeiling === undefined ? {} : { eggPointedCeiling }), ...(started.eggV2 || openWallStart.eggV2 ? { eggV2: true as const } : {}), ...sized, ...box, size: Math.max(box.width, box.depth) };
  }
  if (target.kind === "bearing") {
    const { width, depth, height, size: _size, ...rest } = patch;
    const hasBearingField = rest.bearingBore !== undefined
      || rest.bearingOuterDiameter !== undefined
      || rest.bearingWidth !== undefined
      || rest.bearingClearance !== undefined
      || rest.bearingRidgeDepth !== undefined;
    if (width === undefined && depth === undefined && height === undefined && !hasBearingField) return {};
    const diameterAsked = rest.bearingOuterDiameter !== undefined;
    const widthAsked = rest.bearingWidth !== undefined;
    const sized = pulleySizedPatch({ ...target, ...rest } as WorkplaneShape, {
      width: diameterAsked ? undefined : width,
      depth: diameterAsked ? undefined : depth,
      height: widthAsked ? undefined : height,
    });
    const out: Partial<WorkplaneShape> = { width: sized.width, depth: sized.depth, height: sized.height, size: sized.size };
    if (sized.bearingOuterDiameter !== undefined) out.bearingOuterDiameter = sized.bearingOuterDiameter;
    if (sized.bearingWidth !== undefined) out.bearingWidth = sized.bearingWidth;
    if (sized.bearingBore !== undefined) out.bearingBore = sized.bearingBore;
    if (sized.bearingClearance !== undefined) out.bearingClearance = sized.bearingClearance;
    if (sized.bearingRidgeDepth !== undefined) out.bearingRidgeDepth = sized.bearingRidgeDepth;
    return out;
  }
  if (target.kind !== "pulley") return {};
  const { width, depth, height, size: _size, ...rest } = patch;
  const hasPulleyField = "pulleyGroove" in rest || "teeth" in rest || "pulleyDiameter" in rest
    || "pulleyGrooveAngle" in rest || "pulleyGrooveDepth" in rest || "pulleyGrooveWidth" in rest
    || "pulleyRopeDiameter" in rest || "pulleyThrustRing" in rest || "pulleyThrustRingHeight" in rest
    || "pulleyThrustRingDiameter" in rest || "pulleyBearing" in rest || "pulleyBearingCount" in rest
    || "pulleyBeltWidth" in rest || "pulleyFlange" in rest || "pulleyFlangeRise" in rest
    || "pulleyHubHeight" in rest || "pulleyHubDiameter" in rest || "centerHoleSize" in rest
    || "boreClearance" in rest || "boreForm" in rest || "boreFlat" in rest || "boreKeyWidth" in rest;
  if (width === undefined && depth === undefined && height === undefined && !hasPulleyField) return {};
  const nextGroove = normalizePulleyGroove("pulleyGroove" in rest ? rest.pulleyGroove : target.pulleyGroove);
  const diameterAsked = isToothedPulleyGroove(nextGroove) ? rest.teeth !== undefined : rest.pulleyDiameter !== undefined;
  const bandAsked = isToothedPulleyGroove(nextGroove)
    ? rest.pulleyBeltWidth !== undefined
    : nextGroove === "v"
      ? rest.pulleyGrooveWidth !== undefined
      : rest.pulleyRopeDiameter !== undefined;
  const sized = pulleySizedPatch({ ...target, ...rest } as WorkplaneShape, {
    width: diameterAsked ? undefined : width,
    depth: diameterAsked ? undefined : depth,
    height: bandAsked ? undefined : height,
  });
  const out: Partial<WorkplaneShape> = { width: sized.width, depth: sized.depth, height: sized.height, size: sized.size };
  if (sized.teeth !== undefined) out.teeth = sized.teeth;
  if (sized.pulleyBeltWidth !== undefined) out.pulleyBeltWidth = sized.pulleyBeltWidth;
  if (sized.pulleyDiameter !== undefined) out.pulleyDiameter = sized.pulleyDiameter;
  if (sized.pulleyGrooveWidth !== undefined) out.pulleyGrooveWidth = sized.pulleyGrooveWidth;
  if (sized.pulleyRopeDiameter !== undefined) out.pulleyRopeDiameter = sized.pulleyRopeDiameter;
  if ("pulleyBearing" in rest && rest.pulleyBearing === undefined && (target.pulleyBearingCount !== undefined || rest.pulleyBearingCount !== undefined)) {
    out.pulleyBearingCount = undefined;
  }
  return out;
}

/** What create_shape and update_object answer when a round shape was asked for with two different sizes. */
export const MCP_ROUND_DEPTH_NOT_TAKEN = "depth was not taken: this shape is round, width is its diameter and depth always equals it";

/**
 * The size asked for on a screw hole without its slot, a sector or a curved arrow, as the handles and the panel set it:
 * one diameter. A width or a depth alone sets both, two different ones give the width. The kind counts as the call leaves
 * it (`next`: the slot switched off, the arrow bent). What the body measures already changes nothing, so one stored as an
 * oval stays it when its own sizes are sent back. `target` is null for a new shape.
 */
export function mcpRoundSizePatch(target: WorkplaneShape | null, next: WorkplaneShape, asked: { width?: number; depth?: number }): { patch: Partial<WorkplaneShape>; depthNotTaken: boolean } {
  const none = { patch: {}, depthNotTaken: false };
  const before = target ?? next;
  const { width, depth } = asked;
  const diameter = width ?? depth;
  if (diameter === undefined || keepsRoundFootprint(next) || !staysRoundWhenSized({ ...next, width: before.width, depth: before.depth, size: before.size })) return none;
  const kept = (value: number | undefined, own: number) => value === undefined || Math.abs(value - own) < 1e-6;
  if (target && staysRoundWhenSized(target) && kept(width, shapeWidth(target)) && kept(depth, shapeDepth(target))) return none;
  return { patch: { width: diameter, depth: diameter, size: diameter }, depthNotTaken: depth !== undefined && Math.abs(depth - diameter) > 1e-6 };
}

/**
 * update_object's width, depth or size on a body whose other measures hang on its footprint, as a typed measure in
 * the editor changes them (Round 17): a cone's base radius (its mesh is drawn from it, so a width alone left the cone
 * as it was while its exact body and box grew), its top radius, a pyramid's top, a lean and a taper. A base radius
 * given alone sets the cone's box, and so does a top radius on a cone on its tip; a depth alone on a round body
 * brings its width along (Round 18). Whatever the same call gives itself wins. A star keeps its points, as the
 * inspector's size field does without Keep proportions.
 */
export function mcpFootprintSizePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  const given = (key: string) => params[key] !== undefined;
  const sizeGiven = given("width") || given("depth") || given("size");
  // A cone on its tip (base radius 0) takes its box from its top radius, so a top radius given alone sets it too.
  const onTip = (patch.baseRadius ?? target.baseRadius) === 0;
  if (target.kind === "cone" && !sizeGiven && (typeof patch.baseRadius === "number" || (onTip && typeof patch.topRadius === "number"))) {
    const base = patch.baseRadius ?? target.baseRadius ?? 0;
    const top = patch.topRadius ?? target.topRadius ?? 0;
    const diameter = base > 0 ? base * 2 : top * 2;
    return diameter > 0 ? { width: diameter, depth: diameter, size: diameter } : {};
  }
  // When baseRadius > 0 is explicitly changed alongside width/depth/size, keep baseRadius === width / 2 (as the
  // settings panel does), keeping depth equal unless a distinct depth was requested for an oval base.
  if (target.kind === "cone" && sizeGiven && typeof patch.baseRadius === "number" && patch.baseRadius > 0 && patch.baseRadius !== target.baseRadius) {
    const diameter = patch.baseRadius * 2;
    const roundRequest = patch.depth === undefined || (patch.width !== undefined && Math.abs(patch.width - patch.depth) < 1e-6);
    const nextDepth = roundRequest || patch.depth === undefined ? diameter : patch.depth;
    return {
      width: diameter,
      ...(roundRequest ? { depth: diameter } : {}),
      size: Math.max(diameter, nextDepth),
    };
  }
  // An open box frame's opening up follows the height asked for; what the call gives itself wins.
  const heightFollow = typeof patch.height === "number" ? boxFrameHeightFollowerPatch(target, patch.height) : {};
  const own = (follow: Partial<WorkplaneShape>) => Object.fromEntries(Object.entries(follow).filter(([key, value]) => !given(key) && value !== (target as Record<string, unknown>)[key])) as Partial<WorkplaneShape>;
  if (patch.width === undefined && patch.depth === undefined) return own(heightFollow);
  const oldWidth = shapeWidth(target);
  const oldDepth = shapeDepth(target);
  const round = keepsRoundFootprint(target);
  const nextWidth = patch.width ?? (round ? patch.depth : undefined) ?? oldWidth;
  const nextDepth = patch.depth ?? (round ? patch.width : undefined) ?? oldDepth;
  const scaleX = oldWidth > 1e-9 ? nextWidth / oldWidth : 1;
  const scaleZ = oldDepth > 1e-9 ? nextDepth / oldDepth : 1;
  if (Math.abs(scaleX - 1) < 1e-9 && Math.abs(scaleZ - 1) < 1e-9) return own(heightFollow);
  // The even wall of a square tube is kept by the frame this call makes, not by the one before it.
  const framed = target.boxFrameEven || patch.boxFrameEven
    ? { ...target, ...Object.fromEntries(Object.entries(patch).filter(([key]) => key.startsWith("boxFrame") || key.startsWith("cornerFillet") || key === "topBottomFillet" || key === "bottomFillet" || key === "roundedBoxQuality")) }
    : target;
  const out: Partial<WorkplaneShape> = { ...footprintFollowerPatch(framed, scaleX, scaleZ), ...heightFollow };
  // A round body's width is its diameter and canonicalizeShape sets its depth from it: a depth given alone would be
  // undone there while its taper and lean had already grown, so the width comes along.
  if (round && patch.width === undefined) {
    out.width = nextWidth;
    out.size = nextWidth;
  }
  if (target.kind === "cone") out.baseRadius = target.baseRadius === 0 ? 0 : nextWidth / 2;
  if (shapeHasTaper(target)) {
    const taper = shapeTaperDimensions(target);
    out.taperTopWidth = taper.topWidth * scaleX;
    out.taperBottomWidth = taper.bottomWidth * scaleX;
    out.taperTopDepth = taper.topDepth * scaleZ;
    out.taperBottomDepth = taper.bottomDepth * scaleZ;
  }
  // What the call gives itself wins, and what does not change is left out.
  // An unchanged baseRadius echoed back alongside a new cone width follows the new width so baseRadius stays width / 2.
  for (const [key, value] of Object.entries(out)) {
    const echoedConeBase = target.kind === "cone" && key === "baseRadius" && params.baseRadius === target.baseRadius;
    if ((given(key) && !echoedConeBase) || value === (target as Record<string, unknown>)[key]) delete (out as Record<string, unknown>)[key];
  }
  return out;
}

/**
 * update_object's sides or polygonFlat on a polygon or trapezohedron: keeps equal sides as the
 * inspector panel does (ShapeInspector.tsx), unless width, depth or size is given in the same call.
 */
export function mcpPolygonTrapezohedronPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  const sizeGiven = params.width !== undefined || params.depth !== undefined || params.size !== undefined;
  // A roof profile's width and depth are its own measures: no equal sides to keep, and none to make.
  if (target.polygonRoof || typeof params.polygonRoof === "boolean") return {};
  if (target.kind === "polygon") {
    const oldSides = Math.max(3, Math.round(target.sides ?? 6));
    const oldFlat = Boolean(target.polygonFlat);
    const nextSides = Math.max(3, Math.round(patch.sides ?? oldSides));
    const nextFlat = typeof patch.polygonFlat === "boolean" ? patch.polygonFlat : oldFlat;
    const out: Partial<WorkplaneShape> = {};
    if (typeof params.polygonFlat === "boolean") out.polygonFlat = nextFlat || undefined;
    if (sizeGiven || (nextSides === oldSides && nextFlat === oldFlat)) return out;
    const current = regularPolygonAspect(oldSides, polygonFlatAngle(oldSides, oldFlat));
    const next = regularPolygonAspect(nextSides, polygonFlatAngle(nextSides, nextFlat));
    const nextWidth = Math.max(0.01, (shapeWidth(target) / current.width) * next.width);
    const nextDepth = Math.max(0.01, (shapeDepth(target) / current.depth) * next.depth);
    out.width = nextWidth;
    out.depth = nextDepth;
    out.size = resizedShapeSize(nextWidth, nextDepth);
    if (params.cornerFillet === undefined && (target.cornerFillet ?? 0) > 0) {
      out.cornerFillet = Math.round(normalizePolygonCornerRadius(target.cornerFillet, nextWidth, nextDepth, nextSides, nextFlat) * 1e3) / 1e3;
    }
    return out;
  }
  if (target.kind === "trapezohedron") {
    const out: Partial<WorkplaneShape> = {};
    if (typeof patch.trapezohedronTopFlat === "number") out.trapezohedronTopFlat = normalizeTrapezohedronFlat(patch.trapezohedronTopFlat);
    if (typeof patch.trapezohedronBottomFlat === "number") out.trapezohedronBottomFlat = normalizeTrapezohedronFlat(patch.trapezohedronBottomFlat);
    if (!sizeGiven && typeof patch.sides === "number") {
      const oldSides = normalizeTrapezohedronSides(target.sides);
      const nextSides = normalizeTrapezohedronSides(patch.sides);
      if (nextSides !== oldSides) {
        const nextSize = trapezohedronSizeForSides(oldSides, nextSides, shapeWidth(target), shapeDepth(target), 0.01);
        out.width = nextSize.width;
        out.depth = nextSize.depth;
        out.size = resizedShapeSize(nextSize.width, nextSize.depth);
      }
    }
    return out;
  }
  return {};
}

/**
 * snapFit catch box sizing for create_shape and update_object, matching ShapeInspector.tsx:
 * a catch alone takes snapFitCatchBox(undercut, retain), and leaving catch restores hook defaults (16 x 9).
 */
export function mcpSnapFitPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>, isCreate = false): Partial<WorkplaneShape> {
  if (target.kind !== "snapFit") return {};
  if (params.depth !== undefined || params.height !== undefined || params.size !== undefined) return {};
  const before = snapFitPlan(target);
  const beforePart = before.part;
  const after = { ...target, ...patch };
  const afterPlan = snapFitPlan(after);
  if (afterPlan.part === "catch" && (isCreate || beforePart !== "catch" || Math.abs(afterPlan.undercut - before.undercut) > 1e-9 || Math.abs(afterPlan.retain - before.retain) > 1e-9)) {
    const box = snapFitCatchBox(afterPlan.undercut, afterPlan.retain);
    return { ...box, size: resizedShapeSize(shapeWidth(after), box.depth) };
  }
  if (!isCreate && beforePart === "catch" && afterPlan.part !== "catch") {
    return { height: 16, depth: 9, size: resizedShapeSize(shapeWidth(after), 9) };
  }
  return {};
}

/**
 * update_object's ribStyle switch: a gusset starts at 10 x 10 and a straight rib at 40 x 8 (on an oval foot,
 * its box is the foot's length), matching ShapeInspector.tsx, unless width/height/size is given.
 */
export function mcpRibStylePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "rib" || patch.ribStyle === undefined) return {};
  const oldStyle = normalizeRibStyle(target.ribStyle);
  const nextStyle = normalizeRibStyle(patch.ribStyle);
  if (nextStyle === oldStyle) return {};
  const rib = { ...target, ...patch, width: shapeWidth(target), depth: patch.depth ?? shapeDepth(target) };
  const out: Partial<WorkplaneShape> = {};
  if (params.width === undefined && params.size === undefined) {
    out.width = ribBoxWidth(rib, nextStyle === "gusset" ? 10 : 40);
    out.size = resizedShapeSize(out.width, patch.depth ?? shapeDepth(target));
  }
  if (params.height === undefined && params.size === undefined) {
    out.height = nextStyle === "gusset" ? 10 : 8;
  }
  return out;
}

/**
 * update_object's screwHoleSlot toggle on counterbore/countersink/doubleCountersink: widens the hole to 2x head
 * when turned on and restores round head when turned off, matching ShapeInspector.tsx, unless size is given.
 */
export function mcpScrewHoleSlotPatch(target: WorkplaneShape, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "counterbore" && target.kind !== "countersink" && target.kind !== "doubleCountersink") return {};
  if (typeof params.screwHoleSlot !== "boolean") return {};
  const wasSlot = Boolean(target.screwHoleSlot);
  const nextSlot = params.screwHoleSlot;
  const out: Partial<WorkplaneShape> = { screwHoleSlot: nextSlot || undefined };
  if (nextSlot !== wasSlot && params.width === undefined && params.depth === undefined && params.size === undefined) {
    const roundHead = Math.min(shapeWidth(target), shapeDepth(target));
    const nextWidth = nextSlot ? roundHead * 2 : roundHead;
    out.width = nextWidth;
    out.depth = roundHead;
    out.size = resizedShapeSize(nextWidth, roundHead);
  }
  return out;
}

/**
 * update_object's portClearance on a port opening: grows width, height, cornerFillet and adjusts elevation
 * when upright so the opening stays centred on the socket, matching ShapeInspector.tsx.
 */
export function mcpPortClearancePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "port" || typeof params.portClearance !== "number" || !Number.isFinite(params.portClearance)) return {};
  const oldClearance = normalizePortClearance(target.portClearance);
  const next = normalizePortClearance(params.portClearance);
  const change = next - oldClearance;
  const out: Partial<WorkplaneShape> = { portClearance: next > 0 ? next : undefined };
  if (Math.abs(change) <= 1e-9) return out;
  const width = shapeWidth(target);
  const depth = shapeDepth(target);
  const profile = patch.portProfile ?? target.portProfile;
  const corner = normalizePortCorner(target.cornerFillet, width, target.height, profile);
  const widthGiven = params.width !== undefined || params.size !== undefined;
  const heightGiven = params.height !== undefined || params.size !== undefined;
  const nextWidth = widthGiven ? (patch.width ?? width) : Math.max(0.01, width + 2 * change);
  const nextHeight = heightGiven ? (patch.height ?? target.height) : Math.max(0.01, target.height + 2 * change);
  if (!widthGiven) {
    out.width = nextWidth;
    out.size = resizedShapeSize(nextWidth, patch.depth ?? depth);
  }
  if (!heightGiven) out.height = nextHeight;
  if (params.cornerFillet === undefined) out.cornerFillet = normalizePortCorner(corner + change, nextWidth, nextHeight, profile);
  const upright = Math.abs(target.rotationX ?? 0) < 1e-6 && Math.abs(target.rotationZ ?? 0) < 1e-6;
  if (upright && params.elevation === undefined && !heightGiven) {
    out.elevation = (target.elevation ?? 0) - (nextHeight - target.height) / 2;
  }
  return out;
}

/**
 * update_object's screwBossFastener, screwBossSize, screwBossDiameter or screwBossGussets on a screw boss:
 * keeps the boss footprint and height in sync with its post diameter and gussets, matching ShapeInspector.tsx.
 */
export function mcpScrewBossPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "screwBoss") return {};
  const width = shapeWidth(target);
  const depth = shapeDepth(target);
  const plan = screwBossPlan({ ...target, width, depth });
  const outer = plan.radius * 2;
  const sizeGiven = params.width !== undefined || params.depth !== undefined || params.size !== undefined;
  const out: Partial<WorkplaneShape> = {};
  let nextOuter = outer;
  let nextGussets = plan.gussets;
  let nextFootprint = width;

  const fastenerChanged = patch.screwBossFastener !== undefined && normalizeScrewBossFastener(patch.screwBossFastener) !== plan.fastener;
  const sizeChanged = patch.screwBossSize !== undefined && patch.screwBossSize !== plan.size.id;
  const fastener = normalizeScrewBossFastener(patch.screwBossFastener ?? plan.fastener);
  if ((fastenerChanged || sizeChanged) && fastener !== "custom") {
    const id = sizeChanged ? String(patch.screwBossSize) : (fastener === "selfTapping" ? "K30" : "M3");
    const chosen = screwBossSize(fastener, id);
    const reach = plan.gussets > 0 ? Math.max(0.5, width / 2 - outer / 2) : 0;
    nextOuter = params.screwBossDiameter !== undefined && typeof patch.screwBossDiameter === "number" ? patch.screwBossDiameter : chosen.outer;
    nextFootprint = screwBossFootprint(nextOuter, plan.gussets, nextOuter / 2 + reach);
    out.screwBossFastener = fastener;
    out.screwBossSize = chosen.id;
    if (params.screwBossHole === undefined) out.screwBossHole = undefined;
    if (params.screwBossHoleDepth === undefined) out.screwBossHoleDepth = undefined;
    if (params.screwBossDiameter === undefined) out.screwBossDiameter = chosen.outer;
    if (!sizeGiven) {
      out.width = nextFootprint;
      out.depth = nextFootprint;
      out.size = nextFootprint;
    }
    if (params.height === undefined && params.size === undefined) {
      out.height = Math.max(target.height, Math.round((chosen.length + 2.5) * 10) / 10);
    }
  } else if (typeof patch.screwBossDiameter === "number" && Math.abs(patch.screwBossDiameter - outer) > 1e-9) {
    nextOuter = patch.screwBossDiameter;
    const reach = plan.gussets > 0 ? Math.max(0.5, width / 2 - outer / 2) : 0;
    nextFootprint = screwBossFootprint(nextOuter, plan.gussets, nextOuter / 2 + reach);
    if (!sizeGiven) {
      out.width = nextFootprint;
      out.depth = nextFootprint;
      out.size = nextFootprint;
    }
  }

  if (typeof patch.screwBossGussets === "number") {
    const count = Math.max(0, Math.min(MAX_SCREW_BOSS_GUSSETS, Math.round(patch.screwBossGussets)));
    if (count !== plan.gussets) {
      nextGussets = count;
      const footprint = count > 0 ? Math.max(nextFootprint, nextOuter + 6) : nextOuter;
      out.screwBossGussets = count;
      if (!sizeGiven) {
        out.width = footprint;
        out.depth = footprint;
        out.size = footprint;
      }
    }
  }
  void nextGussets;
  return out;
}

/**
 * update_object's springForm switch between coil, flat and spiral springs: applies the natural box and
 * default wire/turns of the chosen form, matching ShapeInspector.tsx, unless explicitly given.
 */
export function mcpSpringFormPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "spring") return {};
  if (params.springForm === undefined && params.springPattern === undefined) return {};
  const oldForm = target.springForm === "flat" && target.springPattern === "spiral" ? "spiral" : normalizeSpringForm(target.springForm);
  const nextPattern = params.springPattern !== undefined
    ? patch.springPattern
    : params.springForm === undefined ? target.springPattern : undefined;
  const rawNextForm = params.springForm === "spiral"
    ? "spiral"
    : ((patch.springForm ?? target.springForm) === "flat" && nextPattern === "spiral")
      ? "spiral"
      : normalizeSpringForm(patch.springForm ?? target.springForm);
  if (rawNextForm === oldForm) return {};
  const sizeGiven = params.width !== undefined || params.depth !== undefined || params.size !== undefined;
  const heightGiven = params.height !== undefined || params.size !== undefined;
  if (rawNextForm === "spiral") {
    const next = {
      springEnds: normalizeFlatSpringEnds(patch.springEnds ?? target.springEnds),
      springWire: typeof patch.springWire === "number" ? patch.springWire : DEFAULT_SPIRAL_SPRING_WIRE,
      springTurns: typeof patch.springTurns === "number" ? patch.springTurns : DEFAULT_SPIRAL_SPRING_TURNS,
      springInner: typeof patch.springInner === "number" ? patch.springInner : DEFAULT_SPIRAL_SPRING_INNER,
    };
    const box = spiralSpringDimensions(next);
    return {
      springForm: "flat",
      springPattern: "spiral",
      ...next,
      ...(!sizeGiven ? { width: box.width, depth: box.depth, size: resizedShapeSize(box.width, box.depth) } : {}),
      ...(!heightGiven ? { height: box.height } : {}),
    };
  }
  if (rawNextForm === "flat") {
    const { width, depth, height } = FLAT_SPRING_DIMENSIONS;
    return {
      springForm: "flat",
      ...(params.springPattern === undefined || params.springPattern === "round" ? { springPattern: undefined } : {}),
      ...(params.springWire === undefined ? { springWire: DEFAULT_FLAT_SPRING_WIRE } : {}),
      ...(params.springTurns === undefined ? { springTurns: DEFAULT_FLAT_SPRING_TURNS } : {}),
      ...(!sizeGiven ? { width, depth, size: resizedShapeSize(width, depth) } : {}),
      ...(!heightGiven ? { height } : {}),
    };
  }
  // Back to coil spring defaults (20 x 20 x 30, matching shapeCatalog spring asset).
  return {
    springForm: undefined,
    springPattern: undefined,
    ...(params.springWire === undefined ? { springWire: DEFAULT_SPRING_WIRE } : {}),
    ...(params.springTurns === undefined ? { springTurns: DEFAULT_SPRING_TURNS } : {}),
    ...(!sizeGiven ? { width: 20, depth: 20, size: 20 } : {}),
    ...(!heightGiven ? { height: 30 } : {}),
  };
}

/**
 * update_object's screwHoleShaft or screwHoleAngle on a finishing washer: keeps the seat's head diameter
 * by updating screwHoleHeadDepth when screwHoleHeadDepth is not explicitly given, matching ShapeInspector.tsx.
 */
export function mcpFinishingWasherPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "finishingWasher" || params.screwHoleHeadDepth !== undefined) return {};
  if (params.screwHoleShaft === undefined && params.screwHoleAngle === undefined) return {};
  const width = patch.width ?? shapeWidth(target);
  const height = patch.height ?? target.height;
  const oldMeasures = finishingWasherMeasures({ width: shapeWidth(target), height: target.height, screwHoleShaft: target.screwHoleShaft, screwHoleHeadDepth: target.screwHoleHeadDepth, screwHoleAngle: target.screwHoleAngle });
  const oldLimits = finishingWasherLimits({ width, height, screwHoleShaft: target.screwHoleShaft, screwHoleAngle: target.screwHoleAngle });
  const nextShaft = patch.screwHoleShaft !== undefined
    ? Math.min(oldLimits.shaft.max, Math.max(oldLimits.shaft.min, patch.screwHoleShaft))
    : oldMeasures.shaft * 2;
  const oldAngle = normalizeScrewHoleAngle(target.screwHoleAngle);
  const nextAngle = normalizeScrewHoleAngle(patch.screwHoleAngle ?? target.screwHoleAngle);
  if (Math.abs(nextShaft - oldMeasures.shaft * 2) <= 1e-9 && nextAngle === oldAngle) return {};
  const nextLimits = finishingWasherLimits({ width, height, screwHoleShaft: nextShaft, screwHoleAngle: nextAngle });
  const nextHead = Math.min(nextLimits.head.max, Math.max(nextLimits.head.min, oldMeasures.seat * 2));
  return {
    ...(patch.screwHoleShaft !== undefined ? { screwHoleShaft: nextShaft } : {}),
    ...(patch.screwHoleAngle !== undefined ? { screwHoleAngle: nextAngle } : {}),
    screwHoleHeadDepth: finishingWasherSeatDepthFor(nextHead, nextShaft, nextAngle),
  };
}

/**
 * update_object's gearType, gearProfile, teeth or wormDiameterFactor on a gear, or teeth on a Hirth joint:
 * keeps pitch diameter / box size (and Hirth flank angle) in sync as ShapeInspector.tsx does, unless explicitly sized.
 */
export function mcpGearHirthPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind === "gear") {
    const sizeGiven = params.width !== undefined || params.depth !== undefined || params.size !== undefined;
    const oldWidth = shapeWidth(target);
    const oldDepth = shapeDepth(target);
    const oldTeeth = target.teeth ?? DEFAULT_GEAR_TEETH;
    const oldProfile = gearToothProfile(target);
    const nextShape = { ...target, ...patch };
    const oldType = normalizeGearType(target.gearType);
    const nextType = normalizeGearType(nextShape.gearType);
    const nextProfile = gearToothProfile(nextShape);
    const nextTeeth = normalizeGearTeeth(patch.teeth ?? oldTeeth);
    const cleanup: Partial<WorkplaneShape> = {};
    const clearIfPresent = (key: keyof WorkplaneShape) => {
      if (key in patch || target[key] !== undefined) Object.assign(cleanup, { [key]: undefined });
    };
    if (!gearTypeIsWorm(nextType)) {
      clearIfPresent("wormStarts");
      clearIfPresent("wormDiameterFactor");
      clearIfPresent("wormHand");
      clearIfPresent("wormThroated");
    } else if (nextType !== "wormWheel") {
      clearIfPresent("wormThroated");
    }
    if (nextType !== "ratchet") {
      clearIfPresent("ratchetToothDepth");
      clearIfPresent("ratchetDirection");
    }
    if (nextType !== "bevel" || params.bevelHelixAngle === 0) clearIfPresent("bevelHelixAngle");
    if (!gearTypeIsRingOrRack(nextType) || params.ringRackHelixAngle === 0) {
      clearIfPresent("ringRackHelixAngle");
      clearIfPresent("ringRackHerringbone");
    } else if (params.ringRackHerringbone === false) {
      clearIfPresent("ringRackHerringbone");
    }
    if (nextProfile !== "involute") clearIfPresent("gearPressureAngle");
    if (!gearUsesModule(nextProfile)) clearIfPresent("gearBacklash");

    const clampHoleIfOversized = (w: number, d: number): Partial<WorkplaneShape> => {
      if (params.centerHoleSize !== undefined || target.centerHoleSize === undefined) return {};
      const clamped = normalizeGearCenterHoleSize(target.centerHoleSize, w, d, patch.toothSize ?? target.toothSize, { ...nextShape, ...cleanup, teeth: nextTeeth });
      return Math.abs(clamped - target.centerHoleSize) > 1e-9 ? { centerHoleSize: clamped } : {};
    };
    if (sizeGiven) {
      const nextW = patch.width ?? oldWidth;
      const nextD = patch.depth ?? oldDepth;
      return { ...cleanup, ...clampHoleIfOversized(nextW, nextD) };
    }
    const changed = params.gearType !== undefined || params.gearProfile !== undefined || params.teeth !== undefined
      || params.wormDiameterFactor !== undefined || params.wormStarts !== undefined || params.wormThroated !== undefined || params.gearRim !== undefined;
    if (!changed || nextType === "ratchet" || nextProfile === "simple") {
      return { ...cleanup, ...clampHoleIfOversized(oldWidth, oldDepth) };
    }
    const oldFactor = normalizeWormDiameterFactor(target.wormDiameterFactor, normalizeWormStarts(target.wormStarts));
    const nextFactor = normalizeWormDiameterFactor(nextShape.wormDiameterFactor, normalizeWormStarts(nextShape.wormStarts));
    const rimChanged = nextType === "internal" && normalizeGearRim(nextShape.gearRim) !== normalizeGearRim(target.gearRim);
    const throatedChanged = nextType === "wormWheel" && normalizeWormThroated(nextShape.wormThroated) !== normalizeWormThroated(target.wormThroated);
    const factorChanged = nextType === "worm" && nextFactor !== oldFactor;
    // The same values sent again leave a gear resized by hand as it is.
    if (nextType === oldType && nextProfile === oldProfile && nextTeeth === normalizeGearTeeth(oldTeeth)
      && !factorChanged && !rimChanged && !throatedChanged) {
      return { ...cleanup, ...clampHoleIfOversized(oldWidth, oldDepth) };
    }
    const mod = oldProfile !== "simple"
      ? gearModuleOf({ ...target, width: oldWidth, depth: oldDepth })
      : Math.max(0.1, Math.round(involuteGearModule(oldWidth, oldDepth, oldTeeth, nextProfile) * 10) / 10);
    const rackDepth = nextType === "rack" && oldType !== "rack" ? rackToothHeight(mod, nextProfile) + DEFAULT_GEAR_RIM : oldDepth;
    const next = gearSizeForModule(mod, { ...nextShape, width: oldWidth, depth: rackDepth }, nextTeeth);
    const wormStartsBump = nextType === "worm" && params.wormStarts !== undefined && nextFactor !== oldFactor && params.wormDiameterFactor === undefined;
    return {
      ...cleanup,
      width: next.width,
      depth: next.depth,
      size: Math.max(next.width, next.depth),
      ...(wormStartsBump ? { wormDiameterFactor: nextFactor } : {}),
      ...(params.centerHoleSize === undefined && target.centerHoleSize !== undefined
        ? { centerHoleSize: normalizeGearCenterHoleSize(target.centerHoleSize, next.width, next.depth, patch.toothSize ?? target.toothSize, { ...nextShape, ...cleanup, teeth: nextTeeth }) }
        : {}),
    };
  }
  if (target.kind === "hirth" && params.toothSize === undefined && typeof patch.teeth === "number") {
    const oldTeeth = normalizeHirthTeeth(target.teeth);
    const nextTeeth = normalizeHirthTeeth(patch.teeth);
    if (nextTeeth === oldTeeth) return {};
    const oldW = shapeWidth(target);
    const oldD = shapeDepth(target);
    const nextW = patch.width ?? oldW;
    const nextD = patch.depth ?? oldD;
    const nextH = patch.height ?? target.height;
    const oldTooth = normalizeHirthToothHeight(target.toothSize, oldW, oldD, target.height, oldTeeth);
    const scale = (Math.min(nextW, nextD) / Math.max(0.01, Math.min(oldW, oldD))) * (oldTeeth / nextTeeth);
    return { toothSize: normalizeHirthToothHeight(oldTooth * scale, nextW, nextD, nextH, nextTeeth) };
  }
  return {};
}

/**
 * Keyhole shank slot and lip against the keyhole's resulting box (Discussion #2788), as the properties panel
 * (ShapeInspector) and create_shape (makeShapeFromAsset) clamp them: without this, update_object could store a
 * shank wider than the head hole or a lip thicker than the pocket and read it back via read_scene.
 */
/**
 * Normalizes hinge style/pinless transitions and zero screw-hole resets on MCP update_object
 * (matching ShapeInspector: keeps stored cone/snap fields across style switches and leaves
 * unsent pin/leaf values intact so geometry clamps at build time), and clamps pin diameter /
 * leaf thickness only when sent in the same update using hingePlan's own clearance and leaf style.
 */
export function mcpHingeUpdatePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "hinge") return {};
  const out: Partial<WorkplaneShape> = {};
  const requestedStyle = params.hingeStyle === "cone" || params.hingeStyle === "pinless" || params.hingeStyle === "pin" || params.hingeStyle === "liftOff" || params.hingeStyle === "snap"
    ? params.hingeStyle
    : undefined;
  if (requestedStyle !== undefined) {
    out.hingeStyle = requestedStyle === "pin" ? undefined : requestedStyle;
    if (target.hingePinless === true || patch.hingePinless === true) out.hingePinless = undefined;
  } else if (typeof params.hingePinless === "boolean") {
    if (params.hingePinless) {
      out.hingeStyle = "pinless";
      out.hingePinless = undefined;
    } else {
      if (target.hingePinless === true) out.hingePinless = undefined;
      if (target.hingeStyle === "pinless") {
        out.hingeStyle = undefined;
        out.hingePinless = undefined;
      }
    }
  }
  if (params.hingeScrewHoles === 0 && ("hingeScrewHoles" in patch || target.hingeScrewHoles !== undefined)) {
    out.hingeScrewHoles = undefined;
  }
  if (params.hingePinDiameter !== undefined || params.hingeLeafThickness !== undefined) {
    const plan = hingePlan({ ...target, ...patch, ...out });
    if (params.hingePinDiameter !== undefined && patch.hingePinDiameter !== undefined) {
      const pin = plan.pinRadius * 2;
      if (Math.abs(pin - patch.hingePinDiameter) > 1e-9) out.hingePinDiameter = pin;
    }
    if (params.hingeLeafThickness !== undefined && patch.hingeLeafThickness !== undefined) {
      if (Math.abs(plan.leaf - patch.hingeLeafThickness) > 1e-9) out.hingeLeafThickness = plan.leaf;
    }
  }
  return out;
}

const SNAP_PEG_SIZE_KEYS = ["skadisClearance", "skadisArm", "skadisArmThickness", "skadisTip", "skadisBoard"] as const;

function mcpSkadisKeepingBottom(target: WorkplaneShape, patch: Partial<WorkplaneShape>, sized: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (!Object.keys(sized).length || !shapeIsTurned(target)) return sized;
  if ("x" in patch || "z" in patch || "elevation" in patch || "rotation" in patch || "rotationX" in patch || "rotationZ" in patch) return sized;
  const origin: WorkplaneShape = { ...target, x: target.x ?? 0, z: target.z ?? 0 };
  const withBase = heightPatchKeepingBase(origin, { ...patch, ...sized });
  const before = worldBoxOfShapes([origin]).min.y;
  const after = worldBoxOfShapes([{ ...origin, ...withBase } as WorkplaneShape]).min.y;
  if (!Number.isFinite(before) || !Number.isFinite(after)) return sized;
  const delta = before - after;
  if (Math.abs(delta) <= 1e-6) return sized;
  return {
    ...sized,
    ...(withBase.x !== undefined ? { x: withBase.x } : {}),
    ...(withBase.z !== undefined ? { z: withBase.z } : {}),
    elevation: cleanNearZero(((withBase.elevation ?? origin.elevation) ?? 0) + delta, 0.0005),
  };
}

/**
 * A Nordic Hook, Box or Cup with its snap lock is built no smaller than the tongue needs (Discussion #2921): the sizes that have to
 * grow go into the patch, so that a turned hook keeps its lowest point where it was, as with a height typed in.
 */
export function mcpSkadisSnapLockPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const next = { ...target, ...patch };
  // The snap peg's size follows from its settings, so the new box goes into the patch too, as in the inspector.
  if (next.kind === "skadis" && normalizeSkadisPart(next.skadisPart) === "snapPeg" && !next.importedMesh && !next.cadBrep && !next.groupedShapes?.length
    && SNAP_PEG_SIZE_KEYS.some((key) => key in patch)) {
    const box = snapPegSize(next);
    return mcpSkadisKeepingBottom(target, patch, { ...box, size: resizedShapeSize(box.width, box.depth) });
  }
  if (next.kind !== "skadis" || !skadisHasSnapLock(next) || next.importedMesh || next.cadBrep || next.groupedShapes?.length) return {};
  const width = shapeWidth(next);
  const depth = shapeDepth(next);
  const least = skadisSnapLockBox({ ...next, width, depth });
  const sized: Partial<WorkplaneShape> = {
    ...(least.height > next.height + 1e-9 ? { height: least.height } : {}),
    ...(least.width > width + 1e-9 || least.depth > depth + 1e-9 ? { width: least.width, depth: least.depth, size: resizedShapeSize(least.width, least.depth) } : {}),
  };
  return mcpSkadisKeepingBottom(target, patch, sized);
}

const SKADIS_BOARD_SWITCH_KEYS = ["skadisSlotChamfer", "skadisSplitBed", "skadisScrewSpacing", "skadisScrewSize", "skadisPieceScrews", "skadisBoardHooks", "skadisOpenEdges", "skadisBoardPattern", "skadisPatternRib"] as const;
const SKADIS_BIN_SWITCH_KEYS = ["skadisLabel", "skadisDividersX", "skadisDividersZ", "skadisDividerThickness", "skadisDividerHeight", "skadisDividerInsert", "skadisCompartmentWidths"] as const;
const SKADIS_HOLDER_SWITCH_KEYS = ["skadisWall", "skadisFloor", "skadisNotchLeft", "skadisNotchFront", "skadisNotchRight", "skadisHookEveryRow"] as const;

/**
 * Keeps Wall-System (Skadis) fields aligned with ShapeInspector on MCP update_object: on part switches, clears only
 * the fields ShapeInspector.skadisPartChoice clears (leaving kept fields intact on same-part updates), syncs board
 * screw holes/spacer depth, and clears stale screw/divider/zero defaults.
 */
export function mcpSkadisUpdatePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>, params: Record<string, unknown>): Partial<WorkplaneShape> {
  if (target.kind !== "skadis") return {};
  const prevPart = normalizeSkadisPart(target.skadisPart);
  const requestedPart = "skadisPart" in patch
    ? patch.skadisPart
    : typeof params.skadisPart === "string"
      ? params.skadisPart
      : target.skadisPart;
  const part = normalizeSkadisPart(requestedPart);
  const out: Partial<WorkplaneShape> = {};
  const clearIfPresent = (key: keyof WorkplaneShape) => {
    if (key in patch || target[key] !== undefined) Object.assign(out, { [key]: undefined });
  };
  if (part !== prevPart) {
    // Hand-placed hooks belong to the part's size and rows, which a new part starts afresh, as the inspector does;
    // marks asked for in the same call are kept.
    if (params.skadisHookMarks === undefined) clearIfPresent("skadisHookMarks");
    if (params.skadisHookCount === undefined) clearIfPresent("skadisHookCount");
    if (part !== "board") SKADIS_BOARD_SWITCH_KEYS.forEach(clearIfPresent);
    if (part !== "rail") clearIfPresent("skadisRailSlot");
    if (part !== "tClipSeat") {
      clearIfPresent("tubeBoreHole");
      clearIfPresent("tClipSeatWall");
    }
    if (part !== "hook") {
      if (part !== "bin") SKADIS_BIN_SWITCH_KEYS.forEach(clearIfPresent);
      if (part !== "bin" && part !== "cup") SKADIS_HOLDER_SWITCH_KEYS.forEach(clearIfPresent);
      if (part !== "bin" && part !== "board") clearIfPresent("skadisCornerRadius");
      if (part !== "board" && part !== "joiner" && part !== "edgeJoiner" && part !== "snapPeg") clearIfPresent("skadisBoard");
    }
  }
  if (params.skadisHookCount !== undefined) {
    // A number of hooks asked for places them, also where they were placed by hand; marks in the same call hold.
    const count = skadisTakesSnapLock(part) ? normalizeSkadisHookCount(params.skadisHookCount) : 0;
    if (count === 0) clearIfPresent("skadisHookCount");
    else out.skadisHookCount = count;
    if (params.skadisHookMarks === undefined) clearIfPresent("skadisHookMarks");
  }
  // The snap lock is the hook's, the bin's and the cup's (Discussion #2921); off is not stored, as in the inspector.
  if (!skadisTakesSnapLock(part) || patch.skadisSnapLock === false) clearIfPresent("skadisSnapLock");
  if (part === "board") {
    const wasScrews = target.skadisScrewHoles !== false;
    const nextScrews = typeof params.skadisScrewHoles === "boolean" ? params.skadisScrewHoles : wasScrews;
    if (typeof params.skadisScrewHoles === "boolean") {
      out.skadisScrewHoles = nextScrews ? undefined : false;
    }
    // Hooks on the back take the screw holes' place (Discussion #3342), and screw holes asked for alone the hooks', as in
    // the inspector. The screw holes' own settings stay, so they come back as they were when the hooks go.
    const wasHooks = target.skadisBoardHooks === true;
    const nextHooks = typeof params.skadisBoardHooks === "boolean" ? params.skadisBoardHooks : wasHooks && params.skadisScrewHoles !== true;
    if (!nextHooks) clearIfPresent("skadisBoardHooks");
    const hookDepthInputsChanged = nextHooks && wasHooks
      && !target.importedMesh && !target.cadBrep && !target.groupedShapes?.length
      && ("skadisBoard" in patch || "skadisClearance" in patch || "width" in patch || "height" in patch || "skadisOpenEdges" in patch || params.skadisOpenEdges !== undefined || "skadisCornerRadius" in patch);
    if ((nextHooks !== wasHooks || (!nextHooks && nextScrews !== wasScrews) || hookDepthInputsChanged) && params.depth === undefined && params.size === undefined) {
      const next = { ...target, ...patch };
      const nextWidth = patch.width ?? shapeWidth(target);
      const nextDepth = nextHooks
        ? skadisBoardHookedDepth({ ...next, width: nextWidth, skadisPart: part, skadisBoardHooks: true })
        : normalizeSkadisBoard(next.skadisBoard) + (nextScrews ? DEFAULT_SKADIS_SPACER : 0);
      if (nextHooks !== wasHooks || (!nextHooks && nextScrews !== wasScrews) || Math.abs(nextDepth - shapeDepth(target)) > 1e-6) {
        Object.assign(out, mcpSkadisKeepingBottom(target, patch, { depth: nextDepth, size: resizedShapeSize(nextWidth, nextDepth) }));
      }
    }
    if (!nextScrews) {
      if (params.skadisScrewHoles === false || "skadisScrewSpacing" in patch) clearIfPresent("skadisScrewSpacing");
      if (params.skadisScrewHoles === false || "skadisScrewSize" in patch) clearIfPresent("skadisScrewSize");
    } else {
      if ("skadisScrewSpacing" in patch && normalizeSkadisScrewSpacing(patch.skadisScrewSpacing) === 0) out.skadisScrewSpacing = undefined;
      if ("skadisScrewSize" in patch && normalizeSkadisScrewSize(patch.skadisScrewSize) === DEFAULT_SKADIS_SCREW_SIZE) out.skadisScrewSize = undefined;
    }
    if ("skadisSlotChamfer" in patch && normalizeSkadisSlotChamfer(patch.skadisSlotChamfer, patch.skadisBoard ?? target.skadisBoard) === 0) out.skadisSlotChamfer = undefined;
    if ("skadisSplitBed" in patch && normalizeSkadisSplitBed(patch.skadisSplitBed) === 0) out.skadisSplitBed = undefined;
    // Screw holes in every piece need screw holes and a split; off is not stored, as in the inspector.
    const nextBed = normalizeSkadisSplitBed("skadisSplitBed" in patch ? patch.skadisSplitBed : target.skadisSplitBed);
    if (!nextScrews || nextBed === 0 || patch.skadisPieceScrews === false) clearIfPresent("skadisPieceScrews");
    if ("skadisPatternRib" in patch && normalizeSkadisPatternRib(patch.skadisPatternRib) === DEFAULT_SKADIS_PATTERN_RIB) out.skadisPatternRib = undefined;
  }
  // The dividers across follow the compartments' widths (Discussion #3303); another number of them asked for alone
  // spaces them evenly again.
  if (params.skadisCompartmentWidths !== undefined) Object.assign(out, skadisCompartmentWidthsPatch(skadisCompartmentWidthsSetting(params.skadisCompartmentWidths, part)));
  else if (params.skadisDividersX !== undefined) clearIfPresent("skadisCompartmentWidths");
  if (part === "bin" && (out.skadisDividersX !== undefined || params.skadisDividersX !== undefined || params.skadisDividersZ !== undefined)) {
    const dx = normalizeSkadisDividers(out.skadisDividersX ?? patch.skadisDividersX ?? target.skadisDividersX);
    const dz = normalizeSkadisDividers(patch.skadisDividersZ ?? target.skadisDividersZ);
    if (dx === 0 && ("skadisDividersX" in patch || target.skadisDividersX !== undefined)) out.skadisDividersX = undefined;
    if (dz === 0 && ("skadisDividersZ" in patch || target.skadisDividersZ !== undefined)) out.skadisDividersZ = undefined;
    if (dx + dz === 0) {
      clearIfPresent("skadisDividerThickness");
      clearIfPresent("skadisDividerHeight");
      clearIfPresent("skadisDividerInsert");
    }
  }
  return out;
}

export function mcpKeyholeSettingsPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (target.kind !== "keyhole") return {};
  const next = { ...target, ...patch };
  const head = Math.min(shapeWidth(next), shapeDepth(next));
  const shank = normalizeKeyholeShank(next.keyholeShank, head);
  const lip = normalizeKeyholeLip(next.keyholeLip, next.height);
  const fitted: Partial<WorkplaneShape> = {};
  if (patch.keyholeShank !== undefined ? shank !== patch.keyholeShank : target.keyholeShank !== undefined && shank !== target.keyholeShank) {
    fitted.keyholeShank = shank;
  }
  if (patch.keyholeLip !== undefined ? lip !== patch.keyholeLip : target.keyholeLip !== undefined && lip !== target.keyholeLip) {
    fitted.keyholeLip = lip;
  }
  return fitted;
}

/**
 * A corrugated sheet's settings through update_object: with another type the pitch starts anew as in the properties,
 * unless the request names one, and a measure below the smallest is held to it.
 */
export function mcpCorrugatedPatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const change = patch.corrugatedType === undefined ? {}
    : corrugatedTypePatch({ ...target, width: patch.width ?? target.width ?? target.size, height: patch.height ?? target.height }, normalizeCorrugatedType(patch.corrugatedType));
  return { ...change, ...heldCorrugatedMeasures(patch) };
}

/**
 * A gemstone's settings through update_object: switching cut updates the depth to the new cut's aspect
 * unless depth is given too, and numeric parameters are normalized to valid bounds.
 */
export function mcpGemstonePatch(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const result: Partial<WorkplaneShape> = {};
  if (patch.gemCut !== undefined) {
    const nextCut = normalizeGemCut(patch.gemCut);
    result.gemCut = nextCut;
    if (patch.depth === undefined) {
      const currentWidth = patch.width ?? target.width ?? target.size;
      // A new width in the same call takes the length along, or the new cut would come out squashed.
      const currentDepth = (target.depth ?? target.size) * (currentWidth / (target.width ?? target.size));
      const sized = gemstoneSizeForCut(target.gemCut, nextCut, currentWidth, currentDepth);
      result.depth = sized.depth;
    }
  }
  if (patch.gemTable !== undefined) result.gemTable = normalizeGemTable(patch.gemTable);
  if (patch.gemCrown !== undefined) result.gemCrown = normalizeGemCrown(patch.gemCrown);
  if (patch.gemGirdle !== undefined) result.gemGirdle = normalizeGemGirdle(patch.gemGirdle);
  if (patch.gemFlatBack !== undefined) result.gemFlatBack = normalizeGemFlatBack(patch.gemFlatBack);
  return result;
}

/**
 * Another type of profile bar through update_object: the measures follow as in the properties, a slotted profile is
 * square (one side asked for is both) or two squares high, an omega starts as the DIN rail, an insert as the one for the
 * slots of the bar it was, and what the request itself names wins. A slotted bar takes or loses its second cell in height,
 * and another clearance changes a solid insert's size (Discussion #3039).
 */
export function mcpProfileBarTypeChange(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (target.cadBrep || target.groupedShapes?.length || (target.importedMesh && !target.parametricSource)) return {};
  // The filler of a slotted bar: its clearance is its play, and as another profile it is a bar like any other.
  if (target.profileBarFill && !target.hole && (patch.profileBarType ?? "insert") === "insert") return patch.profileBarClearance === undefined ? {} : profileBarFillPlayPatch(target, patch.profileBarClearance);
  if (target.profileBarFill && (patch.profileBarType ?? "insert") !== "insert") return { ...mcpProfileBarTypeChange({ ...target, profileBarFill: undefined }, patch), profileBarFill: undefined };
  const type = patch.profileBarType === undefined ? normalizeProfileBarType(target.profileBarType) : normalizeProfileBarType(patch.profileBarType);
  const change: Partial<WorkplaneShape> = { ...profileBarChange(target, patch) };
  // One cell is the field left out, as everywhere else: a false would pass for a setting of its own;
  // fields a type does not have (double/bore off slotted, slot off slotted/omega/c) are cleared too.
  if (type === "slotted") {
    if (patch.profileBarDouble !== undefined) change.profileBarDouble = patch.profileBarDouble || undefined;
  } else {
    if ("profileBarDouble" in change || patch.profileBarDouble !== undefined || target.profileBarDouble !== undefined) change.profileBarDouble = undefined;
    if ("profileBarBore" in change || patch.profileBarBore !== undefined || target.profileBarBore !== undefined) change.profileBarBore = undefined;
  }
  if (!PROFILE_BAR_SLOT_TYPES.has(type) && ("profileBarSlot" in change || patch.profileBarSlot !== undefined || target.profileBarSlot !== undefined)) {
    change.profileBarSlot = undefined;
  }
  return change;
}

function profileBarChange(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const current = { ...target, width: target.width ?? target.size };
  const before = normalizeProfileBarType(target.profileBarType);
  const type = patch.profileBarType === undefined ? before : normalizeProfileBarType(patch.profileBarType);
  const clearance = patch.profileBarClearance ?? target.profileBarClearance;
  if (type === before) {
    if (type === "slotted" && patch.profileBarDouble !== undefined && patch.profileBarDouble !== Boolean(target.profileBarDouble)) {
      const width = patch.width ?? (patch.height === undefined ? current.width : patch.height / (patch.profileBarDouble ? 2 : 1));
      return { width, height: width * (patch.profileBarDouble ? 2 : 1), ...patch };
    }
    if (type === "insert" && patch.profileBarClearance !== undefined) {
      const nextHole = patch.hole ?? target.hole;
      if (nextHole || patch.profileBarWeb !== undefined) {
        const profileBarClearance = normalizeProfileBarClearance(patch.profileBarClearance);
        const delta = nextHole ? 0 : profileBarClearance - normalizeProfileBarClearance(target.profileBarClearance);
        const layout = profileBarLayout({ ...current, ...patch, hole: nextHole });
        return {
          ...(Math.abs(delta) > 1e-9 ? {
            width: Math.max(MIN_PROFILE_BAR_WALL, Math.round((layout.width - 2 * delta) * 1e6) / 1e6),
            height: Math.max(layout.flange + MIN_PROFILE_BAR_WALL, Math.round((layout.height + delta) * 1e6) / 1e6),
          } : {}),
          ...patch,
          profileBarClearance,
        };
      }
      const change = profileBarClearancePatch({ ...current, ...patch, hole: nextHole, profileBarClearance: target.profileBarClearance }, patch.profileBarClearance);
      return { ...change, ...patch, profileBarClearance: change.profileBarClearance };
    }
    return {};
  }
  const change = profileBarTypePatch({ ...current, profileBarClearance: clearance }, type);
  const double = type === "slotted" && patch.profileBarDouble === true;
  const sided = patch.width !== undefined || patch.height !== undefined;
  if (type !== "omega" && type !== "insert" && !(type === "slotted" && (sided || double))) return { ...change, ...patch };
  const start = profileBarStartSize({ profileBarType: type, profileBarDouble: double, profileBarClearance: clearance, width: patch.width ?? (sided && type === "slotted" ? undefined : change.width), height: patch.height });
  const size = { width: patch.width ?? start.width, height: patch.height ?? start.height };
  return { ...profileBarStartFields(type, size.width, size.height, { double, clearance }), ...size, ...patch };
}

/**
 * A change between straight and curved arrow through update_object: the box follows as in the properties (a curved
 * arrow starts as a circle), and what the request itself names wins.
 */
export function mcpArrowStyleChange(target: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (patch.arrowStyle === undefined) return {};
  const given = patch.width ?? patch.depth;
  const change = arrowStylePatch(given === undefined ? target : { ...target, width: given }, patch.arrowStyle);
  if (change.arrowStyle === undefined) return {};
  // One size given for a curved arrow is its diameter.
  if (patch.arrowStyle === "curved" && given !== undefined) return { ...change, width: given, depth: given, ...patch };
  return { ...change, ...patch };
}

/** Why a call does not take a ruler or a reference image, naming the one it was given; null where all are solids or holes. */
export function mcpNonSolidRefusal(shapes: readonly Pick<WorkplaneShape, "kind" | "imagePlate">[], reason: string): string | null {
  const guide = shapes.find((shape) => isNonSolidShape(shape));
  return guide ? `${guide.imagePlate ? "A reference image" : "A ruler"} isn't a solid and ${reason}` : null;
}

/** Whether a body is a hole, as asked for: not a ruler or a reference image, which cuts nothing and lost its scale or picture. */
export function mcpHoleSetting(shape: Pick<WorkplaneShape, "kind" | "imagePlate">, hole: boolean) {
  const refusal = hole ? mcpNonSolidRefusal([shape], "can't be a hole") : null;
  if (refusal) throw new Error(refusal);
  return hole;
}
