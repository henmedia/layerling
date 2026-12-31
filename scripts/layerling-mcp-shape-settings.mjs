// Welche Formeinstellung zu welcher Form gehoert, und was die Bruecke mit dem `settings`-Objekt von
// layerling_create_shape und layerling_update_object macht. So muss die KI nicht alle Einstellungen aller Formen
// im Kontext halten, sondern fragt mit layerling_shape_settings nach den Formen, die sie braucht.
//
// Die Zuordnung stammt aus dem Verhalten des Editors: Was `normalizeShapeCustomizations` bei einer Form behaelt,
// gehoert zu ihr; was der Editor an anderer Stelle liest (gridfinity*, loft*, cove*, vase ...), ist von Hand
// eingetragen. tests/unit/mcpShapeSettingsLookup.test.ts haelt beides gegen den Editor. Im Zweifel steht ein Feld
// zu viel in der Liste: Das kostet ein paar Tokens, ein fehlendes dagegen eine Funktion.

/** Einstellungen, die jeder Koerper traegt: Verjuengung, Neigung, Verschmaelerung, Drehung beim Ausziehen. */
export const bodySettingKeys = ["taperTopWidth", "taperTopDepth", "taperBottomWidth", "taperBottomDepth", "taperAngleWidth", "taperAngleDepth", "extrudeTwist", "extrudeTopOffsetX", "extrudeTopOffsetZ", "slopeEnd", "slopeSide", "slopeCurve", "slopeFrom", "sideDrop", "sideCurve", "narrowEnd", "narrowSide", "narrowCurve", "narrowStart", "narrowBoth"];

