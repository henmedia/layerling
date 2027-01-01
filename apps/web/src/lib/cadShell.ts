import { BooleanOp, JoinType, type BoundingBox, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { CANNOT_CLEARANCE_MESSAGE, CANNOT_HOLLOW_MESSAGE, CANNOT_HOLLOW_OUTWARD_MESSAGE, HOLLOW_TIME_UP_MESSAGE, SHELL_SIDES, TOO_THICK_MESSAGE, shellOpenSides } from "@/lib/shellLimits";
import type { ShellEdges, ShellOpenings, ShellSide } from "@/types/layerling";
import type { CadModifierMeshPart, CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { isPlanarFace } from "@/lib/cadOutwardEdge";
import { pictureFrameAcrossSamples, pictureFrameCrossSection } from "@/lib/pictureFrame/frameGeometry";
import { normalizePictureFrameSettings, pictureFrameDims } from "@/lib/pictureFrame/frameSettings";
import { pattiesCanHollow } from "@/lib/pattiesSolid";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { hasMovedFace, heldApart, heldByMesh, MESHES_CLEARLY_APART, meshesApart, volumeClearOf } from "@/lib/cadQuickVolume";
import { cadTreatmentCrossesFaces } from "@/lib/cadCrossedFaces";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import { cadTreatmentFoldsSkin } from "@/lib/cadFoldedSkin";
import { findTinyTangentEndFace, hasNormalReversal, offsetAroundTinyEndFace, offsetSurfaceFolded, tinyTangentEndFaceIndices } from "@/lib/cadOffsetFold";
import { findVanishingOutsideBevels, shellWithoutVanishingBevels } from "@/lib/cadShellBevel";
import { cleanSection, mirroredSection, roundBody, sectionEdges } from "@/lib/cadRoundProfile";

// Hollowing ("shell") for the CAD modifier worker. It lives outside the worker
// so the end-to-end tests can run it against the real OCCT kernel.

export function orientedFaceNormal(cad: OcctKernel, face: ShapeHandle, point: { x: number; y: number; z: number }) {
  const uv = cad.uvFromPoint(face, point);
  // surfaceNormal already honours the face orientation (see shellOpeningFacesBySide);
  // flipping a reversed face again turned its normal inward.
  const normal = cad.surfaceNormal(face, uv.u, uv.v);
  const length = Math.hypot(normal.x, normal.y, normal.z) || 1;
  return { x: normal.x / length, y: normal.y / length, z: normal.z / length };
}

function shapeIsValid(cad: OcctKernel, shape: ShapeHandle) {
  try {
    return Boolean(cad.isValid(shape));
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return false;
  }
}

/**
 * Whether a failure is more than a verdict on the distance: a missing kernel function, or a WebAssembly fault after which
 * the kernel must be started again. Those go up to the worker instead of being read as "too thick" or "too far".
 */
function mustSurface(error: unknown) {
  // A fault thrown as a bare string ("Aborted(...)") counts too, as everywhere else (Antigravity round 38).
  if (isKernelMemoryFault(error)) return true;
  return error instanceof Error && /is not a function/.test(error.message);
}

/** What `find` finds, or null where the kernel gives up on it: the way goes on without. */
function orNull<T>(find: () => T | null): T | null {
  try {
    return find();
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  }
}

function releaseAll(cad: OcctKernel, handles: ShapeHandle[]) {
  handles.forEach((handle) => {
    try {
      cad.release(handle);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  });
}

export const SIDE_AXES: Record<ShellSide, { axis: "x" | "y" | "z"; sign: 1 | -1 }> = {
  top: { axis: "y", sign: 1 },
  bottom: { axis: "y", sign: -1 },
  front: { axis: "z", sign: 1 },
  back: { axis: "z", sign: -1 },
  right: { axis: "x", sign: 1 },
  left: { axis: "x", sign: -1 },
};

/**
 * The planar faces a hollowed body leaves open, grouped by side: on each side
 * the ones that face straight out along that axis and sit at the very edge of
 * the solid - the lid of a box, the end of a cylinder, the front of a drawer
 * slot.
 */
export function shellOpeningFacesBySide(cad: OcctKernel, solid: ShapeHandle, faces: ShapeHandle[], openings: ShellOpenings) {
  const sides = shellOpenSides(openings);
  const found = new Map<ShellSide, ShapeHandle[]>(sides.map((side) => [side, []]));
  if (sides.length === 0) return found;
  const bounds = cad.getBoundingBox(solid, false);
  const extent = { x: [bounds.xmin, bounds.xmax], y: [bounds.ymin, bounds.ymax], z: [bounds.zmin, bounds.zmax] } as const;
  faces.forEach((face) => {
    if (!isPlanarFace(cad, face)) return;
    const center = cad.getSurfaceCenterOfMass(face);
    // surfaceNormal already honours the face orientation here, so it points
    // out of the solid as it is (checked against a box in cadShell.e2e.ts).
    const uv = cad.uvFromPoint(face, center);
    const raw = cad.surfaceNormal(face, uv.u, uv.v);
    const length = Math.hypot(raw.x, raw.y, raw.z) || 1;
    sides.forEach((side) => {
      const { axis, sign } = SIDE_AXES[side];
      const [min, max] = extent[axis];
      const tolerance = Math.max(1e-4, (max - min) * 1e-4);
      const facesOut = (raw[axis] / length) * sign > 0.999;
      const atEdge = Math.abs(center[axis] - (sign > 0 ? max : min)) <= tolerance;
      if (facesOut && atEdge) found.get(side)?.push(face);
    });
  });
  // No flat face square to a side, as on a box whose top was cut off at an angle (Discussion #1544): the flat face
  // that leans that way most and reaches furthest out on it is that side's opening - the sloping top.
  sides.forEach((side) => {
    if ((found.get(side)?.length ?? 0) > 0) return;
    const { axis, sign } = SIDE_AXES[side];
    const [min, max] = extent[axis];
    const tolerance = Math.max(1e-4, (max - min) * 1e-4);
    const candidates = faces.flatMap((face) => {
      if (!isPlanarFace(cad, face)) return [];
      const normal = orientedFaceNormal(cad, face, cad.getSurfaceCenterOfMass(face));
      if (normal[axis] * sign < SLANTED_OPENING_MIN_COSINE) return [];
      const box = cad.getBoundingBox(face, false);
      const reach = sign > 0 ? box[`${axis}max`] : -box[`${axis}min`];
      return [{ face, reach, area: cad.getSurfaceArea(face) }];
    });
    if (candidates.length === 0) return;
    const furthest = Math.max(...candidates.map((candidate) => candidate.reach));
    const reaching = candidates.filter((candidate) => candidate.reach >= furthest - tolerance);
    // Faces the slope was cut into (a groove across it) all lie in one plane; the largest one stands for it.
    const largest = reaching.reduce((best, candidate) => (candidate.area > best.area ? candidate : best));
    found.get(side)?.push(largest.face);
  });
  return found;
}

/** A sloping face counts as a side's opening while it leans no more than 60 degrees away from facing that side. */
const SLANTED_OPENING_MIN_COSINE = 0.5;

/**
 * An inward offset of a body with an inner corner comes back as a closed shell
 * rather than a solid, and a boolean cut with a bare shell fails. Close it.
 */
function cavityFromOffset(cad: OcctKernel, offset: ShapeHandle) {
  if (cad.getShapeType(offset) !== "shell") return offset;
  try {
    return cad.makeSolid(offset);
  } finally {
    cad.release(offset);
  }
}

/**
 * Grows a body by a slab on each open face so its inward offset reaches through every opening.
 * Cached across the (joinType, tolerance) retries in `attempt` because the grown body depends only on `wall`.
 */
function extendOverOpenings(cad: OcctKernel, solid: ShapeHandle, open: ShapeHandle[], wall: number): ShapeHandle {
  const handles: ShapeHandle[] = [];
  try {
    let grown = cad.copy(solid);
    handles.push(grown);
    for (const face of open) {
      const normal = orientedFaceNormal(cad, face, cad.getSurfaceCenterOfMass(face));
      const reach = wall * 2 + 1e-3;
      const slab = cad.extrude(face, normal.x * reach, normal.y * reach, normal.z * reach);
      handles.push(slab);
      const joined = cad.fuse(grown, slab);
      handles.push(joined);
      const fused = cad.unifySameDomain(joined);
      handles.push(fused);
      grown = fused;
    }
    handles.splice(handles.indexOf(grown), 1);
    return grown;
  } finally {
    releaseAll(cad, handles);
  }
}

/**
 * Hollows a body whose open face the kernel's thick solid cannot take: a face with a pocket in it, such
 * as the top of a block with a blind pocket, or a ring (forum, #302). The body is grown by a slab on
 * each open face, the inward offset of that closed body is its cavity - the way a body closed on every
 * side is hollowed, which the kernel does well - and the cavity is cut from the body as it was. The
 * slab is taller than the wall, so the cavity reaches right up to the open face and through it.
 */
function shellByExtension(cad: OcctKernel, solid: ShapeHandle, open: ShapeHandle[], wall: number, tolerance: number, joinType: JoinType.Arc | JoinType.Intersection, cutFrom: ShapeHandle = solid, preExtended?: () => ShapeHandle | null, preSharpenedExtended?: () => ShapeHandle | null, knownExtendedBase?: () => { volume: number; bounds: BoundingBox } | undefined) {
  let ownGrown: ShapeHandle | null = null;
  let cavity: ShapeHandle | null = null;
  try {
    const grown = preExtended ? preExtended() : (ownGrown = extendOverOpenings(cad, solid, open, wall));
    if (grown === null) throw new Error("invalid shell");
    cavity = hollowCavity(cad, grown, wall, tolerance, joinType, preSharpenedExtended, open, preExtended ? knownExtendedBase?.() : undefined);
    return cad.cut(cutFrom, cavity);
  } finally {
    if (cavity !== null) releaseAll(cad, [cavity]);
    if (ownGrown !== null) releaseAll(cad, [ownGrown]);
  }
}

/**
 * Hollows a body whose open face has a rounding all round it that is wider than the wall: a box with rounded edges,
 * cut in two, with the rounded side of a half left open (#2172). The kernel's thick solid takes no such opening, and
 * the body grown over the open face comes back from its offset only now and then: the same body was hollowed, then
 * refused as too thick, then hollowed again. The body itself is closed, and its inward offset is the cavity the kernel
 * does well. That cavity ends a wall below each open face in a flat face of its own, which is pushed out through the
 * open face, so the opening is the open face and the walls keep their thickness under the rounding.
 */
function shellByOpenedCavity(cad: OcctKernel, solid: ShapeHandle, open: ShapeHandle[], wall: number, tolerance: number, joinType: JoinType.Arc | JoinType.Intersection, sharpened: () => ShapeHandle | null, knownBase?: { volume: number; bounds: BoundingBox }) {
  const handles: ShapeHandle[] = [];
  try {
    const cavity = hollowCavity(cad, solid, wall, tolerance, joinType, sharpened, open, knownBase);
    handles.push(cavity);
    const lids = cad.getSubShapes(cavity, "face");
    for (const lid of lids) handles.push(lid);
    const slack = Math.max(1e-4, wall * 1e-3);
    const reach = wall * 2 + 1e-3;
    const parts: ShapeHandle[] = [cavity];
    for (const face of open) {
      const middle = cad.getSurfaceCenterOfMass(face);
      const normal = orientedFaceNormal(cad, face, middle);
      const below = lids.filter((lid) => {
        if (!isPlanarFace(cad, lid)) return false;
        const at = cad.getSurfaceCenterOfMass(lid);
        const facing = orientedFaceNormal(cad, lid, at);
        if (facing.x * normal.x + facing.y * normal.y + facing.z * normal.z < 0.999) return false;
        // A wall below the open face, measured along its normal: the cavity's other flat faces that look the same way lie deeper.
        const depth = (middle.x - at.x) * normal.x + (middle.y - at.y) * normal.y + (middle.z - at.z) * normal.z;
        return Math.abs(depth - wall) <= slack;
      });
      // An open face the cavity does not come up to stays closed: that is not the body asked for.
      if (below.length === 0) throw new Error("invalid shell");
      for (const lid of below) {
        const through = cad.extrude(lid, normal.x * reach, normal.y * reach, normal.z * reach);
        handles.push(through);
        parts.push(through);
      }
    }
    const whole = cad.fuseAll(parts);
    handles.push(whole);
    return cad.cut(solid, whole);
  } finally {
    releaseAll(cad, handles);
  }
}

/**
 * Hollows a body whose rounded outside edges are no wider than the wall (#1521: an enclosure rounded
 * by 1 mm with 2 mm walls). Inside such a wall the rounding has no say, so the cavity is that of the
 * body with sharp edges, grown over its open faces like shellByExtension, and cut from the body as it
 * is: the outside keeps its roundings.
 */
function shellBySharpenedExtension(cad: OcctKernel, solid: ShapeHandle, sharp: ShapeHandle | null, openings: ShellOpenings, wall: number, tolerance: number, joinType: JoinType.Arc | JoinType.Intersection, preSharpExtended?: () => { grown: ShapeHandle; open: ShapeHandle[]; base?: { volume: number; bounds: BoundingBox } } | null) {
  if (preSharpExtended) {
    const prepared = preSharpExtended();
    if (!prepared) throw new Error("invalid shell");
    return shellByExtension(cad, prepared.grown, prepared.open, wall, tolerance, joinType, solid, () => prepared.grown, undefined, () => prepared.base);
  }
  if (sharp === null) throw new Error("invalid shell");
  const faces = cad.getSubShapes(sharp, "face");
  try {
    const open = [...shellOpeningFacesBySide(cad, sharp, faces, openings).values()].flat();
    if (open.length === 0) throw new Error("invalid shell");
    return shellByExtension(cad, sharp, open, wall, tolerance, joinType, solid);
  } finally {
    releaseAll(cad, faces);
  }
}

/** The raw messages of a hollowing that failed; the editor words them for the person (cadModifierRuntime). */
export { CANNOT_HOLLOW_MESSAGE, TOO_THICK_MESSAGE };
/**
 * Whether a wall of `thickness` cannot fit the box of a body at all: across an axis closed at both ends two walls must
 * leave a cavity between them, across one open at one end a single wall must stay short of the far side. An axis open
 * at both ends has no wall across it. Exported for the tests.
 */
export function wallTooThickForBox(box: { xmin: number; ymin: number; zmin: number; xmax: number; ymax: number; zmax: number }, thickness: number, openSides: readonly string[]) {
  const axes: Array<[number, string, string]> = [
    [box.ymax - box.ymin, "top", "bottom"],
    [box.xmax - box.xmin, "left", "right"],
    [box.zmax - box.zmin, "front", "back"],
  ];
  return axes.some(([extent, a, b]) => {
    const open = Number(openSides.includes(a)) + Number(openSides.includes(b));
    if (open === 2 || !(extent > 0)) return false;
    return (open === 1 ? thickness : 2 * thickness) >= extent - 1e-6;
  });
}

/** The thin wall tried when a hollowing fails, to tell a wall that is too thick from a body that cannot be hollowed. */
const PROBE_WALL = 0.05;
const MIN_PROBE_WALL = 0.01;

/**
 * Hollows one solid to walls of `thickness`, measured inward.
 *
 * With faces to open this is OCCT's thick solid. A body closed on every side
 * has nothing to remove, so its cavity is cut out with an inward offset copy
 * instead. The precise tolerance is tried first; the coarser one survives more
 * curved inputs.
 */
/**
 * Complex mesh-rebuilt bodies with more faces than this that are neither upright prisms nor bodies of revolution
 * hang (>10 s) or trigger WASM memory faults inside OCCT's BRepOffset_MakeOffset.
 */
const MESH_SHELL_MAX_FACES = 48;
/** Cap the 16x + 16x retry loop in shellBody after the first attempt so unhollowable complex solids refuse quickly. */
const SHELL_RETRY_BUDGET_MS = 2000;
/** Cap retries on solids with torus/bspline/offset faces (even with <= 48 faces) so slow toroidal offsets do not stall >60 s. */
const SHELL_CURVED_RETRY_BUDGET_MS = 10_000;
/**
 * The second way on such a body may begin this late: on a busy computer the first took 9.8 s, and the second hollowed the
 * body. No later, as the two together took up to 4.7 times as long as the first, and the worker is stopped after 60 s.
 */
const SHELL_CURVED_SECOND_WAY_MS = 12_000;
/** The cavity shrunk sideways takes up to 40 s, and the worker is stopped after 60 s: it is not begun later than this. */
const SHELL_SIDEWAYS_START_MS = 20_000;
/** The thin wall tried after a refusal when those retries used up their time: only for bodies of few faces. */
const PROBE_LATE_BUDGET_MS = 2_000;
const PROBE_LATE_MAX_FACES = 48;

export type ShellSolidOptions = {
  /** True when the solid was rebuilt from a display mesh (not an exact parametric/STEP/BREP body). */
  meshRebuilt?: boolean;
};

/**
 * When a requested open side is made of planar-in-fact B-spline strips (such as the split bottom of a sectioned loft,
 * #2764), OCCT's thick solid refuses those faces as openings. Unifying a temporary copy merges coplanar strips into one
 * analytic plane without touching the caller's solid or its saved edge numbering.
 */
function unifyForPlanarOpenings(
  cad: OcctKernel,
  solid: ShapeHandle,
  openings: ShellOpenings,
  solidVolume: number,
  owned: ShapeHandle[],
): { solid: ShapeHandle; faces: ShapeHandle[]; bySide: Map<ShellSide, ShapeHandle[]>; open: ShapeHandle[] } | null {
  let unified: ShapeHandle | null = null;
  let unifiedFaces: ShapeHandle[] = [];
  try {
    unified = cad.unifySameDomain(solid);
    if (!shapeIsValid(cad, unified)) return null;
    const volume = cad.getVolume(unified);
    if (!(volume > 0) || Math.abs(volume - solidVolume) > Math.max(1e-6, solidVolume * 1e-4)) return null;
    unifiedFaces = cad.getSubShapes(unified, "face");
    const unifiedBySide = shellOpeningFacesBySide(cad, unified, unifiedFaces, openings);
    const unifiedOpen = [...unifiedBySide.values()].flat();
    const missing = [...unifiedBySide.entries()].find(([, sideFaces]) => sideFaces.length === 0)?.[0];
    if (missing && (Array.isArray(openings) || unifiedOpen.length === 0)) {
      return null;
    }
    owned.push(unified, ...unifiedFaces);
    const kept = unified;
    const keptFaces = unifiedFaces;
    unified = null;
    unifiedFaces = [];
    return { solid: kept, faces: keptFaces, bySide: unifiedBySide, open: unifiedOpen };
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    if (unifiedFaces.length > 0) releaseAll(cad, unifiedFaces);
    if (unified !== null) releaseAll(cad, [unified]);
  }
}

function shellBody(cad: OcctKernel, solid: ShapeHandle, thickness: number, openings: ShellOpenings, edges: ShellEdges, priorOutline?: { value: ShapeHandle | null | undefined }, options?: ShellSolidOptions, skipBevels = false, externalDeadline?: number): ShapeHandle {
  // Rounded inner corners are tried first. An outline made of many short straight pieces, such as
  // a traced drawing, can defeat the arc joins at every wall thickness while sharp joins build it
  // without trouble (forum 618422), so a rounded request falls back to sharp ones.
  const joinTypes: Array<JoinType.Arc | JoinType.Intersection> = edges === "sharp" ? [JoinType.Intersection] : [JoinType.Arc, JoinType.Intersection];
  const initialFaces = cad.getSubShapes(solid, "face");
  const owned: ShapeHandle[] = [...initialFaces];
  try {
    let target = solid;
    let faces = initialFaces;
    const bySide = shellOpeningFacesBySide(cad, solid, faces, openings);
    let open = [...bySide.values()].flat();
    // A side asked for by name must be there. The old frame ("top-bottom")
    // was content with either end, so it still is.
    const missing = [...bySide.entries()].find(([, sideFaces]) => sideFaces.length === 0)?.[0];
    if (missing && (Array.isArray(openings) || open.length === 0)) {
      throw new Error(`This body has no flat ${missing} face to leave open`);
    }
    // Past the thickness a body can take, OCCT may hand back the untouched
    // solid as a "valid" result - a hollow body has to lose volume.
    // Computed lazily because adaptive volume integration on B-spline blends takes ~400 ms.
    let cachedSolidVolume: number | null = null;
    const getSolidVolume = () => (cachedSolidVolume ??= cad.getVolume(solid));
    // Of a body with a moved wall only the meshes are asked where they tell for certain: its volume takes up to a minute.
    let solidMesh: ReturnType<typeof heldByMesh> | undefined;
    const isLessThanSolid = (body: ShapeHandle): boolean => {
      solidMesh ??= cachedSolidVolume === null && hasMovedFace(cad, solid) ? heldByMesh(cad, solid) : null;
      const clear = solidMesh && volumeClearOf(cad, body, solidMesh.volume, solidMesh.slack);
      if (solidMesh && clear !== null) return clear < solidMesh.volume;
      const volume = volumeAgainst(cad, body, getSolidVolume());
      return volume > 0 && volume < getSolidVolume() * (1 - 1e-6);
    };
    if (open.some((face) => cad.surfaceType(face) !== "plane")) {
      const merged = unifyForPlanarOpenings(cad, solid, openings, getSolidVolume(), owned);
      if (merged) {
        target = merged.solid;
        faces = merged.faces;
        open = merged.open;
      }
    }
    // Nor may the thick solid hand a body with faces to open back with its cavity sealed inside it, one shell more
    // than it had: it does that to an open face with a rounding all round it, and now and then calls the result valid
    // (#2172). It has no opening then, and whatever needs one - dividers, a stacking foot - said the top was not open.
    const solidShells = cad.subShapeCount(target, "shell");
    // A rounding narrower than the wall turned inside out in the cavity, and a body drawn with gaps: taken only when nothing else works.
    const turnsRoundings = () => onlyPlainFaces(cad, target);
    // On a loft that closes to a tiny tangent end cap (e.g. an oval head, #3175), OCCT's thick-solid shell extends
    // the B-spline past the closed cap and folds or fails; try opening the clean inward cavity first.
    const tinyCap = open.length > 0 ? findTinyTangentEndFace(cad, target) : null;
    const preferOpenedCavity = tinyCap !== null && !open.some((face) => {
      const at = cad.getSurfaceCenterOfMass(face);
      return Math.hypot(at.x - tinyCap.center.x, at.y - tinyCap.center.y, at.z - tinyCap.center.z) < 1e-2;
    });
    let insideOut: ShapeHandle | null = null;
    let torn: ShapeHandle | null = null;
    let lastError: unknown = null;
    const started = performance.now();
    const sidewaysUntil = started + SHELL_SIDEWAYS_START_MS;
    let sidewaysFailed = false;
    let cachedFreeWallPlan: SidewaysPlan | null | undefined;
    const getFreeWallPlan = () => (cachedFreeWallPlan === undefined
      ? (cachedFreeWallPlan = freeWallFlatEndsPlan(cad, target, faces, shellOpenSides(openings)))
      : cachedFreeWallPlan);
    let cachedTargetBounds: BoundingBox | null = null;
    // Of a body with a moved wall left to checkedOffsetMeasured, which asks the kernel only where the meshes cannot tell.
    const baseOf = (body: ShapeHandle) => (hasMovedFace(cad, body) ? undefined : { volume: cad.getVolume(body), bounds: cad.getBoundingBox(body, false) });
    const getTargetBase = () => hasMovedFace(cad, target) ? undefined : ({ volume: target === solid ? getSolidVolume() : cad.getVolume(target), bounds: (cachedTargetBounds ??= cad.getBoundingBox(target, false)) });
    const attempt = (wall: number, deadline: number, triedRef: { count: number; cut?: boolean }, secondWayUntil = deadline): ShapeHandle | null => {
      // The body without the rounded edges the wall swallows, and the body grown over its open faces,
      // worked out once for every (joinType, tolerance) try below.
      let sharp: ShapeHandle | null | undefined;
      const sharpened = () => (sharp === undefined ? (sharp = withoutSmallOutsideRounds(cad, target, wall)) : sharp);
      let extended: ShapeHandle | null | undefined;
      let extendedBase: { volume: number; bounds: BoundingBox } | undefined;
      const extendedOverOpen = () => {
        if (extended !== undefined) return extended;
        try {
          extended = extendOverOpenings(cad, target, open, wall);
          if (extended !== null) extendedBase = baseOf(extended);
          return extended;
        } catch (error) {
          if (extended !== null && extended !== undefined) releaseAll(cad, [extended]);
          if (mustSurface(error)) throw error;
          return (extended = null);
        }
      };
      let sharpExtended: ShapeHandle | null | undefined;
      const sharpenedExtended = () => {
        if (sharpExtended !== undefined) return sharpExtended;
        const grown = extendedOverOpen();
        return (sharpExtended = grown !== null ? withoutSmallOutsideRounds(cad, grown, wall) : null);
      };
      let sharpOpenGrown: { grown: ShapeHandle; open: ShapeHandle[]; base?: { volume: number; bounds: BoundingBox } } | null | undefined;
      const sharpOpenHandles: ShapeHandle[] = [];
      const preSharpExtended = () => {
        if (sharpOpenGrown !== undefined) return sharpOpenGrown;
        const s = sharpened();
        if (s === null) return (sharpOpenGrown = null);
        const sFaces = cad.getSubShapes(s, "face");
        sharpOpenHandles.push(...sFaces);
        try {
          const sOpen = [...shellOpeningFacesBySide(cad, s, sFaces, openings).values()].flat();
          if (sOpen.length === 0) return (sharpOpenGrown = null);
          const grown = extendOverOpenings(cad, s, sOpen, wall);
          if (grown === null) return (sharpOpenGrown = null);
          sharpOpenHandles.push(grown);
          return (sharpOpenGrown = { grown, open: sOpen, base: baseOf(grown) });
        } catch (error) {
          if (mustSurface(error)) throw error;
          return (sharpOpenGrown = null);
        }
      };
      try {
        return attemptWith(wall, sharpened, extendedOverOpen, () => extendedBase, sharpenedExtended, preSharpExtended, deadline, triedRef, secondWayUntil);
      } finally {
        releaseAll(cad, sharpOpenHandles);
        if (sharpExtended) cad.release(sharpExtended);
        if (sharp) cad.release(sharp);
        if (extended) cad.release(extended);
      }
    };
    const attemptWith = (wall: number, sharpened: () => ShapeHandle | null, extendedOverOpen: () => ShapeHandle | null, knownExtendedBase: () => { volume: number; bounds: BoundingBox } | undefined, sharpenedExtended: () => ShapeHandle | null, preSharpExtended: () => { grown: ShapeHandle; open: ShapeHandle[]; base?: { volume: number; bounds: BoundingBox } } | null, deadline: number, triedRef: { count: number; cut?: boolean }, secondWayUntil: number): ShapeHandle | null => {
      let triedSideways = false;
      const runSideways = () => {
        triedSideways = true;
        const plan = getFreeWallPlan();
        if (plan === null) return null;
        const sideways = shellBySidewaysCavity(cad, target, plan, thickness, shellOpenSides(openings), edges, getSolidVolume);
        if (sideways.kind === "ok") return sideways.shape;
        sidewaysFailed = true;
        return null;
      };
      for (const joinType of joinTypes) {
        for (const tolerance of [1e-6, 1e-3]) {
          // On a single-layer body with free side walls and flat top/bottom (#3296), OCCT's coarse
          // thick-solid shell(1e-3) hangs and Intersection offset(1e-3) stalls for minutes.
          // Try the sideways-shrunk cavity once the precise 1e-6 pass fails, before any hanging pass.
          const beforeHangingPass = open.length > 0
            ? tolerance === 1e-3
            : edges === "round"
              ? joinType === JoinType.Intersection
              : tolerance === 1e-3;
          if (wall === thickness && !triedSideways && torn === null && beforeHangingPass) {
            if (performance.now() > sidewaysUntil && getFreeWallPlan() !== null) {
              triedRef.cut = true;
              return null;
            }
            const sideways = runSideways();
            if (sideways !== null) return sideways;
            if (sidewaysFailed) return null;
          }
          // With faces to open, the thick solid first; where it fails, the body's own cavity opened through those
          // faces (a rounding all round one, #2172), then the body grown over the open faces (a face with a pocket in
          // it). A closed body is hollowed with the offset of itself.
          const directThick = () => {
            const thick = cad.shell(target, open, wall, tolerance, joinType);
            let handedOn = false;
            try {
              // For the thin wall tried after a refusal, any body will do.
              const wanted = wall === thickness;
              if (cad.subShapeCount(thick, "shell") <= solidShells && !(wanted && openingShut(cad, target, thick, shellOpenSides(openings)))) {
                if (wanted && hasMovedFace(cad, thick) && turnsRoundings()) {
                  if (insideOut === null && shapeIsValid(cad, thick) && cad.getVolume(thick) < getSolidVolume() * (1 - 1e-6)) {
                    handedOn = true;
                    owned.push((insideOut = thick));
                  }
                  throw new Error("invalid shell");
                }
                if (wanted && offsetSurfaceFolded(cad, target, thick, wall)) throw new Error("invalid shell");
                handedOn = true;
                return thick;
              }
              throw new Error("invalid shell");
            } finally {
              if (!handedOn) releaseAll(cad, [thick]);
            }
          };
          const openedCavity = () => shellByOpenedCavity(cad, target, open, wall, tolerance, joinType, sharpened, getTargetBase());
          const builds: Array<() => ShapeHandle> = open.length > 0
            ? [
              ...(preferOpenedCavity ? [openedCavity, directThick] : [directThick, openedCavity]),
              () => shellByExtension(cad, target, open, wall, tolerance, joinType, target, extendedOverOpen, sharpenedExtended, knownExtendedBase),
              () => shellBySharpenedExtension(cad, target, sharpened(), openings, wall, tolerance, joinType, preSharpExtended),
            ]
            : [() => {
              const cavity = hollowCavity(cad, target, wall, tolerance, joinType, sharpened, [], getTargetBase());
              try {
                return cad.cut(target, cavity);
              } finally {
                cad.release(cavity);
              }
            }];
          for (const build of builds) {
            if (triedRef.count > 0 && performance.now() > (triedRef.count === 1 ? secondWayUntil : deadline)) {
              if (wall === thickness && !triedSideways && torn === null && performance.now() <= sidewaysUntil) {
                const sideways = runSideways();
                if (sideways !== null) return sideways;
              }
              triedRef.cut = true;
              return null;
            }
            triedRef.count += 1;
            let result: ShapeHandle | null = null;
            let handedOn = false;
            try {
              result = build();
              const skin = shapeIsValid(cad, result) && isLessThanSolid(result) ? (open.length > 0 && wall === thickness ? skinOf(cad, target, result) : "sound") : "broken";
              if (skin === "torn" && torn === null) {
                handedOn = true;
                owned.push((torn = result));
              } else if (skin === "sound") {
                handedOn = true;
                return result;
              }
              lastError = new Error("invalid shell");
            } catch (error) {
              // A missing kernel function or a kernel fault is not a verdict on the wall thickness.
              if (mustSurface(error)) throw error;
              lastError = error;
            } finally {
              if (result !== null && !handedOn) releaseAll(cad, [result]);
            }
          }
        }
      }
      return null;
    };
    // An upright prism is hollowed through its outline first (shellByOutline): the same walls, and the
    // kernel's thick solid is never asked, which on some outlines does not come back at all.
    const outlined = priorOutline ? priorOutline.value : shellByOutline(cad, solid, thickness, openings, edges);
    if (outlined) return outlined;
    // A top cut off at an angle and left open: through the walls' outline as well (Discussion #1544).
    const slopedTop = open.length > 0 && shellOpenSides(openings).every((side) => side === "top")
      && open.some((face) => orientedFaceNormal(cad, face, cad.getSurfaceCenterOfMass(face)).y < 0.999);
    if (slopedTop) {
      const below = shellBelowSlopedTop(cad, solid, thickness, open, edges);
      if (below) return below;
    }
    // A body of revolution (closed, or open at top and/or bottom) through its section, before the kernel's
    // thick solid / offset is asked (#2598).
    const openSides = shellOpenSides(openings);
    if (openSides.every((side) => side === "top" || side === "bottom")) {
      const turned = shellByRevolution(cad, solid, thickness, joinTypes, openSides, false, getSolidVolume);
      if (turned) return turned;
    }
    const probe = Math.max(MIN_PROBE_WALL, Math.min(thickness / 4, PROBE_WALL));
    if (outlined === null && thickness > probe * 1.01) {
      const thin = shellByOutline(cad, solid, probe, openings, edges);
      if (thin) {
        cad.release(thin);
        throw new Error(TOO_THICK_MESSAGE);
      }
    }
    if (options?.meshRebuilt && faces.length > MESH_SHELL_MAX_FACES) {
      const outlinedBspline = shellByOutline(cad, solid, thickness, openings, edges, true);
      if (outlinedBspline) return outlinedBspline;
      throw new Error(CANNOT_HOLLOW_MESSAGE);
    }
    const hasSlowCurvedFace = faces.length <= MESH_SHELL_MAX_FACES && faces.some((face) => {
      const t = cad.surfaceType(face);
      return t === "torus" || t === "bspline" || t === "offset";
    });
    const ownDeadline = faces.length > MESH_SHELL_MAX_FACES
      ? started + SHELL_RETRY_BUDGET_MS
      : hasSlowCurvedFace
        ? started + SHELL_CURVED_RETRY_BUDGET_MS
        : Infinity;
    const retryDeadline = externalDeadline !== undefined ? Math.min(ownDeadline, externalDeadline) : ownDeadline;
    const secondWayUntil = hasSlowCurvedFace && externalDeadline === undefined ? started + SHELL_CURVED_SECOND_WAY_MS : retryDeadline;
    const triedRef: { count: number; cut?: boolean } = { count: 0 };
    const openFaceIndices = new Set<number>();
    for (const oFace of open) {
      const idx = faces.findIndex((f) => cad.isSame(f, oFace));
      if (idx >= 0) openFaceIndices.add(idx);
    }
    const bevelCallbacks = {
      shellFast: (prepared: ShapeHandle, wall: number, preparedOpenings: ShellOpenings, preparedEdges: ShellEdges) => {
        const fastOutline = shellByOutline(cad, prepared, wall, preparedOpenings, preparedEdges);
        if (fastOutline) return fastOutline;
        const prepSides = shellOpenSides(preparedOpenings);
        if (prepSides.every((side) => side === "top" || side === "bottom")) {
          const prepJoins: Array<JoinType.Arc | JoinType.Intersection> =
            preparedEdges === "sharp" ? [JoinType.Intersection] : [JoinType.Arc, JoinType.Intersection];
          const fastRev = shellByRevolution(cad, prepared, wall, prepJoins, prepSides, false);
          if (fastRev) return fastRev;
        }
        return null;
      },
      shellPrepared: (prepared: ShapeHandle, wall: number, preparedOpenings: ShellOpenings, preparedEdges: ShellEdges, deadline?: number) =>
        shellBody(cad, prepared, wall, preparedOpenings, preparedEdges, undefined, options, true, deadline),
      openingShut: (before: ShapeHandle, result: ShapeHandle, sides: readonly ShellSide[]) =>
        openingShut(cad, before, result, sides),
      skinBroken: (before: ShapeHandle, hollowed: ShapeHandle) =>
        skinOf(cad, before, hollowed) === "broken",
    };
    const vanishingBevels = !skipBevels && faces.length <= MAX_DRAWN_FACES
      ? findVanishingOutsideBevels(cad, target, faces, openFaceIndices, thickness)
      : [];
    let triedBevels = false;
    if (vanishingBevels.some((bevel) => bevel.certain)) {
      triedBevels = true;
      const withoutBevels = shellWithoutVanishingBevels(
        cad,
        target,
        faces,
        open,
        openings,
        thickness,
        edges,
        vanishingBevels,
        bevelCallbacks,
        getSolidVolume,
      );
      if (withoutBevels) return withoutBevels;
    }
    const hollowed = attempt(thickness, retryDeadline, triedRef, secondWayUntil);
    if (hollowed) return hollowed;
    if (!triedBevels && vanishingBevels.length > 0) {
      const withoutBevels = shellWithoutVanishingBevels(
        cad,
        target,
        faces,
        open,
        openings,
        thickness,
        edges,
        vanishingBevels,
        bevelCallbacks,
        getSolidVolume,
      );
      if (withoutBevels) return withoutBevels;
    }
    // Fallback for non-uniformly scaled upright solids whose planar caps became B-splines:
    // the first pass stays strictly on analytic planes so bodies that already hollowed (e.g. stretched boxes)
    // keep their exact topology and edge order.
    const outlinedBspline = shellByOutline(cad, solid, thickness, openings, edges, true);
    if (outlinedBspline) return outlinedBspline;
    if (openSides.every((side) => side === "top" || side === "bottom")) {
      // On a copy: a cut that fails leaves its marks on the body, and the thin wall tried below failed after it.
      const apart = cad.copy(solid);
      owned.push(apart);
      const turned = shellByRevolution(cad, apart, thickness, joinTypes, openSides, true, getSolidVolume);
      if (turned) return turned;
    }
    if (torn !== null || insideOut !== null) {
      const smoothed = shellWithoutRounds(cad, solid, thickness, openings, edges);
      if (smoothed) return smoothed;
      const skin = insideOut !== null ? skinOf(cad, target, insideOut) : "broken";
      const last = skin === "sound" ? insideOut : torn ?? (skin === "torn" ? insideOut : null);
      // Sharp joins alone left an edge short of its corner on a stretched rounding: arc joins close it, and where no
      // walls move apart the inside is the same.
      if (last !== null && edges === "sharp" && edgesMissCorners(cad, last)) {
        try {
          return shellBody(cad, solid, thickness, openings, "round", { value: null }, options, skipBevels, externalDeadline);
        } catch (error) {
          if (mustSurface(error)) throw error;
        }
      }
      if (last !== null) return cad.copy(last);
    }
    if (slopedTop) {
      const belowBspline = shellBelowSlopedTop(cad, solid, thickness, open, edges, true);
      if (belowBspline) return belowBspline;
    }
    if (outlinedBspline === null && thickness > probe * 1.01) {
      const thinBspline = shellByOutline(cad, solid, probe, openings, edges, true);
      if (thinBspline) {
        cad.release(thinBspline);
        throw new Error(TOO_THICK_MESSAGE);
      }
    }
    if (lastError instanceof Error && lastError.message.startsWith("This body")) throw lastError;
    // Every failure used to be reported as "too thick", also at 0.2 mm. Only a body that can be
    // hollowed with a very thin wall is a body whose wall was too thick. A body that fails even
    // then is not clean for the kernel (forum 618422: an imported house whose door was cut down
    // to its bottom edge, so that the cutout touches the outline).
    // On a slow computer the retries above may have used up their time: a body of few faces still gets a short try of
    // its own, or the message would say that no wall thickness works.
    const inTime = performance.now() <= retryDeadline;
    // Ways left untried for want of time: the wall asked for may fit all the same.
    const cutShort = triedRef.cut === true;
    // The thin wall is not tried on a smooth loft: the kernel's coarse pass hangs on it, whatever the wall (#3296).
    // Said as "cannot", also when the time was up: then the editor hollows its mesh instead.
    if (sidewaysFailed || (cutShort && getFreeWallPlan() !== null)) throw new Error(CANNOT_HOLLOW_MESSAGE);
    if (!skipBevels && thickness > probe * 1.01 && (inTime || faces.length <= PROBE_LATE_MAX_FACES)) {
      const thin = inTime
        ? attempt(probe, retryDeadline, triedRef)
        : attempt(probe, performance.now() + PROBE_LATE_BUDGET_MS, { count: 0 });
      if (thin) {
        cad.release(thin);
        throw new Error(cutShort ? HOLLOW_TIME_UP_MESSAGE : TOO_THICK_MESSAGE);
      }
    }
    throw new Error(CANNOT_HOLLOW_MESSAGE);
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * The skin of a body the kernel hollowed and calls valid: "broken" where it lies over itself, is turned inside out or
 * runs through itself, "torn" where only its drawing has gaps the body did not have before. A body with free surfaces
 * is only asked whether its edges end at their corners: a small fold there (the bowl of #1183) has always been taken.
 */
function skinOf(cad: OcctKernel, before: ShapeHandle, hollowed: ShapeHandle): "sound" | "torn" | "broken" {
  if (cad.subShapeCount(hollowed, "face") > MAX_DRAWN_FACES) return "sound";
  if (!onlyPlainFaces(cad, before)) return edgesMissCorners(cad, hollowed) && !edgesMissCorners(cad, before) ? "torn" : "sound";
  // All look at the same coarse mesh, on a copy: the body keeps the triangulation it carries.
  const copies = [cad.copy(hollowed)];
  try {
    if (cadTreatmentCrossesFaces(cad, before, hollowed, mustSurface, copies[0]) || cadTreatmentFoldsSkin(cad, before, hollowed, mustSurface, copies[0])) return "broken";
    const gaps = openMeshEdges(cad, copies[0]);
    if (gaps <= MAX_LOOSE_EDGES) return "sound";
    copies.push(cad.copy(before));
    return gaps > openMeshEdges(cad, copies[1]) + MAX_LOOSE_EDGES ? "torn" : "sound";
  } finally {
    releaseAll(cad, copies);
  }
}

/** So far from its corner an edge may end, in mm. */
const MAX_CORNER_MISS = 0.05;

/**
 * Whether an edge of the body ends away from its corners. With sharp inner edges the kernel leaves the inside of a
 * stretched rounding too short to reach the walls beside it, widens the corners' tolerance over the gap (2 mm on a box
 * of 40 mm) and calls the body valid; drawn, its floor and walls are dented towards the end of that short edge.
 */
function edgesMissCorners(cad: OcctKernel, solid: ShapeHandle) {
  const edges = cad.getSubShapes(solid, "edge");
  try {
    return edges.some((edge) => {
      const corners = cad.getSubShapes(edge, "vertex");
      try {
        if (corners.length === 0 || cad.curveLength(edge) < MAX_CORNER_MISS) return false;
        const at = corners.map((corner) => cad.vertexPosition(corner));
        const { first, last } = cad.curveParameters(edge);
        return [first, last].some((parameter) => {
          const end = cad.curvePointAtParam(edge, parameter);
          return Math.min(...at.map((corner) => Math.hypot(corner.x - end.x, corner.y - end.y, corner.z - end.z))) > MAX_CORNER_MISS;
        });
      } finally {
        releaseAll(cad, corners);
      }
    });
  } catch (error) {
    // An edge the kernel has no curve for says nothing.
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, edges);
  }
}

/**
 * Hollows a body whose roundings the wall swallows, and which no way takes with them on: hollowed without them, by
 * whichever way does it, and the cavity of that body cut from the one with its roundings. Null where that gives nothing.
 */
function shellWithoutRounds(cad: OcctKernel, solid: ShapeHandle, thickness: number, openings: ShellOpenings, edges: ShellEdges): ShapeHandle | null {
  const owned: ShapeHandle[] = [];
  const own = (handle: ShapeHandle) => {
    owned.push(handle);
    return handle;
  };
  try {
    const sharp = withoutSmallOutsideRounds(cad, solid, thickness, true);
    if (sharp === null) return null;
    // The kernel now and then leaves every rounding on and says nothing.
    if (cad.getVolume(own(sharp)) <= cad.getVolume(solid) * (1 + 1e-9)) return null;
    const cavity = own(cad.cut(sharp, own(shellSolid(cad, sharp, thickness, openings, edges))));
    const cut = own(cad.cut(solid, cavity));
    const solids = cad.isSolid(cut) ? [cut] : cad.getSubShapes(cut, "solid").map(own);
    const good = solids.length === 1 && shapeIsValid(cad, solids[0]) && !hasMovedFace(cad, solids[0]) && !openingShut(cad, solid, solids[0], shellOpenSides(openings))
      && Math.abs(cad.getVolume(solid) - cad.getVolume(cavity) - cad.getVolume(solids[0])) <= cad.getVolume(solid) * 1e-4;
    return good ? cad.copy(solids[0]) : null;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, owned);
  }
}

/** So many open edges of a coarse mesh say nothing about a body, and above so many faces drawing it takes too long to ask (lib/cadCrossedFaces.ts). */
const MAX_LOOSE_EDGES = 4;
const MAX_DRAWN_FACES = 400;

const PLAIN_SURFACES = new Set(["plane", "cylinder", "cone", "sphere", "torus"]);

/** Whether a body has flat faces, cylinders, cones, spheres and tori only. */
function onlyPlainFaces(cad: OcctKernel, solid: ShapeHandle) {
  const faces = cad.getSubShapes(solid, "face");
  try {
    return faces.every((face) => PLAIN_SURFACES.has(cad.surfaceType(face)));
  } finally {
    releaseAll(cad, faces);
  }
}

/**
 * What a body holds, to be held against `base` only: from its mesh where a face is "that other one, moved" and the mesh
 * says it for certain, as the kernel's own figure takes seconds to minutes over such a face (after #3296).
 */
function volumeAgainst(cad: OcctKernel, solid: ShapeHandle, base: number): number {
  return (hasMovedFace(cad, solid) ? volumeClearOf(cad, solid, base) : null) ?? cad.getVolume(solid);
}

/**
 * Whether an offset solid with free-form offset surfaces left a non-sliver face completely unmeshed while opening
 * the mesh of an otherwise closed body. A small seam/pole gap on a revolved surface whose faces all mesh (#1183 bowl)
 * stays allowed; a broken offset boundary wire that drops an entire face (e.g. a 400 mm^2 side plane with 0 triangles)
 * is rejected.
 */
function offsetLeavesUnmeshedFace(cad: OcctKernel, candidate: ShapeHandle, body: ShapeHandle): boolean {
  const candCopy = cad.copy(candidate);
  const owned: ShapeHandle[] = [candCopy];
  try {
    if (openMeshEdges(cad, candCopy) <= MAX_LOOSE_EDGES) return false;
    const mesh = cad.meshShape(candCopy, { linearDeflection: 0.1, angularDeflection: 0.5 });
    const indexed = new Set(mesh.faceGroupsIndexed ?? []);
    if (indexed.size === 0) return false;
    const faces = cad.getSubShapes(candCopy, "face");
    owned.push(...faces);
    if (!faces.some((face, index) => !indexed.has(index) && cad.getSurfaceArea(face) > 0.05)) return false;
    const bodyCopy = cad.copy(body);
    owned.push(bodyCopy);
    return openMeshEdges(cad, bodyCopy) <= MAX_LOOSE_EDGES;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * Whether an open side is shut after all: as much flat face lies there, looking out, as before the hollowing. The kernel
 * now and then gives back a body with the opening closed by a skin of no thickness, and calls it valid.
 */
function openingShut(cad: OcctKernel, solid: ShapeHandle, result: ShapeHandle, openSides: readonly ShellSide[]) {
  const box = cad.getBoundingBox(solid, false);
  const flatAt = (shape: ShapeHandle) => {
    const areas = new Map<ShellSide, number>();
    const faces = cad.getSubShapes(shape, "face");
    try {
      for (const face of faces) {
        if (cad.surfaceType(face) !== "plane") continue;
        const middle = cad.getSurfaceCenterOfMass(face);
        for (const side of openSides) {
          const { axis, sign } = SIDE_AXES[side];
          if (Math.abs(middle[axis] - box[`${axis}${sign > 0 ? "max" : "min"}`]) > 1e-4) continue;
          if (orientedFaceNormal(cad, face, middle)[axis] * sign > 0.999) areas.set(side, (areas.get(side) ?? 0) + Math.abs(cad.getSurfaceArea(face)));
        }
      }
      return areas;
    } finally {
      releaseAll(cad, faces);
    }
  };
  const before = flatAt(solid);
  const after = flatAt(result);
  return [...before].some(([side, area]) => (after.get(side) ?? 0) >= area * (1 - 1e-6));
}

/** Whether any edge of `wire` is a B-spline curve (OCCT's 2D wire offset fails slowly on sectioned B-splines). */
function hasBsplineEdge(cad: OcctKernel, wire: ShapeHandle) {
  const edges = cad.getSubShapes(wire, "edge");
  try {
    return edges.some((edge) => cad.curveType(edge) === "bspline");
  } finally {
    releaseAll(cad, edges);
  }
}

/**
 * The azimuth angle (around the vertical axis through `cx, cz`) of a meridian seam edge of a turned body, or null
 * when none is found. Rotating the body by this angle aligns that seam with the +X half-plane (z = cz, x > cx), so
 * `sectionPlane` yields analytic profile edges on +X instead of slow B-spline intersections on rotated bodies.
 */
function revolutionSeamAngle(cad: OcctKernel, solid: ShapeHandle, cx: number, cz: number): number | null {
  const edges = cad.getSubShapes(solid, "edge");
  try {
    for (const edge of edges) {
      const box = cad.getBoundingBox(edge, false);
      if (box.ymax - box.ymin < 1e-3) continue;
      const { first, last } = cad.curveParameters(edge);
      const angles: number[] = [];
      for (const share of [0.15, 0.5, 0.85]) {
        const p = cad.curvePointAtParam(edge, first + (last - first) * share);
        const r = Math.hypot(p.x - cx, p.z - cz);
        if (r > 1e-3) angles.push(Math.atan2(p.z - cz, p.x - cx));
      }
      if (angles.length < 2) continue;
      const a0 = angles[0];
      if (angles.every((a) => Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0))) < 1e-4)) return a0;
    }
    return null;
  } finally {
    releaseAll(cad, edges);
  }
}

/**
 * Mirrors a planar 2D polygonal section face across each open top/bottom plane and merges the result into a single
 * outer wire, avoiding 3D B-spline boolean fuses when no analytic meridian seam is available.
 */
function mirroredFaceWire2D(
  cad: OcctKernel,
  face: ShapeHandle,
  cx: number,
  cz: number,
  openSides: readonly ShellSide[],
  keep: (handle: ShapeHandle) => ShapeHandle,
): ShapeHandle | null {
  const exactBox = cad.getBoundingBox(face, true);
  let extended = face;
  if (openSides.includes("top")) {
    extended = keep(cad.fuse(extended, keep(cad.mirror(face, { x: cx, y: exactBox.ymax, z: cz }, { x: 0, y: 1, z: 0 }))));
  }
  if (openSides.includes("bottom")) {
    extended = keep(cad.fuse(extended, keep(cad.mirror(face, { x: cx, y: exactBox.ymin, z: cz }, { x: 0, y: 1, z: 0 }))));
  }
  const unified = keep(cad.unifySameDomain(extended));
  const faces = cad.isFace(unified) ? [unified] : cad.getSubShapes(unified, "face").map(keep);
  if (faces.length !== 1) return null;
  const wires = cad.getSubShapes(faces[0], "wire").map(keep);
  return wires.length === 1 ? wires[0] : null;
}

/**
 * Hollows a closed body of revolution about the vertical axis through its box (a sphere pressed flat, a lens, a
 * rounded puck) through its half section (#2598). The kernel's inward offset of such a body fails where its rim bends
 * tighter than the wall is thick, after a dozen tries and up to a minute; the 2D offset of the section lets that corner
 * sharpen as it should, and the cavity is the offset section turned once round. Null when the body is no body of
 * revolution (its section turned again must give back its volume), or the cavity cannot be made; throws "too thick"
 * when the section has no room left for a cavity.
 *
 * `mirrored` is the last way, once every other gave up: for an open top or bottom the section itself mirrored instead of
 * the body fused with its mirror image, which the kernel can lose a part of, and a tube through one half of its section.
 */
function shellByRevolution(cad: OcctKernel, solid: ShapeHandle, thickness: number, joinTypes: Array<JoinType.Arc | JoinType.Intersection>, openSides: ShellSide[] = [], mirrored = false, getKnownVolume?: () => number): ShapeHandle | null {
  const box = cad.getBoundingBox(solid, false);
  const width = box.xmax - box.xmin;
  const depth = box.zmax - box.zmin;
  const height = box.ymax - box.ymin;
  if (!(width > 0 && height > 0) || Math.abs(width - depth) > Math.max(1e-6, width * 1e-6)) return null;
  // Proven round by its faces, the body is turned about their axis: the middle of its box lies a hair off it.
  const middle = { x: (box.xmin + box.xmax) / 2, y: (box.ymin + box.ymax) / 2, z: (box.zmin + box.zmax) / 2 };
  const round = orNull(() => roundBody(cad, solid, middle, Math.max(width, height)));
  // A body of revolution about Y cannot have a wide non-horizontal planar face (like a square box's side wall);
  // skipping early avoids a pointless sectionPlane + adaptive volume integration on square boxes.
  if (!round) {
    const checkFaces = cad.getSubShapes(solid, "face");
    try {
      const hasWideSidePlane = checkFaces.some((face) => {
        if (cad.surfaceType(face) !== "plane") return false;
        const fBox = cad.getBoundingBox(face, { precise: false });
        const hSpan = Math.hypot(fBox.xmax - fBox.xmin, fBox.zmax - fBox.zmin);
        if (hSpan < width * 0.1 || fBox.ymax - fBox.ymin < height * 0.05) return false;
        const n = orientedFaceNormal(cad, face, cad.getSurfaceCenterOfMass(face));
        return Math.abs(n.y) < 0.99;
      });
      if (hasWideSidePlane) return null;
    } finally {
      releaseAll(cad, checkFaces);
    }
  }
  const { x: cx, z: cz } = round?.axis ?? middle;
  const kept: ShapeHandle[] = [];
  const keep = (handle: ShapeHandle) => {
    kept.push(handle);
    return handle;
  };
  try {
    const axis = { point: { x: cx, y: 0, z: cz }, direction: { x: 0, y: 1, z: 0 } };
    const seamAngle = !onlyPlainFaces(cad, solid) ? orNull(() => revolutionSeamAngle(cad, solid, cx, cz)) : null;
    const aligned = seamAngle !== null && Math.abs(seamAngle) > 1e-6 ? keep(cad.rotate(solid, axis, seamAngle)) : solid;
    const section = keep(cad.sectionPlane(aligned, { x: cx, y: 0, z: cz }, { x: 0, y: 0, z: 1 }));
    const cutEdges = cad.getSubShapes(section, "edge").map(keep);
    if (cutEdges.length === 0) return null;
    let clean = round ? orNull(() => cleanSection(cad, round, cutEdges, mirrored)) : null;
    if (mirrored) {
      // A tube is cut in two outlines, one the mirror image of the other: the one beside the axis is all it takes.
      const beside = clean?.filter(({ from, middle: { x }, to }) => Math.min(from.x, x, to.x) > 1e-6);
      if (clean && beside && beside.length * 2 === clean.length) clean = beside;
      // One piece after the other: laid in any order, the kernel's wire now and then leaves some out.
      clean = clean && mirroredSection(clean, []);
      if (!clean) return null;
    }
    const outline = keep(cad.makeWire(round && clean ? sectionEdges(cad, round.axis, clean, keep) : cutEdges));
    const slab = Math.max(width, height) * 4;
    const rightHalf = keep(cad.translate(keep(cad.makeBox(slab, slab, slab)), cx, box.ymin - slab / 2 + height / 2, cz - slab / 2));
    const half = (face: ShapeHandle) => keep(cad.common(face, rightHalf));
    // Only a body that is the same all round is turned: its section turned once round has its volume.
    const volume = getKnownVolume ? getKnownVolume() : cad.getVolume(solid);
    const deflection = Math.max(1e-3, Math.min(thickness * 0.1, Math.max(thickness * 0.02, Math.max(width, height) * 2e-4)));
    // When no meridian seam could be aligned with +X and +X section edges are still B-splines (e.g. a pure B-spline
    // surface without an analytic meridian seam), `common(whole, rightHalf)` and 3D `fuse(again, mirror)` take 10-150 s;
    // verify and mirror in 2D polygon space instead. Bodies with an aligned meridian seam (such as filleted half-spheres,
    // paraboloids, or eggs whose only +X B-spline is a fillet face) stay on the exact branch below, which mirrors cleanly
    // in 3D while still skipping the slow B-spline 2D offset via `hasBsplineEdge`.
    const rightHasBspline = seamAngle === null && Boolean(round && !clean && !mirrored)
      && cutEdges.some((edge) => cad.getBoundingBox(edge, false).xmax > cx + 1e-4 && cad.curveType(edge) === "bspline");
    let inner: ShapeHandle[] | null = null;
    if (rightHasBspline) {
      const sampledOutline = polygonWire(cad, outline, deflection, keep);
      if (sampledOutline) {
        const polyWhole = keep(cad.makeFace(sampledOutline));
        const again = keep(cad.revolve(half(polyWhole), axis, 2 * Math.PI));
        if (Math.abs(cad.getVolume(again) - volume) <= Math.max(1e-6, volume * 2e-3)) {
          const offsetPoly = openSides.length > 0 ? mirroredFaceWire2D(cad, polyWhole, cx, cz, openSides, keep) : sampledOutline;
          if (offsetPoly) {
            inner = movedOutlineFaces(cad, offsetPoly, -thickness, [JoinType.Intersection], keep);
            if (!inner) {
              if (openSides.length > 0) return null;
              throw new Error(TOO_THICK_MESSAGE);
            }
          }
        }
      }
    }
    if (!inner) {
      const whole = keep(cad.makeFace(outline));
      const again = keep(cad.revolve(half(whole), axis, 2 * Math.PI));
      const near = (a: number) => Math.abs(a - volume) <= Math.max(1e-6, volume * 1e-4);
      if (!near(cad.getVolume(again))) return null;
      // The same volume is no proof: a body that merely trades a boss for a pocket, or lies on its side, matches it. Its
      // overlap with the turned section must be all of it. Its faces are proof enough, and spare the kernel the overlap:
      // two bodies a ten-millionth of a millimetre apart took it a minute.
      if (!round && !near(cad.getVolume(keep(cad.common(aligned, again))))) return null;
      // For open top/bottom, mirror the section across each open plane so the 2D inward offset continues cleanly
      // through the open end with the exact perpendicular wall thickness right up to the opening.
      let offsetWire = outline;
      if (openSides.length > 0 && !mirrored) {
        const exactBox = cad.getBoundingBox(whole, true);
        let extended3D = again;
        if (openSides.includes("top")) {
          extended3D = keep(cad.fuse(extended3D, keep(cad.mirror(again, { x: cx, y: exactBox.ymax, z: cz }, { x: 0, y: 1, z: 0 }))));
        }
        if (openSides.includes("bottom")) {
          extended3D = keep(cad.fuse(extended3D, keep(cad.mirror(again, { x: cx, y: exactBox.ymin, z: cz }, { x: 0, y: 1, z: 0 }))));
        }
        const extSection = keep(cad.sectionPlane(extended3D, { x: cx, y: 0, z: cz }, { x: 0, y: 0, z: 1 }));
        const extEdges = cad.getSubShapes(extSection, "edge").map(keep);
        if (extEdges.length === 0) return null;
        offsetWire = keep(cad.makeWire(extEdges));
      }
      // The section's own curves first, skipping OCCT's 2D offset on B-spline wires (which fails after seconds
      // across all four attempts); where the 2D offset gives up, the section as a fine run of straight pieces.
      inner = mirrored || hasBsplineEdge(cad, offsetWire) ? null : movedOutlineFaces(cad, offsetWire, -thickness, joinTypes, keep);
      if (!inner && round && clean && (mirrored || (round.splined && openSides.length > 0))) {
        // With a spline rounding the kernel can lose a part of the body fused with its mirror image. The clean section is
        // mirrored without it. Other bodies go on to the ways they always took from here.
        const heights = clean.flatMap(({ from, to }) => [from.y, to.y]);
        const onward = mirroredSection(clean, openSides.map((side) => (side === "top" ? Math.max(...heights) : Math.min(...heights))));
        if (onward) {
          offsetWire = keep(cad.makeWire(sectionEdges(cad, round.axis, onward, keep)));
          inner = movedOutlineFaces(cad, offsetWire, -thickness, joinTypes, keep);
        }
      }
      if (!inner) {
        if (mirrored) return null;
        // Fine enough for the wall, and no finer than the body needs: every straight piece is a cone to cut.
        const sampled = polygonWire(cad, offsetWire, deflection, keep);
        // A section the sampling cannot follow (several loops) is no verdict on the wall.
        if (!sampled) return null;
        inner = movedOutlineFaces(cad, sampled, -thickness, [JoinType.Intersection], keep);
        if (!inner) {
          if (openSides.length > 0) return null;
          throw new Error(TOO_THICK_MESSAGE);
        }
      }
    }
    // One cavity for each room the offset section leaves (a waist thinner than two walls parts it).
    let cavities: ShapeHandle | null = null;
    for (const face of inner) {
      const innerHalf = half(face);
      if (!(cad.getSurfaceArea(innerHalf) > 1e-9)) continue;
      const cavity = keep(cad.revolve(innerHalf, axis, 2 * Math.PI));
      cavities = cavities === null ? cavity : keep(cad.fuse(cavities, cavity));
    }
    if (cavities === null) return null;
    if (aligned !== solid && seamAngle !== null) cavities = keep(cad.rotate(cavities, axis, -seamAngle));
    const solidShells = cad.subShapeCount(solid, "shell");
    const result = cad.cut(solid, cavities);
    let handedOn = false;
    try {
      // A wall wider than a narrow place of the body leaves a pit whose rounding runs through the axis: no plain face any more,
      // and no mesh that closes. The wall is too thick then.
      if (mirrored && onlyPlainFaces(cad, solid) && !onlyPlainFaces(cad, result)) return null;
      const openOk = openSides.length === 0 || (cad.subShapeCount(result, "shell") <= solidShells && !openingShut(cad, solid, result, openSides));
      const volumeAfter = shapeIsValid(cad, result) && isClosedSolid(cad, result) && openOk ? cad.getVolume(result) : 0;
      if (volumeAfter > 0 && volumeAfter < volume * (1 - 1e-6)) {
        handedOn = true;
        return result;
      }
      return null;
    } finally {
      if (!handedOn) releaseAll(cad, [result]);
    }
  } catch (error) {
    if (mustSurface(error)) throw error;
    if (error instanceof Error && error.message === TOO_THICK_MESSAGE) throw error;
    return null;
  } finally {
    releaseAll(cad, kept);
  }
}

/** The faces for the wire moved by `distance` outward (negative: inward), checked by their area; null when the kernel
 * cannot. Which way a wire moves depends on how it runs, so the way whose area changes as it should is the one. The
 * moved outline must lie where it should, too: a wire of many small arcs (an STL rebuilt with arcs) came back with
 * arcs of no length in it, its face was "valid" and still bigger than its own area, and every cut with it failed.
 *
 * An outline with a neck thinner than twice the distance comes back moved inward as several wires, one for each
 * room the neck parts: a face each. Moved outward, a slot that closes leaves a wire around what it shut in; that
 * one is a hole in the one face.
 */
function movedOutlineFaces(cad: OcctKernel, wire: ShapeHandle, distance: number, joinTypes: Array<JoinType.Arc | JoinType.Intersection>, keep: (handle: ShapeHandle) => ShapeHandle) {
  const original = keep(cad.makeFace(wire));
  const base = cad.getSurfaceArea(original);
  for (const joinType of joinTypes) {
    for (const sign of [1, -1]) {
      try {
        const offset = keep(cad.offsetWire2D(wire, sign * distance, joinType));
        const pieces = cad.isWire(offset) ? [offset] : cad.getSubShapes(offset, "wire").map(keep);
        if (pieces.length === 0) continue;
        let faces = pieces.map((piece) => keep(cad.makeFace(piece)));
        if (distance > 0 && faces.length > 1) {
          const bySize = faces.map((face) => ({ face, area: cad.getSurfaceArea(face) })).sort((a, b) => b.area - a.area);
          faces = [bySize.slice(1).reduce((whole, inner) => keep(cad.cut(whole, inner.face)), bySize[0].face)];
        }
        const area = faces.reduce((sum, face) => sum + cad.getSurfaceArea(face), 0);
        if (!(area > 1e-9 && (distance > 0 ? area > base + 1e-9 : area < base - 1e-9))) continue;
        // Moved inward, every face lies within the outline; moved outward, the outline lies within the face.
        const shared = faces.reduce((sum, face) => sum + cad.getSurfaceArea(keep(cad.common(original, face))), 0);
        const expected = distance > 0 ? base : area;
        if (Math.abs(shared - expected) <= Math.max(1e-6, expected * 1e-4)) return faces;
      } catch (error) {
        if (mustSurface(error)) throw error;
        // The other way round, or nothing.
      }
    }
  }
  return null;
}

/**
 * The wire as a closed outline of straight pieces, its curves sampled within `deflection`; null when the pieces do
 * not join up. The kernel's 2D offset takes such an outline where it fails on a run of small arcs.
 */
function polygonWire(cad: OcctKernel, wire: ShapeHandle, deflection: number, keep: (handle: ShapeHandle) => ShapeHandle) {
  const data = cad.wireframe(wire, { deflection });
  const groups = Array.from({ length: data.edgeCount }, (_, index) => ({ start: data.edgeGroups[index * 3], count: data.edgeGroups[index * 3 + 1] }));
  // The groups count points or floats; whichever adds up to all of them.
  const byPoint = groups.reduce((sum, group) => sum + group.count, 0) * 3 === data.pointCount;
  type Point = { x: number; y: number; z: number };
  const pieces = groups.map(({ start, count }) => {
    const points: Point[] = [];
    const first = byPoint ? start * 3 : start;
    const floats = byPoint ? count * 3 : count;
    for (let at = first; at + 2 < first + floats; at += 3) points.push({ x: data.points[at], y: data.points[at + 1], z: data.points[at + 2] });
    return points;
  }).filter((points) => points.length >= 2);
  if (pieces.length === 0) return null;
  const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= 1e-3;
  const ring = [...pieces.shift()!];
  while (pieces.length > 0) {
    const last = ring[ring.length - 1];
    const index = pieces.findIndex((piece) => near(piece[0], last) || near(piece[piece.length - 1], last));
    if (index < 0) return null;
    const [piece] = pieces.splice(index, 1);
    ring.push(...(near(piece[0], last) ? piece : [...piece].reverse()).slice(1));
  }
  if (!near(ring[0], ring[ring.length - 1])) return null;
  ring.pop();
  const points = ring.filter((point, index) => index === 0 || Math.hypot(point.x - ring[index - 1].x, point.y - ring[index - 1].y, point.z - ring[index - 1].z) > 1e-6);
  if (points.length < 3) return null;
  return keep(cad.makeWire(points.map((point, index) => keep(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
}

/** Whether a face's normal lies flat everywhere: sampled across its parameter range. */
function standsUpright(cad: OcctKernel, face: ShapeHandle) {
  const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
  for (const s of [0.05, 0.5, 0.95]) {
    for (const t of [0.05, 0.5, 0.95]) {
      const normal = cad.surfaceNormal(face, uMin + (uMax - uMin) * s, vMin + (vMax - vMin) * t);
      const length = Math.hypot(normal.x, normal.y, normal.z) || 1;
      if (Math.abs(normal.y / length) > 1e-4) return false;
    }
  }
  return true;
}

/** Whether a face is flat: analytic plane on the first pass, or also planar B-spline on the fallback pass. */
function isFlatFace(cad: OcctKernel, face: ShapeHandle, allowPlanarBspline: boolean) {
  return allowPlanarBspline ? isPlanarFace(cad, face) : cad.surfaceType(face) === "plane";
}

/** How far a flat side leans from upright: the sine of its tilt, or null when the face is not flat. */
function flatSideLean(cad: OcctKernel, face: ShapeHandle, allowPlanarBspline = false) {
  if (!isFlatFace(cad, face, allowPlanarBspline)) return null;
  const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
  const normal = cad.surfaceNormal(face, (uMin + uMax) / 2, (vMin + vMax) / 2);
  return Math.abs(normal.y) / (Math.hypot(normal.x, normal.y, normal.z) || 1);
}

/**
 * How far the top of a leaning side may stand from its bottom, at most, for the body to be hollowed through its
 * bottom outline all the same: a hair against the wall. The wall is then that much thinner or thicker at the top.
 */
const MAX_LEAN_DRIFT = 0.1;

/** Sampled outlines run within this of the curves they stand for. */
const OUTLINE_DEFLECTION = 0.01;

/**
 * Hollows an upright prism - flat at its bottom and top, every side standing straight - through its outline: the
 * bottom face's outline moved inward by the wall (its holes outward) and pushed up into the cavity, which is cut
 * from the prism. The kernel's thick solid cannot take a wall that makes faces of the side vanish, and on some
 * outlines it does not come back at all (Making Layers, mail 08.11.2026: a box with an oval on it, cut off at the
 * box's side, exported as an STL and imported again; as straight pieces the thick solid failed from a 1.5 mm wall
 * on, rebuilt with arcs it never finished). The 2D offset lets pieces vanish as it should. The walls are the ones the
 * thick solid builds for such a body: the inside corners upright as rounded or as sharp as asked, where walls meet
 * the floor sharp. The outline is moved as it is first; where the kernel cannot move it cleanly, as straight pieces
 * within 0.01 mm of it. Only for openings at the top and the bottom. Undefined when the body is no upright prism or
 * the openings are on its sides, null when it is one but its outline cannot be moved.
 *
 * An STL whose top and bottom outlines were sampled apart (Discussion #1615: a flat figure, 470 points on top and 414
 * below) has sides of single triangles, each leaning a little, up to 0.4 degrees; the thick solid gives up on them
 * at any wall. Flat sides that lean so little that the top of the body stands at most MAX_LEAN_DRIFT (and a quarter
 * of the wall) off its bottom count as upright: the cavity follows the bottom outline and is cut from the body as it
 * is, so the outside stays.
 */
function shellByOutline(cad: OcctKernel, solid: ShapeHandle, thickness: number, openings: ShellOpenings, edges: ShellEdges, allowPlanarBspline = false): ShapeHandle | null | undefined {
  const sides = shellOpenSides(openings);
  if (sides.some((side) => side !== "top" && side !== "bottom")) return undefined;
  if (cad.subShapeCount(solid, "face") > 800) return undefined;
  const made: ShapeHandle[] = [];
  const keep = (handle: ShapeHandle) => {
    made.push(handle);
    return handle;
  };
  try {
    const bounds = cad.getBoundingBox(solid, false);
    const flat = Math.max(1e-4, (bounds.ymax - bounds.ymin) * 1e-5);
    const faces = cad.getSubShapes(solid, "face");
    // One by one: spread, a mesh body's faces overflowed the call stack (Antigravity round 34).
    for (const face of faces) made.push(face);
    const bottoms: ShapeHandle[] = [];
    // The sine of the steepest lean of a flat side that does not stand quite upright (#1615).
    let lean = 0;
    for (const face of faces) {
      // Only of a flat face is the middle asked: of a free wall it takes the kernel up to a minute (after #3296).
      const center = isFlatFace(cad, face, allowPlanarBspline) ? cad.getSurfaceCenterOfMass(face) : null;
      const normal = center && orientedFaceNormal(cad, face, center);
      if (center && normal && Math.abs(normal.y) > 0.999) {
        if (normal.y < 0 && Math.abs(center.y - bounds.ymin) <= flat) bottoms.push(face);
        else if (!(normal.y > 0 && Math.abs(center.y - bounds.ymax) <= flat)) return undefined;
        continue;
      }
      // Every other face stands upright everywhere, not only at its middle (a bulging vase side is
      // upright at its widest), and runs from the bottom to the top: the body is one layer.
      if (!standsUpright(cad, face)) {
        const sideLean = flatSideLean(cad, face, allowPlanarBspline);
        if (sideLean === null) return undefined;
        lean = Math.max(lean, sideLean);
      }
      const box = cad.getBoundingBox(face, false);
      if (box.ymin > bounds.ymin + flat || box.ymax < bounds.ymax - flat) return undefined;
    }
    if (bottoms.length !== 1) return undefined;
    if (lean > 0) {
      const drift = ((bounds.ymax - bounds.ymin) * lean) / Math.sqrt(Math.max(1e-12, 1 - lean * lean));
      if (drift > Math.min(MAX_LEAN_DRIFT, thickness / 4)) return undefined;
    }
    // A leaning body is cut as it is, never rebuilt from its bottom: that would stand its sides up.
    return hollowedThroughOutline(cad, solid, bottoms[0], bounds, thickness, sides, edges, made, keep, lean === 0);
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, made);
  }
}

/**
 * A body standing straight up to a top cut off at an angle (Discussion #1544), with that top open: its outline,
 * taken across halfway up, moved inward by the wall and pushed from the floor up through the sloping top, cut from
 * the body. The kernel's thick solid and the offsets cannot take the round where a rounded box's walls meet its
 * sloping top; they gave the body back untouched or did not finish at all. Undefined when the walls do not stand
 * straight between the floor and the lowest point of the opening, null when the outline cannot be moved.
 */
function shellBelowSlopedTop(cad: OcctKernel, solid: ShapeHandle, thickness: number, open: ShapeHandle[], edges: ShellEdges, allowPlanarBspline = false): ShapeHandle | null | undefined {
  const made: ShapeHandle[] = [];
  const keep = (handle: ShapeHandle) => {
    made.push(handle);
    return handle;
  };
  try {
    const bounds = cad.getBoundingBox(solid, false);
    const flat = Math.max(1e-4, (bounds.ymax - bounds.ymin) * 1e-5);
    const openLow = Math.min(...open.map((face) => cad.getBoundingBox(face, false).ymin));
    const floor = bounds.ymin + thickness;
    if (!(openLow - floor > thickness)) return undefined;
    // The cavity floor sits level at bounds.ymin + thickness, so the body must stand on a flat horizontal bottom (#3043).
    const solidFaces = cad.getSubShapes(solid, "face");
    for (const face of solidFaces) made.push(face);
    const hasFlatBottom = solidFaces.some((face) => {
      if (!isFlatFace(cad, face, allowPlanarBspline)) return false;
      const center = cad.getSurfaceCenterOfMass(face);
      return Math.abs(center.y - bounds.ymin) <= flat && orientedFaceNormal(cad, face, center).y < -0.999;
    });
    if (!hasFlatBottom) return undefined;
    // The body cut across at a height: the face its slice lies on there, looking down.
    const across = (height: number) => {
      const slab = keep(cad.translate(keep(cad.makeBox(bounds.xmax - bounds.xmin + 2, 0.01, bounds.zmax - bounds.zmin + 2)), bounds.xmin - 1, height, bounds.zmin - 1));
      const faces = cad.getSubShapes(keep(cad.common(solid, slab)), "face");
      for (const face of faces) made.push(face);
      const below = faces.filter((face) => {
        if (!isFlatFace(cad, face, allowPlanarBspline)) return false;
        const center = cad.getSurfaceCenterOfMass(face);
        return Math.abs(center.y - height) <= flat && orientedFaceNormal(cad, face, center).y < -0.999;
      });
      return below.length === 1 ? below[0] : null;
    };
    const lower = floor + (openLow - floor) * 0.25;
    const middle = floor + (openLow - floor) * 0.5;
    const upper = floor + (openLow - floor) * 0.75;
    const low = across(lower);
    const high = across(upper);
    if (!low || !high) return undefined;
    // Straight upright walls: the same outline stacked directly above itself, not tilted, sheared, twisted, or bulging (#3043).
    const lowArea = cad.getSurfaceArea(low);
    const lowCenter = cad.getSurfaceCenterOfMass(low);
    const centerSlack = Math.max(flat, Math.sqrt(lowArea) * 1e-4);
    const matchesLow = (slice: ShapeHandle, height: number) => {
      if (!(Math.abs(cad.getSurfaceArea(slice) - lowArea) <= lowArea * 1e-4)) return false;
      const center = cad.getSurfaceCenterOfMass(slice);
      if (Math.hypot(center.x - lowCenter.x, center.z - lowCenter.z) > centerSlack) return false;
      const lifted = keep(cad.translate(low, 0, height - lower, 0));
      const shared = orNull(() => cad.getSurfaceArea(keep(cad.common(lifted, slice)))) ?? 0;
      return Math.abs(shared - lowArea) <= lowArea * 1e-4;
    };
    if (!matchesLow(high, upper)) return undefined;
    const mid = across(middle);
    if (!mid || !matchesLow(mid, middle)) return undefined;
    const bottom = keep(cad.translate(low, 0, bounds.ymin - lower, 0));
    return hollowedThroughOutline(cad, solid, bottom, bounds, thickness, ["top"], edges, made, keep, false);
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, made);
  }
}

/**
 * Whether the few hundredths left inside an outline moved inward by the wall are room, not splinters: whether a point
 * near their corners lies further than the wall from the outline itself. The corners alone do not tell: straight pieces
 * lie beside their curve, and the room between them as well.
 */
function narrowRoom(cad: OcctKernel, outline: ShapeHandle, inside: readonly ShapeHandle[], thickness: number, keep: (handle: ShapeHandle) => ShapeHandle) {
  const away = (x: number, y: number, z: number) => {
    const point = cad.makeVertex(x, y, z);
    try {
      return cad.distanceBetween(point, outline);
    } finally {
      cad.release(point);
    }
  };
  const corners = inside.flatMap((face) => cad.getSubShapes(face, "vertex").map((vertex) => cad.vertexPosition(keep(vertex))))
    .map(({ x, y, z }) => ({ x, y, z, far: away(x, y, z) }))
    .sort((a, b) => b.far - a.far);
  return corners.slice(0, 8).some(({ x, y, z, far }) => {
    for (let step = OUTLINE_DEFLECTION, rounds = 0; far <= thickness + 1e-5; rounds += 1) {
      if (step < 1e-6 || rounds === 60) return false;
      const next = Array.from({ length: 8 }, (_, k) => {
        const at = { x: x + step * Math.cos((k * Math.PI) / 4), z: z + step * Math.sin((k * Math.PI) / 4) };
        return { ...at, far: away(at.x, y, at.z) };
      }).reduce((best, point) => (point.far > best.far ? point : best));
      if (next.far > far + 1e-7) ({ x, z, far } = next);
      else step /= 2;
    }
    return true;
  });
}

/**
 * The cavity of shellByOutline: `bottom`'s outline moved inward by the wall (its holes outward), pushed up from the
 * floor (or from below a bottom left open) to under the top (or above a top left open), cut from the body. With
 * `rebuildPrism` the bottom pushed up stands in for a body the cut does not take. The result is taken out of `made`.
 */
function hollowedThroughOutline(
  cad: OcctKernel,
  solid: ShapeHandle,
  bottom: ShapeHandle,
  bounds: BoundingBox,
  thickness: number,
  sides: ShellSide[],
  edges: ShellEdges,
  made: ShapeHandle[],
  keep: (handle: ShapeHandle) => ShapeHandle,
  rebuildPrism: boolean,
): ShapeHandle | null {
  const flat = Math.max(1e-4, (bounds.ymax - bounds.ymin) * 1e-5);
  const wires = cad.getSubShapes(bottom, "wire");
  made.push(...wires);
  const outlines = wires
    .map((wire) => ({ wire, area: cad.getSurfaceArea(keep(cad.makeFace(wire))) }))
    .sort((a, b) => b.area - a.area);
  // Sharp joins first where they are asked for; an outline of many short pieces can defeat them in 2D too, and
  // rounded joins only touch the corners that point into the cavity, so they are the way out.
  const joinTypes: Array<JoinType.Arc | JoinType.Intersection> = edges === "sharp" ? [JoinType.Intersection, JoinType.Arc] : [JoinType.Arc, JoinType.Intersection];
  const low = sides.includes("bottom") ? bounds.ymin - 1 : bounds.ymin + thickness;
  const high = sides.includes("top") ? bounds.ymax + 1 : bounds.ymax - thickness;
  if (high - low <= flat) return null;
  const pushedUp = (face: ShapeHandle) => keep(cad.extrude(keep(cad.translate(face, 0, low - bounds.ymin, 0)), 0, high - low, 0));
  // The outline is moved as it is; where the kernel cannot move it cleanly, as straight pieces. Then the body the
  // cavity is cut from is that outline pushed up too: a prism of arcs and a cavity of straight pieces did not cut.
  const polygons = new Map<ShapeHandle, ShapeHandle | null>();
  const polygonOf = (wire: ShapeHandle) => {
    if (!polygons.has(wire)) polygons.set(wire, polygonWire(cad, wire, OUTLINE_DEFLECTION, keep));
    return polygons.get(wire) ?? null;
  };
  const build = (asPolygon: boolean) => {
    const wireOf = (wire: ShapeHandle) => (asPolygon ? polygonOf(wire) : wire);
    const outer = wireOf(outlines[0].wire);
    const inside = outer ? movedOutlineFaces(cad, outer, -thickness, joinTypes, keep) : null;
    if (!inside) return null;
    // One cavity for each room a neck thinner than two walls parts the outline into.
    let cavities = inside.map(pushedUp);
    for (const { wire } of outlines.slice(1)) {
      const hole = wireOf(wire);
      const around = hole ? movedOutlineFaces(cad, hole, thickness, joinTypes, keep) : null;
      if (!around) return null;
      const blocks = around.map(pushedUp);
      cavities = cavities.map((cavity) => blocks.reduce((rest, block) => keep(cad.cut(rest, block)), cavity));
    }
    // The prism to cut from: the body itself, then its bottom face (or its outline as straight pieces, with the
    // holes taken out) pushed up again, built the same way as the cavity.
    // A body that is no prism (its top cut at an angle) is only ever the body itself.
    const base = asPolygon
      ? outlines.slice(1).reduce((face, { wire }) => keep(cad.cut(face, keep(cad.makeFace(polygonOf(wire)!)))), keep(cad.makeFace(outer!)))
      : bottom;
    const rebuilt = rebuildPrism ? [keep(cad.extrude(base, 0, bounds.ymax - bounds.ymin, 0))] : [];
    const prisms = asPolygon ? (rebuildPrism ? rebuilt : [solid]) : [solid, ...rebuilt];
    // Where the walls round the outline and round a hole leave no room, the cavity is nothing, and a body pushed up again
    // passes for hollowed by its own small difference. Straight pieces lie up to OUTLINE_DEFLECTION beside their curve,
    // and leave splinters up to that wide. The wall is too thick then.
    const cavityVolume = cavities.reduce((sum, cavity) => sum + cad.getVolume(cavity), 0);
    const bent = asPolygon && Math.abs(cad.getVolume(prisms[0]) - cad.getVolume(solid)) > cad.getVolume(solid) * 1e-6;
    const upright = cavities.reduce((sum, cavity) => sum + cad.getSurfaceArea(cavity), 0) - (2 * cavityVolume) / (high - low);
    if (!(2 * cavityVolume > upright * OUTLINE_DEFLECTION)) {
      if (outlines.length > 1 && (bent || !(2 * cavityVolume > upright * 1e-6))) return null;
      // Without a hole a cavity as narrow as that may be a right one, the pin left in a cylinder.
      if (outlines.length === 1 && !narrowRoom(cad, outlines[0].wire, inside, thickness, keep)) return null;
    }
    // What a cavity standing upright in the body takes away.
    const taken = (cavityVolume * (Math.min(high, bounds.ymax) - Math.max(low, bounds.ymin))) / (high - low);
    for (const prism of prisms) {
      // The cut comes back as a compound around the one solid; the hollowed body is that solid. Open at both ends,
      // nothing joins the wall round the outline to the walls round its holes (a letter with a counter), nor the two
      // sides of a neck: then one wall for the outline and one for each hole is the hollowed body (Discussion #2591).
      const cut = cavities.reduce((body, cavity) => keep(cad.cut(body, cavity)), prism);
      const solids = cad.getSubShapes(cut, "solid");
      made.push(...solids);
      const parted = solids.length > 1 && sides.includes("top") && sides.includes("bottom") && solids.length <= outlines.length;
      if (solids.length !== 1 && !parted) continue;
      // With a moved wall both are measured by their meshes: each volume takes the kernel up to a minute (after #3296).
      const lost = !parted && hasMovedFace(cad, prism) && shapeIsValid(cad, solids[0]) ? heldApart(cad, prism, solids[0]) : null;
      if (lost && lost.by > lost.unsure && Math.abs(lost.by - taken) <= taken * 1e-4 + lost.unsure) return solids[0];
      const whole = solids.every((part) => shapeIsValid(cad, part) && cad.getVolume(part) > 0);
      const volume = whole ? solids.reduce((sum, part) => sum + cad.getVolume(part), 0) : 0;
      // "Valid" all the same: a tube from a coarse file, open at the top, that kept most of its cavity filled.
      if (rebuildPrism && Math.abs(cad.getVolume(prism) - taken - volume) > cad.getVolume(prism) * 1e-4) continue;
      if (volume > 0 && volume < cad.getVolume(solid) * (1 - 1e-6)) return parted ? cad.makeCompound(solids) : solids[0];
    }
    return null;
  };
  const tried = (asPolygon: boolean) => {
    try {
      return build(asPolygon);
    } catch (error) {
      if (mustSurface(error)) throw error;
      return null;
    }
  };
  const result = tried(false) ?? tried(true);
  if (!result) return null;
  // A compound of separate walls is not one of the pieces noted to let go of.
  const kept = made.indexOf(result);
  if (kept >= 0) made.splice(kept, 1);
  return result;
}

/** A face smaller than this has no area worth the name; the kernel's own tolerance is far below it. */
const ZERO_AREA_FACE = 1e-4;
/** A face whose area is under this share of the square of its own length is a sliver. */
const SLIVER_RATIO = 1e-3;

/** Whether a moved face is surely too wide for a sliver, by its mesh: its exact area takes the kernel seconds (after #3296). */
function clearlyNoSliver(cad: OcctKernel, face: ShapeHandle) {
  const copy = cad.copy(face);
  try {
    const { positions: p, indices } = cad.tessellate(copy, { linearDeflection: 0.1, angularDeflection: 0.5 });
    let area = 0;
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
      const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
      const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    const loose = cad.getBoundingBox(face, { precise: false });
    const lengthSquared = (loose.xmax - loose.xmin) ** 2 + (loose.ymax - loose.ymin) ** 2 + (loose.zmax - loose.zmin) ** 2;
    return area > 2 * ZERO_AREA_FACE && area > 2 * lengthSquared * SLIVER_RATIO;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, [copy]);
  }
}

/**
 * A copy of the body without its sliver faces, or null when it has none (or they cannot be taken
 * out cleanly). A mesh whose pieces overlapped a little comes out of the conversion with a flat
 * face as long as a finger and thinner than a hair; every other face of the body is fine and still
 * the kernel cannot hollow it (forum 618422: an imported drawing of a house, 0.00 mm2 on a face
 * 8 mm long).
 */
function withoutSliverFaces(cad: OcctKernel, solid: ShapeHandle): ShapeHandle | null {
  const faces = cad.getSubShapes(solid, "face");
  try {
    const slivers = faces.filter((face) => {
      if (cad.surfaceType(face) === "offset" && clearlyNoSliver(cad, face)) return false;
      const area = cad.getSurfaceArea(face);
      if (area < ZERO_AREA_FACE) return true;
      // Loose box always contains the precise box, so faces well above SLIVER_RATIO skip precise extremum search.
      const loose = cad.getBoundingBox(face, { precise: false });
      const looseLengthSq = (loose.xmax - loose.xmin) ** 2 + (loose.ymax - loose.ymin) ** 2 + (loose.zmax - loose.zmin) ** 2;
      if (area >= looseLengthSq * SLIVER_RATIO) return false;
      const box = cad.getBoundingBox(face, false);
      const lengthSquared = (box.xmax - box.xmin) ** 2 + (box.ymax - box.ymin) ** 2 + (box.zmax - box.zmin) ** 2;
      return area < lengthSquared * SLIVER_RATIO;
    });
    if (slivers.length === 0) return null;
    let cleaned: ShapeHandle | null = null;
    let handedOn = false;
    try {
      cleaned = cad.defeature(solid, slivers, 1e-4);
      if (cad.isSolid(cleaned) && shapeIsValid(cad, cleaned)) {
        handedOn = true;
        return cleaned;
      }
    } catch (error) {
      if (mustSurface(error)) throw error;
      // The body stays as it is; hollowing it may fail as before.
    } finally {
      if (cleaned !== null && !handedOn) releaseAll(cad, [cleaned]);
    }
    return null;
  } finally {
    releaseAll(cad, faces);
  }
}

/** The plain round core of a threaded rod or screw (#1687): its radius and height in the thread's own frame (axis on y,
 * bottom at y = 0), and the transform that places that frame, as for the thread itself. `bottom` is where the core
 * begins when not at y = 0: above the drive in a screw's head, which the cavity must not break into. */
export type ThreadShellCore = { radius: number; height: number; bottom?: number; transform?: number[] };

/**
 * The plain core of a body that is one threaded rod or screw, straight and solid (#1687): as wide as the root of the
 * thread, and narrower where a chamfer at an end cuts deeper, so the core stays inside it. A nut, a bore, a tapered
 * thread or anything with other parts goes the usual way.
 */
export function threadShellCoreOf(parts: readonly CadModifierMeshPart[]): ThreadShellCore | null {
  if (parts.length !== 1) return null;
  const [part] = parts;
  const thread = part.thread;
  if (!thread || part.hole || thread.taper || (thread.role !== "rod" && thread.role !== "screw")) return null;
  const radius = Math.min(
    thread.minor,
    thread.chamfer > 0 ? thread.major - thread.chamfer : Infinity,
    thread.chamferBottom && thread.chamferLow > 0 ? thread.major - thread.chamferLow : Infinity,
  );
  // A screw's drive (hex socket, Torx, cross, slot) is sunk into the head's free face at y = 0: the core begins at its
  // floor. From y = 0 the cavity of a closed screw broke into the drive, an open top left no floor under it, and an
  // open bottom took the drive's walls away.
  const bottom = thread.role === "screw" && thread.head && thread.head.socketDepth > 0 ? thread.head.socketDepth : 0;
  if (!(radius > 0) || !(thread.height - bottom > 0)) return null;
  return { radius, ...(bottom > 0 ? { bottom } : {}), height: thread.height, ...(thread.transform ? { transform: thread.transform } : {}) };
}

type FrameShell = Extract<NonNullable<CadModifierMeshPart["enclosure"]>, { kind: "pictureFrame" }>;

/**
 * An open moulding is two nested channels. Above the rabbet the channel reaches inward to the sight opening.
 * Cutting them together keeps the full wall at that step and avoids offsetting the curved front in 3D.
 */
export function shellFrame(cad: OcctKernel, solid: ShapeHandle, frame: FrameShell, wall: number, openings: ShellOpenings) {
  const sides = shellOpenSides(openings);
  const m = frame.transform;
  if (sides.length !== 1 || sides[0] !== "top" || (m && Math.abs(m[5] - 1) > 1e-8)) throw new Error(CANNOT_HOLLOW_MESSAGE);
  const { width, depth, height, settings } = frame.fields;
  const d = pictureFrameDims(settings);
  const x = width / 2, z = depth / 2;
  const sx = width / d.outerWidth, sz = depth / d.outerHeight;
  const inside = d.faceWidth - d.lipU;
  const s = normalizePictureFrameSettings(settings);
  const face = pictureFrameCrossSection(s, d, pictureFrameAcrossSamples(s, d), d.faceWidth).slice(2, -2);
  const levels = face.map((p) => p[1]);
  const sy = height / Math.max(...levels);
  const floor = wall + d.rabbet * sy;
  if (2 * wall >= inside * Math.min(sx, sz) || floor >= Math.min(...levels) * sy) {
    throw new Error(TOO_THICK_MESSAGE);
  }
  const made: ShapeHandle[] = [];
  const keep = (id: ShapeHandle) => (made.push(id), id);
  const box = (a: number, b: number, y: number, top: number) =>
    keep(cad.makeBoxFromCorners({ x: -a, y, z: -b }, { x: a, y: top, z: b }));
  try {
    const outer = box(x - wall, z - wall, wall, height + 1);
    const lower = box(x - inside * sx + wall, z - inside * sz + wall, -1, floor);
    const upper = box(x - d.faceWidth * sx + wall, z - d.faceWidth * sz + wall, -1, height + 2);
    const cavity = keep(cad.cut(keep(cad.cut(outer, lower)), upper));
    const placed = applyCadTransform(cad, cavity, m);
    if (placed !== cavity) made.push(placed);
    return cad.cut(solid, placed);
  } finally {
    releaseAll(cad, made);
  }
}

export type PulleyShellPlan = { kind: "frame"; frame: FrameShell } | { kind: "core"; core: ThreadShellCore } | { kind: "refuse" };

/**
 * Hollowing plan for a lone GT2 timing pulley: OCCT's thick solid hangs (>10 s) over the stacked
 * flanges, hub, and 20-tooth band. A pulley that already has a through-bore or bearing seat is
 * refused immediately; a solid pulley without a bore is hollowed through its cylindrical inner core,
 * as threaded rods are (#1687).
 */
export function pulleyShellPlanOf(parts: readonly CadModifierMeshPart[]): PulleyShellPlan | null {
  if (parts.length !== 1) return null;
  const [part] = parts;
  if (!part.hole && part.enclosure?.kind === "pictureFrame") {
    const s = normalizePictureFrameSettings(part.enclosure.fields.settings);
    if (s.pictures !== "single" || s.hangers !== "none" || s.turnButtons !== "none" || s.outline !== "rect") return { kind: "refuse" };
    if (s.profile === "flat" && s.edgeBreak === 0) return null;
    return { kind: "frame", frame: part.enclosure };
  }
  // A facade is a collection of narrow bars, ledges and panes. Offsetting all its relief faces can hang.
  if (!part.hole && part.enclosure?.kind === "archPart" && part.enclosure.fields.prisms.length > 1) return { kind: "refuse" };
  if (!part.hole && part.enclosure?.kind === "patties" && !pattiesCanHollow(part.enclosure.fields)) return { kind: "refuse" };
  // A grating platform, a caged ladder or a lattice tower is bars, rails and hoops: there is nothing to hollow, and the kernel would
  // spend seconds finding that out (twelfth pass).
  if (!part.hole && (part.enclosure?.kind === "gratingPlatform" || part.enclosure?.kind === "cagedLadder" || part.enclosure?.kind === "latticeTower" || part.enclosure?.kind === "panelScale" || part.enclosure?.kind === "tyre" || part.enclosure?.kind === "rim")) return { kind: "refuse" };
  // A slot back is a plate hardly thicker than its slots are deep: the kernel finds no wall that clears them, after
  // seconds of trying, so the editor says so at once. The slot peg is a ring round its screw hole, under 5 mm thick
  // at its neck, with no room for a cavity either. The snap peg is a thin spring, and a hook with its snap lock has
  // cuts half a millimetre wide through its plate.
  if (!part.hole && part.enclosure?.kind === "skadis" && ("part" in part.enclosure.fields || part.enclosure.fields.lock)) return { kind: "refuse" };
  const profile = part.profile;
  const pulley = profile?.pulley;
  if (!profile || !pulley || part.hole) return null;
  if (pulley.boreRadius > 0 || pulley.bearing) return { kind: "refuse" };
  const loop = profile.loops[0];
  if (!loop) return { kind: "refuse" };
  let minRadius = Math.hypot(loop.x, loop.z);
  for (const seg of loop.segments) {
    minRadius = Math.min(minRadius, Math.hypot(seg.x, seg.z));
    if (seg.kind === "arc") {
      const mid = (seg.start + seg.end) / 2;
      minRadius = Math.min(minRadius, Math.hypot(seg.cx + seg.rx * Math.cos(mid), seg.cz + seg.rz * Math.sin(mid)));
    }
  }
  for (const disc of pulley.discs) {
    minRadius = Math.min(minRadius, disc.radius);
  }
  if (!(minRadius > 0) || !(profile.height > 0)) return { kind: "refuse" };
  return {
    kind: "core",
    core: {
      radius: minRadius,
      height: profile.height,
      ...(profile.transform ? { transform: profile.transform } : {}),
    },
  };
}

const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
/** How far the core reaches past the thread's ends, so an open end of the cavity goes cleanly through them. */
const CORE_OVERHANG = 0.001;

/**
 * Hollows a threaded rod or screw through its plain core (#1687). The thick solid over the helical flanks of a
 * thread ran past the worker's time limit, even for a short rod. The cavity of a hollowed cylinder of the core's
 * size, with the same wall and open sides, is cut out of the thread instead: the outside stays as it is, and the wall
 * is the thickness asked for at the root of the thread, where it is thinnest. The core reaches a hair past both ends,
 * so an open end cuts through cleanly; a closed end keeps its wall less that hair.
 */
export function shellThreadByCore(cad: OcctKernel, solid: ShapeHandle, core: ThreadShellCore, thickness: number, openings: ShellOpenings, edges: ShellEdges = "round") {
  const owned: ShapeHandle[] = [];
  const own = (shape: ShapeHandle) => {
    owned.push(shape);
    return shape;
  };
  try {
    const bottom = core.bottom ?? 0;
    const span = core.height - bottom;
    if (!(span > 0)) throw new Error(CANNOT_HOLLOW_MESSAGE);
    const upright = own(cad.transform(own(cad.makeCylinder(core.radius, span + 2 * CORE_OVERHANG)), Z_TO_Y_UP));
    const local = own(cad.translate(upright, 0, bottom - CORE_OVERHANG, 0));
    const placed = applyCadTransform(cad, local, core.transform);
    if (placed !== local) own(placed);
    const hollowCore = own(shellSolid(cad, placed, thickness, openings, edges));
    const cavity = own(cad.cut(placed, hollowCore));
    const result = cad.cut(solid, cavity);
    let handedOn = false;
    try {
      const volume = shapeIsValid(cad, result) ? cad.getVolume(result) : 0;
      if (!(volume > 0 && volume < cad.getVolume(solid) * (1 - 1e-6))) {
        throw new Error(CANNOT_HOLLOW_MESSAGE);
      }
      handedOn = true;
      return result;
    } finally {
      if (!handedOn) releaseAll(cad, [result]);
    }
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * Hollows a transition with its inside worked out from its own wall (loftShellCavity): the inside, cut off a wall's
 * thickness before each closed end, is cut out of the body. Null for an opening in a side, or where no closed body
 * with the whole inside taken out comes of it: hollowed as any body then.
 */
export function shellLoftByCavity(cad: OcctKernel, solid: ShapeHandle, inside: CadModifierProfilePart, thickness: number, openings: ShellOpenings): ShapeHandle | null {
  const open = shellOpenSides(openings);
  if (open.some((side) => side !== "top" && side !== "bottom")) return null;
  const owned: ShapeHandle[] = [];
  const own = (shape: ShapeHandle) => {
    owned.push(shape);
    return shape;
  };
  try {
    const local = own(profileExtrusionSolid(cad, inside));
    let cavity = applyCadTransform(cad, local, inside.transform);
    if (cavity !== local) own(cavity);
    const box = cad.getBoundingBox(solid, false);
    const floor = open.includes("bottom") ? box.ymin - 1 : box.ymin + thickness;
    const ceiling = open.includes("top") ? box.ymax + 1 : box.ymax - thickness;
    if (ceiling - floor < 1e-3) return null;
    if (!open.includes("top") || !open.includes("bottom")) {
      const reach = Math.max(box.xmax - box.xmin, box.zmax - box.zmin) + 2;
      const slab = own(cad.makeBox(reach * 2, ceiling - floor, reach * 2));
      cavity = own(cad.common(cavity, own(cad.translate(slab, (box.xmin + box.xmax) / 2 - reach, floor, (box.zmin + box.zmax) / 2 - reach))));
    }
    const cavityVolume = cad.getVolume(cavity);
    const bodyVolume = cad.getVolume(solid);
    const result = own(cad.cut(solid, cavity));
    const parts = cad.isSolid(result) ? [result] : cad.getSubShapes(result, "solid").map(own);
    if (parts.length !== 1 || !shapeIsValid(cad, parts[0])) return null;
    // The whole inside has to have come out: where it left the body, a wall is missing.
    if (!(cavityVolume > 0) || Math.abs(bodyVolume - cavityVolume - cad.getVolume(parts[0])) > bodyVolume * 1e-5) return null;
    return cad.copy(parts[0]);
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * Hollows a solid with a pre-built closed cavity moved inward by `thickness`: closed when no sides are open, or opened
 * through each requested flat face by extruding the matching planar face of the cavity (at depth `thickness` along the
 * face normal) out through the opening (as shellByOpenedCavity does, #2172). Returns null when the cavity cannot be
 * built or opened cleanly so the caller can fall back to `shellSolid`; throws directly when the wall cannot fit the
 * body's box or a requested side has no flat face.
 */
export function shellSolidWithCavity(
  cad: OcctKernel,
  solid: ShapeHandle,
  buildCavity: () => ShapeHandle | null,
  thickness: number,
  openings: ShellOpenings,
): ShapeHandle | null {
  const openSides = shellOpenSides(openings);
  if (wallTooThickForBox(cad.getBoundingBox(solid, false), thickness, openSides)) {
    throw new Error(TOO_THICK_MESSAGE);
  }
  const faces = cad.getSubShapes(solid, "face");
  const owned: ShapeHandle[] = [...faces];
  const own = (handle: ShapeHandle) => {
    owned.push(handle);
    return handle;
  };
  try {
    const bySide = shellOpeningFacesBySide(cad, solid, faces, openings);
    const open = [...bySide.values()].flat();
    const missing = [...bySide.entries()].find(([, sideFaces]) => sideFaces.length === 0)?.[0];
    if (missing && (Array.isArray(openings) || open.length === 0)) {
      throw new Error(`This body has no flat ${missing} face to leave open`);
    }
    const cavity = buildCavity();
    if (cavity === null) return null;
    own(cavity);
    let cutter = cavity;
    if (open.length > 0) {
      const lids = cad.getSubShapes(cavity, "face").map(own);
      const slack = Math.max(1e-4, thickness * 1e-3);
      const reach = thickness * 2 + 1e-3;
      const parts: ShapeHandle[] = [cavity];
      for (const face of open) {
        const middle = cad.getSurfaceCenterOfMass(face);
        const normal = orientedFaceNormal(cad, face, middle);
        const below = lids.filter((lid) => {
          if (!isPlanarFace(cad, lid)) return false;
          const at = cad.getSurfaceCenterOfMass(lid);
          const facing = orientedFaceNormal(cad, lid, at);
          if (facing.x * normal.x + facing.y * normal.y + facing.z * normal.z < 0.999) return false;
          const depth = (middle.x - at.x) * normal.x + (middle.y - at.y) * normal.y + (middle.z - at.z) * normal.z;
          return Math.abs(depth - thickness) <= slack;
        });
        if (below.length === 0) return null;
        for (const lid of below) {
          parts.push(own(cad.extrude(lid, normal.x * reach, normal.y * reach, normal.z * reach)));
        }
      }
      cutter = own(cad.fuseAll(parts));
    }
    const solidVolume = cad.getVolume(solid);
    const solidShells = cad.subShapeCount(solid, "shell");
    const cut = own(cad.cut(solid, cutter));
    const solids = cad.isSolid(cut) ? [cut] : cad.getSubShapes(cut, "solid").map(own);
    const maxWires = open.reduce((most, face) => Math.max(most, cad.subShapeCount(face, "wire")), 1);
    const parted = solids.length > 1 && openSides.includes("top") && openSides.includes("bottom") && solids.length <= maxWires;
    if (solids.length !== 1 && !parted) return null;
    if (!solids.every((part) => shapeIsValid(cad, part) && cad.getVolume(part) > 0)) return null;
    const volume = solids.reduce((sum, part) => sum + cad.getVolume(part), 0);
    if (!(volume > 0 && volume < solidVolume * (1 - 1e-6))) return null;
    if (open.length === 0) {
      const cavityVolume = cad.getVolume(cavity);
      if (!(cavityVolume > 0) || Math.abs(solidVolume - cavityVolume - volume) > solidVolume * 1e-5) return null;
    } else {
      const activeSides = [...bySide.entries()].filter(([, sideFaces]) => sideFaces.length > 0).map(([side]) => side);
      if ((!parted && cad.subShapeCount(cut, "shell") > solidShells) || openingShut(cad, solid, cut, activeSides)) return null;
    }
    if (solids.length === 1 && skinOf(cad, solid, solids[0]) === "broken") return null;
    return parted ? cad.makeCompound(solids) : cad.copy(solids[0]);
  } catch (error) {
    if (mustSurface(error)) throw error;
    if (error instanceof Error && (error.message === TOO_THICK_MESSAGE || error.message.startsWith("This body"))) throw error;
    return null;
  } finally {
    releaseAll(cad, owned);
  }
}

export function shellSolid(cad: OcctKernel, solid: ShapeHandle, thickness: number, openings: ShellOpenings, edges: ShellEdges = "round", options?: ShellSolidOptions) {
  // No body is thicker anywhere than its box. Across an axis closed at both ends two walls must leave room for the
  // cavity, across one open at one end one wall must: past that the wall is too thick whatever the kernel hands back.
  // At a wall as thick as a cylinder's radius the outline was hollowed as a faceted prism with a pinhole, and past
  // it the kernel's thick solid turned the wall inside out through the axis and called the result valid.
  if (wallTooThickForBox(cad.getBoundingBox(solid, false), thickness, shellOpenSides(openings))) {
    throw new Error(TOO_THICK_MESSAGE);
  }
  // An upright prism goes through its outline as it is, slivers and all: the 2D offset lets them vanish. Taking
  // them off first took 7 s on the figure of Discussion #1615 and left one side a thousandth of a millimetre short
  // of the top, so the body no longer counted as one layer and went to the thick solid, which gave up after a minute.
  const outlined = shellByOutline(cad, solid, thickness, openings, edges);
  if (outlined) return outlined;
  if (options?.meshRebuilt && cad.subShapeCount(solid, "face") > MESH_SHELL_MAX_FACES) {
    const outlinedBspline = shellByOutline(cad, solid, thickness, openings, edges, true);
    if (outlinedBspline) return outlinedBspline;
    throw new Error(CANNOT_HOLLOW_MESSAGE);
  }
  const cleaned = withoutSliverFaces(cad, solid);
  try {
    return shellBody(cad, cleaned ?? solid, thickness, openings, edges, cleaned === null ? { value: outlined } : undefined, options);
  } finally {
    if (cleaned !== null) cad.release(cleaned);
  }
}

/**
 * How far a body grown from its outlines may fall short of the wall at its outermost, in mm: the circle round a corner is
 * drawn there in 64 steps, and the outline is straightened by up to 0.01 mm (outlineOffset.ts).
 */
const outlineGrownSlack = (wall: number) => wall * (1 - Math.cos(Math.PI / 64)) + 0.01;

/**
 * Hollows one solid with the wall grown outward (Discussion #2753): the body keeps its place and size and becomes the
 * cavity. The body grown by the wall, cut off level with each open side, with the body taken out of it; where a side's
 * opening slopes, or the growing fails, the kernel's thick solid outward. `grownBody` grows bodies the kernel's own
 * offset cannot do (a torus, #2187); with `grownOnly` nothing else is tried where that one does not fit (a name tag with a
 * cable channel, on which the kernel may never come to an end). Sharp outer corners the kernel cannot build come out rounded.
 */
export function shellSolidOutward(cad: OcctKernel, solid: ShapeHandle, thickness: number, openings: ShellOpenings, edges: ShellEdges = "round", grownBody?: () => ShapeHandle | null, grownOnly = false) {
  const initialFaces = cad.getSubShapes(solid, "face");
  const extraOwned: ShapeHandle[] = [...initialFaces];
  const box = cad.getBoundingBox(solid, false);
  const bodyVolume = cad.getVolume(solid);
  // A closed side lies a wall further out, an open one where the body's own was: anything else is no wall round it.
  // A slanting or turned opening cuts into the sides next to it, which then reach less far out, but never less than the body.
  const reachesOut = (result: ShapeHandle, flat: boolean, open: readonly ShellSide[], normals: Array<{ x: number; y: number; z: number }>, knownBounds?: BoundingBox) => {
    const now = knownBounds ?? cad.getBoundingBox(result, false);
    const slack = Math.max(grownOnly ? outlineGrownSlack(thickness) : 1e-3, thickness * 1e-3);
    return SHELL_SIDES.every((side) => {
      const { axis, sign } = SIDE_AXES[side];
      const moved = sign > 0 ? now[`${axis}max`] - box[`${axis}max`] : box[`${axis}min`] - now[`${axis}min`];
      if (open.includes(side)) {
        if (!flat) return true;
        // When every perpendicular side is open too (only the opposite side stays closed), no wall reaches this side.
        const noSideWall = SHELL_SIDES.every((other) => SIDE_AXES[other].axis === axis || open.includes(other));
        return noSideWall ? moved <= slack : Math.abs(moved) <= slack;
      }
      return moved >= (normals.some((normal) => normal[axis] * sign > 1e-3) ? 0 : thickness) - slack;
    });
  };
  try {
    let target = solid;
    let faces = initialFaces;
    let bySide = shellOpeningFacesBySide(cad, solid, faces, openings);
    let open = [...bySide.values()].flat();
    const missing = [...bySide.entries()].find(([, sideFaces]) => sideFaces.length === 0)?.[0];
    if (missing && (Array.isArray(openings) || open.length === 0)) throw new Error(`This body has no flat ${missing} face to leave open`);
    if (open.some((face) => cad.surfaceType(face) !== "plane")) {
      const merged = unifyForPlanarOpenings(cad, solid, openings, bodyVolume, extraOwned);
      if (merged) {
        target = merged.solid;
        faces = merged.faces;
        bySide = merged.bySide;
        open = merged.open;
      }
    }
    // "Top and bottom" on a cone: only the bottom has a face to leave open, so the tip keeps its wall.
    const openSides = [...bySide.entries()].filter(([, sideFaces]) => sideFaces.length > 0);
    const openNormals = openSides.flatMap(([side, sideFaces]) => sideFaces.map((face) => ({ side, normal: orientedFaceNormal(cad, face, cad.getSurfaceCenterOfMass(face)) })));
    const flat = openNormals.every(({ side, normal }) => normal[SIDE_AXES[side].axis] * SIDE_AXES[side].sign > 0.999);
    // One closed body, its volume what was asked for: a pocket in an open side would leave its lining loose inside.
    const checked = (result: ShapeHandle, wallVolume: number | null, knownBounds?: BoundingBox): ShapeHandle | null => {
      const solids = cad.isSolid(result) ? [cad.copy(result)] : cad.getSubShapes(result, "solid");
      let keep: ShapeHandle | null = null;
      try {
        const [wall] = solids;
        const volume = solids.length === 1 ? cad.getVolume(wall) : 0;
        const good = solids.length === 1 && shapeIsValid(cad, wall) && volume > 0
          && (wallVolume === null || Math.abs(volume - wallVolume) <= (bodyVolume + wallVolume) * 1e-5)
          && reachesOut(wall, flat, openSides.map(([side]) => side), flat ? [] : openNormals.map(({ normal }) => normal), knownBounds);
        if (good) keep = wall;
        return keep;
      } finally {
        releaseAll(cad, keep === null ? solids : solids.filter((handle) => handle !== keep));
      }
    };
    const attempt = (build: (own: (handle: ShapeHandle) => ShapeHandle) => ShapeHandle | null): ShapeHandle | null => {
      const owned: ShapeHandle[] = [];
      try {
        return build((handle) => {
          owned.push(handle);
          return handle;
        });
      } catch (error) {
        if (mustSurface(error)) throw error;
        return null;
      } finally {
        releaseAll(cad, owned);
      }
    };
    const joins = edges === "sharp" ? [JoinType.Intersection, JoinType.Arc] as const : [JoinType.Arc, JoinType.Intersection] as const;
    for (const join of joins) {
      if (flat) {
        const wall = attempt((own) => {
          const custom = grownBody?.() ?? null;
          if (custom === null && grownOnly) return null;
          let measured = custom !== null
            ? { solid: custom, bounds: null as BoundingBox | null, volume: null as number | null, meshed: null }
            : checkedOffsetMeasured(cad, target, thickness, false, [join], [1e-6, 1e-3], undefined, target === solid ? { volume: bodyVolume, bounds: box } : undefined);
          if (!measured && target === solid) {
            // Parts grouped into one body keep seams across their flat faces, which sharp corners cannot run over. A body
            // without any is not grown a second time: on a smooth head that alone took ten seconds and more.
            const joined = own(cad.unifySameDomain(solid));
            const joinedFaces = cad.getSubShapes(joined, "face");
            const seams = joinedFaces.length < faces.length;
            releaseAll(cad, joinedFaces);
            if (seams) measured = checkedOffsetMeasured(cad, joined, thickness, false, [join], [1e-6, 1e-3]);
          }
          if (!measured) return null;
          const grown = own(measured.solid);
          if (open.length === 0) {
            const roomVolume = measured.volume ?? cad.getVolume(grown);
            return checked(own(cad.cut(grown, target)), roomVolume - bodyVolume, measured.bounds ?? undefined);
          }
          const reach = measured.bounds ?? cad.getBoundingBox(grown, { precise: false });
          const low = { x: reach.xmin - 1, y: reach.ymin - 1, z: reach.zmin - 1 };
          const high = { x: reach.xmax + 1, y: reach.ymax + 1, z: reach.zmax + 1 };
          for (const [side, sideFaces] of openSides) {
            const { axis, sign } = SIDE_AXES[side];
            // Use the flat open face's exact plane rather than the B-spline bounding box (which can sit ~2e-7 off
            // the plane and hit a knot of an extended offset surface during the clip boolean, #3175). Only that hair is taken
            // out: a face further off the edge keeps the cut at the box, as before.
            const edgeAt = box[`${axis}${sign > 0 ? "max" : "min"}`];
            const planeAt = cad.getSurfaceCenterOfMass(sideFaces[0])[axis];
            const cutAt = Math.abs(planeAt - edgeAt) < 1e-5 ? planeAt : edgeAt;
            if (sign > 0) high[axis] = cutAt;
            else low[axis] = cutAt;
          }
          // A cut at an open side would not come back through a moved free wall (#3296).
          const written = withOffsetFacesWrittenOut(cad, grown, measured.volume, target, measured.meshed);
          const room = own(cad.common(written === null ? grown : own(written), own(cad.translate(own(cad.makeBox(high.x - low.x, high.y - low.y, high.z - low.z)), low.x, low.y, low.z))));
          const around = own(cad.cut(room, target));
          if (written === null) return checked(around, cad.getVolume(room) - bodyVolume);
          // The kernel's box follows a cut free wall on past the cut (0.2 mm on the loft of #3296); no wall reaches past it.
          const wallBox = cad.getBoundingBox(around, false);
          for (const axis of ["x", "y", "z"] as const) {
            wallBox[`${axis}min`] = Math.max(wallBox[`${axis}min`], low[axis]);
            wallBox[`${axis}max`] = Math.min(wallBox[`${axis}max`], high[axis]);
          }
          return checked(around, cad.getVolume(room) - bodyVolume, wallBox);
        });
        if (wall) return wall;
      }
      if (grownOnly) break;
      if (open.length === 0) continue;
      for (const tolerance of [1e-6, 1e-3]) {
        const wall = attempt((own) => {
          const thick = own(cad.shell(target, open, -thickness, tolerance, join));
          if (offsetSurfaceFolded(cad, target, thick, thickness)) return null;
          const result = checked(thick, null);
          if (!result) return null;
          // The body is the cavity: no wall may stand in it.
          let keep = false;
          try {
            keep = Math.abs(cad.getVolume(own(cad.common(result, target)))) <= bodyVolume * 1e-5;
          } finally {
            if (!keep) releaseAll(cad, [result]);
          }
          return keep ? result : null;
        });
        if (wall) return wall;
      }
    }
    throw new Error(CANNOT_HOLLOW_OUTWARD_MESSAGE);
  } finally {
    releaseAll(cad, extraOwned);
  }
}

/**
 * How low a body reaches. The kernel's box takes a ball cut off across its axis for a whole one and lies too low there,
 * so the distance to a slab under that box says it.
 */
function lowestOf(cad: OcctKernel, solid: ShapeHandle) {
  const { xmin, xmax, ymin, zmin, zmax } = cad.getBoundingBox(solid, false);
  const block = cad.makeBox(xmax - xmin + 2, 1, zmax - zmin + 2);
  const slab = cad.translate(block, xmin - 1, ymin - 2, zmin - 1);
  try {
    return ymin - 1 + cad.distanceBetween(solid, slab);
  } finally {
    releaseAll(cad, [block, slab]);
  }
}

/**
 * Whether two flat faces of a body lie on each other, looking opposite ways: a slot the clearance closed exactly. The kernel
 * calls such a body valid, but it is none a wall can be built round, and its thick solid never comes to an end there.
 * Only that one case: a slot closed but for a hair, or too narrow for clearance and wall, may still run into the time limit
 * (keeping the thick solid away from the room altogether lost bodies it does build, and did not end those).
 */
function wallsMeetWithin(cad: OcctKernel, solid: ShapeHandle) {
  const faces = cad.getSubShapes(solid, "face");
  try {
    const planes = faces.filter((face) => cad.surfaceType(face) === "plane").map((face) => {
      const at = cad.getSurfaceCenterOfMass(face);
      const out = orientedFaceNormal(cad, face, at);
      return { face, out, along: at.x * out.x + at.y * out.y + at.z * out.z };
    });
    return planes.some((a, index) => planes.slice(index + 1).some((b) =>
      a.out.x * b.out.x + a.out.y * b.out.y + a.out.z * b.out.z < -1 + 1e-9 && Math.abs(a.along + b.along) < 1e-5 && cad.distanceBetween(a.face, b.face) < 1e-5));
  } finally {
    releaseAll(cad, faces);
  }
}

/**
 * The room a wall grown outward leaves round a body (Discussion #3125): the body grown by the clearance and cut off again
 * at its own bottom and at every open side, so only the other sides move out. The body still fills its place in it.
 * `grownBody` grows bodies the kernel's own offset cannot do, as for `shellSolidOutward`.
 */
export function shellClearanceRoom(cad: OcctKernel, solid: ShapeHandle, clearance: number, openings: ShellOpenings, edges: ShellEdges = "round", grownBody?: () => ShapeHandle | null): ShapeHandle {
  const owned: ShapeHandle[] = [];
  const own = (handle: ShapeHandle) => {
    owned.push(handle);
    return handle;
  };
  let handedOn: ShapeHandle | null = null;
  try {
    const bodyVolume = cad.getVolume(solid);
    const faces = cad.getSubShapes(solid, "face");
    owned.push(...faces);
    const bySide = shellOpeningFacesBySide(cad, solid, faces, openings);
    const missing = [...bySide.entries()].find(([, sideFaces]) => sideFaces.length === 0)?.[0];
    if (missing && (Array.isArray(openings) || [...bySide.values()].flat().length === 0)) throw new Error(`This body has no flat ${missing} face to leave open`);
    // Where the room ends as the body does: a point on each of those planes, and the way out there.
    const ends = [...bySide.values()].flatMap((sideFaces) => sideFaces.slice(0, 1).map((face) => {
      const point = cad.getSurfaceCenterOfMass(face);
      return { point, out: orientedFaceNormal(cad, face, point) };
    }));
    if (!bySide.get("bottom")?.length) ends.push({ point: { x: 0, y: lowestOf(cad, solid), z: 0 }, out: { x: 0, y: -1, z: 0 } });
    const joins = edges === "sharp" ? [JoinType.Intersection, JoinType.Arc] as const : [JoinType.Arc, JoinType.Intersection] as const;
    let unified: ShapeHandle | null | undefined;
    const seamed = () => {
      if (unified !== undefined) return unified;
      const joined = own(cad.unifySameDomain(solid));
      return (unified = cad.subShapeCount(joined, "face") < faces.length ? joined : null);
    };
    for (const join of joins) {
      try {
        const custom = grownBody?.() ?? null;
        let grown: { solid: ShapeHandle; volume: number | null; meshed?: number | null } | null = custom !== null
          ? { solid: custom, volume: null }
          : checkedOffsetMeasured(cad, solid, clearance, false, [join], [1e-6, 1e-3]);
        // Parts grouped into one body keep seams across their flat faces, which sharp corners cannot run over.
        // A body without any is not grown a second time (same guard as shellSolidOutward).
        if (!grown) {
          const joined = seamed();
          if (joined !== null) grown = checkedOffsetMeasured(cad, joined, clearance, false, [join], [1e-6, 1e-3]);
        }
        if (!grown) continue;
        let room = own(grown.solid);
        // The cuts below would not come back through a moved free wall (#3296).
        const written = withOffsetFacesWrittenOut(cad, room, grown.volume, solid, grown.meshed);
        if (written !== null) room = own(written);
        for (const { point, out } of ends) room = own(cad.common(room, own(cad.halfSpace(point, { x: -out.x, y: -out.y, z: -out.z }))));
        const solids = cad.isSolid(room) ? [cad.copy(room)] : cad.getSubShapes(room, "solid");
        owned.push(...solids);
        if (solids.length !== 1 || !shapeIsValid(cad, solids[0])) continue;
        // The whole body must fit in it.
        if (Math.abs(cad.getVolume(own(cad.common(solids[0], solid))) - bodyVolume) > bodyVolume * 1e-5) continue;
        if (wallsMeetWithin(cad, solids[0])) continue;
        handedOn = solids[0];
        return handedOn;
      } catch (error) {
        if (mustSurface(error)) throw error;
      }
    }
    throw new Error(CANNOT_CLEARANCE_MESSAGE);
  } finally {
    releaseAll(cad, owned.filter((handle) => handle !== handedOn));
  }
}

/** `offsetSolid` outward, null where the kernel cannot. */
function offsetOrNull(cad: OcctKernel, solid: ShapeHandle, distance: number, edges: ShellEdges): ShapeHandle | null {
  try {
    return offsetSolid(cad, solid, distance, false, edges);
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  }
}

/**
 * The wall outward with room left between it and the body (Discussion #3125): the wall round the body's room instead of
 * round the body. `grownBy` grows bodies the kernel's own offset cannot do (a torus, #2187) by any distance; the wall's
 * outside then ends one wall below the body, as its floor does.
 */
export function shellSolidOutwardClear(cad: OcctKernel, solid: ShapeHandle, thickness: number, clearance: number, openings: ShellOpenings, edges: ShellEdges = "round", grownBy?: (distance: number) => ShapeHandle | null) {
  let room: ShapeHandle | null = null;
  const outsideFrom = (grow: (distance: number) => ShapeHandle | null) => () => {
    const grown = grow(clearance + thickness);
    if (!grown || shellOpenSides(openings).includes("bottom")) return grown;
    let above: ShapeHandle | null = null;
    let written: ShapeHandle | null = null;
    try {
      // The cut would not come back through a moved free wall (#3296).
      written = withOffsetFacesWrittenOut(cad, grown, null, solid);
      above = cad.halfSpace({ x: 0, y: lowestOf(cad, solid) - thickness, z: 0 }, { x: 0, y: 1, z: 0 });
      return cad.common(written ?? grown, above);
    } finally {
      releaseAll(cad, [grown, above, written].filter((handle) => handle !== null));
    }
  };
  try {
    room = shellClearanceRoom(cad, solid, clearance, openings, edges, grownBy && (() => grownBy(clearance)));
    try {
      return shellSolidOutward(cad, room, thickness, openings, edges, grownBy && outsideFrom(grownBy));
    } catch (error) {
      if (grownBy || !(error instanceof Error) || error.message !== CANNOT_HOLLOW_OUTWARD_MESSAGE) throw error;
      // The room of a smooth loft does not grow a second time (#3296). The body itself, grown by clearance and wall at once,
      // has the same outside.
      return shellSolidOutward(cad, room, thickness, openings, edges, outsideFrom((distance) => offsetOrNull(cad, solid, distance, edges)), true);
    }
  } catch (error) {
    if (!(error instanceof Error) || (error.message !== CANNOT_HOLLOW_OUTWARD_MESSAGE && error.message !== CANNOT_CLEARANCE_MESSAGE)) throw error;
    // The clearance is only to blame where the wall fits without it; where it does not, that refusal is the one to give.
    releaseAll(cad, [shellSolidOutward(cad, solid, thickness, openings, edges, grownBy && (() => grownBy(thickness)))]);
    throw new Error(CANNOT_CLEARANCE_MESSAGE);
  } finally {
    if (room !== null) releaseAll(cad, [room]);
  }
}

/** The raw message of an offset that failed; the editor words it for the person (cadModifierRuntime). */
export const CANNOT_OFFSET_MESSAGE = "This body cannot be grown or shrunk by this distance. Choose a smaller distance.";

/**
 * Offsets every face of a body along its normal by `distance`: outward when it grows, inward when it
 * shrinks (#919), the outside of a clearance gap for a press fit. Round corners (the offset surface of
 * an edge is a cylinder) or sharp ones (the faces run on until they meet). The precise tolerance is
 * tried first, the coarser one survives more curved inputs; a result that did not grow or shrink the
 * volume is not an offset.
 */
export function offsetSolid(cad: OcctKernel, solid: ShapeHandle, distance: number, shrink: boolean, edges: ShellEdges = "round") {
  return offsetSolidMeasured(cad, solid, distance, shrink, edges).solid;
}

/** `offsetSolid` with the volume its checks have measured, null where they did not need it. */
function offsetSolidMeasured(cad: OcctKernel, solid: ShapeHandle, distance: number, shrink: boolean, edges: ShellEdges) {
  const joinTypes: Array<JoinType.Arc | JoinType.Intersection> = edges === "sharp" ? [JoinType.Intersection] : [JoinType.Arc, JoinType.Intersection];
  const result = checkedOffsetMeasured(cad, solid, distance, shrink, joinTypes, [1e-6, 1e-3]);
  if (result) return result;
  throw new Error(CANNOT_OFFSET_MESSAGE);
}

/** How long the parts of a group are grown one by one before the offset is given up. */
const OFFSET_PARTS_BUDGET_MS = 25_000;

/**
 * A group of solids grown part by part and joined again (Discussion #2761): two parts that end flush in one plane leave
 * the joined body with faces the kernel's offset cannot follow, while each part alone grows without trouble. The room
 * round a union is the union of the rooms round its parts, so this is the same body; it holds neither for a group with
 * holes in it nor for a shrink, and the caller keeps to that. `grow` offsets one part, `join` unites two bodies. Null
 * when a part does not grow, the time is up, or what comes out is not closed or does not reach as far as it must.
 */
export function offsetPartsJoined(cad: OcctKernel, whole: ShapeHandle, parts: ShapeHandle[], distance: number, sideways: boolean, grow: (part: ShapeHandle) => ShapeHandle, join: (a: ShapeHandle, b: ShapeHandle) => ShapeHandle) {
  const deadline = performance.now() + OFFSET_PARTS_BUDGET_MS;
  const owned = new Set<ShapeHandle>();
  let result: ShapeHandle | null = null;
  try {
    let joined: ShapeHandle | null = null;
    for (const part of parts) {
      if (performance.now() > deadline) return null;
      const grown = grow(part);
      owned.add(grown);
      joined = joined === null ? grown : join(joined, grown);
      owned.add(joined);
    }
    if (joined === null || !isClosedSolid(cad, joined)) return null;
    const bounds = cad.getBoundingBox(joined, false);
    const base = cad.getBoundingBox(whole, false);
    // Sideways only flat ends keep their height; a curved or pointed top/bottom must still move by distance (#3195).
    let reach = bounds;
    if (sideways) {
      const plan = horizontalSidewaysPlan(cad, whole, base);
      reach = {
        ...bounds,
        ymin: plan.flatBottom ? base.ymin - distance : bounds.ymin,
        ymax: plan.flatTop ? base.ymax + distance : bounds.ymax,
      };
    }
    if (reachesOffsetBounds(reach, base, distance, false) && cad.getVolume(joined) > cad.getVolume(whole)) {
      result = joined;
      return result;
    }
    return null;
  } catch (error) {
    if (mustSurface(error)) {
      owned.clear();
      throw error;
    }
    return null;
  } finally {
    const toRelease: ShapeHandle[] = [];
    for (const handle of owned) if (handle !== result) toRelease.push(handle);
    releaseAll(cad, toRelease);
  }
}

/**
 * The offset of a body, tried with each join and tolerance in turn and taken only when it is a closed
 * body where an offset can be; null when none is. Hollowing cuts its cavity with the same (#1521).
 */
function checkedOffset(cad: OcctKernel, solid: ShapeHandle, distance: number, shrink: boolean, joinTypes: Array<JoinType.Arc | JoinType.Intersection>, tolerances: number[], sharpenedOf?: () => ShapeHandle | null) {
  return checkedOffsetMeasured(cad, solid, distance, shrink, joinTypes, tolerances, sharpenedOf)?.solid ?? null;
}

function checkedOffsetMeasured(
  cad: OcctKernel,
  solid: ShapeHandle,
  distance: number,
  shrink: boolean,
  joinTypes: Array<JoinType.Arc | JoinType.Intersection>,
  tolerances: number[],
  sharpenedOf?: () => ShapeHandle | null,
  knownBase?: { volume: number; bounds: BoundingBox },
): { solid: ShapeHandle; bounds: BoundingBox | null; volume: number | null; meshed?: number | null } | null {
  // Of a body with a moved face the kernel's own figure is asked only where the meshes cannot tell.
  const baseMesh = !knownBase && hasMovedFace(cad, solid) ? heldByMesh(cad, solid) : null;
  let kernelBase = knownBase ? knownBase.volume : baseMesh === null ? cad.getVolume(solid) : null;
  const baseBounds = knownBase ? knownBase.bounds : cad.getBoundingBox(solid, false);
  const validate = (
    body: ShapeHandle,
    candidate: ShapeHandle,
    isAcceptableVolume?: (volume: number) => boolean,
  ): { solid: ShapeHandle; bounds: BoundingBox; volume: number | null; meshed: number | null } | "folded" | null => {
    if (!isClosedSolid(cad, candidate)) return null;
    if (!shrink && !reachesOffsetBounds(cad.getBoundingBox(candidate, { precise: false }), baseBounds, distance, false)) return null;
    if (offsetSurfaceFolded(cad, body, candidate, distance)) return "folded";
    const moved = hasMovedFace(cad, candidate);
    const roughBase = kernelBase === null ? baseMesh : null;
    const clear = (moved || roughBase !== null) && !isAcceptableVolume ? volumeClearOf(cad, candidate, kernelBase ?? baseMesh?.volume ?? 0, roughBase?.slack) : null;
    const volume = clear ?? cad.getVolume(candidate);
    const baseVolume = clear !== null && roughBase !== null ? roughBase.volume : (kernelBase ??= cad.getVolume(solid));
    if (!(volume > 0 && (shrink ? volume < baseVolume * (1 - 1e-6) : volume > baseVolume * (1 + 1e-6)))) return null;
    if (isAcceptableVolume && !isAcceptableVolume(volume)) return null;
    let bounds = cad.getBoundingBox(candidate, false);
    if (!reachesOffsetBounds(bounds, baseBounds, distance, shrink)) {
      const refined = shrink ? refineShrunkOffsetBounds(cad, candidate, bounds, baseBounds, distance) : null;
      if (!refined) return null;
      bounds = refined;
    }
    if (moved && clear === null && offsetLeavesUnmeshedFace(cad, candidate, body)) return null;
    // A volume off the mesh answers this check only; what is measured against it later needs the kernel's own.
    return { solid: candidate, bounds, volume: clear === null ? volume : null, meshed: clear };
  };
  const attempt = (body: ShapeHandle): { solid: ShapeHandle; bounds: BoundingBox; volume: number | null; meshed: number | null } | null => {
    for (const joinType of joinTypes) {
      for (const tolerance of tolerances) {
        let result: ShapeHandle | null = null;
        let handedOn = false;
        try {
          result = cavityFromOffset(cad, cad.offset(body, shrink ? -distance : distance, tolerance, joinType));
          const checked = validate(body, result);
          if (checked === "folded") break;
          if (!checked) continue;
          handedOn = true;
          return checked;
        } catch (error) {
          if (mustSurface(error)) throw error;
        } finally {
          if (result !== null && !handedOn) releaseAll(cad, [result]);
        }
      }
    }
    return null;
  };
  // When sharp corners are asked for on a loft that closes to a tiny tangent end cap (e.g. an oval head, #3175),
  // JoinType.Intersection enlarges the B-spline past the cap and folds the crown; build the cap cleanly via Arc.
  if (joinTypes[0] === JoinType.Intersection) {
    const tinyEnd = findTinyTangentEndFace(cad, solid);
    if (tinyEnd !== null) {
      const around = offsetAroundTinyEndFace(cad, solid, tinyEnd, distance, shrink, tolerances, (candidate, isAcceptableVolume) => {
        const checked = validate(solid, candidate, isAcceptableVolume);
        return checked && checked !== "folded" ? checked : null;
      }, kernelBase ?? undefined);
      if (around) return around;
    }
  }
  const direct = attempt(solid);
  if (direct) return direct;
  const sphereOffset = baseMesh === null && kernelBase !== null ? offsetExactSphere(cad, solid, baseBounds, kernelBase, distance, shrink) : null;
  if (sphereOffset !== null) return { solid: sphereOffset, bounds: null, volume: null };
  if (shrink) {
    // Rounded outside edges no wider than the distance shrink to nothing, and the kernel cannot
    // take them away on its own (#1521: a box rounded by 1 mm shrunk by 2). Shrunk that far, a
    // rounded edge ends up sharp anyway, so it is taken off first and the body shrunk without it.
    // A caller that tries several joins on one body hands in the sharpened body and releases it itself.
    const sharpened = sharpenedOf ? sharpenedOf() : withoutSmallOutsideRounds(cad, solid, distance);
    if (sharpened !== null) {
      try {
        const result = attempt(sharpened);
        if (result) return result;
      } finally {
        if (!sharpenedOf) cad.release(sharpened);
      }
    }
  }
  return null;
}

/** The cavity of a hollowing: the body shrunk by the wall, checked like any offset (#1521). */
function hollowCavity(cad: OcctKernel, body: ShapeHandle, wall: number, tolerance: number, joinType: JoinType.Arc | JoinType.Intersection, sharpened?: () => ShapeHandle | null, open: readonly ShapeHandle[] = [], knownBase?: { volume: number; bounds: BoundingBox }) {
  const cavity = checkedOffsetMeasured(cad, body, wall, true, [joinType], [tolerance], sharpened, knownBase)?.solid ?? null;
  if (!cavity) throw new Error("invalid shell");
  // A pocket in an open face may well go with the lid it is in.
  if (!open.some((face) => cad.subShapeCount(face, "wire") > 1) && cavityTooNear(cad, body, cavity, wall)) {
    cad.release(cavity);
    throw new Error("invalid shell");
  }
  return cavity;
}

/**
 * Whether the offset lost the wall round a bore and runs through it: the kernel calls that valid too. Asked at the
 * cavity's corners: a lost wall shows there, and the faces themselves take the kernel up to two seconds. A body with
 * free surfaces is not judged: their offset is only near the wall asked for (1.5 mm for 2 in a bowl, #1183).
 */
function cavityTooNear(cad: OcctKernel, body: ShapeHandle, cavity: ShapeHandle, wall: number) {
  const owned = cad.getSubShapes(cavity, "vertex");
  try {
    if (owned.length === 0 || !onlyPlainFaces(cad, body)) return false;
    const corners = cad.makeCompound(owned);
    const skins = cad.getSubShapes(body, "shell");
    owned.push(corners, ...skins);
    return skins.some((skin) => cad.distanceBetween(skin, corners) < wall * 0.9);
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * Whether an offset's box is where an offset can put it: each side of the box moves out (grown) or
 * in (shrunk) by at least the distance - a sharp corner on a slanted face reaches further, a shrunk
 * body has no point nearer the old outside than the distance. A rounded edge shrunk past its radius
 * came back from the kernel as a closed body shrunk by half the distance, its roundings turned inside
 * out (#1521).
 */
function reachesOffsetBounds(bounds: BoundingBox, base: BoundingBox, distance: number, shrink: boolean) {
  if (shrink && (bounds.xmax - bounds.xmin <= 1e-4 || bounds.ymax - bounds.ymin <= 1e-4 || bounds.zmax - bounds.zmin <= 1e-4)) {
    return false;
  }
  const slack = Math.max(1e-3, distance * 1e-3);
  const outward = [base.xmin - bounds.xmin, base.ymin - bounds.ymin, base.zmin - bounds.zmin, bounds.xmax - base.xmax, bounds.ymax - base.ymax, bounds.zmax - base.zmax];
  return outward.every((move) => (shrink ? -move : move) >= distance - slack);
}

/**
 * On a trimmed Geom_OffsetSurface, OCCT's exact bounding box (BRepBndLib::AddOptimal) can still sit ~0.2 mm outside
 * the trimmed face boundary (Issue #3175: inward round offsets of oval heads reported ymin = 2.81 instead of 3.00 and
 * were falsely rejected, falling back to a folded Intersection join). Measure any failing side against an external
 * slab via distanceBetween, as lowestOf does.
 */
function refineShrunkOffsetBounds(
  cad: OcctKernel,
  solid: ShapeHandle,
  bounds: BoundingBox,
  base: BoundingBox,
  distance: number,
): BoundingBox | null {
  if (bounds.xmax - bounds.xmin <= 1e-4 || bounds.ymax - bounds.ymin <= 1e-4 || bounds.zmax - bounds.zmin <= 1e-4) {
    return null;
  }
  if (!hasMovedFace(cad, solid)) return null;
  const slack = Math.max(1e-3, distance * 1e-3);
  const loose = cad.getBoundingBox(solid, { precise: false });
  const refined: BoundingBox = { ...bounds };
  const axes: Array<"x" | "y" | "z"> = ["x", "y", "z"];
  for (const axis of axes) {
    for (const sign of [-1, 1] as const) {
      const moved = sign < 0 ? refined[`${axis}min`] - base[`${axis}min`] : base[`${axis}max`] - refined[`${axis}max`];
      if (moved >= distance - slack) continue;
      const min = { x: loose.xmin - 2, y: loose.ymin - 2, z: loose.zmin - 2 };
      const max = { x: loose.xmax + 2, y: loose.ymax + 2, z: loose.zmax + 2 };
      const inner = sign < 0 ? Math.min(bounds[`${axis}min`], loose[`${axis}min`]) - 1 : Math.max(bounds[`${axis}max`], loose[`${axis}max`]) + 1;
      if (sign < 0) {
        min[axis] = inner - 1;
        max[axis] = inner;
      } else {
        min[axis] = inner;
        max[axis] = inner + 1;
      }
      const slab = cad.makeBoxFromCorners(min, max);
      try {
        const gap = cad.distanceBetween(solid, slab);
        if (sign < 0) refined[`${axis}min`] = inner + gap;
        else refined[`${axis}max`] = inner - gap;
      } finally {
        releaseAll(cad, [slab]);
      }
    }
  }
  return reachesOffsetBounds(refined, base, distance, true) ? refined : null;
}

/**
 * Exact offset of a single-face sphere solid when OCCT's BRepOffset fails (e.g. spheres imported from STEP
 * with rotated pole seams). A sphere has no edges, so round and sharp joins are identical: a sphere of
 * radius `r +/- distance` at the same centre.
 */
function offsetExactSphere(cad: OcctKernel, solid: ShapeHandle, baseBounds: BoundingBox, baseVolume: number, distance: number, shrink: boolean): ShapeHandle | null {
  const faces = cad.getSubShapes(solid, "face");
  try {
    if (faces.length !== 1 || cad.surfaceType(faces[0]) !== "sphere") return null;
  } finally {
    releaseAll(cad, faces);
  }
  const dx = baseBounds.xmax - baseBounds.xmin;
  const dy = baseBounds.ymax - baseBounds.ymin;
  const dz = baseBounds.zmax - baseBounds.zmin;
  const radius = dx / 2;
  if (!(radius > 0) || Math.abs(dy - dx) > 1e-4 * dx || Math.abs(dz - dx) > 1e-4 * dx) return null;
  if (Math.abs(baseVolume - (4 / 3) * Math.PI * radius ** 3) > baseVolume * 1e-3) return null;
  const nextRadius = shrink ? radius - distance : radius + distance;
  if (!(nextRadius > 1e-4)) return null;
  const cx = (baseBounds.xmin + baseBounds.xmax) / 2;
  const cy = (baseBounds.ymin + baseBounds.ymax) / 2;
  const cz = (baseBounds.zmin + baseBounds.zmax) / 2;
  const sphere = cad.makeSphere(nextRadius);
  if (cx === 0 && cy === 0 && cz === 0) return sphere;
  try {
    return cad.translate(sphere, cx, cy, cz);
  } finally {
    cad.release(sphere);
  }
}

/**
 * Whether any vertex touches only a single non-closed edge (a dead-end seam stub left when OCCT's
 * BRepOffset drops faces from a shell yet still marks the half-open solid valid).
 */
function hasDanglingOpenEdgeVertex(cad: OcctKernel, shape: ShapeHandle): boolean {
  if (typeof cad.ancestorsIndexed !== "function") return false;
  const { offsets, values } = cad.ancestorsIndexed(shape, "vertex", "edge");
  const danglingEdgeIndices: number[] = [];
  for (let v = 0; v + 1 < offsets.length; v += 1) {
    if (offsets[v + 1] - offsets[v] === 1) danglingEdgeIndices.push(values[offsets[v]]);
  }
  if (danglingEdgeIndices.length === 0) return false;
  const edges = cad.getSubShapes(shape, "edge");
  try {
    return danglingEdgeIndices.some((edgeIdx) => {
      const edge = edges[edgeIdx];
      return edge !== undefined && cad.subShapeCount(edge, "vertex") >= 2;
    });
  } finally {
    releaseAll(cad, edges);
  }
}

/**
 * Whether a shape is one or more closed solids and nothing else. When the kernel's offset fails
 * without saying so, it hands back loose shells that no longer meet, valid each on its own and
 * with a volume; a hole made of that has openings, and cutting it fails later (#1521).
 */
export function isClosedSolid(cad: OcctKernel, shape: ShapeHandle) {
  try {
    if (!cad.isValid(shape)) return false;
    const solids = cad.getSubShapes(shape, "solid");
    try {
      if (solids.length === 0) return false;
      const shellsInSolids = solids.reduce((sum, solid) => sum + cad.subShapeCount(solid, "shell"), 0);
      if (shellsInSolids !== cad.subShapeCount(shape, "shell")) return false;
      if (cad.subShapeCount(shape, "face") !== solids.reduce((sum, solid) => sum + cad.subShapeCount(solid, "face"), 0)) {
        return false;
      }
      return !hasDanglingOpenEdgeVertex(cad, shape);
    } finally {
      releaseAll(cad, solids);
    }
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  }
}

const ROUND_SURFACES = new Set(["cylinder", "sphere", "torus"]);

/**
 * A copy of the body with its rounded outside edges taken off where they are no wider than
 * `distance` - fillets and rounded corners, back to the sharp edge they replaced - or null when
 * it has none or they cannot be taken off. A face bends outward when the middle of a chord across
 * it lies inside the body; a hole or an inside rounding bends the other way and stays.
 * With `rims` the rounded rim of a hole counts as well: it bows more on its way round the hole than across the rounding,
 * and round a narrow hole it bends more than the rounding does.
 */
function withoutSmallOutsideRounds(cad: OcctKernel, solid: ShapeHandle, distance: number, rims = false): ShapeHandle | null {
  const faces = cad.getSubShapes(solid, "face");
  try {
    const rounds = faces.filter((face) => {
      if (!ROUND_SURFACES.has(cad.surfaceType(face))) return false;
      const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
      const u = (uMin + uMax) / 2;
      const v = (vMin + vMax) / 2;
      const curvature = cad.surfaceCurvature(face, u, v);
      const bend = Math.max(Math.abs(curvature.min), Math.abs(curvature.max));
      if (!(bend > 0) || 1 / bend > distance * (1 + 1e-6)) return false;
      const surface = rims ? cad.surfaceData(face) : null;
      if (surface?.kind === "torus" && surface.minorRadius > distance * (1 + 1e-6)) return false;
      const middle = cad.pointOnSurface(face, u, v);
      // The chord across the bend: along u on a cylinder, along whichever direction bows more elsewhere.
      // It runs from a quarter to three quarters of the face, so on a face that goes all the way round,
      // a round hole, it is a diameter whose middle lies on the axis rather than back on the face.
      const at = (from: number, to: number, share: number) => from + (to - from) * share;
      const chords = [
        [cad.pointOnSurface(face, at(uMin, uMax, 0.25), v), cad.pointOnSurface(face, at(uMin, uMax, 0.75), v)],
        [cad.pointOnSurface(face, u, at(vMin, vMax, 0.25)), cad.pointOnSurface(face, u, at(vMin, vMax, 0.75))],
      ]
        .map(([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }))
        .map((point) => ({ point, bow: Math.hypot(point.x - middle.x, point.y - middle.y, point.z - middle.z) }));
      // A torus has its rounding along v, and its way round along u.
      if (surface?.kind === "torus") chords.shift();
      else chords.sort((a, b) => b.bow - a.bow);
      if (!(chords[0].bow > 1e-6)) return false;
      return cad.containsPoint(solid, chords[0].point, 1e-7);
    });
    if (rounds.length === 0) return null;
    let sharpened: ShapeHandle | null = null;
    let handedOn = false;
    try {
      sharpened = cad.defeature(solid, rounds, 1e-4);
      const baseVolume = cad.getVolume(solid);
      const sharpenedVolume = isClosedSolid(cad, sharpened) ? cad.getVolume(sharpened) : 0;
      // When defeature cannot remove any rounding it returns the unchanged solid; retrying offset on that repeats the same failure.
      if (sharpenedVolume >= baseVolume * (1 - 1e-9) && (cad.subShapeCount(sharpened, "face") < faces.length || sharpenedVolume > baseVolume * (1 + 1e-9))) {
        handedOn = true;
        return sharpened;
      }
    } catch (error) {
      if (mustSurface(error)) throw error;
    } finally {
      if (sharpened !== null && !handedOn) releaseAll(cad, [sharpened]);
    }
    return null;
  } finally {
    releaseAll(cad, faces);
  }
}

/** Minimum |normal.y| for a face to count as truly level (~0.25 deg, excluding faceted dome triangles near poles). */
const HORIZONTAL_FACE_MIN_NORMAL_Y = 0.99999;

/** Exact minimum or maximum Y of `solid` via distance to a slab outside `bounds` (handles loose B-spline/sphere boxes). */
function extremeY(cad: OcctKernel, solid: ShapeHandle, bounds: BoundingBox, sign: -1 | 1): number {
  const slab = cad.makeBoxFromCorners(
    { x: bounds.xmin - 2, y: sign < 0 ? bounds.ymin - 2 : bounds.ymax + 1, z: bounds.zmin - 2 },
    { x: bounds.xmax + 2, y: sign < 0 ? bounds.ymin - 1 : bounds.ymax + 2, z: bounds.zmax + 2 },
  );
  try {
    const gap = cad.distanceBetween(solid, slab);
    return sign < 0 ? bounds.ymin - 1 + gap : bounds.ymax + 1 - gap;
  } finally {
    releaseAll(cad, [slab]);
  }
}

type SidewaysPlan = {
  /** Strictly interior horizontal flat-face cut heights (sorted, deduplicated). */
  cuts: number[];
  /** Bottom Y of the body (exact flat plane when `flatBottom` is true). */
  bottom: number;
  /** Top Y of the body (exact flat plane when `flatTop` is true). */
  top: number;
  /** True when the bottom end has a real flat horizontal face that must keep its height. */
  flatBottom: boolean;
  /** True when the top end has a real flat horizontal face that must keep its height. */
  flatTop: boolean;
  /** True when a tiny tangent closing disc was excluded (e.g. oval head crown, #3175). */
  hasTinyEndCap: boolean;
};

/**
 * Inspects a body's horizontal flat faces for sideways-only offsetting (#1057, #3195):
 * - Counts both analytic planes and planar B-spline/Bezier faces.
 * - Excludes tiny tangent closing discs of free surfaces (e.g. an oval head's 0.8 % crown disc, #3175).
 * - Requires a genuinely level face (|normal.y| > 0.99999 and flat Y span), so tilted triangles near a faceted dome's
 *   pole do not count as a flat top.
 * - Resolves loose B-spline/sphere bounding boxes with `extremeY` so flat ends are never lost and no sliver layers form.
 */
function horizontalSidewaysPlan(cad: OcctKernel, solid: ShapeHandle, bounds: BoundingBox): SidewaysPlan {
  const spanY = Math.max(0, bounds.ymax - bounds.ymin);
  const levelTol = Math.max(1e-5, spanY * 1e-6);
  const flatTol = Math.max(1e-4, spanY * 1e-5);
  const faces = cad.getSubShapes(solid, "face");
  try {
    const tinyCaps = tinyTangentEndFaceIndices(cad, solid, faces, (face, type) => type === "plane" || isPlanarFace(cad, face));
    const horizontal: Array<{ y: number; sign: -1 | 1 }> = [];
    for (let i = 0; i < faces.length; i += 1) {
      if (tinyCaps.has(i)) continue;
      const face = faces[i];
      if (!isPlanarFace(cad, face)) continue;
      const center = cad.getSurfaceCenterOfMass(face);
      const ny = orientedFaceNormal(cad, face, center).y;
      if (Math.abs(ny) <= HORIZONTAL_FACE_MIN_NORMAL_Y) continue;
      const faceBox = cad.getBoundingBox(face, false);
      if (faceBox.ymax - faceBox.ymin > flatTol) continue;
      horizontal.push({ y: center.y, sign: ny > 0 ? 1 : -1 });
    }

    let lowestBot: number | null = null;
    let highestTop: number | null = null;
    for (const entry of horizontal) {
      if (entry.sign < 0 && (lowestBot === null || entry.y < lowestBot)) lowestBot = entry.y;
      if (entry.sign > 0 && (highestTop === null || entry.y > highestTop)) highestTop = entry.y;
    }

    let flatBottom = false;
    let bottom = bounds.ymin;
    if (lowestBot !== null) {
      if (lowestBot - bounds.ymin <= levelTol) {
        flatBottom = true;
        bottom = lowestBot;
      } else {
        const trueMin = extremeY(cad, solid, bounds, -1);
        if (lowestBot - trueMin <= flatTol) {
          flatBottom = true;
          bottom = lowestBot;
        } else {
          bottom = trueMin;
        }
      }
    }

    let flatTop = false;
    let top = bounds.ymax;
    if (highestTop !== null) {
      if (bounds.ymax - highestTop <= levelTol) {
        flatTop = true;
        top = highestTop;
      } else {
        const trueMax = extremeY(cad, solid, bounds, 1);
        if (trueMax - highestTop <= flatTol) {
          flatTop = true;
          top = highestTop;
        } else {
          top = trueMax;
        }
      }
    }

    const cuts = horizontal
      .map((entry) => entry.y)
      .filter((y) => y > bottom + flatTol && y < top - flatTol)
      .sort((a, b) => a - b)
      .filter((y, index, sorted) => index === 0 || y - sorted[index - 1] > levelTol);

    return { cuts, bottom, top, flatBottom, flatTop, hasTinyEndCap: tinyCaps.size > 0 };
  } finally {
    releaseAll(cad, faces);
  }
}

function planHasHorizontalFlatFace(plan: SidewaysPlan) {
  return plan.cuts.length > 0 || plan.flatBottom || plan.flatTop;
}

/**
 * Whether `solid` has any level horizontal flat face (top, bottom or interior step) that sideways-only offset must hold
 * at its height (#3195). A body without one (e.g. a torus, sphere, lying cylinder or double-domed shaped cylinder)
 * takes the ordinary all-round offset way even when "Sides only" is ticked.
 */
export function hasHorizontalFlatFace(cad: OcctKernel, solid: ShapeHandle, bounds = cad.getBoundingBox(solid, false)): boolean {
  return planHasHorizontalFlatFace(horizontalSidewaysPlan(cad, solid, bounds));
}

/** Whether a body closes to a tiny tangent end, such as the crown of an oval head (#3175). */
function closesToTinyEnd(cad: OcctKernel, solid: ShapeHandle) {
  const faces = cad.getSubShapes(solid, "face");
  try {
    return tinyTangentEndFaceIndices(cad, solid, faces, (face, type) => type === "plane" || isPlanarFace(cad, face)).size > 0;
  } finally {
    releaseAll(cad, faces);
  }
}

/** How far the volume may move when a body's offset faces are written out as free surfaces. */
const WRITTEN_OUT_VOLUME_SHARE = 1e-4;
/**
 * How far a written-out face may lie off the one it stands for, in mm: 0.00001 where the kernel writes it out well, and up to
 * a quarter of a millimetre on a wall grown with sharp corners, which it lets run on past its old end with a kink.
 */
const WRITTEN_OUT_GAP = 0.05;
/** Points of a face the gap is measured at when its whole rectangle of parameters shows one. */
const WRITTEN_OUT_POINTS = 150;

/**
 * How far a face and the same one written out lie apart at most, in mm: both keep their parameters. On a grid first; that
 * runs on past the edges of a face trimmed out of it, where a gap is none of the body's, so then at corners of its mesh.
 */
function writtenOutGap(cad: OcctKernel, face: ShapeHandle, written: ShapeHandle): number {
  const gapAt = (u: number, v: number) => {
    const [one, two] = [cad.pointOnSurface(face, u, v), cad.pointOnSurface(written, u, v)];
    const apart = { x: one.x - two.x, y: one.y - two.y, z: one.z - two.z };
    if (Math.hypot(apart.x, apart.y, apart.z) < 1e-4) return 0;
    // A point that only slid along the face lies on it all the same.
    const normal = cad.surfaceNormal(face, u, v);
    return Math.abs(apart.x * normal.x + apart.y * normal.y + apart.z * normal.z);
  };
  const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
  const steps = 20;
  let gap = 0;
  for (let i = 0; i <= steps; i += 1) {
    for (let j = 0; j <= steps; j += 1) gap = Math.max(gap, gapAt(uMin + ((uMax - uMin) * i) / steps, vMin + ((vMax - vMin) * j) / steps));
  }
  if (gap <= WRITTEN_OUT_GAP) return gap;
  const copy = cad.copy(face);
  try {
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.02, angularDeflection: 0.2 });
    const corners = positions.length / 3;
    gap = corners > 0 ? 0 : gap;
    for (let corner = 0; corner < corners; corner += Math.max(1, Math.floor(corners / WRITTEN_OUT_POINTS))) {
      const { u, v } = cad.uvFromPoint(face, { x: positions[corner * 3], y: positions[corner * 3 + 1], z: positions[corner * 3 + 2] });
      gap = Math.max(gap, gapAt(u, v));
    }
    return gap;
  } finally {
    releaseAll(cad, [copy]);
  }
}

/** Grid samples per axis for bicubic B-spline interpolation of an offset face where generalTransform drifts or stalls. */
const APPROX_OFFSET_GRID = 45;
/** Single-face generalTransform time threshold before switching all offset faces to uniform grid interpolation. */
const WRITTEN_OUT_FACE_BUDGET_MS = 20_000;

function bsplineBasisRow(u: number, degree: number, fullKnots: readonly number[], nPoles: number): number[] {
  const basis = new Array<number>(nPoles).fill(0);
  if (u <= fullKnots[0]) {
    basis[0] = 1;
    return basis;
  }
  if (u >= fullKnots[fullKnots.length - 1]) {
    basis[nPoles - 1] = 1;
    return basis;
  }
  let span = degree;
  while (span < nPoles - 1 && u >= fullKnots[span + 1]) span += 1;
  basis[span] = 1;
  for (let d = 1; d <= degree; d += 1) {
    const saved = new Array<number>(d + 1).fill(0);
    for (let r = 0; r < d; r += 1) {
      const i = span - d + 1 + r;
      const denom = fullKnots[i + d] - fullKnots[i];
      const temp = denom > 0 ? basis[i] / denom : 0;
      saved[r] += (fullKnots[i + d] - u) * temp;
      saved[r + 1] += (u - fullKnots[i]) * temp;
    }
    for (let r = 0; r <= d; r += 1) {
      const idx = span - d + r;
      if (idx >= 0 && idx < nPoles) basis[idx] = saved[r];
    }
  }
  return basis;
}

type CubicInterpTable = { inv: number[][]; normKnots: number[]; mults: number[] };
let cachedCubicInterp: CubicInterpTable | null = null;

/** Precomputed inverse collocation matrix for uniform not-a-knot clamped cubic B-spline interpolation on [0, 1]. */
function cubicInterpTable(): CubicInterpTable {
  if (cachedCubicInterp !== null) return cachedCubicInterp;
  const n = APPROX_OFFSET_GRID;
  const normKnots: number[] = [0];
  for (let k = 2; k <= n - 3; k += 1) normKnots.push(k / (n - 1));
  normKnots.push(1);
  const mults = normKnots.map((_, i) => (i === 0 || i === normKnots.length - 1 ? 4 : 1));
  const fullKnots: number[] = [];
  normKnots.forEach((knot, i) => {
    for (let r = 0; r < mults[i]; r += 1) fullKnots.push(knot);
  });
  const aug = Array.from({ length: n }, (_, k) => {
    const row = bsplineBasisRow(k / (n - 1), 3, fullKnots, n);
    const id = new Array<number>(n).fill(0);
    id[k] = 1;
    return [...row, ...id];
  });
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const diag = aug[col][col];
    for (let c = col; c < 2 * n; c += 1) aug[col][c] /= diag;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = aug[r][col];
      if (factor === 0) continue;
      for (let c = col; c < 2 * n; c += 1) aug[r][c] -= factor * aug[col][c];
    }
  }
  cachedCubicInterp = { inv: aug.map((row) => row.slice(n)), normKnots, mults };
  return cachedCubicInterp;
}

/** Whether any offset face of `solid` reverses its surface normal across a concave evolute cusp. */
function hasFoldedOffsetFace(cad: OcctKernel, solid: ShapeHandle): boolean {
  const faces = cad.getSubShapes(solid, "face");
  try {
    return faces.some((face) => cad.surfaceType(face) === "offset" && hasNormalReversal(cad, face));
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, faces);
  }
}

/**
 * Interpolates a single-wire Geom_OffsetSurface face onto an exact-knot bicubic B-spline surface over a uniform
 * UV grid via `nurbsSurface`, trims it with the original outer wire, matches orientation, and verifies that
 * midpoint samples between grid nodes lie within `WRITTEN_OUT_GAP` of the original offset surface.
 */
function approxOffsetFace(cad: OcctKernel, face: ShapeHandle): ShapeHandle | null {
  if (cad.subShapeCount(face, "wire") !== 1) return null;
  const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
  if (!(uMax > uMin && vMax > vMin)) return null;
  const owned: ShapeHandle[] = [];
  const own = (handle: ShapeHandle) => {
    owned.push(handle);
    return handle;
  };
  let result: ShapeHandle | null = null;
  let handedOn = false;
  try {
    const n = APPROX_OFFSET_GRID;
    const grid: Array<Array<{ x: number; y: number; z: number }>> = [];
    for (let i = 0; i < n; i += 1) {
      const u = uMin + ((uMax - uMin) * i) / (n - 1);
      const row: Array<{ x: number; y: number; z: number }> = [];
      for (let j = 0; j < n; j += 1) {
        const v = vMin + ((vMax - vMin) * j) / (n - 1);
        row.push(cad.pointOnSurface(face, u, v));
      }
      grid.push(row);
    }
    const { inv, normKnots, mults } = cubicInterpTable();
    const mid: Array<Array<{ x: number; y: number; z: number }>> = Array.from({ length: n }, (_, i) => {
      const rowInv = inv[i];
      return Array.from({ length: n }, (_, j) => {
        let x = 0;
        let y = 0;
        let z = 0;
        for (let k = 0; k < n; k += 1) {
          const w = rowInv[k];
          const p = grid[k][j];
          x += w * p.x;
          y += w * p.y;
          z += w * p.z;
        }
        return { x, y, z };
      });
    });
    const poles: Array<Array<{ x: number; y: number; z: number }>> = Array.from({ length: n }, (_, i) => {
      const midRow = mid[i];
      return Array.from({ length: n }, (_, j) => {
        const colInv = inv[j];
        let x = 0;
        let y = 0;
        let z = 0;
        for (let k = 0; k < n; k += 1) {
          const w = colInv[k];
          const p = midRow[k];
          x += w * p.x;
          y += w * p.y;
          z += w * p.z;
        }
        return { x, y, z };
      });
    });
    const knotsU = normKnots.map((t) => uMin + (uMax - uMin) * t);
    const knotsV = normKnots.map((t) => vMin + (vMax - vMin) * t);
    const surf = own(cad.nurbsSurface({
      degreeU: 3,
      degreeV: 3,
      poles,
      knotsU,
      multiplicitiesU: mults,
      knotsV,
      multiplicitiesV: mults,
    }));
    // Verify 3D accuracy at midpoint UV parameters between interpolation nodes (same parameter domain [uMin,uMax]x[vMin,vMax]).
    for (let a = 1; a <= 7; a += 1) {
      const u = uMin + ((uMax - uMin) * (a - 0.5)) / 7;
      for (let b = 1; b <= 7; b += 1) {
        const v = vMin + ((vMax - vMin) * (b - 0.5)) / 7;
        const pOrig = cad.pointOnSurface(face, u, v);
        const pSurf = cad.pointOnSurface(surf, u, v);
        if (!(Math.hypot(pOrig.x - pSurf.x, pOrig.y - pSurf.y, pOrig.z - pSurf.z) <= WRITTEN_OUT_GAP)) return null;
      }
    }
    const wire = own(cad.outerWire(face));
    const fixedWire = own(cad.fixWireOnFace(wire, surf, 1e-4));
    const made = own(cad.makeFaceOnSurface(surf, fixedWire));
    let fitted = cad.healFace(made, 1e-4);
    result = fitted;
    if (!shapeIsValid(cad, fitted)) return null;
    const uMid = (uMin + uMax) / 2;
    const vMid = (vMin + vMax) / 2;
    const nOrig = cad.surfaceNormal(face, uMid, vMid);
    const nNew = cad.surfaceNormal(fitted, uMid, vMid);
    if (nOrig.x * nNew.x + nOrig.y * nNew.y + nOrig.z * nNew.z < 0) {
      const rev = cad.reverseShape(fitted);
      owned.push(fitted);
      result = fitted = rev;
    }
    handedOn = true;
    return fitted;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, owned);
    if (result !== null && !handedOn) releaseAll(cad, [result]);
  }
}

/**
 * The same body with every face the kernel left as "that other one, moved" written out as a free surface of its own, or
 * null when it has none or the faces do not close again. Cutting a plane through such a moved face can keep the kernel
 * busy without end (#3296: a smooth loft grown sideways); through the written-out face it takes a moment. The other
 * faces stay what they are, so planes and cylinders are still planes and cylinders. `knownVolume` is the body's volume
 * where it is measured already: through moved faces that alone takes seconds; `meshedVolume` is what its mesh said
 * (volumeClearOf). Not where `grownFrom` closes to a tiny tangent
 * end, such as an oval head: written out, its crown comes out uneven there (#3175), and cutting it never hung.
 */
function withOffsetFacesWrittenOut(cad: OcctKernel, solid: ShapeHandle, knownVolume: number | null = null, grownFrom: ShapeHandle | null = null, meshedVolume: number | null = null, preferGridFit = false): ShapeHandle | null {
  const faces = cad.getSubShapes(solid, "face");
  const owned: ShapeHandle[] = [...faces];
  let sewn: ShapeHandle | null = null;
  let handedOn = false;
  try {
    const moved = faces.map((face) => cad.surfaceType(face) === "offset");
    if (!moved.includes(true) || (grownFrom !== null && closesToTinyEnd(cad, grownFrom))) return null;
    // Never pass an evolute-folded offset surface into generalTransform: OCCT's NURBS converter stalls for minutes on it.
    if (faces.some((face, index) => moved[index] && hasNormalReversal(cad, face))) return null;
    // Never mix generalTransform and grid-fitted faces in one solid (mixed tolerances break half-space clipping).
    const tryGeneralTransform = (): ShapeHandle[] | null => {
      const list: ShapeHandle[] = [];
      for (const [index, face] of faces.entries()) {
        if (!moved[index]) {
          list.push(face);
          continue;
        }
        const t0 = performance.now();
        const free = orNull(() => cad.generalTransform(face, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]));
        // A face the kernel cannot copy may still be fitted.
        if (free === null) return null;
        const elapsed = performance.now() - t0;
        owned.push(free);
        if (!(writtenOutGap(cad, face, free) <= WRITTEN_OUT_GAP) || elapsed > WRITTEN_OUT_FACE_BUDGET_MS) {
          return null;
        }
        list.push(free);
      }
      return list;
    };
    const tryGridFit = (): ShapeHandle[] | null => {
      const list: ShapeHandle[] = [];
      for (const [index, face] of faces.entries()) {
        if (!moved[index]) {
          list.push(face);
          continue;
        }
        const free = approxOffsetFace(cad, face);
        if (free === null) return null;
        owned.push(free);
        // Held against the moved face as closely as the kernel's own copy: a narrow kink can lie between the samples the fit was checked at.
        if (!(writtenOutGap(cad, face, free) <= WRITTEN_OUT_GAP)) return null;
        list.push(free);
      }
      return list;
    };
    const written = preferGridFit
      ? (tryGridFit() ?? tryGeneralTransform())
      : (tryGeneralTransform() ?? tryGridFit());
    if (written === null) return null;
    sewn = cad.sewAndSolidify(written, 1e-4);
    if (!isClosedSolid(cad, sewn)) return null;
    // The faces were held against each other above, as a share of the whole body says little of one wall; the meshes only have
    // to show that none got lost. The kernel's own volume takes seconds over either body, and for some it never came.
    const apart = meshesApart(cad, solid, sewn, meshedVolume);
    if (apart !== null && !(apart <= MESHES_CLEARLY_APART)) return null;
    if (apart === null) {
      const volume = knownVolume ?? cad.getVolume(solid);
      if (!(Math.abs(cad.getVolume(sewn) - volume) <= Math.abs(volume) * WRITTEN_OUT_VOLUME_SHARE)) return null;
    }
    handedOn = true;
    return sewn;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, owned);
    if (sewn !== null && !handedOn) releaseAll(cad, [sewn]);
  }
}

/** Clips `shape` to `y >= bottom` (when `clampBottom`) and/or `y <= top` (when `clampTop`) via planar half-spaces. */
function clipHorizontalEnds(
  cad: OcctKernel,
  shape: ShapeHandle,
  clampBottom: boolean,
  bottom: number,
  clampTop: boolean,
  top: number,
): ShapeHandle {
  if (!clampBottom && !clampTop) return cad.copy(shape);
  const owned: ShapeHandle[] = [];
  let cur = shape;
  try {
    if (clampBottom) {
      const hs = cad.halfSpace({ x: 0, y: bottom, z: 0 }, { x: 0, y: 1, z: 0 });
      owned.push(hs);
      cur = cad.common(cur, hs);
      owned.push(cur);
    }
    if (clampTop) {
      const hs = cad.halfSpace({ x: 0, y: top, z: 0 }, { x: 0, y: -1, z: 0 });
      owned.push(hs);
      cur = cad.common(cur, hs);
      owned.push(cur);
    }
    if (!shapeIsValid(cad, cur) && !hasMovedFace(cad, cur)) {
      const fixed = orNull(() => cad.fixShape(cur));
      if (fixed !== null) {
        owned.push(fixed);
        if (shapeIsValid(cad, fixed)) cur = fixed;
      }
    }
    owned.splice(owned.indexOf(cur), 1);
    return cur;
  } finally {
    releaseAll(cad, owned);
  }
}

/** Extends any horizontal flat end face(s) at clamped `bottom` and/or `top` outward by `reach`. */
function extendClampedEnds(
  cad: OcctKernel,
  layer: ShapeHandle,
  clampBottom: boolean,
  bottom: number,
  clampTop: boolean,
  top: number,
  reach: number,
): ShapeHandle | null {
  const faces = cad.getSubShapes(layer, "face");
  const owned: ShapeHandle[] = [...faces];
  try {
    const endTol = Math.max(1e-3, Math.abs(top - bottom) * 1e-4);
    const ends: Array<{ face: ShapeHandle; sign: -1 | 1 }> = [];
    for (const face of faces) {
      if (!isPlanarFace(cad, face)) continue;
      const center = cad.getSurfaceCenterOfMass(face);
      const ny = orientedFaceNormal(cad, face, center).y;
      if (clampBottom && ny < -HORIZONTAL_FACE_MIN_NORMAL_Y && Math.abs(center.y - bottom) <= endTol) {
        ends.push({ face, sign: -1 });
      } else if (clampTop && ny > HORIZONTAL_FACE_MIN_NORMAL_Y && Math.abs(center.y - top) <= endTol) {
        ends.push({ face, sign: 1 });
      }
    }
    if (ends.length === 0) return null;
    let cur = cad.copy(layer);
    owned.push(cur);
    for (const { face, sign } of ends) {
      const ext = cad.extrude(face, 0, sign * reach, 0);
      owned.push(ext);
      const fused = cad.fuse(cur, ext);
      owned.push(fused);
      const unified = cad.unifySameDomain(fused);
      owned.push(unified);
      cur = unified;
    }
    owned.splice(owned.indexOf(cur), 1);
    return cur;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, owned);
  }
}

/**
 * Offsets a body sideways only (#1057, #3195): its sides move by `distance`, its flat tops and bottoms stay at
 * their heights, while a curved, sloping or pointed top/bottom moves with the sides. OCCT offsets every face alike, so
 * the body is cut into layers at the heights of its interior flat faces; each layer is offset and clipped only at its
 * clamped flat ends, and the layers are joined again. A body with no horizontal flat faces at all (e.g. a sphere,
 * torus or lying cylinder) goes straight to `offsetSolid`.
 */
export function offsetSolidSideways(cad: OcctKernel, solid: ShapeHandle, distance: number, shrink: boolean, edges: ShellEdges = "round") {
  const bounds = cad.getBoundingBox(solid, false);
  const plan = horizontalSidewaysPlan(cad, solid, bounds);
  if (!planHasHorizontalFlatFace(plan)) {
    return offsetSolid(cad, solid, distance, shrink, edges);
  }
  return offsetSolidSidewaysWithPlan(cad, solid, bounds, plan, distance, shrink, edges);
}

function offsetSolidSidewaysWithPlan(
  cad: OcctKernel,
  solid: ShapeHandle,
  bounds: BoundingBox,
  plan: SidewaysPlan,
  distance: number,
  shrink: boolean,
  edges: ShellEdges,
  preferGridWriteOut = false,
) {
  const margin = distance * 2 + 1;
  const slack = Math.max(1e-3, distance * 1e-3);
  const slab = (bottom: number, top: number) => cad.makeBoxFromCorners(
    { x: bounds.xmin - margin, y: bottom, z: bounds.zmin - margin },
    { x: bounds.xmax + margin, y: top, z: bounds.zmax + margin },
  );
  const handles: ShapeHandle[] = [];
  const keep = (handle: ShapeHandle) => {
    handles.push(handle);
    return handle;
  };
  const layers: ShapeHandle[] = [];
  // The kernel offsets one solid at a time: the room around a layer with a hole (the hole's core apart from the
  // outside) or a layer of pillars standing apart is several solids, so each is offset on its own and they are
  // joined again. One solid goes to the kernel as before. Each comes back ready to be cut with a plane (#3296).
  let anyWrittenOut = false;
  // A volume only held against `base`: cut out of a grown body, its free walls take the kernel long as well.
  const volumeBeside = (shape: ShapeHandle, base: number) => (anyWrittenOut ? volumeClearOf(cad, shape, base) : null) ?? volumeAgainst(cad, shape, base);
  const layerMeshes = new Map<ShapeHandle, ReturnType<typeof heldByMesh>>();
  const layerVolumes = new Map<ShapeHandle, number>();
  /**
   * What a body holds and what the layer it came from holds, for "less" and "more" only: both by their meshes where the
   * layer has a moved face and these tell, as the kernel can take a minute for it.
   */
  const heldBeside = (shape: ShapeHandle, layer: ShapeHandle): { volume: number; base: number } => {
    if (!layerMeshes.has(layer)) layerMeshes.set(layer, hasMovedFace(cad, layer) ? heldByMesh(cad, layer) : null);
    const mesh = layerVolumes.has(layer) ? null : layerMeshes.get(layer) ?? null;
    const clear = mesh && volumeClearOf(cad, shape, mesh.volume, mesh.slack);
    if (mesh && clear !== null) return { volume: clear, base: mesh.volume };
    const base = layerVolumes.get(layer) ?? cad.getVolume(layer);
    layerVolumes.set(layer, base);
    return { volume: volumeBeside(shape, base), base };
  };
  const offsetToCut = (piece: ShapeHandle, pieceShrink: boolean, pieceEdges: ShellEdges) => {
    const { solid: moved, volume, meshed } = offsetSolidMeasured(cad, piece, distance, pieceShrink, pieceEdges);
    keep(moved);
    const written = plan.hasTinyEndCap ? null : withOffsetFacesWrittenOut(cad, moved, volume, null, meshed, preferGridWriteOut);
    if (written === null) return moved;
    anyWrittenOut = true;
    return keep(written);
  };
  const offsetEachSolid = (target: ShapeHandle, targetShrink: boolean, targetEdges: ShellEdges) => {
    const pieces = cad.isSolid(target) ? [] : cad.getSubShapes(target, "solid");
    handles.push(...pieces);
    if (pieces.length <= 1) return offsetToCut(target, targetShrink, targetEdges);
    const movedPieces = pieces.map((piece) => offsetToCut(piece, targetShrink, targetEdges));
    return keep(cad.fuseAll(movedPieces));
  };
  const openEndsShrunk = (candidate: ShapeHandle, clampBottom: boolean, bottom: number, clampTop: boolean, top: number) => {
    if (clampBottom && clampTop) return true;
    const candBounds = cad.getBoundingBox(candidate, false);
    if (!clampBottom) {
      const yMin = candBounds.ymin >= bottom + distance - slack ? candBounds.ymin : extremeY(cad, candidate, candBounds, -1);
      if (yMin - bottom < distance - slack) return false;
    }
    if (!clampTop) {
      const yMax = candBounds.ymax <= top - distance + slack ? candBounds.ymax : extremeY(cad, candidate, candBounds, 1);
      if (top - yMax < distance - slack) return false;
    }
    return true;
  };
  const liesOnRoomWall = (face: ShapeHandle) => {
    if (cad.surfaceType(face) !== "plane") return false;
    const { x, z } = cad.getSurfaceCenterOfMass(face);
    return x < bounds.xmin - margin + 1e-3 || x > bounds.xmax + margin - 1e-3 || z < bounds.zmin - margin + 1e-3 || z > bounds.zmax + margin - 1e-3;
  };
  // The shrunk layer, whole, where the kernel parted the room along the grown surroundings and left them in it.
  let partedLayer: ShapeHandle | null = null;
  /** The one piece of a parted room clear of the room's walls, where it lies the distance inside the body; else null. */
  const layerLeftInRoom = (rest: ShapeHandle, layer: ShapeHandle, layerBounds: BoundingBox, clampBottom: boolean, bottom: number, clampTop: boolean, top: number): ShapeHandle | null => {
    const pieces = cad.getSubShapes(rest, "solid");
    let kept: ShapeHandle | null = null;
    try {
      const inside = pieces.filter((piece) => {
        const faces = cad.getSubShapes(piece, "face");
        try {
          return !faces.some(liesOnRoomWall);
        } finally {
          releaseAll(cad, faces);
        }
      });
      if (inside.length !== 1 || inside.length === pieces.length) return null;
      const [piece] = inside;
      if (!isClosedSolid(cad, piece)) return null;
      const { volume, base } = heldBeside(piece, layer);
      if (!(volume > 0 && volume < base * (1 - 1e-6))) return null;
      if (!openEndsShrunk(piece, clampBottom, bottom, clampTop, top)) return null;
      // The kernel's box runs on past a cut free wall, so the sides are measured from slabs beside them, as extremeY does.
      const box = cad.getBoundingBox(piece, { precise: false });
      const reach = { xmin: Math.min(box.xmin, layerBounds.xmin) - 1, xmax: Math.max(box.xmax, layerBounds.xmax) + 1, zmin: Math.min(box.zmin, layerBounds.zmin) - 1, zmax: Math.max(box.zmax, layerBounds.zmax) + 1 };
      const gapTo = (from: { x: number; z: number }, to: { x: number; z: number }) => {
        const slabBeside = cad.makeBoxFromCorners({ x: from.x, y: box.ymin - 1, z: from.z }, { x: to.x, y: box.ymax + 1, z: to.z });
        try {
          return cad.distanceBetween(piece, slabBeside);
        } finally {
          releaseAll(cad, [slabBeside]);
        }
      };
      const wanted = distance - slack;
      if (reach.xmin + gapTo({ x: reach.xmin - 1, z: reach.zmin }, { x: reach.xmin, z: reach.zmax }) - layerBounds.xmin < wanted) return null;
      if (layerBounds.xmax - reach.xmax + gapTo({ x: reach.xmax, z: reach.zmin }, { x: reach.xmax + 1, z: reach.zmax }) < wanted) return null;
      if (reach.zmin + gapTo({ x: reach.xmin, z: reach.zmin - 1 }, { x: reach.xmax, z: reach.zmin }) - layerBounds.zmin < wanted) return null;
      if (layerBounds.zmax - reach.zmax + gapTo({ x: reach.xmin, z: reach.zmax }, { x: reach.xmax, z: reach.zmax + 1 }) < wanted) return null;
      kept = piece;
      return piece;
    } finally {
      releaseAll(cad, pieces.filter((piece) => piece !== kept));
    }
  };
  const shrinkLayerByAround = (
    layer: ShapeHandle,
    clampBottom: boolean,
    bottom: number,
    clampTop: boolean,
    top: number,
    targetEdges: ShellEdges,
  ): { kind: "ok"; shape: ShapeHandle } | { kind: "vanished" } | { kind: "bad_open_end" } | { kind: "folded" } | { kind: "failed" } => {
    const local: ShapeHandle[] = [];
    const own = (handle: ShapeHandle) => {
      local.push(handle);
      return handle;
    };
    let rest: ShapeHandle | null = null;
    let handedOn = false;
    try {
      // Work on a copy of `layer` so a failed or rejected boolean does not mutate the caller's solid (OCCT marks shapes).
      const layerCopy = own(cad.copy(layer));
      const room = own(slab(clampBottom ? bottom : bounds.ymin - margin, clampTop ? top : bounds.ymax + margin));
      const around = own(cad.unifySameDomain(own(cad.cut(room, layerCopy))));
      anyWrittenOut = false;
      const grown = offsetEachSolid(around, false, targetEdges);
      if (!anyWrittenOut && hasFoldedOffsetFace(cad, grown)) return { kind: "folded" };
      const taken = own(clipHorizontalEnds(cad, grown, clampBottom, bottom, clampTop, top));
      // What the grown surroundings leave of the room is the shrunk layer as well. Cut from the room, a written-out wall does
      // not have to be held against the layer's own wall close beside it, which took ten times as long on an oval head.
      rest = cad.cut(anyWrittenOut ? room : layerCopy, taken);
      if (cad.subShapeCount(rest, "face") === 0) return { kind: "vanished" };
      // Avoid calling getVolume on an invalid un-written Geom_OffsetSurface solid (can stall for over a minute).
      if (!anyWrittenOut && !isClosedSolid(cad, rest)) return { kind: "failed" };
      const { volume: restVolume, base: layerVolume } = heldBeside(rest, layer);
      if (!(restVolume > 0)) return { kind: "vanished" };
      // On some lofts the kernel only parts the room and takes nothing away; what is left then holds more than the layer did.
      // Nor may a flat face of the room's own side walls be left, which stand well clear of the body.
      if (anyWrittenOut) {
        const faces = cad.getSubShapes(rest, "face");
        local.push(...faces);
        const onRoomWall = faces.some(liesOnRoomWall);
        if (onRoomWall && partedLayer === null && cad.subShapeCount(around, "solid") === 1) {
          partedLayer = layerLeftInRoom(rest, layer, layer === solid ? bounds : cad.getBoundingBox(layerCopy, false), clampBottom, bottom, clampTop, top);
        }
        if (onRoomWall || restVolume >= layerVolume) return { kind: "failed" };
      }
      if (!isClosedSolid(cad, rest)) return { kind: "failed" };
      if (!openEndsShrunk(rest, clampBottom, bottom, clampTop, top)) return { kind: "bad_open_end" };
      handedOn = true;
      return { kind: "ok", shape: rest };
    } catch (error) {
      if (mustSurface(error)) throw error;
      return { kind: "failed" };
    } finally {
      releaseAll(cad, local);
      if (rest !== null && !handedOn) releaseAll(cad, [rest]);
    }
  };
  const shrinkLayerByExtension = (
    layer: ShapeHandle,
    clampBottom: boolean,
    bottom: number,
    clampTop: boolean,
    top: number,
    targetEdges: ShellEdges,
  ): ShapeHandle | null => {
    const local: ShapeHandle[] = [];
    const own = (handle: ShapeHandle) => {
      local.push(handle);
      return handle;
    };
    let clipped: ShapeHandle | null = null;
    let handedOn = false;
    try {
      const layerCopy = own(cad.copy(layer));
      const extended = extendClampedEnds(cad, layerCopy, clampBottom, bottom, clampTop, top, margin);
      if (extended === null) return null;
      own(extended);
      const shrunk = offsetToCut(extended, true, targetEdges);
      clipped = clipHorizontalEnds(cad, shrunk, clampBottom, bottom, clampTop, top);
      if (!isClosedSolid(cad, clipped)) return null;
      const { volume, base } = heldBeside(clipped, layer);
      if (!(volume > 0 && volume < base * (1 - 1e-6))) return null;
      if (!openEndsShrunk(clipped, clampBottom, bottom, clampTop, top)) return null;
      handedOn = true;
      return clipped;
    } catch (error) {
      if (mustSurface(error)) throw error;
      return null;
    } finally {
      releaseAll(cad, local);
      if (clipped !== null && !handedOn) releaseAll(cad, [clipped]);
    }
  };
  // The volume of the layer grown last; with one layer that is the result's, and measuring it again takes seconds.
  let grownVolume: { volume: number; base: number } | null = null;
  const growLayer = (
    layer: ShapeHandle,
    clampBottom: boolean,
    bottom: number,
    clampTop: boolean,
    top: number,
    singleLayer: boolean,
  ): ShapeHandle => {
    const tryGrow = (target: ShapeHandle): ShapeHandle | null => {
      let clipped: ShapeHandle | null = null;
      let handedOn = false;
      try {
        const grown = offsetEachSolid(target, false, edges);
        clipped = clipHorizontalEnds(cad, grown, clampBottom, bottom, clampTop, top);
        const held = isClosedSolid(cad, clipped) ? heldBeside(clipped, layer) : null;
        if (held && held.volume > 0) {
          handedOn = true;
          grownVolume = held;
          return clipped;
        }
        return null;
      } catch (error) {
        if (mustSurface(error)) throw error;
        return null;
      } finally {
        if (clipped !== null && !handedOn) releaseAll(cad, [clipped]);
      }
    };
    const direct = tryGrow(layer);
    if (direct !== null) return direct;
    if (singleLayer) {
      const unified = keep(cad.unifySameDomain(layer));
      if (cad.subShapeCount(unified, "face") < cad.subShapeCount(layer, "face")) {
        const unifiedResult = tryGrow(unified);
        if (unifiedResult !== null) return unifiedResult;
      }
    }
    const extended = extendClampedEnds(cad, layer, clampBottom, bottom, clampTop, top, margin);
    if (extended !== null) {
      keep(extended);
      const extResult = tryGrow(extended);
      if (extResult !== null) return extResult;
    }
    throw new Error(CANNOT_OFFSET_MESSAGE);
  };
  try {
    const layerCount = plan.cuts.length + 1;
    for (let index = 0; index < layerCount; index += 1) {
      const clampBottom = index > 0 || plan.flatBottom;
      const clampTop = index < layerCount - 1 || plan.flatTop;
      const bottom = index === 0 ? plan.bottom : plan.cuts[index - 1];
      const top = index === layerCount - 1 ? plan.top : plan.cuts[index];
      let layer: ShapeHandle;
      if (layerCount === 1) {
        layer = solid;
      } else {
        // The first and last cut reach past the body, so they do not lie on its own top and bottom.
        const reach = keep(slab(index === 0 ? bounds.ymin - margin : bottom, index === layerCount - 1 ? bounds.ymax + margin : top));
        // A cut leaves faces split where they used to run on; OCCT's offset fails on those, so they are merged first.
        layer = keep(cad.unifySameDomain(keep(cad.common(solid, reach))));
        if (!(volumeAgainst(cad, layer, 0) > 0)) continue;
      }
      if (shrink) {
        // When shrinking with sharp corners on a body that has a tiny tangent closing disc (e.g. an oval head, #3175),
        // the inverted cavity in `around` triggers offsetAroundTinyEndFace on a concave cap and splices off the crown;
        // extend the clamped flat end(s) and shrink the real body directly instead.
        if (edges === "sharp" && plan.hasTinyEndCap) {
          const directShrunk = shrinkLayerByExtension(layer, clampBottom, bottom, clampTop, top, edges);
          if (directShrunk === null) throw new Error(CANNOT_OFFSET_MESSAGE);
          layers.push(directShrunk);
        } else {
          if (partedLayer !== null) keep(partedLayer);
          partedLayer = null;
          let attempt = shrinkLayerByAround(layer, clampBottom, bottom, clampTop, top, edges);
          if (attempt.kind === "bad_open_end" && edges === "round") {
            attempt = shrinkLayerByAround(layer, clampBottom, bottom, clampTop, top, "sharp");
          }
          if (attempt.kind === "vanished") continue;
          if (attempt.kind === "folded") throw new Error(CANNOT_OFFSET_MESSAGE);
          if (attempt.kind === "ok") {
            layers.push(attempt.shape);
          } else {
            // `partedLayer` is already the verified shrunk layer from `shrinkLayerByAround` when OCCT only parted
            // the room along the grown surroundings; prefer it over running the slower extension fallback.
            const fallback = partedLayer ?? shrinkLayerByExtension(layer, clampBottom, bottom, clampTop, top, edges);
            if (fallback === null) throw new Error(CANNOT_OFFSET_MESSAGE);
            layers.push(fallback);
          }
        }
      } else {
        layers.push(growLayer(layer, clampBottom, bottom, clampTop, top, layerCount === 1));
      }
    }
    if (layers.length === 0) throw new Error(CANNOT_OFFSET_MESSAGE);
    const joined = layers.length === 1 ? cad.copy(layers[0]) : keep(cad.fuseAll(layers));
    const result = layers.length === 1 ? joined : cad.unifySameDomain(joined);
    // Freed unless it is handed on, also when a check below throws.
    let handedOn = false;
    try {
      const held = !shapeIsValid(cad, result) ? null
        : layers.length > 1 && !hasMovedFace(cad, solid) ? { volume: cad.getVolume(result), base: cad.getVolume(solid) }
          : layerCount === 1 && grownVolume ? grownVolume : heldBeside(result, solid);
      const { volume, base: baseVolume } = held ?? { volume: 0, base: 0 };
      if (volume > 0 && (shrink ? volume < baseVolume * (1 - 1e-6) : volume > baseVolume * (1 + 1e-6))) {
        handedOn = true;
        return result;
      }
    } finally {
      if (!handedOn) cad.release(result);
    }
    throw new Error(CANNOT_OFFSET_MESSAGE);
  } catch (error) {
    if (mustSurface(error)) throw error;
    throw new Error(CANNOT_OFFSET_MESSAGE);
  } finally {
    releaseAll(cad, [...new Set([...handles, ...layers, ...(partedLayer === null ? [] : [partedLayer])])]);
  }
}

/**
 * Whether `solid` is a single-layer body with free-form side walls and two flat horizontal ends (top and bottom),
 * no interior horizontal steps, and no tiny tangent end cap (#3296). Only for top/bottom/both/none openings.
 */
function freeWallFlatEndsPlan(
  cad: OcctKernel,
  solid: ShapeHandle,
  faces: readonly ShapeHandle[],
  openSides: readonly ShellSide[],
): SidewaysPlan | null {
  if (openSides.some((side) => side !== "top" && side !== "bottom")) return null;
  const slopedFreeWalls = faces.filter((face) => {
    const type = cad.surfaceType(face);
    return (type === "bspline" || type === "bezier" || type === "offset") && !isPlanarFace(cad, face) && !standsUpright(cad, face);
  });
  if (slopedFreeWalls.length === 0) return null;
  const bounds = cad.getBoundingBox(solid, false);
  const plan = horizontalSidewaysPlan(cad, solid, bounds);
  if (!plan.flatBottom || !plan.flatTop || plan.hasTinyEndCap || plan.cuts.length > 0) return null;
  // The sloped free walls of a smooth loft reach from the bottom to the top, one each or, past a sketch close to an
  // end, in two rings. Beside upright walls each has to: the roundings of a stretched box (e.g.
  // cadShellStretchedRounding) reach over the whole height only together, and there this way takes long and fails.
  const spanY = Math.max(0, plan.top - plan.bottom);
  const endTol = Math.max(1e-2, spanY * 1e-2);
  const besideUpright = faces.some((face) => standsUpright(cad, face));
  let slopedMinY = Infinity;
  let slopedMaxY = -Infinity;
  for (const face of slopedFreeWalls) {
    const fb = cad.getBoundingBox(face, { precise: false });
    if (besideUpright && !(fb.ymin <= plan.bottom + endTol && fb.ymax >= plan.top - endTol)) return null;
    slopedMinY = Math.min(slopedMinY, fb.ymin);
    slopedMaxY = Math.max(slopedMaxY, fb.ymax);
  }
  if (!(slopedMinY <= plan.bottom + endTol && slopedMaxY >= plan.top - endTol)) return null;
  // Reject bodies with any nearly-horizontal interior planar step so `offsetSolidSideways` never leaves a step wall-less.
  const flatTol = Math.max(1e-4, spanY * 1e-5);
  for (const face of faces) {
    if (!isPlanarFace(cad, face)) continue;
    const center = cad.getSurfaceCenterOfMass(face);
    if (Math.abs(orientedFaceNormal(cad, face, center).y) > 0.99 && center.y > plan.bottom + flatTol && center.y < plan.top - flatTol) {
      return null;
    }
  }
  return plan;
}

/** Lowest and highest Y of `shape` measured on a copy's mesh (guards against loose B-spline bounding boxes). */
function meshYBounds(cad: OcctKernel, shape: ShapeHandle): { ymin: number; ymax: number } | null {
  const copy = cad.copy(shape);
  try {
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.1, angularDeflection: 0.25 });
    if (positions.length < 3) return null;
    let ymin = Infinity;
    let ymax = -Infinity;
    for (let i = 1; i < positions.length; i += 3) {
      if (positions[i] < ymin) ymin = positions[i];
      if (positions[i] > ymax) ymax = positions[i];
    }
    return Number.isFinite(ymin) && Number.isFinite(ymax) ? { ymin, ymax } : null;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return null;
  } finally {
    releaseAll(cad, [copy]);
  }
}

/** Maximum Y deviation allowed when clipping a sideways-shrunk cavity to a closed end's wall height (mm). */
const SIDEWAYS_CAVITY_CAP_TOL = 0.02;
/** Wall thickness check tolerance on the sideways-shrunk cavity's interior side wall (mm). */
const SIDEWAYS_CAVITY_WALL_TOL = 0.05;

/**
 * Clips `input` at horizontal plane `y`, keeping `y >= target` (`keepAbove`) or `y <= target` (`!keepAbove`).
 * Uses a fuzzy boolean first and falls back to a micro-tilted half-space (1e-6..1e-5 rad, <= 0.002 mm across 200 mm)
 * where OCCT's plane-vs-high-degree-B-spline intersection fragments an exact iso-line (#3296).
 */
function clipSidewaysCavityAtY(cad: OcctKernel, input: ShapeHandle, y: number, keepAbove: boolean): ShapeHandle | null {
  const sign = keepAbove ? 1 : -1;
  const attempts: Array<{ normal: { x: number; y: number; z: number }; fuzzy: number }> = [
    { normal: { x: 0, y: sign, z: 0 }, fuzzy: 1e-3 },
    { normal: { x: Math.sin(1e-6), y: sign * Math.cos(1e-6), z: 0 }, fuzzy: 1e-3 },
    { normal: { x: 0, y: sign * Math.cos(1e-6), z: Math.sin(1e-6) }, fuzzy: 1e-3 },
    { normal: { x: 0, y: sign, z: 0 }, fuzzy: 1e-2 },
    { normal: { x: Math.sin(1e-6), y: sign * Math.cos(1e-6), z: 0 }, fuzzy: 1e-2 },
    { normal: { x: 0, y: sign * Math.cos(1e-6), z: Math.sin(1e-6) }, fuzzy: 1e-2 },
    { normal: { x: Math.sin(1e-5), y: sign * Math.cos(1e-5), z: 0 }, fuzzy: 1e-2 },
    { normal: { x: 0, y: sign * Math.cos(1e-5), z: Math.sin(1e-5) }, fuzzy: 1e-2 },
  ];
  for (const { normal, fuzzy } of attempts) {
    let hs: ShapeHandle | null = null;
    let cand: ShapeHandle | null = null;
    let handedOn = false;
    try {
      hs = cad.halfSpace({ x: 0, y, z: 0 }, normal);
      cand = typeof cad.booleanOp === "function"
        ? cad.booleanOp(BooleanOp.Common, [input], [hs], { fuzzyValue: fuzzy }).result
        : cad.common(input, hs);
      if (isClosedSolid(cad, cand) && cad.subShapeCount(cand, "solid") === 1) {
        const range = meshYBounds(cad, cand);
        if (range && Math.abs((keepAbove ? range.ymin : range.ymax) - y) <= SIDEWAYS_CAVITY_CAP_TOL) {
          handedOn = true;
          return cand;
        }
      }
    } catch (error) {
      if (mustSurface(error)) throw error;
    } finally {
      if (cand !== null && !handedOn) releaseAll(cad, [cand]);
      if (hs !== null) releaseAll(cad, [hs]);
    }
  }
  return null;
}

/**
 * Verifies that `cavity` ends at the expected floor/ceiling heights and keeps a real `thickness` wall
 * from `solid`'s outer skin across its middle height band.
 */
function cavityWallMatches(
  cad: OcctKernel,
  solid: ShapeHandle,
  cavity: ShapeHandle,
  plan: SidewaysPlan,
  thickness: number,
  low: number | null,
  high: number | null,
): boolean {
  const copy = cad.copy(cavity);
  const shells = cad.getSubShapes(solid, "shell");
  try {
    if (shells.length === 0) return false;
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.2, angularDeflection: 0.3 });
    if (positions.length < 12) return false;
    let ymin = Infinity;
    let ymax = -Infinity;
    for (let i = 1; i < positions.length; i += 3) {
      if (positions[i] < ymin) ymin = positions[i];
      if (positions[i] > ymax) ymax = positions[i];
    }
    // Closed ends must match floor/ceiling height within SIDEWAYS_CAVITY_CAP_TOL; open ends must reach at least
    // to the outer face so `cut(solid, cavity)` punches cleanly through the opening.
    const lowOk = low !== null
      ? Math.abs(ymin - low) <= SIDEWAYS_CAVITY_CAP_TOL
      : ymin <= plan.bottom + SIDEWAYS_CAVITY_CAP_TOL;
    const highOk = high !== null
      ? Math.abs(ymax - high) <= SIDEWAYS_CAVITY_CAP_TOL
      : ymax >= plan.top - SIDEWAYS_CAVITY_CAP_TOL;
    if (!lowOk || !highOk) {
      return false;
    }
    const span = ymax - ymin;
    const pad = Math.min(span * 0.25, Math.max(thickness * 1.5, span * 0.1));
    const safeLow = Math.max(ymin + pad, plan.bottom + thickness + 0.5);
    const safeHigh = Math.min(ymax - pad, plan.top - thickness - 0.5);
    const [midLow, midHigh] = safeHigh > safeLow ? [safeLow, safeHigh] : [ymin + span * 0.25, ymax - span * 0.25];
    const indices: number[] = [];
    for (let i = 0; i + 2 < positions.length; i += 3) {
      const y = positions[i + 1];
      if (y > midLow && y < midHigh) indices.push(i);
    }
    if (indices.length < 4) return false;
    const step = Math.max(1, Math.floor(indices.length / 24));
    let total = 0;
    let exact = 0;
    for (let k = 0; k < indices.length; k += step) {
      const idx = indices[k];
      const vertex = cad.makeVertex(positions[idx], positions[idx + 1], positions[idx + 2]);
      let dist = Infinity;
      try {
        for (const shell of shells) dist = Math.min(dist, cad.distanceBetween(shell, vertex));
      } finally {
        releaseAll(cad, [vertex]);
      }
      if (dist < thickness - SIDEWAYS_CAVITY_WALL_TOL) return false;
      if (Math.abs(dist - thickness) <= SIDEWAYS_CAVITY_WALL_TOL) exact += 1;
      total += 1;
    }
    return total >= 4 && exact * 2 >= total;
  } catch (error) {
    if (mustSurface(error)) throw error;
    return false;
  } finally {
    releaseAll(cad, [copy, ...shells]);
  }
}

