import { normalizeHexColor } from "@/lib/coloredImport";
import { houseRoofStartSize } from "@/lib/houseRoof";
import { eggGapStart, normalizeEggBead } from "@/lib/eggPlan";
import { printerPlayShapeStart } from "@/lib/printerPlay";
import { normalizeProfileBarType, profileBarStartFields } from "@/lib/profileBar";
import { corrugatedStartFields, normalizeCorrugatedType } from "@/lib/corrugatedSheet";
import { makeShapeFromAsset, toolbarShapeAssets, vesaPlate100Asset } from "@/lib/shapeCatalog";
import { normalizeSkadisHookStyle, normalizeSkadisPart } from "@/lib/skadisGeometry";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { DEFAULT_THREAD_QUALITY, threadQualityForDiameter, threadSettings } from "@/lib/threadGeometry";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { ShapeCustomization, ShapeCustomizationMap, WorkplaneShape } from "@/types/layerling";

/**
 * The settings of a shape that "Shape defaults" can hold, under the names the
 * shape itself uses. The text itself and the largest allowed size are left
 * out: the first belongs to one text, the second is a limit set in the
 * settings, not a property of a body.
 */
const SHAPE_DEFAULT_FIELDS = [
  "cornerFillet", "topBottomFillet", "bottomFillet", "roundedBoxQuality", "steps", "sides", "bevel", "segments", "topRadius", "baseRadius", "curvedConeTop", "curvedConeBend", "trapezohedronTopFlat", "trapezohedronBottomFlat", "shapedTop", "shapedBottom", "shapedBottomMode", "shapedTopRim", "shapedBottomRim", "shapedWall", "shapedSide", "shapedWidest", "shapedFullness", "keyholeShank", "keyholeLip", "arrowStyle", "arrowShaft", "arrowHead", "arrowHeadWidth", "arrowAngle", "arrowDouble", "arrowReverse", "headCrown", "headJaw", "headNeck", "headTop", "headNeckStraight", "screwBossFastener", "screwBossSize", "screwBossHole", "screwBossHoleDepth", "screwBossDiameter", "screwBossGussets", "screwBossGussetHeight", "screwBossGussetThickness", "snapFitPart", "latchPart", "latchWidth", "latchGrip", "latchSpacing", "snapFitThickness", "snapFitUndercut", "snapFitClearance", "snapFitLeadAngle", "snapFitRetainAngle", "snapFitFoot", "ribStyle", "ribTop", "ribFoot", "ribThickness", "ribFootThickness", "ribFootShape",
  "topWidth", "topDepth", "teeth", "toothSize", "toothWidth", "centerHoleSize", "boreForm", "boreFlat", "boreTeeth", "boreKeyWidth", "boreClearance", "boreRotation", "hirthSteepFlank", "hirthReverse", "patties", "pulleyGroove", "pulleyDiameter", "pulleyGrooveAngle", "pulleyGrooveDepth", "pulleyGrooveWidth", "pulleyRopeDiameter", "pulleyThrustRing", "pulleyThrustRingHeight", "pulleyThrustRingDiameter", "pulleyBearing", "pulleyBearingCount", "pulleyBeltWidth", "pulleyFlange", "pulleyFlangeRise", "pulleyHubHeight", "pulleyHubDiameter", "gearType", "helixAngle", "helixQuality", "gearProfile", "gearPressureAngle", "gearBacklash", "gearRim",
  "threadRole", "threadHead", "threadHand", "threadProfile", "threadDiameter", "threadPitch", "threadClearance",
  "threadBoltClearance", "threadAxialClearance", "threadStarts", "threadStartAngle", "threadDepth", "threadFlankAngle", "threadQuality", "threadHeadHeight", "threadChamfer", "threadChamferBottom", "threadHeadChamfer", "threadDrive", "springTurns",
  "springWire", "springHand", "springQuality", "springForm", "springPattern", "springEnds", "springInner", "starPoints", "starInnerSize", "starOuterFillet", "starInnerFillet",
  "starQuality", "heartTipFillet", "heartQuality", "crescentThickness", "crescentTipFillet", "crescentQuality", "sectorAngle", "sectorInnerDiameter", "sectorEndRadius",
  "honeycombCellSize", "honeycombWallThickness", "honeycombFrameWidth", "windowFrameColumns", "windowFrameRows", "windowFrameBorder", "windowFrameDivider", "vesaHole", "vesaCorner", "profileBarType", "profileBarWeb", "profileBarFlange", "profileBarRadius", "profileBarSlot", "profileBarBore", "profileBarDouble", "profileBarClearance", "corrugatedType", "corrugatedThickness", "corrugatedPitch", "pipeClampDiameter", "pipeClampPlay", "pipeClampWall", "pipeClampGap", "pipeClampEarLength", "pipeClampScrewSize", "pipeClampSinkHead", "pipeClampNutPocket", "pipeClampParts", "pipeClampSingleEar", "pipeClampSpacer", "pipeClampSpacerThickness", "pipeClampSlots", "pipeClampSlotWidth", "pipeClampSlotPitch", "pipeClampSlotDepth", "pipeClampDiameter2", "pipeClampScrewRows", "tubeBoreHole", "bellEnd", "bellDepth", "bellClearance", "channelDovetail", "channelDovetailGap", "channelBranch", "channelBranchLength", "tClipSeatWall", "hingeKnuckles", "hingeKnuckleWidth", "hingeStyle", "hingeConeSize", "hingeSnapGrip", "hingeTeardrop", "hingePinTight", "hingePinDiameter",
"hingeLeafThickness", "hingeClearance", "hingePinless", "hingeScrewHoles", "hingeScrewDiameter", "hingeScrewSpacing", "hingeScrewAcross", "hingeScrewCountersink", "hingeCornerRadius", "hingeLeafStyle", "hingeScrewHead", "hingeNutWidth", "gridfinityType", "gridfinityLip", "gridfinityMagnets", "gridfinityMagnetDiameter", "gridfinityMagnetHeight", "gridfinityMagnetGap", "gridfinityMagnetShape", "gridfinityHalfGrid", "gridfinityHalfAtEdge", "gridfinityHalfAtEdgeX", "gridfinityHalfAtEdgeZ", "gridfinityLargePlate", "gridfinitySwallowtail", "gridfinitySwallowtailClearance", "gridfinitySwallowtailCorners", "gridfinityTrayRim", "gridfinityClipNotches", "gridfinityClipCount", "gridfinityHalfCells", "gridfinityPuzzle", "gridfinityPuzzleFit", "gridfinityLabelBack", "gridfinityLabelFront", "gridfinityLabelLeft", "gridfinityLabelRight", "gridfinityLabelBackWidth", "gridfinityLabelBackLength", "gridfinityLabelBackOffset", "gridfinityLabelFrontWidth", "gridfinityLabelFrontLength", "gridfinityLabelFrontOffset", "gridfinityLabelLeftWidth", "gridfinityLabelLeftLength", "gridfinityLabelLeftOffset", "gridfinityLabelRightWidth", "gridfinityLabelRightLength", "gridfinityLabelRightOffset", "gridfinityLabelCorner", "gridfinityLabelCornerSize", "gridfinityLabelSwap", "gridfinityLabelCatch", "gridfinityLabelCatchShelf", "gridfinityLabelCatchWall", "gridfinityLabelOutsideBack", "gridfinityLabelOutsideFront", "gridfinityLabelOutsideLeft", "gridfinityLabelOutsideRight", "gridfinityLabelWedgeAngle", "gridfinityLabelWedgePullBack", "gridfinityLabelWedgePullFront", "gridfinityLabelWedgePullLeft", "gridfinityLabelWedgePullRight", "gridfinityLabelOutsideLengthBack", "gridfinityLabelOutsideLengthFront", "gridfinityLabelOutsideLengthLeft", "gridfinityLabelOutsideLengthRight", "gridfinityLabelOutsideWidthBack", "gridfinityLabelOutsideWidthFront", "gridfinityLabelOutsideWidthLeft", "gridfinityLabelOutsideWidthRight", "gridfinityLabelFont", "gridfinityLabelColor", "gridfinityLabelTextSize", "gridfinityOverhangBack", "gridfinityOverhangFront", "gridfinityOverhangLeft", "gridfinityOverhangRight", "gridfinityOverhangChamfer", "gridfinityOverhangSolid", "gridfinityOverhangLipOnGrid", "gridfinityScoopBack", "gridfinityScoopFront", "gridfinityScoopLeft", "gridfinityScoopRight", "gridfinityScoopRadius", "gridfinityFloorHeight", "gridfinityOpenBack", "gridfinityOpenFront", "gridfinityOpenLeft", "gridfinityOpenRight", "gridfinityLipChamfer", "gridfinityLipStoppers", "gridfinityWallThickness", "gridfinityOpeningCorner", "gridfinityOpeningCornerSize", "gridfinityPaddingBack", "gridfinityPaddingFront", "gridfinityPaddingLeft", "gridfinityPaddingRight", "gridfinityCornerRadius", "gridfinityBinCornerRadius", "gridfinityCompartmentsX", "gridfinityCompartmentsZ", "gridfinityDividerThickness", "gridfinityDividerHeight", "knurlPattern", "knurlCount", "knurlDepth", "knurlAngle", "knurlChamfer",
  "dovetailNeckWidth", "dovetailClearance", "skadisClearance", "skadisFillet", "skadisRound", "skadisWall", "skadisFloor", "skadisCornerRadius", "skadisBoard", "skadisScrewHoles", "skadisScrewSpacing", "skadisScrewSize", "skadisPieceScrews", "skadisBoardHooks", "skadisBoardPattern", "skadisPatternRib", "skadisDividersX", "skadisDividersZ", "skadisDividerThickness", "skadisDividerHeight", "skadisDividerInsert", "skadisCompartmentWidths", "skadisLabel", "skadisLabelWidth", "skadisLabelHeight", "skadisLabelThickness", "skadisNotchLeft", "skadisNotchFront", "skadisNotchRight", "skadisHookEveryRow", "skadisHookMarks", "skadisHookCount", "skadisNotchWidth", "skadisNotchDepth", "skadisSlotChamfer", "skadisSplitBed", "skadisOpenEdges", "skadisRailSlot", "skadisArm", "skadisArmThickness", "skadisTip", "skadisOpening", "skadisForkGap", "skadisSnapLock", "portProfile", "portClearance", "loftBottomOutline", "loftTopOutline", "loftBottomWidth", "loftBottomDepth", "loftTopWidth", "loftTopDepth", "loftBottomCorner", "loftTopCorner", "loftBottomSides", "loftTopSides", "loftOffsetX", "loftOffsetZ", "loftWall", "loftTopWall", "loftBottomLip", "loftTopLip", "loftTwist", "loftSmooth", "loftSegments", "loftTiltX", "loftTiltZ", "slotEndRatio", "coveRadius", "coveLand", "torusTubeRatio", "torusAngle", "torusRingAngle", "cylinderAngle", "boxFrame", "boxFrameX", "boxFrameY", "boxFrameZ", "boxFrameEven", "boxFrameInnerOwn", "boxFrameInnerRadius", "boxFrameInnerEach", "boxFrameInnerTop", "boxFrameInnerFront", "boxFrameInnerSide", "torusHollow", "torusWall", "screwHoleShaft", "screwHoleHeadDepth", "screwHoleAngle", "drillPointAngle", "cornerRelief", "bentTubeProfile",
  "bentTubeInnerProfile", "bentTubeSize", "bentTubeProfileWidth", "bentTubeWall", "bentTubeQuality", "font", "textCurved", "textRadius",
  "textSize", "textInward", "textFlipped", "textKerning",
  // Fields that came later and were left out, so "Save as default" dropped them (checked 11.11.2026). A hinge's
  // opening angle stays out on purpose: new hinges start flat (#1336).
  "screwHoleSlot", "screwHoleRecess", "screwHoleChamfer", "screwHoleBridge", "ringRackHelixAngle", "ringRackHerringbone", "bevelHelixAngle",
  "threadTaper", "threadHeadDiameter", "threadNutSize", "threadWingWidth", "threadKnobLobes", "threadKnobNotch", "threadDriveSize", "threadDriveDepth", "threadCollarHeight", "threadCollarDiameter",
  "polygonFlat",
  // The worm gear's own settings (Discussion #2603); dropped until Antigravity round 36.
  "wormStarts", "wormDiameterFactor", "wormHand", "wormThroated",
  // The ratchet wheel's own settings (Discussion #2707).
  "ratchetToothDepth", "ratchetDirection",
  // A Rounded box's own corner radii (Discussion #1470); dropped until Antigravity round 35.
  "cornerFillets",
  // A text's spacing, letter width, column, full circle, stretch and letter edge; dropped until Antigravity round 37.
  "textSpacing", "textLetterWidth", "textVertical", "textFullCircle", "textStretch", "textEdge",
  // A flare at the foot or top (#2486).
  "flareBottom", "flareTop", "flareChamfer",
  // Print-in-place plain bearing (Discussion #2894).
  "bearingBore", "bearingOuterDiameter", "bearingWidth", "bearingClearance", "bearingRidgeDepth", "eggParts", "eggWidth", "eggHeight", "eggWidest", "eggBase", "eggHole", "eggWall", "eggPointedCeiling", "eggGap", "eggNeck", "eggPitch", "eggBead", "eggOpenWall", "eggOpenWallCell", "eggOpenWallWeb", "eggOpenWallSeed", "eggOpenWallSupportFree", "eggTeeth", "eggToothHeight", "eggCrackAt", "eggCrackWidth", "eggCrackDepth",
  // Grade 1 & Grade 2 English Braille (Discussions #2908 & #2947).
  "brailleGrade", "brailleDotDiameter", "brailleDotHeight", "brailleDotSpacing", "brailleCellSpacing", "brailleLineSpacing", "braillePlate", "braillePlateThickness", "brailleMargin", "braillePlateWidth", "braillePlateDepth",
  // The house roof (Discussion #2924); dropped until 25.12.2026, so a shed roof came back as a steep hip roof.
  "houseRoofType", "houseRoofPitch", "houseRoofLowerPitch", "houseRoofBreak", "houseRoofHip", "houseRoofOverhang", "houseRoofEdge",
  // Turning knob (Discussion #3116).
  "turningKnobGrip", "turningKnobDiameter", "turningKnobLobes", "turningKnobNotchDepth", "turningKnobTipRadius",
  "turningKnobLength", "turningKnobHubDiameter", "turningKnobArmWidth", "turningKnobArmTipWidth",
  "turningKnobFlutes", "turningKnobFluteDepth", "turningKnobCollarHeight", "turningKnobCollarDiameter", "turningKnobChamfer",
  "turningKnobCenter", "turningKnobHexSize", "turningKnobHexAcrossFlats", "turningKnobHexHoleDiameter",
  "turningKnobPocketDepth", "turningKnobPocketSide", "turningKnobPocketRoom",
  "turningKnobInsertSize", "turningKnobInsertDiameter", "turningKnobInsertLength", "turningKnobHoleDepth",
  // Shelf connector (Discussion #3181).
  "shelfConnectorType", "shelfConnectorBoardThickness", "shelfConnectorPerArm",
  "shelfConnectorBoardRight", "shelfConnectorBoardLeft", "shelfConnectorBoardFront", "shelfConnectorBoardBack",
  "shelfConnectorBoardBottom", "shelfConnectorBoardSide",
  "shelfConnectorAlign", "shelfConnectorClearance", "shelfConnectorArmLength", "shelfConnectorGripDepth",
  "shelfConnectorWall", "shelfConnectorBase", "shelfConnectorBrace", "shelfConnectorBraceSize",
  "shelfConnectorBaseScrews", "shelfConnectorSideScrews", "shelfConnectorScrewHole", "shelfConnectorScrewHead",
  "shelfConnectorStandOnCorner", "shelfConnectorCountersinkInside",
  // Pipe fitting (Discussion #3212, #3230, #3231).
  "pipeFittingType", "pipeFittingCurvedBranch", "pipeFittingAngle", "pipeFittingBendRadius", "pipeFittingMiddleLength", "pipeFittingWall", "pipeFittingClearance",
  "pipeFittingEndAConnection", "pipeFittingEndADiameter", "pipeFittingEndALength", "pipeFittingEndACentre",
  "pipeFittingEndBConnection", "pipeFittingEndBDiameter", "pipeFittingEndBLength", "pipeFittingEndBCentre",
  "pipeFittingEndCConnection", "pipeFittingEndCDiameter", "pipeFittingEndCLength",
  "pipeFittingEndDConnection", "pipeFittingEndDDiameter", "pipeFittingEndDLength",
  "gemCut", "gemTable", "gemCrown", "gemGirdle", "gemFlatBack",
  // Panel scale (Discussion #2731).
  "panelScaleType", "panelScaleDiameter", "panelScaleAngle", "panelScaleLength", "panelScaleFrom", "panelScaleTo",
  "panelScaleSteps", "panelScaleMinor", "panelScaleTickLength", "panelScaleTickWidth", "panelScaleTextSize",
  "panelScaleNumbers", "panelScaleArc", "panelScaleRotation", "panelScaleLabels",
] as const;