export const settingKinds = {
  sides: ["cylinder", "slot", "ellipse", "polygon", "roof", "cone", "pyramid", "trapezohedron", "roundRoof", "curvedCone", "head", "egg", "torus", "tube", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "teardrop", "keyhole", "sector", "hinge"],
  steps: ["sphere", "halfSphere", "paraboloid", "torus"],
  washer: ["tube"],
  bevel: ["tube", "text"],
  segments: ["text"],
  topRadius: ["cone"],
  baseRadius: ["cone"],
  curvedConeTop: ["curvedCone"],
  curvedConeBend: ["curvedCone"],
  trapezohedronTopFlat: ["trapezohedron"],
  trapezohedronBottomFlat: ["trapezohedron"],
  shapedTop: ["shapedCylinder"],
  shapedBottom: ["shapedCylinder"],
  shapedBottomMode: ["shapedCylinder"],
  shapedTopRim: ["shapedCylinder"],
  shapedBottomRim: ["shapedCylinder"],
  shapedWall: ["shapedCylinder"],
  shapedSide: ["shapedCylinder"],
  shapedWidest: ["shapedCylinder"],
  shapedFullness: ["shapedCylinder"],
  arrowStyle: ["arrow"],
  arrowShaft: ["arrow"],
  arrowHead: ["arrow"],
  arrowHeadWidth: ["arrow"],
  arrowAngle: ["arrow"],
  arrowDouble: ["arrow"],
  arrowReverse: ["arrow"],
  keyholeShank: ["keyhole"],
  keyholeLip: ["keyhole"],
  headCrown: ["head"],
  headJaw: ["head"],
  headNeck: ["head"],
  headTop: ["head"],
  headNeckStraight: ["head"],
  eggParts: ["egg"],
  eggWidth: ["egg"],
  eggHeight: ["egg"],
  eggWidest: ["egg"],
  eggBase: ["egg"],
  eggHole: ["egg"],
  eggWall: ["egg"],
  eggPointedCeiling: ["egg"],
  eggGap: ["egg"],
  eggNeck: ["egg"],
  eggPitch: ["egg"],
  eggBead: ["egg"],
  eggOpenWall: ["egg"],
  eggOpenWallCell: ["egg"],
  eggOpenWallWeb: ["egg"],
  eggOpenWallSeed: ["egg"],
  eggOpenWallSupportFree: ["egg"],
  eggTeeth: ["egg"],
  eggToothHeight: ["egg"],
  eggCrackAt: ["egg"],
  eggCrackWidth: ["egg"],
  eggCrackDepth: ["egg"],
  screwBossFastener: ["screwBoss"],
  screwBossSize: ["screwBoss"],
  screwBossHole: ["screwBoss"],
  screwBossHoleDepth: ["screwBoss"],
  screwBossDiameter: ["screwBoss"],
  screwBossGussets: ["screwBoss"],
  screwBossGussetHeight: ["screwBoss"],
  screwBossGussetThickness: ["screwBoss"],
  latchPart: ["latch"],
  latchWidth: ["latch"],
  latchGrip: ["latch"],
  latchSpacing: ["latch"],
  snapFitPart: ["snapFit"],
  snapFitThickness: ["snapFit"],
  snapFitUndercut: ["snapFit"],
  snapFitClearance: ["snapFit"],
  snapFitLeadAngle: ["snapFit"],
  snapFitRetainAngle: ["snapFit"],
  snapFitFoot: ["snapFit"],
  ribStyle: ["rib"],
  ribTop: ["rib"],
  ribFoot: ["rib"],
  ribThickness: ["rib"],
  ribFootThickness: ["rib"],
  ribFootShape: ["rib"],
  topWidth: ["pyramid"],
  topDepth: ["pyramid"],
  teeth: ["gear", "hirth", "pulley"],
  gearProfile: ["gear"],
  gearPressureAngle: ["gear"],
  gearBacklash: ["gear"],
  toothSize: ["gear", "hirth"],
  toothWidth: ["gear"],
  centerHoleSize: ["gear", "hirth", "pulley", "turningKnob"],
  boreForm: ["gear", "hirth", "pulley", "turningKnob"],
  boreFlat: ["gear", "hirth", "pulley", "turningKnob"],
  boreKeyWidth: ["gear", "hirth", "pulley", "turningKnob"],
  boreTeeth: ["gear", "hirth", "pulley", "turningKnob"],
  boreClearance: ["gear", "hirth", "pulley", "turningKnob"],
  boreRotation: ["gear", "hirth", "pulley", "turningKnob", "brick"],
  pulleyBeltWidth: ["pulley"],
  pulleyFlange: ["pulley"],
  pulleyFlangeRise: ["pulley"],
  pulleyHubHeight: ["pulley"],
  pulleyHubDiameter: ["pulley"],
  pulleyGroove: ["pulley"],
  pulleyDiameter: ["pulley"],
  pulleyGrooveAngle: ["pulley"],
  pulleyGrooveDepth: ["pulley"],
  pulleyGrooveWidth: ["pulley"],
  pulleyRopeDiameter: ["pulley"],
  pulleyThrustRing: ["pulley"],
  pulleyThrustRingHeight: ["pulley"],
  pulleyThrustRingDiameter: ["pulley"],
  pulleyBearing: ["pulley"],
  pulleyBearingCount: ["pulley"],
  bearingBore: ["bearing"],
  bearingOuterDiameter: ["bearing"],
  bearingWidth: ["bearing"],
  bearingClearance: ["bearing"],
  bearingRidgeDepth: ["bearing"],
  wormStarts: ["gear"],
  wormDiameterFactor: ["gear"],
  wormHand: ["gear"],
  wormThroated: ["gear"],
  ratchetToothDepth: ["gear"],
  ratchetDirection: ["gear"],
  hirthSteepFlank: ["hirth"],
  hirthReverse: ["hirth"],
  gearType: ["gear"],
  gearRim: ["gear"],
  helixAngle: ["gear"],
  bevelHelixAngle: ["gear"],
  ringRackHelixAngle: ["gear"],
  ringRackHerringbone: ["gear"],
  helixQuality: ["gear"],
  threadRole: ["thread"],
  threadSize: ["thread"],
  threadHead: ["thread"],
  threadHand: ["thread"],
  threadProfile: ["thread"],
  threadTaper: ["thread"],
  threadDiameter: ["thread"],
  threadPitch: ["thread"],
  threadStarts: ["thread"],
  threadClearance: ["thread"],
  threadAxialClearance: ["thread"],
  threadDepth: ["thread"],
  threadFlankAngle: ["thread"],
  threadBoltClearance: ["thread"],
  threadQuality: ["thread"],
  threadChamfer: ["thread"],
  threadChamferBottom: ["thread"],
  threadHeadHeight: ["thread"],
  threadHeadChamfer: ["thread"],
  threadHeadDiameter: ["thread"],
  threadNutSize: ["thread"],
  threadWingWidth: ["thread"],
  threadKnobLobes: ["thread"],
  threadKnobNotch: ["thread"],
  threadDrive: ["thread"],
  threadDriveSize: ["thread"],
  threadDriveDepth: ["thread"],
  threadCollarHeight: ["thread"],
  threadCollarDiameter: ["thread"],
  springTurns: ["spring"],
  springWire: ["spring"],
  springForm: ["spring"],
  springPattern: ["spring"],
  springInner: ["spring"],
  springEnds: ["spring"],
  springHand: ["spring"],
  springQuality: ["spring"],
  starPoints: ["star"],
  starInnerSize: ["star"],
  starOuterFillet: ["star"],
  starInnerFillet: ["star"],
  starQuality: ["star"],
  heartTipFillet: ["heart"],
  heartQuality: ["heart"],
  crescentThickness: ["crescent"],
  crescentTipFillet: ["crescent"],
  crescentQuality: ["crescent"],
  sectorAngle: ["sector"],
  sectorInnerDiameter: ["sector"],
  sectorEndRadius: ["sector"],
  knurlPattern: ["knurl"],
  knurlCount: ["knurl"],
  knurlDepth: ["knurl"],
  knurlAngle: ["knurl"],
  knurlChamfer: ["knurl"],
  hingeKnuckles: ["hinge"],
  tubeBoreHole: ["tube", "bentTube", "skadis"],
  bellEnd: ["tube", "bentTube"],
  bellDepth: ["tube", "bentTube"],
  bellClearance: ["tube", "bentTube"],
  channelDovetail: ["bentTube"],
  channelDovetailGap: ["bentTube"],
  tClipSeatWall: ["skadis"],
  hingeKnuckleWidth: ["hinge"],
  hingeStyle: ["hinge"],
  hingeConeSize: ["hinge"],
  hingeSnapGrip: ["hinge"],
  hingeTeardrop: ["hinge"],
  hingePinTight: ["hinge"],
  hingePinDiameter: ["hinge"],
  hingeLeafThickness: ["hinge"],
  hingeClearance: ["hinge"],
  hingePinless: ["hinge"],
  hingeAngle: ["hinge"],
  hingeScrewHoles: ["hinge"],
  hingeScrewDiameter: ["hinge"],
  hingeScrewSpacing: ["hinge"],
  hingeScrewAcross: ["hinge"],
  hingeScrewCountersink: ["hinge"],
  hingeScrewHead: ["hinge"],
  hingeNutWidth: ["hinge"],
  hingeCornerRadius: ["hinge"],
  hingeLeafStyle: ["hinge"],
  gridfinityType: ["gridfinity"],
  gridfinityLip: ["gridfinity"],
  gridfinityMagnets: ["gridfinity"],
  gridfinityHalfGrid: ["gridfinity"],
  gridfinityLargePlate: ["gridfinity"],
  gridfinitySwallowtail: ["gridfinity"],
  gridfinitySwallowtailClearance: ["gridfinity"],
  gridfinitySwallowtailCorners: ["gridfinity"],
  gridfinityTrayRim: ["gridfinity"],
  gridfinityClipNotches: ["gridfinity"],
  gridfinityClipCount: ["gridfinity"],
  gridfinityPuzzle: ["gridfinity"],
  gridfinityPuzzleSides: ["gridfinity"],
  gridfinityPuzzleFit: ["gridfinity"],
  gridfinityStrip: ["gridfinity"],
  gridfinityLabelBack: ["gridfinity"],
  gridfinityLabelFront: ["gridfinity"],
  gridfinityLabelLeft: ["gridfinity"],
  gridfinityLabelRight: ["gridfinity"],
  gridfinityLabelBackWidth: ["gridfinity"],
  gridfinityLabelBackLength: ["gridfinity"],
  gridfinityLabelBackOffset: ["gridfinity"],
  gridfinityLabelFrontWidth: ["gridfinity"],
  gridfinityLabelFrontLength: ["gridfinity"],
  gridfinityLabelFrontOffset: ["gridfinity"],
  gridfinityLabelLeftWidth: ["gridfinity"],
  gridfinityLabelLeftLength: ["gridfinity"],
  gridfinityLabelLeftOffset: ["gridfinity"],
  gridfinityLabelRightWidth: ["gridfinity"],
  gridfinityLabelRightLength: ["gridfinity"],
  gridfinityLabelRightOffset: ["gridfinity"],
  gridfinityLabelCorner: ["gridfinity"],
  gridfinityLabelCornerSize: ["gridfinity"],
  gridfinityLabelSwap: ["gridfinity"],
  gridfinityLabelOutsideBack: ["gridfinity"],
  gridfinityLabelOutsideFront: ["gridfinity"],
  gridfinityLabelOutsideLeft: ["gridfinity"],
  gridfinityLabelOutsideRight: ["gridfinity"],
  gridfinityLabelWedgeAngle: ["gridfinity"],
  gridfinityLabelWedgePullBack: ["gridfinity"],
  gridfinityLabelWedgePullFront: ["gridfinity"],
  gridfinityLabelWedgePullLeft: ["gridfinity"],
  gridfinityLabelWedgePullRight: ["gridfinity"],
  gridfinityLabelOutsideLengthBack: ["gridfinity"],
  gridfinityLabelOutsideLengthFront: ["gridfinity"],
  gridfinityLabelOutsideLengthLeft: ["gridfinity"],
  gridfinityLabelOutsideLengthRight: ["gridfinity"],
  gridfinityLabelOutsideWidthBack: ["gridfinity"],
  gridfinityLabelOutsideWidthFront: ["gridfinity"],
  gridfinityLabelOutsideWidthLeft: ["gridfinity"],
  gridfinityLabelOutsideWidthRight: ["gridfinity"],
  gridfinityLabelBackText: ["gridfinity"],
  gridfinityLabelFrontText: ["gridfinity"],
  gridfinityLabelLeftText: ["gridfinity"],
  gridfinityLabelRightText: ["gridfinity"],
  gridfinityLabelFont: ["gridfinity"],
  gridfinityLabelColor: ["gridfinity"],
  gridfinityLabelTextSize: ["gridfinity"],
  gridfinityScoopBack: ["gridfinity"],
  gridfinityScoopFront: ["gridfinity"],
  gridfinityScoopLeft: ["gridfinity"],
  gridfinityScoopRight: ["gridfinity"],
  gridfinityScoopRadius: ["gridfinity"],
  gridfinityFloorHeight: ["gridfinity"],
  gridfinityOpenBack: ["gridfinity"],
  gridfinityOpenFront: ["gridfinity"],
  gridfinityOpenLeft: ["gridfinity"],
  gridfinityOpenRight: ["gridfinity"],
  gridfinityOpenings: ["gridfinity"],
  gridfinityOutline: ["gridfinity"],
  gridfinityOpeningCorner: ["gridfinity"],
  gridfinityOpeningCornerSize: ["gridfinity"],
  gridfinityLipChamfer: ["gridfinity"],
  gridfinityLipStoppers: ["gridfinity"],
  gridfinityWallThickness: ["gridfinity"],
  gridfinityPaddingBack: ["gridfinity"],
  gridfinityPaddingFront: ["gridfinity"],
  gridfinityPaddingLeft: ["gridfinity"],
  gridfinityPaddingRight: ["gridfinity"],
  gridfinityHalfCells: ["gridfinity"],
  gridfinityOverhangBack: ["gridfinity"],
  gridfinityOverhangFront: ["gridfinity"],
  gridfinityOverhangLeft: ["gridfinity"],
  gridfinityOverhangRight: ["gridfinity"],
  gridfinityOverhangChamfer: ["gridfinity"],
  gridfinityOverhangSolid: ["gridfinity"],
  gridfinityOverhangLipOnGrid: ["gridfinity"],
  gridfinityCornerRadius: ["gridfinity"],
  gridfinityBinCornerRadius: ["gridfinity"],
  gridfinityCompartmentsX: ["gridfinity"],
  gridfinityCompartmentsZ: ["gridfinity"],
  gridfinityDividerThickness: ["gridfinity"],
  gridfinityDividerHeight: ["gridfinity"],
  gridfinityDividerPositionsX: ["gridfinity"],
  gridfinityDividerPositionsZ: ["gridfinity"],
  gridfinityCompartmentLabels: ["gridfinity"],
  gridfinityCompartmentSplits: ["gridfinity"],
  dovetailNeckWidth: ["dovetail"],
  screwHoleShaft: ["counterbore", "countersink", "doubleCountersink", "finishingWasher"],
  screwHoleHeadDepth: ["counterbore", "countersink", "doubleCountersink", "finishingWasher"],
  screwHoleAngle: ["counterbore", "countersink", "doubleCountersink", "finishingWasher"],
  drillPointAngle: ["cylinder", "counterbore", "countersink"],
  cornerRelief: ["box", "cube"],
  flareBottom: ["box", "cube", "cylinder", "ellipse", "polygon", "roof", "roundedBox", "slot"],
  flareTop: ["box", "cube", "cylinder", "ellipse", "polygon", "roof", "roundedBox", "slot"],
  flareChamfer: ["box", "cube", "cylinder", "ellipse", "polygon", "roof", "roundedBox", "slot"],
  screwHoleSlot: ["counterbore", "countersink", "doubleCountersink"],
  screwHoleRecess: ["countersink", "doubleCountersink"],
  screwHoleChamfer: ["counterbore"],
  loftBottomOutline: ["loft"],
  loftTopOutline: ["loft"],
  loftBottomWidth: ["loft"],
  loftBottomDepth: ["loft"],
  loftTopWidth: ["loft"],
  loftTopDepth: ["loft"],
  loftBottomCorner: ["loft"],
  loftTopCorner: ["loft"],
  loftBottomSides: ["loft"],
  loftTopSides: ["loft"],
  loftOffsetX: ["loft"],
  loftOffsetZ: ["loft"],
  loftWall: ["loft"],
  loftTopWall: ["loft"],
  loftBottomLip: ["loft"],
  loftTopLip: ["loft"],
  loftSegments: ["loft"],
  loftSmooth: ["loft"],
  loftTwist: ["loft"],
  loftTiltX: ["loft"],
  loftTiltZ: ["loft"],
  loftSections: ["loft"],
  loftThrough: ["loft"],
  coveRadius: ["cove"],
  coveLand: ["cove"],
  profileBarType: ["profileBar"],
  profileBarWeb: ["profileBar"],
  profileBarFlange: ["profileBar"],
  profileBarRadius: ["profileBar"],
  profileBarSlot: ["profileBar"],
  profileBarBore: ["profileBar"],
  profileBarDouble: ["profileBar"],
  profileBarClearance: ["profileBar"],
  corrugatedType: ["corrugatedSheet"],
  corrugatedThickness: ["corrugatedSheet"],
  corrugatedPitch: ["corrugatedSheet"],
  gemCut: ["gemstone"],
  gemTable: ["gemstone"],
  gemCrown: ["gemstone"],
  gemGirdle: ["gemstone"],
  gemFlatBack: ["gemstone"],
  turningKnobGrip: ["turningKnob"],
  turningKnobDiameter: ["turningKnob"],
  turningKnobLobes: ["turningKnob"],
  turningKnobNotchDepth: ["turningKnob"],
  turningKnobTipRadius: ["turningKnob"],
  turningKnobLength: ["turningKnob"],
  turningKnobHubDiameter: ["turningKnob"],
  turningKnobArmWidth: ["turningKnob"],
  turningKnobArmTipWidth: ["turningKnob"],
  turningKnobFlutes: ["turningKnob"],
  turningKnobFluteDepth: ["turningKnob"],
  turningKnobCollarHeight: ["turningKnob"],
  turningKnobCollarDiameter: ["turningKnob"],
  turningKnobChamfer: ["turningKnob"],
  turningKnobCenter: ["turningKnob"],
  turningKnobHexSize: ["turningKnob"],
  turningKnobHexAcrossFlats: ["turningKnob"],
  turningKnobHexHoleDiameter: ["turningKnob"],
  turningKnobPocketDepth: ["turningKnob"],
  turningKnobPocketSide: ["turningKnob"],
  turningKnobPocketRoom: ["turningKnob"],
  turningKnobInsertSize: ["turningKnob"],
  turningKnobInsertDiameter: ["turningKnob"],
  turningKnobInsertLength: ["turningKnob"],
  turningKnobHoleDepth: ["turningKnob"],
  shelfConnectorType: ["shelfConnector"],
  shelfConnectorBoardThickness: ["shelfConnector"],
  shelfConnectorPerArm: ["shelfConnector"],
  shelfConnectorBoardRight: ["shelfConnector"],
  shelfConnectorBoardLeft: ["shelfConnector"],
  shelfConnectorBoardFront: ["shelfConnector"],
  shelfConnectorBoardBack: ["shelfConnector"],
  shelfConnectorBoardBottom: ["shelfConnector"],
  shelfConnectorBoardSide: ["shelfConnector"],
  shelfConnectorAlign: ["shelfConnector"],
  shelfConnectorClearance: ["shelfConnector"],
  shelfConnectorArmLength: ["shelfConnector"],
  shelfConnectorGripDepth: ["shelfConnector"],
  shelfConnectorWall: ["shelfConnector"],
  shelfConnectorBase: ["shelfConnector"],
  shelfConnectorBrace: ["shelfConnector"],
  shelfConnectorBraceSize: ["shelfConnector"],
  shelfConnectorBaseScrews: ["shelfConnector"],
  shelfConnectorSideScrews: ["shelfConnector"],
  shelfConnectorScrewHole: ["shelfConnector"],
  shelfConnectorScrewHead: ["shelfConnector"],
  shelfConnectorCountersinkInside: ["shelfConnector"],
  shelfConnectorStandOnCorner: ["shelfConnector"],
  pipeFittingType: ["pipeFitting"],
  pipeFittingCurvedBranch: ["pipeFitting"],
  pipeFittingAngle: ["pipeFitting"],
  pipeFittingBendRadius: ["pipeFitting"],
  pipeFittingMiddleLength: ["pipeFitting"],
  pipeFittingWall: ["pipeFitting"],
  pipeFittingClearance: ["pipeFitting"],
  pipeFittingEndAConnection: ["pipeFitting"],
  pipeFittingEndADiameter: ["pipeFitting"],
  pipeFittingEndALength: ["pipeFitting"],
  pipeFittingEndACentre: ["pipeFitting"],
  pipeFittingEndBConnection: ["pipeFitting"],
  pipeFittingEndBDiameter: ["pipeFitting"],
  pipeFittingEndBLength: ["pipeFitting"],
  pipeFittingEndBCentre: ["pipeFitting"],
  pipeFittingEndCConnection: ["pipeFitting"],
  pipeFittingEndCDiameter: ["pipeFitting"],
  pipeFittingEndCLength: ["pipeFitting"],
  archPartModel: ["archPart"],
  archPartWidth: ["archPart"],
  archPartHeight: ["archPart"],
  archPartRelief: ["archPart"],
  archPartScale: ["archPart"],
  archPartPanes: ["archPart"],
  archPartArch: ["archPart"],
  archPartOpenPanes: ["archPart"],
  archPartLightHole: ["archPart"],
  archPartHollow: ["archPart"],
  archPartSmokeDia: ["archPart"],
  archPartBarWidth: ["archPart"],
  archPartText: ["archPart"],
  archPartTextBothSides: ["archPart"],
  archPartRoofAngle: ["archPart"],
  archPartWall: ["archPart"],
  archPartClearance: ["archPart"],
  archPartBevel: ["archPart"],
  archPartPose: ["archPart"],
  archPartCutout: ["archPart"],
  archPartSmoothTexture: ["archPart"],
  slotEndRatio: ["slot"],
  torusTubeRatio: ["torus"],
  torusAngle: ["torus"],
  torusRingAngle: ["torus"],
  cylinderAngle: ["cylinder"],
  boxFrame: ["box", "cube", "roundedBox"],
  boxFrameX: ["box", "cube", "roundedBox"],
  boxFrameY: ["box", "cube", "roundedBox"],
  boxFrameZ: ["box", "cube", "roundedBox"],
  boxFrameEven: ["box", "cube", "roundedBox"],
  boxFrameInnerOwn: ["box", "cube", "roundedBox"],
  boxFrameInnerRadius: ["box", "cube", "roundedBox"],
  boxFrameInnerEach: ["box", "cube", "roundedBox"],
  boxFrameInnerTop: ["box", "cube", "roundedBox"],
  boxFrameInnerFront: ["box", "cube", "roundedBox"],
  boxFrameInnerSide: ["box", "cube", "roundedBox"],
  torusHollow: ["torus"],
  torusWall: ["torus"],
  dovetailClearance: ["dovetail"],
  skadisClearance: ["skadis"],
  skadisFillet: ["skadis"],
  skadisRound: ["skadis"],
  skadisHookStyle: ["skadis"],
  skadisArm: ["skadis"],
  skadisArmThickness: ["skadis"],
  skadisTip: ["skadis"],
  skadisOpening: ["skadis"],
  skadisForkGap: ["skadis"],
  skadisSnapLock: ["skadis"],
  skadisPart: ["skadis"],
  skadisWall: ["skadis"],
  skadisFloor: ["skadis"],
  skadisCornerRadius: ["skadis"],
  skadisBoard: ["skadis"],
  skadisScrewHoles: ["skadis"],
  skadisLabel: ["skadis"],
  skadisLabelWidth: ["skadis"],
  skadisLabelHeight: ["skadis"],
  skadisLabelThickness: ["skadis"],
  skadisNotchLeft: ["skadis"],
  skadisNotchFront: ["skadis"],
  skadisNotchRight: ["skadis"],
  skadisHookEveryRow: ["skadis"],
  skadisHookMarks: ["skadis"],
  skadisHookCount: ["skadis"],
  skadisNotchWidth: ["skadis"],
  skadisNotchDepth: ["skadis"],
  skadisSlotChamfer: ["skadis"],
  skadisSplitBed: ["skadis"],
  skadisScrewSpacing: ["skadis"],
  skadisScrewSize: ["skadis"],
  skadisDividersX: ["skadis"],
  skadisDividersZ: ["skadis"],
  skadisDividerThickness: ["skadis"],
  skadisDividerHeight: ["skadis"],
  skadisDividerInsert: ["skadis"],
  skadisOpenEdges: ["skadis"],
  skadisRailSlot: ["skadis"],
  skadisBoardPattern: ["skadis"],
  skadisPatternRib: ["skadis"],
  portProfile: ["port"],
  portClearance: ["port"],
  polygonFlat: ["polygon", "roof"],
  polygonRoof: ["polygon", "roof"],
  cornerFillet: ["roundedBox", "polygon", "roof", "port"],
  topBottomFillet: ["roundedBox"],
  bottomFillet: ["roundedBox"],
  roundedBoxQuality: ["roundedBox"],
  bentTubeProfile: ["tube", "bentTube"],
  bentTubeInnerProfile: ["tube", "bentTube"],
  bentTubeSize: ["bentTube"],
  bentTubeProfileWidth: ["bentTube"],
  bentTubeWall: ["bentTube"],
  bentTubeQuality: ["bentTube"],
  bentTubeSegments: ["bentTube"],
  patties: ["patties"],
  vase: ["vase"],
  pictureFrame: ["pictureFrame"],
  windowFrameColumns: ["windowFrame"],
  ladderWidth: ["cagedLadder"],
  ladderRail: ["cagedLadder"],
  ladderRung: ["cagedLadder"],
  ladderRungSpacing: ["cagedLadder"],
  ladderFirstRung: ["cagedLadder"],
  ladderBrackets: ["cagedLadder"],
  ladderBracketSetback: ["cagedLadder"],
  ladderBracketThickness: ["cagedLadder"],
  ladderBracketBottom: ["cagedLadder"],
  ladderBracketTop: ["cagedLadder"],
  ladderCage: ["cagedLadder"],
  ladderCageStart: ["cagedLadder"],
  ladderCageEnd: ["cagedLadder"],
  ladderCageWidth: ["cagedLadder"],
  ladderCageDepth: ["cagedLadder"],
  ladderHoopSpacing: ["cagedLadder"],
  ladderHoopThickness: ["cagedLadder"],
  ladderCageBars: ["cagedLadder"],
  ladderBarThickness: ["cagedLadder"],
  houseRoofType: ["houseRoof"],
  houseRoofPitch: ["houseRoof"],
  houseRoofLowerPitch: ["houseRoof"],
  houseRoofBreak: ["houseRoof"],
  houseRoofHip: ["houseRoof"],
  houseRoofOverhang: ["houseRoof"],
  houseRoofEdge: ["houseRoof"],
  stairsRise: ["entryStairs"],
  stairsRisers: ["entryStairs"],
  stairsWidth: ["entryStairs"],
  stairsTread: ["entryStairs"],
  stairsLanding: ["entryStairs"],
  stairsStyle: ["entryStairs"],
  stairsPlank: ["entryStairs"],
  stairsStringer: ["entryStairs"],
  stairsRailing: ["entryStairs"],
  stairsRailHeight: ["entryStairs"],
  stairsRailThickness: ["entryStairs"],
  marbleTrackType: ["marbleTrack"],
  marbleTrackFloor: ["marbleTrack"],
  marbleTrackMarble: ["marbleTrack"],
  marbleTrackPlay: ["marbleTrack"],
  marbleTrackWall: ["marbleTrack"],
  marbleTrackLength: ["marbleTrack"],
  marbleTrackRadius: ["marbleTrack"],
  marbleTrackAngle: ["marbleTrack"],
  marbleTrackTurn: ["marbleTrack"],
  marbleTrackSlope: ["marbleTrack"],
  marbleTrackSolid: ["marbleTrack"],
  marbleTrackPinHole: ["marbleTrack"],
  towerPart: ["latticeTower"],
  towerPlan: ["latticeTower"],
  towerBracing: ["latticeTower"],
  towerFace: ["latticeTower"],
  towerLeg: ["latticeTower"],
  towerBrace: ["latticeTower"],
  towerHeight: ["latticeTower"],
  towerBay: ["latticeTower"],
  towerEnd: ["latticeTower"],
  towerTaper: ["latticeTower"],
  towerPlate: ["latticeTower"],
  towerMargin: ["latticeTower"],
  towerBolt: ["latticeTower"],
  towerPipe: ["latticeTower"],
  towerPipeWall: ["latticeTower"],
  towerPipeLength: ["latticeTower"],
  towerPin: ["latticeTower"],
  towerPinLength: ["latticeTower"],
  towerPlay: ["latticeTower"],
  towerScale: ["latticeTower"],
  towerMinRod: ["latticeTower"],
  panelScaleType: ["panelScale"],
  panelScaleDiameter: ["panelScale"],
  panelScaleAngle: ["panelScale"],
  panelScaleLength: ["panelScale"],
  panelScaleFrom: ["panelScale"],
  panelScaleTo: ["panelScale"],
  panelScaleSteps: ["panelScale"],
  panelScaleMinor: ["panelScale"],
  panelScaleTickLength: ["panelScale"],
  panelScaleTickWidth: ["panelScale"],
  panelScaleTextSize: ["panelScale"],
  panelScaleNumbers: ["panelScale"],
  panelScaleArc: ["panelScale"],
  panelScaleRotation: ["panelScale"],
  panelScaleLabels: ["panelScale"],
  wheelPreset: ["tyre", "rim"],
  wheelDesignation: ["tyre", "rim"],
  wheelScale: ["tyre", "rim"],
  wheelDiameter: ["tyre", "rim"],
  wheelWidth: ["tyre", "rim"],
  wheelRim: ["tyre", "rim"],
  wheelRimWidth: ["tyre", "rim"],
  wheelFlange: ["tyre", "rim"],
  wheelPlay: ["tyre", "rim"],
  tyreTreadWidth: ["tyre"],
  tyreCrown: ["tyre"],
  tyreShoulder: ["tyre"],
  tyreSidewall: ["tyre"],
  tyreHollow: ["tyre"],
  tyreWall: ["tyre"],
  tyreTread: ["tyre"],
  tyreTreadCount: ["tyre"],
  tyreTreadDepth: ["tyre"],
  tyreGroove: ["tyre"],
  tyreTreadRows: ["tyre"],
  tyreTreadAngle: ["tyre"],
  tyreTreadWrap: ["tyre"],
  tyreTreadFlip: ["tyre"],
  tyreTreadChamfer: ["tyre"],
  tyreRings: ["tyre"],
  tyreRibs: ["tyre"],
  tyreText: ["tyre"],
  tyreTextSize: ["tyre"],
  tyreRelief: ["tyre"],
  tyreInnerSide: ["tyre"],
  rimStyle: ["rim"],
  rimFlange: ["rim"],
  rimWall: ["rim"],
  rimFace: ["rim"],
  rimDish: ["rim"],
  rimCone: ["rim"],
  rimSpokes: ["rim"],
  rimSpokeWidth: ["rim"],
  rimSpokeTaper: ["rim"],
  rimSpokeTwist: ["rim"],
  rimSpokeSplit: ["rim"],
  rimHoles: ["rim"],
  rimHoleSize: ["rim"],
  rimHoleShape: ["rim"],
  rimHub: ["rim"],
  rimHubLength: ["rim"],
  rimBore: ["rim"],
  rimAxle: ["rim"],
  rimAxleSize: ["rim"],
  rimAxleDepth: ["rim"],
  rimAxlePlay: ["rim"],
  rimBolts: ["rim"],
  rimBoltCircle: ["rim"],
  rimBoltSize: ["rim"],
  rimBoltStyle: ["rim"],
  rimCap: ["rim"],
  rimRing: ["rim"],
  rimRingBolts: ["rim"],
  platformLength: ["gratingPlatform"],
  platformWidth: ["gratingPlatform"],
  platformThickness: ["gratingPlatform"],
  platformFrame: ["gratingPlatform"],
  platformGrating: ["gratingPlatform"],
  platformBarsAlong: ["gratingPlatform"],
  platformBar: ["gratingPlatform"],
  platformGap: ["gratingPlatform"],
  platformCrossBar: ["gratingPlatform"],
  platformCrossSpacing: ["gratingPlatform"],
  platformReliefDepth: ["gratingPlatform"],
  platformMinimum: ["gratingPlatform"],
  platformRailFront: ["gratingPlatform"],
  platformRailBack: ["gratingPlatform"],
  platformRailLeft: ["gratingPlatform"],
  platformRailRight: ["gratingPlatform"],
  platformRailHeight: ["gratingPlatform"],
  platformRailThickness: ["gratingPlatform"],
  platformPostSpacing: ["gratingPlatform"],
  platformMidrail: ["gratingPlatform"],
  platformToePlate: ["gratingPlatform"],
  platformToeHeight: ["gratingPlatform"],
  platformOpening: ["gratingPlatform"],
  platformOpeningWidth: ["gratingPlatform"],
  platformOpeningOffset: ["gratingPlatform"],
  brickType: ["brick"],
  brickLength: ["brick"],
  brickWidth: ["brick"],
  brickPlates: ["brick"],
  brickStuds: ["brick"],
  brickHollow: ["brick"],
  brickScale: ["brick"],
  brickPitch: ["brick"],
  brickPlay: ["brick"],
  brickPlayUnder: ["brick"],
  brickPlayPins: ["brick"],
  brickWall: ["brick"],
  brickArm: ["brick"],
  brailleText: ["braille"],
  brailleGrade: ["braille"],
  brailleDotDiameter: ["braille"],
  brailleDotHeight: ["braille"],
  brailleDotSpacing: ["braille"],
  brailleCellSpacing: ["braille"],
  brailleLineSpacing: ["braille"],
  braillePlate: ["braille"],
  braillePlateThickness: ["braille"],
  brailleMargin: ["braille"],
  braillePlateWidth: ["braille"],
  braillePlateDepth: ["braille"],
  windowFrameRows: ["windowFrame"],
  windowFrameBorder: ["windowFrame"],
  windowFrameDivider: ["windowFrame"],
  vesaSpacing: ["vesaPlate"],
  vesaHole: ["vesaPlate"],
  vesaCorner: ["vesaPlate"],
  pipeClampDiameter: ["pipeClamp"],
  pipeClampPlay: ["pipeClamp"],
  pipeClampWall: ["pipeClamp"],
  pipeClampGap: ["pipeClamp"],
  pipeClampEarLength: ["pipeClamp"],
  pipeClampScrewSize: ["pipeClamp"],
  pipeClampSinkHead: ["pipeClamp"],
  pipeClampNutPocket: ["pipeClamp"],
  pipeClampParts: ["pipeClamp"],
  pipeClampSingleEar: ["pipeClamp"],
  pipeClampSpacer: ["pipeClamp"],
  pipeClampSpacerThickness: ["pipeClamp"],
  pipeClampSlots: ["pipeClamp"],
  pipeClampSlotWidth: ["pipeClamp"],
  pipeClampSlotPitch: ["pipeClamp"],
  pipeClampSlotDepth: ["pipeClamp"],
  pipeClampDiameter2: ["pipeClamp"],
  pipeClampScrewRows: ["pipeClamp"],
  text: ["text"],
  font: ["text"],
  textCurved: ["text"],
  textRadius: ["text"],
  textSize: ["text"],
  textInward: ["text"],
  textFlipped: ["text"],
};

