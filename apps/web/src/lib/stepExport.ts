import { flaredHalfExtents } from "@/lib/flaredShapeGeometry";
import type { ManifoldToplevel } from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { TagCable, WorkplaneShape } from "@/types/layerling";
import { normalizeTagCable, tagCableCircle } from "@/lib/tagCable";
import { textLetterOffset } from "@/lib/textGeometry";
import { flushPocketShape, joinedTextEdgePiece, textBackSection, textEdgeExportPieces, textEdgePieceLetters, textFillComponents, textHasFill, type TextEdgePiece } from "@/lib/textFill";
import { textHasEdge } from "@/lib/textEdge";
import { facetedSolid } from "@/lib/facetedSolid";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, wasManifoldFault } from "@/lib/manifoldHandle";
import { isKernelMemoryFault, kernelFaultError } from "@/lib/kernelFault";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { quickVolume } from "@/lib/cadQuickVolume";
import { preservesEdgeTreatmentSize, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import { cadBrepTransformForShape } from "@/lib/cadBakeMetadata";
import { torusSolid } from "@/lib/cadTorus";
import { boxFrameSolid } from "@/lib/cadBoxFrame";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { dropOcctKernel, loadBrepWithOcct, occtKernel, type Brep, type BrepSolid } from "@/lib/brepKernel";
import { energyChainPartSolid } from "@/lib/energyChainSolid";
import { asDesignedRound, cadModifierEnclosureForShape, cadModifierGridfinityForShape, cadModifierHelicalGearForShape, cadModifierHirthForShape, cadModifierEnergyChainForShape, cadModifierProfileForShape, cadModifierSpringForShape, cadModifierThreadForShape, textGlyphProfiles } from "@/lib/cadProfileExtrusion";
import { threadPartSolid } from "@/lib/threadSolid";
import { springPartSolid } from "@/lib/springSolid";
import { helicalGearPartSolid } from "@/lib/gearSolid";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { hirthPartSolid } from "@/lib/hirthSolid";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { hingeWorldParts } from "@/lib/hingeParts";
import { expandBundles, exportBundleDeformSourceOf, exportBundleOriginOf, exportBundleScopeOf, groupOpensAsDrawn, keptWholeForItsDeform, meshMeasures, openedPartDeviation, openedPartLiesElsewhere, restoreGroupedChildren, splitBoreTube, stretchIsEven, type ExportBundleTransform } from "@/lib/editorBooleans";
import { exportColorKey } from "@/lib/exportColors";
import { shapeFlare } from "@/lib/shapeFlare";
import { groupShowsPartColors, multicolorIsFromPaint } from "@/lib/groupColors";
import { groupIsResized, localGroupBounds, meshForShape } from "@/lib/editorMeshCore";
import { groupedContentScale } from "@/lib/groupScale";
import { shapeDrillPointAngle, shapeDrillPointLength } from "@/lib/drillPoint";
import {
  classifyStepSource as classifyStepSourceBase,
  EXACT_KINDS,
  exactBoxFramePart,
  exactTorusPart,
  SIZE_EPS,
  stepSourceForShape,
  type StepSource,
} from "@/lib/stepSource";
export { stepSourceForShape, type StepSource };
import { normalizeHexColor } from "@/lib/coloredImport";
import { exactMeshFreeformShare, exactSolidFromMesh } from "@/lib/cadMeshExact";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { LOOSE_PLASTER_NAME } from "@/lib/surfaceTextureLooseBricks";
import { flatMeshSolid, hasFlatSolid } from "@/lib/cadPlanarMesh";
import { fromBrepSafe } from "@/lib/cadBrepSafety";
import { hasHeavyWall } from "@/lib/cadQuickVolume";
import { poleFaceBudget, repairedPoleFacesBrep, type PoleFaceBudget } from "@/lib/stepPoleFaces";
import { bodiesComeBack, bodiesToReadBack, FACET_WAYS, facettedBrep, READ_BACK_BUDGET_MS } from "@/lib/stepReadBack";
import { flushMove } from "@/lib/cadFlushParts";
import { cutHoldsByMesh, hasWrittenOutWall, joinHoldsByMesh, MESH_PROOF_TOTAL_MS, type MeshProof } from "@/lib/stepMeshProof";
import { checkedFuse, checkedHoleCut, cutHoldsWhatItShould, fuzzyCut, fuzzyJoin, joinHoldsAll, quickToShare, withoutOpenedMesh } from "@/lib/cadFuzzyCut";
import { meshFaceComponents, withCavitiesJoined } from "@/lib/meshPartCount";
import { ensureVasePatternMapsForShapes } from "@/lib/vasePatternMaps";

/**
 * Why a body did not go into the STEP file, in a word the editor can say in the user's language
 * (#184): a twist has no exact form yet, a mesh has no CAD source, a hole was left out, or the
 * kernel could not build it.
 */
export type SkipCode = "twist" | "deform" | "mesh" | "freeform" | "meshFailed" | "oval" | "hole" | "holeCut" | "failed" | "noExact";

export type SkippedShape = {
  name: string;
  kind: WorkplaneShape["kind"];
  /** The technical reason, for the console and bug reports. */
  reason: string;
  code: SkipCode;
  /** Only these letters of a text are missing; the rest of it is in the file. Where they cannot be named, how many of its pieces ("1/4"). */
  letters?: string;
};

export type StepExportResult = {
  blob: Blob;
  exportedCount: number;
  skipped: SkippedShape[];
};

/**
 * Nichts im Entwurf laesst sich als B-Rep schreiben - keine Stoerung, sondern
 * eine Aussage ueber den Inhalt. Als eigener Fehlertyp, damit die Oberflaeche
 * dafuer einen erklaerenden Satz in der Sprache des Benutzers zeigen kann
 * statt der englischen Zeile aus dieser Datei.
 */
export class StepExportEmptyError extends Error {
  /** `skipped`: the bodies left out and why, for the message - nothing else tells the user of them. */
  constructor(readonly skipped: SkippedShape[] = []) {
    super("No exportable B-Rep solids in this design");
    this.name = "StepExportEmptyError";
  }
}

function unsupportedReason(): string {
  return "no exact B-Rep mapping";
}

function classifyStepSource(shape: WorkplaneShape, rethrowMemoryFault: boolean): StepSource {
  return classifyStepSourceBase(shape, rethrowMemoryFault ? throwIfKernelBroken : undefined);
}

// Layerling composes rotation as a THREE Euler in "XYZ" order, so the world
// matrix is Rx·Ry·Rz. Re-applying the same rotations about world axes through
// the origin (Z, then Y, then X) reproduces that product before the shape is
// translated off-origin. Circular cylinders/cones ignore yaw, matching the
// editor's meshYawDegrees so the exported diameter is invariant.
export function shapeYawDegrees(shape: WorkplaneShape): number {
  const round = shape.kind === "cylinder" || shape.kind === "cone";
  const circular = Math.abs(shapeWidth(shape) - shapeDepth(shape)) < SIZE_EPS;
  // Tipped about Z first, the yaw decides where a round body points (meshYawDegrees).
  const tippedAboutZ = Math.abs(shape.rotationZ ?? 0) > 1e-9;
  // A taper or a lean follows the body's own axes, so the yaw stays (meshYawDegrees, #504).
  // A slice of a cylinder has a front and a back: its yaw is the way it points.
  return round && circular && !tippedAboutZ && !shapeHasShapeDeform(shape) && shapeCylinderSlice(shape) === undefined ? 0 : shape.rotation;
}

type BuildOutcome = { solid: BrepSolid; knownNonSpeckSolid?: true; missing?: MissingLetters } | { skip: string };
/** What an otherwise built text lacks: letters the kernel could not build. */
type MissingLetters = { letters: string; reason: string };

// Builds the shape in Layerling's Y-up world frame (Y is the vertical/height
// axis). The caller converts the whole assembly to CAD Z-up afterwards.
function buildExactSolid(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  // A torus is built and placed by the kernel, as the CAD worker does it; its part carries the placement.
  const torus = exactTorusPart(shape);
  if (torus) {
    // OCCT's STEP writer corrupts a revolved circle that crosses the revolution axis (spindle torus, 0 < R < r):
    // whole spindles read back self-intersecting, partial-section spindles drop their wall (0 volume), and hollow
    // spindles come back with the wrong volume. Converting via the identity generalTransform writes exact B-splines;
    // regular ring/horn tori keep their analytic TOROIDAL_SURFACE.
    const isSpindle = torus.majorRadius < torus.minorRadius && torus.majorRadius > torus.minorRadius * 1e-9;
    return buildPlacedBody(brep, torus, (kernel) => {
      const built = torusSolid(kernel, torus.majorRadius, torus.minorRadius, torus.sectionAngle, torus.cavityRadius, torus.ringAngle);
      if (!isSpindle) return built;
      const converted = kernel.generalTransform(built, IDENTITY_CAD_TRANSFORM);
      return kernel.isValid(converted) ? converted : built;
    }, "torus");
  }
  // An open box frame is built and placed by the kernel, as the CAD worker does it.
  const framed = exactBoxFramePart(shape);
  if (framed?.kind === "box" && framed.frame) {
    const opening = framed.frame;
    return buildPlacedBody(brep, framed, (kernel) => boxFrameSolid(kernel, framed.width, framed.depth, framed.height, opening), "box frame");
  }
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  if (width <= SIZE_EPS || depth <= SIZE_EPS || height <= SIZE_EPS) {
    return { skip: "degenerate dimensions" };
  }

  let solid: BrepSolid;
  switch (shape.kind) {
    case "box": {
      // brep.box maps args to (X, Y, Z); in the Y-up frame that is (width, height, depth).
      solid = brep.box(width, height, depth, { centered: true });
      break;
    }
    case "sphere": {
      const rx = width / 2;
      const ry = height / 2;
      const rz = depth / 2;
      const uniform = Math.abs(rx - ry) < SIZE_EPS && Math.abs(ry - rz) < SIZE_EPS;
      solid = uniform ? brep.sphere(rx) : brep.ellipsoid(rx, ry, rz);
      break;
    }
    case "cylinder": {
      if (Math.abs(width - depth) >= SIZE_EPS) {
        return { skip: "elliptical base is not an exact OCCT primitive" };
      }
      solid = brep.cylinder(width / 2, height, { axis: [0, 1, 0], centered: true });
      break;
    }
    case "cone": {
      if (Math.abs(width - depth) >= SIZE_EPS) {
        return { skip: "elliptical base is not an exact OCCT primitive" };
      }
      // Honor the resized footprint (width) while keeping the shape's own
      // top/base radius ratio, so a truncated cone stays truncated after resize.
      // Without a base radius of its own the top radius is the one drawn, in millimetres (cadBakeMetadata.ts).
      // A base radius of 0 is a cone on its tip, as it is drawn; taken as "none" it went out as a full cylinder.
      const baseRadius = shape.baseRadius === 0 ? 0 : width / 2;
      const topRadius = Math.max(0, shape.baseRadius ? baseRadius * ((shape.topRadius ?? 0) / shape.baseRadius) : (shape.topRadius ?? 0));
      if (!(baseRadius > SIZE_EPS || topRadius > SIZE_EPS)) {
        return { skip: "cone has zero radius" };
      }
      // Mirrored top to bottom the cone stands on its small end, as the editor draws it: built along the axis the
      // other way round. A box, a ball and a round cylinder are the same mirrored, and so is a cone left to right.
      // The kernel refuses a cone of two equal radii: that one is a cylinder.
      solid = Math.abs(baseRadius - topRadius) < SIZE_EPS
        ? brep.cylinder(baseRadius, height, { axis: [0, 1, 0], centered: true })
        : brep.cone(baseRadius, topRadius, height, { axis: [0, shape.mirrorY ? -1 : 1, 0], centered: true });
      break;
    }
    default:
      return { skip: "no exact B-Rep mapping" };
  }

  const rotZ = shape.rotationZ ?? 0;
  const rotY = shapeYawDegrees(shape);
  const rotX = shape.rotationX ?? 0;
  if (rotZ) solid = brep.rotate(solid, rotZ, { axis: [0, 0, 1] });
  if (rotY) solid = brep.rotate(solid, rotY, { axis: [0, 1, 0] });
  if (rotX) solid = brep.rotate(solid, rotX, { axis: [1, 0, 0] });

  const center: [number, number, number] = [shape.x, (shape.elevation ?? 0) + height / 2, shape.z];
  solid = brep.translate(solid, center);
  return { solid };
}

// +90° about world X maps Layerling +Y (up) to CAD +Z (up) so the file opens
// upright in FreeCAD/SolidWorks instead of lying on its side.
// brep.rotate uses cos(pi/2) ~= 6.12e-17 with a deep copy, which can turn a valid solid
// with a heavy written-out B-spline wall invalid; exact [1,0,0,0, 0,0,-1,0, 0,1,0,0] keeps it valid.
const CAD_Z_UP_TRANSFORM = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0];

function toCadZUp(brep: Brep, solid: BrepSolid): BrepSolid {
  const body = kernelBodyOf(solid);
  if (body) {
    let text: string | null = null;
    let mark: number | null = null;
    try {
      if (typeof body.kernel.subShapeCount === "function" && hasWrittenOutWall(body.kernel, [body.id])) {
        mark = body.kernel.checkpoint();
        const turned = body.kernel.transform(body.id, CAD_Z_UP_TRANSFORM);
        if (body.kernel.isValid(turned) || (!body.kernel.isValid(body.id) && body.kernel.subShapeCount(turned, "face") > 0)) {
          text = body.kernel.toBREP(turned);
        }
      }
    } catch (error) {
      throwIfKernelBroken(error);
    } finally {
      if (mark !== null && occtKernel() === body.kernel) releaseKernelSince(body.kernel, mark);
    }
    if (text !== null) {
      const restored = orThrowBroken(brep.fromBREP(text));
      if (restored.ok) return restored.value as unknown as BrepSolid;
    }
  }
  return brep.rotate(solid, 90, { axis: [1, 0, 0] });
}

function cosSinDegrees(degrees: number): [number, number] {
  const norm = ((degrees % 360) + 360) % 360;
  if (Math.abs(norm) < 1e-12 || Math.abs(norm - 360) < 1e-12) return [1, 0];
  if (Math.abs(norm - 90) < 1e-12) return [0, 1];
  if (Math.abs(norm - 180) < 1e-12) return [-1, 0];
  if (Math.abs(norm - 270) < 1e-12) return [0, -1];
  const rad = (degrees * Math.PI) / 180;
  return [Math.cos(rad), Math.sin(rad)];
}

function mulAffine3x4(a: readonly number[], b: readonly number[]): number[] {
  return [
    a[0] * b[0] + a[1] * b[4] + a[2] * b[8],
    a[0] * b[1] + a[1] * b[5] + a[2] * b[9],
    a[0] * b[2] + a[1] * b[6] + a[2] * b[10],
    a[0] * b[3] + a[1] * b[7] + a[2] * b[11] + a[3],
    a[4] * b[0] + a[5] * b[4] + a[6] * b[8],
    a[4] * b[1] + a[5] * b[5] + a[6] * b[9],
    a[4] * b[2] + a[5] * b[6] + a[6] * b[10],
    a[4] * b[3] + a[5] * b[7] + a[6] * b[11] + a[7],
    a[8] * b[0] + a[9] * b[4] + a[10] * b[8],
    a[8] * b[1] + a[9] * b[5] + a[10] * b[9],
    a[8] * b[2] + a[9] * b[6] + a[10] * b[10],
    a[8] * b[3] + a[9] * b[7] + a[10] * b[11] + a[11],
  ];
}

function eulerXYZMatrix3x4(rotZ: number, rotY: number, rotX: number): number[] {
  let m = [...IDENTITY_CAD_TRANSFORM];
  if (rotZ) {
    const [c, s] = cosSinDegrees(rotZ);
    m = mulAffine3x4([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0], m);
  }
  if (rotY) {
    const [c, s] = cosSinDegrees(rotY);
    m = mulAffine3x4([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0], m);
  }
  if (rotX) {
    const [c, s] = cosSinDegrees(rotX);
    m = mulAffine3x4([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0], m);
  }
  return m;
}

/**
 * Places a heavy-walled solid (degree-14 offset wall with thousands of poles) through its
 * non-uniform scale, mirroring, rotation, and world translation without brep.applyMatrix (which
 * bypasses generalTransformPreservingHeavyWalls, taking 10-40 s and corrupting the walls on STEP
 * read-back) and without stacking TopLoc_Location wrappers from brep.translate/brep.rotate.
 * Step 1 applies the axis-aligned scale/mirror (plus final translation when unrotated) through
 * applyCadTransform so sewAndSolidify runs without oblique rotation jitter; Step 2 applies any
 * proper rigid rotation + world translation in one kernel.transform call.
 * Returns null for ordinary bodies (no heavy wall) or on non-memory error so callers keep their
 * exact brep.* path.
 */
function placeNonUniformHeavyWall(
  brep: Brep,
  solid: BrepSolid,
  shape: WorkplaneShape,
  stretch: readonly [number, number, number],
): BrepSolid | null {
  const body = kernelBodyOf(solid);
  if (!body) return null;
  let text: string | null = null;
  let mark: number | null = null;
  try {
    if (typeof body.kernel.subShapeCount !== "function" || !hasWrittenOutWall(body.kernel, [body.id])) return null;
    const [sx, sy, sz] = stretch;
    const h = shape.height;
    const mx = shape.mirrorX ? -1 : 1;
    const my = shape.mirrorY ? -1 : 1;
    const mz = shape.mirrorZ ? -1 : 1;
    const rotZ = shape.rotationZ ?? 0;
    const rotY = shapeYawDegrees(shape);
    const rotX = shape.rotationX ?? 0;
    const tx = shape.x;
    const ty = (shape.elevation ?? 0) + h / 2;
    const tz = shape.z;

    mark = body.kernel.checkpoint();
    let placed: ShapeHandle;
    if (!rotZ && !rotY && !rotX) {
      const axisAligned = [
        mx * sx, 0, 0, tx,
        0, my * sy, 0, ty - (my * h) / 2,
        0, 0, mz * sz, tz,
      ];
      placed = applyCadTransform(body.kernel, body.id, axisAligned);
    } else {
      const axisAligned = [
        mx * sx, 0, 0, 0,
        0, my * sy, 0, (-my * h) / 2,
        0, 0, mz * sz, 0,
      ];
      const scaled = applyCadTransform(body.kernel, body.id, axisAligned);
      const rigid = eulerXYZMatrix3x4(rotZ, rotY, rotX);
      rigid[3] += tx;
      rigid[7] += ty;
      rigid[11] += tz;
      placed = body.kernel.transform(scaled, rigid);
    }
    if (body.kernel.subShapeCount(placed, "face") > 0) text = body.kernel.toBREP(placed);
  } catch (error) {
    throwIfKernelBroken(error);
  } finally {
    if (mark !== null && occtKernel() === body.kernel) releaseKernelSince(body.kernel, mark);
  }
  if (text === null) return null;
  const restored = orThrowBroken(brep.fromBREP(text));
  return restored.ok ? (restored.value as unknown as BrepSolid) : null;
}

/**
 * Rotates a body around world Z, Y, X using an exact 3x4 matrix (exact 0/±1 on quarter turns) when
 * it holds a heavy written-out wall and kernel.transform keeps it valid, avoiding brep.rotate's
 * cos(pi/2) ~= 6.12e-17 drift on 90°/180° X turns. Ordinary bodies go straight to brep.rotate.
 */
function rotateBodyXYZ(brep: Brep, solid: BrepSolid, rotZ: number, rotY: number, rotX: number): BrepSolid {
  if (!rotZ && !rotY && !rotX) return solid;
  const body = kernelBodyOf(solid);
  if (body) {
    let text: string | null = null;
    let mark: number | null = null;
    try {
      if (typeof body.kernel.subShapeCount === "function" && hasWrittenOutWall(body.kernel, [body.id])) {
        mark = body.kernel.checkpoint();
        const turned = body.kernel.transform(body.id, eulerXYZMatrix3x4(rotZ, rotY, rotX));
        if (body.kernel.isValid(turned)) text = body.kernel.toBREP(turned);
      }
    } catch (error) {
      throwIfKernelBroken(error);
    } finally {
      if (mark !== null && occtKernel() === body.kernel) releaseKernelSince(body.kernel, mark);
    }
    if (text !== null) {
      const restored = orThrowBroken(brep.fromBREP(text));
      if (restored.ok) return restored.value as unknown as BrepSolid;
    }
  }
  let out = solid;
  if (rotZ) out = brep.rotate(out, rotZ, { axis: [0, 0, 1] });
  if (rotY) out = brep.rotate(out, rotY, { axis: [0, 1, 0] });
  if (rotX) out = brep.rotate(out, rotX, { axis: [1, 0, 0] });
  return out;
}

