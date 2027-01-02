/// <reference lib="webworker" />

import "@/lib/allEnglishSentences";
import { stretchedPrism } from "@/lib/cadStretchPrism";
import { shellFloorSolid } from "@/lib/cadShellFloor";
import { normalizeShellFloor } from "@/lib/shellFloor";
import { cadHasSolidBody } from "@/lib/cadSolidBody";
import { withSolidHandles } from "@/lib/cadSolidHandles";
import { cadTreatmentFoldsSkin } from "@/lib/cadFoldedSkin";
import { cadTreatmentInvertsFace } from "@/lib/cadInvertedFaces";
import { cadTreatmentLostFaces, cadTreatmentReach, TREATMENT_LOST_FACES_MESSAGE } from "@/lib/cadLostFaces";
import { cadFaultyEdgeIds } from "@/lib/cadFaultyEdges";
import { treatFromOtherChainEdge } from "@/lib/cadChainStart";
import { cornerEdgeCandidates, edgesTouchingEnds } from "@/lib/cadCornerEdges";
import { innerCornerEdges, openMeshEdges, treatAfterInnerCorners } from "@/lib/cadInnerCorners";
import { cadTreatmentCrossesFaces } from "@/lib/cadCrossedFaces";
import { OcctKernel, type OcctModuleFactory, type ShapeHandle } from "occt-wasm";
import { isProgramLoadError } from "@/lib/programLoadError";
import { assertCadKernelRunnable } from "@/lib/wasmSupport";
import { STACK_NEEDS_TOP_MESSAGE, shellStackFloor, shellStackSolid } from "@/lib/cadShellStack";
import { normalizeShellStackFoot, shellStackRoom } from "@/lib/shellStackLimits";
import { GRIDFINITY_FLOOR } from "@/lib/gridfinityGeometry";
import { shellDividersSolid, shellGridSolid } from "@/lib/cadShellGrid";
import { DIVIDERS_NEEDS_TOP_MESSAGE, GRID_NEEDS_TOP_MESSAGE, normalizeShellDividers, normalizeShellGrid, shellGridFloor } from "@/lib/shellGridLimits";
import { shellRailsSolid } from "@/lib/cadShellRails";
import { SHELF_NEEDS_TOP_MESSAGE, shellShelvesSolid, shellSideShelvesSolid } from "@/lib/cadShellShelf";
import { DEFAULT_SHELL_SHELF_HEIGHT, clampShellShelfHeight, shellShelfEntry, shellShelfLevels } from "@/lib/shellShelfLimits";
import { CANNOT_CLEARANCE_MESSAGE, CANNOT_HOLLOW_OUTWARD_MESSAGE, normalizeShellClearance, shellOpenSides } from "@/lib/shellLimits";
import { offsetTorusRadii, torusSolid } from "@/lib/cadTorus";
import { boxFrameSolid } from "@/lib/cadBoxFrame";
import { CANNOT_HOLLOW_MESSAGE, CANNOT_OFFSET_MESSAGE, hasHorizontalFlatFace, offsetPartsJoined, offsetSolid, offsetSolidSideways, orientedFaceNormal, pulleyShellPlanOf, shellFrame, shellLoftByCavity, shellSolid, shellSolidOutward, shellSolidOutwardClear, shellSolidWithCavity, shellThreadByCore, threadShellCoreOf, type PulleyShellPlan, type ThreadShellCore } from "@/lib/cadShell";
import { chamfilletSolid } from "@/lib/cadChamfillet";
import { hasRimAgainstCone, withConeRimsTurned } from "@/lib/cadConeRims";
import { chamferDistAngleFromSharedFaces } from "@/lib/cadChamferReference";
import { outwardEdgeSolid } from "@/lib/cadOutwardEdge";
import { isBundleScopeKey } from "@/lib/cadModifierGroups";
import { eaveEdgeIds, gutterSolids } from "@/lib/cadGutter";
import { clearMouldingRunCache, MOULDING_FAILED_MESSAGE, mouldingSolid } from "@/lib/cadMoulding";
import { cadLidSolid } from "@/lib/cadLid";
import { concaveFilletSolid } from "@/lib/cadConcaveFillet";
import { cadFaceList, cadFaceTessellation, DELETE_FACES_UNCHANGED_MESSAGE, deleteFacesSolid } from "@/lib/cadDeleteFaces";
import { CAD_MODIFIER_STALE_SESSION_MESSAGE, isStaleCadModifierSession } from "@/lib/cadModifierTypes";
import type { CadModifierComponentMesh, CadModifierDeflection, CadModifierDisplayEdge, CadModifierEdge, CadModifierExactReport, CadModifierFaces, CadModifierMeshPart, CadModifierPrimitivePart, CadModifierProfilePart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { importedStepBody } from "@/lib/cadImportedStep";
import { threadPartSolid } from "@/lib/threadSolid";
import { springPartSolid } from "@/lib/springSolid";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { flushMove } from "@/lib/cadFlushParts";
import { boxesReachIntoAny, checkedFuse, checkedHoleCut, cutTookNothing, fuzzyFuse, holeLiesBeside, holeMissedBelow, holeTookNothing, knownToReach, knownVolume, measuredByMesh, tidiedKeepingCutMeshClosed, withoutOpenedMesh, type CadBoundingBox, type CutMerges, type JoinedSoFar, type MendedJoins } from "@/lib/cadFuzzyCut";
import { hasCutTurnedCurve } from "@/lib/cadQuickVolume";
import { helicalGearPartSolid } from "@/lib/gearSolid";
import { hirthPartSolid } from "@/lib/hirthSolid";
import { energyChainPartSolid } from "@/lib/energyChainSolid";
import { ENCLOSURE_PART_NAMES, enclosurePartSolid } from "@/lib/enclosureSolid";
import { hollowShapedCylinderPart, loneShapedCylinderOf, movedShapedCylinderPart } from "@/lib/shapedCylinderSolid";
import { meshTreatedBody } from "@/lib/cadMeshAccuracy";
import { tessellateCappingFlatGaps } from "@/lib/cadRuledStrips";
import { planarMeshFaces } from "@/lib/cadPlanarMesh";
import { isSoundMesh } from "@/lib/soundMesh";
import { EXACT_MESH_FAILED_MESSAGE, EXACT_MESH_TIME_MESSAGE, exactMeshFreeformShare, exactSolidFromMesh, type ExactMeshReport } from "@/lib/cadMeshExact";
import { fromBrepSafe } from "@/lib/cadBrepSafety";
import { cadFlatFaceMeshStraysFromOutline } from "@/lib/cadFaceOutline";
import { buildMessage } from "@/lib/buildStamp";
import { announceKernel, isWarmKernelMessage, kernelStatusMessage } from "@/lib/cadKernelGate";
import { unevenFilletSolid } from "@/lib/cadUnevenFillet";
import { CAD_MODIFIER_KERNEL_RESTART_MESSAGE, CAD_MODIFIER_RUNTIME_BASE, HOLE_CUT_FAILED_MESSAGE, MESH_FACES_TIME_UP_MESSAGE, VARIABLE_FILLET_ONE_EDGE_MESSAGE, cadModifierCappedDeflection, cadModifierSizeRefusal, cadModifierTessellationDeflection, cadModifierTopologyEdgeIsSelectable, applyCadTransform, cadTransformRequiresGeneralTransform, isCadModifierKernelExhausted, isCadModifierWasmMemoryFault } from "@/lib/cadModifierRuntime";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { tightBendMessage, tightestOutsideBend } from "@/lib/cadTightBends";
import { largestHoldingSteps, largestHoldingStepsUpwards, probeSurvivingKernelFaults } from "@/lib/cadLargestAmount";

const CAD_EDGE_WIREFRAME_DEFLECTION = 0.035;
const CAD_DISPLAY_EDGE_MIN_ANGLE = 0.75;
const CURVED_SURFACE_TYPES = new Set(["cylinder", "cone", "sphere", "torus", "bspline", "bezier", "offset", "revolution", "extrusion"]);
let kernelPromise: Promise<OcctKernel> | null = null;
let occtModuleFactory: OcctModuleFactory | null = null;
let occtModuleAttempt = 0;
let baseShape: ShapeHandle | null = null;
let baseSolids: ShapeHandle[] = [];
let edgeHandles: ShapeHandle[] = [];
let edgeOwners: number[] = [];
// The prepared edges with their points, for the short corner edges of a second try (#1178).
let edgeInfos: CadModifierEdge[] = [];
let faceHandles: ShapeHandle[] = [];
let faceOwners: number[] = [];
// A lone threaded rod or screw is hollowed through its plain core (#1687); set by prepare.
let threadShellCore: ThreadShellCore | null = null;
// A lone GT2 timing pulley: hollowed through its inner core when solid, refused immediately when bored.
let pulleyShellPlan: PulleyShellPlan | null = null;
/** The one plain torus the session holds, placed without stretching: its offset is a torus too (#2187). */
let offsetTorus: { primitive: Extract<CadModifierPrimitivePart, { kind: "torus" }>; scale: number } | null = null;
/** The one shaped cylinder the session holds: its walls and its offset are its own surfaces moved. */
let shapedPart: ReturnType<typeof loneShapedCylinderOf> = null;
// The last body prepared, so a crash of the kernel in the middle of a search can bring it back (Discussion #1970).
let lastPrepare: Extract<CadModifierWorkerRequest, { type: "prepare" }> | null = null;

type CollectedCadEdgeGeometry = Omit<CadModifierEdge, "display" | "selectable"> & {
  curveType: string;
  surfaceTypes: string[];
  faceAreas: number[];
};
type CollectedCadEdge = CollectedCadEdgeGeometry & Pick<CadModifierEdge, "display" | "selectable">;

// The first thing the page hears: which build this worker is from (lib/buildStamp.ts).
self.postMessage(buildMessage());

function post(message: CadModifierWorkerResponse, transfer: Transferable[] = []) {
  self.postMessage(message, { transfer });
}

function kernel() {
  // Without WebAssembly SIMD the kernel cannot even compile; say so instead of failing inside it (#350).
  assertCadKernelRunnable();
  if (kernelPromise) return kernelPromise;
  const baseUrl = `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.js`;
  // A failed dynamic import(url) stays poisoned in the worker's module map for that exact URL; appending ?retry=N
  // forces a fresh fetch while the service worker still matches on url.pathname.
  const moduleUrl = occtModuleAttempt > 0 ? `${baseUrl}?retry=${occtModuleAttempt}` : baseUrl;
  const loadFactory = occtModuleFactory
    ? Promise.resolve(occtModuleFactory)
    : import(/* webpackIgnore: true */ moduleUrl).then(
        (imported: { default: OcctModuleFactory }) => {
          occtModuleFactory = imported.default;
          return imported.default;
        },
        (error) => {
          occtModuleAttempt += 1;
          throw error;
        },
      );
  // Drop a rejected attempt so a transient failure (e.g. a network blip
  // fetching the 22 MB wasm) can be retried on the next call instead of
  // poisoning edge treatment for the rest of the session - same fix as
  // brepKernel.ts's loadBrepWithOcct.
  // The page starts the clock for its requests only once this says the kernel is loaded (#1612).
  kernelPromise = announceKernel(loadFactory.then((createModule) => OcctKernel.init({
    createModule,
    wasm: `${CAD_MODIFIER_RUNTIME_BASE}/occt-wasm.wasm`,
  })).catch((error) => {
    kernelPromise = null;
    // The script came, its occt-wasm.wasm did not (e.g. a server update in between): fetch both anew next time.
    if (occtModuleFactory && isProgramLoadError(error)) {
      occtModuleFactory = null;
      occtModuleAttempt += 1;
    }
    throw error;
  }), (message) => self.postMessage(message));
  return kernelPromise;
}

function releaseSession(cad: OcctKernel) {
  try {
    cad.releaseAll();
  } catch {
    // The arena may already be empty after an operation failure.
  }
  threadShellCore = null;
  pulleyShellPlan = null;
  offsetTorus = null;
  shapedPart = null;
  baseShape = null;
  baseSolids = [];
  edgeHandles = [];
  edgeOwners = [];
  edgeInfos = [];
  turnedRims = undefined;
  faceHandles = [];
  faceOwners = [];
  clearMouldingRunCache();
}

function cadShapeIsValid(cad: OcctKernel, shape: ShapeHandle) {
  const validator = (cad as { isValid?: unknown }).isValid;
  if (typeof validator !== "function") throw new Error("isValid is not a function");
  try {
    return Boolean(validator.call(cad, shape));
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return false;
  }
}


/**
 * The BREP a treated body is stored as, without the mesh the display was cut from: on a body whose
 * faces the mesh stands off, the kernel's validity check counts the mesh too, and the stored body
 * then restores as "not valid" for the next treatment (a widened text's rim, #215). A copy of the
 * shape leaves the mesh behind; the stored text is also half the size.
 */
function storedBrep(cad: OcctKernel, shape: ShapeHandle) {
  const bare = cad.copy(shape);
  try {
    return cad.toBREP(bare);
  } finally {
    cad.release(bare);
  }
}

/** The faces of a body by their place in `getSubShapes(shape, "face")`: unlike a hash, no two faces share one. */
type FaceFacts = {
  handles: ShapeHandle[];
  surfaceType: (face: number) => string;
  /** A flat face points the same way all over: its normal is found once (a mesh body is nothing but flat faces). */
  planeNormals: Map<number, { x: number; y: number; z: number }>;
};

function faceNormalAt(cad: OcctKernel, faces: FaceFacts, id: number, face: ShapeHandle, point: { x: number; y: number; z: number }) {
  const known = faces.planeNormals.get(id);
  if (known) return known;
  const normal = orientedFaceNormal(cad, face, point);
  if (faces.surfaceType(id) === "plane") faces.planeNormals.set(id, normal);
  return normal;
}

function edgeAngle(cad: OcctKernel, points: number[], faceIds: number[], faces: FaceFacts) {
  if (faceIds.length !== 2 || points.length < 6) return { angle: 0, boundary: faceIds.length < 2, manifold: false };
  const offset = Math.max(0, Math.floor(points.length / 6) * 3);
  const point = { x: points[offset], y: points[offset + 1], z: points[offset + 2] };
  const faceA = faces.handles[faceIds[0]];
  const faceB = faces.handles[faceIds[1]];
  if (faceA === undefined || faceB === undefined) return { angle: 0, boundary: false, manifold: false };
  try {
    const a = faceNormalAt(cad, faces, faceIds[0], faceA, point);
    const b = faceNormalAt(cad, faces, faceIds[1], faceB, point);
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
    // Both normals point out of the solid, so this is the turn across the edge:
    // 0 on a smooth seam, 90 on a box corner, near 180 on a knife edge.
    const angle = (Math.acos(dot) * 180) / Math.PI;
    return { angle, boundary: false, manifold: true };
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return { angle: 0, boundary: false, manifold: false };
  }
}

function meshPartToAsciiStl(part: CadModifierMeshPart) {
  if (!part.positions || !part.indices) throw new Error("The selected object has no mesh data");
  const lines = new Array<string>(part.indices.length / 3 + 2);
  lines[0] = "solid layerling";
  const { positions, indices } = part;
  for (let offset = 0, face = 1; offset + 2 < indices.length; offset += 3, face += 1) {
    const ai = indices[offset] * 3;
    const bi = indices[offset + 1] * 3;
    const ci = indices[offset + 2] * 3;
    const ax = positions[ai];
    const ay = positions[ai + 1];
    const az = positions[ai + 2];
    const bx = positions[bi];
    const by = positions[bi + 1];
    const bz = positions[bi + 2];
    const cx = positions[ci];
    const cy = positions[ci + 1];
    const cz = positions[ci + 2];
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    lines[face] = `facet normal ${nx} ${ny} ${nz}\n outer loop\n  vertex ${ax} ${ay} ${az}\n  vertex ${bx} ${by} ${bz}\n  vertex ${cx} ${cy} ${cz}\n endloop\nendfacet`;
  }
  lines[lines.length - 1] = "endsolid layerling";
  return lines.join("\n");
}

const ROTATE_Z_TO_Y: number[] = [
  1, 0, 0, 0,
  0, 0, 1, 0,
  0, -1, 0, 0,
];

function reconstructPrimitiveSolid(cad: OcctKernel, primitive: CadModifierPrimitivePart) {
  return withSolidHandles(cad, (own) => {
    let solid: ShapeHandle;
    if (primitive.kind === "box") {
      const width = primitive.width;
      const depth = primitive.depth;
      const height = primitive.height;
      if (![width, depth, height].every((value) => Number.isFinite(value) && value > 0)) {
        throw new Error("The selected primitive has invalid dimensions");
      }
      solid = own(primitive.frame
        ? boxFrameSolid(cad, width, depth, height, primitive.frame)
        : cad.makeBoxFromCorners(
          { x: -width / 2, y: 0, z: -depth / 2 },
          { x: width / 2, y: height, z: depth / 2 },
        ));
    } else if (primitive.kind === "cylinder") {
      const radius = primitive.radius;
      const height = primitive.height;
      if (![radius, height].every((value) => Number.isFinite(value) && value > 0)) {
        throw new Error("The selected primitive has invalid dimensions");
      }
      const raw = own(cad.makeCylinder(radius, height));
      solid = own(cad.transform(raw, ROTATE_Z_TO_Y));
    } else if (primitive.kind === "cone") {
      const baseRadius = primitive.baseRadius;
      const topRadius = primitive.topRadius;
      const height = primitive.height;
      // Either end may be a point (a cone on its tip has a base radius of 0), not both.
      if (![baseRadius, topRadius, height].every(Number.isFinite) || baseRadius < 0 || topRadius < 0 || !(baseRadius > 0 || topRadius > 0) || height <= 0) {
        throw new Error("The selected primitive has invalid dimensions");
      }
      // The kernel refuses a cone of two equal radii: that one is a cylinder, standing the same way on the same base.
      const raw = own(Math.abs(baseRadius - topRadius) <= 1e-5 ? cad.makeCylinder(baseRadius, height) : cad.makeCone(baseRadius, topRadius, height));
      solid = own(cad.transform(raw, ROTATE_Z_TO_Y));
    } else if (primitive.kind === "sphere") {
      const radius = primitive.radius;
      if (!Number.isFinite(radius) || radius <= 0) {
        throw new Error("The selected primitive has invalid dimensions");
      }
      solid = own(cad.makeSphere(radius));
    } else if (primitive.kind === "torus") {
      solid = own(torusSolid(cad, primitive.majorRadius, primitive.minorRadius, primitive.sectionAngle, primitive.cavityRadius, primitive.ringAngle));
    } else {
      throw new Error(`Unsupported CAD primitive: ${(primitive as { kind: string }).kind}`);
    }

    const transformed = own(applyCadTransform(cad, solid, primitive.transform));
    if (!cad.isSolid(transformed) || !cadShapeIsValid(cad, transformed)) {
      throw new Error("The selected primitive could not be prepared as a valid CAD solid");
    }
    return transformed;
  });
}

/**
 * Only a memory fault leaves the kernel unfit for another attempt. Everything
 * else the exact path can throw - an OCCT error, even a raw
 * WebAssembly.Exception - still leaves the mesh path to try; if that runs out
 * of room too, the handler below restarts the kernel exactly as before.
 */
function isFatalKernelFault(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const name = error instanceof Error ? error.name : "";
  return isCadModifierWasmMemoryFault(message, name);
}

/** Exact profile and STEP bodies the current prepare attempt has actually used. */
let exactProfileBodiesUsed = 0;

function reconstructProfileSolid(cad: OcctKernel, profile: CadModifierProfilePart) {
  return withSolidHandles(cad, (own) => {
    const local = own(profileExtrusionSolid(cad, profile));
    let placed = own(applyCadTransform(cad, local, profile.transform));
    if (profile.grow && (!cad.isSolid(placed) || !cadShapeIsValid(cad, placed))) {
      // A widened text's walls are moved outlines: standing somewhere other than the origin can tip
      // the kernel's validity check, and its own repair closes that - kept where the volume stays.
      const volume = cad.getVolume(placed);
      const repaired = own(cad.fixShape(placed));
      const solids = cad.isSolid(repaired) ? [repaired] : cad.getSubShapes(repaired, "solid").map(own);
      if (solids.length === 1 && cadShapeIsValid(cad, solids[0]) && Math.abs(cad.getVolume(solids[0]) - volume) <= 1e-4 * Math.abs(volume)) placed = solids[0];
    }
    const allowCompound = profile.kind === "revolution" && Boolean(profile.separateParts);
    const hasValidTopology = allowCompound ? cad.getSubShapes(placed, "solid").map(own).length > 0 : cad.isSolid(placed);
    if (!hasValidTopology || !cadShapeIsValid(cad, placed)) throw new Error("The exact profile body is not a valid solid after placing it");
    const mismatch = cadProfileSolidMismatch(cad, placed, profile.expected);
    if (mismatch) throw new Error(`The exact profile body does not match the shape (${mismatch})`);
    return placed;
  });
}

/** A stored exact body placed by its transform, healed if it has to be; throws unless it is a valid solid. */
function restoredExactSolid(cad: OcctKernel, stored: ShapeHandle, transform: number[] | undefined) {
  return withSolidHandles(cad, (own) => {
    // Eine Verschiebung oder Drehung ist eine starre Bewegung; die gehoert in
    // transform. generalTransform baut analytische Flaechen in Splines um - das
    // ist teuer, ungenauer, und der Kernel nimmt es uebel.
    // A prism stretched along its height is built again, so its top stays a plane (Discussion #2591).
    const placed = stretchedPrism(cad, stored, transform) ?? applyCadTransform(cad, stored, transform);
    let exact = placed === stored ? placed : own(placed);
    const restoredSolids = cad.getSubShapes(exact, "solid").map(own);
    if (cadShapeIsValid(cad, exact) && (cad.isSolid(exact) || restoredSolids.length > 0)) {
      return restoredSolids.length === 1 ? restoredSolids[0] : exact;
    }
    exact = own(cad.fixShape(exact));
    exact = own(cad.fixFaceOrientations(exact));
    if (cad.isSolid(exact)) exact = own(cad.healSolid(exact, 1e-5));
    const healedSolids = cad.getSubShapes(exact, "solid").map(own);
    if (cadShapeIsValid(cad, exact) && (cad.isSolid(exact) || healedSolids.length > 0)) {
      return healedSolids.length === 1 ? healedSolids[0] : exact;
    }
    throw new Error("The stored CAD feature could not be restored as a valid solid");
  });
}

/** The torus of a session that holds one plain torus and nothing else, with the even scale its placement carries. */
function plainTorusOf(parts: CadModifierMeshPart[]) {
  if (parts.length !== 1 || parts[0].grown) return null;
  const primitive = parts[0].primitive;
  if (primitive?.kind !== "torus" || parts[0].profile) return null;
  // Part of a tube or a hollow tube is no plain torus: its offset is left to the kernel's own offset.
  if (primitive.sectionAngle !== undefined || primitive.ringAngle !== undefined || primitive.cavityRadius !== undefined) return null;
  const transform = primitive.transform;
  if (transform && (transform.length !== 12 || cadTransformRequiresGeneralTransform(transform))) return null;
  const scale = transform ? Math.hypot(transform[0], transform[4], transform[8]) : 1;
  return scale > 1e-9 ? { primitive, scale } : null;
}

/** A part's body. One of an evenly stretched group is built at its own size and grown, which keeps every plane and circle. */
function reconstructSolid(cad: OcctKernel, part: CadModifierMeshPart) {
  if (!part.grown) return reconstructOwnSolid(cad, part);
  const { factor, offset: [x, y, z] } = part.grown;
  return withSolidHandles(cad, (own) => applyCadTransform(cad, own(reconstructOwnSolid(cad, part)), [factor, 0, 0, x, 0, factor, 0, y, 0, 0, factor, z]));
}

function reconstructOwnSolid(cad: OcctKernel, part: CadModifierMeshPart) {
  if (part.primitive) {
    return reconstructPrimitiveSolid(cad, part.primitive);
  }
  // An exact try that fails leaves its edges, wires and faces behind for the whole session (a thread about 500
  // handles, a helical gear about 590): handles made since here belong to this part's tries only.
  const mark = cad.checkpoint();
  if (part.profile) {
    try {
      const solid = reconstructProfileSolid(cad, part.profile);
      exactProfileBodiesUsed += 1;
      return solid;
    } catch (error) {
      // Without its mesh (too dense to send) there is nothing to fall back on;
      // with it, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This shape could not be rebuilt as an exact CAD body, and its mesh is too dense for edge treatment. ${reason}`.trim());
      }
    }
  }
  if (part.thread) {
    const buildExactThread = (retrySew: boolean) => {
      const placed = withSolidHandles(cad, (own) => applyCadTransform(cad, own(threadPartSolid(cad, part.thread!, { retrySew })), part.thread!.transform));
      if (!cadShapeIsValid(cad, placed)) throw new Error("The exact thread body is not valid after placing it");
      const mismatch = cadProfileSolidMismatch(cad, placed, part.thread!.expected);
      if (mismatch) throw new Error(`The exact thread body does not match the shape (${mismatch})`);
      return placed;
    };
    try {
      const placed = buildExactThread(false);
      exactProfileBodiesUsed += 1;
      return placed;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went (keeping
      // stored mesh edge numbers on saved designs). When the mesh was omitted as too dense (e.g.
      // 16/32/48 TPI inch threads like UNEF), retry with `retrySew` instead of failing outright.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        try {
          const placed = buildExactThread(true);
          exactProfileBodiesUsed += 1;
          return placed;
        } catch (retryError) {
          if (isFatalKernelFault(retryError)) throw retryError;
          releaseSince(cad, mark);
          const reason = retryError instanceof Error ? retryError.message : String(retryError ?? "");
          throw new Error(`This thread could not be built as an exact body, and its mesh is too dense for edge treatment. ${reason}`.trim());
        }
      }
    }
  }
  if (part.spring) {
    try {
      const placed = withSolidHandles(cad, (own) => applyCadTransform(cad, own(springPartSolid(cad, part.spring!)), part.spring!.transform));
      if (!cadShapeIsValid(cad, placed)) throw new Error("The exact spring body is not valid after placing it");
      const mismatch = cadProfileSolidMismatch(cad, placed, part.spring.expected);
      if (mismatch) throw new Error(`The exact spring body does not match the shape (${mismatch})`);
      exactProfileBodiesUsed += 1;
      return placed;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This spring could not be built as an exact body, and its mesh is too dense for edge treatment. ${reason}`.trim());
      }
    }
  }
  if (part.helicalGear) {
    try {
      const placed = withSolidHandles(cad, (own) => applyCadTransform(cad, own(helicalGearPartSolid(cad, part.helicalGear!)), part.helicalGear!.transform));
      if (!cadShapeIsValid(cad, placed)) throw new Error("The exact gear body is not valid after placing it");
      const mismatch = cadProfileSolidMismatch(cad, placed, part.helicalGear.expected);
      if (mismatch) throw new Error(`The exact gear body does not match the shape (${mismatch})`);
      exactProfileBodiesUsed += 1;
      return placed;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This gear could not be built as an exact body, and its mesh is too dense for edge treatment. ${reason}`.trim());
      }
    }
  }
  if (part.hirth) {
    try {
      const placed = withSolidHandles(cad, (own) => applyCadTransform(cad, own(hirthPartSolid(cad, part.hirth!)), part.hirth!.transform));
      if (!cadShapeIsValid(cad, placed)) throw new Error("The exact Hirth joint is not valid after placing it");
      const mismatch = cadProfileSolidMismatch(cad, placed, part.hirth.expected);
      if (mismatch) throw new Error(`The exact Hirth joint does not match the shape (${mismatch})`);
      exactProfileBodiesUsed += 1;
      return placed;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This Hirth joint could not be built as an exact body, and its mesh is too dense for edge treatment. ${reason}`.trim());
      }
    }
  }
  if (part.energyChain) {
    try {
      const placed = withSolidHandles(cad, (own) => applyCadTransform(cad, own(energyChainPartSolid(cad, part.energyChain!)), part.energyChain!.transform));
      if (!cadShapeIsValid(cad, placed)) throw new Error("The exact energy chain piece is not valid after placing it");
      const mismatch = cadProfileSolidMismatch(cad, placed, part.energyChain.expected);
      if (mismatch) throw new Error(`The exact energy chain piece does not match the shape (${mismatch})`);
      exactProfileBodiesUsed += 1;
      return placed;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This energy chain piece could not be built as an exact body, and its mesh is too dense for edge treatment. ${reason}`.trim());
      }
    }
  }
  if (part.enclosure) {
    try {
      const placed = withSolidHandles(cad, (own) => applyCadTransform(cad, own(enclosureBody(cad, part.enclosure!)), part.enclosure!.transform));
      if (!cadShapeIsValid(cad, placed)) throw new Error(`The exact ${ENCLOSURE_PART_NAMES[part.enclosure.kind]} is not valid after placing it`);
      const mismatch = cadProfileSolidMismatch(cad, placed, part.enclosure.expected);
      if (mismatch) throw new Error(`The exact ${ENCLOSURE_PART_NAMES[part.enclosure.kind]} does not match the shape (${mismatch})`);
      exactProfileBodiesUsed += 1;
      return placed;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This ${ENCLOSURE_PART_NAMES[part.enclosure.kind]} could not be built as an exact body, and its mesh is too dense for edge treatment. ${reason}`.trim());
      }
    }
  }
  if (part.gridfinity) {
    try {
      const placed = withSolidHandles(cad, (own) => applyCadTransform(cad, own(gridfinityPartSolid(cad, part.gridfinity!)), part.gridfinity!.transform));
      if (!cadShapeIsValid(cad, placed)) throw new Error("The exact Gridfinity body is not valid after placing it");
      const mismatch = cadProfileSolidMismatch(cad, placed, part.gridfinity.expected);
      if (mismatch) throw new Error(`The exact Gridfinity body does not match the shape (${mismatch})`);
      exactProfileBodiesUsed += 1;
      return placed;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This Gridfinity part could not be built as an exact body, and its mesh is too dense for edge treatment. ${reason}`.trim());
      }
    }
  }
  if (part.step) {
    try {
      const restored = withSolidHandles(cad, (own) => restoredExactSolid(cad, own(importedStepBody(cad, part.step!)), part.brepTransform));
      const mismatch = cadProfileSolidMismatch(cad, restored, part.expected);
      if (mismatch) throw new Error(`The imported STEP body does not match the shape (${mismatch})`);
      exactProfileBodiesUsed += 1;
      return restored;
    } catch (error) {
      // As for a profile: with its mesh along, the part goes the way it always went.
      if (isFatalKernelFault(error)) throw error;
      // What the failed try made is let go before the next way is taken: nothing of it is kept.
      releaseSince(cad, mark);
      if (!part.positions || !part.indices) {
        const reason = error instanceof Error ? error.message : String(error ?? "");
        throw new Error(`This imported STEP body could not be restored for edge treatment, and its mesh is too dense to use instead. ${reason}`.trim());
      }
    }
  }
  if (part.brep) {
    return withSolidHandles(cad, (own) => restoredExactSolid(cad, own(fromBrepSafe(cad, part.brep!)), part.brepTransform));
  }
  return reconstructMeshSolid(cad, part);
}

