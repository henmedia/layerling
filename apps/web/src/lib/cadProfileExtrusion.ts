import { PATTIES_MIN_HEIGHT } from "@/lib/pattiesGeometry";
import { pattiesCanBuild } from "@/lib/pattiesSolid";
import { skadisCadPart } from "@/lib/skadisGeometry";
import { archSolidPlan } from "@/lib/archPartShape";
import { normalizePolygonCornerRadius } from "@/lib/roundedPolygonGeometry";
import { shapeFlare } from "@/lib/shapeFlare";
import { latchPlan } from "@/lib/latchShape";
import { GRATING_PLATFORM_KEYS } from "@/lib/gratingPlatform";
import { CAGED_LADDER_EXACT_MAX_PIECES, GRATING_EXACT_MAX_CELLS, cagedLadderPieceCount, gratingPlatformCellCount, type CagedLadderSolidFields, type GratingPlatformSolidFields } from "@/lib/modelPartSolid";
import { ENTRY_STAIRS_KEYS } from "@/lib/entryStairs";
import { LATTICE_TOWER_EXACT_MAX_RODS, latticeTowerNaturalSize, latticeTowerRodCount, latticeTowerSettings } from "@/lib/latticeTower";
import { PANEL_SCALE_EXACT_MAX_SOLIDS } from "@/lib/panelScale";
import { panelScaleGlyphLoops, panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { wheelSettingsOf } from "@/lib/modelWheel";
import { tyreMeshOnly, tyrePlan, wheelNaturalSize } from "@/lib/modelWheelPlan";
import { tyreTextGlyphs } from "@/lib/modelWheelText";
import { marbleTrackNaturalSize, marbleTrackSettings } from "@/lib/marbleTrack";
import { houseRoofFaces } from "@/lib/houseRoof";
import { CAGED_LADDER_KEYS } from "@/lib/cagedLadder";
import { brickNaturalSize, brickSettings } from "@/lib/brick";
import { BRICK_EXACT_MAX_PIECES, brickPieceCount } from "@/lib/brickSolid";
import { brailleNaturalSize, brailleSettings } from "@/lib/braille";
import { BRAILLE_EXACT_MAX_DOTS, brailleDotCount } from "@/lib/brailleSolid";
import * as THREE from "three";
import { taperedSlotOutline } from "@/lib/slotGeometry";
import { weldFlatOnGrid, weldOnGrid } from "@/lib/gridWeld";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfileLoop, CadModifierProfilePart, CadModifierProfileSegment, CadModifierEnclosurePart, CadModifierEnergyChainPart, CadModifierGridfinityPart, CadModifierHelicalGearPart, CadModifierHirthPart, CadModifierSpringPart, CadModifierSweepPiece, CadModifierThreadPart } from "@/lib/cadModifierTypes";
import { hirthMeasures } from "@/lib/hirthGeometry";
import { profileArcPoint, profileLoopBounds, TWIST_SECTION_STEP, validateCadProfile } from "@/lib/cadProfileSolid";
import { cadTransformFromMatrix } from "@/lib/cadBakeMetadata";
import { CAD_MODIFIER_EXACT_SEGMENT_LIMIT } from "@/lib/cadModifierRuntime";
import { deformsAboutOrigin, extrudeTwistPivot, meshYawDegrees, mirrorSign, shapeDepth, shapeHasExtrudeDeform, shapeHasShapeDeform, shapeHasTaper, shapeTaperDimensions, shapeWidth } from "@/lib/workplaneShapes";
import { alongLevels, LYING_ALONG_KINDS, narrowCurveForShape, narrowHalfWidthAtDistance, narrowLevels, type NarrowCurve, normalizeSlopeSide, shapeHasAlongDeform, shapeHasNarrow, shapeHasSymmetricDeform, shapeHasSlope, slopeAlongWidth, slopeCurveForShape, slopeLengths, slopeScaleAt, slopeSectionCount } from "@/lib/slopeAlong";
import { polygonFlatAngle, regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";
import { roundSideCount } from "@/lib/roundSideCount";
import { drawnRound, ROUND_FROM_BENT_TUBE_QUALITY, ROUND_FROM_HALF_SPHERE_STEPS, ROUND_FROM_ROOF_SIDES, ROUND_FROM_SIDES, ROUND_FROM_SPHERE_STEPS } from "@/lib/roundness";
import { bentTubeCadSweepPieces, bentTubeLocalPlacement, bentTubeOuterProfilePoints, bentTubeProfileRadii, bentTubeSelfIntersects, bentTubeSettings, profilePoints as bentTubeProfilePoints } from "@/lib/bentTubeGeometry";
import { tubeBellAxialProfiles, tubeBellPlan } from "@/lib/tubeBell";
import { tubeProfileRadii, tubeProfileScale, tubeProfilesOf, tubeUsesProfiledGeometry } from "@/lib/tubeProfile";
import { sphereTessellation } from "@/lib/sphereTessellation";
import { normalizeStarInnerFillet, normalizeStarInnerSize, normalizeStarOuterFillet, normalizeStarPoints } from "@/lib/starGeometry";
import { normalizeHeartTipFillet } from "@/lib/heartGeometry";
import { buildCrescentContourPoints, normalizeCrescentQuality, normalizeCrescentThickness, normalizeCrescentTipFillet } from "@/lib/crescentGeometry";
import { MAX_SECTOR_ANGLE, buildSectorOutline, normalizeSectorAngle, polygonSectorParts, normalizeSectorEndRadius, normalizeSectorInnerDiameter, normalizeSectorSides } from "@/lib/sectorGeometry";
import { buildHoneycombHoles, normalizeHoneycombCellSize, normalizeHoneycombFrameWidth, normalizeHoneycombWallThickness } from "@/lib/honeycombGeometry";
import { dovetailOutlineForShape } from "@/lib/dovetailGeometry";
import { windowFrameOutline } from "@/lib/windowFrameLayout";
import { profileBarOutline, type ProfileBarPiece } from "@/lib/profileBar";
import { corrugatedOutline } from "@/lib/corrugatedSheet";
import { vesaLayout } from "@/lib/vesaPlate";
import { loftProfileLoops } from "@/lib/loftGeometry";
import { teardropExactSection } from "@/lib/teardropGeometry";
import { coveArc, coveLand } from "@/lib/coveGeometry";
import { isPolygonPortProfile, normalizePortCorner, portChamfer, portPolygonCorners } from "@/lib/portGeometry";
import { normalizePyramidTop, pyramidOutline, pyramidTopMiddle, pyramidTopOutline } from "@/lib/pyramidGeometry";
import { screwHoleOutlines, screwHoleSlotMeasures } from "@/lib/screwHoleGeometry";
import { shapeDrillPointAngle, shapeDrillPointLength } from "@/lib/drillPoint";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { cornerReliefArcs, shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { curvedConeSection } from "@/lib/curvedCone";
import { SHAPED_CYLINDER_KEYS, type ShapedCylinderFields } from "@/lib/shapedCylinderSettings";
import { turningKnobFieldsOf } from "@/lib/turningKnob";
import { shelfConnectorFieldsOf } from "@/lib/shelfConnector";
import { pipeFittingFieldsOf } from "@/lib/pipeFittingPlan";
import { eggOpenWallPlan } from "@/lib/eggOpenWall";
import { EGG_OPEN_WALL_EXACT_MAX_CELLS, eggFields, eggHasOpenWall, eggIsTurned, eggLoop, eggPlan, eggWholeOutline } from "@/lib/eggPlan";
import { headLoftStations, headSection } from "@/lib/headShape";
import { trapezohedronFaces } from "@/lib/trapezohedronShape";
import { gemstoneFaces, gemstoneLayout } from "@/lib/gemstone";
import { vaseExactSection } from "@/lib/vaseExact";
import { finishingWasherMeasures } from "@/lib/finishingWasherGeometry";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { DEFAULT_ROUNDED_BOX_CORNER_FILLET, DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, normalizeCornerFillet, normalizeCornerFillets, normalizeEndFillets, normalizeRoundedBoxQuality } from "@/lib/roundedBoxGeometry";
import { textGlyphShapes, textKeyringsOf } from "@/lib/textGeometry";
import { normalizeSketchStroke } from "@/lib/sketchStroke";
import { textHasEdge } from "@/lib/textEdge";
import { textFillComponents, textFillPieceGeometry, textHasFill } from "@/lib/textFill";
import { loadedManifoldRuntime } from "@/lib/manifoldHandle";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { energyChainSpec, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainExactPiece } from "@/lib/energyChainGeometry";
import { threadBuildPlan, WHITWORTH_PROFILE_CONSTANTS } from "@/lib/threadGeometry";
import { springBuildPlan, springRingSectionShare } from "@/lib/springGeometry";
import { flatSpringProfileLoops } from "@/lib/flatSpringGeometry";
import { gridfinityHasPieces, gridfinityLabelText, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { gridfinityLabelGlyphs } from "@/lib/gridfinityLabelText";
import { keyholeMeasures } from "@/lib/keyholeShape";
import { arrowOutline } from "@/lib/arrowShape";
import { knurlCorners, knurlSettings, roundKnurlWave } from "@/lib/knurlGeometry";
import { bearingMeasures, bearingRingProfiles } from "@/lib/bearingGeometry";
import { isToothedPulleyGroove } from "@/lib/pulleyBelts";
import { pulleyArcPoint, pulleyMeasures, pulleyRevolutionProfile, pulleyToothOutline } from "@/lib/pulleyGeometry";
import { shaftBoreLoop, shaftBoreReach, type ShaftBore } from "@/lib/shaftBore";
import { BEVEL_GEAR_TOP_SCALE, bevelGearIsSpiral, extendedRackMeasures, gearHelixTwist, gearOutlineCorners, gearTypeHasHelix, internalGearMeasures, internalGearOutline, involuteFlankPoint, involuteGearMeasures, involuteOutlineStretch, involuteToothCentre, gearShaftBore, normalizeGearProfile, normalizeGearTeeth, normalizeGearType, rackExtraTeeth, rackHelixTravel, rackMeasures, rackOutlinePoints, rackToothArcs, ratchetOutlineCorners, ringGearHelixTwist, ringRackIsHelical, roundGearMeasures, roundInternalMeasures, roundToothArcs, wormMeasures, wormWheelHelixTwist, wormWheelMeasures, wormWheelOutlineCorners, type GearOutlineOptions, type InternalGearOptions, type InvoluteGearMeasures, type RackOptions, type RoundWave } from "@/lib/gearGeometry";

/*
 * The outlines below follow the display geometry of each shape
 * (starGeometry.ts, heartGeometry.ts, ...) step by step, with one difference:
 * where the display mesh samples an arc into short chords, the outline keeps
 * the arc itself. Nothing is stored - the outline is rebuilt from the shape's
 * own parameters every time the edge tool starts.
 */

type Point = { x: number; z: number };
type Arc = { cx: number; cz: number; rx: number; rz: number; start: number; end: number };
type Corner = { start: Point; end: Point; arc?: Arc };

export const CAD_PROFILE_SHAPE_KINDS = new Set<WorkplaneShape["kind"]>(["polygon", "star", "heart", "crescent", "sector", "slot", "honeycomb", "windowFrame", "vesaPlate", "gear", "pulley", "bearing", "knurl", "dovetail", "teardrop", "keyhole", "arrow", "port", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "ellipse", "cylinder", "tube", "ring", "halfSphere", "paraboloid", "curvedCone", "egg", "head", "sphere", "cone", "pyramid", "trapezohedron", "gemstone", "houseRoof", "wedge", "roof", "cove", "profileBar", "corrugatedSheet", "roundRoof", "roundedBox", "text", "bentTube", "loft", "spring", "vase"]);

function shortestAngleDelta(from: number, to: number) {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/** Same corner measure as the display geometry: half the angle between the two edges. */
function cornerAngles(previous: Point, corner: Point, next: Point) {
  const dx1 = previous.x - corner.x;
  const dz1 = previous.z - corner.z;
  const length1 = Math.hypot(dx1, dz1) || 1;
  const dx2 = next.x - corner.x;
  const dz2 = next.z - corner.z;
  const length2 = Math.hypot(dx2, dz2) || 1;
  const dot = Math.max(-1, Math.min(1, (dx1 * dx2 + dz1 * dz2) / (length1 * length2)));
  const cosAlpha = Math.max(1e-4, Math.sqrt((1 + dot) / 2));
  const sinAlpha = Math.max(1e-4, Math.sqrt((1 - dot) / 2));
  return { sinAlpha, tanAlpha: sinAlpha / cosAlpha };
}

/** The circular arc that rounds a corner between two straight edges, tangent distance t, radius r. */
function roundedCorner(previous: Point, corner: Point, next: Point, t: number, r: number, sinAlpha: number): Corner {
  const length1 = Math.hypot(previous.x - corner.x, previous.z - corner.z) || 1;
  const length2 = Math.hypot(next.x - corner.x, next.z - corner.z) || 1;
  const u1 = { x: (previous.x - corner.x) / length1, z: (previous.z - corner.z) / length1 };
  const u2 = { x: (next.x - corner.x) / length2, z: (next.z - corner.z) / length2 };
  const bisectorLength = Math.hypot(u1.x + u2.x, u1.z + u2.z) || 1;
  const bisector = { x: (u1.x + u2.x) / bisectorLength, z: (u1.z + u2.z) / bisectorLength };
  const distance = r / sinAlpha;
  const center = { x: corner.x + distance * bisector.x, z: corner.z + distance * bisector.z };
  const t1 = { x: corner.x + t * u1.x, z: corner.z + t * u1.z };
  const t2 = { x: corner.x + t * u2.x, z: corner.z + t * u2.z };
  const start = Math.atan2(t1.z - center.z, t1.x - center.x);
  const end = start + shortestAngleDelta(start, Math.atan2(t2.z - center.z, t2.x - center.x));
  return { start: t1, end: t2, arc: { cx: center.x, cz: center.z, rx: r, rz: r, start, end } };
}

function arcSegment(arc: Arc): CadModifierProfileSegment {
  return { kind: "arc", ...profileArcPoint(arc, arc.end), ...arc };
}

/** A closed loop through the corners; each corner is either a point or an arc, joined by straight lines. */
function loopFromCorners(corners: Corner[]): CadModifierProfileLoop {
  const first = corners[0];
  const start = first.arc ? profileArcPoint(first.arc, first.arc.start) : first.start;
  const segments: CadModifierProfileSegment[] = [];
  let current = start;
  corners.forEach((corner, index) => {
    if (index > 0) {
      const target = corner.arc ? profileArcPoint(corner.arc, corner.arc.start) : corner.start;
      if (Math.hypot(target.x - current.x, target.z - current.z) > 1e-9) segments.push({ kind: "line", ...target });
      current = target;
    }
    if (corner.arc) {
      segments.push(arcSegment(corner.arc));
      current = profileArcPoint(corner.arc, corner.arc.end);
    }
  });
  if (Math.hypot(start.x - current.x, start.z - current.z) > 1e-9) segments.push({ kind: "line", ...start });
  return { ...start, segments };
}

/** The loop of a section kept as corners and true arcs in the front view (lib/profileBar, lib/corrugatedSheet). */
function loopFromPieces(pieces: ProfileBarPiece[]): CadModifierProfileLoop {
  return loopFromCorners(pieces.map((piece): Corner => (piece.kind === "point"
    ? { start: { x: piece.x, z: piece.z }, end: { x: piece.x, z: piece.z } }
    : { start: { x: 0, z: 0 }, end: { x: 0, z: 0 }, arc: { cx: piece.cx, cz: piece.cz, rx: piece.r, rz: piece.r, start: piece.start, end: piece.end } })));
}

/** A loop of straight lines only. */
function polygonLoop(points: Point[]): CadModifierProfileLoop {
  return loopFromCorners(points.map((point) => ({ start: point, end: point })));
}

/**
 * Scale and move a loop: x' = x * sx + ox, z' = z * sz + oz. A circle turns
 * into an axis-aligned ellipse, which the kernel builds exactly as well.
 */
function mapLoop(loop: CadModifierProfileLoop, sx: number, ox: number, sz: number, oz: number): CadModifierProfileLoop {
  const map = (point: Point) => ({ x: point.x * sx + ox, z: point.z * sz + oz });
  const segments = loop.segments.map((segment): CadModifierProfileSegment => {
    if (segment.kind === "line") return { kind: "line", ...map(segment) };
    if (segment.kind === "bezier") return { kind: "bezier", ...map(segment), controls: segment.controls.map(map) };
    return arcSegment({ cx: segment.cx * sx + ox, cz: segment.cz * sz + oz, rx: segment.rx * sx, rz: segment.rz * sz, start: segment.start, end: segment.end });
  });
  // Keep every joint exactly where the arc beside it starts or ends.
  const startArc = segments[0].kind === "arc" ? segments[0] : null;
  const start = startArc ? profileArcPoint(startArc, startArc.start) : map(loop);
  segments.forEach((segment, index) => {
    const next = segments[index + 1];
    if (segment.kind === "line" && next?.kind === "arc") Object.assign(segment, profileArcPoint(next, next.start));
  });
  const last = segments[segments.length - 1];
  if (last.kind === "line") Object.assign(last, start);
  return { ...start, segments };
}

/** The stretch and shift that fit a loop's true extent into [-width/2, width/2] x [-depth/2, depth/2]. */
function fitTransform(loop: CadModifierProfileLoop, width: number, depth: number) {
  const [minX, minZ, maxX, maxZ] = profileLoopBounds(loop);
  const sx = width / Math.max(1e-5, maxX - minX);
  const sz = depth / Math.max(1e-5, maxZ - minZ);
  return { sx, ox: -((minX + maxX) / 2) * sx, sz, oz: -((minZ + maxZ) / 2) * sz };
}

function fitLoop(loop: CadModifierProfileLoop, width: number, depth: number) {
  const fit = fitTransform(loop, width, depth);
  return mapLoop(loop, fit.sx, fit.ox, fit.sz, fit.oz);
}

/** createPrismGeometry: THREE.CylinderGeometry corners (sin, cos) fitted with regularPolygonFootprintScale. */
export function polygonProfileLoops(width: number, depth: number, sides = 6, cornerRadius = 0, flat = false) {
  const count = Math.max(3, Math.round(sides));
  // A flat side in front (#1787): the corners half a side step further round, as the mesh has them.
  const offset = polygonFlatAngle(count, flat);
  const fit = regularPolygonFootprintScale(width, depth, count, offset);
  const points = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + offset;
    return { x: Math.sin(angle) * fit.x + fit.offsetX, z: Math.cos(angle) * fit.z + fit.offsetZ };
  });
  // Rounded corners (roundedPolygonGeometry.ts) as true arcs, one radius for every corner.
  const radius = normalizePolygonCornerRadius(cornerRadius, width, depth, count, flat);
  if (radius <= 1e-4) return [polygonLoop(points)];
  const corners = points.map((corner, index): Corner => {
    const previous = points[(index - 1 + count) % count];
    const next = points[(index + 1) % count];
    const angles = cornerAngles(previous, corner, next);
    return roundedCorner(previous, corner, next, radius / angles.tanAlpha, radius, angles.sinAlpha);
  });
  return [loopFromCorners(corners)];
}

/** createStarGeometry / buildStarContourPoints, with the corner roundings as true arcs. */
export function starProfileLoops(
  width: number,
  depth: number,
  options: Pick<WorkplaneShape, "starPoints" | "starInnerSize" | "starOuterFillet" | "starInnerFillet">,
) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const outerSize = Math.max(safeWidth, safeDepth);
  const count = normalizeStarPoints(options.starPoints);
  const innerSize = normalizeStarInnerSize(options.starInnerSize, outerSize);
  const outerFillet = normalizeStarOuterFillet(options.starOuterFillet);
  const innerFillet = normalizeStarInnerFillet(options.starInnerFillet);

  const outerRadius = Math.max(0.01, outerSize / 2);
  const innerRadius = Math.max(0.005, Math.min(outerRadius - 0.05, innerSize / 2));
  const total = count * 2;
  const base: Point[] = Array.from({ length: total }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / count;
    const radius = index % 2 === 0 ? outerRadius : innerRadius;
    return { x: radius * Math.cos(angle), z: radius * Math.sin(angle) };
  });
  const edgeLength = Math.hypot(base[1].x - base[0].x, base[1].z - base[0].z);
  const { tanAlpha: tanOuter } = cornerAngles(base[total - 1], base[0], base[1]);
  const { tanAlpha: tanInner } = cornerAngles(base[0], base[1], base[2]);
  let tOuter = outerFillet > 0 ? outerFillet / tanOuter : 0;
  let tInner = innerFillet > 0 ? innerFillet / tanInner : 0;
  const maxTangent = edgeLength * 0.96;
  if (tOuter + tInner > maxTangent && tOuter + tInner > 0) {
    const scale = maxTangent / (tOuter + tInner);
    tOuter *= scale;
    tInner *= scale;
  }
  const rOuter = tOuter * tanOuter;
  const rInner = tInner * tanInner;

  const corners = base.map((corner, index): Corner => {
    const isOuter = index % 2 === 0;
    const t = isOuter ? tOuter : tInner;
    const r = isOuter ? rOuter : rInner;
    if (t <= 1e-4 || r <= 1e-4) return { start: corner, end: corner };
    const previous = base[(index - 1 + total) % total];
    const next = base[(index + 1) % total];
    // Both edges in one line: no corner to round, as in buildStarContourPoints. Rounded all the same, the arc was
    // drawn around the point itself and stood its whole radius out of the star.
    if (Math.hypot(previous.x + next.x - 2 * corner.x, previous.z + next.z - 2 * corner.z) < 1e-9 * edgeLength) return { start: corner, end: corner };
    return roundedCorner(previous, corner, next, t, r, cornerAngles(previous, corner, next).sinAlpha);
  });
  return [mapLoop(loopFromCorners(corners), safeWidth / outerSize, 0, safeDepth / outerSize, 0)];
}

/** createSectorGeometry / buildSectorOutline: outer and inner arcs and rounded end fillets as true arcs. */
export function sectorProfileLoops(
  width: number,
  depth: number,
  options: Pick<WorkplaneShape, "sectorAngle" | "sectorInnerDiameter" | "sectorEndRadius" | "sides">,
): CadModifierProfileLoop[] {
  const diameter = Math.max(0.01, width);
  const scaleZ = Math.max(0.01, depth) / diameter;
  // A sector with sides: straight edges, and the rounded ends as true arcs like the round one's.
  const polygonSides = normalizeSectorSides(options.sides);
  if (polygonSides !== undefined) {
    const sweep = normalizeSectorAngle(options.sectorAngle);
    if (sweep >= MAX_SECTOR_ANGLE) {
      const { outer, hole } = buildSectorOutline(diameter, options.sectorInnerDiameter ?? 0, sweep, 0, polygonSides);
      return [outer, ...(hole ? [hole] : [])].map((loop) => polygonLoop(loop.map((point) => ({ x: point.x, z: point.y * scaleZ }))));
    }
    const corners: Corner[] = [];
    polygonSectorParts(diameter, options.sectorInnerDiameter ?? 0, sweep, options.sectorEndRadius ?? 0, polygonSides).forEach((part) => {
      if ("points" in part) {
        part.points.forEach((point) => corners.push({ start: { x: point.x, z: point.y }, end: { x: point.x, z: point.y } }));
        return;
      }
      const corner = { x: part.corner.x, z: part.corner.y };
      const a = { x: part.a.x, z: part.a.y };
      const b = { x: part.b.x, z: part.b.y };
      const { sinAlpha, tanAlpha } = cornerAngles(a, corner, b);
      const t = part.radius / tanAlpha;
      corners.push(part.radius <= 1e-6 || t <= 1e-4 ? { start: corner, end: corner } : roundedCorner(a, corner, b, t, part.radius, sinAlpha));
    });
    const loop = loopFromCorners(corners);
    return [Math.abs(scaleZ - 1) <= 1e-9 ? loop : mapLoop(loop, 1, 0, scaleZ, 0)];
  }
  const outerR = Math.max(0.005, diameter / 2);
  const innerD = normalizeSectorInnerDiameter(options.sectorInnerDiameter ?? 0, diameter);
  const innerR = innerD / 2;
  const sweepDeg = normalizeSectorAngle(options.sectorAngle);
  if (sweepDeg >= MAX_SECTOR_ANGLE) {
    const outer = ellipseLoop(outerR, outerR * scaleZ);
    return innerR > 0 ? [outer, ellipseLoop(innerR, innerR * scaleZ)] : [outer];
  }
  const sweep = (sweepDeg * Math.PI) / 180;
  const e = normalizeSectorEndRadius(options.sectorEndRadius ?? 0, diameter, innerD, sweepDeg);
  const theta0 = 0;
  const theta1 = sweep;
  const deltaOuter = e > 0 ? Math.asin(Math.min(1, e / (outerR - e))) : 0;
  const deltaInner = e > 0 && innerR > 0 ? Math.asin(Math.min(1, e / (innerR + e))) : 0;

  const polar = (theta: number, radius: number): Point => ({ x: radius * Math.sin(theta), z: -radius * Math.cos(theta) });
  const arcCorner = (arc: Arc): Corner => ({ start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc });
  const filletCorner = (centre: Point, from: Point, to: Point): Corner => {
    const r = Math.hypot(from.x - centre.x, from.z - centre.z);
    const start = Math.atan2(from.z - centre.z, from.x - centre.x);
    const end = start + shortestAngleDelta(start, Math.atan2(to.z - centre.z, to.x - centre.x));
    return arcCorner({ cx: centre.x, cz: centre.z, rx: r, rz: r, start, end });
  };

  const corners: Corner[] = [];
  const outerStart = theta0 + deltaOuter - Math.PI / 2;
  const outerEnd = theta1 - deltaOuter - Math.PI / 2;
  if (outerEnd > outerStart + 1e-9) {
    corners.push(arcCorner({ cx: 0, cz: 0, rx: outerR, rz: outerR, start: outerStart, end: outerEnd }));
  }

  if (e > 1e-6) {
    const centre = polar(theta1 - deltaOuter, outerR - e);
    const onCircle = polar(theta1 - deltaOuter, outerR);
    const onLine = polar(theta1, (outerR - e) * Math.cos(deltaOuter));
    corners.push(filletCorner(centre, onCircle, onLine));
  }

  if (innerR <= 0) {
    corners.push({ start: { x: 0, z: 0 }, end: { x: 0, z: 0 } });
  } else {
    if (e > 1e-6) {
      const centre = polar(theta1 - deltaInner, innerR + e);
      const onLine = polar(theta1, (innerR + e) * Math.cos(deltaInner));
      const onCircle = polar(theta1 - deltaInner, innerR);
      corners.push(filletCorner(centre, onLine, onCircle));
    }
    const innerStart = theta1 - deltaInner - Math.PI / 2;
    const innerEnd = theta0 + deltaInner - Math.PI / 2;
    if (innerStart > innerEnd + 1e-9) {
      corners.push(arcCorner({ cx: 0, cz: 0, rx: innerR, rz: innerR, start: innerStart, end: innerEnd }));
    }
    if (e > 1e-6) {
      const centre = polar(theta0 + deltaInner, innerR + e);
      const onCircle = polar(theta0 + deltaInner, innerR);
      const onLine = polar(theta0, (innerR + e) * Math.cos(deltaInner));
      corners.push(filletCorner(centre, onCircle, onLine));
    }
  }

  if (e > 1e-6) {
    const centre = polar(theta0 + deltaOuter, outerR - e);
    const onLine = polar(theta0, (outerR - e) * Math.cos(deltaOuter));
    const onCircle = polar(theta0 + deltaOuter, outerR);
    corners.push(filletCorner(centre, onLine, onCircle));
  }

  const loop = loopFromCorners(corners);
  return [Math.abs(scaleZ - 1) <= 1e-9 ? loop : mapLoop(loop, 1, 0, scaleZ, 0)];
}

/** Rotate a closed profile loop 180° around the vertical axis (x and z negated), keeping winding and arc radii positive. */
function rotateLoop180(loop: CadModifierProfileLoop): CadModifierProfileLoop {
  const segments = loop.segments.map((segment): CadModifierProfileSegment => {
    if (segment.kind === "line") return { kind: "line", x: -segment.x, z: -segment.z };
    if (segment.kind === "bezier") {
      return { kind: "bezier", x: -segment.x, z: -segment.z, controls: segment.controls.map((c) => ({ x: -c.x, z: -c.z })) };
    }
    return arcSegment({
      cx: -segment.cx,
      cz: -segment.cz,
      rx: segment.rx,
      rz: segment.rz,
      start: segment.start + Math.PI,
      end: segment.end + Math.PI,
    });
  });
  return { x: -loop.x, z: -loop.z, segments };
}