// Place a STEP-imported body (stored in its normalized local frame: x/z-centred,
// y in [0, baseHeight], Y-up) into world space, reproducing the editor's
// transformMesh exactly. Built from rigid kernel ops (rotate/translate/uniform
// scale) which preserve analytic surfaces and the original geometry losslessly;
// only genuinely non-uniform resize falls back to applyMatrix, which validly
// turns the affected primitives into B-splines. The shared toCadZUp applies the
// final Y-up→Z-up flip afterwards, as for primitives.
async function buildImportedBody(brep: Brep, shape: WorkplaneShape, cache?: Map<string, BrepSolid | null>): Promise<BuildOutcome> {
  const mesh = shape.importedMesh;
  if (!mesh?.brepStep) {
    return { skip: "imported mesh has no B-Rep source; re-import as STEP to round-trip" };
  }
  let body: BrepSolid | null;
  if (cache && cache.has(mesh.brepStep)) {
    body = cache.get(mesh.brepStep)!;
  } else {
    const imported = orThrowBroken(await brep.importSTEP(new Blob([mesh.brepStep])));
    body = imported.ok ? imported.value as unknown as BrepSolid : null;
    if (cache) cache.set(mesh.brepStep, body);
  }
  if (!body) {
    return { skip: "stored B-Rep failed to re-import" };
  }

  const h = shape.height;
  const sx = shapeWidth(shape) / Math.max(0.001, mesh.baseWidth);
  const sy = h / Math.max(0.001, mesh.baseHeight);
  const sz = shapeDepth(shape) / Math.max(0.001, mesh.baseDepth);

  // At its own size or scaled evenly as well: moved and turned one step after the other, such a wall comes back from the file invalid.
  const placed = placeNonUniformHeavyWall(brep, body, shape, [sx, sy, sz]);
  if (placed) return { solid: placed };
  if (Math.abs(sx - sy) < 1e-6 && Math.abs(sy - sz) < 1e-6) {
    if (Math.abs(sx - 1) > 1e-6) body = brep.scale(body, sx);
  } else {
    const scaled = orThrowBroken(brep.applyMatrix(body, { linear: [sx, 0, 0, 0, sy, 0, 0, 0, sz], translation: [0, 0, 0] }));
    if (!scaled.ok) {
      return { skip: `non-uniform scale failed: ${String(scaled.error.message ?? scaled.error)}` };
    }
    body = scaled.value as unknown as BrepSolid;
  }

  body = brep.translate(body, [0, -h / 2, 0]);
  if (shape.mirrorX) body = brep.mirror(body, { normal: [1, 0, 0] });
  if (shape.mirrorY) body = brep.mirror(body, { normal: [0, 1, 0] });
  if (shape.mirrorZ) body = brep.mirror(body, { normal: [0, 0, 1] });
  body = rotateBodyXYZ(brep, body, shape.rotationZ ?? 0, shapeYawDegrees(shape), shape.rotationX ?? 0);
  body = brep.translate(body, [shape.x, (shape.elevation ?? 0) + h / 2, shape.z]);
  return { solid: body };
}

/**
 * Ein Koerper, dessen genaue Geometrie schon neben ihm liegt.
 *
 * Sobald an einem Koerper Kanten verrundet oder gefast wurden, ist er kein
 * Quader mehr, sondern ein Netz - die Form aus Breite, Tiefe und Hoehe neu zu
 * bauen wuerde die Verrundung verlieren. Der CAD-Dienst legt aber bei jeder
 * Bearbeitung das Ergebnis als B-Rep in `cadBrep` ab, und genau das gehoert in
 * die STEP-Datei. `cadBrepTransformForShape` liefert die Lage, die der Koerper
 * seit dieser Aufnahme bekommen hat - dieselbe Rechnung, mit der der Arbeiter
 * die Form spaeter wieder aufbaut.
 */
function buildBakedBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const stored = shape.cadBrep;
  if (!stored) return { skip: unsupportedReason() };

  // Placed with the kernel as the CAD worker places it: brepjs' applyMatrix always takes the
  // general transform, and a body that was only moved went out with every face a B-spline.
  return buildPlacedBody(brep, { transform: cadBrepTransformForShape(shape) }, (kernel) => fromBrepSafe(kernel, stored), "stored B-Rep");
}

/**
 * Ein Koerper aus seinem Umriss: derselbe exakte Koerper, den das
 * Kantenwerkzeug bekommt (Linien, Boegen, ebene Deckel, gedrehte Schnitte),
 * hier in die Weltlage gestellt und als B-Rep an brepjs uebergeben.
 */
function buildProfileBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  // Round shapes go out round, as they always have, whatever their side count.
  const part = cadModifierProfileForShape(asDesignedRound(shape), { designedRound: true });
  // A stretched placement (an oval dome or cone) takes the general transform there.
  return buildPlacedBody(brep, part, (kernel) => profileExtrusionSolid(kernel, part!, { forStep: true }));
}

/** Lets the kernel's handles go; a handle already released is no reason to lose the export. */
export function releaseKernelHandles(kernel: OcctKernel, handles: Array<ShapeHandle | null>) {
  for (const handle of new Set(handles)) {
    if (handle === null) continue;
    try {
      kernel.release(handle);
    } catch (error) {
      throwIfKernelBroken(error);
      // Already gone.
    }
  }
}

/**
 * A kernel whose WebAssembly memory broke is not tried on with the next body: the export stops with the error and
 * the next one loads a fresh kernel. Any other error only leaves this body out. Manifold's memory giving out, while it
 * makes a text's outlines, stops the export too, but the CAD kernel is sound and stays.
 */
function throwIfKernelBroken(error: unknown) {
  if (!isKernelMemoryFault(error)) return;
  if (!wasManifoldFault(error)) dropOcctKernel();
  throw error;
}

/** The same for brepjs calls (importSTEP, clone, cutAll, fuseAll, simplify) that catch the kernel's error and return it in the result. */
function orThrowBroken<T extends { ok: boolean; error?: unknown }>(result: T): T {
  const fault = result.ok ? null : kernelFaultError(result.error);
  if (fault) throwIfKernelBroken(fault);
  return result;
}

/** Lets go of every handle made since `mark`; only a broken kernel stops the export there. */
function releaseKernelSince(kernel: OcctKernel, mark: number) {
  try {
    kernel.releaseSince(mark);
  } catch (error) {
    throwIfKernelBroken(error);
  }
}

const IDENTITY_CAD_TRANSFORM = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/**
 * OpenCascade's STEP writer leaves a Geom_OffsetCurve or Geom_OffsetSurface without the curve it is offset from, so a
 * body built with offsetWire2D (a stroked, widened or inset sketch, a hollowed curved prism, a stroked sketch loft, a
 * curved lid) read back without its walls or with a wrong volume (#2128 saw it for widened text). Only a body that
 * holds such a curve or surface goes through the general transform, with nothing changed, which makes B-splines of
 * them; every other body keeps its planes and cylinders, and the bodies the edge tool works on are not touched.
 */
function hasStepOffsetGeometry(kernel: OcctKernel, shape: ShapeHandle): boolean {
  return kernel.getSubShapes(shape, "edge").some((edge) => kernel.curveType(edge) === "offset")
    || kernel.getSubShapes(shape, "face").some((face) => kernel.surfaceType(face) === "offset");
}

function withoutStepOffsetGeometry(kernel: OcctKernel, shape: ShapeHandle): ShapeHandle {
  if (!hasStepOffsetGeometry(kernel, shape)) return shape;
  const converted = kernel.generalTransform(shape, IDENTITY_CAD_TRANSFORM);
  return kernel.isValid(converted) ? converted : shape;
}

/** Determinant of the linear 3x3 part of a row-major 3x4 CAD transform matrix. */
function transformDeterminant3x4(t: readonly number[]): number {
  return t[0] * (t[5] * t[10] - t[6] * t[9]) - t[1] * (t[4] * t[10] - t[6] * t[8]) + t[2] * (t[4] * t[9] - t[5] * t[8]);
}

