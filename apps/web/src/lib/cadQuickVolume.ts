import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

const ELEMENTARY_SURFACES: ReadonlySet<string> = new Set(["plane", "cylinder", "cone", "sphere", "torus"]);
/** How far the mesh may lie off the body, in mm, and the widest angle a chord may span, in radians. */
const LINEAR_DEFLECTION = 0.01;
const ANGULAR_DEFLECTION = 0.15;

function releaseHandles(kernel: OcctKernel, handles: readonly ShapeHandle[], inError: boolean) {
  for (const handle of handles) {
    try {
      kernel.release(handle);
    } catch (error) {
      if (!inError && isKernelMemoryFault(error)) throw error;
    }
  }
}

/**
 * The volume of a body, for a comparison that leaves a hundredth of it: over flat faces with free-form edges, as a letter
 * has them, the kernel takes seconds for the exact figure, up to eleven for one letter, and milliseconds for a mesh. That
 * is measured there, on a copy, as a mesh stays on the body; if the mesh is not closed and consistently wound (missing,
 * doubled or reversed faces), the kernel's own figure is given instead.
 */
export function quickVolume(kernel: OcctKernel, body: ShapeHandle): number {
  const faces = kernel.getSubShapes(body, "face");
  let failed = false;
  let kinds: Set<string>;
  try {
    kinds = new Set<string>(faces.map((face) => kernel.surfaceType(face)));
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    releaseHandles(kernel, faces, failed);
  }
  if (!kinds.has("plane") || [...kinds].every((kind) => ELEMENTARY_SURFACES.has(kind))) return Math.abs(kernel.getVolume(body));
  const meshed = meshVolume(kernel, body);
  return meshed === null ? Math.abs(kernel.getVolume(body)) : Math.abs(meshed.volume);
}

/**
 * What the mesh of a body holds, negative for one turned inside out, and how much that may be off at most. Measured on a
 * copy, as a mesh stays on the body; null where the mesh is not closed and consistently wound.
 */
function meshVolume(kernel: OcctKernel, body: ShapeHandle, linearDeflection = LINEAR_DEFLECTION, angularDeflection = ANGULAR_DEFLECTION): { volume: number; slack: number; box: MeshBox } | null {
  let failed = false;
  const copy = kernel.copy(body);
  let positions: Float32Array;
  let indices: Uint32Array;
  try {
    ({ positions, indices } = kernel.tessellate(copy, { linearDeflection, angularDeflection }));
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    releaseHandles(kernel, [copy], failed);
  }
  if (indices.length < 12) return null;
  const corners = new Map<string, number>();
  const corner = new Uint32Array(positions.length / 3);
  for (let i = 0; i < corner.length; i += 1) {
    const key = `${Math.round(positions[i * 3] * 1e4)},${Math.round(positions[i * 3 + 1] * 1e4)},${Math.round(positions[i * 3 + 2] * 1e4)}`;
    const known = corners.get(key);
    corner[i] = known ?? corners.size;
    if (known === undefined) corners.set(key, corners.size);
  }
  const stride = corners.size;
  const edges = new Map<number, number>();
  const [ox, oy, oz] = positions;
  let sum = 0;
  let area = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [ia, ib, ic] = [indices[i], indices[i + 1], indices[i + 2]];
    const [ca, cb, cc] = [corner[ia], corner[ib], corner[ic]];
    if (ca === cb || cb === cc || cc === ca) continue;
    for (const [from, to] of [[ca, cb], [cb, cc], [cc, ca]] as const) {
      const key = Math.min(from, to) * stride + Math.max(from, to);
      edges.set(key, (edges.get(key) ?? 0) + (from < to ? 1 : -1));
    }
    const [a, b, c] = [ia * 3, ib * 3, ic * 3];
    const [ax, ay, az] = [positions[a] - ox, positions[a + 1] - oy, positions[a + 2] - oz];
    const [bx, by, bz] = [positions[b] - ox, positions[b + 1] - oy, positions[b + 2] - oz];
    const [cx, cy, cz] = [positions[c] - ox, positions[c + 1] - oy, positions[c + 2] - oz];
    area += Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (!edges.size) return null;
  for (const count of edges.values()) if (count !== 0) return null;
  const box: MeshBox = { xmin: Infinity, ymin: Infinity, zmin: Infinity, xmax: -Infinity, ymax: -Infinity, zmax: -Infinity };
  for (let i = 0; i + 2 < positions.length; i += 3) {
    box.xmin = Math.min(box.xmin, positions[i]);
    box.xmax = Math.max(box.xmax, positions[i]);
    box.ymin = Math.min(box.ymin, positions[i + 1]);
    box.ymax = Math.max(box.ymax, positions[i + 1]);
    box.zmin = Math.min(box.zmin, positions[i + 2]);
    box.zmax = Math.max(box.zmax, positions[i + 2]);
  }
  return { volume: sum / 6, slack: (area / 2) * linearDeflection, box };
}

/** Whether the kernel left a face of a body as "that other one, moved": what it reckons over such a face takes it seconds to minutes. */
export function hasMovedFace(kernel: OcctKernel, body: ShapeHandle): boolean {
  return hasFaceOf(kernel, body, (face) => kernel.surfaceType(face) === "offset");
}

function hasFaceOf(kernel: OcctKernel, body: ShapeHandle, wanted: (face: ShapeHandle) => boolean): boolean {
  const faces = kernel.getSubShapes(body, "face");
  let failed = false;
  try {
    return faces.some(wanted);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    releaseHandles(kernel, faces, failed);
  }
}

/**
 * Whether a free curve turned about an axis, as a sketched dome or vase has it, was cut by another wall: an edge of that face
 * is then a free curve of its own. What the kernel reckons over such a face takes it up to twelve seconds and can come out a
 * third too small. Over one as it was turned, between circles, it is right in a few milliseconds, where a fine mesh takes two seconds.
 */