/** createHeartGeometry / buildHeartContourPoints: two lobes as true arcs, the tip rounded after fitting. */
export function heartProfileLoops(width: number, depth: number, options: Pick<WorkplaneShape, "heartTipFillet" | "heartTipFront">) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const fillet = normalizeHeartTipFillet(options.heartTipFillet);
  const orient = (loop: CadModifierProfileLoop) => (options.heartTipFront ? rotateLoop180(loop) : loop);
  const R = 0.28;
  const xc = 0.22;
  const yc = 0.18;
  const yTip = 0.5;
  const phiBase = Math.atan2(-yc - yTip, -xc);
  const phiTangent = phiBase + Math.acos(Math.min(1, Math.max(-1, R / Math.hypot(xc, yc + yTip))));
  const yCleft = yc + Math.sqrt(Math.max(0, R * R - xc * xc));
  const phiCleft = Math.atan2(yCleft - yc, -xc);
  let sweep = phiCleft - phiTangent;
  while (sweep < 0) sweep += Math.PI * 2;
  const rightLobe: Arc = { cx: xc, cz: yc, rx: R, rz: R, start: phiTangent, end: phiTangent + sweep };
  const leftLobe: Arc = { cx: -xc, cz: yc, rx: R, rz: R, start: Math.PI - phiCleft, end: Math.PI - phiCleft + sweep };
  const tip = { x: 0, z: -yTip };
  const raw = loopFromCorners([
    { start: tip, end: tip },
    { start: profileArcPoint(rightLobe, rightLobe.start), end: profileArcPoint(rightLobe, rightLobe.end), arc: rightLobe },
    { start: profileArcPoint(leftLobe, leftLobe.start), end: profileArcPoint(leftLobe, leftLobe.end), arc: leftLobe },
  ]);
  const fitted = fitLoop(raw, safeWidth, safeDepth);
  if (fillet <= 0.01) return [orient(fitted)];

  // The tip lies between the two straight flanks: the loop starts at the tip,
  // its first segment is the right flank, its last one the left flank.
  const tipPoint = { x: fitted.x, z: fitted.z };
  const rightEnd = fitted.segments[0];
  const leftStart = fitted.segments[fitted.segments.length - 2];
  const edgeLength = Math.hypot(rightEnd.x - tipPoint.x, rightEnd.z - tipPoint.z);
  const { sinAlpha, tanAlpha } = cornerAngles(leftStart, tipPoint, rightEnd);
  const t = Math.min(edgeLength * 0.45, fillet / tanAlpha);
  const r = t * tanAlpha;
  if (t <= 0.01 || r <= 0.01) return [orient(fitted)];
  const rounded = roundedCorner(leftStart, tipPoint, rightEnd, t, r, sinAlpha);
  const arcs = fitted.segments.filter((segment): segment is Extract<CadModifierProfileSegment, { kind: "arc" }> => segment.kind === "arc");
  return [orient(loopFromCorners([
    rounded,
    ...arcs.map((arc) => ({ start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc })),
  ]))];
}

/**
 * How far the display mesh cuts a crescent horn back: crescentGeometry rounds
 * the horn between its two neighbouring chords (applyFilletAt), and the middle
 * of that rounding lies on the bisector, r / sin(alpha) - r from the horn.
 * 0 when the display leaves the horn sharp.
 */
function crescentHornCut(chords: Array<{ x: number; y: number }>, index: number, fillet: number) {
  const count = chords.length;
  const horn = { x: chords[index].x, z: chords[index].y };
  const previous = { x: chords[(index - 1 + count) % count].x, z: chords[(index - 1 + count) % count].y };
  const next = { x: chords[(index + 1) % count].x, z: chords[(index + 1) % count].y };
  const length1 = Math.hypot(previous.x - horn.x, previous.z - horn.z);
  const length2 = Math.hypot(next.x - horn.x, next.z - horn.z);
  const { sinAlpha, tanAlpha } = cornerAngles(previous, horn, next);
  const t = Math.min(Math.min(length1, length2) * 0.4, fillet / tanAlpha);
  const r = t * tanAlpha;
  if (t <= 0.01 || r <= 0.01) return 0;
  return r / sinAlpha - r;
}

/**
 * createCrescentGeometry: the outer and inner circle as true arcs. Where the
 * display rounds a horn, the outline gets a circle that touches both true
 * circles (tangent, so the kernel sees one smooth wall), sized so the horn is
 * cut back exactly as far as on screen - measured after the crescent is
 * stretched to its width and depth, like the display's own rounding.
 */
export function crescentProfile(
  width: number,
  depth: number,
  options: Pick<WorkplaneShape, "crescentThickness" | "crescentTipFillet" | "crescentQuality">,
) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const thickness = normalizeCrescentThickness(options.crescentThickness, safeWidth);
  const fillet = normalizeCrescentTipFillet(options.crescentTipFillet);
  const quality = normalizeCrescentQuality(options.crescentQuality);
  const halfW = safeWidth / 2;
  const halfD = safeDepth / 2;
  const xo = (safeDepth * safeDepth) / (8 * safeWidth);
  const Ro = halfW + xo;
  const xin = -halfW + thickness;
  const xi = (safeWidth * safeWidth / 4 + safeDepth * safeDepth / 4 - xin * xin) / (2 * (safeWidth - thickness));
  const Ri = xi - xin;
  const phiO1 = Math.atan2(-halfD, halfW - xo);
  const phiO2 = Math.atan2(halfD, halfW - xo);
  const phiI1 = Math.atan2(-halfD, halfW - xi);
  const phiI2 = Math.atan2(halfD, halfW - xi);
  let deltaOuter = phiO2 - phiO1;
  if (deltaOuter > 0) deltaOuter -= Math.PI * 2;
  let deltaInner = phiI1 - phiI2;
  if (deltaInner < 0) deltaInner += Math.PI * 2;
  const outer: Arc = { cx: xo, cz: 0, rx: Ro, rz: Ro, start: phiO1, end: phiO1 + deltaOuter };
  const inner: Arc = { cx: xi, cz: 0, rx: Ri, rz: Ri, start: phiI2, end: phiI2 + deltaInner };
  // The display fits the sharp crescent into width x depth first and rounds
  // the horns afterwards; the same stretch applies to the rounded outline.
  const sharp: CadModifierProfileLoop = { ...profileArcPoint(outer, outer.start), segments: [arcSegment(outer), arcSegment(inner)] };
  const fit = fitTransform(sharp, safeWidth, safeDepth);

  const chords = fillet > 0.01 ? buildCrescentContourPoints(safeWidth, safeDepth, thickness, 0, quality) : [];
  const outerSteps = Math.max(8, Math.round(quality / 2));
  const TWO_PI = Math.PI * 2;
  const distance = Math.abs(xi - xo);
  const direction = Math.sign(xi - xo) || 1;
  /** Centre of the circle of radius rho inside the crescent that touches both circles, on this horn's side. */
  const touchingCenter = (rho: number, side: number) => {
    const r1 = Ro - rho;
    const r2 = Ri + rho;
    const along = (r1 * r1 - r2 * r2 + distance * distance) / (2 * distance);
    const across = r1 * r1 - along * along;
    return across > 0 ? { x: xo + direction * along, z: side * Math.sqrt(across) } : null;
  };
  /** The horn, sharp or rounded: where the outer circle ends, where the inner one starts, and the rounding between. */
  const horn = (side: number, cut: number) => {
    const sharpOuter = side > 0 ? phiO2 : phiO1;
    const sharpInner = side > 0 ? phiI2 : phiI1;
    if (cut <= 0) return { outerAngle: sharpOuter, innerAngle: sharpInner, rounding: null };
    const point = { x: halfW, z: side * halfD };
    const stretchedCut = (rho: number) => {
      const center = touchingCenter(rho, side);
      if (!center) return Number.POSITIVE_INFINITY;
      const toHorn = Math.hypot(point.x - center.x, point.z - center.z) || 1;
      const nearest = { x: center.x + (rho * (point.x - center.x)) / toHorn, z: center.z + (rho * (point.z - center.z)) / toHorn };
      return Math.hypot((nearest.x - point.x) * fit.sx, (nearest.z - point.z) * fit.sz);
    };
    // The cut grows from 0 as the circle grows; find where it first reaches the display's.
    const largest = (Ro - Ri + distance) / 2;
    let low = 0;
    let high = 0;
    for (let step = 1; step <= 400; step += 1) {
      const rho = (largest * step) / 401;
      if (stretchedCut(rho) >= cut) {
        high = rho;
        break;
      }
      low = rho;
    }
    if (high <= 0) throw new Error("The crescent horn rounding does not fit this crescent");
    for (let iteration = 0; iteration < 80; iteration += 1) {
      const middle = (low + high) / 2;
      if (stretchedCut(middle) >= cut) high = middle;
      else low = middle;
    }
    const rho = high;
    const center = touchingCenter(rho, side) as Point;
    const outerAngle = Math.atan2(center.z, center.x - xo);
    const innerAngle = Math.atan2(center.z, center.x - xi);
    // Seen from the rounding's centre the outer circle lies straight away from
    // the outer centre, the inner circle straight towards the inner centre.
    const atOuter = outerAngle;
    const atInner = innerAngle + Math.PI;
    const rounding = side > 0
      ? { cx: center.x, cz: center.z, rx: rho, rz: rho, start: atOuter, end: atOuter + shortestAngleDelta(atOuter, atInner) }
      : { cx: center.x, cz: center.z, rx: rho, rz: rho, start: atInner, end: atInner + shortestAngleDelta(atInner, atOuter) };
    return { outerAngle, innerAngle, rounding };
  };
  const upper = horn(1, chords.length ? crescentHornCut(chords, outerSteps, fillet) : 0);
  const lower = horn(-1, chords.length ? crescentHornCut(chords, 0, fillet) : 0);
  const outerArc: Arc = {
    cx: xo, cz: 0, rx: Ro, rz: Ro,
    start: lower.outerAngle,
    end: lower.outerAngle - ((((lower.outerAngle - upper.outerAngle) % TWO_PI) + TWO_PI) % TWO_PI),
  };
  const innerArc: Arc = {
    cx: xi, cz: 0, rx: Ri, rz: Ri,
    start: upper.innerAngle,
    end: upper.innerAngle + ((((lower.innerAngle - upper.innerAngle) % TWO_PI) + TWO_PI) % TWO_PI),
  };
  const segments = [outerArc, upper.rounding, innerArc, lower.rounding]
    .filter((arc): arc is Arc => arc !== null)
    .map(arcSegment);
  const rounded: CadModifierProfileLoop = { ...profileArcPoint(outerArc, outerArc.start), segments };
  return { loops: [mapLoop(rounded, fit.sx, fit.ox, fit.sz, fit.oz)] };
}

/** createSlotGeometry: two straight sides and two half circles (or one circle when the slot is round). */
export function slotProfileLoops(width: number, depth: number, slotEndRatio?: number) {
  const safeW = Math.max(0.01, width);
  const safeD = Math.max(0.01, depth);
  const corners: Corner[] = [];
  const half = (arc: Arc): Corner => ({ start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc });
  // A smaller second end (#206): two arcs on their circles, the tangents between them added as lines.
  const tapered = taperedSlotOutline(safeW, safeD, slotEndRatio);
  if (tapered) {
    const { alongX, R, r, largeU, smallU, angle } = tapered;
    if (alongX) {
      corners.push(half({ cx: smallU, cz: 0, rx: r, rz: r, start: -angle, end: angle }));
      corners.push(half({ cx: largeU, cz: 0, rx: R, rz: R, start: angle, end: 2 * Math.PI - angle }));
    } else {
      // Along z the long axis turns a quarter: the same outline, its angles turned to run from +z.
      const turn = Math.PI / 2;
      corners.push(half({ cx: 0, cz: smallU, rx: r, rz: r, start: turn - angle, end: turn + angle }));
      corners.push(half({ cx: 0, cz: largeU, rx: R, rz: R, start: turn + angle, end: turn + 2 * Math.PI - angle }));
    }
    return [loopFromCorners(corners)];
  }
  if (safeW >= safeD) {
    const R = safeD / 2;
    const hx = (safeW - safeD) / 2 > 1e-4 ? (safeW - safeD) / 2 : 0;
    corners.push(half({ cx: hx, cz: 0, rx: R, rz: R, start: -Math.PI / 2, end: Math.PI / 2 }));
    corners.push(half({ cx: -hx, cz: 0, rx: R, rz: R, start: Math.PI / 2, end: (3 * Math.PI) / 2 }));
  } else {
    const R = safeW / 2;
    const hz = (safeD - safeW) / 2 > 1e-4 ? (safeD - safeW) / 2 : 0;
    corners.push(half({ cx: 0, cz: hz, rx: R, rz: R, start: 0, end: Math.PI }));
    corners.push(half({ cx: 0, cz: -hz, rx: R, rz: R, start: Math.PI, end: Math.PI * 2 }));
  }
  return [loopFromCorners(corners)];
}

/** createHoneycombGeometry: a rectangle with the same hexagon (and half-hexagon) holes. */
export function honeycombProfileLoops(
  width: number,
  depth: number,
  options: Pick<WorkplaneShape, "honeycombCellSize" | "honeycombWallThickness" | "honeycombFrameWidth">,
) {
  const safeWidth = Math.max(0.001, width);
  const safeDepth = Math.max(0.001, depth);
  const round = (value: number) => Math.round(value * 1e5) / 1e5;
  const holes = buildHoneycombHoles(
    safeWidth,
    safeDepth,
    normalizeHoneycombCellSize(options.honeycombCellSize),
    normalizeHoneycombWallThickness(options.honeycombWallThickness),
    normalizeHoneycombFrameWidth(options.honeycombFrameWidth),
  );
  const outer = polygonLoop([
    { x: round(-safeWidth / 2), z: round(-safeDepth / 2) },
    { x: round(safeWidth / 2), z: round(-safeDepth / 2) },
    { x: round(safeWidth / 2), z: round(safeDepth / 2) },
    { x: round(-safeWidth / 2), z: round(safeDepth / 2) },
  ]);
  return [outer, ...holes.map((hole) => polygonLoop(hole.map((point) => ({ x: point.x, z: point.y }))))];
}

/** Shortest distance from the origin to the segment a-b. */
function originDistanceToSegment(a: Point, b: Point) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared > 0 ? Math.max(0, Math.min(1, -(a.x * dx + a.z * dz) / lengthSquared)) : 0;
  return Math.hypot(a.x + t * dx, a.z + t * dz);
}

/**
 * createGearGeometry for the spur gear: four corners per tooth (root, tip,
 * tip, root) on the root and tip ellipses, the ring then stretched to exactly
 * width x depth - all straight lines, as on screen. The bore is a true circle
 * of the centre hole's diameter, where the display draws it as a polygon of
 * teeth x 4 sides (at 12 teeth the polygon lies 0.2 % inside the circle) - one
 * round face to fillet or chamfer instead of dozens of flat ones, like the
 * exact cylinder the edge tool already uses for a faceted cylinder.
 * A bevel gear lofts this outline (bevelGearProfile), a helical gear turns it
 * as it rises (cadModifierHelicalGearForShape).
 */
export function gearProfileLoops(
  width: number,
  depth: number,
  options: GearProfileOptions,
) {
  const { outline, loop, bore } = gearOutline(width, depth, options);
  const loops = [loop];
  if (bore) loops.push(boreLoop(outline, bore));
  return loops;
}

type GearProfileOptions = GearOutlineOptions & Pick<WorkplaneShape, "centerHoleSize" | "gearType" | "boreForm" | "boreFlat" | "boreTeeth" | "boreKeyWidth" | "boreClearance" | "boreRotation" | "ratchetToothDepth" | "ratchetDirection">;

/** Cubic pieces along each involute flank; two keep the curve within a thousandth of a module. */
const INVOLUTE_FLANK_PIECES = 2;
/** The shortest handle a flank piece gets, as a share of its chord. */
const INVOLUTE_BASE_HANDLE = 0.02;

/**
 * Involute teeth (#201) as the kernel builds them: each flank as cubic Bezier pieces that
 * match the involute's position and direction at both ends, the tip and the root on their
 * circles, and below the base circle a straight line down to the root. The display draws
 * the same curve through its corners (gearOutlineCorners).
 */
export function involuteGearLoop(measures: InvoluteGearMeasures): CadModifierProfileLoop {
  const { teeth, rootRadius, flankRadius, tipRadius, rollStart, rollEnd } = measures;
  const radial = rootRadius < flankRadius - 1e-9;
  const polar = (angle: number, radius: number) => ({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius });
  const flankAngle = (centre: number, side: -1 | 1, roll: number) => centre + side * (measures.flankTurn - (roll - Math.atan(roll)));
  const segments: CadModifierProfileSegment[] = [];
  // Hermite pieces by the roll angle, which follow the involute closely. At the base circle
  // its derivative is zero, and a curve that stands still there fails a fillet: that end
  // gets a short tangent straight outwards, the way the flank leaves the base circle.
  const flank = (centre: number, side: -1 | 1, from: number, to: number) => {
    const handle = (point: ReturnType<typeof involuteFlankPoint>, span: number, chord: number) => {
      const x = point.dx * span;
      const z = point.dz * span;
      const least = chord * INVOLUTE_BASE_HANDLE;
      if (Math.hypot(x, z) >= least) return { x, z };
      const radius = Math.hypot(point.x, point.z);
      return { x: (point.x / radius) * least * Math.sign(span), z: (point.z / radius) * least * Math.sign(span) };
    };
    for (let piece = 0; piece < INVOLUTE_FLANK_PIECES; piece += 1) {
      const a = from + ((to - from) * piece) / INVOLUTE_FLANK_PIECES;
      const b = from + ((to - from) * (piece + 1)) / INVOLUTE_FLANK_PIECES;
      const start = involuteFlankPoint(measures, centre, side, a);
      const end = involuteFlankPoint(measures, centre, side, b);
      const span = (b - a) / 3;
      const chord = Math.hypot(end.x - start.x, end.z - start.z);
      const out = handle(start, span, chord);
      const into = handle(end, span, chord);
      segments.push({
        kind: "bezier",
        x: end.x,
        z: end.z,
        controls: [
          { x: start.x + out.x, z: start.z + out.z },
          { x: end.x - into.x, z: end.z - into.z },
        ],
      });
    }
  };
  const firstCentre = involuteToothCentre(teeth, 0);
  const start = polar(flankAngle(firstCentre, -1, rollStart), rootRadius);
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const centre = involuteToothCentre(teeth, tooth);
    if (radial) segments.push({ kind: "line", ...polar(flankAngle(centre, -1, rollStart), flankRadius) });
    flank(centre, -1, rollStart, rollEnd);
    segments.push(arcSegment({ cx: 0, cz: 0, rx: tipRadius, rz: tipRadius, start: flankAngle(centre, -1, rollEnd), end: flankAngle(centre, 1, rollEnd) }));
    flank(centre, 1, rollEnd, rollStart);
    if (radial) segments.push({ kind: "line", ...polar(flankAngle(centre, 1, rollStart), rootRadius) });
    const nextCentre = centre + (Math.PI * 2) / teeth;
    segments.push(arcSegment({ cx: 0, cz: 0, rx: rootRadius, rz: rootRadius, start: flankAngle(centre, 1, rollStart), end: flankAngle(nextCentre, -1, rollStart) }));
  }
  return { ...start, segments };
}

/**
 * Round teeth and the round knurl (#201) as the kernel builds them: per tooth its convex arc over
 * the tip and the concave arc over the root of the gap after it, true circles touching smoothly.
 */
export function roundGearLoop(measures: RoundWave): CadModifierProfileLoop {
  const segments: CadModifierProfileSegment[] = [];
  for (let tooth = 0; tooth < measures.teeth; tooth += 1) {
    const { tooth: crest, gap } = roundToothArcs(measures, tooth);
    segments.push(arcSegment({ cx: crest.x, cz: crest.z, rx: crest.radius, rz: crest.radius, start: crest.start, end: crest.end }));
    segments.push(arcSegment({ cx: gap.x, cz: gap.z, rx: gap.radius, rz: gap.radius, start: gap.start, end: gap.end }));
  }
  const first = roundToothArcs(measures, 0).tooth;
  return { x: first.x + first.radius * Math.cos(first.start), z: first.z + first.radius * Math.sin(first.start), segments };
}

/** The gear's outline stretched to width x depth (createGearGeometry), its loop for the kernel and its bore radius. */
function gearOutline(width: number, depth: number, options: GearProfileOptions) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  // Round, or with the flats of a motor shaft (Discussion #2436), the clearance included.
  const bore = gearShaftBore(options, safeWidth, safeDepth, options);
  if (normalizeGearType(options.gearType) === "ratchet") {
    const outline: Point[] = ratchetOutlineCorners(safeWidth, safeDepth, options).map((corner) => ({
      x: Math.cos(corner.angle) * corner.radiusX,
      z: Math.sin(corner.angle) * corner.radiusZ,
    }));
    return { outline, loop: polygonLoop(outline), bore };
  }
  const raw: Point[] = gearOutlineCorners(safeWidth, safeDepth, options).map((corner) => ({ x: Math.cos(corner.angle) * corner.radiusX, z: Math.sin(corner.angle) * corner.radiusZ }));
  const involute = involuteOutlineStretch(safeWidth, safeDepth, options);
  if (involute) {
    const outline = raw.map((point) => ({ x: point.x * involute.x, z: point.z * involute.z }));
    const exact = normalizeGearProfile(options.gearProfile) === "round"
      ? roundGearLoop(roundGearMeasures(safeWidth, safeDepth, options))
      : involuteGearLoop(involuteGearMeasures(safeWidth, safeDepth, options));
    const loop = mapLoop(exact, involute.x, 0, involute.z, 0);
    return { outline, loop, bore };
  }
  // The display stretches the ring about the origin until it spans width x depth.
  const xs = raw.map((point) => point.x);
  const zs = raw.map((point) => point.z);
  const scaleX = safeWidth / Math.max(Number.EPSILON, Math.max(...xs) - Math.min(...xs));
  const scaleZ = safeDepth / Math.max(Number.EPSILON, Math.max(...zs) - Math.min(...zs));
  const outline = raw.map((point) => ({ x: point.x * scaleX, z: point.z * scaleZ }));
  return { outline, loop: polygonLoop(outline), bore };
}

/** How near the outline comes to the axis. */
function outlineClearance(outline: Point[]) {
  return Math.min(...outline.map((point, index) => originDistanceToSegment(point, outline[(index + 1) % outline.length])));
}

/** A circle (or an axis-aligned ellipse) about the origin as a loop, in two halves. */
function circleLoop(radiusX: number, radiusZ = radiusX) {
  const half = (start: number): Corner => {
    const arc: Arc = { cx: 0, cz: 0, rx: radiusX, rz: radiusZ, start, end: start + Math.PI };
    return { start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc };
  };
  return loopFromCorners([half(0), half(Math.PI)]);
}

/** The bore as a true circle in two halves, or with the flats of a motor shaft (Discussion #2436); it has to stay clear of the outline. */
function boreLoop(outline: Point[], bore: ShaftBore) {
  // A bore reaching the teeth cuts the outline; the display mesh then folds
  // over itself and the shape stays on its old path.
  if (!(shaftBoreReach(bore) < outlineClearance(outline) * 0.999)) throw new Error("The gear's centre hole reaches its teeth");
  return bore.flat ? shaftBoreLoop(bore) : circleLoop(bore.radius);
}

/**
 * A ring gear (#201) as the kernel builds it: the rim's circle round the teeth of a gear turned
 * inside out - the same involute curves or true arcs as the external gear's - both stretched to
 * width x depth as the display stretches them.
 */
export function internalGearLoops(width: number, depth: number, options: InternalGearOptions) {
  const safeWidth = Math.max(0.01, width);
  const safeDepth = Math.max(0.01, depth);
  const round = normalizeGearProfile(options.gearProfile) === "round";
  let teeth: CadModifierProfileLoop;
  let rimRadius: number;
  if (round) {
    const measures = roundInternalMeasures(safeWidth, safeDepth, options);
    teeth = roundGearLoop(measures);
    rimRadius = measures.rimRadius;
  } else {
    const measures = internalGearMeasures(safeWidth, safeDepth, options);
    teeth = involuteGearLoop(measures);
    rimRadius = measures.rimRadius;
  }
  const stretch = { x: safeWidth / (2 * rimRadius), z: safeDepth / (2 * rimRadius) };
  return [circleLoop(rimRadius * stretch.x, rimRadius * stretch.z), mapLoop(teeth, stretch.x, 0, stretch.z, 0)];
}

/**
 * A rack (#201) as the kernel builds it: straight flanks at the pressure angle, all lines as
 * drawn - or the round wave's true arcs on the bar.
 */
export function rackLoop(width: number, depth: number, options: RackOptions): CadModifierProfileLoop {
  const measures = rackMeasures(Math.max(0.01, width), Math.max(0.01, depth), options);
  if (measures.profile === "involute") return polygonLoop(rackOutlinePoints(measures));
  const { length, backZ, rootZ, gapRadius, touchAngle } = measures;
  const arcCorner = (arc: { x: number; z: number; radius: number; start: number; end: number }): Corner => {
    const shape: Arc = { cx: arc.x, cz: arc.z, rx: arc.radius, rz: arc.radius, start: arc.start, end: arc.end };
    return { start: profileArcPoint(shape, shape.start), end: profileArcPoint(shape, shape.end), arc: shape };
  };
  const corners: Corner[] = [
    { start: { x: -length / 2, z: backZ }, end: { x: -length / 2, z: backZ } },
    { start: { x: length / 2, z: backZ }, end: { x: length / 2, z: backZ } },
    arcCorner({ x: length / 2, z: rootZ + gapRadius, radius: gapRadius, start: -Math.PI / 2, end: -Math.PI + touchAngle }),
  ];
  for (let tooth = measures.teeth - 1; tooth >= 0; tooth -= 1) {
    const arcs = rackToothArcs(measures, tooth);
    corners.push(arcCorner(arcs.tooth), arcCorner(arcs.gap));
  }
  return loopFromCorners(corners);
}

/**
 * A bevel gear: the spur gear's outline at the foot and the same outline
 * shrunk to BEVEL_GEAR_TOP_SCALE at the top, every corner joined to its
 * partner by a straight line (createGearGeometry's two rings), round the
 * straight bore. Shrinking about the axis while rising is a scaling about
 * the apex where those lines meet, so every side is a flat face - the loft
 * builds them as planes.
 */
function bevelGearProfile(shape: WorkplaneShape, width: number, depth: number): CadModifierProfilePart {
  const { outline, loop, bore } = gearOutline(width, depth, shape);
  const top = outline.map((point) => ({ x: point.x * BEVEL_GEAR_TOP_SCALE, z: point.z * BEVEL_GEAR_TOP_SCALE }));
  const loops = [loop];
  const topLoops = [mapLoop(loop, BEVEL_GEAR_TOP_SCALE, 0, BEVEL_GEAR_TOP_SCALE, 0)];
  if (bore) {
    // The bore keeps its size up the gear, so it has to clear the smaller top.
    loops.push(boreLoop(top, bore));
    topLoops.push(boreLoop(top, bore));
  }
  const part: CadModifierProfilePart = { kind: "loft", loops, topLoops, height: shape.height, transform: profileTransformForShape(shape) };
  validateCadProfile(part);
  return part;
}

/**
 * A pyramid (createPyramidGeometry): its base, the regular polygon filling the footprint, lofted to its tip on the
 * axis (over the middle of the base once `pyramidCentred`), or to its top, the same polygon filling the top's measures. To the tip every side is a flat triangle; a top
 * that narrows by different factors across and along leaves some sides out of plane, and those are the ruled surface
 * between their edges, as on a tapered prism. The corners are rounded to the display mesh's 32-bit floats and run the
 * way round a box's outline does: the kernel's fillet on the base edges fails less often so.
 */
function pyramidProfile(shape: WorkplaneShape, width: number, depth: number): CadModifierProfilePart {
  const sides = shape.sides ?? 4;
  const baseWidth = Math.max(0.01, width);
  const baseDepth = Math.max(0.01, depth);
  const ring = (outline: ReturnType<typeof pyramidOutline>) => {
    const corners = outline.map(([x, z]) => ({ x: Math.fround(x), z: Math.fround(z) }));
    return polygonLoop(ringArea(corners) > 0 ? corners : corners.reverse());
  };
  const topWidth = normalizePyramidTop(shape.topWidth, width);
  const topDepth = normalizePyramidTop(shape.topDepth, depth);
  const part: CadModifierProfilePart = { kind: "loft", loops: [ring(pyramidOutline(sides, baseWidth, baseDepth))], height: shape.height, transform: profileTransformForShape(shape) };
  if (topWidth <= 0 || topDepth <= 0) part.apex = pyramidTopMiddle(sides, baseWidth, baseDepth, shape.pyramidCentred);
  else part.topLoops = [ring(pyramidTopOutline(sides, baseWidth, baseDepth, topWidth, topDepth, shape.pyramidCentred))];
  validateCadProfile(part);
  return part;
}

/**
 * A trapezohedron (trapezohedronShape.ts): planar kite, pentagon or triangle side faces plus optional
 * flat top/bottom caps sewn into an exact solid of plane faces.
 */
function trapezohedronProfile(shape: WorkplaneShape, width: number, depth: number): CadModifierProfilePart {
  const part: CadModifierProfilePart = {
    kind: "polyhedron",
    loops: [],
    faces: trapezohedronFaces(
      Math.max(0.01, width),
      Math.max(0.01, shape.height),
      Math.max(0.01, depth),
      shape.sides,
      shape.trapezohedronTopFlat,
      shape.trapezohedronBottomFlat,
    ),
    height: shape.height,
    transform: profileTransformForShape(shape),
  };
  validateCadProfile(part);
  return part;
}

/**
 * A faceted gemstone (gemstone.ts, Discussion #3161): exact planar facets sewn into one solid.
 * Cabochons are handled as revolution solids in cadProfileForShapeKind.
 */