/** A part's exact body in its own frame, placed and handed over as the CAD worker does. */
function buildPlacedBody(brep: Brep, part: { transform?: number[] } | null, build: (kernel: OcctKernel) => ShapeHandle, what = "exact body"): BuildOutcome {
  const kernel = occtKernel();
  if (!kernel || !part) return { skip: unsupportedReason() };
  // The kernel is kept for the whole session, so a lost handle stays lost: everything the build makes on the way (a
  // Hirth joint leaves some 600 faces, edges and wires, a screw boss a dozen) goes at the end, whether the build
  // worked or not. The body leaves the kernel as BREP text and is read back only after that, as brepjs keeps its
  // shapes in the same kernel and the release would take the read-back body along.
  const mark = kernel.checkpoint();
  let text: string;
  try {
    const local = build(kernel);
    const placed = withoutStepOffsetGeometry(kernel, applyCadTransform(kernel, local, part.transform));
    text = kernel.toBREP(placed);
  } catch (error) {
    throwIfKernelBroken(error);
    return { skip: `${what} could not be built: ${error instanceof Error ? error.message : String(error)}` };
  } finally {
    if (occtKernel() === kernel) releaseKernelSince(kernel, mark);
  }
  try {
    const restored = brep.fromBREP(text);
    if (!restored.ok) return { skip: `${what} failed to load: ${String(restored.error.message ?? restored.error)}` };
    return { solid: restored.value as unknown as BrepSolid };
  } catch (error) {
    throwIfKernelBroken(error);
    return { skip: `${what} failed to load: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** All meshes of one export are made exact within this time, so a design full of scans still gets its file. */
const EXACT_EXPORT_BUDGET_MS = 60_000;
/** One mesh at most this long, so one hard mesh leaves time for the others. */
const EXACT_EXPORT_MESH_BUDGET_MS = 20_000;
/** A denser mesh is left out: Make exact in the editor takes up to 400,000 triangles with more time. */
const EXACT_EXPORT_TRIANGLE_LIMIT = 200_000;
/** Corners of a mesh this close are one, when its loose pieces are told apart: as fine as Make exact welds them. */
const MESH_PIECE_TOLERANCE = 1e-4;
const FREEFORM_REASON = "mostly free-form mesh";
const MESH_NOT_EXACT_REASON = "mesh not made exact";

type CachedEnergyChainSolid = { handle: ShapeHandle; hasOffset: boolean; volume: number };

/**
 * A round part or hole of a cut group: how much of its volume its drawn mesh is off by, as it goes into the file as true
 * curves and is drawn with the sides it is set to (an eight-sided cylinder lacks a tenth), its volume and half its size.
 */
type RoundPart = { share: number; volume: number; reach: number };

export type ExactExportBudget = {
  until: number;
  importedStepCache?: Map<string, BrepSolid | null>;
  energyChainCache?: Map<string, CachedEnergyChainSolid | { skip: string }>;
  /** Memoizes openedPartDiffers per (group, part) within one export. */
  differsCache?: WeakMap<WorkplaneShape, WeakMap<WorkplaneShape, boolean>>;
  /** Deformed bundles already reported as skipped during this export (deduplicates parts of one bundle without merging distinct bundles that share a name). */
  reportedDeformSources?: WeakSet<WorkplaneShape>;
  /** The time left for looking at cuts and joins by their meshes (stepMeshProof); unset, none is looked at. */
  proof?: MeshProof;
  /** How the cut group being built takes the stretch of what it holds (buildOpenableGroupScope); unset outside of one. */
  stretching?: { whole: boolean; parts: number; /** Cut the holes one after another. */ oneByOne: boolean; /** Some cut was too large to be measured. */ unmeasured: boolean; /** What went into the cut with a face that is not flat. */ round: RoundPart[] };
};

/**
 * One closed piece of a mesh made exact or, where that comes to nothing or runs out of time (a plate with raised
 * letters), a solid of its flat faces (flatMeshSolid). A mostly free-form one throws, as from exactSolidFromMesh.
 */
function exactOrFlatSolid(kernel: OcctKernel, positions: Float64Array, corners: Uint32Array, budgetMs: number, until: number, keepRound = false): ShapeHandle | null {
  const startedAt = performance.now();
  const exactly = (flatElsewhere: boolean) => {
    const left = budgetMs - (performance.now() - startedAt);
    if (left <= 0) return null;
    return exactSolidFromMesh(kernel, positions, corners, { budgetMs: left, refuseFreeform: true, freeNumbers: true, maxTriangles: EXACT_EXPORT_TRIANGLE_LIMIT, flatElsewhere })?.solid ?? null;
  };
  // What is round stays round or is not made: null once every round face had to be given up.
  if (keepRound) return exactly(true);
  // Asked before, so that a mesh with no such way is looked at once, with all its time.
  if (!hasFlatSolid(positions, corners)) return exactly(false);
  let failure: unknown = null;
  try {
    const exact = exactly(true);
    if (exact !== null) return exact;
  } catch (error) {
    throwIfKernelBroken(error);
    if (exactMeshFreeformShare(error instanceof Error ? error.message : String(error)) !== null) throw error;
    failure = error;
  }
  const flat = performance.now() < until ? flatMeshSolid(kernel, positions, corners) : null;
  if (flat !== null) return flat;
  if (failure !== null) throw failure;
  // The flat faces did not close: from its triangles, as long as the time lasts.
  return exactly(false);
}

/**
 * One piece of the plaster over loose bricks: ragged outlines pulled straight out of flat walls, so nothing in it is
 * round to be looked for, which took longer than an export has on a wall of 120 mm. Null where it does not close or
 * has not the volume of its mesh; it then goes the way of any other mesh.
 */
function plasterPieceSolid(kernel: OcctKernel, positions: Float64Array, corners: Uint32Array): ShapeHandle | null {
  // facetedSolid finds the next triangle by the number of a corner, so each spot has to have one number only.
  const { ids, first } = weldFlatOnGrid(positions, MESH_PIECE_TOLERANCE);
  const spots = Array.from(first).flatMap((corner) => [positions[corner * 3], positions[corner * 3 + 1], positions[corner * 3 + 2]]);
  try {
    return facetedSolid(kernel, spots, Array.from(corners, (corner) => ids[corner]), true);
  } catch (error) {
    throwIfKernelBroken(error);
    return null;
  }
}

/**
 * An imported mesh (STL, OBJ, 3MF, the mesh of a cut) made exact for the file, as Make exact does in the editor: its
 * planes, cylinders, cones, spheres and tori become real faces (lib/cadMeshExact.ts), or a solid of its flat faces where
 * that fails. A mesh that is mostly free-form stays out, as does one that closes neither way or takes too long.
 */
function buildMeshMadeExact(brep: Brep, shape: WorkplaneShape, budget: ExactExportBudget, keepRound = false): BuildOutcome {
  const kernel = occtKernel();
  if (!kernel) return { skip: `${MESH_NOT_EXACT_REASON}: the CAD kernel is not loaded` };
  const left = budget.until - performance.now();
  if (left < 2000) return { skip: `${MESH_NOT_EXACT_REASON}: no time left in this export` };
  const mesh = meshForShape(shape);
  if (mesh.faces.length > EXACT_EXPORT_TRIANGLE_LIMIT) return { skip: `${MESH_NOT_EXACT_REASON}: ${mesh.faces.length} triangles, more than ${EXACT_EXPORT_TRIANGLE_LIMIT}` };
  const positions = new Float64Array(mesh.vertices.length * 3);
  mesh.vertices.forEach((vertex, index) => positions.set(vertex, index * 3));
  const indices = new Uint32Array(mesh.faces.length * 3);
  mesh.faces.forEach((face, index) => indices.set(face, index * 3));
  // One mesh can hold several bodies (the four corner posts a lid gives a bin, issue #2792), and only one body at a
  // time closes into a solid: each loose piece is made exact on its own, a closed cavity with the body round it.
  const pieces = withCavitiesJoined(mesh, meshFaceComponents(mesh, MESH_PIECE_TOLERANCE), MESH_PIECE_TOLERANCE);
  const until = performance.now() + Math.min(EXACT_EXPORT_MESH_BUDGET_MS, left);
  const handles: ShapeHandle[] = [];
  // Reuse a vertex-index remap array across pieces so each loose piece only passes its own vertices to exactSolidFromMesh
  // instead of re-welding the entire mesh's vertex buffer once per piece.
  const remap = pieces.length > 1 ? new Int32Array(mesh.vertices.length).fill(-1) : null;
  const touched: number[] = [];
  try {
    for (const piece of pieces.length > 1 ? pieces : [null]) {
      const budgetMs = until - performance.now();
      if (budgetMs <= 0) return { skip: `${MESH_NOT_EXACT_REASON}: its ${pieces.length} pieces took too long` };
      let piecePositions: Float64Array = positions;
      let corners: Uint32Array = indices;
      if (piece && remap) {
        corners = new Uint32Array(piece.length * 3);
        touched.length = 0;
        let out = 0;
        for (let p = 0; p < piece.length; p += 1) {
          const face = mesh.faces[piece[p]];
          for (let c = 0; c < 3; c += 1) {
            const vi = face[c];
            let local = remap[vi];
            if (local === -1) {
              local = touched.length;
              remap[vi] = local;
              touched.push(vi);
            }
            corners[out++] = local;
          }
        }
        piecePositions = new Float64Array(touched.length * 3);
        for (let i = 0; i < touched.length; i += 1) {
          const vi = touched[i];
          const src = vi * 3;
          const dst = i * 3;
          piecePositions[dst] = positions[src];
          piecePositions[dst + 1] = positions[src + 1];
          piecePositions[dst + 2] = positions[src + 2];
          remap[vi] = -1;
        }
      }
      const solid = (shape.name === LOOSE_PLASTER_NAME && shape.importedMesh?.sourceFormat === "json" ? plasterPieceSolid(kernel, piecePositions, corners) : null)
        ?? exactOrFlatSolid(kernel, piecePositions, corners, budgetMs, budget.until, keepRound);
      if (solid === null) return { skip: `${MESH_NOT_EXACT_REASON}: its faces did not close into a solid` };
      handles.push(solid);
    }
    if (handles.length > 1) handles.push(kernel.makeCompound([...handles]));
    const text = kernel.toBREP(handles[handles.length - 1]);
    const restored = brep.fromBREP(text);
    if (!restored.ok) return { skip: `${MESH_NOT_EXACT_REASON}: ${String(restored.error.message ?? restored.error)}` };
    return { solid: restored.value as unknown as BrepSolid };
  } catch (error) {
    throwIfKernelBroken(error);
    const message = error instanceof Error ? error.message : String(error);
    if (exactMeshFreeformShare(message) !== null) return { skip: FREEFORM_REASON };
    return { skip: `${MESH_NOT_EXACT_REASON}: ${message}` };
  } finally {
    if (occtKernel() === kernel) releaseKernelHandles(kernel, handles);
  }
}

/**
 * The smallest body that goes into a STEP file next to others, in cubic millimetres. A speck of a few thousandths
 * of a cubic millimetre, left over where a cut met a post, is a valid solid of no volume: Fusion 360 crashed on
 * one (#2792), and nothing could print it.
 */
const STEP_BODY_MIN_VOLUME = 0.001;

/** The kernel and its handle of a body, for the questions brepjs has no way to ask or answers with more than was asked. */
function kernelBodyOf(solid: unknown): { kernel: OcctKernel; id: ShapeHandle } | null {
  const kernel = occtKernel();
  const id = (solid as { wrapped?: { id?: unknown } }).wrapped?.id;
  return kernel !== null && typeof id === "number" ? { kernel, id: id as ShapeHandle } : null;
}

/** The volume alone. brepjs's measureVolume works out the centre of mass as well, which takes as long again. Null where the kernel cannot tell. */
function volumeAlone(solid: unknown): number | null {
  const body = kernelBodyOf(solid);
  if (!body) return null;
  try {
    const volume = body.kernel.getVolume(body.id);
    return Number.isFinite(volume) ? Math.abs(volume) : null;
  } catch (error) {
    throwIfKernelBroken(error);
    return null;
  }
}

/** How coarsely a body is meshed to see that it is no speck, in mm. */
const SPECK_MESH_DEFLECTION = 0.1;

/**
 * Whether a rough mesh already shows that a body is far from a speck: closed, and holding more than the mesh can be off by,
 * its area times the deflection. The kernel can take seconds over the exact volume (volumeTakesLong), and
 * milliseconds over such a mesh. False is no answer: the exact volume is asked then. On a copy, as a mesh stays on the body.
 */
function clearlyNoSpeck(solid: unknown): boolean {
  const body = kernelBodyOf(solid);
  if (!body) return false;
  const { kernel, id } = body;
  let copy: ShapeHandle | null = null;
  try {
    copy = kernel.copy(id);
    const { positions, indices } = kernel.tessellate(copy, { linearDeflection: SPECK_MESH_DEFLECTION, angularDeflection: 0.5 });
    const corners = new Map<string, number>();
    const corner = new Uint32Array(positions.length / 3);
    for (let i = 0; i < corner.length; i += 1) {
      const key = `${Math.round(positions[i * 3] * 1e4)},${Math.round(positions[i * 3 + 1] * 1e4)},${Math.round(positions[i * 3 + 2] * 1e4)}`;
      const known = corners.get(key);
      corner[i] = known ?? corners.size;
      if (known === undefined) corners.set(key, corners.size);
    }
    // Every edge walked once each way: closed, and turned one way throughout.
    const edges = new Map<number, number>();
    let volume = 0;
    let area = 0;
    const [ox, oy, oz] = positions;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
      const at = [corner[a], corner[b], corner[c]];
      if (at[0] === at[1] || at[1] === at[2] || at[2] === at[0]) continue;
      for (let side = 0; side < 3; side += 1) {
        const [from, to] = [at[side], at[(side + 1) % 3]];
        const key = Math.min(from, to) * corners.size + Math.max(from, to);
        edges.set(key, (edges.get(key) ?? 0) + (from < to ? 1 : -1));
      }
      const ax = positions[a * 3] - ox, ay = positions[a * 3 + 1] - oy, az = positions[a * 3 + 2] - oz;
      const bx = positions[b * 3] - ox, by = positions[b * 3 + 1] - oy, bz = positions[b * 3 + 2] - oz;
      const cx = positions[c * 3] - ox, cy = positions[c * 3 + 1] - oy, cz = positions[c * 3 + 2] - oz;
      volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
      area += Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
    }
    for (const sum of edges.values()) if (sum !== 0) return false;
    return Math.abs(volume) > 2 * SPECK_MESH_DEFLECTION * area + STEP_BODY_MIN_VOLUME * 10;
  } catch (error) {
    throwIfKernelBroken(error);
    return false;
  } finally {
    if (copy !== null && occtKernel() === kernel) releaseKernelHandles(kernel, [copy]);
  }
}

const ELEMENTARY_SURFACES: ReadonlySet<string> = new Set(["plane", "cylinder", "cone", "sphere", "torus"]);

/**
 * Whether the kernel takes long over the volume of a body: planes beside free-form faces, as in a plate with holes that was
 * stretched unevenly (4 s for four holes). A body of free-form faces alone is measured faster than it is meshed, but for
 * one with a wall written out after an offset (withoutStepOffsetGeometry), which writes its flat faces out as well.
 */
function volumeTakesLong(solid: unknown): boolean {
  const body = kernelBodyOf(solid);
  if (!body) return false;
  const { kernel, id } = body;
  let faces: ShapeHandle[] = [];
  try {
    faces = kernel.getSubShapes(id, "face");
    const kinds = new Set<string>(faces.map((face) => kernel.surfaceType(face)));
    return (kinds.has("plane") && [...kinds].some((kind) => !ELEMENTARY_SURFACES.has(kind))) || hasHeavyWall(kernel, faces);
  } catch (error) {
    throwIfKernelBroken(error);
    return false;
  } finally {
    if (occtKernel() === kernel) releaseKernelHandles(kernel, faces);
  }
}

/**
 * Takes the specks out of one part: those inside a part that holds several solids (it is repacked without them), or
 * the whole part where nothing but specks is in it, which it says by returning true. A shell or a surface is no speck,
 * nor is a volume the kernel cannot tell. The volumes are read from the solids one by one: reading a compound's makes
 * kernel shapes that stay until the file is written.
 */
function dropSpecksFromPart(brep: Brep, part: { shape: Parameters<Brep["measureVolume"]>[0]; knownNonSpeckSolid?: true }): boolean {
  if (part.knownNonSpeckSolid) {
    const kernel = occtKernel();
    const id = (part.shape as { wrapped?: { id?: unknown } }).wrapped?.id;
    if (kernel !== null && typeof id === "number" && kernel.isSolid(id as ShapeHandle)) return false;
  }
  let solids: ReturnType<Brep["getSolids"]> = [];
  let keep: Array<{ wrapped: unknown }> = [part.shape];
  let replaced: typeof part.shape | null = null;
  try {
    const countFaces = (shape: Parameters<Brep["getFaces"]>[0]) => {
      const faces = brep.getFaces(shape);
      for (const face of faces) deleteSolid(face as unknown as BrepSolid);
      return faces.length;
    };
    const kernel = occtKernel();
    const id = (part.shape as { wrapped?: { id?: unknown } }).wrapped?.id;
    solids = brep.getSolids(part.shape);
    if (solids.length === 0) {
      // Several shells read back from a STEP file (an imported surface-model part joined by colour, #2959) come as a
      // compound inside a compound, and the XCAF writer writes no colour for one: put them side by side in one compound.
      if (kernel === null || typeof id !== "number" || kernel.getShapeType(id as ShapeHandle) !== "compound") return false;
      const shells = brep.getShells(part.shape);
      try {
        if (shells.length < 2) return false;
        const looseFaces = countFaces(part.shape) > shells.reduce((sum, shell) => sum + countFaces(shell), 0);
        if (looseFaces) return false;
        const repacked = brep.compound(shells);
        replaced = part.shape;
        part.shape = repacked as typeof part.shape;
        keep = [repacked];
        return false;
      } finally {
        for (const shell of shells) deleteSolid(shell as unknown as BrepSolid);
      }
    }
    const isSpeck = (solid: (typeof solids)[number]) => {
      if (volumeTakesLong(solid) && clearlyNoSpeck(solid)) return false;
      const volume = volumeAlone(solid);
      return volume !== null && volume < STEP_BODY_MIN_VOLUME;
    };
    const kept = solids.filter((solid) => !isSpeck(solid));
    // A boolean cut or fuse returns a compound around its single solid; leaving that wrapper in makes OCCT's XCAF
    // writer emit a 'COMPOUND' product instead of a direct 'SOLID' product for a single-body part.
    const wrappedSingleSolid = kept.length === 1 && solids.length === 1 && kernel !== null && typeof id === "number" && !kernel.isSolid(id as ShapeHandle);
    // Several solids read back from a STEP file (an imported part joined by colour, #2959) come as a compound inside a
    // compound, and the XCAF writer writes no colour for one: they are put side by side in a compound of their own.
    const severalSolids = kept.length > 1 && kernel !== null && typeof id === "number" && kernel.getShapeType(id as ShapeHandle) === "compound";
    if (kept.length === solids.length && !wrappedSingleSolid && !severalSolids) return false;
    // A part with loose shells or faces beside its solids stays whole: the repacked one would have only the solids.
    const looseFaces = countFaces(part.shape) > solids.reduce((sum, solid) => sum + countFaces(solid), 0);
    if (looseFaces) return false;
    if (kept.length === 0) return true;
    const repacked = kept.length === 1 ? kept[0] : brep.compound(kept);
    if (kept.length > 1) replaced = part.shape;
    part.shape = repacked as typeof part.shape;
    keep = [repacked];
    return false;
  } catch (error) {
    throwIfKernelBroken(error);
    return false;
  } finally {
    // What getSolids made goes now, not when the page's garbage collector finds it, but not what the part still is.
    const kept = new Set(keep.map((solid) => solid.wrapped));
    for (const solid of solids) {
      if (!kept.has(solid.wrapped)) deleteSolid(solid as unknown as BrepSolid);
    }
    // The turned copy a compound was made from is the export's own. After its solids: brepjs lets those go with it. A
    // single solid taken out of its wrapper is one of them, so that wrapper stays.
    if (replaced) deleteSolid(replaced as unknown as BrepSolid);
  }
}

/** A thread, rod, screw, nut or tapped hole as its exact body, built and placed as the CAD worker does. */
function buildThreadBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const part = cadModifierThreadForShape(shape);
  return buildPlacedBody(brep, part, (kernel) => threadPartSolid(kernel, part!, { retrySew: true }));
}

/** A spring as its exact body, built and placed as the CAD worker does. */
function buildSpringBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const part = cadModifierSpringForShape(shape);
  return buildPlacedBody(brep, part, (kernel) => springPartSolid(kernel, part!));
}

/** A helical gear as its exact body, built and placed as the CAD worker does. */
function buildHelicalGearBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const part = cadModifierHelicalGearForShape(shape, { anySize: true });
  return buildPlacedBody(brep, part, (kernel) => helicalGearPartSolid(kernel, part!));
}

/** A Hirth joint as its exact body, built and placed as the CAD worker does. */
function buildHirthBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const part = cadModifierHirthForShape(shape);
  return buildPlacedBody(brep, part, (kernel) => hirthPartSolid(kernel, part!));
}

/**
 * An icosahedron: the flat triangles it is drawn and printed with, where they stand, sewn into one solid. Only here, not
 * as a profile of the shape: the edge tool and the cuts would take it from there, and number the edges of saved bodies anew.
 */
function buildIcosahedronBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const mesh = meshForShape(shape);
  const part: CadModifierProfilePart | null = mesh && {
    kind: "polyhedron",
    loops: [],
    height: shape.height,
    faces: mesh.faces.map((face) => face.map((corner) => {
      const [x, y, z] = mesh.vertices[corner];
      return { x, y, z };
    })),
  };
  return buildPlacedBody(brep, part, (kernel) => profileExtrusionSolid(kernel, part!));
}

/** A link, end piece or door of an energy chain as its exact body, built and placed as the CAD worker does. */
function buildEnergyChainBody(brep: Brep, shape: WorkplaneShape, cache?: Map<string, CachedEnergyChainSolid | { skip: string }>): BuildOutcome {
  const part = cadModifierEnergyChainForShape(shape);
  if (!cache) return buildPlacedBody(brep, part, (kernel) => energyChainPartSolid(kernel, part!));
  const kernel = occtKernel();
  if (!kernel || !part) return { skip: unsupportedReason() };
  let cached = cache.get(part.key);
  if (cached === undefined) {
    let local: ShapeHandle | undefined;
    try {
      local = energyChainPartSolid(kernel, part);
      const checkMark = kernel.checkpoint();
      let hasOffset = false;
      let volume = 0;
      try {
        hasOffset = hasStepOffsetGeometry(kernel, local);
        // The volume only lets later steps skip a speck check: a failed reading must not drop the link (0 keeps the check).
        try { volume = kernel.isSolid(local) ? Math.abs(kernel.getVolume(local)) : 0; } catch (error) { throwIfKernelBroken(error); volume = 0; }
      } finally {
        if (occtKernel() === kernel) releaseKernelSince(kernel, checkMark);
      }
      cached = { handle: local, hasOffset, volume };
    } catch (error) {
      throwIfKernelBroken(error);
      // A body built but not cached would outlive the export on the page's kernel.
      if (local !== undefined && occtKernel() === kernel) releaseKernelHandles(kernel, [local]);
      cached = { skip: `exact body could not be built: ${error instanceof Error ? error.message : String(error)}` };
    }
    cache.set(part.key, cached);
  }
  if ("skip" in cached) return cached;
  const mark = kernel.checkpoint();
  let text: string;
  try {
    const placed = applyCadTransform(kernel, cached.handle, part.transform);
    const safe = cached.hasOffset ? withoutStepOffsetGeometry(kernel, placed) : placed;
    text = kernel.toBREP(safe);
  } catch (error) {
    throwIfKernelBroken(error);
    return { skip: `exact body could not be built: ${error instanceof Error ? error.message : String(error)}` };
  } finally {
    if (occtKernel() === kernel) releaseKernelSince(kernel, mark);
  }
  try {
    const restored = brep.fromBREP(text);
    if (!restored.ok) return { skip: `exact body failed to load: ${String(restored.error.message ?? restored.error)}` };
    const det = part.transform ? Math.abs(transformDeterminant3x4(part.transform)) : 1;
    const knownNonSpeckSolid = cached.volume > 0 && Number.isFinite(det) && cached.volume * det >= STEP_BODY_MIN_VOLUME * 10;
    return { solid: restored.value as unknown as BrepSolid, ...(knownNonSpeckSolid ? { knownNonSpeckSolid: true } : {}) };
  } catch (error) {
    throwIfKernelBroken(error);
    return { skip: `exact body failed to load: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** A screw boss, snap-fit or rib as its exact body, built and placed as the CAD worker does; a boss set as a hole is its pocket. */
function buildEnclosureBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const part = cadModifierEnclosureForShape(shape, { forStep: true });
  const built = buildPlacedBody(brep, part, (kernel) => enclosurePartSolid(kernel, part!, { forStep: true }));
  // A tyre at the size its settings give is never a speck, and the kernel takes seconds to measure its tread.
  return part?.kind === "tyre" && !part.stretch && "solid" in built ? { ...built, knownNonSpeckSolid: true } : built;
}

/** A Gridfinity bin or baseplate as its exact body, built and placed as the CAD worker does. */
function buildGridfinityBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const part = cadModifierGridfinityForShape(shape);
  return buildPlacedBody(brep, part, (kernel) => gridfinityPartSolid(kernel, part!));
}

/**
 * The hinge as the boxes, cylinders, tubes and cones it is made of, fused, its screw holes cut out: two bodies that turn
 * against each other. Each knuckle of the cone hinge's B has its recesses cut first, before the cones in them are added,
 * and each of the snap hinge's clips its opening, before the pin in it is.
 */
function buildHingeBodyParts(brep: Brep, shape: WorkplaneShape, options?: { raisedBoreInset?: number }): BuildOutcome {
  const solids: BrepSolid[] = [];
  const holes: BrepSolid[] = [];
  const knuckles = new Map<number, { solids: BrepSolid[]; holes: BrepSolid[] }>();
  for (const part of hingeWorldParts(shape, options)) {
    const source = classifyStepSource(part, true);
    const built = source === "primitive" ? buildExactSolid(brep, part) : source === "profile" ? buildProfileBody(brep, part) : { skip: `its ${part.kind} part has no exact body` };
    if ("skip" in built) return built;
    const own = part.knuckle === undefined ? { solids, holes } : knuckles.get(part.knuckle) ?? { solids: [], holes: [] };
    if (part.knuckle !== undefined) knuckles.set(part.knuckle, own);
    (part.hole ? own.holes : own.solids).push(built.solid);
  }
  for (const knuckle of knuckles.values()) {
    const joined = fuseBodies(brep, knuckle.solids);
    if (!joined) return { skip: "a knuckle of the hinge could not be joined" };
    const cut = cutBodies(brep, joined, knuckle.holes);
    if (!cut) return { skip: "the hinge's recesses could not be cut" };
    solids.push(cut);
  }
  const fused = fuseBodies(brep, solids);
  if (!fused) return { skip: "the hinge's parts could not be joined" };
  if (holes.length === 0) return { solid: fused };
  const cut = cutBodies(brep, fused, holes);
  return cut ? { solid: cut } : { skip: "the hinge's screw holes could not be cut" };
}

function buildHingeBody(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  if (shape.hingeLeafStyle === "raised" && (shape.hingeAngle ?? 0) !== 0) {
    const inset = buildHingeBodyParts(brep, shape, { raisedBoreInset: 0.05 });
    if (!("skip" in inset) && isSound(inset.solid)) return inset;
  }
  return buildHingeBodyParts(brep, shape);
}

/**
 * A raised text of several letters as its exact body (#1337): each letter (or each loose piece of a filled text) built
 * from the font's own curves, as the edge tool gets them, and fused into one. A text of one letter already goes as a
 * profile. Null when the text has no exact outline: a bevel, a rounded top edge, a taper or twist, or fonts that are not
 * loaded - where the export runs, they are (exportShapesToStepOffThread keeps a text on the page).
 */
function buildTextBody(brep: Brep, shape: WorkplaneShape, budget: ExactExportBudget): BuildOutcome | null {
  if (shape.kind !== "text") return null;
  const emptyFillSkip = (): BuildOutcome | null => {
    if (!textHasFill(shape)) return null;
    const runtime = loadedManifoldRuntime();
    return runtime && !textFillComponents(runtime, shape) ? { skip: "nothing is left of this text" } : null;
  };
  // A pocket or back text leaves the letter edge off (textFill).
  if (textHasEdge(shape) && !shape.textFlush?.pocket && !shape.textBack) {
    return buildEdgedTextBody(brep, shape, budget) ?? emptyFillSkip();
  }
  const glyphs = textGlyphProfiles(shape, { uncut: true });
  if (!glyphs?.length || glyphs.some((glyph) => !glyph.profile)) return emptyFillSkip();
  // The fill of back text (tagBack.ts) is the back's letters alone, from the underside up.
  if (shape.textBackFill) {
    const prisms = textBackPrisms(brep, shape, glyphs[0].profile!, 0, shape.height);
    if ("skip" in prisms) return prisms;
    const whole = prisms.solids.length > 1 ? fuseBodies(brep, prisms.solids) : prisms.solids[0];
    return whole ? cutTagLayer(brep, shape, glyphs[0].profile!, whole, []) : { skip: "the text on the back could not be built" };
  }
  const solids: BrepSolid[] = [];
  for (const { profile } of glyphs) {
    const built = buildPlacedBody(brep, profile, (kernel) => profileExtrusionSolid(kernel, profile!, { forStep: true }), "letter");
    if ("skip" in built) return built;
    solids.push(built.solid);
  }
  const fused = solids.length === 1 ? solids[0] : fuseBodies(brep, solids);
  if (!fused) return { skip: "the letters could not be joined" };
  // What a name tag layer has cut out of it, in the order the drawn mesh cuts it: the pocket for the layer above
  // (#215), the text sunk into the back, the cable channel (Discussion #2887).
  const host = glyphs[0].profile!;
  const cuts: BrepSolid[] = [];
  const above = flushPocketShape(shape);
  if (above && shape.textFlush) {
    const pocket = flushPocketCutters(brep, shape, above, host);
    if ("skip" in pocket) return pocket;
    cuts.push(...pocket.solids);
  }
  // A layer too thin for any depth has no text sunk into it (tagBack.ts).
  if (shape.textBack && shape.textBack.depth > 0) {
    const depth = shape.textBack.depth;
    const back = textBackPrisms(brep, shape, host, -0.01, depth + 0.01);
    if ("skip" in back) return back;
    cuts.push(...back.solids);
  }
  return cutTagLayer(brep, shape, host, fused, cuts);
}

/** An edged text of more triangles than this is left out: the export would stand for too long. */
const EDGED_TEXT_TRIANGLE_LIMIT = 150_000;

/**
 * A text with a rounded or chamfered letter edge (#225). The edge is a loft between stepped-in outlines, which the
 * kernel cannot make as true curves on letters (its fillet fails on most of them), so this body is deliberately faceted:
 * one solid with flat faces for each piece of the outline, a shade coarser than on screen (textEdgeExportPieces). A
 * piece that closes in no way is left out, and named (`missing`); the rest of the text goes into the file.
 */
function buildEdgedTextBody(brep: Brep, shape: WorkplaneShape, budget: ExactExportBudget): BuildOutcome | null {
  // Where the body stands: the same letters without their edge. Null for a bevelled or deformed text, as without one.
  const host = textGlyphProfiles({ ...shape, textEdge: undefined, bevel: undefined }, { uncut: true })?.find((glyph) => glyph.profile)?.profile;
  const runtime = loadedManifoldRuntime();
  if (!host || !runtime) return null;
  if (performance.now() > budget.until) return { skip: "letter edge could not be built: no time left in this export" };
  const pieces = textEdgeExportPieces(runtime, shape);
  const failed = { skip: "the letter edge could not be built" };
  if (!pieces) return failed;
  const triangles = pieces.reduce((sum, piece) => sum + piece.indices.length / 3, 0);
  if (triangles > EDGED_TEXT_TRIANGLE_LIMIT) return { skip: `the letter edge takes ${triangles} triangles, more than ${EDGED_TEXT_TRIANGLE_LIMIT}` };
  const lost: number[] = [];
  const body = buildPlacedBody(brep, host, (kernel) => {
    const solids = pieces.flatMap((piece) => {
      const solid = edgedPieceSolid(kernel, runtime, shape, piece, budget);
      if (solid === null) lost.push(piece.part);
      return solid === null ? [] : [solid];
    });
    if (!solids.length) throw new Error("a letter did not close into a solid");
    return solids.length === 1 ? solids[0] : kernel.makeCompound(solids);
  }, "letter edge");
  if ("skip" in body) return body;
  const whole = cutTagLayer(brep, shape, host, body.solid, []);
  if (!lost.length || "skip" in whole) return whole;
  const letters = textEdgePieceLetters(runtime, shape, lost) || `${lost.length}/${pieces.length}`;
  return { ...whole, missing: { letters, reason: `${lost.length} of ${pieces.length} pieces of the text could not be built: a letter did not close into a solid` } };
}

/**
 * One piece of an edged text as a solid, or null where the kernel closes none. What does not close as it is may do so with
 * its closest corners joined and the faces that touch themselves in triangles, or with its edge in steps, those that
 * are nothing but a hair a little wider.
 */
function edgedPieceSolid(kernel: OcctKernel, runtime: ManifoldToplevel, shape: WorkplaneShape, piece: TextEdgePiece, budget: ExactExportBudget): ShapeHandle | null {
  const ways: (() => TextEdgePiece | null | undefined)[] = [
    () => piece,
    () => joinedTextEdgePiece(runtime, piece, 1e-4),
    () => {
      const stepped = textEdgeExportPieces(runtime, shape, { stepped: true, part: piece.part })?.[0];
      return stepped && joinedTextEdgePiece(runtime, stepped, 3e-3);
    },
  ];
  for (const [attempt, way] of ways.entries()) {
    if (performance.now() > budget.until) throw new Error("no time left in this export");
    const mesh = way();
    if (!mesh) continue;
    try {
      return facetedSolid(kernel, mesh.positions, mesh.indices, attempt > 0);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
  return null;
}

/** `body` less `cuts` and the tag's cable channel, which also runs through the fill of the back text. */
function cutTagLayer(brep: Brep, shape: WorkplaneShape, host: CadModifierProfilePart, body: BrepSolid, cuts: BrepSolid[]): BuildOutcome {
  const cable = shape.textCurved || shape.textVertical ? null : normalizeTagCable(shape.textCable);
  if (cable) {
    const channel = buildPlacedBody(brep, host, (kernel) => tagCableChannelSolid(kernel, shape, cable), "cable channel");
    if ("skip" in channel) return channel;
    cuts.push(channel.solid);
  }
  if (!cuts.length) return { solid: body };
  const cut = cutBodies(brep, body, cuts);
  if (!cut) return { skip: "the name tag layer could not be cut" };
  // A pocket as wide and as deep as the layer leaves nothing of it: no empty body goes into the file.
  return brep.getSolids(cut).length ? { solid: cut } : { skip: "nothing is left of this name tag layer" };
}

type CutterOutcome = { solids: BrepSolid[] } | { skip: string };

/** The pocket of a flush layer, from the exact outlines of the layer above it, so both meet in the file. */
function flushPocketCutters(brep: Brep, shape: WorkplaneShape, above: WorkplaneShape, host: CadModifierProfilePart): CutterOutcome {
  const glyphs = textGlyphProfiles(above, { uncut: true });
  if (!glyphs?.length || glyphs.some((glyph) => !glyph.profile)) return { skip: "the pocket for the layer above could not be built" };
  const depth = shape.textFlush!.depth;
  // Set in all the way, the pocket goes right through; else it opens in the top alone.
  const through = depth >= shape.height - 1e-6;
  const from = through ? -0.5 : shape.height - depth;
  const height = shape.height + 0.5 - from;
  const middle = textLetterOffset(shape);
  const solids: BrepSolid[] = [];
  for (const { profile } of glyphs) {
    // A silhouette has no holes in it (flushPocketRegion).
    const loops = above.textSilhouette ? profile!.loops.slice(0, 1) : profile!.loops;
    const grow = above.textSilhouette && profile!.grow ? { ...profile!.grow, regions: profile!.grow.regions.map((region) => ({ ...region, holes: [] })) } : profile!.grow;
    const own: CadModifierProfilePart = { ...profile!, loops, ...(grow ? { grow } : {}), height, transform: undefined };
    const built = buildPlacedBody(brep, host, (kernel) => kernel.translate(profileExtrusionSolid(kernel, own, { forStep: true }), middle.x, from, middle.z), "pocket");
    if ("skip" in built) return built;
    solids.push(built.solid);
  }
  return { solids };
}

/**
 * The text on a tag's back as prisms from `from`, `height` high: the outlines the drawn mesh has (tagBack.ts), which
 * are fitted, moved or cut off there to stay inside the layer's outline.
 */
function textBackPrisms(brep: Brep, shape: WorkplaneShape, host: CadModifierProfilePart, from: number, height: number): CutterOutcome {
  const runtime = loadedManifoldRuntime();
  if (!runtime) return { skip: "the text on the back could not be built" };
  const solids: BrepSolid[] = [];
  for (const loops of textBackLoops(runtime, shape)) {
    const profile: CadModifierProfilePart = { kind: "extrusion", loops, height };
    const built = buildPlacedBody(brep, host, (kernel) => kernel.translate(profileExtrusionSolid(kernel, profile, { forStep: true }), 0, from, 0), "text on the back");
    if ("skip" in built) return built;
    solids.push(built.solid);
  }
  return { solids };
}

/** The outline and the holes of each piece of the back text. All of Manifold's part, so its fault is told from the CAD kernel's. */
function textBackLoops(runtime: ManifoldToplevel, shape: WorkplaneShape) {
  const made: Array<{ delete(): void }> = [];
  const keep = <T extends { delete(): void }>(item: T) => {
    made.push(item);
    return item;
  };
  try {
    const region = textBackSection(runtime, keep, shape);
    if (!region || region.isEmpty()) return [];
    return region.decompose().map(keep)
      // Points that fall together make no edge.
      .map((piece) => keep(piece.simplify(1e-4)).toPolygons()
        .filter((ring) => ring.length > 2)
        .map((ring) => {
          const points = ring.map(([x, z]) => ({ x, z }));
          return { ...points[0], segments: [...points.slice(1), points[0]].map((point) => ({ kind: "line" as const, x: point.x, z: point.z })) };
        }))
      .filter((loops) => loops.length > 0);
  } catch (error) {
    noteManifoldFault(error);
    throw error;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/**
 * The cable channel as a prism in the text's own frame (underside at y = 0, along x): the circle of tagCableOutline
 * with its two 45 degree sides to the point on top, under the letters' middle and longer than the tag.
 */
function tagCableChannelSolid(kernel: OcctKernel, shape: WorkplaneShape, cable: TagCable): ShapeHandle {
  const { radius, middle } = tagCableCircle(cable);
  const across = textLetterOffset(shape).z;
  // Sharp corners (join "miter") reach past the box: the cutter is far longer than any of them; it cuts only air there.
  const length = 3 * shapeWidth(shape) + 200;
  const x = -length / 2;
  const side = radius * Math.SQRT1_2;
  const right = { x, y: middle + side, z: across + side };
  const left = { x, y: middle + side, z: across - side };
  const apex = { x, y: middle + radius * Math.SQRT2, z: across };
  const wire = kernel.makeWire([
    kernel.makeLineEdge(apex, right),
    kernel.makeArcEdge(right, { x, y: middle - radius, z: across }, left),
    kernel.makeLineEdge(left, apex),
  ]);
  return kernel.extrude(kernel.makeFace(wire), length, 0, 0);
}

export function skipCodeFor(shape: WorkplaneShape, reason: string): SkipCode {
  if (reason.startsWith("hole subtraction")) return "holeCut";
  if (reason.startsWith(FREEFORM_REASON)) return "freeform";
  if (reason.startsWith(MESH_NOT_EXACT_REASON)) return "meshFailed";
  if (shape.hole) return "hole";
  if (/failed|could not/i.test(reason)) return "failed";
  if (Math.abs(shape.extrudeTwist ?? 0) > 1e-9) return "twist";
  if (shapeHasShapeDeform(shape)) return "deform";
  if (shape.kind === "mesh") return "mesh";
  if (/elliptical/i.test(reason)) return "oval";
  return "noExact";
}

function deformedBundleSkip(shape: WorkplaneShape, reason: string): { source: WorkplaneShape; entry: SkippedShape } | null {
  const deformSource = exportBundleDeformSourceOf(shape);
  if (!deformSource) return null;
  if (!shape.hole && (reason.startsWith(FREEFORM_REASON) || reason.startsWith(MESH_NOT_EXACT_REASON))) {
    const code: SkipCode = Math.abs(deformSource.extrudeTwist ?? 0) > 1e-9 ? "twist" : "deform";
    return { source: deformSource, entry: { name: deformSource.name, kind: deformSource.kind, reason, code } };
  }
  if (shape.hole && deformSource.hole && (reason.startsWith(`hole ${FREEFORM_REASON}`) || reason.startsWith(`hole ${MESH_NOT_EXACT_REASON}`))) {
    return { source: deformSource, entry: { name: deformSource.name, kind: deformSource.kind, reason, code: "hole" } };
  }
  return null;
}

function describe(shape: WorkplaneShape, reason: string): SkippedShape {
  return deformedBundleSkip(shape, reason)?.entry ?? { name: shape.name, kind: shape.kind, reason, code: skipCodeFor(shape, reason) };
}

function pushSkipped(skipped: SkippedShape[], shape: WorkplaneShape, reason: string, budget: ExactExportBudget): void {
  const fromDeform = deformedBundleSkip(shape, reason);
  if (fromDeform) {
    const reported = (budget.reportedDeformSources ??= new WeakSet());
    if (reported.has(fromDeform.source)) return;
    reported.add(fromDeform.source);
    skipped.push(fromDeform.entry);
    return;
  }
  skipped.push(describe(shape, reason));
}

/** One entry for a text that is in the file without some of its letters. */
function describeMissing(shape: WorkplaneShape, built: BuildOutcome): SkippedShape[] {
  return "missing" in built && built.missing ? [{ ...describe(shape, built.missing.reason), letters: built.missing.letters }] : [];
}

/**
 * A body whose holes the kernel could not cut: it is in the file, without them. Its own word, not "failed", which
 * says the kernel could not build the body, as if it were missing from the file.
 */
export function holeCutSkipped(part: Pick<SkippedShape, "name" | "kind">): SkippedShape {
  return { name: part.name, kind: part.kind, reason: "hole subtraction failed; exported solid without holes", code: "holeCut" };
}

export type Aabb = { min: [number, number, number]; max: [number, number, number] };

// World-space AABB used to decide whether a hole actually reaches a body. A hole
// is only cut from a body when their boxes overlap, so a body far from every hole
// skips the boolean entirely — which both avoids the per-cut color loss in the
// STEP writer and keeps the export O(bodies + intersections), not O(bodies×holes).
//
// Axis-aligned shapes get a tight box. Rotated shapes fall back to the box that
// encloses the bounding sphere (rotation-invariant, never under-reports), trading
// tightness for the guarantee that a real intersection is never missed.
//
// A drill point (Discussion #621) reaches past the frame by its tip: the box grows by it at the bottom (at the top
// when the hole is mirrored upside down), and a turned one round a body with a tip at both ends, which holds it however
// it is turned. A flare at the foot or top (shapeFlare.ts) widens it by the flare all round.
export function worldAabb(shape: WorkplaneShape): Aabb {
  // A flare (shapeFlare.ts) reaches out from the walls, further than its size at a sharp mitred tip.
  const flared = flaredHalfExtents(shape);
  const w = flared ? 2 * flared.x : shapeWidth(shape);
  const d = flared ? 2 * flared.z : shapeDepth(shape);
  const h = shape.height;
  const tip = shapeDrillPointLength(shape);
  const cx = shape.x;
  const cy = (shape.elevation ?? 0) + h / 2;
  const cz = shape.z;
  const rotated = (shape.rotationX ?? 0) !== 0 || (shape.rotationZ ?? 0) !== 0 || shapeYawDegrees(shape) !== 0;
  if (rotated) {
    const r = 0.5 * Math.sqrt(w * w + (h + 2 * tip) ** 2 + d * d);
    return { min: [cx - r, cy - r, cz - r], max: [cx + r, cy + r, cz + r] };
  }
  const below = shape.mirrorY ? 0 : tip;
  return { min: [cx - w / 2, cy - h / 2 - below, cz - d / 2], max: [cx + w / 2, cy + h / 2 + tip - below, cz + d / 2] };
}

export function aabbsOverlap(a: Aabb, b: Aabb): boolean {
  return (
    a.min[0] <= b.max[0] &&
    a.max[0] >= b.min[0] &&
    a.min[1] <= b.max[1] &&
    a.max[1] >= b.min[1] &&
    a.min[2] <= b.max[2] &&
    a.max[2] >= b.min[2]
  );
}

/**
 * The box of a built body, for the same question: which holes reach it. The frame of a shape (worldAabb) is too small
 * where the body leaves it - a box flared wider at the top, a leaning or twisted one, a hinge folded up - and such a
 * body lost its holes without a word. The kernel's loose box (analytic extents, control hulls of free-form faces, plus
 * the tolerance) always holds the body, in the same Y-up world it was built in, and takes well under a tenth of a
 * millisecond; the precise one takes milliseconds on a twisted body and is no better here. The frame stays the answer
 * where the kernel gives none.
 */
function builtAabb(solid: BrepSolid, shape: WorkplaneShape): Aabb {
  return solidAabb(solid) ?? worldAabb(shape);
}

/** The kernel's loose box of a solid, or null where it gives none. */
function solidAabb(solid: BrepSolid): Aabb | null {
  const kernel = occtKernel();
  const id = (solid as { wrapped?: { id?: unknown } }).wrapped?.id;
  if (kernel && typeof id === "number") {
    try {
      const box = kernel.getBoundingBox(id as ShapeHandle, { precise: false });
      const min: Aabb["min"] = [box.xmin, box.ymin, box.zmin];
      const max: Aabb["max"] = [box.xmax, box.ymax, box.zmax];
      // An empty shape has a box turned inside out.
      if ([...min, ...max].every(Number.isFinite) && min.every((value, axis) => value <= max[axis])) return { min, max };
    } catch (error) {
      throwIfKernelBroken(error);
    }
  }
  return null;
}

function isCheapRebuildablePrimitive(shape: WorkplaneShape, source: StepSource): boolean {
  return source === "primitive" && EXACT_KINDS.has(shape.kind) && !shapeBoxFrame(shape);
}

function rebuildPrimitive(brep: Brep, shape: WorkplaneShape, fallback: BrepSolid): BrepSolid {
  try {
    const rebuilt = buildExactSolid(brep, shape);
    return "skip" in rebuilt ? fallback : rebuilt.solid;
  } catch (error) {
    throwIfKernelBroken(error);
    return fallback;
  }
}

type ScopePart = { solid: BrepSolid; box: Aabb; name: string; kind: WorkplaneShape["kind"]; color: string; bundle?: number; boreOwner?: number; fromBundle?: boolean; ownBody?: true; knownNonSpeckSolid?: true; rebuildShape?: WorkplaneShape };
/** How the touching solids of a group are joined: all into one body, or only those of one colour (`byColor`), which leaves an `ownBody` alone. */
type GroupJoin = { name: string; byColor?: boolean };
/** `bundle`: the hole of a bundle, passing its own solids by (#646); `boreOwner`: a tube's bore, passing its tube by (#892); `madeFrom`: the mesh it was made exact from, as it is named when left out. */
type ScopeHole = { box: Aabb; solid: BrepSolid; bundle?: number; boreOwner?: number; madeFrom?: SkippedShape; rebuildShape?: WorkplaneShape };
type ScopeEntry = { shape: WorkplaneShape; bundle?: number; boreOwner?: number; fromBundle?: boolean };

/**
 * A plain group, taken apart: its parts are built as the exact bodies they are, and its holes cut
 * only its own solids (#709). A group already made of one body (a CAD source, an imported STEP), the
 * result of an intersection, a bundle, or a group with edge treatments is left to the usual way.
 */
function isOpenableGroup(shape: WorkplaneShape) {
  return Boolean(shape.groupedShapes?.length)
    && !shape.cadBrep
    && !shape.importedMesh?.brepStep
    && !shape.edgeTreatments?.length
    && !shapeHasShapeDeform(shape)
    && (shape.groupOperation === undefined || shape.groupOperation === "group")
    // A resized group whose opened parts are not what it is drawn as goes the usual way, as its mesh made exact
    // (only where it carries one: without, opened is still better than left out).
    && (groupOpensAsDrawn(shape) || !shape.importedMesh)
    // A T-Clip seat that cuts its own hole is two bodies once opened, neither of which the export builds: the drawn
    // group's mesh made exact keeps the cut (only where it carries one).
    && !(shape.importedMesh && expandBundles(shape.groupedShapes!).some((child) => !child.hidden && child.kind === "skadis" && child.tubeBoreHole));
}

/**
 * The shapes of a scope with the bundles among them taken apart, as an export from the plate takes a bundle apart
 * (expandBundles: each part a body of its own, in its own colour or the bundle's, a bundle inside opened too). Inside a
 * group or a group set as a hole they arrived here closed, and a bundle has no exact body: a solid one was left out of
 * the file, one of holes cut nothing. A bundle that mixes solids and holes gets a number: its holes cut what it is
 * grouped with, not its own solids, as the editor cuts it (#646). One set as a hole is its parts as holes, which
 * restoreGroupedChildren makes of them. A bundle of one body (a CAD source, edge treatments, a taper or a twist) stays whole.
 */
function withBundlesOpened(shapes: WorkplaneShape[]): { shape: WorkplaneShape; bundle?: number; fromBundle?: boolean }[] {
  let bundles = 0;
  // Parts of a bundle the export already took apart (visibleExportShapes) carry the bundle they came from: they get its
  // number here, so its holes still pass its own solids by (Antigravity round 35: a bundled peg with a wider hole round
  // it was cut away in the STEP as in the STL).
  const scopes = new Map<string, number>();
  return shapes.flatMap((shape) => {
    const origin = shape.groupOperation !== "bundle" ? exportBundleOriginOf(shape) : undefined;
    if (origin) partOrigins.set(shape, origin);
    const scope = exportBundleScopeOf(shape);
    if (scope !== undefined && shape.groupOperation !== "bundle") {
      let bundle = scopes.get(scope);
      if (bundle === undefined) {
        bundle = bundles++;
        scopes.set(scope, bundle);
      }
      return [{ shape, bundle, fromBundle: true }];
    }
    const opens = shape.groupOperation === "bundle"
      && Boolean(shape.groupedShapes?.length)
      && !shape.cadBrep
      && !shape.importedMesh?.brepStep
      && !shape.edgeTreatments?.length
      && !keptWholeForItsDeform(shape);
    if (!opens) return [{ shape }];
    const parts = expandBundles([shape], undefined, { keepExact: true });
    parts.forEach((part) => {
      const origin = exportBundleOriginOf(part);
      if (origin) partOrigins.set(part, origin);
    });
    // A tube whose bore cuts as a hole holds a hole too, as bundleParts takes it apart in the editor (#892).
    const holds = (part: WorkplaneShape) => part.hole || splitBoreTube(part).length > 1;
    if (shape.hole || !parts.some(holds) || !parts.some((part) => !part.hole)) return parts.map((part) => ({ shape: part, fromBundle: true }));
    const bundle = bundles++;
    return parts.map((part) => ({ shape: part, bundle, fromBundle: true }));
  });
}

/**
 * Inside a group, a tube whose bore cuts as a hole (#892) is cut as the editor cuts the group (splitBoreTube): its bore
 * cuts the other parts. The tube itself stays the hollow body it is, so its bore is marked as its own and passes it by.
 */
function withGroupBoresSplit(entries: { shape: WorkplaneShape; bundle?: number; fromBundle?: boolean }[]): ScopeEntry[] {
  let owners = 0;
  return entries.flatMap((entry) => {
    if (entry.shape.hole || entry.shape.tubeBoreHole !== true) return [entry];
    const split = splitBoreTube(entry.shape);
    if (split.length < 2) return [entry];
    const boreOwner = ++owners;
    // The bore of a tube that is stretched as its group is drawn is stretched with it.
    const origin = partOrigins.get(entry.shape);
    if (origin) splitBoreTube(origin.part).slice(1).forEach((bore, index) => split[index + 1] && partOrigins.set(split[index + 1], { ...origin, part: bore, tube: origin }));
    return [{ ...entry, boreOwner }, ...split.slice(1).map((bore) => ({ ...entry, shape: bore, boreOwner }))];
  });
}

/**
 * Whether a body whose treated edges keep their size (edgeResizeMode "preserve") has been resized since: the editor
 * then draws it 9-sliced (resizedImportedCoordinates), its edges as they were, which no transform of its stored B-Rep
 * gives - stretched, its fillets went oval and a long box came out short.
 */
function resizedWithPreservedEdges(shape: WorkplaneShape) {
  const mesh = shape.importedMesh;
  if (!mesh || !preservesEdgeTreatmentSize(shape)) return false;
  return Math.abs(shapeWidth(shape) - mesh.baseWidth) > 0.005
    || Math.abs(shapeDepth(shape) - mesh.baseDepth) > 0.005
    || Math.abs(shape.height - mesh.baseHeight) > 0.005;
}

/**
 * A shape's exact body from its source, the same for a solid and for a hole. Null where it has none: a mesh, or a kind
 * with no exact form.
 */
async function buildSourcedBody(brep: Brep, shape: WorkplaneShape, source: StepSource, budget: ExactExportBudget): Promise<BuildOutcome | null> {
  const text = source === "unsupported" ? buildTextBody(brep, shape, budget) : null;
  if (text) return text;
  if (shape.kind === "hinge" && !shape.cadBrep && !shapeHasShapeDeform(shape)) return buildHingeBody(brep, shape);
  // Resized with its edges kept, the body goes out as it is drawn: its mesh made exact. Where that fails it goes out
  // from its stored B-Rep, stretched, as before, rather than not at all.
  if ((source === "baked" || source === "imported") && resizedWithPreservedEdges(shape)) {
    const drawn = buildMeshMadeExact(brep, shape, budget);
    if (!("skip" in drawn)) return drawn;
  }
  switch (source) {
    case "imported": return buildImportedBody(brep, shape, budget.importedStepCache);
    case "primitive": return buildExactSolid(brep, shape);
    case "baked": return buildBakedBody(brep, shape);
    case "profile": return buildProfileBody(brep, shape);
    case "thread": return buildThreadBody(brep, shape);
    case "spring": return buildSpringBody(brep, shape);
    case "helicalGear": return buildHelicalGearBody(brep, shape);
    case "gridfinity": return buildGridfinityBody(brep, shape);
    case "hirth": return buildHirthBody(brep, shape);
    case "energyChain": return buildEnergyChainBody(brep, shape, budget.energyChainCache);
    case "enclosure": return buildEnclosureBody(brep, shape);
    case "icosahedron": return buildIcosahedronBody(brep, shape);
    default: return null;
  }
}

/**
 * Applies a stretched group's scale, mirror, rotation, and world placement to a solid built in the group's local frame,
 * matching `groupedContentMesh` + `transformMesh` when `groupOpensAsDrawn(group)` is false (e.g. unevenly stretched
 * curved text or sheared rotated parts in a solid-only group without `importedMesh`).
 */
function transformGroupSolid(brep: Brep, solid: BrepSolid, group: WorkplaneShape, stretch: readonly [number, number, number]): BrepSolid | null {
  const [sx, sy, sz] = stretch;
  let body = solid;
  if (Math.abs(sx - sy) < 1e-6 && Math.abs(sy - sz) < 1e-6) {
    if (Math.abs(sx - 1) > 1e-6) body = brep.scale(body, sx);
  } else {
    const placed = placeNonUniformHeavyWall(brep, body, group, stretch);
    if (placed) return placed;
    try {
      const scaled = orThrowBroken(brep.applyMatrix(body, { linear: [sx, 0, 0, 0, sy, 0, 0, 0, sz], translation: [0, 0, 0] }));
      if (!scaled.ok) return null;
      body = scaled.value as unknown as BrepSolid;
    } catch (error) {
      // The kernel throws where the stretch brings the points of a curve too close together: the caller has another way.
      throwIfKernelBroken(error);
      return null;
    }
  }
  const h = group.height;
  body = brep.translate(body, [0, -h / 2, 0]);
  if (group.mirrorX) body = brep.mirror(body, { normal: [1, 0, 0] });
  if (group.mirrorY) body = brep.mirror(body, { normal: [0, 1, 0] });
  if (group.mirrorZ) body = brep.mirror(body, { normal: [0, 0, 1] });
  body = rotateBodyXYZ(brep, body, group.rotationZ ?? 0, shapeYawDegrees(group), group.rotationX ?? 0);
  return brep.translate(body, [group.x, (group.elevation ?? 0) + h / 2, group.z]);
}

/**
 * Where a part opened out of a resized group comes from: the part at its own size, its group and the group's stretch.
 * `tube`: for the bore of a tube, the tube, which it is stretched with.
 */
type PartOrigin = { part: WorkplaneShape; group: WorkplaneShape; stretch: readonly [number, number, number]; outer?: readonly ExportBundleTransform[]; tube?: PartOrigin };
const partOrigins = new WeakMap<WorkplaneShape, PartOrigin>();
/** Groups the editor opened when it cut the group they are in: their parts are drawn at the size opening gave them. */
const openedByTheCut = new WeakSet<WorkplaneShape>();
/** For such a group in a cut group that was resized afterwards: the group as it was cut, and the stretch of the one round it, which its parts are drawn with. */
const stretchedSinceTheCut = new WeakMap<WorkplaneShape, { asCut: WorkplaneShape; group: WorkplaneShape; stretch: readonly [number, number, number] }>();

/**
 * Marks the groups in a cut group that were resized before the cut and carry no mesh of their own, where the editor cut
 * with their parts opened (expandGroupsForBoolean): up to version 1.215.0 every one, now those without the mark cutAsDrawn. `parts`: the group's parts as they are built, in their order.
 */
function markOpenedByTheCut(group: WorkplaneShape, parts: readonly WorkplaneShape[]) {
  if (!group.importedMesh) return;
  group.groupedShapes?.forEach((part, index) => {
    if (part.groupedShapes?.length && !part.importedMesh && groupIsResized(part) && !part.cutAsDrawn) openedByTheCut.add(parts[index]);
  });
}

/** The shown parts of a group, opened; each of a resized one remembers its origin, to go into the file as the group draws it. */
function openedGroupParts(group: WorkplaneShape): WorkplaneShape[] {
  const opened = restoreGroupedChildren(group);
  markOpenedByTheCut(group, opened);
  if (groupIsResized(group) && !openedByTheCut.has(group)) {
    const stretch = groupedContentScale(group, localGroupBounds(group.groupedShapes!));
    group.groupedShapes!.forEach((part, index) => {
      // A thread is drawn at the size opening gives it (groupedThreadAtStretch); a group in the group is opened in its turn.
      if (part.kind !== "thread" && !part.groupedShapes?.length) partOrigins.set(opened[index], { part, group, stretch });
      else if (openedByTheCut.has(opened[index])) stretchedSinceTheCut.set(opened[index], { asCut: part, group, stretch });
    });
  }
  const since = stretchedSinceTheCut.get(group);
  if (since) {
    restoreGroupedChildren(since.asCut).forEach((part, index) => {
      if (part.kind !== "thread" && !part.groupedShapes?.length) partOrigins.set(opened[index], { part, group: since.group, stretch: since.stretch });
    });
  }
  return opened.filter((child) => !child.hidden);
}

/** How far (mm) the surface of an opened part may lie from the drawn one. The facets of round faces alone come to 0.06. */
const OPENED_PART_GAP = 0.1;

/**
 * A ball, cylinder or cone standing along the axes, without a measure of its own in millimetres: with its box it lies where
 * it is drawn. Comparing the surfaces takes some 30 ms each, as its sides are counted anew at the new size, and a pegboard
 * has hundreds of them.
 */
function hasNothingToShift(part: WorkplaneShape) {
  const along = !part.rotationX && !part.rotationZ && Math.abs((part.rotation ?? 0) % 90) < 1e-9;
  if (!along || shapeHasShapeDeform(part) || shapeFlare(part) || part.importedMesh || part.cadBrep || part.groupedShapes?.length) return false;
  return part.kind === "sphere"
    || (part.kind === "cylinder" && shapeCylinderSlice(part) === undefined && shapeDrillPointAngle(part) === undefined)
    || (part.kind === "cone" && !part.topRadius);
}

/**
 * Whether an opened part differs from what its group is drawn as. Opened, a part takes the group's size by its own
 * measures and keeps those it has in millimetres: a tube its wall, a bore its depth, a frame its bars. The drawing
 * stretches them along, so an evenly enlarged tube hole was 28 % too small in the file. Stretched unevenly, a small
 * difference in volume is left where the surfaces lie as drawn: only an opened part keeps its flat faces and true circles
 * then. The volume alone does not tell: the webs of a stencil lay 5.8 mm beside the drawn ones with 1 % less volume.
 */
function openedPartDiffers({ part, group, stretch }: PartOrigin, cache?: WeakMap<WorkplaneShape, WeakMap<WorkplaneShape, boolean>>): boolean {
  // A stored body is stretched with its box, unless its treated edges keep their size.
  if ((part.importedMesh || part.cadBrep) && !preservesEdgeTreatmentSize(part)) return false;
  let byPart = cache?.get(group);
  const cached = byPart?.get(part);
  if (cached !== undefined) return cached;
  const tolerance = stretchIsEven(stretch) ? 1e-3 : 0.02;
  let differs: boolean;
  try {
    differs = openedPartDeviation(part, group, stretch) > tolerance
      || (!stretchIsEven(stretch) && !hasNothingToShift(part) && openedPartLiesElsewhere(part, group, stretch, OPENED_PART_GAP));
  } catch (error) {
    throwIfKernelBroken(error);
    differs = false;
  }
  if (cache) {
    if (!byPart) {
      byPart = new WeakMap();
      cache.set(group, byPart);
    }
    byPart.set(part, differs);
  }
  return differs;
}

/**
 * A shape's exact body from its source. A part of a resized group that opening gives another form, or a form without an
 * exact body, is built at its own size and stretched as the group is drawn (`stretched`).
 */
async function buildBodyAsDrawn(brep: Brep, shape: WorkplaneShape, source: StepSource, budget: ExactExportBudget): Promise<{ sourced: BuildOutcome | null; stretched: boolean }> {
  const origin = partOrigins.get(shape);
  const stretchedBody = async (): Promise<BuildOutcome | null> => {
    if (!origin) return null;
    const own = await buildSourcedBody(brep, origin.part, classifyStepSource(origin.part, true), budget);
    const noted = budget.stretching?.round.length ?? 0;
    // At its own size, where its mesh is that of the same body, and an even face still is one.
    if (own && !("skip" in own)) noteRoundPart(budget, origin.part, own.solid);
    stretchRoundParts(budget, noted, origin.stretch);
    let solid = own && !("skip" in own) ? transformGroupSolid(brep, own.solid, origin.group, origin.stretch) : null;
    if (solid && origin.outer?.length) {
      for (const step of origin.outer) {
        if (!solid) break;
        stretchRoundParts(budget, noted, step.stretch);
        solid = transformGroupSolid(brep, solid, step.group, step.stretch);
      }
    }
    if (budget.stretching) {
      if (solid) budget.stretching.parts += 1;
      else budget.stretching.round.length = noted;
    }
    return solid && { solid, ...(own && "missing" in own && own.missing ? { missing: own.missing } : {}) };
  };
  const differs = origin !== undefined && (Boolean(origin.outer?.length) || openedPartDiffers(origin.tube ?? origin, budget.differsCache));
  if (differs) {
    const sourced = await stretchedBody();
    if (sourced) return { sourced, stretched: true };
  }
  const sourced = await buildSourcedBody(brep, shape, source, budget);
  if (!differs && (!sourced || "skip" in sourced)) {
    const instead = await stretchedBody();
    if (instead) return { sourced: instead, stretched: true };
  }
  return { sourced, stretched: false };
}

/** Whether a group holds a part, also in a group inside it, that opening gives another form than the group is drawn with. */
function groupPartsDiffer(group: WorkplaneShape, cache?: WeakMap<WorkplaneShape, WeakMap<WorkplaneShape, boolean>>): boolean {
  const parts = group.groupedShapes ?? [];
  if (!parts.length || !groupIsResized(group)) return false;
  const stretch = groupedContentScale(group, localGroupBounds(parts));
  let opened: WorkplaneShape[] | null = null;
  return parts.some((part, index) => {
    if (part.hidden || part.kind === "thread") return false;
    if (part.groupedShapes?.length) return groupPartsDiffer((opened ??= restoreGroupedChildren(group))[index], cache);
    return openedPartDiffers({ part, group, stretch }, cache);
  });
}

/**
 * Whether a resized group is built at its own size and scaled as one: stretched evenly that keeps every plane and
 * cylinder, and the kernel cuts what it cut before. Unevenly only where the parts stretched one by one came out wrong.
 */
function groupScalesWhole(group: WorkplaneShape, budget: ExactExportBudget): boolean {
  if (openedByTheCut.has(group) || group.groupedShapes!.some((child) => !child.hidden && child.kind === "thread")) return false;
  return (Boolean(budget.stretching?.whole) || stretchIsEven(groupedContentScale(group, localGroupBounds(group.groupedShapes!)))) && groupPartsDiffer(group, budget.differsCache);
}

/**
 * A linear rail or carriage that is turned: layers and wedges laid flush, some of them turned themselves. Opened, each has
 * its angles rounded to hundredths of a degree, and turned about two axes or more they no longer meet over the rail's
 * length. Joined as it lies along its own axes and then turned as one it is the same body at every turn.
 */
function isTurnedLinearPart(group: WorkplaneShape): boolean {
  return Boolean(group.linearRail || group.linearCarriage) && Boolean(group.rotation || group.rotationX || group.rotationZ);
}

/** How far the volume of these parts may be from the drawn group's before the other way is tried. */
const STRETCHED_VOLUME_TOLERANCE = 0.005;
/** From this far on they are not what the group is drawn as, whatever its round faces lose to their triangles. */
const WRONG_VOLUME_TOLERANCE = 0.05;
// Not a mesh to be made exact: "Make exact" does not take a group.
const WRONG_BODY_REASON = "the CAD kernel could not build the group: its volume is not the one drawn";

/**
 * Whether a mesh closes round its volume: its faces, each as far as it is large and the way it looks, then come to nothing
 * together. Not asked edge by edge, as the drawn mesh of a plate with a bore already has corners that lie on an edge.
 */
function meshHoldsItsVolume({ vertices, faces }: ReturnType<typeof meshForShape>, volume: number): boolean {
  const open = [0, 0, 0];
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const [ai, bi, ci] of faces) {
    const [a, b, c] = [vertices[ai], vertices[bi], vertices[ci]];
    for (let axis = 0; axis < 3; axis += 1) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      open[axis] += ((b[u] - a[u]) * (c[v] - a[v]) - (b[v] - a[v]) * (c[u] - a[u])) / 2;
      low[axis] = Math.min(low[axis], a[axis], b[axis], c[axis]);
      high[axis] = Math.max(high[axis], a[axis], b[axis], c[axis]);
    }
  }
  const across = Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]);
  return Math.hypot(...open) * across / 3 < STRETCHED_VOLUME_TOLERANCE * volume;
}

/** Whether a body as it is made, before any cut, is measured in a blink: few faces, none of them a free-form one. */
function isQuickToMeasure(solid: BrepSolid): boolean {
  if (!volumeTakesLong(solid)) return true;
  const body = kernelBodyOf(solid);
  if (!body) return false;
  const { kernel, id } = body;
  let faces: ShapeHandle[] = [];
  try {
    faces = kernel.getSubShapes(id, "face");
    return faces.length <= 40 && !faces.some((face) => /bspline|bezier|offset|other/i.test(kernel.surfaceType(face)));
  } catch (error) {
    throwIfKernelBroken(error);
    return false;
  } finally {
    if (occtKernel() === kernel) releaseKernelHandles(kernel, faces);
  }
}

/** What the drawn mesh of a part is taken to be off by where the part is not measured: a thread is by a twentieth. */
const UNMEASURED_SHARE = 0.1;

/** Notes a part or hole of the cut group being built that has a face which is not flat. */
function noteRoundPart(budget: ExactExportBudget, shape: WorkplaneShape, solid: BrepSolid) {
  if (!budget.stretching || allFlat([solid])) return;
  const reach = Math.hypot(shapeWidth(shape), shapeDepth(shape), shape.height) / 2;
  const drawn = Math.abs(meshMeasures(meshForShape(shape), [1, 1, 1]).volume);
  const volume = isQuickToMeasure(solid) ? volumeAlone(solid) : null;
  budget.stretching.round.push(volume && drawn > 0 ? { share: Math.abs(drawn / volume - 1), volume, reach } : { share: UNMEASURED_SHARE, volume: drawn, reach });
}

/** The round parts noted since `from`, taken to the size their group is drawn in. */
function stretchRoundParts(budget: ExactExportBudget, from: number, stretch: readonly [number, number, number]) {
  for (const part of budget.stretching?.round.slice(from) ?? []) {
    part.volume *= Math.abs(stretch[0] * stretch[1] * stretch[2]);
    part.reach *= Math.max(...stretch.map(Math.abs));
  }
}

/**
 * How far the volume of a cut group may be from its drawing through its round parts, in mm³. A cutter far larger than the
 * group counts only where it meets it: a side is off its curve by some three quarters of the share times the radius, and
 * that on no more than half the surface of the group's box. Never so much that a mere crumb of the group would pass.
 */
function roundPartsAllowance(round: readonly RoundPart[], drawing: ReturnType<typeof meshForShape>, drawn: number): number {
  if (!round.length) return 0;
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const vertex of drawing.vertices) for (let axis = 0; axis < 3; axis += 1) {
    low[axis] = Math.min(low[axis], vertex[axis]);
    high[axis] = Math.max(high[axis], vertex[axis]);
  }
  const [x, y, z] = high.map((value, axis) => value - low[axis]);
  const surface = x * y + y * z + z * x;
  const most = (0.9 - WRONG_VOLUME_TOLERANCE) * drawn;
  return Math.min(most, round.reduce((total, { share, volume, reach }) => total + Math.min(share * volume, 0.75 * share * reach * surface), 0));
}

