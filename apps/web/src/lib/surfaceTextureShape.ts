/**
 * A surface texture on a shape (see surfaceTexture.ts): the body's mesh goes
 * in, and a mesh body with the relief takes its place, remembering the
 * settings it was made with. The body under the relief goes with it in the
 * history that fillets and hollowing keep, so the texture can be made again
 * with other settings, or taken off, also after saving.
 *
 * The texture is computed on a worker of its own: a large body takes a few
 * seconds, and the editor stays usable meanwhile.
 */

import { shapeFlare } from "@/lib/shapeFlare";
import { BUILD_ID, buildsDiffer, isBuildMessage, reportWorkerBuild } from "@/lib/buildStamp";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
import { cloneWorkplaneShapeSnapshot, compactEdgeTreatmentHistory, edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { MIN_SHAPE_DIMENSION, cleanModelDimension, getManifoldRuntime, meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { loadedManifoldRuntime, madeToKeep } from "@/lib/manifoldHandle";
import { t, type MessageKey } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import {
  applySurfaceTexture,
  normalizeSurfaceTexture,
  surfaceTexturePositions,
  stuckOn,
  SURFACE_TEXTURE_MAX_MASK_PLANES,
  SURFACE_TEXTURE_MAX_MASK_TRIANGLES,
  type SurfaceTextureCarbonWeave,
  type SurfaceTextureBrickBond,
  type SurfaceTextureSidingBoards,
  type SurfaceTextureRoofType,
  type SurfaceTextureTimberBracing,
  type SurfaceTextureBarkType,
  type SurfaceTextureCrackStart,
  type SurfaceTextureCrackStyle,
  type SurfaceTextureTopoStyle,
  type SurfaceTextureDetail,
  type SurfaceTextureDirection,
  type SurfaceTextureImage,
  type SurfaceTextureMask,
  type SurfaceTextureMaskMode,
  type SurfaceTexturePattern,
  type SurfaceTexturePatternGroup,
  type SurfaceTextureProfile,
  type SurfaceTextureProjection,
  type SurfaceTextureSettings,
  type SurfaceTextureWoodCut,
  type SurfaceTextureWoodType,
  type SurfaceTextureStats,
  type SurfaceTextureTiling,
  type SurfaceTextureBumpGrid,
  type SurfaceTextureCapEdge,
  type SurfaceTextureCapStyle,
} from "@/lib/surfaceTexture";
import * as THREE from "three";
import type { LooseBrick } from "@/lib/surfaceTextureLooseBricks";
import type { TuftButton, TuftButtonSurface, TuftSeam, TuftStyle } from "@/lib/surfaceTextureTufted";
import { quaternionForShape, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import { groupedShape, mergedPlainGroupMesh, needsPlainGroupMerge, restoreGroupedChildren } from "@/lib/editorBooleans";
import { canonicalizeShape, cleanNearZero, isNonSolidShape, shapeDepth, shapeHasExtrudeDeform, shapeHasTaper, shapeWidth } from "@/lib/workplaneShapes";
import { keepDefaultName } from "@/lib/shapeCatalog";
import { holdsShapeLock } from "@/lib/shapeLock";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { carryShapePivot } from "@/lib/rotationPivot";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import type { EdgeTreatmentHistoryEntry, ShapeKind, WorkplaneShape } from "@/types/layerling";

export type SurfaceTextureWorkerRequest = {
  requestId: number;
  /** The body's triangles, nine numbers each, in the editor's inside frame. */
  positions: Float64Array;
  settings: SurfaceTextureSettings;
  maxTriangles?: number;
};

export type SurfaceTextureWorkerResponse =
  | { requestId: number; positions: Float64Array; stats: SurfaceTextureStats; fill: Float64Array | null; part: Float64Array | null; under: Float64Array | null }
  | { requestId: number; error: string };

/**
 * The textured body's triangles and, for cracks with gold, the triangles of the gold filling their notch; with the
 * pattern as a part of its own, the triangles of that part and, for tufting's buttons alone, of the body under them (see
 * SurfaceTextureResult.part and .under).
 */
export type SurfaceTextureOutcome = { positions: Float64Array; stats: SurfaceTextureStats; fill: Float64Array | null; part: Float64Array | null; under: Float64Array | null };

/** The colour the gold of the cracks comes in. */
export const SURFACE_TEXTURE_GOLD = "#d4a72c";

/** The pattern part's colour chosen last, in this browser: the next pattern part starts in it. */
const PATTERN_COLOR_STORAGE_KEY = "layerling.editor.surfacePatternColor";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** A colour that stands out against the body's: white on a dark or strong colour, near black on a light one. */
export function contrastingPatternColor(bodyColor: string) {
  if (!HEX_COLOR.test(bodyColor)) return "#ffffff";
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(bodyColor.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#111111" : "#ffffff";
}

/** The colour last chosen for a pattern part, or null. */
export function rememberedPatternColor(): string | null {
  try {
    const stored = window.localStorage.getItem(PATTERN_COLOR_STORAGE_KEY);
    return stored && HEX_COLOR.test(stored) ? stored.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** Keeps the colour chosen for a pattern part for the next one. */
export function rememberPatternColor(color: string) {
  if (!HEX_COLOR.test(color)) return;
  try {
    window.localStorage.setItem(PATTERN_COLOR_STORAGE_KEY, color.toLowerCase());
  } catch {
    // Not kept for next time; this part has it all the same.
  }
}

/**
 * The colour the pattern part comes in: the one the settings choose, else the one chosen last, else one that stands out
 * against the body's colour.
 */
export function surfacePatternColor(settings: Pick<SurfaceTextureSettings, "patternColor">, bodyColor: string) {
  return settings.patternColor || rememberedPatternColor() || contrastingPatternColor(bodyColor);
}

/**
 * Which way the pattern goes when it becomes a part of its own (SurfaceTextureSettings.patternPart, the first layer's
 * choice for the whole texture): raised or cut in, the same for every layer that is made - only then is the body under
 * it one body (as it was, or with every cut). Null when it does not become a part: the choice is off, or the layers go
 * different ways, or one goes both ways.
 */
export function surfacePatternPartWay(first: SurfaceTextureSettings, more: readonly SurfaceTextureSettings[] = []): "outward" | "inward" | null {
  if (!first.patternPart) return null;
  const ways = new Set([first, ...more.filter(surfaceTextureLayerPlaced)].map((layer) => layer.direction));
  if (ways.size !== 1) return null;
  const [way] = ways;
  return way === "outward" || way === "inward" ? way : null;
}

/** A body with its pattern as a part of its own: a bundle carrying the texture (see surfacePatternBundle). */
export function isSurfacePatternBundle(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape?.surfaceTexture && shape.groupOperation === "bundle" && shape.groupedShapes?.length);
}

/**
 * Whether a texture lays its bricks as bodies of their own (SurfaceTextureSettings.brickLoose, see
 * surfaceTextureLooseBricks.ts): bricks as a part of their own, the only layer.
 */
export function laysLooseBricks(first: SurfaceTextureSettings | undefined, more: readonly SurfaceTextureSettings[] = []) {
  return Boolean(first && first.pattern === "bricks" && first.patternPart && first.brickLoose && !more.some(surfaceTextureLayerPlaced));
}

/** The words for every choice, as the panel and the status line show them. */
export const SURFACE_TEXTURE_LABELS: {
  pattern: Record<SurfaceTexturePattern, MessageKey>;
  patternGroup: Record<SurfaceTexturePatternGroup, MessageKey>;
  profile: Record<SurfaceTextureProfile, MessageKey>;
  /** The same profiles as the shape of a bump. */
  bumpShape: Record<SurfaceTextureProfile, MessageKey>;
  bumpGrid: Record<SurfaceTextureBumpGrid, MessageKey>;
  direction: Record<SurfaceTextureDirection, MessageKey>;
  projection: Record<SurfaceTextureProjection, MessageKey>;
  projectionHint: Record<SurfaceTextureProjection, MessageKey>;
  detail: Record<SurfaceTextureDetail, MessageKey>;
  mask: Record<SurfaceTextureMaskMode | "none", MessageKey>;
  topoStyle: Record<SurfaceTextureTopoStyle, MessageKey>;
  crackStyle: Record<SurfaceTextureCrackStyle, MessageKey>;
  crackStart: Record<SurfaceTextureCrackStart, MessageKey>;
  carbonWeave: Record<SurfaceTextureCarbonWeave, MessageKey>;
  carbonWeaveHint: Record<SurfaceTextureCarbonWeave, MessageKey>;
  brickBond: Record<SurfaceTextureBrickBond, MessageKey>;
  brickBondHint: Record<SurfaceTextureBrickBond, MessageKey>;
  sidingBoards: Record<SurfaceTextureSidingBoards, MessageKey>;
  roofType: Record<SurfaceTextureRoofType, MessageKey>;
  roofTypeHint: Record<SurfaceTextureRoofType, MessageKey>;
  timberBracing: Record<SurfaceTextureTimberBracing, MessageKey>;
  timberBracingHint: Record<SurfaceTextureTimberBracing, MessageKey>;
  barkType: Record<SurfaceTextureBarkType, MessageKey>;
  barkTypeHint: Record<SurfaceTextureBarkType, MessageKey>;
  woodType: Record<SurfaceTextureWoodType, MessageKey>;
  woodCut: Record<SurfaceTextureWoodCut, MessageKey>;
  woodCutHint: Record<SurfaceTextureWoodCut, MessageKey>;
  image: Record<SurfaceTextureImage, MessageKey>;
  tiling: Record<SurfaceTextureTiling, MessageKey>;
  tuftStyle: Record<TuftStyle, MessageKey>;
  tuftSeam: Record<TuftSeam, MessageKey>;
  tuftButton: Record<TuftButton, MessageKey>;
  /** What tufting's cushions and its buttons are covered with: the buttons have a few more. */
  tuftSurface: Record<TuftButtonSurface, MessageKey>;
  capStyle: Record<SurfaceTextureCapStyle, MessageKey>;
  capEdge: Record<SurfaceTextureCapEdge, MessageKey>;
  capEdgeHint: Record<SurfaceTextureCapEdge, MessageKey>;
} = {
  pattern: {
    grooves: "surfaceTexture.grooves",
    knurl: "surfaceTexture.knurl",
    honeycomb: "surfaceTexture.honeycomb",
    bumps: "surfaceTexture.bumps",
    cells: "surfaceTexture.cells",
    hammered: "surfaceTexture.hammered",
    wrinkle: "surfaceTexture.wrinkle",
    topographic: "surfaceTexture.topographic",
    bricks: "surfaceTexture.bricks",
    siding: "surfaceTexture.siding",
    timber: "surfaceTexture.timber",
    stones: "surfaceTexture.stones",
    roof: "surfaceTexture.roof",
    squares: "surfaceTexture.squares",
    triangles: "surfaceTexture.triangles",
    knit: "surfaceTexture.knit",
    rope: "surfaceTexture.rope",
    weave: "surfaceTexture.weave",
    carbon: "surfaceTexture.carbon",
    tufted: "surfaceTexture.tufted",
    bark: "surfaceTexture.bark",
    wood: "surfaceTexture.wood",
    grain: "surfaceTexture.grain",
    image: "surfaceTexture.image",
    cracks: "surfaceTexture.cracks",
    text: "surfaceTexture.text",
  },
  patternGroup: {
    grip: "inspector.surfacePatternGroupGrip",
    geometric: "inspector.surfacePatternGroupGeometric",
    fabric: "inspector.surfacePatternGroupFabric",
    material: "inspector.surfacePatternGroupMaterial",
    building: "inspector.surfacePatternGroupBuilding",
    own: "inspector.surfacePatternGroupOwn",
  },
  profile: { round: "surfaceTexture.round", pointed: "surfaceTexture.pointed", flat: "surfaceTexture.flat", dome: "surfaceTexture.dome" },
  bumpShape: { dome: "surfaceTexture.bumpDome", pointed: "surfaceTexture.bumpCone", round: "surfaceTexture.bumpSoft", flat: "surfaceTexture.bumpFlat" },
  bumpGrid: { staggered: "surfaceTexture.bumpGridStaggered", straight: "surfaceTexture.bumpGridStraight" },
  direction: { inward: "surfaceTexture.inward", outward: "surfaceTexture.outward", both: "surfaceTexture.both" },
  projection: { auto: "surfaceTexture.auto", cylinder: "surfaceTexture.cylinder", allRound: "surfaceTexture.allRound", flat: "surfaceTexture.flatProjection", even: "surfaceTexture.even" },
  projectionHint: { auto: "surfaceTexture.autoHint", cylinder: "surfaceTexture.cylinderHint", allRound: "surfaceTexture.allRoundHint", flat: "surfaceTexture.flatHint", even: "surfaceTexture.evenHint" },
  detail: { coarse: "surfaceTexture.coarse", medium: "surfaceTexture.medium", fine: "surfaceTexture.fine" },
  mask: { none: "surfaceTexture.maskNone", exclude: "surfaceTexture.maskExclude", only: "surfaceTexture.maskOnly" },
  topoStyle: { lines: "surfaceTexture.topoStyleLines", terraces: "surfaceTexture.topoStyleTerraces" },
  crackStyle: { crack: "surfaceTexture.crackStyleCrack", lightning: "surfaceTexture.crackStyleLightning" },
  crackStart: { top: "surfaceTexture.crackStartTop", bottom: "surfaceTexture.crackStartBottom", rim: "surfaceTexture.crackStartRim", anywhere: "surfaceTexture.crackStartAnywhere" },
  carbonWeave: { twill22: "surfaceTexture.carbonTwill22", twill21: "surfaceTexture.carbonTwill21", twill31: "surfaceTexture.carbonTwill31" },
  carbonWeaveHint: { twill22: "surfaceTexture.carbonTwill22Hint", twill21: "surfaceTexture.carbonTwill21Hint", twill31: "surfaceTexture.carbonTwill31Hint" },
  brickBond: {
    running: "surfaceTexture.bondRunning",
    stack: "surfaceTexture.bondStack",
    english: "surfaceTexture.bondEnglish",
    englishCross: "surfaceTexture.bondEnglishCross",
    flemish: "surfaceTexture.bondFlemish",
  },
  brickBondHint: {
    running: "surfaceTexture.bondRunningHint",
    stack: "surfaceTexture.bondStackHint",
    english: "surfaceTexture.bondEnglishHint",
    englishCross: "surfaceTexture.bondEnglishCrossHint",
    flemish: "surfaceTexture.bondFlemishHint",
  },
  sidingBoards: { level: "surfaceTexture.sidingLevel", upright: "surfaceTexture.sidingUpright" },
  roofType: { shingles: "surfaceTexture.roofShingles", shakes: "surfaceTexture.roofShakes", slate: "surfaceTexture.roofSlate", tiles: "surfaceTexture.roofTiles", sTile: "surfaceTexture.roofSTile", beaver: "surfaceTexture.roofBeaver", metal: "surfaceTexture.roofMetal" },
  roofTypeHint: { shingles: "surfaceTexture.roofShinglesHint", shakes: "surfaceTexture.roofShakesHint", slate: "surfaceTexture.roofSlateHint", tiles: "surfaceTexture.roofTilesHint", sTile: "surfaceTexture.roofSTileHint", beaver: "surfaceTexture.roofBeaverHint", metal: "surfaceTexture.roofMetalHint" },
  timberBracing: { none: "surfaceTexture.timberNone", braces: "surfaceTexture.timberBraces", cross: "surfaceTexture.timberCross", knee: "surfaceTexture.timberKnee", mixed: "surfaceTexture.timberMixed" },
  timberBracingHint: {
    none: "surfaceTexture.timberNoneHint",
    braces: "surfaceTexture.timberBracesHint",
    cross: "surfaceTexture.timberCrossHint",
    knee: "surfaceTexture.timberKneeHint",
    mixed: "surfaceTexture.timberMixedHint",
  },
  barkType: { oak: "surfaceTexture.barkOak", pine: "surfaceTexture.barkPine", spruce: "surfaceTexture.barkSpruce", birch: "surfaceTexture.barkBirch", beech: "surfaceTexture.barkBeech" },
  barkTypeHint: {
    oak: "surfaceTexture.barkOakHint",
    pine: "surfaceTexture.barkPineHint",
    spruce: "surfaceTexture.barkSpruceHint",
    birch: "surfaceTexture.barkBirchHint",
    beech: "surfaceTexture.barkBeechHint",
  },
  woodType: { oak: "surfaceTexture.woodOak", ash: "surfaceTexture.woodAsh", beech: "surfaceTexture.woodBeech", pine: "surfaceTexture.woodPine", walnut: "surfaceTexture.woodWalnut" },
  woodCut: { log: "surfaceTexture.woodCutLog", flatSawn: "surfaceTexture.woodCutFlatSawn", quarterSawn: "surfaceTexture.woodCutQuarterSawn" },
  woodCutHint: { log: "surfaceTexture.woodCutLogHint", flatSawn: "surfaceTexture.woodCutFlatSawnHint", quarterSawn: "surfaceTexture.woodCutQuarterSawnHint" },
  image: {
    topography: "surfaceTexture.imageTopography",
    wood: "surfaceTexture.imageWood",
    woodRift: "surfaceTexture.imageWoodRift",
    guilloche: "surfaceTexture.imageGuilloche",
    terrazzo: "surfaceTexture.imageTerrazzo",
    craquelure: "surfaceTexture.imageCraquelure",
    cord: "surfaceTexture.imageCord",
    moire: "surfaceTexture.imageMoire",
    mosaic: "surfaceTexture.imageMosaic",
    folds: "surfaceTexture.imageFolds",
    fingerprint: "surfaceTexture.imageFingerprint",
    rosettes: "surfaceTexture.imageRosettes",
    spiral: "surfaceTexture.imageSpiral",
    dartboard: "surfaceTexture.imageDartboard",
    circles: "surfaceTexture.imageCircles",
    treeRings: "surfaceTexture.imageTreeRings",
    own: "surfaceTexture.imageOwn",
  },
  tiling: { repeat: "surfaceTexture.tilingRepeat", mirror: "surfaceTexture.tilingMirror", kaleidoscope: "surfaceTexture.tilingKaleidoscope", staggered: "surfaceTexture.tilingStaggered", once: "surfaceTexture.tilingOnce" },
  tuftStyle: { diamond: "surfaceTexture.tuftDiamond", square: "surfaceTexture.tuftSquare", offset: "surfaceTexture.tuftOffset", hexagon: "surfaceTexture.tuftHexagon", channels: "surfaceTexture.tuftChannels", puffer: "surfaceTexture.tuftPuffer" },
  tuftSeam: { crease: "surfaceTexture.tuftSeamCrease", flat: "surfaceTexture.tuftSeamFlat", cord: "surfaceTexture.tuftSeamCord", stitched: "surfaceTexture.tuftSeamStitched" },
  tuftButton: { none: "surfaceTexture.tuftButtonNone", round: "surfaceTexture.tuftButtonRound", flat: "surfaceTexture.tuftButtonFlat", ring: "surfaceTexture.tuftButtonRing", faceted: "surfaceTexture.tuftButtonFaceted", square: "surfaceTexture.tuftButtonSquare" },
  tuftSurface: {
    smooth: "surfaceTexture.tuftSmooth",
    leather: "surfaceTexture.tuftLeather",
    linen: "surfaceTexture.tuftLinen",
    grooves: "surfaceTexture.grooves",
    knurl: "surfaceTexture.knurl",
    honeycomb: "surfaceTexture.honeycomb",
    dots: "surfaceTexture.bumps",
    rings: "surfaceTexture.tuftRings",
    holes: "surfaceTexture.tuftHoles",
    image: "surfaceTexture.image",
  },
  capStyle: { auto: "surfaceTexture.capAuto", rows: "surfaceTexture.capRows", rings: "surfaceTexture.capRings" },
  capEdge: { auto: "surfaceTexture.edgeAuto", sharp: "surfaceTexture.edgeSharp", over: "surfaceTexture.edgeOver", fold: "surfaceTexture.edgeFold", bead: "surfaceTexture.edgeBead" },
  capEdgeHint: { auto: "surfaceTexture.edgeAutoHint", sharp: "surfaceTexture.edgeSharpHint", over: "surfaceTexture.edgeOverHint", fold: "surfaceTexture.edgeFoldHint", bead: "surfaceTexture.edgeBeadHint" },
};

/** The pattern's name in the current language. */
export function surfacePatternLabel(pattern: SurfaceTexturePattern) {
  return t(SURFACE_TEXTURE_LABELS.pattern[pattern] ?? "surfaceTexture.knurl");
}

/** Whether a texture can go on this shape: one solid body, not locked, and not textured already (a texture is changed instead). */
export function canTextureSurface(shape: WorkplaneShape | null | undefined) {
  // A reference image is a box that is no body, and a shape lock holds the surface too (Antigravity round 33).
  return Boolean(shape && !shape.locked && !holdsShapeLock(shape) && !shape.surfaceTexture && shape.groupOperation !== "bundle" && !isNonSolidShape(shape));
}

/**
 * The history entry of the texture a body carries, with the body under it: only while the texture is the body's
 * last step. A texture with steps after it, or one made before bodies kept what was under them, has none.
 */
export function surfaceTextureEntry(shape: WorkplaneShape | null | undefined): EdgeTreatmentHistoryEntry | null {
  const last = shape?.surfaceTexture ? shape.edgeTreatmentHistory?.at(-1) : undefined;
  return last?.feature.kind === "surfaceTexture" ? last : null;
}

/** Whether the texture on this body can be changed or taken off: it has the body under it, and it is not locked. */
export function canChangeSurfaceTexture(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && !shape.locked && surfaceTextureEntry(shape));
}

/** The body under a texture, where and how large the textured body stands now: what Remove gives back, and what Change textures again. */
export function shapeUnderSurfaceTexture(shape: WorkplaneShape): WorkplaneShape | null {
  const entry = surfaceTextureEntry(shape);
  if (!entry) return null;
  // Under loose bricks the body stands as a part of the bundle: that very part comes back. The bundle's box does not say
  // where it stands once a brick at its edge was moved or taken away.
  const part = entry.feature.looseParts ? looseBricksBody(shape, entry) : -1;
  if (part < 0) return restoreShapeBeforeEdgeTreatment(shape, entry);
  const { id, name, nameTyped, locked, hidden, pinnedSizes, pinnedSelections, listFolder } = shape;
  return carryPreservedShapeMetadata(shape, canonicalizeShape(carryShapePivot(shape, {
    ...restoreGroupedChildren(shape)[part], id, name, nameTyped, locked, hidden, pinnedSizes, pinnedSelections, listFolder,
  })));
}

/** The colours the bricks and the plaster of a body with loose bricks have now; with any other pattern part its colour. */
export function looseBrickColors(bundle: WorkplaneShape | null | undefined): { brick?: string; plaster?: string } {
  const entry = surfaceTextureEntry(bundle);
  if (!bundle || !entry?.feature.looseParts) return { brick: surfacePatternPartOf(bundle)?.color };
  const at = looseBricksBody(bundle, entry);
  const parts = (bundle.groupedShapes ?? []).filter((_, index) => index !== at);
  const plaster = isPlaster(bundle, parts[0]) ? parts.shift() : undefined;
  return { brick: parts[0]?.color, plaster: plaster?.color };
}

/**
 * Whether the first part beside the body is the plaster over the bricks (see looseBricksBundle): a mesh, where a brick is
 * a box or drawn from its outline. Patches larger than the wall leave no plaster at all, whatever share was asked for.
 */
function isPlaster(bundle: WorkplaneShape, first: WorkplaneShape | undefined) {
  return Boolean(bundle.surfaceTexture?.brickPlaster && first?.kind === "mesh" && !first.sketchProfile);
}

/** Which part of a bundle with loose bricks is the body they lie on; -1 when it was taken out or made another. */
function looseBricksBody(bundle: WorkplaneShape, entry: EdgeTreatmentHistoryEntry) {
  // A cylinder out of a bundle stretched one way is an ellipse.
  const kinds: ShapeKind[] = entry.before.kind === "cylinder" ? ["cylinder", "ellipse"] : [entry.before.kind];
  return (bundle.groupedShapes ?? []).findIndex((part) => kinds.includes(part.kind) && part.name === entry.before.name);
}

/** Where a brick lies on its body, mm: its middle and one corner as seen from the body, so a brick moved, turned or resized shows. */
function brickPlace(body: WorkplaneShape, brick: WorkplaneShape) {
  const middle = (part: WorkplaneShape) => new THREE.Vector3(part.x, (part.elevation ?? 0) + part.height / 2, part.z);
  const back = quaternionForShape(body).invert();
  const center = middle(brick).sub(middle(body));
  const corner = new THREE.Vector3(shapeWidth(brick), brick.height, shapeDepth(brick)).multiplyScalar(0.5).applyQuaternion(quaternionForShape(brick)).add(center);
  return [...center.applyQuaternion(back).toArray(), ...corner.applyQuaternion(back).toArray()].map((value) => Math.round(value * 1000) / 1000);
}

/**
 * Whether someone worked on the loose bricks since they were laid: moved, resized, coloured, filleted, hid, added or took
 * away one. Changing the texture lays them all anew, so the editor asks first (Discussion #3023). One colour given to all
 * of them, or another one to the plaster over them, is no such work: the new parts take it over (looseBrickColors).
 */
export function looseBricksChanged(bundle: WorkplaneShape | null | undefined) {
  const entry = surfaceTextureEntry(bundle);
  const made = entry?.feature.looseParts;
  if (!bundle || !entry || !made) return false;
  const at = looseBricksBody(bundle, entry);
  const parts = bundle.groupedShapes ?? [];
  const bricks = parts.filter((_, index) => index !== at);
  if (at < 0 || bricks.length * 6 !== made.length) return true;
  const first = isPlaster(bundle, bricks[0]) ? 1 : 0;
  return bricks.some((brick, index) => (
    (index >= first && brick.color !== bricks[first].color)
    || Boolean(brick.hidden || brick.hole || brick.paint?.length || brick.edgeTreatments?.length || brick.edgeTreatmentHistory?.length || brick.surfaceTexture || brick.groupedShapes?.length)
    || brickPlace(parts[at], brick).some((value, k) => Math.abs(value - made[index * 6 + k]) > 0.02)
  ));
}

/**
 * The history for a bundle with loose bricks that is built again from its opened parts. Those take over the size and the
 * mirroring the bundle had, so the places of the bricks nobody worked on are noted anew: `original` is the bundle before
 * it was opened. Empty for any other shape, and when someone did work on the bricks.
 */
export function reopenedLooseBricks(original: WorkplaneShape): Pick<WorkplaneShape, "edgeTreatmentHistory"> {
  const entry = surfaceTextureEntry(original);
  if (!entry?.feature.looseParts || looseBricksChanged(original)) return {};
  const at = looseBricksBody(original, entry);
  const parts = restoreGroupedChildren(original);
  const looseParts = parts.filter((_, index) => index !== at).flatMap((brick) => brickPlace(parts[at], brick));
  return { edgeTreatmentHistory: [...original.edgeTreatmentHistory!.slice(0, -1), { ...entry, feature: { ...entry.feature, looseParts } }] };
}

/**
 * Whether the panel shows the texture card for this shape: for every solid body, textured ones say what they carry - and
 * for the bundle a body and its pattern as a part of its own make, which carries their texture.
 */
export function offersSurfaceTexture(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && (shape.groupOperation !== "bundle" || isSurfacePatternBundle(shape)) && !isNonSolidShape(shape));
}

/**
 * Kinds of body the planes of their faces describe exactly, as they are convex. Every other solid body (a tube, a ring,
 * a group of parts) can be a mask too: it is then given by its surface, see surfaceTextureMaskOf.
 */
export const SURFACE_TEXTURE_MASK_KINDS: readonly ShapeKind[] = ["box", "roundedBox", "cylinder", "ellipse", "sphere", "halfSphere", "cone", "pyramid"];

/**
 * Whether this body can be a texture mask: any solid body that carries no texture itself. An imported mesh is left out,
 * as it may not be closed and would not keep the mark when it is made again.
 */
export function offersSurfaceTextureMask(shape: WorkplaneShape | null | undefined) {
  return Boolean(shape && !shape.imagePlate && !shape.surfaceTexture && !shape.importedMesh && shape.groupOperation !== "bundle" && !isNonSolidShape(shape));
}

/**
 * Whether the planes of its faces describe the body exactly: a convex kind, not twisted, tapered or bent, and not cut
 * hollow or open (a box frame, a cylinder slice past half a turn, a box with relieved corners are not convex).
 */
function isConvexMask(shape: WorkplaneShape) {
  return (
    SURFACE_TEXTURE_MASK_KINDS.includes(shape.kind) &&
    !shape.groupedShapes?.length &&
    !shapeHasTaper(shape) &&
    !shapeHasExtrudeDeform(shape) &&
    !shapeBoxFrame(shape) &&
    !shapeFlare(shape) &&
    (shapeCylinderSlice(shape) ?? 0) <= 180 &&
    !(shapeCornerReliefDiameter(shape) > 0)
  );
}

/** A body marked as a mask that has too many triangles to be one: the texture would cover what it is to keep clear. */
export class SurfaceTextureMaskTooDenseError extends Error {
  constructor(readonly shape: WorkplaneShape, readonly triangles: number) {
    super(`${shape.name} has too many faces to be a mask`);
    this.name = "SurfaceTextureMaskTooDenseError";
  }
}

/**
 * A body as a mask, with its box, where it stands in the design (inside frame). A convex body is
 * given by the planes of its faces, pointing out; faces of one plane give it once. Any other body,
 * a tube say, is given by the triangles of its surface, so its hollow stays outside the mask. Null
 * when the body has no faces; one with too many to test quickly throws SurfaceTextureMaskTooDenseError.
 */
export function surfaceTextureMaskOf(shape: WorkplaneShape, mode: SurfaceTextureMaskMode): SurfaceTextureMask | null {
  // A group's parts joined into one body, as for its own texture, where the kernel is loaded; else its parts as they
  // are, which the test of a mask of any shape takes as well (an overlap counts as inside).
  const mesh = madeToKeep(() => (shape.groupedShapes?.length ? mergedPlainGroupMesh(shape) : null) ?? meshForShape(shape));
  if (!mesh.vertices.length) return null;
  const byTriangles = (): SurfaceTextureMask | null => {
    if (!mesh.faces.length) return null;
    if (mesh.faces.length > SURFACE_TEXTURE_MAX_MASK_TRIANGLES) throw new SurfaceTextureMaskTooDenseError(shape, mesh.faces.length);
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    mesh.vertices.forEach(([x, y, z]) => {
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.min(box[2], z);
      box[3] = Math.max(box[3], x); box[4] = Math.max(box[4], y); box[5] = Math.max(box[5], z);
    });
    const triangles: number[] = [];
    for (const face of mesh.faces) for (const index of face) triangles.push(...mesh.vertices[index]);
    return { mode, planes: [], triangles, box };
  };
  if (!isConvexMask(shape)) return byTriangles();
  const centroid = [0, 0, 0];
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  mesh.vertices.forEach(([x, y, z]) => {
    centroid[0] += x / mesh.vertices.length;
    centroid[1] += y / mesh.vertices.length;
    centroid[2] += z / mesh.vertices.length;
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.min(box[2], z);
    box[3] = Math.max(box[3], x); box[4] = Math.max(box[4], y); box[5] = Math.max(box[5], z);
  });
  const planes: number[] = [];
  const seen = new Set<string>();
  for (const [ia, ib, ic] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[ia], mesh.vertices[ib], mesh.vertices[ic]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) continue;
    nx /= length; ny /= length; nz /= length;
    let d = nx * a[0] + ny * a[1] + nz * a[2];
    // Pointing out, whichever way the faces are wound: the middle of the body lies behind every face.
    if (nx * centroid[0] + ny * centroid[1] + nz * centroid[2] > d) {
      nx = -nx; ny = -ny; nz = -nz; d = -d;
    }
    const key = `${Math.round(nx * 1e4)},${Math.round(ny * 1e4)},${Math.round(nz * 1e4)},${Math.round(d * 1e3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    planes.push(nx, ny, nz, d);
  }
  if (!planes.length) return null;
  // A sphere in fine detail has more planes than are tested: then by its triangles, as a body that is not convex.
  if (planes.length > SURFACE_TEXTURE_MAX_MASK_PLANES * 4) return byTriangles();
  return { mode, planes, box };
}

/** The masks a texture on `target` takes into account: bodies marked as masks that reach into its box. */
export function surfaceTextureMasksFor(target: WorkplaneShape, shapes: readonly WorkplaneShape[]) {
  const own = meshAabb(target);
  const masks: SurfaceTextureMask[] = [];
  for (const shape of shapes) {
    if (shape.id === target.id || !shape.surfaceTextureMask || !offersSurfaceTextureMask(shape)) continue;
    const box = meshAabb(shape);
    if (box.maxX < own.minX || box.minX > own.maxX || box.maxY < own.minY || box.minY > own.maxY || box.maxZ < own.minZ || box.minZ > own.maxZ) continue;
    const mask = surfaceTextureMaskOf(shape, shape.surfaceTextureMask);
    if (mask) masks.push(mask);
  }
  return masks;
}

/** The body's triangles as the texture takes them: nine numbers each, where they stand in the design (inside frame). */
export function surfaceTextureInput(shape: WorkplaneShape) {
  const mesh = madeToKeep(() => mergedPlainGroupMesh(shape) ?? meshForShape(shape));
  const out = new Float64Array(mesh.faces.length * 9);
  mesh.faces.forEach((face, index) => {
    for (let k = 0; k < 3; k += 1) {
      const [x, y, z] = mesh.vertices[face[k]];
      out[index * 9 + k * 3] = x;
      out[index * 9 + k * 3 + 1] = y;
      out[index * 9 + k * 3 + 2] = z;
    }
  });
  return out;
}

/** Whether `surfaceTextureInput(shape)` can run synchronously without waiting for the Manifold runtime. */
export function surfaceTextureInputReady(shape: WorkplaneShape): boolean {
  return !needsPlainGroupMerge(shape) || Boolean(loadedManifoldRuntime());
}

/**
 * The body's triangles as the texture takes them, waiting for the Manifold runtime first when `shape` is a plain
 * solid group that needs unioning so app callers never silently fall back to the unmerged parts.
 */
export async function surfaceTextureInputAsync(shape: WorkplaneShape): Promise<Float64Array> {
  if (!surfaceTextureInputReady(shape)) {
    await getManifoldRuntime();
  }
  return surfaceTextureInput(shape);
}

/** Texture a body's triangles here and now (tests, and where no worker can run). */
export function textureSurfacePositions(positions: Float64Array, settings: SurfaceTextureSettings, maxTriangles?: number): SurfaceTextureOutcome {
  const result = applySurfaceTexture(positions, settings, maxTriangles ? { maxTriangles } : {});
  return {
    positions: surfaceTexturePositions(result),
    stats: result.stats,
    fill: result.fill ? surfaceTexturePositions(result.fill) : null,
    part: result.part ? surfaceTexturePositions(result.part) : null,
    under: result.under ? surfaceTexturePositions(result.under) : null,
  };
}

/**
 * The layers of a body's texture as they are made (WorkplaneShape.surfaceTextureLayers): the first as it is, but one that
 * picks no faces of its own leaves out the faces the others take; every further layer goes only on its own picked faces
 * or in the region drawn for it (one with neither is left out, it would cover the first). They are made one after the
 * other on the same body, each on the triangles the one before left, so a face keeps the pattern of the layer it belongs
 * to. Regions share a face (Discussion #1579): every layer leaves the regions of the layers after it smooth, so where
 * two overlap the later one's pattern goes, and the faces round them keep the first layer's - or stay smooth, when the
 * first has a region of its own. Tufting's buttons alone are a part of their own only where it is the only layer: the
 * next one's body would be made of the cushions without them.
 */
export function surfaceTextureLayersToMake(first: SurfaceTextureSettings, more: readonly SurfaceTextureSettings[]) {
  // The pattern as a part of its own is the first layer's choice for all of them, when they all go one way.
  const patternPart = surfacePatternPartWay(first, more) !== null;
  const others = more.filter(surfaceTextureLayerPlaced).map((layer) => (layer.patternPart === patternPart && !layer.tuftButtonPart ? layer : { ...layer, patternPart, tuftButtonPart: false }));
  const taken = others.flatMap((layer) => layer.faces);
  const lead = normalizeSurfaceTexture({ ...first, exceptFaces: first.faces.length ? [] : taken, patternPart, tuftButtonPart: first.tuftButtonPart && !others.length });
  const all = [lead, ...others];
  return all.map((layer, index) => {
    const later = all.slice(index + 1).flatMap((other) => (other.region ? [other.region] : []));
    return later.length || layer.exceptRegions.length ? { ...layer, exceptRegions: later } : layer;
  });
}

/**
 * What several layers made together: the triangles of the last, a pattern going round, cracks and text of the layer
 * that has them, and coarser or too deep when any was; nothing only when every layer left nothing.
 */
export function mergedSurfaceTextureStats(all: readonly SurfaceTextureOutcome["stats"][]): SurfaceTextureOutcome["stats"] {
  const last = all[all.length - 1];
  return {
    ...last,
    around: all.find((stats) => stats.around)?.around ?? last.around,
    cracks: all.find((stats) => stats.cracks)?.cracks ?? last.cracks,
    text: all.find((stats) => stats.text)?.text ?? last.text,
    image: all.find((stats) => stats.image)?.image ?? last.image,
    bricks: all.find((stats) => stats.bricks)?.bricks ?? last.bricks,
    tiles: all.find((stats) => stats.tiles)?.tiles ?? last.tiles,
    timber: all.find((stats) => stats.timber)?.timber ?? last.timber,
    limited: all.some((stats) => stats.limited),
    tooDeep: all.some((stats) => stats.tooDeep),
    nothing: all.every((stats) => stats.nothing),
  };
}

/** The gold of every layer's cracks in one part, or none - and so every layer's pattern part. */
export function mergedSurfaceTextureFill(all: readonly (Float64Array | null)[]): Float64Array | null {
  const parts = all.filter((fill): fill is Float64Array => Boolean(fill && fill.length));
  if (!parts.length) return null;
  const out = new Float64Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/**
 * Whether a further layer has a place of its own: faces picked for it, a region drawn for it, or a text or an image once,
 * which go where they are put.
 */
export function surfaceTextureLayerPlaced(layer: SurfaceTextureSettings) {
  return layer.faces.length > 0 || layer.region !== null || stuckOn(layer);
}

/** What several layers made, as one outcome: the last one's body, the stats together, the gold and the pattern parts each in one. */
export function mergedSurfaceTextureOutcome(outcomes: readonly SurfaceTextureOutcome[]): SurfaceTextureOutcome {
  if (outcomes.length === 1) return outcomes[0];
  return {
    ...outcomes[outcomes.length - 1],
    stats: mergedSurfaceTextureStats(outcomes.map((each) => each.stats)),
    fill: mergedSurfaceTextureFill(outcomes.map((each) => each.fill)),
    part: mergedSurfaceTextureFill(outcomes.map((each) => each.part)),
  };
}

/** Several layers made here and now, one after the other (tests, and where no worker can run). */
export function textureSurfaceLayerPositions(positions: Float64Array, layers: readonly SurfaceTextureSettings[], maxTriangles?: number): SurfaceTextureOutcome[] {
  const outcomes: SurfaceTextureOutcome[] = [];
  let current = positions;
  for (const layer of layers) {
    const outcome = textureSurfacePositions(current, layer, maxTriangles);
    outcomes.push(outcome);
    current = outcome.positions;
  }
  return outcomes;
}

/** Triangles where they stand in the design, as a mesh body's box (centred on x and z, its bottom at the elevation) and points within it. */
function placedMesh(positions: ArrayLike<number>) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]);
    maxX = Math.max(maxX, positions[i]);
    minY = Math.min(minY, positions[i + 1]);
    maxY = Math.max(maxY, positions[i + 1]);
    minZ = Math.min(minZ, positions[i + 2]);
    maxZ = Math.max(maxZ, positions[i + 2]);
  }
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const local = new Array<number>(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    local[i] = positions[i] - centerX;
    local[i + 1] = positions[i + 1] - minY;
    local[i + 2] = positions[i + 2] - centerZ;
  }
  const rawWidth = Math.max(MIN_SHAPE_DIMENSION, maxX - minX);
  const rawDepth = Math.max(MIN_SHAPE_DIMENSION, maxZ - minZ);
  const rawHeight = Math.max(MIN_SHAPE_DIMENSION, maxY - minY);
  const width = cleanModelDimension(rawWidth);
  const depth = cleanModelDimension(rawDepth);
  return {
    x: cleanNearZero(centerX, 0.0005),
    z: cleanNearZero(centerZ, 0.0005),
    elevation: cleanNearZero(minY, 0.0005),
    size: Math.max(width, depth),
    width,
    depth,
    height: cleanModelDimension(rawHeight),
    importedMesh: {
      positions: local,
      baseWidth: rawWidth,
      baseDepth: rawDepth,
      baseHeight: rawHeight,
      triangleCount: Math.floor(local.length / 9),
      sourceFormat: "json" as const,
    },
  };
}

/**
 * The gold of a body's cracks as a part of its own: it sits in the notch of the textured body, in gold,
 * remembering whose it is - a texture made again or taken off takes it along.
 */
export function surfaceTextureGoldShape(body: WorkplaneShape, positions: ArrayLike<number>, name: string): WorkplaneShape | null {
  if (positions.length < 9) return null;
  return canonicalizeShape({
    id: createLocalId("mesh"),
    name,
    kind: "mesh",
    color: SURFACE_TEXTURE_GOLD,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...placedMesh(positions),
    surfaceFillOf: body.id,
    hidden: body.hidden,
    // The gold goes in the folder of its body (Antigravity round 33).
    listFolder: body.listFolder,
  });
}

/**
 * The scene with a body in place of the one with this id (textured anew, or the texture taken off), and the gold of
 * its cracks: the gold made before gives way, new gold (if any) comes in after the body.
 */
export function sceneWithSurfaceBody(shapes: readonly WorkplaneShape[], id: string, body: WorkplaneShape, gold: WorkplaneShape | null) {
  const out: WorkplaneShape[] = [];
  for (const shape of shapes) {
    if (shape.surfaceFillOf === id) continue;
    if (shape.id !== id) {
      out.push(shape);
      continue;
    }
    out.push(body);
    if (gold) out.push(gold);
  }
  return out;
}

/**
 * The shape the texture makes: a mesh body in place of the old one, standing where it stood
 * (its box centred on the old box, its bottom on the old bottom), with the settings it got.
 * Turns and mirroring are in the mesh already; the new body starts upright. Null when the
 * texture left nothing.
 */
export function surfaceTexturedShape(shape: WorkplaneShape, positions: ArrayLike<number>, settings: SurfaceTextureSettings, createdAt = Date.now(), layers: readonly SurfaceTextureSettings[] = []): WorkplaneShape | null {
  if (positions.length < 9) return null;
  // The first layer keeps what it was given: the faces and regions it leaves to the others are worked out anew each time.
  const normalized = normalizeSurfaceTexture({ ...settings, exceptFaces: [], exceptRegions: [] });
  const more = layers.filter(surfaceTextureLayerPlaced).map((layer) => normalizeSurfaceTexture({ ...layer, exceptRegions: [] }));
  const textured = canonicalizeShape({
    id: shape.id,
    name: shape.name,
    kind: "mesh",
    color: shape.color,
    hole: shape.hole || undefined,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...placedMesh(positions),
    surfaceTexture: normalized,
    ...(more.length ? { surfaceTextureLayers: more } : {}),
    locked: false,
    hidden: shape.hidden,
    pinnedSizes: shape.pinnedSizes,
    pinnedSelections: shape.pinnedSelections,
  });
  // The body under the relief is kept as a fillet keeps the body before it, with the frame the
  // textured body stands in: moved, turned or scaled later, the body comes back the same way. Built again under its own
  // id, it keeps its folder in the object list, its look and its links (Antigravity round 33).
  return carryPreservedShapeMetadata(shape, canonicalizeShape(carryShapePivot(shape, {
    ...textured,
    edgeTreatmentHistory: [
      ...compactEdgeTreatmentHistory(shape.edgeTreatmentHistory),
      {
        id: createLocalId("edge-history"),
        createdAt,
        feature: { kind: "surfaceTexture", amount: normalized.depth, edgeCount: 0, surfaceTexture: normalized },
        before: cloneWorkplaneShapeSnapshot(shape),
        appliedFrame: edgeTreatmentAppliedFrame(textured),
      },
    ],
  })));
}

/**
 * The texture with its pattern as a part of its own (Discussion #1347): a bundle of the body and the pattern, so they
 * move, turn and scale together and each keeps its colour - two parts for a second filament, in a 3MF as the bundle's
 * parts. Raised (`way` outward), the body stays as it was and `part` is what stands out of it; cut in, the body is the
 * textured mesh (`positions`) and `part` fills the cut up to the surface it had. The bundle carries the texture and the
 * body under it as surfaceTexturedShape's body does, under the body's id: it is changed or taken off the same way, and
 * the pattern part goes with it. Null when there is nothing to make, or for a hole, which has no pattern to colour.
 */
export function surfacePatternBundle(
  shape: WorkplaneShape,
  positions: ArrayLike<number>,
  part: ArrayLike<number>,
  settings: SurfaceTextureSettings,
  look: { color: string; patternName: string },
  createdAt = Date.now(),
  layers: readonly SurfaceTextureSettings[] = [],
  under: ArrayLike<number> | null = null,
): WorkplaneShape | null {
  const normalized = normalizeSurfaceTexture({ ...settings, exceptFaces: [], exceptRegions: [] });
  const more = layers.filter(surfaceTextureLayerPlaced).map((layer) => normalizeSurfaceTexture({ ...layer, exceptRegions: [] }));
  const way = surfacePatternPartWay(normalized, more);
  if (!way || shape.hole || positions.length < 9 || part.length < 9) return null;
  // The body: raised, the very body as it was (still a box, still its own settings); cut in, the textured mesh. Under
  // tufting's buttons alone, the cushions (`under`).
  const body = way === "outward" && !under
    ? bodyAsPart(shape)
    : keepDefaultName(shape, canonicalizeShape({ id: createLocalId("mesh"), name: shape.name, kind: "mesh", color: shape.color, rotation: 0, rotationX: 0, rotationZ: 0, ...placedMesh(under ?? positions), locked: false, hidden: false }));
  const pattern = canonicalizeShape({ id: createLocalId("mesh"), name: look.patternName, kind: "mesh", color: look.color, rotation: 0, rotationX: 0, rotationZ: 0, ...placedMesh(part), locked: false, hidden: false });
  return texturedBundle(shape, [body, pattern], normalized, more, createdAt);
}

/** The body a pattern part lies on, as it is, as the first part of their bundle. */
function bodyAsPart(shape: WorkplaneShape) {
  return canonicalizeShape({
    ...shape,
    id: createLocalId(shape.kind),
    locked: false,
    hidden: false,
    pinnedSizes: undefined,
    pinnedSelections: undefined,
    ...(shape.rotationPivot !== undefined ? { rotationPivot: undefined } : {}),
  });
}

/** `parts` (the body first) as the bundle that carries the texture, under the body's id, with the body under it in its history. */
function texturedBundle(shape: WorkplaneShape, parts: WorkplaneShape[], normalized: SurfaceTextureSettings, more: SurfaceTextureSettings[], createdAt: number, loose = false): WorkplaneShape | null {
  const group = groupedShape(parts);
  if (!group) return null;
  const bundle = canonicalizeShape({
    ...group,
    id: shape.id,
    name: shape.name,
    color: shape.color,
    groupOperation: "bundle",
    surfaceTexture: normalized,
    ...(more.length ? { surfaceTextureLayers: more } : {}),
    locked: false,
    hidden: shape.hidden,
    pinnedSizes: shape.pinnedSizes,
    pinnedSelections: shape.pinnedSelections,
  });
  return carryPreservedShapeMetadata(shape, canonicalizeShape(carryShapePivot(shape, {
    ...bundle,
    edgeTreatmentHistory: [
      ...compactEdgeTreatmentHistory(shape.edgeTreatmentHistory),
      {
        id: createLocalId("edge-history"),
        createdAt,
        feature: {
          kind: "surfaceTexture",
          amount: normalized.depth,
          edgeCount: 0,
          surfaceTexture: normalized,
          ...(loose ? { looseParts: parts.slice(1).flatMap((brick) => brickPlace(parts[0], brick)) } : {}),
        },
        before: cloneWorkplaneShapeSnapshot(shape),
        appliedFrame: edgeTreatmentAppliedFrame(bundle),
      },
    ],
  })));
}

/**
 * A body with every brick a body of its own (Discussion #3023): a bundle of the body as it was and one exact block per
 * brick, carrying the texture as surfacePatternBundle's does. A brick cut to another shape than a rectangle is built by
 * `extrude`: outlines [x, z] pulled up along y. `look` is every brick's. The `plaster` over them is a mesh and comes right
 * after the body: in a 3MF a later part is cut out of the earlier ones it reaches into, so the plaster is cut once by all
 * the bricks; after them it was cut out of each brick on its own, minutes for a house. Null without bricks or plaster, or
 * for a hole.
 */
export async function looseBricksBundle(
  shape: WorkplaneShape,
  bricks: readonly LooseBrick[],
  settings: SurfaceTextureSettings,
  look: { color: string; name: string },
  plaster: { positions: ArrayLike<number>; color: string; name: string } | null,
  extrude: (outline: [number, number][][], height: number) => Promise<WorkplaneShape>,
  createdAt = Date.now(),
): Promise<WorkplaneShape | null> {
  if ((!bricks.length && !plaster) || shape.hole) return null;
  const parts = [bodyAsPart(shape)];
  if (plaster) parts.push(canonicalizeShape({ id: createLocalId("mesh"), name: plaster.name, kind: "mesh", color: plaster.color, rotation: 0, rotationX: 0, rotationZ: 0, ...placedMesh(plaster.positions), locked: false, hidden: false }));
  const turned = (x: readonly number[], y: readonly number[], z: readonly number[]) => rotationPatchFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)),
  ));
  for (const { center: [x, y, z], u, v, n, size: [width, height, depth], outline } of bricks) {
    const own = { ...look, x, z, locked: false, hidden: false };
    if (outline) {
      // Pulled up its own y, which looks out of the wall; its z then runs down the wall.
      const built = await extrude(outline.map((ring) => ring.map(([a, b]): [number, number] => [a, -b])), depth);
      parts.push(canonicalizeShape({ ...built, ...own, id: createLocalId("mesh"), elevation: y - built.height / 2, ...turned(u, n, v.map((value) => -value)) }));
    } else {
      parts.push(canonicalizeShape({ ...own, id: createLocalId("box"), kind: "box", size: Math.max(width, depth), width, height, depth, elevation: y - height / 2, ...turned(u, v, n) }));
    }
  }
  return texturedBundle(shape, parts, normalizeSurfaceTexture({ ...settings, exceptFaces: [], exceptRegions: [] }), [], createdAt, true);
}

/** The pattern part of such a bundle (its second part), or null. */
export function surfacePatternPartOf(shape: WorkplaneShape | null | undefined) {
  return isSurfacePatternBundle(shape) ? shape!.groupedShapes![1] ?? null : null;
}

/**
 * The body a texture makes, from the panel or an assistant: the textured mesh - or, with the pattern as a part of its
 * own, the bundle of the body and its pattern, the pattern in the colour the settings ask for, else the one the pattern
 * had (`previous`, the shape textured before), else the one chosen last or one that stands out against the body. A
 * pattern part the settings ask for but cannot have (layers going different ways, a hole) leaves the textured mesh.
 * Null when the texture left nothing.
 */
export function surfaceTextureResultShape(
  source: WorkplaneShape,
  previous: WorkplaneShape | null,
  outcome: SurfaceTextureOutcome,
  settings: SurfaceTextureSettings,
  layers: readonly SurfaceTextureSettings[],
  patternName: string,
  createdAt = Date.now(),
): WorkplaneShape | null {
  if (outcome.stats.nothing) return null;
  if (outcome.part && surfacePatternPartWay(settings, layers)) {
    const color = settings.patternColor || looseBrickColors(previous).brick || surfacePatternColor(settings, source.color);
    const bundle = surfacePatternBundle(source, outcome.positions, outcome.part, settings, { color, patternName }, createdAt, layers, outcome.under);
    if (bundle) return bundle;
  }
  return surfaceTexturedShape(source, outcome.positions, settings, createdAt, layers);
}

let worker: Worker | null = null;
let workerDisabled = false;
let workerHeardFrom = false;
let requestCounter = 0;
const pending = new Map<number, { resolve: (outcome: SurfaceTextureOutcome) => void; reject: (error: Error) => void; timer: number }>();

/** How long a texture may take before the editor gives up on it. */
const SURFACE_TEXTURE_TIMEOUT_MS = 120_000;

function ensureWorker() {
  if (worker) return worker;
  const next = new Worker(new URL("../workers/surfaceTexture.worker.ts", import.meta.url), { type: "module" });
  workerHeardFrom = false;
  const failWorker = () => {
    if (worker !== next) return;
    pending.forEach((entry) => {
      window.clearTimeout(entry.timer);
      entry.reject(new Error("The surface texture worker stopped"));
    });
    pending.clear();
    next.terminate();
    worker = null;
    workerHeardFrom = false;
  };
  next.onmessage = (event: MessageEvent<SurfaceTextureWorkerResponse>) => {
    if (worker !== next) return;
    workerHeardFrom = true;
    if (isBuildMessage(event.data)) {
      reportWorkerBuild(event.data);
      if (buildsDiffer(BUILD_ID, event.data.build)) {
        workerDisabled = true;
        failWorker();
      }
      return;
    }
    const entry = pending.get(event.data.requestId);
    if (!entry) return;
    window.clearTimeout(entry.timer);
    pending.delete(event.data.requestId);
    if ("error" in event.data) entry.reject(new Error(event.data.error));
    else entry.resolve({ positions: event.data.positions, stats: event.data.stats, fill: event.data.fill, part: event.data.part, under: event.data.under });
  };
  next.onerror = (event) => {
    event?.preventDefault?.();
    if (worker !== next) return;
    if (!workerHeardFrom) {
      workerDisabled = true;
      if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
        window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT, { detail: "surfaceTexture worker failed to start" }));
      }
    }
    failWorker();
  };
  next.onmessageerror = failWorker;
  worker = next;
  return next;
}

/** Terminates the surface texture worker when no job is pending so its cached images are freed. */
export function releaseIdleSurfaceTextureWorker() {
  if (pending.size > 0 || !worker) return false;
  worker.terminate();
  worker = null;
  workerHeardFrom = false;
  return true;
}

/** Texture a body's triangles on the worker; where none can run, right here. */
export function textureSurfaceOffThread(positions: Float64Array, settings: SurfaceTextureSettings, maxTriangles?: number): Promise<SurfaceTextureOutcome> {
  const onPage = () => {
    try {
      return Promise.resolve(textureSurfacePositions(positions, settings, maxTriangles));
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  };
  if (workerDisabled || typeof Worker === "undefined" || typeof window === "undefined") return onPage();
  let target: Worker;
  try {
    target = ensureWorker();
  } catch {
    return onPage();
  }
  const requestId = ++requestCounter;
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(requestId);
      reject(new Error("The surface texture took too long"));
      // The worker is still at it and would keep every later texture waiting behind it until each of them ran out of
      // time as well: it is ended, and the next texture starts a new one. What else it was to do went with it.
      target.terminate();
      if (worker === target) {
        worker = null;
        workerHeardFrom = false;
        pending.forEach((entry) => {
          window.clearTimeout(entry.timer);
          entry.reject(new Error("The surface texture worker stopped"));
        });
        pending.clear();
      }
    }, SURFACE_TEXTURE_TIMEOUT_MS);
    pending.set(requestId, { resolve, reject, timer });
    const request: SurfaceTextureWorkerRequest = { requestId, positions, settings, ...(maxTriangles ? { maxTriangles } : {}) };
    try {
      target.postMessage(request, [positions.buffer]);
    } catch (error) {
      window.clearTimeout(timer);
      pending.delete(requestId);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