export function hasCutTurnedCurve(kernel: OcctKernel, body: ShapeHandle): boolean {
  return hasFaceOf(kernel, body, (face) => {
    if (kernel.surfaceType(face) !== "revolution") return false;
    const edges = kernel.getSubShapes(face, "edge");
    let failed = false;
    try {
      return edges.some((edge) => kernel.curveType(edge) === "bspline");
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      releaseHandles(kernel, edges, failed);
    }
  });
}

/** From so many control points on, a free face takes the kernel seconds for a volume or a precise box. Drawn curves and lofts have up to a few hundred. */
const HEAVY_POLES = 2000;

/** Whether one of these faces is a free wall as the kernel writes out a moved one: 5,000 to 30,000 control points of degree 14. */
export function hasHeavyWall(kernel: OcctKernel, faces: readonly ShapeHandle[]): boolean {
  return faces.some((face) => {
    if (kernel.surfaceType(face) !== "bspline") return false;
    const data = kernel.surfaceData(face);
    return data.kind === "bspline" && data.bspline.poles.length * (data.bspline.poles[0]?.length ?? 0) >= HEAVY_POLES;
  });
}

/**
 * hasHeavyWall for all the faces of a body, and whether its flat faces were written out with the wall, as a stretch does it:
 * only then does a volume take the kernel most of a minute. With planes beside the wall it is quicker than a mesh.
 */
export function writtenOutWall(kernel: OcctKernel, body: ShapeHandle): "all" | "walls" | null {
  const faces = kernel.getSubShapes(body, "face");
  let failed = false;
  try {
    if (!hasHeavyWall(kernel, faces)) return null;
    return faces.every((face) => kernel.surfaceType(face) === "bspline") ? "all" : "walls";
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    releaseHandles(kernel, faces, failed);
  }
}

type MeshBox = ReturnType<OcctKernel["getBoundingBox"]>;

/**
 * What a body holds by its mesh, in mm³, how much that may be off at most, its surface in mm² and the box of the mesh; null where the mesh is
 * not closed or the kernel cannot mesh it. `fine` for a small piece, whose round walls a coarse mesh cuts short.
 */
export function heldByMesh(kernel: OcctKernel, body: ShapeHandle, fine = false): { volume: number; slack: number; surface: number; box: MeshBox } | null {
  const [linear, angular] = fine ? [LINEAR_DEFLECTION, ANGULAR_DEFLECTION] : [0.1, 0.5];
  try {
    const meshed = meshVolume(kernel, body, linear, angular);
    return meshed && { volume: Math.abs(meshed.volume), slack: meshed.slack, surface: meshed.slack / linear, box: meshed.box };
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return null;
  }
}

/** `meshVolume` as coarse as openMeshEdges meshes; null as well where the kernel cannot mesh it. */
function coarseMeshVolume(kernel: OcctKernel, body: ShapeHandle) {
  try {
    return meshVolume(kernel, body, 0.1, 0.5);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return null;
  }
}

/** How far a body must be off the volume it is held against for its mesh to answer, as a share of that volume. */
const CLEAR_SHARE = 0.01;

/**
 * About what a body holds, where its mesh alone says for certain that this is above zero and above or below `base`; null
 * where only the kernel's own figure can tell. Over a face the kernel left as "that other one, moved" that figure takes
 * seconds to minutes, and for some bodies it never comes (after Issue #3296). An answer says as well that the mesh of
 * openMeshEdges is closed. `baseSlack` is how much `base` may be off itself, where it comes off a mesh.
 */
export function volumeClearOf(kernel: OcctKernel, body: ShapeHandle, base: number, baseSlack = 0): number | null {
  const meshed = coarseMeshVolume(kernel, body);
  if (meshed === null || !(meshed.volume > meshed.slack)) return null;
  return Math.abs(meshed.volume - base) > Math.max(Math.abs(base) * CLEAR_SHARE, (meshed.slack + baseSlack) * 2) ? meshed.volume : null;
}

/**
 * How much more one body holds than another by fine meshes, in mm³, and how far that may be off: no more than coarse meshes
 * differ from them. Null where a mesh is not closed or is turned inside out.
 */
export function heldApart(kernel: OcctKernel, one: ShapeHandle, other: ShapeHandle): { by: number; unsure: number } | null {
  const by = (fine: boolean) => {
    const meshes = [one, other].map((body) => {
      try {
        return fine ? meshVolume(kernel, body) : coarseMeshVolume(kernel, body);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        return null;
      }
    });
    const [first, second] = meshes;
    return first && second && first.volume > 0 && second.volume > 0 ? { held: first.volume - second.volume, slack: first.slack + second.slack } : null;
  };
  const rough = by(false);
  const close = rough && by(true);
  return rough && close && { by: close.held, unsure: Math.min(close.slack, Math.abs(close.held - rough.held)) };
}

/**
 * From here on the meshes of two bodies show that these do not hold the same, as a share of their volume. Of one body over
 * two kinds of surface they differed by up to 0.00033 on the lofts and sweeps measured.
 */
export const MESHES_CLEARLY_APART = 1e-3;

/**
 * How far what two bodies hold lies apart by their meshes, as a share of the first; null where a mesh is not closed. `known`
 * is what volumeClearOf said of the first, if it did.
 */
export function meshesApart(kernel: OcctKernel, one: ShapeHandle, other: ShapeHandle, known: number | null = null): number | null {
  const first = known ?? coarseMeshVolume(kernel, one)?.volume ?? null;
  const second = first === null ? null : coarseMeshVolume(kernel, other)?.volume ?? null;
  return first === null || second === null ? null : Math.abs(first - second) / Math.abs(first);
}