function gemstoneProfile(shape: WorkplaneShape, width: number, depth: number): CadModifierProfilePart | null {
  const spec = { ...shape, width: Math.max(0.01, width), depth: Math.max(0.01, depth), height: Math.max(0.01, shape.height) };
  const layout = gemstoneLayout(spec);
  if (layout.cut === "cabochon") return null;
  const faces = gemstoneFaces(spec);
  if (!faces) return null;
  const part: CadModifierProfilePart = {
    kind: "polyhedron",
    loops: [],
    faces,
    height: layout.height,
    transform: profileTransformForShape(shape),
  };
  validateCadProfile(part);
  return part;
}

/**
 * A house roof (houseRoof.ts, Discussion #2924): its slopes, gables, edges and underside, each an exact plane face.
 */
function houseRoofProfile(shape: WorkplaneShape, width: number, depth: number): CadModifierProfilePart {
  const part: CadModifierProfilePart = {
    kind: "polyhedron",
    loops: [],
    faces: houseRoofFaces(shape, { width, depth, height: shape.height }),
    height: shape.height,
    transform: profileTransformForShape(shape),
  };
  validateCadProfile(part);
  return part;
}

/** Straight text is laid out at this size and then scaled into its frame (createTextGeometry). */
/**
 * The transition (#188): its bottom and top outline, cut into partner pieces, joined by a
 * ruled loft; with a wall the opening is a second pair of loops, lofted and taken away.
 */
function headLoftProfile(shape: WorkplaneShape, width: number, depth: number, turnWide = false): CadModifierProfilePart | null {
  if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, depth)), width, depth)) return null;
  const stretch = depth / width;
  // When wider than deep (rx > rz), OCCT's smooth loft through horizontal ellipses yields a defective B-spline side
  // face that fails fillet/chamfer and reads back invalid from STEP. Lofting with the major axis along Z and turning
  // 90 deg about Y keeps the exact body, seam position, and edge numbering while building a valid solid. Only for a head
  // by itself: cut or joined in a group, the turned one has its edges in another order, and saved fillets name them.
  const wide = turnWide && width > depth;
  const through = headLoftStations(width, shape.height, shape.headCrown, shape.headJaw, shape.headNeck, shape.headTop, shape.headNeckStraight)
    .map((station) => ({ y: station.y, loops: [wide ? ellipseLoop(station.r * stretch, station.r) : ellipseLoop(station.r, station.r * stretch)] }));
  const part: CadModifierProfilePart = {
    kind: "loft",
    loops: through[0].loops,
    topLoops: through[through.length - 1].loops,
    height: shape.height,
    through,
    transform: profileTransformForShape(shape, wide ? new THREE.Matrix4().makeRotationY(Math.PI / 2) : undefined),
  };
  validateCadProfile(part);
  return part;
}

function loftShapeProfile(shape: WorkplaneShape): CadModifierProfilePart {
  // A turned or tilted transition (#205) also brings its turn, its tilt and its top's middle height.
  const { loops, topLoops, height, ...turn } = loftProfileLoops(shape);
  const part: CadModifierProfilePart = { kind: "loft", loops, topLoops, height: height ?? shape.height, ...turn, transform: profileTransformForShape(shape) };
  validateCadProfile(part);
  return part;
}

type GlyphPath = { curves: Array<THREE.Curve<THREE.Vector2>> };

/**
 * One closed outline of a glyph with the font's own curves: straight lines and
 * quadratic or cubic Bezier curves, mapped by `map`. With `straight` (the
 * Stencil face, drawn with one segment per curve) every curve becomes the line
 * between its ends, as on screen. Null when the outline has nothing to build.
 */
function glyphLoop(path: GlyphPath, map: (point: THREE.Vector2) => Point, straight: boolean): CadModifierProfileLoop | null {
  const segments: CadModifierProfileSegment[] = [];
  let start: Point | null = null;
  let current: Point | null = null;
  const same = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z) <= 1e-9;
  const lineTo = (point: Point) => {
    if (current && same(current, point)) return;
    segments.push({ kind: "line", ...point });
    current = point;
  };
  for (const curve of path.curves) {
    let points: THREE.Vector2[];
    if (curve instanceof THREE.LineCurve) points = [curve.v1, curve.v2];
    else if (curve instanceof THREE.QuadraticBezierCurve) points = [curve.v0, curve.v1, curve.v2];
    else if (curve instanceof THREE.CubicBezierCurve) points = [curve.v0, curve.v1, curve.v2, curve.v3];
    else throw new Error("A glyph uses a curve the exact outline does not know");
    const mapped = points.map(map);
    if (!start || !current) {
      start = mapped[0];
      current = mapped[0];
    } else if (!same(current, mapped[0])) {
      lineTo(mapped[0]);
    }
    const end = mapped[mapped.length - 1];
    const controls = mapped.slice(1, -1);
    if (straight || controls.length === 0) {
      lineTo(end);
    } else if (!(same(current as Point, end) && controls.every((control) => same(current as Point, control)))) {
      segments.push({ kind: "bezier", ...end, controls });
      current = end;
    }
  }
  if (!start || !current) return null;
  if (!same(current, start)) lineTo(start);
  const last = segments[segments.length - 1];
  // Close exactly on the start point, whichever piece ends the outline.
  if (last) Object.assign(last, start);
  return segments.length >= 2 ? { ...(start as Point), segments } : null;
}

const ringArea = (ring: Point[]) => ring.reduce((sum, point, index) => {
  const next = ring[(index + 1) % ring.length];
  return sum + point.x * next.z - next.x * point.z;
}, 0) / 2;
const componentArea = ({ outer, holes }: { outer: Point[]; holes: Point[][] }) => Math.abs(ringArea(outer)) - holes.reduce((sum, hole) => sum + Math.abs(ringArea(hole)), 0);

/** Whether `point` is inside `ring` (a closed polygon), or on it. */
function pointInRing(ring: Point[], point: Point) {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const a = ring[index];
    const b = ring[previous];
    // On an edge counts as inside: a letter that is not widened starts on the outline of its piece.
    const cross = (b.x - a.x) * (point.z - a.z) - (b.z - a.z) * (point.x - a.x);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length > 1e-12 && Math.abs(cross) / length < 1e-5
      && point.x >= Math.min(a.x, b.x) - 1e-5 && point.x <= Math.max(a.x, b.x) + 1e-5
      && point.z >= Math.min(a.z, b.z) - 1e-5 && point.z <= Math.max(a.z, b.z) + 1e-5) return true;
    if ((a.z > point.z) !== (b.z > point.z) && point.x < ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * The letters behind each loose piece of a widened or silhouetted text (#215), as their own
 * outlines with the font's curves - what the kernel widens exactly, where the piece's own outline
 * is the display's many short straight lines. A piece takes the letters that start inside it; a
 * letter in a counter of another belongs to the piece it lies in. Null for a fill the kernel does
 * not do (a stroke along the outline, a bevelled or pointed corner, a key ring), for a piece that
 * finds no letter, or a letter that finds no piece.
 */
function widenedTextRegions(shape: WorkplaneShape, components: Array<{ outer: Point[]; holes: Point[][] }>) {
  const stroke = normalizeSketchStroke(shape.textStroke);
  const widened = stroke?.align === "grow" && stroke.join === "round";
  if (textKeyringsOf(shape).length > 0 || (stroke ? !widened : !shape.textSilhouette)) return null;
  const letters = textGlyphShapes(shape);
  if (!letters) return null;
  const pieces = components.map(() => [] as Array<{ outer: CadModifierProfileLoop; holes: CadModifierProfileLoop[] }>);
  for (const { glyph, map } of letters.glyphs) {
    const outer = glyphLoop(glyph, map, letters.curveSegments === 1);
    const holes = glyph.holes.map((hole) => glyphLoop(hole, map, letters.curveSegments === 1));
    if (!outer || holes.some((hole) => hole === null)) return null;
    const start = { x: outer.x, z: outer.z };
    // The smallest piece around the letter's start that does not have it in a counter.
    const home = components
      .map((component, index) => ({ component, index }))
      .filter(({ component }) => pointInRing(component.outer, start) && !component.holes.some((hole) => pointInRing(hole, start)))
      .sort((a, b) => Math.abs(ringArea(a.component.outer)) - Math.abs(ringArea(b.component.outer)))[0];
    if (!home) {
      // Left out by the silhouette (a letter in the counter of another).
      if (shape.textSilhouette) continue;
      return null;
    }
    pieces[home.index].push({ outer, holes: shape.textSilhouette ? [] : (holes as CadModifierProfileLoop[]) });
  }
  if (pieces.some((regions) => regions.length === 0)) return null;
  return pieces.map((regions) => ({ width: widened ? stroke!.width : 0, regions, silhouette: Boolean(shape.textSilhouette) }));
}

/**
 * The glyphs of a raised text as exact outlines, in the order createTextGeometry
 * extrudes them (font.generateShapes), each with the number of triangles its
 * display mesh gets - which is how the edge tool's glyph pieces are told
 * apart. Straight text takes its scale and centre from the same sampled
 * points the display measures; curved text puts each character through the
 * matrix its display glyph is placed with (curvedTextLayout) and the same fit
 * into the box. So every glyph lands exactly on its display mesh; only the
 * curves themselves are exact. Null for bevelled or deformed text (those stay on
 * the mesh path) or when the font cannot be read.
 */
export function textGlyphProfiles(shape: WorkplaneShape, options?: { /** The letters before a name tag's pocket, back text and cable channel, for a caller that cuts them itself (stepExport). */ uncut?: boolean }): ReturnType<typeof glyphProfilesOf> {
  if (options?.uncut && (shape.textFlush?.pocket || shape.textBack)) {
    // Where a pocket or back text is, the display leaves the letter edge off (textFill), so the letters are plain here too.
    const { textFlush: _flush, textBack: _back, textBackFill: _fill, textEdge: _edge, ...plain } = shape;
    return glyphProfilesOf(plain, options);
  }
  return glyphProfilesOf(shape, options);
}

function glyphProfilesOf(shape: WorkplaneShape, options?: { uncut?: boolean }) {
  // Taper, twist and lean reshape the display mesh the outlines are matched
  // to; such a text, like a baked or already treated one, keeps its mesh.
  if (shape.kind !== "text" || shape.importedMesh || shape.cadBrep || shapeHasShapeDeform(shape)) return null;
  const bevel = Math.min(8, Math.max(0, shape.bevel ?? 0));
  if (bevel > 0) return null;
  // The letters' rounded or chamfered top edge (#225) is part of the display mesh only.
  if (textHasEdge(shape)) return null;
  // A name tag layer laid in flush (#215) has a pocket in its top, which only its display mesh carries.
  if (shape.textFlush?.pocket) return null;
  // Text on a tag's back, sunk into its underside or filling it, is the display mesh's alone too.
  if (shape.textBack) return null;
  // A cable channel along a tag's underside (Discussion #2887) is cut into the display mesh only, too.
  if (shape.textCable && !shape.textCurved && !shape.textVertical && !options?.uncut) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  const transform = profileTransformForShape(shape);
  // A text with a fill mode (#215) is the loose pieces its stroke or widening left - letters
  // that run together are one piece - each with its outline as straight lines, as drawn.
  if (textHasFill(shape)) {
    const runtime = loadedManifoldRuntime();
    if (!runtime) return null;
    const components = textFillComponents(runtime, shape);
    if (!components) return null;
    const pointLoop = (points: Point[]): CadModifierProfileLoop => ({
      ...points[0],
      segments: [...points.slice(1), points[0]].map((point) => ({ kind: "line", x: point.x, z: point.z })),
    });
    const exact = widenedTextRegions(shape, components);
    return components.map((component, index) => {
      const geometry = textFillPieceGeometry(component, shape.height);
      const triangleCount = geometry.getAttribute("position").count / 3;
      geometry.dispose();
      let profile: CadModifierProfilePart | null = null;
      try {
        const candidate: CadModifierProfilePart = { kind: "extrusion", loops: [component.outer, ...component.holes].map(pointLoop), height: shape.height, transform };
        // The letters' own outlines, widened by the kernel, where the fill is one it can do (#215).
        if (exact?.[index]) candidate.grow = { ...exact[index]!, area: componentArea(component) };
        validateCadProfile(candidate);
        profile = candidate;
      } catch {
        profile = null;
      }
      return { profile, triangleCount };
    });
  }
  const shapes = textGlyphShapes(shape);
  if (!shapes) return null;
  const { glyphs, curveSegments } = shapes;
  return glyphs.map(({ glyph, map }) => {
    const extruded = new THREE.ExtrudeGeometry(glyph, { depth: shape.height, curveSegments, bevelEnabled: false });
    const triangleCount = extruded.getAttribute("position").count / 3;
    extruded.dispose();
    let profile: CadModifierProfilePart | null = null;
    try {
      const outer = glyphLoop(glyph, map, curveSegments === 1);
      const holes = glyph.holes.map((hole) => glyphLoop(hole, map, curveSegments === 1));
      if (outer && holes.every((hole) => hole !== null)) {
        const candidate: CadModifierProfilePart = { kind: "extrusion", loops: [outer, ...(holes as CadModifierProfileLoop[])], height: shape.height, transform };
        validateCadProfile(candidate);
        profile = candidate;
      }
    } catch {
      profile = null;
    }
    return { profile, triangleCount };
  });
}

/**
 * How a profile stands in the shape's own frame when it is not simply pushed
 * up from the bottom: a turned section, or an extrusion laid on its side.
 * `local` maps the solid the profile builds (extruded along +y from y = 0, or
 * turned around the Z axis) into the shape's local frame.
 */
type ProfileFrame = { kind: "extrusion" | "revolution" | "sweep"; height: number; local: THREE.Matrix4; path?: CadModifierSweepPiece[]; slot?: CadModifierProfilePart["slot"]; separateParts?: boolean };

/**
 * The bent tube: its cross-section swept along straight runs and true
 * circular bends (bentTubePathPieces), placed in the shape's frame the way
 * createBentTubeGeometry places the display mesh. A round profile drawn with
 * fewer corners than the tube's own default keeps the display mesh unless it
 * is still within EXACT_ROUND_TOLERANCE of the circle - the rule the round
 * catalog shapes follow (#57) - unless `designedRound` asks for the round
 * body anyway, as STEP export does.
 */
function bentTubeSweep(shape: WorkplaneShape, width: number, depth: number, designedRound = false): { loops: CadModifierProfileLoop[]; frame: ProfileFrame } | null {
  const settings = bentTubeSettings(shape);
  const hasRound = settings.profile === "round" || settings.innerProfile === "round";
  // Designed round (STEP): the circle through the drawn corners, placed where the drawn tube stands.
  if (hasRound && !designedRound && !drawnRound(shape.bentTubeQuality, ROUND_FROM_BENT_TUBE_QUALITY, settings.quality, settings.size, settings.size)) return null;
  // A tube that runs into itself overlaps its own pieces; fusing those can
  // take the kernel minutes (measured: a twelve-piece hexagon tube, still
  // running after six) - it keeps the display mesh, as before, and the
  // editor's warning.
  if (bentTubeSelfIntersects(shape)) return null;
  const radii = bentTubeProfileRadii(settings);
  // A profile point (a, b) in the tube's (u, v) section lies at x = b, z = a in the swept section.
  const section = (kind: typeof settings.profile, radius: number) => (kind === "round"
    ? ellipseLoop(radius, radius)
    : polygonLoop(bentTubeProfilePoints(kind, radius, settings.quality).map(([a, b]) => ({ x: b, z: a }))));
  // The rectangle is not regular: its corners as the display draws them.
  // The rectangle is not regular, and the U channel and its lid are outlines of their own: their corners as the display draws them.
  const loops = [settings.profile === "rectangle" || settings.profile === "uChannel"
    ? polygonLoop(bentTubeOuterProfilePoints(settings).map(([a, b]) => ({ x: b, z: a })))
    : section(settings.profile, radii.outer)];
  if (settings.innerProfile !== "none" && radii.inner !== null) loops.push(section(settings.innerProfile, radii.inner));
  const path: CadModifierSweepPiece[] = bentTubeCadSweepPieces(settings).map((piece) => (piece.kind === "straight"
    ? { kind: "straight", frame: piece.frame, length: piece.length }
    : piece.kind === "revolved"
      ? { kind: "revolved", frame: piece.frame, length: piece.length, outer: piece.outer, ...(piece.inner ? { inner: piece.inner } : {}) }
      : piece.kind === "faces"
        ? { kind: "faces", frame: piece.frame, length: piece.length, faces: piece.faces, ...(piece.arcs ? { arcs: piece.arcs } : {}), ...(piece.turned ? { turned: piece.turned } : {}) }
      : { kind: "bend", frame: piece.frame, center: [...piece.center], axis: [...piece.axis], angle: piece.angle }));
  if (!path.length) return null;
  const length = settings.segments.reduce((total, segment) => total + segment.length + (Math.abs(segment.bendAngle) * Math.PI / 180) * segment.bendRadius, 0);
  const { centre, factor } = bentTubeLocalPlacement({ ...shape, width, depth, height: shape.height });
  const local = new THREE.Matrix4().makeScale(factor[0], factor[1], factor[2])
    .multiply(new THREE.Matrix4().makeTranslation(-centre[0], -centre[1], -centre[2]));
  return { loops, frame: { kind: "sweep", height: length, local, path } };
}

/** Outline loops (and horn roundings) of a supported shape in its local frame, or null. */
/**
 * A full ellipse (or circle) around the origin, starting at (rx, 0): one arc
 * once round, which the kernel builds as one closed edge - one rim to pick,
 * as on the round cylinder, instead of two halves.
 */
export function ellipseLoop(rx: number, rz: number): CadModifierProfileLoop {
  return { x: rx, z: 0, segments: [arcSegment({ cx: 0, cz: 0, rx, rz, start: 0, end: Math.PI * 2 })] };
}

/**
 * Stands a turned section's axis up (section z -> local y), then stretches
 * local z by `stretch`: a body round in plan made as wide in depth as the
 * display draws it. The worker applies a stretched placement with a general
 * transform.
 */
function upright(stretch = 1) {
  return new THREE.Matrix4().makeScale(1, 1, stretch).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
}

/**
 * A box hole with corner relief (Discussion #2296): the rectangle with three quarters of a circle round each corner,
 * counter-clockwise like the rounded rectangle; exact lines and arcs, so the kernel builds it as a CAD body.
 */
export function cornerReliefLoop(width: number, depth: number, diameter: number): CadModifierProfileLoop {
  return loopFromCorners(cornerReliefArcs(width, depth, diameter).map(({ cx, cz, r, start, end }) => {
    const arc: Arc = { cx, cz, rx: r, rz: r, start, end };
    return { start: profileArcPoint(arc, start), end: profileArcPoint(arc, end), arc };
  }));
}

/** A rectangle with all four corners rounded by `radius`, counter-clockwise from the lower right. */
export function roundedRectLoop(width: number, depth: number, radius: number, own?: readonly number[]): CadModifierProfileLoop {
  const hw = width / 2;
  const hd = depth / 2;
  // Own radii come back left, back right, front right, front left; the loop runs back right, front right, front left, back left.
  const radii = own ? [own[1], own[2], own[3], own[0]] : [radius, radius, radius, radius];
  if (radii.every((value) => value <= 1e-4)) return polygonLoop([{ x: hw, z: -hd }, { x: hw, z: hd }, { x: -hw, z: hd }, { x: -hw, z: -hd }]);
  const corner = (sx: number, sz: number, start: number, value: number): Corner => {
    // A corner of no radius is a plain point.
    if (value <= 1e-4) return { start: { x: sx * hw, z: sz * hd }, end: { x: sx * hw, z: sz * hd } };
    const arc: Arc = { cx: sx * (hw - value), cz: sz * (hd - value), rx: value, rz: value, start, end: start + Math.PI / 2 };
    return { start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc };
  };
  return loopFromCorners([
    corner(1, -1, -Math.PI / 2, radii[0]),
    corner(1, 1, 0, radii[1]),
    corner(-1, 1, Math.PI / 2, radii[2]),
    corner(-1, -1, Math.PI, radii[3]),
  ]);
}

/**
 * A port opening drawn as a rounded polygon (XT60, XT30, MT60, D-Sub): each corner one arc of the
 * corner radius around its point, the sides straight between them (portContourPoints).
 */
function portPolygonLoop(profile: unknown, width: number, height: number, corner: number): CadModifierProfileLoop {
  return loopFromCorners(portPolygonCorners(profile, width, height, corner).map((point): Corner => {
    if (corner <= 1e-4) return { start: { x: point.x, z: point.y }, end: { x: point.x, z: point.y } };
    const arc: Arc = { cx: point.x, cz: point.y, rx: corner, rz: corner, start: point.start, end: point.end };
    return { start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc };
  }));
}

/**
 * The port opening's outline in its front view, standing on z = 0. Fully round
 * ends (a USB-C socket) are one half circle each, not two quarters, so each end
 * is one face; a round opening is one circle.
 */
function portProfileLoop(width: number, height: number, corner: number, chamfer: ReturnType<typeof portChamfer>): CadModifierProfileLoop {
  const half = height / 2;
  if (chamfer) {
    // HDMI and DisplayPort: the lower corners cut off straight, the others rounded by a quarter circle (portContourPoints).
    const hw = width / 2;
    const quarter = (x: number, z: number, cx: number, cz: number, start: number): Corner => {
      if (corner <= 1e-4) return { start: { x, z }, end: { x, z } };
      const arc: Arc = { cx, cz, rx: corner, rz: corner, start, end: start + Math.PI / 2 };
      return { start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc };
    };
    const point = (x: number, z: number): Corner => ({ start: { x, z }, end: { x, z } });
    return loopFromCorners([
      ...(chamfer.right ? [point(hw - chamfer.x, 0), point(hw, chamfer.y)] : [quarter(hw, 0, hw - corner, corner, -Math.PI / 2)]),
      quarter(hw, height, hw - corner, height - corner, 0),
      quarter(-hw, height, -(hw - corner), height - corner, Math.PI / 2),
      ...(chamfer.left ? [point(-hw, chamfer.y), point(-(hw - chamfer.x), 0)] : [quarter(-hw, 0, -(hw - corner), corner, Math.PI)]),
    ]);
  }
  const roundAcrossHeight = corner >= half - 1e-6;
  const roundAcrossWidth = corner >= width / 2 - 1e-6;
  if (roundAcrossHeight && roundAcrossWidth) return mapLoop(ellipseLoop(width / 2, half), 1, 0, 1, half);
  const end = (cx: number, cz: number, start: number): Corner => {
    const arc: Arc = { cx, cz, rx: corner, rz: corner, start, end: start + Math.PI };
    return { start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc };
  };
  if (roundAcrossHeight) {
    const hx = width / 2 - corner;
    return loopFromCorners([end(hx, half, -Math.PI / 2), end(-hx, half, Math.PI / 2)]);
  }
  if (roundAcrossWidth) {
    const hz = half - corner;
    return loopFromCorners([end(0, half + hz, 0), end(0, half - hz, Math.PI)]);
  }
  return mapLoop(roundedRectLoop(width, height, corner), 1, 0, 1, half);
}

/** Frame that lays an outline built in the profile's x/z plane along the shape's depth: solid (x, e, z) -> local (x, z, depth / 2 - e). */
function alongDepthFrame(depth: number): ProfileFrame {
  return { kind: "extrusion", height: depth, local: new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, depth / 2, 0, 0, 0, 1) };
}

/**
 * The outline a flared shape's walls stand on (shapeFlare.ts), one closed loop in the local X/Z plane, as the shape's
 * own exact body draws it: a rectangle for the box, a circle or ellipse for a round cylinder or ellipse (a polygon of
 * its corners when it is drawn with few sides), the polygon and rounded box with their rounded corners, the slot with
 * its round ends. The flare is this outline moved outward; null for a shape that takes none.
 */
export function flareOutlineLoop(shape: WorkplaneShape): CadModifierProfileLoop | null {
  if (!shapeFlare(shape)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth].every((value) => Number.isFinite(value) && value > 0)) return null;
  switch (shape.kind) {
    case "box":
      return roundedRectLoop(width, depth, 0);
    case "cylinder":
    case "ellipse": {
      const count = Math.max(3, Math.round(roundSideCount(shape.sides, width, depth)));
      if (!drawnRound(shape.sides, ROUND_FROM_SIDES, count, width, depth)) return polygonProfileLoops(width, depth, count)[0];
      return ellipseLoop(width / 2, depth / 2);
    }
    case "polygon":
      return polygonProfileLoops(width, depth, shape.sides ?? 6, shape.cornerFillet ?? 0, Boolean(shape.polygonFlat))[0];
    case "roundedBox": {
      const corner = normalizeCornerFillet(shape.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET, Math.min(width, depth) / 2);
      return roundedRectLoop(width, depth, corner, normalizeCornerFillets(shape.cornerFillets, Math.min(width, depth) / 2));
    }
    case "slot":
      return slotProfileLoops(width, depth, shape.slotEndRatio)[0];
    default:
      return null;
  }
}