// Reopening the edge tool should not repeat the construction. Keep only one unplaced body per kernel.
// releaseSession frees all shape handles, so retain independent bytes and reapply the current transform.
const lastConstruction = new WeakMap<OcctKernel, { key: string; bytes: Uint8Array }>();

function enclosureBody(cad: OcctKernel, part: NonNullable<CadModifierMeshPart["enclosure"]>) {
  if (part.kind !== "pictureFrame" && part.kind !== "patties" && part.kind !== "skadis" && part.kind !== "archPart") return enclosurePartSolid(cad, part);
  const key = JSON.stringify([part.kind, part.fields]);
  const kept = lastConstruction.get(cad);
  if (kept?.key === key) {
    try {
      return cad.fromBREPBinary(kept.bytes);
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
      lastConstruction.delete(cad);
    }
  }
  const solid = enclosurePartSolid(cad, part);
  try {
    const bytes = cad.toBREPBinary(solid);
    if (bytes.length <= 2 * 1024 * 1024) lastConstruction.set(cad, { key, bytes });
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
  }
  return solid;
}

/** Meshes of more triangles than this are curved bodies: no use looking for flat faces in them. */
const PLANAR_FACE_TRIANGLE_LIMIT = 6000;

/**
 * The solid of a mesh part. Triangles of one flat face are flat only to float32 accuracy, so the
 * kernel can leave such a face in pieces, and a fillet or chamfer next to the seams fails (#248).
 * When the plain way gives more faces than the mesh has flat ones, the flat faces are built whole
 * and sewn instead; whatever goes wrong there leaves the plain result.
 */
function reconstructMeshSolid(cad: OcctKernel, part: CadModifierMeshPart) {
  // Holes cut as facets (the second try of a body whose exact cut meshed with gaps) are neither taken from nor kept in it.
  // Each keeps its own: the edge tool finds a saved fillet's edges by the numbers its own rebuild gives them, and Make
  // exact finds rings and cones the edge tool leaves as they were (ExactMeshOptions.freeNumbers).
  const meshKey = facetedHolesTry && part.hole ? null : meshSolidKey(part);
  const key = meshKey === null ? null : `${exactRequested ? "exact" : exactEdgesTry ? "exactEdges" : "edges"}:${meshKey}`;
  const kept = key === null ? undefined : meshSolids.get(key);
  if (key !== null && kept !== undefined && (!exactRequested || !kept.timeUp)) {
    try {
      const restored = cad.fromBREP(kept.brep);
      if (cad.isSolid(restored) && cadShapeIsValid(cad, restored)) {
        keptBuildMs += kept.buildMs;
        if (kept.report) exactReports.push(kept.report);
        if (kept.timeUp) timeUpMeshSolids.push(key);
        if (kept.report && part.hole && part.positions) exactHoleMeshBuilt = true;
        if (kept.report ? facetedReport(kept.report) : facetedMeshSolid(cad, part, restored)) facetedMeshSolids += 1;
        if (!kept.report || kept.report.facets > 0 || kept.report.faces > 48) meshRebuiltSolids += 1;
        return restored;
      }
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
    }
    meshSolids.delete(key);
  }
  exactMeshTimeUp = false;
  const started = performance.now();
  const rebuilt = rebuiltMeshSolid(cad, part);
  const buildMs = performance.now() - started;
  const timeUp = exactMeshTimeUp;
  if (timeUp) timeUpMeshSolids.push(key ?? "");
  const solid = rebuilt.solid;
  if (rebuilt.report) exactReports.push(rebuilt.report);
  if (rebuilt.report && part.hole && part.positions) exactHoleMeshBuilt = true;
  if (rebuilt.report ? facetedReport(rebuilt.report) : facetedMeshSolid(cad, part, solid)) facetedMeshSolids += 1;
  if (!rebuilt.report || rebuilt.report.facets > 0 || rebuilt.report.faces > 48) meshRebuiltSolids += 1;
  if (key !== null) {
    try {
      meshSolids.set(key, { brep: storedBrep(cad, solid), report: rebuilt.report, buildMs, ...(timeUp ? { timeUp } : {}) });
      while (meshSolids.size > MESH_SOLID_KEPT || (meshSolids.size > 1 && meshSolidChars() > MESH_SOLID_KEPT_CHARS)) meshSolids.delete(meshSolids.keys().next().value as string);
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
    }
  }
  return solid;
}

/**
 * A mesh that was turned into a solid once is turned into one again when the same group is prepared again (the tool
 * cancelled and started anew, Undo and back): sewing a few thousand triangles takes seconds, so the solid is kept as
 * its BREP for the next time (forum: a pocket in a filleted body took 21 seconds each time).
 */
const MESH_SOLID_KEPT = 4;
const meshSolids = new Map<string, { brep: string; report?: CadModifierExactReport; timeUp?: boolean; buildMs: number }>();
/** How long the solids taken from there took when they were built, added up over one try at the body. */
let keptBuildMs = 0;
/** How long the try at the body that was taken took (reconstructPartsOnce), its kept mesh solids with what they took when they were built. */
let passBuildMs = 0;
/** All kept BREP text together, in characters (two bytes each): four sewn meshes of a large import held hundreds of MB. */
const MESH_SOLID_KEPT_CHARS = 32_000_000;

function meshSolidChars() {
  let chars = 0;
  for (const kept of meshSolids.values()) chars += kept.brep.length;
  return chars;
}