// read_scene reports it beside `sides` (Antigravity, round 35): wherever sides is, it can come back.
settingKinds.sidesFollowSize = settingKinds.sides;

/** Diese stehen weiter direkt an den beiden Werkzeugen: oft gebraucht, und die KI sieht das Format. */
export const directSettingKeys = ["sides", "sidesFollowSize", "steps", "text", "font", "threadSize"];

/*
 * Gridfinity hat mehr Einstellungen als jede andere Form: alle zusammen waren rund 50 KB. Antigravity legt eine so
 * grosse Antwort in eine Datei, statt sie der KI zu geben - sie riet dann Namen (28.11.2026). Deshalb kommt zuerst
 * das Grundlegende und die Namen der uebrigen Themen; deren Beschreibungen gibt es auf Nachfrage. Genauso die
 * Einstellungen, die jeder Koerper traegt ("body").
 */
const gridfinityTopicPatterns = {
  compartments: /^gridfinity(Compartment|Divider)/,
  labels: /^gridfinity(Label|CompartmentLabels)/,
  openings: /^gridfinityOpen/,
  overhang: /^gridfinityOverhang/,
  baseplate: /^gridfinity(LargePlate|Swallowtail|Clip|Puzzle|Outline|Padding|HalfCells)/,
};

export const settingTopics = ["body", ...Object.keys(gridfinityTopicPatterns)];