export function cadProfileForShapeKind(shape: WorkplaneShape, designedRound = false): { loops: CadModifierProfileLoop[]; frame?: ProfileFrame; capFillet?: number; capFilletBottom?: number; capChamfer?: { radius: number; size: number }; grow?: CadModifierProfilePart["grow"] } | null {
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  switch (shape.kind) {
    case "bentTube":
      return bentTubeSweep(shape, width, depth, designedRound);
    case "polygon":
      return { loops: polygonProfileLoops(width, depth, shape.sides ?? 6, shape.cornerFillet ?? 0, Boolean(shape.polygonFlat)) };
    case "star":
      return { loops: starProfileLoops(width, depth, shape) };
    case "heart":
      return { loops: heartProfileLoops(width, depth, shape) };
    case "crescent":
      return crescentProfile(width, depth, shape);
    case "sector":
      return { loops: sectorProfileLoops(width, depth, shape) };
    case "arrow":
      // The same outline as the display mesh, straight lines and true arcs (lib/arrowShape.ts).
      return { loops: [loopFromCorners(arrowOutline({ ...shape, width, depth }).map((piece): Corner => (piece.kind === "point"
        ? { start: { x: piece.x, z: piece.z }, end: { x: piece.x, z: piece.z } }
        : { start: { x: 0, z: 0 }, end: { x: 0, z: 0 }, arc: { cx: piece.cx, cz: piece.cz, rx: piece.rx, rz: piece.rz, start: piece.start, end: piece.end } })))] };
    case "slot":
      return { loops: slotProfileLoops(width, depth, shape.slotEndRatio) };
    case "honeycomb":
      return { loops: honeycombProfileLoops(width, depth, shape) };
    case "profileBar": {
      // The section in the front view, the same straight lines and true arcs as the display mesh (lib/profileBar.ts), pushed along the depth.
      const { outline, bores, cavity } = profileBarOutline({ ...shape, width });
      return { loops: [loopFromPieces(outline), ...bores.map((bore) => mapLoop(ellipseLoop(bore.r, bore.r), 1, bore.x, 1, bore.z)), ...(cavity ? [loopFromPieces(cavity)] : [])], frame: alongDepthFrame(depth) };
    }
    case "corrugatedSheet":
      // The section in the front view, as the display mesh has it (lib/corrugatedSheet.ts), pushed along the depth.
      return { loops: [loopFromPieces(corrugatedOutline({ ...shape, width }))], frame: alongDepthFrame(depth) };
    case "vesaPlate": {
      // The plate as roundedRectLoop draws it and each hole a true circle at its place in the pattern (lib/vesaPlate); a plate too small for its holes is the closed plate, as the display builds it.
      const layout = vesaLayout(width, depth, shape);
      return { loops: [roundedRectLoop(layout.width, layout.depth, layout.corner), ...layout.holes.map((center) => mapLoop(ellipseLoop(layout.hole / 2, layout.hole / 2), 1, center.x, 1, center.z))] };
    }
    case "windowFrame": {
      // The outside and the openings, each a rectangle (windowFrameOutline); a frame without room for them is the plate.
      const outline = windowFrameOutline(width, depth, shape);
      return { loops: [polygonLoop(outline.outer), ...outline.holes.map((hole) => polygonLoop(hole))] };
    }
    case "spring":
      // The flat spring (#1076) is an outline pushed up; the coil is built by springSolid.ts.
      return shape.springForm === "flat" ? { loops: flatSpringProfileLoops({ ...shape, width, depth }) } : null;
    case "dovetail":
      return { loops: [polygonLoop(dovetailOutlineForShape(shape).map((point) => ({ x: point.x, z: point.y })))] };
    case "teardrop": {
      // The outline lives in the front view (x, y); pushed along z it needs the section in the profile's x/z plane, laid on its side.
      const section = teardropExactSection(width, shape.height);
      if (!section) return null;
      const corners: Corner[] = [
        { start: section.arc.start, end: section.arc.end, arc: section.arc.arc },
        { start: section.tip, end: section.tip },
      ];
      return {
        loops: [loopFromCorners(corners)],
        // solid (x, e, z) -> local (x, z, depth / 2 - e): the profile's z becomes the height, the extrusion runs along the depth
        frame: alongDepthFrame(depth),
      };
    }
    case "port": {
      // A rounded rectangle in the front view (createPortGeometry), lifted to stand on z = 0 and pushed along the depth like the teardrop.
      const corner = normalizePortCorner(shape.cornerFillet, width, shape.height, shape.portProfile);
      if (isPolygonPortProfile(shape.portProfile)) return { loops: [portPolygonLoop(shape.portProfile, width, shape.height, corner)], frame: alongDepthFrame(depth) };
      return { loops: [portProfileLoop(width, shape.height, corner, portChamfer(shape.portProfile, width, shape.height))], frame: alongDepthFrame(depth) };
    }
    case "wedge": {
      // A right triangle in the front view, its right angle at the bottom of +x (createBooleanWedgeGeometry), pushed along the depth.
      const half = width / 2;
      return { loops: [polygonLoop([{ x: -half, z: 0 }, { x: half, z: 0 }, { x: half, z: shape.height }])], frame: alongDepthFrame(depth) };
    }
    case "roof": {
      // A gable roof (createBooleanRoofGeometry): the triangle with its ridge over the middle, pushed along the depth like the
      // wedge, so a STEP export and the edge tool get it exact (Antigravity round 33).
      const half = width / 2;
      return { loops: [polygonLoop([{ x: -half, z: 0 }, { x: half, z: 0 }, { x: 0, z: shape.height }])], frame: alongDepthFrame(depth) };
    }
    case "cove": {
      // The wedge's triangle with its slope hollowed out by one arc (coveGeometry): the arc from the top of the upright side down to the end of the bottom side, then the corner.
      const half = width / 2;
      // With an edge thickness the arc ends short of both sides, and the two thin ends are cut square.
      const land = coveLand(width, shape.height, shape.coveLand);
      const arc = coveArc(width, shape.height, shape.coveRadius, land);
      const point = (x: number, z: number): Corner => ({ start: { x, z }, end: { x, z } });
      const corners: Corner[] = [
        { start: { x: half - land, z: shape.height }, end: { x: -half, z: land }, arc: { cx: arc.cx, cz: arc.cz, rx: arc.radius, rz: arc.radius, start: arc.start, end: arc.end } },
        ...(land > 0 ? [point(-half, 0)] : []),
        point(half, 0),
        ...(land > 0 ? [point(half, shape.height)] : []),
      ];
      return { loops: [loopFromCorners(corners)], frame: alongDepthFrame(depth) };
    }
    case "ellipse":
    case "cylinder": {
      // createPrismGeometry. Drawn with few sides (see drawnRound) it is the
      // display prism, corner for corner, like the polygon - a hexagon bar
      // stays one. Otherwise a round cylinder is an analytic primitive, and
      // only an oval one, or the ellipse, comes here.
      // A slice of a cylinder, from twelve o'clock clockwise seen from above: the arc of its round side and two
      // straight sides to the middle, like the sector it is drawn as. Twelve o'clock is -z, three o'clock +x.
      const slice = shape.kind === "cylinder" ? shapeCylinderSlice(shape) : undefined;
      if (slice !== undefined) {
        const sweep = (slice * Math.PI) / 180;
        const arc: Arc = { cx: 0, cz: 0, rx: width / 2, rz: depth / 2, start: -Math.PI / 2, end: -Math.PI / 2 + sweep };
        const middle = { x: 0, z: 0 };
        return { loops: [loopFromCorners([{ start: profileArcPoint(arc, arc.start), end: profileArcPoint(arc, arc.end), arc }, { start: middle, end: middle }])] };
      }
      const count = Math.max(3, Math.round(roundSideCount(shape.sides, width, depth)));
      // A drilled hole (Discussion #621): the wall and the cone of its drill point below it, turned around the axis
      // as the screw holes are. Drawn with few sides it is a prism on a pyramid and keeps its display mesh.
      const drillPoint = shape.kind === "cylinder" ? shapeDrillPointLength(shape) : 0;
      if (drillPoint > 0) {
        if (!drawnRound(shape.sides, ROUND_FROM_SIDES, count, width, depth) || Math.abs(width - depth) > 1e-4) return null;
        const radius = width / 2;
        const section = polygonLoop([{ x: 0, z: -drillPoint }, { x: radius, z: 0 }, { x: radius, z: shape.height }, { x: 0, z: shape.height }]);
        // solid (x, y, z) -> local (x, z, -y): the turned body stands along z, the shape's height runs along y
        return { loops: [section], frame: { kind: "revolution", height: shape.height, local: new THREE.Matrix4().makeRotationX(-Math.PI / 2) } };
      }
      if (!drawnRound(shape.sides, ROUND_FROM_SIDES, count, width, depth)) return { loops: polygonProfileLoops(width, depth, count) };
      if (shape.kind === "cylinder" && Math.abs(width - depth) <= 1e-4) return null;
      return { loops: [ellipseLoop(width / 2, depth / 2)] };
    }
    case "tube":
    case "ring": {
      // createBooleanHollowCylinderGeometry: never fewer than 12 corners.
      const count = Math.max(12, Math.round(roundSideCount(shape.sides, width, depth)));
      if (shape.bellCut) {
        if (!designedRound && !drawnRound(shape.sides, ROUND_FROM_SIDES, count, width, depth)) return null;
        const { outer } = tubeBellAxialProfiles(shape.height, { kind: "cut", cut: shape.bellCut });
        const section = [
          { x: 0, z: 0 },
          ...outer.map(({ s, r }) => ({ x: r, z: s })),
          { x: 0, z: shape.height },
        ];
        return { loops: [polygonLoop(section)], frame: { kind: "revolution", height: shape.height, local: upright() } };
      }
      const bellPlan = tubeBellPlan(shape);
      if (bellPlan.active) {
        if (!designedRound && !drawnRound(shape.sides, ROUND_FROM_SIDES, count, width, depth)) return null;
        const { outer, inner } = tubeBellAxialProfiles(shape.height, { kind: "bell", plan: bellPlan });
        const section = [
          ...outer.map(({ s, r }) => ({ x: r, z: s })),
          ...[...(inner ?? [])].reverse().map(({ s, r }) => ({ x: r, z: s })),
        ];
        return { loops: [polygonLoop(section)], frame: { kind: "revolution", height: shape.height, local: upright() } };
      }
      if (tubeUsesProfiledGeometry(shape)) {
        const { profile, innerProfile } = tubeProfilesOf(shape);
        const { size, scaleX, scaleZ } = tubeProfileScale(profile, width, depth);
        const radii = tubeProfileRadii(profile, innerProfile, size, shape.bevel ?? 4, count);
        // STEP (designedRound) writes the round outline round, but keeps the side count the walls were measured
        // on (asDesignedRound leaves it), so the opening is the one the display shows (report round 34, 2.3).
        const loopFor = (kind: typeof profile, radius: number) => (
          kind === "round" && (designedRound || drawnRound(shape.sides, ROUND_FROM_SIDES, count, width, depth))
            ? ellipseLoop(radius * scaleX, radius * scaleZ)
            : polygonLoop(bentTubeProfilePoints(kind, radius, count).map(([x, z]) => ({ x: x * scaleX, z: z * scaleZ })))
        );
        const outer = loopFor(profile, radii.outer);
        const inner = innerProfile !== "none" && radii.inner !== null ? loopFor(innerProfile, radii.inner) : null;
        return { loops: inner ? [outer, inner] : [outer] };
      }
      const outerX = Math.max(0.02, width / 2);
      const outerZ = Math.max(0.02, depth / 2);
      const minOuter = Math.min(outerX, outerZ);
      const minWall = Math.min(0.1, minOuter * 0.5);
      const minInner = Math.min(0.1, minOuter * 0.5);
      const wall = Math.min(Math.max(shape.bevel ?? 4, minWall), Math.max(minWall, minOuter - minInner));
      const innerX = Math.max(minInner, outerX - wall);
      const innerZ = Math.max(minInner, outerZ - wall);
      if (drawnRound(shape.sides, ROUND_FROM_SIDES, count, width, depth)) return { loops: [ellipseLoop(outerX, outerZ), ellipseLoop(innerX, innerZ)] };
      const ring = (rx: number, rz: number) => polygonLoop(Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2;
        return { x: Math.cos(angle) * rx, z: Math.sin(angle) * rz };
      }));
      return { loops: [ring(outerX, outerZ), ring(innerX, innerZ)] };
    }
    case "halfSphere": {
      // A dome: a quarter ellipse turned around the axis, stretched to the
      // depth when the footprint is oval (createBooleanHalfSphereGeometry).
      // Drawn with few steps (twice as many corners round) it is faceted and stays on its display mesh.
      const corners = Math.max(8, Math.round(shape.steps ?? ROUND_FROM_HALF_SPHERE_STEPS) * 2);
      if (!drawnRound(shape.steps, ROUND_FROM_HALF_SPHERE_STEPS, corners, Math.max(width, shape.height * 2), Math.max(depth, shape.height * 2))) return null;
      const rx = width / 2;
      const ry = shape.height;
      const loop: CadModifierProfileLoop = { x: 0, z: 0, segments: [{ kind: "line", x: rx, z: 0 }, arcSegment({ cx: 0, cz: 0, rx, rz: ry, start: 0, end: Math.PI / 2 }), { kind: "line", x: 0, z: 0 }] };
      return { loops: [loop], frame: { kind: "revolution", height: ry, local: upright(depth / width) } };
    }
    case "gemstone": {
      const layout = gemstoneLayout({ ...shape, width, depth, height: shape.height });
      if (layout.cut !== "cabochon") return null;
      const rx = layout.width / 2;
      const g = layout.girdle;
      const domeH = layout.crownHeight;
      const segments: CadModifierProfileSegment[] = [{ kind: "line", x: rx, z: 0 }];
      if (g > 1e-6) segments.push({ kind: "line", x: rx, z: g });
      segments.push(arcSegment({ cx: 0, cz: g, rx, rz: domeH, start: 0, end: Math.PI / 2 }));
      segments.push({ kind: "line", x: 0, z: 0 });
      return { loops: [{ x: 0, z: 0, segments }], frame: { kind: "revolution", height: layout.height, local: upright(layout.depth / layout.width) } };
    }
    case "paraboloid": {
      // A dome whose height falls with the square of the distance from the axis (createParaboloidGeometry),
      // stretched to the depth when the footprint is oval. Its section is exactly the quadratic Bezier curve
      // from the rim to the tip with its control point half way in at the full height. Drawn with few steps it
      // is faceted and stays on its display mesh, as the half sphere.
      const corners = Math.max(8, Math.round(shape.steps ?? ROUND_FROM_HALF_SPHERE_STEPS) * 2);
      if (!drawnRound(shape.steps, ROUND_FROM_HALF_SPHERE_STEPS, corners, Math.max(width, shape.height * 2), Math.max(depth, shape.height * 2))) return null;
      const radius = width / 2;
      const loop: CadModifierProfileLoop = { x: 0, z: 0, segments: [{ kind: "line", x: radius, z: 0 }, { kind: "bezier", x: 0, z: shape.height, controls: [{ x: radius / 2, z: shape.height }] }, { kind: "line", x: 0, z: 0 }] };
      return { loops: [loop], frame: { kind: "revolution", height: shape.height, local: upright(depth / width) } };
    }
    case "curvedCone": {
      // The side's section is the quadratic Bezier curve of createCurvedConeGeometry, turned around the axis and
      // stretched to the depth when the footprint is oval. Drawn with few sides it is faceted and stays on its display mesh.
      if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, depth)), width, depth)) return null;
      const section = curvedConeSection(width, shape.height, shape.curvedConeTop, shape.curvedConeBend);
      const dr = section.top - section.base;
      const chord = Math.hypot(dr, section.height);
      const cross = Math.abs((section.control.x - section.base) * section.height - section.control.z * dr);
      const side: CadModifierProfileSegment = chord > 1e-9 && (0.5 * cross) / chord > 1e-6
        ? { kind: "bezier", x: section.top, z: shape.height, controls: [section.control] }
        : { kind: "line", x: section.top, z: shape.height };
      const segments: CadModifierProfileSegment[] = [{ kind: "line", x: section.base, z: 0 }, side];
      if (section.top > 1e-9) segments.push({ kind: "line", x: 0, z: shape.height });
      segments.push({ kind: "line", x: 0, z: 0 });
      return { loops: [{ x: 0, z: 0, segments }], frame: { kind: "revolution", height: shape.height, local: upright(depth / width) } };
    }
    case "egg": {
      // The whole egg (eggPlan.ts): two quarter ellipses turned round the axis. Cracked or in halves it is a part of its own.
      if (!eggIsTurned(shape)) return null;
      const plan = eggPlan(shape);
      return { loops: [eggLoop(eggWholeOutline(plan))], frame: { kind: "revolution", height: plan.eggHeight, local: upright() } };
    }
    case "head": {
      // The blank head's half-section (headShape.ts): quadratic Bezier curves from the neck opening over the
      // cheeks and the brow to the crown, turned around the axis and stretched to the depth. Drawn with few sides it
      // is faceted and stays on its display mesh.
      if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, depth)), width, depth)) return null;
      const section = headSection(width, shape.height, shape.headCrown, shape.headJaw, shape.headNeck, shape.headTop, shape.headNeckStraight);
      const segments: CadModifierProfileSegment[] = [
        { kind: "line", x: section.neckRadius, z: 0 },
        ...section.curves.map((curve): CadModifierProfileSegment => ({ kind: "bezier", x: curve.to.x, z: curve.to.z, controls: [curve.control] })),
      ];
      if (section.topRadius > 1e-9) segments.push({ kind: "line", x: 0, z: shape.height });
      segments.push({ kind: "line", x: 0, z: 0 });
      return { loops: [{ x: 0, z: 0, segments }], frame: { kind: "revolution", height: shape.height, local: upright(depth / width) } };
    }
    case "vase": {
      // A plain round vase (Discussion #1007): its half-section turned around the axis, placed as the display mesh is
      // (vaseExact.ts). Anything that is not the same all round keeps the vase on its display mesh.
      const section = vaseExactSection({ width, depth, height: shape.height, vase: shape.vase });
      return section ? { loops: [section.loop], frame: { kind: "revolution", height: section.height, local: section.local } } : null;
    }
    case "sphere": {
      // SphereGeometry scaled to width, height and depth, standing on y = 0: a
      // half ellipse from the bottom pole over the equator to the top one,
      // turned around the axis and stretched to the depth. A round one goes to
      // the analytic primitive first. Drawn with few steps it is faceted and
      // stays on its display mesh.
      if (!drawnRound(shape.steps, ROUND_FROM_SPHERE_STEPS, sphereTessellation(shape.steps).widthSegments, Math.max(width, shape.height), Math.max(depth, shape.height))) return null;
      const rx = width / 2;
      const ry = shape.height / 2;
      const loop: CadModifierProfileLoop = { x: 0, z: 0, segments: [arcSegment({ cx: 0, cz: ry, rx, rz: ry, start: -Math.PI / 2, end: Math.PI / 2 }), { kind: "line", x: 0, z: 0 }] };
      return { loops: [loop], frame: { kind: "revolution", height: shape.height, local: upright(depth / width) } };
    }
    case "cone": {
      // THREE.CylinderGeometry(topRadius, baseRadius) stretched along Z by
      // depth / width: its section turned around the axis and stretched the
      // same way. A round one stays the analytic primitive.
      if (Math.abs(width - depth) <= 1e-4) return null;
      // Either end may be a point on the axis (a cone on its tip is drawn too).
      const base = Math.max(0, shape.baseRadius ?? width / 2);
      const top = Math.max(0, shape.topRadius ?? 0);
      if (!(base > 1e-9 || top > 1e-9)) return null;
      // Drawn with few sides it is a pyramid of flat faces, which its display mesh already has exactly.
      const widest = Math.max(base, top) * 2;
      if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, depth)), widest, widest * (depth / Math.max(0.001, width)))) return null;
      const segments: CadModifierProfileSegment[] = [];
      if (base > 1e-9) segments.push({ kind: "line", x: base, z: 0 });
      segments.push({ kind: "line", x: top, z: shape.height });
      if (top > 1e-9) segments.push({ kind: "line", x: 0, z: shape.height });
      segments.push({ kind: "line", x: 0, z: 0 });
      return { loops: [{ x: 0, z: 0, segments }], frame: { kind: "revolution", height: shape.height, local: upright(depth / Math.max(0.001, width)) } };
    }
    case "roundRoof": {
      // A half ellipse (radius = half the width, height = the shape's height) pushed along the depth.
      const radius = width / 2;
      // THREE draws the half arc with twice `sides` chords (CurvePath.getPoints
      // doubles an ellipse curve's resolution): four times `sides` corners round
      // the full circle. Drawn with few, it is that polygon.
      const chords = Math.max(4, Math.round(shape.sides ?? ROUND_FROM_ROOF_SIDES)) * 2;
      if (!drawnRound(shape.sides, ROUND_FROM_ROOF_SIDES, chords * 2, width, shape.height * 2)) {
        const points = Array.from({ length: chords + 1 }, (_, index) => {
          const angle = Math.PI - (index / chords) * Math.PI;
          return { x: Math.cos(angle) * radius, z: Math.sin(angle) * shape.height };
        });
        return { loops: [polygonLoop(points)], frame: alongDepthFrame(depth) };
      }
      const loop: CadModifierProfileLoop = { x: -radius, z: 0, segments: [arcSegment({ cx: 0, cz: 0, rx: radius, rz: shape.height, start: Math.PI, end: 0 }), { kind: "line", x: -radius, z: 0 }] };
      return { loops: [loop], frame: alongDepthFrame(depth) };
    }
    case "roundedBox": {
      // Made a frame, it is the kernel's box frame (cadBakeMetadata.ts), not its outline pushed up.
      if (shapeBoxFrame(shape)) return null;
      const corner = normalizeCornerFillet(shape.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET, Math.min(width, depth) / 2);
      const [top, bottom] = normalizeEndFillets(shape.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, shape.bottomFillet, shape.height);
      const anyEnd = top > 1e-4 || bottom > 1e-4;
      // Own radii for each corner count only with flat ends, as in the display.
      const own = anyEnd ? undefined : normalizeCornerFillets(shape.cornerFillets, Math.min(width, depth) / 2);
      // Quality 1 is drawn as a flat chamfer (#239); the exact round would contradict what the view shows.
      if (normalizeRoundedBoxQuality(shape.roundedBoxQuality) === 1 && (corner > 1e-4 || anyEnd || own?.some((value) => value > 1e-4))) return null;
      // An end rounded further than half the narrower side is drawn as part of an ellipse (createRoundedBoxGeometry
      // sets it in no further than that). The kernel's round is a circle: there it either fails or comes back valid
      // but turned inside out at the end (10 × 10 × 30 with 6 mm: the middle of the top lies outside the body), and
      // the volume check does not see it. Such a box stays the mesh the view shows.
      const maxCircularEnd = Math.min(width, depth) / 2;
      if (top > maxCircularEnd + 1e-6 || bottom > maxCircularEnd + 1e-6) return null;
      const loops = [roundedRectLoop(width, depth, corner, own)];
      // Top and bottom on their own: the top radius is `capFillet` (0 when flat) and the bottom one `capFilletBottom`.
      if (shape.bottomFillet !== undefined && shape.bottomFillet !== null) return { loops, ...(anyEnd ? { capFillet: top, capFilletBottom: bottom } : {}) };
      return { loops, capFillet: top > 1e-4 ? top : undefined };
    }
    case "counterbore":
    case "countersink":
    case "doubleCountersink": {
      // A slotted hole (Discussion #1531) is the round one as wide as its head, turned at both ends of the slot and
      // pushed along it in between (screwHoleSlotMeasures); it has no drill point.
      const slot = shape.screwHoleSlot ? screwHoleSlotMeasures(width, depth) : null;
      // Only a round hole is a body of revolution; stretched along z it stays a mesh.
      if (!slot && Math.abs(width - depth) > 1e-6) return null;
      // Drawn with few sides it is faceted and stays on its display mesh.
      const headDiameter = slot ? slot.head : width;
      if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, depth)), headDiameter, headDiameter)) return null;
      const outlines = screwHoleOutlines({ kind: shape.kind, width: headDiameter, height: shape.height, screwHoleShaft: shape.screwHoleShaft, screwHoleHeadDepth: shape.screwHoleHeadDepth, screwHoleAngle: shape.screwHoleAngle, screwHoleRecess: shape.screwHoleRecess, screwHoleChamfer: shape.screwHoleChamfer, screwHoleBridge: shape.screwHoleBridge, drillPointAngle: shapeDrillPointAngle(shape) })
        .map((outline) => outline.map(({ r, y }) => ({ x: r, z: y })));
      // A drill point's tip (Discussion #621) lies on the axis already; the loop leaves out the edge of no length to it.
      const loops = outlines.map((points) => polygonLoop([{ x: 0, z: points[0].z }, ...points, { x: 0, z: points[points.length - 1].z }]));
      // With a bridge layer (Discussion #3327) the shaft and the pocket are two solids.
      const apart = loops.length > 1 ? { separateParts: true } : {};
      // solid (x, y, z) -> local (x, z, -y): the turned body stands along z, the shape's height runs along y, and a
      // slot along the solid's y runs along the shape's depth, one along its x along the width.
      const along = slot && slot.length > 1e-6 ? { slot: { length: slot.length, alongX: slot.alongX } } : {};
      return { loops, frame: { kind: "revolution", height: shape.height, local: new THREE.Matrix4().makeRotationX(-Math.PI / 2), ...along, ...apart } };
    }
    case "finishingWasher": {
      // createFinishingWasherGeometry: the bottom, the rim, the dome as its true quarter ellipse, the seat and the
      // bore, turned around the axis. It is kept round; an oval or faceted one stays a mesh.
      if (Math.abs(width - depth) > 1e-6) return null;
      if (!drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, depth)), width, depth)) return null;
      const { outer, height, shaft, seatDepth, seat, rim } = finishingWasherMeasures({ width, height: shape.height, screwHoleShaft: shape.screwHoleShaft, screwHoleHeadDepth: shape.screwHoleHeadDepth, screwHoleAngle: shape.screwHoleAngle });
      const segments: CadModifierProfileSegment[] = [{ kind: "line", x: outer, z: 0 }];
      if (rim > 1e-6) segments.push({ kind: "line", x: outer, z: rim });
      segments.push(arcSegment({ cx: seat, cz: rim, rx: outer - seat, rz: height - rim, start: 0, end: Math.PI / 2 }));
      if (seatDepth > 1e-6) segments.push({ kind: "line", x: shaft, z: height - seatDepth });
      segments.push({ kind: "line", x: shaft, z: 0 });
      return { loops: [{ x: shaft, z: 0, segments }], frame: { kind: "revolution", height, local: upright() } };
    }
    case "gear": {
      const gearType = normalizeGearType(shape.gearType);
      // Slanted teeth (Discussion #1627) are no straight extrusion: cadModifierHelicalGearForShape builds them.
      if (ringRackIsHelical(shape)) return null;
      if (gearType === "internal") return { loops: internalGearLoops(width, depth, shape) };
      if (gearType === "rack") return { loops: [rackLoop(width, depth, shape)] };
      return gearType === "spur" || gearType === "ratchet" ? { loops: gearProfileLoops(width, depth, shape) } : null;
    }
    case "knurl": {
      // Crossed knurling stays a mesh: the kernel needs 40 s for what two
      // counter-turned rings of 30 grooves have in common, and fails at 60.
      const settings = knurlSettings({ ...shape, width });
      if (settings.pattern === "diamond") return null;
      return {
        // Round knurling (#201) as its true arcs.
        loops: [settings.pattern === "round"
          ? roundGearLoop(roundKnurlWave(settings.diameter, settings.count, settings.depth))
          : polygonLoop(knurlCorners(settings.diameter, settings.count, settings.depth).map(({ angle, radius }) => ({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius })))],
        // Only where the mesh is held taller than drawn: a frame keeps the knurl from tapering or twisting as a loft.
        frame: settings.height !== shape.height ? { kind: "extrusion", height: settings.height, local: new THREE.Matrix4() } : undefined,
        capChamfer: settings.chamfer > 0 ? { radius: settings.diameter / 2, size: settings.chamfer } : undefined,
      };
    }
    case "text": {
      // A text is one body only when it is one glyph; otherwise the edge tool
      // cuts it into glyph pieces and each piece brings its own outline.
      const glyphs = textGlyphProfiles(shape);
      return glyphs?.length === 1 && glyphs[0].profile ? { loops: glyphs[0].profile.loops, grow: glyphs[0].profile.grow } : null;
    }
    default:
      return null;
  }
}

/**
 * The same placement cadModifierPrimitiveForAnalyticShape gives a box, and the
 * same one transformMesh gives the display mesh: turned about the centre,
 * standing on the shape's elevation.
 */
export function profileTransformForShape(shape: WorkplaneShape, local?: THREE.Matrix4) {
  const centerY = shape.height / 2;
  const matrix = new THREE.Matrix4()
    .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(shape.rotationX ?? 0),
        THREE.MathUtils.degToRad(meshYawDegrees(shape)),
        THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
        "XYZ",
      ),
    ))
    .multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)))
    .multiply(new THREE.Matrix4().makeTranslation(0, -centerY, 0));
  if (local) matrix.multiply(local);
  const transform = cadTransformFromMatrix(matrix);
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  return transform.every((value, index) => Math.abs(value - identity[index]) < 1e-9) ? undefined : transform;
}

/**
 * The exact extrusion for a catalog shape, or null when the shape has to keep
 * going through its display mesh: another kind, a taper, twist or lean (step 3
 * of the exact-body plan), an imported or grouped body, or a body that already
 * carries its own BREP.
 */
const SIDED_ROUND_KINDS = new Set<WorkplaneShape["kind"]>(["cylinder", "ellipse", "cone", "tube", "ring", "roundRoof", "sphere", "halfSphere", "paraboloid", "curvedCone", "head", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "keyhole"]);

/**
 * The shape as designed round: a round kind's side or step count left unset,
 * so the exact part is the true curve whatever the display draws. STEP export
 * uses this - it has always written these shapes round, and whether a polygon
 * drawn there should stay one is a question of its own. The bent tube's
 * quality also places the body (its box is the drawn tube's), so it is not
 * reset here; STEP asks for it with `designedRound` instead.
 */
export function asDesignedRound(shape: WorkplaneShape): WorkplaneShape {
  if (!SIDED_ROUND_KINDS.has(shape.kind)) return shape;
  // A profiled straight tube measures its walls on its side count (a round outline's flats), so the count stays:
  // cadProfileForShapeKind draws its round loops round when asked for the designed shape.
  if ((shape.kind === "tube" || shape.kind === "ring") && tubeUsesProfiledGeometry(shape)) return { ...shape, steps: undefined };
  return { ...shape, sides: undefined, steps: undefined };
}

/**
 * Kinds whose body is their outline pushed straight up the whole height. A
 * taper scales that outline linearly from bottom to top and a lean shifts it
 * linearly (transformMesh), so every straight line from a bottom point to its
 * top point stays straight: the body is the ruled loft between the two ends,
 * exactly. Text is left out - it reaches the edge tool glyph by glyph.
 */
const LOFTABLE_KINDS = new Set<WorkplaneShape["kind"]>(["box", "cylinder", "ellipse", "polygon", "tube", "ring", "slot", "star", "heart", "crescent", "sector", "honeycomb", "windowFrame", "dovetail", "roundedBox", "knurl"]);

/**
 * The tapered, leaning or twisted shape as a loft between its bottom and top
 * section, or null. A twist turns the section as it rises, so the sides
 * become twisted surfaces that no straight line between the ends follows:
 * those are lofted smoothly through sections a few degrees apart
 * (profileExtrusionSolid).
 */