/** What identifies a mesh part: its own triangles, however they got there. Null when the part carries no mesh. */
function meshSolidKey(part: CadModifierMeshPart) {
  if (!part.positions || !part.indices) return null;
  const bits = part.positions instanceof Float32Array
    ? new Uint32Array(part.positions.buffer, part.positions.byteOffset, part.positions.length)
    : new Uint32Array(new Float32Array(part.positions).buffer);
  let first = 0x811c9dc5;
  let second = 0x9747b28c;
  for (let index = 0; index < bits.length; index += 1) {
    first = Math.imul(first ^ bits[index], 0x01000193);
    second = Math.imul(second ^ bits[index], 0x85ebca6b);
  }
  for (let index = 0; index < part.indices.length; index += 1) {
    first = Math.imul(first ^ part.indices[index], 0x01000193);
    second = Math.imul(second ^ part.indices[index], 0x85ebca6b);
  }
  return `${part.positions.length}:${part.indices.length}:${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`;
}

/** Meshes up to this many triangles are looked through for their cylinders, cones, spheres and tori first. */
const EXACT_MESH_TRIANGLE_LIMIT = 40000;
/** How long the edge tool waits for that before it takes the mesh as it is. */
const EXACT_MESH_BUDGET_MS = 6000;
/** Make exact asks for it: larger meshes, more time. */
const EXACT_REQUEST_TRIANGLE_LIMIT = 400000;
const EXACT_REQUEST_BUDGET_MS = 90000;
/** While a prepare runs: whether it is Make exact, and what its mesh parts were rebuilt from. */
let exactRequested = false;
let exactReports: CadModifierExactReport[] = [];
/** Whether the time ran out while the mesh part at hand was looked through for its round faces. */
let exactMeshTimeUp = false;
/** The kept mesh solids (meshSolids) of this session the time ran out for: a refused treatment says so and lets them go. */
let timeUpMeshSolids: string[] = [];
/**
 * Second try of a body whose cut by exact holes meshes with gaps: the holes of mesh parts stay facets, as before exact
 * rebuilds existed (#2646: the cones of ten countersinks came out of the cut with ellipse rims and a handful of triangles).
 */
let facetedHolesTry = false;
/** The body is built once more with the edges of its mesh parts exactly on their surfaces (withExactEdgeSession): a body of its own, with other edge numbers. */
let exactEdgesTry = false;
/** Whether the last reconstruction cut with a hole it rebuilt exactly from a mesh: only then facets are another way. */
let exactHoleMeshBuilt = false;
/** Facets are a face each: a body cut that way is taken up to this many faces (ten countersinks came to 896). */
const FACETED_HOLES_MAX_FACES = 3000;
/**
 * Mesh parts of this prepare rebuilt from their triangles without an exact report that kept a face per triangle
 * (facetedMeshSolid): their faces are facets, not the body's faces. An exact part (profile, thread, STEP...) that fell
 * back to its mesh, or a group whose exact union failed, can land here; picking "a face" on it would take a facet
 * (Antigravity round 32).
 */
let facetedMeshSolids = 0;
/** Number of solids in this prepare rebuilt from display meshes (without an exact parametric/STEP/BREP source). */
let meshRebuiltSolids = 0;

/**
 * Whether a mesh part rebuilt without an exact report kept (nearly) a face per triangle. Coplanar triangles are joined
 * into whole flat faces on the way (planarMeshFaces, unifySameDomain), so a flat-sided mesh body (a box, a bracket)
 * has real faces to pick; a curved or free-form one keeps its triangles as faces. Measured on the result, so it holds
 * for whichever way built it and for a solid restored from the cache.
 */
function facetedMeshSolid(cad: OcctKernel, part: CadModifierMeshPart, solid: ShapeHandle) {
  const triangles = part.indices ? part.indices.length / 3 : 0;
  if (triangles < FACETED_MIN_TRIANGLES) return false;
  return faceCount(cad, solid) * 2 > triangles;
}
/**
 * The same judgement from an exact rebuild's own counts, without asking the kernel again: one round hole found in a
 * freeform mesh made the rebuild "exact" while the rest stayed one face per triangle (Antigravity round 33).
 */
function facetedReport(report: CadModifierExactReport) {
  return report.triangles >= FACETED_MIN_TRIANGLES && report.faces * 2 > report.triangles;
}
/** Below this, a mesh is a simple body whose faces are worth picking as they are. */
const FACETED_MIN_TRIANGLES = 48;

/** The reports of a prepare's mesh parts added up, or undefined when none was rebuilt exactly. */
function sumExactReports(reports: CadModifierExactReport[]): CadModifierExactReport | undefined {
  if (reports.length === 0) return undefined;
  const sum = { plane: 0, cylinder: 0, cone: 0, sphere: 0, torus: 0, facets: 0, facetShare: 0, faces: 0, triangles: 0 };
  for (const r of reports) {
    sum.plane += r.plane; sum.cylinder += r.cylinder; sum.cone += r.cone; sum.sphere += r.sphere; sum.torus += r.torus;
    sum.facets += r.facets; sum.faces += r.faces; sum.triangles += r.triangles;
    sum.facetShare += r.facetShare * r.triangles;
  }
  sum.facetShare = sum.triangles > 0 ? sum.facetShare / sum.triangles : 0;
  return sum;
}

function exactReportOf(report: ExactMeshReport): CadModifierExactReport {
  return {
    plane: report.plane,
    cylinder: report.cylinder,
    cone: report.cone,
    sphere: report.sphere,
    torus: report.torus,
    facets: report.facets,
    facetShare: report.area > 0 ? report.facetArea / report.area : 0,
    faces: report.faces,
    triangles: report.triangles,
  };
}

/**
 * A mesh with round faces in it (a group of cylinders, an STL of a CAD part) rebuilt as the exact solid it was made
 * of: then a fillet follows one round edge, not a hundred short ones. Null when there is nothing round in it (the
 * flat faces are built whole below) or it does not come out as a valid solid.
 */
function exactMeshSolid(cad: OcctKernel, part: CadModifierMeshPart): { solid: ShapeHandle; report: CadModifierExactReport } | null {
  if (facetedHolesTry && part.hole && !exactRequested) return null;
  const limit = exactRequested ? EXACT_REQUEST_TRIANGLE_LIMIT : EXACT_MESH_TRIANGLE_LIMIT;
  if (!part.positions || !part.indices || part.indices.length / 3 > limit) return null;
  try {
    // Make exact says so when a mesh is mostly free-form, rather than build its triangles over again as faces.
    // Its own limit goes along: exactSolidFromMesh's default is lower, and gave up on a fine sphere this let through.
    const exact = exactSolidFromMesh(cad, part.positions, part.indices, { budgetMs: exactRequested ? EXACT_REQUEST_BUDGET_MS : EXACT_MESH_BUDGET_MS, refuseFreeform: exactRequested, requireCurved: !exactRequested, freeNumbers: exactRequested, exactEdges: exactEdgesTry, maxTriangles: limit, onTimeUp: () => { exactMeshTimeUp = true; } });
    if (!exact) return null;
    const round = exact.report.cylinder + exact.report.cone + exact.report.sphere + exact.report.torus;
    // Without anything round, the edge tool keeps its own way below; Make exact takes the flat result too.
    if ((round > 0 || exactRequested) && cad.isSolid(exact.solid) && cadShapeIsValid(cad, exact.solid)) return { solid: exact.solid, report: exactReportOf(exact.report) };
    releaseHandles(cad, [exact.solid]);
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    if (exactRequested && error instanceof Error && (exactMeshFreeformShare(error.message) !== null || error.message.includes(EXACT_MESH_TIME_MESSAGE))) throw error;
  }
  return null;
}

function rebuiltMeshSolid(cad: OcctKernel, part: CadModifierMeshPart): { solid: ShapeHandle; report?: CadModifierExactReport } {
  const exact = exactMeshSolid(cad, part);
  if (exact) return exact;
  // Make exact wants the exact body or nothing: the plain rebuild below would only be thrown away.
  if (exactRequested) throw new Error(EXACT_MESH_FAILED_MESSAGE);
  return { solid: flatRebuiltMeshSolid(cad, part) };
}

function flatRebuiltMeshSolid(cad: OcctKernel, part: CadModifierMeshPart) {
  let plain: ShapeHandle | null = null;
  let plainError: unknown = null;
  try {
    plain = plainMeshSolid(cad, part);
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    plainError = error;
  }
  if (part.positions && part.indices && part.indices.length / 3 <= PLANAR_FACE_TRIANGLE_LIMIT) {
    try {
      const flat = planarMeshFaces(cad, part.positions, part.indices);
      if (flat) {
        try {
          // The face counts are handles too: counted and let go, the session keeps only the solid it goes on with.
          const plainFaces = plain !== null ? faceCount(cad, plain) : 0;
          // On a curved free-form mesh (e.g. a torus knot / scribble) planar merging barely reduces face count;
          // running a second full sew/heal/unify pass over thousands of triangles doubles prepare time for nothing.
          if (plain === null || (plainFaces > flat.faceCount && !(plainFaces > 200 && flat.faceCount >= plainFaces * 0.95))) {
            for (const tolerance of [1e-6, 1e-5, 1e-4]) {
              let candidate: ShapeHandle | null = cad.sewAndSolidify(flat.faces, tolerance);
              try {
                // Each step gives a new handle: the one before is let go, or up to fifteen bodies stay for the session.
                const step = (next: ShapeHandle) => {
                  if (next !== candidate && candidate !== null) releaseHandles(cad, [candidate]);
                  candidate = next;
                };
                step(cad.fixShape(candidate));
                if (cad.isSolid(candidate)) step(cad.healSolid(candidate, tolerance));
                step(cad.fixFaceOrientations(candidate));
                step(cad.removeDegenerateEdges(candidate));
                step(cad.unifySameDomain(candidate));
                if (cad.isSolid(candidate) && cadShapeIsValid(cad, candidate) && (plain === null || faceCount(cad, candidate) < plainFaces)) {
                  const made: ShapeHandle = candidate;
                  candidate = null;
                  if (plain !== null) releaseHandles(cad, [plain]);
                  return made;
                }
              } finally {
                // Refused, or a step that threw (the plain solid stays then): this tolerance's body goes.
                if (candidate !== null) releaseHandles(cad, [candidate]);
              }
            }
          }
        } finally {
          releaseHandles(cad, flat.faces);
        }
      }
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
      // The plain solid stays.
    }
  }
  if (plain !== null) return plain;
  throw plainError;
}

function faceCount(cad: OcctKernel, shape: ShapeHandle) {
  const faces = cad.getSubShapes(shape, "face");
  releaseHandles(cad, faces);
  return faces.length;
}

function plainMeshSolid(cad: OcctKernel, part: CadModifierMeshPart) {
  // Every handle made on the way is let go at the end, all but the one handed back: the imported mesh, its faces and
  // the candidates of the tolerances that did not close took kernel memory until the next prepare.
  const made: ShapeHandle[] = [];
  const kept = (handle: ShapeHandle) => {
    made.push(handle);
    return handle;
  };
  let result: ShapeHandle | null = null;
  try {
    const stl = meshPartToAsciiStl(part);
    if (part.positions && part.indices && isSoundMesh(part.positions, part.indices)) {
      // Nothing to mend: sewn and fixed once, the body comes out the same, to the last bit, as after the repairs below,
      // which go over all its faces four times more (8 of 13 seconds for a bolt of 10,000 triangles).
      try {
        const faces = cad.getSubShapes(kept(cad.importStl(stl)), "face");
        for (const face of faces) made.push(face);
        const sewn = kept(cad.fixShape(kept(cad.sewAndSolidify(faces, 1e-5))));
        const whole = cad.isSolid(sewn) ? kept(cad.unifySameDomain(sewn)) : sewn;
        if (cad.isSolid(whole) && cadShapeIsValid(cad, whole)) return (result = whole);
      } catch (error) {
        if (isFatalKernelFault(error)) throw error;
      }
    }
    const imported = kept(cad.importStl(stl));
    let shape = kept(cad.fixShape(imported));
    if (cad.isSolid(shape)) {
      try {
        shape = kept(cad.healSolid(shape, 1e-4));
        shape = kept(cad.fixFaceOrientations(shape));
        shape = kept(cad.removeDegenerateEdges(shape));
        shape = kept(cad.unifySameDomain(shape));
      } catch (error) {
        // A kernel out of memory is restarted, not tried on; anything else falls through to face sewing.
        if (isFatalKernelFault(error)) throw error;
      }
      if (cad.isSolid(shape) && cadShapeIsValid(cad, shape)) return (result = shape);
    }

    const faces = cad.getSubShapes(imported, "face");
    // One at a time: a dense mesh's faces past the argument limit threw before any was kept, and none was freed
    // (Antigravity round 33).
    for (const face of faces) made.push(face);
    if (faces.length === 0) throw new Error("The selected object has no closed faces");
    for (const tolerance of [1e-5, 1e-4, 1e-3, 1e-2]) {
      try {
        let candidate = kept(cad.sewAndSolidify(faces, tolerance));
        candidate = kept(cad.fixShape(candidate));
        if (cad.isSolid(candidate)) candidate = kept(cad.healSolid(candidate, tolerance));
        candidate = kept(cad.fixFaceOrientations(candidate));
        candidate = kept(cad.removeDegenerateEdges(candidate));
        candidate = kept(cad.unifySameDomain(candidate));
        if (cad.isSolid(candidate) && cadShapeIsValid(cad, candidate)) return (result = candidate);
        // A mesh of several loose pieces (a group of holes, two bodies grouped side by side) sews to one
        // shell per piece, which is no single solid; each piece becomes a solid and they are joined (#394).
        const joined = joinedShellSolids(cad, candidate, kept);
        if (joined) return (result = joined);
      } catch (error) {
        if (isFatalKernelFault(error)) throw error;
        // Try the next tolerance. Curved tessellations can need looser vertex sewing.
      }
    }
    throw new Error("The selected mesh is open or non-manifold. Repair it before adding edge treatments.");
  } finally {
    releaseHandles(cad, [...new Set(made)].filter((handle) => handle !== result));
  }
}

/**
 * The solids of a sewn mesh that came out as several closed shells, fused into one body. Null when
 * there is only one shell or one of them is not closed - then the mesh really is open.
 */
function joinedShellSolids(cad: OcctKernel, sewn: ShapeHandle, keep: (handle: ShapeHandle) => ShapeHandle) {
  // Every handle made on the way is handed to `keep`, so the caller frees all but the result, also when this gives up
  // (Antigravity round 33: shells, solids and the fuse steps stayed in the worker's arena).
  const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(keep);
  if (shells.length < 2) return null;
  const solids: ShapeHandle[] = [];
  for (const shell of shells) {
    let solid = keep(cad.makeSolid(shell));
    if (!(cad.getVolume(solid) > 0)) solid = keep(cad.makeSolid(keep(cad.reverseShape(shell))));
    if (!(cad.getVolume(solid) > 0) || !cadShapeIsValid(cad, solid)) return null;
    solids.push(solid);
  }
  let joined = solids[0];
  for (let index = 1; index < solids.length; index += 1) {
    joined = keep(cad.fuse(joined, solids[index]));
  }
  joined = keep(cad.unifySameDomain(keep(cad.simplify(joined))));
  const pieces = cad.getSubShapes(joined, "solid").map(keep);
  return pieces.length > 0 && cadShapeIsValid(cad, joined) ? joined : null;
}

/**
 * The solids and holes of one level of the group, the parts of the groups inside it that mix solids and holes
 * first built on their own (#996): such a group's holes cut only its own solids, not the neighbours it was
 * grouped with afterwards.
 */
// The solids of a bundle's scope: its own solids and the groups inside it, its holes left to the level above.
function combinedScopeSolids(cad: OcctKernel, parts: CadModifierMeshPart[], depth: number, guardedFuse = false): ShapeHandle[] {
  const inner = new Map<number, CadModifierMeshPart[]>();
  for (const part of parts) {
    if ((part.scope?.length ?? 0) <= depth) continue;
    const key = (part.scope as number[])[depth];
    inner.set(key, [...(inner.get(key) ?? []), part]);
  }
  return [
    ...parts.filter((part) => (part.scope?.length ?? 0) === depth && !part.hole).map((part) => reconstructSolid(cad, part)),
    ...[...inner.values()].flatMap((nested) => combinedScope(cad, nested, depth + 1, guardedFuse) ?? []),
  ];
}

/** A level built once more for the holes that took nothing from it the first time (combinedScope). */
type SecondTry = { missed: ReadonlyMap<number, ShapeHandle>; failedOther?: boolean };

/** The joins the current try of a group had to put right, null when there were none (checkedFuse). */
let mendedJoins: MendedJoins | null = null;
/** The joins are made without looking whether one lost a part or turned one inside out, as they were before (reconstructParts). */
let plainJoins = false;
/** The session's group is joined with its parts where they lie (request.looseParts). */
let looseParts = false;
/** A part of the session's group was moved flush with the others before it was joined (flushWith). */
let flushedParts = false;

/** The part moved flush with the walls of the body it is joined to, where only rounding keeps them apart (Issue #3147). */
function flushWith(cad: OcctKernel, body: ShapeHandle, part: ShapeHandle): ShapeHandle {
  if (looseParts) return part;
  try {
    const move = flushMove(cad, body, part);
    if (!move) return part;
    const moved = cad.translate(part, ...move);
    flushedParts = true;
    return moved;
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return part;
  }
}

/**
 * guardedFuse: a union whose faces cannot be merged without breaking it is kept as it is (#1425). Only on a second
 * try, when the group did not come through the plain way: a group that did keeps the body, and the edges, it had.
 * again: this level is built once more and its holes cut with the fuzzy cut on a copy, for a level a hole went through
 * without cutting it (Issue #2847). It names those holes by their place among the cuts.
 */