/** Placement, sizing and workflow notes for kinds where plain setting names alone are not enough. */
export const kindNotes = {
  pictureFrame: "Lies flat on its back, face up (top towards -z). Pass fields in the pictureFrame object (on layerling_update_object only the fields given change; box width/depth/height only stretch it). Supports two pictures (pictures: \"joined\" or \"hinge\"), hangers (keyholes) and turnButtons. Too big for the printer bed: split with layerling_split_objects (fitPrinter: true). With a plain outer edge it is an exact body (fillets, chamfers, STEP); a patterned edge makes it a mesh.",
  windowFrame: "The box is the window, lying flat on its back (width = outside width, depth = outside height with top towards -z, height = frame depth). Border and dividers keep their widths when resized.",
  pipeClamp: "Lies flat as it prints: pipe axis vertical (height = clamp width along pipe), screw axis horizontal. Modes via pipeClampParts: onePiece, twoHalves, strap (with pipeClampSingleEar, pipeClampSpacer/pipeClampSpacerThickness), pClip; pipeClampEarLength extends the ears (0 = automatic, not pClip); flexible bore slots via pipeClampSlots and pipeClampSlotWidth/Pitch/Depth.",
  archPart: "Building parts for model houses (62 parts in 9 styles via archPartModel). archPartWidth and archPartHeight build the part anew; box width/depth/height only stretch it. archPartScale is the model scale behind 1: (45 O as catalogue default, 87 H0, 120 TT, 160 N) and scales sizes along. Lies on its back (mount): set onto the wall or roof with layerling_place_on_face, then texture the wall with layerling_texture_surface so bricks, stones and boards end cleanly round it (archPartSmoothTexture). archPartTextBothSides: true puts sign text on both sides. The opening behind it (light, dormer, flue) is laid beside it in the editor with Add the cutout; group that hole with the wall. layerling_separate_parts splits it into one part per colour.",
  vase: "A plain round vase (circle section, no pattern, straight rim and foot, no drain holes, open wall, lid, lamp, plug-in or moulded legs, or wall rail) is an exact body of revolution. Any other vase is a mesh: edge treatments cannot work on it, so round its rim and foot with rimEdge/baseEdge instead.",
  patties: "An exact body (fillets, chamfers, holes, STEP export); very large patterns stay a mesh.",
  sketch: "Open lines with stroke take stroke.side (\"left\" or \"right\", seen in the direction the line was drawn; omit or null for centred) to put the full width on one side so the drawn line is an edge of the body. Closed outlines use stroke.align.",
  turningKnob: "Prints upright without supports: the grip stands on the plate at y = 0 and the collar (workpiece side) is on top. Grip forms: star, wing, pointer, fluted; centre types: hex, insert, shaft (bore forms: round, d, doubleD, spline), round, none.",
  shelfConnector: "Connector for shelf boards (types: corner, t, cross, straight, corner3d). Configure board thickness per arm, grip depth, wall/base thickness, brace (none, straight, rounded) and screw holes via its settings.",
  pipeFitting: "Pipe fitting (types: elbow, coupler, tee, wye) with socket or spigot ends. Configure angle, bend radius, curved branch (pipeFittingCurvedBranch, tee and wye), middle length (pipeFittingMiddleLength, coupler), centre to opening (pipeFittingEndACentre and pipeFittingEndBCentre, elbow), wall thickness and clearance, and per end the connection, diameter and length, via its settings.",
  latticeTower: "Antenna mast parts (`towerPart`: section, top, basePlate, topPlate). Place stacked parts at the same x and z, each at the elevation of the leg ends below.",
  gemstone: "Six classic cuts (round, emerald, princess, pear, marquise, cabochon) standing upright from y = 0 to height. gemFlatBack is on by default (flat underside at the girdle for glueing/printing without supports; turn off for a pointed pavilion).",
  tyre: "A tyre for model vehicles, lying flat with the axle up. Start from a preset (wheelPreset) or a real size (wheelDesignation with wheelScale), then change cross-section, tread and sidewall. It fits the rim with the same wheel* sizes; wheelCompanion: true makes that rim with it. An exact body up to 600 blocks and 16 letters, a mesh beyond.",
  rim: "A rim for model vehicles, lying flat with its front up. It carries the tyre with the same wheel* sizes (wheelCompanion: true makes that tyre with it). Spokes or a disc, hub, bolt circle, centre hole and a seat for the axle. An exact body.",
  panelScale: "Graduated ticks and upright numbers for front panels (`panelScaleType`: dial around a rotary knob, or linear beside a slider/fader) with no base plate; set `hole: true` to recess/engrave into a panel.",
  egg: "Egg in one piece (`whole`, `crack`) or two hollow halves/shells (`screw`, `slip`, `click`, `hinge`, `broken`) laid side by side ready to print. Set `eggOpenWall: true` on hollow halves or broken shells for a see-through Voronoi wall (turns `eggPointedCeiling` off unless set explicitly).",
  cone: "width and depth are the bottom circle's diameter (2 * baseRadius); setting baseRadius updates width and depth to 2 * baseRadius (unless a distinct depth is given for an oval base), and setting width updates baseRadius to width / 2. With baseRadius: 0 the cone stands on its tip and width and depth follow 2 * topRadius. When topRadius is larger than baseRadius (with baseRadius > 0), width and depth still count the bottom circle.",
};