function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < 1e-9;
  // A list such as the four corner radii is the same when each value is.
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, index) => sameValue(value, b[index]));
  return a === b;
}

/** The toolbar asset a shape was made from, or null for a sketch, a mesh, a group or anything else without defaults. */
export function shapeDefaultsAsset(kind: WorkplaneShape["kind"], vesaSpacing?: number) {
  // A VESA plate of the 100 mm pattern is held to its own card, not to the 75 mm one the toolbar lists.
  if (kind === "vesaPlate" && vesaSpacing === 100) return vesaPlate100Asset;
  // A building part's size and settings belong to the part of the catalogue it is: there is nothing to keep for the kind.
  if (kind === "archPart") return null;
  // A picture frame's box follows its settings, which its panel sets; there is no size of the kind to keep.
  if (kind === "pictureFrame") return null;
  // So do a lithophane and its stand (Discussion #2976).
  if (kind === "lithophane" || kind === "lithophaneStand") return null;
  // A caged ladder's box follows its settings too (Discussion #2571).
  if (kind === "cagedLadder") return null;
  // The entry stairs follow their settings as well (Discussion #2602).
  if (kind === "entryStairs") return null;
  // And a marble track (Discussion #2919).
  if (kind === "marbleTrack") return null;
  // And a grating platform (Discussion #2637).
  if (kind === "gratingPlatform") return null;
  // And a part of a lattice tower (Discussion #3211).
  if (kind === "latticeTower") return null;
  // And a tyre and a rim (Discussion #2875): their boxes follow their sizes, and a wheel begins as one of its presets.
  if (kind === "tyre" || kind === "rim") return null;
  // A building brick too: its box is what its studs and plates make, and each library entry starts its own type.
  if (kind === "brick") return null;
  return toolbarShapeAssets.find((asset) => asset.kind === kind) ?? null;
}