function combinedScope(cad: OcctKernel, parts: CadModifierMeshPart[], depth: number, guardedFuse = false, again: SecondTry | null = null): ShapeHandle | null {
  const owned = new Set<ShapeHandle>();
  const own = (handle: ShapeHandle) => {
    owned.add(handle);
    return handle;
  };
  let finalResult: ShapeHandle | null = null;
  try {
    const here = parts.filter((part) => (part.scope?.length ?? 0) === depth);
    const inner = new Map<number, CadModifierMeshPart[]>();
    for (const part of parts) {
      if ((part.scope?.length ?? 0) <= depth) continue;
      const key = (part.scope as number[])[depth];
      inner.set(key, [...(inner.get(key) ?? []), part]);
    }
    // A bundle with a hole in it (#1164): its hole cuts what it is grouped with, its solids are added afterwards.
    const bundles = [...inner.entries()].filter(([key]) => isBundleScopeKey(key)).map(([, nested]) => nested);
    const bundleSolids = bundles.flatMap((nested) => combinedScopeSolids(cad, nested, depth + 1, guardedFuse)).map(own);
    const bundleHoles = bundles.flatMap((nested) => nested.filter((part) => part.hole && (part.scope?.length ?? 0) === depth + 1).map((part) => own(reconstructSolid(cad, part))));
    const solids = [
      ...here.filter((part) => !part.hole).map((part) => own(reconstructSolid(cad, part))),
      ...[...inner.entries()].filter(([key]) => !isBundleScopeKey(key)).flatMap(([, nested]) => combinedScope(cad, nested, depth + 1, guardedFuse) ?? []).map(own),
    ];
    const holes = here.filter((part) => part.hole).map((part) => own(reconstructSolid(cad, part)));
    if (solids.length === 0 && bundleSolids.length === 0) return null;
    const fused = (shapes: ShapeHandle[]) => {
      let joined = shapes[0];
      const soFar: JoinedSoFar = {};
      for (let index = 1; index < shapes.length; index += 1) {
        const part = own(flushWith(cad, joined, shapes[index]));
        // Parts within a thousandth of a millimetre of each other count as touching, as a hole cuts (#1954).
        const union = own(plainJoins ? fuzzyFuse(cad, joined, part, cadShapeIsValid) : checkedFuse(cad, joined, part, cadShapeIsValid, soFar));
        // Merging the faces of a valid union can break it, as it can after a cut (#938): an enclosure joined with a
        // screen holder made exact from a mesh came out of simplify with a broken shell, every step after it stayed
        // broken, and the group could not be chamfered at all (#1425).
        joined = own(guardedFuse ? tidiedKeepingCutMeshClosed(cad, union, cadShapeIsValid) : tidiedKeepingMeshClosed(cad, union));
      }
      if (soFar.mended) mendedJoins = { least: Math.min(mendedJoins?.least ?? Infinity, soFar.mended.least), skin: (mendedJoins?.skin ?? 0) + soFar.mended.skin };
      return joined;
    };
    const merges: CutMerges = {};
    // How much less the rebuilt level has to hold to be taken: the least a hole that went through untouched would cut.
    let missed: number | null = null;
    let missedByMesh = false;
    const missedHoles = new Map<number, ShapeHandle>();
    let holesCut = 0;
    const cut = (body: ShapeHandle, hole: ShapeHandle, activeBoxes?: readonly CadBoundingBox[]) => {
      const place = holesCut;
      holesCut += 1;
      const reaches = again ? again.missed.has(place) : activeBoxes?.length ? boxesReachIntoAny(cad, body, hole, activeBoxes) : knownToReach(cad, body, hole, merges);
      // A body with a moved face is measured by its mesh, and what a hole took from it where the hole is (after #3296).
      let byMesh = reaches && measuredByMesh(cad, body, hole, merges) !== null;
      const before = reaches && !byMesh ? knownVolume(cad, body, merges) : 0;
      let after: ShapeHandle;
      try {
        after = own(checkedHoleCut(cad, body, hole, cadShapeIsValid, merges, again !== null, activeBoxes));
      } catch (error) {
        if (again && !reaches) again.failedOther = true;
        throw error;
      }
      if (reaches) {
        // The cut may be the first to go through a turned free curve, and then only its mesh says in time what it holds.
        byMesh ||= measuredByMesh(cad, body, hole, merges, after) !== null;
        const holeVolume = byMesh ? 0 : knownVolume(cad, hole, merges);
        if (!again && (byMesh ? cutTookNothing(cad, body, after, hole, merges) : holeTookNothing(before, knownVolume(cad, after, merges), holeVolume))) {
          const threshold = byMesh ? 0 : holeMissedBelow(before, holeVolume);
          missedByMesh ||= byMesh;
          missed = missed === null ? threshold : Math.min(missed, threshold);
          missedHoles.set(place, hole);
        }
      }
      return after;
    };
    let result: ShapeHandle | null = solids.length ? fused(solids) : null;
    let solidBoxes: CadBoundingBox[] | undefined;
    if (result !== null && bundleHoles.length) {
      if (solids.length > 1) solidBoxes = solids.map((solid) => cad.getBoundingBox(solid));
      for (const hole of bundleHoles) result = cut(result, hole, solidBoxes);
    }
    if (bundleSolids.length) result = fused(result === null ? bundleSolids : [result, ...bundleSolids]);
    if (holes.length) {
      const allCount = solids.length + bundleSolids.length;
      if (allCount > 1) {
        if (!solidBoxes) solidBoxes = solids.map((solid) => cad.getBoundingBox(solid));
        if (bundleSolids.length) solidBoxes = [...solidBoxes, ...bundleSolids.map((solid) => cad.getBoundingBox(solid))];
      }
      for (const hole of holes) result = cut(result as ShapeHandle, hole, solidBoxes);
    }
    if (missed === null || result === null) {
      finalResult = result;
      return result;
    }
    // A hole whose box reaches into the body took nothing away. It may lie beside the body, and then nothing is lost; or the
    // fuzzy cut widened the body's tolerances and missed it, and every way after it missed it too (Issue #2847: two boxes of a
    // grouped gate lay 0.0000003 mm apart where a capsule hole went through them, and the fillet after it filled the hole in
    // without a word). The level is built once more from its parts, the fuzzy cut on a copy, and taken when it holds less.
    // There a hole no way cuts is tried a hair larger and smaller as well, and refused when it reaches into the body and
    // still is not cut (checkedHoleCut, nudgedHoleCut).
    // The parts are built a second time; what they report is counted once, as it was after the first time.
    const reports = exactReports.length;
    const faceted = facetedMeshSolids;
    const meshRebuilt = meshRebuiltSolids;
    const retryMark = cad.checkpoint();
    const second: SecondTry = { missed: missedHoles };
    let kept: ShapeHandle | null = null;
    try {
      kept = combinedScope(cad, parts, depth, guardedFuse, second);
    } catch (error) {
      // A hole that was cut the first time failed now: the first body stands when the missed holes surely take nothing from it.
      const body = result;
      if (isFatalKernelFault(error) || !second.failedOther || ![...missedHoles.values()].every((hole) => holeLiesBeside(cad, body, hole))) throw error;
    }
    exactReports.length = reports;
    facetedMeshSolids = faceted;
    meshRebuiltSolids = meshRebuilt;
    const first = result;
    const holdsLess = (second: ShapeHandle) => missedByMesh || hasCutTurnedCurve(cad, second)
      ? [...missedHoles.values()].some((hole) => !cutTookNothing(cad, first, second, hole, {}))
      : Math.abs(cad.getVolume(first)) - Math.abs(cad.getVolume(second)) > (missed ?? 0);
    if (kept === null || !holdsLess(kept)) {
      releaseSince(cad, retryMark);
      finalResult = result;
      return result;
    }
    finalResult = kept;
    return kept;
  } catch (error) {
    if (isKernelMemoryFault(error)) owned.clear();
    throw error;
  } finally {
    for (const handle of owned) if (handle !== finalResult) cad.release(handle);
  }
}

/** The faces of a body merged (simplify, unifySameDomain), the body as it was if the merge opened its mesh (#2646). */
function tidiedKeepingMeshClosed(cad: OcctKernel, body: ShapeHandle) {
  return withSolidHandles(cad, (own) => {
    const simplified = own(cad.simplify(body));
    const unified = own(cad.unifySameDomain(simplified));
    return withoutOpenedMesh(cad, unified, body, cadShapeIsValid);
  });
}

/** Whether "Sides only" holds any horizontal flat face on `solid`; without one, it takes the ordinary offset way (#3195). */
function sidewaysAppliesTo(cad: OcctKernel, solid: ShapeHandle, request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  return request.offsetSideways === true && hasHorizontalFlatFace(cad, solid);
}

/**
 * The group held now grown part by part (lib/cadShell.ts, offsetPartsJoined), when the kernel cannot grow it as one body
 * (Discussion #2761). Null for a single part, for a shrink, and for a group that mixes solids and holes.
 */
function offsetGroupByParts(cad: OcctKernel, request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  const parts = lastPrepare?.parts ?? [];
  const holes = parts.filter((part) => part.hole).length;
  if (request.offsetShrink || baseShape === null || parts.length < 2 || (holes > 0 && holes < parts.length)) return null;
  try {
    const toruses = new Map<ShapeHandle, CadModifierPrimitivePart>();
    const solids = parts.flatMap((part) => {
      const built = reconstructSolid(cad, { ...part, hole: false });
      const torus = plainTorusOf([part]);
      const radii = torus && !sidewaysAppliesTo(cad, built, request)
        ? offsetTorusRadii(torus.primitive.majorRadius, torus.primitive.minorRadius, request.amount, false, torus.scale)
        : null;
      if (torus && radii) toruses.set(built, { ...torus.primitive, ...radii });
      return cad.isSolid(built) ? [built] : cad.getSubShapes(built, "solid");
    });
    const soFar: JoinedSoFar = { quick: true };
    return offsetPartsJoined(cad, baseShape, solids, request.amount, request.offsetSideways === true,
      (solid) => {
        const grownTorus = toruses.get(solid);
        if (grownTorus) return reconstructPrimitiveSolid(cad, grownTorus);
        return (request.offsetSideways ? offsetSolidSideways : offsetSolid)(cad, solid, request.amount, false, request.shellEdges);
      },
      (a, b) => tidiedKeepingCutMeshClosed(cad, checkedFuse(cad, a, b, cadShapeIsValid, soFar), cadShapeIsValid));
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return null;
  }
}

/** A group whose first build took longer than this, in ms, is not built a second time, for its edge numbers or its holes. */
const SECOND_BUILD_BUDGET_MS = 10_000;

/**
 * The body of a group. Where a join had to be put right (checkedFuse), the group is built once more with the joins as they
 * are: two parts that touch along a line, a rod lying on a block, often come back from the join with the one inside out, and
 * the repair at the end puts that right as well. The edges then come in the order they had before the joins were checked,
 * and that is the order the numbers of saved fillets and chamfers refer to. So that body is taken when it holds as much.
 */
function reconstructParts(cad: OcctKernel, parts: CadModifierMeshPart[]): ShapeHandle {
  const started = performance.now();
  mendedJoins = null;
  const body = reconstructPartsOnce(cad, parts);
  const mended = mendedJoins as MendedJoins | null;
  if (mended === null || performance.now() - started > SECOND_BUILD_BUDGET_MS) return body;
  const volume = Math.abs(cad.getVolume(body));
  // Nothing that was brought back may be missing, however small it is beside the whole group.
  const slack = Math.min(mended.least / 10, 1e-6 * volume + mended.skin);
  const kept = { exactReports, facetedMeshSolids, meshRebuiltSolids, exactHoleMeshBuilt, passBuildMs };
  const mark = cad.checkpoint();
  plainJoins = true;
  try {
    const plain = reconstructPartsOnce(cad, parts);
    if (Math.abs(Math.abs(cad.getVolume(plain)) - volume) <= slack) {
      releaseHandles(cad, [body]);
      return plain;
    }
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
  } finally {
    plainJoins = false;
  }
  releaseSince(cad, mark);
  ({ exactReports, facetedMeshSolids, meshRebuiltSolids, exactHoleMeshBuilt, passBuildMs } = kept);
  return body;
}

function reconstructPartsOnce(cad: OcctKernel, parts: CadModifierMeshPart[], guardedFuse = false): ShapeHandle {
  const mark = cad.checkpoint();
  const started = performance.now();
  keptBuildMs = 0;
  // Each try counts its own parts: a retry after releaseSession rebuilds them all again (Antigravity round 33).
  exactReports = [];
  facetedMeshSolids = 0;
  meshRebuiltSolids = 0;
  exactHoleMeshBuilt = false;
  // A hole on its own, or a group of holes only, is the body to treat itself (#1055): it stays a
  // hole in the scene, and here it is built like a solid.
  const holesOnly = parts.length > 0 && parts.every((part) => part.hole);
  const combined = combinedScope(cad, holesOnly ? parts.map((part) => ({ ...part, hole: false })) : parts, 0, guardedFuse);
  if (combined === null) throw new Error("The group has no solid body to modify");
  const result = withSolidHandles(cad, (own) => {
    own(combined);
    // The repair runs on a copy: ShapeFix also rewrites the sub-shapes it
    // shares with its input, so a body it breaks would be broken for the
    // fallback below as well.
    let repaired = combined;
    try {
      repaired = own(cad.fixShape(own(cad.copy(combined))));
    } catch (error) {
      // "Bnd_Box is void": of two parts that touch along a line the repair can leave nothing. The body goes on as it is.
      if (isKernelMemoryFault(error)) throw error;
    }
    // The repair can fill a cut or drop a piece of a sound body: a block of four with two holes came back 32 of 797 mm³
    // heavier. A sound body joined from shapes built here, its joins looked at (checkedFuse), keeps what it holds. One with a
    // body from a file or a mesh in it does not: there the repair may turn a void the right way round.
    const solids = parts.filter((part) => holesOnly || !part.hole);
    if (repaired !== combined && !plainJoins && solids.length > 1 && solids.every((part) => part.primitive || part.profile) && cadShapeIsValid(cad, combined)) {
      const volume = Math.abs(cad.getVolume(combined));
      if (Math.abs(Math.abs(cad.getVolume(repaired)) - volume) > 1e-5 * volume + 0.01) repaired = combined;
    }
    let tidied = own(tidiedKeepingMeshClosed(cad, repaired));
    if (!cadShapeIsValid(cad, tidied) && cadShapeIsValid(cad, combined)) {
      // The repair can break a body that was valid to begin with: a filleted
      // text (several glyph solids with curved fillets) comes back from its
      // stored BREP valid, and fixShape turns it invalid, so a second edge
      // treatment on it failed. Keep the body as it was.
      try {
        const untouched = own(tidiedKeepingMeshClosed(cad, combined));
        tidied = cadShapeIsValid(cad, untouched) ? untouched : combined;
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        tidied = combined;
      }
    }
    return tidied;
  });
  if (!cadShapeIsValid(cad, result)) {
    // Once more with every union kept whole where merging its faces breaks it (#1425). The first try's handles can go.
    if (!guardedFuse) {
      releaseSince(cad, mark);
      return reconstructPartsOnce(cad, parts, true);
    }
    throw new Error("The grouped solid could not be repaired into valid topology");
  }
  passBuildMs = performance.now() - started + keptBuildMs;
  return result;
}

/**
 * Exact profile bodies (and STEP imports' own bodies) first; if the group
 * cannot be combined from them, the whole group again from the display meshes - the way it was built before
 * exact profiles existed - as long as an exact body was in play and every
 * profile part brought its mesh. Called right after releaseSession, so the
 * failed attempt's handles are all that is in the arena and can go.
 */
function reconstructPartsWithFallback(cad: OcctKernel, parts: CadModifierMeshPart[]) {
  const first = reconstructPartsWithExactFallback(cad, parts);
  // Only a hole rebuilt exactly from a mesh can be cut as facets instead.
  if (!exactHoleMeshBuilt || exactRequested || cad.subShapeCount(first, "face") > 400) return first;
  const openIn = (body: ShapeHandle) => {
    const copy = cad.copy(body);
    try {
      return openMeshEdges(cad, copy);
    } finally {
      releaseHandles(cad, [copy]);
    }
  };
  let firstBrep: string;
  try {
    // A few stray open edges are the kernel's (#2195); more say the cut left faces that do not mesh to meet (#2646).
    if (openIn(first) <= 4) return first;
    firstBrep = storedBrep(cad, first);
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return first;
  }
  const keptReports = exactReports;
  const keptFaceted = facetedMeshSolids;
  const keptMeshRebuilt = meshRebuiltSolids;
  const keptPassMs = passBuildMs;
  // The second try may clear the whole session (a group that needs its second way), so neither body is kept alive across
  // it: the first as its BREP, the one taken as its BREP again, and the session is cleared before the result is put back.
  // The first pass's handles go before the second try, so the kernel never holds both passes at once (Antigravity round 38).
  releaseSession(cad);
  facetedHolesTry = true;
  let taken: string | null = null;
  try {
    const second = reconstructPartsWithExactFallback(cad, parts);
    if (cadShapeIsValid(cad, second) && cad.subShapeCount(second, "face") <= FACETED_HOLES_MAX_FACES && openIn(second) <= 4) taken = storedBrep(cad, second);
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
  } finally {
    facetedHolesTry = false;
  }
  if (taken === null) {
    exactReports = keptReports;
    facetedMeshSolids = keptFaceted;
    meshRebuiltSolids = keptMeshRebuilt;
    passBuildMs = keptPassMs;
  }
  releaseSession(cad);
  return cad.fromBREP(taken ?? firstBrep);
}

function reconstructPartsWithExactFallback(cad: OcctKernel, parts: CadModifierMeshPart[]) {
  exactProfileBodiesUsed = 0;
  const started = performance.now();
  try {
    return reconstructParts(cad, parts);
  } catch (error) {
    const exactParts = parts.filter((part) => part.profile || part.step || part.thread || part.spring || part.helicalGear || part.gridfinity || part.hirth || part.energyChain || part.enclosure);
    if (isFatalKernelFault(error)) throw error;
    if (exactProfileBodiesUsed === 0 || exactParts.some((part) => !part.positions || !part.indices)) {
      // A union whose faces do not merge without breaking it takes no hole at all: once more with such a union kept whole
      // (#1425). Only here, where the group would be refused: one that comes through as facets keeps the edges it had.
      if (!(error instanceof Error) || error.message !== HOLE_CUT_FAILED_MESSAGE || performance.now() - started > SECOND_BUILD_BUDGET_MS) throw error;
      releaseSession(cad);
      try {
        return reconstructPartsOnce(cad, parts, true);
      } catch (second) {
        throw isFatalKernelFault(second) ? second : error;
      }
    }
    releaseSession(cad);
    return reconstructParts(cad, parts.map((part) => (part.profile || part.step || part.thread || part.spring || part.helicalGear || part.gridfinity || part.hirth || part.energyChain || part.enclosure ? { ...part, profile: undefined, step: undefined, thread: undefined, spring: undefined, helicalGear: undefined, gridfinity: undefined, hirth: undefined, energyChain: undefined, enclosure: undefined } : part)));
  }
}