/** Whether these bodies have flat faces only. */
function allFlat(solids: readonly BrepSolid[]): boolean {
  return solids.every((solid) => {
    const body = kernelBodyOf(solid);
    if (!body) return false;
    const { kernel, id } = body;
    let faces: ShapeHandle[] = [];
    try {
      faces = kernel.getSubShapes(id, "face");
      return faces.every((face) => kernel.surfaceType(face) === "plane");
    } catch (error) {
      throwIfKernelBroken(error);
      return false;
    } finally {
      if (occtKernel() === kernel) releaseKernelHandles(kernel, faces);
    }
  });
}

/** How long the drawn mesh of a group is looked at for its faces, before a flat one is built straight from its triangles. */
const GROUP_MESH_BUDGET_MS = 8_000;

/** The drawn mesh of a group with flat faces only, built from its triangles: more faces than need be, but it closes where the search for faces does not. */
function groupFromItsTriangles(brep: Brep, shape: WorkplaneShape): BuildOutcome {
  const mesh = meshForShape(shape);
  const failed = { skip: `${MESH_NOT_EXACT_REASON}: its faces did not close into a solid` };
  if (mesh.faces.length > EXACT_EXPORT_TRIANGLE_LIMIT / 10) return failed;
  return buildPlacedBody(brep, {}, (kernel) => {
    const solid = plasterPieceSolid(kernel, Float64Array.from(mesh.vertices.flat()), Uint32Array.from(mesh.faces.flat()));
    if (solid === null) throw new Error(failed.skip);
    return solid;
  });
}