/**
 * What "Save as default" stores for a shape: its size and its own settings, as
 * far as they differ from what the app starts the kind with. Returns null when
 * nothing differs (then the kind simply has no defaults of its own), or when
 * the shape is not one that can have any. With the printer's play, a clearance
 * that follows it starts from it: one still at that value is not stored, so it
 * goes on following the play.
 */
export function shapeDefaultsFromShape(shape: WorkplaneShape, existing: ShapeCustomizationMap = {}, printerPlay: number | null = null): ShapeCustomization | null {
  const asset = shapeDefaultsAsset(shape.kind, shape.vesaSpacing);
  if (!asset) return null;
  // The fill of a slotted bar belongs to that bar's slot (Discussion #3039): a new bar cannot start as one.
  if (shape.profileBarFill) return null;
  // A text's own curve (Discussion #1853) belongs to that one text: new ones start straight, at the size of a new text.
  const onPath = Boolean(shape.textPath);
  if (onPath) shape = { ...shape, textPath: undefined, textCurved: undefined, textRadius: undefined, textSize: undefined, textInward: undefined, textFlipped: undefined, textLetterWidth: undefined };
  // A thread's quality that follows its diameter, or is the 48 every thread had, is none of its own: a new one follows its diameter.
  if (shape.kind === "thread" && (shape.threadQualityAuto === true || (shape.threadQualityAuto === undefined && shape.threadQuality === DEFAULT_THREAD_QUALITY))) shape = { ...shape, threadQuality: undefined };
  const app = makeShapeFromAsset(asset, undefined, printerPlayShapeStart(shape.kind, printerPlay));
  const picked: Record<string, unknown> = {};
  const appValues: Record<string, unknown> = {};
  const take = (key: string, value: unknown, appValue: unknown) => {
    if (value === undefined || sameValue(value, appValue)) return;
    picked[key] = value;
    appValues[key] = appValue;
  };
  // The colour counts as a setting of the kind, too: a new shape of it starts with the colour saved here.
  take("color", normalizeHexColor(shape.color), normalizeHexColor(app.color));
  // A VESA plate's size follows its pattern (95 or 120 mm to begin with): the card of the other pattern would take the wrong one.
  // A latch's box follows its part, width, grip and spacing (Discussion #2063): saving its box would lock an old "pins" box onto new latches.
  // A pulley's box follows its teeth/groove, belt/rope width, flanges and hub (Discussions #1319, #2603): saving its box would corrupt Rope Pulleys
  // and leave hidden width/depth/height overriding settings edited in WorkspaceSettingsModal.
  // A bearing's box follows its own outer diameter and width (Discussion #2894), which SHAPE_DEFAULT_FIELDS already stores.
  // A bent tube's box follows its profile and segments; a thread's and loft's width/depth follow their diameter/ends (matching WorkspaceSettingsModal).
  // Non-hook Wall-System parts (boards, bins, cups, T-Clip seats) have their own library boxes, which must not overwrite the Nordic Hook card's box;
  // a hook with a holder style carries the arm reach inside depth while the style itself is not stored.
  const skadisOtherPart = shape.kind === "skadis" && normalizeSkadisPart(shape.skadisPart) !== "hook";
  const skadisWithHolder = shape.kind === "skadis" && !skadisOtherPart && normalizeSkadisHookStyle(shape.skadisHookStyle) !== "standard";
  const boxFollowsSettings = shape.kind === "latch" || shape.kind === "bearing" || shape.kind === "egg" || shape.kind === "pulley" || shape.kind === "bentTube" || shape.kind === "braille" || shape.kind === "shelfConnector" || shape.kind === "pipeFitting" || skadisOtherPart;
  // A slotted profile bar starts square, one side alone is both (profileBarStartSize): one of unlike sides or of two cells keeps both (Discussion #3039).
  // An omega starts as a DIN rail and not at the app's own 20 x 20 mm, so it always keeps both (Discussion #1959), and so does an insert.
  const barKeepsSides = shape.kind === "profileBar" && (shape.profileBarType === "omega" || shape.profileBarType === "insert" || (shape.profileBarType === "slotted" && (shape.profileBarDouble === true || !sameValue(shapeWidth(shape), shape.height))));
  if (!boxFollowsSettings && shape.kind !== "vesaPlate" && shape.kind !== "thread" && shape.kind !== "loft" && shape.kind !== "panelScale" && !onPath) {
    // A curved arrow starts as a circle, and one measure alone is its diameter (makeShapeFromAsset): a stretched one keeps
    // both, or an oval 40 x 30 came back as a circle of 30.
    const curvedArrow = shape.kind === "arrow" && shape.arrowStyle === "curved";
    const start = curvedArrow ? makeShapeFromAsset(asset, undefined, { arrowStyle: "curved" }) : app;
    const bothSides = curvedArrow && !(sameValue(shapeWidth(shape), shapeWidth(start)) && sameValue(shapeDepth(shape), shapeDepth(start)));
    take("width", shapeWidth(shape), bothSides || barKeepsSides ? undefined : shapeWidth(start));
    if (!skadisWithHolder) take("depth", shapeDepth(shape), bothSides ? undefined : shapeDepth(start));
  }
  if (!boxFollowsSettings) take("height", shape.height, barKeepsSides ? undefined : app.height);
  // The pattern itself is a setting of the one card, which starts with 75 (Antigravity round 39, point 27): a plate of the
  // 100 pattern saves it, so "Save as default" is offered for it and a new plate comes with it.
  if (shape.kind === "vesaPlate") take("vesaSpacing", shape.vesaSpacing === 100 ? 100 : 75, 75);
  // A profile bar's walls start with what its type and size give them (Discussion #3039): the app's own bar is an I beam,
  // whose 3 mm is a measure of its own on a slotted profile.
  const start = shape.kind === "profileBar"
    ? { ...app, ...profileBarStartFields(normalizeProfileBarType(shape.profileBarType), shapeWidth(shape), shape.height, { double: shape.profileBarDouble, clearance: shape.profileBarClearance }), profileBarType: app.profileBarType, profileBarDouble: undefined }
    // A corrugated sheet's thickness and pitch start by its type and height (Discussion #2824).
    : shape.kind === "corrugatedSheet" ? { ...app, ...corrugatedStartFields(normalizeCorrugatedType(shape.corrugatedType), shape.height), corrugatedType: app.corrugatedType }
    // An egg's gap starts by its parts (Discussion #3018), and one made before its bead could be set keeps that bead.
    : shape.kind === "egg" ? { ...app, eggGap: eggGapStart(shape.eggParts, printerPlay) }
      // A quality chosen on a thread is its own where its diameter and profile would give another, 48 on a large one too.
      : shape.kind === "thread" && shape.threadQualityAuto === false ? (() => { const current = threadSettings(shape); return { ...app, threadQuality: threadQualityForDiameter(current.diameter, current.profile, current.flankAngle) }; })() : app;
  if (shape.kind === "egg" && (shape.eggParts === "click" || shape.eggParts === "hinge")) shape = { ...shape, eggBead: normalizeEggBead(shape.eggBead) };
  SHAPE_DEFAULT_FIELDS.forEach((key) => take(key, (shape as Record<string, unknown>)[key], (start as Record<string, unknown>)[key]));
  const keptLimit = existing[shape.kind]?.maxDimension;
  if (keptLimit !== undefined) picked.maxDimension = keptLimit;
  const normalized = normalizeShapeCustomizations({ [shape.kind]: picked })[shape.kind];
  if (!normalized) return null;
  // A house roof starts as high as its settings make it over its ground plan: one that is not (narrowed by its handles, or
  // steeper than a setting may be) keeps its height even where it is the app's own.
  if (shape.kind === "houseRoof" && normalized.height === undefined && !sameValue(houseRoofStartSize(normalized).height, shape.height)) normalized.height = shape.height;
  const compact = Object.fromEntries(Object.entries(normalized).filter(([, value]) => value !== undefined)) as ShapeCustomization;
  if (Object.keys(compact).length === 0) return null;
  // Some values start by the size or by another setting (a torus's tube by its height, a dovetail's neck by its width): one
  // that is the app's own was left out above, and the new shape came with another. What the entry does not give is kept too.
  const made = makeShapeFromAsset(asset, undefined, { ...printerPlayShapeStart(shape.kind, printerPlay), ...compact });
  const missing: Record<string, unknown> = {};
  const keep = (key: string, value: unknown, madeValue: unknown, startValue: unknown) => {
    if (value === undefined || key in compact || sameValue(value, madeValue) || sameValue(madeValue, startValue)) return;
    missing[key] = value;
  };
  if (!boxFollowsSettings && shape.kind !== "vesaPlate" && shape.kind !== "thread" && shape.kind !== "loft" && shape.kind !== "panelScale" && !onPath) {
    keep("width", shapeWidth(shape), shapeWidth(made), shapeWidth(app));
    if (!skadisWithHolder) keep("depth", shapeDepth(shape), shapeDepth(made), shapeDepth(app));
  }
  if (!boxFollowsSettings) keep("height", shape.height, made.height, app.height);
  // An egg's gap starts by its kind of halves and the printer's play, and withPrinterPlay gives it that again: it goes on following them.
  const follows = new Set<string>(shape.kind === "egg" ? ["eggGap"] : []);
  SHAPE_DEFAULT_FIELDS.filter((key) => !follows.has(key)).forEach((key) => keep(key, (shape as Record<string, unknown>)[key], (made as Record<string, unknown>)[key], (start as Record<string, unknown>)[key]));
  if (Object.keys(missing).length === 0) return compact;
  const whole = normalizeShapeCustomizations({ [shape.kind]: { ...compact, ...missing } })[shape.kind] ?? compact;
  return Object.fromEntries(Object.entries(whole).filter(([, value]) => value !== undefined)) as ShapeCustomization;
}

/** The shape defaults with this kind's entry set (or removed when `entry` is null). */
export function withShapeDefaults(map: ShapeCustomizationMap, kind: WorkplaneShape["kind"], entry: ShapeCustomization | null): ShapeCustomizationMap {
  const next = { ...map };
  if (entry) next[kind] = entry;
  else delete next[kind];
  return next;
}