function isDisplayCadEdge(edge: CollectedCadEdgeGeometry) {
  if (!edge.manifold || edge.boundary || edge.points.length < 6) return false;
  const effectiveAngle = Math.min(edge.angle, 180 - edge.angle);
  const touchesCurvedSurface = edge.surfaceTypes.some((surfaceType) => CURVED_SURFACE_TYPES.has(surfaceType));
  const isCurvedEdge = edge.curveType !== "line";
  return effectiveAngle + 1e-3 >= CAD_DISPLAY_EDGE_MIN_ANGLE || touchesCurvedSurface || isCurvedEdge;
}

function treatmentDetailFaceAreaLimit(faceAreas: number[]) {
  const finiteAreas = faceAreas.filter((area) => Number.isFinite(area) && area > 1e-8);
  if (finiteAreas.length === 0) return 0;
  // A loop, not a spread: a body of more than ~125,000 faces overflowed the call stack (Antigravity round 33).
  let largest = 0;
  for (const area of finiteAreas) if (area > largest) largest = area;
  return Math.max(1e-8, largest * 0.3);
}

function touchesTreatmentDetailFace(edge: CollectedCadEdgeGeometry, areaLimit: number) {
  return areaLimit > 0 && edge.faceAreas.some((area) => area > 0 && area <= areaLimit);
}

function isModifierDisplayCadEdge(edge: CollectedCadEdgeGeometry, treatmentAreaLimit: number) {
  return isDisplayCadEdge(edge) && !touchesTreatmentDetailFace(edge, treatmentAreaLimit);
}

function releaseHandles(cad: OcctKernel, handles: ShapeHandle[]) {
  handles.forEach((handle) => {
    try {
      cad.release(handle);
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
    }
  });
}

/*
 * Everything made since `mark` (a `cad.checkpoint()`) let go in one step: the edges, wires, faces and bodies a
 * treatment makes on the way and loses track of, above all where it is refused half-way. A transition hollowed through
 * its own inside left 27 to 182 handles behind with every preview, until the tool was closed. The kernel numbers its
 * handles upwards and gives no number twice before `releaseAll`, which only a prepare or the end of the tool calls: the
 * prepared body, its solids, edges and faces, all made before the mark, are not touched, and a handle already let go
 * is passed over.
 */
function releaseSince(cad: OcctKernel, mark: number) {
  try {
    cad.releaseSince(mark);
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    // A kernel that crashed in the middle answers nothing more; it is taken down by whoever hears of the crash.
  }
}

function collectEdges(cad: OcctKernel, shape: ShapeHandle, sharpAngle: number, suppressTreatmentDetailEdges = false, retainEdgeHandles = false) {
  const handles = cad.getSubShapes(shape, "edge");
  const faces = cad.getSubShapes(shape, "face");
  let keepEdgeHandles = false;
  try {
    // Edges and faces are told apart by their place in the two lists above, which the kernel answers by since
    // occt-wasm 5.20: two of them can share a hash, a place they cannot.
    // The areas only matter when small treatment faces are left out; each one is a surface integral.
    const areas: number[] = [];
    if (suppressTreatmentDetailEdges) {
      faces.forEach((face) => {
        let area = 0;
        try {
          area = Math.abs(cad.getSurfaceArea(face));
        } catch (error) {
          if (isKernelMemoryFault(error)) throw error;
          area = 0;
        }
        areas.push(area);
      });
    }
    const treatmentAreaLimit = suppressTreatmentDetailEdges ? treatmentDetailFaceAreaLimit(areas) : 0;
    const typeOfFace: Array<string | undefined> = [];
    const faceFacts: FaceFacts = {
      handles: faces,
      planeNormals: new Map(),
      surfaceType: (id) => {
        let type = typeOfFace[id];
        if (type === undefined) {
          const face = faces[id];
          try {
            type = face === undefined ? "unknown" : cad.surfaceType(face);
          } catch (error) {
            if (isKernelMemoryFault(error)) throw error;
            type = "unknown";
          }
          typeOfFace[id] = type;
        }
        return type;
      },
    };
    // The faces round each edge, in one call for the whole body.
    const adjacentFaces = cad.ancestorsIndexed(shape, "edge", "face");
    const wire = cad.wireframe(shape, CAD_EDGE_WIREFRAME_DEFLECTION);
    // The first line drawn for each edge; an edge with nothing to draw has none.
    const pointsOfEdge: Array<number[] | undefined> = [];
    for (let group = 0; group < wire.edgeGroupsIndexed.length; group += 1) {
      const edge = wire.edgeGroupsIndexed[group];
      if (pointsOfEdge[edge] !== undefined) continue;
      const start = wire.edgeGroups[group * 3];
      const count = wire.edgeGroups[group * 3 + 1];
      pointsOfEdge[edge] = Array.from(wire.points.slice(start, start + count));
    }

    const collectedEdges = handles.map((handle, id) => {
      const faceIds = Array.from(adjacentFaces.values.subarray(adjacentFaces.offsets[id], adjacentFaces.offsets[id + 1]));
      const points = pointsOfEdge[id] ?? [];
      const classification = edgeAngle(cad, points, faceIds, faceFacts);
      const faceAreas = faceIds.map((face) => areas[face] ?? 0);
      const surfaceTypes = faceIds.map(faceFacts.surfaceType);
      let curveType = "line";
      try {
        curveType = cad.curveType(handle);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        curveType = "unknown";
      }
      return { id, points, ...classification, faceIds, curveType, surfaceTypes, faceAreas };
    }).filter((edge) => edge.points.length >= 6);
    const edges: CollectedCadEdge[] = collectedEdges.map((edge) => {
      const display = treatmentAreaLimit > 0 ? isModifierDisplayCadEdge(edge, treatmentAreaLimit) : isDisplayCadEdge(edge);
      return {
        ...edge,
        display,
        selectable: cadModifierTopologyEdgeIsSelectable(edge),
      };
    });
    const selectableEdgeIds = edges.filter((edge) => edge.selectable && edge.angle + 1e-3 >= sharpAngle).map((edge) => edge.id);
    const displayEdges = cadDisplayEdgesFromCollected(edges);
    keepEdgeHandles = retainEdgeHandles;
    return { handles, edges: edges.map(({ curveType: _curveType, surfaceTypes: _surfaceTypes, faceAreas: _faceAreas, ...edge }) => edge), selectableEdgeIds, displayEdges };
  } finally {
    releaseHandles(cad, faces);
    if (!keepEdgeHandles) releaseHandles(cad, handles);
  }
}

function cadDisplayEdgesFromCollected(edges: CollectedCadEdge[]): CadModifierDisplayEdge[] {
  return edges
    .filter((edge) => edge.display)
    .map((edge) => ({ points: edge.points }));
}

function tessellationOptions(deflection: CadModifierDeflection) {
  return { linearDeflection: deflection.linear, angularDeflection: deflection.angular };
}

function copyCadMesh(mesh: { positions: Float32Array; normals: Float32Array; indices: Uint32Array; triangleCount: number }) {
  return {
    positions: new Float32Array(mesh.positions),
    normals: new Float32Array(mesh.normals),
    indices: new Uint32Array(mesh.indices),
    triangleCount: mesh.triangleCount,
  };
}

function isImportStlWasmFault(message: string) {
  return /importStl:.*WebAssembly\.Exception/i.test(message);
}

function isMissingValidatorFault(message: string) {
  return /isValid/i.test(message) && /null|not a function|undefined/i.test(message);
}

function verwirfKernel(cad: OcctKernel | null) {
  // Nur die Verweise fallenzulassen reicht nicht: der alte Kernel haelt seinen
  // eigenen WebAssembly-Speicher fest, und daneben ist fuer einen zweiten kein
  // Platz. occt-wasm bietet dafuer Symbol.dispose an.
  try {
    (cad as unknown as { [key: symbol]: (() => void) | undefined })?.[Symbol.dispose]?.();
  } catch {
    // Ein Kernel, der schon nicht mehr antwortet, laesst sich auch nicht mehr abbauen.
  }
  kernelPromise = null;
  baseShape = null;
  baseSolids = [];
  edgeHandles = [];
  edgeOwners = [];
  edgeInfos = [];
  faceHandles = [];
  faceOwners = [];
  threadShellCore = null;
  pulleyShellPlan = null;
  offsetTorus = null;
  shapedPart = null;
  turnedRims = undefined;
  clearMouldingRunCache();
  // The body's meshes go with the kernel: only a size search that restarts it keeps them, and puts them back.
  lastPrepare = null;
}

// Testing each edge alone costs one kernel call per edge, on a heavy body a
// second or more each. Past this budget the whole component is reported
// instead, so a refusal never comes near the preview's 30 s watchdog.
const CULPRIT_SEARCH_BUDGET_MS = 1500;

class EdgeTreatmentError extends Error {
  constructor(message: string, readonly failedEdgeIds: number[], readonly tightestBend?: number) {
    super(message);
  }
}

// Measuring the picked curves for a bend tighter than the fillet (#1473) runs only once the fillet was refused.
const TIGHT_BEND_BUDGET_MS = 3000;

/** The longest single treatment since the request came in, in ms: about what one more takes (secondTryWays). */
let longestTreatMs = 0;

function treatEdges(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  const started = performance.now();
  try {
    return treatEdgesTimed(cad, solid, edges, request);
  } finally {
    longestTreatMs = Math.max(longestTreatMs, performance.now() - started);
  }
}

function treatEdgesTimed(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  // A variable fillet (#687) runs from `amount` at the edge's start to `endAmount` at its end; the kernel takes one edge.
  if (request.kind === "fillet" && request.endAmount !== undefined) {
    return cad.filletVariable(solid, edges[0], request.amount, request.endAmount);
  }
  // An uneven fillet (Issue #198) is made on the body stretched until its two sizes are one: there the kernel's own checks hold.
  if (request.kind === "fillet" && request.sideAmount !== undefined) {
    return unevenFilletSolid(cad, solid, edges, request.amount, request.sideAmount, (stretched, stretchedEdges, filleted) => {
      if (treatmentFoldsBody(cad, stretched, stretchedEdges, filleted, request)) throw new Error("The chosen size creates invalid or overlapping edge geometry");
      if (cadTreatmentLostFaces(cad, stretched, stretchedEdges, filleted, cadTreatmentReach(request.amount)) > 0) throw new Error(TREATMENT_LOST_FACES_MESSAGE);
    });
  }
  if (request.kind === "fillet" && request.concave) return concaveFilletSolid(cad, solid, edges, request.amount);
  // A "negative" fillet or chamfer (Discussion #2775, #3214) runs the edge out into a foot instead of cutting it back.
  if ((request.kind === "fillet" || request.kind === "chamfer") && request.outward) return outwardEdgeSolid(cad, solid, edges, request.amount, request.kind === "chamfer", request.chamferAngle);
  if (request.kind === "fillet") return cad.fillet(solid, edges, request.amount);
  if (request.kind === "chamfillet") return chamfilletSolid(cad, solid, edges, request.amount, request.chamferAngle);
  return Math.abs(request.chamferAngle - 45) < 0.001
    ? cad.chamfer(solid, edges, request.amount)
    : chamferDistAngleFromSharedFaces(cad, solid, edges, request.amount, request.chamferAngle);
}

/*
 * A fillet or chamfer exactly as large as the face beside it would take that face away whole: a 2 mm fillet on the top
 * edge of a 2 mm high cylinder, or 1 mm on both its edges. The kernel refuses that very size, yet takes 0.0001 mm less,
 * a sliver far below anything a printer makes. So a refused size is tried once at that, then 0.005 mm less, for a body
 * a few thousandths too low from scaling or an import; still under the two decimals the fields show, so what they
 * say stays true. Further than that the size is really too large and the refusal stands (Jürgen Keller, 10.11.2026).
 */
const NEAR_LIMIT_SHRINKS = [0.0001, 0.005] as const;

function treatEdgesNearLimit(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  if (request.kind !== "fillet" && request.kind !== "chamfer" && request.kind !== "chamfillet") return null;
  if (request.kind === "fillet" && request.concave) return null;
  // An outward fillet or chamfer adds to the body and takes no face away: no size is too large for a face beside it.
  if (request.outward) return null;
  for (const shrink of NEAR_LIMIT_SHRINKS) {
    const amount = request.amount - shrink;
    const endAmount = request.endAmount === undefined ? undefined : request.endAmount - shrink;
    const sideAmount = request.sideAmount === undefined ? undefined : request.sideAmount - shrink;
    if (amount <= shrink || (endAmount !== undefined && endAmount <= shrink) || (sideAmount !== undefined && sideAmount <= shrink)) return null;
    try {
      const component = treatEdges(cad, solid, edges, { ...request, amount, endAmount, sideAmount });
      if (cadHasSolidBody(cad, component)) return component;
      releaseHandles(cad, [component]);
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
    }
  }
  return null;
}

function failsAlone(cad: OcctKernel, solid: ShapeHandle, edge: ShapeHandle, request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  try {
    const single = treatEdges(cad, solid, [edge], request);
    const solidLeft = cadHasSolidBody(cad, single);
    releaseHandles(cad, [single]);
    return !solidLeft;
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return true;
  }
}

// The edges that fail on their own are the ones to blame; when every edge works
// alone, it is the combination. The kernel may name the edges whose contour
// failed: when each of those fails alone, they are the answer and the other
// edges need no test. When one of them works alone, every edge is tried.
function culpritEdgeIds(cad: OcctKernel, solid: ShapeHandle, entries: { id: number; edge: ShapeHandle }[], request: Extract<CadModifierWorkerRequest, { type: "preview" }>, error: unknown) {
  const all = entries.map((entry) => entry.id);
  if (entries.length <= 1 || request.addedEdgeIds?.length) return all;
  const deadline = performance.now() + CULPRIT_SEARCH_BUDGET_MS;
  const named = new Set(cadFaultyEdgeIds(error, entries));
  const tried = new Map<number, boolean>();
  for (const entry of entries) {
    if (!named.has(entry.id)) continue;
    if (performance.now() > deadline) return all;
    tried.set(entry.id, failsAlone(cad, solid, entry.edge, request));
  }
  if (tried.size && [...tried.values()].every(Boolean)) return [...tried.keys()];
  const failing: number[] = [];
  for (const entry of entries) {
    if (performance.now() > deadline) return all;
    if (tried.get(entry.id) ?? failsAlone(cad, solid, entry.edge, request)) failing.push(entry.id);
  }
  return failing.length ? failing : all;
}

const CHAIN_START_BUDGET_MS = 3000;

// A refused chamfer or fillet begun from another edge of the same smooth chain (#1980, lib/cadChainStart.ts).
function treatFromOtherStart(cad: OcctKernel, solid: ShapeHandle, entries: { id: number; edge: ShapeHandle }[], request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  if (request.outward || (request.kind !== "chamfer" && request.kind !== "chamfillet" && (request.kind !== "fillet" || request.endAmount !== undefined || request.sideAmount !== undefined || request.concave))) return null;
  return treatFromOtherChainEdge(cad, edgeInfos, edgeHandles, entries, request.amount, (edges) => treatEdges(cad, solid, edges, request), (body) => cadHasSolidBody(cad, body), isFatalKernelFault, performance.now() + CHAIN_START_BUDGET_MS);
}

const CORNER_EDGE_BUDGET_MS = 3000;

// A refused chamfer or fillet tried once more with the short edges at the ends of the picked ones
// (#1178): the bridges between two picked edges together, then each short edge on its own. The first
// that gives a body wins; none, and the refusal stands as it was.
function treatWithCornerEdges(cad: OcctKernel, solid: ShapeHandle, entries: { id: number; edge: ShapeHandle }[], request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  if (request.outward || (request.kind !== "chamfer" && (request.kind !== "fillet" || request.endAmount !== undefined || request.sideAmount !== undefined || request.concave))) return null;
  const { bridges, others } = cornerEdgeCandidates(edgeInfos, entries.map((entry) => entry.id), request.amount);
  const attempts = [...(bridges.length > 1 ? [bridges] : []), ...[...bridges, ...others].map((id) => [id])];
  const deadline = performance.now() + CORNER_EDGE_BUDGET_MS;
  for (const edgeIds of attempts) {
    if (performance.now() > deadline) return null;
    try {
      const component = treatEdges(cad, solid, [...entries.map((entry) => entry.edge), ...edgeIds.map((id) => edgeHandles[id])], request);
      if (cadHasSolidBody(cad, component)) return { component, edgeIds };
      releaseHandles(cad, [component]);
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
    }
  }
  return null;
}

const INNER_CORNER_BUDGET_MS = 4000;

function polylineLength(points: number[]) {
  let length = 0;
  for (let index = 3; index + 2 < points.length; index += 3) {
    length += Math.hypot(points[index] - points[index - 3], points[index + 1] - points[index - 2], points[index + 2] - points[index - 1]);
  }
  return length;
}

// A refused chamfer or fillet tried once more past the sharp inner corners at the ends of the picked edges (the notches
// where the discs of a cloud meet): the corners taken along, or rounded first a little (lib/cadInnerCorners.ts).
function treatPastInnerCorners(cad: OcctKernel, solid: ShapeHandle, entries: { id: number; edge: ShapeHandle }[], request: Extract<CadModifierWorkerRequest, { type: "preview" }>) {
  if (request.outward || (request.kind !== "chamfer" && (request.kind !== "fillet" || request.endAmount !== undefined || request.sideAmount !== undefined || request.concave))) return null;
  const deadline = performance.now() + INNER_CORNER_BUDGET_MS;
  const touchingIds = edgesTouchingEnds(edgeInfos, entries.map((entry) => entry.id));
  // An edge shorter than the size, a sliver where one disc barely shows between two others, leaves the kernel nothing
  // to hold on to: forced past it, it made faces that crossed or crashed outright. Then the refusal stands.
  const edgeById = new Map(edgeInfos.map((edge) => [edge.id, edge]));
  if ([...entries.map((entry) => entry.id), ...touchingIds].some((id) => polylineLength(edgeById.get(id)?.points ?? []) < request.amount)) return null;
  const touching = touchingIds.map((id) => edgeHandles[id]).filter((edge): edge is ShapeHandle => edge !== undefined);
  // The look for the corners counts towards the time as well: on a body of many faces it alone took 14 s (Issue #1812).
  const corners = innerCornerEdges(cad, solid, touching, request.amount, deadline);
  if (corners.length === 0) return null;
  const result = treatAfterInnerCorners(cad, solid, entries.map((entry) => entry.edge), corners, request.amount, (body, edges, amount) => treatEdges(cad, body, edges, { ...request, amount }), deadline, isFatalKernelFault);
  return result ? { ...result, count: corners.length } : null;
}