/**
 * A group shown as one body from the mesh it is drawn with, made exact; null where that fails or holds another volume.
 * `flat`: it has flat faces only. `whole`: it is one entry of the file, also where it lies in pieces, as a wall cut in two is.
 */
function groupFromItsMesh(brep: Brep, shape: WorkplaneShape, budget: ExactExportBudget, drawn: number, flat: boolean, whole: boolean): ScopePart[] | null {
  const isRight = (outcome: BuildOutcome): outcome is Extract<BuildOutcome, { solid: BrepSolid }> => {
    if ("skip" in outcome) return false;
    const volume = volumeAlone(outcome.solid);
    if (volume !== null && Math.abs(volume / drawn - 1) <= STRETCHED_VOLUME_TOLERANCE && isSound(outcome.solid)) return true;
    deleteSolid(outcome.solid);
    return false;
  };
  let built = buildMeshMadeExact(brep, shape, flat ? { ...budget, until: Math.min(budget.until, performance.now() + GROUP_MESH_BUDGET_MS) } : budget, !flat);
  if (!isRight(built)) {
    if (!flat) return null;
    built = groupFromItsTriangles(brep, shape);
    if (!isRight(built)) return null;
  }
  const part = { name: shape.name, kind: shape.kind, color: shape.color };
  const solids = whole ? [] : brep.getSolids(built.solid);
  // Cloned, as the solids belong to the compound: each body that stands apart is one of its own, as when it is opened.
  const own = solids.length > 1 ? solids.map((solid) => orThrowBroken(brep.clone(solid))) : [];
  if (own.length > 1 && own.every((piece) => piece.ok)) {
    deleteSolid(built.solid);
    return own.map((piece) => {
      const solid = (piece as { value: unknown }).value as BrepSolid;
      return { ...part, solid, box: builtAabb(solid, shape) };
    });
  }
  for (const piece of own) if (piece.ok) deleteSolid(piece.value as BrepSolid);
  return [{ ...part, solid: built.solid, box: builtAabb(built.solid, shape) }];
}

/**
 * The parts of a plain group as exact bodies. A cut group whose parts were stretched one by one is checked against its
 * drawn body: now and then the kernel cuts such free-form bodies wrongly, and then the group is built at its own size
 * and stretched as a whole. That is taken only where it mends the volume: it makes every face a free-form one.
 * So is one whose holes have too many faces to be measured as they are cut: all at once the kernel now and then took a
 * third of a wall with a ragged break along (Discussion #3107), and then they are cut one after another. A wall broken a
 * second time had 68 such holes: that took a minute, gave up on the way, and 1 mm³ of 6290 went into the file without a
 * word. So a group with flat faces only is first made from its drawn mesh, which has the same faces and takes seconds. A
 * group no way brings near its drawing is left out and named.
 */
async function buildOpenableGroupScope(
  brep: Brep,
  shape: WorkplaneShape,
  skipped: SkippedShape[],
  budget: ExactExportBudget,
  join?: GroupJoin,
): Promise<ScopePart[]> {
  if (budget.stretching || !shape.importedMesh) return buildGroupScopeOnce(brep, shape, skipped, budget, join);
  const build = async (whole: boolean, oneByOne = false) => {
    const left: SkippedShape[] = [];
    budget.stretching = { whole, parts: 0, oneByOne, unmeasured: false, round: [] };
    try {
      const parts = await buildGroupScopeOnce(brep, shape, left, budget, join);
      return { parts, left, stretched: budget.stretching.parts > 0, unmeasured: budget.stretching.unmeasured, round: budget.stretching.round };
    } finally {
      budget.stretching = undefined;
    }
  };
  const started = performance.now();
  let best = await build(false);
  const took = performance.now() - started;
  const doubtful = best.stretched || best.unmeasured;
  // Bodies the kernel takes seconds to measure are asked only where the way they were made is a frail one.
  if (!doubtful && best.parts.some((part) => volumeTakesLong(part.solid))) {
    skipped.push(...best.left);
    return best.parts;
  }
  const drawn = Math.abs(meshMeasures(meshForShape(shape), [1, 1, 1]).volume);
  const volumeOf = ({ parts }: { parts: ScopePart[] }) => parts.reduce((total, part) => {
    return total + (volumeAlone(part.solid) ?? NaN);
  }, 0);
  const off = (volume: number) => Number.isFinite(volume) ? Math.abs(volume / drawn - 1) : Infinity;
  // Bodies whose boxes do not meet cannot overlap and count twice, whether the group keeps its parts' colours or not.
  const partsStayDisjoint = (built: typeof best) => !built.parts.some((part, index) => part.fromBundle
    || built.parts.some((other, later) => later > index && aabbsOverlap(part.box, other.box)));
  // One body in one colour; the parts of a bundle inside stay bodies of their own, and so do overlapping ones the kernel
  // could not join.
  const isOneBody = (built: typeof best) => Boolean(join) && !join?.byColor && partsStayDisjoint(built);
  // What is left out is named already and is missing in the volume. Bodies that stay apart may overlap and count twice:
  // of them only too little tells. A drawing with a face missing has no volume to go by, and a body that cannot be
  // measured is not known to be wrong.
  const mayMiss = (built: typeof best) => WRONG_VOLUME_TOLERANCE * drawn + roundPartsAllowance(built.round, meshForShape(shape), drawn);
  const isWrong = (built: typeof best, volume: number) => drawn > 0 && Number.isFinite(volume) && built.left.length === 0
    && (partsStayDisjoint(built) ? Math.abs(volume - drawn) > mayMiss(built) : volume < drawn - mayMiss(built))
    && meshHoldsItsVolume(meshForShape(shape), drawn);
  const letGoOf = (parts: ScopePart[]) => parts.forEach((part) => deleteSolid(part.solid));
  let first = volumeOf(best);
  let meshTried = false;
  const suspect = drawn > 0 && isOneBody(best) && best.left.length === 0 && (doubtful
    ? off(first) > STRETCHED_VOLUME_TOLERANCE || !best.parts.every((part) => isSound(part.solid))
    : isWrong(best, first));
  // Asked of what went into the cut: what a failed one leaves of a round body may well be flat.
  const flat = suspect && !best.round.length;
  const fromMesh = () => {
    meshTried = true;
    const parts = groupFromItsMesh(brep, shape, budget, drawn, flat, best.parts.length === 1);
    if (parts) letGoOf(best.parts);
    return parts;
  };
  if (flat) {
    const parts = fromMesh();
    if (parts) return parts;
  }
  // The second way takes about as long again; what else is in the design needs its time too.
  if (doubtful && budget.until - performance.now() > 2 * took + 2000) {
    if (drawn > 0 && off(first) > STRETCHED_VOLUME_TOLERANCE) {
      try {
        const whole = await build(best.stretched, !best.stretched);
        const second = volumeOf(whole);
        // Bodies that overlap count twice and a part left out is missing, so neither sum may meet the drawing: what
        // tells is which is clearly closer, or with a part left out, that they differ, as the first way is the frailer.
        const incomplete = best.left.length > 0 && whole.left.length <= best.left.length;
        const mended = whole.parts.length > 0 && Number.isFinite(second) && second > 0 && (incomplete
          ? Math.abs(second - first) > STRETCHED_VOLUME_TOLERANCE / 2 * drawn
          : off(first) - off(second) > STRETCHED_VOLUME_TOLERANCE / 2);
        letGoOf((mended ? best : whole).parts);
        if (mended) {
          best = whole;
          first = second;
        }
      } catch (error) {
        throwIfKernelBroken(error);
      }
    }
  }
  if (isWrong(best, first)) {
    const parts = isOneBody(best) && !meshTried ? fromMesh() : null;
    if (parts) return parts;
    letGoOf(best.parts);
    skipped.push(describe(shape, WRONG_BODY_REASON));
    return [];
  }
  skipped.push(...best.left);
  return best.parts;
}