type SidewaysShellResult =
  | { kind: "ok"; shape: ShapeHandle }
  | { kind: "refused_sharp" }
  | { kind: "failed" };

/**
 * Hollows a single-layer free-wall body with flat horizontal ends by building its cavity from `offsetSolidSideways`,
 * capping closed ends at wall thickness, and cutting the cavity out of `solid` (#3296).
 * Validates shell count, cavity wall thickness, closed mesh, and volume conservation before accepting.
 */
function shellBySidewaysCavity(
  cad: OcctKernel,
  solid: ShapeHandle,
  plan: SidewaysPlan,
  thickness: number,
  openSides: readonly ShellSide[],
  edges: ShellEdges,
  getSolidVolume: () => number,
): SidewaysShellResult {
  const low = openSides.includes("bottom") ? null : plan.bottom + thickness;
  const high = openSides.includes("top") ? null : plan.top - thickness;
  if ((high ?? plan.top) - (low ?? plan.bottom) <= Math.max(1e-3, thickness * 1e-3)) return { kind: "failed" };
  const owned: ShapeHandle[] = [];
  const own = (handle: ShapeHandle) => {
    owned.push(handle);
    return handle;
  };
  try {
    const bounds = cad.getBoundingBox(solid, false);
    let slim: ShapeHandle;
    try {
      slim = own(offsetSolidSidewaysWithPlan(cad, solid, bounds, plan, thickness, true, edges, true));
    } catch (error) {
      if (mustSurface(error)) throw error;
      return { kind: edges === "sharp" ? "refused_sharp" : "failed" };
    }
    let cavity = slim;
    if (high !== null) {
      const clippedTop = clipSidewaysCavityAtY(cad, cavity, high, false);
      if (clippedTop === null) return { kind: "failed" };
      cavity = own(clippedTop);
    }
    if (low !== null) {
      const clippedBottom = clipSidewaysCavityAtY(cad, cavity, low, true);
      if (clippedBottom === null) return { kind: "failed" };
      cavity = own(clippedBottom);
    }
    if (!cavityWallMatches(cad, solid, cavity, plan, thickness, low, high)) return { kind: "failed" };
    const cut = own(cad.cut(solid, cavity));
    const solids = cad.isSolid(cut) ? [cut] : cad.getSubShapes(cut, "solid").map(own);
    if (solids.length !== 1) return { kind: "failed" };
    const result = solids[0];
    if (!shapeIsValid(cad, result)) return { kind: "failed" };
    const solidShells = cad.subShapeCount(solid, "shell");
    const resultShells = cad.subShapeCount(result, "shell");
    if (openSides.length === 0) {
      if (resultShells !== solidShells + 1) return { kind: "failed" };
    } else if (resultShells > solidShells || openingShut(cad, solid, result, openSides)) {
      return { kind: "failed" };
    }
    const resMesh = heldByMesh(cad, result);
    if (resMesh === null) return { kind: "failed" };
    const cavMesh = heldByMesh(cad, cavity);
    if (cavMesh !== null) {
      const solidMesh = heldByMesh(cad, solid);
      const solidVol = solidMesh?.volume ?? getSolidVolume();
      const tol = Math.max(solidVol * 1e-3, ((solidMesh?.slack ?? 0) + cavMesh.slack + resMesh.slack) * 2);
      if (!(resMesh.volume > 0 && resMesh.volume < solidVol * (1 - 1e-6))) return { kind: "failed" };
      if (Math.abs(solidVol - cavMesh.volume - resMesh.volume) > tol) return { kind: "failed" };
    } else {
      const solidVol = getSolidVolume();
      const cavVol = cad.getVolume(cavity);
      const resVol = cad.getVolume(result);
      if (!(resVol > 0 && resVol < solidVol * (1 - 1e-6))) return { kind: "failed" };
      if (Math.abs(solidVol - cavVol - resVol) > solidVol * 1e-3) return { kind: "failed" };
    }
    return { kind: "ok", shape: cad.copy(result) };
  } catch (error) {
    if (mustSurface(error)) throw error;
    return { kind: "failed" };
  } finally {
    releaseAll(cad, owned);
  }
}