function isPlainTreatment(request: { kind: string; sideAmount?: number; concave?: boolean; outward?: boolean }) {
  // An uneven fillet is looked at where it is made, on the stretched body.
  if (request.outward || request.sideAmount !== undefined) return false;
  return request.kind === "chamfer" || (request.kind === "fillet" && !request.concave);
}

type EdgePreviewRequest = Extract<CadModifierWorkerRequest, { type: "preview" }>;

/** Whether the kernel's "valid" result has faces that run through each other, a flat face turned inside out (#3017), or skin folded over itself. */
function treatmentFoldsBody(cad: OcctKernel, solid: ShapeHandle, edges: ShapeHandle[], component: ShapeHandle, request: EdgePreviewRequest) {
  const { kind, amount, endAmount, chamferAngle } = request;
  if (cadTreatmentInvertsFace(cad, solid, edges, component, { kind, amount, endAmount, chamferAngle }, isFatalKernelFault)) return true;
  // One coarse mesh for both, on a copy: the body keeps the triangulation it carries.
  const copy = cad.copy(component);
  try {
    return cadTreatmentCrossesFaces(cad, solid, component, isFatalKernelFault, copy)
      || cadTreatmentFoldsSkin(cad, solid, component, isFatalKernelFault, copy);
  } finally {
    releaseHandles(cad, [copy]);
  }
}

/*
 * Whether the picked edges take the chamfer or fillet at this size, by the same checks a preview makes, without its
 * second tries (corner edges, inner corners) and without meshing: those cost seconds on a refused size, and the search
 * below makes a dozen of these. A size that passes here passes the preview as well.
 */
function treatmentHolds(cad: OcctKernel, request: EdgePreviewRequest, nearLimit = false) {
  const components: ShapeHandle[] = [];
  let result: ShapeHandle | null = null;
  // Nothing made here outlives the answer.
  const mark = cad.checkpoint();
  try {
    for (let owner = 0; owner < baseSolids.length; owner += 1) {
      const solid = baseSolids[owner];
      const entries = request.edgeIds
        .filter((id) => edgeOwners[id] === owner && edgeHandles[id] !== undefined)
        .map((id) => ({ id, edge: edgeHandles[id] }));
      let edges = entries.map((entry) => entry.edge);
      if (edges.length === 0) {
        components.push(cad.copy(solid));
        continue;
      }
      let component: ShapeHandle | null;
      try {
        component = nearLimit ? treatEdgesNearLimit(cad, solid, edges, request) : treatEdges(cad, solid, edges, request);
      } catch (error) {
        if (isFatalKernelFault(error)) throw error;
        const otherStart = treatFromOtherStart(cad, solid, entries, request);
        component = otherStart?.component ?? null;
        edges = otherStart?.edges ?? edges;
      }
      if (!component) return false;
      components.push(component);
      if (!cadHasSolidBody(cad, component)) return false;
      const plainTreatment = isPlainTreatment(request);
      if (plainTreatment && treatmentFoldsBody(cad, solid, edges, component, request)) return false;
      if (plainTreatment && cadTreatmentLostFaces(cad, solid, edges, component, cadTreatmentReach(request.amount, request.endAmount, request.kind === "chamfer" ? request.chamferAngle : undefined)) > 0) return false;
    }
    result = components.length === 1 ? components[0] : cad.makeCompound(components);
    if (!cadShapeIsValid(cad, result)) return false;
    if ((request.kind === "fillet" || request.kind === "chamfer") && cadFlatFaceMeshStraysFromOutline(cad, result)) return false;
    return true;
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return false;
  } finally {
    releaseHandles(cad, components);
    if (result !== null && components.length > 1) cad.release(result);
    releaseSince(cad, mark);
  }
}

// The search stops here and gives the largest size found so far; the page waits well beyond it.
const LARGEST_SEARCH_BUDGET_MS = 15_000;

/*
 * The largest size up to the refused one that the picked edges still take (Discussion #1635), in hundredths of a
 * millimetre (thousandths below 0.2 mm). First halved down until a size goes through, then halved between that and the
 * one that failed. Only a size that went through is ever given back: a larger one does not always fail where a smaller
 * did, so the search finds a size that fits, the largest as far as halving can tell. Null when not even a sliver goes
 * through: then the size is not what stands in the way. With `upTo` the search goes upwards from a size that fits.
 */
async function largestWorkingAmount(
  request: Extract<CadModifierWorkerRequest, { type: "largest" }>,
  halter: { cad: OcctKernel | null },
  /** Puts the body asked about in the place of the one just prepared again on a fresh kernel, where it is another one (withExactEdgeSession). */
  putBack?: (fresh: OcctKernel) => void,
) {
  const unit = request.amount >= 0.2 ? 0.01 : 0.001;
  const ratio = request.kind === "fillet" && request.endAmount !== undefined && request.amount > 0 ? request.endAmount / request.amount : null;
  const sideRatio = request.kind === "fillet" && request.sideAmount !== undefined && request.amount > 0 ? request.sideAmount / request.amount : null;
  const top = Math.max(1, Math.floor(request.amount / unit + 1e-9));
  const sized = (steps: number): EdgePreviewRequest => {
    // Upwards it starts from the very size asked about, which need not be a whole number of steps (1/64 inch).
    const amount = request.upTo !== undefined && steps === top ? request.amount : Math.round(steps * unit * 1000) / 1000;
    return {
      type: "preview",
      requestId: request.requestId,
      kind: request.kind,
      edgeIds: request.edgeIds,
      amount,
      quality: "draft",
      chamferAngle: request.chamferAngle,
      ...(ratio !== null ? { endAmount: amount * ratio } : {}),
      ...(sideRatio !== null ? { sideAmount: amount * sideRatio } : {}),
      ...(request.concave ? { concave: true } : {}),
      ...(request.outward ? { outward: true } : {}),
    };
  };
  const deadline = performance.now() + LARGEST_SEARCH_BUDGET_MS;
  // On some bodies one size crashes the kernel and the next is refused cleanly (#1970): a crash counts as refused,
  // with a fresh kernel and the same body prepared again, so the search goes on instead of leaving the tool dead.
  const prepared = lastPrepare;
  const edgeCount = edgeHandles.length;
  const surviving = probeSurvivingKernelFaults(
    (steps: number, nearLimit: boolean) => treatmentHolds(halter.cad!, sized(steps), nearLimit),
    isFatalKernelFault,
    async () => {
      verwirfKernel(halter.cad);
      halter.cad = null;
      if (!prepared) throw new Error("Nothing to prepare again");
      const fresh = await kernel();
      halter.cad = fresh;
      try {
        prepareSession(fresh, prepared);
        putBack?.(fresh);
        if (edgeHandles.length !== edgeCount) throw new Error("The body came back with other edges");
        lastPrepare = prepared;
      } catch (error) {
        releaseSession(fresh);
        throw error;
      }
    },
  );
  const inTime = () => !surviving.gaveUp && performance.now() < deadline;
  const low = request.upTo === undefined
    ? await largestHoldingSteps(top, surviving.probe, inTime)
    : await largestHoldingStepsUpwards(top, Math.floor(request.upTo / unit + 1e-9), surviving.probe, inTime);
  if (low === null) return null;
  const found = sized(low);
  return { amount: found.amount, ...(found.endAmount !== undefined ? { endAmount: found.endAmount } : {}), ...(found.sideAmount !== undefined ? { sideAmount: found.sideAmount } : {}) };
}

// Which solid of the body each edge or face belongs to: the kernel names the solids round each one by their place
// in the body (occt-wasm 5.20), the order `baseSolids` is in.
function componentOwners(cad: OcctKernel, shape: ShapeHandle, handles: ShapeHandle[], type: "edge" | "face", unmappedMessage: string) {
  // One solid owns everything there is.
  if (baseSolids.length === 1) return new Array<number>(handles.length).fill(0);
  const solids = cad.ancestorsIndexed(shape, type, "solid");
  return handles.map((_, id) => {
    // Something two solids share goes to the first of them, as it always has.
    if (id + 1 >= solids.offsets.length || solids.offsets[id + 1] <= solids.offsets[id]) throw new Error(unmappedMessage);
    return solids.values[solids.offsets[id]];
  });
}

/** How long the held body took to build, in ms (passBuildMs): with exact edges a kept mesh solid is built anew. */
let prepareBuildMs = 0;
/** A body that took longer than this is not built a second time for a refused treatment: the page waits 30 s for the answer. */
const EXACT_EDGES_MAX_BUILD_MS = 5_000;
/** The refusal, the second build and a second try as long as the first are to stay below this, well within the page's 30 s (90 s for the largest size). */
const SECOND_TRY_MAX_ANSWER_MS = { preview: 20_000, largest: 60_000 };
/** The same where the second try is one treatment and none of the other ways round a refusal: a guess of one call, not of a dozen. */
const PLAIN_TRY_MAX_ANSWER_MS = 25_000;

/**
 * What there is time for on the body with exact edges: "all" the ways the held body was tried in, should they take as long
 * again, the "plain" treatment, or nothing. Half the rim of an imported boss of 16 sides takes the kernel four times a
 * second to refuse on the listed edges, and 30 ms to chamfer on the exact ones: on a busy computer there was no time for
 * all of it again, and the chamfer was refused.
 */
function secondTryWays(type: "preview" | "largest", refusalMs: number, buildMs: number): "all" | "plain" | null {
  if (2 * refusalMs + buildMs <= SECOND_TRY_MAX_ANSWER_MS[type]) return "all";
  return type === "preview" && refusalMs + buildMs + longestTreatMs <= PLAIN_TRY_MAX_ANSWER_MS ? "plain" : null;
}
/** How far the volume of the body with exact edges may be from the held one's: on 16 sides its rims cut 2.2 % off the round end faces. */
const EXACT_EDGES_VOLUME_SHARE = 0.03;

type SessionEdges = { handles: ShapeHandle[]; infos: CadModifierEdge[] };

/**
 * Finds the edges of `to` that edges of `from` lie on, two bodies built from the same mesh; null when one lies on none, or
 * on one of another solid. Told by the ends, which lie on the mesh's corners in both, and by points between them, where
 * the rim of a coarse mesh may be a wave a little off the circle.
 */
function edgesInTheSamePlace(cad: OcctKernel, from: SessionEdges, to: SessionEdges): (ids: readonly number[]) => number[] | null {
  const boxes = to.infos.map((info) => {
    const box = { info, low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] };
    info.points.forEach((value, index) => {
      box.low[index % 3] = Math.min(box.low[index % 3], value);
      box.high[index % 3] = Math.max(box.high[index % 3], value);
    });
    return box;
  });
  const infoById = new Map(from.infos.map((info) => [info.id, info]));
  const edgeUnder = (info: CadModifierEdge): CadModifierEdge | null => {
    const { first, last } = cad.curveParameters(from.handles[info.id]);
    const points = [0, 0.23, 0.5, 0.77, 1].map((share) => cad.curvePointAtParam(from.handles[info.id], first + (last - first) * share));
    const reach = Math.max(1e-3, polylineLength(info.points) * 0.01);
    const near = boxes.filter(({ low, high }) => !points.some((point) => [point.x, point.y, point.z].some((value, axis) => value < low[axis] - reach - 0.1 || value > high[axis] + reach + 0.1)));
    if (!near.length) return null;
    const vertices: ShapeHandle[] = [];
    try {
      for (const point of points) vertices.push(cad.makeVertex(point.x, point.y, point.z));
      let best: { info: CadModifierEdge; off: number } | null = null;
      for (const { info: candidate } of near) {
        const off = vertices.map((vertex) => cad.distanceBetween(vertex, to.handles[candidate.id]));
        if (Math.max(off[0], off[4]) > 1e-3 || Math.max(...off) > reach) continue;
        const total = off.reduce((sum, value) => sum + value, 0);
        if (!best || total < best.off) best = { info: candidate, off: total };
      }
      return best && best.info;
    } finally {
      releaseHandles(cad, vertices);
    }
  };
  return (ids) => {
    const found = new Set<number>();
    for (const id of ids) {
      const info = infoById.get(id);
      if (!info || from.handles[id] === undefined) return null;
      const under = edgeUnder(info);
      if (!under || (under.owner ?? 0) !== (info.owner ?? 0)) return null;
      found.add(under.id);
    }
    return [...found];
  };
}

/**
 * What the held body refuses, asked of the same body built with its edges exactly on their surfaces (ExactMeshOptions.
 * exactEdges): the rim of an imported cylinder, two arcs a hair off their side, that the kernel's fillet does not get round.
 * Only then, and never listed: that body has other edge numbers, and those of saved fillets and chamfers count the edges of
 * the one built as always. `use` is given the request with the numbers of the picked edges there, while that body is the
 * held one, and says null for nothing. Null as well where there is no such body: no mesh with round faces in it, too long
 * to build, or not the same solids.
 */
async function withExactEdgeSession<R extends Extract<CadModifierWorkerRequest, { type: "preview" | "largest" }>, T>(
  halter: { cad: OcctKernel | null },
  request: R,
  /** How long the held body took to refuse. */
  refusalMs: number,
  use: (request: R, listed: (ids: number[]) => number[], putBack: (fresh: OcctKernel) => void, plainOnly: boolean) => Promise<T | null> | T | null,
): Promise<T | null> {
  const { kind } = request;
  if (kind !== "fillet" && kind !== "chamfer" && kind !== "chamfillet") return null;
  // A radius that runs from one end of an edge to the other has another edge to run along there.
  if (request.endAmount !== undefined) return null;
  const prepared = lastPrepare;
  if (!halter.cad || !prepared || prepared.exact || baseShape === null || exactReports.length === 0 || prepareBuildMs > EXACT_EDGES_MAX_BUILD_MS) return null;
  const ways = secondTryWays(request.type, refusalMs, prepareBuildMs);
  if (ways === null) return null;
  return withListedBodyAfter(halter, prepared, async () => {
    let there: ExactEdgesBody | null = null;
    try {
      there = enterExactEdges(halter.cad!, prepared.parts, request.edgeIds);
      if (!there) return null;
      const { edgeIds, listed } = there;
      return await use({ ...request, edgeIds }, listed, (fresh) => {
        // The kernel crashed over a size and the listed body stands on a fresh one: the exact edges go on there.
        there = enterExactEdges(fresh, prepared.parts, request.edgeIds);
        if (there?.edgeIds.join() !== edgeIds.join()) throw new Error("The body came back with other edges");
      }, ways === "plain");
    } finally {
      if (there && halter.cad === there.cad) there.leave();
    }
  });
}

/** A second try at a refused treatment on another body. Should the kernel crash over it, the listed body is prepared again on a fresh one, and its refusal stands: null. */
async function withListedBodyAfter<T>(halter: { cad: OcctKernel | null }, prepared: Extract<CadModifierWorkerRequest, { type: "prepare" }>, attempt: () => Promise<T | null>): Promise<T | null> {
  try {
    return await attempt();
  } catch (error) {
    if (!isFatalKernelFault(error)) throw error;
    verwirfKernel(halter.cad);
    halter.cad = null;
    try {
      const fresh = await kernel();
      halter.cad = fresh;
      prepareSession(fresh, prepared);
      lastPrepare = prepared;
      return null;
    } catch {
      throw error;
    }
  }
}

/** The held body with its rims turned to run round their cones' way (lib/cadConeRims.ts), kept with it once it was asked for; null where there is none. */
let turnedRims: { baseShape: ShapeHandle; baseSolids: ShapeHandle[]; edgeHandles: ShapeHandle[] } | null | undefined;

/** Holds that body in the place of the listed one, if one of the picked edges is such a rim. Its edges have the same numbers. */
function enterTurnedRims(cad: OcctKernel, picked: readonly number[]): { cad: OcctKernel; leave: () => void } | null {
  if (baseShape === null || turnedRims === null) return null;
  try {
    if (!hasRimAgainstCone(cad, baseShape, edgeHandles, picked)) return null;
    if (turnedRims === undefined) {
      const turned = withConeRimsTurned(cad, baseShape);
      turnedRims = turned === null ? null : { baseShape: turned, baseSolids: cad.isSolid(turned) ? [turned] : cad.getSubShapes(turned, "solid"), edgeHandles: cad.getSubShapes(turned, "edge") };
    }
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    turnedRims = null;
  }
  if (turnedRims === null) return null;
  const listed = { baseShape, baseSolids, edgeHandles };
  ({ baseShape, baseSolids, edgeHandles } = turnedRims);
  return { cad, leave: () => { ({ baseShape, baseSolids, edgeHandles } = listed); } };
}

/** What the held body refuses, asked of the same body with its rims turned: the kernel chamfers no round rim that runs against its cone. */
async function withTurnedRimsSession<T>(
  halter: { cad: OcctKernel | null },
  request: Extract<CadModifierWorkerRequest, { type: "preview" | "largest" }>,
  /** How long the held body took to refuse. */
  refusalMs: number,
  use: (putBack: (fresh: OcctKernel) => void) => Promise<T | null> | T | null,
): Promise<T | null> {
  const prepared = lastPrepare;
  if ((request.kind !== "chamfer" && request.kind !== "chamfillet") || !halter.cad || !prepared || 2 * refusalMs > SECOND_TRY_MAX_ANSWER_MS[request.type]) return null;
  return withListedBodyAfter(halter, prepared, async () => {
    let there = enterTurnedRims(halter.cad!, request.edgeIds);
    if (!there) return null;
    try {
      return await use((fresh) => {
        there = enterTurnedRims(fresh, request.edgeIds);
        if (!there) throw new Error("The body came back with other edges");
      });
    } finally {
      if (there && halter.cad === there.cad) there.leave();
    }
  });
}

type ExactEdgesBody = {
  cad: OcctKernel;
  /** The picked edges of the listed body, by their numbers here. */
  edgeIds: number[];
  /** Edges from here by their numbers on the listed body, a circle as all the arcs it is there. */
  listed: (ids: number[]) => number[];
  /** Makes the listed body the held one again. */
  leave: () => void;
};

