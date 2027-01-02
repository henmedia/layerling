export type ShapeKind =
  | "box"
  | "roundedBox"
  | "cylinder"
  | "slot"
  | "ellipse"
  | "sphere"
  | "sketch"
  | "scribble"
  | "cone"
  | "pyramid"
  | "trapezohedron"
  | "roof"
  | "text"
  | "roundRoof"
  | "halfSphere"
  | "paraboloid"
  | "curvedCone"
  | "shapedCylinder"
  | "head"
  | "egg"
  | "screwBoss"
  | "snapFit"
  | "latch"
  | "rib"
  | "torus"
  | "tube"
  | "bentTube"
  | "pipeFitting"
  | "star"
  | "heart"
  | "crescent"
  | "sector"
  | "gear"
  | "hirth"
  | "pulley"
  | "bearing"
  | "patties"
  | "honeycomb"
  | "hinge"
  | "knurl"
  | "dovetail"
  | "skadis"
  | "counterbore"
  | "countersink"
  | "doubleCountersink"
  | "finishingWasher"
  | "turningKnob"
  | "shelfConnector"
  | "teardrop"
  | "keyhole"
  | "arrow"
  | "port"
  | "loft"
  | "vase"
  | "thread"
  | "spring"
  | "gridfinity"
  | "ring"
  | "wedge"
  | "cove"
  | "profileBar"
  | "corrugatedSheet"
  | "gemstone"
  | "polygon"
  | "icosahedron"
  | "ruler"
  | "archPart"
  | "pictureFrame"
  | "lithophane"
  | "lithophaneStand"
  | "windowFrame"
  | "vesaPlate"
  | "pipeClamp"
  | "cagedLadder"
  | "entryStairs"
  | "houseRoof"
  | "marbleTrack"
  | "gratingPlatform"
  | "latticeTower"
  | "panelScale"
  | "tyre"
  | "rim"
  | "brick"
  | "braille"
  | "mesh";

/** Outline of a port opening (portGeometry.ts): rounded corners, or the lower corners cut as on these sockets. */
export type PortProfile = "rounded" | "hdmi" | "miniHdmi" | "microHdmi" | "displayPort" | "miniDisplayPort" | "xt60" | "xt30" | "mt60" | "dsub9";

/** Cross-section of a bent tube; the inner one may also be "none" for a solid tube. */
export type BentTubeProfile = "round" | "square" | "hexagon" | "octagon" | "rectangle" | "uChannel";
export type BentTubeInnerProfile = Exclude<BentTubeProfile, "rectangle" | "uChannel"> | "none";
/**
 * Bent tube with the U channel profile (Discussion #2929): this tube is the snap-on lid of the channel `of`, laid
 * upside down for printing; it follows that channel's settings. `play` is the gap in mm between the lid's hooks and
 * the channel's ridges. A lid copied without its channel has no `of`: it stays as it is. With `own` it is still that
 * channel's lid but does not follow it: it has a length and settings of its own and stays when the channel goes.
 */
export type BentTubeLid = { of?: string; play: number; own?: true };

/**
 * A profile bar that fills a slot of a slotted one down to its floor (lib/profileBarFill): `of` is that bar's id while it
 * follows it, `play` the gap on every side in mm, `bar` the section whose slot it fills, so it stands without the bar too.
 * With `snap` it is a strip that snaps in behind the slot's lips and comes out again, and `snap` how far it reaches behind
 * each of them in mm.
 */
export type ProfileBarFill = { of?: string; play: number; snap?: number; bar: { width: number; height: number; double?: boolean; web: number; flange: number; slot: number } };

/**
 * One link of a bent tube: a straight run of `length`, then a circular bend of
 * `bendAngle` degrees around a centre line radius of `bendRadius`. `roll`
 * turns the plane of this bend about the running direction, in degrees,
 * relative to the previous bend.
 */
export type BentTubeSegment = {
  length: number;
  bendAngle: number;
  bendRadius: number;
  roll: number;
};

export type PulleyGroove = "gt2" | "htd3" | "htd5" | "htd8" | "t5" | "at5" | "v" | "round";
export type PulleyBearing = "none" | "623" | "625" | "688" | "608" | "6001";

export type ShapeAsset = {
  id: string;
  name: string;
  src: string;
  kind: ShapeKind;
  color: string;
  hole?: boolean;
};

export type ProjectAssetSourceFormat = "stl" | "obj" | "svg" | "step" | "3mf";

export type ProjectAsset = {
  id: string;
  name: string;
  mediaType: string;
  sourceFormat: ProjectAssetSourceFormat;
  bytes: Uint8Array;
  byteLength: number;
  sha256: string;
};

/**
 * A file kept with a design - its instructions, a parts list - and saved, shared and backed up
 * with it (#820). Not part of the undo history. `mediaType` comes from the content check of
 * `projectAttachments.ts`, never from the browser.
 */
export type ProjectAttachment = {
  id: string;
  name: string;
  mediaType: string;
  bytes: Uint8Array;
  byteLength: number;
  sha256: string;
};

/**
 * A snap step of the user's own: a measure with a name, such as the 19.05 mm
 * one key takes up on a keyboard. The snap menu offers it whole, halved and
 * quartered.
 */
/** `wholeOnly` offers just the measure itself in the snap menu, not its half and quarter as well. */
export type CustomSnapGrid = { name: string; size: number; wholeOnly?: boolean };
/** "custom:<size in mm>:<divisor>" - the step is the size divided by the divisor, so it needs no lookup. */
export type CustomSnapGridSize = `custom:${number}:${number}`;
export type GridSize = "Off" | "0.1 mm" | "0.25 mm" | "0.5 mm" | "1.0 mm" | "2.0 mm" | "5.0 mm" | "1/64 in" | "1/32 in" | "1/16 in" | "1/8 in" | "1/4 in" | "1/2 in" | "1 in" | "Brick" | CustomSnapGridSize;
export type MeasurementAccuracy = 1 | 2 | 3;
export type HistoryRetentionLimit = "unlimited" | number;