function deformedLoftProfile(shape: WorkplaneShape, width: number, depth: number, designedRound?: boolean): CadModifierProfilePart | null {
  if (!LOFTABLE_KINDS.has(shape.kind)) return null;
  let loops: CadModifierProfileLoop[];
  let capChamfer: { radius: number; size: number } | undefined;
  if (shape.kind === "box") {
    // A box with a rounded radius (only older files carry one) is drawn round; its loft would not be.
    if ((shape.radius ?? 0) > 0) return null;
    loops = [polygonLoop([{ x: -width / 2, z: -depth / 2 }, { x: width / 2, z: -depth / 2 }, { x: width / 2, z: depth / 2 }, { x: -width / 2, z: depth / 2 }])];
  } else {
    // A round cylinder has no outline of its own (it is an analytic
    // primitive); as an ellipse it gets the same circle, or its drawn polygon.
    const base = cadProfileForShapeKind(shape.kind === "cylinder" && shapeCylinderSlice(shape) === undefined ? { ...shape, kind: "ellipse" } : shape, designedRound);
    if (!base || base.frame || base.capFillet || base.capFilletBottom !== undefined) return null;
    loops = base.loops;
    capChamfer = base.capChamfer;
  }
  const taper = shapeTaperDimensions(shape);
  const offsetX = shape.extrudeTopOffsetX ?? 0;
  const offsetZ = shape.extrudeTopOffsetZ ?? 0;
  // The display mesh narrows towards the middle of its outline's extent, not
  // towards the origin; a star or a heart is not centred on it.
  const bounds = loops.map(profileLoopBounds);
  const aboutOrigin = deformsAboutOrigin(shape);
  const centerX = aboutOrigin ? 0 : (Math.min(...bounds.map((b) => b[0])) + Math.max(...bounds.map((b) => b[2]))) / 2;
  const centerZ = aboutOrigin ? 0 : (Math.min(...bounds.map((b) => b[1])) + Math.max(...bounds.map((b) => b[3]))) / 2;
  const section = (loop: CadModifierProfileLoop, sx: number, sz: number, shiftX: number, shiftZ: number) =>
    mapLoop(loop, sx, centerX * (1 - sx) + shiftX, sz, centerZ * (1 - sz) + shiftZ);
  const part: CadModifierProfilePart = {
    kind: "loft",
    loops: loops.map((loop) => section(loop, taper.bottomWidth / width, taper.bottomDepth / depth, 0, 0)),
    topLoops: loops.map((loop) => section(loop, taper.topWidth / width, taper.topDepth / depth, offsetX, offsetZ)),
    height: shape.height,
    transform: profileTransformForShape(shape),
  };
  if (capChamfer) {
    // The turned bound of the chamfer narrows evenly; one that narrows by
    // different factors across and along stays on the display mesh.
    const bottom = taper.bottomWidth / width;
    const top = taper.topWidth / width;
    if (Math.abs(bottom - taper.bottomDepth / depth) > 1e-6 || Math.abs(top - taper.topDepth / depth) > 1e-6) return null;
    part.capChamfer = { ...capChamfer, bottomScale: bottom, topScale: top, lean: { x: offsetX, z: offsetZ } };
  }
  // A twist turns each section around the middle of the outline as it rises, as the display does; a body with a
  // rotation pivot of its own turns about the vertical through that instead (extrudeTwistPivot).
  const twist = shape.extrudeTwist ?? 0;
  if (Math.abs(twist) > 1e-6) {
    part.twist = twist;
    const pivot = extrudeTwistPivot(shape, width, depth);
    // The chamfer's turned bound stays on the vertical through the origin (it only leans); a twist about a pivot
    // of its own swings the top sections off it, and the bound would cut a notch or the top away (report round 34,
    // 18). Such a body keeps its display mesh.
    if (part.capChamfer && pivot && Math.hypot(pivot.x, pivot.z) > 1e-6) return null;
    part.twistCenter = pivot ?? { x: centerX, z: centerZ };
    part.twistLean = { x: offsetX, z: offsetZ };
    // Fine grooves need sections closer than the standard step, or the smooth loft swings out between them.
    if (shape.kind === "knurl") part.twistStep = Math.min(TWIST_SECTION_STEP, 90 / Math.max(1, knurlSettings({ ...shape, width }).count));
  }
  validateCadProfile(part);
  return part;
}


/** Frame that lays an outline built in the profile's x/z plane along the shape's width: solid (x, e, z) -> local (e - width / 2, z, x). */
function alongWidthFrame(width: number): ProfileFrame {
  return { kind: "extrusion", height: width, local: new THREE.Matrix4().set(0, 1, 0, -width / 2, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1) };
}

/**
 * A box or round roof with a slope along (slopeAlong.ts). The box is its side
 * outline - the bottom, the two ends and the top line, straight or the Bezier the
 * display follows - pushed across: flat faces and one ruled or Bezier top, exact.
 * The round roof is a loft of its half-ellipse along its length, the height of
 * each section the top's height there: a straight slope is the ruled loft between
 * the two end sections, exactly; a curved one is lofted smoothly through sections
 * close enough that the top stays within a hundredth of a millimetre.
 */
function slopedProfile(shape: WorkplaneShape, width: number, depth: number, designedRound?: boolean): CadModifierProfilePart | null {
  const slope = shapeHasSlope(shape);
  const narrow = shapeHasNarrow(shape);
  if (shape.kind === "box") {
    // A box both sloping and narrowing stays on the display mesh for now.
    if (slope && narrow) return null;
    return slope ? slopedBoxProfile(shape, width, depth) : narrowedBoxProfile(shape, width, depth);
  }
  if (LYING_ALONG_KINDS.has(shape.kind)) return alongRoofProfile(shape, depth, designedRound);
  // An upright prism narrowing has no exact body yet; it keeps its display mesh.
  if (narrow) return null;
  return trimmedUprightProfile(shape, width, depth, designedRound);
}

/**
 * An upright prism (cylinder, ellipse, polygon, tube, ring, rounded box without rounded
 * ends) whose top slopes along its length: its plain extrusion, trimmed by its side
 * outline - the top line straight or the display's Bezier - pushed across. The display
 * scales every height by the top's height there, which keeps the sides upright and puts
 * the top exactly on that line: the same body.
 */
function trimmedUprightProfile(shape: WorkplaneShape, width: number, depth: number, designedRound?: boolean): CadModifierProfilePart | null {
  // The display slopes a cylinder slice across the slice's own extent, not the whole circle's: the display mesh stays (PR #2410 review).
  if (shape.kind === "cylinder" && shapeCylinderSlice(shape) !== undefined) return null;
  // A round cylinder is an analytic primitive without an outline of its own: as an ellipse it gets the circle.
  const base = cadProfileForShapeKind(shape.kind === "cylinder" && shapeCylinderSlice(shape) === undefined ? { ...shape, kind: "ellipse" } : shape, designedRound);
  if (!base || base.frame || base.capChamfer || base.grow) return null;
  const side = normalizeSlopeSide(shape.kind, shape.slopeSide);
  const curve = slopeCurveForShape(shape);
  // A rounded box keeps its rounded top and bottom edges (Discussion #1544): rounded after the top is cut, so the
  // round runs along the sloping top. Where the low end is too short for both rounds the display mesh stays.
  const topRound = base.capFillet ?? 0;
  const bottomRound = base.capFilletBottom ?? topRound;
  if (topRound + bottomRound > Math.min(curve.end, curve.control.y) - 1e-3) {
    if (topRound > 1e-4 || bottomRound > 1e-4) return null;
  }
  const alongWidth = slopeAlongWidth(side);
  // A tube's bore split off as a hole is trimmed by the tube's top line, which runs on past it at both ends (#1698).
  const own = alongWidth ? width : depth;
  const nominalHalf = Math.max(own, slopeLengths(shape, alongWidth).span) / 2;
  // The display spans the slope over the body's real extent along the axis (slopeMesh reads the mesh's bounds), which a
  // corner fillet or a turned polygon makes shorter than its width or depth: the trim is stretched onto that extent the
  // same way, or the exact body would stand millimetres off the display at the far end (round 35, 19).
  const reach = loopsExtentAlong(base.loops, alongWidth ? "x" : "z");
  const fits = !reach || (Math.abs(reach.low + own / 2) <= 1e-6 * Math.max(1, own) && Math.abs(reach.high - own / 2) <= 1e-6 * Math.max(1, own));
  const scale = fits || !reach ? 1 : (reach.high - reach.low) / Math.max(1e-9, own);
  const centre = fits || !reach ? 0 : (reach.low + reach.high) / 2;
  const half = nominalHalf * scale;
  const keepAt = centre + keptEndAt(side, half);
  const farAt = centre - keptEndAt(side, half);
  const outward = Math.sign(farAt - keepAt);
  // The outline reaches past both ends, level, so no face of it lies on one of the body's.
  const margin = Math.max(1, half);
  const at = alongAt(keepAt, curve.length, farAt);
  const straight = slopeSectionCount(curve) === 1;
  const start = { x: keepAt - outward * margin, z: -1 };
  const segments: CadModifierProfileSegment[] = [
    { kind: "line", x: farAt + outward * margin, z: -1 },
    { kind: "line", x: farAt + outward * margin, z: curve.end },
    { kind: "line", x: farAt, z: curve.end },
    straight
      ? { kind: "line", x: keepAt, z: curve.keep }
      : { kind: "bezier", x: keepAt, z: curve.keep, controls: [{ x: at(curve.control.s), z: curve.control.y }] },
    { kind: "line", x: start.x, z: curve.keep },
    { kind: "line", ...start },
  ];
  const across = (alongWidth ? depth : width) + 2 * margin;
  const frame = alongWidth ? alongDepthFrame(across) : alongWidthFrame(across);
  const part: CadModifierProfilePart = {
    kind: "extrusion",
    loops: base.loops,
    height: shape.height,
    transform: profileTransformForShape(shape),
    trim: { loops: [{ ...start, segments }], height: across, frame: cadTransformFromMatrix(frame.local) },
    ...(base.capFillet !== undefined ? { capFillet: base.capFillet } : {}),
    ...(base.capFilletBottom !== undefined ? { capFilletBottom: base.capFilletBottom } : {}),
  };
  validateCadProfile(part);
  return part;
}

/** Where along an axis a distance s (mm) from the kept end lies: the kept end at keepAt, the far end at farAt (-keepAt unless given). */
function alongAt(keepAt: number, length: number, farAt = -keepAt) {
  return (s: number) => keepAt + ((farAt - keepAt) * s) / Math.max(1e-9, length);
}

/**
 * How far the outlines reach along x or z, exactly: lines by their ends, arcs by their quarter points, Bezier curves
 * (quadratic, cubic) by where their derivative is zero. Null for a curve of higher degree or no loop.
 */
function loopsExtentAlong(loops: readonly CadModifierProfileLoop[], axis: "x" | "z"): { low: number; high: number } | null {
  let low = Infinity;
  let high = -Infinity;
  const add = (value: number) => {
    if (value < low) low = value;
    if (value > high) high = value;
  };
  for (const loop of loops) {
    let from = { x: loop.x, z: loop.z };
    add(from[axis]);
    for (const segment of loop.segments) {
      add(segment[axis]);
      if (segment.kind === "arc") {
        const [minX, minZ, maxX, maxZ] = profileLoopBounds({ x: segment.x, z: segment.z, segments: [segment] });
        add(axis === "x" ? minX : minZ);
        add(axis === "x" ? maxX : maxZ);
      } else if (segment.kind === "bezier") {
        const points = [from[axis], ...segment.controls.map((control) => control[axis]), segment[axis]];
        if (points.length > 4) return null;
        const valueAt = (t: number) => {
          let row = points;
          while (row.length > 1) row = row.slice(1).map((value, index) => row[index] + (value - row[index]) * t);
          return row[0];
        };
        const roots: number[] = [];
        if (points.length === 3) {
          const denominator = points[0] - 2 * points[1] + points[2];
          if (Math.abs(denominator) > 1e-15) roots.push((points[0] - points[1]) / denominator);
        } else if (points.length === 4) {
          const [p0, p1, p2, p3] = points;
          const a = -p0 + 3 * p1 - 3 * p2 + p3;
          const b = 2 * (p0 - 2 * p1 + p2);
          const c = p1 - p0;
          if (Math.abs(a) < 1e-15) {
            if (Math.abs(b) > 1e-15) roots.push(-c / b);
          } else {
            const discriminant = b * b - 4 * a * c;
            if (discriminant >= 0) {
              const root = Math.sqrt(discriminant);
              roots.push((-b + root) / (2 * a), (-b - root) / (2 * a));
            }
          }
        }
        roots.forEach((t) => {
          if (t > 0 && t < 1) add(valueAt(t));
        });
      }
      from = { x: segment.x, z: segment.z };
    }
  }
  return Number.isFinite(low) && Number.isFinite(high) && high > low ? { low, high } : null;
}

/** The kept end's coordinate along the outline's axis for a side (back is the small z, left the small x). */
function keptEndAt(side: ReturnType<typeof normalizeSlopeSide>, half: number) {
  return side === "back" || side === "right" ? (side === "back" ? half : -half) : (side === "front" ? -half : half);
}

function slopedBoxProfile(shape: WorkplaneShape, width: number, depth: number): CadModifierProfilePart {
  const side = normalizeSlopeSide(shape.kind, shape.slopeSide);
  const curve = slopeCurveForShape(shape);
  const alongWidth = slopeAlongWidth(side);
  const half = (alongWidth ? width : depth) / 2;
  // Along the width the outline's x is the shape's x; along the depth it is the shape's z (towards the viewer).
  const keepAt = keptEndAt(side, half);
  const farAt = -keepAt;
  const at = alongAt(keepAt, curve.length);
  const straight = slopeSectionCount(curve) === 1;
  const segments: CadModifierProfileSegment[] = [
    { kind: "line", x: farAt, z: 0 },
    { kind: "line", x: farAt, z: curve.end },
    straight
      ? { kind: "line", x: keepAt, z: curve.keep }
      : { kind: "bezier", x: keepAt, z: curve.keep, controls: [{ x: at(curve.control.s), z: curve.control.y }] },
    { kind: "line", x: keepAt, z: 0 },
  ];
  const frame = alongWidth ? alongDepthFrame(depth) : alongWidthFrame(width);
  const part: CadModifierProfilePart = {
    kind: "extrusion",
    loops: [{ x: keepAt, z: 0, segments }],
    height: frame.height,
    transform: profileTransformForShape(shape, frame.local),
  };
  validateCadProfile(part);
  return part;
}

/**
 * A box narrowing along its length: its outline seen from above - the wide part,
 * then both sides running in (straight or the display's Bezier) to the narrow end -
 * pushed straight up. Flat faces, two ruled or Bezier sides: exact.
 */
function narrowedBoxProfile(shape: WorkplaneShape, width: number, depth: number): CadModifierProfilePart {
  const side = normalizeSlopeSide(shape.kind, shape.narrowSide);
  const curve = narrowCurveForShape(shape);
  const alongWidth = slopeAlongWidth(side);
  const keepAt = keptEndAt(side, (alongWidth ? width : depth) / 2);
  if (curve.both) return narrowedBothBoxProfile(shape, curve, alongWidth, keepAt);
  const at = alongAt(keepAt, curve.total);
  // (along, across) -> the outline's (x, z): along the depth, across is x; along the width, across is z.
  const point = (along: number, across: number) => (alongWidth ? { x: along, z: across } : { x: across, z: along });
  const straight = Math.abs(curve.control.s - curve.length / 2) < 1e-9 && Math.abs(curve.control.y - (curve.keep + curve.end) / 2) < 1e-9;
  const side1: CadModifierProfileSegment[] = [];
  const side2: CadModifierProfileSegment[] = [];
  const startAt = at(curve.start);
  const farAt = at(curve.total);
  const control = at(curve.start + curve.control.s);
  // One side from the kept end to the far end, the other back; each a line to where the narrowing starts, then the curve.
  if (curve.start > 1e-9) side1.push({ kind: "line", ...point(startAt, curve.keep) });
  side1.push(straight ? { kind: "line", ...point(farAt, curve.end) } : { kind: "bezier", ...point(farAt, curve.end), controls: [point(control, curve.control.y)] });
  side1.push({ kind: "line", ...point(farAt, -curve.end) });
  side2.push(straight ? { kind: "line", ...point(startAt, -curve.keep) } : { kind: "bezier", ...point(startAt, -curve.keep), controls: [point(control, -curve.control.y)] });
  if (curve.start > 1e-9) side2.push({ kind: "line", ...point(keepAt, -curve.keep) });
  const start = point(keepAt, curve.keep);
  const segments = [...side1, ...side2, { kind: "line", ...start } as CadModifierProfileSegment];
  const part: CadModifierProfilePart = { kind: "extrusion", loops: [{ ...start, segments }], height: shape.height, transform: profileTransformForShape(shape) };
  validateCadProfile(part);
  return part;
}

/**
 * A box narrowing at both ends (Discussion #2764): the same outline mirrored about the middle,
 * which keeps the full width - from one narrow end in to where the narrowing starts on that
 * side, straight across the middle, out to the other end and back the same way on the other side.
 */
function narrowedBothBoxProfile(shape: WorkplaneShape, curve: NarrowCurve, alongWidth: boolean, keepAt: number): CadModifierProfilePart {
  // d runs from -total to total through the middle (0); the outline goes the same way round as the one-ended one, from the kept end's side.
  const sign = keepAt >= 0 ? 1 : -1;
  const at = (d: number) => -sign * d;
  const point = (d: number, across: number) => (alongWidth ? { x: at(d), z: across } : { x: across, z: at(d) });
  const straight = Math.abs(curve.control.s - curve.length / 2) < 1e-9 && Math.abs(curve.control.y - (curve.keep + curve.end) / 2) < 1e-9;
  const reach = curve.start + curve.control.s;
  // A narrowing run between (d, y) and (towards, toY), its control point at `controlD` across `controlY`.
  const run = (d: number, y: number, controlD: number, controlY: number): CadModifierProfileSegment =>
    (straight ? { kind: "line", ...point(d, y) } : { kind: "bezier", ...point(d, y), controls: [point(controlD, controlY)] });
  const segments: CadModifierProfileSegment[] = [];
  segments.push(run(-curve.start, curve.keep, -reach, curve.control.y));
  if (curve.start > 1e-9) segments.push({ kind: "line", ...point(curve.start, curve.keep) });
  segments.push(run(curve.total, curve.end, reach, curve.control.y));
  segments.push({ kind: "line", ...point(curve.total, -curve.end) });
  segments.push(run(curve.start, -curve.keep, reach, -curve.control.y));
  if (curve.start > 1e-9) segments.push({ kind: "line", ...point(-curve.start, -curve.keep) });
  segments.push(run(-curve.total, -curve.end, -reach, -curve.control.y));
  const start = point(-curve.total, curve.end);
  segments.push({ kind: "line", ...start });
  const part: CadModifierProfilePart = { kind: "extrusion", loops: [{ ...start, segments }], height: shape.height, transform: profileTransformForShape(shape) };
  validateCadProfile(part);
  return part;
}

/**
 * A round roof sloping, narrowing or both (front to back only): its half-ellipse
 * lofted along the length, each section as high as the top and as wide as the
 * narrowing there. Where both lines run straight the loft is ruled between two
 * sections - exact; where one curves it goes smoothly through sections close
 * enough to stay within a hundredth of a millimetre; where the narrowing starts
 * the loft breaks, so that corner stays sharp.
 */
function alongRoofProfile(shape: WorkplaneShape, depth: number, designedRound?: boolean): CadModifierProfilePart | null {
  const base = cadProfileForShapeKind(shape, designedRound);
  if (!base?.frame || base.frame.kind !== "extrusion") return null;
  const slope = shapeHasSlope(shape) ? { side: normalizeSlopeSide(shape.kind, shape.slopeSide), curve: slopeCurveForShape(shape) } : null;
  const narrow = shapeHasNarrow(shape) ? { side: normalizeSlopeSide(shape.kind, shape.narrowSide), curve: narrowCurveForShape(shape) } : null;
  // alongDepthFrame: the loft runs from the front (e = 0) to the back (e = depth); a back side keeps the front.
  const fromKept = (side: string, e: number) => (side === "back" ? e : depth - e);
  const toE = (side: string, s: number) => (side === "back" ? s : depth - s);
  const sz = (e: number) => (slope ? slopeScaleAt(slope.curve, fromKept(slope.side, e)) : 1);
  const sx = (e: number) => (narrow ? narrowHalfWidthAtDistance(narrow.curve, fromKept(narrow.side, e)) / Math.max(1e-9, narrow.curve.keep) : 1);
  const stops = new Set<number>([0, depth]);
  const corners = new Set<number>();
  if (slope) alongLevels(slope.curve.length, 0, slope.curve, false).forEach((s) => stops.add(toE(slope.side, s)));
  if (narrow) {
    narrowLevels(narrow.curve, false).forEach((s) => stops.add(toE(narrow.side, s)));
    // Where the narrowing starts the loft breaks; with both ends on each side of the middle, or at the middle itself when it starts there.
    const middle = narrow.curve.full / 2;
    if (!narrow.curve.both) {
      if (narrow.curve.start > 1e-9) corners.add(toE(narrow.side, narrow.curve.start));
    } else if (narrow.curve.start > 1e-9) [middle - narrow.curve.start, middle + narrow.curve.start].forEach((s) => corners.add(toE(narrow.side, s)));
    else corners.add(toE(narrow.side, middle));
  }
  const es = [...stops].sort((a, b) => a - b);
  const sections = es.map((e) => ({ t: e / depth, sx: sx(e), sz: sz(e), corner: [...corners].some((c) => Math.abs(c - e) < 1e-9) }));
  const scaled = (index: number) => base.loops.map((loop) => mapLoop(loop, sections[index].sx, 0, sections[index].sz, 0));
  const part: CadModifierProfilePart = {
    kind: "loft",
    loops: scaled(0),
    topLoops: scaled(sections.length - 1),
    height: depth,
    transform: profileTransformForShape(shape, base.frame.local),
  };
  if (sections.length > 2) part.sections = sections;
  validateCadProfile(part);
  return part;
}