async function buildGroupScopeOnce(
  brep: Brep,
  shape: WorkplaneShape,
  skipped: SkippedShape[],
  budget: ExactExportBudget,
  join?: GroupJoin,
): Promise<ScopePart[]> {
  const rawChildren = shape.groupedShapes ?? [];
  const visibleChildren = rawChildren.filter((child) => !child.hidden);
  if (visibleChildren.length > 0 && !visibleChildren.some((child) => child.kind === "thread") && (!groupOpensAsDrawn(shape) || groupScalesWhole(shape, budget) || isTurnedLinearPart(shape))) {
    const stretch = groupedContentScale(shape, localGroupBounds(rawChildren));
    const localSkipped: SkippedShape[] = [];
    markOpenedByTheCut(shape, rawChildren);
    const noted = budget.stretching?.round.length ?? 0;
    const localParts = await buildScope(brep, visibleChildren, localSkipped, budget, true, join);
    stretchRoundParts(budget, noted, stretch);
    const transformed: ScopePart[] = [];
    let allOk = localParts.length > 0 || visibleChildren.every((child) => child.hole);
    for (const part of localParts) {
      const placed = transformGroupSolid(brep, part.solid, shape, stretch);
      if (!placed) {
        allOk = false;
        break;
      }
      transformed.push({ ...part, solid: placed, box: builtAabb(placed, shape), knownNonSpeckSolid: undefined, rebuildShape: undefined });
    }
    if (allOk) {
      skipped.push(...localSkipped);
      return transformed;
    }
    if (budget.stretching) budget.stretching.round.length = noted;
    if (occtKernel()) {
      const cached = budget.importedStepCache ? new Set(budget.importedStepCache.values()) : null;
      for (const part of transformed) if (!cached?.has(part.solid)) deleteSolid(part.solid);
      for (const part of localParts) if (!cached?.has(part.solid)) deleteSolid(part.solid);
    }
  }
  return buildScope(brep, openedGroupParts(shape), skipped, budget, true, join);
}

/**
 * Collects the cutters of a hole-only group that does not open as drawn (stretched unevenly over a turned part or
 * curved text). Collecting in the group's own frame keeps `hole: true` on every part — so corner reliefs, drill
 * points, screw-boss pockets and tube holes keep their hole geometry instead of being built as solids — then
 * stretches and places each cutter into world space.
 */
async function collectStretchedGroupHoles(
  brep: Brep,
  shape: WorkplaneShape,
  skipped: SkippedShape[],
  budget: ExactExportBudget,
): Promise<ScopeHole[] | null> {
  const rawChildren = shape.groupedShapes ?? [];
  const visibleChildren = rawChildren.filter((child) => !child.hidden);
  if (visibleChildren.length === 0 || visibleChildren.some((child) => child.kind === "thread")) return null;
  const stretch = groupedContentScale(shape, localGroupBounds(rawChildren));
  const localSkipped: SkippedShape[] = [];
  markOpenedByTheCut(shape, rawChildren);
  const localHoles: ScopeHole[] = [];
  const noted = budget.stretching?.round.length ?? 0;
  await collectHoles(brep, visibleChildren, localSkipped, localHoles, budget);
  stretchRoundParts(budget, noted, stretch);
  const transformed: ScopeHole[] = [];
  let allOk = localHoles.length > 0 || localSkipped.length === 0;
  if (allOk) {
    for (const hole of localHoles) {
      const placed = transformGroupSolid(brep, hole.solid, shape, stretch);
      if (!placed) {
        allOk = false;
        break;
      }
      transformed.push({ ...hole, solid: placed, box: builtAabb(placed, shape), rebuildShape: undefined });
    }
  }
  if (allOk) {
    skipped.push(...localSkipped);
    return transformed;
  }
  if (budget.stretching) budget.stretching.round.length = noted;
  if (occtKernel()) {
    const cached = budget.importedStepCache ? new Set(budget.importedStepCache.values()) : null;
    for (const hole of transformed) if (!cached?.has(hole.solid)) deleteSolid(hole.solid);
    for (const hole of localHoles) if (!cached?.has(hole.solid)) deleteSolid(hole.solid);
  }
  return null;
}

/**
 * The cutters among these shapes. A group set as a hole cuts what the group is, as the editor builds it: a group of
 * holes alone is opened into the holes it holds; a group with solids in it cuts its solids with its own holes taken out
 * of them first (Discussion #1748: a box with a capsule hole, set as a hole, trims a filleted capsule to the capsule's
 * outline - its box was left out and its capsule cut the body instead, leaving a thin ring).
 */
async function collectHoles(brep: Brep, shapes: WorkplaneShape[], skipped: SkippedShape[], holes: ScopeHole[], budget: ExactExportBudget) {
  // A bundle of holes among the holes of a group set as a hole is its holes too.
  for (const shape of withBundlesOpened(shapes).map((entry) => entry.shape).filter((s) => s.hole)) {
    const source = classifyStepSource(shape, true);
    if (source === "unsupported" && isOpenableGroup(shape)) {
      const rawVisible = (shape.groupedShapes ?? []).filter((child) => !child.hidden);
      const children = openedGroupParts(shape);
      if (children.some((child) => !child.hole)) {
        const inner = await buildOpenableGroupScope(brep, shape, skipped, budget);
        holes.push(...inner.map((part) => ({ box: part.box, solid: part.solid })));
      } else if (!groupOpensAsDrawn(shape)) {
        if (rawVisible.some((child) => !child.hole)) {
          // A group of solids turned into a hole cuts with its solid body stretched as drawn.
          const inner = await buildOpenableGroupScope(brep, { ...shape, hole: false }, skipped, budget);
          holes.push(...inner.map((part) => ({ box: part.box, solid: part.solid })));
        } else {
          // A hole-only group stretched unevenly cuts with its holes collected at their own size (keeping `hole: true`
          // so corner reliefs, drill points, screw-boss pockets and tube holes keep their hole form), then stretched.
          const stretched = await collectStretchedGroupHoles(brep, shape, skipped, budget);
          if (stretched) holes.push(...stretched);
          else await collectHoles(brep, children, skipped, holes, budget);
        }
      } else {
        // Nothing is cut in here, so the holes are stretched one by one also where a group of solids is scaled whole: a
        // drill tip, a corner relief and a tube's bore are only there as long as the part is a hole.
        await collectHoles(brep, children, skipped, holes, budget);
      }
      continue;
    }
    // A hole takes the same way to its exact body as a solid, including an imported or tool-made mesh whose faces
    // rebuild as exact analytic surfaces (slide-lid grooves, click-bump dimples, handle notches, hinge cuts).
    const { sourced, stretched } = await buildBodyAsDrawn(brep, shape, source, budget);
    const built = sourced ?? (shape.importedMesh && !shape.importedMesh.brepStep ? buildMeshMadeExact(brep, shape, budget) : null);
    if (!built || "skip" in built) {
      pushSkipped(skipped, shape, `hole ${built?.skip ?? unsupportedReason()}; cut omitted`, budget);
      continue;
    }
    skipped.push(...describeMissing(shape, built));
    if (!stretched) noteRoundPart(budget, shape, built.solid);
    if (sourced) {
      holes.push({ box: builtAabb(built.solid, shape), solid: built.solid, ...(!stretched && isCheapRebuildablePrimitive(shape, source) ? { rebuildShape: shape } : {}) });
      continue;
    }
    // The pieces of a mesh cut one by one, cloned, as they belong to the compound.
    const madeFrom = describe(shape, `hole ${MESH_NOT_EXACT_REASON}: no sound body came out of its cut; cut omitted`);
    const pieces = brep.getSolids(built.solid).map((solid) => orThrowBroken(brep.clone(solid)));
    const bodies = pieces.length > 1 && pieces.every((piece) => piece.ok) ? pieces.map((piece) => (piece as { value: unknown }).value as BrepSolid) : [built.solid];
    holes.push(...bodies.map((solid) => ({ box: builtAabb(solid, shape), solid, madeFrom })));
  }
}

/**
 * The solids of these shapes with the holes among them cut out; a group is a scope of its own. In a group (`inGroup`)
 * a tube's bore that cuts as a hole cuts the other parts too (#892); on the plate it does not, as in the STL. With
 * `join` the solids that touch are joined into one body with the group's name, as the editor shows the group (#2372).
 */
async function buildScope(brep: Brep, shapes: WorkplaneShape[], skipped: SkippedShape[], budget: ExactExportBudget, inGroup = false, join?: GroupJoin): Promise<ScopePart[]> {
  const opened = withBundlesOpened(shapes);
  const entries: ScopeEntry[] = inGroup ? withGroupBoresSplit(opened) : opened;
  const isBore = (entry: ScopeEntry) => entry.shape.hole === true && entry.boreOwner !== undefined;
  const holes: ScopeHole[] = [];
  await collectHoles(brep, entries.filter((entry) => entry.bundle === undefined && !isBore(entry)).map((entry) => entry.shape), skipped, holes, budget);
  // The holes of a bundle that has solids too, marked as that bundle's: they pass its own solids by.
  for (const bundle of new Set(entries.flatMap((entry) => (entry.bundle === undefined ? [] : [entry.bundle])))) {
    const own: ScopeHole[] = [];
    await collectHoles(brep, entries.filter((entry) => entry.bundle === bundle && !isBore(entry)).map((entry) => entry.shape), skipped, own, budget);
    holes.push(...own.map((hole) => ({ ...hole, bundle })));
  }
  // A tube's bore passes its own tube by, and the tube's bundle mates as any hole of a bundle does.
  for (const entry of entries.filter(isBore)) {
    const own: ScopeHole[] = [];
    await collectHoles(brep, [entry.shape], skipped, own, budget);
    holes.push(...own.map((hole) => ({ ...hole, bundle: entry.bundle, boreOwner: entry.boreOwner })));
  }

  const parts: ScopePart[] = [];
  for (const { shape, bundle, boreOwner, fromBundle } of entries.filter((entry) => !entry.shape.hole)) {
    let built: BuildOutcome;
    const source = classifyStepSource(shape, true);
    if (source === "unsupported" && isOpenableGroup(shape)) {
      // Its holes were cut inside; the holes around it still reach its bodies below.
      // Shown in one colour, its touching solids are one body; with Multicolor each part keeps its own (#2372). Where only
      // paint switched that on, the group is still one body, and its solids of one colour are joined.
      const showsParts = groupShowsPartColors(shape);
      const byColor = multicolorIsFromPaint(shape);
      const inner = await buildOpenableGroupScope(brep, shape, skipped, budget, showsParts && !byColor ? undefined : { name: shape.name, byColor });
      // A group shown in one colour gives it to all its parts, as the editor draws it; with Multicolor they keep their own (#1305).
      parts.push(...inner.map((part) => ({ ...part, ...(!showsParts ? { color: shape.color, ownBody: undefined } : shape.multicolor && !byColor ? { ownBody: true as const } : {}), bundle, fromBundle: part.fromBundle || fromBundle })));
      continue;
    }
    const { sourced, stretched } = await buildBodyAsDrawn(brep, shape, source, budget);
    if (sourced) {
      built = sourced;
    } else if (shape.importedMesh && !shape.importedMesh.brepStep) {
      built = buildMeshMadeExact(brep, shape, budget);
    } else {
      const reason = shape.kind === "mesh" ? "imported mesh has no B-Rep source; re-import as STEP to round-trip" : unsupportedReason();
      skipped.push(describe(shape, reason));
      continue;
    }
    if ("skip" in built) {
      pushSkipped(skipped, shape, built.skip, budget);
      continue;
    }
    skipped.push(...describeMissing(shape, built));
    if (!stretched) noteRoundPart(budget, shape, built.solid);
    parts.push({
      solid: built.solid,
      box: builtAabb(built.solid, shape),
      name: shape.name,
      kind: shape.kind,
      color: shape.color,
      bundle,
      boreOwner,
      fromBundle,
      ...(built.knownNonSpeckSolid ? { knownNonSpeckSolid: true } : {}),
      ...(!stretched && isCheapRebuildablePrimitive(shape, source) ? { rebuildShape: shape } : {}),
    });
  }

  // The number of a bundle, and of a tube's bore, counts in this scope only.
  const partOverlaps = parts.map((part) => ({
    part,
    overlapping: holes.filter((hole) => (hole.bundle === undefined || hole.bundle !== part.bundle)
      && (hole.boreOwner === undefined || hole.boreOwner !== part.boreOwner)
      && aabbsOverlap(part.box, hole.box)),
  }));
  // Keep untouched spares for checkedCut retries (and later bodies sharing a hole) without cloning every overlapping
  // hole across the whole scope up front: cheap analytic primitives rebuild on demand only if plain cutBodies fails or
  // comes out unsound, and non-primitive holes are cloned just before their first cut and released as soon as their
  // last overlapping body finishes.
  const kernelBefore = occtKernel();
  const remainingUses = new Map<ScopeHole, number>();
  for (const { overlapping } of partOverlaps) {
    for (const hole of overlapping) remainingUses.set(hole, (remainingUses.get(hole) ?? 0) + 1);
  }
  const holeSpares = new Map<ScopeHole, BrepSolid>();
  const poisonedHoles = new Set<ScopeHole>();
  const getHoleSpare = (hole: ScopeHole): BrepSolid => {
    const existing = holeSpares.get(hole);
    if (existing) return existing;
    const spare = hole.rebuildShape ? rebuildPrimitive(brep, hole.rebuildShape, hole.solid) : cloneForCut(brep, hole.solid);
    holeSpares.set(hole, spare);
    return spare;
  };
  let cutParts: ScopePart[];
  try {
    cutParts = partOverlaps.flatMap(({ part, overlapping }) => {
      if (overlapping.length === 0) return [part];
      const tempCutters: BrepSolid[] = [];
      let spareBody: BrepSolid | undefined;
      let keepSpareBody = false;
      try {
        for (const hole of overlapping) {
          if (!hole.rebuildShape && !holeSpares.has(hole)) holeSpares.set(hole, cloneForCut(brep, hole.solid));
        }
        const originals = overlapping.map((hole) => {
          if (!poisonedHoles.has(hole)) return hole.solid;
          const spare = getHoleSpare(hole);
          const fresh = cloneForCut(brep, spare);
          if (fresh !== spare) tempCutters.push(fresh);
          return fresh;
        });
        if (!part.rebuildShape) spareBody = cloneForCut(brep, part.solid);
        const getSpareBody = () => (spareBody ??= part.rebuildShape ? rebuildPrimitive(brep, part.rebuildShape, part.solid) : part.solid);
        const getSpares = () => overlapping.map(getHoleSpare);
        const onPlainUnsound = () => {
          for (const hole of overlapping) poisonedHoles.add(hole);
        };
        if (budget.stretching && !overlapping.some((hole) => hole.madeFrom) && !cutIsMeasured(part.solid, originals) && ![part.solid, ...originals].some(volumeTakesLong)) budget.stretching.unmeasured = true;
        const oneByOne = budget.stretching?.oneByOne && !overlapping.some((hole) => hole.madeFrom) ? checkedCut(brep, getSpareBody(), getSpares()) : null;
        let leftOut = false;
        const made = oneByOne ? oneByOne : overlapping.some((hole) => hole.madeFrom)
          ? cutWithMeshHoles(brep, part.solid, overlapping, originals, getSpares, skipped, getSpareBody, onPlainUnsound, () => { leftOut = true; })
          : cutExactHoles(brep, part.solid, originals, getSpares, getSpareBody, onPlainUnsound);
        // Holes left out of this body on purpose are named already, and would count as not made.
        const cut = made && made !== spareBody && !leftOut ? provenByMesh(
          brep, made, [part.solid, ...originals], () => [getSpareBody(), ...getSpares()], budget.proof,
          (kernel, [body, ...cutters], result, proof) => cutHoldsByMesh(kernel, body, cutters, result, proof), fuzzyCut,
        ) : made;
        if (cut) {
          // A hole that takes the body away whole leaves nothing to write, not an empty entry (Antigravity round 37).
          if (brep.getSolids(cut).length === 0) return [];
          if (spareBody && cut === spareBody) keepSpareBody = true;
          // The box of what is left, so joining asks what is really there.
          return [{ ...part, solid: cut, box: solidAabb(cut) ?? part.box, knownNonSpeckSolid: undefined, rebuildShape: undefined }];
        }
        skipped.push(holeCutSkipped(part));
        const cleanBody = getSpareBody();
        keepSpareBody = true;
        return [{ ...part, solid: cleanBody, knownNonSpeckSolid: undefined, rebuildShape: undefined }];
      } finally {
        if (kernelBefore && occtKernel() === kernelBefore) {
          if (!keepSpareBody && spareBody && spareBody !== part.solid) deleteSolid(spareBody);
          for (const temp of tempCutters) deleteSolid(temp);
          for (const hole of overlapping) {
            const left = (remainingUses.get(hole) ?? 1) - 1;
            remainingUses.set(hole, left);
            if (left <= 0) {
              const spare = holeSpares.get(hole);
              if (spare && spare !== hole.solid) deleteSolid(spare);
              holeSpares.delete(hole);
            }
          }
        }
      }
    });
  } finally {
    if (kernelBefore && occtKernel() === kernelBefore) {
      for (const [hole, spare] of holeSpares) {
        if (spare !== hole.solid) deleteSolid(spare);
      }
    }
  }
  const joined = !join ? cutParts : join.byColor ? joinTouchingPartsByColor(brep, cutParts, join.name, budget.proof) : joinTouchingParts(brep, cutParts, join.name, budget.proof);
  // A bundle's parts keep their mark, so a group further out leaves them apart as well.
  return joined.map(({ bundle: _bundle, boreOwner: _boreOwner, ...part }) => part);
}

/** The body less the cutters, or null where the kernel cannot: it may say so, or throw (like fuseBodies). */
function cutBodies(brep: Brep, body: BrepSolid, cutters: BrepSolid[]): BrepSolid | null {
  try {
    const cut = orThrowBroken(brep.cutAll(body, cutters));
    return cut.ok ? cut.value as BrepSolid : null;
  } catch (error) {
    throwIfKernelBroken(error);
    return null;
  }
}

/** Whether the kernel finds a body sound; a body it cannot judge counts as not. */
function isSound(solid: BrepSolid): boolean {
  const kernel = occtKernel();
  const id = (solid as { wrapped?: { id?: unknown } }).wrapped?.id;
  if (!kernel || typeof id !== "number") return false;
  try {
    return Boolean(kernel.isValid(id as ShapeHandle));
  } catch (error) {
    throwIfKernelBroken(error);
    return false;
  }
}

const releasedSolids = new WeakSet<object>();

function deleteSolid(solid: BrepSolid) {
  if (releasedSolids.has(solid)) return;
  if ("delete" in solid && typeof (solid as { delete?: () => void }).delete === "function") {
    releasedSolids.add(solid);
    try {
      (solid as { delete: () => void }).delete();
    } catch (error) {
      throwIfKernelBroken(error);
      // Already released or kernel dropped.
    }
  }
}

/**
 * Tracks every handle-backed shape returned by `brep` during one page-mode export so all of them are released in
 * `finally` without touching OCCT shapes created concurrently across `await`s (unlike `releaseSince`).
 */
function trackBrepSolids(brep: Brep, owned: Set<BrepSolid>): Brep {
  const keep = <T>(value: T): T => {
    if (value && typeof value === "object" && "delete" in value && typeof (value as { delete?: unknown }).delete === "function") {
      owned.add(value as unknown as BrepSolid);
    }
    return value;
  };
  const keepResult = <T extends { ok: boolean; value?: unknown }>(result: T): T => {
    if (result.ok) keep(result.value);
    return result;
  };
  const keepList = <T extends readonly unknown[]>(items: T): T => {
    for (const item of items) keep(item);
    return items;
  };
  // On an object of its own, not on the module: a bundler may freeze that, and a Proxy must then answer with the original.
  return new Proxy({} as Brep, {
    get(_own, prop) {
      const value: unknown = brep[prop as keyof Brep];
      if (typeof value !== "function") return value;
      switch (prop) {
        case "box":
        case "cylinder":
        case "cone":
        case "sphere":
        case "ellipsoid":
        case "translate":
        case "rotate":
        case "scale":
        case "mirror":
        case "compound":
          return (...args: unknown[]) => keep((value as (...a: unknown[]) => unknown).apply(brep, args));
        case "applyMatrix":
        case "fromBREP":
        case "cutAll":
        case "fuseAll":
        case "clone":
        case "simplify":
          return (...args: unknown[]) => keepResult((value as (...a: unknown[]) => { ok: boolean; value?: unknown }).apply(brep, args));
        case "importSTEP":
          return async (...args: unknown[]) => keepResult(await (value as (...a: unknown[]) => Promise<{ ok: boolean; value?: unknown }>).apply(brep, args));
        case "getSolids":
        case "getShells":
        case "getFaces":
          return (...args: unknown[]) => keepList((value as (...a: unknown[]) => readonly unknown[]).apply(brep, args));
        default:
          return value.bind(brep);
      }
    },
  });
}

/**
 * Clones a solid as an untouched spare before a plain boolean cut so OCCT's in-place tolerance widening on the
 * original input handles cannot corrupt a later checkedCut retry (or another body sharing the same hole).
 */
function cloneForCut(brep: Brep, solid: BrepSolid): BrepSolid {
  try {
    const copy = orThrowBroken(brep.clone(solid));
    return copy.ok ? copy.value as BrepSolid : solid;
  } catch (error) {
    throwIfKernelBroken(error);
    return solid;
  }
}

/**
 * The plain cut where it is sound and took what it should (cutHoldsWhatItShould), the checked one where that is the one to
 * take, or null where the caller has to decide: no plain cut, or an unsound one. Not `measured` (cutIsMeasured), a sound
 * plain cut stands, and no spares are built for it.
 */