export type ShapeCustomization = {
  /** Building part: the model scale a new one starts in, as the number behind "1:" (lib/archPartScaleMemory.ts). */
  archPartScale?: number;
  /** The colour a new shape of this kind starts with ("#rrggbb"); the app's own colour of the kind when absent. */
  color?: string;
  width?: number;
  depth?: number;
  height?: number;
  maxDimension?: number;
  cornerFillet?: number;
  /** Polygon: a flat side faces the front instead of a corner, so an octagon measures from flat to flat (Discussion #1787). */
  polygonFlat?: boolean;
  /** Polygon: the Roof of the shape library (#1931), three sides for good; its panel offers no side count and no flat side. */
  polygonRoof?: boolean;
  /** Rounded box with flat top and bottom: an own radius for each corner (back left, back right, front right, front left); wins over cornerFillet. */
  cornerFillets?: [number, number, number, number];
  topBottomFillet?: number;
  /** Rounded box only: the bottom edge on its own; left out, the bottom takes the top's radius. */
  bottomFillet?: number;
  roundedBoxQuality?: number;
  steps?: number;
  sides?: number;
  bevel?: number;
  segments?: number;
  topRadius?: number;
  baseRadius?: number;
  /** Curved cone (#1211): the top's diameter as a share of the bottom's, 0 to 1. */
  curvedConeTop?: number;
  /** Curved cone: how far the side bends, -1 inward (a trumpet) to 1 outward (a dome). */
  curvedConeBend?: number;
  /** Trapezohedron (#3182): how much of the top tip is cut flat, in percent (0 = tip, 100 = belt corners). */
  trapezohedronTopFlat?: number;
  /** Trapezohedron (#3182): how much of the bottom tip is cut flat, in percent (0 = tip, 100 = belt corners). */
  trapezohedronBottomFlat?: number;
  /** Shaped cylinder (shapedCylinder.ts): how far the top bulges out in the middle, mm; negative dishes it in. */
  shapedTop?: number;
  /** Shaped cylinder: the same for the bottom, outwards positive; read only while shapedBottomMode is "own". */
  shapedBottom?: number;
  /** Shaped cylinder: the bottom by itself (absent), in the same curve as the top ("follow") or its mirror image ("mirror"). */
  shapedBottomMode?: "own" | "follow" | "mirror";
  /** Shaped cylinder: the rounding of the upper and of the lower rim, mm; of the opening's rims too. */
  shapedTopRim?: number;
  shapedBottomRim?: number;
  /** Shaped cylinder: the wall round an opening through the middle, mm; absent or 0 is solid. */
  shapedWall?: number;
  /** Shaped cylinder, seen from above: the back's curve, 100 round, 0 straight, down to -100 pushed in. */
  shapedSide?: number;
  /** Shaped cylinder: where it is widest, in per cent of the length from the back (20 to 80, 50 in the middle). */
  shapedWidest?: number;
  /** Shaped cylinder: how full the outline's curves are, 0 an ellipse to 100. */
  shapedFullness?: number;
  /** Turning knob (turningKnob.ts, Discussion #3116): grip style. */
  turningKnobGrip?: "star" | "wing" | "pointer" | "fluted";
  /** Turning knob: outer diameter for star and fluted grips, mm. */
  turningKnobDiameter?: number;
  /** Turning knob: lobe count for star grip (3 to 12). */
  turningKnobLobes?: number;
  /** Turning knob: notch depth from outer radius for star grip, mm. */
  turningKnobNotchDepth?: number;
  /** Turning knob: convex tip arc radius for star grip, mm. */
  turningKnobTipRadius?: number;
  /** Turning knob: overall length for wing and pointer grips, mm. */
  turningKnobLength?: number;
  /** Turning knob: hub diameter for wing and pointer grips, mm. */
  turningKnobHubDiameter?: number;
  /** Turning knob: arm width at the hub for wing and pointer grips, mm. */
  turningKnobArmWidth?: number;
  /** Turning knob: arm width at the tip for wing and pointer grips, mm. */
  turningKnobArmTipWidth?: number;
  /** Turning knob: flute count for fluted grip (12 to 60). */
  turningKnobFlutes?: number;
  /** Turning knob: flute depth for fluted grip, mm. */
  turningKnobFluteDepth?: number;
  /** Turning knob: collar height on top of the grip, mm (0 = none). */
  turningKnobCollarHeight?: number;
  /** Turning knob: collar diameter, mm. */
  turningKnobCollarDiameter?: number;
  /** Turning knob: 45-degree chamfer on both ends of the grip, mm (0 = none). */
  turningKnobChamfer?: number;
  /** Turning knob: centre hardware type. */
  turningKnobCenter?: "hex" | "insert" | "shaft" | "round" | "none";
  /** Turning knob: metric hex size (M3..M20) or "custom". */
  turningKnobHexSize?: "M3" | "M3.5" | "M4" | "M5" | "M6" | "M8" | "M10" | "M12" | "M14" | "M16" | "M20" | "custom";
  /** Turning knob: custom hex width across flats, mm. */
  turningKnobHexAcrossFlats?: number;
  /** Turning knob: custom hex through clearance hole diameter, mm. */
  turningKnobHexHoleDiameter?: number;
  /** Turning knob: hex pocket depth, mm. */
  turningKnobPocketDepth?: number;
  /** Turning knob: which side the hex pocket opens on ("grip" or "collar"). */
  turningKnobPocketSide?: "grip" | "collar";
  /** Turning knob: print clearance added to hex across-flats, mm. */
  turningKnobPocketRoom?: number;
  /** Turning knob: heat-set insert preset name or "custom". */
  turningKnobInsertSize?: string;
  /** Turning knob: custom insert hole diameter, mm. */
  turningKnobInsertDiameter?: number;
  /** Turning knob: custom insert length, mm. */
  turningKnobInsertLength?: number;
  /** Turning knob: blind hole depth for shaft and round centres, mm (0 = through). */
  turningKnobHoleDepth?: number;
  /** Shelf connector (shelfConnector.ts, Discussion #3181): layout type. */
  shelfConnectorType?: "corner" | "t" | "cross" | "straight" | "corner3d";
  /** Shelf connector: common board thickness, mm. */
  shelfConnectorBoardThickness?: number;
  /** Shelf connector: whether each arm has its own board thickness. */
  shelfConnectorPerArm?: boolean;
  /** Shelf connector: board thickness of the right (+X) arm, mm. */
  shelfConnectorBoardRight?: number;
  /** Shelf connector: board thickness of the left (-X) arm, mm. */
  shelfConnectorBoardLeft?: number;
  /** Shelf connector: board thickness of the front (+Z) arm, mm. */
  shelfConnectorBoardFront?: number;
  /** Shelf connector: board thickness of the back (-Z) arm or 3D corner back board, mm. */
  shelfConnectorBoardBack?: number;
  /** Shelf connector (3D corner): board thickness of the bottom board, mm. */
  shelfConnectorBoardBottom?: number;
  /** Shelf connector (3D corner): board thickness of the side board, mm. */
  shelfConnectorBoardSide?: number;
  /** Shelf connector: alignment when opposite arms differ in thickness. */
  shelfConnectorAlign?: "centered" | "flush";
  /** Shelf connector: total extra width added to each channel (channel = board + clearance), mm. */
  shelfConnectorClearance?: number;
  /** Shelf connector: how far each arm extends from the edge of the node (or pocket back wall on 3D corner) to the open end, mm. */
  shelfConnectorArmLength?: number;
  /** Shelf connector: depth of the U-channel above the base, mm. */
  shelfConnectorGripDepth?: number;
  /** Shelf connector: side wall thickness (or plate wall thickness on 3D corner), mm. */
  shelfConnectorWall?: number;
  /** Shelf connector: closed base thickness on the build plate, mm. */
  shelfConnectorBase?: number;
  /** Shelf connector: inner corner brace (flat types) or free far-corner treatment (3D corner). */
  shelfConnectorBrace?: "none" | "straight" | "rounded";
  /** Shelf connector: inner corner brace size / far-corner bevel or fillet size, mm. */
  shelfConnectorBraceSize?: number;
  /** Shelf connector: screw hole through the base into each board's end edge. */
  shelfConnectorBaseScrews?: boolean;
  /** Shelf connector: screw hole through both walls/plates into the board faces. */
  shelfConnectorSideScrews?: boolean;
  shelfConnectorCountersinkInside?: boolean;
  /** Shelf connector: screw clearance hole diameter, mm. */
  shelfConnectorScrewHole?: number;
  /** Shelf connector: screw countersink head diameter, mm (equal to hole = no countersink). */
  shelfConnectorScrewHead?: number;
  /** Shelf connector (3D corner): stand tilted on the cut corner foot so it prints without supports (default true). */
  shelfConnectorStandOnCorner?: boolean;
  /** Pipe fitting (pipeFittingPlan.ts, Discussion #3212, #3231, #3333): fitting type. */
  pipeFittingType?: "elbow" | "coupler" | "tee" | "wye" | "cross" | "doubleWye" | "doubleElbow";
  /** Pipe fitting (tee & wye, Discussion #3230): curve the branch smoothly out of the run instead of joining straight. */
  pipeFittingCurvedBranch?: boolean;
  /** Pipe fitting: bend angle (elbow 15..180 deg, doubleElbow 60..90 deg) or branch angle (wye/doubleWye 30..60 deg, curved wye 60..90 deg). */
  pipeFittingAngle?: number;
  /** Pipe fitting (elbow, doubleElbow, or tee/wye with curved branch): bend radius on the centre line, mm. */
  pipeFittingBendRadius?: number;
  /** Pipe fitting (coupler, Discussion #3231): straight piece between the two ends' cones, 0..200 mm (default 0). */
  pipeFittingMiddleLength?: number;
  /** Pipe fitting: uniform wall thickness measured square to the wall, mm. */
  pipeFittingWall?: number;
  /** Pipe fitting: fit clearance per side for all ends, mm. */
  pipeFittingClearance?: number;
  /** Pipe fitting: end A (bottom, upright) connection type. */
  pipeFittingEndAConnection?: "socket" | "spigot";
  /** Pipe fitting: end A nominal pipe diameter (OD for socket, ID for spigot), mm. */
  pipeFittingEndADiameter?: number;
  /** Pipe fitting: end A socket depth or spigot reach, mm. */
  pipeFittingEndALength?: number;
  /** Pipe fitting (elbow, Discussion #3212): from the centre of the bend to end A's opening, mm; unset = as short as it goes. */
  pipeFittingEndACentre?: number;
  /** Pipe fitting: end B (elbow/doubleElbow right outlet / coupler, tee, wye, cross & doubleWye top) connection type. */
  pipeFittingEndBConnection?: "socket" | "spigot";
  /** Pipe fitting: end B nominal pipe diameter, mm. */
  pipeFittingEndBDiameter?: number;
  /** Pipe fitting: end B socket depth or spigot reach, mm. */
  pipeFittingEndBLength?: number;
  /** Pipe fitting (elbow, Discussion #3212): from the centre of the bend to end B's opening, mm; unset = as short as it goes. */
  pipeFittingEndBCentre?: number;
  /** Pipe fitting (tee, wye, cross, doubleWye branch / doubleElbow left outlet): end C connection type. */
  pipeFittingEndCConnection?: "socket" | "spigot";
  /** Pipe fitting (tee, wye, cross, doubleWye, doubleElbow): end C nominal pipe diameter, mm. */
  pipeFittingEndCDiameter?: number;
  /** Pipe fitting (tee, wye, cross, doubleWye, doubleElbow): end C socket depth or spigot reach, mm. */
  pipeFittingEndCLength?: number;
  /** Pipe fitting (cross & doubleWye): end D (left branch) connection type. */
  pipeFittingEndDConnection?: "socket" | "spigot";
  /** Pipe fitting (cross & doubleWye): end D nominal pipe diameter, mm. */
  pipeFittingEndDDiameter?: number;
  /** Pipe fitting (cross & doubleWye): end D socket depth or spigot reach, mm. */
  pipeFittingEndDLength?: number;
  /** Arrow (Discussion #2961): straight, or curved round a circle. */
  arrowStyle?: "straight" | "curved";
  /** Arrow: the width of the shaft, mm. */
  arrowShaft?: number;
  /** Arrow: the length of the head, mm (along the arc when curved). */
  arrowHead?: number;
  /** Curved arrow: the width of the head, mm; a straight one's head is as wide as its box. */
  arrowHeadWidth?: number;
  /** Curved arrow: how many degrees of the circle it covers, tip to tip. */
  arrowAngle?: number;
  /** Arrow: a head at both ends. */
  arrowDouble?: boolean;
  /** Curved arrow: runs anticlockwise, seen from above, instead of clockwise. */
  arrowReverse?: boolean;
  /** Keyhole (Discussion #2788): the width of the slot for the screw's shank, mm. */
  keyholeShank?: number;
  /** Keyhole: the thickness of the lip the screw's head hooks behind, mm. */
  keyholeLip?: number;
  /** Head (Discussion #2744): how far the brow line lies below the top, as a share of the height. */
  headCrown?: number;
  /** Head: the width at the cheeks as a share of the width at the brow. */
  headJaw?: number;
  /** Head: the neck opening as a share of the width. */
  headNeck?: number;
  /** Head: a flat top's diameter as a share of the width; 0 is a round dome. */
  headTop?: number;
  /**
   * Head (Discussion #2833): the neck rises straight up from the opening before it widens to the jaw, so Neck width is the
   * narrowest width of the head. Every new head has it; a head saved before keeps its earlier curve, which narrowed
   * below the jaw past the opening.
   */
  headNeckStraight?: boolean;
  /** Egg (Discussion #3018): one body, plain or with a jagged crack round it; broken along that crack into two shells; or two halves that screw, slip or click together. */
  eggParts?: "whole" | "crack" | "broken" | "screw" | "slip" | "click" | "hinge";
  /** Egg: the closed egg's width and height, mm; its box follows from them. */
  eggWidth?: number;
  eggHeight?: number;
  /** Egg: how high the widest point lies, as a share of the height. */
  eggWidest?: number;
  /** Egg: a flat base's diameter as a share of the width, 0 for none. */
  eggBase?: number;
  /** Egg: the hole for a string through the tip, mm, 0 for none. */
  eggHole?: number;
  /** Egg in halves: the wall, the room per side, the neck's length and the thread's pitch, mm. */
  eggWall?: number;
  eggPointedCeiling?: boolean;
  eggGap?: number;
  eggNeck?: number;
  eggPitch?: number;
  eggBead?: number;
  /** Egg in halves or broken shells: Voronoi open wall settings (eggOpenWall.ts). */
  eggOpenWall?: boolean;
  eggOpenWallCell?: number;
  eggOpenWallWeb?: number;
  eggOpenWallSeed?: number;
  eggOpenWallSupportFree?: boolean;
  /** Version gate for new eggs, whose hollow halves and shells have a ceiling of 45 degrees, no level step above the socket and steeper cell tops; missing on older saved designs so released eggs keep their body. */
  eggV2?: true;
  /** Egg with a crack: how many teeth it has round the egg, how high they are and how high its middle lies, both as shares of the height. */
  eggTeeth?: number;
  eggToothHeight?: number;
  eggCrackAt?: number;
  /** Egg in one piece with a crack: the groove's width and depth, mm. */
  eggCrackWidth?: number;
  eggCrackDepth?: number;
  /** Screw boss: what goes into its hole - a heat-set insert, a self-tapping screw, or a hole of one's own. */
  screwBossFastener?: "insert" | "selfTapping" | "custom";
  /** Screw boss: the size from its list (M3, #4-40, ST2.9 ...); the hole follows it unless typed in. */
  screwBossSize?: string;
  /** Screw boss: the hole's diameter and depth in mm, when typed in. */
  screwBossHole?: number;
  screwBossHoleDepth?: number;
  /** Screw boss: the post's outer diameter in mm (the footprint may be wider for the gussets). */
  screwBossDiameter?: number;
  /** Screw boss: how many gussets brace it (0 to 6), how high they reach and how thick they are, in mm. */
  screwBossGussets?: number;
  screwBossGussetHeight?: number;
  screwBossGussetThickness?: number;
  /** Snap-fit: the hook and its catch together, or one of them. */
  snapFitPart?: "both" | "hook" | "catch";
  /** Snap-fit: the arm's thickness, the barb's undercut and the clearance to the catch, in mm. */
  snapFitThickness?: number;
  snapFitUndercut?: number;
  snapFitClearance?: number;
  /** Snap-fit: the barb's entry angle and the angle of the face that holds, in degrees from the direction it goes in. */
  snapFitLeadAngle?: number;
  snapFitRetainAngle?: number;
  /** Snap-fit: the foot's thickness under the arm in mm (0: no foot). */
  snapFitFoot?: number;
  /** Latch: the pins and the clip together, the pins alone or the clip alone (Discussion #2063). */
  latchPart?: "both" | "pins" | "clip";
  /** Latch: the clip's width, how hard it grips its pins and how far apart the pins are, in mm. */
  latchWidth?: number;
  latchGrip?: number;
  latchSpacing?: number;
  /** Latch: the pins alone fill their box; a design saved before this keeps the box with the clip's room in it. */
  latchPinsFitBox?: boolean;
  /** Rib: a straight rib or a gusset, and a straight rib's top. */
  ribStyle?: "straight" | "gusset";
  ribTop?: "flat" | "round" | "chamfer";
  /** Rib: a thin, wider plate under it (Discussion #1307); missing means none. With it the depth is the foot's width. */
  ribFoot?: boolean;
  /** Rib on its foot: the rib's own thickness, and the foot's thickness from the bottom, in mm. */
  ribThickness?: number;
  ribFootThickness?: number;
  /** Rib on its foot: square (missing) or an ellipse seen from above; on an oval foot the width is the foot's length. */
  ribFootShape?: "square" | "oval";
  topWidth?: number;
  topDepth?: number;
  teeth?: number;
  toothSize?: number;
  toothWidth?: number;
  centerHoleSize?: number;
  /** The centre hole's form on a pulley, gear or Hirth joint (Discussion #2436, shaftBore.ts): round when missing, a D or a double D for a motor shaft, splined for a servo (#1681). */
  boreForm?: "round" | "d" | "doubleD" | "spline" | "keyway";
  /** A D's width from the flat to the round side, a double D's between its flats, a spline's root diameter, in mm; missing gives a usual share of the diameter. */
  boreFlat?: number;
  /** How many splines a splined centre hole has; missing is 25. */
  boreTeeth?: number;
  /** How wide a keyway in the centre hole is, in mm; missing is DIN 6885-1's width for the diameter. Its depth in the hub is boreFlat. */
  boreKeyWidth?: number;
  /** Room on every side of the centre hole, flats included, in mm; missing is 0. */
  boreClearance?: number;
  /** How far the centre hole is turned about the axis, in degrees, counter-clockwise from +x towards +z; missing is 0 (Discussion #2891). */
  boreRotation?: number;
  /** Hirth joint with saw teeth (Discussion #1320): the steep flank's angle to the face, 45 to 90 degrees; missing or 0 means symmetric teeth. */
  hirthSteepFlank?: number;
  /** Hirth joint with saw teeth: the steep flank on the other side of each tooth. */
  hirthReverse?: boolean;
  /** Pattern plate ("Patties"): everything that makes its pattern; the plate is built from it every time. */
  patties?: Partial<PattiesSettings>;
  /** Pulley groove kind (Discussion #2603): GT2 timing belt (default), V-groove for belts/ropes, or round rope groove. */
  pulleyGroove?: PulleyGroove;
  /** V-groove and round rope pulley: diameter at the groove bottom (root diameter), in mm. */
  pulleyDiameter?: number;
  /** V-groove pulley: included angle between the two groove flanks, in degrees. */
  pulleyGrooveAngle?: number;
  /** V-groove pulley: radial depth of the groove from outer rim to groove bottom, in mm. */
  pulleyGrooveDepth?: number;
  /** V-groove pulley: groove width at the top (outer rim), in mm. */
  pulleyGrooveWidth?: number;
  /** Round rope pulley: rope diameter d, in mm (groove radius = d/2 + play). */
  pulleyRopeDiameter?: number;
  /** Pulley thrust ring (Discussion #2603): raised ring around the bore on both end faces to reduce friction. */
  pulleyThrustRing?: boolean;
  /** Pulley thrust ring: height of each ring on the bottom and top face, in mm. */
  pulleyThrustRingHeight?: number;
  /** Pulley thrust ring: outer diameter of the ring, in mm. */
  pulleyThrustRingDiameter?: number;
  /** Pulley bearing seat (Discussion #2603): deep-groove ball bearing instead of a shaft bore ("none" for shaft bore). */
  pulleyBearing?: PulleyBearing;
  /** Pulley bearing seat: 1 bearing from the bottom, or 2 bearings (one from each side) with a shoulder between. */
  pulleyBearingCount?: 1 | 2;
  /** GT2 pulley (Discussion #1319): the toothed band's width along the axis, the belt's width plus a little play. */
  pulleyBeltWidth?: number;
  /** GT2 pulley: each flange's thickness, 0 for none. */
  pulleyFlange?: number;
  /** GT2 pulley: how far a flange reaches past the teeth. */
  pulleyFlangeRise?: number;
  /** GT2 pulley: the hub's height on top, 0 for none. */
  pulleyHubHeight?: number;
  /** GT2 pulley: the hub's diameter. */
  pulleyHubDiameter?: number;
  /** Print-in-place bearing (Discussion #2894): inner bore diameter in mm (8 mm for a 608). */
  bearingBore?: number;
  /** Print-in-place bearing: outer diameter in mm (22 mm for a 608). */
  bearingOuterDiameter?: number;
  /** Print-in-place bearing: axial width (height along Y) in mm (7 mm for a 608). */
  bearingWidth?: number;
  /** Print-in-place bearing: radial clearance between inner and outer rings in mm (0.4 mm or printer play by default). */
  bearingClearance?: number;
  /** Print-in-place bearing: radial depth of the 45-degree V-ridge locking inner and outer rings axially, in mm. */
  bearingRidgeDepth?: number;
  gearType?: GearType;
  helixAngle?: number;
  helixQuality?: number;
  /** A bevel gear's helix angle (Discussion #1299): its teeth turn while they taper, a spiral bevel gear; missing or 0 keeps them straight. */
  bevelHelixAngle?: number;
  /** A ring gear's or a rack's helix angle (Discussion #1627): its teeth run at a slant; missing or 0 keeps them straight. */
  ringRackHelixAngle?: number;
  /** A ring gear or a rack with a helix angle: its teeth turn back at half the height, herringbone teeth (Discussion #1627). */
  ringRackHerringbone?: boolean;
  /** Involute teeth (#201) or the straight ones every gear had before; missing means straight. */
  gearProfile?: GearProfile;
  /** Involute teeth: pressure angle in degrees (20 by default). */
  gearPressureAngle?: number;
  /** Involute teeth: play of a meshing pair in mm, half taken off each gear. */
  gearBacklash?: number;
  /** Ring gear (#201): the rim outside its teeth, in mm (3 by default). */
  gearRim?: number;
  /** Worm and worm wheel (Discussion #2603): number of starts (1-4, 1 by default). */
  wormStarts?: number;
  /** Worm and worm wheel (Discussion #2603): diameter factor q = d1 / m (11 by default, ~5.2 deg lead angle for 1 start). */
  wormDiameterFactor?: number;
  /** Worm and worm wheel (Discussion #2603): thread direction ("right" by default). */
  wormHand?: ThreadHand;
  /** Worm wheel (Discussion #2603): whether the outer rim is throated with a torus around the worm axis (true by default). */
  wormThroated?: boolean;
  /** Ratchet wheel (Discussion #2707): tooth depth as a share of tooth pitch (0.15 to 1.0, 0.45 by default). */
  ratchetToothDepth?: number;
  /** Ratchet wheel (Discussion #2707): free rotation direction ("clockwise" by default). */
  ratchetDirection?: RatchetDirection;
  threadRole?: ThreadRole;
  threadHead?: ThreadHead;
  threadHand?: ThreadHand;
  threadProfile?: ThreadProfile;
  /** Tapered 1 in 16 on the diameter, as the pipe thread NPT (#1267); missing means straight. */
  threadTaper?: boolean;
  threadDiameter?: number;
  threadPitch?: number;
  threadClearance?: number;
  /** Rod and screw: how much thinner (in diameter) the bolt comes out, for a metal nut. */
  threadBoltClearance?: number;
  threadAxialClearance?: number;
  /** Starts (#1348): threads side by side, each a pitch from the next; 1 when absent. */
  threadStarts?: number;
  /** Start angle of the helix in degrees (0 to 359.99, positive turns the helix counter-clockwise seen from above); 0 when absent. */
  threadStartAngle?: number;
  /** Own profile: the thread depth in mm (outer minus core radius) and the included flank angle in degrees. */
  threadDepth?: number;
  threadFlankAngle?: number;
  threadQuality?: number;
  threadHeadHeight?: number;
  threadChamfer?: number;
  /** The chamfer at the bottom end; without it the bottom end has the same chamfer as the top. */
  threadChamferBottom?: number;
  threadHeadChamfer?: number;
  /** Screw only (#1052): the head diameter (across flats on a hex head), the drive in its free face, and the drive's size and depth. Unset = the standard measure. */
  threadHeadDiameter?: number;
  /** Wing and star knob (Discussion #2498): a nut's span or diameter, the wings' width, the knob's points and the width of a notch. Unset = the standard measure. */
  threadNutSize?: number;
  threadWingWidth?: number;
  threadKnobLobes?: number;
  threadKnobNotch?: number;
  threadDrive?: ThreadDrive;
  threadDriveSize?: number;
  threadDriveDepth?: number;
  /** Screw (#1152): a round collar between the head and the thread; nut (#1175): on its top face. This high in mm; unset or 0 = none. Its diameter unset = twice the thread. */
  threadCollarHeight?: number;
  threadCollarDiameter?: number;
  springTurns?: number;
  springWire?: number;
  springHand?: ThreadHand;
  springQuality?: number;
  /** A flat spring (#1076) instead of the coil: a band that runs in waves across the plate, `height` thick. Unset = the coil. */
  springForm?: SpringForm;
  springPattern?: FlatSpringPattern;
  springEnds?: FlatSpringEnds;
  /** The free inside of a spiral spring (Discussion #412), in mm. */
  springInner?: number;
  starPoints?: number;
  starInnerSize?: number;
  starOuterFillet?: number;
  starInnerFillet?: number;
  starQuality?: number;
  heartTipFillet?: number;
  heartQuality?: number;
  crescentThickness?: number;
  crescentTipFillet?: number;
  crescentQuality?: number;
  /** Sector: how far the piece runs round from twelve o'clock, clockwise, in degrees (1 to 360). */
  sectorAngle?: number;
  /** Sector: the bore's diameter in mm, 0 for a solid piece. */
  sectorInnerDiameter?: number;
  /** Sector: the rounding of the piece's two ends in mm, up to a half circle. */
  sectorEndRadius?: number;
  honeycombCellSize?: number;
  honeycombWallThickness?: number;
  honeycombFrameWidth?: number;
  /** Window frame (lib/windowFrameGeometry.ts, Discussion #2490): its openings side by side and one above the other, 1 to 30 each. */
  windowFrameColumns?: number;
  windowFrameRows?: number;
  /** Window frame: the width of the border round the openings and of the dividers between them, in mm. */
  windowFrameBorder?: number;
  windowFrameDivider?: number;
  /** VESA plate (lib/vesaPlate.ts, Discussion #2590): the hole pattern in mm centre to centre (75 or 100), the holes' diameter and the corner radius, in mm. */
  vesaSpacing?: number;
  vesaHole?: number;
  vesaCorner?: number;
  /** Profile bar: its section - i, t, u, c, z, l, omega, slotted or insert, which closes a slotted one's slot (lib/profileBar). */
  profileBarType?: "i" | "t" | "u" | "c" | "z" | "l" | "omega" | "slotted" | "insert";
  /** Profile bar: web thickness in mm; on a U the floor, on a C purlin the top, on an omega the crown and its two sides, on a slotted profile the diagonal webs. */
  profileBarWeb?: number;
  /** Profile bar: flange thickness in mm, on a C purlin its lips' too; on a slotted profile the lips beside the slots. */
  profileBarFlange?: number;
  /** Profile bar: radius of the inner corners in mm; on a slotted profile of the four outer ones. */
  profileBarRadius?: number;
  /** Slotted profile bar: the slots' opening in mm; omega: the raised part's width outside; C purlin: how far each lip reaches in, from the outside. */
  profileBarSlot?: number;
  /** Slotted profile bar: diameter of the bore through the middle in mm, 0 for none. */
  profileBarBore?: number;
  /** Slotted profile bar: two cells one above the other, each half the height (20 × 40 mm). */
  profileBarDouble?: boolean;
  /** Profile bar as a hole: how much its section grows on every side, in mm. An insert as a solid is that much smaller than its slot. */
  profileBarClearance?: number;
  /** Corrugated sheet: a wave, trapezoidal ribs, ribs with low stiffeners between them, the R panel or the Ag panel of metal buildings, or standing seams (lib/corrugatedSheet). */
  corrugatedType?: "wave" | "trapezoid" | "rib" | "rPanel" | "agPanel" | "seam";
  /** Corrugated sheet: how thick the sheet itself is, in mm. */
  corrugatedThickness?: number;
  /** Corrugated sheet: from one crest to the next in mm; built with the nearest pitch that fits a whole number of times across the width. */
  corrugatedPitch?: number;
  /** Gemstone (lib/gemstone.ts, Discussion #3161): cut style, table ratio, crown height share, girdle thickness in mm, and flat-back toggle. */
  gemCut?: "round" | "emerald" | "princess" | "pear" | "marquise" | "cabochon";
  gemTable?: number;
  gemCrown?: number;
  gemGirdle?: number;
  gemFlatBack?: boolean;
  /** Pipe clamp (lib/pipeClamp.ts, Discussion #2523): pipe outer diameter (4 to 200 mm), radial play (0 to 3 mm), wall (1.2 to 20 mm), clamping gap (0.5 to 20 mm), screw size (M3–M8), counterbore / hex nut pocket toggles, and one piece, two halves, wall strap or P-clip. */
  pipeClampDiameter?: number;
  pipeClampPlay?: number;
  pipeClampWall?: number;
  pipeClampGap?: number;
  /** Ear length from the ring's outside to the ear's outer end in mm (Discussion #3176): 0 or missing = automatic, up to 100. */
  pipeClampEarLength?: number;
  pipeClampScrewSize?: "M3" | "M4" | "M5" | "M6" | "M8";
  pipeClampSinkHead?: boolean;
  pipeClampNutPocket?: boolean;
  pipeClampParts?: "onePiece" | "twoHalves" | "strap" | "pClip";
  /** Wall strap only: single wall-mounting ear on one side (Discussion #2648). */
  pipeClampSingleEar?: boolean;
  /** Wall strap only: a separate stand-off plate between strap and wall (Discussion #2730), and its thickness in mm. */
  pipeClampSpacer?: boolean;
  pipeClampSpacerThickness?: number;
  /** Flexible slots in the bore (Discussion #2725): on or off, their width, the distance between two of them and their depth, in mm. */
  pipeClampSlots?: boolean;
  pipeClampSlotWidth?: number;
  pipeClampSlotPitch?: number;
  pipeClampSlotDepth?: number;
  /** A second pipe for a double clamp (Discussion #2613): its diameter in mm, 0 or unset for one pipe. */
  pipeClampDiameter2?: number;
  /** Screws side by side along the pipe at each ear (1 to 8, Discussion #2613). */
  pipeClampScrewRows?: number;
  /** Caged ladder (lib/cagedLadder.ts, Discussion #2571): rails, rungs, wall brackets and a cage of hoops and vertical bars, in mm; counts are whole numbers and ladderCage turns the cage on or off. */
  ladderWidth?: number;
  ladderRail?: number;
  ladderRung?: number;
  ladderRungSpacing?: number;
  ladderFirstRung?: number;
  ladderBrackets?: number;
  ladderBracketSetback?: number;
  ladderBracketThickness?: number;
  ladderBracketBottom?: number;
  ladderBracketTop?: number;
  ladderCage?: boolean;
  ladderCageStart?: number;
  ladderCageEnd?: number;
  ladderCageWidth?: number;
  ladderCageDepth?: number;
  ladderHoopSpacing?: number;
  ladderHoopThickness?: number;
  ladderCageBars?: number;
  ladderBarThickness?: number;
  /** House roof (lib/houseRoof.ts, Discussion #2924): its type, the pitch and a broken roof's lower pitch in degrees, how far the lower part reaches in and how much of the gable a half-hip takes in percent, the overhang and the upright edge at the eaves in mm. */
  houseRoofType?: "gable" | "hip" | "halfHip" | "gambrel" | "mansard" | "shed";
  houseRoofPitch?: number;
  houseRoofLowerPitch?: number;
  houseRoofBreak?: number;
  houseRoofHip?: number;
  houseRoofOverhang?: number;
  houseRoofEdge?: number;
  /** Entry stairs (lib/entryStairs.ts, Discussion #2602): the rise to the threshold, the risers, the clear width, the tread and landing depths, the style, the wood's planks and stringers and the handrails, in mm. */
  stairsRise?: number;
  stairsRisers?: number;
  stairsWidth?: number;
  stairsTread?: number;
  stairsLanding?: number;
  stairsStyle?: "concrete" | "wood";
  stairsPlank?: number;
  stairsStringer?: number;
  stairsRailing?: "none" | "left" | "right" | "both";
  stairsRailHeight?: number;
  stairsRailThickness?: number;
  /** Marble track (lib/marbleTrack.ts, Discussions #2919 and #2895): straight or curved, a round groove or a flat floor, the marble's size, its play and the walls in mm, the length or the radius, the angle in degrees and the turn, the slope in percent, solid down to the plate or not, and the pins' holes in both ends (0: none). */
  marbleTrackType?: "straight" | "curve";
  marbleTrackFloor?: "round" | "flat";
  marbleTrackMarble?: number;
  marbleTrackPlay?: number;
  marbleTrackWall?: number;
  marbleTrackLength?: number;
  marbleTrackRadius?: number;
  marbleTrackAngle?: number;
  marbleTrackTurn?: "left" | "right";
  marbleTrackSlope?: number;
  marbleTrackSolid?: boolean;
  marbleTrackPinHole?: number;
  /** Lattice tower (lib/latticeTower.ts, Discussion #3211): which part of the mast it is, three legs or four, the bracing, the distance between the legs' middles, the legs, braces, height, bays and bare ends in mm, the top section's lean, the plates with their margin and bolt holes (0: none), the pipe's sleeve, and the pins that join the parts (0: none). */
  towerPart?: "section" | "top" | "basePlate" | "topPlate" | "wallBracket";
  towerPlan?: "triangle" | "square";
  towerBracing?: "rungs" | "cross" | "zigzag";
  towerFace?: number;
  towerFaceTop?: number;
  towerLeg?: number;
  towerBrace?: number;
  towerHeight?: number;
  towerBay?: number;
  towerEnd?: number;
  towerTaper?: number;
  towerPlate?: number;
  towerMargin?: number;
  towerBolt?: number;
  towerPipe?: number;
  towerPipeWall?: number;
  towerPipeLength?: number;
  towerPin?: number;
  towerPinLength?: number;
  towerPlay?: number;
  towerReach?: number;
  towerBracketHeight?: number;
  towerScale?: number;
  towerMinRod?: number;
  /** Panel scale (lib/panelScale.ts, Discussion #2731): dial or linear front-panel scale, inner diameter or length, angle, start/end values, major steps, minor ticks, tick length/width, number height, number side/visibility, and optional connecting arc. */
  panelScaleType?: "dial" | "linear";
  panelScaleDiameter?: number;
  panelScaleAngle?: number;
  panelScaleLength?: number;
  panelScaleFrom?: number;
  panelScaleTo?: number;
  panelScaleSteps?: number;
  panelScaleMinor?: number;
  panelScaleTickLength?: number;
  panelScaleTickWidth?: number;
  panelScaleTextSize?: number;
  panelScaleNumbers?: "outside" | "left" | "right" | "none";
  panelScaleArc?: boolean;
  panelScaleRotation?: number;
  panelScaleLabels?: string;
  /**
   * Tyre and rim (lib/modelWheel.ts, Discussion #2875). Both carry the sizes they share, so that a tyre and a rim with the same
   * ones fit: the preset they began as, the tyre's designation (205/55 R16) and the model scale it is brought to, the
   * tyre's outer diameter and width, the rim's diameter and its width between the flanges, the flanges' height and the play.
   */
  wheelPreset?: "car" | "offRoad" | "tractor" | "truck" | "balloon" | "buggy" | "slick";
  wheelDesignation?: string;
  wheelScale?: number;
  wheelDiameter?: number;
  wheelWidth?: number;
  wheelRim?: number;
  wheelRimWidth?: number;
  wheelFlange?: number;
  wheelPlay?: number;
  /** Tyre: its cross-section (tread width, roundness of crown, shoulder and sidewall, solid or hollow with a wall), its tread (pattern, pitches round, depth, groove, rows, angle, reach over the shoulder, turned for the other side) and its sidewall (rings, ribbed ring, raised writing). */
  tyreTreadWidth?: number;
  tyreCrown?: number;
  tyreShoulder?: number;
  tyreSidewall?: number;
  tyreHollow?: boolean;
  tyreWall?: number;
  tyreTread?: "slick" | "rib" | "road" | "allTerrain" | "mud" | "tractor" | "chevronBlocks" | "knobs";
  tyreTreadCount?: number;
  tyreTreadDepth?: number;
  tyreGroove?: number;
  tyreTreadRows?: number;
  tyreTreadAngle?: number;
  tyreTreadWrap?: number;
  tyreTreadFlip?: boolean;
  tyreTreadChamfer?: boolean;
  tyreRings?: number;
  tyreRibs?: number;
  tyreText?: string;
  tyreTextSize?: number;
  tyreRelief?: number;
  tyreInnerSide?: boolean;
  /** Rim: spokes or a disc, flanges, wall, face (thickness, dish, cone), spokes (count, width, taper, twist, split), ventilation holes, hub, centre hole, the axle's seat, the bolt circle, a hub cap and a ring with bolts on the front flange. */
  rimStyle?: "spokes" | "disc";
  rimFlange?: "both" | "front";
  rimWall?: number;
  rimFace?: number;
  rimDish?: number;
  rimCone?: number;
  rimSpokes?: number;
  rimSpokeWidth?: number;
  rimSpokeTaper?: number;
  rimSpokeTwist?: number;
  rimSpokeSplit?: number;
  rimHoles?: number;
  rimHoleSize?: number;
  rimHoleShape?: "round" | "slot";
  rimHub?: number;
  rimHubLength?: number;
  rimBore?: number;
  rimAxle?: "none" | "round" | "d" | "square" | "hex";
  rimAxleSize?: number;
  rimAxleDepth?: number;
  rimAxlePlay?: number;
  rimBolts?: number;
  rimBoltCircle?: number;
  rimBoltSize?: number;
  rimBoltStyle?: "holes" | "heads";
  rimCap?: number;
  rimRing?: boolean;
  rimRingBolts?: number;
  /** Grating platform (lib/gratingPlatform.ts, Discussion #2637): the deck, its frame and its bar grating (open or as a relief), the railings on each edge and an opening for a ladder or stairs, in mm. */
  platformLength?: number;
  platformWidth?: number;
  platformThickness?: number;
  platformFrame?: number;
  platformGrating?: "relief" | "open";
  platformBarsAlong?: "length" | "width";
  platformBar?: number;
  platformGap?: number;
  platformCrossBar?: number;
  platformCrossSpacing?: number;
  platformReliefDepth?: number;
  platformMinimum?: number;
  platformRailFront?: boolean;
  platformRailBack?: boolean;
  platformRailLeft?: boolean;
  platformRailRight?: boolean;
  platformRailHeight?: number;
  platformRailThickness?: number;
  platformPostSpacing?: number;
  platformMidrail?: boolean;
  platformToePlate?: boolean;
  platformToeHeight?: number;
  platformOpening?: "none" | "front" | "back" | "left" | "right";
  platformOpeningWidth?: number;
  platformOpeningOffset?: number;
  /**
   * Building brick (lib/brick.ts): its type, its length and width in studs, its height in plates, the studs on top,
   * whether it is hollow underneath with tubes, its scale (normal 8 mm, large 16 mm, mini 4 mm, free) and the play in mm.
   */
  brickType?: "block" | "slope" | "invertedSlope" | "ridge" | "round" | "cone" | "corner" | "pinHole" | "arch" | "window" | "door" | "fence" | "axle" | "pin" | "gear" | "wheel" | "hinge" | "axleHole" | "beam" | "crank" | "gutter" | "steps" | "figure" | "movingFigure" | "studHoles" | "undersideHole" | "looseStuds";
  brickLength?: number;
  brickWidth?: number;
  brickPlates?: number;
  brickStuds?: "all" | "none" | "center";
  brickHollow?: boolean;
  brickScale?: "normal" | "large" | "mini" | "free";
  /** Only at the free scale: the distance from stud to stud in mm; everything else follows it (Discussion #3095). */
  brickPitch?: number;
  brickPlay?: number;
  /** The underside's own fit in mm (tubes, pins, holes for studs); left out, the underside follows brickPlay (Discussion #1865). */
  brickPlayUnder?: number;
  /** The fit of the thin pins under a row one stud wide, in mm; left out, they follow the underside (Discussion #1865). */
  brickPlayPins?: number;
  /** The fit of the round holes inside the tubes, in mm, added to them; left out, they are as wide as a stud (Discussion #1865). */
  brickPlayBore?: number;
  /** How thick the walls round the hollow are, in mm at the normal scale; left out, 1.2 (Discussion #1865). */
  brickWall?: number;
  brickArm?: number;
  /** Grade 1 & Grade 2 (UEB) English Braille (ISO 17049, lib/braille.ts): text, grade, dot/cell/line geometry, optional backing plate. */
  brailleText?: string;
  brailleGrade?: "grade1" | "grade2" | "ascii";
  brailleDotDiameter?: number;
  brailleDotHeight?: number;
  brailleDotSpacing?: number;
  brailleCellSpacing?: number;
  brailleLineSpacing?: number;
  braillePlate?: boolean;
  braillePlateThickness?: number;
  brailleMargin?: number;
  braillePlateWidth?: number;
  braillePlateDepth?: number;
  /** Hinge: how many knuckles share the axis, odd so the pin's part holds both ends. */
  hingeKnuckles?: number;
  /**
   * Tube or ring: its bore counts as a hole when the shape is grouped, and cuts what it is grouped with - a wall of another tube in a T-junction (#892).
   * T-Clip seat: grouped, it cuts its own round hole through the part it sits in (Discussion #2482), as deep as `tClipSeatWall`.
   */
  tubeBoreHole?: boolean;
  /** Tube and Bent Tube (Discussion #3229): widened bell end ("none" | "start" | "end" | "both"). Missing = no bell. */
  bellEnd?: "none" | "start" | "end" | "both";
  /** Tube and Bent Tube (Discussion #3229): straight socket depth of the bell in mm (2 to 200). */
  bellDepth?: number;
  /** Tube and Bent Tube (Discussion #3229): radial push-fit clearance per side in mm (0 to 2). */
  bellClearance?: number;
  /** U channel (a bent tube's profile) only: a dovetail socket in the floor at the start, a tail at the end, or both, to click channels together (Discussion #3236). */
  channelDovetail?: "none" | "start" | "end" | "both";
  /** With channelDovetail only: the socket's room per side round the tail in mm (0 to 0.3). */
  channelDovetailGap?: number;
  /** U channel only, a straight one: a side branch from its middle (a T piece), by what its end is, and how far it reaches from the middle. */
  channelBranch?: "plain" | "socket" | "tail";
  channelBranchLength?: number;
  /** T-Clip seat that cuts its own hole: how thick the part's wall is from the seat's back to its front, in mm (default 10). */
  tClipSeatWall?: number;
  /** Hinge: the knuckles are at most this wide in mm and their number follows; left out, the count of `hingeKnuckles` stands (#907). */
  hingeKnuckleWidth?: number;
  /** Hinge, cone style: the diameter of the cones at their root in mm; left out, the largest that fits (#907). */
  hingeConeSize?: number;
  /** Hinge: "pin" (default) or "cone": cones on every other knuckle that nest into the others, printing without bridges (#907); "snap": B's knuckles are open clips that snap over A's pin (#1520). */
  hingeStyle?: "pin" | "pinless" | "cone" | "liftOff" | "snap";
  /** Hinge, snap style: how much narrower the clips' opening is than the pin in mm; left out, 0.3 (#1520). */
  hingeSnapGrip?: number;
  /** Hinge: the bores have a point on top at 45 degrees, so they do not droop when printed (#2405); not for cones or the snap style. */
  hingeTeardrop?: boolean;
  /** Hinge, pinless style: the first part's bores only a little larger than the pin, so a piece of filament sits tight in them (#2405). */
  hingePinTight?: boolean;
  /** Hinge: diameter of the pin in mm; the other part's bore is wider by the clearance. */
  hingePinDiameter?: number;
  /** Hinge: thickness of the two leaves in mm. */
  hingeLeafThickness?: number;
  /** Hinge: gap in mm between the moving parts - around the pin, between knuckles and before the leaves. */
  hingeClearance?: number;
  /** Hinge: no printed pin; the bore runs through every knuckle for a pin of one's own (filament, wire). */
  hingePinless?: boolean;
  /** Hinge: the second leaf folded up about the pin, in degrees; 0 lies flat, 180 is closed, below 0 folded down. */
  hingeAngle?: number;
  /** Hinge: screw holes in each leaf along the axis, 0 to 6; left out, none. */
  hingeScrewHoles?: number;
  /** Hinge: the screw holes' diameter in mm. */
  hingeScrewDiameter?: number;
  /** Hinge: from one screw hole's middle to the next along the axis in mm; left out, they share the length evenly. */
  hingeScrewSpacing?: number;
  /** Hinge: from the hole in one leaf to the hole in the other, across the axis, in mm; left out, each in the middle of its leaf. */
  hingeScrewAcross?: number;
  /** Hinge: false for straight screw holes; otherwise countersunk on the side that faces the other leaf when closed. */
  hingeScrewCountersink?: boolean;
  /** Hinge: the screw holes' top - "countersunk", "straight", "nut" (a hexagonal pocket for a nut) or "countersunkNut" (countersunk on leaf A, a nut on B); left out, hingeScrewCountersink decides. */
  hingeScrewHead?: "countersunk" | "straight" | "nut" | "countersunkNut";
  /** Hinge: a nut's width across the flats in mm for the nut's pockets; left out, from the hole's diameter. */
  hingeNutWidth?: number;
  /** Hinge: the leaves' outer corners rounded with this radius in mm. */
  hingeCornerRadius?: number;
  /** Hinge: "fingers" gives each knuckle its own finger instead of a leaf each side, the two sides' alternating like combs; "raised" lifts the second leaf so that it closes flat on the first (#1259); left out, plates. */
  hingeLeafStyle?: "plate" | "fingers" | "raised";
  /** Gridfinity: a bin or the baseplate it stands in, whose size counts grid units of 42 mm (height units of 7 mm), or a tray of any size in mm (#837). */
  gridfinityType?: GridfinityType;
  /** Gridfinity bin: the stacking lip on top of the wall; missing means on. */
  gridfinityLip?: boolean;
  /** Gridfinity bin or baseplate: magnet holes under each foot or in each socket, for 6 x 2 mm unless the magnet is set below. */
  gridfinityMagnets?: boolean;
  /** Gridfinity bin or baseplate with magnets: the magnet's diameter in mm (Discussion #2987); missing means 6. */
  gridfinityMagnetDiameter?: number;
  /** Gridfinity bin or baseplate with magnets: the magnet's height in mm, the hole 0.4 mm deeper; missing means 2. */
  gridfinityMagnetHeight?: number;
  /** Gridfinity bin or baseplate with magnets: the play round the magnet in mm on each side, below 0 for a press fit; missing means 0.25 in a round hole and -0.05 in a six-sided one. */
  gridfinityMagnetGap?: number;
  /** Gridfinity bin or baseplate with magnets: round holes, or six-sided ones the magnet touches on the flat sides; missing means round. */
  gridfinityMagnetShape?: "round" | "hex";
  /** Gridfinity bin: the size counts cells of 21 mm, each with a foot, four to a baseplate's socket; missing means the 42 mm grid. */
  gridfinityHalfGrid?: boolean;
  /** Gridfinity bin on the half-size grid (Discussion #3249): whole feet of 42 mm, and one row of 21 mm feet only for an odd count of cells; missing means a foot under every cell. */
  gridfinityHalfAtEdge?: boolean;
  /** With gridfinityHalfAtEdge: the side of the half feet across; missing means right. */
  gridfinityHalfAtEdgeX?: "left" | "right";
  /** With gridfinityHalfAtEdge: the side of the half feet deep; missing means front. */
  gridfinityHalfAtEdgeZ?: "back" | "front";
  /** Gridfinity baseplate: up to 16 units across and deep instead of 6, for print beds over 256 mm (#1061, Discussion #2663); missing means 6. */
  gridfinityLargePlate?: boolean;
  /** Gridfinity baseplate: Swallowtail, on a 2.4 mm floor with a pocket for a key under each side without padding or whose half cells reach it (#1061, Discussion #2236); missing means off. */
  gridfinitySwallowtail?: boolean;
  /** Gridfinity baseplate: notches in its sides for ostat's wall clips, which join plates printed in pieces. */
  gridfinityClipNotches?: boolean;
  /** Gridfinity baseplate with clip notches: how many clips Add clips lays out, 1 unless set. */
  gridfinityClipCount?: number;
  /** Gridfinity baseplate: a row of 21 mm cells against the grid in each padding of 21 mm or more, for bins on the half-size grid (Discussion #2078); missing means off. */
  gridfinityHalfCells?: boolean;
  /** Gridfinity baseplate: GridFlock's puzzle (yawkat/GridFlock), tabs on the back and right and sockets on the front and left at the cell corners of each side without padding, so plates printed in pieces join by pressing them together. */
  gridfinityPuzzle?: boolean;
  /** Gridfinity baseplate with the GridFlock puzzle: the sides it is kept to, missing means every side without padding; a piece of a split plate has its cut sides. */
  gridfinityPuzzleSides?: Array<"back" | "front" | "left" | "right">;
  /** Gridfinity baseplate with the GridFlock puzzle: its fit, 0 loose to 1 tight (GridFlock's intersection_puzzle_fit); missing means 0.7. */
  gridfinityPuzzleFit?: number;
  /** Gridfinity baseplate: a strip of a split plate's padding (Discussion #2236), with no cells and a size in mm; for each side, where along it (mm from its middle) a pocket or clip notch joins it to the next part. */
  gridfinityStrip?: Partial<Record<"back" | "front" | "left" | "right", number[]>>;
  /** Gridfinity baseplate with Swallowtail: the clearance of the keys Add keys lays out, in mm on every side; missing means 0.05, at most 0.15; the plate stays as it is (#1061). */
  gridfinitySwallowtailClearance?: number;
  /** Gridfinity baseplate with Swallowtail: pockets only under the first and last cell of each side (Discussion #1859); missing means under every cell. */
  gridfinitySwallowtailCorners?: boolean;
  /** Gridfinity tray: Stacking rim (Discussion #2399), the bin's stacking lip on top and a hollow foot under it, so trays of one size stack on each other; missing means a flat tray. */
  gridfinityTrayRim?: boolean;
  /** Gridfinity bin: a label shelf along the back wall. */
  gridfinityLabelBack?: boolean;
  /** Gridfinity bin: a label shelf along the front wall. */
  gridfinityLabelFront?: boolean;
  /** Gridfinity bin: a label shelf along the left wall. */
  gridfinityLabelLeft?: boolean;
  /** Gridfinity bin: a label shelf along the right wall. */
  gridfinityLabelRight?: boolean;
  /** Gridfinity bin: how far the back wall's label shelf reaches out from it, in mm. */
  gridfinityLabelBackWidth?: number;
  /** Gridfinity bin: the back wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelBackLength?: number;
  /** Gridfinity bin: the back wall's label shelf of a set length moved along the wall from the middle, in mm, towards +x. */
  gridfinityLabelBackOffset?: number;
  /** Gridfinity bin: how far the front wall's label shelf reaches out from it, in mm. */
  gridfinityLabelFrontWidth?: number;
  /** Gridfinity bin: the front wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelFrontLength?: number;
  /** Gridfinity bin: the front wall's label shelf of a set length moved along the wall from the middle, in mm, towards +x. */
  gridfinityLabelFrontOffset?: number;
  /** Gridfinity bin: how far the left wall's label shelf reaches out from it, in mm. */
  gridfinityLabelLeftWidth?: number;
  /** Gridfinity bin: the left wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelLeftLength?: number;
  /** Gridfinity bin: the left wall's label shelf of a set length moved along the wall from the middle, in mm, towards +z (the front). */
  gridfinityLabelLeftOffset?: number;
  /** Gridfinity bin: how far the right wall's label shelf reaches out from it, in mm. */
  gridfinityLabelRightWidth?: number;
  /** Gridfinity bin: the right wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelRightLength?: number;
  /** Gridfinity bin: the right wall's label shelf of a set length moved along the wall from the middle, in mm, towards +z (the front). */
  gridfinityLabelRightOffset?: number;
  /** Gridfinity bin: where a label shelf meets a wall or another shelf, the corner rounded or chamfered. */
  gridfinityLabelCorner?: GridfinityLabelCorner;
  /** Gridfinity bin: the size of that rounding or chamfer in mm; 0 leaves the corner sharp. */
  gridfinityLabelCornerSize?: number;
  /** Gridfinity bin: a slot in every label shelf with room, for a label printed apart (Discussion #2509). */
  gridfinityLabelSwap?: boolean;
  /** Gridfinity bin or tray: a ridge in every label slot that holds its label, the label itself unchanged (Discussion #2509). */
  gridfinityLabelCatch?: boolean;
  /** Gridfinity bin or tray: how high the label catch's ridge stands in a shelf's slot, 0.1 to 0.6 mm; missing is 0.25, 0 is none. */
  gridfinityLabelCatchShelf?: number;
  /** Gridfinity bin or tray: how high the label catch's ridge stands in a wall's pocket and on a wedge, 0.1 to 0.6 mm; missing is 0.15, 0 is none. */
  gridfinityLabelCatchWall?: number;
  /** Gridfinity bin or tray: a wall label on the back wall for a label printed apart (Discussion #2509): "wall" a pocket in its outside, "wedge" a sloped face outside it. */
  gridfinityLabelOutsideBack?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: a wall label on the front wall. */
  gridfinityLabelOutsideFront?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: a wall label on the left wall. */
  gridfinityLabelOutsideLeft?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: a wall label on the right wall. */
  gridfinityLabelOutsideRight?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: how steep the wedges of its wall labels are (Discussion #2509), 30 to 60 degrees from flat in steps of 5; missing is 45. */
  gridfinityLabelWedgeAngle?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the back wall's wedge, to pull the bin out by (Discussion #2509): its height, 0.4 to 2 mm; missing or 0 is none. */
  gridfinityLabelWedgePullBack?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the front wall's wedge, its height. */
  gridfinityLabelWedgePullFront?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the left wall's wedge, its height. */
  gridfinityLabelWedgePullLeft?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the right wall's wedge, its height. */
  gridfinityLabelWedgePullRight?: number;
  /** Gridfinity bin or tray: the length of the back wall's label along it (Discussion #2509), 10 to 504 mm, built at most as long as the wall's straight part leaves; missing is 30. */
  gridfinityLabelOutsideLengthBack?: number;
  /** Gridfinity bin or tray: the length of the front wall's label. */
  gridfinityLabelOutsideLengthFront?: number;
  /** Gridfinity bin or tray: the length of the left wall's label. */
  gridfinityLabelOutsideLengthLeft?: number;
  /** Gridfinity bin or tray: the length of the right wall's label. */
  gridfinityLabelOutsideLengthRight?: number;
  /** Gridfinity bin or tray: the width of the back wall's label (Discussion #2509), 4 to 60 mm: how far down the wall a pocket's reaches, a wedge's slope less 2.3 mm; missing is 17 in a pocket and what the wedges' angle gives on a wedge. */
  gridfinityLabelOutsideWidthBack?: number;
  /** Gridfinity bin or tray: the width of the front wall's label. */
  gridfinityLabelOutsideWidthFront?: number;
  /** Gridfinity bin or tray: the width of the left wall's label. */
  gridfinityLabelOutsideWidthLeft?: number;
  /** Gridfinity bin or tray: the width of the right wall's label. */
  gridfinityLabelOutsideWidthRight?: number;
  /** Gridfinity bin: the font of the letters on its label shelves (#1308), one of the built-in ones; missing is Multilanguage. */
  gridfinityLabelFont?: string;
  /** Gridfinity bin: the colour of the letters on its label shelves (#1308), "#rrggbb"; missing, or the bin's own colour, is the bin's. */
  gridfinityLabelColor?: string;
  /** Gridfinity bin: how high the capitals on its label shelves are, in mm (#1308), the same on every shelf as far as each lets them; missing or 0 is as large as each shelf lets them. */
  gridfinityLabelTextSize?: number;
  /** Gridfinity bin: a finger scoop along the back wall, the floor rising along a quarter circle into it. */
  gridfinityScoopBack?: boolean;
  /** Gridfinity bin: a finger scoop along the front wall. */
  gridfinityScoopFront?: boolean;
  /** Gridfinity bin: a finger scoop along the left wall. */
  gridfinityScoopLeft?: boolean;
  /** Gridfinity bin: a finger scoop along the right wall. */
  gridfinityScoopRight?: boolean;
  /** Gridfinity bin: the finger scoops' radius in mm; missing is half the height from the floor up to the lip's support, or to the top without the lip. */
  gridfinityScoopRadius?: number;
  /** Gridfinity bin: the floor's height inside in mm, measured from the underside; missing is 5.95, and at the highest the bin is solid up to the lip's support, or to the top without the lip. */
  gridfinityFloorHeight?: number;
  /** Gridfinity bin: no wall and no stacking lip along the back above the floor; the walls beside it run out to the outline (#682). Opened only partly with gridfinityOpenings (#455). */
  gridfinityOpenBack?: boolean;
  /** Gridfinity bin: no wall and no stacking lip along the front. */
  gridfinityOpenFront?: boolean;
  /** Gridfinity bin: no wall and no stacking lip along the left. */
  gridfinityOpenLeft?: boolean;
  /** Gridfinity bin: no wall and no stacking lip along the right. */
  gridfinityOpenRight?: boolean;
  /** Gridfinity bin with the lip: a chamfer on the lip's top in mm, down the outer wall and down the slope, as the edge tool's; missing is none, sharp as the specification draws it, at most 1 (#780). */
  gridfinityLipChamfer?: number;
  /** Gridfinity bin with the lip: lip stoppers (Discussion #2724), a stop on the lip at every unit line so a smaller bin stacked on it cannot slide along it; missing is off. */
  gridfinityLipStoppers?: boolean;
  /** Gridfinity bin: the wall's thickness in mm, set in from an outline that never changes; missing is 0.95, at least 0.8, at most where the walls meet, which builds the bin solid (#455). */
  gridfinityWallThickness?: number;
  /** Gridfinity bin: the corners of its partly open sides' notches, seen from outside the wall, rounded or chamfered; missing is rounded (#455). */
  gridfinityOpeningCorner?: GridfinityLabelCorner;
  /** Gridfinity bin: the size of that rounding or chamfer in mm; missing, 0 or under 0.5 leaves them square. */
  gridfinityOpeningCornerSize?: number;
  /** Gridfinity baseplate: a solid border at the plate's height along the back, in mm, outside the grid and inside the box; missing is none, at most 41 (#455). */
  gridfinityPaddingBack?: number;
  /** Gridfinity baseplate: the border along the front. */
  gridfinityPaddingFront?: number;
  /** Gridfinity baseplate: the border along the left. */
  gridfinityPaddingLeft?: number;
  /** Gridfinity baseplate: the border along the right. */
  gridfinityPaddingRight?: number;
  /** Gridfinity bin: how far its body above the feet reaches out beyond the grid at the back, in mm from the grid line, over a baseplate's padding; missing is none, at most 41. The feet stay on the grid. */
  gridfinityOverhangBack?: number;
  /** Gridfinity bin: the overhang at the front. */
  gridfinityOverhangFront?: number;
  /** Gridfinity bin: the overhang on the left. */
  gridfinityOverhangLeft?: number;
  /** Gridfinity bin: the overhang on the right. */
  gridfinityOverhangRight?: number;
  /** Gridfinity bin: the height in mm the overhang's underside rises to at the outer wall, sloping straight up to it from the grid line so it prints without supports; missing or 0 leaves it flat on the padding. */
  gridfinityOverhangChamfer?: number;
  /** Gridfinity bin: the overhang is solid, and the inside stays on the grid; missing is hollow, the inside reaching out into it. */
  gridfinityOverhangSolid?: boolean;
  /** Gridfinity bin: the stacking lip stays on the grid, and the overhang is solid with a flat top at the lip's foot; missing is the lip on the wider outline. */
  gridfinityOverhangLipOnGrid?: boolean;
  /** Gridfinity baseplate: the radius of its four outer corners in mm; missing is the specification's 4, at least 0 (square), at most 4; the sockets keep theirs (#856). */
  gridfinityCornerRadius?: number;
  /** Gridfinity bin: the radius of its outer corners above the feet in mm; missing is the specification's 3.75, at least 0 (square), at most 3.75; the feet, the inside and the lip's slopes keep theirs (#856). */
  gridfinityBinCornerRadius?: number;
  /** Gridfinity bin: compartments across, a whole number; missing is 1, a bin without dividers (#554). */
  gridfinityCompartmentsX?: number;
  /** Gridfinity bin: compartments deep, a whole number; missing is 1. */
  gridfinityCompartmentsZ?: number;
  /** Gridfinity bin: the dividers' thickness in mm, 0.8 to 3; missing is 1.2. */
  gridfinityDividerThickness?: number;
  /** Gridfinity bin: the dividers' height over the floor in mm, at least 3; missing, 0, or within 0.1 mm of the full height or over it is the full height (#1560). */
  gridfinityDividerHeight?: number;
  /** Knurling: grooves straight along the axis, or crossed into diamonds. */
  knurlPattern?: "straight" | "diamond" | "round";
  /** Knurling: number of grooves around the grip. */
  knurlCount?: number;
  /** Knurling: how deep a groove goes, in mm. */
  knurlDepth?: number;
  /** Crossed knurling: angle of the grooves to the axis, in degrees. */
  knurlAngle?: number;
  /** Knurling: 45-degree chamfer on both ends, in mm; 0 for none. */
  knurlChamfer?: number;
  /** Dovetail: width of the narrow neck in mm (the wide end is the shape's width). */
  dovetailNeckWidth?: number;
  /** Dovetail: gap in mm added on every side when the dovetail is a cut-out (its socket). */
  dovetailClearance?: number;
  /** Skådis hook: room in mm per side between its tabs and the pegboard's slots; the board's thickness gets twice it. */
  skadisClearance?: number;
  /** Skådis hook, bin and cup: radius in mm of the rounded inner corners above its tabs and pegs, where they leave the plate; 0 or missing for sharp ones. */
  skadisFillet?: number;
  /** Skådis hook, bin and cup: radius in mm of the rounded outer edges of its tabs, lips and pegs (and a hook style's arm); the plate, bin and cup keep their edges. 0 or missing for sharp ones. */
  skadisRound?: number;
  /**
   * Skådis hook: the holder on the plate's front (skadisGeometry.ts): none ("standard", also when unset, the plate as
   * before), a J-shaped arm curving up, two straight arms with a raised tip, a fork, a small shelf or a row of pins.
   */
  skadisHookStyle?: "standard" | "j" | "double" | "fork" | "shelf" | "pins";
  /** Skådis hook with a holder: how far it reaches in front of the plate (the pins' length), in mm; part of the depth. */
  skadisArm?: number;
  /** Skådis hook with a holder: the arm's thickness, top to bottom (the pins' diameter), in mm. */
  skadisArmThickness?: number;
  /** Skådis hook with a J, double arms or a shelf: how far the end rises above the arm, in mm. */
  skadisTip?: number;
  /** Skådis J hook: the inner width of its curve, twice the radius inside the bend, in mm. */
  skadisOpening?: number;
  /** Skådis fork: the room between its two prongs, in mm. */
  skadisForkGap?: number;
  /**
   * Skådis hook, bin and cup: a snap lock (Discussion #2921), a springy tongue in the plate or back over every top hook
   * whose catch clicks into the slot when the part drops, so that it is not lifted off by accident; off unless true.
   */
  skadisSnapLock?: boolean;
  /**
   * Skådis: which part the shape is (skadisGeometry.ts): the hook plate ("hook", also when unset), a bin open at the top,
   * a round cup, both with the hooks on their back, the pegboard itself, a flat label for the bin's label holder, or
   * the joiners that hold two boards together, behind their seam or over their edge.
   */
  skadisPart?: "hook" | "bin" | "cup" | "board" | "label" | "rail" | "railPeg" | "openGrid" | "openGridSnap" | "openGridConnector" | "tClip" | "tClipSeat" | "joiner" | "edgeJoiner" | "snapPeg";
  /** Skådis bin and cup: the wall's thickness in mm. */
  skadisWall?: number;
  /** Skådis bin: a pocket on the front for a slide-in label, open at the top; off unless true. */
  skadisLabel?: boolean;
  /** Skådis bin's label holder: the label's width in mm, as wide as the front takes when unset. */
  skadisLabelWidth?: number;
  /** Skådis bin's label holder: the label's height in mm (15 when unset). */
  skadisLabelHeight?: number;
  /** Skådis bin's label holder: the label's thickness in mm (1 when unset); the pocket adds its play. */
  skadisLabelThickness?: number;
  /** Skådis bin and cup: a grip notch from the rim in the middle of the left, front or right wall; off unless true. */
  skadisNotchLeft?: boolean;
  skadisNotchFront?: boolean;
  skadisNotchRight?: boolean;
  /**
   * Skådis bin and cup: a hook with its lip in every row instead of plain pegs below the top one (Discussion #2533), so
   * that a big, light part holds at every row; off unless true.
   */
  skadisHookEveryRow?: boolean;
  /**
   * Nordic Hook, Box and Cup: the hooks and pegs on the back placed by hand (skadisGeometry.ts skadisHookCells): the rows
   * from the top down, split by "/", each a letter per column from the left as seen from the front, "H" a hook with its
   * lip, "P" a plain peg and "-" nothing, so a part can hang by the slots it is meant to. A place the text does not
   * reach gets what the part would place itself. Unset, the part places them itself.
   */
  skadisHookMarks?: string;
  /**
   * Nordic Hook, Box and Cup: how many hooks sit side by side (Discussion #3172), centred and evenly spread, a whole
   * number of the board's slots apart; no more than the width has room for. Unset or 0, one at every slot, and with
   * skadisHookMarks those hold.
   */
  skadisHookCount?: number;
  /** Skådis bin and cup: the grip notches' width and how deep they reach down from the rim, in mm (20 and 15). */
  skadisNotchWidth?: number;
  skadisNotchDepth?: number;
  /** Skådis board: a 45° chamfer of this many mm round the slots' front edges, for boards printed face down; 0 none. */
  skadisSlotChamfer?: number;
  /** Skådis board: cut into pieces with dovetail joints that each fit a print bed of this many mm; 0 or unset not. */
  skadisSplitBed?: number;
  /**
   * Skådis board: the edges that run through the slots instead of round them (Discussion #1427), so the next board
   * holds the other half of each slot: "left", "right", "top" and "bottom", comma-separated; unset is closed all round.
   */
  skadisOpenEdges?: string;
  /**
   * Slot Back (skadisPart rail) only: the slots' kind (Discussion #2844). "round" (left out) is the slot for round pegs
   * 20 mm across; "octagon" the eight-sided slot for eight-sided pegs 17 mm across the flats.
   */
  skadisRailSlot?: "round" | "octagon";
  /**
   * Skådis board: an open pattern through the plate between the slots, for a board that takes far less filament
   * (skadisBoardPattern.ts): a diamond mesh, octagons or Voronoi cells. Unset is the solid board. Every slot
   * and screw hole keeps a solid ring and the board a solid frame round its edge.
   */
  skadisBoardPattern?: "mesh" | "octagon" | "voronoi";
  /** Skådis board with a pattern: the rib between two openings, in mm (2 to 8); unset 3. The rings are 1.5 ribs wide. */
  skadisPatternRib?: number;
  /** Skådis bin and cup: the floor's thickness in mm; a cup without one (0) is a ring open at the bottom. */
  skadisFloor?: number;
  /** Skådis bin: the radius of its two front corners; Skådis board: of its four corners, in mm. */
  skadisCornerRadius?: number;
  /** Skådis board: its thickness in mm; the shape's depth is the board and the bosses behind it. */
  skadisBoard?: number;
  /** Skådis board: screw holes with bosses behind them in its four corners; on unless false. */
  skadisScrewHoles?: boolean;
  /**
   * Skådis board: more screw holes than the four corners, about this many mm apart across and up the board, each where
   * its column has no slot (Discussion #2533); 0 or unset the corners only.
   */
  skadisScrewSpacing?: number;
  /**
   * Skådis board: the wood screw its screw holes are made for, the thread's diameter in mm (3 to 6, Discussion #2674);
   * the hole and the countersink for the head follow it. Unset is a 4 mm screw.
   */
  skadisScrewSize?: number;
  /**
   * Skådis board split for a print bed (skadisSplitBed): every piece gets screw holes of its own in its corners, and a
   * screw spacing counts within each piece (Discussion #2674). Unset or false, the whole board shares its screw holes.
   */
  skadisPieceScrews?: boolean;
  /**
   * Skådis board: hooks on its back along the top, 40 mm apart, each where its column has no slot, to hang it in the
   * slots of another pegboard or of a rail (Discussion #3342). They take the place of the screw holes and bosses,
   * whatever skadisScrewHoles says. Unset or false, none.
   */
  skadisBoardHooks?: boolean;
  /**
   * Nordic Box: dividers on its floor, evenly spaced (Discussion #2751). X stands from the back to the front and parts
   * the width, Z from side to side and parts the depth; 0 to 8 each, unset none.
   */
  skadisDividersX?: number;
  skadisDividersZ?: number;
  /** Nordic Box: how thick its dividers are, in mm (0.8 to 5); unset 1.2 mm. */
  skadisDividerThickness?: number;
  /** Nordic Box: how high its dividers stand over the floor, in mm, at least 3; unset up to the rim. */
  skadisDividerHeight?: number;
  /**
   * Nordic Box: the dividers as a loose insert, a tray of their own with a thin plate and wall that lies in the box and
   * comes out with Separate parts.
   */
  skadisDividerInsert?: boolean;
  /**
   * Nordic Box: how wide its compartments are from left to right (Discussion #3303), two or more numbers split by spaces
   * such as "60 90 30", shared out over the inside in that ratio. They count with one divider across less than numbers
   * (skadisDividersX); unset or with another count, the dividers across stand evenly.
   */
  skadisCompartmentWidths?: string;
  /**
   * A lid made by the Lid tool: the body it closes (its id; the group, where the lid's parts were grouped with the body),
   * the settings it was made with (lidTool.ts LidOptions), the loose parts lying beside it (a pin, clips, end plugs) and,
   * with labels, the middles of the box's compartments then (from the box's middle), so each label finds its compartment again.
   * When that body is hollowed again - other compartments, another wall - the lid is made again in its place.
   * `up` says which end of the body the lid was made for: the direction that pointed up then, in the body's own frame
   * (lidGroup.ts lidBodyUp). Turned over, the body can get a second lid on its other end (Discussion #2052).
   */
  lidFor?: { body: string; options: Record<string, unknown>; parts?: string[]; rooms?: [number, number][]; up?: [number, number, number] };
  /**
   * A loose insert made by Hollow (dividers "as a loose insert"): the body it goes into (its id). When that body is
   * hollowed again or resized the insert is made again in its place, and taken away when the dividers are fixed again.
   * `rule` says how it was worked out (shellInsert.ts SHELL_INSERT_RULE), so made again it stays as it was; none up to 1.212.0.
   */
  insertFor?: { body: string; rule?: number };
  /** Transition (loft, #188): the outline at the bottom and at the top. */
  loftBottomOutline?: "round" | "rectangle" | "polygon";
  loftTopOutline?: "round" | "rectangle" | "polygon";
  /** Transition: the size of each end in mm, as set; the frame stretches them when it is dragged. */
  loftBottomWidth?: number;
  loftBottomDepth?: number;
  loftTopWidth?: number;
  loftTopDepth?: number;
  /** Transition: corner rounding of a rectangular end, in mm. */
  loftBottomCorner?: number;
  loftTopCorner?: number;
  /** Transition: number of sides of a polygonal end. */
  loftBottomSides?: number;
  loftTopSides?: number;
  /** Transition: how far the top's middle sits from the bottom's, in mm. */
  loftOffsetX?: number;
  loftOffsetZ?: number;
  /** Transition: wall thickness in mm; 0 is a solid body, more a tube open at both ends. */
  loftWall?: number;
  /** Transition: the wall at the top end in mm, when it differs from loftWall (Forum 624069); left out, it is loftWall. */
  loftTopWall?: number;
  /** Transition: straight collar length at the bottom / top end in mm (Discussion #2666); part of the total height. */
  loftBottomLip?: number;
  loftTopLip?: number;
  /** Transition: degrees the section turns from bottom to top (#205). */
  loftTwist?: number;
  /** Transition: 0 to 1, how much of an S-curve the sides take between the ends (#271). */
  loftSmooth?: number;
  /** Transition: straight pieces of a full circle in the mesh, 96 if missing (#755). */
  loftSegments?: number;
  /** Capsule: the small end's diameter as a share of the large one, 1 or missing for equal ends (#206). */
  slotEndRatio?: number;
  /** Cove: the radius of its hollow in mm; missing is the smallest the sides allow, which follows them (lib/coveGeometry). */
  coveRadius?: number;
  /** Cove: how thick its two thin ends are cut square, in mm; missing or 0 lets the hollow run out to nothing (lib/coveGeometry). */
  coveLand?: number;
  /** Torus: how thick the tube is seen from above, as a share of the outer size; the height only squashes it (#981). */
  torusTubeRatio?: number;
  /** Torus: how far the tube's cut runs round its own middle, centred on its bottom, the gap opening at the top, in degrees (1 to 360; 180 is the lower half with a flat top). */
  torusAngle?: number;
  /** Torus: how far the ring runs round from twelve o'clock, clockwise seen from above, in degrees (1 to 360). */
  torusRingAngle?: number;
  /** Cylinder: how far it runs round from twelve o'clock, clockwise seen from above, in degrees (1 to 360; less is a slice). */
  cylinderAngle?: number;
  /** Box: an open frame, only its edges, with an opening cut through it in all three directions. */
  boxFrame?: boolean;
  /** Box frame: the opening across (x, the width), along (y, the length) and up (z, the height), in mm. */
  boxFrameX?: number;
  boxFrameY?: number;
  boxFrameZ?: number;
  /** An even wall while the opening up is 0 (a tube): thinner than the corners' rounding if set so, the opening's corners following the outside at the wall's distance (Discussion #3240). Unset in older designs, which keep their look. */
  boxFrameEven?: boolean;
  /** The frame's opening from above with corners of its own rounding: off (unset), they follow the outside corners. */
  boxFrameInnerOwn?: boolean;
  /** The rounding of the opening's corners in mm, while boxFrameInnerOwn is on. */
  boxFrameInnerRadius?: number;
  /** With boxFrameInnerOwn: each opening's corners their own rounding - from above (top and bottom faces), the front (front and back) and the side (left and right), in mm. */
  boxFrameInnerEach?: boolean;
  boxFrameInnerTop?: number;
  boxFrameInnerFront?: number;
  boxFrameInnerSide?: number;
  /** Torus: a hollow tube, like a swim ring. */
  torusHollow?: boolean;
  /** Torus: the hollow tube's wall in mm. */
  torusWall?: number;
  /** Transition: degrees the top end tilts about the x axis and about the z axis (#205). */
  loftTiltX?: number;
  loftTiltZ?: number;
  /** Counterbore/countersink: diameter of the shaft below the head in mm (double countersink: the shaft between the two cones). */
  screwHoleShaft?: number;
  /** Counterbore: depth of the head pocket in mm. */
  screwHoleHeadDepth?: number;
  /** Countersink and double countersink: opening angle of the cone in degrees. */
  screwHoleAngle?: number;
  /**
   * Drill point (Discussion #621): the point angle in degrees of the cone a drill leaves at the bottom of a blind
   * hole, 60 to 150 (118 for a common twist drill); missing or 0 means a flat bottom. A cylinder, counterbore and
   * countersink take it while they are holes. The height still counts to the shoulder, the tip lies below it.
   */
  drillPointAngle?: number;
  /** Box set as a hole: corner relief (Discussion #2296), the diameter of the round hole on each corner, as on the shape. */
  cornerRelief?: number;
  /** Box, cylinder, ellipse, polygon, rounded box and slot: the flare at the foot and the top in mm, as on the shape. */
  flareBottom?: number;
  flareTop?: number;
  /** Both flares a 45-degree chamfer, as on the shape. */
  flareChamfer?: boolean;
  /** Counterbore, countersink and double countersink: a slotted hole (Discussion #1531), as on the shape. */
  screwHoleSlot?: boolean;
  /** Countersink and double countersink: how far in mm the head sits below the face (Discussion #1531), as on the shape. */
  screwHoleRecess?: number;
  /** Counterbore: a 45-degree chamfer in mm at the rim of the pocket (Discussion #1632), as on the shape. */
  screwHoleChamfer?: number;
  /** Counterbore: a closed layer in mm between the pocket and the shaft (Discussion #3327), as on the shape. */
  screwHoleBridge?: number;
  /** Port opening: rounded corners, or the lower ones cut off as on an HDMI or DisplayPort socket. */
  portProfile?: PortProfile;
  /** Port opening: extra room in mm on every side on top of the preset's, already in width and height; it lets the preset be recognised. */
  portClearance?: number;
  bentTubeProfile?: BentTubeProfile;
  bentTubeInnerProfile?: BentTubeInnerProfile;
  /** Straight tube: created as a flat washer (ISO 7089, Discussion #2556), so its size list stays available even when edited by hand. */
  washer?: boolean;
  bentTubeSize?: number;
  /** The rectangle profile's width in mm; its height is bentTubeSize. */
  bentTubeProfileWidth?: number;
  bentTubeWall?: number;
  bentTubeQuality?: number;
  text?: string;
  font?: string;
  /** Text only: bend the line along a circle instead of laying it straight. */
  textCurved?: boolean;
  /** Curved text: radius of the circle the baseline follows, in mm. */
  textRadius?: number;
  /** Curved text: letter size (em) in mm. Straight text just fills its box. */
  textSize?: number;
  /** Curved text: run along the bottom of the circle, letters pointing at the centre. */
  textInward?: boolean;
  /** Curved text: same place on the circle, letters turned upside down (read from the other side). */
  textFlipped?: boolean;
  /** Automatic kerning (#1297); a new text has it on unless this says false. */
  textKerning?: boolean;
  /** The text's spacing, letter width, column, full circle, stretch and letter edge, as the shape's own fields of the same names. */
  textSpacing?: number;
  textLetterWidth?: number;
  textVertical?: boolean;
  textFullCircle?: boolean;
  textStretch?: boolean;
  textEdge?: TextEdge;
};

export type ShapeCustomizationMap = Partial<Record<ShapeKind, ShapeCustomization>>;

export type FlushFacesMode = "calm" | "flicker" | "hatch";

export type HoleColorMode = "grey" | "body" | "custom";

export type WorkplaneWorkspaceSettings = {
  width: number;
  depth: number;
  sizePreset: string;
  /** Id of the chosen printer preset (printerPresets.generated.ts), or "" for none. */
  printer: string;
  /**
   * The design's build plates by name, "" for a plate without one, side by side along X as large as the
   * workplane (Discussion #456, buildPlates.ts). Left out, the design has one plate. A design's own, never
   * part of the default workplane.
   */
  plates?: string[];
  /** How many build plates stand in a row, the next row in front of it (Discussion #2073); left out, all in one row. A design's own, as the plates. */
  platesPerRow?: number;
  /**
   * The filament number a colour goes into a 3MF as, "#RRGGBB" to 1 to 32 (#2636, filamentNumbers.ts), set in the
   * export window: the filament it is on in the printer. A design's own, as the plates.
   */
  filaments?: Record<string, number>;
  gridBlockSize: number;
  gridBlockPreset: string;
  /** The grid preset of the unit system left by the last switch between mm and in, so switching back finds it again (#442). */
  gridBlockOtherUnits?: string;
  gridColor: string;
  /** Every how many grid steps a darker line is drawn on a millimetre grid: 5 or 10 (#143). */
  gridMajorInterval: number;
  /** Colour of those darker lines; empty takes it from the grid colour (#143). */
  gridMajorColor: string;
  /** The work area's background in the light theme; the dark themes keep their own. */
  background: string;
  /** The workplane's surface colour in the light theme. */
  surfaceColor: string;
  /** How solid the plate is when looked at from below, in percent of its usual opacity; 100 as from above, 0 only the grid (#2962). */
  surfaceOpacityBelow: number;
  /** Arrows for the X, Y and Z directions at the corner of the plate. */
  showAxes: boolean;
  /** The design's name and the printer with its build volume, written on the plate (#192). */
  showPlateLabels: boolean;
  /** The warning in the editor that bodies do not fit the chosen printer's build volume; off for parts kept beside the plate (Discussion #2649). The export still warns. */
  warnBedOverhang: boolean;
  /** The fine and darker grid lines also lie on the plate as bands that grow as you zoom in; off, they stay one pixel wide (#240). */
  gridLinesGrow: boolean;
  /** Draw an edge line on every body, not only on selected and complex ones. */
  edgeLines: boolean;
  /** Colour of those edge lines. */
  edgeColor: string;
  /** Holes drawn darker and denser, with a line round them, so they stand out among see-through bodies (#662). */
  strongHoles: boolean;
  /**
   * How solid holes are drawn, 10 to 90 percent, so one can see better where a hole meets a body (#1566).
   * 0 is automatic: 52 %, or 72 % with Show holes more clearly, as before the slider.
   */
  holeOpacity: number;
  /** The colour loose holes are drawn in (Discussion #3074): grey as ever, the colour the body has as a solid, or holeColor. */
  holeColorMode: HoleColorMode;
  /** The colour of every hole while holeColorMode is "custom". */
  holeColor: string;
  /** How overlapping coplanar faces of two bodies are drawn: calm (staggered depth offset), flicker (no depth bias, as before 1.209.0), or hatch (default: calm plus diagonal hatching on the selection's flush faces; #2902). */
  flushFaces: FlushFacesMode;
  showShadows: boolean;
  /** The camera keeps turning for a moment after you let go, and slows down. */
  cameraInertia: boolean;
  /**
   * Fast mode: turns the costly parts of the view down together - no shadows, no edge lines on
   * all bodies, no camera inertia, and the view drawn at one pixel per screen pixel.
   */
  fastMode: boolean;
  /** Lighting contrast, -100 (soft) to 100 (punchy); 0 is the original look. */
  shadeContrast: number;
  /** Soft light (#812): most of the light comes from the viewer's eye and turns with the camera, so no face is left dark or burnt out. Off by default. */
  softLighting: boolean;
  /** How dark the cast shadows are, 0 to 100 (100 = as before). */
  shadowStrength: number;
  /** How soft the shadow edges are, 0 (crisp, as before) to 100. */
  shadowSoftness: number;
  /** Where the main light comes from round the plate, -180 to 180 degrees; 0 is the front, 90 the right. */
  lightAzimuth: number;
  /** How high the main light stands, 10 to 90 degrees; 90 is straight above. */
  lightElevation: number;
  /** The sketch view's background in the light theme. */
  sketchBackground: string;
  /** The sketch view's grid colour in the light theme. */
  sketchGridColor: string;
  /** The sketch view's darker grid lines in the light theme; "" draws them from the grid colour. */
  sketchGridMajorColor: string;
  /** The sketch view's area under the grid in the light theme (#143). */
  sketchPlateColor: string;
  /** Overhangs steeper than this (degrees from vertical) show red when overhangs are shown. */
  overhangAngle: number;
  showGrid: boolean;
  clickToPlaceShapes: boolean;
  selectBeforeMove: boolean;
  /** The selection frame takes only what it encloses when dragged to the right, what it touches when dragged to the left (#430). */
  frameByDirection: boolean;
  /** Pasted parts are set in the middle of the workplane and dropped onto it, instead of where they came from (#876). */
  pasteCentered: boolean;
  /** The arrow keys, dragging and the slide and lift handles move a turned or tilted shape along its own axes; J held moves along the grid. */
  moveAlongShapeAxes: boolean;
  /** While a shape moves along its own axes, a workplane lined up with it is shown - a guide only. */
  showShapeWorkplaneWhileMoving: boolean;
  /** A double click on a sketch body opens its sketch; on a group or bundle, opens it for editing (#150). */
  doubleClickOpensSketch: boolean;
  doubleClickOpensGroup: boolean;
  /** A double click on empty workplane slides the view so that the spot comes to the middle. */
  doubleClickCentersView: boolean;
  /** Moving a shape snaps its edges and centre to other shapes, with guide lines. */
  objectSnap: boolean;
  /** While snapping to other shapes, the faces that line up are tinted and a thin pane stands on each aligned line (Discussion: forum 3D-Novize). */
  snapHighlight: boolean;
  /** An STL leaves as a plain download each time, which the browser numbers (name (1).stl), instead of writing into one linked file (#731). */
  stlAsDownload: boolean;
  /** Export > LYL, Ctrl+S and Save as leave as a plain download, without the browser's save dialog (Discussion #1449). */
  lylAsDownload: boolean;
  /** The browser asks "Leave site?" when a design is open and the tab is closed or reloaded; off by default (#683 mail). */
  confirmTabClose: boolean;
  dimensionsAlwaysVisible: boolean;
  /** The value boxes beside a selection take the colour of their axis, red X, green Y, blue Z; off by default (#1279). */
  dimensionAxisColors: boolean;
  /** A turned body shows its angles about X, Y and Z beside it while it is selected. */
  showRotationAngles: boolean;
  /** The curved arrows turn about the axes of the plate (or the placed workplane), not about the shape's own. */
  rotationArrowsOnPlate: boolean;
  /** The red X and green Y arrows round the top of a selection that move it along one axis (Discussion #1434); on by default. */
  showSlideArrows: boolean;
  /** The browser's own hover hints on buttons and handles (Discussion #2400); on by default, off removes them everywhere. */
  showHoverHints: boolean;
  /** With hover hints off, they go only over the 3D view and the sketch; the ribbon, the bars and the windows keep theirs (Discussion #2459). */
  hoverHintsOffOnWorkplaneOnly: boolean;
  /** A tool of the ribbon explains itself in a card with a picture when the mouse rests on it (Discussion #3140). */
  showToolCards: boolean;
  /** The editor opens a design with the view's scrollbars shown (Discussion #1241); the view bar still switches them. */
  startWithScrollbars: boolean;
  /** A folded view bar opens while the mouse is over its arrow and folds again once the mouse has left it (Discussion #1552). */
  viewBarOpensOnHover: boolean;
  /** The short message after a step, such as a union, with its Undo button (Discussion #1708); on by default. Off, messages that want something, warn or carry a button of their own still show. */
  showStepNotices: boolean;
  /** A click on Top or Bottom of the view cube (or 5 and 6) keeps the view turned as it stands, to the nearest quarter turn, instead of the front at the bottom (Discussion #1967); off by default. */
  viewCubeKeepsTurn: boolean;
  /** A click on a side of the view cube (or keys 1 to 6) locks the view flat to that side until released; on by default. */
  viewCubeSideLock: boolean;
  /** The 3D view centres on the part the properties panel leaves open, so the model sits in the middle of what is seen and its lines run straight ahead (viewCentre.ts); on by default. */
  viewCentredOnOpenArea: boolean;
  zoomSpeed: number;
  /** Visible − and + buttons beside the number fields in the properties panel (Discussion #3209); off by default, always on in simple mode. */
  showFieldStepButtons: boolean;
  /** One mouse wheel notch in a length field that has the focus, in millimetres; 0 is Auto (the field's own step). */
  wheelFieldStep: number;
  /** One mouse wheel notch while a handle, a body or a sketch point is dragged, or a sketch line drawn, in millimetres. */
  wheelDragStep: number;
  /** One mouse wheel notch while something is being turned, in degrees. */
  wheelTurnStep: number;
  /** How fast shifting the 3D view follows the mouse, a slider from 1 to 9; at 5 the grabbed point stays under the cursor (#1553). */
  panSpeed: number;
  /**
   * Which mouse buttons steer the view (#1013): layerling's own (right turns, middle shifts, a left drag on empty space draws
   * a selection box) or as in Bambu Studio and OrcaSlicer (a left drag on empty space turns, the right button shifts,
   * Shift and a left drag draws the box), or with the middle button's keys of Fusion or SolidWorks (#469).
   */
  mouseScheme: MouseScheme;
  units: string;
  /** With Imperial: inches as fractions (1⅝, like similar tools) or decimals (1.625). */
  inchFormat: InchFormat;
  scale: string;
  accuracy: MeasurementAccuracy;
  historyLimit: HistoryRetentionLimit;
  /** Snap steps of the user's own, offered in the snap menu next to the fixed ones. */
  customSnapGrids: CustomSnapGrid[];
  /** Imported meshes with more triangles than this are not cut, merged or intersected exactly. */
  booleanTriangleLimit: number;
  shapeCustomizations: ShapeCustomizationMap;
};

export type InchFormat = "fraction" | "decimal";

export type MouseScheme = "layerling" | "fusion" | "solidworks" | "slicer";

export type AlignAxis = "x" | "y" | "z";
export type AlignTarget = "min" | "center" | "max";
export type AlignHandleStatus = {
  axis: AlignAxis;
  target: AlignTarget;
  disabled: boolean;
  aligned: boolean;
  title: string;
  /** The same dot with Alt held: it stretches the parts to the reference instead of moving them (#998). */
  size?: { disabled: boolean; aligned: boolean; title: string };
  /** A side dot with Ctrl held: puts each moving part's middle onto that side of the reference (#2659). */
  middle?: { disabled: boolean; aligned: boolean; title: string };
  /**
   * On the middle dot of an axis: the dot beside the line that spreads the parts with equal gaps between them
   * (alignDistribute.ts). `gapDisabled` and `gapTitle` are for Alt on it, which asks for a gap to type in.
   */
  spread?: { disabled: boolean; aligned: boolean; title: string; gapDisabled: boolean; gapTitle: string };
};

/** Equal gaps on the align dots: null spreads them evenly, a number is the gap typed in, in millimetres. */
export type AlignSpread = { gap: number | null };

/** A point of a text's curve, with the Bezier handles before and after it; a side without both its handles is straight. */
export type TextPathPoint = { x: number; z: number; in?: { x: number; z: number }; out?: { x: number; z: number } };

/** The curve a text's baseline follows (Discussion #1853), in mm, x and z as the text lies. */
export type TextPath = {
  points: TextPathPoint[];
  closed?: boolean;
  /** The letters stand upright instead of leaning along the curve. */
  upright?: boolean;
};

export type SketchPoint = {
  id: string;
  x: number;
  z: number;
  handleIn?: { x: number; z: number };
  handleOut?: { x: number; z: number };
  mode?: "corner" | "smooth" | "split";
  /** Part of a locked outline (#653): the point keeps its place, and the sides between locked points stay as they are. */
  locked?: boolean;
};

export type SketchSegment = {
  id: string;
  startId: string;
  endId: string;
  kind?: "line" | "bezier" | "smooth";
  /** A construction line (#229): drawn dashed, never part of the body, points snap to its crossings. */
  construction?: boolean;
};

export type SketchImage = {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  pixelWidth: number;
  pixelHeight: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  opacity?: number;
  /** How the picture is shown, to see it better while drawing over it (#2914): added to each colour before the contrast, -1 to 1, none is 0. */
  brightness?: number;
  /** The same, as a factor around mid grey, 0.1 to 4, none is 1. Neither changes the picture or what Trace reads. */
  contrast?: number;
  lockAspect?: boolean;
  locked?: boolean;
  /** Turned on the plate by this many degrees, counter-clockwise (#216). */
  rotation?: number;
  /** The shares of the picture cut away on each side (#216); width and depth are the part that is shown. */
  crop?: { left: number; top: number; right: number; bottom: number };
};

/** Where the wall of a stroked closed outline lies against the drawn line; "grow" keeps the area and widens it by the width (#215), "shrink" keeps it and moves its edge in by the width (#558). */
export type SketchStrokeAlign = "center" | "inside" | "outside" | "grow" | "shrink";
export type SketchStrokeSide = "left" | "right";
export type SketchStrokeJoin = "miter" | "round" | "bevel";
export type SketchStrokeCap = "flat" | "square" | "round";
/**
 * A layer of a name tag or an icon tag laid in flush instead of stacked: all layers end on the same top. Every layer above the
 * bottom one is `depth` high; the bottom one keeps its own height and carries the others. Each layer has a pocket `depth` deep
 * in its top, the shape of the layer above it (`pocket`: that layer's widening, corners and holes), which that layer fills - so
 * the colours lie side by side on one flat face, none on another. `height` is the layer's own height in the stack, kept so the
 * stack comes back as it was when it is stacked again. The top layer has no pocket.
 */
/**
 * Text on the back of a name tag or an icon tag (phone number, e-mail): its lines (Enter starts a new one), centred
 * under each other and sunk `depth` mm into the bottom layer's underside, mirrored so they read from below. `size` is
 * a capital's height in mm, at the most (text that does not fit is made smaller, `fitted`); `font` the letters' typeface (the name tag's own, else the usual one). With `fill`, a part
 * in that colour fills the letters flush with the underside. Kept on the bottom layer, the fill part flagged as such.
 */
export type TagBack = { text: string; size: number; depth: number; font?: string; /** The font picked for the back itself; without it a name tag's back takes the tag's own font. */ ownFont?: string; fill?: string; /** Set by the build: some letters reached past the bottom layer's outline and were cut off. */ clipped?: boolean; /** Set by the build: the smaller letter height the text was made at to fit. */ fitted?: number };

/**
 * A cable channel along the underside of a name tag (Discussion #2887): the tag is pressed onto a cable (USB, UTP) and
 * holds it. `diameter` is the cable's, `play` the printer's play added round it when it was set, `grip` how much
 * narrower than the cable the opening in the underside is, so the cable snaps in. The channel runs along the letters,
 * under their middle, with a 45 degree point on top so it prints without supports. Kept on the bottom layer.
 */
export type TagCable = { diameter: number; grip: number; play: number };

export type FlushLayer = {
  depth: number;
  height: number;
  pocket?: { grow: number; join?: SketchStrokeJoin; silhouette?: boolean; /** The layer above is a plate: a rectangle round the whole text (Discussion #2604). */ plate?: boolean };
};

/**
 * A sketch drawn as a line of this width instead of a filled area (#154). `edge` makes the wall a cutting edge (#982): its top
 * runs in to that width with a 45° chamfer on both sides; only for a line inside, outside or centred, and narrower than the line.
 */
export type SketchStroke = { width: number; align: SketchStrokeAlign; join: SketchStrokeJoin; cap: SketchStrokeCap; edge?: number; side?: SketchStrokeSide };
/** Where a name tag's key ring hole sits, seen from above (#215). */
export type TextKeyringSide = "left" | "right" | "top";
/**
 * A key ring hole on a text (#215): a round hole `offset` mm beyond the letters' box on `side`,
 * centred on that side, or `along` mm off its middle (#671: up on the left and right, to the
 * right on top). With `ear` the text also grows a round ear round the hole that joins
 * its outline - the bottom layer of a name tag; the layers above only get the hole where it
 * reaches them. The box grows by the ear on that side; the letters keep their size.
 */
export type TextKeyring = { side: TextKeyringSide; diameter: number; offset: number; along?: number; ear?: boolean; free?: FreeKeyring };

/**
 * A key ring hole placed freely (#598), where a key ring tab of its own was put and then fixed to
 * the tag: the hole's middle `dx`/`dz` mm from the corner of the letters' or icon's box it is
 * nearest to (`ax` -1 left, 1 right; `az` -1 top, 1 bottom, seen from above), so it keeps to that
 * corner when the words or the size change. The ear runs from the hole `length` mm towards
 * `angle` degrees (0 along +x, 90 along +z) and ends straight there. `side` and `along` are not used with it.
 */
export type FreeKeyring = { ax: -1 | 1; az: -1 | 1; dx: number; dz: number; angle: number; length: number };

/**
 * A key ring hole in an extruded sketch (#391): its middle in the sketch's own mm, its size, the side it is on and whether the layer has the ear.
 * `along` is how far the card moved it off the middle of its side (#671), kept so the card reads it back; `free` (#598) when it was placed freely.
 */
export type SketchKeyring = { side: TextKeyringSide; diameter: number; x: number; z: number; along?: number; ear?: boolean; free?: FreeKeyring };
/**
 * A sketch built set in from its outlines: every edge `distance` mm inward, every corner rounded to
 * `radius` mm. The face tool keeps the outline of the face it pushes out or in here and builds the
 * inset from it, as a stroked sketch keeps its line.
 */
export type SketchInset = { distance: number; radius: number };

/**
 * A note on an open sketch, in the sketch's own mm. In the 3D view it is an ordinary note pinned to
 * the sketch body; `offPlane` keeps where it stands off the sketch's plane when it came from there:
 * a share of the height for an extrusion or a sweep (0.5, the top, when left out), an angle round
 * the axis for a revolve (the middle of the turn when left out).
 */
export type SketchNote = { id: string; text: string; x: number; z: number; collapsed?: boolean; offPlane?: number };

export type SketchProfile = {
  points: SketchPoint[];
  segments: SketchSegment[];
  images?: SketchImage[];
  stroke?: SketchStroke;
  /** Built without its holes: only the outermost outlines count, as the usual Silhouette (#197). */
  silhouette?: boolean;
  /** A key ring hole cut through the body, with its ear on the bottom layer of an icon tag (#391). */
  keyring?: SketchKeyring;
  /** A layer of an icon tag laid in flush, as a name tag's (textFlush): see FlushLayer. */
  flush?: FlushLayer;
  /** The bottom layer of an icon tag with text on its back: see TagBack. With `backFill` the part that fills that text. */
  back?: TagBack;
  backFill?: boolean;
  /** Built set in from its outlines by the face tool: the body keeps the face's outline and builds the inset from it. */
  inset?: SketchInset;
  /** Which edge of a swept cross-section runs along the path: "center" (the default, left out) or "left"/"right" as seen along the path. */
  sweepAnchor?: SweepAnchor;
  /** How large a swept cross-section is at the end of its path, in percent of its start: 100 (the default, left out) keeps its size. */
  sweepEndSize?: number;
  /** The sketch body's notes, only while the sketch is open, so that undo takes them along; a body never keeps them here. */
  notes?: SketchNote[];
};

/**
 * A logo on a name tag's front (Discussion #2604): one outline, traced from an SVG or a picture as the icon tag's,
 * standing left or right of the letters or above them. Every layer of the tag carries it, so the layers under the
 * letters grow round letters and logo together; `draw` says what a layer draws of it.
 */
export type TextLogo = {
  /** The outline's rings (even-odd), x and z about its own middle, its longer side 1 long. */
  rings: [number, number][][];
  /** Its longer side, in mm. */
  size: number;
  /** Where it stands beside the letters. */
  place: TextLogoPlace;
  /** "with": letters and logo (the layers under the letters); "without": the letters alone (their own layer); "only": the logo alone (its part). */
  draw: "with" | "without" | "only";
  /** Its colour: the logo's part keeps it, the layers under the letters carry it along. */
  color?: string;
  /** The file it was traced from, shown on the card. */
  name?: string;
};

export type TextLogoPlace = "left" | "right" | "top";

/** Where the cross-section of a sweep sits on its path, across it. */
export type SweepAnchor = "left" | "center" | "right";

export type SketchOperation = "extrude" | "revolve" | "sweep";

/** Spur, helical, herringbone and bevel gears; a ring gear, rack, worm, worm wheel and ratchet wheel (#201, #265, #2603, #2707). */
export type GearType = "spur" | "helical" | "herringbone" | "bevel" | "internal" | "rack" | "worm" | "wormWheel" | "ratchet";
export type GearProfile = "involute" | "round" | "simple";
/** Free rotation direction of a ratchet wheel (Discussion #2707): the sloped flank glides past a pawl in this direction and the steep flank locks the other way. */
export type RatchetDirection = "clockwise" | "anticlockwise";

/** A Gridfinity bin, the baseplate bins stand in, or a tray of any size with a flat bottom (#837). */
export type GridfinityType = "bin" | "baseplate" | "tray";
/** How a label shelf's corners are finished where it meets a wall or another shelf. */
export type GridfinityLabelCorner = "round" | "chamfer";
/** Where a Gridfinity bin's label on the outside of a wall goes (Discussion #2509): in a pocket in the wall, or on a wedge outside it. */
export type GridfinityLabelOutside = "wall" | "wedge";
/**
 * A label in one compartment of a Gridfinity bin with dividers (#554): column 0 is the left, row 0 the back. It stands
 * against one side of the compartment, the bin's wall or a divider; `length` is a share of that side in per cent (10 to
 * 100, missing the full length), `align` where a shorter one sits along it (start towards -x on a back or front side and
 * towards -z on a left or right one; missing the middle), `width` how far it reaches out in mm (missing 14, within what
 * the compartment takes), `text` the letters raised on it (#1308), up to 24 characters.
 */
export type GridfinityCompartmentLabel = {
  column: number;
  row: number;
  side: "back" | "front" | "left" | "right";
  length?: number;
  align?: "start" | "middle" | "end";
  width?: number;
  text?: string;
};

/**
 * One compartment of a Gridfinity bin with dividers split further (#1799): column 0 is the left, row 0 the back, as for
 * a label. `x` is how many parts it is split into across and `z` how many deep, each a whole number from 1 (missing is
 * 1); the parts are evenly spaced, with dividers as thick and as high as the bin's between them, unless their walls were
 * moved: `positionsX` and `positionsZ` are then each wall's middle in mm from the compartment's left or back face, as
 * `gridfinityDividerPositionsX` and `Z` are the bin's dividers'.
 */
export type GridfinityCompartmentSplit = {
  column: number;
  row: number;
  x?: number;
  z?: number;
  positionsX?: number[];
  positionsZ?: number[];
};

/**
 * A Gridfinity bin's side switched open, opened only partly (#455): a notch from the lip's top down `depth` mm, `width`
 * mm wide, at its place along the side's straight part: `align` start (towards -x on a back or front side, towards -z on
 * a left or right one), middle or end, and `distance` mm from that end; a missing value is the full depth, the full
 * wall, the middle or 0. At the full depth and the full wall the side is open as before.
 */
export type GridfinityOpening = {
  side: "back" | "front" | "left" | "right";
  depth?: number;
  width?: number;
  align?: "start" | "middle" | "end";
  distance?: number;
};

/** A point of a Gridfinity baseplate's outline (#1061), in the plate's own frame: x across, z deep, in mm. */
export type GridfinityOutlinePoint = { x: number; z: number };

/** Was aus dem Gewinde wird: Stange, Schraube, Mutter oder das Loch dafuer. */
export type ThreadRole = "rod" | "screw" | "nut" | "bore";
export type ThreadHead = "cylinder" | "countersunk" | "hex" | "square" | "flange" | "wing" | "knob" | "round" | "hammer";
/** What drives a screw: a recess in its free head face (#1052). */
export type ThreadDrive = "hex" | "torx" | "phillips" | "slot" | "robertson" | "none";
export type ThreadHand = "right" | "left";
export type SpringForm = "coil" | "flat";
export type FlatSpringPattern = "round" | "zigzag" | "square" | "spiral";
export type FlatSpringEnds = "eye" | "tab" | "none";
/**
 * Die Zahnform: scharfe ISO-Spitze, flache Trapezflanke, rundes Profil oder
 * das Whitworth-Profil der G-Rohrgewinde (55 Grad, Kuppe und Grund gerundet).
 */
export type ThreadProfile = "v" | "trapezoidal" | "round" | "whitworth" | "custom";

/** A finer cut of an exact revolved body than the usual: see SketchRevolveSettings.smoothness. */
export type SketchRevolveSmoothness = "fine" | "extraFine";

export type SketchRevolveSettings = {
  startAngle: number;
  sweepAngle: number;
  sides: number;
  quality: number;
  /**
   * How finely an exact revolved body is cut into facets (Discussion #1426): left out the usual fineness of a sketch body,
   * finer for a large round pot whose facets showed on the print. More triangles, so only where they are wanted.
   */
  smoothness?: SketchRevolveSmoothness;
  /**
   * How far the profile climbs per full turn, in mm. Left out or 0 the profile turns into rings; above
   * 0 it winds up as one continuous strand (a coil, a filament spool) and the sweep may run past a
   * turn. A positive sweep winds right-handed, a negative one left-handed.
   */
  pitch?: number;
};

/** A side of a body as seen from the workplane: up/down and the four sides of the plate. */
export type ShellSide = "top" | "bottom" | "front" | "back" | "left" | "right";

/**
 * Which faces a hollowed body leaves open, measured against the world's axes:
 * any set of sides, or one of the names the Hollow tool had before it took
 * every side ("top-bottom" is a frame, "none" sealed all round).
 */
export type ShellOpenings = "none" | "top" | "bottom" | "top-bottom" | ShellSide[];

/**
 * How the inner walls meet where the offset faces move apart: "round" is
 * OCCT's arc join (radius = wall thickness), "sharp" extends the faces until
 * they intersect.
 */
export type ShellEdges = "round" | "sharp";

export type EdgeTreatmentFeature = {
  /**
   * "shell" hollows the body: `amount` is then the wall thickness. "deleteFace" deletes faces and closes the gap (#451). "offset" moves every face by `amount` (#919).
   * "surfaceTexture" lays a relief onto the body: `amount` is its depth, and the entry keeps the body under it.
   */
  kind: "fillet" | "chamfer" | "chamfillet" | "shell" | "deleteFace" | "offset" | "surfaceTexture";
  amount: number;
  edgeCount: number;
  /** The edges picked, as the tool numbered them on the body before this treatment: "Edit" picks them again (#227). */
  edgeIds?: number[];
  /**
   * The edges were numbered on the exact body of a picture frame, patties, SKÅDIS hook or model house part (19.12.2026 on).
   * Before, these shapes went to the edge tool as their mesh, which numbers its edges otherwise: an entry without this
   * has its edges found again by where they lie on the mesh body (lib/cadProfileExtrusion.ts, EXACT_SINCE_MESH_NUMBERED).
   */
  exactNumbered?: true;
  /**
   * The edges were numbered on a group whose parts were moved flush, by a rounding, before they were joined (lib/cadFlushParts.ts,
   * Issue #3147). The body then has fewer edges, so an entry without this is prepared with the parts where they lie.
   */
  flushParts?: true;
  chamferAngle?: number;
  /** Only for a fillet of one edge (#687): the radius at the edge's end, `amount` the one at its start. */
  endAmount?: number;
  /** Only for a fillet (Issue #198): how far it reaches down the faces beside the flat one it is measured on, `amount` its reach along that one. */
  sideAmount?: number;
  /** Only for a fillet (#1160): the edges were scooped out (a concave fillet) instead of rounded. */
  concave?: boolean;
  /** Only for a fillet or chamfer (Discussion #2775): the edges were run out into a foot (a negative size) instead of cut back. */
  outward?: boolean;
  /** Only for an outward chamfer (Discussion #3214): `chamferAngle` was applied to the outward wedge; saved outward chamfers without this flag were built at 45 degrees and keep 45 degrees when rebuilt. */
  outwardAngle?: true;
  openings?: ShellOpenings;
  /** Only for "shell" and "offset"; missing means "round". */
  shellEdges?: ShellEdges;
  /** Only for "shell" with the top open: the height in mm of the collar round the top and of the groove under the wall, so one stands on the next; missing means none. */
  shellStack?: number;
  /** Only with `shellStack`: the foot hollow (the floor on the plate) instead of solid, and a grip recess `grip` mm wide, `gripDepth` deep, at the front of the bottom. */
  shellStackFoot?: { hollow?: boolean; grip?: number; gripDepth?: number };
  /** Only for "shell" with the top open: a Gridfinity baseplate in the floor with at most `cells` cells; with `fit` the walls are thickened to the cells. */
  shellGrid?: { cells: number; fit?: boolean; magnets?: boolean; magnet?: { diameter?: number; height?: number; gap?: number; shape?: "round" | "hex" }; screws?: boolean };
  /** Only for "shell" with the top open: this many dividers across (x) and along (z) the inside, evenly spaced. */
  shellDividers?: { x: number; z: number; height?: number; thickness?: number; manual?: boolean; walls?: { dir: "x" | "z"; at: number; from: number; to: number; slant?: number }[]; angle?: number; scoops?: { x: number; z: number; side: "front" | "back" | "left" | "right" }[]; scoopRadius?: number; pockets?: { points: { x: number; z: number }[]; depth: number }[]; pocketFill?: number; insert?: boolean; insertPlay?: number; insertKnob?: "knob" | "bar" | "bow" | "cup" | "notch"; insertKnobSize?: number; insertRails?: "under" | "sides"; insertRailSize?: number; insertFront?: "flat" | "bevel" | "frame" };
  /** Only for "shell" with the top open (#1663): the width in mm of a ledge round the inside of the wall for a plate to rest on; missing means none. */
  shellShelf?: number;
  /** Only with `shellShelf`: how high in mm the top of the ledge lies above the inside of the floor. */
  shellShelfHeight?: number;
  /** Only with `shellShelf` (#1981): the underside of the ledge falls at 45 degrees from a short straight front edge to the wall, so it prints without supports; missing means flat. */
  shellShelfSlope?: boolean;
  /** Only with `shellShelf` (#2065): this many ledges up the wall, each one above a step narrower; missing means one. */
  shellShelfCount?: number;
  /** Only with `shellShelfCount`: how far in mm the top of each ledge lies above the top of the one below it. */
  shellShelfSpacing?: number;
  /** Only for "shell" with the bottom closed (#2466): the floor's thickness in mm, measured from the underside of the body to the inside of the floor; missing means as thick as the wall. Not with `shellStack` or `shellGrid`, which set the floor themselves. */
  shellFloor?: number;
  /** Only for "shell" (Discussion #2753): the wall grown outward round the body, which becomes the cavity; missing means inward. Not with a floor of its own, stacking, a Gridfinity floor, dividers or ledges. */
  shellOutward?: boolean;
  /** Only with `shellOutward` (Discussion #3125): the room in mm between the body and the wall on every closed side but the bottom; missing means none, the cavity exactly as large as the body. */
  shellClearance?: number;
  /** Only for "offset": the faces moved inward, the body shrunk; missing means grown. */
  offsetShrink?: boolean;
  /** Only for "offset" (#1057): only the sides moved, flat tops and bottoms kept at their heights; missing means every face. */
  offsetSideways?: boolean;
  /** Only for "deleteFace": the faces deleted, as the tool numbered them on the body before. */
  faceIds?: number[];
  faceCount?: number;
  /** Only for "surfaceTexture": the settings it was made with, masks included. */
  surfaceTexture?: import("@/lib/surfaceTexture").SurfaceTextureSettings;
  /**
   * Only for "surfaceTexture" with loose bricks: where each brick was laid, six numbers in mm (its middle and a corner,
   * as seen from the body), to tell whether someone worked on them since (looseBricksChanged).
   */
  looseParts?: number[];
};

export type EdgeTreatmentHistoryEntry = {
  id: string;
  createdAt: number;
  feature: EdgeTreatmentFeature;
  before: WorkplaneShape;
  appliedFrame?: {
    x: number;
    z: number;
    elevation: number;
    width: number;
    depth: number;
    height: number;
    rotation: number;
    rotationX: number;
    rotationZ: number;
    mirrorX: boolean;
    mirrorY: boolean;
    mirrorZ: boolean;
  };
};

export type CadDisplayEdge = {
  points: number[];
};

export type CadBrepFrame = {
  x: number;
  z: number;
  elevation: number;
  width: number;
  depth: number;
  height: number;
  sourceTransform?: number[];
};

/**
 * Where a sketch body's sketch lay once an edge treatment or hollowing baked its turn and place into its exact
 * body (#1006): `transform` takes sketch points (y up from the sketch) into the exact body's own coordinates, `height`
 * is the body's own and `anchor` the point of the outline under its middle, as they were before. Along which of its axes
 * it was mirrored is kept beside the transform, which only turns and moves.
 */
export type SketchPose = {
  transform: number[];
  height: number;
  anchor: { x: number; z: number };
  mirrorX?: boolean;
  mirrorY?: boolean;
  mirrorZ?: boolean;
};

/**
 * Was ein Koerper war, bevor eine Drehung ihn in ein Netz gebacken hat.
 *
 * Gedreht wird um die Mitte des Rahmens, und danach muss der Rahmen neu
 * aufgesetzt werden - sonst sinkt ein gekippter Koerper durch die
 * Arbeitsebene. Genau dafuer backt der Editor ihn in ein Netz. Seine Bauwerte
 * (Durchmesser, Zahnzahl, Steigung ...) bleiben dabei am Datensatz stehen;
 * hier steht nur, was das Backen ueberschrieben hat. Zusammen reicht das, um
 * den Koerper auf Wunsch neu zu bauen, wieder zu drehen und wieder zu backen.
 */
export type ParametricSource = {
  kind: ShapeKind;
  width: number;
  depth: number;
  height: number;
  size: number;
  /** Die aufgelaufene Drehung in Grad, so wie sie wieder aufzutragen ist. */
  rotation: number;
  rotationX: number;
  rotationZ: number;
  taperTopWidth?: number;
  taperTopDepth?: number;
  taperBottomWidth?: number;
  taperBottomDepth?: number;
  extrudeTwist?: number;
  extrudeTopOffsetX?: number;
  extrudeTopOffsetZ?: number;
  slopeEnd?: number;
  slopeSide?: "back" | "front" | "left" | "right";
  slopeCurve?: number;
  slopeFrom?: "end" | "middle" | "arch";
  sideDrop?: number;
  sideCurve?: number;
  narrowEnd?: number;
  narrowSide?: "back" | "front" | "left" | "right";
  narrowCurve?: number;
  narrowStart?: number;
  narrowBoth?: boolean;
};

export type CadPrimitiveFrame = {
  kind: "box" | "cylinder" | "cone" | "sphere" | "torus";
  width: number;
  depth: number;
  height: number;
  radius?: number;
  baseRadius?: number;
  topRadius?: number;
  majorRadius?: number;
  minorRadius?: number;
  sectionAngle?: number;
  ringAngle?: number;
  boxFrame?: { x: number; y: number; z: number; radii?: [number, number, number, number]; innerRadii?: [number, number, number, number]; sideRadii?: [number, number]; ends?: [number, number] };
  cavityRadius?: number;
  frame: CadBrepFrame;
};

/** Which end of a text's letters takes the edge: the top (left out), the bottom or both. */
export type TextEdgeSide = "top" | "bottom" | "both";

/**
 * The edge of a text's letters: rounded or chamfered, `size` mm wide and high (#225), on the top
 * unless `side` says the bottom or both ends; only "bottom" and "both" are stored.
 */
export type TextEdge = { kind: "round" | "chamfer"; size: number; side?: "bottom" | "both" };

/** A section of a transition between its bottom and its top (#1034). */
export type LoftMiddleSection = {
  /** Where it stands, as a share of the height from the bottom, 0 to 1. */
  at: number;
  outline: "round" | "rectangle" | "polygon";
  width: number;
  depth: number;
  /** Corner rounding of a rectangle, in mm. */
  corner?: number;
  /** Sides of a polygon. */
  sides?: number;
  /** How far its middle sits from the bottom's middle, in mm. */
  offsetX?: number;
  offsetZ?: number;
};

/** How finely a blend is worked out: the finer, the longer it takes (lib/blendShapes.ts). */
export type BlendDetail = "coarse" | "medium" | "fine";

/** What a group does with its parts when it is resized (Discussion #526); see WorkplaneShape.groupResize. */
export type GroupResizeMode = "stretch" | "keepParts";

export type WorkplaneShape = {
  id: string;
  name: string;
  /**
   * What the body was while it got its name from the editor ("Box"), kept when a tool makes something else of it - a mesh
   * by hollowing, say - so the name goes on being shown in the language (shapeCatalog.ts, keepDefaultName).
   */
  defaultNameOf?: { kind: ShapeKind; archPartModel?: string; polygonRoof?: boolean; washer?: boolean };
  /** Somebody typed this name although the editor hands out the same one ("Box"): it is shown as typed, in every language. */
  nameTyped?: boolean;
  kind: ShapeKind;
  color: string;
  hole?: boolean;
  x: number;
  z: number;
  elevation?: number;
  size: number;
  width: number;
  depth: number;
  height: number;
  rotation: number;
  rotationX?: number;
  rotationZ?: number;
  mirrorX?: boolean;
  mirrorY?: boolean;
  mirrorZ?: boolean;
  radius?: number;
  steps?: number;
  sides?: number;
  bevel?: number;
  segments?: number;
  topRadius?: number;
  baseRadius?: number;
  /** Curved cone (#1211): the top's diameter as a share of the bottom's, 0 to 1. */
  curvedConeTop?: number;
  /** Curved cone: how far the side bends, -1 inward (a trumpet) to 1 outward (a dome). */
  curvedConeBend?: number;
  /** Trapezohedron (#3182): how much of the top tip is cut flat, in percent (0 = tip, 100 = belt corners). */
  trapezohedronTopFlat?: number;
  /** Trapezohedron (#3182): how much of the bottom tip is cut flat, in percent (0 = tip, 100 = belt corners). */
  trapezohedronBottomFlat?: number;
  /** Shaped cylinder (shapedCylinder.ts): how far the top bulges out in the middle, mm; negative dishes it in. */
  shapedTop?: number;
  /** Shaped cylinder: the same for the bottom, outwards positive; read only while shapedBottomMode is "own". */
  shapedBottom?: number;
  /** Shaped cylinder: the bottom by itself (absent), in the same curve as the top ("follow") or its mirror image ("mirror"). */
  shapedBottomMode?: "own" | "follow" | "mirror";
  /** Shaped cylinder: the rounding of the upper and of the lower rim, mm; of the opening's rims too. */
  shapedTopRim?: number;
  shapedBottomRim?: number;
  /** Shaped cylinder: the wall round an opening through the middle, mm; absent or 0 is solid. */
  shapedWall?: number;
  /** Shaped cylinder, seen from above: the back's curve, 100 round, 0 straight, down to -100 pushed in. */
  shapedSide?: number;
  /** Shaped cylinder: where it is widest, in per cent of the length from the back (20 to 80, 50 in the middle). */
  shapedWidest?: number;
  /** Shaped cylinder: how full the outline's curves are, 0 an ellipse to 100. */
  shapedFullness?: number;
  /** Turning knob (turningKnob.ts, Discussion #3116): grip style. */
  turningKnobGrip?: "star" | "wing" | "pointer" | "fluted";
  /** Turning knob: outer diameter for star and fluted grips, mm. */
  turningKnobDiameter?: number;
  /** Turning knob: lobe count for star grip (3 to 12). */
  turningKnobLobes?: number;
  /** Turning knob: notch depth from outer radius for star grip, mm. */
  turningKnobNotchDepth?: number;
  /** Turning knob: convex tip arc radius for star grip, mm. */
  turningKnobTipRadius?: number;
  /** Turning knob: overall length for wing and pointer grips, mm. */
  turningKnobLength?: number;
  /** Turning knob: hub diameter for wing and pointer grips, mm. */
  turningKnobHubDiameter?: number;
  /** Turning knob: arm width at the hub for wing and pointer grips, mm. */
  turningKnobArmWidth?: number;
  /** Turning knob: arm width at the tip for wing and pointer grips, mm. */
  turningKnobArmTipWidth?: number;
  /** Turning knob: flute count for fluted grip (12 to 60). */
  turningKnobFlutes?: number;
  /** Turning knob: flute depth for fluted grip, mm. */
  turningKnobFluteDepth?: number;
  /** Turning knob: collar height on top of the grip, mm (0 = none). */
  turningKnobCollarHeight?: number;
  /** Turning knob: collar diameter, mm. */
  turningKnobCollarDiameter?: number;
  /** Turning knob: 45-degree chamfer on both ends of the grip, mm (0 = none). */
  turningKnobChamfer?: number;
  /** Turning knob: centre hardware type. */
  turningKnobCenter?: "hex" | "insert" | "shaft" | "round" | "none";
  /** Turning knob: metric hex size (M3..M20) or "custom". */
  turningKnobHexSize?: "M3" | "M3.5" | "M4" | "M5" | "M6" | "M8" | "M10" | "M12" | "M14" | "M16" | "M20" | "custom";
  /** Turning knob: custom hex width across flats, mm. */
  turningKnobHexAcrossFlats?: number;
  /** Turning knob: custom hex through clearance hole diameter, mm. */
  turningKnobHexHoleDiameter?: number;
  /** Turning knob: hex pocket depth, mm. */
  turningKnobPocketDepth?: number;
  /** Turning knob: which side the hex pocket opens on ("grip" or "collar"). */
  turningKnobPocketSide?: "grip" | "collar";
  /** Turning knob: print clearance added to hex across-flats, mm. */
  turningKnobPocketRoom?: number;
  /** Turning knob: heat-set insert preset name or "custom". */
  turningKnobInsertSize?: string;
  /** Turning knob: custom insert hole diameter, mm. */
  turningKnobInsertDiameter?: number;
  /** Turning knob: custom insert length, mm. */
  turningKnobInsertLength?: number;
  /** Turning knob: blind hole depth for shaft and round centres, mm (0 = through). */
  turningKnobHoleDepth?: number;
  /** Shelf connector (shelfConnector.ts, Discussion #3181): layout type. */
  shelfConnectorType?: "corner" | "t" | "cross" | "straight" | "corner3d";
  /** Shelf connector: common board thickness, mm. */
  shelfConnectorBoardThickness?: number;
  /** Shelf connector: whether each arm has its own board thickness. */
  shelfConnectorPerArm?: boolean;
  /** Shelf connector: board thickness of the right (+X) arm, mm. */
  shelfConnectorBoardRight?: number;
  /** Shelf connector: board thickness of the left (-X) arm, mm. */
  shelfConnectorBoardLeft?: number;
  /** Shelf connector: board thickness of the front (+Z) arm, mm. */
  shelfConnectorBoardFront?: number;
  /** Shelf connector: board thickness of the back (-Z) arm or 3D corner back board, mm. */
  shelfConnectorBoardBack?: number;
  /** Shelf connector (3D corner): board thickness of the bottom board, mm. */
  shelfConnectorBoardBottom?: number;
  /** Shelf connector (3D corner): board thickness of the side board, mm. */
  shelfConnectorBoardSide?: number;
  /** Shelf connector: alignment when opposite arms differ in thickness. */
  shelfConnectorAlign?: "centered" | "flush";
  /** Shelf connector: total extra width added to each channel (channel = board + clearance), mm. */
  shelfConnectorClearance?: number;
  /** Shelf connector: how far each arm extends from the edge of the node (or pocket back wall on 3D corner) to the open end, mm. */
  shelfConnectorArmLength?: number;
  /** Shelf connector: depth of the U-channel above the base, mm. */
  shelfConnectorGripDepth?: number;
  /** Shelf connector: side wall thickness (or plate wall thickness on 3D corner), mm. */
  shelfConnectorWall?: number;
  /** Shelf connector: closed base thickness on the build plate, mm. */
  shelfConnectorBase?: number;
  /** Shelf connector: inner corner brace (flat types) or free far-corner treatment (3D corner). */
  shelfConnectorBrace?: "none" | "straight" | "rounded";
  /** Shelf connector: inner corner brace size / far-corner bevel or fillet size, mm. */
  shelfConnectorBraceSize?: number;
  /** Shelf connector: screw hole through the base into each board's end edge. */
  shelfConnectorBaseScrews?: boolean;
  /** Shelf connector: screw hole through both walls/plates into the board faces. */
  shelfConnectorSideScrews?: boolean;
  shelfConnectorCountersinkInside?: boolean;
  /** Shelf connector: screw clearance hole diameter, mm. */
  shelfConnectorScrewHole?: number;
  /** Shelf connector: screw countersink head diameter, mm (equal to hole = no countersink). */
  shelfConnectorScrewHead?: number;
  /** Shelf connector (3D corner): stand tilted on the cut corner foot so it prints without supports (default true). */
  shelfConnectorStandOnCorner?: boolean;
  /** Pipe fitting (pipeFittingPlan.ts, Discussion #3212, #3231, #3333): fitting type. */
  pipeFittingType?: "elbow" | "coupler" | "tee" | "wye" | "cross" | "doubleWye" | "doubleElbow";
  /** Pipe fitting (tee & wye, Discussion #3230): curve the branch smoothly out of the run instead of joining straight. */
  pipeFittingCurvedBranch?: boolean;
  /** Pipe fitting: bend angle (elbow 15..180 deg, doubleElbow 60..90 deg) or branch angle (wye/doubleWye 30..60 deg, curved wye 60..90 deg). */
  pipeFittingAngle?: number;
  /** Pipe fitting (elbow, doubleElbow, or tee/wye with curved branch): bend radius on the centre line, mm. */
  pipeFittingBendRadius?: number;
  /** Pipe fitting (coupler, Discussion #3231): straight piece between the two ends' cones, 0..200 mm (default 0). */
  pipeFittingMiddleLength?: number;
  /** Pipe fitting: uniform wall thickness measured square to the wall, mm. */
  pipeFittingWall?: number;
  /** Pipe fitting: fit clearance per side for all ends, mm. */
  pipeFittingClearance?: number;
  /** Pipe fitting: end A (bottom, upright) connection type. */
  pipeFittingEndAConnection?: "socket" | "spigot";
  /** Pipe fitting: end A nominal pipe diameter (OD for socket, ID for spigot), mm. */
  pipeFittingEndADiameter?: number;
  /** Pipe fitting: end A socket depth or spigot reach, mm. */
  pipeFittingEndALength?: number;
  /** Pipe fitting (elbow, Discussion #3212): from the centre of the bend to end A's opening, mm; unset = as short as it goes. */
  pipeFittingEndACentre?: number;
  /** Pipe fitting: end B (elbow/doubleElbow right outlet / coupler, tee, wye, cross & doubleWye top) connection type. */
  pipeFittingEndBConnection?: "socket" | "spigot";
  /** Pipe fitting: end B nominal pipe diameter, mm. */
  pipeFittingEndBDiameter?: number;
  /** Pipe fitting: end B socket depth or spigot reach, mm. */
  pipeFittingEndBLength?: number;
  /** Pipe fitting (elbow, Discussion #3212): from the centre of the bend to end B's opening, mm; unset = as short as it goes. */
  pipeFittingEndBCentre?: number;
  /** Pipe fitting (tee, wye, cross, doubleWye branch / doubleElbow left outlet): end C connection type. */
  pipeFittingEndCConnection?: "socket" | "spigot";
  /** Pipe fitting (tee, wye, cross, doubleWye, doubleElbow): end C nominal pipe diameter, mm. */
  pipeFittingEndCDiameter?: number;
  /** Pipe fitting (tee, wye, cross, doubleWye, doubleElbow): end C socket depth or spigot reach, mm. */
  pipeFittingEndCLength?: number;
  /** Pipe fitting (cross & doubleWye): end D (left branch) connection type. */
  pipeFittingEndDConnection?: "socket" | "spigot";
  /** Pipe fitting (cross & doubleWye): end D nominal pipe diameter, mm. */
  pipeFittingEndDDiameter?: number;
  /** Pipe fitting (cross & doubleWye): end D socket depth or spigot reach, mm. */
  pipeFittingEndDLength?: number;
  /** Arrow (Discussion #2961): straight, or curved round a circle. */
  arrowStyle?: "straight" | "curved";
  /** Arrow: the width of the shaft, mm. */
  arrowShaft?: number;
  /** Arrow: the length of the head, mm (along the arc when curved). */
  arrowHead?: number;
  /** Curved arrow: the width of the head, mm; a straight one's head is as wide as its box. */
  arrowHeadWidth?: number;
  /** Curved arrow: how many degrees of the circle it covers, tip to tip. */
  arrowAngle?: number;
  /** Arrow: a head at both ends. */
  arrowDouble?: boolean;
  /** Curved arrow: runs anticlockwise, seen from above, instead of clockwise. */
  arrowReverse?: boolean;
  /** Keyhole (Discussion #2788): the width of the slot for the screw's shank, mm. */
  keyholeShank?: number;
  /** Keyhole: the thickness of the lip the screw's head hooks behind, mm. */
  keyholeLip?: number;
  /** Head (Discussion #2744): how far the brow line lies below the top, as a share of the height. */
  headCrown?: number;
  /** Head: the width at the cheeks as a share of the width at the brow. */
  headJaw?: number;
  /** Head: the neck opening as a share of the width. */
  headNeck?: number;
  /** Head: a flat top's diameter as a share of the width; 0 is a round dome. */
  headTop?: number;
  /**
   * Head (Discussion #2833): the neck rises straight up from the opening before it widens to the jaw, so Neck width is the
   * narrowest width of the head. Every new head has it; a head saved before keeps its earlier curve, which narrowed
   * below the jaw past the opening.
   */
  headNeckStraight?: boolean;
  /** Egg (Discussion #3018): one body, plain or with a jagged crack round it; broken along that crack into two shells; or two halves that screw, slip or click together. */
  eggParts?: "whole" | "crack" | "broken" | "screw" | "slip" | "click" | "hinge";
  /** Egg: the closed egg's width and height, mm; its box follows from them. */
  eggWidth?: number;
  eggHeight?: number;
  /** Egg: how high the widest point lies, as a share of the height. */
  eggWidest?: number;
  /** Egg: a flat base's diameter as a share of the width, 0 for none. */
  eggBase?: number;
  /** Egg: the hole for a string through the tip, mm, 0 for none. */
  eggHole?: number;
  /** Egg in halves: the wall, the room per side, the neck's length and the thread's pitch, mm. */
  eggWall?: number;
  eggPointedCeiling?: boolean;
  eggGap?: number;
  eggNeck?: number;
  eggPitch?: number;
  eggBead?: number;
  /** Egg in halves or broken shells: Voronoi open wall settings (eggOpenWall.ts). */
  eggOpenWall?: boolean;
  eggOpenWallCell?: number;
  eggOpenWallWeb?: number;
  eggOpenWallSeed?: number;
  eggOpenWallSupportFree?: boolean;
  /** Version gate for new eggs, whose hollow halves and shells have a ceiling of 45 degrees, no level step above the socket and steeper cell tops; missing on older saved designs so released eggs keep their body. */
  eggV2?: true;
  /** Egg with a crack: how many teeth it has round the egg, how high they are and how high its middle lies, both as shares of the height. */
  eggTeeth?: number;
  eggToothHeight?: number;
  eggCrackAt?: number;
  /** Egg in one piece with a crack: the groove's width and depth, mm. */
  eggCrackWidth?: number;
  eggCrackDepth?: number;
  /** Screw boss: what goes into its hole - a heat-set insert, a self-tapping screw, or a hole of one's own. */
  screwBossFastener?: "insert" | "selfTapping" | "custom";
  /** Screw boss: the size from its list (M3, #4-40, ST2.9 ...); the hole follows it unless typed in. */
  screwBossSize?: string;
  /** Screw boss: the hole's diameter and depth in mm, when typed in. */
  screwBossHole?: number;
  screwBossHoleDepth?: number;
  /** Screw boss: the post's outer diameter in mm (the footprint may be wider for the gussets). */
  screwBossDiameter?: number;
  /** Screw boss: how many gussets brace it (0 to 6), how high they reach and how thick they are, in mm. */
  screwBossGussets?: number;
  screwBossGussetHeight?: number;
  screwBossGussetThickness?: number;
  /** Snap-fit: the hook and its catch together, or one of them. */
  snapFitPart?: "both" | "hook" | "catch";
  /** Snap-fit: the arm's thickness, the barb's undercut and the clearance to the catch, in mm. */
  snapFitThickness?: number;
  snapFitUndercut?: number;
  snapFitClearance?: number;
  /** Snap-fit: the barb's entry angle and the angle of the face that holds, in degrees from the direction it goes in. */
  snapFitLeadAngle?: number;
  snapFitRetainAngle?: number;
  /** Snap-fit: the foot's thickness under the arm in mm (0: no foot). */
  snapFitFoot?: number;
  /** Latch: the pins and the clip together, the pins alone or the clip alone (Discussion #2063). */
  latchPart?: "both" | "pins" | "clip";
  /** Latch: the clip's width, how hard it grips its pins and how far apart the pins are, in mm. */
  latchWidth?: number;
  latchGrip?: number;
  latchSpacing?: number;
  /** Latch: the pins alone fill their box; a design saved before this keeps the box with the clip's room in it. */
  latchPinsFitBox?: boolean;
  /** Rib: a straight rib or a gusset, and a straight rib's top. */
  ribStyle?: "straight" | "gusset";
  ribTop?: "flat" | "round" | "chamfer";
  /** Rib: a thin, wider plate under it (Discussion #1307); missing means none. With it the depth is the foot's width. */
  ribFoot?: boolean;
  /** Rib on its foot: the rib's own thickness, and the foot's thickness from the bottom, in mm. */
  ribThickness?: number;
  ribFootThickness?: number;
  /** Rib on its foot: square (missing) or an ellipse seen from above; on an oval foot the width is the foot's length. */
  ribFootShape?: "square" | "oval";
  topWidth?: number;
  topDepth?: number;
  /** Pyramid: the tip, or the top, stands over the middle of its base (#2790); a design saved before this keeps it over the middle of its box. */
  pyramidCentred?: boolean;
  taperTopWidth?: number;
  taperTopDepth?: number;
  taperBottomWidth?: number;
  taperBottomDepth?: number;
  /** Legacy local-dev taper fields kept for compatibility with in-progress projects. */
  taperTopScale?: number;
  taperBottomScale?: number;
  /** Keep proportions in the Taper card (#1229): Length and Width of one end change together. */
  taperKeepProportions?: boolean;
  /** The typed angle (degrees from upright, above 0 wider at the top) of the left and right side, and of the front and back (Discussion #3292). The ends above are what is drawn; see taperAngle.ts. */
  taperAngleWidth?: number;
  taperAngleDepth?: number;
  /** Rotates the top face relative to the base, in degrees, for a twisted extrusion. */
  extrudeTwist?: number;
  /** Shifts the top face along the shape's local X axis, in mm. */
  extrudeTopOffsetX?: number;
  /** Shifts the top face along the shape's local Z axis, in mm. */
  extrudeTopOffsetZ?: number;
  /**
   * Slope along: the height of the top at the far end, in mm. The kept
   * end stays at the body's height; missing or equal to the height means no slope.
   */
  slopeEnd?: number;
  /** Slope along: which end goes down ("back" unless set; a round roof or a wedge slopes front or back). */
  slopeSide?: "back" | "front" | "left" | "right";
  /** Slope along: -1 to 1, 0 a straight top, above 0 bulging up, below 0 sagging. */
  slopeCurve?: number;
  /** Slope along: where the top line starts: at one end ("end", the default) or in the middle ("middle": both ends low, symmetric). */
  slopeFrom?: "end" | "middle" | "arch";
  /** Side drop: how many mm the two longer sides are lowered at their edges, evenly; missing or 0 means none. */
  sideDrop?: number;
  /** Side drop: -1 to 1, 0 a straight line from the middle to the edge, above 0 bulging up, below 0 sagging. */
  sideCurve?: number;
  /**
   * Only on a tube's bore split off as a hole (splitBoreTube), never saved: the width and depth of the
   * tube around it. Its slope and side drop are measured over the tube, so its top lies on the tube's (#1698).
   */
  slopeSpan?: { width: number; depth: number };
  /**
   * Narrow along: seen from above, the width of the narrow end in mm,
   * both long sides running in evenly. Missing or the full width means no narrowing.
   */
  narrowEnd?: number;
  /** Narrow along: which end narrows ("back" unless set; a round roof or a wedge narrows front or back). */
  narrowSide?: "back" | "front" | "left" | "right";
  /** Narrow along: -1 to 1, 0 straight sides, above 0 bulging out, below 0 drawn in. */
  narrowCurve?: number;
  /** Narrow along: 0 to 0.95, the share of the length from the wide end where the narrowing starts. */
  narrowStart?: number;
  /**
   * Narrow along: both ends narrow, the middle keeping the full width (Discussion #2764); `narrowSide`
   * then only picks the axis and `narrowStart` is a share of the half from the middle to an end.
   */
  narrowBoth?: boolean;
  teeth?: number;
  toothSize?: number;
  toothWidth?: number;
  centerHoleSize?: number;
  /** The centre hole's form on a pulley, gear or Hirth joint (Discussion #2436, shaftBore.ts): round when missing, a D or a double D for a motor shaft, splined for a servo (#1681). */
  boreForm?: "round" | "d" | "doubleD" | "spline" | "keyway";
  /** A D's width from the flat to the round side, a double D's between its flats, a spline's root diameter, in mm; missing gives a usual share of the diameter. */
  boreFlat?: number;
  /** How many splines a splined centre hole has; missing is 25. */
  boreTeeth?: number;
  /** How wide a keyway in the centre hole is, in mm; missing is DIN 6885-1's width for the diameter. Its depth in the hub is boreFlat. */
  boreKeyWidth?: number;
  /** Room on every side of the centre hole, flats included, in mm; missing is 0. */
  boreClearance?: number;
  /** How far the centre hole is turned about the axis, in degrees, counter-clockwise from +x towards +z; missing is 0 (Discussion #2891). */
  boreRotation?: number;
  /** Hirth joint with saw teeth (Discussion #1320): the steep flank's angle to the face, 45 to 90 degrees; missing or 0 means symmetric teeth. */
  hirthSteepFlank?: number;
  /** Hirth joint with saw teeth: the steep flank on the other side of each tooth. */
  hirthReverse?: boolean;
  /** Pattern plate ("Patties"): everything that makes its pattern; the plate is built from it every time. */
  patties?: Partial<PattiesSettings>;
  /** Pulley groove kind (Discussion #2603): GT2 timing belt (default), V-groove for belts/ropes, or round rope groove. */
  pulleyGroove?: PulleyGroove;
  /** V-groove and round rope pulley: diameter at the groove bottom (root diameter), in mm. */
  pulleyDiameter?: number;
  /** V-groove pulley: included angle between the two groove flanks, in degrees. */
  pulleyGrooveAngle?: number;
  /** V-groove pulley: radial depth of the groove from outer rim to groove bottom, in mm. */
  pulleyGrooveDepth?: number;
  /** V-groove pulley: groove width at the top (outer rim), in mm. */
  pulleyGrooveWidth?: number;
  /** Round rope pulley: rope diameter d, in mm (groove radius = d/2 + play). */
  pulleyRopeDiameter?: number;
  /** Pulley thrust ring (Discussion #2603): raised ring around the bore on both end faces to reduce friction. */
  pulleyThrustRing?: boolean;
  /** Pulley thrust ring: height of each ring on the bottom and top face, in mm. */
  pulleyThrustRingHeight?: number;
  /** Pulley thrust ring: outer diameter of the ring, in mm. */
  pulleyThrustRingDiameter?: number;
  /** Pulley bearing seat (Discussion #2603): deep-groove ball bearing instead of a shaft bore ("none" for shaft bore). */
  pulleyBearing?: PulleyBearing;
  /** Pulley bearing seat: 1 bearing from the bottom, or 2 bearings (one from each side) with a shoulder between. */
  pulleyBearingCount?: 1 | 2;
  /** GT2 pulley (Discussion #1319): the toothed band's width along the axis, the belt's width plus a little play. */
  pulleyBeltWidth?: number;
  /** GT2 pulley: each flange's thickness, 0 for none. */
  pulleyFlange?: number;
  /** GT2 pulley: how far a flange reaches past the teeth. */
  pulleyFlangeRise?: number;
  /** GT2 pulley: the hub's height on top, 0 for none. */
  pulleyHubHeight?: number;
  /** GT2 pulley: the hub's diameter. */
  pulleyHubDiameter?: number;
  /** Pulley: the shoulder of its bearing seat clears the bearing's inner ring (lib/pulleyGeometry); missing on one saved before, which keeps its narrow hole. */
  pulleyV2?: true;
  /** Print-in-place bearing (Discussion #2894): inner bore diameter in mm (8 mm for a 608). */
  bearingBore?: number;
  /** Print-in-place bearing: outer diameter in mm (22 mm for a 608). */
  bearingOuterDiameter?: number;
  /** Print-in-place bearing: axial width (height along Y) in mm (7 mm for a 608). */
  bearingWidth?: number;
  /** Print-in-place bearing: radial clearance between inner and outer rings in mm (0.4 mm or printer play by default). */
  bearingClearance?: number;
  /** Print-in-place bearing: radial depth of the 45-degree V-ridge locking inner and outer rings axially, in mm. */
  bearingRidgeDepth?: number;
  /** Bearing: rings with as many sides as its size and play need (lib/bearingGeometry); missing on one saved before, which keeps its 64. */
  bearingV2?: true;
  gearType?: GearType;
  helixAngle?: number;
  helixQuality?: number;
  /** A bevel gear's helix angle (Discussion #1299): its teeth turn while they taper, a spiral bevel gear; missing or 0 keeps them straight. */
  bevelHelixAngle?: number;
  /** A ring gear's or a rack's helix angle (Discussion #1627): its teeth run at a slant; missing or 0 keeps them straight. */
  ringRackHelixAngle?: number;
  /** A ring gear or a rack with a helix angle: its teeth turn back at half the height, herringbone teeth (Discussion #1627). */
  ringRackHerringbone?: boolean;
  /** Involute teeth (#201) or the straight ones every gear had before; missing means straight. */
  gearProfile?: GearProfile;
  /** Involute teeth: pressure angle in degrees (20 by default). */
  gearPressureAngle?: number;
  /** Involute teeth: play of a meshing pair in mm, half taken off each gear. */
  gearBacklash?: number;
  /** Ring gear (#201): the rim outside its teeth, in mm (3 by default). */
  gearRim?: number;
  /** Worm and worm wheel (Discussion #2603): number of starts (1-4, 1 by default). */
  wormStarts?: number;
  /** Worm and worm wheel (Discussion #2603): diameter factor q = d1 / m (11 by default, ~5.2 deg lead angle for 1 start). */
  wormDiameterFactor?: number;
  /** Worm and worm wheel (Discussion #2603): thread direction ("right" by default). */
  wormHand?: ThreadHand;
  /** Worm wheel (Discussion #2603): whether the outer rim is throated with a torus around the worm axis (true by default). */
  wormThroated?: boolean;
  /** Ratchet wheel (Discussion #2707): tooth depth as a share of tooth pitch (0.15 to 1.0, 0.45 by default). */
  ratchetToothDepth?: number;
  /** Ratchet wheel (Discussion #2707): free rotation direction ("clockwise" by default). */
  ratchetDirection?: RatchetDirection;
  threadRole?: ThreadRole;
  threadHead?: ThreadHead;
  threadHand?: ThreadHand;
  threadProfile?: ThreadProfile;
  /** Tapered 1 in 16 on the diameter, as the pipe thread NPT (#1267); missing means straight. */
  threadTaper?: boolean;
  threadDiameter?: number;
  threadPitch?: number;
  threadClearance?: number;
  /** Rod and screw: how much thinner (in diameter) the bolt comes out, for a metal nut. */
  threadBoltClearance?: number;
  threadAxialClearance?: number;
  /** Starts (#1348): threads side by side, each a pitch from the next; 1 when absent. */
  threadStarts?: number;
  /** Start angle of the helix in degrees (0 to 359.99, positive turns the helix counter-clockwise seen from above); 0 when absent. */
  threadStartAngle?: number;
  /** Own profile: the thread depth in mm (outer minus core radius) and the included flank angle in degrees. */
  threadDepth?: number;
  threadFlankAngle?: number;
  threadQuality?: number;
  /** Thread: true while its quality follows the diameter, false once one was chosen (lib/threadGeometry); missing on one saved before, which keeps its number. */
  threadQualityAuto?: boolean;
  threadHeadHeight?: number;
  threadChamfer?: number;
  /** The chamfer at the bottom end; without it the bottom end has the same chamfer as the top. */
  threadChamferBottom?: number;
  threadHeadChamfer?: number;
  /** Screw only (#1052): the head diameter (across flats on a hex head), the drive in its free face, and the drive's size and depth. Unset = the standard measure. */
  threadHeadDiameter?: number;
  /** Wing and star knob (Discussion #2498): a nut's span or diameter, the wings' width, the knob's points and the width of a notch. Unset = the standard measure. */
  threadNutSize?: number;
  threadWingWidth?: number;
  threadKnobLobes?: number;
  threadKnobNotch?: number;
  threadDrive?: ThreadDrive;
  threadDriveSize?: number;
  threadDriveDepth?: number;
  /** Screw (#1152): a round collar between the head and the thread; nut (#1175): on its top face. This high in mm; unset or 0 = none. Its diameter unset = twice the thread. */
  threadCollarHeight?: number;
  threadCollarDiameter?: number;
  springTurns?: number;
  springWire?: number;
  springHand?: ThreadHand;
  springQuality?: number;
  /** A flat spring (#1076) instead of the coil: a band that runs in waves across the plate, `height` thick. Unset = the coil. */
  springForm?: SpringForm;
  springPattern?: FlatSpringPattern;
  springEnds?: FlatSpringEnds;
  /** The free inside of a spiral spring (Discussion #412), in mm. */
  springInner?: number;
  starPoints?: number;
  starInnerSize?: number;
  starOuterFillet?: number;
  starInnerFillet?: number;
  starQuality?: number;
  heartTipFillet?: number;
  heartQuality?: number;
  /** Heart: the tip points forward (+Z) when true; a design saved before this keeps the tip at -Z. */
  heartTipFront?: boolean;
  crescentThickness?: number;
  crescentTipFillet?: number;
  crescentQuality?: number;
  /** Sector: how far the piece runs round from twelve o'clock, clockwise, in degrees (1 to 360). */
  sectorAngle?: number;
  /** Sector: the bore's diameter in mm, 0 for a solid piece. */
  sectorInnerDiameter?: number;
  /** Sector: the rounding of the piece's two ends in mm, up to a half circle. */
  sectorEndRadius?: number;
  honeycombCellSize?: number;
  honeycombWallThickness?: number;
  honeycombFrameWidth?: number;
  /** Window frame (lib/windowFrameGeometry.ts, Discussion #2490): its openings side by side and one above the other, 1 to 30 each. */
  windowFrameColumns?: number;
  windowFrameRows?: number;
  /** Window frame: the width of the border round the openings and of the dividers between them, in mm. */
  windowFrameBorder?: number;
  windowFrameDivider?: number;
  /** VESA plate (lib/vesaPlate.ts, Discussion #2590): the hole pattern in mm centre to centre (75 or 100), the holes' diameter and the corner radius, in mm. */
  vesaSpacing?: number;
  vesaHole?: number;
  vesaCorner?: number;
  /** Profile bar: its section - i, t, u, c, z, l, omega, slotted or insert, which closes a slotted one's slot (lib/profileBar). */
  profileBarType?: "i" | "t" | "u" | "c" | "z" | "l" | "omega" | "slotted" | "insert";
  /** Profile bar: web thickness in mm; on a U the floor, on a C purlin the top, on an omega the crown and its two sides, on a slotted profile the diagonal webs. */
  profileBarWeb?: number;
  /** Profile bar: flange thickness in mm, on a C purlin its lips' too; on a slotted profile the lips beside the slots. */
  profileBarFlange?: number;
  /** Profile bar: radius of the inner corners in mm; on a slotted profile of the four outer ones. */
  profileBarRadius?: number;
  /** Slotted profile bar: the slots' opening in mm; omega: the raised part's width outside; C purlin: how far each lip reaches in, from the outside. */
  profileBarSlot?: number;
  /** Slotted profile bar: diameter of the bore through the middle in mm, 0 for none. */
  profileBarBore?: number;
  /** Slotted profile bar: two cells one above the other, each half the height (20 × 40 mm). */
  profileBarDouble?: boolean;
  /** Profile bar as a hole: how much its section grows on every side, in mm. An insert as a solid is that much smaller than its slot. */
  profileBarClearance?: number;
  /** Corrugated sheet: a wave, trapezoidal ribs, ribs with low stiffeners between them, the R panel or the Ag panel of metal buildings, or standing seams (lib/corrugatedSheet). */
  corrugatedType?: "wave" | "trapezoid" | "rib" | "rPanel" | "agPanel" | "seam";
  /** Corrugated sheet: how thick the sheet itself is, in mm. */
  corrugatedThickness?: number;
  /** Corrugated sheet: from one crest to the next in mm; built with the nearest pitch that fits a whole number of times across the width. */
  corrugatedPitch?: number;
  /** Gemstone (lib/gemstone.ts, Discussion #3161): cut style, table ratio, crown height share, girdle thickness in mm, and flat-back toggle. */
  gemCut?: "round" | "emerald" | "princess" | "pear" | "marquise" | "cabochon";
  gemTable?: number;
  gemCrown?: number;
  gemGirdle?: number;
  gemFlatBack?: boolean;
  /** Pipe clamp (lib/pipeClamp.ts, Discussion #2523): pipe outer diameter (4 to 200 mm), radial play (0 to 3 mm), wall (1.2 to 20 mm), clamping gap (0.5 to 20 mm), screw size (M3–M8), counterbore / hex nut pocket toggles, and one piece, two halves, wall strap or P-clip. */
  pipeClampDiameter?: number;
  pipeClampPlay?: number;
  pipeClampWall?: number;
  pipeClampGap?: number;
  /** Ear length from the ring's outside to the ear's outer end in mm (Discussion #3176): 0 or missing = automatic, up to 100. */
  pipeClampEarLength?: number;
  pipeClampScrewSize?: "M3" | "M4" | "M5" | "M6" | "M8";
  pipeClampSinkHead?: boolean;
  pipeClampNutPocket?: boolean;
  pipeClampParts?: "onePiece" | "twoHalves" | "strap" | "pClip";
  /** Wall strap only: single wall-mounting ear on one side (Discussion #2648). */
  pipeClampSingleEar?: boolean;
  /** Wall strap only: a separate stand-off plate between strap and wall (Discussion #2730), and its thickness in mm. */
  pipeClampSpacer?: boolean;
  pipeClampSpacerThickness?: number;
  /** Flexible slots in the bore (Discussion #2725): on or off, their width, the distance between two of them and their depth, in mm. */
  pipeClampSlots?: boolean;
  pipeClampSlotWidth?: number;
  pipeClampSlotPitch?: number;
  pipeClampSlotDepth?: number;
  /** A second pipe for a double clamp (Discussion #2613): its diameter in mm, 0 or unset for one pipe. */
  pipeClampDiameter2?: number;
  /** Screws side by side along the pipe at each ear (1 to 8, Discussion #2613). */
  pipeClampScrewRows?: number;
  /** Caged ladder (lib/cagedLadder.ts, Discussion #2571): rails, rungs, wall brackets and a cage of hoops and vertical bars, in mm; counts are whole numbers and ladderCage turns the cage on or off. */
  ladderWidth?: number;
  ladderRail?: number;
  ladderRung?: number;
  ladderRungSpacing?: number;
  ladderFirstRung?: number;
  ladderBrackets?: number;
  ladderBracketSetback?: number;
  ladderBracketThickness?: number;
  ladderBracketBottom?: number;
  ladderBracketTop?: number;
  ladderCage?: boolean;
  ladderCageStart?: number;
  ladderCageEnd?: number;
  ladderCageWidth?: number;
  ladderCageDepth?: number;
  ladderHoopSpacing?: number;
  ladderHoopThickness?: number;
  ladderCageBars?: number;
  ladderBarThickness?: number;
  /** House roof (lib/houseRoof.ts, Discussion #2924): its type, the pitch and a broken roof's lower pitch in degrees, how far the lower part reaches in and how much of the gable a half-hip takes in percent, the overhang and the upright edge at the eaves in mm. */
  houseRoofType?: "gable" | "hip" | "halfHip" | "gambrel" | "mansard" | "shed";
  houseRoofPitch?: number;
  houseRoofLowerPitch?: number;
  houseRoofBreak?: number;
  houseRoofHip?: number;
  houseRoofOverhang?: number;
  houseRoofEdge?: number;
  /** Entry stairs (lib/entryStairs.ts, Discussion #2602): the rise to the threshold, the risers, the clear width, the tread and landing depths, the style, the wood's planks and stringers and the handrails, in mm. */
  stairsRise?: number;
  stairsRisers?: number;
  stairsWidth?: number;
  stairsTread?: number;
  stairsLanding?: number;
  stairsStyle?: "concrete" | "wood";
  stairsPlank?: number;
  stairsStringer?: number;
  stairsRailing?: "none" | "left" | "right" | "both";
  stairsRailHeight?: number;
  stairsRailThickness?: number;
  /** Marble track (lib/marbleTrack.ts, Discussions #2919 and #2895): straight or curved, a round groove or a flat floor, the marble's size, its play and the walls in mm, the length or the radius, the angle in degrees and the turn, the slope in percent, solid down to the plate or not, and the pins' holes in both ends (0: none). */
  marbleTrackType?: "straight" | "curve";
  marbleTrackFloor?: "round" | "flat";
  marbleTrackMarble?: number;
  marbleTrackPlay?: number;
  marbleTrackWall?: number;
  marbleTrackLength?: number;
  marbleTrackRadius?: number;
  marbleTrackAngle?: number;
  marbleTrackTurn?: "left" | "right";
  marbleTrackSlope?: number;
  marbleTrackSolid?: boolean;
  marbleTrackPinHole?: number;
  /** Lattice tower (lib/latticeTower.ts, Discussion #3211): which part of the mast it is, three legs or four, the bracing, the distance between the legs' middles, the legs, braces, height, bays and bare ends in mm, the top section's lean, the plates with their margin and bolt holes (0: none), the pipe's sleeve, and the pins that join the parts (0: none). */
  towerPart?: "section" | "top" | "basePlate" | "topPlate" | "wallBracket";
  towerPlan?: "triangle" | "square";
  towerBracing?: "rungs" | "cross" | "zigzag";
  towerFace?: number;
  towerFaceTop?: number;
  towerLeg?: number;
  towerBrace?: number;
  towerHeight?: number;
  towerBay?: number;
  towerEnd?: number;
  towerTaper?: number;
  towerPlate?: number;
  towerMargin?: number;
  towerBolt?: number;
  towerPipe?: number;
  towerPipeWall?: number;
  towerPipeLength?: number;
  towerPin?: number;
  towerPinLength?: number;
  towerPlay?: number;
  towerReach?: number;
  towerBracketHeight?: number;
  towerScale?: number;
  towerMinRod?: number;
  /** Panel scale (lib/panelScale.ts, Discussion #2731): dial or linear front-panel scale, inner diameter or length, angle, start/end values, major steps, minor ticks, tick length/width, number height, number side/visibility, and optional connecting arc. */
  panelScaleType?: "dial" | "linear";
  panelScaleDiameter?: number;
  panelScaleAngle?: number;
  panelScaleLength?: number;
  panelScaleFrom?: number;
  panelScaleTo?: number;
  panelScaleSteps?: number;
  panelScaleMinor?: number;
  panelScaleTickLength?: number;
  panelScaleTickWidth?: number;
  panelScaleTextSize?: number;
  panelScaleNumbers?: "outside" | "left" | "right" | "none";
  panelScaleArc?: boolean;
  panelScaleRotation?: number;
  panelScaleLabels?: string;
  /**
   * Tyre and rim (lib/modelWheel.ts, Discussion #2875). Both carry the sizes they share, so that a tyre and a rim with the same
   * ones fit: the preset they began as, the tyre's designation (205/55 R16) and the model scale it is brought to, the
   * tyre's outer diameter and width, the rim's diameter and its width between the flanges, the flanges' height and the play.
   */
  wheelPreset?: "car" | "offRoad" | "tractor" | "truck" | "balloon" | "buggy" | "slick";
  wheelDesignation?: string;
  wheelScale?: number;
  wheelDiameter?: number;
  wheelWidth?: number;
  wheelRim?: number;
  wheelRimWidth?: number;
  wheelFlange?: number;
  wheelPlay?: number;
  /** Tyre: its cross-section (tread width, roundness of crown, shoulder and sidewall, solid or hollow with a wall), its tread (pattern, pitches round, depth, groove, rows, angle, reach over the shoulder, turned for the other side) and its sidewall (rings, ribbed ring, raised writing). */
  tyreTreadWidth?: number;
  tyreCrown?: number;
  tyreShoulder?: number;
  tyreSidewall?: number;
  tyreHollow?: boolean;
  tyreWall?: number;
  tyreTread?: "slick" | "rib" | "road" | "allTerrain" | "mud" | "tractor" | "chevronBlocks" | "knobs";
  tyreTreadCount?: number;
  tyreTreadDepth?: number;
  tyreGroove?: number;
  tyreTreadRows?: number;
  tyreTreadAngle?: number;
  tyreTreadWrap?: number;
  tyreTreadFlip?: boolean;
  tyreTreadChamfer?: boolean;
  tyreRings?: number;
  tyreRibs?: number;
  tyreText?: string;
  tyreTextSize?: number;
  tyreRelief?: number;
  tyreInnerSide?: boolean;
  /** Rim: spokes or a disc, flanges, wall, face (thickness, dish, cone), spokes (count, width, taper, twist, split), ventilation holes, hub, centre hole, the axle's seat, the bolt circle, a hub cap and a ring with bolts on the front flange. */
  rimStyle?: "spokes" | "disc";
  rimFlange?: "both" | "front";
  rimWall?: number;
  rimFace?: number;
  rimDish?: number;
  rimCone?: number;
  rimSpokes?: number;
  rimSpokeWidth?: number;
  rimSpokeTaper?: number;
  rimSpokeTwist?: number;
  rimSpokeSplit?: number;
  rimHoles?: number;
  rimHoleSize?: number;
  rimHoleShape?: "round" | "slot";
  rimHub?: number;
  rimHubLength?: number;
  rimBore?: number;
  rimAxle?: "none" | "round" | "d" | "square" | "hex";
  rimAxleSize?: number;
  rimAxleDepth?: number;
  rimAxlePlay?: number;
  rimBolts?: number;
  rimBoltCircle?: number;
  rimBoltSize?: number;
  rimBoltStyle?: "holes" | "heads";
  rimCap?: number;
  rimRing?: boolean;
  rimRingBolts?: number;
  /** Grating platform (lib/gratingPlatform.ts, Discussion #2637): the deck, its frame and its bar grating (open or as a relief), the railings on each edge and an opening for a ladder or stairs, in mm. */
  platformLength?: number;
  platformWidth?: number;
  platformThickness?: number;
  platformFrame?: number;
  platformGrating?: "relief" | "open";
  platformBarsAlong?: "length" | "width";
  platformBar?: number;
  platformGap?: number;
  platformCrossBar?: number;
  platformCrossSpacing?: number;
  platformReliefDepth?: number;
  platformMinimum?: number;
  platformRailFront?: boolean;
  platformRailBack?: boolean;
  platformRailLeft?: boolean;
  platformRailRight?: boolean;
  platformRailHeight?: number;
  platformRailThickness?: number;
  platformPostSpacing?: number;
  platformMidrail?: boolean;
  platformToePlate?: boolean;
  platformToeHeight?: number;
  platformOpening?: "none" | "front" | "back" | "left" | "right";
  platformOpeningWidth?: number;
  platformOpeningOffset?: number;
  /** Version gate for grating platforms created since 1.209.0 (2D CrossSection extrusion for fast dense builds); missing on older saved designs so released platforms keep bit-identical meshes and edge order. */
  platformV2?: true;
  /**
   * Building brick (lib/brick.ts): its type, its length and width in studs, its height in plates, the studs on top,
   * whether it is hollow underneath with tubes, its scale (normal 8 mm, large 16 mm, mini 4 mm, free) and the play in mm.
   */
  brickType?: "block" | "slope" | "invertedSlope" | "ridge" | "round" | "cone" | "corner" | "pinHole" | "arch" | "window" | "door" | "fence" | "axle" | "pin" | "gear" | "wheel" | "hinge" | "axleHole" | "beam" | "crank" | "gutter" | "steps" | "figure" | "movingFigure" | "studHoles" | "undersideHole" | "looseStuds";
  brickLength?: number;
  brickWidth?: number;
  brickPlates?: number;
  brickStuds?: "all" | "none" | "center";
  brickHollow?: boolean;
  brickScale?: "normal" | "large" | "mini" | "free";
  /** Only at the free scale: the distance from stud to stud in mm; everything else follows it (Discussion #3095). */
  brickPitch?: number;
  brickPlay?: number;
  /** The underside's own fit in mm (tubes, pins, holes for studs); left out, the underside follows brickPlay (Discussion #1865). */
  brickPlayUnder?: number;
  /** The fit of the thin pins under a row one stud wide, in mm; left out, they follow the underside (Discussion #1865). */
  brickPlayPins?: number;
  /** The fit of the round holes inside the tubes, in mm, added to them; left out, they are as wide as a stud (Discussion #1865). */
  brickPlayBore?: number;
  /** How thick the walls round the hollow are, in mm at the normal scale; left out, 1.2 (Discussion #1865). */
  brickWall?: number;
  brickArm?: number;
  /** Version gate for building bricks created since 1.209.0 (trimmed pinHole/cone exact build and axleHole cutting through the centre stud); missing on older saved designs so released bricks stay bit-identical. */
  brickV2?: true;
  /** Grade 1 & Grade 2 (UEB) English Braille (ISO 17049, lib/braille.ts): text, grade, stored Grade 2 cells, dot/cell/line geometry, optional backing plate. */
  brailleText?: string;
  brailleGrade?: "grade1" | "grade2" | "ascii";
  brailleCells?: string;
  brailleDotDiameter?: number;
  brailleDotHeight?: number;
  brailleDotSpacing?: number;
  brailleCellSpacing?: number;
  brailleLineSpacing?: number;
  braillePlate?: boolean;
  braillePlateThickness?: number;
  brailleMargin?: number;
  braillePlateWidth?: number;
  braillePlateDepth?: number;
  /** Hinge: how many knuckles share the axis, odd so the pin's part holds both ends. */
  hingeKnuckles?: number;
  /**
   * Tube or ring: its bore counts as a hole when the shape is grouped, and cuts what it is grouped with - a wall of another tube in a T-junction (#892).
   * T-Clip seat: grouped, it cuts its own round hole through the part it sits in (Discussion #2482), as deep as `tClipSeatWall`.
   */
  tubeBoreHole?: boolean;
  /** Tube and Bent Tube (Discussion #3229): widened bell end ("none" | "start" | "end" | "both"). Missing = no bell. */
  bellEnd?: "none" | "start" | "end" | "both";
  /** Tube and Bent Tube (Discussion #3229): straight socket depth of the bell in mm (2 to 200). */
  bellDepth?: number;
  /** Tube and Bent Tube (Discussion #3229): radial push-fit clearance per side in mm (0 to 2). */
  bellClearance?: number;
  /** U channel (a bent tube's profile) only: a dovetail socket in the floor at the start, a tail at the end, or both, to click channels together (Discussion #3236). */
  channelDovetail?: "none" | "start" | "end" | "both";
  /** With channelDovetail only: the socket's room per side round the tail in mm (0 to 0.3). */
  channelDovetailGap?: number;
  /** U channel only, a straight one: a side branch from its middle (a T piece), by what its end is, and how far it reaches from the middle. */
  channelBranch?: "plain" | "socket" | "tail";
  channelBranchLength?: number;
  /** T-Clip seat that cuts its own hole: how thick the part's wall is from the seat's back to its front, in mm (default 10). */
  tClipSeatWall?: number;
  /**
   * Only on the hole split off a T-Clip seat that cuts its own hole (splitBoreTube), never saved: the wall it reaches
   * through. The seat is then built as what it takes away instead of the seat itself.
   */
  tClipSeatCut?: number;
  /**
   * Internal explicit bell profile used when splitting a bell tube / bent tube into solid + bore hole
   * (`splitBoreTubeParts`, `splitBentTubeBore`, `cutLoosePieces`). Never stored as a user setting.
   */
  bellCut?: {
    end: "start" | "end" | "both";
    pipeRadius: number;
    bellRadius: number;
    coneStart: number;
    coneEnd: number;
  };
  /** Hinge: the knuckles are at most this wide in mm and their number follows; left out, the count of `hingeKnuckles` stands (#907). */
  hingeKnuckleWidth?: number;
  /** Hinge, cone style: the diameter of the cones at their root in mm; left out, the largest that fits (#907). */
  hingeConeSize?: number;
  /** Hinge: "pin" (default) or "cone": cones on every other knuckle that nest into the others, printing without bridges (#907); "snap": B's knuckles are open clips that snap over A's pin (#1520). */
  hingeStyle?: "pin" | "pinless" | "cone" | "liftOff" | "snap";
  /** Hinge, snap style: how much narrower the clips' opening is than the pin in mm; left out, 0.3 (#1520). */
  hingeSnapGrip?: number;
  /** Hinge: the bores have a point on top at 45 degrees, so they do not droop when printed (#2405); not for cones or the snap style. */
  hingeTeardrop?: boolean;
  /** Hinge, pinless style: the first part's bores only a little larger than the pin, so a piece of filament sits tight in them (#2405). */
  hingePinTight?: boolean;
  /** Hinge: diameter of the pin in mm; the other part's bore is wider by the clearance. */
  hingePinDiameter?: number;
  /** Hinge: thickness of the two leaves in mm. */
  hingeLeafThickness?: number;
  /** Hinge: gap in mm between the moving parts - around the pin, between knuckles and before the leaves. */
  hingeClearance?: number;
  /** Hinge: no printed pin; the bore runs through every knuckle for a pin of one's own (filament, wire). */
  hingePinless?: boolean;
  /** Hinge: the second leaf folded up about the pin, in degrees; 0 lies flat, 180 is closed, below 0 folded down. */
  hingeAngle?: number;
  /** Hinge: screw holes in each leaf along the axis, 0 to 6; left out, none. */
  hingeScrewHoles?: number;
  /** Hinge: the screw holes' diameter in mm. */
  hingeScrewDiameter?: number;
  /** Hinge: from one screw hole's middle to the next along the axis in mm; left out, they share the length evenly. */
  hingeScrewSpacing?: number;
  /** Hinge: from the hole in one leaf to the hole in the other, across the axis, in mm; left out, each in the middle of its leaf. */
  hingeScrewAcross?: number;
  /** Hinge: false for straight screw holes; otherwise countersunk on the side that faces the other leaf when closed. */
  hingeScrewCountersink?: boolean;
  /** Hinge: the screw holes' top - "countersunk", "straight", "nut" (a hexagonal pocket for a nut) or "countersunkNut" (countersunk on leaf A, a nut on B); left out, hingeScrewCountersink decides. */
  hingeScrewHead?: "countersunk" | "straight" | "nut" | "countersunkNut";
  /** Hinge: a nut's width across the flats in mm for the nut's pockets; left out, from the hole's diameter. */
  hingeNutWidth?: number;
  /** Hinge: the leaves' outer corners rounded with this radius in mm. */
  hingeCornerRadius?: number;
  /** Hinge: "fingers" gives each knuckle its own finger instead of a leaf each side, the two sides' alternating like combs; "raised" lifts the second leaf so that it closes flat on the first (#1259); left out, plates. */
  hingeLeafStyle?: "plate" | "fingers" | "raised";
  /** Gridfinity: a bin or the baseplate it stands in, whose size counts grid units of 42 mm (height units of 7 mm), or a tray of any size in mm (#837). */
  gridfinityType?: GridfinityType;
  /** Gridfinity bin: the stacking lip on top of the wall; missing means on. */
  gridfinityLip?: boolean;
  /** Gridfinity bin or baseplate: magnet holes under each foot or in each socket, for 6 x 2 mm unless the magnet is set below. */
  gridfinityMagnets?: boolean;
  /** Gridfinity bin or baseplate with magnets: the magnet's diameter in mm (Discussion #2987); missing means 6. */
  gridfinityMagnetDiameter?: number;
  /** Gridfinity bin or baseplate with magnets: the magnet's height in mm, the hole 0.4 mm deeper; missing means 2. */
  gridfinityMagnetHeight?: number;
  /** Gridfinity bin or baseplate with magnets: the play round the magnet in mm on each side, below 0 for a press fit; missing means 0.25 in a round hole and -0.05 in a six-sided one. */
  gridfinityMagnetGap?: number;
  /** Gridfinity bin or baseplate with magnets: round holes, or six-sided ones the magnet touches on the flat sides; missing means round. */
  gridfinityMagnetShape?: "round" | "hex";
  /** Gridfinity bin: the size counts cells of 21 mm, each with a foot, four to a baseplate's socket; missing means the 42 mm grid. */
  gridfinityHalfGrid?: boolean;
  /** Gridfinity bin on the half-size grid (Discussion #3249): whole feet of 42 mm, and one row of 21 mm feet only for an odd count of cells; missing means a foot under every cell. */
  gridfinityHalfAtEdge?: boolean;
  /** With gridfinityHalfAtEdge: the side of the half feet across; missing means right. */
  gridfinityHalfAtEdgeX?: "left" | "right";
  /** With gridfinityHalfAtEdge: the side of the half feet deep; missing means front. */
  gridfinityHalfAtEdgeZ?: "back" | "front";
  /** Gridfinity baseplate: up to 16 units across and deep instead of 6, for print beds over 256 mm (#1061, Discussion #2663); missing means 6. */
  gridfinityLargePlate?: boolean;
  /** Gridfinity baseplate: Swallowtail, on a 2.4 mm floor with a pocket for a key under each side without padding or whose half cells reach it (#1061, Discussion #2236); missing means off. */
  gridfinitySwallowtail?: boolean;
  /** Gridfinity baseplate: notches in its sides for ostat's wall clips, which join plates printed in pieces. */
  gridfinityClipNotches?: boolean;
  /** Gridfinity baseplate with clip notches: how many clips Add clips lays out, 1 unless set. */
  gridfinityClipCount?: number;
  /** Gridfinity baseplate: a row of 21 mm cells against the grid in each padding of 21 mm or more, for bins on the half-size grid (Discussion #2078); missing means off. */
  gridfinityHalfCells?: boolean;
  /** Gridfinity baseplate: GridFlock's puzzle (yawkat/GridFlock), tabs on the back and right and sockets on the front and left at the cell corners of each side without padding, so plates printed in pieces join by pressing them together. */
  gridfinityPuzzle?: boolean;
  /** Gridfinity baseplate with the GridFlock puzzle: the sides it is kept to, missing means every side without padding; a piece of a split plate has its cut sides. */
  gridfinityPuzzleSides?: Array<"back" | "front" | "left" | "right">;
  /** Gridfinity baseplate with the GridFlock puzzle: its fit, 0 loose to 1 tight (GridFlock's intersection_puzzle_fit); missing means 0.7. */
  gridfinityPuzzleFit?: number;
  /** Gridfinity baseplate: a strip of a split plate's padding (Discussion #2236), with no cells and a size in mm; for each side, where along it (mm from its middle) a pocket or clip notch joins it to the next part. */
  gridfinityStrip?: Partial<Record<"back" | "front" | "left" | "right", number[]>>;
  /** Gridfinity baseplate with Swallowtail: the clearance of the keys Add keys lays out, in mm on every side; missing means 0.05, at most 0.15; the plate stays as it is (#1061). */
  gridfinitySwallowtailClearance?: number;
  /** Gridfinity baseplate with Swallowtail: pockets only under the first and last cell of each side (Discussion #1859); missing means under every cell. */
  gridfinitySwallowtailCorners?: boolean;
  /** Gridfinity tray: Stacking rim (Discussion #2399), the bin's stacking lip on top and a hollow foot under it, so trays of one size stack on each other; missing means a flat tray. */
  gridfinityTrayRim?: boolean;
  /** Gridfinity bin: a label shelf along the back wall. */
  gridfinityLabelBack?: boolean;
  /** Gridfinity bin: a label shelf along the front wall. */
  gridfinityLabelFront?: boolean;
  /** Gridfinity bin: a label shelf along the left wall. */
  gridfinityLabelLeft?: boolean;
  /** Gridfinity bin: a label shelf along the right wall. */
  gridfinityLabelRight?: boolean;
  /** Gridfinity bin: how far the back wall's label shelf reaches out from it, in mm. */
  gridfinityLabelBackWidth?: number;
  /** Gridfinity bin: the back wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelBackLength?: number;
  /** Gridfinity bin: the back wall's label shelf of a set length moved along the wall from the middle, in mm, towards +x. */
  gridfinityLabelBackOffset?: number;
  /** Gridfinity bin: how far the front wall's label shelf reaches out from it, in mm. */
  gridfinityLabelFrontWidth?: number;
  /** Gridfinity bin: the front wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelFrontLength?: number;
  /** Gridfinity bin: the front wall's label shelf of a set length moved along the wall from the middle, in mm, towards +x. */
  gridfinityLabelFrontOffset?: number;
  /** Gridfinity bin: how far the left wall's label shelf reaches out from it, in mm. */
  gridfinityLabelLeftWidth?: number;
  /** Gridfinity bin: the left wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelLeftLength?: number;
  /** Gridfinity bin: the left wall's label shelf of a set length moved along the wall from the middle, in mm, towards +z (the front). */
  gridfinityLabelLeftOffset?: number;
  /** Gridfinity bin: how far the right wall's label shelf reaches out from it, in mm. */
  gridfinityLabelRightWidth?: number;
  /** Gridfinity bin: the right wall's label shelf length in mm; missing or 0 runs it from wall to wall. */
  gridfinityLabelRightLength?: number;
  /** Gridfinity bin: the right wall's label shelf of a set length moved along the wall from the middle, in mm, towards +z (the front). */
  gridfinityLabelRightOffset?: number;
  /** Gridfinity bin: where a label shelf meets a wall or another shelf, the corner rounded or chamfered. */
  gridfinityLabelCorner?: GridfinityLabelCorner;
  /** Gridfinity bin: the size of that rounding or chamfer in mm; 0 leaves the corner sharp. */
  gridfinityLabelCornerSize?: number;
  /** Gridfinity bin: a slot in every label shelf with room, for a label printed apart (Discussion #2509). */
  gridfinityLabelSwap?: boolean;
  /** Gridfinity bin or tray: a ridge in every label slot that holds its label, the label itself unchanged (Discussion #2509). */
  gridfinityLabelCatch?: boolean;
  /** Gridfinity bin or tray: how high the label catch's ridge stands in a shelf's slot, 0.1 to 0.6 mm; missing is 0.25, 0 is none. */
  gridfinityLabelCatchShelf?: number;
  /** Gridfinity bin or tray: how high the label catch's ridge stands in a wall's pocket and on a wedge, 0.1 to 0.6 mm; missing is 0.15, 0 is none. */
  gridfinityLabelCatchWall?: number;
  /** Gridfinity bin or tray: a wall label on the back wall for a label printed apart (Discussion #2509): "wall" a pocket in its outside, "wedge" a sloped face outside it. */
  gridfinityLabelOutsideBack?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: a wall label on the front wall. */
  gridfinityLabelOutsideFront?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: a wall label on the left wall. */
  gridfinityLabelOutsideLeft?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: a wall label on the right wall. */
  gridfinityLabelOutsideRight?: GridfinityLabelOutside;
  /** Gridfinity bin or tray: how steep the wedges of its wall labels are (Discussion #2509), 30 to 60 degrees from flat in steps of 5; missing is 45. */
  gridfinityLabelWedgeAngle?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the back wall's wedge, to pull the bin out by (Discussion #2509): its height, 0.4 to 2 mm; missing or 0 is none. */
  gridfinityLabelWedgePullBack?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the front wall's wedge, its height. */
  gridfinityLabelWedgePullFront?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the left wall's wedge, its height. */
  gridfinityLabelWedgePullLeft?: number;
  /** Gridfinity bin or tray: a ridge at the foot of the right wall's wedge, its height. */
  gridfinityLabelWedgePullRight?: number;
  /** Gridfinity bin or tray: the length of the back wall's label along it (Discussion #2509), 10 to 504 mm, built at most as long as the wall's straight part leaves; missing is 30. */
  gridfinityLabelOutsideLengthBack?: number;
  /** Gridfinity bin or tray: the length of the front wall's label. */
  gridfinityLabelOutsideLengthFront?: number;
  /** Gridfinity bin or tray: the length of the left wall's label. */
  gridfinityLabelOutsideLengthLeft?: number;
  /** Gridfinity bin or tray: the length of the right wall's label. */
  gridfinityLabelOutsideLengthRight?: number;
  /** Gridfinity bin or tray: the width of the back wall's label (Discussion #2509), 4 to 60 mm: how far down the wall a pocket's reaches, a wedge's slope less 2.3 mm; missing is 17 in a pocket and what the wedges' angle gives on a wedge. */
  gridfinityLabelOutsideWidthBack?: number;
  /** Gridfinity bin or tray: the width of the front wall's label. */
  gridfinityLabelOutsideWidthFront?: number;
  /** Gridfinity bin or tray: the width of the left wall's label. */
  gridfinityLabelOutsideWidthLeft?: number;
  /** Gridfinity bin or tray: the width of the right wall's label. */
  gridfinityLabelOutsideWidthRight?: number;
  /** Gridfinity bin: the text raised on the back wall's label shelf (#1308), up to 24 characters; missing or blank has none. */
  gridfinityLabelBackText?: string;
  /** Gridfinity bin: the text raised on the front wall's label shelf. */
  gridfinityLabelFrontText?: string;
  /** Gridfinity bin: the text raised on the left wall's label shelf. */
  gridfinityLabelLeftText?: string;
  /** Gridfinity bin: the text raised on the right wall's label shelf. */
  gridfinityLabelRightText?: string;
  /** Gridfinity bin: the font of the letters on its label shelves (#1308), a built-in one or a font of one's own (custom:...); missing is Multilanguage. */
  gridfinityLabelFont?: string;
  /** Gridfinity bin: the colour of the letters on its label shelves (#1308), "#rrggbb"; missing, or the bin's own colour, is the bin's. */
  gridfinityLabelColor?: string;
  /** Gridfinity bin: how high the capitals on its label shelves are, in mm (#1308), the same on every shelf as far as each lets them; missing or 0 is as large as each shelf lets them. */
  gridfinityLabelTextSize?: number;
  /** Gridfinity bin: a finger scoop along the back wall, the floor rising along a quarter circle into it. */
  gridfinityScoopBack?: boolean;
  /** Gridfinity bin: a finger scoop along the front wall. */
  gridfinityScoopFront?: boolean;
  /** Gridfinity bin: a finger scoop along the left wall. */
  gridfinityScoopLeft?: boolean;
  /** Gridfinity bin: a finger scoop along the right wall. */
  gridfinityScoopRight?: boolean;
  /** Gridfinity bin: the finger scoops' radius in mm; missing is half the height from the floor up to the lip's support, or to the top without the lip. */
  gridfinityScoopRadius?: number;
  /** Gridfinity bin: the floor's height inside in mm, measured from the underside; missing is 5.95, and at the highest the bin is solid up to the lip's support, or to the top without the lip. */
  gridfinityFloorHeight?: number;
  /** Gridfinity bin: no wall and no stacking lip along the back above the floor; the walls beside it run out to the outline (#682). Opened only partly with gridfinityOpenings (#455). */
  gridfinityOpenBack?: boolean;
  /** Gridfinity bin: no wall and no stacking lip along the front. */
  gridfinityOpenFront?: boolean;
  /** Gridfinity bin: no wall and no stacking lip along the left. */
  gridfinityOpenLeft?: boolean;
  /** Gridfinity bin: no wall and no stacking lip along the right. */
  gridfinityOpenRight?: boolean;
  /** Gridfinity bin with the lip: a chamfer on the lip's top in mm, down the outer wall and down the slope, as the edge tool's; missing is none, sharp as the specification draws it, at most 1 (#780). */
  gridfinityLipChamfer?: number;
  /** Gridfinity bin with the lip: lip stoppers (Discussion #2724), a stop on the lip at every unit line so a smaller bin stacked on it cannot slide along it; missing is off. */
  gridfinityLipStoppers?: boolean;
  /** Gridfinity bin: the wall's thickness in mm, set in from an outline that never changes; missing is 0.95, at least 0.8, at most where the walls meet, which builds the bin solid (#455). */
  gridfinityWallThickness?: number;
  /** Gridfinity baseplate: a solid border at the plate's height along the back, in mm, outside the grid and inside the box; missing is none, at most 41 (#455). */
  gridfinityPaddingBack?: number;
  /** Gridfinity baseplate: the border along the front. */
  gridfinityPaddingFront?: number;
  /** Gridfinity baseplate: the border along the left. */
  gridfinityPaddingLeft?: number;
  /** Gridfinity baseplate: the border along the right. */
  gridfinityPaddingRight?: number;
  /** Gridfinity bin: how far its body above the feet reaches out beyond the grid at the back, in mm from the grid line, over a baseplate's padding; missing is none, at most 41. The feet stay on the grid. */
  gridfinityOverhangBack?: number;
  /** Gridfinity bin: the overhang at the front. */
  gridfinityOverhangFront?: number;
  /** Gridfinity bin: the overhang on the left. */
  gridfinityOverhangLeft?: number;
  /** Gridfinity bin: the overhang on the right. */
  gridfinityOverhangRight?: number;
  /** Gridfinity bin: the height in mm the overhang's underside rises to at the outer wall, sloping straight up to it from the grid line so it prints without supports; missing or 0 leaves it flat on the padding. */
  gridfinityOverhangChamfer?: number;
  /** Gridfinity bin: the overhang is solid, and the inside stays on the grid; missing is hollow, the inside reaching out into it. */
  gridfinityOverhangSolid?: boolean;
  /** Gridfinity bin: the stacking lip stays on the grid, and the overhang is solid with a flat top at the lip's foot; missing is the lip on the wider outline. */
  gridfinityOverhangLipOnGrid?: boolean;
  /** Gridfinity baseplate: the radius of its four outer corners in mm; missing is the specification's 4, at least 0 (square), at most 4; the sockets keep theirs (#856). */
  gridfinityCornerRadius?: number;
  /** Gridfinity bin: the radius of its outer corners above the feet in mm; missing is the specification's 3.75, at least 0 (square), at most 3.75; the feet, the inside and the lip's slopes keep theirs (#856). */
  gridfinityBinCornerRadius?: number;
  /** Gridfinity bin: compartments across, a whole number; missing is 1, a bin without dividers (#554). */
  gridfinityCompartmentsX?: number;
  /** Gridfinity bin: compartments deep, a whole number; missing is 1. */
  gridfinityCompartmentsZ?: number;
  /** Gridfinity bin: the dividers' thickness in mm, 0.8 to 3; missing is 1.2. */
  gridfinityDividerThickness?: number;
  /** Gridfinity bin: the dividers' height over the floor in mm, at least 3; missing, 0, or within 0.1 mm of the full height or over it is the full height (#1560). */
  gridfinityDividerHeight?: number;
  /** Gridfinity bin: each divider across, in mm from the inside of the left wall to its middle, left to right; missing spaces them evenly. */
  gridfinityDividerPositionsX?: number[];
  /** Gridfinity bin: each divider deep, in mm from the inside of the back wall to its middle, back to front; missing spaces them evenly. */
  gridfinityDividerPositionsZ?: number[];
  /** Gridfinity bin with dividers: the compartments' labels, one for each compartment that has one. */
  gridfinityCompartmentLabels?: GridfinityCompartmentLabel[];
  /** Gridfinity bin with dividers: the compartments split further into parts (#1799), one entry for each split compartment. */
  gridfinityCompartmentSplits?: GridfinityCompartmentSplit[];
  /** Gridfinity bin: how far each side switched open is opened (#455), one entry a side; missing is the whole side. */
  gridfinityOpenings?: GridfinityOpening[];
  /** Gridfinity bin: the corners of its partly open sides' notches, seen from outside the wall, rounded or chamfered; missing is rounded (#455). */
  gridfinityOpeningCorner?: GridfinityLabelCorner;
  /** Gridfinity bin: the size of that rounding or chamfer in mm; missing, 0 or under 0.5 leaves them square. */
  gridfinityOpeningCornerSize?: number;
  /** Gridfinity baseplate: the outline it fills (#1061), centred on its bounds; built stretched to the box, whole cells inside, the rest solid. */
  gridfinityOutline?: GridfinityOutlinePoint[];
  /** Knurling: grooves straight along the axis, or crossed into diamonds. */
  knurlPattern?: "straight" | "diamond" | "round";
  /** Knurling: number of grooves around the grip. */
  knurlCount?: number;
  /** Knurling: how deep a groove goes, in mm. */
  knurlDepth?: number;
  /** Crossed knurling: angle of the grooves to the axis, in degrees. */
  knurlAngle?: number;
  /** Knurling: 45-degree chamfer on both ends, in mm; 0 for none. */
  knurlChamfer?: number;
  /** Dovetail: width of the narrow neck in mm (the wide end is the shape's width). */
  dovetailNeckWidth?: number;
  /** Dovetail: gap in mm added on every side when the dovetail is a cut-out (its socket). */
  dovetailClearance?: number;
  /** Skådis hook: room in mm per side between its tabs and the pegboard's slots; the board's thickness gets twice it. */
  skadisClearance?: number;
  /** Skådis hook, bin and cup: radius in mm of the rounded inner corners above its tabs and pegs, where they leave the plate; 0 or missing for sharp ones. */
  skadisFillet?: number;
  /** Skådis hook, bin and cup: radius in mm of the rounded outer edges of its tabs, lips and pegs (and a hook style's arm); the plate, bin and cup keep their edges. 0 or missing for sharp ones. */
  skadisRound?: number;
  /**
   * Skådis hook: the holder on the plate's front (skadisGeometry.ts): none ("standard", also when unset, the plate as
   * before), a J-shaped arm curving up, two straight arms with a raised tip, a fork, a small shelf or a row of pins.
   */
  skadisHookStyle?: "standard" | "j" | "double" | "fork" | "shelf" | "pins";
  /** Skådis hook with a holder: how far it reaches in front of the plate (the pins' length), in mm; part of the depth. */
  skadisArm?: number;
  /** Skådis hook with a holder: the arm's thickness, top to bottom (the pins' diameter), in mm. */
  skadisArmThickness?: number;
  /** Skådis hook with a J, double arms or a shelf: how far the end rises above the arm, in mm. */
  skadisTip?: number;
  /** Skådis J hook: the inner width of its curve, twice the radius inside the bend, in mm. */
  skadisOpening?: number;
  /** Skådis fork: the room between its two prongs, in mm. */
  skadisForkGap?: number;
  /**
   * Skådis hook, bin and cup: a snap lock (Discussion #2921), a springy tongue in the plate or back over every top hook
   * whose catch clicks into the slot when the part drops, so that it is not lifted off by accident; off unless true.
   */
  skadisSnapLock?: boolean;
  /**
   * Skådis: which part the shape is (skadisGeometry.ts): the hook plate ("hook", also when unset), a bin open at the top,
   * a round cup, both with the hooks on their back, the pegboard itself, a flat label for the bin's label holder, or
   * the joiners that hold two boards together, behind their seam or over their edge.
   */
  skadisPart?: "hook" | "bin" | "cup" | "board" | "label" | "rail" | "railPeg" | "openGrid" | "openGridSnap" | "openGridConnector" | "tClip" | "tClipSeat" | "joiner" | "edgeJoiner" | "snapPeg";
  /** Skådis bin and cup: the wall's thickness in mm. */
  skadisWall?: number;
  /** Skådis bin: a pocket on the front for a slide-in label, open at the top; off unless true. */
  skadisLabel?: boolean;
  /** Skådis bin's label holder: the label's width in mm, as wide as the front takes when unset. */
  skadisLabelWidth?: number;
  /** Skådis bin's label holder: the label's height in mm (15 when unset). */
  skadisLabelHeight?: number;
  /** Skådis bin's label holder: the label's thickness in mm (1 when unset); the pocket adds its play. */
  skadisLabelThickness?: number;
  /** Skådis bin and cup: a grip notch from the rim in the middle of the left, front or right wall; off unless true. */
  skadisNotchLeft?: boolean;
  skadisNotchFront?: boolean;
  skadisNotchRight?: boolean;
  /**
   * Skådis bin and cup: a hook with its lip in every row instead of plain pegs below the top one (Discussion #2533), so
   * that a big, light part holds at every row; off unless true.
   */
  skadisHookEveryRow?: boolean;
  /**
   * Nordic Hook, Box and Cup: the hooks and pegs on the back placed by hand (skadisGeometry.ts skadisHookCells): the rows
   * from the top down, split by "/", each a letter per column from the left as seen from the front, "H" a hook with its
   * lip, "P" a plain peg and "-" nothing, so a part can hang by the slots it is meant to. A place the text does not
   * reach gets what the part would place itself. Unset, the part places them itself.
   */
  skadisHookMarks?: string;
  /**
   * Nordic Hook, Box and Cup: how many hooks sit side by side (Discussion #3172), centred and evenly spread, a whole
   * number of the board's slots apart; no more than the width has room for. Unset or 0, one at every slot, and with
   * skadisHookMarks those hold.
   */
  skadisHookCount?: number;
  /** Skådis bin and cup: the grip notches' width and how deep they reach down from the rim, in mm (20 and 15). */
  skadisNotchWidth?: number;
  skadisNotchDepth?: number;
  /** Skådis board: a 45° chamfer of this many mm round the slots' front edges, for boards printed face down; 0 none. */
  skadisSlotChamfer?: number;
  /** Skådis board: cut into pieces with dovetail joints that each fit a print bed of this many mm; 0 or unset not. */
  skadisSplitBed?: number;
  /**
   * Skådis board: the edges that run through the slots instead of round them (Discussion #1427), so the next board
   * holds the other half of each slot: "left", "right", "top" and "bottom", comma-separated; unset is closed all round.
   */
  skadisOpenEdges?: string;
  /**
   * Slot Back (skadisPart rail) only: the slots' kind (Discussion #2844). "round" (left out) is the slot for round pegs
   * 20 mm across; "octagon" the eight-sided slot for eight-sided pegs 17 mm across the flats.
   */
  skadisRailSlot?: "round" | "octagon";
  /**
   * Skådis board: an open pattern through the plate between the slots, for a board that takes far less filament
   * (skadisBoardPattern.ts): a diamond mesh, octagons or Voronoi cells. Unset is the solid board. Every slot
   * and screw hole keeps a solid ring and the board a solid frame round its edge.
   */
  skadisBoardPattern?: "mesh" | "octagon" | "voronoi";
  /** Skådis board with a pattern: the rib between two openings, in mm (2 to 8); unset 3. The rings are 1.5 ribs wide. */
  skadisPatternRib?: number;
  /** Skådis bin and cup: the floor's thickness in mm; a cup without one (0) is a ring open at the bottom. */
  skadisFloor?: number;
  /** Skådis bin: the radius of its two front corners; Skådis board: of its four corners, in mm. */
  skadisCornerRadius?: number;
  /** Skådis board: its thickness in mm; the shape's depth is the board and the bosses behind it. */
  skadisBoard?: number;
  /** Skådis board: screw holes with bosses behind them in its four corners; on unless false. */
  skadisScrewHoles?: boolean;
  /**
   * Skådis board: more screw holes than the four corners, about this many mm apart across and up the board, each where
   * its column has no slot (Discussion #2533); 0 or unset the corners only.
   */
  skadisScrewSpacing?: number;
  /**
   * Skådis board: the wood screw its screw holes are made for, the thread's diameter in mm (3 to 6, Discussion #2674);
   * the hole and the countersink for the head follow it. Unset is a 4 mm screw.
   */
  skadisScrewSize?: number;
  skadisPieceScrews?: boolean;
  /**
   * Skådis board: hooks on its back along the top, 40 mm apart, each where its column has no slot, to hang it in the
   * slots of another pegboard or of a rail (Discussion #3342). They take the place of the screw holes and bosses,
   * whatever skadisScrewHoles says. Unset or false, none.
   */
  skadisBoardHooks?: boolean;
  /**
   * Nordic Box: dividers on its floor, evenly spaced (Discussion #2751). X stands from the back to the front and parts
   * the width, Z from side to side and parts the depth; 0 to 8 each, unset none.
   */
  skadisDividersX?: number;
  skadisDividersZ?: number;
  /** Nordic Box: how thick its dividers are, in mm (0.8 to 5); unset 1.2 mm. */
  skadisDividerThickness?: number;
  /** Nordic Box: how high its dividers stand over the floor, in mm, at least 3; unset up to the rim. */
  skadisDividerHeight?: number;
  /**
   * Nordic Box: the dividers as a loose insert, a tray of their own with a thin plate and wall that lies in the box and
   * comes out with Separate parts.
   */
  skadisDividerInsert?: boolean;
  /**
   * Nordic Box: how wide its compartments are from left to right (Discussion #3303), two or more numbers split by spaces
   * such as "60 90 30", shared out over the inside in that ratio. They count with one divider across less than numbers
   * (skadisDividersX); unset or with another count, the dividers across stand evenly.
   */
  skadisCompartmentWidths?: string;
  /**
   * A lid made by the Lid tool: the body it closes (its id; the group, where the lid's parts were grouped with the body),
   * the settings it was made with (lidTool.ts LidOptions), the loose parts lying beside it (a pin, clips, end plugs) and,
   * with labels, the middles of the box's compartments then (from the box's middle), so each label finds its compartment again.
   * When that body is hollowed again - other compartments, another wall - the lid is made again in its place.
   * `up` says which end of the body the lid was made for: the direction that pointed up then, in the body's own frame
   * (lidGroup.ts lidBodyUp). Turned over, the body can get a second lid on its other end (Discussion #2052).
   */
  lidFor?: { body: string; options: Record<string, unknown>; parts?: string[]; rooms?: [number, number][]; up?: [number, number, number] };
  /**
   * A loose insert made by Hollow (dividers "as a loose insert"): the body it goes into (its id). When that body is
   * hollowed again or resized the insert is made again in its place, and taken away when the dividers are fixed again.
   * `rule` says how it was worked out (shellInsert.ts SHELL_INSERT_RULE), so made again it stays as it was; none up to 1.212.0.
   */
  insertFor?: { body: string; rule?: number };
  /** Transition (loft, #188): the outline at the bottom and at the top. */
  loftBottomOutline?: "round" | "rectangle" | "polygon";
  loftTopOutline?: "round" | "rectangle" | "polygon";
  /** Transition: the size of each end in mm, as set; the frame stretches them when it is dragged. */
  loftBottomWidth?: number;
  loftBottomDepth?: number;
  loftTopWidth?: number;
  loftTopDepth?: number;
  /** Transition: corner rounding of a rectangular end, in mm. */
  loftBottomCorner?: number;
  loftTopCorner?: number;
  /** Transition: number of sides of a polygonal end. */
  loftBottomSides?: number;
  loftTopSides?: number;
  /** Transition: how far the top's middle sits from the bottom's, in mm. */
  loftOffsetX?: number;
  loftOffsetZ?: number;
  /** Transition: wall thickness in mm; 0 is a solid body, more a tube open at both ends. */
  loftWall?: number;
  /** Transition: the wall at the top end in mm, when it differs from loftWall (Forum 624069); left out, it is loftWall. */
  loftTopWall?: number;
  /** Transition: straight collar length at the bottom / top end in mm (Discussion #2666); part of the total height. */
  loftBottomLip?: number;
  loftTopLip?: number;
  /** Transition: degrees the section turns from bottom to top (#205). */
  loftTwist?: number;
  /** Transition: 0 to 1, how much of an S-curve the sides take between the ends (#271). */
  loftSmooth?: number;
  /** Transition: straight pieces of a full circle in the mesh, 96 if missing (#755). */
  loftSegments?: number;
  /** Capsule: the small end's diameter as a share of the large one, 1 or missing for equal ends (#206). */
  slotEndRatio?: number;
  /** Cove: the radius of its hollow in mm; missing is the smallest the sides allow, which follows them (lib/coveGeometry). */
  coveRadius?: number;
  /** Cove: how thick its two thin ends are cut square, in mm; missing or 0 lets the hollow run out to nothing (lib/coveGeometry). */
  coveLand?: number;
  /**
   * Architectural part (lib/archPartShape.ts, the generator in lib/archParts/engine.ts): which of the 60 doors, windows,
   * shop fronts, dormers, chimneys and signs it is, by the catalogue's id. Its box is the part's size; the settings
   * below are the generator's, each missing for the model's own default.
   */
  archPartModel?: string;
  /** The part's own width and height on the facade, mm (a hanging sign: how far it reaches out, and its height). */
  archPartWidth?: number;
  archPartHeight?: number;
  /** How far the frame stands out of the wall, mm. */
  archPartRelief?: number;
  /**
   * The model scale the part is at, as the number behind "1:" (87 for H0; Discussion #2855). Missing for the scale the
   * catalogue is drawn at, 1:45. The part's own sizes start from it; a size set by hand is in mm as it stands.
   */
  archPartScale?: number;
  /** Panes, planks, stones or tracery: how many divisions (0 to 5; what they divide depends on the model). */
  archPartPanes?: number;
  /** The arch: 12 to 34 a flat segmental arch, 50 a round arch, 75 to 100 a pointed Gothic arch. */
  archPartArch?: number;
  /** The panes left open for a clear film glued behind them (missing: open); false prints them closed. */
  archPartOpenPanes?: boolean;
  /** The opening behind the panes cut through the wall for a light inside (the cutout, archPartCutout; missing: yes). */
  archPartLightHole?: boolean;
  /** A chimney hollow all the way down for a smoke generator, with the flue cut through the roof (missing: yes). */
  archPartHollow?: boolean;
  /** New cottage chimneys build their clay pot outward; saved designs without it keep their mesh. */
  archPartPotUpright?: true;
  /** The flue's inside diameter, mm (3.5 to 10). */
  archPartSmokeDia?: number;
  /** The width of a window's muntins and glazing bars, mm (0.4 to 3; missing: sized to the part). */
  archPartBarWidth?: number;
  /** Raised letters on a sign or shop front. */
  archPartText?: string;
  /** A hanging sign's text on both sides of its board, readable from either way along the street (missing: front only). */
  archPartTextBothSides?: boolean;
  /** The roof's pitch in degrees (25 to 58), for dormers and roof chimneys. */
  archPartRoofAngle?: number;
  /** The wall's (or the roof's) thickness, mm: how deep the cutout for the light or the flue goes. */
  archPartWall?: number;
  /** The gap left between the part and the bricks, stones, boards or tiles of a textured wall round it, mm. */
  archPartClearance?: number;
  /** Sills and cornices bevelled at 45 degrees underneath, so they print without supports (missing: yes). */
  archPartBevel?: boolean;
  /**
   * How the part lies: "mount" (missing) with its back - the face glued to the wall or roof - as its underside, so it
   * goes onto a wall with Cruise (C) and prints flat; "print" turned for printing without supports where that differs
   * (a hanging sign on its side, a roof chimney upside down, a dormer on its roof cut).
   */
  archPartPose?: "mount" | "print";
  /** This body is the part's cutout, a hole: the openings for the light behind its panes, a dormer's roof opening or a chimney's flue. */
  archPartCutout?: boolean;
  /** A textured wall or roof the part sits on keeps its texture away from under the part (missing: yes). */
  archPartSmoothTexture?: boolean;
  /**
   * Picture frame (lib/pictureFrameShape.ts, the body in lib/pictureFrame/): outline, profile, outer edge, picture,
   * glass, mat and backing. Its box is the frame's own size; every setting builds it anew (Discussion #2448).
   */
  pictureFrame?: import("@/lib/pictureFrame/frameSettings").PictureFrameSettings;
  /**
   * Lithophane (lib/lithophane/, Discussion #2976): the photo, how it is shown, the form and the thicknesses. Its box's
   * width and height are the picture's; its depth follows from the form and the thickness (lithophaneBox).
   */
  lithophane?: import("@/lib/lithophane/settings").LithophaneSettings;
  /** The stand of a lithophane (lib/lithophane/stand.ts): a bar with a slot, or a base for a lamp with room for its light. */
  lithophaneStand?: import("@/lib/lithophane/stand").LithophaneStandSettings;
  /** Torus: how thick the tube is seen from above, as a share of the outer size; the height only squashes it (#981). */
  torusTubeRatio?: number;
  /** Torus: how far the tube's cut runs round its own middle, centred on its bottom, the gap opening at the top, in degrees (1 to 360; 180 is the lower half with a flat top). */
  torusAngle?: number;
  /** Torus: how far the ring runs round from twelve o'clock, clockwise seen from above, in degrees (1 to 360). */
  torusRingAngle?: number;
  /** Cylinder: how far it runs round from twelve o'clock, clockwise seen from above, in degrees (1 to 360; less is a slice). */
  cylinderAngle?: number;
  /** Box: an open frame, only its edges, with an opening cut through it in all three directions. */
  boxFrame?: boolean;
  /** Box frame: the opening across (x, the width), along (y, the length) and up (z, the height), in mm. */
  boxFrameX?: number;
  boxFrameY?: number;
  boxFrameZ?: number;
  /** An even wall while the opening up is 0 (a tube): thinner than the corners' rounding if set so, the opening's corners following the outside at the wall's distance (Discussion #3240). Unset in older designs, which keep their look. */
  boxFrameEven?: boolean;
  /** The frame's opening from above with corners of its own rounding: off (unset), they follow the outside corners. */
  boxFrameInnerOwn?: boolean;
  /** The rounding of the opening's corners in mm, while boxFrameInnerOwn is on. */
  boxFrameInnerRadius?: number;
  /** With boxFrameInnerOwn: each opening's corners their own rounding - from above (top and bottom faces), the front (front and back) and the side (left and right), in mm. */
  boxFrameInnerEach?: boolean;
  boxFrameInnerTop?: number;
  boxFrameInnerFront?: number;
  boxFrameInnerSide?: number;
  /** Torus: a hollow tube, like a swim ring. */
  torusHollow?: boolean;
  /** Torus: the hollow tube's wall in mm. */
  torusWall?: number;
  /** Transition: degrees the top end tilts about the x axis and about the z axis (#205). */
  loftTiltX?: number;
  loftTiltZ?: number;
  /**
   * Transition (#1034): more sections between the bottom and the top, each at a share of the height
   * (0 to 1) with its own outline, size and offset from the bottom's middle. Missing or empty is the
   * plain transition between two ends.
   */
  loftSections?: LoftMiddleSection[];
  /** Transition with more sections: one smooth surface through all of them, or straight walls between neighbours. Smooth if missing. */
  loftThrough?: "smooth" | "straight";
  /** Counterbore/countersink: diameter of the shaft below the head in mm (double countersink: the shaft between the two cones). */
  screwHoleShaft?: number;
  /** Counterbore: depth of the head pocket in mm. */
  screwHoleHeadDepth?: number;
  /** Countersink and double countersink: opening angle of the cone in degrees. */
  screwHoleAngle?: number;
  /**
   * Drill point (Discussion #621): the point angle in degrees of the cone a drill leaves at the bottom of a blind
   * hole, 60 to 150 (118 for a common twist drill); missing or 0 means a flat bottom. A cylinder, counterbore and
   * countersink take it while they are holes. The height still counts to the shoulder, the tip lies below it.
   */
  drillPointAngle?: number;
  /**
   * Corner relief (Discussion #2296): the diameter in mm of a small round hole on each corner of a box set as a
   * hole, so a part with sharp corners fits although the nozzle rounds the hole's corners. Missing or 0 means none;
   * a solid box keeps it and builds sharp (cornerRelief.ts).
   */
  cornerRelief?: number;
  /**
   * A flare at the shape's foot (a comment on PR #2486): a fillet in mm that runs outward from the walls into the face
   * the shape stands on, as the edge tool rounds the edge where two grouped parts meet, but kept by the shape through
   * grouping and ungrouping. The box, cylinder, ellipse, polygon, rounded box with flat ends and slot take it; the
   * shape's size stays its body's, the flare reaches outside it (shapeFlare.ts). Missing or 0 means none.
   */
  flareBottom?: number;
  /** The same flare at the shape's top in mm: on a hole whose top is flush with a face, it rounds the hole's rim. */
  flareTop?: number;
  /** Both flares a 45-degree chamfer instead of a fillet. */
  flareChamfer?: boolean;
  /**
   * Counterbore, countersink and double countersink: a slotted hole (Discussion #1531). The head and the shaft run
   * along a slot instead of standing round, so the part can still be moved a little before the screw is tightened.
   * The shorter of width and depth is the head's diameter, the difference the slot's length, along the longer one.
   * Missing or false: the round hole, stretched into an oval when width and depth differ, as always.
   */
  screwHoleSlot?: boolean;
  /**
   * Countersink and double countersink: how far in mm the screw head sits below the face (Discussion #1531) - a
   * straight pocket as wide as the head above the cone, on the double countersink at both ends. Missing or 0: flush.
   */
  screwHoleRecess?: number;
  /**
   * Counterbore: a 45-degree chamfer in mm at the rim of the pocket (Discussion #1632). The rim opens by that much
   * outside the head's diameter, so the pocket keeps its width; it stays shallower than the pocket. Missing or 0: none.
   */
  screwHoleChamfer?: number;
  /**
   * Counterbore: a closed layer this thick in mm between the pocket and the shaft (Discussion #3327), for printing with
   * the head down: the printer bridges it without supports, and it is pierced afterwards. Missing or 0: none.
   */
  screwHoleBridge?: number;
  /** Port opening: rounded corners, or the lower ones cut off as on an HDMI or DisplayPort socket. */
  portProfile?: PortProfile;
  /** Port opening: extra room in mm on every side on top of the preset's, already in width and height; it lets the preset be recognised. */
  portClearance?: number;
  cornerFillet?: number;
  /** Polygon: a flat side faces the front instead of a corner, so an octagon measures from flat to flat (Discussion #1787). */
  polygonFlat?: boolean;
  /** Polygon: the Roof of the shape library (#1931), three sides for good; its panel offers no side count and no flat side. */
  polygonRoof?: boolean;
  /** Rounded box with flat top and bottom: an own radius for each corner (back left, back right, front right, front left); wins over cornerFillet. */
  cornerFillets?: [number, number, number, number];
  topBottomFillet?: number;
  bottomFillet?: number;
  roundedBoxQuality?: number;
  bentTubeProfile?: BentTubeProfile;
  bentTubeInnerProfile?: BentTubeInnerProfile;
  /** Straight tube: created as a flat washer (ISO 7089, Discussion #2556), so its size list stays available even when edited by hand. */
  washer?: boolean;
  bentTubeSize?: number;
  /** The rectangle profile's width in mm; its height is bentTubeSize. */
  bentTubeProfileWidth?: number;
  bentTubeWall?: number;
  bentTubeQuality?: number;
  bentTubeSegments?: BentTubeSegment[];
  /** Profile bar, insert: it fills a whole slot of a slotted bar instead of closing its mouth only (Discussion #3039). */
  profileBarFill?: ProfileBarFill;
  /** Bent tube, U channel profile: the snap-on lid of a channel, which it follows (Discussion #2929). */
  bentTubeLid?: BentTubeLid;
  text?: string;
  font?: string;
  /** Text only: bend the line along a circle instead of laying it straight. */
  textCurved?: boolean;
  /** Curved text: radius of the circle the baseline follows, in mm. */
  textRadius?: number;
  /**
   * Curved text on a curve of its own instead of the circle (Discussion #1853), drawn in the sketch view. textRadius,
   * textVertical and textFullCircle do not count then; textInward puts the letters on the curve's other side.
   */
  textPath?: TextPath;
  /** Curved text: letter size (em) in mm. Straight text just fills its box. */
  textSize?: number;
  /** Curved text: run along the bottom of the circle, letters pointing at the centre. */
  textInward?: boolean;
  /** Curved text: same place on the circle, letters turned upside down (read from the other side). */
  textFlipped?: boolean;
  /**
   * Curved text (#2196): the box is the letters' own and its middle is theirs. Left out on curved text from before, whose
   * box was symmetric about the circle's centre - 664 mm deep for a name on a 330 mm arc. Such a text is moved over to
   * this when it is loaded (textGeometry's curvedTextMovedOver), the letters staying where they were; one with a fillet
   * or chamfer keeps the old box, as its body was made in that frame. A text closing its circle is centred on it anyway.
   */
  textArcTight?: boolean;
  /**
   * Text only (#215): drawn as a line of this width round the letters - outside, inside or
   * centred on their outline - or widened by it ("grow"), instead of the filled letters.
   * Width and depth stay the box of the whole body; the letters are fitted inside it.
   */
  textStroke?: SketchStroke;
  /** Text only (#215): the letters without their counters (the holes in O, A, e), as the usual Silhouette. */
  textSilhouette?: boolean;
  /**
   * A layer of a name tag laid in flush (#215): every layer's top on one level, the layer under each colour set in
   * where the colour above lies, so the tag's face is flat. See FlushLayer.
   */
  textFlush?: FlushLayer;
  /** The bottom layer of a name tag with text on its back: see TagBack. With `textBackFill`, the part that fills that text. */
  textBack?: TagBack;
  textBackFill?: boolean;
  /** The bottom layer of a name tag with a cable channel on its underside (Discussion #2887): see TagCable. */
  textCable?: TagCable;
  /** A name tag's logo beside or above its letters (Discussion #2604): see TextLogo. */
  textLogo?: TextLogo;
  /**
   * Straight text only (#382): the letters are stretched to fill the box in both directions, so a
   * capital can be made lower or narrower as in Tinkercad. Without it the letters keep their
   * proportions and are fitted into the box, centred.
   */
  textStretch?: boolean;
  /**
   * The letters stacked top to bottom (#981), each centred on one upright line, instead of side by side. Curved text
   * runs them as a column along the circle at its left side (its right side with textInward), the letters upright.
   */
  textVertical?: boolean;
  /**
   * A name tag's name on two lines (Discussion #2604): the words break at the first space, each line centred over the
   * other, the letters keeping their size. A name of one word stays on one line. Straight text only.
   */
  textTwoLines?: boolean;
  /**
   * A name tag layer under the letters as a rectangle round the whole text (and its logo) instead of following the
   * letters' outline (Discussion #2604): the layer's widening rounds its corners. Only on layers under the letters.
   */
  textPlate?: boolean;
  /**
   * Text only (#594): the space between the letters, in per cent of the letter size on top of the typeface's own
   * advance - 0 or left out as the font has it, above it wider, below it (down to -50) tighter. Straight and curved text.
   */
  textSpacing?: number;
  /**
   * Text only (#1297): automatic kerning - pairs of letters that leave too much room between them, such as AY, AV, LT
   * or To, move closer. New texts start with it on; a text without the field (saved before it existed) has it off, so
   * nothing moves in a saved design. Straight and curved text; not vertical text, Arabic, Hebrew or Japanese.
   */
  textKerning?: boolean;
  /**
   * Curved text only (#1196): how wide each letter is drawn, in per cent of its own width - 100 or left out as the
   * font has it, below narrower, above wider (25 to 400). The letters keep their height; the arc and the box follow.
   */
  textLetterWidth?: number;
  /**
   * Curved text only (#1840): the line closes the circle - the letters are spread evenly over all of it, so the gap
   * between the last and the first is the same as between the others (a date ring, a dial). Text too long for the
   * circle gets smaller letters instead. Not for a column of upright letters (textVertical).
   */
  textFullCircle?: boolean;
  /**
   * Text only (#225): the top edge of the letters rounded or chamfered by `size` mm, as a name
   * tag's letters on top are finished, or with `side` the bottom edge or both. Built from the
   * outline stepped inwards, so it works for every font and word; the edge tool takes such a text as a mesh.
   */
  textEdge?: TextEdge;
  /** Text only (#215): a key ring hole, with the ear round it on the bottom layer of a name tag. Straight text only. */
  textKeyring?: TextKeyring;
  /** Text only (Discussion #2690): an optional second key ring hole on a name tag, with its own side, diameter, shift or free place. Straight text only. */
  textKeyring2?: TextKeyring;
  /**
   * A bundle that is one text as a stack of layers (#215): texts of the same words, each wider
   * than the one above, in their own colours. Its properties panel edits text, font and layers
   * together and builds the stack again.
   */
  layeredText?: boolean;
  /**
   * A bundle that is one SVG icon as a stack of layers, the icon tag: sketch bodies of the same
   * outline, each a "Wider" line round the one above, in their own colours. Its properties panel
   * edits the icon's width and the layers together and builds the stack again.
   */
  layeredIcon?: boolean;
  /**
   * A key ring tab of its own (#598), made by a name tag's or icon tag's "Free": its properties
   * panel offers to fix it to the nearest tag in one click, where it was put.
   */
  keyringTab?: boolean;
  /**
   * A QR code (#553): the text and the choices it was made with, so the properties panel can make
   * it again. On the code body itself, or on the plate group or bundle that holds it.
   */
  qrCode?: QrCodeSettings;
  /**
   * An SBC board (#1098): which board and the extra room for its edge connectors, so the properties
   * panel can make it again. On the group that holds the board and its parts.
   */
  sbcBoard?: SbcBoardSettings;
  /**
   * A fan (Discussion #1962): which fan and how far its air openings and screw holes reach out, so
   * the properties panel can make it again. On the group that holds the fan's body and parts.
   */
  fan?: FanSettings;
  /**
   * A stepper motor: its size, the room round it and how far its pilot, screw holes and connector reach out, so the
   * properties panel can make it again. On the group that holds its parts.
   */
  stepperMotor?: StepperMotorSettings;
  /** A linear rail: its size, length and how it cuts, so it can be made again. On the group that holds its parts. */
  linearRail?: LinearRailSettings;
  /** A linear rail's carriage, by itself or on a rail (`rail`). On the group that holds its parts. */
  linearCarriage?: LinearCarriageSettings;
  /**
   * A folding handle (Discussion #1897): its mount and measures, so the properties panel can make it
   * again. On the group that holds the handle, its lugs and pins, and for a recessed one its tray.
   */
  foldingHandle?: FoldingHandleSettings;
  /**
   * A French cleat (Discussion #1625): its rails, measures and screws, so the properties panel can make it again.
   * On the group that holds the rails and their screw holes.
   */
  frenchCleat?: FrenchCleatSettings;
  /**
   * An energy chain (cable chain): its size, links, windows and end pieces, so the properties panel can make it again.
   * On the group that holds its links laid out in a spiral for printing (lib/energyChain.ts).
   */
  energyChain?: EnergyChainSettings;
  /**
   * On each link, end piece and door of an energy chain: what it is and where it was laid, so that the CAD kernel builds
   * it as the exact body its mesh draws (lib/energyChainGeometry.ts). `origin` is where the piece's own frame sat
   * against the mesh's middle when it was made.
   */
  energyChainPart?: EnergyChainPartRef;
  /**
   * A tool insert (Discussion #2427): the settings and the pockets it was made with, so the properties panel can open
   * its window again and make it anew where it stands. On the group of the tray and its holes.
   */
  toolInsert?: import("@/lib/toolInsert").ToolInsertRecord;
  /** Set on a bundle that is a glowing sign: its settings, and the outline it was made from when it is no text (editorLightLetters.ts). */
  lightLetters?: import("@/lib/lightLetters").LightLettersRecord;
  /**
   * Set on a body made by wrapping around a cylinder (#106): its box is
   * centred on the cylinder's axis, and aligning, snapping and centring use
   * that box rather than the arc the mesh actually covers.
   */
  cylinderWrap?: { diameter: number; inward?: boolean; fullCircle?: boolean };
  /**
   * Set on a body made by a surface texture (grooves, knurling, honeycomb, bumps): the
   * settings it was made with. The body is a mesh with the relief; undo takes it back.
   */
  surfaceTexture?: import("@/lib/surfaceTexture").SurfaceTextureSettings;
  /**
   * More patterns on the same body, each on the faces it picked (the first, surfaceTexture, takes the faces left over
   * when it picks none): made one after the other on the body under the texture, changed and taken off with it.
   */
  surfaceTextureLayers?: import("@/lib/surfaceTexture").SurfaceTextureSettings[];
  /**
   * A helper for another body's surface texture: where this convex body reaches into it, the
   * texture stays away ("exclude") or goes only there ("only"). It counts when that body gets its
   * texture, also while this one is hidden.
   */
  surfaceTextureMask?: import("@/lib/surfaceTexture").SurfaceTextureMaskMode;
  /**
   * A helper for scaling another body (keepShapeZone.ts): where this simple body reaches into it, that body keeps its
   * size when it is scaled by percent, and only the rest grows or shrinks. It counts also while this one is hidden,
   * as a texture mask does.
   */
  keepShapeZone?: boolean;
  /** The gold filling the cracks of this textured body (see surfaceTextureShape.ts): it goes when the texture is made anew or taken off. */
  surfaceFillOf?: string;
  /**
   * Paint on the body's surface, for printing in several colours (paint.ts): strokes laid in order,
   * each a region found again on the mesh whenever it is built, in a colour of its own or erasing.
   */
  paint?: import("@/lib/paint").PaintStroke[];
  /** Only for "vase": the vase tool's settings; the frame gives its height and widest diameter. */
  vase?: import("@/lib/vase/vase-geometry.mjs").VaseSettings;
  /** An accessory laid out for a vase (its id): laying them out again replaces it. */
  vasePartOf?: string;
  /**
   * Only for "vase": its accessories are shown put together round it, and the vase is raised by this much (mm) to
   * stand on them. Laying the accessories out for printing sets it down again.
   */
  vaseAssembled?: number;
  /** A Swallowtail key laid out for a Gridfinity plate (its id, #1061): laying them out again replaces it. */
  gridfinityKeyOf?: string;
  /** A clip laid out for a Gridfinity baseplate with clip notches: that plate's id, so laying them out again replaces it. */
  gridfinityClipOf?: string;
  /** A swappable label laid out for a Gridfinity bin: that bin's id, so laying them out again replaces it (Discussion #2509). */
  gridfinityLabelOf?: string;
  /** Which of its bin's slots a swappable label was laid out for: a wall, a compartment as "column,row", or a wall's pocket as "outside front" (Discussion #2509). */
  gridfinityLabelShelf?: string;
  /** A swappable label's own text, typed in its Text field, in place of its shelf's: kept when its shelf changes (Discussion #2509). */
  gridfinityLabelOwnText?: string;
  importedMesh?: {
    positions: number[];
    normals?: number[];
    baseWidth: number;
    baseDepth: number;
    baseHeight: number;
    triangleCount: number;
    // Only on the sketch's own copy of a body on a workplane set on a face: how many triangles of `positions` belong to
    // each visible part in turn (one count for a single body); the sketch shows each part as seen from the plane (#778). Never saved.
    partTriangleCounts?: number[];
    sourceFormat: "stl" | "obj" | "svg" | "json" | "step" | "3mf";
    // IndexedDB persistence uses this only in compact stored shape records.
    // Runtime editor shapes are hydrated with the full immutable mesh resource.
    storageResourceId?: string;
    // Stable reference to the original imported file in the project's shared
    // asset table. Copies and grouped operands reuse this reference.
    assetId?: string;
    // Exact OpenCascade B-Rep of the body (single-shape STEP text) in the same
    // local frame as `positions`. Set only for STEP imports; lets the exporter
    // re-emit the original analytic geometry instead of the tessellation.
    brepStep?: string;
  };
  /** A shape that only shows what a preview would make (the common part of an intersection, #372): not picked, not saved. */
  previewOnly?: boolean;
  /**
   * A reference image (#680): a thin box with a picture on top, laid on the plate or a face to line
   * parts up on. A guide, never exported, cut, grouped or printed; the picture is a project asset in the .lyl file.
   */
  imagePlate?: {
    dataUrl: string;
    mimeType: string;
    pixelWidth: number;
    pixelHeight: number;
    /** How opaque the picture is drawn, 0.1 to 1 (#680); left out, solid, as old picture plates were. */
    opacity?: number;
  };
  parametricSource?: ParametricSource;
  sketchProfile?: SketchProfile;
  sketchOperation?: SketchOperation;
  sketchRevolve?: SketchRevolveSettings;
  edgeTreatments?: EdgeTreatmentFeature[];
  edgeTreatmentHistory?: EdgeTreatmentHistoryEntry[];
  cadDisplayEdges?: CadDisplayEdge[];
  cadDisplayEdgesVersion?: 2;
  edgeResizeMode?: "scale" | "preserve";
  cadBrep?: string;
  cadBrepFrame?: CadBrepFrame;
  sketchPose?: SketchPose;
  // The finest tessellation deflection any edge treatment on this body has
  // needed so far. Carried forward as a floor for the next one, so a later
  // fillet with a larger radius cannot re-tessellate an already finely
  // curved region more coarsely than it already was (layerling forum: mesh
  // quality getting worse over several sequential fillets).
  cadMeshDeflection?: { linear: number; angular: number };
  cadPrimitiveFrame?: CadPrimitiveFrame;
  groupedShapes?: WorkplaneShape[];
  groupedBaseWidth?: number;
  groupedBaseDepth?: number;
  groupedBaseHeight?: number;
  /**
   * On a group inside a cut group: it was resized before the cut and went into it as it is drawn, though opened its parts
   * would keep measures in millimetres (a tube its wall). Without the mark the cut took its parts opened, as every
   * version up to 1.215.0 did. See groupCutsAsParts.
   */
  cutAsDrawn?: boolean;
  /**
   * How the parts are put together. "bundle" (the usual Ctrl+B) only holds
   * them together: no cutting, every part keeps its colour and goes out as
   * its own body.
   */
  groupOperation?: "group" | "intersection" | "hull" | "blend" | "bundle" | "loft";
  /**
   * A support rib (Discussion #1385) keeps the id of the part it holds, as it was before any grouping
   * (localIdBase): its bridges are meant to reach into that part and to be thin, so the clearance and print
   * checks leave them out. See lib/supportRib.
   */
  supportRibFor?: string;
  /**
   * A part of a mold the mold tool made: the master's id, an id the parts of the same mold share, and the settings it was
   * made with, so "Make the mold again" opens the tool with them and replaces the mold's parts. See lib/moldTool.
   */
  moldOf?: { master: string; group: string; settings: Record<string, unknown> };
  /**
   * A bridge the stencil bridge tool made (Discussion #1438): a box that holds a part inside a hole, such as the middle
   * of an "o", to the plate round it. Running the tool on its group again puts new bridges in place of these. See
   * lib/stencilBridgeTool.
   */
  stencilBridge?: boolean;
  /**
   * The body stands on a breakaway base (lib/breakawayBase), as the fit test's pin and the Split tool's loose dowels can:
   * the pin's foot hangs a little over the socket's floor and that floor is one layer thick, on purpose, so the print
   * check leaves both out (#1633).
   */
  breakawayBase?: boolean;
  /**
   * The point this body turns about, kept with the body: a fraction of its
   * width, height and depth from its centre, in its own frame, so it moves,
   * turns and scales with it. See lib/rotationPivot.
   */
  rotationPivot?: [number, number, number];
  /**
   * The calculation last typed into a number field, by the field's id (#180): "(140+2)/2" under
   * `width`. Shown again when the field is entered, as long as the value still equals it. See
   * lib/fieldFormulas.
   */
  formulas?: Record<string, string>;
  /**
   * A group shows each part in its own colour, like the usual "Multicolor".
   * Left out, see groupShowsPartColors() for what a group shows.
   */
  multicolor?: boolean;
  /**
   * Multicolor was switched on by paint on a part, not by hand: the group is still the one body it was, so a STEP file
   * joins its touching parts of one colour. Read with multicolorIsFromPaint().
   */
  multicolorFromPaint?: boolean;
  /**
   * What a group does with its parts when it is resized (Discussion #526). Left out, it stretches
   * them all with it, as groups always have. "keepParts" stretches only the parts that reach across
   * (nearly) the whole group along the axis that changed; every other part keeps its own size there
   * and its distance to the nearer side, so the holes in a plate stay round and where they were put.
   * See lib/groupKeepParts.
   */
  groupResize?: GroupResizeMode;
  /**
   * A hull only (Discussion #1440): the holes and hollows of each part stay open - a hollowed cylinder, a tube, a part
   * grouped with its holes - where the hull would wrap and fill them. Left out, the hull fills them, as it always has.
   */
  hullKeepHoles?: boolean;
  /** A loft through three sketches or more only (Discussion #3164): its walls run smoothly through all of them. Left out, straight from each to the next. */
  sketchLoftSmooth?: boolean;
  /** A blend only (Discussion #2166): over how many mm its parts flow into each other, and how finely; left out, medium. */
  blendRadius?: number;
  blendDetail?: BlendDetail;
  locked?: boolean;
  /**
   * Lock shape (#1277): the part still moves, turns and groups with others, but its size, settings,
   * name and body stay as they are, and a copy keeps the lock. See lib/shapeLock.
   */
  shapeLocked?: boolean;
  hidden?: boolean;
  /** The folder of the object list it lies in (Discussion #2311): a name only, it changes no body. See lib/listFolders. */
  listFolder?: string;
  /** Drawn see-through in its own colour, like the usual "Transparent". Display only - a solid stays a solid. */
  transparent?: boolean;
  /** Sizes pinned on screen (Discussion #2458): they stay visible, and follow the body, when it is not selected. Display only. */
  pinnedSizes?: Array<"width" | "depth" | "height" | "inner">;
  /**
   * Overall sizes of several bodies pinned on screen together (Discussion #2464): each member keeps the entry, under a
   * key made of the members' ids, so that it is drawn while two or more of them stand in the scene. Display only.
   */
  pinnedSelections?: Array<{ key: string; ids: string[]; axes: Array<"width" | "depth" | "height"> }>;
  /**
   * A material look in the 3D view (Discussion #1529): matte, glossy, metal, brushed metal, wood or stone. Display only,
   * like `transparent` - the body and every export stay as they are. Left out, the body is drawn as it always was.
   */
  finish?: import("@/lib/shapeFinish").ShapeFinish;
};

/**
 * Woran eine Notiz haengt, wenn sie nicht frei auf der Arbeitsebene steht: an
 * einem Koerper, und zwar an einer Stelle seines Rahmens statt an einer
 * Weltkoordinate. So faehrt sie mit, wenn der Koerper verschoben, gedreht oder
 * in der Groesse geaendert wird - dieselbe Rechnung wie beim Massband.
 */
export type WorkplaneNoteAnchor = {
  shapeId: string;
  normalized: [number, number, number];
};

/**
 * Eine Notiz auf der Arbeitsflaeche. Sie ist kein Koerper: Sie wird nicht
 * gedruckt, taucht in keiner Ausfuhr auf und traegt keine Geometrie - nur einen
 * Text und die Stelle, an der er steht.
 */
export type WorkplaneNote = {
  id: string;
  text: string;
  /** Weltkoordinate. Bei einer angehefteten Notiz die zuletzt bekannte Lage. */
  x: number;
  y: number;
  z: number;
  /** Second end of a guide line (`kind: "line"`), in world coordinates. */
  x2?: number;
  y2?: number;
  z2?: number;
  anchor?: WorkplaneNoteAnchor;
  /** Zugeklappt zeigt die Notiz nur ihre Nadel mit der Nummer. */
  collapsed?: boolean;
  /** A request for the AI agent on the MCP bridge: it reads the note, does the work and answers in `reply` (#1191). */
  forAi?: boolean;
  /** The agent's answer to the note, shown under its text. */
  reply?: string;
  /**
   * "point" makes this a reference point instead of a note: a mark in space
   * that other shapes snap to. "line" makes it a guide line between (x, y, z)
   * and (x2, y2, z2). Both have no text and no anchor, are not counted as
   * notes, and travel with the design exactly like one (history, file, server).
   */
  kind?: "point" | "line";
};

export type QrErrorCorrection = "L" | "M" | "Q" | "H";
/** What is built: the code alone, a plate with the code raised on it, or a plate with the code engraved. */
export type QrStyle = "code" | "raised" | "engraved";
/** What a QR body keeps so it can be made again from the inspector (#553). */
/** The single-board computers the SBC board shape knows (#1098). */
export type SbcBoardType = "pi5" | "pi4" | "pi3bPlus" | "zero2w" | "bttPi12" | "xiaoEsp32c6" | "esp32c3SuperMini" | "esp32c6SuperMini" | "featherEsp32s3" | "arduinoUno" | "arduinoMega" | "arduinoNano" | "wemosD1Mini" | "pico" | "picoW" | "pico2" | "pico2W" | "esp32CamMb" | "esp32s3Cam" | "esp32DevKitC" | "esp32DevKitV1" | "cyd" | "cyd2usb" | "waveshareEsp32s3Zero" | "arduinoProMini" | "nanoPiNeo3Plus" | "waveshareEsp32p4Nano";

export type PattiesPattern = "warp" | "dots" | "petals" | "scales" | "waves" | "cells" | "bricks" | "triangles" | "diamonds" | "weave" | "herringbone" | "rays" | "pegboard" | "motif";
/** The figure the motif pattern repeats: one of the ready ones, or one's own, read from a drawing or a picture. */
export type PattiesMotif = "heart" | "drop" | "moon" | "cross" | "leaf" | "paw" | "hexagon" | "star" | "custom";
export type PattiesOutline = "rectangle" | "round" | "polygon" | "star" | "fan";
export type PattiesLayout = "straight" | "polar";
export type PattiesMode = "stencil" | "raised" | "sunk" | "pieces";
export type PattiesCell = "pill" | "ellipse";
/** Motif: what every second row does with its figure - nothing, mirror it left to right, or stand it on its head. */
export type PattiesAlternate = "none" | "mirror" | "turn";

/**
 * Pattern plate ("Patties"): a flat plate that carries a pattern of figures. The figures are laid out by these
 * settings (lib/pattiesPattern.ts) and the body is built from them every time (lib/pattiesGeometry.ts).
 */
export type PattiesSettings = {
  /**
   * Warp grid, dots, flowers, scales, waves, cells that grow like foam, bricks, triangles, diamonds, a weave,
   * herringbone, rays from a middle, a pegboard's slots at their fixed measures, or a figure of one's own repeated.
   */
  pattern: PattiesPattern;
  /** The plate's edge: a rectangle, round, a polygon, a star, or the unrolled side of a round vessel with sloped sides. */
  outline: PattiesOutline;
  /** Polygon: the corners of the plate's edge. Star: its points. */
  corners: number;
  /** The figures in straight rows, or in rings round the middle. A fan lays them out along its own curve. */
  layout: PattiesLayout;
  /**
   * How the plate is built: the figures cut through it (stencil), standing on it (raised), pressed into it (sunk),
   * or the figures alone without a plate (pieces).
   */
  mode: PattiesMode;
  /** Warp grid: a rectangle with rounded corners, or an ellipse. */
  cell: PattiesCell;
  /** Figures across the plate; round a middle: figures round the ring. */
  count: number;
  /** Warp grid and waves: rows up the plate; 0 lets them follow the columns. */
  rows: number;
  /** The bar between two figures in mm, the least everywhere. */
  gap: number;
  /** -100 to 100: above 0 the figures at the focus are the largest, below 0 the smallest. */
  bulge: number;
  /** Where the bulge has its middle, -100 (left, front) to 100 (right, back) of the patterned area. */
  focusX: number;
  focusY: number;
  /** Every figure turned on the spot, in degrees. */
  turn: number;
  /** 0 to 100: how round the corners of the figures are. */
  roundness: number;
  /** Dots: corners. Flowers: petals of a flower. Waves: pieces every band is cut into. Weave: strips in a field. */
  sides: number;
  /**
   * 0 to 100, what it means follows the pattern: star depth, petal width, scale width, wave height, disorder, how
   * tall a diamond is, how thick a herringbone bar is, how large the open middle of the rays is.
   */
  amount: number;
  /** Cells, and the shake of any pattern: which of the endless random arrangements. */
  seed: number;
  /** A solid border round the pattern in mm. */
  frame: number;
  /** Raised and sunk: the plate under the figures in mm. */
  base: number;
  /** Left and right edge meet when the plate is wrapped round a body: half a bar there instead of the border. */
  seamless: boolean;
  /** Figures that reach over the edge are cut there instead of left out. */
  cutEdge: boolean;
  /** Round a middle: the solid middle, in percent of the radius. */
  hub: number;
  /** Fan: the vessel's diameter at the top and at the bottom, and the length of its side between them. */
  fanTop: number;
  fanBottom: number;
  fanSide: number;
  /** Motif: which figure is repeated. */
  motif: PattiesMotif;
  /**
   * Motif: every second row shows the figure the other way - mirrored left to right, so a figure that points along
   * the row goes there and back, or turned by half a turn.
   */
  alternate: PattiesAlternate;
  /**
   * Stencil and pieces: the openings slope through the plate by this many degrees, -60 to 60. Above 0 their top is
   * further back than their bottom, so a plate stood up on its front edge lets no rain in from its underside.
   */
  tilt: number;
  /**
   * Print chamfer in mm: the two upper corners of every figure cut off at 45 degrees (the lower ones of raised
   * figures), up to a roof, so the plate prints standing on its front edge. 0 for none.
   */
  chamfer: number;
  /**
   * Shake (Discussion #1975): every figure is moved, turned and resized by its own chance, so the pattern looks less
   * regular. shakeMove is how far a figure may wander, 0 to 100 percent of half its own size; shakeTurn how far it
   * may turn either way, 0 to 180 degrees; shakeSize how much it may shrink or grow, 0 to 100 (100: half to one and
   * a half times its size). The seed picks the chances. A figure that would come closer than the bar to another or
   * to the edge shakes less, or stays where it was. 0 for none; the pegboard keeps its measures.
   */
  shakeMove: number;
  shakeTurn: number;
  shakeSize: number;
  /**
   * Motif "custom": the figure's outlines, each a closed line as x, y, x, y, ... inside a circle of radius 1 round
   * the origin, y up. Read from an SVG or traced from a picture (lib/pattiesMotif.ts); holes are left out.
   */
  motifLoops?: number[][];
};

export type SbcBoardSettings = {
  board: SbcBoardType;
  /** Extra room in mm on every side (but the bottom) of the connectors at the edge, 0 to 2. */
  clearance: number;
  /** How much further out in mm the connectors at the edge reach, to cut through a case wall, 0 to 10; none on older boards. */
  reach?: number;
  /** The ribbon cable connectors (camera, display, PCIe) open up through a lid, by `upReach`. */
  ribbonUp?: boolean;
  /** The ribbon cable connectors open out through the nearer wall, across their long side, by `reach`. */
  ribbonSide?: boolean;
  /** The GPIO header reaches up through a lid, by `upReach`. */
  gpioUp?: boolean;
  /** A camera's lens reaches up through a lid, by `upReach`. */
  lensUp?: boolean;
  /** How far in mm the openings going up reach above their part, 20 to 100 (default 20). */
  upReach?: number;
  /** How far in mm the buttons reach the way they are pressed (up through a lid, or out of a side), 0 to 100; missing is 0. */
  buttonReach?: number;
};

/** The fans the Fan shape knows (Discussion #1962): radial blowers and axial fans, by size. */
export type FanType =
  | "blower5015" | "blower5015wide" | "blower5020" | "blower4020" | "blower4010"
  | "axial2510" | "axial3010" | "axial4010" | "axial4020" | "axial5015" | "axial5020" | "axial6015" | "axial6025" | "axial8025" | "axial9225" | "axial12025";

/** Where a folding handle sits (Discussion #1897): its lugs on the face, or in a tray its folded top is flush with. */
export type FoldingHandleMount = "external" | "recessed";

/** The energy chain's sizes, inner height x inner width in mm. */
export type EnergyChainSize = "10x15" | "15x20";
export type EnergyChainPartRef = {
  settings: EnergyChainSettings;
  piece: "link" | "start" | "end" | "door";
  place: { x: number; y: number; angle: number; upright?: boolean };
  origin: [number, number, number];
};
export type EnergyChainSettings = {
  size: EnergyChainSize;
  /** How many links. */
  links: number;
  /** The light chain: windows in the channel walls. */
  windows: boolean;
  /** The two end pieces printed with the chain, and their two doors beside it. */
  ends: boolean;
  /** The play round each pin in its hole, per side, in mm on the 10 x 15 (1.5 times it on the 15 x 20). */
  pinPlay: number;
};

/** A folding handle's measures in mm (foldingHandle.ts). */
export type FoldingHandleSettings = {
  mount: FoldingHandleMount;
  /** The room between the arms, which the hand takes. */
  span: number;
  /** From the pins' axis to the bar's far side. */
  reach: number;
  /** The bar, along the reach. */
  grip: number;
  /** Each arm, across. */
  armWidth: number;
  /** Bar, arms and eyes, up; the eyes are round to it. */
  thickness: number;
  /** The pins' diameter. */
  pin: number;
  /** The gap round each pin, beside each eye and under the folded handle. */
  play: number;
};

/** Which rails a French cleat has (Discussion #1625): the one on the wall, the one on what hangs there, or both side by side. */
export type FrenchCleatPart = "pair" | "wall" | "hanger";

/** A French cleat's measures in mm, its angle in degrees (frenchCleat.ts). */
export type FrenchCleatSettings = {
  part: FrenchCleatPart;
  /** Along the rail. */
  length: number;
  /** From the rail's square edge to the tip of its slope. */
  railHeight: number;
  /** The wall rail, from its back to its front. */
  thickness: number;
  /** Between the slope and the rail's large face. */
  angle: number;
  /** How much thicker the hanger is, so what hangs on it clears the wall rail. */
  play: number;
  /** Countersunk screw holes in each rail. */
  screws: number;
  /** The holes' diameter, and that of the countersunk head. */
  screwShaft: number;
  screwHead: number;
};

export type FanSettings = {
  fan: FanType;
  /** Extra room in mm on every side of the body and the air openings, 0 to 2; the screw holes keep their size. */
  clearance: number;
  /** How far in mm the air inlet reaches out of the fan, to cut through a wall, 0 to 50; missing is 0. */
  inletReach?: number;
  /** How far in mm the air outlet reaches out of the fan, 0 to 50; missing is 0. */
  outletReach?: number;
  /** How far in mm the screw holes reach out of the fan on both faces, 0 to 50; missing is 0. */
  screwReach?: number;
};

/** The stepper motors the Stepper motor shape knows: frame size and body length. */
export type StepperMotorType = "nema17x20" | "nema17x34" | "nema17x40" | "nema17x48" | "nema17x60";

export type StepperMotorSettings = {
  motor: StepperMotorType;
  /** Extra room in mm at the sides and the rear, round the pilot and the shaft, 0 to 2; the mounting face and the screw holes stay. */
  clearance: number;
  /** The shaft from the mounting face to its end in mm, 5 to 100; missing is the motor's own. */
  shaftLength?: number;
  /** How far in mm the pilot's opening reaches on through a wall, 0 to 50; missing is 0. */
  pilotReach?: number;
  /** How far in mm the screw holes reach up from the mounting face, 0 to 50; missing is 0. */
  screwReach?: number;
  /** How far in mm the connector's (or the cable's) opening reaches out sideways, 0 to 50; missing is 0. */
  connectorReach?: number;
  /** Extra room in mm round the connector, 0 to 5, so its plug fits through as well; missing is 0. */
  connectorClearance?: number;
};

/** The miniature linear rails the shape library knows, by their width. */
export type LinearRailSize = "mgn9" | "mgn12";
/** The carriage's length: C the short one, H the long one. */
export type LinearCarriageType = "c" | "h";

export type LinearRailSettings = {
  size: LinearRailSize;
  /** The rail's length in mm. */
  length: number;
  /** From the rail's start to the middle of its first screw hole in mm; missing leaves the same rest at both ends. */
  firstHole?: number;
  /** As a hole: extra room in mm at the sides, the ends and the top, 0 to 2. */
  clearance: number;
  /** How far in mm the screw holes reach on behind the face the rail is screwed down with, 0 to 50; missing is 0. */
  holeReach?: number;
  /** Made as the room it needs, for cutting; follows the shape being a hole. */
  cut?: true;
};

export type LinearCarriageSettings = {
  size: LinearRailSize;
  type: LinearCarriageType;
  /** As a hole: extra room in mm at the sides, the ends and below, 0 to 2. */
  clearance: number;
  /** How far in mm the four screw holes reach up through the part on the carriage, 0 to 50; missing is 0. */
  holeReach?: number;
  /** The gap in mm between its slot and the rail all round, for sliding on a printed one, 0.05 to 0.5; missing is 0.2. */
  slotGap?: number;
  cut?: true;
  /** The rail it sits on, and the free rail in mm between the rail's start and the carriage. Missing: a body of its own. */
  rail?: { of: string; at: number };
};

export type QrCodeSettings = {
  text: string;
  errorCorrection: QrErrorCorrection;
  /** Four modules of empty margin round the code - on a plate, the plate's rim. */
  quietZone: boolean;
  style: QrStyle;
  /** The code's height (raised, or alone) or the engraving's depth, in mm. */
  codeHeight: number;
  /** The plate's thickness, in mm, for a plate. */
  plateThickness: number;
};