/** `single`: the shape is the whole body, not a part of a group; `designedRound`: for a STEP file (see headLoftProfile for both). */
export function cadModifierProfileForShape(shape: WorkplaneShape, options: { designedRound?: boolean; single?: boolean } = {}): CadModifierProfilePart | null {
  // A flared shape (shapeFlare.ts) is its outline pushed up with the flare run out from its walls at the foot and top.
  const flare = shapeFlare(shape);
  if (flare) {
    try {
      const outline = flareOutlineLoop(shape);
      if (!outline || ![shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
      const part: CadModifierProfilePart = { kind: "extrusion", loops: [outline], height: shape.height, transform: profileTransformForShape(shape), flare };
      validateCadProfile(part);
      return part;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      return null;
    }
  }
  if (!CAD_PROFILE_SHAPE_KINDS.has(shape.kind) && !LOFTABLE_KINDS.has(shape.kind) && !shapeHasAlongDeform(shape)) return null;
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  if (shapeHasAlongDeform(shape)) {
    // A slope or a narrowing together with a taper, a twist or a lean stays on the display mesh.
    if (shapeHasTaper(shape) || shapeHasExtrudeDeform(shape)) return null;
    // A slope from the middle has no exact body yet: it stays its display mesh.
    if (shapeHasSymmetricDeform(shape)) return null;
    try {
      return slopedProfile(shape, width, depth, options.designedRound);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      return null;
    }
  }
  if (shapeHasShapeDeform(shape)) {
    try {
      return deformedLoftProfile(shape, width, depth, options.designedRound);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      return null;
    }
  }
  const relief = shapeCornerReliefDiameter(shape);
  if (relief > 0) {
    try {
      const part: CadModifierProfilePart = { kind: "extrusion", loops: [cornerReliefLoop(width, depth, relief)], height: shape.height, transform: profileTransformForShape(shape) };
      validateCadProfile(part);
      return part;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      return null;
    }
  }
  if (!CAD_PROFILE_SHAPE_KINDS.has(shape.kind)) return null;
  try {
    // An oval head is a loft through ellipses; a round one is turned (see headLoftStations).
    if (shape.kind === "head" && Math.abs(width - depth) > 1e-4) return headLoftProfile(shape, width, depth, options.single || options.designedRound);
    // A spiral bevel gear (Discussion #1299) has twisted flanks the loft cannot build: it stays its mesh.
    if (shape.kind === "gear" && normalizeGearType(shape.gearType) === "bevel") return bevelGearIsSpiral(shape.bevelHelixAngle) ? null : bevelGearProfile(shape, width, depth);
    if (shape.kind === "loft") return loftShapeProfile(shape);
    if (shape.kind === "pyramid") return pyramidProfile(shape, width, depth);
    if (shape.kind === "trapezohedron") return trapezohedronProfile(shape, width, depth);
    if (shape.kind === "gemstone") {
      const poly = gemstoneProfile(shape, width, depth);
      if (poly) return poly;
    }
    if (shape.kind === "houseRoof") return houseRoofProfile(shape, width, depth);
    if (shape.kind === "pulley") return pulleyProfile(shape);
    if (shape.kind === "bearing") return bearingProfile(shape);
    if (shape.kind === "keyhole") return keyholeProfile(shape, width, depth, options.designedRound);
    const profile = cadProfileForShapeKind(shape, options.designedRound);
    if (!profile) return null;
    const part: CadModifierProfilePart = {
      kind: profile.frame?.kind ?? "extrusion",
      loops: profile.loops,
      height: profile.frame?.height ?? shape.height,
      transform: profileTransformForShape(shape, profile.frame?.local),
    };
    if (profile.frame?.path) part.path = profile.frame.path;
    if (profile.frame?.slot) part.slot = profile.frame.slot;
    if (profile.frame?.separateParts) part.separateParts = true;
    if (profile.capFillet) part.capFillet = profile.capFillet;
    if (profile.capFilletBottom !== undefined) part.capFilletBottom = profile.capFilletBottom;
    if (profile.capChamfer) part.capChamfer = profile.capChamfer;
    if (profile.grow) part.grow = profile.grow;
    validateCadProfile(part);
    return part;
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    // Whatever goes wrong here, the shape still has its display mesh.
    return null;
  }
}

/**
 * A thread shape as the exact body its display mesh draws, or null: the
 * measures come from the same `threadBuildPlan` the mesh is built from, and
 * `threadSolid.ts` builds the body from them.
 */
export function cadModifierThreadForShape(shape: WorkplaneShape): CadModifierThreadPart | null {
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate || shapeHasShapeDeform(shape)) return null;
  if (shape.kind === "gear" && normalizeGearType(shape.gearType) === "worm") {
    const width = shapeWidth(shape);
    const depth = shapeDepth(shape);
    if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
    if (Math.abs(width - depth) > 1e-6) return null;
    const measures = wormMeasures(width, depth, shape.height, shape);
    if (!(measures.majorRadius > measures.minorRadius && measures.minorRadius > 0 && measures.pitch > 0)) return null;
    const bore = gearShaftBore(shape, width, depth, shape);
    const boreRadius = bore?.radius ?? 0;
    if (boreRadius > 0 && !(shaftBoreReach(bore) < measures.minorRadius * 0.999)) return null;
    return {
      role: "rod",
      profile: measures.profile,
      major: measures.majorRadius,
      minor: measures.minorRadius,
      pitch: measures.pitch,
      starts: measures.starts,
      hand: measures.hand === "left" ? 1 : -1,
      height: shape.height,
      shaftBottom: 0,
      chamfer: measures.chamfer,
      chamferLow: measures.chamfer,
      chamferBottom: true,
      ...(boreRadius > 0 ? { boreRadius } : {}),
      ...(bore?.flat ? { boreFlat: bore.flat } : {}),
      transform: profileTransformForShape(shape),
    };
  }
  if (shape.kind !== "thread") return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  const plan = threadBuildPlan({
    width,
    depth,
    height: shape.height,
    threadRole: shape.threadRole,
    threadHead: shape.threadHead,
    threadHand: shape.threadHand,
    threadProfile: shape.threadProfile,
    threadTaper: shape.threadTaper,
    threadDiameter: shape.threadDiameter,
    threadPitch: shape.threadPitch,
    threadClearance: shape.threadClearance,
    threadBoltClearance: shape.threadBoltClearance,
    threadAxialClearance: shape.threadAxialClearance,
    threadStarts: shape.threadStarts,
    threadStartAngle: shape.threadStartAngle,
    threadDepth: shape.threadDepth,
    threadFlankAngle: shape.threadFlankAngle,
    threadQuality: shape.threadQuality,
    threadQualityAuto: shape.threadQualityAuto,
    threadHeadHeight: shape.threadHeadHeight,
    threadChamfer: shape.threadChamfer,
    threadChamferBottom: shape.threadChamferBottom,
    threadHeadChamfer: shape.threadHeadChamfer,
    threadHeadDiameter: shape.threadHeadDiameter,
    threadNutSize: shape.threadNutSize,
    threadWingWidth: shape.threadWingWidth,
    threadKnobLobes: shape.threadKnobLobes,
    threadKnobNotch: shape.threadKnobNotch,
    threadDrive: shape.threadDrive,
    threadDriveSize: shape.threadDriveSize,
    threadDriveDepth: shape.threadDriveDepth,
    threadCollarHeight: shape.threadCollarHeight,
    threadCollarDiameter: shape.threadCollarDiameter,
  });
  const { settings, spec } = plan;
  const tapered = plan.taperSlope !== 0;
  const part: CadModifierThreadPart = {
    role: settings.role,
    profile: plan.profile.points.map((point) => ({ u: point.u, level: point.level })),
    major: plan.major,
    minor: plan.minor,
    pitch: settings.pitch,
    ...(settings.starts > 1 ? { starts: settings.starts } : {}),
    ...(settings.startAngle > 0 ? { startAngle: settings.startAngle } : {}),
    hand: plan.handSign === -1 ? -1 : 1,
    height: plan.height,
    shaftBottom: plan.shaftBottom,
    chamfer: plan.chamfer > 0 ? plan.chamfer : 0,
    chamferLow: plan.chamferLow > 0 ? plan.chamferLow : 0,
    chamferBottom: plan.chamferBottom,
    ...(tapered ? { taper: { slope: plan.taperSlope, at: plan.taperAt } } : {}),
    // The mesh is drawn at its natural footprint and stretched to the shape's
    // width and depth; the body takes the same stretch.
    transform: profileTransformForShape(shape, new THREE.Matrix4().makeScale(plan.scaleX, 1, plan.scaleZ)),
  };
  // The Whitworth points sample arcs; the body takes the arcs themselves, five
  // faces per turn instead of one per chord. They are circles only at the
  // profile's full depth, which a very coarse pitch on a thin rod can cut
  // short - then the points stay the profile. A tapered thread takes the
  // points too: its faces are ruled between the points' tapered helices.
  if (settings.profile === "whitworth" && !tapered && !plan.axialPlay && Math.abs(plan.major - plan.minor - settings.pitch * plan.profile.depthPerPitch) < 1e-9) {
    part.curve = { kind: "whitworth", radius: WHITWORTH_PROFILE_CONSTANTS.radiusPerPitch, halfAngle: (WHITWORTH_PROFILE_CONSTANTS.flankAngleDegrees / 2) * (Math.PI / 180) };
  }
  if (settings.role === "screw") {
    part.head = {
      kind: settings.head,
      height: plan.headHeight,
      radius: settings.head === "countersunk" ? plan.headCrown : settings.headDiameter / 2,
      acrossFlats: settings.headDiameter,
      neckRadius: settings.diameter / 2,
      chamferFaceRadius: plan.headBroken ? plan.headFaceRadius : 0,
      ...(plan.driveOutline ? { driveOutline: plan.driveOutline } : {}),
      socketDepth: plan.driveOutline ? plan.socketDepth : 0,
      ...(plan.collarHeight > 0 && !plan.tiers ? { collar: { radius: plan.collarRadius, height: plan.collarHeight } } : {}),
    };
  }
  if (settings.role === "nut") {
    part.nut = {
      acrossFlats: spec.acrossFlats,
      chamferFaceRadius: plan.rimBroken ? plan.rimFaceRadius : 0,
      ...(plan.collarHeight > 0 ? { collar: { radius: plan.collarRadius, height: plan.collarHeight } } : {}),
    };
  }
  if (plan.tiers) part.tiers = plan.tiers;
  return part;
}

/**
 * A spring shape as the exact body its display mesh draws, or null: the
 * measures come from the same `springBuildPlan` the mesh is built from, and
 * `springSolid.ts` builds the body from them.
 */
export function cadModifierSpringForShape(shape: WorkplaneShape): CadModifierSpringPart | null {
  if (shape.kind !== "spring" || shape.springForm === "flat") return null;
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate || shapeHasShapeDeform(shape)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  const plan = springBuildPlan({
    width,
    depth,
    height: shape.height,
    springTurns: shape.springTurns,
    springWire: shape.springWire,
    springQuality: shape.springQuality,
    springHand: shape.springHand,
  });
  return {
    coilRadius: plan.coilRadius,
    wireRadius: plan.wireRadius,
    turns: plan.settings.turns,
    bottom: plan.bottom,
    span: plan.span,
    hand: plan.settings.hand,
    meshSectionShare: springRingSectionShare(plan.settings.quality),
    // The mesh is drawn round at the larger of width and depth and stretched
    // to the shape's footprint; the body takes the same stretch.
    transform: profileTransformForShape(shape, new THREE.Matrix4().makeScale(plan.scaleX, 1, plan.scaleZ)),
  };
}

/**
 * A Gridfinity bin or baseplate as the exact body its display mesh draws, or
 * null: the size and settings go to `gridfinitySolid.ts`, which builds the
 * body from the same `gridfinityPlan` as the mesh.
 */
export function cadModifierGridfinityForShape(shape: WorkplaneShape): CadModifierGridfinityPart | null {
  if (shape.kind !== "gridfinity") return null;
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate || shapeHasShapeDeform(shape)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  const plan = gridfinityPlan({ width, depth, height: shape.height, gridfinityType: shape.gridfinityType, gridfinityLip: shape.gridfinityLip, gridfinityMagnets: shape.gridfinityMagnets, gridfinityMagnetDiameter: shape.gridfinityMagnetDiameter, gridfinityMagnetHeight: shape.gridfinityMagnetHeight, gridfinityMagnetGap: shape.gridfinityMagnetGap, gridfinityMagnetShape: shape.gridfinityMagnetShape, gridfinityHalfGrid: shape.gridfinityHalfGrid, gridfinityHalfAtEdge: shape.gridfinityHalfAtEdge, gridfinityHalfAtEdgeX: shape.gridfinityHalfAtEdgeX, gridfinityHalfAtEdgeZ: shape.gridfinityHalfAtEdgeZ, gridfinityLargePlate: shape.gridfinityLargePlate, gridfinitySwallowtail: shape.gridfinitySwallowtail, gridfinityClipNotches: shape.gridfinityClipNotches, gridfinityHalfCells: shape.gridfinityHalfCells, gridfinityPuzzle: shape.gridfinityPuzzle, gridfinityPuzzleSides: shape.gridfinityPuzzleSides, gridfinityPuzzleFit: shape.gridfinityPuzzleFit, gridfinityStrip: shape.gridfinityStrip, gridfinityPaddingBack: shape.gridfinityPaddingBack, gridfinityPaddingFront: shape.gridfinityPaddingFront, gridfinityPaddingLeft: shape.gridfinityPaddingLeft, gridfinityPaddingRight: shape.gridfinityPaddingRight, gridfinityOverhangBack: shape.gridfinityOverhangBack, gridfinityOverhangFront: shape.gridfinityOverhangFront, gridfinityOverhangLeft: shape.gridfinityOverhangLeft, gridfinityOverhangRight: shape.gridfinityOverhangRight, gridfinityOverhangChamfer: shape.gridfinityOverhangChamfer, gridfinityOverhangSolid: shape.gridfinityOverhangSolid, gridfinityOverhangLipOnGrid: shape.gridfinityOverhangLipOnGrid, gridfinityLabelOutsideBack: shape.gridfinityLabelOutsideBack, gridfinityLabelOutsideFront: shape.gridfinityLabelOutsideFront, gridfinityLabelOutsideLeft: shape.gridfinityLabelOutsideLeft, gridfinityLabelOutsideRight: shape.gridfinityLabelOutsideRight, gridfinityLabelOutsideWidthBack: shape.gridfinityLabelOutsideWidthBack, gridfinityLabelOutsideWidthFront: shape.gridfinityLabelOutsideWidthFront, gridfinityLabelOutsideWidthLeft: shape.gridfinityLabelOutsideWidthLeft, gridfinityLabelOutsideWidthRight: shape.gridfinityLabelOutsideWidthRight, gridfinityLabelWedgeAngle: shape.gridfinityLabelWedgeAngle, gridfinityOpenBack: shape.gridfinityOpenBack, gridfinityOpenFront: shape.gridfinityOpenFront, gridfinityOpenLeft: shape.gridfinityOpenLeft, gridfinityOpenRight: shape.gridfinityOpenRight, gridfinityOutline: shape.gridfinityOutline });
  // Label shelves, finger scoops and dividers, an outline plate's sockets, a Swallowtail plate's pockets and half cells in a plate's padding, are in the display mesh only once Manifold has loaded; until then the body would not match it (#455, #554, #1061, Discussion #2078).
  if (!loadedManifoldRuntime() && gridfinityHasPieces({ ...shape, width, depth })) return null;
  // The letters on the shelves (#1308) with the font's own curves, laid out where the display mesh has them.
  const letters = gridfinityLabelGlyphs({ ...shape, width, depth }).map(({ place, layout, map }) => ({
    top: place.top,
    glyphs: layout.glyphs.flatMap((glyph) => {
      const loop = (path: GlyphPath) => glyphLoop(path, (point) => map(point.x, point.y), layout.segments === 1);
      const outer = loop(glyph);
      const holes = glyph.holes.map(loop);
      // A text whose glyph cannot be read goes as its mesh; here the glyph is left out, and the missing-letters check in
      // gridfinitySolid.ts notices a real loss.
      return outer && holes.every((hole) => hole !== null) ? [[outer, ...(holes as CadModifierProfileLoop[])]] : [];
    }),
  }));
  // The part is the whole box: an overhang built as a ring (solid, or the lip kept on the grid) around the bin planned
  // without it, a plate with the GridFlock puzzle with its tabs, a bin with its wall labels' wedges.
  const { box } = plan;
  return {
    width: box.width,
    depth: box.depth,
    height: plan.size.height,
    gridfinityType: plan.type,
    gridfinityLip: plan.lip,
    gridfinityMagnets: plan.magnets,
    gridfinityMagnetDiameter: shape.gridfinityMagnetDiameter,
    gridfinityMagnetHeight: shape.gridfinityMagnetHeight,
    gridfinityMagnetGap: shape.gridfinityMagnetGap,
    gridfinityMagnetShape: shape.gridfinityMagnetShape,
    gridfinityHalfGrid: plan.halfGrid,
    gridfinityHalfAtEdge: shape.gridfinityHalfAtEdge,
    gridfinityHalfAtEdgeX: shape.gridfinityHalfAtEdgeX,
    gridfinityHalfAtEdgeZ: shape.gridfinityHalfAtEdgeZ,
    gridfinityLargePlate: plan.largePlate,
    gridfinitySwallowtail: plan.swallowtail,
    gridfinitySwallowtailCorners: shape.gridfinitySwallowtailCorners,
    gridfinityTrayRim: shape.gridfinityTrayRim,
    gridfinityClipNotches: plan.clipNotches,
    gridfinityHalfCells: plan.halfCells.length > 0,
    gridfinityPuzzle: shape.gridfinityPuzzle,
    gridfinityPuzzleSides: shape.gridfinityPuzzleSides,
    gridfinityPuzzleFit: shape.gridfinityPuzzleFit,
    gridfinityStrip: shape.gridfinityStrip,
    gridfinityLabelBack: shape.gridfinityLabelBack,
    gridfinityLabelFront: shape.gridfinityLabelFront,
    gridfinityLabelLeft: shape.gridfinityLabelLeft,
    gridfinityLabelRight: shape.gridfinityLabelRight,
    gridfinityLabelBackWidth: shape.gridfinityLabelBackWidth,
    gridfinityLabelBackLength: shape.gridfinityLabelBackLength,
    gridfinityLabelBackOffset: shape.gridfinityLabelBackOffset,
    gridfinityLabelFrontWidth: shape.gridfinityLabelFrontWidth,
    gridfinityLabelFrontLength: shape.gridfinityLabelFrontLength,
    gridfinityLabelFrontOffset: shape.gridfinityLabelFrontOffset,
    gridfinityLabelLeftWidth: shape.gridfinityLabelLeftWidth,
    gridfinityLabelLeftLength: shape.gridfinityLabelLeftLength,
    gridfinityLabelLeftOffset: shape.gridfinityLabelLeftOffset,
    gridfinityLabelRightWidth: shape.gridfinityLabelRightWidth,
    gridfinityLabelRightLength: shape.gridfinityLabelRightLength,
    gridfinityLabelRightOffset: shape.gridfinityLabelRightOffset,
    gridfinityLabelCorner: shape.gridfinityLabelCorner,
    gridfinityLabelCornerSize: shape.gridfinityLabelCornerSize,
    gridfinityLabelSwap: shape.gridfinityLabelSwap,
    gridfinityLabelCatch: shape.gridfinityLabelCatch,
    gridfinityLabelCatchShelf: shape.gridfinityLabelCatchShelf,
    gridfinityLabelCatchWall: shape.gridfinityLabelCatchWall,
    gridfinityLabelOutsideBack: shape.gridfinityLabelOutsideBack,
    gridfinityLabelOutsideFront: shape.gridfinityLabelOutsideFront,
    gridfinityLabelOutsideLeft: shape.gridfinityLabelOutsideLeft,
    gridfinityLabelOutsideRight: shape.gridfinityLabelOutsideRight,
    gridfinityLabelWedgeAngle: shape.gridfinityLabelWedgeAngle,
    gridfinityLabelWedgePullBack: shape.gridfinityLabelWedgePullBack,
    gridfinityLabelWedgePullFront: shape.gridfinityLabelWedgePullFront,
    gridfinityLabelWedgePullLeft: shape.gridfinityLabelWedgePullLeft,
    gridfinityLabelWedgePullRight: shape.gridfinityLabelWedgePullRight,
    gridfinityLabelOutsideLengthBack: shape.gridfinityLabelOutsideLengthBack,
    gridfinityLabelOutsideLengthFront: shape.gridfinityLabelOutsideLengthFront,
    gridfinityLabelOutsideLengthLeft: shape.gridfinityLabelOutsideLengthLeft,
    gridfinityLabelOutsideLengthRight: shape.gridfinityLabelOutsideLengthRight,
    gridfinityLabelOutsideWidthBack: shape.gridfinityLabelOutsideWidthBack,
    gridfinityLabelOutsideWidthFront: shape.gridfinityLabelOutsideWidthFront,
    gridfinityLabelOutsideWidthLeft: shape.gridfinityLabelOutsideWidthLeft,
    gridfinityLabelOutsideWidthRight: shape.gridfinityLabelOutsideWidthRight,
    // The texts lower a tray's shelves under them (#1501); normalised, so a blank one gives the same part as none. The letters come as outlines below.
    gridfinityLabelBackText: gridfinityLabelText(shape.gridfinityLabelBackText),
    gridfinityLabelFrontText: gridfinityLabelText(shape.gridfinityLabelFrontText),
    gridfinityLabelLeftText: gridfinityLabelText(shape.gridfinityLabelLeftText),
    gridfinityLabelRightText: gridfinityLabelText(shape.gridfinityLabelRightText),
    gridfinityScoopBack: shape.gridfinityScoopBack,
    gridfinityScoopFront: shape.gridfinityScoopFront,
    gridfinityScoopLeft: shape.gridfinityScoopLeft,
    gridfinityScoopRight: shape.gridfinityScoopRight,
    gridfinityScoopRadius: shape.gridfinityScoopRadius,
    gridfinityFloorHeight: shape.gridfinityFloorHeight,
    gridfinityOpenBack: shape.gridfinityOpenBack,
    gridfinityOpenFront: shape.gridfinityOpenFront,
    gridfinityOpenLeft: shape.gridfinityOpenLeft,
    gridfinityOpenRight: shape.gridfinityOpenRight,
    gridfinityLipChamfer: shape.gridfinityLipChamfer,
    gridfinityLipStoppers: shape.gridfinityLipStoppers,
    gridfinityWallThickness: shape.gridfinityWallThickness,
    gridfinityPaddingBack: shape.gridfinityPaddingBack,
    gridfinityPaddingFront: shape.gridfinityPaddingFront,
    gridfinityPaddingLeft: shape.gridfinityPaddingLeft,
    gridfinityPaddingRight: shape.gridfinityPaddingRight,
    gridfinityOverhangBack: shape.gridfinityOverhangBack,
    gridfinityOverhangFront: shape.gridfinityOverhangFront,
    gridfinityOverhangLeft: shape.gridfinityOverhangLeft,
    gridfinityOverhangRight: shape.gridfinityOverhangRight,
    gridfinityOverhangChamfer: shape.gridfinityOverhangChamfer,
    gridfinityOverhangSolid: shape.gridfinityOverhangSolid,
    gridfinityOverhangLipOnGrid: shape.gridfinityOverhangLipOnGrid,
    gridfinityCornerRadius: shape.gridfinityCornerRadius,
    gridfinityBinCornerRadius: shape.gridfinityBinCornerRadius,
    gridfinityCompartmentsX: shape.gridfinityCompartmentsX,
    gridfinityCompartmentsZ: shape.gridfinityCompartmentsZ,
    gridfinityDividerThickness: shape.gridfinityDividerThickness,
    gridfinityDividerHeight: shape.gridfinityDividerHeight,
    gridfinityDividerPositionsX: shape.gridfinityDividerPositionsX,
    gridfinityDividerPositionsZ: shape.gridfinityDividerPositionsZ,
    gridfinityCompartmentLabels: shape.gridfinityCompartmentLabels,
    gridfinityCompartmentSplits: shape.gridfinityCompartmentSplits,
    gridfinityOpenings: shape.gridfinityOpenings,
    gridfinityOpeningCorner: shape.gridfinityOpeningCorner,
    gridfinityOpeningCornerSize: shape.gridfinityOpeningCornerSize,
    gridfinityOutline: shape.gridfinityOutline,
    ...(letters.length > 0 ? { gridfinityLetters: letters } : {}),
    // Mesh and body are built at the size of the grid units, which canonicalizeShape
    // keeps the shape's box at; a box that differs anyway stretches the body to it. A
    // solid overhang's plan is the bin on the grid, and the box is its whole outline, as a
    // puzzle plate's box is with its tabs (Discussion #2232).
    transform: profileTransformForShape(shape, new THREE.Matrix4().makeScale(width / box.width, shape.height / plan.size.height, depth / box.depth)),
  };
}

/** The extremes of r cos(angle + t) for t from 0 to `twist`: a corner's reach along x as it turns (along z with angle - pi/2). */
function turningReach(radius: number, angle: number, twist: number) {
  const from = Math.min(angle, angle + twist);
  const to = Math.max(angle, angle + twist);
  const passes = (target: number) => Math.ceil((from - target) / (2 * Math.PI)) * 2 * Math.PI + target <= to;
  const ends = [Math.cos(from), Math.cos(to)];
  return {
    max: radius * (passes(0) ? 1 : Math.max(...ends)),
    min: radius * (passes(Math.PI) ? -1 : Math.min(...ends)),
  };
}

/**
 * A helical gear as the exact body its display mesh draws, or null. The mesh
 * turns the tooth ring by the helix angle from foot to top in `helixQuality`
 * steps and stretches all of it to width x depth; the body turns it evenly,
 * and stretches it by what the turning ring spans - the limit the steps
 * approach, so it is the same body at any quality. A herringbone gear turns
 * its ring half as far, up to the middle and back, and is stretched by what
 * that spans. On an oval footprint the mesh moves each corner along its own
 * ellipse, which is no turn of the ring: that gear stays a mesh.
 */
/**
 * Every corner of a helical ring becomes a twisted face of its own, so an involute ring -
 * about fifteen corners a tooth - is built exactly for the edge tool only up to this many,
 * so its preview stays inside the timeout; a bigger one stays the display mesh there.
 * The STEP export takes any size (`anySize`, #1321): it runs in the geometry worker, and
 * measured with the kernel in Node a herringbone gear of 96 involute teeth builds in 3.7 s
 * and writes in 0.9 s, one of 500 teeth (the most a gear can have) in 36 s and 11 s.
 */
const HELICAL_GEAR_CORNER_LIMIT = 480;

export function cadModifierHelicalGearForShape(shape: WorkplaneShape, options: { anySize?: boolean } = {}): CadModifierHelicalGearPart | null {
  if (shape.kind !== "gear") return null;
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate || shapeHasShapeDeform(shape)) return null;
  if (ringRackIsHelical(shape)) return slantedRingRackPart(shape, options);
  if (normalizeGearType(shape.gearType) === "wormWheel") {
    const width = shapeWidth(shape);
    const depth = shapeDepth(shape);
    if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
    if (Math.abs(width - depth) > 1e-6) return null;
    const measures = wormWheelMeasures(width, depth, shape);
    const corners = wormWheelOutlineCorners(measures).map((corner) => ({ angle: corner.angle, radius: corner.radiusX }));
    if (!options.anySize && corners.length > HELICAL_GEAR_CORNER_LIMIT) return null;
    const twist = wormWheelHelixTwist(measures.module, measures.teeth, shape.height, measures.starts, measures.diameterFactor, measures.hand);
    const stretch = { x: width / measures.nominalDiameter, z: depth / measures.nominalDiameter };
    const bore = gearShaftBore(shape, width, depth, shape);
    const boreRadius = bore?.radius ?? 0;
    if (boreRadius > 0) {
      const ring = corners.map(({ angle, radius }) => ({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }));
      if (!(shaftBoreReach(bore) < outlineClearance(ring) * Math.min(stretch.x, stretch.z) * 0.999)) return null;
    }
    return {
      corners,
      twist,
      height: shape.height,
      stretch,
      boreRadius,
      ...(bore?.flat ? { boreFlat: bore.flat } : {}),
      ...(measures.throat ? { throat: measures.throat } : {}),
      transform: profileTransformForShape(shape),
    };
  }
  if (!gearTypeHasHelix(shape.gearType)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  if (Math.abs(width - depth) > 1e-6) return null;
  const twist = gearHelixTwist(width, depth, shape.height, shape);
  const corners = gearOutlineCorners(width, depth, shape).map((corner) => ({ angle: corner.angle, radius: corner.radiusX }));
  // Involute teeth keep their tip circle on width x depth instead of what the turn spans (#201).
  const involute = involuteOutlineStretch(width, depth, shape);
  if (involute && !options.anySize && corners.length > HELICAL_GEAR_CORNER_LIMIT) return null;
  const herringbone = normalizeGearType(shape.gearType) === "herringbone";
  const turn = herringbone ? twist / 2 : twist;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const { angle, radius } of corners) {
    const x = turningReach(radius, angle, turn);
    const z = turningReach(radius, angle - Math.PI / 2, turn);
    minX = Math.min(minX, x.min);
    maxX = Math.max(maxX, x.max);
    minZ = Math.min(minZ, z.min);
    maxZ = Math.max(maxZ, z.max);
  }
  const stretch = involute ?? { x: width / (maxX - minX), z: depth / (maxZ - minZ) };
  const bore = gearShaftBore(shape, width, depth, shape);
  const boreRadius = bore?.radius ?? 0;
  if (boreRadius > 0) {
    // The bore has to clear the ring wherever it has turned to; stretched, the
    // ring comes no nearer than its narrower stretch allows.
    const ring = corners.map(({ angle, radius }) => ({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }));
    if (!(shaftBoreReach(bore) < outlineClearance(ring) * Math.min(stretch.x, stretch.z) * 0.999)) return null;
  }
  return { corners, twist, ...(herringbone ? { herringbone } : {}), height: shape.height, stretch, boreRadius, ...(bore?.flat ? { boreFlat: bore.flat } : {}), transform: profileTransformForShape(shape) };
}

/**
 * A ring gear or a rack with slanted teeth (Discussion #1627) as the exact body its display mesh draws. The ring
 * gear's teeth turn inside the round rim as the helical gear's ring does - on an oval footprint, or past the corner
 * limit outside the STEP export, it stays a mesh like the helical gear; the rack is the outline of a longer straight
 * rack drawn out at the slant and cut off square at its ends.
 */
function slantedRingRackPart(shape: WorkplaneShape, options: { anySize?: boolean }): CadModifierHelicalGearPart | null {
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  const herringbone = shape.ringRackHerringbone === true;
  const transform = profileTransformForShape(shape);
  if (normalizeGearType(shape.gearType) === "rack") {
    const measures = rackMeasures(width, depth, shape);
    const travel = rackHelixTravel(shape.height, shape.ringRackHelixAngle);
    const outline = rackOutlinePoints(extendedRackMeasures(measures, rackExtraTeeth(measures, travel)));
    return {
      corners: [], twist: 0, ...(herringbone ? { herringbone } : {}), height: shape.height, stretch: { x: 1, z: 1 }, boreRadius: 0,
      rack: { outline, length: measures.length, backZ: measures.backZ, tipZ: measures.tipZ, travel }, transform,
    };
  }
  if (Math.abs(width - depth) > 1e-6) return null;
  const outlineOfRing = internalGearOutline(width, depth, shape);
  const corners = outlineOfRing.corners.map((corner) => ({ angle: corner.angle, radius: corner.radiusX }));
  if (!options.anySize && corners.length > HELICAL_GEAR_CORNER_LIMIT) return null;
  return {
    corners, twist: ringGearHelixTwist(outlineOfRing.module, normalizeGearTeeth(shape.teeth), shape.height, shape.ringRackHelixAngle), ...(herringbone ? { herringbone } : {}),
    height: shape.height, stretch: outlineOfRing.stretch, boreRadius: 0, ringRadius: outlineOfRing.rimRadius, transform,
  };
}

/**
 * A print-in-place plain bearing (Discussion #2894): two concentric half-sections (inner ring and outer ring)
 * revolved separately around the axis and returned as a two-solid compound so both rings stay separate parts.
 */
function bearingProfile(shape: WorkplaneShape): CadModifierProfilePart {
  const measures = bearingMeasures(shape);
  const { inner, outer } = bearingRingProfiles(measures);
  const toLoop = (points: ReadonlyArray<readonly [number, number]>): CadModifierProfileLoop => {
    const [startR, startY] = points[0];
    const segments: CadModifierProfileSegment[] = [];
    for (let i = 1; i <= points.length; i += 1) {
      const [r, y] = points[i % points.length];
      segments.push({ kind: "line", x: r, z: y });
    }
    return { x: startR, z: startY, segments };
  };
  const uprightMatrix = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const part: CadModifierProfilePart = {
    kind: "revolution",
    loops: [toLoop(inner), toLoop(outer)],
    separateParts: true,
    height: measures.width,
    transform: profileTransformForShape(shape, uprightMatrix),
  };
  validateCadProfile(part);
  return part;
}

/**
 * A pulley (Discussions #1319 and #2603) as the kernel builds it:
 * - Timing belts: the toothed band's true arcs and straight flanks pushed up between the flanges, the thrust rings, flanges and
 *   hub as discs, the bore or bearing seat cut through all of it.
 * - V-groove and round rope groove: the exact half-section (lines and true semicircular arc) turned
 *   around the axis as a revolution; a flat-sided motor shaft bore is cut afterwards.
 */
function pulleyProfile(shape: WorkplaneShape): CadModifierProfilePart {
  const measures = pulleyMeasures(shape);
  const { groove, flange, beltWidth, hubHeight, flangeRadius, hubRadius, thrustRingHeight, thrustRingRadius, bearing, boreRadius, bore, height } = measures;
  if (!isToothedPulleyGroove(groove)) {
    const hasFlatBore = Boolean(bore?.flat);
    const section = pulleyRevolutionProfile(measures, !hasFlatBore);
    const segments: CadModifierProfileSegment[] = section.segments.map((seg) => (
      seg.kind === "line"
        ? { kind: "line", x: seg.r, z: seg.y }
        : arcSegment({ cx: seg.cr, cz: seg.cy, rx: seg.radius, rz: seg.radius, start: seg.start, end: seg.end })
    ));
    const loop: CadModifierProfileLoop = { x: section.startR, z: section.startY, segments };
    const uprightMatrix = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    const part: CadModifierProfilePart = {
      kind: "revolution",
      loops: [loop],
      height,
      transform: hasFlatBore ? profileTransformForShape(shape) : profileTransformForShape(shape, uprightMatrix),
      ...(hasFlatBore && bore?.flat ? { pulleyBore: { radius: bore.radius, flat: bore.flat } } : {}),
    };
    validateCadProfile(part);
    return part;
  }
  const outline = pulleyToothOutline(measures);
  const segments = outline.map((piece): CadModifierProfileSegment => (
    piece.kind === "line"
      ? { kind: "line", ...piece.to }
      : arcSegment({ cx: piece.cx, cz: piece.cz, rx: piece.radius, rz: piece.radius, start: piece.start, end: piece.end })
  ));
  const first = outline[0];
  const loop: CadModifierProfileLoop = { ...(first.kind === "line" ? first.from : pulleyArcPoint(first, first.start)), segments };
  const discs: Array<{ bottom: number; top: number; radius: number }> = [];
  const teethBottom = thrustRingHeight + flange;
  const teethTop = teethBottom + beltWidth;
  // Order discs outward from the toothed band so every fuse touches the solid built so far.
  if (flange > 0) {
    discs.push({ bottom: thrustRingHeight, top: teethBottom, radius: flangeRadius });
    discs.push({ bottom: teethTop, top: teethTop + flange, radius: flangeRadius });
  }
  if (hubHeight > 0) {
    discs.push({ bottom: teethTop + flange, top: teethTop + flange + hubHeight, radius: hubRadius });
  }
  if (thrustRingHeight > 0) {
    discs.push({ bottom: 0, top: thrustRingHeight, radius: thrustRingRadius });
    discs.push({ bottom: height - thrustRingHeight, top: height, radius: thrustRingRadius });
  }
  const part: CadModifierProfilePart = {
    kind: "extrusion",
    loops: [loop],
    height,
    transform: profileTransformForShape(shape),
    pulley: {
      teethBottom,
      teethTop,
      discs,
      boreRadius,
      ...(bore?.flat ? { boreFlat: bore.flat } : {}),
      ...(bearing ? { bearing: { seatRadius: bearing.seatRadius, throughRadius: bearing.throughRadius, depth: bearing.depth, bothEnds: bearing.bothEnds, hasShoulder: bearing.hasShoulder } } : {}),
    },
  };
  validateCadProfile(part);
  return part;
}

/** A Hirth joint (#1016) as the exact body its display mesh draws, or null for one that has to stay its mesh. */
export function cadModifierHirthForShape(shape: WorkplaneShape): CadModifierHirthPart | null {
  if (shape.kind !== "hirth") return null;
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate || shapeHasShapeDeform(shape)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height].every((value) => Number.isFinite(value) && value > 0)) return null;
  const { rx, rz, height, teeth, toothHeight, boreRadius, bore, split } = hirthMeasures(shape, width, depth);
  return { rx, rz, height, teeth, toothHeight, boreRadius, ...(bore?.flat ? { boreFlat: bore.flat } : {}), ...(split !== 0.5 ? { split } : {}), transform: profileTransformForShape(shape) };
}

/**
 * Shapes the edge tool once took as their mesh and now takes as their exact body (18–19.12.2026: grating platform,
 * entry stairs, caged ladder, picture frame, patties, SKÅDIS hook, model house part; then the slot back and the slot peg). An edge treatment stored before
 * numbered the mesh body's edges; the same numbers name other edges on the exact one, so such an entry is found again
 * by where its edges lie (`meshNumberedEdgeEntry`).
 */
export const EXACT_SINCE_MESH_NUMBERED: ReadonlySet<WorkplaneShape["kind"]> = new Set<WorkplaneShape["kind"]>([
  "gratingPlatform",
  "entryStairs",
  "cagedLadder",
  "pictureFrame",
  "patties",
  "skadis",
  "archPart",
]);

/**
 * Whether the body, or a part of its group, is one of `EXACT_SINCE_MESH_NUMBERED` that now goes as its exact body. One
 * that still goes as its mesh (a patterned frame edge, a SKÅDIS accessory other than the slot back and its peg, the Nordic Box and Cup among them, a pattern or building over the limits), and
 * a part inside a hull, intersection or loft (sent as that group's mesh), keeps the numbers it always had.
 */