const topicsOf = (key) => Object.entries(gridfinityTopicPatterns).filter(([, pattern]) => pattern.test(key)).map(([topic]) => topic);

/** Die Beschreibungen zu den angefragten Formen und Themen: jede Einstellung einmal, dazu je Form die Namen. */
export function lookupShapeSettings(schema, allKinds, requested, requestedTopics) {
  const list = (value) => (Array.isArray(value) ? value : typeof value === "string" ? [value] : []);
  const kinds = list(requested);
  const unknown = kinds.filter((kind) => !allKinds.includes(kind));
  if (!kinds.length || unknown.length) {
    throw new Error(`${unknown.length ? `Unknown kind: ${unknown.join(", ")}. ` : "Give kinds, a list of shape kinds. "}Kinds: ${allKinds.join(", ")}`);
  }
  const topics = list(requestedTopics);
  const wrong = topics.filter((topic) => !settingTopics.includes(topic));
  if (wrong.length) throw new Error(`Unknown topic: ${wrong.join(", ")}. Topics: ${settingTopics.join(", ")}`);
  const names = new Set();
  const perKind = {};
  const more = {};
  for (const kind of kinds) {
    const own = Object.keys(schema).filter((key) => settingKinds[key]?.includes(kind));
    perKind[kind] = own;
    for (const key of own) {
      const within = kind === "gridfinity" ? topicsOf(key) : [];
      if (!within.length || within.some((topic) => topics.includes(topic))) names.add(key);
      else for (const topic of within) (more[topic] ??= []).push(key);
    }
  }
  const anyBody = bodySettingKeys.filter((key) => key in schema);
  if (topics.includes("body")) anyBody.forEach((key) => names.add(key));
  const notes = Object.fromEntries(kinds.filter((kind) => kind in kindNotes).map((kind) => [kind, kindNotes[kind]]));
  return {
    kinds: perKind,
    ...(Object.keys(notes).length ? { notes } : {}),
    ...(Object.keys(more).length ? { moreTopics: more, moreHint: `For the descriptions of these, call again with the same kinds and topics, e.g. topics: ["${Object.keys(more)[0]}"].` } : {}),
    anyBody,
    ...(topics.includes("body") ? {} : { anyBodyHint: 'Taper, twist, lean and slope of any body; their descriptions with topics: ["body"].' }),
    settings: Object.fromEntries([...names].map((key) => [key, schema[key]])),
    use: "Pass these in the settings object of layerling_create_shape or layerling_update_object.",
  };
}