function plainOrChecked(brep: Brep, measured: boolean, plain: BrepSolid | null, spareBody: () => BrepSolid, spares: () => readonly BrepSolid[], onPlainUnsound?: () => void): BrepSolid | null {
  if (!plain || (brep.getSolids(plain).length > 0 && !isSound(plain))) return null;
  if (!measured) return plain;
  if (cutFits(spareBody(), spares(), plain) || !isSound(spareBody())) return plain;
  onPlainUnsound?.();
  const checked = checkedCut(brep, spareBody(), spares());
  if (!checked) return plain;
  // Asked for the same measure, not whether the two agree: a small hole missed in a large plate is a hair of its volume.
  if (cutFits(spareBody(), spares(), checked, true)) {
    deleteSolid(plain);
    return checked;
  }
  deleteSolid(checked);
  return plain;
}

/** Whether measuring a cut of these takes no longer than making it: asked before the cut, of the bodies it is given. */
function cutIsMeasured(body: BrepSolid, cutters: readonly BrepSolid[]): boolean {
  const kernel = occtKernel();
  const ids = [body, ...cutters].map((solid) => kernelBodyOf(solid)?.id);
  if (!kernel || !ids.every((id): id is ShapeHandle => id !== undefined)) return false;
  try {
    return quickToShare(kernel, ids) && ![body, ...cutters].some(volumeTakesLong);
  } catch (error) {
    throwIfKernelBroken(error);
    return false;
  }
}

/** Whether the cut took from the body what the cutters share with it; one that cannot be measured, or only slowly, counts as right. */
function cutFits(body: BrepSolid, cutters: readonly BrepSolid[], cut: BrepSolid, mended = false): boolean {
  const kernel = occtKernel();
  const ids = [body, cut, ...cutters].map((solid) => kernelBodyOf(solid)?.id);
  if (!kernel || !ids.every((id): id is ShapeHandle => id !== undefined) || volumeTakesLong(cut)) return true;
  const [own, made, ...tools] = ids;
  try {
    return cutHoldsWhatItShould(kernel, own, tools, made, mended);
  } catch (error) {
    throwIfKernelBroken(error);
    return true;
  }
}

/**
 * The body less pure exact cutters: runs the plain cut on the originals (keeping 0-solid, sound, or unsound-body
 * results byte-identical to plain cutBodies) and retries on untouched spares with checkedCut when plain fails, comes
 * out unsound or did not take what it should, keeping plain if checkedCut gives nothing better.
 */
function cutExactHoles(
  brep: Brep,
  body: BrepSolid,
  cutters: BrepSolid[],
  getCutterSpares: () => readonly BrepSolid[],
  getBodySpare?: () => BrepSolid,
  onPlainUnsound?: () => void,
): BrepSolid | null {
  const kernelBefore = occtKernel();
  let ownedSpare: BrepSolid | undefined;
  const spareBodyOf = () => (getBodySpare ? getBodySpare() : (ownedSpare ??= cloneForCut(brep, body)));
  try {
    if (!getBodySpare) ownedSpare = cloneForCut(brep, body);
    const measured = cutIsMeasured(body, cutters);
    const plain = cutBodies(brep, body, cutters);
    const right = plainOrChecked(brep, measured, plain, spareBodyOf, getCutterSpares, onPlainUnsound);
    if (right) return right;
    const spareBody = spareBodyOf();
    if (plain && !isSound(spareBody)) return plain;
    onPlainUnsound?.();
    const checked = checkedCut(brep, spareBody, getCutterSpares());
    if (checked) {
      if (plain) deleteSolid(plain);
      return checked;
    }
    return plain;
  } finally {
    if (ownedSpare && kernelBefore && occtKernel() === kernelBefore && ownedSpare !== body) {
      deleteSolid(ownedSpare);
    }
  }
}

/**
 * The body less cutters some of which are meshes made exact. Such a cutter lies a few ten-thousandths off the faces it
 * meets, and the plain cut then left a box with a slide lid's grooves a body the kernel itself calls broken: it is cut
 * once more as the edge tool cuts, checked and with that much play. Where that gives no sound body either, the holes
 * from meshes stay out and are named.
 */
function cutWithMeshHoles(
  brep: Brep,
  body: BrepSolid,
  cutters: ScopeHole[],
  cutterOriginals: BrepSolid[],
  getCutterSpares: () => readonly BrepSolid[],
  skipped: SkippedShape[],
  getBodySpare?: () => BrepSolid,
  onPlainUnsound?: () => void,
  onLeftOut?: () => void,
): BrepSolid | null {
  const kernelBefore = occtKernel();
  let ownedSpare: BrepSolid | undefined;
  let keepSpare = false;
  const spareBodyOf = () => (getBodySpare ? getBodySpare() : (ownedSpare ??= cloneForCut(brep, body)));
  try {
    if (!getBodySpare) ownedSpare = cloneForCut(brep, body);
    const measured = cutIsMeasured(body, cutterOriginals);
    const plain = cutBodies(brep, body, cutterOriginals);
    const right = plainOrChecked(brep, measured, plain, spareBodyOf, getCutterSpares, onPlainUnsound);
    if (right) return right;
    const spareBody = spareBodyOf();
    if (plain && !isSound(spareBody)) return plain;
    onPlainUnsound?.();
    const cutterSpares = getCutterSpares();
    const checked = checkedCut(brep, spareBody, cutterSpares);
    if (checked) {
      if (plain) deleteSolid(plain);
      return checked;
    }
    if (plain) deleteSolid(plain);
    onLeftOut?.();
    for (const name of new Set(cutters.flatMap((hole) => (hole.madeFrom ? [hole.madeFrom] : [])))) {
      if (!skipped.includes(name)) skipped.push(name);
    }
    const exactIndices = cutters.flatMap((hole, index) => (hole.madeFrom ? [] : [index]));
    if (exactIndices.length === 0) {
      keepSpare = true;
      return spareBody;
    }
    const tempSolids: BrepSolid[] = [];
    try {
      const retryBody = cloneForCut(brep, spareBody);
      if (retryBody !== spareBody) tempSolids.push(retryBody);
      const exactSpares = exactIndices.map((index) => cutterSpares[index]);
      const retryCutters = exactSpares.map((spare) => {
        const fresh = cloneForCut(brep, spare);
        if (fresh !== spare) tempSolids.push(fresh);
        return fresh;
      });
      return cutExactHoles(brep, retryBody, retryCutters, () => exactSpares, () => spareBody);
    } finally {
      if (kernelBefore && occtKernel() === kernelBefore) {
        for (const temp of tempSolids) deleteSolid(temp);
      }
    }
  } finally {
    if (ownedSpare && !keepSpare && kernelBefore && occtKernel() === kernelBefore && ownedSpare !== body) {
      deleteSolid(ownedSpare);
    }
  }
}

/** The body less the cutters one after another, each cut checked (checkedHoleCut), or null where one does not come out sound. */
function checkedCut(brep: Brep, body: BrepSolid, cutters: readonly BrepSolid[]): BrepSolid | null {
  const kernel = occtKernel();
  const ids = [body, ...cutters].map((solid) => (solid as { wrapped?: { id?: unknown } }).wrapped?.id);
  if (!kernel || !ids.every((id) => typeof id === "number")) return null;
  const [start, ...tools] = ids as number[];
  // As in buildPlacedBody: out of the kernel as BREP text, so that everything made on the way can go.
  const mark = kernel.checkpoint();
  let text: string;
  try {
    const merges = {};
    // Copy the caller's body and each tool and run fuzzy cuts on a copy so a near-flush hole that fuzzyCut misses
    // does not widen tolerances on the body or shared holes (#2847).
    let current = kernel.copy(start as ShapeHandle);
    for (const tool of tools) {
      current = checkedHoleCut(kernel, current, kernel.copy(tool as ShapeHandle), (cad, shape) => Boolean(cad.isValid(shape)), merges, true);
    }
    text = kernel.toBREP(current);
  } catch (error) {
    throwIfKernelBroken(error);
    return null;
  } finally {
    if (occtKernel() === kernel) releaseKernelSince(kernel, mark);
  }
  const restored = brep.fromBREP(text);
  return restored.ok ? restored.value as unknown as BrepSolid : null;
}

/**
 * What a body with a wall written out after an offset became, held against its meshes (stepMeshProof): `holds` says whether
 * it is right. A wrong one is made anew from `fresh`, one body at a time and with the play of the edge tool; null where that
 * is wrong as well. What cannot be told stays as it is, as does everything once the time for looking is used up.
 */
function provenByMesh(
  brep: Brep,
  made: BrepSolid,
  given: readonly BrepSolid[],
  fresh: () => readonly BrepSolid[],
  proof: MeshProof | undefined,
  holds: (kernel: OcctKernel, given: ShapeHandle[], made: ShapeHandle, proof: MeshProof) => boolean | null,
  anew: (kernel: OcctKernel, one: ShapeHandle, next: ShapeHandle) => ShapeHandle,
): BrepSolid | null {
  const kernel = occtKernel();
  const idsOf = (solids: readonly BrepSolid[]) => solids.flatMap((solid) => kernelBodyOf(solid)?.id ?? []);
  const [id] = idsOf([made]);
  const ids = idsOf(given);
  if (!proof || !kernel || id === undefined || ids.length < given.length) return made;
  let wrong = false;
  let text: string | null = null;
  try {
    if (!hasWrittenOutWall(kernel, ids)) return made;
    wrong = holds(kernel, ids, id, proof) === false;
    if (!wrong) return made;
    const own = idsOf(fresh());
    const mark = kernel.checkpoint();
    try {
      const again = own.slice(1).reduce((one, next) => anew(kernel, one, kernel.copy(next)), kernel.copy(own[0]));
      if (kernel.isValid(again) && holds(kernel, ids, again, proof)) text = kernel.toBREP(again);
    } finally {
      if (occtKernel() === kernel) releaseKernelSince(kernel, mark);
    }
  } catch (error) {
    throwIfKernelBroken(error);
    if (!wrong) return made;
  }
  const restored = text === null ? null : brep.fromBREP(text);
  // One handed on as it is belongs to the caller still.
  if (!given.includes(made) && !fresh().includes(made)) deleteSolid(made);
  return restored?.ok ? restored.value as unknown as BrepSolid : null;
}

/** The bodies joined, or null where the kernel cannot: it may say so, or throw (issue #2792, where that lost the file). */
function fuseBodies(brep: Brep, bodies: BrepSolid[]): BrepSolid | null {
  try {
    const fused = orThrowBroken(brep.fuseAll(bodies as Parameters<Brep["fuseAll"]>[0]));
    return fused.ok ? fused.value as BrepSolid : null;
  } catch (error) {
    throwIfKernelBroken(error);
    return null;
  }
}

/**
 * A join without the specks the kernel now and then leaves beside the body it made (0.0000 mm³ next to 502): counted as
 * bodies of their own, they made joined parts look as if they had not met, and the parts went out one inside another.
 */
function withoutSpecks(brep: Brep, joined: BrepSolid): BrepSolid {
  const solids = brep.getSolids(joined);
  if (solids.length < 2) return joined;
  const kept = solids.filter((solid) => {
    if (volumeTakesLong(solid)) return true;
    const volume = volumeAlone(solid);
    return volume === null || volume >= STEP_BODY_MIN_VOLUME;
  });
  if (kept.length === 0 || kept.length === solids.length) return joined;
  // Cloned, as the solids belong to the join and go with it: brepjs hands the same ones to whoever asks next.
  const own = kept.length === 1 ? orThrowBroken(brep.clone(kept[0])) : null;
  if (own && !own.ok) return joined;
  const result = (own ? own.value : brep.compound(kept)) as BrepSolid;
  deleteSolid(joined);
  return result;
}

/** Matches cadFlushParts.ts MOST_FACES (600) and TOUCHING (1e-3) with margin for body-level AABB pruning. */
const FLUSH_MAX_FACES = 600;
const FLUSH_NEIGHBOR_MARGIN = 2e-3;

function boxesNear(
  a: ReturnType<OcctKernel["getBoundingBox"]>,
  b: ReturnType<OcctKernel["getBoundingBox"]>,
  margin: number,
): boolean {
  return a.xmin <= b.xmax + margin && b.xmin <= a.xmax + margin
    && a.ymin <= b.ymax + margin && b.ymin <= a.ymax + margin
    && a.zmin <= b.zmax + margin && b.zmin <= a.zmax + margin;
}

/**
 * The bodies with their walls exactly flush where only rounding keeps them apart (flushMove), as the edge tool joins a
 * group (Issue #3147): 0.000002 mm off, the file got a step that high round the wall. Each is moved to those before it. A
 * body that has nothing to win is handed on as it is; `moved` are the new ones, the caller's to let go of.
 */
function flushBodies(brep: Brep, bodies: BrepSolid[]): { bodies: BrepSolid[]; moved: BrepSolid[] } {
  const kernel = occtKernel();
  const moved: BrepSolid[] = [];
  if (!kernel) return { bodies, moved };
  type Box = ReturnType<OcctKernel["getBoundingBox"]>;
  const flush: BrepSolid[] = [];
  const placedEntries: Array<{ id: ShapeHandle; box?: Box }> = [];
  let beforeFaces = 0;
  for (const solid of bodies) {
    let placed = solid;
    let before: ShapeHandle | null = null;
    try {
      const own = kernelBodyOf(solid)?.id;
      if (own !== undefined && beforeFaces < FLUSH_MAX_FACES) {
        const ownFaces = kernel.subShapeCount(own, "face");
        let ownBox: Box | undefined;
        if (placedEntries.length > 0 && beforeFaces + ownFaces <= FLUSH_MAX_FACES) {
          ownBox = kernel.getBoundingBox(own, { precise: false });
          const neighbors: ShapeHandle[] = [];
          for (const entry of placedEntries) {
            entry.box ??= kernel.getBoundingBox(entry.id, { precise: false });
            if (boxesNear(entry.box, ownBox, FLUSH_NEIGHBOR_MARGIN)) neighbors.push(entry.id);
          }
          if (neighbors.length > 0) {
            if (neighbors.length > 1) before = kernel.makeCompound(neighbors);
            const move = flushMove(kernel, before ?? neighbors[0], own);
            if (move) {
              placed = brep.translate(solid as Parameters<Brep["translate"]>[0], [...move]) as BrepSolid;
              moved.push(placed);
              ownBox = undefined;
            }
          }
        }
        const placedId = kernelBodyOf(placed)?.id;
        if (placedId !== undefined) {
          placedEntries.push({ id: placedId, box: ownBox });
          beforeFaces += ownFaces;
        }
      }
    } catch (error) {
      throwIfKernelBroken(error);
    } finally {
      if (before !== null && occtKernel() === kernel) releaseKernelHandles(kernel, [before]);
    }
    flush.push(placed);
  }
  return { bodies: flush, moved };
}

/**
 * The join with the faces and edges that run on from one body to the next made one: a frame on a plate of its own size
 * went out with every wall and upright edge in two pieces. As it was where the kernel makes something else of it: not
 * valid, not as many bodies, another volume, or a surface with gaps (withoutOpenedMesh).
 */
function withSeamsMerged(brep: Brep, joined: BrepSolid): BrepSolid {
  const body = kernelBodyOf(joined);
  if (!body || volumeTakesLong(joined)) return joined;
  const { kernel, id } = body;
  let merged: BrepSolid | null = null;
  try {
    const result = orThrowBroken(brep.simplify(joined as Parameters<Brep["simplify"]>[0]));
    if (!result.ok) return joined;
    merged = result.value as BrepSolid;
    const made = kernelBodyOf(merged)?.id;
    // Nothing ran on: the join as it is, and nothing to check.
    if (made !== undefined && (["face", "edge"] as const).every((kind) => kernel.subShapeCount(id, kind) === kernel.subShapeCount(made, kind))) {
      const spare = merged;
      merged = null;
      deleteSolid(spare);
      return joined;
    }
    const isValid = (cad: OcctKernel, shape: ShapeHandle) => Boolean(cad.isValid(shape));
    const [was, is] = [volumeAlone(joined), volumeAlone(merged)];
    const same = made !== undefined && was !== null && is !== null && Math.abs(was - is) <= 1e-6 * was + 1e-3
      && kernel.subShapeCount(id, "solid") === kernel.subShapeCount(made, "solid")
      && isValid(kernel, made) && withoutOpenedMesh(kernel, made, id, isValid) === made;
    const [kept, dropped] = same ? [merged, joined] : [joined, merged];
    merged = null;
    deleteSolid(dropped);
    return kept;
  } catch (error) {
    throwIfKernelBroken(error);
    if (merged) deleteSolid(merged);
    return joined;
  }
}

/** joinedWhole with the walls flush, without the specks and the seams of the join. */
function joinBodies(brep: Brep, bodies: BrepSolid[], proof?: MeshProof): BrepSolid | null {
  const kernel = occtKernel();
  const flush = flushBodies(brep, bodies);
  try {
    const joined = joinedWhole(brep, flush.bodies, proof) ?? (flush.moved.length > 0 ? joinedWhole(brep, bodies, proof) : null);
    return joined && withSeamsMerged(brep, withoutSpecks(brep, joined));
  } finally {
    // Not in a kernel that broke on the way: what it held is gone with it.
    if (occtKernel() === kernel) for (const solid of flush.moved) deleteSolid(solid);
  }
}

/**
 * fuseBodies, checked (after Issue #2847): with faces a millionth of a millimetre out of flush the kernel now and then leaves
 * a body out, or a piece of one, valid and without a word. A join that does not hold them all is made anew as the edge tool
 * joins (checkedFuse); null where that does not either: the parts then stay bodies of their own, and nothing is lost.
 */
function joinedWhole(brep: Brep, bodies: BrepSolid[], proof?: MeshProof): BrepSolid | null {
  const kernel = occtKernel();
  const ids = bodies.map((solid) => kernelBodyOf(solid)?.id);
  if (!kernel || !ids.every((id): id is ShapeHandle => id !== undefined) || bodies.some(volumeTakesLong)) {
    const joined = fuseBodies(brep, bodies);
    return joined && provenByMesh(brep, joined, bodies, () => bodies, proof, joinHoldsByMesh, fuzzyJoin);
  }
  const spares: ShapeHandle[] = [];
  const fits = (joined: BrepSolid, mended = false) => {
    const made = kernelBodyOf(joined);
    try {
      return !made || joinHoldsAll(kernel, spares, made.id, mended);
    } catch (error) {
      throwIfKernelBroken(error);
      return true;
    }
  };
  try {
    // Copied first: a join can widen the tolerances of what it is given.
    for (const id of ids) spares.push(kernel.copy(id));
    const plain = fuseBodies(brep, bodies);
    if (!plain || fits(plain)) return plain;
    const checked = checkedJoin(brep, spares);
    if (checked && fits(checked, true)) {
      deleteSolid(plain);
      return checked;
    }
    // It may be the measuring that came out wrong: the plain one can still be right measured the other way. With more bodies
    // than joinOneByOne takes, null would leave them all apart: there two joins that hold as much bear each other out. With
    // fewer it joins them in pairs, as both joins can lose the same piece.
    const [one, two] = [plain, checked].map((solid) => (solid ? volumeAlone(solid) : null));
    if (checked) deleteSolid(checked);
    const count = spares.reduce((sum, id) => sum + kernel.subShapeCount(id, "solid"), 0);
    if (count > JOIN_ONE_BY_ONE_LIMIT && one !== null && two !== null && one > 0 && Math.abs(one - two) <= 1e-6 * one + 1e-3) return plain;
    if (fits(plain, true)) return plain;
    deleteSolid(plain);
    return null;
  } finally {
    if (occtKernel() === kernel) releaseKernelHandles(kernel, spares);
  }
}

/** The bodies joined one after another, each join checked (checkedFuse), or null where one does not come out right. */
function checkedJoin(brep: Brep, bodies: readonly ShapeHandle[]): BrepSolid | null {
  const kernel = occtKernel();
  if (!kernel) return null;
  const mark = kernel.checkpoint();
  let text: string;
  try {
    const isValid = (cad: OcctKernel, shape: ShapeHandle) => Boolean(cad.isValid(shape));
    const soFar = {};
    let current = kernel.copy(bodies[0]);
    for (const body of bodies.slice(1)) current = checkedFuse(kernel, current, kernel.copy(body), isValid, soFar);
    if (!isValid(kernel, current)) return null;
    text = kernel.toBREP(current);
  } catch (error) {
    throwIfKernelBroken(error);
    return null;
  } finally {
    if (occtKernel() === kernel) releaseKernelSince(kernel, mark);
  }
  const restored = brep.fromBREP(text);
  return restored.ok ? restored.value as unknown as BrepSolid : null;
}

/** More bodies than this are not joined one by one: each join takes as long as the whole did. */
const JOIN_ONE_BY_ONE_LIMIT = 16;

/**
 * A cluster the kernel could not join in one go, joined body by body: one post that will not join leaves the others
 * joined and stays a body of its own.
 */
function joinOneByOne(brep: Brep, cluster: ScopePart[], name: string, proof?: MeshProof): ScopePart[] {
  const bodies: ScopePart[] = [];
  for (const part of cluster) {
    const solids = brep.getSolids(part.solid);
    if (bodies.length + Math.max(1, solids.length) > JOIN_ONE_BY_ONE_LIMIT) return cluster;
    if (solids.length < 2) {
      bodies.push(part);
      continue;
    }
    // Cloned, as the solids belong to the compound.
    for (const solid of solids) {
      const own = orThrowBroken(brep.clone(solid));
      if (!own.ok) return cluster;
      bodies.push({ ...part, solid: own.value as BrepSolid, box: solidAabb(own.value as BrepSolid) ?? part.box });
    }
  }
  const joined: ScopePart[] = [];
  for (const body of bodies) {
    let current = body;
    // A body that joins one of those before it may bridge it to another.
    for (let index = joined.length - 1; index >= 0; index -= 1) {
      const other = joined[index];
      if (!aabbsOverlap(current.box, other.box)) continue;
      const fused = joinBodies(brep, [other.solid, current.solid], proof);
      if (!fused || brep.getSolids(fused).length !== 1) continue;
      joined.splice(index, 1);
      // The fused body is no longer the primitive `other` was built from: a lazy rebuild would bring back only that part.
      current = { ...other, name, solid: fused, rebuildShape: undefined, box: solidAabb(fused) ?? {
        min: [0, 1, 2].map((axis) => Math.min(other.box.min[axis], current.box.min[axis])) as Aabb["min"],
        max: [0, 1, 2].map((axis) => Math.max(other.box.max[axis], current.box.max[axis])) as Aabb["max"],
      } };
    }
    joined.push(current);
  }
  return joined;
}