/** Holds the body of `parts` built with exact edges in the place of the listed one; null, and the listed one stays, where it is no such body. */
function enterExactEdges(cad: OcctKernel, parts: CadModifierMeshPart[], picked: readonly number[]): ExactEdgesBody | null {
  const held = { baseShape, baseSolids, edgeHandles, edgeOwners, edgeInfos };
  const counts = { exactReports, facetedMeshSolids, meshRebuiltSolids, exactHoleMeshBuilt, exactMeshTimeUp, mendedJoins };
  const timeUp = timeUpMeshSolids.slice();
  const mark = cad.checkpoint();
  const leave = () => {
    ({ baseShape, baseSolids, edgeHandles, edgeOwners, edgeInfos } = held);
    ({ exactReports, facetedMeshSolids, meshRebuiltSolids, exactHoleMeshBuilt, exactMeshTimeUp, mendedJoins } = counts);
    timeUpMeshSolids = timeUp;
    releaseSince(cad, mark);
  };
  let entered = false;
  exactEdgesTry = true;
  try {
    const shape = reconstructParts(cad, parts);
    const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid");
    const same = solids.length === held.baseSolids.length && solids.every((solid, index) => {
      const volume = cad.getVolume(held.baseSolids[index]);
      return Math.abs(cad.getVolume(solid) - volume) <= Math.abs(volume) * EXACT_EDGES_VOLUME_SHARE;
    });
    if (!same) return null;
    const collected = collectEdges(cad, shape, 0, false, true);
    baseSolids = solids;
    const owners = componentOwners(cad, shape, collected.handles, "edge", "A CAD edge could not be mapped to its solid component; restart the edge tool");
    baseShape = shape;
    edgeHandles = collected.handles;
    edgeOwners = owners;
    edgeInfos = collected.edges.map((edge) => ({ ...edge, owner: owners[edge.id] ?? 0 }));
    const listed: SessionEdges = { handles: held.edgeHandles, infos: held.edgeInfos };
    const here: SessionEdges = { handles: edgeHandles, infos: edgeInfos };
    const under = edgesInTheSamePlace(cad, listed, here);
    const edgeIds = under(picked);
    if (!edgeIds?.length) return null;
    entered = true;
    return {
      cad,
      edgeIds,
      listed: (ids) => listed.infos.filter(({ id }) => under([id])?.some((found) => ids.includes(found))).map(({ id }) => id),
      leave,
    };
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    return null;
  } finally {
    exactEdgesTry = false;
    if (!entered) leave();
  }
}

function prepareSession(activeCad: OcctKernel, request: Extract<CadModifierWorkerRequest, { type: "prepare" }>) {
  releaseSession(activeCad);
  exactRequested = request.exact === true;
  looseParts = request.looseParts === true;
  flushedParts = false;
  exactReports = [];
  timeUpMeshSolids = [];
  facetedMeshSolids = 0;
  meshRebuiltSolids = 0;
  try {
    baseShape = reconstructPartsWithFallback(activeCad, request.parts);
  } finally {
    exactRequested = false;
  }
  prepareBuildMs = passBuildMs;
  const exactReport = sumExactReports(exactReports);
  threadShellCore = threadShellCoreOf(request.parts);
  pulleyShellPlan = pulleyShellPlanOf(request.parts);
  offsetTorus = plainTorusOf(request.parts);
  shapedPart = loneShapedCylinderOf(request.parts);
  const collected = collectEdges(activeCad, baseShape, request.sharpAngle, Boolean(request.suppressTreatmentDetailEdges), true);
  edgeHandles = collected.handles;
  baseSolids = activeCad.isSolid(baseShape) ? [baseShape] : activeCad.getSubShapes(baseShape, "solid");
  if (baseSolids.length === 0) throw new Error("The selected group contains no closed solid components");
  edgeOwners = componentOwners(activeCad, baseShape, edgeHandles, "edge", "A CAD edge could not be mapped to its solid component; restart the edge tool");
  edgeInfos = collected.edges.map((edge) => ({ ...edge, owner: edgeOwners[edge.id] ?? 0 }));
  let faces: CadModifierFaces | undefined;
  if (request.faces || request.faceMesh) {
    if (request.faces) {
      faceHandles = activeCad.getSubShapes(baseShape, "face");
      faceOwners = componentOwners(activeCad, baseShape, faceHandles, "face", "A CAD face could not be mapped to its solid component; restart the tool");
    }
    // The edge tool's "pick a face" (no face list asked for) gets no picking mesh when the body is facets: a click
    // would take one triangle's edges. Delete face (which asks for the list) keeps its mesh as before.
    const facetsOnly = request.faceMesh && !request.faces && facetedMeshSolids > 0;
    faces = {
      list: request.faces ? cadFaceList(activeCad, baseShape).map((face) => ({ ...face, owner: faceOwners[face.id] ?? 0 })) : [],
      ...(facetsOnly ? { meshUnavailable: "faceted" as const } : request.faceMesh ? { mesh: cadFaceTessellation(activeCad, baseShape, tessellationOptions(cadModifierTessellationDeflection("standard", 1))) } : {}),
    };
  }
  return {
    message: {
      type: "ready",
      requestId: request.requestId,
      edges: edgeInfos,
      selectableEdgeIds: collected.selectableEdgeIds,
      sourceType: activeCad.getShapeType(baseShape),
      ...(faces ? { faces } : {}),
      ...(exactReport ? { exactReport } : {}),
      ...(flushedParts ? { flushParts: true as const } : {}),
      ...(request.eaves ? { eaveEdgeIds: eaveEdgeIds(activeCad, baseShape, edgeInfos) } : {}),
    } satisfies CadModifierWorkerResponse,
    transfer: faces?.mesh ? [faces.mesh.positions.buffer, faces.mesh.indices.buffer, faces.mesh.triangleFaces.buffer] : [],
  };
}

async function bearbeiteAnfrage(request: CadModifierWorkerRequest, halter: { cad: OcctKernel | null }) {
  // Closing a tool before the kernel loaded (or after a reset) must not trigger a 22 MB WASM load just to clear nothing.
  if (request.type === "dispose" && !kernelPromise) {
    lastPrepare = null;
    threadShellCore = null;
    offsetTorus = null;
    shapedPart = null;
    turnedRims = undefined;
    clearMouldingRunCache();
    baseShape = null;
    baseSolids = [];
    edgeHandles = [];
    edgeOwners = [];
    edgeInfos = [];
    faceHandles = [];
    faceOwners = [];
    post({ type: "disposed", requestId: request.requestId });
    return;
  }
  const cad = await kernel();
  halter.cad = cad;
  const activeCad = cad;
  if (request.type === "dispose") {
    lastPrepare = null;
    releaseSession(activeCad);
    post({ type: "disposed", requestId: request.requestId });
    return;
  }
  if (request.type === "prepare") {
    lastPrepare = null;
    const { message, transfer } = prepareSession(activeCad, request);
    lastPrepare = request;
    post(message, transfer);
    return;
  }
  // Another prepare came in between this request's own and it (two tools at once): the body held now is not its body.
  if (isStaleCadModifierSession(request.sessionId, lastPrepare?.requestId)) {
    post({ type: "error", requestId: request.requestId, message: CAD_MODIFIER_STALE_SESSION_MESSAGE, staleSession: true });
    return;
  }
  if (baseShape === null) throw new Error("Prepare an object before previewing the modifier");
  const asked = performance.now();
  longestTreatMs = 0;
  if (request.type === "largest") {
    if (request.edgeIds.every((id) => edgeHandles[id] === undefined)) throw new Error("Select at least one highlighted edge");
    const found = await largestWorkingAmount(request, halter)
      ?? await withTurnedRimsSession(halter, request, performance.now() - asked, (putBack) => largestWorkingAmount(request, halter, putBack))
      ?? await withExactEdgeSession(halter, request, performance.now() - asked, (exact, _listed, putBack) => largestWorkingAmount(exact, halter, putBack));
    post({ type: "largest", requestId: request.requestId, amount: found?.amount ?? null, ...(found?.endAmount !== undefined ? { endAmount: found.endAmount } : {}), ...(found?.sideAmount !== undefined ? { sideAmount: found.sideAmount } : {}) });
    return;
  }
  try {
    answerPreview(activeCad, request);
  } catch (error) {
    if (isFatalKernelFault(error)) throw error;
    const tried = (exact: EdgePreviewRequest, listed?: (ids: number[]) => number[], plainOnly = false) => {
      try {
        answerPreview(halter.cad!, exact, listed, plainOnly);
        return true;
      } catch (again) {
        if (isFatalKernelFault(again)) throw again;
        return null;
      }
    };
    const answered = await withTurnedRimsSession(halter, request, performance.now() - asked, () => tried(request))
      ?? await withExactEdgeSession(halter, request, performance.now() - asked, (exact, listed, _putBack, plainOnly) => tried(exact, listed, plainOnly));
    if (!answered) throw error;
  }
}