const words = (name) => String(name).split(/(?=[A-Z])|[_-]/).map((word) => word.toLowerCase().replace(/s$/, "")).filter(Boolean);

/** Die Namen, die einem erfundenen am naechsten kommen: nach gemeinsamen Wortteilen, hoechstens drei. */
export function similarSettingNames(wanted, names) {
  const asked = new Set(words(wanted));
  // Der Name der Form ("gridfinity") steht in fast allen und sagt nichts.
  asked.delete("gridfinity");
  return names
    .map((name) => {
      const have = words(name).filter((word) => word !== "gridfinity");
      const shared = have.filter((word) => asked.has(word)).length;
      return { name, score: shared ? shared / (asked.size + have.length - shared) : 0 };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length)
    .slice(0, 3)
    .map((entry) => entry.name);
}

/** Read-only status markers that read_scene reports inside settings: accepted on round-trip and stripped before sending. */
const readOnlySettingKeys = new Set([
  "pictureFrameHangersNoRoom",
  "pictureFrameHingeNoRoom",
  "pictureFrameTurnButtons",
  "pictureFrameTurnButtonsNoRoom",
]);

/** Die Namen im settings-Objekt, die es weder als Einstellung noch als Angabe des Werkzeugs gibt. */
export function unknownShapeSettings(args, { schema, toolProperties }) {
  const settings = parsedSettings(args);
  return settings ? Object.keys(settings).filter((key) => !(key in schema) && !(key in toolProperties) && !readOnlySettingKeys.has(key)) : [];
}

function parsedSettings(args) {
  let settings = args?.settings;
  if (settings === undefined || settings === null) return null;
  if (typeof settings === "string") {
    try {
      settings = JSON.parse(settings);
    } catch {
      throw new Error("settings must be an object, or its JSON text");
    }
  }
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error("settings must be an object of setting names and values");
  return settings;
}

/** Words an older design still has and an answer still names, though none is made anew (brick.ts, BRICK_LEGACY_TYPES). */
const olderSettingWords = { brickType: ["axle", "pin", "beam", "crank"] };
/** Another word for a listed one: the interface says "Counterclockwise" (Discussion #3055), the design keeps "anticlockwise". */
const sameSettingWords = new Map([["ratchetDirection counterclockwise", "anticlockwise"]]);
/** The editor answers a size it does not know itself, and reads some written another way. */
const wordsTheEditorChecks = new Set(["threadSize", "washer"]);

/**
 * The settings as the editor reads them: a word from a list as the list writes it, a number or a yes or no sent as text
 * as what it is. What is none of it is refused: the editor passed it over, so `eggParts: "halves"` made a whole egg and
 * `topRadius: "5"` left the cone as it was, and the answer said done (audit gp34-77).
 */
function withReadableValues(args, schema) {
  const read = {};
  const refuse = (key, wanted, value) => {
    throw new Error(`${key} must be ${wanted}, not ${JSON.stringify(value)}. Nothing was changed.`);
  };
  for (const [key, value] of Object.entries(args)) {
    const setting = Object.hasOwn(schema, key) ? schema[key] : undefined;
    if (!setting || wordsTheEditorChecks.has(key) || value === undefined || value === null || value === "") continue;
    const text = String(value).trim();
    const kind = setting.type ?? (Array.isArray(setting.anyOf) && setting.anyOf.every((branch) => branch.type === "number" || branch.type === "integer" || branch.type === "boolean" || branch.type === "null")
      ? setting.anyOf.find((branch) => branch.type && branch.type !== "null")?.type
      : undefined);
    if (setting.enum) {
      const word = [...setting.enum, ...(olderSettingWords[key] ?? [])].find((entry) => String(entry).toLowerCase() === text.toLowerCase()) ?? sameSettingWords.get(`${key} ${text.toLowerCase()}`);
      if (word === undefined) refuse(key, `one of ${setting.enum.join(", ")}`, value);
      if (word !== value) read[key] = word;
    } else if (kind === "number" || kind === "integer") {
      if (typeof value === "number") {
        if (!Number.isFinite(value)) refuse(key, "a number", value);
      } else if (typeof value === "string") {
        const number = text === "" ? NaN : Number(text);
        if (!Number.isFinite(number)) refuse(key, "a number", value);
        read[key] = number;
      } else {
        refuse(key, "a number", value);
      }
    } else if (kind === "boolean") {
      if (typeof value === "boolean") continue;
      if (typeof value === "string") {
        if (!/^(true|false)$/i.test(text)) refuse(key, "true or false", value);
        read[key] = text.toLowerCase() === "true";
      } else {
        refuse(key, "true or false", value);
      }
    }
  }
  return Object.keys(read).length ? { ...args, ...read } : args;
}

/**
 * Legt das `settings`-Objekt flach neben die uebrigen Angaben, so wie der Editor sie liest. Steht ein Name beides
 * Mal da, gilt die direkte Angabe. Ein unbekannter Name ist ein Fehler, der aehnliche und die Namen der Form nennt,
 * damit die KI sich verbessern kann; ein bekannter, den die Form nicht hat, geht durch und bleibt wie bisher ohne
 * Wirkung.
 */
export function flattenShapeSettings(args, { schema, toolProperties, kind }) {
  if (!args || args.settings === undefined || args.settings === null) return withReadableValues(args || {}, schema);
  const { settings: _given, ...flat } = args;
  const settings = parsedSettings(args);
  const unknown = unknownShapeSettings(args, { schema, toolProperties });
  if (unknown.length) {
    // Die der Form zuerst: Dort sucht die KI.
    const own = kind ? Object.keys(schema).filter((key) => settingKinds[key]?.includes(kind)) : [];
    const candidates = kind ? [...own, ...bodySettingKeys] : Object.keys(schema);
    const suggestions = unknown
      .map((key) => [key, similarSettingNames(key, candidates)])
      .filter(([, similar]) => similar.length)
      .slice(0, 8)
      .map(([key, similar]) => `${key} -> ${similar.join(" or ")}`);
    throw new Error(
      `Unknown setting: ${unknown.join(", ")}. ${suggestions.length ? `Similar: ${suggestions.join("; ")}. ` : ""}` +
      `${kind ? `Settings of ${kind}: ${own.join(", ") || "none of its own"}; of any body: ${bodySettingKeys.join(", ")}. ` : ""}` +
      `Do not guess: layerling_shape_settings describes them. Nothing was changed.`,
    );
  }
  // A side count read back beside sidesFollowSize: true is only the number drawn at this size, not a fixed one;
  // sent back, it must not pin the count (Antigravity, round 35). A sides given directly fixes it and wins.
  const given = { ...settings };
  for (const key of readOnlySettingKeys) delete given[key];
  if (flat.sides !== undefined) delete given.sidesFollowSize;
  else {
    // Only the yes is read here, and what is given directly counts before what stands in settings.
    const follow = flat.sidesFollowSize ?? given.sidesFollowSize;
    if (follow !== undefined && withReadableValues({ sidesFollowSize: follow }, schema).sidesFollowSize === true) delete given.sides;
  }
  return withReadableValues({ ...given, ...flat }, schema);
}