export function hasExactSinceMeshNumberedPart(shape: WorkplaneShape): boolean {
  if (EXACT_SINCE_MESH_NUMBERED.has(shape.kind)) return cadModifierEnclosureForShape(shape) !== null;
  if (!shape.groupedShapes?.length) return false;
  if (shape.groupOperation === "hull" || shape.groupOperation === "blend" || shape.groupOperation === "intersection" || shape.groupOperation === "loft") return false;
  if ((shape.importedMesh && shape.edgeTreatments?.length) || shape.cadBrep || shapeHasShapeDeform(shape) || shape.surfaceTexture || shape.cylinderWrap || shape.vase) return false;
  return shape.groupedShapes.some((child) => !child.hidden && hasExactSinceMeshNumberedPart(child));
}

/** A stored edge treatment whose edge numbers belong to the mesh body these shapes had before. */
export function meshNumberedEdgeEntry(entry: { feature: { exactNumbered?: true }; before: WorkplaneShape }): boolean {
  return entry.feature.exactNumbered !== true && hasExactSinceMeshNumberedPart(entry.before);
}

/**
 * A link, end piece or door of an energy chain as the exact body its mesh draws (lib/energyChainGeometry.ts works out
 * both from the same outlines), or null for one that has to stay its mesh: an uneven stretch (non-uniform scale), or
 * a body cut, rounded or textured since (it carries its own BREP or edge treatment history).
 */
export function cadModifierEnergyChainForShape(shape: WorkplaneShape): CadModifierEnergyChainPart | null {
  const ref = shape.energyChainPart;
  if (!ref || shape.kind !== "mesh" || !shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length || shapeHasShapeDeform(shape)) return null;
  if (ref.piece !== "link" && ref.piece !== "start" && ref.piece !== "end" && ref.piece !== "door") return null;
  if (!ref.place || ![ref.place.x, ref.place.y, ref.place.angle].every((value) => typeof value === "number" && Number.isFinite(value))) return null;
  if (!Array.isArray(ref.origin) || ref.origin.length !== 3 || !ref.origin.every((value) => typeof value === "number" && Number.isFinite(value))) return null;
  const mesh = shape.importedMesh;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  if (![width, depth, shape.height, mesh.baseWidth, mesh.baseDepth, mesh.baseHeight].every((value) => typeof value === "number" && Number.isFinite(value) && value > 0)) return null;
  const same = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a));
  const unscaled = same(width, mesh.baseWidth) && same(depth, mesh.baseDepth) && same(shape.height, mesh.baseHeight);
  let uniformScale: number | null = null;
  if (!unscaled) {
    // A scaled piece with edge treatments got its edge ids from its mesh before scaled pieces had an exact body: keep it there.
    if (shape.edgeTreatments?.length || shape.edgeTreatmentHistory?.length) return null;
    const sx = width / mesh.baseWidth;
    const sy = shape.height / mesh.baseHeight;
    const sz = depth / mesh.baseDepth;
    if (![sx, sy, sz].every((value) => Number.isFinite(value) && value > 0)) return null;
    const even = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
    if (!even(sx, sy) || !even(sx, sz) || !even(sy, sz)) return null;
    uniformScale = (sx + sy + sz) / 3;
  }
  const settings = normalizeEnergyChain(ref.settings);
  if (!settings) return null;
  const spec = energyChainSpec(settings);
  const exact = energyChainExactPiece(spec, settings.windows, ref.piece);
  // The piece's own frame (y up) into the print frame, stood on its end for the door, laid as it was, into the mesh's
  // own frame (y up, its middle at the origin, the bottom at y = 0).
  const toPrint = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  const upright = ref.place.upright ? new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, spec.end.doorLength, 0, 0, 0, 1) : new THREE.Matrix4();
  const laid = new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(ref.place.angle)).setPosition(ref.place.x, ref.place.y, 0);
  const [ox, oy, oz] = ref.origin;
  const toMesh = new THREE.Matrix4().set(1, 0, 0, -ox, 0, 0, 1, -oy, 0, -1, 0, oz, 0, 0, 0, 1);
  const local = toMesh.multiply(laid).multiply(upright).multiply(toPrint);
  if (uniformScale !== null) local.premultiply(new THREE.Matrix4().makeScale(uniformScale, uniformScale, uniformScale));
  const transform = profileTransformForShape(shape, local);
  if (transform && !transform.every(Number.isFinite)) return null;
  const cacheKey = ref.piece === "door"
    ? JSON.stringify([spec.W, spec.end, "door"])
    : JSON.stringify([spec, ref.piece === "link" ? settings.windows : false, ref.piece]);
  return { key: cacheKey, ...exact, transform };
}

/**
 * A screw boss, snap-fit or rib (#1246) as the exact body its display mesh draws, or null for one that has to stay its
 * mesh. The shape's fields go to `enclosureSolid.ts`, which builds the body from the same plan as the mesh; a screw
 * boss set as a hole takes that along, so its body is its pocket alone (#1288). They take no taper or extrude deform.
 *
 * `forStep`: the Nordic Box and Cup have an exact body for STEP files only. The edge tools go on taking them as their
 * mesh: that is what saved edge treatments numbered, and a cup's rim is 176 edges there and 8 on the exact body, so
 * the saved ones could not be found again.
 */
export function cadModifierEnclosureForShape(shape: WorkplaneShape, { forStep = false }: { forStep?: boolean } = {}): CadModifierEnclosurePart | null {
  if (
    shape.kind !== "screwBoss" && shape.kind !== "snapFit" && shape.kind !== "latch" && shape.kind !== "rib" &&
    shape.kind !== "pipeClamp" && shape.kind !== "gratingPlatform" && shape.kind !== "entryStairs" && shape.kind !== "cagedLadder" &&
    shape.kind !== "pictureFrame" && shape.kind !== "lithophaneStand" && shape.kind !== "patties" && shape.kind !== "skadis" && shape.kind !== "archPart" && shape.kind !== "brick" && shape.kind !== "braille" && shape.kind !== "egg" && shape.kind !== "shapedCylinder" && shape.kind !== "turningKnob" && shape.kind !== "shelfConnector" && shape.kind !== "pipeFitting" && shape.kind !== "marbleTrack" && shape.kind !== "latticeTower" && shape.kind !== "panelScale" && shape.kind !== "tyre" && shape.kind !== "rim"
  ) return null;
  if (shape.importedMesh || shape.groupedShapes?.length || shape.cadBrep || shape.imagePlate || shapeHasShapeDeform(shape)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  if (![width, depth, height].every((value) => Number.isFinite(value) && value > 0)) return null;
  // The mesh is built at the shape's size in its own frame, unstretched; the body is placed the same way.
  const transform = profileTransformForShape(shape);
  if (shape.kind === "pictureFrame") {
    // A patterned edge changes the section along the rail. Never substitute a plain moulding.
    if (shape.pictureFrame?.edge && shape.pictureFrame.edge !== "plain") return null;
    return { kind: "pictureFrame", fields: { settings: shape.pictureFrame, width, depth, height }, transform };
  }
  // A lithophane's stand; the lithophane itself is a photo's relief and stays a mesh.
  if (shape.kind === "lithophaneStand") return { kind: "lithophaneStand", fields: { settings: shape.lithophaneStand, width, depth, height }, transform };
  if (shape.kind === "shapedCylinder") {
    const fields = Object.fromEntries(SHAPED_CYLINDER_KEYS.map((key) => [key, shape[key]])) as ShapedCylinderFields;
    return { kind: "shapedCylinder", fields: { ...fields, width: shape.width ?? shape.size, depth: shape.depth ?? shape.size, height: shape.height }, transform };
  }
  if (shape.kind === "turningKnob") {
    return { kind: "turningKnob", fields: turningKnobFieldsOf(shape), transform };
  }
  if (shape.kind === "shelfConnector") {
    return { kind: "shelfConnector", fields: shelfConnectorFieldsOf(shape), transform };
  }
  if (shape.kind === "pipeFitting") {
    return { kind: "pipeFitting", fields: pipeFittingFieldsOf(shape), transform };
  }
  if (shape.kind === "marbleTrack") {
    // Built at the size its settings give, as its mesh; a box drawn larger or smaller stretches it.
    const fields = marbleTrackSettings(shape);
    const natural = marbleTrackNaturalSize(fields);
    const [sx, sy, sz] = [width / natural.width, height / natural.height, depth / natural.depth];
    // Stretched on its own, before it is turned: the kernel makes no valid body of a curve stretched and turned in one step.
    const stretched = [sx, sy, sz].some((factor) => Math.abs(factor - 1) > 1e-6);
    return { kind: "marbleTrack", fields, ...(stretched ? { stretch: [sx, sy, sz] as [number, number, number] } : {}), transform };
  }
  if (shape.kind === "latticeTower") {
    // The same for a lattice tower part; one of very many rods keeps its mesh (LATTICE_TOWER_EXACT_MAX_RODS).
    const fields = latticeTowerSettings(shape);
    if (latticeTowerRodCount(fields) > LATTICE_TOWER_EXACT_MAX_RODS) return null;
    const natural = latticeTowerNaturalSize(fields);
    const stretch: [number, number, number] = [width / natural.width, height / natural.height, depth / natural.depth];
    return { kind: "latticeTower", fields, ...(stretch.some((factor) => Math.abs(factor - 1) > 1e-6) ? { stretch } : {}), transform };
  }
  if (shape.kind === "tyre" || shape.kind === "rim") {
    // A tyre and a rim (Discussion #2875), built from their plan at the size their settings give and stretched to the box.
    const fields = wheelSettingsOf(shape.kind, shape);
    const natural = wheelNaturalSize(shape.kind, fields);
    const stretch: [number, number, number] = [width / natural.width, height / natural.height, depth / natural.depth];
    const stretched = stretch.some((factor) => Math.abs(factor - 1) > 1e-6) ? { stretch } : {};
    if (shape.kind === "rim") return { kind: "rim", fields, ...stretched, transform };
    const plan = tyrePlan(fields);
    // A tread of very many blocks keeps its mesh (TYRE_EXACT_MAX_BLOCKS), and so does a long line of writing.
    if (tyreMeshOnly(plan)) return null;
    const glyphs = tyreTextGlyphs(plan.text);
    // Without loaded fonts there are no letters: no exact body rather than one without its writing.
    if (plan.text && glyphs.length === 0) return null;
    return { kind: "tyre", fields, glyphs, ...stretched, transform };
  }
  if (shape.kind === "panelScale") {
    // Panel scale (Discussion #2731): ticks, optional circular arc and font Bezier glyph loops extruded to height.
    const layout = panelScaleResolvedLayout(shape, height);
    const glyphs = panelScaleGlyphLoops(layout);
    // Without loaded fonts, glyph loops are empty: refuse exact build rather than silently dropping all numbers.
    if (layout.labels.length > 0 && glyphs.length === 0) return null;
    const totalSolids = (layout.arc ? 1 : layout.ticks.length) + glyphs.length;
    if (totalSolids === 0 || totalSolids > PANEL_SCALE_EXACT_MAX_SOLIDS) return null;
    const stretch: [number, number, number] = [width / layout.width, 1, depth / layout.depth];
    return {
      kind: "panelScale",
      fields: {
        height: layout.height,
        ticks: layout.ticks.map((tick) => ({ corners: tick.corners })),
        ...(layout.arc ? { arc: layout.arc } : {}),
        glyphs,
        ...(stretch.some((factor) => Math.abs(factor - 1) > 1e-6) ? { stretch } : {}),
      },
      transform,
    };
  }
  if (shape.kind === "egg") {
    // A whole egg is a turned profile (cadProfileForShapeKind); a cracked one and the halves are built at their own box, as their mesh is.
    if (eggIsTurned(shape)) return null;
    if (eggHasOpenWall(shape)) {
      const openWall = eggOpenWallPlan(eggPlan(shape));
      if (openWall.status === "ok" && openWall.lower.length + openWall.upper.length > EGG_OPEN_WALL_EXACT_MAX_CELLS) return null;
    }
    return { kind: "egg", fields: eggFields(shape), transform };
  }
  if (shape.kind === "patties") {
    const fields = { patties: shape.patties, width: Math.max(1,width), depth: Math.max(1,depth), height: Math.max(PATTIES_MIN_HEIGHT,height) };
    return pattiesCanBuild(fields) ? { kind: "patties", fields, transform } : null;
  }
  if (shape.kind === "skadis") {
    const fields = skadisCadPart({ ...shape, width, depth, height });
    if (!fields || (!forStep && "part" in fields && (fields.part === "bin" || fields.part === "cup"))) return null;
    return { kind: "skadis", fields, transform };
  }
  if (shape.kind === "archPart") {
    const fields = archSolidPlan(shape);
    return fields ? { kind: "archPart", fields, transform } : null;
  }
  if (shape.kind === "screwBoss") {
    return {
      kind: "screwBoss",
      fields: {
        hole: Boolean(shape.hole),
        width,
        depth,
        height,
        screwBossFastener: shape.screwBossFastener,
        screwBossSize: shape.screwBossSize,
        screwBossHole: shape.screwBossHole,
        screwBossHoleDepth: shape.screwBossHoleDepth,
        screwBossDiameter: shape.screwBossDiameter,
        screwBossGussets: shape.screwBossGussets,
        screwBossGussetHeight: shape.screwBossGussetHeight,
        screwBossGussetThickness: shape.screwBossGussetThickness,
      },
      transform,
    };
  }
  if (shape.kind === "snapFit") {
    return {
      kind: "snapFit",
      fields: {
        width,
        depth,
        height,
        snapFitPart: shape.snapFitPart,
        snapFitThickness: shape.snapFitThickness,
        snapFitUndercut: shape.snapFitUndercut,
        snapFitLeadAngle: shape.snapFitLeadAngle,
        snapFitRetainAngle: shape.snapFitRetainAngle,
        snapFitClearance: shape.snapFitClearance,
        snapFitFoot: shape.snapFitFoot,
      },
      transform,
    };
  }
  if (shape.kind === "latch") {
    const fields = {
      latchPart: shape.latchPart,
      latchWidth: shape.latchWidth,
      latchGrip: shape.latchGrip,
      latchSpacing: shape.latchSpacing,
      latchPinsFitBox: shape.latchPinsFitBox,
    };
    const plan = latchPlan(fields);
    const sx = width / plan.width;
    const sy = height / plan.height;
    const sz = depth / plan.depth;
    const local = Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6 || Math.abs(sz - 1) > 1e-6
      ? new THREE.Matrix4().makeScale(sx, sy, sz)
      : undefined;
    return {
      kind: "latch",
      fields,
      transform: profileTransformForShape(shape, local),
    };
  }
  if (shape.kind === "brick") {
    // Built at the size its settings give, as its mesh; a box stretched past that stretches it (brickTriangles).
    const fields = brickSettings(shape);
    // A brick with very many studs and tubes (a large baseplate) keeps its mesh (BRICK_EXACT_MAX_PIECES).
    if (brickPieceCount(fields) > BRICK_EXACT_MAX_PIECES) return null;
    const natural = brickNaturalSize(fields);
    const sx = width / natural.width;
    const sy = height / natural.height;
    const sz = depth / natural.depth;
    const local = Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6 || Math.abs(sz - 1) > 1e-6
      ? new THREE.Matrix4().makeScale(sx, sy, sz)
      : undefined;
    return { kind: "brick", fields, transform: profileTransformForShape(shape, local) };
  }
  if (shape.kind === "braille") {
    const fields = brailleSettings(shape);
    const dotCount = brailleDotCount(fields);
    if (dotCount > BRAILLE_EXACT_MAX_DOTS) return null;
    if (!fields.braillePlate && dotCount === 0) return null;
    const natural = brailleNaturalSize(fields);
    const sx = width / natural.width;
    const sy = height / natural.height;
    const sz = depth / natural.depth;
    const local = Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6 || Math.abs(sz - 1) > 1e-6
      ? new THREE.Matrix4().makeScale(sx, sy, sz)
      : undefined;
    return { kind: "braille", fields, transform: profileTransformForShape(shape, local) };
  }
  // The grating platform, the entry stairs and the caged ladder: their settings and their box, as their meshes take them.
  if (shape.kind === "gratingPlatform" || shape.kind === "entryStairs" || shape.kind === "cagedLadder") {
    const keys: readonly string[] = shape.kind === "gratingPlatform" ? GRATING_PLATFORM_KEYS : shape.kind === "entryStairs" ? ENTRY_STAIRS_KEYS : CAGED_LADDER_KEYS;
    const settings: Record<string, unknown> = {};
    for (const key of keys) {
      const value = (shape as unknown as Record<string, unknown>)[key];
      if (value !== undefined) settings[key] = value;
    }
    const fields = { ...settings, width, depth, height };
    if (shape.kind === "gratingPlatform") {
      // A very dense grating keeps its mesh: its exact body would take the kernel minutes (GRATING_EXACT_MAX_CELLS).
      if (gratingPlatformCellCount(fields as GratingPlatformSolidFields) > GRATING_EXACT_MAX_CELLS) return null;
      return { kind: "gratingPlatform", fields, transform };
    }
    if (shape.kind === "entryStairs") return { kind: "entryStairs", fields, transform };
    // A very tall, dense ladder keeps its mesh too (CAGED_LADDER_EXACT_MAX_PIECES).
    if (cagedLadderPieceCount(fields as CagedLadderSolidFields) > CAGED_LADDER_EXACT_MAX_PIECES) return null;
    return { kind: "cagedLadder", fields, transform };
  }
  if (shape.kind === "pipeClamp") {
    return {
      kind: "pipeClamp",
      fields: {
        width,
        depth,
        height,
        pipeClampDiameter: shape.pipeClampDiameter,
        pipeClampPlay: shape.pipeClampPlay,
        pipeClampWall: shape.pipeClampWall,
        pipeClampGap: shape.pipeClampGap,
        pipeClampEarLength: shape.pipeClampEarLength,
        pipeClampScrewSize: shape.pipeClampScrewSize,
        pipeClampSinkHead: shape.pipeClampSinkHead,
        pipeClampNutPocket: shape.pipeClampNutPocket,
        pipeClampParts: shape.pipeClampParts,
        pipeClampSingleEar: shape.pipeClampSingleEar,
        pipeClampSpacer: shape.pipeClampSpacer,
        pipeClampSpacerThickness: shape.pipeClampSpacerThickness,
        pipeClampSlots: shape.pipeClampSlots,
        pipeClampSlotWidth: shape.pipeClampSlotWidth,
        pipeClampSlotPitch: shape.pipeClampSlotPitch,
        pipeClampSlotDepth: shape.pipeClampSlotDepth,
        pipeClampDiameter2: shape.pipeClampDiameter2,
        pipeClampScrewRows: shape.pipeClampScrewRows,
      },
      transform,
    };
  }
  return {
    kind: "rib",
    fields: { width, depth, height, ribStyle: shape.ribStyle, ribTop: shape.ribTop, ribFoot: shape.ribFoot, ribThickness: shape.ribThickness, ribFootThickness: shape.ribFootThickness, ribFootShape: shape.ribFootShape },
    transform,
  };
}

/**
 * A keyhole hanger (Discussion #2788) as an exact solid: the opening layer [0..lip] (head hole and shank slot)
 * fused with the chamber layer [lip..height] (full-width slot), using true circular arcs matching `keyholeOutlines`.
 */
function keyholeProfile(shape: WorkplaneShape, width: number, depth: number, designedRound?: boolean): CadModifierProfilePart | null {
  const measures = keyholeMeasures({ width, depth, height: shape.height, keyholeShank: shape.keyholeShank, keyholeLip: shape.keyholeLip });
  if (!designedRound && !drawnRound(shape.sides, ROUND_FROM_SIDES, Math.floor(roundSideCount(shape.sides, width, width)), measures.head, measures.head)) return null;
  const height = measures.lip + measures.chamber;
  const r = measures.head / 2;
  const s = measures.shank / 2;
  const centre = measures.travel / 2;
  const meet = Math.sqrt(Math.max(0, r * r - s * s));
  const circleLoop = (cx: number, cz: number, radius: number): CadModifierProfileLoop => ({
    x: cx + radius,
    z: cz,
    segments: [arcSegment({ cx, cz, rx: radius, rz: radius, start: 0, end: Math.PI * 2 })],
  });
  const openingLoop = (): CadModifierProfileLoop => {
    if (measures.travel <= meet + 1e-3) return circleLoop(0, centre, r);
    const side = Math.acos(Math.min(1, s / r));
    const headArc: Arc = { cx: 0, cz: centre, rx: r, rz: r, start: Math.PI + side, end: -side };
    const slotArc: Arc = { cx: 0, cz: -centre, rx: s, rz: s, start: 0, end: -Math.PI };
    const start = profileArcPoint(headArc, headArc.start);
    const slotStart = profileArcPoint(slotArc, slotArc.start);
    return {
      ...start,
      segments: [
        arcSegment(headArc),
        { kind: "line", ...slotStart },
        arcSegment(slotArc),
        { kind: "line", ...start },
      ],
    };
  };
  const chamberLoop = (): CadModifierProfileLoop => {
    const nearArc: Arc = { cx: 0, cz: centre, rx: r, rz: r, start: Math.PI, end: 0 };
    const farArc: Arc = { cx: 0, cz: -centre, rx: r, rz: r, start: 0, end: -Math.PI };
    const start = profileArcPoint(nearArc, nearArc.start);
    const farStart = profileArcPoint(farArc, farArc.start);
    return {
      ...start,
      segments: [
        arcSegment(nearArc),
        { kind: "line", ...farStart },
        arcSegment(farArc),
        { kind: "line", ...start },
      ],
    };
  };
  const flat = measures.travel < 1e-3 || measures.chamber < 1e-3;
  const opening = openingLoop();
  let part: CadModifierProfilePart;
  if (flat) {
    part = { kind: "extrusion", loops: [opening], height, transform: profileTransformForShape(shape) };
  } else {
    const chamber = chamberLoop();
    part = {
      kind: "extrusion",
      loops: [chamber],
      layers: [
        { bottom: 0, top: measures.lip, loops: [opening] },
        { bottom: measures.lip, top: height, loops: [chamber] },
      ],
      height,
      transform: profileTransformForShape(shape),
    };
  }
  validateCadProfile(part);
  return part;
}

/** Outline pieces of a profile, the measure its kernel cost grows with. */
export function cadProfileSegmentCount(profile: CadModifierProfilePart) {
  // A polyhedron has no outline: its faces carry the edges.
  if (profile.kind === "polyhedron") return (profile.faces ?? []).reduce((total, face) => total + face.length, 0);
  if (profile.layers?.length) return profile.layers.reduce((total, layer) => total + layer.loops.reduce((sum, loop) => sum + loop.segments.length, 0), 0);
  // A sweep builds its section once per piece of the centre line.
  return profile.loops.reduce((total, loop) => total + loop.segments.length, 0) * Math.max(1, profile.path?.length ?? 1);
}

/** The outline pieces of the letters on a Gridfinity bin's shelves (#1308), which the exact body builds one glyph at a time. */
export function cadGridfinityLetterSegmentCount(part: CadModifierGridfinityPart) {
  return (part.gridfinityLetters ?? []).reduce((total, label) => total + label.glyphs.flat().reduce((sum, loop) => sum + loop.segments.length, 0), 0);
}

/**
 * What a Gridfinity part adds to a request's outline pieces, for its time budget: an outline plate's slab has a side face
 * for each edge of its outline (#1061), as a profile has for each segment, and its letters their pieces (#1308).
 */
export function cadGridfinitySegmentCount(part: CadModifierGridfinityPart | undefined) {
  return part ? (part.gridfinityOutline?.length ?? 0) + cadGridfinityLetterSegmentCount(part) : 0;
}

/**
 * Past CAD_MODIFIER_EXACT_SEGMENT_LIMIT outline pieces in one request the
 * exact bodies would outgrow the preview timeout. Then profile parts go back
 * to their display meshes - and meet the triangle limit, exactly as before -
 * until the rest fits: first those whose mesh is cheapest for the pieces it
 * saves, so a gear (few triangles per piece) goes before a glyph (many), and
 * one big honeycomb does not send every other shape of the group back too.
 * The letters on a Gridfinity bin's shelves (#1308) count in the same budget,
 * and a bin with too many of them goes back to its mesh the same way.
 */
export function withinExactProfileLimit<M extends { faces: { length: number } }, T extends { profile?: CadModifierProfilePart; gridfinity?: CadModifierGridfinityPart; profileMesh?: M; mesh?: M }>(parts: T[], limit = CAD_MODIFIER_EXACT_SEGMENT_LIMIT): T[] {
  const pieces = (part: T) => (part.profile ? cadProfileSegmentCount(part.profile) : part.gridfinity ? cadGridfinityLetterSegmentCount(part.gridfinity) : 0);
  let segments = parts.reduce((total, part) => total + pieces(part), 0);
  if (segments <= limit) return parts;
  const cost = (part: T) => (part.profileMesh?.faces.length ?? 0) / Math.max(1, pieces(part));
  const order = parts
    .map((part, index) => ({ part, index }))
    .filter(({ part }) => pieces(part) > 0)
    .sort((a, b) => cost(a.part) - cost(b.part) || pieces(b.part) - pieces(a.part));
  const toMesh = new Set<number>();
  for (const { part, index } of order) {
    if (segments <= limit) break;
    segments -= pieces(part);
    toMesh.add(index);
  }
  return parts.map((part, index) => (toMesh.has(index) ? { ...part, profile: undefined, gridfinity: undefined, profileMesh: undefined, mesh: part.profileMesh } : part));
}

/**
 * Which way each triangle of a closed mesh has to run to face outwards. The
 * triangles are first turned to agree with their neighbours (across shared
 * edges, vertices welded by position), then each connected piece is turned so
 * it encloses a positive volume. Display meshes are not always consistent -
 * the crescent's caps, for one, are wound the other way round from its walls.
 * `flip[i]` is -1 where triangle i runs inwards as stored, and `pieceVolume`
 * holds the volume of each connected piece. The walls of a closed cavity (a
 * hollowed body, a hollow import) face into the cavity and count negative.
 */
function orientMeshFaces(
  ids: Int32Array,
  faceCount: number,
  cornerVertex: (faceIndex: number, corner: number) => number,
  signedVolume: (faceIndex: number) => number,
  forCavities: () => { vertices: ReadonlyArray<readonly [number, number, number]>; faces: ReadonlyArray<readonly [number, number, number]> },
) {
  /*
   * The faces at each edge, in a flat table instead of a list per edge: a million triangles made one and a half million
   * small lists and took 400 MB for them. An edge is its two welded corners, the smaller first; the table holds the
   * first two faces at it, in the order the faces come, and the rare edge with more (where bodies touch along an edge)
   * keeps the rest in `more`, in that order too. The walk below depends on the order, so it must stay.
   *
   * Manifold edges (2 faces) are linked directly in `adjFace` / `adjSign` while filling the table so the DFS walk
   * reads neighbours sequentially without re-hashing every edge or scanning face corners again.
   * Special `adjFace` sentinels: -1 = boundary (1 face), -2 = non-manifold (3+ faces), -3 = degenerate (a === b).
   */
  let capacity = 4;
  while (capacity < faceCount * 4) capacity <<= 1;
  const mask = capacity - 1;
  const edgeLow = new Int32Array(capacity).fill(-1);
  const edgeHigh = new Int32Array(capacity);
  const edgeFirst = new Int32Array(capacity);
  const edgeFirstCorner = new Uint8Array(capacity);
  const edgeFirstDir = new Int8Array(capacity);
  const edgeSecond = new Int32Array(capacity).fill(-1);
  const edgeSecondCorner = new Uint8Array(capacity);
  const more = new Map<number, number[]>();
  const adjFace = new Int32Array(faceCount * 3).fill(-1);
  const adjSign = new Int8Array(faceCount * 3);
  /** The edge's place in the table, or the free place where it belongs. */
  const slotOf = (a: number, b: number) => {
    const low = a < b ? a : b;
    const high = a < b ? b : a;
    let slot = (Math.imul(low, 73856093) ^ Math.imul(high, 19349663)) & mask;
    while (edgeLow[slot] !== -1 && (edgeLow[slot] !== low || edgeHigh[slot] !== high)) slot = (slot + 1) & mask;
    return slot;
  };
  for (let index = 0; index < faceCount; index += 1) {
    const base = index * 3;
    const v0 = ids[cornerVertex(index, 0)];
    const v1 = ids[cornerVertex(index, 1)];
    const v2 = ids[cornerVertex(index, 2)];
    for (let corner = 0; corner < 3; corner += 1) {
      const a = corner === 0 ? v0 : corner === 1 ? v1 : v2;
      const b = corner === 0 ? v1 : corner === 1 ? v2 : v0;
      // An edge from a corner to itself is never walked across.
      if (a === b) {
        adjFace[base + corner] = -3;
        continue;
      }
      const low = a < b ? a : b;
      const high = a < b ? b : a;
      const dir = a < b ? 1 : -1;
      let slot = (Math.imul(low, 73856093) ^ Math.imul(high, 19349663)) & mask;
      while (edgeLow[slot] !== -1 && (edgeLow[slot] !== low || edgeHigh[slot] !== high)) slot = (slot + 1) & mask;
      if (edgeLow[slot] === -1) {
        edgeLow[slot] = low;
        edgeHigh[slot] = high;
        edgeFirst[slot] = index;
        edgeFirstCorner[slot] = corner;
        edgeFirstDir[slot] = dir;
      } else if (edgeSecond[slot] === -1) {
        edgeSecond[slot] = index;
        edgeSecondCorner[slot] = corner;
        const f1 = edgeFirst[slot];
        const c1 = edgeFirstCorner[slot];
        // Agreeing neighbours run a shared edge in opposite directions.
        const sign = edgeFirstDir[slot] === dir ? -1 : 1;
        adjFace[f1 * 3 + c1] = index;
        adjSign[f1 * 3 + c1] = sign;
        adjFace[base + corner] = f1;
        adjSign[base + corner] = sign;
      } else {
        const rest = more.get(slot);
        if (rest) {
          rest.push(index);
        } else {
          more.set(slot, [index]);
          adjFace[edgeFirst[slot] * 3 + edgeFirstCorner[slot]] = -2;
          adjFace[edgeSecond[slot] * 3 + edgeSecondCorner[slot]] = -2;
        }
        adjFace[base + corner] = -2;
      }
    }
  }
  /** +1 when the face runs a -> b along one of its edges, -1 when b -> a, 0 when it has no such edge. */
  const runs = (faceIndex: number, a: number, b: number) => {
    const v0 = ids[cornerVertex(faceIndex, 0)];
    const v1 = ids[cornerVertex(faceIndex, 1)];
    const v2 = ids[cornerVertex(faceIndex, 2)];
    if (v0 === a && v1 === b) return 1;
    if (v0 === b && v1 === a) return -1;
    if (v1 === a && v2 === b) return 1;
    if (v1 === b && v2 === a) return -1;
    if (v2 === a && v0 === b) return 1;
    if (v2 === b && v0 === a) return -1;
    return 0;
  };
  const hasNonManifold = more.size > 0;
  const orientation = new Int8Array(faceCount);
  const pieceOf = new Int32Array(faceCount).fill(-1);
  let pieceVolume: number[] = [];
  /** A piece every edge of which is balanced by its own faces: only such a shell can enclose a cavity or hold one. */
  let pieceClosed: boolean[] = [];
  const pieceHasBoundary: boolean[] = [];
  // Each face is put on the stack once, when it gets its orientation.
  const stack = new Int32Array(faceCount);
  for (let seed = 0; seed < faceCount; seed += 1) {
    if (orientation[seed] !== 0) continue;
    const pieceIndex = pieceVolume.length;
    orientation[seed] = 1;
    pieceOf[seed] = pieceIndex;
    let height = 0;
    stack[height++] = seed;
    let piece = 0;
    let closed = true;
    let hasBoundary = false;
    while (height > 0) {
      const current = stack[--height];
      const curOrient = orientation[current];
      piece += curOrient * signedVolume(current);
      const base = current * 3;
      for (let corner = 0; corner < 3; corner += 1) {
        const neighbour = adjFace[base + corner];
        if (neighbour < 0) {
          if (neighbour === -1) {
            closed = false;
            hasBoundary = true;
          } else if (neighbour === -2) {
            closed = false;
          }
          continue;
        }
        if (orientation[neighbour] !== 0) continue;
        orientation[neighbour] = adjSign[base + corner] * curOrient;
        pieceOf[neighbour] = pieceIndex;
        stack[height++] = neighbour;
      }
    }
    pieceVolume.push(piece);
    pieceClosed.push(closed);
    if (hasNonManifold) pieceHasBoundary.push(hasBoundary);
  }
  if (hasNonManifold) {
    const pieceCount = pieceVolume.length;
    // A piece with no boundary edges whose own faces balance (as many a -> b as b -> a) at every non-manifold edge
    // is a complete closed shell on its own and keeps its own volume sign.
    const selfClosed = new Uint8Array(pieceCount);
    for (let p = 0; p < pieceCount; p += 1) {
      if (!pieceHasBoundary[p]) selfClosed[p] = 1;
    }
    const edgeBalance = new Map<number, number>();
    for (const [slot, rest] of more) {
      edgeBalance.clear();
      const low = edgeLow[slot];
      const high = edgeHigh[slot];
      const addFace = (f: number) => {
        const p = pieceOf[f];
        if (!selfClosed[p]) return;
        const d = orientation[f] * runs(f, low, high);
        edgeBalance.set(p, (edgeBalance.get(p) ?? 0) + d);
      };
      addFace(edgeFirst[slot]);
      addFace(edgeSecond[slot]);
      for (let i = 0; i < rest.length; i += 1) addFace(rest[i]);
      for (const [p, sum] of edgeBalance) {
        if (sum !== 0) selfClosed[p] = 0;
      }
    }
    for (let p = 0; p < pieceCount; p += 1) {
      if (selfClosed[p]) pieceClosed[p] = true;
    }
    // Join open pieces that meet at non-manifold edges.
    const parent = new Int32Array(pieceCount);
    for (let p = 0; p < pieceCount; p += 1) parent[p] = p;
    const find = (x: number): number => {
      let r = x;
      while (parent[r] !== r) r = parent[r];
      while (parent[x] !== r) {
        const next = parent[x];
        parent[x] = r;
        x = next;
      }
      return r;
    };
    const unite = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) {
        if (ra < rb) parent[rb] = ra;
        else parent[ra] = rb;
      }
    };
    const openEdgeSlots: number[] = [];
    for (const [slot, rest] of more) {
      let firstOpen = -1;
      let openCount = 0;
      const checkFace = (f: number) => {
        const p = pieceOf[f];
        if (selfClosed[p]) return;
        openCount += 1;
        if (firstOpen === -1) firstOpen = p;
        else unite(firstOpen, p);
      };
      checkFace(edgeFirst[slot]);
      checkFace(edgeSecond[slot]);
      for (let i = 0; i < rest.length; i += 1) checkFace(rest[i]);
      if (openCount >= 2) openEdgeSlots.push(slot);
    }
    if (openEdgeSlots.length > 0) {
      // Group old pieces by their union-find root.
      const groupMembers = new Map<number, number[]>();
      for (let p = 0; p < pieceCount; p += 1) {
        if (selfClosed[p]) continue;
        const r = find(p);
        let list = groupMembers.get(r);
        if (!list) {
          list = [];
          groupMembers.set(r, list);
        }
        list.push(p);
      }
      // Majority sign of each open piece relative to stored winding.
      const storedVote = new Int32Array(pieceCount);
      for (let f = 0; f < faceCount; f += 1) {
        const p = pieceOf[f];
        if (!selfClosed[p]) storedVote[p] += orientation[f];
      }
      const storedAlign = new Int8Array(pieceCount);
      for (let p = 0; p < pieceCount; p += 1) storedAlign[p] = storedVote[p] >= 0 ? 1 : -1;
      // Check whether stored winding (with each piece aligned to its stored majority) balances at every
      // non-manifold edge of each multi-piece open group.
      const groupBalanced = new Map<number, boolean>();
      for (const [r, members] of groupMembers) {
        if (members.length > 1) groupBalanced.set(r, true);
      }
      for (let i = 0; i < openEdgeSlots.length; i += 1) {
        const slot = openEdgeSlots[i];
        const rest = more.get(slot)!;
        const low = edgeLow[slot];
        const high = edgeHigh[slot];
        let root = -1;
        let sum = 0;
        const accum = (f: number) => {
          const p = pieceOf[f];
          if (selfClosed[p]) return;
          if (root === -1) root = find(p);
          sum += storedAlign[p] * orientation[f] * runs(f, low, high);
        };
        accum(edgeFirst[slot]);
        accum(edgeSecond[slot]);
        for (let j = 0; j < rest.length; j += 1) accum(rest[j]);
        if (root !== -1 && groupBalanced.get(root) && sum !== 0) {
          groupBalanced.set(root, false);
        }
      }
      // Assign compact piece indices in ascending order of first piece index.
      const newPieceOfOld = new Int32Array(pieceCount).fill(-1);
      const nextPieceVolume: number[] = [];
      const nextPieceClosed: boolean[] = [];
      const pieceAlign = new Int8Array(pieceCount).fill(1);
      const unbalancedRoots = new Set<number>();
      for (let p = 0; p < pieceCount; p += 1) {
        if (newPieceOfOld[p] !== -1) continue;
        const newIndex = nextPieceVolume.length;
        if (selfClosed[p]) {
          newPieceOfOld[p] = newIndex;
          nextPieceVolume.push(pieceVolume[p]);
          nextPieceClosed.push(true);
          continue;
        }
        const r = find(p);
        const members = groupMembers.get(r)!;
        if (members.length === 1) {
          newPieceOfOld[p] = newIndex;
          nextPieceVolume.push(pieceVolume[p]);
          nextPieceClosed.push(false);
          continue;
        }
        for (let i = 0; i < members.length; i += 1) newPieceOfOld[members[i]] = newIndex;
        if (groupBalanced.get(r)) {
          let vol = 0;
          let closed = true;
          for (let i = 0; i < members.length; i += 1) {
            const m = members[i];
            pieceAlign[m] = storedAlign[m];
            vol += storedAlign[m] * pieceVolume[m];
            if (pieceHasBoundary[m]) closed = false;
          }
          nextPieceVolume.push(vol);
          nextPieceClosed.push(closed);
        } else {
          unbalancedRoots.add(r);
          nextPieceVolume.push(0);
          nextPieceClosed.push(false);
        }
      }
      // Update pieceOf and orientation for balanced / unchanged pieces; collect faces of unbalanced groups.
      const unbalancedFaces = new Map<number, number[]>();
      for (let f = 0; f < faceCount; f += 1) {
        const oldP = pieceOf[f];
        const newP = newPieceOfOld[oldP];
        pieceOf[f] = newP;
        if (!selfClosed[oldP] && unbalancedRoots.has(find(oldP))) {
          orientation[f] = 0;
          let list = unbalancedFaces.get(newP);
          if (!list) {
            list = [];
            unbalancedFaces.set(newP, list);
          }
          list.push(f);
        } else {
          orientation[f] *= pieceAlign[oldP];
        }
      }
      // Unbalanced open groups fall back to the original DFS walk across all their edges in face-list order.
      for (const [newP, faceList] of unbalancedFaces) {
        let vol = 0;
        for (let k = 0; k < faceList.length; k += 1) {
          const seed = faceList[k];
          if (orientation[seed] !== 0) continue;
          orientation[seed] = 1;
          let height = 0;
          stack[height++] = seed;
          while (height > 0) {
            const current = stack[--height];
            vol += orientation[current] * signedVolume(current);
            for (let corner = 0; corner < 3; corner += 1) {
              const a = ids[cornerVertex(current, corner)];
              const b = ids[cornerVertex(current, (corner + 1) % 3)];
              if (a === b) continue;
              const slot = slotOf(a, b);
              const visit = (neighbour: number) => {
                if (neighbour < 0 || pieceOf[neighbour] !== newP || orientation[neighbour] !== 0) return;
                const direction = runs(neighbour, a, b);
                if (direction === 0) return;
                orientation[neighbour] = -direction * orientation[current];
                stack[height++] = neighbour;
              };
              visit(edgeFirst[slot]);
              visit(edgeSecond[slot]);
              const rest = edgeSecond[slot] === -1 ? undefined : more.get(slot);
              if (rest) for (let i = 0; i < rest.length; i += 1) visit(rest[i]);
            }
          }
        }
        nextPieceVolume[newP] = vol;
      }
      pieceVolume = nextPieceVolume;
      pieceClosed = nextPieceClosed;
    }
  }
  /** Whether a closed piece's faces, turned as the walk turned them, agree across every edge (an orientable shell). */
  const agreesEverywhere = (faceList: readonly number[]) => {
    for (const index of faceList) {
      const base = index * 3;
      for (let corner = 0; corner < 3; corner += 1) {
        const other = adjFace[base + corner];
        if (other === -3) continue;
        if (other < 0 || other === index) return false;
        if (orientation[other] !== adjSign[base + corner] * orientation[index]) return false;
      }
    }
    return true;
  };
  let cavity: boolean[] | undefined;
  if (pieceVolume.length > 1) {
    const { vertices, faces } = forCavities();
    cavity = enclosedCavities(vertices, faces, orientation, pieceOf, pieceVolume, pieceClosed, agreesEverywhere);
  }
  const flip = new Int8Array(faceCount);
  // A cavity's triangles face into the cavity: its shell then encloses a negative volume.
  for (let index = 0; index < faceCount; index += 1) {
    const piece = pieceOf[index];
    flip[index] = (pieceVolume[piece] < 0) !== (cavity?.[piece] ?? false) ? -orientation[index] : orientation[index];
  }
  return { flip, pieceVolume: pieceVolume.map((volume, piece) => (cavity?.[piece] ? -Math.abs(volume) : Math.abs(volume))) };
}