/**
 * The solids of a plain group joined where they meet, as the editor and the STL show the group: one body, not an
 * assembly of overlapping parts (#2372: two overlapping boxes went to a CNC service as two bodies). Parts whose boxes
 * meet are joined; parts apart from the rest stay bodies of their own. The parts of a bundle in the group stay apart,
 * as a bundle keeps them. Where the kernel cannot join them all, those it can are joined (joinOneByOne). Boxes can meet where the bodies
 * do not (two turned bars side by side, boxes touching at an edge): the kernel then hands back a compound of the
 * bodies it could not join, which the file would carry as one assembly entry without its colour. Such a cluster goes
 * out as its parts, or, where some of them joined, as the bodies that came out of it.
 */
function joinTouchingParts(brep: Brep, parts: ScopePart[], name: string, proof?: MeshProof): ScopePart[] {
  const joinable = parts.filter((part) => !part.fromBundle);
  if (joinable.length < 2) return parts;
  // Clusters of parts whose boxes meet, directly or through others.
  const clusters: ScopePart[][] = [];
  for (const part of joinable) {
    const meeting = clusters.filter((cluster) => cluster.some((other) => aabbsOverlap(part.box, other.box)));
    const merged = [part, ...meeting.flat()];
    for (const cluster of meeting) clusters.splice(clusters.indexOf(cluster), 1);
    clusters.push(merged);
  }
  const joined = clusters.map((cluster) => {
    if (cluster.length === 1) return cluster[0];
    const fused = joinBodies(brep, cluster.map((part) => part.solid), proof);
    if (!fused) return joinOneByOne(brep, cluster, name, proof);
    const box: Aabb = {
      min: [0, 1, 2].map((axis) => Math.min(...cluster.map((part) => part.box.min[axis]))) as Aabb["min"],
      max: [0, 1, 2].map((axis) => Math.max(...cluster.map((part) => part.box.max[axis]))) as Aabb["max"],
    };
    const joinedPart = { box, name, kind: cluster[0].kind, color: cluster[0].color };
    const solids = brep.getSolids(fused);
    if (solids.length <= 1) return { ...joinedPart, solid: fused };
    // A text of several letters or a hinge is several solids already: nothing joined unless the count went down.
    const given = cluster.reduce((sum, part) => sum + Math.max(1, brep.getSolids(part.solid).length), 0);
    if (solids.length >= given) return cluster;
    // Some joined, some not: each body that came out on its own. Cloned, as the solids belong to the compound.
    const apart: ScopePart[] = [];
    for (const solid of solids) {
      const own = orThrowBroken(brep.clone(solid));
      if (!own.ok) return cluster;
      apart.push({ ...joinedPart, solid: own.value as BrepSolid, box: solidAabb(own.value as BrepSolid) ?? box });
    }
    return apart;
  }).flat();
  return [...joined, ...parts.filter((part) => part.fromBundle)];
}

/**
 * The same for a group that paint switched to Multicolor: only solids of one colour are joined, each keeps its colour. A
 * painted body with a face pushed out went out as two touching bodies. The parts of a group inside it that was set to
 * Multicolor by hand stay apart (`ownBody`), as that group keeps them.
 */
function joinTouchingPartsByColor(brep: Brep, parts: ScopePart[], name: string, proof?: MeshProof): ScopePart[] {
  const byColor = new Map<string, ScopePart[]>();
  for (const part of parts.filter((part) => !part.fromBundle && !part.ownBody)) {
    const key = exportColorKey(part.color) ?? part.color;
    byColor.set(key, [...(byColor.get(key) ?? []), part]);
  }
  return [...[...byColor.values()].flatMap((same) => joinTouchingParts(brep, same, name, proof)), ...parts.filter((part) => part.fromBundle || part.ownBody)];
}

/**
 * The colour as the kernel takes it for the file: sRGB on the 0-255 scale, as it shows here. Up to occt-wasm 5.8 the
 * kernel took it as linear light and turned it into sRGB on writing, so layerling handed it over linearised (else
 * #d12a2a came out as #ea7171); since 5.9 it stores the colour as given, and the linearised one came out as #a30606.
 */
export function stepColorForKernel(color: string): [number, number, number, number] {
  const normalized = normalizeHexColor(color);
  const hex = normalized ? normalized.slice(1) : "ff0000";
  const channel = (offset: number) => parseInt(hex.slice(offset, offset + 2), 16);
  return [channel(0), channel(2), channel(4), 255];
}

/** Strips C0/DEL control characters from a STEP product name before handing it to OCCT. */
export function sanitizeStepPartName(name: string): string {
  return name.replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

function encodeStepEscapedRuns(inner: string, escapeAscii: boolean): string {
  let out = "";
  let mode: "" | "x2" | "x4" = "";
  for (const ch of inner) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0x20 && cp <= 0x7e) {
      if (mode) {
        out += "\\X0\\";
        mode = "";
      }
      out += escapeAscii && (ch === "'" || ch === "\\") ? (ch === "'" ? "''" : "\\\\") : ch;
    } else if (cp >= 0x80 && cp <= 0xffff) {
      if (mode === "x4") {
        out += "\\X0\\";
        mode = "";
      }
      if (mode !== "x2") {
        out += "\\X2\\";
        mode = "x2";
      }
      out += cp.toString(16).toUpperCase().padStart(4, "0");
    } else if (cp > 0xffff) {
      if (mode === "x2") {
        out += "\\X0\\";
        mode = "";
      }
      if (mode !== "x4") {
        out += "\\X4\\";
        mode = "x4";
      }
      out += cp.toString(16).toUpperCase().padStart(8, "0");
    }
  }
  if (mode) out += "\\X0\\";
  return out;
}

/**
 * ISO 10303-21 section 7.3.3.1 restricts STEP Part 21 string literals to printable 7-bit ASCII (0x20..0x7E).
 * OCCT writes UTF-8 bytes verbatim into single-quoted literals; encode non-ASCII runs as \X2\...\X0\ (BMP)
 * and \X4\...\X0\ (astral) so strict CAD importers accept the file. Pure ASCII STEP files are returned untouched.
 */
export function encodeStepNonAsciiStrings(step: string): string {
  if (/^[\n\r\x20-\x7e]*$/.test(step)) return step;
  return step.replace(/\/\*[\s\S]*?\*\/|'(?:''|[^'])*'/g, (token) => {
    if (token.startsWith("/*") || /^[\x20-\x7e]*$/.test(token)) return token;
    return `'${encodeStepEscapedRuns(token.slice(1, -1), false)}'`;
  });
}

/**
 * Replaces non-ASCII part names with short ASCII placeholders before handing them to OCCT's STEP writer, then
 * restores them as ISO 10303-21 \X2\/\X4\ escapes afterwards. OCCT's StepWriter wraps long string literals at
 * ~71 bytes; raw multi-byte UTF-8 sequences that cross that column boundary get split by a newline and decoded as
 * U+FFFD before JS ever sees the text.
 */
function prepareStepPartNames(list: readonly { name: string }[]) {
  const hasNonAscii = list.some((part) => /[^\x20-\x7e]/.test(part.name));
  if (!hasNonAscii) return { names: list.map((part) => part.name), restore: (step: string) => step };
  let prefix = "LYLSTEPN";
  while (list.some((part) => part.name.includes(prefix))) prefix += "X";
  const encoded = new Map<string, string>();
  const names = list.map((part, index) => {
    if (!/[^\x20-\x7e]/.test(part.name)) return part.name;
    const placeholder = `${prefix}${index}Z`;
    encoded.set(placeholder, encodeStepEscapedRuns(part.name, true));
    return placeholder;
  });
  const tokenPattern = new RegExp(`${prefix}\\d+Z`, "g");
  const restore = (step: string) => step.replace(/\/\*[\s\S]*?\*\/|'(?:''|[^'])*'/g, (token) => {
    if (token.startsWith("/*")) return token;
    const flat = token.includes("\n") || token.includes("\r") ? token.replace(/\r?\n/g, "") : token;
    if (!flat.includes(prefix)) return token;
    return flat.replace(tokenPattern, (match) => encoded.get(match) ?? match);
  });
  return { names, restore };
}

/**
 * Lets go of what an export made. A kernel that breaks over it is dropped, so the next export loads a fresh one, but the
 * file already written still goes out, and an error already on its way is not replaced.
 */
function tidyUp(letGo: () => void) {
  try {
    letGo();
  } catch (error) {
    // releaseKernelSince has dropped a broken one already.
    if (!occtKernel()) return;
    try {
      throwIfKernelBroken(error);
    } catch {
      // Dropped.
    }
  }
}

/** A body whose round faces would come back from the file broken at their poles, put right for the file (lib/stepPoleFaces.ts). */
function withPoleFacesForFile(brep: Brep, solid: BrepSolid, budget: PoleFaceBudget): BrepSolid {
  const body = kernelBodyOf(solid);
  if (!body) return solid;
  try {
    const text = repairedPoleFacesBrep(body.kernel, body.id, budget);
    if (text === null) return solid;
    const restored = brep.fromBREP(text);
    return restored.ok ? (restored.value as unknown as BrepSolid) : solid;
  } catch (error) {
    throwIfKernelBroken(error);
    // It goes out as it is.
    return solid;
  }
}

type FilePart = { shape: BrepSolid; ownName: string; kind: WorkplaneShape["kind"] };

/**
 * The parts of a finished file, each as it comes back from there (lib/stepReadBack.ts): one that would come back as
 * another body goes in with flat faces instead. Where that fails, one that only comes back unsound goes in as it is, and one
 * with another volume or number of solids is left out and named.
 */
function withBodiesThatComeBack<Part extends FilePart>(brep: Brep, parts: Part[], step: string, write: (parts: Part[]) => string): { parts: Part[]; leftOut: SkippedShape[]; changed: boolean } {
  const asItWas = { parts, leftOut: [], changed: false };
  const kernel = occtKernel();
  const ids = parts.map((part) => kernelBodyOf(part.shape)?.id);
  if (!kernel || !ids.every((id): id is ShapeHandle => id !== undefined)) return asItWas;
  const until = performance.now() + READ_BACK_BUDGET_MS;
  const asked = bodiesToReadBack(kernel, ids, until);
  if (!asked.length || performance.now() > until) return asItWas;
  const comesBack = (list: Part[], text = write(list), evenUnsound = false) => bodiesComeBack(kernel, list.map((part) => kernelBodyOf(part.shape)!.id), text, evenUnsound);
  const some = asked.map((index) => parts[index]);
  if (comesBack(some, some.length === parts.length ? step : write(some))) return asItWas;
  const leftOut: SkippedShape[] = [];
  const sure = parts.flatMap((part, index) => {
    // A body the cuts left unsound in the kernel goes in as it is: flat faces would only make the wrong body look sound.
    if (!asked.includes(index) || performance.now() > until || !kernel.isValid(ids[index]) || (some.length > 1 && comesBack([part]))) return [part];
    for (const way of FACET_WAYS) {
      if (performance.now() > until) return [part];
      const text = facettedBrep(kernel, ids[index], way);
      const restored = text === null ? null : brep.fromBREP(text);
      if (!restored?.ok) continue;
      const flat = { ...part, shape: restored.value as unknown as BrepSolid };
      if (comesBack([flat])) return [flat];
      deleteSolid(flat.shape);
    }
    if (performance.now() > until) return [part];
    // Only marked as unsound, but with its volume: other programs often heal it, so it goes in as it is.
    if (comesBack([part], write([part]), true)) return [part];
    leftOut.push({ name: part.ownName, kind: part.kind, reason: "failed: the body does not come back from a STEP file as it went in", code: "failed" });
    return [];
  });
  return { parts: sure, leftOut, changed: leftOut.length > 0 || sure.some((part, index) => part !== parts[index]) };
}

/**
 * Works with the exact bodies of a selection as the STEP file would get them, in the scene's coordinates: the solids
 * that touch joined into one, the holes cut. Null, without calling `use`, as soon as one of them has no exact body (a
 * mesh is not made exact here) or they do not come to the volume the drawn bodies have. What `use` gets is let go of
 * when it returns; it must not wait for anything.
 */
export async function withExactBodies<T>(shapes: readonly WorkplaneShape[], volume: number, use: (kernel: OcctKernel, bodies: ShapeHandle[]) => T): Promise<T | null> {
  // Its stored exact body has the wrong roundings, stretched ones.
  const stretched = (shape: WorkplaneShape): boolean => resizedWithPreservedEdges(shape) || Boolean(shape.groupedShapes?.some(stretched));
  if (shapes.some(stretched)) return null;
  await ensureVasePatternMapsForShapes([...shapes]);
  const brep = await loadBrepWithOcct();
  const kernel = occtKernel();
  if (!kernel) return null;
  // As in the export below: on the page other work may make kernel shapes while this waits.
  const mark = typeof window === "undefined" ? kernel.checkpoint() : undefined;
  const owned = mark === undefined ? new Set<BrepSolid>() : null;
  const activeBrep = owned ? trackBrepSolids(brep, owned) : brep;
  const importedStepCache = new Map<string, BrepSolid | null>();
  const energyChainCache = new Map<string, CachedEnergyChainSolid | { skip: string }>();
  try {
    const skipped: SkippedShape[] = [];
    // No time for meshes: one that would have to be made exact is left out, and that ends it.
    const parts = await buildScope(activeBrep, [...shapes], skipped, { until: performance.now(), importedStepCache, energyChainCache, differsCache: new WeakMap() });
    if (skipped.length || !parts.length || occtKernel() !== kernel) return null;
    const joined = parts.length > 1 ? joinTouchingParts(activeBrep, parts.map(({ fromBundle: _fromBundle, ownBody: _ownBody, ...part }) => part), parts[0].name) : parts;
    const bodies = joined.map((part) => kernelBodyOf(part.solid)?.id);
    if (bodies.some((id) => id === undefined)) return null;
    const sum = (bodies as ShapeHandle[]).reduce((total, id) => total + quickVolume(kernel, id), 0);
    if (!(Math.abs(sum - volume) <= 0.01 * volume + 0.05)) return null;
    return use(kernel, bodies as ShapeHandle[]);
  } catch (error) {
    throwIfKernelBroken(error);
    throw error;
  } finally {
    if (occtKernel() === kernel) tidyUp(() => {
      if (mark !== undefined) {
        releaseKernelSince(kernel, mark);
        return;
      }
      for (const cached of importedStepCache.values()) if (cached) owned?.add(cached);
      for (const solid of owned ?? []) deleteSolid(solid);
      releaseKernelHandles(kernel, [...energyChainCache.values()].flatMap((cached) => ("skip" in cached ? [] : [cached.handle])));
    });
  }
}

/**
 * A mesh a tool made of flat and round walls (nine numbers per triangle, for each loose part) as an exact body, as BREP
 * text. `finish` goes on with it in the kernel and hands back the body wanted, which must come out sound and with `volume`; null otherwise.
 */
export async function exactMeshBrep(parts: readonly ArrayLike<number>[], volume: number, finish: (kernel: OcctKernel, solid: ShapeHandle) => ShapeHandle = (_kernel, solid) => solid, budgetMs = 10_000): Promise<string | null> {
  if (!parts.length || parts.reduce((sum, positions) => sum + positions.length / 9, 0) > EXACT_EXPORT_TRIANGLE_LIMIT) return null;
  await loadBrepWithOcct();
  const kernel = occtKernel();
  if (!kernel) return null;
  const mark = kernel.checkpoint();
  try {
    const until = performance.now() + budgetMs;
    const solids: ShapeHandle[] = [];
    for (const positions of parts) {
      const solid = exactOrFlatSolid(kernel, Float64Array.from(positions), Uint32Array.from({ length: positions.length / 3 }, (_, index) => index), budgetMs, until);
      if (solid === null) return null;
      solids.push(solid);
    }
    const finished = finish(kernel, solids.length > 1 ? kernel.makeCompound(solids) : solids[0]);
    if (!kernel.isValid(finished)) return null;
    return Math.abs(Math.abs(kernel.getVolume(finished)) - volume) <= 0.01 * volume ? kernel.toBREP(kernel.copy(finished)) : null;
  } catch (error) {
    throwIfKernelBroken(error);
    return null;
  } finally {
    if (occtKernel() === kernel) releaseKernelSince(kernel, mark);
  }
}

export async function exportShapesToStep(shapes: WorkplaneShape[]): Promise<StepExportResult> {
  await ensureVasePatternMapsForShapes(shapes);
  const brep = await loadBrepWithOcct();
  // Everything the export makes in the kernel - the bodies, the holes, the cuts and joins, the turned copies - goes
  // when the file is written. brepjs lets its shapes go only when the page's garbage collector finds them, which the
  // kernel's own memory does not prompt, so a few large exports in a row kept every body of each in the kernel
  // (Antigravity). The kernel's ids only count up, so a shape brepjs lets go of later finds its slot already empty.
  // Only in a worker, which runs one job after another: on the page, the awaits below let other work make kernel
  // shapes in between, and those would go too.
  const kernelAtStart = occtKernel();
  const mark = typeof window === "undefined" ? kernelAtStart?.checkpoint() : undefined;
  const owned = mark === undefined ? new Set<BrepSolid>() : null;
  const activeBrep = owned ? trackBrepSolids(brep, owned) : brep;
  let step: string;
  let exportedCount: number;
  const skipped: SkippedShape[] = [];
  const importedStepCache = new Map<string, BrepSolid | null>();
  const energyChainCache = new Map<string, CachedEnergyChainSolid | { skip: string }>();
  const differsCache = new WeakMap<WorkplaneShape, WeakMap<WorkplaneShape, boolean>>();
  try {
    const until = performance.now() + EXACT_EXPORT_BUDGET_MS;
    const parts = (await buildScope(activeBrep, shapes, skipped, { until, proof: { until, left: MESH_PROOF_TOTAL_MS }, importedStepCache, energyChainCache, differsCache })).map((part) => ({
      shape: toCadZUp(activeBrep, part.solid),
      name: sanitizeStepPartName(part.name),
      ownName: part.name,
      kind: part.kind,
      color: part.color,
      ...(part.knownNonSpeckSolid ? { knownNonSpeckSolid: true as const } : {}),
    }));

    // Specks of no volume stay out of the file (#2792): inside a part that holds several solids, and whole parts.
    const specks = parts.map((part) => dropSpecksFromPart(activeBrep, part));
    if (parts.length > 1 && specks.some(Boolean) && !specks.every(Boolean)) {
      // Only specks go; if every body is one, all stay.
      parts.splice(0, parts.length, ...parts.filter((_part, index) => !specks[index]));
    }

    if (parts.length === 0) {
      // Der Aufrufer uebersetzt diesen Fall; der Text hier ist nur fuer Protokolle.
      throw new StepExportEmptyError(skipped);
    }
    const poleFaces = poleFaceBudget();
    for (const part of parts) part.shape = withPoleFacesForFile(activeBrep, part.shape, poleFaces);

    // The kernel's own document rather than brepjs's exportAssemblySTEP, which takes colours only as whole hex steps.
    const write = (list: typeof parts) => {
      const kernel = activeBrep.getKernel();
      const { names, restore } = prepareStepPartNames(list);
      const doc = kernel.createXCAFDocument(list.map((part, index) => ({ shape: part.shape.wrapped, name: names[index], color: stepColorForKernel(part.color) })));
      try {
        return restore(kernel.writeXCAFToSTEP(doc, { unit: "MM" }));
      } finally {
        tidyUp(() => doc.delete());
      }
    };
    step = write(parts);
    let sure: ReturnType<typeof withBodiesThatComeBack<(typeof parts)[number]>> = { parts, leftOut: [], changed: false };
    // The file is written already: what goes wrong while it is looked at is no reason to lose it.
    tidyUp(() => {
      sure = withBodiesThatComeBack(activeBrep, parts, step, write);
    });
    if (sure.changed) {
      skipped.push(...sure.leftOut);
      if (sure.parts.length === 0) throw new StepExportEmptyError(skipped);
      step = write(sure.parts);
    }
    exportedCount = sure.parts.length;
  } catch (error) {
    // The cuts, the joins and the writing run in brepjs, with nothing round them: a kernel whose memory broke there
    // is dropped here, so the next export or import loads a fresh one instead of working on with the broken one.
    throwIfKernelBroken(error);
    throw error;
  } finally {
    // Not on another kernel than the export began with: the chain links' numbers would name someone else's shapes there.
    if (kernelAtStart && occtKernel() === kernelAtStart) tidyUp(() => {
      if (mark !== undefined) {
        releaseKernelSince(kernelAtStart, mark);
        return;
      }
      for (const cached of importedStepCache.values()) {
        if (cached) owned?.add(cached);
      }
      for (const solid of owned ?? []) deleteSolid(solid);
      releaseKernelHandles(kernelAtStart, [...energyChainCache.values()].flatMap((cached) => ("skip" in cached ? [] : [cached.handle])));
    });
  }
  if (!step) throw new Error("STEP export failed: Failed to write STEP file");
  step = encodeStepNonAsciiStrings(step);

  return { blob: new Blob([step], { type: "application/STEP" }), exportedCount, skipped };
}
