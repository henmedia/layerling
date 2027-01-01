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
function meshVolume(kernel: OcctKernel, body: ShapeHandle, linearDeflection = LINEAR_DEFLECTION, angularDeflection = ANGULAR_DEFLECTION): { volume: number; slack: number } | null {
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
  return { volume: sum / 6, slack: (area / 2) * linearDeflection };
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
 * openMeshEdges is closed.
 */
export function volumeClearOf(kernel: OcctKernel, body: ShapeHandle, base: number): number | null {
  const meshed = coarseMeshVolume(kernel, body);
  if (meshed === null || !(meshed.volume > meshed.slack)) return null;
  return Math.abs(meshed.volume - base) > Math.max(Math.abs(base) * CLEAR_SHARE, meshed.slack * 2) ? meshed.volume : null;
}

/**
 * How far the meshes of one body over two kinds of surface may differ, as a share: up to 0.00033 on the lofts and sweeps
 * measured, and 0.0036 on a wall moved with sharp corners, which the kernel meshes no closer however fine it is asked to.
 */
const MESHES_SAME_SHARE = 5e-3;

/**
 * Whether two bodies hold the same as far as their meshes can tell; null where a mesh is not closed. `known` is what
 * volumeClearOf said of the first, if it did.
 */
export function meshesHoldTheSame(kernel: OcctKernel, one: ShapeHandle, other: ShapeHandle, known: number | null = null): boolean | null {
  const first = known ?? coarseMeshVolume(kernel, one)?.volume ?? null;
  const second = first === null ? null : coarseMeshVolume(kernel, other)?.volume ?? null;
  if (first === null || second === null) return null;
  return Math.abs(first - second) <= Math.abs(first) * MESHES_SAME_SHARE;
}