/** A preview is worked out and posted, or refused by an error. `listed`: the numbers the page knows the held body's edges by, where they are others. `plainOnly`: no other way round a refused treatment is tried. */
function answerPreview(activeCad: OcctKernel, request: EdgePreviewRequest, listed: (ids: number[]) => number[] = (ids) => ids, plainOnly = false) {
  if (baseShape === null) throw new Error("Prepare an object before previewing the modifier");
  const selected = request.edgeIds.map((id) => ({ id, edge: edgeHandles[id], owner: edgeOwners[id] })).filter((entry): entry is { id: number; edge: ShapeHandle; owner: number } => entry.edge !== undefined);
  const selectedFaces = request.kind === "deleteFace"
    ? (request.faceIds ?? []).map((id) => ({ id, face: faceHandles[id], owner: faceOwners[id] })).filter((entry): entry is { id: number; face: ShapeHandle; owner: number } => entry.face !== undefined)
    : [];
  if (request.kind === "deleteFace" && selectedFaces.length === 0) throw new Error("Select at least one face");
  if (selected.length === 0 && request.kind !== "shell" && request.kind !== "deleteFace" && request.kind !== "offset" && request.kind !== "lid" && request.kind !== "exact") throw new Error("Select at least one highlighted edge");
  if (request.kind === "fillet" && request.endAmount !== undefined && selected.length !== 1) throw new Error(VARIABLE_FILLET_ONE_EDGE_MESSAGE);
  const componentResults: ShapeHandle[] = [];
  // Short corner edges a second try took along so the chamfer or fillet went through (#1178).
  const cornerEdgeIds: number[] = [];
  // Sharp inner corners rounded or chamfered first so the picked edges went through, and the size they got.
  const innerCorners = { count: 0, amount: Infinity };
  let result: ShapeHandle | null = null;
  // The preview leaves the kernel as a mesh, BREP text and edge points: no handle made from here on is kept.
  const mark = activeCad.checkpoint();
  try {
    // The lid (#1154) is a new body made from the whole one, not a change to each of its solids.
    if (request.kind === "lid") {
      const lid = request.lid ? cadLidSolid(activeCad, baseShape, request.lid) : null;
      if (!lid) throw new Error("The lid cannot be built as an exact body");
      componentResults.push(lid);
    }
    // A moulding (Discussion #3106) is one too, along edges of the whole one.
    let openCorners = 0, missingPipes = 0;
    if (request.kind === "moulding") {
      if (!request.mouldingProfile) throw new Error(MOULDING_FAILED_MESSAGE);
      const faces = activeCad.getSubShapes(baseShape, "face");
      const edges = selected.map(({ id, edge }) => ({ edge, faces: (edgeInfos.find((info) => info.id === id)?.faceIds ?? []).map((face) => faces[face]) }));
      const gutter = request.moulding?.profile === "gutter" ? request.moulding.gutter : undefined;
      if (gutter) {
        const laid = gutterSolids(activeCad, baseShape, edges, gutter);
        componentResults.push(laid.gutter, ...laid.pipes);
        ({ openCorners, missingPipes } = laid);
      } else {
        const made = mouldingSolid(activeCad, edges, { profile: request.mouldingProfile, otherFace: request.moulding?.otherFace === true });
        openCorners = made.openCorners;
        componentResults.push(made.solid);
      }
    }
    for (let owner = 0; request.kind !== "lid" && request.kind !== "moulding" && owner < baseSolids.length; owner += 1) {
      const solid = baseSolids[owner];
      const componentEntries = selected.filter((entry) => entry.owner === owner);
      const componentEdges = componentEntries.map((entry) => entry.edge);
      let component: ShapeHandle;
      // The edges a plain chamfer or fillet went over, for the check on faces it had no business with (#1503).
      let treatedEdges: ShapeHandle[] | null = null;
      let secondTry = false;
      if (request.kind === "shell" && request.shellOutward) {
        // The wall grown outward (Discussion #2753); a torus grows by its tube (#2187), a shaped cylinder by its own offset surfaces.
        const torus = offsetTorus && baseSolids.length === 1 ? offsetTorus : null;
        const torusRadii = (distance: number) => (torus ? offsetTorusRadii(torus.primitive.majorRadius, torus.primitive.minorRadius, distance, false, torus.scale) : null);
        const shaped = shapedPart && baseSolids.length === 1 && request.shellEdges !== "sharp" ? shapedPart : null;
        // A name tag with a cable channel comes as its own exact body and that grown by the wall (cableTagWallParts).
        const cableTag = request.shellTag;
        const joined = cableTag && baseSolids.length === 1 ? combinedScope(activeCad, cableTag.tag, 0, true) : null;
        const tags = joined === null ? [] : activeCad.isSolid(joined) ? [joined] : activeCad.getSubShapes(joined, "solid");
        if (cableTag && tags.length !== 1) throw new Error(CANNOT_HOLLOW_OUTWARD_MESSAGE);
        const grownBy = torus && torusRadii(request.amount) ? (distance: number) => {
          const radii = torusRadii(distance);
          return radii && reconstructPrimitiveSolid(activeCad, { ...torus.primitive, ...radii });
        } : shaped ? (distance: number) => movedShapedCylinderPart(activeCad, shaped, distance) : undefined;
        // Room between the body and the wall (Discussion #3125); round a cable channel the editor asks for none.
        const clearance = normalizeShellClearance(request.shellClearance);
        const withClearance = () => {
          try {
            return shellSolidOutwardClear(activeCad, solid, request.amount, clearance, request.shellOpenings ?? "none", request.shellEdges, grownBy);
          } catch (error) {
            // Setting the clearance to 0 only helps where every other part of the body takes the wall without it.
            if (error instanceof Error && error.message === CANNOT_CLEARANCE_MESSAGE) {
              for (const part of baseSolids.slice(owner + 1)) activeCad.release(shellSolidOutward(activeCad, part, request.amount, request.shellOpenings ?? "none", request.shellEdges));
            }
            throw error;
          }
        };
        component = cableTag ? shellSolidOutward(activeCad, tags[0], request.amount, request.shellOpenings ?? "none", request.shellEdges,
          () => combinedScope(activeCad, cableTag.grown, 0, true), true)
          : clearance > 0 ? withClearance()
            : shellSolidOutward(activeCad, solid, request.amount, request.shellOpenings ?? "none", request.shellEdges, grownBy && (() => grownBy(request.amount)));
      } else if (request.kind === "shell") {
        // A threaded rod or screw is hollowed through its core, a loft through its own cavity; the floor of its own
        // hollows them the same way (Antigravity round 34: the plain shell over a thread ran past the time limit).
        const core = threadShellCore;
        const pulleyPlan = pulleyShellPlan;
        const loftCavity = request.shellLoftCavity;
        const openSides = shellOpenSides(request.shellOpenings);
        const shaped = shapedPart;
        if (pulleyPlan?.kind === "refuse") {
          throw new Error(CANNOT_HOLLOW_MESSAGE);
        }
        const ownHollow: ((thickness: number) => ShapeHandle | null) | undefined = baseSolids.length !== 1
          ? undefined
          : core
            ? (thickness) => shellThreadByCore(activeCad, solid, core, thickness, request.shellOpenings ?? "none", request.shellEdges)
            : pulleyPlan?.kind === "core"
              ? (thickness) => shellThreadByCore(activeCad, solid, pulleyPlan.core, thickness, request.shellOpenings ?? "none", request.shellEdges)
              : pulleyPlan?.kind === "frame"
                ? (thickness) => shellFrame(activeCad, solid, pulleyPlan.frame, thickness, request.shellOpenings ?? "none")
                : loftCavity ? (thickness) => shellLoftByCavity(activeCad, solid, loftCavity, thickness, request.shellOpenings ?? "none")
                  : shaped ? (thickness) => (openSides.length === 0
                    ? hollowShapedCylinderPart(activeCad, solid, shaped, thickness)
                    : shellSolidWithCavity(activeCad, solid, () => movedShapedCylinderPart(activeCad, shaped, -thickness), thickness, request.shellOpenings ?? "none")) : undefined;
        component = ownHollow?.(request.amount) ?? shellSolid(activeCad, solid, request.amount, request.shellOpenings ?? "none", request.shellEdges, meshRebuiltSolids > 0 ? { meshRebuilt: true } : undefined);
        // A floor of its own (#2466) goes in before everything that stands on the floor. A stacking foot or a Gridfinity
        // floor sets the floor itself.
        const floor = request.shellStack || normalizeShellGrid(request.shellGrid) ? null : normalizeShellFloor(request.shellFloor, request.amount, request.shellOpenings ?? "none");
        if (floor !== null) {
          const floored = shellFloorSolid(activeCad, solid, component, request.amount, floor, request.shellOpenings ?? "none", request.shellEdges, ownHollow);
          if (floored !== component) activeCad.release(component);
          component = floored;
        }
        const floorThickness = floor ?? request.amount;
        // The shelf ledge (#1663). Its top, so the dividers end level with it and a shelf plate lies on both. It goes in
        // after a stacking foot or a Gridfinity floor, measured from the floor they raise (Antigravity round 38): before
        // them it lay a wall above the bottom, inside the raised floor, and narrowed the cavity the foot is cut from.
        let shelfTop: number | null = null;
        // Stacking first (the foot and the floor raised over it), then a Gridfinity floor on that floor, then dividers: only
        // for a body hollowed with its top open.
        const stack = request.shellStack && request.shellStack > 0 ? request.shellStack : 0;
        const grid = normalizeShellGrid(request.shellGrid);
        const dividers = normalizeShellDividers(request.shellDividers);
        if (stack || grid || dividers) {
          const open = shellOpenSides(request.shellOpenings);
          if (open.length !== 1 || open[0] !== "top") throw new Error(grid ? GRID_NEEDS_TOP_MESSAGE : dividers ? DIVIDERS_NEEDS_TOP_MESSAGE : STACK_NEEDS_TOP_MESSAGE);
        }
        const bottom = activeCad.getBoundingBox(component).ymin;
        let floorTop: number | null = null;
        if (stack) {
          // A Gridfinity floor stands on a solid foot: hollow is left out with it.
          const foot = normalizeShellStackFoot(request.shellStackFoot);
          const footStyle = foot && grid ? { ...foot, hollow: false } : foot;
          const stacked = shellStackSolid(activeCad, component, stack, request.amount, solid, footStyle);
          if (stacked !== component) activeCad.release(component);
          component = stacked;
          // A hollow foot's floor lies on the plate, a wall thick.
          floorTop = footStyle?.hollow ? bottom + request.amount : bottom + shellStackFloor(stack, request.amount);
        }
        if (grid) {
          // On a stacking floor the sockets start where that floor ends.
          const lift = floorTop === null ? 0 : floorTop - bottom - GRIDFINITY_FLOOR;
          const floored = shellGridSolid(activeCad, solid, component, grid, lift);
          floorTop = bottom + lift + shellGridFloor(grid);
          if (floored !== component) activeCad.release(component);
          component = floored;
        }
        if (request.shellShelf && request.shellShelf > 0) {
          const raisedFloorTop = stack || grid ? floorTop : null;
          const shelfFloor = raisedFloorTop === null ? floorThickness : raisedFloorTop - activeCad.getBoundingBox(component).ymin;
          shelfTop = activeCad.getBoundingBox(component).ymin + shelfFloor + clampShellShelfHeight(request.shellShelfHeight ?? DEFAULT_SHELL_SHELF_HEIGHT);
          const open = shellOpenSides(request.shellOpenings);
          // Open at the top the plates come in from above; open at the front or a side instead they slide in level (#2188).
          const entry = shellShelfEntry(open);
          if (!entry) throw new Error(SHELF_NEEDS_TOP_MESSAGE);
          const levels = shellShelfLevels(request.shellShelf, request.shellShelfHeight ?? DEFAULT_SHELL_SHELF_HEIGHT, request.shellShelfCount, request.shellShelfSpacing, entry);
          const shelved = entry === "top"
            ? shellShelvesSolid(activeCad, component, levels, request.amount, request.shellShelfSlope === true, shelfFloor)
            : shellSideShelvesSolid(activeCad, component, levels, request.amount, request.shellShelfSlope === true, open, shelfFloor);
          if (shelved !== component) activeCad.release(component);
          component = shelved;
        }
        // The rails of a drawer (Discussion #2953), measured from the floor as it is by now.
        if (request.shellRails) {
          const railed = shellRailsSolid(activeCad, solid, component, request.shellRails, shellOpenSides(request.shellOpenings));
          activeCad.release(component);
          component = railed;
        }
        // With a Gridfinity floor no dividers (its bins fill the cells): a design saved with both keeps its floor.
        if (dividers && !grid) {
          // In a stackable box the dividers end under the foot of the box above.
          const divided = shellDividersSolid(activeCad, solid, component, dividers, floorTop, shelfTop, stack ? shellStackRoom(stack) : 0);
          // With nothing to build (walls by hand, all cleared) the body is handed back itself, not a new one, and
          // letting it go here took the result away (and let it go a second time at the end).
          if (divided !== component) activeCad.release(component);
          component = divided;
        }
      } else if (request.kind === "offset" && offsetTorus && baseSolids.length === 1 && !sidewaysAppliesTo(activeCad, solid, request)) {
        // The kernel's offset of a torus fails once the tube grows wider than the ring (#2187); the offset of a torus
        // is the torus with the tube grown by the distance, the same with round or sharp corners.
        const { primitive, scale } = offsetTorus;
        const radii = offsetTorusRadii(primitive.majorRadius, primitive.minorRadius, request.amount, request.offsetShrink === true, scale);
        if (!radii) throw new Error(CANNOT_OFFSET_MESSAGE);
        component = reconstructPrimitiveSolid(activeCad, { ...primitive, ...radii });
      } else if (request.kind === "offset") {
        try {
          // Grown with sharp edges a body without rims stays sharp: that is left to the kernel.
          const own = shapedPart && baseSolids.length === 1 && (request.offsetShrink || request.shellEdges !== "sharp") && !sidewaysAppliesTo(activeCad, solid, request) ? shapedPart : null;
          component = (own && movedShapedCylinderPart(activeCad, own, request.offsetShrink ? -request.amount : request.amount)) ?? (request.offsetSideways ? offsetSolidSideways : offsetSolid)(activeCad, solid, request.amount, request.offsetShrink === true, request.shellEdges);
        } catch (error) {
          if (isFatalKernelFault(error)) throw error;
          const joined = offsetGroupByParts(activeCad, request);
          if (joined === null) throw error;
          // The whole group at once, whatever solids of it were done before.
          releaseHandles(activeCad, componentResults.splice(0));
          componentResults.push(...(activeCad.isSolid(joined) ? [joined] : activeCad.getSubShapes(joined, "solid")));
          break;
        }
      } else if (request.kind === "deleteFace") {
        const componentFaces = selectedFaces.filter((entry) => entry.owner === owner).map((entry) => entry.face);
        component = componentFaces.length ? deleteFacesSolid(activeCad, solid, componentFaces) : activeCad.copy(solid);
      } else if (componentEdges.length === 0) {
        component = activeCad.copy(solid);
      } else {
        try {
          component = treatEdges(activeCad, solid, componentEdges, request);
          if (isPlainTreatment(request) && treatmentFoldsBody(activeCad, solid, componentEdges, component, request)) {
            // "Valid", but with faces running through each other or turned inside out: the other ways below are tried as for a refusal.
            releaseHandles(activeCad, [component]);
            throw new Error("The chosen size creates invalid or overlapping edge geometry");
          }
          treatedEdges = componentEdges;
        } catch (error) {
          if (isFatalKernelFault(error) || plainOnly) throw error;
          const otherStart = treatFromOtherStart(activeCad, solid, componentEntries, request);
          const nearLimit = otherStart ? null : treatEdgesNearLimit(activeCad, solid, componentEdges, request);
          const retried = otherStart || nearLimit ? null : treatWithCornerEdges(activeCad, solid, componentEntries, request);
          const pastCorners = otherStart || nearLimit || retried ? null : treatPastInnerCorners(activeCad, solid, componentEntries, request);
          secondTry = true;
          if (otherStart) {
            component = otherStart.component;
            treatedEdges = otherStart.edges;
          } else if (nearLimit) {
            component = nearLimit;
            treatedEdges = componentEdges;
          } else if (!retried && !pastCorners) {
            const rawMessage = error instanceof Error ? error.message : String(error ?? "");
            // A curve bending round the outside tighter than the radius is said with its number and marked (#1473).
            const bend = request.kind === "fillet" && !request.concave && !request.outward && request.sideAmount === undefined
              ? tightestOutsideBend(activeCad, solid, componentEntries, Math.min(request.amount, request.endAmount ?? request.amount), performance.now() + TIGHT_BEND_BUDGET_MS)
              : null;
            if (bend) throw new EdgeTreatmentError(tightBendMessage(bend.radius), bend.edgeIds, bend.radius);
            throw new EdgeTreatmentError(rawMessage, culpritEdgeIds(activeCad, solid, componentEntries, request, error));
          } else if (retried) {
            component = retried.component;
            cornerEdgeIds.push(...retried.edgeIds);
            treatedEdges = [...componentEdges, ...retried.edgeIds.map((id) => edgeHandles[id])];
          } else {
            component = pastCorners!.component;
            innerCorners.count += pastCorners!.count;
            innerCorners.amount = Math.min(innerCorners.amount, pastCorners!.cornerAmount);
          }
        }
      }
      if (request.kind !== "shell" && componentEdges.length > 0 && !cadHasSolidBody(activeCad, component)) {
        // Past a certain size the kernel returns a "valid" compound without any
        // solid in it (and a volume that grew): not a body to go on with. Since
        // occt-wasm 5.8.1 a plain fillet or chamfer throws there itself
        // (andymai/occt-wasm#420); this still guards the other treatments.
        releaseHandles(activeCad, [component]);
        throw new Error("The chosen size does not leave a closed solid");
      }
      // On faceted holes from a mesh boolean the kernel can hand back a "valid" solid with a whole hole filled in
      // (#1503): a face far from every treated edge is gone. Refused like any other size the kernel cannot do.
      const plainTreatment = isPlainTreatment(request);
      if (plainTreatment && treatedEdges && cadTreatmentLostFaces(activeCad, solid, treatedEdges, component, cadTreatmentReach(request.amount, request.endAmount, request.kind === "chamfer" ? request.chamferAngle : undefined)) > 0) {
        releaseHandles(activeCad, [component]);
        throw new Error(TREATMENT_LOST_FACES_MESSAGE);
      }
      // The other ways round a refusal can cross faces as well (the inner corners look for themselves).
      if (secondTry && plainTreatment && treatmentFoldsBody(activeCad, solid, treatedEdges ?? componentEdges, component, request)) {
        releaseHandles(activeCad, [component]);
        throw new Error("The chosen size creates invalid or overlapping edge geometry");
      }
      componentResults.push(component);
    }
    result = componentResults.length === 1 ? componentResults[0] : activeCad.makeCompound(componentResults);
    if (!cadShapeIsValid(activeCad, result)) throw new Error(request.kind === "deleteFace" ? DELETE_FACES_UNCHANGED_MESSAGE : "The chosen size creates invalid or overlapping edge geometry");
    // A fillet round a part of the outline thinner than the size can leave a "valid" body whose flat face is meshed over
    // a bay outside its outline, a strip nobody drew (#740): that size is refused like one that crosses adjacent faces.
    if ((request.kind === "fillet" || request.kind === "chamfer") && cadFlatFaceMeshStraysFromOutline(activeCad, result)) {
      throw new Error("The chosen size creates invalid or overlapping edge geometry");
    }
    // A Chamfillet is meshed as finely as the quality asks, like every other treatment: its own 0.0025 mm and 0.028 rad
    // gave a 31 mm star 195,263 triangles and a design of 50 such bodies minutes to open (Discussion #1042). Its blend
    // shades smooth from the kernel's normals; lib/cadMeshRelief.ts lightens the bodies it meshed before.
    const loose = cadModifierTessellationDeflection(request.quality, Math.min(request.moulding?.profile === "gutter" ? request.moulding.gutter?.wall ?? request.amount : request.amount, request.endAmount ?? request.amount, request.sideAmount ?? request.amount), request.minDeflection);
    const capped = cadModifierCappedDeflection(request.quality, loose);
    const meshed = meshTreatedBody(activeCad, [...componentResults], result, loose, capped);
    // The body may have been replaced by fresh copies, meshed with the old angle.
    componentResults.splice(0, componentResults.length, ...meshed.components);
    result = meshed.result;
    const deflection = meshed.deflection;
    const options = tessellationOptions(deflection);
    // The side of an extruded curve in straight strips (#1696); the kernel keeps the triangulation it just made.
    // A flat face the kernel left without triangles is capped from its rim (#1711).
    const mesh = copyCadMesh(tessellateCappingFlatGaps(activeCad, result, options));
    const displayEdges = collectEdges(activeCad, result, 0).displayEdges;
    const brep = storedBrep(activeCad, result);
    // One component is the body itself: its mesh, BREP and edges are the ones just made, named a second time
    // rather than worked out or copied again. The page gets the same three arrays under both names; it only reads them.
    const components: CadModifierComponentMesh[] = componentResults.length === 1 ? [{
      owner: 0,
      positions: mesh.positions,
      normals: mesh.normals,
      indices: mesh.indices,
      triangleCount: mesh.triangleCount,
      brep,
      displayEdges,
    }] : componentResults.map((component, owner) => {
      const componentMesh = copyCadMesh(tessellateCappingFlatGaps(activeCad, component, options));
      return {
        owner,
        positions: componentMesh.positions,
        normals: componentMesh.normals,
        indices: componentMesh.indices,
        triangleCount: componentMesh.triangleCount,
        brep: storedBrep(activeCad, component),
        displayEdges: collectEdges(activeCad, component, 0).displayEdges,
      };
    });
    post(
      { type: "preview", requestId: request.requestId, positions: mesh.positions, normals: mesh.normals, indices: mesh.indices, triangleCount: mesh.triangleCount, brep, displayEdges, components, deflection, ...(cornerEdgeIds.length ? { cornerEdgeIds: listed(cornerEdgeIds) } : {}), ...(innerCorners.count ? { innerCorners: { count: innerCorners.count, amount: innerCorners.amount } } : {}), ...(openCorners ? { openCorners } : {}), ...(missingPipes ? { missingPipes } : {}) },
      // Each buffer once: a buffer listed twice cannot be handed over.
      [...new Set([
        mesh.positions.buffer,
        mesh.normals.buffer,
        mesh.indices.buffer,
        ...components.flatMap((component) => [component.positions.buffer, component.normals.buffer, component.indices.buffer]),
      ])],
    );
  } finally {
    // One let go already (a mesh treatment frees its copies before it fails) must not hide the error, nor keep the rest.
    for (const component of componentResults) {
      try {
        activeCad.release(component);
      } catch (error) {
        if (isFatalKernelFault(error)) throw error;
      }
    }
    try {
      if (result !== null && componentResults.length > 1) activeCad.release(result);
    } catch (error) {
      if (isFatalKernelFault(error)) throw error;
    }
    releaseSince(activeCad, mark);
  }
}

// One request after the other: while one waits (for a fresh kernel after a crash in the size search) the next would
// prepare another body under it, and the waiting one would then put its old body back over that.
let requestChain: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<CadModifierWorkerRequest>) => {
  requestChain = requestChain.then(() => handleMessage(event)).catch(() => undefined);
  // Handed back, so a caller that awaits the message (the perf and e2e tests) waits for its answer.
  return requestChain;
};

async function handleMessage(event: MessageEvent<CadModifierWorkerRequest>) {
  // Loaded ahead, so the first tool does not wait for the 21 MB download (#1612).
  if (isWarmKernelMessage(event.data)) {
    try {
      await kernel();
    } catch {
      // Without WebAssembly SIMD kernel() throws before it starts loading; the page must still hear it.
      self.postMessage(kernelStatusMessage("failed"));
    }
    return;
  }
  const request = event.data;
  const halter: { cad: OcctKernel | null } = { cad: null };
  let error: unknown = null;
  try {
    await bearbeiteAnfrage(request, halter);
    return;
  } catch (ersterFehler) {
    error = ersterFehler;
  }

  if (request.type === "prepare" && isCadModifierKernelExhausted(
    error instanceof Error ? error.message : String(error ?? ""),
    error instanceof Error ? error.name : "",
  )) {
    // Ein neuer Kernel in derselben Aufgabe scheitert genauso - der alte haelt
    // seinen Speicher noch. Deshalb nur abbauen und melden: der naechste Anlauf
    // bekommt einen frischen und kommt durch.
    verwirfKernel(halter.cad);
    post({
      type: "error",
      requestId: request.requestId,
      message: CAD_MODIFIER_KERNEL_RESTART_MESSAGE,
      resetSession: true,
    });
    return;
  }

  const rawMessage = error instanceof Error ? error.message : String(error ?? "");
  const errorName = error instanceof Error ? error.name : "";
  if (isCadModifierWasmMemoryFault(rawMessage, errorName) || isImportStlWasmFault(rawMessage) || isMissingValidatorFault(rawMessage)) {
    // Taken down, not only let go: the old kernel holds its own WebAssembly memory until it is disposed of.
    if (halter.cad) releaseSession(halter.cad);
    verwirfKernel(halter.cad);
    const message = isImportStlWasmFault(rawMessage)
      ? "The selected mesh could not be converted into a closed CAD solid. The CAD kernel reset; try Separate Parts, ungrouping, or simplifying the object before adding edge features."
      : isMissingValidatorFault(rawMessage)
        ? "The CAD kernel exposed an incomplete validation function and reset. Start the edge tool again; no page refresh is needed."
      : "The CAD kernel hit a memory fault and reset. Start the edge tool again; no page refresh is needed.";
    post({
      type: "error",
      requestId: request.requestId,
      message,
      resetSession: true,
    });
    return;
  }
  const kernelRefused = request.type === "preview" && (rawMessage.includes("WebAssembly.Exception") || rawMessage.includes("fillet:") || rawMessage.includes("filletVariable:") || rawMessage.includes("chamfer:") || rawMessage.includes("chamferDistAngle:"));
  const refusal = kernelRefused
    ? request.kind === "deleteFace"
      ? DELETE_FACES_UNCHANGED_MESSAGE
      : request.kind === "offset"
        ? CANNOT_OFFSET_MESSAGE
      : request.kind === "shell"
        ? "The walls cannot be this thick for this body. Choose a thinner wall."
        : `The selected edges cannot be ${request.kind === "fillet" ? "filleted" : "chamfered"} together at this size. Reduce the size or select fewer connected edges.`
    : rawMessage || "The CAD kernel could not complete this edge treatment";
  // Refused on a mesh whose round faces the time did not suffice for: that is said as well, and the facets it left are
  // not kept, so the tool opened again looks for the round faces once more.
  const timeUp = request.type === "preview" && (request.kind === "fillet" || request.kind === "chamfer") && timeUpMeshSolids.length > 0 && cadModifierSizeRefusal(refusal);
  const message = timeUp ? `${refusal} ${MESH_FACES_TIME_UP_MESSAGE}` : refusal;
  if (timeUp) for (const key of timeUpMeshSolids) meshSolids.delete(key);
  if (request.type === "prepare" && halter.cad) releaseSession(halter.cad);
  if (request.type === "preview" && error instanceof EdgeTreatmentError && error.tightestBend !== undefined) {
    post({ type: "error", requestId: request.requestId, message: rawMessage, failedEdgeIds: error.failedEdgeIds, tightestBend: error.tightestBend });
    return;
  }
  // A scoop keeps the kernel's own words, which the panel translates, and marks the edges that refuse alone as well.
  const failedEdgeIds = (kernelRefused || rawMessage.includes("filletConcave:")) && error instanceof EdgeTreatmentError ? error.failedEdgeIds : undefined;
  post({ type: "error", requestId: request.requestId, message, ...(failedEdgeIds ? { failedEdgeIds } : {}) });
}

export {};