export function closedMeshFaceOrientation(vertices: ReadonlyArray<readonly [number, number, number]>, faces: ReadonlyArray<readonly [number, number, number]>) {
  let extent = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const v = vertices[i];
    extent = Math.max(extent, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
  }
  const quantum = Math.max(1e-9, extent * 1e-7);
  // Numbers, not text keys: the print estimate of a 300,000-triangle import spent over a second on them.
  const { ids } = weldOnGrid(vertices, quantum);
  return orientMeshFaces(
    ids,
    faces.length,
    (faceIndex, corner) => faces[faceIndex][corner],
    (faceIndex) => {
      const face = faces[faceIndex];
      const a = vertices[face[0]];
      const b = vertices[face[1]];
      const c = vertices[face[2]];
      return (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    },
    () => ({ vertices, faces }),
  );
}

/**
 * Same orientation as `closedMeshFaceOrientation`, directly over a non-indexed triangle soup (9 numbers per face).
 * Avoids allocating per-vertex and per-face JS arrays for large imported meshes.
 */
export function closedMeshFaceOrientationFlat(positions: ArrayLike<number>) {
  const faceCount = Math.floor(positions.length / 9);
  const coordCount = faceCount * 9;
  let extent = 0;
  for (let i = 0; i < coordCount; i += 1) {
    extent = Math.max(extent, Math.abs(positions[i]));
  }
  const quantum = Math.max(1e-9, extent * 1e-7);
  const { ids } = weldFlatOnGrid(positions, quantum);
  return orientMeshFaces(
    ids,
    faceCount,
    (faceIndex, corner) => faceIndex * 3 + corner,
    (faceIndex) => {
      const o = faceIndex * 9;
      const ax = positions[o], ay = positions[o + 1], az = positions[o + 2];
      const bx = positions[o + 3], by = positions[o + 4], bz = positions[o + 5];
      const cx = positions[o + 6], cy = positions[o + 7], cz = positions[o + 8];
      return (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    },
    () => {
      const vertices: [number, number, number][] = new Array(faceCount * 3);
      const faces: [number, number, number][] = new Array(faceCount);
      for (let f = 0; f < faceCount; f += 1) {
        const o = f * 9;
        const v = f * 3;
        vertices[v] = [positions[o], positions[o + 1], positions[o + 2]];
        vertices[v + 1] = [positions[o + 3], positions[o + 4], positions[o + 5]];
        vertices[v + 2] = [positions[o + 6], positions[o + 7], positions[o + 8]];
        faces[f] = [v, v + 1, v + 2];
      }
      return { vertices, faces };
    },
  );
}

/** Above this many closed shells the cavity search is left out (it compares the shells in pairs). */
const CAVITY_SEARCH_SHELL_LIMIT = 4000;

/** Below this many faces a shell is asked by its solid angles alone: the grid would cost more than it saves. */
const RAY_GRID_MIN_FACES = 64;
const RAY_GRID_CELLS = 64;

type RayGrid = {
  y0: number;
  z0: number;
  y1: number;
  z1: number;
  cellY: number;
  cellZ: number;
  tolerance: number;
  /** Where each cell's faces start in `items` (cell = iy * RAY_GRID_CELLS + iz), and their end in the next entry. */
  start: Int32Array;
  items: Int32Array;
  /** Each face's three corners as the walk turned them, x y z, nine numbers per face in the shell's order. */
  corners: Float64Array;
};

function rayGrid(
  vertices: ReadonlyArray<readonly [number, number, number]>,
  faces: ReadonlyArray<readonly [number, number, number]>,
  orientation: Int8Array,
  list: readonly number[],
  bounds: Float64Array,
  piece: number,
): RayGrid | null {
  const y0 = bounds[piece * 6 + 1];
  const z0 = bounds[piece * 6 + 2];
  const y1 = bounds[piece * 6 + 4];
  const z1 = bounds[piece * 6 + 5];
  const scale = Math.max(Math.abs(bounds[piece * 6]), Math.abs(bounds[piece * 6 + 3]), Math.abs(y0), Math.abs(y1), Math.abs(z0), Math.abs(z1), 1e-9);
  if (!(y1 - y0 > 0) || !(z1 - z0 > 0)) return null;
  const cellY = (y1 - y0) / RAY_GRID_CELLS;
  const cellZ = (z1 - z0) / RAY_GRID_CELLS;
  const corners = new Float64Array(list.length * 9);
  const range = new Int32Array(list.length * 4);
  const count = new Int32Array(RAY_GRID_CELLS * RAY_GRID_CELLS + 1);
  const cellOf = (value: number, low: number, size: number) => Math.min(RAY_GRID_CELLS - 1, Math.max(0, Math.floor((value - low) / size)));
  for (let k = 0; k < list.length; k += 1) {
    const index = list[k];
    const face = faces[index];
    const order = orientation[index] === 1 ? [face[0], face[1], face[2]] : [face[0], face[2], face[1]];
    let minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let corner = 0; corner < 3; corner += 1) {
      const [x, y, z] = vertices[order[corner]];
      corners[k * 9 + corner * 3] = x;
      corners[k * 9 + corner * 3 + 1] = y;
      corners[k * 9 + corner * 3 + 2] = z;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const iy0 = cellOf(minY, y0, cellY), iy1 = cellOf(maxY, y0, cellY), iz0 = cellOf(minZ, z0, cellZ), iz1 = cellOf(maxZ, z0, cellZ);
    range.set([iy0, iy1, iz0, iz1], k * 4);
    for (let iy = iy0; iy <= iy1; iy += 1) for (let iz = iz0; iz <= iz1; iz += 1) count[iy * RAY_GRID_CELLS + iz + 1] += 1;
  }
  for (let cell = 1; cell < count.length; cell += 1) count[cell] += count[cell - 1];
  const start = count.slice();
  const items = new Int32Array(count[count.length - 1]);
  for (let k = 0; k < list.length; k += 1) {
    for (let iy = range[k * 4]; iy <= range[k * 4 + 1]; iy += 1) {
      for (let iz = range[k * 4 + 2]; iz <= range[k * 4 + 3]; iz += 1) items[count[iy * RAY_GRID_CELLS + iz]++] = k;
    }
  }
  return { y0, z0, y1, z1, cellY, cellZ, tolerance: 1e-7 * scale, start, items, corners };
}

/** The winding number of the shell round `point` by a ray along +x, or null where the ray grazes and the solid angles must decide. */
function rayGridWinding(grid: RayGrid, point: readonly [number, number, number]): number | null {
  const [px, py, pz] = point;
  const { tolerance } = grid;
  if (py < grid.y0 - tolerance || py > grid.y1 + tolerance || pz < grid.z0 - tolerance || pz > grid.z1 + tolerance) return 0;
  if (py <= grid.y0 + tolerance || py >= grid.y1 - tolerance || pz <= grid.z0 + tolerance || pz >= grid.z1 - tolerance) return null;
  const iy = Math.min(RAY_GRID_CELLS - 1, Math.max(0, Math.floor((py - grid.y0) / grid.cellY)));
  const iz = Math.min(RAY_GRID_CELLS - 1, Math.max(0, Math.floor((pz - grid.z0) / grid.cellZ)));
  const cell = iy * RAY_GRID_CELLS + iz;
  const c9 = grid.corners;
  let winding = 0;
  for (let item = grid.start[cell]; item < grid.start[cell + 1]; item += 1) {
    const at = grid.items[item] * 9;
    const ax = c9[at], ay = c9[at + 1], az = c9[at + 2];
    const bx = c9[at + 3], by = c9[at + 4], bz = c9[at + 5];
    const cx = c9[at + 6], cy = c9[at + 7], cz = c9[at + 8];
    // Twice the area of the face seen along x, signed: the x part of its normal.
    const area = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const e0 = (by - ay) * (pz - az) - (bz - az) * (py - ay);
    const e1 = (cy - by) * (pz - bz) - (cz - bz) * (py - by);
    const e2 = (ay - cy) * (pz - cz) - (az - cz) * (py - cy);
    const sign = area > 0 ? 1 : area < 0 ? -1 : 0;
    const l0 = Math.hypot(by - ay, bz - az), l1 = Math.hypot(cy - by, cz - bz), l2 = Math.hypot(ay - cy, az - cz);
    if (sign === 0) {
      // A face seen edge on: the ray misses it unless it runs along it, which the edges round it tell.
      const reach = Math.max(l0, l1, l2);
      const d0 = l0 > 0 ? Math.abs(e0) / l0 : Math.hypot(py - ay, pz - az);
      if (reach === 0 ? Math.hypot(py - ay, pz - az) <= tolerance : d0 <= tolerance || (l1 > 0 && Math.abs(e1) / l1 <= tolerance) || (l2 > 0 && Math.abs(e2) / l2 <= tolerance)) {
        const minY = Math.min(ay, by, cy), maxY = Math.max(ay, by, cy), minZ = Math.min(az, bz, cz), maxZ = Math.max(az, bz, cz);
        if (py >= minY - tolerance && py <= maxY + tolerance && pz >= minZ - tolerance && pz <= maxZ + tolerance) return null;
      }
      continue;
    }
    const d0 = (sign * e0) / Math.max(l0, 1e-300);
    const d1 = (sign * e1) / Math.max(l1, 1e-300);
    const d2 = (sign * e2) / Math.max(l2, 1e-300);
    const nearest = Math.min(d0, d1, d2);
    if (nearest < -tolerance) continue;
    if (nearest <= tolerance) return null;
    const x = (e1 * ax + e2 * bx + e0 * cx) / area;
    if (Math.abs(x - px) <= tolerance) return null;
    if (x > px) winding += sign;
  }
  return winding;
}

/**
 * Which pieces of a mesh are the walls of a closed cavity: a closed shell that lies inside an odd number of other
 * closed shells and is wound against the shell right around it (as hollowed bodies, manifold results and hollow
 * imports have them). A separate body merely placed inside another is wound the same way as it and stays a body.
 * `orientation` and `pieceVolume` are the walk's: the faces turned to agree within each piece, and the volume they
 * then enclose.
 */
function enclosedCavities(
  vertices: ReadonlyArray<readonly [number, number, number]>,
  faces: ReadonlyArray<readonly [number, number, number]>,
  orientation: Int8Array,
  pieceOf: Int32Array,
  pieceVolume: number[],
  pieceClosed: boolean[],
  agreesEverywhere: (faceList: readonly number[]) => boolean = () => false,
) {
  const pieceCount = pieceVolume.length;
  const cavity = new Array<boolean>(pieceCount).fill(false);
  const shells: number[] = [];
  for (let piece = 0; piece < pieceCount; piece += 1) if (pieceClosed[piece] && pieceVolume[piece] !== 0) shells.push(piece);
  if (shells.length < 2 || shells.length > CAVITY_SEARCH_SHELL_LIMIT) return cavity;
  const bounds = new Float64Array(pieceCount * 6);
  for (let piece = 0; piece < pieceCount; piece += 1) bounds.set([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], piece * 6);
  /** Which way each piece is wound as stored: + where most of its area runs the way the walk turned it to enclose a positive volume. */
  const agreement = new Float64Array(pieceCount);
  const facesOf = new Map<number, number[]>();
  shells.forEach((piece) => facesOf.set(piece, []));
  for (let index = 0; index < faces.length; index += 1) {
    const piece = pieceOf[index];
    const list = facesOf.get(piece);
    if (!list) continue;
    list.push(index);
    const [a, b, c] = faces[index].map((corner) => vertices[corner]);
    for (const point of [a, b, c]) {
      for (let axis = 0; axis < 3; axis += 1) {
        bounds[piece * 6 + axis] = Math.min(bounds[piece * 6 + axis], point[axis]);
        bounds[piece * 6 + 3 + axis] = Math.max(bounds[piece * 6 + 3 + axis], point[axis]);
      }
    }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    agreement[piece] += orientation[index] * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  }
  /** +1 or -1: the sign of the volume the piece encloses wound as stored. */
  const storedSign = (piece: number) => (pieceVolume[piece] < 0 ? -1 : 1) * (agreement[piece] < 0 ? -1 : 1);
  const within = (inner: number, outer: number) => {
    for (let axis = 0; axis < 3; axis += 1) {
      if (bounds[inner * 6 + axis] < bounds[outer * 6 + axis] || bounds[inner * 6 + 3 + axis] > bounds[outer * 6 + 3 + axis]) return false;
    }
    return true;
  };
  /** Absolute winding number of the closed shell `piece` around `point` (solid angles summed). */
  const solidAngleWinding = (point: readonly [number, number, number], piece: number) => {
    let sum = 0;
    for (const index of facesOf.get(piece) as number[]) {
      const face = faces[index];
      const a = vertices[face[0]];
      const b = vertices[orientation[index] === 1 ? face[1] : face[2]];
      const c = vertices[orientation[index] === 1 ? face[2] : face[1]];
      const ax = a[0] - point[0], ay = a[1] - point[1], az = a[2] - point[2];
      const bx = b[0] - point[0], by = b[1] - point[1], bz = b[2] - point[2];
      const cx = c[0] - point[0], cy = c[1] - point[1], cz = c[2] - point[2];
      const la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz), lc = Math.hypot(cx, cy, cz);
      const triple = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      const below = la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (ax * cx + ay * cy + az * cz) * lb + (bx * cx + by * cy + bz * cz) * la;
      sum += 2 * Math.atan2(triple, below);
    }
    return Math.abs(sum / (4 * Math.PI));
  };
  /*
   * A large orientable shell asked about more than once (a fine outer hull round many small cavities) answers by a ray
   * along +x instead: its faces in a 64 x 64 grid over (y, z), each face the ray passes through counting +1 or -1 by
   * which way it faces, which sums to the same winding number. Where the ray grazes an edge or a corner, or the point
   * lies on a face, the solid angles decide as before (round 35, 12).
   */
  const grids = new Map<number, RayGrid | null>();
  const windingAt = (point: readonly [number, number, number], piece: number) => {
    let grid = grids.get(piece);
    if (grid === undefined) {
      const list = facesOf.get(piece) as number[];
      grid = list.length > RAY_GRID_MIN_FACES && agreesEverywhere(list) ? rayGrid(vertices, faces, orientation, list, bounds, piece) : null;
      grids.set(piece, grid);
    }
    if (grid) {
      const winding = rayGridWinding(grid, point);
      if (winding !== null) return Math.abs(winding);
    }
    return solidAngleWinding(point, piece);
  };
  const centroidOf = (faceIndex: number): [number, number, number] => {
    const face = faces[faceIndex];
    return [
      (vertices[face[0]][0] + vertices[face[1]][0] + vertices[face[2]][0]) / 3,
      (vertices[face[0]][1] + vertices[face[1]][1] + vertices[face[2]][1]) / 3,
      (vertices[face[0]][2] + vertices[face[1]][2] + vertices[face[2]][2]) / 3,
    ];
  };
  /** Whether `inner` lies inside `outer`; skips a face of `inner` that sits directly on `outer`'s wall (winding ~ 0.5). */
  const shellInside = (inner: number, outer: number) => {
    const list = facesOf.get(inner) as number[];
    let last = 0;
    for (let k = 0; k < list.length; k += 1) {
      last = windingAt(centroidOf(list[k]), outer);
      if (Math.abs(last - 0.5) >= 0.05) return last > 0.5;
    }
    return last > 0.5;
  };
  for (const piece of shells) {
    let depth = 0;
    let around = -1;
    for (const other of shells) {
      if (other === piece || !within(piece, other) || Math.abs(pieceVolume[other]) <= Math.abs(pieceVolume[piece])) continue;
      if (!shellInside(piece, other)) continue;
      depth += 1;
      if (around === -1 || Math.abs(pieceVolume[other]) < Math.abs(pieceVolume[around])) around = other;
    }
    cavity[piece] = depth % 2 === 1 && storedSign(piece) !== storedSign(around);
  }
  return cavity;
}

/** Volume enclosed by a closed triangle mesh whatever way its triangles are wound, closed cavities taken off. */
export function closedMeshVolume(vertices: ReadonlyArray<readonly [number, number, number]>, faces: ReadonlyArray<readonly [number, number, number]>) {
  return closedMeshFaceOrientation(vertices, faces).pieceVolume.reduce((sum, volume) => sum + volume, 0);
}

/** World bounds and volume of a closed display mesh, for the worker's plausibility check. */
export function cadProfileExpectation(vertices: ReadonlyArray<readonly [number, number, number]>, faces: ReadonlyArray<readonly [number, number, number]>) {
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  vertices.forEach(([x, y, z]) => {
    bounds[0] = Math.min(bounds[0], x);
    bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.min(bounds[2], z);
    bounds[3] = Math.max(bounds[3], x);
    bounds[4] = Math.max(bounds[4], y);
    bounds[5] = Math.max(bounds[5], z);
  });
  return { bounds, volume: closedMeshVolume(vertices, faces) };
}
